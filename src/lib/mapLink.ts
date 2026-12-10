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
  /markers=[^"'&]*?(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i;
const JSON_COORDINATE_ARRAY_PATTERN =
  /\[null,null,(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\]/g;
const STATIC_MAP_ZOOM_PATTERN = /zoom=(\d+)/i;
const PREVIEW_PLACE_LINK_PATTERN =
  /<link[^>]+href=["'](\/maps\/preview\/place\?[^"']+)["']/i;
const PREVIEW_PLACE_QUERY_PATTERN = /["'](\/maps\/preview\/place\?[^"'\\\s<>]+)["']/;
// Google's default "whole world" viewport, used when a page has no place data.
const GOOGLE_WORLD_VIEW = { lat: 37.0625, lng: -95.677068 };
const MAX_HTML_SCAN_LENGTH = 2_000_000;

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

/** Reads the `content` attribute of a `<meta>` tag, whatever the order. */
function findMetaContent(
  html: string,
  attribute: string,
  value: string,
): string | null {
  const tagPattern = new RegExp(
    `<meta[^>]+${attribute}\\s*=\\s*["']${escapeRegExp(value)}["'][^>]*>`,
    "i",
  );
  const tag = html.match(tagPattern)?.[0];
  if (!tag) return null;

  const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
  return content && content.trim() !== "" ? content.trim() : null;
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

function coordinatesFromStaticMap(value: string): MapLinkCoordinates | null {
  const zoom = Number(value.match(STATIC_MAP_ZOOM_PATTERN)?.[1] ?? NaN);
  const center = value.match(STATIC_MAP_CENTER_PATTERN);
  if (center && !(Number.isFinite(zoom) && zoom <= 4)) {
    const lat = Number(center[1]);
    const lng = Number(center[2]);
    if (isUsableLatLng(lat, lng)) return { lat, lng };
  }

  const markers = value.match(STATIC_MAP_MARKERS_PATTERN);
  if (markers) {
    const lat = Number(markers[1]);
    const lng = Number(markers[2]);
    if (isUsableLatLng(lat, lng)) return { lat, lng };
  }
  return null;
}

function coordinatesFromJsonArrays(input: string): MapLinkCoordinates | null {
  for (const match of input.matchAll(JSON_COORDINATE_ARRAY_PATTERN)) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isUsableLatLng(lat, lng)) return { lat, lng };
  }
  return null;
}

/**
 * Extracts coordinates from the HTML of a Google Maps destination page. Many
 * modern share links carry the pin only in the rendered page (static map
 * preview, embedded data blob), never in the URL itself.
 *
 * Order: static-map meta tag (`og:image` / `itemprop="image"`), then the
 * `!3d!4d` pin or `/@lat,lng` camera centre, then the JSON data array.
 */
export function extractMapCoordinatesFromHtml(
  html: string,
): MapLinkCoordinates | null {
  if (!html) return null;

  for (const [attribute, value] of [
    ["property", "og:image"],
    ["name", "og:image"],
    ["itemprop", "image"],
  ]) {
    const content = findMetaContent(html, attribute, value);
    if (!content || !/staticmap/i.test(content)) continue;

    const coordinates = coordinatesFromStaticMap(content);
    if (coordinates) return coordinates;
  }

  for (const pattern of [GOOGLE_PIN_PATTERN, GOOGLE_AT_PATTERN]) {
    const match = html.match(pattern);
    if (!match) continue;

    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isUsableLatLng(lat, lng)) return { lat, lng };
  }

  const fromArrays = coordinatesFromJsonArrays(html);
  if (fromArrays) return fromArrays;

  const initIndex = html.indexOf("APP_INITIALIZATION_STATE");
  if (initIndex !== -1) {
    return coordinatesFromJsonArrays(
      html.slice(initIndex, initIndex + MAX_HTML_SCAN_LENGTH),
    );
  }

  return null;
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
