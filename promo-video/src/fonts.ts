import {staticFile} from "remotion";

const WEIGHTS = [400, 500, 600, 700, 800];

let pending: Promise<void> | null = null;

const loadFace = async (weight: number) => {
  const response = await fetch(staticFile(`fonts/pjs-${weight}.woff2`));
  const buffer = await response.arrayBuffer();
  const face = new FontFace("Plus Jakarta Sans", buffer, {
    weight: String(weight),
    style: "normal",
    display: "block",
  });
  await face.load();
  document.fonts.add(face);
};

/** Memuat seluruh bobot Plus Jakarta Sans dari `public/fonts` sekali saja. */
export const loadFonts = (): Promise<void> => {
  if (!pending) {
    pending = Promise.all(WEIGHTS.map(loadFace)).then(() => undefined);
  }
  return pending;
};
