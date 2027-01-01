# Pixenor Tools

Free image and PDF tools that run entirely in the browser. React + Vite + Tailwind.
Live: https://tools.pixenor.com/ (GitHub Pages copy: https://pixenor.github.io/pixenor-tools/)

## Tools
| Category | Tools |
|---|---|
| AI tools | Remove background, Image upscaler (2×/4×), Image to text (OCR, incl. Bangla), Face blur, Object eraser |
| Screen & video | Screenshot, Screen recorder, Video editor, Video to audio (MP3, WAV or original) |
| Edit images | Crop, Collage maker, Meme maker |
| Optimise images | Compress, Resize, Convert (PNG/JPG/WEBP/AVIF), batch + ZIP download |
| PDF tools | Merge (download in high, medium or low quality), Split, Compress, Image to PDF |

Each tool has its own page, e.g. `/compress-image/`, `/merge-pdf/`, `/image-upscaler/`. Older links such as `/#compress` still open.

**Search engines:** `npm run build` also writes a real HTML page for every tool and `sitemap.xml` (`scripts/prerender.mjs`).
A new tool needs an entry in `src/tools/pages.ts` with its address, title, description and help text; the build stops without one.
The main address is tools.pixenor.com, and the GitHub Pages copy points search engines there.

**Video to audio** takes an uploaded file or a direct link to a video file (`https://…/clip.mp4`). The browser reads the
link itself, so the site hosting the file must allow it (CORS). Links to YouTube, TikTok and similar pages are not
supported. For a public Facebook video, `public/api/facebook.php` looks up the file through Facebook's embed player, signed
out, and the browser reads it from Facebook. That needs PHP, so it works on tools.pixenor.com but not on GitHub Pages.

**Themes:** there are two, chosen at admin.pixenor.com under Tools > Tools theme: Pixenor (`src/App.tsx`) and Classic, the first
design (`src/looks/Classic.tsx`). Colours, corners, fonts, buttons and the hero of each are in one plain CSS file, `public/looks/<theme>.css`,
which can also be edited in the admin panel. The admin panel reads those files from tools.pixenor.com, so keep their addresses, and keep
them plain CSS without Tailwind. The script at the top of `index.html` loads the right one before the first paint; `?theme=classic` shows a
theme without choosing it. Use tokens in the components: `bg-page` behind everything, `bg-surface` for cards (not `bg-white`), the `slate`
scale for text and borders, the `indigo` scale for the main colour, and `bg-ink` for panels that stay dark. Check a change in both themes.
Dark mode follows the device until the visitor uses the header switch.

**Options:** `src/lib/options.json` lists what can be changed in the admin panel under Tools > Tools options, such as colours, the footer
and which tools are listed. The build publishes it as `/options.json`, and the admin panel makes its form from that file. To add an option,
add it there and read it with `useOptions()` from `src/lib/look.ts`. A new tool also needs its switch there.

**Fonts:** Sofia Pro and Obviously are commercial, so their files are not in this public repository. They must be in
`fonts/` on the tools.pixenor.com server, and a deploy must not delete that folder. Without them, as on GitHub Pages, the
site uses Figtree and Archivo.

**Header:** the logo, name and menu are edited at admin.pixenor.com, under Tools > Tools logo & menu. The page reads them from
`https://pixenor.com/api/header/?site=tools`. Until someone edits them, `src/lib/header.ts` decides.

**Account:** the list of Pixenor apps, with Sign in at its end, comes from `https://pixenor.com/account.js`, see "Pixenor account" in the README of the
website. The tools need no account, and nothing about files is sent.
Someone who is signed in and has a company in Pixenor Office can also open its pictures and PDFs in a tool, and save a result there after the
download (`src/lib/office.ts`). A file is sent only when they press Save. Neither this
nor the Sign in button shows on other addresses, such as GitHub Pages.

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production files in dist/
```
Pushing to `main` deploys to GitHub Pages automatically (`.github/workflows/deploy.yml`).

## Libraries and model licences
| Feature | Library / model | Licence | Downloaded from |
|---|---|---|---|
| Background removal | @imgly/background-removal (ISNet) | **AGPL-3.0** (this repo is public, which satisfies it; a closed-source version needs a commercial licence) | staticimgly.com |
| Upscale | Transformers.js + Swin2SR (Xenova/swin2SR-*) | Apache-2.0 | huggingface.co |
| OCR | tesseract.js | Apache-2.0 | cdn.jsdelivr.net |
| Face blur | MediaPipe Tasks Vision, BlazeFace short-range | Apache-2.0 | jsdelivr + storage.googleapis.com |
| Object eraser | MI-GAN (andraniksargsyan/migan) + onnxruntime-web | MIT / MIT | huggingface.co + jsdelivr |
| AVIF encoding | @jsquash/avif | Apache-2.0 | bundled |
| PDF | pdf-lib, pdf.js | MIT, Apache-2.0 | bundled |
| Video to audio | Mediabunny | MPL-2.0 | bundled |
| MP3 encoding | @mediabunny/mp3-encoder (LAME) | MPL-2.0, LAME is LGPL | bundled |
| Icons | lucide-react | ISC | bundled |
| Fallback fonts | Figtree, Archivo | OFL-1.1 | bundled |
| ZIP | JSZip | MIT (dual MIT/GPL, MIT chosen) | bundled |

The same list is on the site at `/licences/`, with a link to this repository. The AGPL needs visitors to be offered the source, so keep
that page linked from the footer, and update `src/components/Licences.tsx` with this table.

AI models download once on first use and are cached by the browser.
