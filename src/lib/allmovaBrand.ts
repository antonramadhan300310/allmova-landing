/**
 * Sumber tunggal identitas visual ALLMOVA (mark, wordmark, tagline, warna).
 * Nilai di sini harus sama dengan `src/lib/allmovaBrand.ts` di repo aplikasi
 * `strava-3d-app` agar landing page dan aplikasi Android tampil identik.
 */

export const ALLMOVA_LIME = "#B9F51E";
export const ALLMOVA_LIME_BRIGHT = "#D5FF24";
export const ALLMOVA_LIME_DEEP = "#69D900";
export const ALLMOVA_LIME_HOVER = "#A5E012";
export const ALLMOVA_CHARCOAL = "#0D1112";
export const ALLMOVA_SURFACE = "#151B1D";
export const ALLMOVA_OLIVE = "#1E2E16";
export const ALLMOVA_WHITE = "#FFFFFF";
export const ALLMOVA_WHITE_SHADE = "#D9E0E2";

export const ALLMOVA_WORDMARK = "ΛLLMOVA";
export const ALLMOVA_TAGLINE = "Every Move Matters.";

/** Kanvas persegi tempat ikon berdiri sendiri dipusatkan. */
export const ALLMOVA_MARK_VIEWBOX = 512;

/** Bounding box ketat artwork di dalam kanvas 512 × 512. */
export const ALLMOVA_MARK_CONTENT = {
  x: 45,
  y: 80,
  width: 435,
  height: 285,
} as const;

export const ALLMOVA_MARK_LIME_PATHS = [
  "M105 290 L230 95 Q240 80 256 80 L285 80 L345 174 L300 174 L258 119 L165 290 Z",
  "M45 365 C130 260 240 215 440 180 C465 176 480 185 452 198 C280 245 170 290 135 365 Z",
] as const;

export const ALLMOVA_MARK_WHITE_PATHS = [
  "M160 365 L248 270 L285 310 L245 365 Z",
  "M290 240 L390 365 L335 365 L270 280 Z",
] as const;
