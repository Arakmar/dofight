/** @tauri-apps/plugin-updater in a browser tab: the page is always the last release, there is nothing to update. */
export async function check(): Promise<null> {
  return null;
}
