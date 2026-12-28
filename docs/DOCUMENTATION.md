# Dokumentasi ALLMOVA Landing & Panel Admin

Dokumen acuan teknis untuk repositori `allmova-landing`. Isinya diselaraskan dengan kode
aktual di branch `main` per **28 Desember 2026**. Untuk catatan kerja terakhir dan jebakan
operasional, lihat [`MEMORY.md`](MEMORY.md).

Daftar isi:

1. [PRD ringkas](#1-prd-ringkas)
2. [Peta halaman & rute](#2-peta-halaman--rute)
3. [Tech stack & konfigurasi](#3-tech-stack--konfigurasi)
4. [Deployment Vercel](#4-deployment-vercel)
5. [Database & relasi](#5-database--relasi)
6. [Panduan UI/UX](#6-panduan-uiux)
7. [Integrasi lintas repo](#7-integrasi-lintas-repo)
8. [Operasional, verifikasi & troubleshooting](#8-operasional-verifikasi--troubleshooting)

---

## 1. PRD ringkas

### Tujuan produk

Menyediakan satu titik publik untuk:

1. **Memperkenalkan dan mendistribusikan** aplikasi Android ALLMOVA (APK langsung, bukan Play
   Store) beserta fitur, tangkapan layar, harga, dan panduan instalasi.
2. **Menjadi pusat bantuan** yang bisa dibaca dari HP, karena pengguna membukanya dari
   WebView/Custom Tab aplikasi saat butuh panduan.
3. **Mengoperasikan langganan dan konten aplikasi** lewat panel `/admin` tanpa membuka
   dashboard Supabase untuk tugas harian.

### Pengguna

| Persona | Kebutuhan utama |
| --- | --- |
| Calon pengguna | Paham fitur, melihat bukti tampilan, tahu harga, bisa mengunduh dan memasang APK |
| Pengguna aktif | Panduan langkah-demi-langkah di layar HP, jalur bantuan cepat (WhatsApp/email) |
| Owner ALLMOVA | Mengelola tier/expiry/reset perangkat, rute kurasi, dan broadcast pengumuman |

### Ruang lingkup fungsional (sesuai kode)

- Landing satu halaman dengan anchor: `#fitur`, `#screenshots`, `#harga`, `#cara-instal`.
- Harga Bulanan **Rp 25.000** dan Tahunan **Rp 240.000** (hemat 20%, setara Rp 20.000/bulan),
  CTA WhatsApp dengan pesan otomatis per paket (`getWhatsAppProUrl`).
- Trial Pro **14 hari** untuk pendaftar baru (dikonfigurasi di `siteConfig.trialDays` dan
  ditegakkan di sisi Supabase).
- Panduan Penggunaan `/tutorial`: 6 topik dalam accordion, topik pertama terbuka otomatis.
- **Beacon Live Viewer** publik `/beacon?t=<token>`: peta live posisi pengguna ALLMOVA tanpa
  login/install, polling 15 detik lewat RPC `get_live_beacon`, berhenti saat `finished` atau
  link kedaluwarsa (24 jam).
- Panel admin: login Owner, statistik pengguna, pencarian/filter, edit langganan, reset sesi
  perangkat, CRUD rute kurasi (termasuk import GPX), dan broadcast pengumuman.
- Kebijakan Privasi `/privacy` dengan 6 bagian (pembaruan 25 November 2026).

### Non-goals

- Tidak ada checkout/pembayaran otomatis; aktivasi Pro dilakukan manual oleh Owner.
- Tidak ada pendaftaran akun di web; akun dibuat di aplikasi Android.
- Tidak ada API publik baru; web hanya memakai RPC dan tabel Supabase yang sudah ada.
  Pengecualian: pembaca Beacon `get_live_beacon(p_token)` yang hanya mengembalikan satu sesi
  berdasarkan token acak dan otomatis tidak terlihat setelah kedaluwarsa.

---

## 2. Peta halaman & rute

### `/` — Landing

`src/app/page.tsx` merangkai komponen server:

| Urutan | Komponen | Anchor / isi |
| --- | --- | --- |
| 1 | `Navbar` | Logo, anchor navigasi dari `siteConfig.nav`, tombol unduh APK |
| 2 | `Hero` | Judul utama, badge versi, CTA unduh + WhatsApp, bingkai HP screenshot pertama |
| 3 | `InstallGuide` | `#cara-instal`: Unduh APK → Izinkan instalasi dari sumber ini → Instal & trial 14 hari |
| 4 | `Features` | `#fitur`: GPS latar belakang, rute & topografi hike, flyover 3D + MP4, poster 3D & stiker |
| 5 | `Screenshots` | `#screenshots`: 5 slot gambar dari `getScreenshots()` |
| 6 | `Pricing` | `#harga`: paket bulanan/tahunan + CTA WhatsApp |
| 7 | `Footer` | Unduh APK, Panduan Instalasi, **Panduan Penggunaan** (`/tutorial`), Kebijakan Privasi, WhatsApp |

Metadata global di `src/app/layout.tsx`: `metadataBase = https://allmova.vercel.app`,
template judul `%s • ALLMOVA`, locale `id_ID`, `themeColor #0D1112`.

### `/tutorial` — Panduan Penggunaan (mobile-first)

File: `src/app/tutorial/page.tsx`, `src/components/tutorial/TutorialAccordion.tsx`,
`src/components/tutorial/tutorialSections.tsx`.

- Metadata absolut `Panduan Penggunaan — ALLMOVA`, canonical `/tutorial`, OpenGraph `article`.
- Header sticky dengan tombol "Kembali ke Beranda" dan logo.
- Enam topik (urutan, `id` untuk anchor, dan chip):

| # | `id` | Chip | Judul |
| --- | --- | --- | --- |
| 1 | `rekam-gps` | Rekam & GPS | Cara Merekam Aktivitas & Tips GPS Stabil |
| 2 | `rute-3d` | Rute & 3D | Eksplorasi Rute & 3D Flyover |
| 3 | `gpx` | Import/Export GPX | Import & Export File GPX |
| 4 | `profil-ftp` | Profil & FTP | Kalibrasi Profil Atlet & Zona Daya (FTP) |
| 5 | `status-akun` | Status Akun | Status Akun: Trial 14 Hari, Free, & PRO |
| 6 | `update-ota` | Update OTA | Cara Update Aplikasi Tanpa Instal Ulang (OTA) |

- Perilaku accordion: satu panel terbuka pada satu waktu (`openId`), topik 1 terbuka saat
  mount, chip bisa dipakai untuk lompat (`scrollIntoView`, `scroll-mt-24`), panel tertutup
  diberi `inert` agar tidak bisa difokus keyboard, animasi `grid-rows-[1fr]` ↔ `grid-rows-[0fr]`.
- CTA bantuan di bawah accordion: tombol WhatsApp (`getWhatsAppContactUrl`) dan email
  (`mailto:` ke `siteConfig.supportEmail`), plus tautan unduh APK versi terbaru.

### `/beacon` — Live Viewer publik

File: `src/app/beacon/page.tsx`, `src/components/beacon/BeaconViewer.tsx`,
`src/components/beacon/BeaconMap.tsx`, `src/components/beacon/BeaconStatusCard.tsx`,
`src/lib/beacon.ts`.

- URL dibagikan aplikasi: `/beacon?t=<token>` (token 16–20 alfanumerik). Halaman **tanpa
  login**, `robots: noindex, nofollow, nocache`, canonical `/beacon`, dan `referrer:
  no-referrer` agar token tidak bocor ke penyedia tile peta.
- Data dari RPC `get_live_beacon({ p_token })` memakai anon key yang sudah ada. Balasan
  PostgREST berupa array baris (`[]` = token tidak ditemukan/kedaluwarsa).
- Polling `BEACON_POLL_INTERVAL_MS = 15_000` hanya saat `status !== "finished"`; berhenti
  permanen ketika status `finished`, token tidak ditemukan, atau `expires_at` lewat. Refresh
  yang gagal tidak menghapus posisi terakhir—indikator waktu berubah menjadi peringatan
  sinyal.
- Peta Leaflet dimuat `dynamic(..., { ssr: false })` dengan tile **Esri World Dark Gray**
  (base + reference, tanpa API key), garis rencana putus-putus abu-abu, jejak `#A3E635`,
  marker pulse (hijau `active`, kuning `paused`, abu-abu `finished`), dan tombol re-center
  yang menggeser pusat peta agar marker tidak tertutup kartu statistik.
- Kartu statistik: nama, jenis aktivitas (`Ride`/`Run`/`Hike`), badge status, jarak km,
  durasi, kecepatan km/jam (sepeda) atau pace /km (lari/hike/jalan), baterai opsional, serta
  teks relatif (`Diperbarui 12 detik lalu`; setelah 2 menit menjadi `Terakhir terlihat 8 menit
  lalu — mungkin sedang di area tanpa sinyal`).
- State halaman: loading, link tidak valid/kedaluwarsa (dengan alasan token hilang, token tidak
  ditemukan, atau lewat 24 jam), error jaringan/konfigurasi, dan live tracking.
- `normalizeLiveBeacon` menerima alias kolom dan titik `[lat, lng]`/objek, tetapi kontrak RPC
  aktual mengembalikan `token, display_name, activity_type, status, lat, lng, speed_kmh,
  distance_m, duration_sec, battery_pct, track_points, planned_route, updated_at, expires_at`.

### `/admin` — Panel internal

File: `src/app/admin/page.tsx` → `src/components/admin/AdminPanel.tsx`.

- `robots: noindex, nofollow, nocache` (tidak untuk mesin pencari).
- Alur status:

```
booting (cek sesi) → belum login → AdminLogin
                   → login tapi bukan Owner → layar "Akses Ditolak"
                   → Owner → AdminDashboard
```

- Login: Supabase Auth `signInWithPassword`; pesan error dipetakan `mapAuthErrorMessage`.
- Bila anon key masih placeholder, form dinonaktifkan dan `SetupNotice` tampil.
- Sesi kedaluwarsa (`PGRST301`/`jwt expired`) memaksa sign-out + toast.
- Tiga tab (`AdminTab`): **Pengguna**, **Rute Favorit**, **Pengumuman**.

#### Tab Pengguna

- Sumber data: RPC `admin_list_users()` → `normalizeAdminUsers()`.
- Kartu statistik: Total Pengguna, PRO Aktif (termasuk Owner), Trial Aktif, Free
  (`countUsers`).
- Pencarian email/nama dan filter `Semua | PRO | PRO TRIAL | FREE` (`filterUsers`).
- Desktop: tabel (Pengguna, Status, Kadaluarsa, Sumber, Perangkat, Aksi). Mobile: kartu.
- `StatusBadge`: `OWNER`, `PRO`, `PRO TRIAL`, `FREE` (`getUserStatus`).
- Modal **Kelola** (`ManageUserModal`):
  - pintasan `+30 Hari Pro`, `+3 Bulan Pro`, `+1 Tahun Pro` (`addDaysToExpiry`);
  - pilih tier `pro | trial | free`;
  - input `datetime-local` untuk kadaluarsa (`toDateTimeLocalValue` / `fromDateTimeLocalValue`);
  - switch "Tandai sebagai Owner lifetime";
  - tombol "Reset Sesi Perangkat" dengan konfirmasi dua langkah.
- Simpan memanggil RPC `admin_update_subscription` dengan `p_source: "manual_admin"`.

#### Tab Rute Favorit

`CuratedRoutesPanel` + `RouteFormModal` + `RouteShapePreview`:

- Sumber data RPC `admin_list_curated_routes`.
- CRUD lewat `admin_upsert_curated_route` dan `admin_delete_curated_route`.
- Import GPX dilakukan di browser (`parseGpx`): Haversine untuk jarak, akumulasi elevasi
  positif, koordinat `[lat, lng]`, di-downsample ke maksimum `MAX_STORED_POINTS = 400`.
- Tipe olahraga: `cycling | run | walking | hike`; kesulitan: `easy | moderate | hard`.

#### Tab Pengumuman (Broadcast)

`AnnouncementsPanel` + `src/lib/announcements.ts`:

- Heading "Pengumuman Notifikasi App" dengan eyebrow "Broadcast".
- Form: `Judul` + `Isi Pesan`, validasi wajib isi, tombol "Kirim ke Semua Pengguna".
- Insert langsung ke `public.announcements`:
  `{ title, message, is_active: true, created_by: userId }`.
- Riwayat: `select("id, title, message, is_active, created_by, created_at")`,
  `order("created_at", { ascending: false })`; badge Aktif/Nonaktif; hapus dua langkah
  (konfirmasi 8 detik) memakai `delete().eq("id", ...)`.
- Helper `normalizeAnnouncements` menerima alias kolom (`message`/`body`/`content`/`pesan`,
  `is_active`/`active`/`published`, `created_by`/`author_id`/`user_id`), membuang baris tanpa
  id/judul, dan mengurutkan terbaru lebih dulu.
- `describeAnnouncementError` menerjemahkan error PostgREST menjadi instruksi perbaikan
  (tabel belum ada, GRANT belum aktif, RLS menolak, anon key salah).
- Catatan: pengumuman langsung aktif dan tidak bisa "ditarik"; satu-satunya koreksi adalah
  menghapus baris dari riwayat.

### `/privacy` — Kebijakan Privasi

`src/app/privacy/page.tsx`: 6 bagian (Pendahuluan & Pengelola, Data yang Dikumpulkan,
Penggunaan Data, Penyimpanan/Enkripsi/Isolasi, Hak Pengguna & Penghapusan Akun, Kontak),
canonical `/privacy`, `UPDATED_AT = "25 November 2026"`.

---

## 3. Tech stack & konfigurasi

### Dependensi (`package.json`)

| Paket | Versi | Peran |
| --- | --- | --- |
| `next` | ^16.4.6 | App Router, server components, metadata |
| `react` / `react-dom` | ^19.3.1 | UI |
| `typescript` | ^5.7.3 | Type safety |
| `tailwindcss` | ^3.4.17 | Styling utility + token tema |
| `@supabase/supabase-js` | ^2.119.2 | Auth + PostgREST + RPC |
| `leaflet` | ^1.9.4 | Peta interaktif `/beacon` |
| `@types/leaflet` | ^1.9.23 | Tipe TypeScript Leaflet (dev) |
| `lucide-react` | ^0.468.0 | Ikon |
| `@fontsource/plus-jakarta-sans` | ^5.1.0 | Font lokal (400–800) |
| `eslint` / `eslint-config-next` | ^9 / ^16 | Lint |

Script: `dev`, `build`, `start`, `lint`. Tidak ada test runner. `engines.node >= 20.9.0`.

### `next.config.mjs`

- `reactStrictMode: true`, `images.unoptimized: true`.
- Header keamanan untuk semua path: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (semua sensor
  dimatikan), HSTS 2 tahun + subdomain, `Cross-Origin-Opener-Policy:
  same-origin-allow-popups`, `X-DNS-Prefetch-Control: on`.
- CSP sengaja tidak dipasang: Supabase, Google OAuth popup, dan unduhan APK harus tetap jalan.

### Tailwind (`tailwind.config.ts`)

| Token | Nilai |
| --- | --- |
| `charcoal` | `#0D1112` (latar utama) |
| `surface` | `#141A1C` (kartu) |
| `lime` | `#B9F51E` (aksen utama) |
| `lime-soft` | `#D2FF66` |
| `lime-deep` | `#8FC10B` |
| `border-hairline` | `rgba(255,255,255,0.08)` |
| `shadow-glow` / `shadow-phone` | glow lime / bayangan bingkai HP |
| animasi | `pulse-dot`, `float`, `toast-in` |

Font stack: Plus Jakarta Sans → system UI. Utility global di `src/app/globals.css`:
`container-page` (max 1200px, padding 1.25rem → 2rem di `sm`), `eyebrow`, `card-surface`,
`btn`, `btn-lime`, `btn-ghost`, `section-divider`.

### Konfigurasi aplikasi

`src/config/site.ts` — satu sumber konten:

| Field | Nilai saat ini |
| --- | --- |
| `appVersion` | `v1.2.0` |
| `supportEmail` | `allmova.support@gmail.com` |
| `adminWhatsAppNumber` | `6285884455745` |
| `trialDays` | `14` |
| `apkDownloadUrl` | `/downloads/ALLMOVA.apk` |
| `pricing.monthly` | Rp 25.000 / bulan |
| `pricing.yearly` | Rp 240.000 / tahun (asli Rp 300.000, hemat 20%) |
| `nav` | `#fitur`, `#screenshots`, `#harga`, `#cara-instal` |

`src/config/supabase.ts` — `SUPABASE_URL` dan `SUPABASE_ANON_KEY` dibaca dari env dengan
fallback di kode; `isSupabaseConfigured` memeriksa placeholder; `getSupabaseClient()`
mengembalikan singleton dengan `persistSession: true`, `autoRefreshToken: true`,
`detectSessionInUrl: false`, atau `null` bila belum dikonfigurasi.

### Aset publik

- `public/downloads/ALLMOVA.apk` — unduhan langsung (`download="ALLMOVA.apk"`).
- `public/screenshots/{1-record,2-routes-hike,3-poster-3d,4-stiker-foto,5-profil-ftp}.*` —
  `getScreenshots()` memeriksa `png → jpg → jpeg → webp` saat build, menambahkan query
  cache-bust dari mtime+size, dan menyediakan placeholder bila belum ada.

---

## 4. Deployment Vercel

- Produksi: **https://allmova.vercel.app** (dipakai `metadataBase`, canonical, dan
  `TUTORIAL_URL` di aplikasi Android).
- Cara deploy: import repo GitHub ke Vercel → framework terdeteksi Next.js → build
  `npm run build` → tanpa konfigurasi tambahan.
- Environment variable opsional (disarankan diisi di Vercel agar tidak bergantung fallback):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `images.unoptimized: true` membuat gambar disajikan apa adanya (cocok untuk screenshot/APK
  statis dan tidak membutuhkan Image Optimization berbayar).
- Header keamanan berlaku juga di Vercel karena dipasang lewat `headers()` di Next config.

### CI keamanan (`.github/workflows/security-audit.yml`)

| Job | Trigger | Isi |
| --- | --- | --- |
| `sast-web-audit` | PR ke `main` | `npm ci`, `tsc --noEmit`, `npm run build`, `npm audit`, Gitleaks, Semgrep (report-only) |
| `dast-passive-audit` | `workflow_dispatch` | cek security headers + OWASP ZAP baseline pasif (tanpa active scan) |
| `supabase-rls-audit` | PR & dispatch | `scripts/security/verify-supabase-rls.mjs` |
| `security-report` | selalu | gabungkan artefak, `build-summary.mjs` menegakkan gerbang fatal |

Audit Supabase memakai probe non-destruktif dengan budget ~16 request: SELECT/UPDATE/DELETE
`profiles` sebagai anon, pemanggilan RPC `admin_*` dengan id nol, dan probe Storage. Temuan
kritis (RLS bocor / RPC bisa dipanggil anon) menggagalkan job; medium/low hanya dilaporkan.

---

## 5. Database & relasi

Project Supabase yang sama dipakai web dan aplikasi Android. Migrasi resmi berada di repo
`strava-3d-app/supabase/migrations/`; RPC admin dan kolom tambahan panel diprovisi manual di
SQL Editor.

### 5.1 `public.profiles`

Kolom yang dibaca/ditulis panel (`normalizeAdminUser` menerima alias):

| Kolom | Tipe | Catatan |
| --- | --- | --- |
| `id` | `uuid` | PK, sama dengan `auth.users.id` |
| `email` | `text` | |
| `display_name` | `text` | |
| `tier` | `text` | `free` \| `pro`; alias yang dibaca: `plan_tier`, `subscription_tier` |
| `pro_expires_at` | `timestamptz` | alias: `plan_expires_at`, `expires_at`, `pro_until` |
| `is_owner` | `boolean` | **gerbang akses `/admin`**; Owner = Pro lifetime |
| `subscription_source` | `text` | `trial`, `manual_admin`, dll.; tidak dibuat oleh migrasi aplikasi, disediakan lewat RPC/kolom manual |
| `active_device_id` | `text` | sesi perangkat tunggal |
| `device_updated_at` | `timestamptz` | |
| `created_at` | `timestamptz` | |

Aturan yang sudah ada di migrasi aplikasi:

- RLS aktif; policy `profiles_select_own`, `profiles_insert_own`, `profiles_update_own`
  (`auth.uid() = id`). Anon tidak bisa membaca/mengubah.
- Trigger `start_pro_trial` memberi Pro 14 hari saat baris profil dibuat.
- Trigger `protect_profile_tier` / `protect_profile_plan` menolak perubahan `tier`,
  `pro_expires_at`, dan `is_owner` dari klien biasa; perubahan hanya lewat RPC admin.
- Realtime `replica identity full` agar aplikasi mendeteksi takeover `active_device_id`.

### 5.2 `public.announcements`

Kontrak yang dipakai panel dan aplikasi:

| Kolom | Tipe | Dipakai oleh |
| --- | --- | --- |
| `id` | `uuid` PK | keduanya |
| `title` | `text` not null | keduanya |
| `message` | `text` | panel (tulis/baca) |
| `body` | `text` | aplikasi (dibaca lebih dulu, fallback ke `message`) |
| `kind` | `text` | aplikasi (`info`/`warning`/`success`/`promo`, hanya warna kartu) |
| `is_active` | `boolean` default true | keduanya |
| `created_by` | `uuid` → `auth.users(id)` | panel (audit penulis) |
| `created_at` | `timestamptz` default now() | keduanya (urut terbaru) |
| `updated_at` | `timestamptz` | trigger sentuh |

**Relasi:** `announcements.created_by → auth.users(id)`. Panel mengisi `created_by` dengan
`session.user.id`; gunakan `on delete set null` agar penghapusan akun tidak menghapus riwayat
pengumuman.

#### SQL rujukan (idempoten)

```sql
begin;

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text,
  body text,
  kind text not null default 'info'
    check (kind in ('info', 'warning', 'success', 'promo')),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrasi aplikasi memakai kolom `body`; panel membutuhkan `message`
-- dan `created_by`.
alter table public.announcements add column if not exists message text;
alter table public.announcements add column if not exists body text;
alter table public.announcements add column if not exists kind text not null default 'info';
alter table public.announcements add column if not exists is_active boolean not null default true;
alter table public.announcements add column if not exists created_by uuid
  references auth.users (id) on delete set null;
alter table public.announcements add column if not exists created_at timestamptz not null default now();
alter table public.announcements add column if not exists updated_at timestamptz not null default now();

create index if not exists announcements_active_created_idx
  on public.announcements (is_active, created_at desc);

alter table public.announcements enable row level security;

-- 1) Aplikasi (anon/authenticated) hanya membaca baris aktif.
drop policy if exists announcements_read_active on public.announcements;
create policy announcements_read_active
  on public.announcements
  for select
  to anon, authenticated
  using (is_active = true);

-- 2) Owner boleh membaca semua baris, termasuk yang nonaktif.
drop policy if exists announcements_owner_read on public.announcements;
create policy announcements_owner_read
  on public.announcements
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_owner
    )
  );

-- 3) Hanya Owner yang boleh menulis.
drop policy if exists announcements_owner_write on public.announcements;
create policy announcements_owner_write
  on public.announcements
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_owner
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_owner
    )
  );

-- 4) GRANT: baca untuk semua, tulis hanya untuk role authenticated (dibatasi RLS).
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

commit;
```

> Migrasi `20261128010000_announcements.sql` di repo aplikasi **mencabut** hak tulis
> (`revoke insert, update, delete ... from anon, authenticated`). Bila migrasi itu dijalankan
> setelah blok di atas, GRANT tulis hilang dan panel akan menampilkan pesan
> "permission denied for table". Jalankan ulang bagian GRANT/policy.

#### Pemetaan error panel → tindakan

| Pesan mentah | Arti | Tindakan |
| --- | --- | --- |
| `could not find the table` / `PGRST205` | Tabel belum dibuat | Jalankan blok `create table` |
| `permission denied for table` | GRANT tulis belum ada | `grant insert, update, delete ... to authenticated` |
| `row-level security` / `violates row-level` | Policy Owner tidak cocok | Pastikan profil Owner ada dan `is_owner = true`, lalu buat policy Owner |
| `invalid api key` | Anon key salah/placeholder | Perbaiki `src/config/supabase.ts` atau env Vercel |

### 5.3 `public.map_link_cache`

Cache permanen hasil resolve link pendek Google Maps untuk
`/api/resolve-map-link`. Baris hanya ditulis setelah koordinat akurat ditemukan
(bukan hasil `approximate` dari Photon). Endpoint membaca/menulis tabel ini
memakai `SUPABASE_SERVICE_ROLE_KEY` (server-only) lewat REST PostgREST, jadi RLS
aktif tanpa policy publik.

| Kolom | Tipe | Catatan |
| --- | --- | --- |
| `short_id` | `text` PK | id path link pendek (`maps.app.goo.gl/<id>`, `goo.gl/maps/<id>`), case-sensitive |
| `lat` | `double precision` not null | lintang pin |
| `lng` | `double precision` not null | bujur pin |
| `label` | `text` | label tampilan (maks 200 karakter) |
| `resolved_url` | `text` | URL tujuan Google saat resolve |
| `created_at` | `timestamptz` default now() | |
| `updated_at` | `timestamptz` default now() | ditulis ulang saat upsert |

#### SQL rujukan (idempoten)

```sql
begin;

create table if not exists public.map_link_cache (
  short_id text primary key,
  lat double precision not null,
  lng double precision not null,
  label text,
  resolved_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.map_link_cache enable row level security;

-- Sengaja tanpa policy: hanya service_role (bypass RLS) yang boleh baca/tulis.
revoke all on public.map_link_cache from anon, authenticated;

commit;
```

> Tanpa `SUPABASE_SERVICE_ROLE_KEY` di Vercel, endpoint tetap berjalan normal
> (cache dilewati). Jangan pernah memakai service role key di komponen client.
> Audit `scripts/security/verify-supabase-rls.mjs` (T3B-CACHE) memastikan anon
> tidak bisa menulis tabel ini; bila tabel belum dibuat, audit ditandai SKIPPED.

### 5.4 RPC `get_live_beacon`

Pembaca Beacon publik, `security definer`, diprovisi manual di Supabase (belum ada di migrasi
`strava-3d-app`). Hanya mengembalikan satu baris `public.live_beacons` yang token-nya cocok
dan belum lewat `expires_at`; token tidak dikenal menghasilkan `[]`. `grant execute` diberikan
ke `anon, authenticated` karena link memang dibuka tanpa login.

| Kolom hasil | Catatan |
| --- | --- |
| `token` | token acak, sama dengan `?t=` di URL |
| `display_name` | nama yang ditampilkan di kartu |
| `activity_type` | `cycling`/`run`/`walking`/`hike` |
| `status` | `active`/`paused`/`finished` |
| `lat`, `lng` | posisi terakhir |
| `speed_kmh`, `distance_m`, `duration_sec`, `battery_pct` | metrik terakhir |
| `track_points`, `planned_route` | `jsonb` array `[lat, lng]`, maks 150 titik |
| `updated_at`, `expires_at` | ISO timestamp |

Tabel `public.live_beacons` dan RLS-nya dibuat oleh migrasi
`20261228010000_live_beacons.sql` di repo `strava-3d-app`; halaman ini tidak pernah menulis
tabel, hanya membaca lewat RPC.

### 5.5 RPC admin

Semua RPC harus `security definer`, memeriksa `public.profiles.is_owner = auth.uid()`, dan
`grant execute ... to authenticated`. Kontrak yang dipanggil kode:

| RPC | Parameter | Dipakai di |
| --- | --- | --- |
| `admin_list_users` | – | `AdminPanel.loadUsers` |
| `admin_update_subscription` | `p_user_id`, `p_tier`, `p_pro_expires_at`, `p_is_owner`, `p_source` | `ManageUserModal` |
| `admin_reset_device_session` | `p_user_id` | `ManageUserModal` |
| `admin_list_curated_routes` | – | `CuratedRoutesPanel` |
| `admin_upsert_curated_route` | `p_id`, `p_name`, `p_city`, `p_sport_type`, `p_distance_km`, `p_elevation_gain_m`, `p_difficulty`, `p_description`, `p_is_pro`, `p_is_active`, `p_coordinates` | `RouteFormModal` |
| `admin_delete_curated_route` | `p_id` | `CuratedRoutesPanel` |

`admin_list_users` sebaiknya mengembalikan minimal: `id`, `email`, `display_name`,
`plan_tier`/`tier`, `pro_expires_at`, `is_owner`, `subscription_source`, `active_device_id`,
`created_at`, `last_sign_in_at`. Normalizer di `src/lib/admin.ts` menerima alias kolom.

---

## 6. Panduan UI/UX

### Bahasa visual

- **Tema gelap**: latar `charcoal #0D1112`, kartu `surface #141A1C` dengan border hairline
  putih 8%.
- **Aksen hijau neon** `lime #B9F51E`: CTA utama (`btn-lime`), badge aktif, ikon terpilih,
  angka statistik. `lime-soft` untuk hover, `lime-deep` untuk tekanan.
- Tipografi Plus Jakarta Sans, judul `font-extrabold` dengan tracking negatif; body
  `text-white/60`, metadata `text-white/40` atau lebih rendah.
- Radius besar (`rounded-2xl`/`rounded-3xl`) dan `shadow-glow` untuk elemen utama.
- Latar dekoratif: grid samar (`bg-grid-faint`) + glow radial lime di bagian atas halaman.

### Prinsip mobile-first

`/tutorial` dirancang untuk layar sempit karena dibuka dari aplikasi:

- Aplikasi memanggil `TUTORIAL_URL = https://allmova.vercel.app/tutorial` lewat
  `openTutorial()`: **Custom Tab** (`@capacitor/browser`) di native, `window.open` di web.
  Karena itu halaman tidak boleh mengandalkan `target="_blank"` biasa atau gestur desktop.
- Container konten `max-w-3xl`; padding halaman `container-page` (1.25rem di HP).
- Chip topik bisa digeser horizontal (`overflow-x-auto`, `no-scrollbar`, `-mx-5 px-5`) dan
  membungkus (`sm:flex-wrap`) di layar lebar.
- Accordion: target ketuk besar, `aria-expanded`, `aria-controls`, `inert` pada panel
  tertutup, `scroll-mt-24` agar judul tidak tertutup header sticky.
- CTA bantuan tampil **full width** di HP (`w-full sm:w-auto`, tinggi 48px) dan berubah menjadi
  baris di `sm`. Email di-`truncate` agar tidak memecah layout.
- Semua informasi penting tetap terbaca tanpa hover; tidak ada menu yang hanya muncul saat
  mouse di atas elemen.

### Pola admin

- Navigasi tab horizontal yang bisa digeser (`overflow-x-auto`), state aktif lime penuh.
- Tabel hanya di `lg`; di bawahnya data dirender sebagai kartu agar tidak ada scroll horizontal
  paksa.
- Modal memakai dialog dengan `aria-modal`, label, tombol tutup, dan fokus awal yang jelas.
- Feedback aksi lewat toast (`ToastViewport`, maksimum 3 toast, auto-dismiss 4,8 detik) dan
  state loading per tombol.
- Konfirmasi destruktif dua langkah (hapus pengumuman, reset sesi perangkat).

### Aksesibilitas & SEO

- Skip link tidak ada, tetapi setiap section punya heading hierarkis dan `aria-labelledby`.
- Halaman publik punya metadata lengkap (OpenGraph/Twitter, canonical); `/admin` dikecualikan
  dari indeks.
- Gambar screenshot memakai `alt` berisi judul; placeholder mencegah ikon rusak.

---

## 7. Integrasi lintas repo

| Kontrak | Landing | Aplikasi Android (`strava-3d-app`) |
| --- | --- | --- |
| Panduan | `/tutorial` (canonical, anchor topik) | `src/lib/tutorial.ts` → `TUTORIAL_URL`, `openTutorial()` membuka Custom Tab dari `AthleteProfileSheet` |
| Pengumuman | Tulis `public.announcements` (`title`, `message`, `is_active`, `created_by`) | `src/lib/announcements.ts` + `AnnouncementsContext` + `NotificationBell`: baca `is_active = true`, `created_at desc`, limit 20, alias `body`/`message`, `published_at`, `level` |
| Langganan | RPC `admin_update_subscription` (`p_source: manual_admin`) | `sync_subscription_and_device` / `claim_active_device`, lalu `planState` menggabungkan sinyal profil + RPC |
| Rute kurasi | RPC upsert dengan `p_coordinates: [lat,lng][]` | Polyline dibaca fleksibel (tuple `[lat,lng]`/`[lng,lat]`, objek, GeoJSON) |

Aturan sinkronisasi:

1. Jangan mengganti nama kolom yang sudah dibaca aplikasi tanpa memperbarui normalizer di
   kedua repo.
2. Setiap perubahan skema dicatat di `docs/MEMORY.md` dan di migrasi aplikasi.
3. URL `/tutorial` dan id topik (`rekam-gps`, `rute-3d`, dst.) dianggap kontrak publik.

### 7.1 Endpoint `GET /api/resolve-map-link`

Dipakai aplikasi Android untuk membuka link pendek tanpa WebView. CORS `*`,
`OPTIONS` 204, dan hanya host `maps.app.goo.gl` / `goo.gl/maps` yang diterima.

Urutan resolve:

1. Validasi input → 400 `not_short_link` bila bukan link pendek resmi.
2. `short_id` (`extractShortLinkId`) dicek ke `public.map_link_cache`; hit langsung
   dikembalikan sebagai `{ ok: true, lat, lng, label, cached: true }`.
3. Redirect manual (maks 5 hop, timeout per hop 5 dtk, cookie `CONSENT`, `?continue=`).
4. Koordinat dari URL tujuan: `!3d!4d`, `/@lat,lng`, query `q/ll/destination/query`,
   `/maps/search/<lat>,+<lng>`.
5. HTML tujuan hingga **3 percobaan** dengan rotasi User-Agent desktop ↔ mobile dan jeda
   ±300 ms; viewport turunan IP server (`APP_INITIALIZATION_STATE`) diabaikan.
6. `/maps/preview/place`: koordinat dibaca dari query `pb` (`!2d<lng>!3d<lat>`), lalu body
   dipindai toleran (JSON teks maupun `application/octet-stream`/protobuf, termasuk pasangan
   float64/float32 di dekat place id). Pasangan yang sama dengan viewport server ditolak.
7. Fallback terakhir: geocoding nama `/maps/place/<nama>/` ke Photon
   (`bbox=95,-11,141,6`, timeout 3 dtk), dengan percobaan kedua memakai nama yang sudah
   dipotong plus code/alamat.

Kontrak respons:

| Kondisi | Status | Body | `Cache-Control` |
| --- | --- | --- | --- |
| Akurat | 200 | `{ ok: true, resolvedUrl, lat, lng, label }` | `public, max-age=86400, s-maxage=86400` |
| Cache hit | 200 | `{ ok: true, lat, lng, label, cached: true }` | `public, max-age=86400, s-maxage=86400` |
| Perkiraan Photon | 200 | `{ ok: true, resolvedUrl, lat, lng, label, approximate: true }` | `public, max-age=300` |
| Input salah | 400 | `{ ok: false, code: "not_short_link", error, retryable: false }` | `no-store` |
| Koordinat tidak ada | 422 | `{ ok: false, code: "coords_not_found", error, retryable: true }` | `no-store` |
| Timeout upstream | 504 | `{ ok: false, code: "upstream_timeout", error, retryable: true }` | `no-store` |
| Error internal | 500 | `{ ok: false, code: "internal_error", error, retryable: true }` | `no-store` |

Seluruh alur dibatasi `TOTAL_BUDGET_MS = 9 dtk` (plus `maxDuration = 30` untuk platform),
sehingga retry/preview/geocode tidak pernah melewati batas fungsi Vercel. Hasil
`approximate` **tidak** ditulis ke cache. Env yang dibutuhkan:
`SUPABASE_SERVICE_ROLE_KEY` (opsional, server-only) dan
`SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_URL` (fallback ke nilai di `src/config/supabase.ts`).

---

## 8. Operasional, verifikasi & troubleshooting

### Checklist sebelum merge

```bash
npx tsc --noEmit
npm run build
npm run lint
npm test             # parser link pendek Google Maps
git status --short   # untuk tugas dokumentasi: hanya file .md
```

### Masalah umum

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| `/admin` menampilkan banner kuning | Anon key masih placeholder | Isi `NEXT_PUBLIC_SUPABASE_ANON_KEY` atau `src/config/supabase.ts` |
| Login sukses tapi "Akses Ditolak" | `profiles.is_owner` bukan true | Set `is_owner = true` untuk akun Owner lewat SQL Editor |
| "Fungsi RPC admin belum tersedia" | RPC belum dibuat | Jalankan SQL RPC admin (lihat bagian 5.4) |
| Tab Pengumuman error "Tabel ... belum tersedia" | `public.announcements` belum ada | Jalankan blok tabel di bagian 5.2 |
| Tab Pengumuman "permission denied" | GRANT tulis dicabut migrasi | Grant ulang `insert, update, delete` ke `authenticated` |
| Pengumuman terkirim tapi tidak muncul di HP | Baris nonaktif / cache aplikasi | Pastikan `is_active = true`; aplikasi hanya membaca baris aktif |
| Unduhan APK membuka tab baru | Atribut `download` hilang | Pertahankan `download="ALLMOVA.apk"` di tautan APK |
| Screenshot tidak muncul | Nama file/ekstensi beda | Gunakan salah satu ekstensi yang didukung di `public/screenshots/` |

### Batasan yang diketahui

- `scripts/security/verify-supabase-rls.mjs` **belum** memprobe `public.announcements`
  (hanya `profiles`, RPC admin, dan Storage). Verifikasi pengumuman masih manual.
- Tidak ada unit test di repo ini; regresi dicegah lewat typecheck, build, dan audit CI.
- Panel menulis `message`, sedangkan migrasi aplikasi membuat `body`; kolom `message` wajib
  ditambahkan agar select/insert panel berhasil.
