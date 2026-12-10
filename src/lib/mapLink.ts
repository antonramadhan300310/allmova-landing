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
const GOOGLE_HOST_PATTERN = /(^|\.)google\.[a-z.]+$/i;
const MAPS_GOOGLE_HOST_PATTERN = /^maps\.google\.[a-z.]+$/i;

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

/** True when the URL is a final Google Maps destination, not a short link. */
export function isGoogleMapsDestination(input: string): boolean {
  const url = parseHttpUrl(input);
  if (!url) return false;

  const host = url.hostname.toLowerCase();
  const isGoogleHost =
    GOOGLE_HOST_PATTERN.test(host) || MAPS_GOOGLE_HOST_PATTERN.test(host);
  return (
    isGoogleHost &&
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
