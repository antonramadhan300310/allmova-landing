# Memori Repo — allmova-landing

Catatan kerja dan pengetahuan operasional untuk repositori ini. Dokumen ini sengaja dibuat
ringkas dan faktual; acuan produk lengkap ada di [`DOCUMENTATION.md`](DOCUMENTATION.md).

Terakhir diperbarui: **30 Desember 2026** (video promo Remotion `promo-video/`).

---

## Status terakhir

Pekerjaan terakhir yang tercatat di repo ini:

1. **Halaman `/tutorial`** — Panduan Penggunaan mobile-first dengan accordion 6 topik
   (`rekam-gps`, `rute-3d`, `gpx`, `profil-ftp`, `status-akun`, `update-ota`), topik pertama
   terbuka otomatis, chip navigasi yang bisa digeser, dan CTA bantuan WhatsApp + email +
   unduhan APK. Metadata canonical `/tutorial`.
2. **Tab Pengumuman (Broadcast) di `/admin`** — `AnnouncementsPanel` mengirim pengumuman ke
   `public.announcements` dan menampilkan riwayat dengan status aktif/nonaktif serta hapus dua
   langkah. Tab admin kini: Pengguna, Rute Favorit, Pengumuman.
3. **Helper `src/lib/announcements.ts`** — normalisasi baris (alias `message`/`body`,
   `is_active`/`active`/`published`, `created_by`/`author_id`/`user_id`), format tanggal
   `id-ID`, dan `describeAnnouncementError()` yang menerjemahkan error PostgREST menjadi
   instruksi GRANT/RLS.
4. **Catatan operasional RLS Supabase** — `announcements` butuh kolom `message` +
   `created_by`, GRANT tulis untuk `authenticated`, dan policy Owner; RPC `admin_*`
   diprovisi manual. SQL rujukan ada di `DOCUMENTATION.md` bagian 5.2.
5. **Sinkronisasi dengan `strava-3d-app`** — `/tutorial` adalah target `TUTORIAL_URL` yang
   dibuka dari `AthleteProfileSheet` (Custom Tab di native); pengumuman panel dibaca lonceng
   notifikasi aplikasi (baris aktif, urut terbaru, limit 20).
6. **Endpoint `GET /api/resolve-map-link`** — resolve link pendek Google Maps
   (`maps.app.goo.gl`, `goo.gl/maps`) dengan CORS `*` agar bisa dipanggil aplikasi mobile
   tanpa WebView CORS. Anti-SSRF (host resmi saja, maks 5 hop, timeout 5 dtk, host privat
   ditolak), ekstraksi `!3d!4d` → `/@lat,lng` → query `q/ll/destination/query` →
   `/maps/search/<lat>,+<lng>`, label `/maps/place/<nama>/`. Handler di
   `src/app/api/resolve-map-link/route.ts`, parser murni di `src/lib/mapLink.ts`, test
   `npm test` (`scripts/resolve-map-link.test.mjs`). Link modern tanpa koordinat di URL
   ditangani cookie `CONSENT` + `Accept-Language: id-ID`, `?continue=` consent, lalu fallback
   HTML (static map `og:image`, `!3d`/`/@`, `[null,null,lat,lng]`) dan payload
   `/maps/preview/place`. Default world view Google (`37.0625,-95.677068`) dan `0,0`
   diabaikan; label fallback `og:title` tanpa `" - Google Maps"`.
7. **Beacon Live Viewer publik `/beacon`** — `src/app/beacon/page.tsx` + komponen
   `src/components/beacon/*` + `src/lib/beacon.ts`. Membaca `?t=<token>`, memanggil
   `supabase.rpc("get_live_beacon", { p_token })` setiap **15 detik** selama `status !==
   'finished'`, berhenti saat `finished`/token hilang/`expires_at` lewat. Balasan RPC adalah
   **array** baris (bukan objek): `token, display_name, activity_type, status, lat, lng,
   speed_kmh, distance_m, duration_sec, battery_pct, track_points, planned_route, updated_at,
   expires_at` (tanpa `id`/`user_id`/`created_at`). Leaflet dimuat
   `dynamic(..., { ssr: false })`; CSS `leaflet/dist/leaflet.css` diimpor di komponen peta.
   Metadata `noindex` + `referrer: no-referrer` supaya token di URL tidak bocor ke tile server.
   Uji visual 28 Desember 2026 untuk active/paused/finished/stale + link invalid lolos.

### Perbaikan 21 Desember 2026 — resolver link pendek tahan perubahan Google

Endpoint `/api/resolve-map-link` diperkuat agar tidak bergantung pada satu bentuk HTML/JSON:

- **Retry HTML 3×** dengan rotasi User-Agent desktop ↔ mobile dan jeda ±300 ms. Halaman
  desktop membawa `og:image` static map + `APP_INITIALIZATION_STATE`; halaman mobile (Pixel 8)
  bisa sama sekali tidak punya keduanya (800 KB, tanpa `[null,null,lat,lng]`), jadi retry
  desktop–mobile–desktop penting. Seluruh alur dibatasi `TOTAL_BUDGET_MS = 9 dtk` dan route
  mengekspor `maxDuration = 30`.
- **`/maps/preview/place` hidup lagi.** Gate `content-type: json` dihapus. Google menjawab
  bergantian: JSON `)]}'[...]` (`application/json`) atau blob `application/octet-stream`
  (±93 KB) yang **tidak** memuat place id/koordinat dalam teks — float scan pada blob itu tidak
  menemukan apa pun, jadi jangan mengandalkannya. Yang paling andal: query `pb` pada URL
  preview berisi `!2d<lng>!3d<lat>` (mis. `!2d106.8271528!3d-6.1753924`).
- **Jebakan viewport region.** Untuk link Savia (`maps.app.goo.gl/YF3JbNvYWFHYELjq7`) `pb`
  hanya berisi viewport turunan IP server (`!2d118.01556799999999!3d-2.5502209999999996`),
  bukan pin asli (`-6.7398216, 107.6542424`). Pasangan `pb` **wajib** dibandingkan dengan
  `extractViewportCoordinates(html)` (toleransi 0.01) sebelum dipakai; tanpa itu endpoint
  menyimpan koordinat salah ke cache. Pin asli pada link ini baru muncul di body preview
  (kadang JSON) atau tidak sama sekali.
- **Cache `public.map_link_cache`** (`src/lib/mapLinkCache.ts`): `short_id` case-sensitive dari
  path (`maps.app.goo.gl/<id>`, `goo.gl/maps/<id>`), dibaca sebelum menghubungi Google, di-upsert
  hanya untuk koordinat akurat. REST PostgREST dengan `apikey` + `Authorization: Bearer`
  `SUPABASE_SERVICE_ROLE_KEY`; tanpa env/query gagal → cache dilewati (graceful). Hasil
  `approximate` tidak pernah ditulis.
- **Fallback Photon** (`bbox=95,-11,141,6`): query alamat lengkap sering 0 hasil
  ("7M63+2C8 Savia Hotel & Resort Ciater, Nagrak, …"), jadi percobaan kedua memakai nama yang
  sudah dipotong plus code + bagian setelah koma (`simplifyPlaceQueryName`).
- **Kontrak respons**: 200 akurat `Cache-Control: public, max-age=86400, s-maxage=86400`;
  200 approximate `public, max-age=300`; semua non-200 `no-store` + body
  `{ ok: false, code, error, retryable }` (`not_short_link`/`coords_not_found`/
  `upstream_timeout`/`internal_error`). CORS + `OPTIONS` dipertahankan.
- **SQL tabel cache** ada di `DOCUMENTATION.md` bagian 5.3; audit
  `scripts/security/verify-supabase-rls.mjs` menambah probe `T3B-CACHE` (anon INSERT harus
  ditolak; tabel belum ada → SKIPPED). Skema ini belum masuk migrasi `strava-3d-app`, catat di
  sana bila tabel dibuat lewat migrasi.
- Verifikasi live 21 Desember 2026: link Savia mengembalikan `-6.7398216, 107.6542424`; panggilan
  kedua `cached: true`; cache-control akurat/no-store sesuai kontrak. `npm test` kini mencakup
  `short_id`, `pb`, payload JSON/biner, dan kontrak error.

### Penyelarasan branding 16 Desember 2026

Seluruh identitas visual disamakan dengan branding baru aplikasi `strava-3d-app`
(`src/lib/allmovaBrand.ts` di repo aplikasi adalah sumber kebenarannya):

1. **Komponen logo tunggal** — `src/components/AllmovaLogo.tsx` mengekspor `AllmovaMark`
   (SVG mark "A" dengan gradien `#D5FF24 → #69D900` dan `#FFFFFF → #D9E0E2`) dan
   `AllmovaLogo` (mark + wordmark `ΛLLMOVA` miring −8°, opsional `href`). `src/components/Logo.tsx`
   lama dihapus; Navbar, Hero, Footer, `/tutorial`, `/privacy`, dan tiga layar admin memakai
   komponen ini. Properti `idPrefix` wajib berbeda per instance agar `id` gradien unik.
2. **Token brand** — `src/lib/allmovaBrand.ts` menyimpan warna, wordmark, tagline, dan path
   mark. Nilai harus identik dengan repo aplikasi.
3. **Palet** — `surface` menjadi `#151B1D` (sebelumnya `#141A1C`), `olive #1E2E16`,
   `lime` tetap `#B9F51E` dengan `lime-soft #D5FF24` (bright) dan `lime-deep #69D900` (deep).
   Utility baru `bg-brand-gradient` (Tailwind) dan `.text-brand-gradient` (globals.css);
   `.btn-lime` kini memakai gradien. Semua glow `rgba(185,245,30,…)` diganti `rgba(213,255,36,…)`.
4. **Tagline** — `siteConfig.tagline = "Every Move Matters."` (padanan Indonesia
   `taglineId = "Setiap Gerakan Berarti."`), tampil di Hero, Footer, judul halaman, dan OG.
5. **Favicon & OG** — `src/app/icon.svg` (tile charcoal `rx=112` + mark), `apple-icon.png`
   (180×180), `opengraph-image.png` (1200×630) + `opengraph-image.alt.txt`. `twitter:image`
   otomatis mewarisi OG. Halaman `/tutorial` dan `/privacy` mendefinisikan `openGraph`
   sendiri sehingga harus menyebut `images: [{ url: "/opengraph-image.png", … }]` agar
   preview sosial tidak kosong.
6. **Aset raster** dibuat sekali dari SVG brand memakai `sharp` (librsvg) + font
   Plus Jakarta Sans TTF sementara; tidak ada dependency baru di `package.json`.

### Perbaikan 10 Desember 2026 — koordinat datacenter Vercel

Link `https://maps.app.goo.gl/YF3JbNvYWFHYELjq7` sempat menghasilkan
`39.0267994, -77.844326` (Virginia, lokasi server Vercel) alih-alih Savia Hotel Ciater
(`-6.7398216, 107.6542424`). Penyebab: (1) parser meta hanya membaca `og:image` yang
`property`-nya mendahului `content`, (2) fallback JSON mengambil pasangan `[null,null,lat,lng]`
pertama, yaitu viewport dari IP server.

Perbaikan di `src/lib/mapLink.ts` + route:

- Meta `<meta>` dipindai per tag (`META_TAG_PATTERN`), jadi urutan `content`/`property`/`name`/
  `itemprop` tidak berpengaruh; entitas (`&amp;`) dan escape JSON (`\u003d`, `\u0026`, `\u002f`)
  didekode sebelum `center=`/`markers=` dibaca.
- Viewport di awal `APP_INITIALIZATION_STATE` (`[proj, lng, lat]`) dibaca sebagai
  `findViewportCoordinates()` dan pasangan koordinat yang sama (toleransi `1e-4`) dibuang dari
  static map, `!3d!4d`/`/@`, dan array JSON. Pasangan yang berdampingan dengan place id
  `0x...:0x...` diprioritaskan; bila tidak ada, dipakai pasangan valid pertama.
- Route menambahkan `hl=id&gl=id` pada fetch HTML `resolvedUrl` bila belum ada. Bila HTML tidak
  menyisakan koordinat, alur tetap jatuh ke payload `/maps/preview/place`.
- Test baru: `content` sebelum `property`, atribut multi-baris, viewport Vercel diabaikan,
  halaman yang hanya berisi viewport mengembalikan `null`, dan payload JSON dengan viewport di
  depan tetap memilih pasangan pin. Verifikasi live endpoint mengembalikan
  `lat -6.7398216, lng 107.6542424`.

Audit 30 November 2026 hanya mengubah dokumentasi (`README.md`, `AGENTS.md`,
`docs/DOCUMENTATION.md`, `docs/MEMORY.md`). Perubahan 10 Desember 2026 menambah route API,
`src/lib/mapLink.ts`, test, dan `npm test`.

---

## Video promo Remotion (`promo-video/`, 2026-12-30)

Video komersial vertikal 9:16 untuk Reels/TikTok/Shorts: 1080×1920, 30 fps, **720 frame
(24,000 dtk)**, H.264 High `yuv420p` BT.709, tanpa audio. Proyek Remotion terpisah dengan
`package.json` sendiri — dependensi video tidak masuk ke root, jadi deploy Vercel aman.

- Timeline: 0–90 hook, 90–210 intro + badge Live Beacon, 210–330 rute + kartu smartwatch,
  330–480 hero poster 3D (zoom/parallax + kilau tepi), 480–600 showcase stiker/FTP,
  600–720 CTA logo + `allmova.vercel.app`. Overlap 8 frame (`CROSSFADE`) agar transisi silang.
- Palet mengikuti brief komersial (`#0A0A0A / #FFFFFF / #A1A1AA / #A3E635`), bukan
  `#B9F51E` landing; path mark tetap diimpor dari `src/lib/allmovaBrand.ts` agar identik.
- Wordmark video memakai `ALLMOVA` latin penuh: glyph `Λ` tidak ada di subset latin Plus
  Jakarta Sans sehingga akan jatuh ke font sistem.
- Screenshot disalin ke `promo-video/public/screenshots`, font Plus Jakarta Sans 400–800
  (latin) ke `promo-video/public/fonts`, dimuat lewat `FontFace` + `delayRender`.
- Render: `cd promo-video && npm install && npm run render` (±70 dtk di 4 core, concurrency 3;
  Chrome Headless Shell ±102 MB diunduh sekali) → `promo-video/out/allmova-intro-24s.mp4`.
- Pola `out` di `.gitignore` root ikut mengabaikan `promo-video/out`, jadi MP4 di-commit
  dengan `git add -f`.
- `promo-video` **dikecualikan** di `tsconfig.json` root (`"exclude": ["node_modules",
  "promo-video"]`): CI dan Vercel hanya meng-install dependensi root, jadi tanpa pengecualian
  `npx tsc --noEmit` / `next build` gagal `TS2307: Cannot find module 'remotion'`. Typecheck
  video lewat `cd promo-video && npm run typecheck`. `eslint .` root tetap melintasi folder
  itu (tanpa type info, aman).

---

## Fakta tahan lama

### Stack & versi

- Next.js `^16.4.6` (App Router), React `^19.3.1`, TypeScript `^5.7.3`, Tailwind `^3.4.17`,
  `@supabase/supabase-js` `^2.119.2`, `leaflet` `^1.9.4` + `@types/leaflet` `^1.9.23`,
  `lucide-react` `^0.468.0`, Node `>= 20.9.0`.
- Tidak ada test runner. Script hanya `dev`, `build`, `start`, `lint`.
- Deploy Vercel: `https://allmova.vercel.app`; `metadataBase` di `src/app/layout.tsx`.
- `next.config.mjs` memasang security headers untuk semua path dan **tidak** memasang CSP
  (agar Supabase/Google OAuth/APK tidak terblokir). `images.unoptimized: true`.

### Peta file penting

| Path | Isi |
| --- | --- |
| `src/config/site.ts` | `appVersion v1.2.0`, `supportEmail`, WhatsApp admin, `trialDays 14`, harga 25k/240k |
| `src/config/supabase.ts` | URL/anon key + fallback, `isSupabaseConfigured`, `getSupabaseClient()` |
| `src/app/tutorial/page.tsx` | Halaman panduan + metadata + CTA bantuan |
| `src/app/beacon/page.tsx` | Halaman Beacon publik (header/footer, metadata noindex) |
| `src/components/beacon/BeaconViewer.tsx` | Polling 15 dtk, state loading/invalid/error/live |
| `src/components/beacon/BeaconMap.tsx` | Leaflet `dynamic ssr:false`, tile Esri Dark Gray, track/route/marker |
| `src/components/beacon/BeaconStatusCard.tsx` | Nama, badge status, statistik, waktu relatif |
| `src/lib/beacon.ts` | Normalizer RPC, fetch, format jarak/durasi/pace/waktu |
| `src/components/tutorial/tutorialSections.tsx` | 6 topik panduan (sumber konten) |
| `src/components/tutorial/TutorialAccordion.tsx` | Accordion (`openId`, `inert`, grid-rows) |
| `src/components/admin/AdminPanel.tsx` | Sesi, login, gerbang Owner, pemanggilan RPC user |
| `src/components/admin/AdminDashboard.tsx` | Tab Pengguna/Rute/Pengumuman, tabel & kartu |
| `src/components/admin/AnnouncementsPanel.tsx` | Form broadcast + riwayat + hapus |
| `src/lib/announcements.ts` | Normalizer + format + pesan error pengumuman |
| `src/lib/admin.ts` | Normalizer user, `getUserStatus`, `countUsers`, `filterUsers`, error RPC |
| `src/lib/curatedRoutes.ts` | Tipe rute, `parseGpx`, `MAX_STORED_POINTS = 400`, polyline |
| `src/app/api/resolve-map-link/route.ts` | Endpoint CORS `GET ?url=` + `OPTIONS`, redirect manual + cookie consent, fallback HTML/`preview/place` |
| `src/lib/allmovaBrand.ts` | Warna, wordmark, tagline, path mark ALLMOVA (sinkron dengan repo aplikasi) |
| `src/components/AllmovaLogo.tsx` | `AllmovaMark` + `AllmovaLogo` (mark gradien, wordmark, `idPrefix`) |
| `src/app/icon.svg` · `apple-icon.png` · `opengraph-image.png` | Favicon, ikon iOS, dan preview OG 1200×630 |
| `src/lib/mapLink.ts` | Validasi host anti-SSRF + ekstraksi koordinat/label dari URL/HTML/JSON (murni, tanpa jaringan) |
| `scripts/resolve-map-link.test.mjs` | Test parser (`npm test`) untuk validasi 400, `!3d!4d`, `/@`, query, place, search, HTML, preview JSON |
| `scripts/security/verify-supabase-rls.mjs` | Audit RLS profiles + RPC admin + Storage |

### Kontrak Supabase

- `/admin` hanya untuk `public.profiles.is_owner = true`.
- RPC: `admin_list_users`, `admin_update_subscription`, `admin_reset_device_session`,
  `admin_list_curated_routes`, `admin_upsert_curated_route`, `admin_delete_curated_route`.
- Panel pengumuman memakai akses tabel langsung (bukan RPC): select/insert/delete
  `public.announcements` dengan kolom `id, title, message, is_active, created_by, created_at`.
- Relasi `announcements.created_by → auth.users(id)`.
- Beacon publik membaca RPC `get_live_beacon(p_token)` (security definer, grant ke `anon`),
  mengembalikan array baris `token, display_name, activity_type, status, lat, lng, speed_kmh,
  distance_m, duration_sec, battery_pct, track_points, planned_route, updated_at, expires_at`.
  Token tidak dikenal/kedaluwarsa → `[]`. Halaman tidak menulis tabel.

---

## Jebakan yang sudah terbukti

1. **Selisih skema `body` vs `message`.** Migrasi aplikasi
   `strava-3d-app/supabase/migrations/20261128010000_announcements.sql` membuat kolom `body`
   dan **tidak** membuat `message`/`created_by`. Panel `/admin` menulis dan memilih `message`
   + `created_by`, jadi tanpa `alter table ... add column` tab Pengumuman gagal. Aplikasi
   membaca `body` lebih dulu lalu fallback ke `message`, sehingga keduanya boleh ada.
2. **Migrasi aplikasi mencabut hak tulis.** Baris
   `revoke insert, update, delete on public.announcements from anon, authenticated` membuat
   panel mendapat "permission denied" sampai GRANT dan policy Owner ditambahkan. Urutan
   eksekusi SQL penting.
3. **RPC admin tidak ada di folder migrasi.** `admin_list_users` dan kawan-kawan diprovisi
   manual di SQL Editor Supabase; repo aplikasi hanya memuat migrasi tabel/fungsi lain. Jangan
   mengasumsikan `supabase db push` membuat panel berfungsi.
4. **Policy baca hanya `is_active = true`.** Tanpa policy Owner tambahan, panel tidak bisa
   melihat pengumuman nonaktif. Panel sendiri selalu menulis `is_active: true`.
5. **Audit RLS belum mencakup pengumuman.** `verify-supabase-rls.mjs` memprobe `profiles`,
   RPC `admin_*`, dan Storage (budget ~16 request, non-destruktif). Verifikasi tabel
   `announcements` masih manual.
6. **Aplikasi menelan tabel yang belum ada.** `fetchAnnouncements()` mengembalikan daftar
   kosong untuk `42P01`/`PGRST205`, jadi lonceng terlihat kosong tanpa error saat migrasi
   belum dijalankan.
7. **`AGENTS.md` punya blok auto-generated.** Blok `BEGIN:nextjs-agent-rules` ditulis ulang
   oleh `next dev`; jangan menghapusnya dari diff. Isi repo-spesifik ditambahkan **setelah**
   blok tersebut.
8. **`README.md` lama sudah tidak akurat.** Klaim "tidak perlu environment variable" dan
   daftar halaman yang hanya landing sudah diperbarui: `/admin` memakai Supabase dan ada
   `/tutorial` + `/privacy`.
9. **Workspace memory bukan memori repo ini.** `.openhands/memory/MEMORY.md` di workspace
   berisi catatan `strava-3d-app`; dokumen ini (`docs/MEMORY.md`) adalah memori khusus
   `allmova-landing`.
10. **`next dev` dan `next build` tidak bisa berjalan bersamaan** di folder `.next` yang sama;
    hentikan dev server sebelum build.
11. **Link pendek asli sering mendarat di `/maps/search/<lat>,+<lng>`.** Contoh
    `maps.app.goo.gl` → `www.google.com.mx/maps/search/19.402177,+-99.170853`; parser wajib
    menangani pola ini selain `!3d!4d`, `/@lat,lng`, dan query agar tidak 422.
12. **Mematikan PID `npm start` tidak mematikan `next-server` anak.** Saat uji port, cari
    `ps -eo pid,cmd | grep next-server` lalu kill PID `next-server`; jika tidak, build lama
    tetap melayani request dan hasil uji menyesatkan.
13. **CartoDB basemaps sekarang minta API key.** `basemaps.cartocdn.com/dark_all/...` tetap
    mengembalikan HTTP 200 tetapi tile berisi watermark "API KEY REQUIRED". Untuk peta gelap
    tanpa key gunakan Esri `Canvas/World_Dark_Gray_Base` + `World_Dark_Gray_Reference`
    (`server.arcgisonline.com/.../tile/{z}/{y}/{x}`, perhatikan urutan **z/y/x**).
14. **Nama chunk Turbopack tidak selalu berubah antar build.** Browser bisa memakai JS lama
    walau HTML baru; untuk uji visual buka origin/port berbeda atau hard reload, jangan hanya
    menambah query di URL halaman.

---

## Perintah verifikasi

```bash
npx tsc --noEmit
npm run build
npm run lint
npm test
git status --short
```

Untuk tugas dokumentasi, hasil `git status` harus hanya berisi file `.md`. Audit keamanan
lokal (opsional, butuh kredensial Supabase):

```bash
node scripts/security/verify-supabase-rls.mjs
node scripts/security/check-security-headers.mjs
```

---

## Langkah berikutnya (belum dikerjakan)

- Tambahkan probe `public.announcements` (select anon hanya baris aktif, insert/delete anon
  harus ditolak) ke `scripts/security/verify-supabase-rls.mjs`.
- Selaraskan migrasi aplikasi agar membuat `message` dan `created_by`, atau tambahkan migrasi
  baru di `strava-3d-app` supaya provisioning tidak manual.
- Pertimbangkan halaman `/admin` tanpa fallback anon key hardcoded, murni dari env Vercel.
