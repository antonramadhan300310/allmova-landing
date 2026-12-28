import {
  Activity,
  BatteryMedium,
  Bike,
  Footprints,
  Gauge,
  Mountain,
  Route,
  Timer,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import {
  BEACON_STATUS_LABEL,
  beaconActivityMeta,
  formatBeaconDistance,
  formatBeaconDuration,
  formatBeaconFreshness,
  formatBeaconPace,
  formatBeaconSpeed,
  type BeaconStatus,
  type LiveBeacon,
} from "@/lib/beacon";

const STATUS_BADGE_CLASS: Record<BeaconStatus, string> = {
  active: "border-lime/35 bg-lime/[0.12] text-lime",
  paused: "border-amber-300/35 bg-amber-300/[0.12] text-amber-200",
  finished: "border-white/15 bg-white/[0.05] text-white/55",
};

const STATUS_DOT_CLASS: Record<BeaconStatus, string> = {
  active: "bg-lime animate-pulse-dot",
  paused: "bg-amber-300 animate-pulse-dot",
  finished: "bg-white/40",
};

function initials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return "A";
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function StatTile({
  label,
  value,
  unit,
  icon: Icon,
  valueClassName = "text-white",
}: {
  label: string;
  value: string;
  unit?: string;
  icon: LucideIcon;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-2xl border border-hairline bg-white/[0.025] px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/35">
        <Icon className="h-3 w-3 shrink-0" strokeWidth={2.4} />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={`mt-1.5 flex items-baseline gap-1 text-[19px] font-extrabold leading-none tracking-tight ${valueClassName}`}
      >
        <span className="truncate">{value}</span>
        {unit && (
          <span className="shrink-0 text-[10px] font-semibold text-white/40">
            {unit}
          </span>
        )}
      </dd>
    </div>
  );
}

export function BeaconStatusCard({
  beacon,
  now,
}: {
  beacon: LiveBeacon;
  now: number;
}) {
  const activity = beaconActivityMeta(beacon.activityType);
  const freshness = formatBeaconFreshness(beacon.updatedAt, now, beacon.status);
  const displayName = beacon.displayName?.trim() || "Pengguna ALLMOVA";
  const battery =
    beacon.batteryPct === null
      ? null
      : Math.min(100, Math.max(0, Math.round(beacon.batteryPct)));
  const speedValue = activity.usesPace
    ? formatBeaconPace(beacon.speedKmh)
    : formatBeaconSpeed(beacon.speedKmh);

  const ActivityIcon =
    activity.kind === "ride"
      ? Bike
      : activity.kind === "hike"
        ? Mountain
        : activity.kind === "run" || activity.kind === "walk"
          ? Footprints
          : Activity;

  return (
    <section
      aria-label="Statistik Beacon"
      className="pointer-events-auto mx-auto w-full max-w-2xl rounded-[1.75rem] border border-white/10 bg-charcoal/[0.94] p-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-lime/20 bg-lime/[0.08] text-[13px] font-extrabold text-lime"
        >
          {initials(displayName)}
          <span className="absolute -bottom-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full border border-charcoal bg-surface text-lime shadow-[0_0_0_1px_rgba(255,255,255,0.06)]">
            <ActivityIcon className="h-3 w-3" strokeWidth={2.4} />
          </span>
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h1 className="max-w-full truncate text-[15.5px] font-extrabold tracking-tight text-white sm:text-base">
              {displayName}
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/45">
              {activity.label}
            </span>
          </div>

          <span
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] ${STATUS_BADGE_CLASS[beacon.status]}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_CLASS[beacon.status]}`}
            />
            {BEACON_STATUS_LABEL[beacon.status]}
          </span>
        </div>
      </div>

      <dl
        className={`mt-4 grid grid-cols-2 gap-2 ${
          battery === null ? "sm:grid-cols-3" : "sm:grid-cols-4"
        }`}
      >
        <StatTile
          label="Jarak"
          value={formatBeaconDistance(beacon.distanceM)}
          unit="km"
          icon={Route}
        />
        <StatTile
          label="Durasi"
          value={formatBeaconDuration(beacon.durationSec)}
          icon={Timer}
        />
        <StatTile
          label={activity.usesPace ? "Pace" : "Kecepatan"}
          value={speedValue}
          unit={activity.usesPace ? "/km" : "km/jam"}
          icon={Gauge}
        />
        {battery !== null && (
          <StatTile
            label="Sisa Baterai"
            value={String(battery)}
            unit="%"
            icon={BatteryMedium}
            valueClassName={battery <= 20 ? "text-amber-300" : "text-white"}
          />
        )}
      </dl>

      <div
        className={`mt-3 flex items-start gap-1.5 text-[11.5px] leading-snug ${
          freshness.stale ? "text-amber-300/90" : "text-white/40"
        }`}
      >
        {freshness.stale ? (
          <WifiOff className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
        ) : (
          <Wifi className="mt-px h-3.5 w-3.5 shrink-0 text-lime/70" strokeWidth={2.2} />
        )}
        <p>{freshness.text}</p>
      </div>
    </section>
  );
}
