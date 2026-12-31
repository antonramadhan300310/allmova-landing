<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — allmova-landing

Situs web resmi ALLMOVA + panel admin internal. Next.js App Router (Next 16), React 19,
TypeScript, Tailwind 3, Supabase. Deploy Vercel: https://allmova.vercel.app.
Repo pasangan: `antonramadhan300310/strava-3d-app` (aplikasi Android). Keduanya berbagi
project Supabase yang sama.

## Perintah

```bash
npm install
npm run dev        # next dev
npm run build      # next build
npm run lint       # eslint .
npm test           # node scripts/resolve-map-link.test.mjs
npx tsc --noEmit   # typecheck
```

Verifikasi = `npx tsc --noEmit` + `npm run build` + `npm run lint` + `npm test` (test Node
murni untuk parser link pendek Google Maps). CI juga menjalankan Gitleaks, Semgrep,
`npm audit`, ZAP (manual), dan audit RLS Supabase (`scripts/security/verify-supabase-rls.mjs`).

## Struktur

```
src/app/                 /, /tutorial, /beacon, /admin, /privacy, api/resolve-map-link,
                         layout, globals.css, icon.svg + apple-icon.png + opengraph-image.png
src/components/          AllmovaLogo (mark + wordmark), landing (Hero, Features, Screenshots,
                         Pricing, InstallGuide, Footer, Navbar)
src/components/beacon/   BeaconViewer (polling 15 dtk) + BeaconMap (Leaflet) + BeaconStatusCard
src/components/tutorial/ tutorialSections.tsx (6 topik) + TutorialAccordion.tsx
src/components/admin/    AdminPanel → AdminLogin | AdminDashboard (tabs) → modals/panels
src/config/site.ts       konten & harga & WhatsApp & appVersion
src/config/supabase.ts   URL/anon key + getSupabaseClient()
src/lib/allmovaBrand.ts  warna, wordmark, tagline, path mark ALLMOVA (sumber tunggal brand)
src/lib/admin.ts         normalisasi user, status tier, filter, format, error RPC
src/lib/announcements.ts normalisasi pengumuman, format waktu, pesan error GRANT/RLS
src/lib/beacon.ts        normalisasi RPC get_live_beacon + format statistik/waktu
src/lib/curatedRoutes.ts tipe rute, parse GPX, polyline preview
src/lib/mapLink.ts       validasi host + parse koordinat/label link pendek Google Maps
src/lib/screenshots.ts   slot screenshot + cache-busting
scripts/resolve-map-link.test.mjs  test parser link pendek Google Maps
scripts/security/        audit SAST/DAST/RLS + build-summary
docs/                    DOCUMENTATION.md (acuan lengkap), MEMORY.md (catatan kerja)
promo-video/             proyek Remotion terpisah untuk video 9:16 (npm run render)
```

## Video promo (`promo-video/`)

Proyek Remotion mandiri (`package.json` sendiri) untuk video komersial vertikal 9:16:
1080×1920, 30 fps, 24 dtk (720 frame), H.264 `yuv420p`, tanpa audio. Dependensi video
**tidak** masuk ke `package.json` root agar deploy Vercel tidak berubah. Render:
`cd promo-video && npm install && npm run render` → `promo-video/out/allmova-intro-24s.mp4`.
Verifikasi dengan `ffprobe` (1080×1920, 720 frame, 24,000 dtk) sebelum mengunggah.
Folder ini dikecualikan di `tsconfig.json` root supaya CI/Vercel tidak perlu meng-install
dependensi video; typecheck-nya lewat `cd promo-video && npm run typecheck`.


## Konvensi

- Copy UI **Bahasa Indonesia**; identifier/kode **Inggris**. Diff minimal.
- Konten landing di `src/config/site.ts`; jangan hardcode nomor WhatsApp/harga di komponen.
- Tailwind token: `charcoal #0D1112`, `surface #151B1D`, `olive #1E2E16`, `lime #B9F51E`
  (+ `lime-soft #D5FF24`, `lime-deep #69D900`), border `hairline`, utility `container-page`,
  `eyebrow`, `btn-lime` (gradien `bg-brand-gradient`), `btn-ghost`, `.text-brand-gradient`.
  Font Plus Jakarta Sans via `@fontsource`.
- Identitas visual (logo, favicon, OG, tagline) hanya diubah lewat `src/lib/allmovaBrand.ts` +
  `src/components/AllmovaLogo.tsx`; nilai harus sama dengan `src/lib/allmovaBrand.ts` di
  `strava-3d-app`. Tagline resmi: **Every Move Matters.** Beri `idPrefix` berbeda untuk setiap
  instance logo agar `id` gradien SVG tidak bentrok.
- Halaman interaktif memakai `"use client"` (admin, tutorial accordion). Metadata/SEO tetap
  di server component (`page.tsx`).
- Jangan menambah CSP tanpa menguji Supabase/Google OAuth/unduhan APK.
- Tugas dokumentasi hanya boleh menyentuh `.md`; jangan ubah `src/` atau `package.json`.

## Aturan data Supabase

- `/admin` hanya untuk `public.profiles.is_owner = true`. Semua operasi user/langganan lewat
  RPC `admin_*` (security definer + cek Owner), bukan UPDATE tabel langsung.
- Pengumuman memakai akses tabel langsung `public.announcements` (select/insert/delete) dengan
  kolom `title, message, is_active, created_by, created_at`. Ini **wajib** disertai GRANT dan
  RLS Owner; lihat `docs/DOCUMENTATION.md` bagian 5.
- Anon key bersifat publik. Jangan pernah menambahkan service role key ke repo/Vercel client.
- Error PostgREST dipetakan ke pesan Indonesia lewat `describeAnnouncementError()` dan
  `describeRpcError()`; pertahankan pemetaan saat menambah query.

## Sinkronisasi lintas repo

- `/tutorial` dibuka aplikasi lewat `TUTORIAL_URL = https://allmova.vercel.app/tutorial`
  (`src/lib/tutorial.ts` di app; Custom Tab di native). Jaga URL dan anchor tetap stabil.
- Pengumuman ditulis panel lalu dibaca lonceng aplikasi (`NotificationBell` +
  `useAnnouncements`): filter `is_active = true`, urut `created_at desc`, limit 20. Aplikasi
  menerima alias kolom (`message`/`body`, `published_at`, `level`).
- Rute kurasi ditulis panel lewat RPC dan dibaca aplikasi sebagai polyline `[lat,lng]`.
- Perubahan skema harus dicatat di kedua repo (migrasi di `strava-3d-app/supabase/migrations`
  atau SQL manual Supabase) dan di `docs/MEMORY.md` repo ini.

## API `/api/resolve-map-link`

Endpoint CORS untuk aplikasi mobile me-resolve link pendek Google Maps tanpa WebView:
`GET /api/resolve-map-link?url=<encodedUrl>` + `OPTIONS`. Anti-SSRF: hanya host resmi
`maps.app.goo.gl` dan `goo.gl/maps`, maksimal 5 hop redirect, timeout 5 detik per request,
dan host privat ditolak. Respons 200 akurat `{ ok, resolvedUrl, lat, lng, label }`; error
terstruktur `{ ok: false, code, error, retryable }` dengan `Cache-Control: no-store`
(`not_short_link` 400, `coords_not_found` 422, `upstream_timeout` 504). Parser murni ada di
`src/lib/mapLink.ts`, cache di `src/lib/mapLinkCache.ts`, dan diuji lewat `npm test`; jaga
kontrak ini tetap stabil untuk aplikasi.

Link pendek modern sering mendarat di URL tanpa `!3d!4d`/`/@lat,lng` (hanya place id
`!1s0x...`). Route memakai cookie `CONSENT` + `Accept-Language: id-ID` agar tidak dialihkan ke
`consent.google.com` (dan memakai `?continue=` bila tetap terjadi), lalu membaca HTML tujuan
hingga 3 percobaan dengan rotasi User-Agent desktop ↔ mobile (±300 ms): static map
`og:image`/`itemprop="image"` (`center=`/`markers=`), `!3d!4d`/`/@`, `[null,null,lat,lng]`.
Berikutnya `/maps/preview/place`: pin dibaca dari query `pb` (`!2d<lng>!3d<lat>`) lalu body
dipindai toleran (JSON atau `application/octet-stream`, termasuk float64/float32 di dekat
place id). Terakhir geocoding nama `/maps/place/<nama>/` ke Photon (`bbox=95,-11,141,6`) →
200 `approximate: true` yang **tidak** di-cache. Viewport default Google
(`37.0625,-95.677068`, zoom ≤ 4), `0,0`, dan viewport turunan IP server (termasuk pasangan
`pb` yang sama) diabaikan; label fallback dari `og:title` tanpa akhiran `" - Google Maps"`.

Hasil akurat di-cache permanen di `public.map_link_cache` (`short_id` case-sensitive) memakai
`SUPABASE_SERVICE_ROLE_KEY` (server-only, graceful bila kosong). Kontrak `Cache-Control`: 200
akurat `public, max-age=86400, s-maxage=86400`, 200 approximate `public, max-age=300`, semua
non-200 `no-store`. SQL tabel ada di `docs/DOCUMENTATION.md` bagian 5.3.

## Memori terakhir (2026-12-31)

Halaman **Panduan Navigasi Smartwatch** di `/panduan-smartwatch`: `src/app/panduan-smartwatch/page.tsx`
+ `src/components/smartwatch/` (`SmartwatchGuide`, `WatchPreview`, `content.tsx`). Konten:
ringkasan 3 keunggulan + mockup notifikasi jam, 4 langkah penggunaan, dan daftar smartwatch
kompatibel < Rp 300.000 (tabel di `md+`, kartu di mobile). Teaser ringkas ada di landing
(`src/components/SmartwatchTeaser.tsx`, section `#smartwatch`) dan tautan nav `Smartwatch`
di `siteConfig.nav`. Metadata `canonical` + `openGraph` dengan `/opengraph-image.png`.

## Memori terakhir (2026-12-28)

Halaman publik **ALLMOVA Beacon Live Viewer** di `/beacon?t=<token>`: `src/app/beacon/page.tsx`
+ `src/components/beacon/` (`BeaconViewer` polling 15 dtk, `BeaconMap` Leaflet `dynamic
ssr:false`, `BeaconStatusCard`) + `src/lib/beacon.ts`. Membaca
`supabase.rpc("get_live_beacon", { p_token })` (balasan **array** baris, `[]` = token
tidak ditemukan/kedaluwarsa), berhenti polling saat `finished` atau lewat `expires_at`.
Peta memakai Esri World Dark Gray (tanpa API key; CartoDB sekarang watermark "API KEY
REQUIRED"), jejak `#A3E635`, marker pulse hijau/kuning/abu-abu. Metadata `noindex` +
`referrer: no-referrer` agar token tidak bocor ke tile server. Dependensi baru: `leaflet` +
`@types/leaflet`. Detail kontrak kolom ada di `docs/DOCUMENTATION.md` bagian 5.4.

## Memori terakhir (2026-12-16)

Branding baru ALLMOVA diselaraskan dengan aplikasi: `src/components/AllmovaLogo.tsx`
(`AllmovaMark` + `AllmovaLogo`, mark gradien `#D5FF24 → #69D900`, wordmark `ΛLLMOVA` miring
−8°), `src/lib/allmovaBrand.ts`, palet `surface #151B1D` / `lime-soft #D5FF24` /
`lime-deep #69D900`, tagline `Every Move Matters.`, serta `icon.svg`, `apple-icon.png`, dan
`opengraph-image.png` (1200×630). Halaman dengan `openGraph` sendiri (`/tutorial`, `/privacy`)
wajib menyebut `images: [{ url: "/opengraph-image.png" }]`.

Endpoint `/api/resolve-map-link` ditambahkan untuk aplikasi `strava-3d-app` (link pendek
`maps.app.goo.gl`/`goo.gl/maps`, ekstraksi `!3d!4d`, `/@lat,lng`, query, `/maps/search/`,
label `/maps/place/`). Kondisi lain: halaman `/tutorial` (accordion 6 topik + CTA bantuan),
tab **Pengumuman** di `/admin` dengan helper `src/lib/announcements.ts`, dan catatan
operasional RLS/GRANT `public.announcements`. Detail lengkap, termasuk selisih skema `body`
vs `message` dan RPC admin yang diprovisi manual, ada di `docs/MEMORY.md`.
