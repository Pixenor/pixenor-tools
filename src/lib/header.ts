import { useAdminSetting } from "./adminSetting";

/** The header as edited in the admin panel at admin.pixenor.com, under Tools > Tools logo & menu. */
export type Header = {
  /** Null for the logo in this repository */
  logo: string | null;
  logoDark: string | null;
  name: string;
  /** An address that starts with "/" is a page of this site. */
  menu: { label: string; href: string; button?: boolean }[];
};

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

export const useHeader = () => useAdminSetting("header2", "https://pixenor.com/api/header/?site=tools", isHeader, defaultHeader);
