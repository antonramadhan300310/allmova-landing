import { NextResponse, type NextRequest } from "next/server";
import {
  extractContinueTarget,
  extractMapCoordinates,
  extractMapCoordinatesFromHtml,
  extractMapCoordinatesFromJson,
  extractMapPlaceLabel,
  extractMapTitleLabel,
  extractPreviewPlaceUrl,
  isGoogleHostname,
  isGoogleMapsDestination,
  isPrivateHostname,
  validateMapShortLinkInput,
} from "@/lib/mapLink";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=3600",
};

const MAX_REDIRECT_HOPS = 5;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_HTML_LENGTH = 2_000_000;
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/124.0.0.0 Mobile Safari/537.36 ALLMOVA-MapLinkResolver/1.0";
// Google only serves the server-rendered map data (static map preview and
// `/maps/preview/place` link) to a desktop browser user agent.
const PAGE_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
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

function jsonResponse(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: CORS_HEADERS });
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Follows redirects manually so we only read `Location` headers and stop as
 * soon as the destination is a Google Maps URL, without downloading the page.
 */
async function followRedirects(startUrl: string): Promise<string> {
  let currentUrl = startUrl;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop += 1) {
    if (isGoogleMapsDestination(currentUrl)) return currentUrl;

    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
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

/**
 * Downloads a Google page/endpoint so coordinates can be recovered from its
 * body. Only Google hosts are fetched, which keeps this safe from SSRF.
 */
async function fetchGoogleText(
  url: string,
  accept: string,
  expectedType: string,
): Promise<string | null> {
  if (!isGoogleHostname(url)) return null;

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        ...BROWSER_HEADERS,
        "User-Agent": PAGE_USER_AGENT,
        Accept: accept,
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType && !contentType.includes(expectedType)) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const text = await response.text();
    return text.slice(0, MAX_HTML_LENGTH);
  } catch {
    return null;
  }
}

function fetchDestinationHtml(url: string): Promise<string | null> {
  return fetchGoogleText(
    withIndonesianLocale(url),
    "text/html,application/xhtml+xml",
    "html",
  );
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

/**
 * Fetches the `/maps/preview/place` payload linked from the destination page.
 * That JSON carries the pin for modern place links whose URL only has a place
 * id (`!1s0x...:0x...`) and no `!3d!4d` or `/@lat,lng` segment.
 */
async function fetchPreviewPlaceJson(
  html: string,
): Promise<string | null> {
  const previewUrl = extractPreviewPlaceUrl(html);
  if (!previewUrl) return null;
  return fetchGoogleText(previewUrl, "*/*", "json");
}

/** Resolves consent redirects (`?continue=`) without leaving Google's hosts. */
async function resolveConsentRedirect(url: string): Promise<string> {
  if (isGoogleMapsDestination(url)) return url;

  const target = extractContinueTarget(url);
  if (!target || !isGoogleHostname(target)) return url;

  try {
    if (isPrivateHostname(new URL(target).hostname)) return url;
  } catch {
    return url;
  }

  return followRedirects(target);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const validation = validateMapShortLinkInput(
      request.nextUrl.searchParams.get("url"),
    );
    if (!validation.ok) {
      return jsonResponse(
        { ok: false, error: validation.error },
        validation.status,
      );
    }

    const redirectedUrl = await followRedirects(validation.url);
    const resolvedUrl = await resolveConsentRedirect(redirectedUrl);

    let coordinates = extractMapCoordinates(resolvedUrl);
    let label = extractMapPlaceLabel(resolvedUrl);

    if (!coordinates) {
      const html = await fetchDestinationHtml(resolvedUrl);
      if (html) {
        coordinates = extractMapCoordinatesFromHtml(html);
        if (!label) label = extractMapTitleLabel(html);

        if (!coordinates) {
          const previewJson = await fetchPreviewPlaceJson(html);
          if (previewJson) {
            coordinates = extractMapCoordinatesFromJson(previewJson);
          }
        }
      }
    }

    if (!coordinates) {
      return jsonResponse(
        {
          ok: false,
          error: "Koordinat tidak ditemukan pada URL tujuan Google Maps.",
        },
        422,
      );
    }

    return jsonResponse({
      ok: true,
      resolvedUrl,
      lat: coordinates.lat,
      lng: coordinates.lng,
      label,
    });
  } catch {
    return jsonResponse(
      { ok: false, error: "Gagal memproses link Google Maps." },
      500,
    );
  }
}
