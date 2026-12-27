// Runs after `vite build`. Writes one real HTML page per tool, plus sitemap.xml, so search engines
// and link previews see each tool's own title, description and text without running the app.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pages, sitemap } from "../dist-ssr/entry-server.js";

const template = readFileSync("dist/index.html", "utf8");
const fill = (html, mark, value) => {
  if (!html.includes(mark)) throw new Error(`index.html is missing ${mark}`);
  return html.replace(mark, () => value);
};

for (const { slug, head, body } of pages()) {
  let html = template.replace(/\s*<title>.*?<\/title>/s, "");
  html = fill(html, "<!--head-->", head);
  html = fill(html, '<div id="root"></div>', `<div id="root">${body}</div>`);
  // Addresses are relative because the site also runs in a subfolder on GitHub Pages.
  if (slug) html = html.replace(/(href|src)="\.\//g, '$1="../');
  mkdirSync(`dist/${slug}`, { recursive: true });
  writeFileSync(`dist/${slug ? `${slug}/` : ""}index.html`, html);
}
writeFileSync("dist/sitemap.xml", sitemap());
rmSync("dist-ssr", { recursive: true });
