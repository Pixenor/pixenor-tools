# Pixenor Tools

Image crop + AI background remover SaaS website. React + Vite + Tailwind.
All image processing runs in the visitor's browser, so there is no server cost and photos stay private.

## Features
- Upload by drag & drop, click, or paste (PNG/JPG/WEBP, max 15 MB)
- Crop: aspect presets (Original, 1:1, 4:3, 3:4, 16:9, 9:16), zoom, rotate, flip
- Remove background with AI (`@imgly/background-removal`, model downloads once and is cached)
- Replace background with transparent / preset / custom colour
- Undo history, export as PNG, WEBP or JPG
- Landing page with features and pricing sections

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production files in dist/
```

## Deploy
`dist/` is a static site. Deploy to Vercel, Netlify or Cloudflare Pages
(build command `npm run build`, output folder `dist`).

## Licence note
`@imgly/background-removal` is AGPL-3.0. Using it in a public website means the site's
source code must be published under AGPL, or you buy a commercial licence from IMG.LY.
Alternative: swap `src/lib/removeBg.ts` for a server API (e.g. self-hosted `rembg`, MIT licence).
