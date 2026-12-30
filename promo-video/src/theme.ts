/**
 * Token visual video promo. Palet mengikuti brief komersial
 * (#0A0A0A / #FFFFFF / #A1A1AA / #A3E635) dan tetap selaras dengan
 * `src/lib/allmovaBrand.ts` untuk bentuk mark serta wordmark.
 */
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;
export const TOTAL_FRAMES = 720;

export const COLORS = {
  bg: "#0A0A0A",
  white: "#FFFFFF",
  muted: "#A1A1AA",
  lime: "#A3E635",
  limeSoft: "#BEF264",
  limeDeep: "#69D900",
  ink: "#0A0A0A",
  panel: "#111113",
  hairline: "rgba(255,255,255,0.10)",
  limeGlow: "rgba(163,230,53,0.16)",
} as const;

/** Safe zone Reels/TikTok: hindari tepi atas, tepi bawah, dan kolom tombol kanan. */
export const SAFE = {
  top: 250,
  bottom: 1620,
  side: 84,
  right: 120,
} as const;

export const FONT_STACK =
  "'Plus Jakarta Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export type SceneTiming = {start: number; duration: number};

export const SCENES = {
  hook: {start: 0, duration: 90},
  intro: {start: 90, duration: 120},
  routes: {start: 210, duration: 120},
  hero: {start: 330, duration: 150},
  showcase: {start: 480, duration: 120},
  cta: {start: 600, duration: 120},
} satisfies Record<string, SceneTiming>;

/** Overlap antar scene agar transisi silang terasa mulus (bukan cut kaku). */
export const CROSSFADE = 8;

export const SPRING = {
  soft: {damping: 18, mass: 0.9, stiffness: 110},
  snappy: {damping: 14, mass: 0.7, stiffness: 130},
  heavy: {damping: 20, mass: 1.1, stiffness: 90},
} as const;
