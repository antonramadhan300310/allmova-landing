import Link from "next/link";
import { ArrowRight, Watch } from "lucide-react";
import { watchHighlights } from "@/components/smartwatch/content";
import { TurnNotification, WatchFrame } from "@/components/smartwatch/WatchPreview";

export function SmartwatchTeaser() {
  return (
    <section id="smartwatch" className="relative scroll-mt-24 py-20 md:py-24">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] border border-hairline bg-surface/60 p-6 sm:p-8 lg:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle_at_center,rgba(213,255,36,0.16),transparent_70%)] blur-2xl"
          />
          <div className="grid gap-9 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
            <div>
              <p className="eyebrow">Navigasi Smartwatch</p>
              <h2 className="mt-3 text-[1.7rem] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[2.1rem]">
                Petunjuk arah langsung di{" "}
                <span className="text-lime">smartwatch</span> murah
              </h2>
              <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-white/55">
                GPS tetap diproses di HP, petunjuk belokan tampil di jam lewat
                Bluetooth biasa. Tanpa GPS di jam, tanpa pairing khusus.
              </p>

              <ul className="mt-5 flex flex-wrap gap-2">
                {watchHighlights.map(({ icon: Icon, title }) => (
                  <li
                    key={title}
                    className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-charcoal/40 px-3 py-1.5 text-[11.5px] font-semibold text-white/60"
                  >
                    <Icon className="h-3.5 w-3.5 text-lime" strokeWidth={2.3} />
                    {title}
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/panduan-smartwatch"
                  className="btn-lime h-11 px-5 text-[13px]"
                >
                  Buka Panduan Smartwatch
                  <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
                </Link>
                <span className="text-[11.5px] font-medium text-white/40">
                  Termasuk daftar jam &lt; Rp 300rb
                </span>
              </div>
            </div>

            <div className="mx-auto w-full max-w-[280px] lg:max-w-none">
              <WatchFrame caption="Pratinjau notifikasi di jam">
                <TurnNotification />
                <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-hairline bg-white/[0.03] p-2.5">
                  <Watch
                    className="h-4 w-4 shrink-0 text-lime"
                    strokeWidth={2.2}
                  />
                  <span className="text-[11.5px] font-semibold text-white/65">
                    6 rekomendasi jam &lt; Rp 300rb
                  </span>
                </div>
              </WatchFrame>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
