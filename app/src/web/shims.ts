/** The web build's Tauri shim: each @tauri-apps module the app imports, and the file under web/tauri/ that answers
 * in its place (vite.web.config.ts aliases them, tsconfig.web.json type-checks the app against them). A module the
 * app imports without a line here fails the contract test (tests/webShim.test.ts). */
export const SHIMS: Record<string, string> = {
  "@tauri-apps/api/core": "core.ts",
  "@tauri-apps/api/event": "event.ts",
  "@tauri-apps/api/app": "app.ts",
  "@tauri-apps/api/window": "window.ts",
  "@tauri-apps/plugin-updater": "updater.ts",
  "@tauri-apps/plugin-process": "process.ts",
  "@tauri-apps/plugin-opener": "opener.ts",
  "@tauri-apps/plugin-clipboard-manager": "clipboard.ts",
};
