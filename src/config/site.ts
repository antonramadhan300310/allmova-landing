/**
 * ALLMOVA — pusat konfigurasi landing page.
 * Cukup edit nilai di file ini untuk memperbarui seluruh halaman.
 */

export const siteConfig = {
  name: "ALLMOVA",
  wordmark: "ΛLLMOVA",
  /** Tagline resmi branding ALLMOVA (dipakai juga oleh aplikasi Android). */
  tagline: "Every Move Matters.",
  /** Padanan Bahasa Indonesia untuk copy yang butuh terjemahan. */
  taglineId: "Setiap Gerakan Berarti.",
  description:
    "ALLMOVA merekam aktivitas Cycling, Run, Walking, dan Hike dengan GPS presisi, lalu mengubahnya menjadi animasi rute 3D sinematik serta poster media sosial.",

  /**
   * Email resmi untuk pertanyaan privasi, bantuan, dan permintaan hapus akun.
   * GANTI ALAMAT DI BARIS INI dengan email support milik Anda.
   */
  supportEmail: "allmova.support@gmail.com",

  /** Versi aplikasi Android yang sedang dirilis. */
  appVersion: "v1.2.0",

  /** Path file APK lokal di folder public (direct download). */
  apkDownloadUrl: "/downloads/ALLMOVA.apk",

  /**
   * Nomor WhatsApp admin dalam format internasional tanpa tanda "+".
   * GANTI NOMOR DI BARIS INI dengan nomor WhatsApp bisnis Anda.
   * Contoh: 6281234567890 (62 = kode negara Indonesia, tanpa spasi/tanda hubung).
   */
  adminWhatsAppNumber: "6285884455745",

  /** Masa trial Pro untuk setiap pendaftar baru. */
  trialDays: 14,

  pricing: {
    monthly: {
      label: "Bulanan",
      price: 25000,
      priceLabel: "Rp 25.000",
      period: "/ bulan",
    },
    yearly: {
      label: "Tahunan",
      price: 240000,
      priceLabel: "Rp 240.000",
      originalPrice: 300000,
      originalPriceLabel: "Rp 300.000",
      period: "/ tahun",
      perMonthLabel: "Rp 20.000",
      savingsLabel: "Hemat Rp 60.000",
      discountLabel: "Hemat 20%",
    },
  },

  nav: [
    { label: "Fitur", href: "#fitur" },
    { label: "Tampilan Aplikasi", href: "#screenshots" },
    { label: "Smartwatch", href: "/panduan-smartwatch" },
    { label: "Harga & Paket", href: "#harga" },
    { label: "Cara Instal", href: "#cara-instal" },
  ],
} as const;

export type BillingCycle = "monthly" | "yearly";

/** Link WhatsApp admin dengan pesan otomatis sesuai paket yang dipilih. */
export function getWhatsAppProUrl(billingCycle: BillingCycle): string {
  const { monthly, yearly } = siteConfig.pricing;
  const plan =
    billingCycle === "monthly"
      ? `Bulanan (${monthly.priceLabel} / bulan)`
      : `Tahunan (${yearly.priceLabel} / tahun — ${yearly.discountLabel}, setara ${yearly.perMonthLabel} / bulan)`;

  const message = [
    "Halo Admin ALLMOVA,",
    "",
    `Saya ingin berlangganan ALLMOVA Pro paket ${plan}.`,
    "Mohon informasi langkah aktivasi dan pembayarannya. Terima kasih.",
  ].join("\n");

  return `https://wa.me/${siteConfig.adminWhatsAppNumber}?text=${encodeURIComponent(
    message,
  )}`;
}

/** Link WhatsApp umum untuk footer / bantuan. */
export function getWhatsAppContactUrl(): string {
  const message =
    "Halo Admin ALLMOVA, saya ingin bertanya tentang aplikasi ALLMOVA.";
  return `https://wa.me/${siteConfig.adminWhatsAppNumber}?text=${encodeURIComponent(
    message,
  )}`;
}

export const apkDownloadUrl = siteConfig.apkDownloadUrl;
