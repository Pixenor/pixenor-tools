import { renderToString } from "react-dom/server";
import App from "./App";
import { HOME_DESCRIPTION, pageTitle, PAGES, SITE } from "./tools/pages";
import { TOOLS } from "./tools/registry";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PUBLISHER = { "@type": "Organization", "@id": "https://pixenor.com/#organization", name: "Pixenor", url: "https://pixenor.com/" };

function head(id?: string) {
  const tool = TOOLS.find((t) => t.id === id);
  const url = id ? `${SITE}${PAGES[id].slug}/` : SITE;
  const title = esc(pageTitle(id));
  const description = esc(id ? PAGES[id].description : HOME_DESCRIPTION);
  const data = tool
    ? [
        {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: tool.name,
          url,
          description: PAGES[tool.id].description,
          applicationCategory: tool.category === "PDF tools" ? "UtilitiesApplication" : "MultimediaApplication",
          operatingSystem: "Any",
          browserRequirements: "Requires JavaScript",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          publisher: PUBLISHER,
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Pixenor Tools", item: SITE },
            { "@type": "ListItem", position: 2, name: tool.name, item: url },
          ],
        },
      ]
    : [{ "@context": "https://schema.org", "@type": "WebSite", name: "Pixenor Tools", url: SITE, publisher: PUBLISHER },
        {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Free online tools",
          itemListElement: TOOLS.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${SITE}${PAGES[t.id].slug}/` })),
        }];
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Pixenor Tools" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE}og.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...data.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, "\\u003c")}</script>`),
  ].join("\n    ");
}

/** Every page to write at build time. `slug` is "" for the home page. */
export const pages = () =>
  [undefined, ...TOOLS.map((t) => t.id), "licences"].map((id) => {
    if (id && !PAGES[id]) throw new Error(`src/tools/pages.ts has no entry for the tool "${id}"`);
    return { slug: id ? PAGES[id].slug : "", head: head(id), body: renderToString(<App page={id} />) };
  });

export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...TOOLS.map((t) => `${PAGES[t.id].slug}/`)]
    .map((p) => `  <url><loc>${SITE}${p}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
