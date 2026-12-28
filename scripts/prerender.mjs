// Runs after `vite build`. Writes one real HTML page per tool, plus sitemap.xml, so search engines
// and link previews see each tool's own title, description and text without running the app.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pages, sitemap } from "../dist-ssr/entry-server.js";

const template = readFileSync("dist/index.html", "utf8");
// The theme files keep their names, so their address gets a version for the caches between the server and the visitor.
const looks = createHash("sha256");
for (const f of readdirSync("dist/looks").sort()) looks.update(readFileSync(`dist/looks/${f}`));
const looksVersion = looks.digest("hex").slice(0, 10);
const fill = (html, mark, value) => {
  if (!html.includes(mark)) throw new Error(`index.html is missing ${mark}`);
  return html.replace(mark, () => value);
};

for (const { slug, head, body } of pages()) {
  let html = template.replace(/\s*<title>.*?<\/title>/s, "");
  html = fill(html, "<!--head-->", head);
  html = fill(html, "__LOOKS__", looksVersion);
  html = fill(html, '<div id="root"></div>', `<div id="root">${body}</div>`);
  // Addresses are relative because the site also runs in a subfolder on GitHub Pages.
  if (slug) html = html.replace(/(href|src)="\.\//g, '$1="../');
  mkdirSync(`dist/${slug}`, { recursive: true });
  writeFileSync(`dist/${slug ? `${slug}/` : ""}index.html`, html);
}
writeFileSync("dist/sitemap.xml", sitemap());
// The admin panel builds its form from this file.
writeFileSync("dist/options.json", readFileSync("src/lib/options.json"));
rmSync("dist-ssr", { recursive: true });
