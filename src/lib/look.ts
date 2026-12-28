import { useSyncExternalStore } from "react";

export type Look = "pixenor" | "classic";

declare global {
  interface Window {
    /** Set by the script in index.html, which also loads the CSS of the theme */
    pixenorLook: Look;
  }
}

const subscribe = (changed: () => void) => {
  addEventListener("lookchange", changed);
  return () => removeEventListener("lookchange", changed);
};

/** The theme that was chosen in the admin panel at admin.pixenor.com. Pages are written with the first one at build time. */
export const useLook = () => useSyncExternalStore<Look>(subscribe, () => window.pixenorLook, () => "pixenor");
