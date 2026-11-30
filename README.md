# ALLMOVA — Landing Page & Panel Admin

Situs web resmi aplikasi olahraga **ALLMOVA** (Android APK) sekaligus panel admin internal.
Dibangun dengan **Next.js App Router**, **React 19**, **TypeScript**, **Tailwind CSS**, dan
**Supabase** (`@supabase/supabase-js`), lalu dideploy ke Vercel di
**https://allmova.vercel.app**.

Repositori ini adalah pasangan web dari aplikasi mobile
[`strava-3d-app`](https://github.com/antonramadhan300310/strava-3d-app). Keduanya memakai
project Supabase yang sama: panel `/admin` menulis langganan, rute kurasi, dan pengumuman,
sedangkan aplikasi Android membacanya lewat RLS + RPC.

## Peta halaman

| Rute | Isi | Status indeks |
| --- | --- | --- |
| `/` | Landing: Hero, Cara Instal (`#cara-instal`), Fitur (`#fitur`), Tampilan Aplikasi (`#screenshots`), Harga & Paket (`#harga`), Footer | publik |
| `/tutorial` | Panduan Penggunaan **mobile-first**: Accordion 6 topik + CTA bantuan WhatsApp/email | publik (canonical `/tutorial`) |
| `/admin` | Panel internal: login Owner, manajemen pengguna & langganan, rute favorit, tab **Pengumuman** (broadcast) | `noindex, nofollow, nocache` |
| `/privacy` | Kebijakan Privasi (6 bagian, UU PDP) | publik (canonical `/privacy`) |

Detail PRD, tech stack, skema database, dan panduan UI/UX ada di
[`docs/DOCUMENTATION.md`](docs/DOCUMENTATION.md). Catatan kerja terakhir dan jebakan
operasional ada di [`docs/MEMORY.md`](docs/MEMORY.md).

## Menjalankan lokal

Prasyarat: **Node.js >= 20.9.0**.

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # build produksi
npm run lint      # ESLint
npx tsc --noEmit  # typecheck
```

## Environment variable

Halaman publik berjalan tanpa env. Halaman `/admin` membutuhkan Supabase:

| Variabel | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase. Fallback ada di `src/config/supabase.ts`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/publishable key. Fallback ada di `src/config/supabase.ts`. |

Anon key memang publik dan aman dikirim ke browser; keamanan data dijaga oleh **RLS** dan
**RPC khusus Owner**. Bila key masih placeholder, `/admin` menampilkan banner `SetupNotice`
berisi instruksi, bukan error jaringan. Untuk Vercel, isi kedua variabel di
**Settings → Environment Variables**.

## Konfigurasi konten

Konten utama terkonsentrasi di beberapa file:

| File | Isi |
| --- | --- |
| `src/config/site.ts` | Nama, tagline, `appVersion`, `supportEmail`, nomor WhatsApp admin, masa trial, harga, anchor navigasi, helper `getWhatsAppProUrl()` / `getWhatsAppContactUrl()` |
| `src/config/supabase.ts` | URL + anon key, `isSupabaseConfigured`, singleton `getSupabaseClient()` |
| `src/components/tutorial/tutorialSections.tsx` | 6 topik panduan (judul, chip, teaser, konten) |
| `src/lib/screenshots.ts` | Slot screenshot, deteksi file saat build, cache-busting |
| `src/lib/admin.ts` | Normalisasi user, status tier, hitung/filter, format tanggal, pemetaan error |
| `src/lib/announcements.ts` | Normalisasi pengumuman, format waktu, pesan error RLS/GRANT |
| `src/lib/curatedRoutes.ts` | Tipe rute, parsing GPX, polyline preview, normalisasi data |

## Panel admin `/admin`

Login memakai **Supabase Auth email + password**. Setelah masuk, `admin_list_users` dipanggil;
akun yang bukan Owner (`public.profiles.is_owner = false`) mendapat layar "Akses Ditolak".

Tiga tab:

1. **Pengguna** — kartu statistik Total / PRO Aktif / Trial Aktif / Free, pencarian email/nama,
   filter status, tabel di desktop dan kartu di mobile. Modal **Kelola** untuk mengubah tier,
   tanggal kadaluarsa (pintasan +30 hari / +3 bulan / +1 tahun), menandai Owner lifetime, dan
   reset sesi perangkat.
2. **Rute Favorit** — CRUD rute kurasi, import GPX di browser, preview bentuk rute.
3. **Pengumuman** — form broadcast (judul + isi) dan riwayat dengan status Aktif/Nonaktif serta
   hapus dua langkah. Data ditulis ke `public.announcements` dan dibaca lonceng notifikasi
   aplikasi ALLMOVA.

RPC yang harus tersedia di Supabase: `admin_list_users`, `admin_update_subscription`,
`admin_reset_device_session`, `admin_list_curated_routes`, `admin_upsert_curated_route`,
`admin_delete_curated_route`. RPC ini diprovisi manual di SQL Editor (tidak ada di folder
migrasi aplikasi). Skema tabel dan policy SQL ada di
[`docs/DOCUMENTATION.md`](docs/DOCUMENTATION.md#5-database--relasi).

## Aset APK & screenshot

- APK: letakkan di `public/downloads/ALLMOVA.apk` (folder dijaga `public/downloads/.gitkeep`).
  Tombol unduh memakai `download="ALLMOVA.apk"` agar tersimpan langsung dari browser HP.
- Screenshot: `public/screenshots/1-record.png`, `2-routes-hike.png`, `3-poster-3d.png`,
  `4-stiker-foto.png`, `5-profil-ftp.png`. Format lain (`jpg`, `jpeg`, `webp`) juga dikenali.
  Bila file belum ada, bingkai HP menampilkan placeholder nama file, bukan ikon rusak.

## Keamanan

Header keamanan diatur di `next.config.mjs` (`nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy`, `Permissions-Policy`, HSTS, COOP `same-origin-allow-popups`). CSP sengaja
tidak dipasang agar koneksi `*.supabase.co`, Google OAuth, dan unduhan APK tidak terblokir.

CI `.github/workflows/security-audit.yml` menjalankan:

- **SAST** (setiap PR ke `main`): `tsc --noEmit`, `npm run build`, `npm audit`, Gitleaks,
  Semgrep (report-only).
- **DAST pasif** (manual `workflow_dispatch`): OWASP ZAP baseline + cek security headers.
- **Audit Supabase** (PR & manual): `scripts/security/verify-supabase-rls.mjs` memeriksa RLS
  `profiles`, RPC admin, dan Storage dengan probe non-destruktif.
- **Rapor gabungan**: `scripts/security/build-summary.mjs` menegakkan gerbang fatal.

## Deploy

Import repo ke Vercel, lalu deploy. Tidak ada konfigurasi build khusus:
`next build` standar, `images.unoptimized: true` sudah aktif. Tambahkan
`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` bila ingin panel `/admin`
memakai project Supabase eksplisit (fallback tetap tersedia di kode).
