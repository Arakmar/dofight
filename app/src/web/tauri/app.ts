/** @tauri-apps/api/app in a browser tab: the version is app/package.json's, written in by the web build. */
export async function getVersion(): Promise<string> {
  return import.meta.env.VITE_DOFIGHT_VERSION ?? "0.0.0";
}
