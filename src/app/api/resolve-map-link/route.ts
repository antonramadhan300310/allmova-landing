import { NextResponse, type NextRequest } from "next/server";
import {
  extractMapCoordinates,
  extractMapPlaceLabel,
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
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/124.0.0.0 Mobile Safari/537.36 ALLMOVA-MapLinkResolver/1.0";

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
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
        },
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

    const resolvedUrl = await followRedirects(validation.url);
    const coordinates = extractMapCoordinates(resolvedUrl);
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
      label: extractMapPlaceLabel(resolvedUrl),
    });
  } catch {
    return jsonResponse(
      { ok: false, error: "Gagal memproses link Google Maps." },
      500,
    );
  }
}
