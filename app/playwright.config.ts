// The presentation's pictures (e2e/shots.spec.ts), taken from the built web page: `pnpm build:web`, then
// `pnpm shots`. The page is served as `pnpm preview:web` serves it, at /app/.
import { defineConfig } from "@playwright/test";
// @ts-expect-error type error without @types/node package
import process from "node:process";

const PORT = 1431;

export default defineConfig({
  testDir: "e2e",
  // one picture after the other: the same machine state for each, and the pictures' order in the log
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}/app/`,
    // the browser Playwright installs (CI), or one already on this computer (DOFIGHT_SHOTS_CHANNEL=msedge)
    ...(process.env.DOFIGHT_SHOTS_CHANNEL ? { channel: process.env.DOFIGHT_SHOTS_CHANNEL } : { browserName: "chromium" }),
    // the page's colours as written, whatever screen this computer has (its profile would change them)
    // and on Linux, unhinted text: hinting rounds each letter to whole pixels and spread the bold text wide
    launchOptions: { args: ["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-gpu", "--disable-gpu-rasterization", "--num-raster-threads=1", "--disable-partial-raster"] },
  },
  webServer: {
    // `pnpm preview:web` without pnpm: the Linux pictures run in an image that has Node and not pnpm (e2e/linux-shots.sh)
    command: "node node_modules/vite/bin/vite.js preview --config vite.web.config.ts",
    url: `http://localhost:${PORT}/app/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
