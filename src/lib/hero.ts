import { useAdminSetting } from "./adminSetting";

export const EFFECTS = ["crop", "merge", "blur", "cut", "trim", "shrink", "none"] as const;
export type Effect = (typeof EFFECTS)[number];

/** The top of the home page, as edited in the admin panel at admin.pixenor.com. */
export type Hero = {
  /** `animate: false` keeps the look of the effect and stops its motion. `href` works like in the header menu. */
  words: { text: string; effect: Effect; animate?: boolean; href?: string }[];
  title: string;
  /** "{count}" becomes the number of tools. */
  text: string;
  /** Shown in the empty search box */
  placeholder: string;
};

export const defaultHero: Hero = {
  words: [
    { text: "Crop", effect: "crop", animate: true, href: "/crop-image/" },
    { text: "Merge", effect: "merge", animate: true, href: "/merge-pdf/" },
    { text: "Blur", effect: "blur", animate: true, href: "/blur-face/" },
    { text: "Cut out", effect: "cut", animate: true, href: "/remove-background/" },
    { text: "Trim", effect: "trim", animate: true, href: "/video-editor/" },
    { text: "Shrink", effect: "shrink", animate: true, href: "/compress-image/" },
  ],
  title: "Every image, video and PDF tool in one place",
  text: "{count} free tools with no sign-up. Everything runs in your browser, so your files never leave your device.",
  placeholder: "What do you need to do?",
};

const isWord = (w: unknown) => {
  const { text, effect, href } = (w ?? {}) as Partial<Hero["words"][number]>;
  return typeof text === "string" && EFFECTS.includes(effect!) && (href == null || /^(\/|https?:\/\/)/.test(href));
};
const isHero = (h: unknown): h is Hero => {
  if (typeof h !== "object" || h === null) return false;
  const { words, title, text, placeholder } = h as Hero;
  return Array.isArray(words) && words.every(isWord) && [title, text, placeholder].every((s) => typeof s === "string");
};

export const useHero = () => useAdminSetting("hero", "https://pixenor.com/api/hero/?site=tools", isHero, defaultHero);
