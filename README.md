# Pixenor Tools

Free image and PDF tools that run entirely in the browser. React + Vite + Tailwind.
Live: https://pixenor.github.io/pixenor-tools/

## Tools
| Category | Tools |
|---|---|
| AI tools | Remove background, Image upscaler (2×/4×), Image to text (OCR, incl. Bangla), Face blur, Object eraser |
| Edit images | Crop, Collage maker, Meme maker |
| Optimise images | Compress, Resize, Convert (PNG/JPG/WEBP/AVIF), batch + ZIP download |
| PDF tools | Merge, Split, Compress, Image to PDF |

Each tool has its own link, e.g. `/#compress`, `/#pdf-merge`, `/#upscale`.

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
| ZIP | JSZip | MIT (dual MIT/GPL, MIT chosen) | bundled |

AI models download once on first use and are cached by the browser.
