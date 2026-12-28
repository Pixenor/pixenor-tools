import { useMemo, useSyncExternalStore } from "react";
import type { Tool } from "../tools/registry";
import published from "./options.json";

export type Look = "pixenor" | "classic";

declare global {
  interface Window {
    /**
     * What was chosen in the admin panel at admin.pixenor.com. Set by the script in index.html, which also loads the CSS of the
     * theme and sets the colours. `options` has only the values of options.json that were changed.
     */
    pixenorSite: { look: Look; options: Record<string, unknown> };
  }
}

const subscribe = (changed: () => void) => {
  addEventListener("sitechange", changed);
  return () => removeEventListener("sitechange", changed);
};

/** The chosen theme. Pages are written with the first one at build time. */
export const useLook = () => useSyncExternalStore<Look>(subscribe, () => window.pixenorSite.look, () => "pixenor");

const fields: { id: string; value: string | boolean }[] = published.groups.flatMap((g): { id: string; value: string | boolean }[] => g.fields);
const original: Record<string, unknown> = Object.fromEntries(fields.map((f) => [f.id, f.value]));
const none = {};

/** The options of options.json, which the admin panel builds its form from (Tools > Tools options) */
export function useOptions() {
  const changed: Record<string, unknown> = useSyncExternalStore(subscribe, () => window.pixenorSite.options, () => none);
  return useMemo(() => {
    const read = (id: string) => (typeof changed[id] === typeof original[id] ? changed[id] : original[id]);
    return {
      text: (id: string) => String(read(id) ?? ""),
      on: (id: string) => read(id) !== false,
      /** Whether a tool is in the lists. A tool that options.json does not have yet is. */
      listed: (tool: Tool) => read(`tool.${tool.id}`) !== false,
    };
  }, [changed]);
}
