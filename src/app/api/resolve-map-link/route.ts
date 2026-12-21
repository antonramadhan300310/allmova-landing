import { NextResponse, type NextRequest } from "next/server";
import {
  MAP_LINK_CACHE_CONTROL,
  extractContinueTarget,
  extractMapCoordinates,
  extractMapCoordinatesFromBinary,
  extractMapCoordinatesFromHtml,
  extractMapPlaceLabel,
  extractMapTitleLabel,
  extractPlaceQueryName,
  extractPreviewPlaceCoordinates,
  extractPreviewPlaceUrl,
  extractShortLinkId,
  extractViewportCoordinates,
  isGoogleHostname,
  isGoogleMapsDestination,
  isPrivateHostname,
  isValidLatLng,
  mapLinkErrorPayload,
  simplifyPlaceQueryName,
  validateMapShortLinkInput,
  type MapLinkCoordinates,
  type MapLinkErrorCode,
} from "@/lib/mapLink";
import { readMapLinkCache, writeMapLinkCache } from "@/lib/mapLinkCache";

// The whole request (cache + Google + Photon) is bounded by TOTAL_BUDGET_MS so
// the handler always answers before the platform timeout.
export const maxDuration = 30;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const MAX_REDIRECT_HOPS = 5;
const FETCH_TIMEOUT_MS = 5_000;
const HTML_ATTEMPT_TIMEOUT_MS = 3_500;
const PREVIEW_TIMEOUT_MS = 3_000;
const GEOCODE_TIMEOUT_MS = 3_000;
const GEOCODE_BUDGET_MS = 4_500;
const TOTAL_BUDGET_MS = 9_000;
const MIN_USEFUL_BUDGET_MS = 600;
const HTML_ATTEMPTS = 3;
const RETRY_DELAY_MS = 300;
const MAX_HTML_LENGTH = 2_000_000;
const MAX_PREVIEW_BYTES = 512_000;

const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/124.0.0.0 Mobile Safari/537.36 ALLMOVA-MapLinkResolver/1.0";
// Google only serves the server-rendered map data (static map preview and
// `/maps/preview/place` link) to a desktop browser user agent. Mobile HTML is
// retried because it sometimes ships the place blob when the desktop shell is
// empty.
const PAGE_USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like " +
    "Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
];
// Datacenter IPs (Vercel) otherwise get bounced to consent.google.com, which
// hides the real destination behind a `?continue=` redirect.
const CONSENT_COOKIE =
  "CONSENT=YES+cb.20210328-17-p0.en+FX+667; " +
  "SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg";
const ACCEPT_LANGUAGE = "id-ID,id;q=0.9,en;q=0.8";

const BROWSER_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": ACCEPT_LANGUAGE,
  Cookie: CONSENT_COOKIE,
};

const PHOTON_ENDPOINT = "https://photon.komoot.io/api/";
// Indonesia bounding box: west,south,east,north.
const PHOTON_BBOX = "95,-11,141,6";
const PHOTON_USER_AGENT =
  "ALLMOVA-MapLinkResolver/1.0 (+https://allmova.vercel.app)";

function jsonResponse(
  body: unknown,
  status: number,
  cacheControl: string,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { ...CORS_HEADERS, "Cache-Control": cacheControl },
  });
}

function errorResponse(
  status: number,
  code: MapLinkErrorCode,
  error?: string,
): NextResponse {
  return jsonResponse(
    mapLinkErrorPayload(code, error),
    status,
    MAP_LINK_CACHE_CONTROL.none,
  );
}

function successResponse(
  body: Record<string, unknown>,
  cacheControl: string,
): NextResponse {
  return jsonResponse({ ok: true, ...body }, 200, cacheControl);
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 204,
    headers: { ...CORS_HEADERS, "Cache-Control": MAP_LINK_CACHE_CONTROL.none },
  });
}

function remainingMs(deadline: number): number {
  return deadline - Date.now();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Follows redirects manually so we only read `Location` headers and stop as
 * soon as the destination is a Google Maps URL, without downloading the page.
 */
async function followRedirects(
  startUrl: string,
  deadline: number,
): Promise<string> {
  let currentUrl = startUrl;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop += 1) {
    if (isGoogleMapsDestination(currentUrl)) return currentUrl;

    const timeout = Math.min(FETCH_TIMEOUT_MS, remainingMs(deadline));
    if (timeout < MIN_USEFUL_BUDGET_MS) return currentUrl;

    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      return currentUrl;
    }

    if (response.status < 300 || response.status >= 400) {
      await response.body?.cancel().catch(() => undefined);
      return currentUrl;
    }

    const location = response.headers.get("location");
    if (!location) return currentUrl;

    let next: URL;
    try {
      next = new URL(location, currentUrl);
    } catch {
      return currentUrl;
    }

    if (
      (next.protocol !== "http:" && next.protocol !== "https:") ||
      isPrivateHostname(next.hostname)
    ) {
      return currentUrl;
    }

    currentUrl = next.toString();
  }

  return currentUrl;
}

type GooglePayload = { bytes: Uint8Array; text: string };

/** Reads at most `maxBytes` of a response body so a huge page cannot stall us. */
async function readCappedBody(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(0);

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value || value.byteLength === 0) continue;

    const remaining = maxBytes - total;
    const chunk =
      value.byteLength > remaining ? value.subarray(0, remaining) : value;
    chunks.push(chunk);
    total += chunk.byteLength;
  }
  await reader.cancel().catch(() => undefined);

  const buffer = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer;
}

/**
 * Downloads a Google page/endpoint body. Only Google hosts are fetched, which
 * keeps this safe from SSRF. The content type is deliberately not checked:
 * Google serves the preview payload as `application/octet-stream`.
 */
async function fetchGooglePayload(
  url: string,
  options: {
    accept: string;
    userAgent: string;
    timeoutMs: number;
    maxBytes: number;
  },
): Promise<GooglePayload | null> {
  if (!isGoogleHostname(url) || options.timeoutMs < MIN_USEFUL_BUDGET_MS) {
    return null;
  }

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      headers: {
        ...BROWSER_HEADERS,
        "User-Agent": options.userAgent,
        Accept: options.accept,
      },
      signal: AbortSignal.timeout(options.timeoutMs),
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const bytes = await readCappedBody(response, options.maxBytes);
    if (bytes.byteLength === 0) return null;

    const text = new TextDecoder("utf-8")
      .decode(bytes)
      .slice(0, MAX_HTML_LENGTH);
    return { bytes, text };
  } catch {
    return null;
  }
}

/**
 * Asks Google for the Indonesian locale so the rendered page keeps local place
 * context instead of the datacenter region of the server making the request.
 */
function withIndonesianLocale(input: string): string {
  try {
    const url = new URL(input);
    if (!url.searchParams.has("hl")) url.searchParams.set("hl", "id");
    if (!url.searchParams.has("gl")) url.searchParams.set("gl", "id");
    return url.toString();
  } catch {
    return input;
  }
}

type DestinationPage = {
  html: string;
  coordinates: MapLinkCoordinates | null;
};

/**
 * Fetches the destination page up to three times, rotating the user agent
 * between desktop and mobile. Google sometimes answers a generic shell without
 * the pin; a second (mobile) rendering usually carries the place blob.
 */
async function fetchDestinationPage(
  url: string,
  deadline: number,
): Promise<DestinationPage | null> {
  let latest: DestinationPage | null = null;

  for (let attempt = 0; attempt < HTML_ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      const delay = Math.min(
        RETRY_DELAY_MS,
        remainingMs(deadline) - MIN_USEFUL_BUDGET_MS,
      );
      if (delay > 0) await sleep(delay);
    }

    const timeout = Math.min(HTML_ATTEMPT_TIMEOUT_MS, remainingMs(deadline));
    if (timeout < MIN_USEFUL_BUDGET_MS) break;

    const payload = await fetchGooglePayload(withIndonesianLocale(url), {
      accept: "text/html,application/xhtml+xml",
      userAgent: PAGE_USER_AGENTS[attempt % PAGE_USER_AGENTS.length],
      timeoutMs: timeout,
      maxBytes: MAX_HTML_LENGTH,
    });
    if (!payload) continue;

    const coordinates = extractMapCoordinatesFromHtml(payload.text);
    latest = { html: payload.text, coordinates };
    if (coordinates) return latest;
  }

  return latest;
}

/**
 * Resolves the pin from the `/maps/preview/place` link of the destination
 * page. That link carries the place as `!2d<lng>!3d<lat>` in its `pb` query,
 * which survives Google switching the payload to an opaque octet-stream. When
 * the query has no usable pair (only the world view), the payload body is
 * fetched and scanned tolerantly as JSON text or binary protobuf.
 */
async function resolvePreviewPlaceCoordinates(
  html: string,
  deadline: number,
  placeName: string | null,
): Promise<MapLinkCoordinates | null> {
  const previewUrl = extractPreviewPlaceUrl(html);
  if (!previewUrl) return null;

  const viewport = extractViewportCoordinates(html);
  const fromUrl = extractPreviewPlaceCoordinates(previewUrl, { viewport });
  if (fromUrl) return fromUrl;

  const payload = await fetchGooglePayload(previewUrl, {
    accept: "application/json,text/plain,*/*",
    userAgent: PAGE_USER_AGENTS[0],
    timeoutMs: Math.min(PREVIEW_TIMEOUT_MS, remainingMs(deadline)),
    maxBytes: MAX_PREVIEW_BYTES,
  });
  if (!payload) return null;

  return extractMapCoordinatesFromBinary(payload.bytes, {
    viewport,
    placeName,
  });
}

/** Resolves consent redirects (`?continue=`) without leaving Google's hosts. */
async function resolveConsentRedirect(
  url: string,
  deadline: number,
): Promise<string> {
  if (isGoogleMapsDestination(url)) return url;

  const target = extractContinueTarget(url);
  if (!target || !isGoogleHostname(target)) return url;

  try {
    if (isPrivateHostname(new URL(target).hostname)) return url;
  } catch {
    return url;
  }

  return followRedirects(target, deadline);
}

async function geocodeQuery(
  query: string,
  timeoutMs: number,
): Promise<MapLinkCoordinates | null> {
  const params = new URLSearchParams({
    q: query,
    limit: "1",
    bbox: PHOTON_BBOX,
  });

  try {
    const response = await fetch(`${PHOTON_ENDPOINT}?${params}`, {
      headers: { Accept: "application/json", "User-Agent": PHOTON_USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const data: unknown = await response.json();
    const features = (data as { features?: unknown }).features;
    if (!Array.isArray(features) || features.length === 0) return null;

    const coordinates = (
      features[0] as { geometry?: { coordinates?: unknown } }
    ).geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) return null;

    // GeoJSON order is [longitude, latitude].
    const lng = Number(coordinates[0]);
    const lat = Number(coordinates[1]);
    return isValidLatLng(lat, lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}

/**
 * Last-resort approximate pin: geocodes the `/maps/place/<name>/` segment with
 * Photon (limited to Indonesia), retrying with the shortened place name when
 * the full address has no match. Results are never written to the cache.
 */
async function geocodePlaceName(
  name: string,
  deadline: number,
): Promise<MapLinkCoordinates | null> {
  const geocodeDeadline = Math.min(deadline, Date.now() + GEOCODE_BUDGET_MS);
  const simplified = simplifyPlaceQueryName(name);
  const queries = [name, simplified !== name ? simplified : null].filter(
    (query): query is string => Boolean(query),
  );

  for (const query of queries) {
    const timeout = Math.min(
      GEOCODE_TIMEOUT_MS,
      geocodeDeadline - Date.now(),
    );
    if (timeout < MIN_USEFUL_BUDGET_MS) return null;

    const coordinates = await geocodeQuery(query, timeout);
    if (coordinates) return coordinates;
  }

  return null;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  try {
    const validation = validateMapShortLinkInput(
      request.nextUrl.searchParams.get("url"),
    );
    if (!validation.ok) {
      return errorResponse(
        validation.status,
        validation.code,
        validation.error,
      );
    }

    const shortId = extractShortLinkId(validation.url);
    if (shortId) {
      const cached = await readMapLinkCache(shortId);
      if (cached) {
        return successResponse(
          {
            lat: cached.lat,
            lng: cached.lng,
            label: cached.label,
            cached: true,
          },
          MAP_LINK_CACHE_CONTROL.accurate,
        );
      }
    }

    const redirectedUrl = await followRedirects(validation.url, deadline);
    const resolvedUrl = await resolveConsentRedirect(redirectedUrl, deadline);

    let coordinates = extractMapCoordinates(resolvedUrl);
    let label = extractMapPlaceLabel(resolvedUrl);
    const placeName = extractPlaceQueryName(resolvedUrl);

    if (!coordinates) {
      const page = await fetchDestinationPage(resolvedUrl, deadline);
      if (page) {
        coordinates = page.coordinates;
        if (!label) label = extractMapTitleLabel(page.html);

        if (!coordinates) {
          coordinates = await resolvePreviewPlaceCoordinates(
            page.html,
            deadline,
            placeName,
          );
        }
      }
    }

    if (coordinates) {
      if (shortId) {
        await writeMapLinkCache(shortId, {
          lat: coordinates.lat,
          lng: coordinates.lng,
          label,
          resolvedUrl,
        });
      }

      return successResponse(
        {
          resolvedUrl,
          lat: coordinates.lat,
          lng: coordinates.lng,
          label,
        },
        MAP_LINK_CACHE_CONTROL.accurate,
      );
    }

    if (placeName) {
      const approximate = await geocodePlaceName(placeName, deadline);
      if (approximate) {
        return successResponse(
          {
            resolvedUrl,
            lat: approximate.lat,
            lng: approximate.lng,
            label: `${simplifyPlaceQueryName(placeName) ?? placeName} (perkiraan)`,
            approximate: true,
          },
          MAP_LINK_CACHE_CONTROL.approximate,
        );
      }
    }

    if (remainingMs(deadline) <= 0) {
      return errorResponse(504, "upstream_timeout");
    }
    return errorResponse(422, "coords_not_found");
  } catch {
    if (Date.now() >= deadline) {
      return errorResponse(504, "upstream_timeout");
    }
    return errorResponse(500, "internal_error");
  }
}
