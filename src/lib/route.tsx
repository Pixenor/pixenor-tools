import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { PAGES } from "../tools/pages";

/**
 * Each tool has a real address (/compress-image/), so search engines can list it. The site also runs in a
 * subfolder on GitHub Pages, so the root is found from where this script was loaded: <root>/assets/*.js.
 */
const self = import.meta.url;
export const ROOT = import.meta.env.SSR ? "./" : import.meta.env.DEV ? "/" : new URL("../", self).pathname;

export const toolHref = (id?: string) => (id ? `${ROOT}${PAGES[id].slug}/` : ROOT);

const idFromPath = (path: string) => {
  const slug = path.slice(ROOT.length).replace(/\/(index\.html)?$/, "");
  return Object.keys(PAGES).find((id) => PAGES[id].slug === slug);
};

/** Links from before tools had their own address looked like /#compress. */
function upgradeOldLink() {
  const id = location.hash.slice(1);
  if (Object.hasOwn(PAGES, id)) history.replaceState(null, "", toolHref(id) + location.search);
}

const CHANGED = "routechange";

/** The id of the open tool, or undefined on the home page. */
export function useRoute(initial?: string) {
  const [id, setId] = useState(() => {
    if (import.meta.env.SSR) return initial;
    upgradeOldLink();
    return idFromPath(location.pathname);
  });
  useEffect(() => {
    const on = () => {
      upgradeOldLink();
      setId(idFromPath(location.pathname));
    };
    const events = ["popstate", "hashchange", CHANGED];
    events.forEach((e) => addEventListener(e, on));
    return () => events.forEach((e) => removeEventListener(e, on));
  }, []);
  return id;
}

/** Link to a tool, or to the home page without `to`. Opens without reloading, which also keeps a file handed to the next tool. */
export function ToolLink({ to, onClick, ...rest }: { to?: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState(null, "", toolHref(to));
    dispatchEvent(new Event(CHANGED));
    scrollTo(0, 0);
  };
  return <a {...rest} href={toolHref(to)} onClick={go} />;
}

/** Link from the header, whose address comes from the admin panel: "/merge-pdf/", or a full link to another site. */
export function HeaderLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  if (!href.startsWith("/")) return <a {...rest} href={href} {...(/^https?:/.test(href) && { target: "_blank", rel: "noopener" })} />;
  const id = Object.keys(PAGES).find((id) => `/${PAGES[id].slug}/` === href);
  if (id || href === "/") return <ToolLink {...rest} to={id} />;
  return <a {...rest} href={ROOT + href.slice(1)} />;
}
