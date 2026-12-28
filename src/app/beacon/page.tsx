import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Radio } from "lucide-react";
import { AllmovaLogo } from "@/components/AllmovaLogo";
import { BeaconViewer } from "@/components/beacon/BeaconViewer";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: { absolute: "ALLMOVA Beacon — Live Tracking" },
  description:
    "Pantau posisi pengguna ALLMOVA secara langsung dari browser HP tanpa login dan tanpa install aplikasi. Link Beacon aktif 24 jam.",
  alternates: { canonical: "/beacon" },
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/beacon",
    siteName: siteConfig.name,
    title: "ALLMOVA Beacon — Live Tracking",
    description:
      "Posisi live pengguna ALLMOVA langsung dari browser HP. Tanpa login, tanpa install aplikasi.",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "ALLMOVA Beacon — Every Move Matters.",
      },
    ],
  },
};

function BeaconFallback() {
  return (
    <div className="flex min-h-[420px] flex-1 items-center justify-center px-4 py-10">
      <div className="text-center">
        <span
          aria-hidden="true"
          className="mx-auto block h-9 w-9 animate-spin rounded-full border-2 border-lime/20 border-t-lime"
        />
        <p className="mt-4 text-[15px] font-bold tracking-tight text-white">
          Menyiapkan Beacon…
        </p>
      </div>
    </div>
  );
}

export default function BeaconPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-charcoal">
      <header className="sticky top-0 z-50 border-b border-hairline bg-charcoal/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center justify-between gap-3">
          <AllmovaLogo href="/" size="sm" idPrefix="beacon-header" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-lime/90">
            <Radio className="h-3.5 w-3.5" strokeWidth={2.4} />
            Beacon Live
          </span>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <Suspense fallback={<BeaconFallback />}>
          <BeaconViewer />
        </Suspense>
      </main>

      <footer className="border-t border-hairline bg-[#0A0E0F]">
        <div className="container-page flex min-h-16 flex-col items-center justify-between gap-1.5 py-3 sm:flex-row sm:gap-4 sm:py-2">
          <AllmovaLogo href="/" size="sm" idPrefix="beacon-footer" />
          <Link
            href="/"
            className="group inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold text-white/45 transition-colors hover:text-white"
          >
            Dilacak secara live dengan{" "}
            <span className="text-lime/90 group-hover:text-lime">ALLMOVA</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-white/30 transition-colors group-hover:text-lime"
              strokeWidth={2.4}
            />
          </Link>
          <p className="hidden text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/25 sm:block">
            {siteConfig.tagline}
          </p>
        </div>
      </footer>
    </div>
  );
}
