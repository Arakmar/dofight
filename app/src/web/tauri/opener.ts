/** @tauri-apps/plugin-opener in a browser tab: a web link opens in a new tab; nothing else is opened. */
export async function openUrl(url: string | URL): Promise<void> {
  const href = String(url);
  if (/^https:\/\//.test(href)) window.open(href, "_blank", "noopener");
}
