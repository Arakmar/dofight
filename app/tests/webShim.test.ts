import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Window as TauriWindow } from "@tauri-apps/api/window";
import { SHIMS } from "../src/web/shims";
import { COMMANDS, invoke } from "../src/web/tauri/core";
import { Window as ShimWindow } from "../src/web/tauri/window";

// The web build answers the Tauri calls of the app itself (web/tauri/). A command, an import or a window method the
// app starts using without an answer there would break the web page, or quietly show less: these tests name it.

/** The app's own sources: every .ts under src/ but the web build's. */
function appSources(dir = "src"): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path === join("src", "web") ? [] : appSources(path);
    return path.endsWith(".ts") ? [path] : [];
  });
}
const source = appSources().map((path) => readFileSync(path, "utf8")).join("\n");

describe("the Tauri shim against what src/ calls", () => {
  it("answers every command the app invokes, and no other", () => {
    const invoked = new Set([...source.matchAll(/invoke(?:<[^>]*>)?\(\s*"(\w+)"/g)].map((m) => m[1]));
    expect(invoked.size).toBeGreaterThan(20);
    expect([...invoked].sort()).toEqual(Object.keys(COMMANDS).sort());
  });

  it("has a module for every @tauri-apps module the app imports", () => {
    const modules = new Set([...source.matchAll(/from "(@tauri-apps\/[^"]+)"/g)].map((m) => m[1]));
    expect([...modules].sort()).toEqual(Object.keys(SHIMS).sort());
  });

  it("exports every name the app imports from each of them", async () => {
    const missing: string[] = [];
    for (const m of source.matchAll(/import\s+(type\s+)?\{([^}]+)\}\s+from\s+"(@tauri-apps\/[^"]+)"/g)) {
      if (m[1]) continue; // types only: tsconfig.web.json checks them
      const shim = await import(`../src/web/tauri/${SHIMS[m[3]].replace(/\.ts$/, "")}.ts`);
      for (const name of m[2].split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type "))) {
        if (!(name in shim)) missing.push(`${m[3]}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("has every method of Tauri's Window that the app calls", () => {
    const methods = Object.getOwnPropertyNames(TauriWindow.prototype).filter((n) => n !== "constructor");
    const called = methods.filter((n) => new RegExp(`\\.${n}\\(`).test(source));
    expect(called).toContain("startDragging");
    expect(called.filter((n) => typeof (ShimWindow.prototype as unknown as Record<string, unknown>)[n] !== "function")).toEqual([]);
  });

  it("throws on a command it does not know, and on the ones a browser tab never reaches", async () => {
    await expect(invoke("made_up")).rejects.toThrow(/unknown command/);
    for (const cmd of ["send_report", "install_ocr", "portable_install", "open_log_folder", "quit"]) {
      await expect(invoke(cmd)).rejects.toThrow(/not available/);
    }
  });

  it("is a build that reads nothing and never updates", async () => {
    expect(await invoke("dev_build")).toBe(false); // true would show the « DEV » badge
    expect(await invoke("list_dofus_windows")).toEqual([]);
    expect(await invoke("scan_now")).toBe(false);
  });
});

describe("the web build's own files", () => {
  it("aliases the same modules in its Vite config and its type check", () => {
    const paths = JSON.parse(readFileSync("tsconfig.web.json", "utf8")).compilerOptions.paths as Record<string, string[]>;
    expect(Object.fromEntries(Object.entries(paths).map(([k, v]) => [k, v[0].replace("./src/web/tauri/", "")]))).toEqual(SHIMS);
    expect(readFileSync("vite.web.config.ts", "utf8")).toContain("SHIMS");
  });

  it("leaves the installed app's Vite config without any of it", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).not.toMatch(/web\/tauri|SHIMS|VITE_WEB/);
  });
});
