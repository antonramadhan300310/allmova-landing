/**
 * Cache permanen `public.map_link_cache` untuk endpoint `/api/resolve-map-link`.
 *
 * Hanya dipakai di server (route handler). Kunci tulis memakai
 * `SUPABASE_SERVICE_ROLE_KEY` yang **tidak boleh** diekspos ke klien; bila env
 * belum diisi atau Supabase menolak, semua fungsi di sini gagal secara diam
 * (graceful) sehingga resolver tetap berjalan tanpa cache.
 */

import { SUPABASE_URL } from "@/config/supabase";
import { isValidLatLng } from "@/lib/mapLink";

export type CachedMapLink = {
  lat: number;
  lng: number;
  label: string | null;
};

export type MapLinkCacheEntry = CachedMapLink & { resolvedUrl?: string | null };

const TABLE = "map_link_cache";
const CACHE_TIMEOUT_MS = 2_000;
const MAX_LABEL_LENGTH = 200;

type ServiceConfig = { url: string; key: string };

function serviceConfig(): ServiceConfig | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) return null;

  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    SUPABASE_URL
  ).trim();
  if (!url) return null;

  return { url: url.replace(/\/+$/, ""), key };
}

function readCoordinates(row: unknown): CachedMapLink | null {
  if (!row || typeof row !== "object") return null;

  const record = row as Record<string, unknown>;
  const lat = Number(record.lat);
  const lng = Number(record.lng);
  if (!isValidLatLng(lat, lng)) return null;

  const label =
    typeof record.label === "string" && record.label.trim()
      ? record.label.trim().slice(0, MAX_LABEL_LENGTH)
      : null;
  return { lat, lng, label };
}

/** Returns the cached pin for a short id, or null when unavailable. */
export async function readMapLinkCache(
  shortId: string,
): Promise<CachedMapLink | null> {
  const config = serviceConfig();
  if (!config || !shortId) return null;

  const params = new URLSearchParams({
    short_id: `eq.${shortId}`,
    select: "lat,lng,label",
    limit: "1",
  });

  try {
    const response = await fetch(`${config.url}/rest/v1/${TABLE}?${params}`, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(CACHE_TIMEOUT_MS),
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const rows: unknown = await response.json();
    return Array.isArray(rows) ? readCoordinates(rows[0]) : null;
  } catch {
    return null;
  }
}

/** Upserts an accurate pin; never throws and never stores approximations. */
export async function writeMapLinkCache(
  shortId: string,
  entry: MapLinkCacheEntry,
): Promise<void> {
  const config = serviceConfig();
  if (!config || !shortId) return;
  if (!isValidLatLng(entry.lat, entry.lng)) return;

  const label = entry.label?.trim().slice(0, MAX_LABEL_LENGTH) || null;

  try {
    const response = await fetch(
      `${config.url}/rest/v1/${TABLE}?on_conflict=short_id`,
      {
        method: "POST",
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify([
          {
            short_id: shortId,
            lat: entry.lat,
            lng: entry.lng,
            label,
            resolved_url: entry.resolvedUrl ?? null,
            updated_at: new Date().toISOString(),
          },
        ]),
        cache: "no-store",
        signal: AbortSignal.timeout(CACHE_TIMEOUT_MS),
      },
    );

    await response.body?.cancel().catch(() => undefined);
  } catch {
    // Cache is best effort; the resolver response is already ready.
  }
}
