import { getSupabaseClient } from "@/config/supabase";

/** Public viewer refresh rate while the beacon is still moving. */
export const BEACON_POLL_INTERVAL_MS = 15_000;
/** After this long without a write, the link looks like it lost signal. */
export const BEACON_STALE_AFTER_SEC = 120;
/** Accent used for the travelled track (matches the ALLMOVA app). */
export const BEACON_TRACK_COLOR = "#A3E635";

export type BeaconStatus = "active" | "paused" | "finished";
export type BeaconLatLng = [number, number];

export type LiveBeacon = {
  token: string | null;
  displayName: string | null;
  activityType: string | null;
  status: BeaconStatus;
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  distanceM: number | null;
  durationSec: number | null;
  batteryPct: number | null;
  trackPoints: BeaconLatLng[];
  plannedRoute: BeaconLatLng[];
  updatedAt: string | null;
  expiresAt: string | null;
};

export type BeaconFetchResult =
  | { kind: "ok"; beacon: LiveBeacon }
  | { kind: "invalid" }
  | { kind: "unconfigured" }
  | { kind: "error" };

export const BEACON_STATUS_LABEL: Record<BeaconStatus, string> = {
  active: "Sedang Bergerak",
  paused: "Berhenti Sementara",
  finished: "Aktivitas Selesai",
};

export const BEACON_STATUS_COLOR: Record<BeaconStatus, string> = {
  active: "#A3E635",
  paused: "#FACC15",
  finished: "#94A3B8",
};

type BeaconActivityMeta = {
  label: string;
  kind: "ride" | "run" | "hike" | "walk" | "other";
  usesPace: boolean;
};

const ACTIVITY_META: Record<string, BeaconActivityMeta> = {
  cycling: { label: "Ride", kind: "ride", usesPace: false },
  bike: { label: "Ride", kind: "ride", usesPace: false },
  ride: { label: "Ride", kind: "ride", usesPace: false },
  run: { label: "Run", kind: "run", usesPace: true },
  running: { label: "Run", kind: "run", usesPace: true },
  hike: { label: "Hike", kind: "hike", usesPace: true },
  hiking: { label: "Hike", kind: "hike", usesPace: true },
  walking: { label: "Jalan", kind: "walk", usesPace: true },
  walk: { label: "Jalan", kind: "walk", usesPace: true },
};

export function beaconActivityMeta(activityType: string | null): BeaconActivityMeta {
  const key = activityType?.trim().toLowerCase() ?? "";
  return ACTIVITY_META[key] ?? { label: "Aktivitas", kind: "other", usesPace: true };
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export function isValidBeaconToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(record: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return null;
}

function pickNumber(record: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function toIsoString(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    const time = Date.parse(value);
    return Number.isFinite(time) ? new Date(time).toISOString() : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const time = value < 1e12 ? value * 1000 : value;
    return new Date(time).toISOString();
  }
  return null;
}

function parseStatus(value: string | null): BeaconStatus {
  switch (value?.trim().toLowerCase()) {
    case "paused":
    case "pause":
    case "auto-paused":
      return "paused";
    case "finished":
    case "finish":
    case "ended":
    case "complete":
    case "completed":
    case "stopped":
      return "finished";
    default:
      return "active";
  }
}

function parsePoint(value: unknown): BeaconLatLng | null {
  let lat: number;
  let lng: number;

  if (Array.isArray(value) && value.length >= 2) {
    lat = Number(value[0]);
    lng = Number(value[1]);
  } else {
    const record = asRecord(value);
    if (!record) return null;
    lat = Number(record.lat ?? record.latitude);
    lng = Number(record.lng ?? record.lon ?? record.longitude);
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return [lat, lng];
}

export function parseBeaconPoints(value: unknown): BeaconLatLng[] {
  let source = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(source)) return [];

  const points: BeaconLatLng[] = [];
  for (const item of source) {
    const point = parsePoint(item);
    if (!point) continue;
    const previous = points[points.length - 1];
    if (previous && previous[0] === point[0] && previous[1] === point[1]) continue;
    points.push(point);
  }
  return points;
}

function extractRow(data: unknown): Record<string, unknown> | null {
  if (Array.isArray(data)) {
    return data.length > 0 ? asRecord(data[0]) : null;
  }
  const record = asRecord(data);
  if (!record) return null;

  for (const key of ["beacon", "live_beacon", "row"]) {
    const nested = record[key];
    if (Array.isArray(nested)) {
      return nested.length > 0 ? asRecord(nested[0]) : null;
    }
    const nestedRecord = asRecord(nested);
    if (nestedRecord) return nestedRecord;
  }

  if (record.found === false || record.ok === false) return null;
  return record;
}

/**
 * `get_live_beacon` is provisioned manually and returns a `table` row (an array
 * in PostgREST). Accept aliases so a schema tweak never blanks the public page.
 */
export function normalizeLiveBeacon(data: unknown): LiveBeacon | null {
  const row = extractRow(data);
  if (!row) return null;

  const token = pickString(row, ["token"]);
  const updatedAt = toIsoString(row.updated_at ?? row.updatedAt ?? row.last_seen_at);
  const lat = pickNumber(row, ["lat", "latitude"]);
  const lng = pickNumber(row, ["lng", "lon", "longitude"]);
  const hasPosition = lat !== null && lng !== null;
  const status = pickString(row, ["status", "state"]);

  if (!token && !updatedAt && !status && !hasPosition) return null;

  const rawTrack = row.track_points ?? row.trackPoints;
  const rawRoute = row.planned_route ?? row.plannedRoute;

  return {
    token,
    displayName: pickString(row, ["display_name", "displayName", "name"]),
    activityType: pickString(row, ["activity_type", "activityType"]),
    status: parseStatus(status),
    lat: lat !== null && Math.abs(lat) <= 90 ? lat : null,
    lng: lng !== null && Math.abs(lng) <= 180 ? lng : null,
    speedKmh: pickNumber(row, ["speed_kmh", "speedKmh"]),
    distanceM: pickNumber(row, ["distance_m", "distanceMeters"]),
    durationSec: pickNumber(row, ["duration_sec", "durationSeconds"]),
    batteryPct: pickNumber(row, ["battery_pct", "batteryPct"]),
    trackPoints: parseBeaconPoints(rawTrack),
    plannedRoute: parseBeaconPoints(rawRoute),
    updatedAt,
    expiresAt: toIsoString(row.expires_at ?? row.expiresAt),
  };
}

export function isLiveBeaconExpired(beacon: LiveBeacon, nowMs: number): boolean {
  if (!beacon.expiresAt) return false;
  return Date.parse(beacon.expiresAt) <= nowMs;
}

export async function fetchLiveBeacon(token: string): Promise<BeaconFetchResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { kind: "unconfigured" };

  try {
    const { data, error } = await supabase.rpc("get_live_beacon", { p_token: token });
    if (error) return { kind: "error" };

    const beacon = normalizeLiveBeacon(data);
    return beacon ? { kind: "ok", beacon } : { kind: "invalid" };
  } catch {
    return { kind: "error" };
  }
}

const decimalFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const preciseFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBeaconDistance(distanceM: number | null): string {
  if (distanceM === null || !Number.isFinite(distanceM) || distanceM < 0) return "—";
  const km = distanceM / 1000;
  return km < 10 ? preciseFormat.format(km) : decimalFormat.format(km);
}

export function formatBeaconDuration(durationSec: number | null): string {
  if (durationSec === null || !Number.isFinite(durationSec) || durationSec < 0) return "—";
  const total = Math.floor(durationSec);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => value.toString().padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

export function formatBeaconSpeed(speedKmh: number | null): string {
  if (speedKmh === null || !Number.isFinite(speedKmh) || speedKmh < 0) return "—";
  return decimalFormat.format(speedKmh);
}

export function formatBeaconPace(speedKmh: number | null): string {
  if (speedKmh === null || !Number.isFinite(speedKmh) || speedKmh <= 0.5) return "—";
  const secondsPerKm = Math.round(3600 / speedKmh);
  if (secondsPerKm > 2 * 3600) return "—";
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function humanAge(ageSec: number): string {
  if (ageSec < 60) return `${ageSec} detik`;
  if (ageSec < 3600) return `${Math.floor(ageSec / 60)} menit`;
  if (ageSec < 86400) return `${Math.floor(ageSec / 3600)} jam`;
  return `${Math.floor(ageSec / 86400)} hari`;
}

export type BeaconFreshness = {
  text: string;
  stale: boolean;
  ageSec: number | null;
};

export function formatBeaconFreshness(
  updatedAt: string | null,
  nowMs: number,
  status: BeaconStatus,
): BeaconFreshness {
  const parsed = updatedAt ? Date.parse(updatedAt) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    return { text: "Waktu pembaruan belum tersedia", stale: true, ageSec: null };
  }

  const ageSec = Math.max(0, Math.round((nowMs - parsed) / 1000));
  const stale = ageSec > BEACON_STALE_AFTER_SEC;

  if (!stale) {
    const phrase = ageSec < 5 ? "barusan" : `${humanAge(ageSec)} lalu`;
    return { text: `Diperbarui ${phrase}`, stale: false, ageSec };
  }

  const suffix = status === "active" ? " — mungkin sedang di area tanpa sinyal" : "";
  return { text: `Terakhir terlihat ${humanAge(ageSec)} lalu${suffix}`, stale: true, ageSec };
}
