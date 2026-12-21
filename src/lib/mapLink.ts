/**
 * Helper parsing link pendek Google Maps untuk endpoint `/api/resolve-map-link`.
 * Semua fungsi di sini murni (tanpa jaringan) agar mudah diuji terpisah dari
 * handler route dan aman dipakai di runtime mana pun.
 */

export type MapLinkCoordinates = { lat: number; lng: number };

export type MapLinkErrorCode =
  | "not_short_link"
  | "coords_not_found"
  | "upstream_timeout"
  | "internal_error";

export type MapLinkErrorPayload = {
  ok: false;
  code: MapLinkErrorCode;
  error: string;
  retryable: boolean;
};

export type MapLinkValidation =
  | { ok: true; url: string }
  | { ok: false; status: 400; code: "not_short_link"; error: string };

/**
 * `Cache-Control` for every response of `/api/resolve-map-link`. Error
 * responses must never be cached by the Vercel edge, otherwise a transient
 * Google failure would stick for every client.
 */
export const MAP_LINK_CACHE_CONTROL = {
  accurate: "public, max-age=86400, s-maxage=86400",
  approximate: "public, max-age=300",
  none: "no-store",
} as const;

const ERROR_MESSAGES: Record<MapLinkErrorCode, string> = {
  not_short_link:
    "Hanya link pendek Google Maps (maps.app.goo.gl atau goo.gl/maps) yang diizinkan.",
  coords_not_found: "Koordinat tidak ditemukan pada URL tujuan Google Maps.",
  upstream_timeout: "Google Maps tidak merespons tepat waktu. Coba lagi.",
  internal_error: "Gagal memproses link Google Maps.",
};

/** Structured error body shared by every non-200 response. */
export function mapLinkErrorPayload(
  code: MapLinkErrorCode,
  error?: string,
): MapLinkErrorPayload {
  return {
    ok: false,
    code,
    error: error ?? ERROR_MESSAGES[code],
    retryable: code !== "not_short_link",
  };
}

const GOOGLE_PIN_PATTERN = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
const GOOGLE_AT_PATTERN = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
const GOOGLE_PLACE_PATTERN = /\/maps\/place\/([^/?#]+)/i;
const GOOGLE_SEARCH_PATTERN =
  /\/maps\/search\/(-?\d+(?:\.\d+)?)\s*,\s*\+?\s*(-?\d+(?:\.\d+)?)/i;
const QUERY_COORDINATE_PATTERN = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/;
const GOOGLE_HOST_PATTERN =
  /^(?:[a-z0-9-]+\.)*google\.[a-z]{2,3}(?:\.[a-z]{2,3})?$/i;
const MAPS_GOOGLE_HOST_PATTERN =
  /^maps\.google\.[a-z]{2,3}(?:\.[a-z]{2,3})?$/i;
const STATIC_MAP_CENTER_PATTERN =
  /center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i;
const STATIC_MAP_MARKERS_PATTERN =
  /markers=[^"'&\\]*?(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i;
const STATIC_MAP_ZOOM_PATTERN = /zoom=(\d+)/i;
const STATIC_MAP_SOURCE_PATTERN = /staticmap[^\s"'<>\\]*/gi;
const JSON_COORDINATE_ARRAY_PATTERN =
  /\[null\s*,\s*null\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g;
const META_TAG_PATTERN = /<meta\b[^>]*>/gi;
const META_CONTENT_PATTERN = /content\s*=\s*(["'])([\s\S]*?)\1/i;
const IMAGE_META_PATTERN =
  /(?:property|name)\s*=\s*["']og:image["']|itemprop\s*=\s*["']image["']/i;
// `0x...:0x...` is Google's place id; the pin coordinate is written next to it.
const PLACE_ID_PATTERN = /0x[0-9a-f]+:0x[0-9a-f]+/i;
// `APP_INITIALIZATION_STATE` opens with the map viewport `[projection, lng, lat]`,
// which Google derives from the requester's IP (Vercel's datacenter region).
const VIEWPORT_STATE_PATTERN =
  /APP_INITIALIZATION_STATE\s*=\s*\[\[\[\s*-?[\d.]+(?:[eE][+-]?\d+)?\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/;
const PREVIEW_PLACE_LINK_PATTERN =
  /<link[^>]+href=["'](\/maps\/preview\/place\?[^"']+)["']/i;
const PREVIEW_PLACE_QUERY_PATTERN = /["'](\/maps\/preview\/place\?[^"'\\\s<>]+)["']/;
// Textual `lat,lng` pairs (JSON, protobuf rendered as text, escaped scripts).
// At least three decimals keep version numbers and UI metrics out.
const TEXT_COORDINATE_PAIR_PATTERN =
  /(-?\d{1,3}\.\d{3,})\s*[,;|]\s*(-?\d{1,3}\.\d{3,})/g;
const SHORT_LINK_ID_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;
// Google's default "whole world" viewport, used when a page has no place data.
const GOOGLE_WORLD_VIEW = { lat: 37.0625, lng: -95.677068 };
const VIEWPORT_MATCH_TOLERANCE = 0.0001;
// A datacenter viewport sits at the top of the payload; a pin that matches it
// within ~0.01° is the requester's location, not the shared place.
const VIEWPORT_IGNORE_TOLERANCE = 0.01;
// Protobuf coordinates are only trusted next to the place id/name, which keeps
// random 8-byte sequences from being read as a latitude/longitude pair.
const BINARY_SCAN_WINDOW_BYTES = 256;
const MAX_NEEDLE_OCCURRENCES = 200;

export function isValidLatitude(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isValidLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

/** Parses a URL and returns it only when it uses the http(s) scheme. */
export function parseHttpUrl(input: string): URL | null {
  try {
    const url = new URL(input.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Only official Google Maps short-link hosts are accepted (anti-SSRF). */
export function isAllowedMapShortLink(input: string): boolean {
  const url = parseHttpUrl(input);
  if (!url) return false;

  const host = url.hostname.toLowerCase();
  if (host === "maps.app.goo.gl") return true;
  return host === "goo.gl" && /^\/maps(?:\/|$)/i.test(url.pathname);
}

/**
 * Cache key of a short link: the path id of `maps.app.goo.gl/<id>` or
 * `goo.gl/maps/<id>`. Google short ids are case sensitive, so the value is
 * returned verbatim after a strict character check (no query, no trailing
 * slash, no percent escapes) to keep the Supabase cache key stable.
 */
export function extractShortLinkId(input: string): string | null {
  const url = parseHttpUrl(input);
  if (!url || !isAllowedMapShortLink(input)) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  const isAppHost = url.hostname.toLowerCase() === "maps.app.goo.gl";
  if (segments.length !== (isAppHost ? 1 : 2)) return null;

  const id = isAppHost ? segments[0] : segments[1];
  if (!id || !SHORT_LINK_ID_PATTERN.test(id)) return null;
  return id;
}

/** True when the host belongs to Google (any country TLD). */
export function isGoogleHostname(input: string): boolean {
  const url = parseHttpUrl(input);
  if (!url) return false;

  const host = url.hostname.toLowerCase();
  return GOOGLE_HOST_PATTERN.test(host) || MAPS_GOOGLE_HOST_PATTERN.test(host);
}

/** True when the URL is a final Google Maps destination, not a short link. */
export function isGoogleMapsDestination(input: string): boolean {
  const url = parseHttpUrl(input);
  if (!url) return false;

  const host = url.hostname.toLowerCase();
  return (
    isGoogleHostname(input) &&
    (url.pathname.startsWith("/maps") || host.startsWith("maps.google."))
  );
}

/** Rejects loopback, link-local and private addresses on redirect hops. */
export function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1"
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const first = Number(ipv4[1]);
    const second = Number(ipv4[2]);
    if (first === 0 || first === 10 || first === 127) return true;
    if (first === 169 && second === 254) return true;
    if (first === 172 && second >= 16 && second <= 31) return true;
    if (first === 192 && second === 168) return true;
    if (first === 100 && second >= 64 && second <= 127) return true;
    if (first >= 224) return true;
  }

  return (
    /^f[cd][0-9a-f]{2}:/i.test(host) || /^fe[89ab][0-9a-f]:/i.test(host)
  );
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value.replace(/\+/g, " ");
  }
}

/**
 * Extracts coordinates with the most precise source first: a dropped pin
 * (`!3d!4d`), the camera centre (`/@lat,lng`), then query parameters.
 */
export function extractMapCoordinates(input: string): MapLinkCoordinates | null {
  const url = parseHttpUrl(input);
  if (!url) return null;

  for (const pattern of [GOOGLE_PIN_PATTERN, GOOGLE_AT_PATTERN]) {
    const match = input.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  for (const key of ["q", "ll", "destination", "query", "daddr"]) {
    const value = url.searchParams.get(key);
    if (!value) continue;
    const match = value.match(QUERY_COORDINATE_PATTERN);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // Shared Google Maps links often redirect to `/maps/search/<lat>,+<lng>`.
  const searchMatch = url.pathname.match(GOOGLE_SEARCH_PATTERN);
  if (searchMatch) {
    const lat = Number(searchMatch[1]);
    const lng = Number(searchMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

/** Decodes `/maps/place/<name>/` into a human label. */
export function extractMapPlaceLabel(input: string): string | null {
  const url = parseHttpUrl(input);
  if (!url) return null;

  const match = url.pathname.match(GOOGLE_PLACE_PATTERN);
  if (!match) return null;

  const name = safeDecode(match[1]).trim();
  return name ? `${name} (Google Maps)` : null;
}

/**
 * Place name of `/maps/place/<name>/` without the "(Google Maps)" suffix,
 * used as the query for the Photon geocoding fallback. Rejects coordinate-like
 * and too-short segments so Photon is not asked for "X" or "1,2".
 */
export function extractPlaceQueryName(input: string): string | null {
  const url = parseHttpUrl(input);
  if (!url) return null;

  const match = url.pathname.match(GOOGLE_PLACE_PATTERN);
  if (!match) return null;

  const name = safeDecode(match[1]).replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 120) return null;
  if (!/[A-Za-z\u00c0-\u024f]/.test(name)) return null;
  if (QUERY_COORDINATE_PATTERN.test(name)) return null;
  if (/^[-+]?\d+(?:\.\d+)?$/.test(name)) return null;
  return name;
}

const PLUS_CODE_PREFIX_PATTERN = /^[0-9A-Z]{4,8}\+[0-9A-Z]{2,3}\s+/i;

/**
 * Shortens a Google place segment for geocoding: drops the leading plus code
 * and the trailing administrative address after the first comma, so
 * "7M63+2C8 Savia Hotel, Nagrak, Subang" becomes "Savia Hotel".
 */
export function simplifyPlaceQueryName(name: string): string | null {
  const comma = name.indexOf(",");
  const value = (comma > 0 ? name.slice(0, comma) : name)
    .replace(PLUS_CODE_PREFIX_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();

  if (value.length < 3 || !/[A-Za-z\u00c0-\u024f]/.test(value)) return null;
  return value;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readMetaContent(tag: string): string | null {
  const value = tag.match(META_CONTENT_PATTERN)?.[2]?.trim();
  return value ? value : null;
}

/** Reads the `content` attribute of a `<meta>` tag, whatever the order. */
function findMetaContent(
  html: string,
  attribute: string,
  value: string,
): string | null {
  const attributePattern = new RegExp(
    `${attribute}\\s*=\\s*["']${escapeRegExp(value)}["']`,
    "i",
  );

  for (const tag of html.match(META_TAG_PATTERN) ?? []) {
    if (!attributePattern.test(tag)) continue;
    const content = readMetaContent(tag);
    if (content) return content;
  }
  return null;
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&");
}

/** Undoes the JSON/HTML escaping Google applies to URLs inside scripts. */
function decodeEscapedUrl(value: string): string {
  return decodeHtmlEntities(value)
    .replace(/\\u0026/gi, "&")
    .replace(/\\u003d/gi, "=")
    .replace(/\\u002f/gi, "/")
    .replace(/\\\//g, "/");
}

function isUsableLatLng(lat: number, lng: number): boolean {
  return (
    isValidLatLng(lat, lng) &&
    !(lat === 0 && lng === 0) &&
    !(
      Math.abs(lat - GOOGLE_WORLD_VIEW.lat) < 0.0001 &&
      Math.abs(lng - GOOGLE_WORLD_VIEW.lng) < 0.0001
    )
  );
}

function isSamePoint(
  a: MapLinkCoordinates,
  b: MapLinkCoordinates,
  tolerance = VIEWPORT_MATCH_TOLERANCE,
): boolean {
  return (
    Math.abs(a.lat - b.lat) < tolerance && Math.abs(a.lng - b.lng) < tolerance
  );
}

/**
 * The viewport Google derives from the requester's IP (Vercel runs in
 * Virginia, so it is `39.02,-77.84`), never the shared place.
 */
export function extractViewportCoordinates(
  html: string,
): MapLinkCoordinates | null {
  return findViewportCoordinates(html);
}

function findViewportCoordinates(html: string): MapLinkCoordinates | null {
  const match = html.match(VIEWPORT_STATE_PATTERN);
  if (!match) return null;

  const lng = Number(match[1]);
  const lat = Number(match[2]);
  return isValidLatLng(lat, lng) ? { lat, lng } : null;
}

/**
 * Every static-map URL in the page: the `og:image`/`itemprop="image"` meta tag
 * (attribute order is irrelevant) plus the raw URLs embedded in scripts.
 */
function staticMapSources(html: string): string[] {
  const sources: string[] = [];

  for (const tag of html.match(META_TAG_PATTERN) ?? []) {
    if (!IMAGE_META_PATTERN.test(tag)) continue;
    const content = readMetaContent(tag);
    if (content && /staticmap/i.test(content)) sources.push(content);
  }

  const decoded = decodeEscapedUrl(html);
  for (const match of decoded.matchAll(STATIC_MAP_SOURCE_PATTERN)) {
    sources.push(match[0]);
  }

  return sources;
}

function coordinatesFromStaticMap(
  value: string,
  viewport: MapLinkCoordinates | null,
): MapLinkCoordinates | null {
  const decoded = decodeHtmlEntities(value);
  const zoom = Number(decoded.match(STATIC_MAP_ZOOM_PATTERN)?.[1] ?? NaN);
  const center = decoded.match(STATIC_MAP_CENTER_PATTERN);
  if (center && !(Number.isFinite(zoom) && zoom <= 4)) {
    const lat = Number(center[1]);
    const lng = Number(center[2]);
    const coordinates = { lat, lng };
    if (
      isUsableLatLng(lat, lng) &&
      !(viewport && isSamePoint(coordinates, viewport))
    ) {
      return coordinates;
    }
  }

  const markers = decoded.match(STATIC_MAP_MARKERS_PATTERN);
  if (markers) {
    const lat = Number(markers[1]);
    const lng = Number(markers[2]);
    const coordinates = { lat, lng };
    if (
      isUsableLatLng(lat, lng) &&
      !(viewport && isSamePoint(coordinates, viewport))
    ) {
      return coordinates;
    }
  }
  return null;
}

type CoordinateMatch = MapLinkCoordinates & { start: number; end: number };

function collectJsonCoordinates(
  input: string,
  viewport: MapLinkCoordinates | null,
): CoordinateMatch[] {
  const matches: CoordinateMatch[] = [];
  for (const match of input.matchAll(JSON_COORDINATE_ARRAY_PATTERN)) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (!isUsableLatLng(lat, lng)) continue;

    const start = match.index ?? 0;
    const coordinates = { lat, lng };
    if (viewport && isSamePoint(coordinates, viewport)) continue;

    matches.push({ ...coordinates, start, end: start + match[0].length });
  }
  return matches;
}

function coordinatesFromJsonArrays(
  input: string,
  viewport: MapLinkCoordinates | null = null,
): MapLinkCoordinates | null {
  const matches = collectJsonCoordinates(input, viewport);
  if (matches.length === 0) return null;

  // The pin is written next to the place id (`[null,null,lat,lng],"0x...:0x..."`),
  // the server-derived viewport pair is not.
  for (const match of matches) {
    const before = input.slice(Math.max(0, match.start - 80), match.start);
    const after = input.slice(match.end, match.end + 80);
    if (PLACE_ID_PATTERN.test(before) || PLACE_ID_PATTERN.test(after)) {
      return { lat: match.lat, lng: match.lng };
    }
  }

  // Without a neighbouring place id, the last pair wins: Google writes the
  // IP-derived viewport first, so the shared place comes later in the payload.
  const last = matches[matches.length - 1];
  return { lat: last.lat, lng: last.lng };
}

export type MapLinkScanOptions = {
  /** IP-derived viewport of the destination page, when it is known. */
  viewport?: MapLinkCoordinates | null;
  /** Place name from the URL, used to anchor the binary scan. */
  placeName?: string | null;
};

type CoordinateCandidate = MapLinkCoordinates & { start: number; end: number };

function uniqueCandidates(
  candidates: CoordinateCandidate[],
): CoordinateCandidate[] {
  const seen = new Set<string>();
  const unique: CoordinateCandidate[] = [];
  for (const candidate of candidates) {
    const key = `${candidate.lat.toFixed(5)},${candidate.lng.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(candidate);
  }
  return unique;
}

function collectTextCandidates(
  input: string,
  viewport: MapLinkCoordinates | null,
): CoordinateCandidate[] {
  const candidates: CoordinateCandidate[] = [];
  const push = (lat: number, lng: number, start: number, end: number) => {
    if (!isUsableLatLng(lat, lng)) return;
    if (viewport && isSamePoint({ lat, lng }, viewport, VIEWPORT_IGNORE_TOLERANCE)) {
      return;
    }
    candidates.push({ lat, lng, start, end });
  };

  for (const match of input.matchAll(JSON_COORDINATE_ARRAY_PATTERN)) {
    const start = match.index ?? 0;
    push(Number(match[1]), Number(match[2]), start, start + match[0].length);
  }

  for (const match of input.matchAll(TEXT_COORDINATE_PAIR_PATTERN)) {
    const start = match.index ?? 0;
    push(Number(match[1]), Number(match[2]), start, start + match[0].length);
  }

  return uniqueCandidates(candidates);
}

function placeIdOccurrences(input: string): string[] {
  const pattern = new RegExp(PLACE_ID_PATTERN.source, "gi");
  return [...new Set(input.match(pattern) ?? [])];
}

function findOccurrences(haystack: string, needle: string): number[] {
  const offsets: number[] = [];
  if (!needle) return offsets;

  let from = 0;
  while (offsets.length < MAX_NEEDLE_OCCURRENCES) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) break;
    offsets.push(index);
    from = index + needle.length;
  }
  return offsets;
}

/**
 * Candidate closest to a place id/name. Distance is measured in characters,
 * which equals bytes for the latin1 view of the payload.
 */
function nearestCandidate(
  candidates: CoordinateCandidate[],
  haystack: string,
  needles: string[],
): CoordinateCandidate | null {
  let best: CoordinateCandidate | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const needle of needles) {
    for (const index of findOccurrences(haystack, needle)) {
      const needleEnd = index + needle.length;
      for (const candidate of candidates) {
        const distance =
          candidate.end < index
            ? index - candidate.end
            : candidate.start > needleEnd
              ? candidate.start - needleEnd
              : 0;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = candidate;
        }
      }
    }
  }

  return bestDistance <= BINARY_SCAN_WINDOW_BYTES ? best : null;
}

function coordinatesFromTextPayload(
  input: string,
  viewport: MapLinkCoordinates | null,
): MapLinkCoordinates | null {
  const candidates = collectTextCandidates(input, viewport);
  if (candidates.length === 0) return null;

  const chosen =
    nearestCandidate(candidates, input, placeIdOccurrences(input)) ??
    candidates[candidates.length - 1];
  return { lat: chosen.lat, lng: chosen.lng };
}

function isPlausibleBinaryPair(
  lat: number,
  lng: number,
  viewport: MapLinkCoordinates | null,
): boolean {
  if (!isUsableLatLng(lat, lng)) return false;
  // Half of all random 64-bit patterns decode to |value| < 1, so magnitudes
  // near the equator/prime meridian are not trusted from raw bytes alone.
  if (Math.abs(lat) < 0.001 || Math.abs(lng) < 0.001) return false;
  if (viewport && isSamePoint({ lat, lng }, viewport, VIEWPORT_IGNORE_TOLERANCE)) {
    return false;
  }
  return true;
}

function collectBinaryCandidates(
  bytes: Uint8Array,
  viewport: MapLinkCoordinates | null,
): CoordinateCandidate[] {
  const candidates: CoordinateCandidate[] = [];
  if (bytes.byteLength < 16) return candidates;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 0; offset + 16 <= bytes.byteLength; offset += 1) {
    for (const size of [8, 4] as const) {
      const end = offset + size * 2;
      if (end > bytes.byteLength) continue;

      const lat =
        size === 8
          ? view.getFloat64(offset, true)
          : view.getFloat32(offset, true);
      const lng =
        size === 8
          ? view.getFloat64(offset + size, true)
          : view.getFloat32(offset + size, true);
      if (!isPlausibleBinaryPair(lat, lng, viewport)) continue;

      candidates.push({ lat, lng, start: offset, end });
    }
  }
  return uniqueCandidates(candidates);
}

/**
 * Extracts coordinates from the HTML of a Google Maps destination page. Many
 * modern share links carry the pin only in the rendered page (static map
 * preview, embedded data blob), never in the URL itself.
 *
 * Order: static-map meta tag (`og:image` / `itemprop="image"`), then the
 * `!3d!4d` pin or `/@lat,lng` camera centre, then the JSON data array placed
 * next to the place id. Coordinates matching the IP-derived viewport at the
 * top of `APP_INITIALIZATION_STATE` are ignored so the caller can fall back to
 * the `/maps/preview/place` payload.
 */
export function extractMapCoordinatesFromHtml(
  html: string,
): MapLinkCoordinates | null {
  if (!html) return null;

  const viewport = findViewportCoordinates(html);

  for (const source of staticMapSources(html)) {
    const coordinates = coordinatesFromStaticMap(source, viewport);
    if (coordinates) return coordinates;
  }

  for (const pattern of [GOOGLE_PIN_PATTERN, GOOGLE_AT_PATTERN]) {
    const match = html.match(pattern);
    if (!match) continue;

    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (!isUsableLatLng(lat, lng)) continue;
    if (viewport && isSamePoint({ lat, lng }, viewport)) continue;
    return { lat, lng };
  }

  return coordinatesFromJsonArrays(html, viewport);
}

/**
 * Reads coordinates from Google's `/maps/preview/place` payload. Google now
 * answers with `application/octet-stream` for many links, so the same text is
 * also scanned for textual `lat,lng` pairs next to the place id.
 */
export function extractMapCoordinatesFromJson(
  input: string,
  options: MapLinkScanOptions = {},
): MapLinkCoordinates | null {
  if (!input) return null;

  const viewport = options.viewport ?? null;
  return (
    coordinatesFromJsonArrays(input, viewport) ??
    coordinatesFromTextPayload(input, viewport)
  );
}

/**
 * Tolerant scan for the preview payload: JSON text first, then textual
 * `lat,lng` pairs, then little-endian float64/float32 pairs. Raw-byte pairs are
 * only accepted next to the place id or place name, because random bytes
 * otherwise decode to plausible-looking coordinates.
 */
export function extractMapCoordinatesFromBinary(
  input: Uint8Array | ArrayBuffer | string,
  options: MapLinkScanOptions = {},
): MapLinkCoordinates | null {
  const viewport = options.viewport ?? null;
  const bytes = typeof input === "string" ? null : toUint8Array(input);
  const text = typeof input === "string" ? input : new TextDecoder("utf-8").decode(bytes!);

  const fromText = extractMapCoordinatesFromJson(text, { ...options, viewport });
  if (fromText || !bytes || bytes.byteLength < 16) return fromText;

  const latin = new TextDecoder("latin1").decode(bytes);
  const needles = placeIdOccurrences(latin);
  if (options.placeName) needles.push(options.placeName);
  if (needles.length === 0) return null;

  const candidate = nearestCandidate(
    collectBinaryCandidates(bytes, viewport),
    latin,
    needles,
  );
  return candidate ? { lat: candidate.lat, lng: candidate.lng } : null;
}

function toUint8Array(input: Uint8Array | ArrayBuffer): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/**
 * Finds the relative `/maps/preview/place?...` URL that Google Maps pages
 * link to; fetching it returns the place data (including its coordinates).
 */
export function extractPreviewPlaceUrl(html: string): string | null {
  if (!html) return null;

  const raw =
    html.match(PREVIEW_PLACE_LINK_PATTERN)?.[1] ??
    html.match(PREVIEW_PLACE_QUERY_PATTERN)?.[1];
  if (!raw) return null;

  try {
    const url = new URL(raw.replace(/&amp;/g, "&"), "https://www.google.com");
    return isGoogleHostname(url.toString()) ? url.toString() : null;
  } catch {
    return null;
  }
}

const PREVIEW_PB_COORDINATE_PATTERN = /!([234])d(-?\d+(?:\.\d+)?)/g;

/**
 * Reads the pin straight from the preview URL's `pb` parameter, which carries
 * the place as `!2d<lng>!3d<lat>`. This survives Google changing the rendered
 * HTML and switching the preview body to (opaque) `application/octet-stream`,
 * where the coordinates are no longer present in clear text.
 */
export function extractPreviewPlaceCoordinates(
  input: string,
  options: { viewport?: MapLinkCoordinates | null } = {},
): MapLinkCoordinates | null {
  const url = parseHttpUrl(input);
  if (!url) return null;

  const payload = url.searchParams.get("pb");
  const source = payload ?? url.search;
  if (!source) return null;

  const tokens: { kind: string; value: number }[] = [];
  for (const match of source.matchAll(PREVIEW_PB_COORDINATE_PATTERN)) {
    tokens.push({ kind: match[1], value: Number(match[2]) });
  }

  const viewport = options.viewport ?? null;

  // `!3d` is latitude while `!2d`/`!4d` are longitude; `!1d` is altitude.
  for (let index = 0; index + 1 < tokens.length; index += 1) {
    const first = tokens[index];
    const second = tokens[index + 1];
    if (first.kind === "1" || second.kind === "1") continue;
    if (first.kind === "3" && second.kind === "3") continue;

    const lat = first.kind === "3" ? first.value : second.value;
    const lng = first.kind === "3" ? second.value : first.value;
    if (!isUsableLatLng(lat, lng)) continue;
    // The `pb` also carries the region viewport derived from the server IP,
    // never the shared place; it must not be returned as the pin.
    if (viewport && isSamePoint({ lat, lng }, viewport, VIEWPORT_IGNORE_TOLERANCE)) {
      continue;
    }
    return { lat, lng };
  }

  return null;
}

/** Falls back to `<meta property="og:title">` when the URL has no place name. */
export function extractMapTitleLabel(html: string): string | null {
  const content =
    findMetaContent(html, "property", "og:title") ??
    findMetaContent(html, "name", "og:title");
  if (!content) return null;

  const name = decodeHtmlEntities(content)
    .replace(/\s*[-–|]\s*Google Maps\s*$/i, "")
    .trim();
  if (!name || /^google maps( platform)?$/i.test(name)) return null;
  return name;
}

/**
 * Consent pages keep the original destination in `?continue=`. Returns that
 * target when it is a valid http(s) URL.
 */
export function extractContinueTarget(input: string): string | null {
  const url = parseHttpUrl(input);
  if (!url) return null;

  const value = url.searchParams.get("continue");
  if (!value) return null;

  const target = parseHttpUrl(value);
  return target ? target.toString() : null;
}

/** Shared request validation used by the route (400 on anything else). */
export function validateMapShortLinkInput(
  rawUrl: string | null,
): MapLinkValidation {
  if (!rawUrl || rawUrl.trim() === "") {
    return {
      ok: false,
      status: 400,
      code: "not_short_link",
      error: "Parameter 'url' wajib diisi.",
    };
  }

  const url = parseHttpUrl(rawUrl);
  if (!url) {
    return {
      ok: false,
      status: 400,
      code: "not_short_link",
      error: "Parameter 'url' harus berupa URL http(s) yang valid.",
    };
  }

  if (!isAllowedMapShortLink(url.toString())) {
    return {
      ok: false,
      status: 400,
      code: "not_short_link",
      error:
        "Hanya link pendek Google Maps (maps.app.goo.gl atau goo.gl/maps) yang diizinkan.",
    };
  }

  return { ok: true, url: url.toString() };
}
