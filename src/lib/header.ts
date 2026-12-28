import { useEffect, useState } from "react";

/** The header as edited in the admin panel at admin.pixenor.com, under Tools > Tools header. */
export type Header = {
  /** Null for the logo in this repository */
  logo: string | null;
  logoDark: string | null;
  name: string;
  /** An address that starts with "/" is a page of this site. */
  menu: { label: string; href: string; button?: boolean }[];
};

const SOURCE = "https://pixenor.com/api/header/?site=tools";
const KEY = "header";

/** Used until someone edits it, and whenever pixenor.com cannot be reached on a first visit. */
export const defaultHeader: Header = {
  logo: null,
  logoDark: null,
  name: "Pixenor Tools",
  menu: [
    { label: "Remove BG", href: "/remove-background/" },
    { label: "Record screen", href: "/screen-recorder/" },
    { label: "Compress", href: "/compress-image/" },
    { label: "PDF", href: "/merge-pdf/" },
    { label: "All tools", href: "/", button: true },
  ],
};

const isHeader = (h: unknown): h is Header => typeof h === "object" && h !== null && Array.isArray((h as Header).menu) && typeof (h as Header).name === "string";

/** The copy from the last visit, so that the header does not change while the page is open. */
function remembered(): Header | null {
  try {
    const header: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isHeader(header) ? header : null;
  } catch {
    return null;
  }
}

export function useHeader(): Header {
  const [header, setHeader] = useState(() => (import.meta.env.SSR ? defaultHeader : (remembered() ?? defaultHeader)));

  useEffect(() => {
    fetch(SOURCE)
      .then((r) => (r.ok ? r.json() : undefined))
      .then((found: unknown) => {
        // `null` means that the header was not edited, or that the original was brought back.
        if (found !== null && !isHeader(found)) return;
        setHeader(found ?? defaultHeader);
        try {
          if (found) localStorage.setItem(KEY, JSON.stringify(found));
          else localStorage.removeItem(KEY);
        } catch {
          // storage blocked: the header is only not remembered
        }
      })
      .catch(() => {});
  }, []);

  return header;
}
