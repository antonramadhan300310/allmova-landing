import { Info, Lightbulb, Watch } from "lucide-react";
import {
  budgetTips,
  navigationSteps,
  smartwatchDevices,
  watchHighlights,
} from "@/components/smartwatch/content";
import { WatchPreview } from "@/components/smartwatch/WatchPreview";

export function SmartwatchGuide() {
  return (
    <div className="flex flex-col gap-14 sm:gap-16">
      <section id="ringkasan" aria-labelledby="ringkasan-title" className="scroll-mt-24">
        <h2
          id="ringkasan-title"
          className="text-[1.35rem] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[1.6rem]"
        >
          Kenapa ini bekerja di jam murah
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-white/50">
          ALLMOVA mengirim petunjuk arah sebagai notifikasi biasa. Semua
          pemrosesan berat ada di HP, jadi jam hanya perlu meneruskan notifikasi.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {watchHighlights.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="group relative overflow-hidden rounded-3xl border border-hairline bg-surface/70 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-lime/25 hover:bg-surface"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-[radial-gradient(circle_at_center,rgba(213,255,36,0.14),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-hairline bg-charcoal/70 text-lime transition-colors group-hover:border-lime/30 group-hover:bg-lime/10">
                <Icon className="h-5 w-5" strokeWidth={2.1} />
              </div>
              <h3 className="mt-4 text-[15px] font-bold tracking-tight text-white">
                {title}
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/50">
                {body}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-8">
          <p className="eyebrow">Contoh tampilan notifikasi</p>
          <div className="mt-3">
            <WatchPreview />
          </div>
        </div>
      </section>

      <section id="langkah" aria-labelledby="langkah-title" className="scroll-mt-24">
        <p className="eyebrow">Petunjuk Penggunaan</p>
        <h2
          id="langkah-title"
          className="mt-3 text-[1.35rem] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[1.6rem]"
        >
          Aktifkan navigasi jam dalam 4 langkah
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-white/50">
          Cukup atur sekali di aplikasi jam, lalu setiap kali merekam aktivitas
          dengan rute, petunjuk arah otomatis muncul di pergelangan tangan.
        </p>

        <ol className="mt-6 flex flex-col gap-3.5">
          {navigationSteps.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.number}
                className="rounded-3xl border border-hairline bg-surface/70 p-5 transition-colors duration-300 hover:border-lime/20 sm:p-6"
              >
                <div className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-lime/20 bg-lime/[0.08] text-lime"
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.1} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-hairline bg-charcoal font-mono text-[10px] font-bold text-lime">
                      {step.number}
                    </span>
                  </span>
                  <h3 className="pt-1 text-[14.5px] font-bold leading-snug tracking-[-0.01em] text-white sm:text-[15.5px]">
                    {step.title}
                  </h3>
                </div>
                <div className="mt-3 pl-0 text-[13px] leading-relaxed text-white/60 sm:pl-[3.6rem]">
                  {step.content}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section id="perangkat" aria-labelledby="perangkat-title" className="scroll-mt-24">
        <p className="eyebrow">Daftar Kompatibel</p>
        <h2
          id="perangkat-title"
          className="mt-3 text-[1.35rem] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[1.6rem]"
        >
          Smartwatch kompatibel di bawah{" "}
          <span className="text-lime">Rp 300.000</span>
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-white/50">
          Rekomendasi jam ekonomis yang sudah terbukti meneruskan notifikasi
          ALLMOVA dengan baik.
        </p>

        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-hairline bg-surface/60 p-4">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-lime"
            strokeWidth={2.2}
          />
          <p className="text-[12.5px] leading-relaxed text-white/60">
            Hampir <strong className="font-semibold text-white/90">semua
            smartwatch/smartband Android</strong> kompatibel — termasuk Garmin,
            Samsung, Amazfit, Huawei, dan Xiaomi. Cukup pastikan aplikasi
            pendampingnya bisa meneruskan notifikasi ke jam.
          </p>
        </div>

        {/* Desktop / tablet: tabel */}
        <div className="mt-4 hidden overflow-hidden rounded-3xl border border-hairline bg-surface/50 md:block">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">
              Daftar smartwatch kompatibel di bawah Rp 300.000 beserta aplikasi
              pendamping dan keunggulannya untuk ALLMOVA.
            </caption>
            <thead>
              <tr className="border-b border-hairline bg-white/[0.03]">
                <th
                  scope="col"
                  className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45"
                >
                  Smartwatch / Smartband
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45"
                >
                  Kisaran Harga
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45"
                >
                  Aplikasi Pendamping
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45"
                >
                  Keunggulan untuk ALLMOVA
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {smartwatchDevices.map((device) => (
                <tr
                  key={device.name}
                  className="align-top transition-colors hover:bg-white/[0.03]"
                >
                  <th
                    scope="row"
                    className="px-4 py-3.5 text-[13px] font-semibold text-white"
                  >
                    {device.name}
                  </th>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="inline-flex rounded-full border border-lime/25 bg-lime/[0.08] px-2.5 py-1 text-[11px] font-bold text-lime">
                      {device.price}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[12.5px] font-medium text-white/70">
                    {device.app}
                  </td>
                  <td className="px-4 py-3.5 text-[12.5px] leading-relaxed text-white/50">
                    {device.strength}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile: kartu */}
        <div className="mt-4 flex flex-col gap-3 md:hidden">
          {smartwatchDevices.map((device) => (
            <article
              key={device.name}
              className="rounded-2xl border border-hairline bg-surface/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[13.5px] font-bold leading-snug text-white">
                  {device.name}
                </h3>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-lime/25 bg-lime/[0.08] px-2.5 py-1 text-[10.5px] font-bold text-lime">
                  {device.price}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-white/50">
                <Watch className="h-3.5 w-3.5 shrink-0 text-lime/80" strokeWidth={2.2} />
                {device.app}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-white/55">
                {device.strength}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-5 rounded-3xl border border-lime/20 bg-lime/[0.05] p-5">
          <p className="flex items-start gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-lime/90">
            <Lightbulb className="mt-px h-4 w-4 shrink-0" strokeWidth={2.3} />
            Tips Memilih Jam Budget Lain (SKMEI, Timever, dll.)
          </p>
          <ul className="mt-3 space-y-2">
            {budgetTips.map((tip, index) => (
              <li
                key={index}
                className="flex gap-2.5 text-[13px] leading-relaxed text-white/60"
              >
                <span
                  aria-hidden="true"
                  className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-lime/70"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-lime/15 pt-3 text-[11.5px] italic leading-relaxed text-white/40">
            Catatan: harga bersifat kisaran pasaran online dan dapat berubah
            sewaktu-waktu.
          </p>
        </div>
      </section>
    </div>
  );
}
