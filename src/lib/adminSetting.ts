import { useEffect, useState } from "react";

/**
 * Something edited in the admin panel at admin.pixenor.com and read from pixenor.com. The site's own `initial` value is
 * used until someone edits it, and whenever pixenor.com cannot be reached on a first visit.
 */
export function useAdminSetting<T>(key: string, source: string, isValid: (value: unknown) => value is T, initial: T): T {
  /** The copy from the last visit, so that the page does not change while it is open. */
  const remembered = (): T | null => {
    try {
      localStorage.removeItem("header"); // the copy with an older logo
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      return isValid(value) ? value : null;
    } catch {
      return null;
    }
  };
  const [setting, setSetting] = useState(() => (import.meta.env.SSR ? initial : (remembered() ?? initial)));

  useEffect(() => {
    fetch(source)
      .then((r) => (r.ok ? r.json() : undefined))
      .then((found: unknown) => {
        // `null` means that it was not edited, or that the original was brought back.
        if (found !== null && !isValid(found)) return;
        const next = found ?? initial;
        setSetting((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
        try {
          if (found) localStorage.setItem(key, JSON.stringify(found));
          else localStorage.removeItem(key);
        } catch {
          // storage blocked: it is only not remembered
        }
      })
      .catch(() => {});
  }, []);

  return setting;
}
