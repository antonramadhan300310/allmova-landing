import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bluetooth,
  Download,
  Satellite,
  Smartphone,
  Watch,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { AllmovaLogo } from "@/components/AllmovaLogo";
import { SmartwatchGuide } from "@/components/smartwatch/SmartwatchGuide";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: { absolute: "Panduan Navigasi Smartwatch — ALLMOVA" },
  description:
    "Cara mengaktifkan petunjuk arah ALLMOVA di smartwatch/smartband Android tanpa GPS, plus daftar jam kompatibel di bawah Rp 300.000 lengkap dengan aplikasi pendampingnya.",
  alternates: { canonical: "/panduan-smartwatch" },
  openGraph: {
    type: "article",
    locale: "id_ID",
    url: "/panduan-smartwatch",
    siteName: siteConfig.name,
    title: "Panduan Navigasi Smartwatch — ALLMOVA",
    description:
      "Penunjuk arah langsung di smartwatch: tanpa GPS di jam, tanpa pairing khusus, dan daftar smartwatch kompatibel di bawah Rp 300.000.",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Panduan Navigasi Smartwatch ALLMOVA — Every Move Matters.",
      },
    ],
  },
};

const quickLinks = [
  { href: "#ringkasan", label: "Ringkasan Fitur" },
  { href: "#langkah", label: "Petunjuk Penggunaan" },
  { href: "#perangkat", label: "Daftar Smartwatch" },
];

export default function SmartwatchGuidePage() {
  return (
    <div className="relative flex min-h-screen flex-col bg-charcoal">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] overflow-hidden"
      >
        <div className="absolute inset-0 bg-grid-faint bg-[size:64px_64px] opacity-[0.5] [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_72%)]" />
        <div className="absolute -top-40 left-1/2 h-[420px] w-[700px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(213,255,36,0.14),transparent_65%)] blur-3xl" />
      </div>

      <header className="sticky top-0 z-50 border-b border-hairline bg-charcoal/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.02] px-3 py-2 text-[12.5px] font-semibold text-white/75 transition-colors hover:border-white/25 hover:bg-white/[0.06] hover:text-white sm:px-4 sm:text-[13px]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2.4} />
            <span className="whitespace-nowrap">Kembali ke Beranda</span>
          </Link>
          <AllmovaLogo href="/" size="sm" idPrefix="smartwatch" />
        </div>
      </header>

      <main className="flex-1">
        <div className="container-page pb-16 pt-8 sm:pt-12">
          <div className="mx-auto max-w-4xl">
            <span className="eyebrow">Panduan Navigasi Smartwatch</span>
            <h1 className="mt-3 max-w-2xl text-[2rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.6rem]">
              Penunjuk Arah Langsung di{" "}
              <span className="text-lime">Smartwatch</span>
            </h1>
            <p className="mt-3.5 max-w-2xl text-[14px] leading-relaxed text-white/60 sm:text-[15px]">
              Belok kanan, keluar jalur, kembali ke rute — semua tampil di
              pergelangan tangan lewat notifikasi Bluetooth biasa. Tidak perlu
              jam mahal, tidak perlu GPS di jam.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/[0.07] px-3 py-1.5 text-[11px] font-semibold text-lime/90">
                <Smartphone className="h-3.5 w-3.5" strokeWidth={2.4} />
                Android · {siteConfig.appVersion}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-[11px] font-semibold text-white/55">
                <Satellite className="h-3.5 w-3.5 text-lime/80" strokeWidth={2.4} />
                Tanpa GPS di jam
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-[11px] font-semibold text-white/55">
                <Bluetooth className="h-3.5 w-3.5 text-lime/80" strokeWidth={2.4} />
                Bluetooth bawaan aplikasi jam
              </span>
            </div>

            <div className="no-scrollbar mt-6 -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {quickLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.02] px-3.5 py-2 text-[12px] font-semibold text-white/60 transition-colors hover:border-lime/40 hover:bg-lime/[0.08] hover:text-lime"
                >
                  {link.label}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
                </a>
              ))}
            </div>

            <div className="mt-10">
              <SmartwatchGuide />
            </div>

            <section
              aria-labelledby="cta-title"
              className="mt-10 rounded-3xl border border-hairline bg-surface/70 p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-lime/20 bg-lime/[0.08] text-lime"
                >
                  <Watch className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <h2
                    id="cta-title"
                    className="text-base font-bold tracking-tight text-white sm:text-[17px]"
                  >
                    Belum punya smartwatch?
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
                    Navigasi layar & suara tetap berfungsi penuh di HP. Unduh
                    ALLMOVA, pilih rute, lalu ikuti petunjuk arah langsung dari
                    layar — tanpa jam sekalipun.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={siteConfig.apkDownloadUrl}
                  download="ALLMOVA.apk"
                  className="btn-lime h-12 w-full px-4 text-[13px] sm:w-auto"
                >
                  <Download className="h-4 w-4 shrink-0" strokeWidth={2.4} />
                  Download APK ({siteConfig.appVersion})
                </a>
                <Link
                  href="/tutorial"
                  className="btn-ghost h-12 w-full px-4 text-[13px] sm:w-auto"
                >
                  <span>Panduan Penggunaan Lengkap</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-lime" strokeWidth={2.2} />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
