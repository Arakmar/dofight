/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" in the web build (vite.web.config.ts), unset in the installed app. */
  readonly VITE_WEB?: string;
  /** The app's version (app/package.json), written in by the web build. */
  readonly VITE_DOFIGHT_VERSION?: string;
}
