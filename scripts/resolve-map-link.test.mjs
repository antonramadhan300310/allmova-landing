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
    isGoogleMapsDestination,
    isPrivateHostname,
    extractMapCoordinates,
    extractMapPlaceLabel,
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
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log(results.join("\n"));
console.log(
  process.exitCode ? "\nmap-link test: FAILED" : "\nmap-link test: PASSED",
);
