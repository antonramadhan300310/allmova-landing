/**
 * Helper parsing link pendek Google Maps untuk endpoint `/api/resolve-map-link`.
 * Semua fungsi di sini murni (tanpa jaringan) agar mudah diuji terpisah dari
 * handler route dan aman dipakai di runtime mana pun.
 */

export type MapLinkCoordinates = { lat: number; lng: number };

export type MapLinkValidation =
  | { ok: true; url: string }
  | { ok: false; status: 400; error: string };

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
// Google's default "whole world" viewport, used when a page has no place data.
const GOOGLE_WORLD_VIEW = { lat: 37.0625, lng: -95.677068 };
const VIEWPORT_MATCH_TOLERANCE = 0.0001;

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

/** Reads coordinates from Google's `/maps/preview/place` JSON payload. */
export function extractMapCoordinatesFromJson(
  input: string,
): MapLinkCoordinates | null {
  return input ? coordinatesFromJsonArrays(input) : null;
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
      error: "Parameter 'url' wajib diisi.",
    };
  }

  const url = parseHttpUrl(rawUrl);
  if (!url) {
    return {
      ok: false,
      status: 400,
      error: "Parameter 'url' harus berupa URL http(s) yang valid.",
    };
  }

  if (!isAllowedMapShortLink(url.toString())) {
    return {
      ok: false,
      status: 400,
      error:
        "Hanya link pendek Google Maps (maps.app.goo.gl atau goo.gl/maps) yang diizinkan.",
    };
  }

  return { ok: true, url: url.toString() };
}
