import { AlertTriangle, CheckCircle2, CornerUpRight, MapPin } from "lucide-react";

export function WatchFrame({
  caption,
  children,
}: {
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="rounded-[2rem] border border-hairline bg-gradient-to-b from-white/[0.06] to-transparent p-2.5">
      <div className="rounded-[1.5rem] bg-[#0A0E0F] p-3 ring-1 ring-inset ring-white/[0.06]">
        <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.2em] text-white/30">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-dot" />
            ALLMOVA
          </span>
          <span className="font-mono">10:42</span>
        </div>
        <div className="mt-2.5">{children}</div>
      </div>
      <figcaption className="mt-2 text-center text-[10.5px] font-medium text-white/35">
        {caption}
      </figcaption>
    </figure>
  );
}

export function TurnNotification() {
  return (
    <div className="rounded-2xl border border-lime/25 bg-lime/[0.07] p-3.5">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-charcoal"
        >
          <CornerUpRight className="h-5 w-5" strokeWidth={2.6} />
        </span>
        <div className="min-w-0">
          <p className="text-[14.5px] font-extrabold leading-tight tracking-tight text-white">
            150 m • Belok Kanan
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] leading-snug text-white/55">
            <MapPin className="h-3 w-3 shrink-0 text-lime" strokeWidth={2.4} />
            Jl. Cibeureum • Sisa 6.4 km
          </p>
        </div>
      </div>
    </div>
  );
}

function OffRouteNotification() {
  return (
    <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] p-3.5">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"
        >
          <AlertTriangle className="h-5 w-5" strokeWidth={2.4} />
        </span>
        <p className="text-[14.5px] font-extrabold leading-tight tracking-tight text-white">
          Keluar Jalur
        </p>
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-white/[0.08] pt-2.5">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-lime" strokeWidth={2.4} />
        <p className="text-[12.5px] font-semibold text-white/75">
          Kembali ke Rute
        </p>
      </div>
    </div>
  );
}

export function WatchPreview() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <WatchFrame caption="Pratinjau notifikasi belokan">
        <TurnNotification />
      </WatchFrame>
      <WatchFrame caption="Pratinjau peringatan keluar jalur">
        <OffRouteNotification />
      </WatchFrame>
    </div>
  );
}
