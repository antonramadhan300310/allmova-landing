#!/usr/bin/env node
/**
 * Regression test for the Google Maps short-link parser
 * (`src/lib/mapLink.ts`) used by `/api/resolve-map-link`.
 *
 * Covers:
 * - strict host validation (non-Google domains must yield HTTP 400),
 * - `!3d!4d` pin, `/@lat,lng` camera and `?q/ll/destination/query` parsing,
 * - coordinate range rejection,
 * - `/maps/place/<name>/` labels,
 * - static-map meta tags regardless of attribute order (`content` before
 *   `property="og:image"`), including entity/percent-encoded coordinates,
 * - ignoring the IP-derived viewport pair at the top of
 *   `APP_INITIALIZATION_STATE` (Vercel datacenter location),
 * - private-address rejection on redirect hops.
 *
 * Only the real source module is exercised; nothing is mocked.
 *
 * Usage: node scripts/resolve-map-link.test.mjs
 */

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const tempDir = await mkdtemp(path.join(tmpdir(), "allmova-map-link-test-"));
const source = await readFile(path.join(root, "src/lib/mapLink.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
await writeFile(path.join(tempDir, "mapLink.mjs"), outputText);

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push(`ok   ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

try {
  const {
    validateMapShortLinkInput,
    isAllowedMapShortLink,
    isGoogleHostname,
    isGoogleMapsDestination,
    isPrivateHostname,
    extractMapCoordinates,
    extractMapCoordinatesFromHtml,
    extractMapCoordinatesFromJson,
    extractMapCoordinatesFromBinary,
    extractMapPlaceLabel,
    extractMapTitleLabel,
    extractPreviewPlaceUrl,
    extractPreviewPlaceCoordinates,
    extractContinueTarget,
    extractShortLinkId,
    extractPlaceQueryName,
    simplifyPlaceQueryName,
    extractViewportCoordinates,
    mapLinkErrorPayload,
    MAP_LINK_CACHE_CONTROL,
  } = await import(pathToFileURL(path.join(tempDir, "mapLink.mjs")).href);

  await check("non-Google domains are rejected with HTTP 400", () => {
    for (const input of [
      "https://evil.example.com/maps/place/X",
      "https://maps.app.goo.gl.evil.com/abc",
      "https://google.com/maps/place/X",
      "https://goo.gl/abc",
      "ftp://maps.app.goo.gl/abc",
      "not a url",
      "",
    ]) {
      const result = validateMapShortLinkInput(input);
      assert.equal(result.ok, false, input);
      assert.equal(result.status, 400, input);
    }
  });

  await check("official short-link hosts are accepted", () => {
    for (const input of [
      "https://maps.app.goo.gl/abc123",
      "http://maps.app.goo.gl/abc123",
      "https://goo.gl/maps/abc123",
    ]) {
      assert.equal(isAllowedMapShortLink(input), true, input);
      assert.equal(validateMapShortLinkInput(input).ok, true, input);
    }
  });

  await check("missing url parameter is rejected with HTTP 400", () => {
    const result = validateMapShortLinkInput(null);
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
  });

  await check("!3d!4d pin is extracted and wins over the camera centre", () => {
    const url =
      "https://www.google.com/maps/place/X/@-6.2,106.8,15z/data=!4m2!3d-6.8915!4d107.6107";
    assert.deepEqual(extractMapCoordinates(url), {
      lat: -6.8915,
      lng: 107.6107,
    });
  });

  await check("/@lat,lng camera centre is extracted", () => {
    assert.deepEqual(
      extractMapCoordinates("https://www.google.com/maps/@-6.2,106.8,15z"),
      { lat: -6.2, lng: 106.8 },
    );
  });

  await check("query parameters q, ll, destination and query are extracted", () => {
    const cases = [
      ["https://www.google.com/maps?q=-6.8915,107.6107", -6.8915, 107.6107],
      ["https://maps.google.com/?ll=-6.2,106.8", -6.2, 106.8],
      ["https://www.google.com/maps?destination=1.5,-2.5", 1.5, -2.5],
      ["https://www.google.com/maps?query=90,180", 90, 180],
    ];
    for (const [url, lat, lng] of cases) {
      assert.deepEqual(extractMapCoordinates(url), { lat, lng }, url);
    }
  });

  await check("/maps/search/<lat>,+<lng> redirect targets are extracted", () => {
    assert.deepEqual(
      extractMapCoordinates(
        "https://www.google.com.mx/maps/search/19.402177,+-99.170853?entry=tts",
      ),
      { lat: 19.402177, lng: -99.170853 },
    );
  });

  await check("out-of-range coordinates are rejected", () => {
    assert.equal(
      extractMapCoordinates("https://www.google.com/maps/@91,106.8,15z"),
      null,
    );
    assert.equal(
      extractMapCoordinates("https://www.google.com/maps/@-6.2,181,15z"),
      null,
    );
    assert.equal(
      extractMapCoordinates("https://www.google.com/maps?q=-91,107"),
      null,
    );
    assert.equal(
      extractMapCoordinates("https://www.google.com/maps/place/X"),
      null,
    );
  });

  await check("/maps/place/<name>/ becomes a decoded label", () => {
    assert.equal(
      extractMapPlaceLabel(
        "https://www.google.com/maps/place/Dago+Bakery+Punclut/@-6.8,107.6,17z",
      ),
      "Dago Bakery Punclut (Google Maps)",
    );
    assert.equal(
      extractMapPlaceLabel(
        "https://www.google.com/maps/place/Dago%20Bakery%20Punclut/@-6.8,107.6,17z",
      ),
      "Dago Bakery Punclut (Google Maps)",
    );
    assert.equal(
      extractMapPlaceLabel("https://www.google.com/maps?q=-6.8,107.6"),
      null,
    );
  });

  await check("Google Maps destinations are recognised, short links are not", () => {
    assert.equal(
      isGoogleMapsDestination("https://www.google.com/maps/place/X"),
      true,
    );
    assert.equal(
      isGoogleMapsDestination("https://maps.google.com/?q=-6.8,107.6"),
      true,
    );
    assert.equal(
      isGoogleMapsDestination("https://maps.app.goo.gl/abc123"),
      false,
    );
    assert.equal(
      isGoogleMapsDestination("https://evil.example.com/maps/place/X"),
      false,
    );
  });

  await check("private and loopback redirect targets are blocked", () => {
    for (const host of [
      "localhost",
      "127.0.0.1",
      "10.0.0.5",
      "172.16.1.1",
      "192.168.1.1",
      "169.254.169.254",
      "::1",
      "fd00::1",
    ]) {
      assert.equal(isPrivateHostname(host), true, host);
    }
    assert.equal(isPrivateHostname("maps.google.com"), false);
    assert.equal(isPrivateHostname("8.8.8.8"), false);
  });

  await check("og:image static map centre is parsed from HTML", () => {
    const html = [
      "<html><head>",
      '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?center=-6.8915%2C107.6107&zoom=15&size=600x300&markers=color:red%7C-6.8915%2C107.6107">',
      "</head><body></body></html>",
    ].join("");
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.8915,
      lng: 107.6107,
    });
  });

  await check("itemprop=image static map centre is parsed from HTML", () => {
    const html =
      '<meta content="https://maps.google.com/maps/api/staticmap?center=-6.2,106.8&amp;zoom=12" itemprop="image">';
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.2,
      lng: 106.8,
    });
  });

  await check("static map markers are used when center is absent", () => {
    const html =
      '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?size=600x300&markers=color:red%7Clabel:A%7C-7.2575%2C112.7521">';
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -7.2575,
      lng: 112.7521,
    });
  });

  await check("HTML !3d!4d and /@lat,lng patterns are parsed", () => {
    assert.deepEqual(
      extractMapCoordinatesFromHtml(
        '<script>var u="/maps/place/X/@-6.2,106.8,15z/data=!4m2!3d-6.8915!4d107.6107";</script>',
      ),
      { lat: -6.8915, lng: 107.6107 },
    );
    assert.deepEqual(
      extractMapCoordinatesFromHtml(
        '<a href="https://www.google.com/maps/@-6.2,106.8,15z">x</a>',
      ),
      { lat: -6.2, lng: 106.8 },
    );
  });

  await check("[null,null,lat,lng] JSON arrays are parsed from HTML", () => {
    assert.deepEqual(
      extractMapCoordinatesFromHtml(
        "<script>window.data=[[null,null,-6.8915,107.6107]];</script>",
      ),
      { lat: -6.8915, lng: 107.6107 },
    );
    assert.deepEqual(
      extractMapCoordinatesFromHtml(
        "<script>window.APP_INITIALIZATION_STATE=[[[null,null,3.5952,98.6722]]];</script>",
      ),
      { lat: 3.5952, lng: 98.6722 },
    );
  });

  await check("HTML coordinates outside range or at 0,0 are rejected", () => {
    for (const html of [
      "<script>window.data=[[null,null,91,107.6107]];</script>",
      "<script>window.data=[[null,null,-6.8915,181]];</script>",
      "<script>window.data=[[null,null,0,0]];</script>",
      '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?center=0%2C0">',
      "<html>no coordinates here</html>",
      "",
    ]) {
      assert.equal(extractMapCoordinatesFromHtml(html), null, html);
    }
  });

  await check("og:title becomes a label with the Google Maps suffix removed", () => {
    assert.equal(
      extractMapTitleLabel(
        '<meta property="og:title" content="Dago Bakery Punclut - Google Maps">',
      ),
      "Dago Bakery Punclut",
    );
    assert.equal(
      extractMapTitleLabel(
        '<meta content="Pantai Kuta &amp; Sunset - Google Maps" name="og:title">',
      ),
      "Pantai Kuta & Sunset",
    );
    assert.equal(extractMapTitleLabel("<html></html>"), null);
  });

  await check("consent pages expose their ?continue= destination", () => {
    assert.equal(
      extractContinueTarget(
        "https://consent.google.com/m?continue=https%3A%2F%2Fwww.google.com%2Fmaps%2Fplace%2FX%2F%40-6.2%2C106.8%2C15z&gl=ID",
      ),
      "https://www.google.com/maps/place/X/@-6.2,106.8,15z",
    );
    assert.equal(
      extractContinueTarget("https://www.google.com/maps/place/X"),
      null,
    );
    assert.equal(
      extractContinueTarget(
        "https://consent.google.com/m?continue=javascript%3Aalert(1)",
      ),
      null,
    );
  });

  await check("spoofed Google hosts are not treated as Google", () => {
    assert.equal(isGoogleHostname("https://www.google.com/maps"), true);
    assert.equal(isGoogleHostname("https://maps.google.co.id"), true);
    assert.equal(isGoogleHostname("https://google.com.evil.com/maps"), false);
    assert.equal(
      isGoogleMapsDestination("https://google.com.evil.com/maps/place/X"),
      false,
    );
  });

  await check("Google's default world-view static map is not a pin", () => {
    assert.equal(
      extractMapCoordinatesFromHtml(
        '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?center=37.0625%2C-95.677068&amp;zoom=4&amp;size=900x900">',
      ),
      null,
    );
    assert.equal(
      extractMapCoordinatesFromHtml(
        '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?center=37.0625%2C-95.677068&amp;zoom=15">',
      ),
      null,
    );
  });

  await check("preview/place JSON payload yields coordinates", () => {
    const json =
      ")]}'\n[null,[],null,null,[[2794.26,11.573195,45.544963],[0,0,0]]," +
      'null,[null,null,45.544962999999996,11.573195],"0x477f322085032267:0x971009d62c31f087"]';
    assert.deepEqual(extractMapCoordinatesFromJson(json), {
      lat: 45.544962999999996,
      lng: 11.573195,
    });
    assert.equal(extractMapCoordinatesFromJson("[null,null,0,0]"), null);
    assert.equal(extractMapCoordinatesFromJson(""), null);
  });

  await check("og:image with content before property is parsed", () => {
    const html =
      '<meta content="https://maps.google.com/maps/api/staticmap?center=-6.7399%2C107.6535&amp;zoom=15&amp;size=600x300" property="og:image">';
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.7399,
      lng: 107.6535,
    });
  });

  await check("og:image attributes split across lines are parsed", () => {
    const html =
      '<meta\n  content="https://maps.google.com/maps/api/staticmap?center=-6.7399,107.6535&zoom=16"\n  property="og:image"\n>';
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.7399,
      lng: 107.6535,
    });
  });

  await check("Vercel datacenter viewport coordinates are ignored", () => {
    const html = [
      "<html><head>",
      '<meta content="https://maps.google.com/maps/api/staticmap?center=39.0267994%2C-77.844326&amp;zoom=15&amp;size=900x900" property="og:image">',
      "</head><body><script>",
      "window.APP_INITIALIZATION_STATE=[[[3252884.2,-77.844326,39.0267994],[0,0,0],[1024,768],13.1],",
      "[[null,null,39.0267994,-77.844326]]];",
      "</script><script>",
      'window.data=[[null,null,-6.7398216,107.6542424],"0x2e691f0177a5f129:0xa260f3b9bbb492e3","Savia Hotel & Resort Ciater"];',
      "</script></body></html>",
    ].join("");
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.7398216,
      lng: 107.6542424,
    });
  });

  await check("page with only the server viewport yields no coordinates", () => {
    const html = [
      "<script>",
      "window.APP_INITIALIZATION_STATE=[[[3252884.2,-77.844326,39.0267994],[0,0,0],[1024,768],13.1]];",
      "</script>",
      "<script>window.data=[[null,null,39.0267994,-77.844326]];</script>",
    ].join("");
    assert.equal(extractMapCoordinatesFromHtml(html), null);
  });

  await check("without a place id the last JSON pair wins over the viewport", () => {
    const html =
      "<script>window.data=[[null,null,39.0267994,-77.844326],[null,null,-6.7398216,107.6542424]];</script>";
    assert.deepEqual(extractMapCoordinatesFromHtml(html), {
      lat: -6.7398216,
      lng: 107.6542424,
    });
  });

  await check("JSON payload ignores a leading server viewport pair", () => {
    const json =
      ')]}\'\n[null,null,null,null,[[1,2,3],[0,0,0],[1024,768],13.1],' +
      "[null,null,39.0267994,-77.844326]," +
      '"Savia Hotel & Resort Ciater",null,[null,null,-6.7398216,107.6542424],"0x2e691f0177a5f129:0xa260f3b9bbb492e3"';
    assert.deepEqual(extractMapCoordinatesFromJson(json), {
      lat: -6.7398216,
      lng: 107.6542424,
    });
  });

  await check("preview/place URL is found in the destination HTML", () => {
    assert.equal(
      extractPreviewPlaceUrl(
        '<link href="/maps/preview/place?authuser=0&amp;hl=id&amp;pb=%211m15%211s0x47">',
      ),
      "https://www.google.com/maps/preview/place?authuser=0&hl=id&pb=%211m15%211s0x47",
    );
    assert.equal(extractPreviewPlaceUrl("<html></html>"), null);
  });

  await check("pin is read from the preview URL pb even for octet-stream", () => {
    const preview =
      "https://www.google.com/maps/preview/place?authuser=0&hl=id&q=Monumen+Nasional" +
      "&pb=%211m10%212sMonumen+Nasional%213m8%211m3%211d3966.666426976269" +
      "%212d106.8271528%213d-6.1753924%213m2%211i1024%212i768";
    assert.deepEqual(extractPreviewPlaceCoordinates(preview), {
      lat: -6.1753924,
      lng: 106.8271528,
    });

    assert.deepEqual(
      extractPreviewPlaceCoordinates(
        "https://www.google.com/maps/preview/place?pb=!3d-6.2!4d106.8",
      ),
      { lat: -6.2, lng: 106.8 },
    );

    // The same pair is the region viewport, not the place, when it matches
    // the IP-derived viewport of the page.
    assert.equal(
      extractPreviewPlaceCoordinates(preview, {
        viewport: { lat: -6.1753924, lng: 106.8271528 },
      }),
      null,
    );
  });

  await check("place names are shortened for Photon", () => {
    assert.equal(
      simplifyPlaceQueryName(
        "7M63+2C8 Savia Hotel & Resort Ciater, Nagrak, Kec. Ciater, " +
          "Kabupaten Subang, Jawa Barat 41281",
      ),
      "Savia Hotel & Resort Ciater",
    );
    assert.equal(
      simplifyPlaceQueryName("Dago Bakery Punclut"),
      "Dago Bakery Punclut",
    );
    assert.equal(simplifyPlaceQueryName("1,2"), null);
    assert.equal(simplifyPlaceQueryName("+62 812"), null);
  });

  await check("preview pb with only the world view yields no pin", () => {
    assert.equal(
      extractPreviewPlaceCoordinates(
        "https://www.google.com/maps/preview/place?pb=!1m14!2sMonumen+Nasional" +
          "!3m12!1m3!1d2.608160252827102E7!2d-95.677068!3d37.06250000000001",
      ),
      null,
    );
    assert.equal(
      extractPreviewPlaceCoordinates(
        "https://www.google.com/maps/preview/place?pb=!2d0!3d0",
      ),
      null,
    );
    assert.equal(
      extractPreviewPlaceCoordinates(
        "https://www.google.com/maps/preview/place?hl=id",
      ),
      null,
    );
  });

  await check("generic og:title does not become a label", () => {
    assert.equal(
      extractMapTitleLabel('<meta property="og:title" content="Google Maps">'),
      null,
    );
  });

  await check("short link ids are stable cache keys", () => {
    const cases = [
      ["https://maps.app.goo.gl/abc123", "abc123"],
      ["http://maps.app.goo.gl/AbC-12_3/", "AbC-12_3"],
      ["https://maps.app.goo.gl/abc123?utm=1", "abc123"],
      ["https://goo.gl/maps/xyz789", "xyz789"],
      ["https://goo.gl/maps/xyz789?g_st=ic", "xyz789"],
    ];
    for (const [url, id] of cases) {
      assert.equal(extractShortLinkId(url), id, url);
    }

    for (const url of [
      "https://www.google.com/maps/place/X",
      "https://goo.gl/abc123",
      "https://maps.app.goo.gl/",
      "https://maps.app.goo.gl.evil.com/abc123",
      "https://maps.app.goo.gl/a",
      "https://maps.app.goo.gl/abc/def",
      "not a url",
    ]) {
      assert.equal(extractShortLinkId(url), null, url);
    }
  });

  await check("/maps/place/<name>/ becomes a Photon query name", () => {
    assert.equal(
      extractPlaceQueryName(
        "https://www.google.com/maps/place/Dago+Bakery+Punclut/@-6.8,107.6,17z",
      ),
      "Dago Bakery Punclut",
    );
    assert.equal(
      extractPlaceQueryName(
        "https://www.google.com/maps/place/Dago%20Bakery%20Punclut",
      ),
      "Dago Bakery Punclut",
    );
    assert.equal(
      extractPlaceQueryName("https://www.google.com/maps/place/-6.8,107.6"),
      null,
    );
    assert.equal(
      extractPlaceQueryName("https://www.google.com/maps/place/X"),
      null,
    );
    assert.equal(
      extractPlaceQueryName("https://www.google.com/maps?q=-6.8,107.6"),
      null,
    );
  });

  await check("preview payload is parsed whether it is JSON or octet-stream", () => {
    const payload =
      ")]}'\n[null,[],null,null,[[2794.26,11.573195,45.544963],[0,0,0]]," +
      'null,[null,null,45.544962999999996,11.573195],"0x477f322085032267:0x971009d62c31f087"]';
    const expected = { lat: 45.544962999999996, lng: 11.573195 };

    assert.deepEqual(extractMapCoordinatesFromBinary(payload), expected);
    assert.deepEqual(
      extractMapCoordinatesFromBinary(new TextEncoder().encode(payload)),
      expected,
    );
  });

  await check("textual lat,lng pairs next to the place id are parsed", () => {
    const payload =
      'prefix,"0x2e691f0177a5f129:0xa260f3b9bbb492e3","Savia Hotel",-6.7398216,107.6542424';
    assert.deepEqual(extractMapCoordinatesFromJson(payload), {
      lat: -6.7398216,
      lng: 107.6542424,
    });
    assert.equal(extractMapCoordinatesFromJson("versi 1.2.3,4.5.6"), null);
  });

  await check("binary float64 pin next to the place id is recovered", () => {
    const placeId = "0x2e691f0177a5f129:0xa260f3b9bbb492e3";
    const buffer = Buffer.alloc(placeId.length + 64);
    buffer.write(placeId, 0, "latin1");
    buffer.writeDoubleLE(-6.7398216, placeId.length);
    buffer.writeDoubleLE(107.6542424, placeId.length + 8);

    assert.deepEqual(extractMapCoordinatesFromBinary(buffer), {
      lat: -6.7398216,
      lng: 107.6542424,
    });
  });

  await check("binary float32 pin next to the place name is recovered", () => {
    const name = "Savia Hotel & Resort Ciater";
    const buffer = Buffer.alloc(256);
    buffer.write(name, 0, "latin1");
    buffer.writeFloatLE(-6.7398216, name.length);
    buffer.writeFloatLE(107.6542424, name.length + 4);

    assert.deepEqual(extractMapCoordinatesFromBinary(buffer, { placeName: name }), {
      lat: Math.fround(-6.7398216),
      lng: Math.fround(107.6542424),
    });
  });

  await check("raw bytes without a place id are not trusted", () => {
    const buffer = Buffer.alloc(512);
    for (let i = 0; i < buffer.length; i += 1) {
      buffer[i] = (i * 37 + 11) % 256;
    }
    assert.equal(extractMapCoordinatesFromBinary(buffer), null);
  });

  await check("binary scan ignores the IP-derived viewport pair", () => {
    const placeId = "0x2e691f0177a5f129:0xa260f3b9bbb492e3";
    const buffer = Buffer.alloc(placeId.length + 64);
    buffer.write(placeId, 0, "latin1");
    buffer.writeDoubleLE(39.0267994, placeId.length);
    buffer.writeDoubleLE(-77.844326, placeId.length + 8);

    assert.equal(
      extractMapCoordinatesFromBinary(buffer, {
        viewport: { lat: 39.0267994, lng: -77.844326 },
      }),
      null,
    );
  });

  await check("viewport coordinates are exported for the preview scan", () => {
    assert.deepEqual(
      extractViewportCoordinates(
        "<script>window.APP_INITIALIZATION_STATE=[[[1,-77.844326,39.0267994],[0,0,0]]];</script>",
      ),
      { lat: 39.0267994, lng: -77.844326 },
    );
    assert.equal(extractViewportCoordinates("<html></html>"), null);
  });

  await check("error contract carries code, retryable and no-store", () => {
    const notLink = mapLinkErrorPayload("not_short_link");
    assert.equal(notLink.ok, false);
    assert.equal(notLink.code, "not_short_link");
    assert.equal(notLink.retryable, false);
    assert.ok(notLink.error.length > 0);

    for (const code of ["coords_not_found", "upstream_timeout"]) {
      const payload = mapLinkErrorPayload(code);
      assert.equal(payload.ok, false);
      assert.equal(payload.code, code);
      assert.equal(payload.retryable, true);
      assert.ok(payload.error.length > 0);
    }

    const custom = mapLinkErrorPayload("internal_error", "boom");
    assert.equal(custom.error, "boom");

    assert.equal(
      MAP_LINK_CACHE_CONTROL.accurate,
      "public, max-age=86400, s-maxage=86400",
    );
    assert.equal(MAP_LINK_CACHE_CONTROL.approximate, "public, max-age=300");
    assert.equal(MAP_LINK_CACHE_CONTROL.none, "no-store");

    const invalid = validateMapShortLinkInput(
      "https://evil.example.com/maps/place/X",
    );
    assert.equal(invalid.ok, false);
    assert.equal(invalid.code, "not_short_link");
  });
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log(results.join("\n"));
console.log(
  process.exitCode ? "\nmap-link test: FAILED" : "\nmap-link test: PASSED",
);
