/** @tauri-apps/plugin-clipboard-manager in a browser tab: the browser's own clipboard. */
export async function readText(): Promise<string> {
  return navigator.clipboard.readText();
}

export async function writeText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}
