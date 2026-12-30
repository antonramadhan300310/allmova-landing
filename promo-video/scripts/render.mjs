import {mkdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {bundle} from "@remotion/bundler";
import {renderMedia, selectComposition} from "@remotion/renderer";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputLocation = path.join(root, "out", "allmova-intro-24s.mp4");

await mkdir(path.dirname(outputLocation), {recursive: true});

console.log("Bundling proyek Remotion...");
const serveUrl = await bundle({
  entryPoint: path.join(root, "src/index.ts"),
  publicDir: path.join(root, "public"),
});

const composition = await selectComposition({serveUrl, id: "AllmovaIntro"});
console.log(
  `Komposisi: ${composition.width}x${composition.height} @ ${composition.fps}fps, ` +
    `${composition.durationInFrames} frame (${composition.durationInFrames / composition.fps} dtk)`,
);

let lastLogged = -1;
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation,
  pixelFormat: "yuv420p",
  crf: 18,
  colorSpace: "bt709",
  imageFormat: "jpeg",
  jpegQuality: 95,
  concurrency: Number(process.env.REMOTION_CONCURRENCY ?? 3),
  onProgress: ({progress}) => {
    const percent = Math.round(progress * 100);
    if (percent !== lastLogged && percent % 5 === 0) {
      lastLogged = percent;
      console.log(`  render ${percent}%`);
    }
  },
});

console.log(`Selesai: ${outputLocation}`);
