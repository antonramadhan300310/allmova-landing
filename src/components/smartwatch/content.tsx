import type { LucideIcon } from "lucide-react";
import {
  BatteryCharging,
  Bell,
  Bike,
  Bluetooth,
  Route,
  Satellite,
  Smartphone,
} from "lucide-react";

/** Label UI aplikasi (tab, tombol, menu) di dalam teks panduan. */
function Ui({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold text-white/90">{children}</strong>;
}

export type WatchHighlight = {
  icon: LucideIcon;
  title: string;
  body: string;
};

export const watchHighlights: WatchHighlight[] = [
  {
    icon: Satellite,
    title: "Tanpa GPS di Jam",
    body: "GPS & deteksi belokan diproses di HP, jadi smartwatch/smartband tanpa GPS tetap bisa dipakai.",
  },
  {
    icon: Bluetooth,
    title: "Tanpa Pairing Khusus",
    body: "Cukup pakai koneksi Bluetooth bawaan aplikasi jam kamu.",
  },
  {
    icon: Smartphone,
    title: "Tetap Jalan Tanpa Jam",
    body: "Fitur navigasi layar & suara tetap berfungsi penuh di HP meskipun tidak memakai smartwatch.",
  },
];

export type NavigationStep = {
  number: string;
  icon: LucideIcon;
  title: string;
  content: React.ReactNode;
};

export const navigationSteps: NavigationStep[] = [
  {
    number: "1",
    icon: Bell,
    title: "Aktifkan Izin Notifikasi di Aplikasi Jam (Cukup 1x)",
    content: (
      <ul className="space-y-2">
        <li>
          Buka aplikasi pendamping jam di HP (<Ui>Mi Fitness</Ui>,{" "}
          <Ui>Galaxy Wearable</Ui>, <Ui>Zepp</Ui>, <Ui>Garmin Connect</Ui>,{" "}
          <Ui>Huawei Health</Ui>, <Ui>Da Fit</Ui>, <Ui>GloryFit</Ui>, dll.).
        </li>
        <li>
          Masuk ke menu <Ui>Notifikasi Aplikasi</Ui> lalu aktifkan{" "}
          <Ui>ALLMOVA</Ui> (atau aktifkan opsi{" "}
          <Ui>&ldquo;Other / Aplikasi Lainnya&rdquo;</Ui> pada jam budget).
        </li>
      </ul>
    ),
  },
  {
    number: "2",
    icon: Route,
    title: "Pilih Rute di ALLMOVA",
    content: (
      <ul className="space-y-2">
        <li>
          Buka tab <Ui>Record</Ui> → ketuk <Ui>Pilih Rute</Ui> → pilih rute yang
          ingin diikuti.
        </li>
        <li>
          Pastikan tombol <Ui>Notifikasi Jam / Smartwatch</Ui> pada panel
          navigasi (<Ui>GuideHud</Ui>) dalam posisi <Ui>ON</Ui>.
        </li>
      </ul>
    ),
  },
  {
    number: "3",
    icon: Bike,
    title: "Mulai Aktivitas",
    content: (
      <>
        <p>
          Pilih jenis olahraga lalu tekan <Ui>Start</Ui>. Jarak peringatan
          otomatis menyesuaikan kecepatan:
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-lime/20 bg-lime/[0.05] p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-lime/90">
              Cycling
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">
              Jam bergetar di <Ui>150 m</Ui> dan <Ui>30 m</Ui> sebelum belokan.
            </p>
          </div>
          <div className="rounded-xl border border-hairline bg-charcoal/40 p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/70">
              Run / Walk / Hike
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">
              Jam bergetar di <Ui>50 m</Ui> dan <Ui>15 m</Ui> sebelum belokan.
            </p>
          </div>
        </div>
        <p className="mt-3">
          Jika melenceng lebih dari <Ui>45 m</Ui> dari jalur, jam otomatis
          bergetar memberi peringatan keluar jalur.
        </p>
      </>
    ),
  },
  {
    number: "4",
    icon: BatteryCharging,
    title: "Tips Anti Putus",
    content: (
      <ul className="space-y-2">
        <li>
          Pastikan mode <Ui>Jangan Ganggu (Do Not Disturb)</Ui> di HP dan jam
          dalam keadaan mati.
        </li>
        <li>
          Matikan penghemat baterai (<Ui>Battery Optimization</Ui>) untuk
          aplikasi pendamping jam agar koneksi Bluetooth tetap stabil saat HP
          dikantongi.
        </li>
      </ul>
    ),
  },
];

export type SmartwatchDevice = {
  name: string;
  price: string;
  app: string;
  strength: string;
};

export const smartwatchDevices: SmartwatchDevice[] = [
  {
    name: "Xiaomi Smart Band 9 Active",
    price: "Rp 190rb – 230rb",
    app: "Mi Fitness",
    strength:
      "Koneksi & notifikasi per-aplikasi sangat stabil, sangat ringan untuk lari/gowes.",
  },
  {
    name: "Redmi Watch 3 / 5 Active",
    price: "Rp 260rb – 300rb",
    app: "Mi Fitness",
    strength:
      'Layar lebar (1.83"–2"), teks belokan dan nama jalan lega dibaca sekilas.',
  },
  {
    name: "Aolon Watch Curve / GTR",
    price: "Rp 150rb – 250rb",
    app: "Da Fit / GloryFit",
    strength:
      "Layar lengkung/lebar, tampilan notifikasi jelas untuk harga ekonomis.",
  },
  {
    name: "Advan Smartwatch S1 / SE1",
    price: "Rp 150rb – 220rb",
    app: "Da Fit / aplikasi bawaan",
    strength:
      "Garansi resmi lokal, layar cukup terang, notifikasi Bluetooth stabil.",
  },
  {
    name: "Oraimo Watch 5 Lite / Olike FW6",
    price: "Rp 150rb – 230rb",
    app: "Oraimo Health / Olike Active",
    strength:
      "Baterai awet, tahan keringat, mendukung notifikasi aplikasi Android dengan baik.",
  },
  {
    name: "itel Smartwatch ISW-O23 / ACOME AWF101",
    price: "Rp 140rb – 200rb",
    app: "Aplikasi bawaan (opsi Other)",
    strength:
      "Pilihan paling ekonomis, tahan cipratan air, cocok untuk pemakaian harian & olahraga.",
  },
];

export const budgetTips: React.ReactNode[] = [
  <>
    Pastikan aplikasi pendamping jam (seperti <Ui>Da Fit</Ui>,{" "}
    <Ui>GloryFit</Ui>, atau <Ui>FitCloudPro</Ui>) menyediakan opsi notifikasi{" "}
    <Ui>&ldquo;Other / Aplikasi Lainnya&rdquo;</Ui>.
  </>,
  <>
    Hindari jam yang aplikasinya hanya membatasi notifikasi untuk WA/IG/SMS tanpa
    opsi <Ui>Other</Ui>.
  </>,
];
