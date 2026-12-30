# ALLMOVA — Video Komersial Vertikal 24 Detik

Proyek Remotion terisolasi untuk video pengenalan ALLMOVA (Reels / TikTok / Shorts).
Semua dependensi video tinggal di folder ini; `package.json`, `next.config.mjs`, dan kode
web utama di root **tidak** disentuh sehingga deploy Vercel tidak terpengaruh.

Hasil render: **`out/allmova-intro-24s.mp4`** — 1080 × 1920, 30 fps, 720 frame, 24,000 dtk,
H.264 High / `yuv420p` / BT.709, tanpa audio (siap dipadukan dengan trending audio).
Versi bersuara: **`out/allmova-intro-24s-vo.mp4`** — video sama (stream video di-copy) plus
voiceover Bahasa Indonesia, AAC 192 kbps / 48 kHz.

## Perintah

```bash
cd promo-video
npm install
npm run render      # → out/allmova-intro-24s.mp4
npm run voiceover   # → out/allmova-intro-24s-vo.mp4 (butuh ffmpeg + edge-tts)
npm run studio      # pratinjau interaktif di Remotion Studio
npm run typecheck
```

## Voiceover (TTS)

`npm run voiceover` menjalankan `scripts/add-voiceover.py`: 6 kalimat Bahasa Indonesia
dibangkitkan dengan `edge-tts` memakai suara laki-laki `id-ID-ArdiNeural` pada `rate="+8%"`,
satu klip per scene. Prasyarat di mesin lokal: `ffmpeg`/`ffprobe` dan
`pip install edge-tts`.

| Scene | Mulai | Jatah | Kalimat |
| --- | --- | --- | --- |
| 1 | 0,0 dtk | 2,9 dtk | "Gowes, lari, hiking, tapi rekamannya gitu-gitu aja?" |
| 2 | 3,0 dtk | 3,9 dtk | "Kenalan sama Allmova! GPS akurat, plus Live Beacon gratis biar keluarga tetap tenang." |
| 3 | 7,0 dtk | 3,9 dtk | "Anti nyasar di jalur baru, lengkap dengan rute kurasi dan penunjuk arah langsung ke smartwatch." |
| 4 | 11,0 dtk | 4,9 dtk | "Pamerin rute makin keren pakai Three D Flyover dan poster aktivitas otomatis." |
| 5 | 16,0 dtk | 3,9 dtk | "Siap jadi story dalam satu tap, dengan stiker transparan dan analisa performa lengkap." |
| 6 | 20,0 dtk | 3,9 dtk | "Download gratis sekarang di allmova dot vercel dot app!" |

Alur skrip: TTS → pangkas jeda senyap awal/akhir dan rapatkan jeda internal (edge-tts
menyisipkan jeda ±40% durasi) → jika klip masih melewati 97% jatah scene, percepat dengan
`atempo` → `adelay` tiap klip ke posisi waktunya → `amix` → `loudnorm` (`I=-16`, `TP=-1.5`,
`LRA=11`) → mux `-c:v copy -c:a aac -b:a 192k -ar 48000 -shortest`. Audio sengaja dipad
0,2 dtk lebih panjang dari video agar `-shortest` tidak memotong frame video.
Klip antara disimpan di `voiceover/` (diabaikan git); video tanpa suara tidak diubah. Folder
`out/` dikecualikan oleh `.gitignore` root, jadi hasilnya ditambahkan manual dengan
`git add -f out/allmova-intro-24s-vo.mp4` bila ingin ikut di-commit.

`npm run render` menjalankan `scripts/render.mjs` (bundle `@remotion/bundler` +
`renderMedia` dari `@remotion/renderer`) dengan setelan tetap: `codec=h264`,
`pixelFormat=yuv420p`, `crf=18`, `imageFormat=jpeg`, `colorSpace=bt709`, `concurrency=3`
(bisa dioverride lewat env `REMOTION_CONCURRENCY`). Render pertama mengunduh
*Chrome Headless Shell* (~102 MB) ke `node_modules/.remotion`.

## Storyboard (720 frame @ 30 fps)

| Scene | Frame | Detik | Isi |
| --- | --- | --- | --- |
| 1 Hook | 0–90 | 0–3 | "Gowes, lari, hiking..." / "tapi rekamannya gitu-gitu aja?" (tipografi kinetik) |
| 2 Intro + Record | 90–210 | 3–7 | Mockup 3D tilt `1-record.png`, badge `● LIVE BEACON GRATIS`, "Kenalan sama ALLMOVA." |
| 3 Rute + Smartwatch | 210–330 | 7–11 | Geser layar ke `2-routes-hike.png`, kartu notifikasi "150m • Belok Kanan" |
| 4 Hero 3D | 330–480 | 11–16 | Zoom + parallax `3-poster-3d.png`, kilau limau tepi layar |
| 5 Showcase | 480–600 | 16–20 | Dua mockup: `4-stiker-foto.png` & `5-profil-ftp.png` |
| 6 CTA | 600–720 | 20–24 | Logo + wordmark, "Download Gratis Sekarang", pill `allmova.vercel.app` |

Batas scene memakai overlap 8 frame (`CROSSFADE`) agar perpindahan terasa silang-menyilang,
bukan potongan kaku. Semua scene memakai `spring()` dengan tiga preset di `src/theme.ts`.

## Struktur

```
promo-video/
  src/
    index.ts             registerRoot
    Root.tsx             <Composition id="AllmovaIntro" /> 1080x1920 @30fps, 720 frame
    Video.tsx            timeline + Sequence per scene + crossfade
    theme.ts             palet, safe zone, timing, preset spring
    brand.ts             re-export mark/wordmark dari src/lib/allmovaBrand.ts
    fonts.ts             pemuat Plus Jakarta Sans (FontFace + delayRender)
    components/          Background, PhoneMockup, TitleBlock, Text, SceneShell, AllmovaMark
    scenes/              SceneHook, SceneIntro, SceneRoutes, SceneHero, SceneShowcase, SceneCta
  public/
    screenshots/         salinan aset dari ../public/screenshots
    fonts/               Plus Jakarta Sans 400–800 (subset latin, woff2)
  scripts/render.mjs     bundle + renderMedia
  scripts/add-voiceover.py  TTS id-ID-ArdiNeural + mux audio
  out/allmova-intro-24s.mp4
  out/allmova-intro-24s-vo.mp4
```

## Catatan desain

- Palet video: latar `#0A0A0A`, teks `#FFFFFF`, sekunder `#A1A1AA`, aksen `#A3E635`.
  (Landing memakai `#B9F51E`; brief komersial meminta `#A3E635` — bentuk mark tetap
  identik karena path diambil langsung dari `src/lib/allmovaBrand.ts`.)
- Safe zone Reels/TikTok: konten teks berada di `y 250–1620` dengan margin kiri 84 px dan
  kanan 120 px, sehingga tidak tertutup ikon/caption aplikasi.
- Wordmark video memakai "ALLMOVA" (huruf latin penuh) agar tidak bergantung pada glyph
  Yunani `Λ` yang tidak ada di subset font latin.
- Aset screenshot disalin ke `public/screenshots` supaya build video mandiri; sumber
  kebenarannya tetap `public/screenshots` di root repo.
