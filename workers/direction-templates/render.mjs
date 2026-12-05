import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

process.env.DISABLE_TELEMETRY = "true";
const { renderVideo } = await import("@revideo/renderer");

const { width, height, frames, accent, background, ink, title, subtitle } = JSON.parse(await readFile(process.argv[2], "utf8"));
const encode = value => Buffer.from(value, "utf8").toString("base64");
const path = await renderVideo({
  projectFile: "./project.ts",
  variables: { title: encode(title), subtitle: encode(subtitle), accent, background, ink, seconds: (frames + 2) / 30 },
  settings: {
    outDir: "output",
    outFile: "brand.mp4",
    workers: 1,
    ffmpeg: { ffmpegPath: process.env.FFMPEG_PATH || "ffmpeg", ffprobePath: process.env.FFPROBE_PATH || "ffprobe" },
    puppeteer: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking", "--disable-gpu"],
    },
    viteConfig: {
      server: { host: "localhost" }, cacheDir: ".vite-cache", logLevel: "warn",
      resolve: { dedupe: ["@revideo/core", "@revideo/2d"] },
      optimizeDeps: { noDiscovery: true, include: ["@revideo/core", "@revideo/2d"] },
    },
    projectSettings: { size: { x: width, y: height }, exporter: { name: "@revideo/core/wasm" } },
  },
});
// Revideo quantizes scene waits to frames. Trim the extra hold to the requested cut length.
execFileSync(process.env.FFMPEG_PATH || "ffmpeg", [
  "-hide_banner", "-loglevel", "error", "-nostdin", "-i", path, "-map", "0:v:0", "-an",
  "-frames:v", String(frames), "-c:v", "libx264", "-threads", "2", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", "scene.mp4",
], { stdio: "inherit" });
