"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Crosshair, Link2Off, RefreshCw, TriangleAlert } from "lucide-react";
import { BeaconStatusCard } from "@/components/beacon/BeaconStatusCard";
import {
  BEACON_POLL_INTERVAL_MS,
  fetchLiveBeacon,
  isLiveBeaconExpired,
  isValidBeaconToken,
  type BeaconLatLng,
  type LiveBeacon,
} from "@/lib/beacon";

const BeaconMap = dynamic(() => import("@/components/beacon/BeaconMap"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 z-0 animate-pulse bg-[radial-gradient(ellipse_at_center,#1b2426,#0d1112)]" />
  ),
});

type Phase = "loading" | "live" | "invalid" | "error";
type InvalidReason = "missing" | "malformed" | "expired" | "notfound";
type ErrorKind = "network" | "config";

const STATE_CLASS = "flex min-h-[420px] flex-1 items-center justify-center px-4 py-10";
const MAP_CLASS = "relative flex-1 min-h-[440px] w-full overflow-hidden";

function LoadingState() {
  return (
    <div className={STATE_CLASS}>
      <div className="text-center">
        <span
          aria-hidden="true"
          className="mx-auto block h-9 w-9 animate-spin rounded-full border-2 border-lime/20 border-t-lime"
        />
        <h1 className="mt-4 text-[15px] font-bold tracking-tight text-white">
          Menghubungkan ke Beacon…
        </h1>
        <p className="mt-1 text-[12.5px] text-white/40">
          Mengambil posisi terakhir pengguna.
        </p>
      </div>
    </div>
  );
}

function InvalidState({
  reason,
  onRetry,
}: {
  reason: InvalidReason;
  onRetry: () => void;
}) {
  const title =
    reason === "missing"
      ? "Link Beacon tidak lengkap"
      : reason === "malformed"
        ? "Link Beacon tidak valid"
        : "Link tidak valid atau sudah kedaluwarsa";
  const body =
    reason === "missing"
      ? "Tautan yang Anda buka tidak memuat token Beacon. Salin ulang tautan lengkap dari pengirim."
      : reason === "malformed"
        ? "Token pada tautan tidak dikenali. Pastikan seluruh tautan tersalin dengan benar."
        : reason === "expired"
          ? "Link Beacon hanya aktif 24 jam sejak dibagikan. Posisi terakhir sudah tidak bisa ditampilkan."
          : "Token Beacon tidak ditemukan di server. Kemungkinan link sudah dihentikan atau diganti.";

  return (
    <div className={STATE_CLASS}>
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-surface/70 p-6 text-center">
        <span
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-300/[0.08] text-amber-200"
        >
          <Link2Off className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <h1 className="mt-4 text-[17px] font-extrabold tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-white/50">
          {body}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {reason !== "missing" && reason !== "malformed" && (
            <button
              type="button"
              onClick={onRetry}
              className="btn-lime h-11 px-5 text-[12.5px]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.4} />
              Coba Lagi
            </button>
          )}
          <Link href="/" className="btn-ghost h-11 px-5 text-[12.5px]">
            Buka ALLMOVA
          </Link>
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-white/30">
          Minta pengirim membagikan link Beacon baru dari aplikasi ALLMOVA.
        </p>
      </div>
    </div>
  );
}

function ErrorState({
  kind,
  onRetry,
}: {
  kind: ErrorKind;
  onRetry: () => void;
}) {
  return (
    <div className={STATE_CLASS}>
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-surface/70 p-6 text-center">
        <span
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-300/[0.08] text-amber-200"
        >
          <TriangleAlert className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <h1 className="mt-4 text-[17px] font-extrabold tracking-tight text-white">
          Gagal memuat Beacon
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-white/50">
          {kind === "config"
            ? "Halaman Beacon belum terhubung ke server ALLMOVA. Coba lagi beberapa saat lagi."
            : "Periksa koneksi internet Anda, lalu muat ulang halaman ini."}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onRetry}
            className="btn-lime h-11 px-5 text-[12.5px]"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.4} />
            Coba Lagi
          </button>
          <Link href="/" className="btn-ghost h-11 px-5 text-[12.5px]">
            Buka ALLMOVA
          </Link>
        </div>
      </div>
    </div>
  );
}

export function BeaconViewer() {
  const searchParams = useSearchParams();
  const token = searchParams.get("t")?.trim() ?? "";

  // Remount per token so a new link never inherits the previous session.
  return <BeaconSession key={token} token={token} />;
}

function BeaconSession({ token }: { token: string }) {
  const tokenValid = token.length > 0 && isValidBeaconToken(token);

  const [phase, setPhase] = useState<Phase>(tokenValid ? "loading" : "invalid");
  const [invalidReason, setInvalidReason] = useState<InvalidReason>(
    token.length === 0 ? "missing" : "malformed",
  );
  const [errorKind, setErrorKind] = useState<ErrorKind>("network");
  const [beacon, setBeacon] = useState<LiveBeacon | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [recenterKey, setRecenterKey] = useState(0);

  const inFlightRef = useRef(false);
  const beaconRef = useRef<LiveBeacon | null>(null);

  const load = useCallback(async () => {
    if (!tokenValid || inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      const result = await fetchLiveBeacon(token);

      if (result.kind === "ok") {
        if (isLiveBeaconExpired(result.beacon, Date.now())) {
          beaconRef.current = null;
          setBeacon(null);
          setInvalidReason("expired");
          setPhase("invalid");
          return;
        }
        beaconRef.current = result.beacon;
        setBeacon(result.beacon);
        setNow(Date.now());
        setPhase("live");
        return;
      }

      if (result.kind === "invalid") {
        beaconRef.current = null;
        setBeacon(null);
        setInvalidReason("notfound");
        setPhase("invalid");
        return;
      }

      // A failed refresh must not wipe a beacon that is already on screen:
      // the relative timestamp shows that the phone lost signal.
      if (!beaconRef.current) {
        setErrorKind(result.kind === "unconfigured" ? "config" : "network");
        setPhase("error");
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [token, tokenValid]);

  useEffect(() => {
    void load();
  }, [load]);

  const status = beacon?.status ?? null;

  useEffect(() => {
    if (phase !== "live" || !status || status === "finished") return;
    const timer = window.setInterval(() => {
      void load();
    }, BEACON_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [phase, status, load]);

  useEffect(() => {
    if (phase !== "live") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const retry = () => {
    setPhase("loading");
    void load();
  };

  if (phase === "loading") return <LoadingState />;

  if (phase === "invalid") {
    return <InvalidState reason={invalidReason} onRetry={retry} />;
  }

  if (phase === "error") {
    return <ErrorState kind={errorKind} onRetry={retry} />;
  }

  if (!beacon) return <LoadingState />;

  const current: BeaconLatLng | null =
    beacon.lat !== null && beacon.lng !== null ? [beacon.lat, beacon.lng] : null;

  return (
    <div className={MAP_CLASS}>
      <BeaconMap
        className="absolute inset-0 z-0 h-full w-full"
        trackPoints={beacon.trackPoints}
        plannedRoute={beacon.plannedRoute}
        current={current}
        status={beacon.status}
        recenterKey={recenterKey}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end p-3 sm:p-4">
        <button
          type="button"
          onClick={() => {
            if (current) setRecenterKey((key) => key + 1);
          }}
          disabled={!current}
          aria-label="Pusatkan peta ke posisi terkini"
          title="Pusatkan ke posisi terkini"
          className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-charcoal/[0.88] text-white/80 shadow-[0_12px_30px_-12px_rgba(0,0,0,0.9)] backdrop-blur transition-colors hover:border-lime/40 hover:text-lime active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Crosshair className="h-5 w-5" strokeWidth={2.2} />
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 pb-4 sm:p-4">
        <BeaconStatusCard beacon={beacon} now={now} />
      </div>
    </div>
  );
}
