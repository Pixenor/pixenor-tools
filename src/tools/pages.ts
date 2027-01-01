/** Address, search result text and help text for each tool page, keyed by the tool's id in registry.tsx. */
export type PageInfo = {
  /** Folder name in the address: https://tools.pixenor.com/<slug>/. Changing one breaks links, so add a redirect. */
  slug: string;
  /** Search result title; " | Pixenor Tools" is added. */
  title: string;
  /** Search result text, about 150 characters. */
  description: string;
  steps: string[];
  faq: [question: string, answer: string][];
};

const LOCAL: [string, string] = ["Are my files uploaded?", "No. The work happens in your browser, so your files stay on your device. Only what you save to Pixenor Office yourself is sent there."];
const FREE: [string, string] = ["Is it free?", "Yes. There is no sign-up and no watermark."];

export const PAGES: Record<string, PageInfo> = {
  // Not a tool: src/components/Licences.tsx
  licences: {
    slug: "licences",
    title: "Licences",
    description: "The open source projects behind Pixenor Tools, their licences, and the source code of the site.",
    steps: [],
    faq: [],
  },
  "remove-bg": {
    slug: "remove-background",
    title: "Remove Background from Image Free",
    description: "Remove the background from a photo automatically with AI. Save a transparent PNG or add a new colour. Free, no sign-up, and your photo stays on your device.",
    steps: ["Upload a photo of a person, product or pet.", "Let the AI cut out the subject. The first use downloads the AI model.", "Keep it transparent or pick a background colour, then download."],
    faq: [["How do I get a transparent background?", "Leave the background on transparent and download as PNG or WEBP. JPG can't store transparency, so it gets a white background."], LOCAL, FREE],
  },
  upscale: {
    slug: "image-upscaler",
    title: "Free AI Image Upscaler, 2x and 4x",
    description: "Make small or blurry photos 2x or 4x bigger and sharper with AI. Free image upscaler that runs in your browser, with no sign-up and no watermark.",
    steps: ["Upload a small or blurry image.", "Choose Photo (4×) or Sharp (2×).", "Start the upscale, then download the PNG."],
    faq: [["How long does it take?", "It can take up to a minute, depending on your device and the image. The first use also downloads the AI model."], LOCAL, FREE],
  },
  ocr: {
    slug: "image-to-text",
    title: "Image to Text Converter (OCR), Bangla and English",
    description: "Copy text from photos, screenshots and scans. Free online OCR for Bangla, English, Hindi, Arabic, Urdu and more. Works in your browser with no sign-up.",
    steps: ["Upload a photo, screenshot or scan.", "Choose the language that is in the image.", "Extract the text, then copy it."],
    faq: [["Can it read Bangla text?", "Yes. Choose বাংলা (Bengali), or English + বাংলা when the image has both."], ["How do I get better results?", "Use a sharp, straight photo with good light, and choose the right language before you start."], LOCAL],
  },
  "face-blur": {
    slug: "blur-face",
    title: "Blur Faces in Photos Free",
    description: "Find and blur faces in a photo automatically. Blur, pixelate or fully cover them, and add your own areas. Free, private and no sign-up.",
    steps: ["Upload a photo with faces.", "Click a box to turn it off or on, or drag to cover another area.", "Choose blur, pixelate or solid, then download."],
    faq: [["Can I hide something that isn't a face?", "Yes. Drag on the photo to cover any area, such as a number plate or an address."], ["Which style hides a face best?", "Solid covers the area completely. A light blur can still leave a person recognisable."], LOCAL],
  },
  "object-erase": {
    slug: "object-eraser",
    title: "Remove Objects from Photos Free",
    description: "Paint over a person, object or text in a photo and AI fills the gap. Free online object remover with no sign-up. Your photo stays on your device.",
    steps: ["Upload a photo.", "Paint over the object, person or text you want gone.", "Press Erase, then download the PNG."],
    faq: [["The result isn't clean. What can I do?", "Paint a little past the edges of the object, and erase big areas in smaller parts."], ["Why is the first time slower?", "The first use downloads an AI model of about 28 MB. Your browser keeps it for next time."], LOCAL],
  },
  screenshot: {
    slug: "screenshot",
    title: "Take a Screenshot Online, Annotate and Copy",
    description: "Capture a screen, window or tab, select an area, add arrows and text, then copy or save it. Free online screenshot tool with nothing to install.",
    steps: ["Press Take screenshot and pick a screen, window or tab.", "Drag to select the part you want, then draw or add text.", "Press Ctrl+C to copy it, or save it as PNG."],
    faq: [["Does it work on a phone?", "No. Phone browsers don't allow screen capture. Use Chrome, Edge or Firefox on a computer."], ["Can I set a delay?", "Yes, 3, 5 or 10 seconds, which helps when you need to open a menu first."], LOCAL],
  },
  "screen-recorder": {
    slug: "screen-recorder",
    title: "Free Online Screen Recorder with Audio",
    description: "Record your screen with microphone and system sound in your browser. No install, no watermark, no sign-up. Save in up to 1080p and edit it here.",
    steps: ["Choose microphone, system sound and 720p or 1080p.", "Start, then pick the screen, window or tab to record.", "Stop, then download the video or open it in the video editor."],
    faq: [["How do I record the computer's sound?", "In Chrome, turn on “Share tab audio” or “Share system audio” in the window where you pick what to record."], ["Does it work on a phone?", "No. Phone browsers don't allow screen recording. Use Chrome, Edge or Firefox on a computer."], LOCAL],
  },
  "video-trim": {
    slug: "video-editor",
    title: "Free Online Video Editor: Trim, Cut and Resize",
    description: "Trim, split, cut and speed up videos, or resize them for Reels, TikTok and YouTube. Free online video editor with no watermark and no sign-up.",
    steps: ["Upload a video.", "Trim, split or delete parts, change the speed, or choose a shape such as 9:16.", "Export, then download."],
    faq: [["Which size is right for Reels and TikTok?", "Choose 9:16. For a normal YouTube video choose 16:9."], ["How long does the export take?", "About as long as the finished video, because it plays through once while saving."], LOCAL],
  },
  "video-to-audio": {
    slug: "video-to-audio",
    title: "Video to MP3 Converter Free",
    description: "Turn a video into MP3, WAV or its original audio. Upload an MP4, WEBM or MOV, or paste a link to a video file. Free, with no sign-up.",
    steps: ["Upload a video, or paste a link to a video file or a public Facebook video.", "Choose MP3, WAV or Original.", "Download the audio."],
    faq: [["Which quality should I choose?", "192 kbps suits most uses. Original copies the sound as it is in the video, with no quality loss."], ["Do YouTube and TikTok links work?", "No. Those sites don't allow it. Upload a video that is yours or that you have permission to use."], ["Are my videos uploaded?", "No. A video you choose from your device is converted in your browser. If you paste a Facebook link, only the link goes to our server, to find the video."]],
  },
  crop: {
    slug: "crop-image",
    title: "Crop Image Online Free, Rotate and Flip",
    description: "Crop, rotate and flip a photo online. Use 1:1, 4:3, 16:9 and 9:16 shapes for social media, or add space around the image. Free, with no sign-up.",
    steps: ["Upload an image.", "Choose a shape, then move, zoom, rotate or flip.", "Apply the crop, choose PNG, WEBP or JPG, and download."],
    faq: [["Can I fit a whole photo into a square?", "Yes. Choose 1:1 and zoom out. The space around the photo is filled with the colour you pick."], LOCAL, FREE],
  },
  collage: {
    slug: "collage-maker",
    title: "Free Photo Collage Maker Online",
    description: "Combine 2 to 9 photos into one collage. Choose the layout, size, spacing, corners and background colour. Free, with no sign-up and no watermark.",
    steps: ["Add your photos.", "Choose a layout and a size, such as 1:1, 4:5 or 9:16.", "Set the spacing, corners and background, then download."],
    faq: [["How many photos fit in one collage?", "Up to 9, in a 3 by 3 grid."], LOCAL, FREE],
  },
  meme: {
    slug: "meme-maker",
    title: "Free Meme Maker, No Watermark",
    description: "Add top and bottom text to any image, classic meme style or with caption bars. Change text size and colours. Free meme generator with no watermark.",
    steps: ["Upload an image.", "Type the top and bottom text, and choose a style.", "Set the size and colours, then download."],
    faq: [["Can I put the text outside the picture?", "Yes. Choose Caption bars to place the text above and below the image."], LOCAL, FREE],
  },
  compress: {
    slug: "compress-image",
    title: "Compress Images Online Free (JPG, PNG, WEBP)",
    description: "Make JPG, PNG, WEBP and AVIF images smaller while keeping them sharp. Compress many at once and download a ZIP. Free, private and no sign-up.",
    steps: ["Add one or more images.", "Set the quality. 60 to 80% looks the same for most photos.", "Compress, then download each image or all as a ZIP."],
    faq: [["Which format makes the smallest file?", "AVIF and WEBP are usually smaller than JPG at the same quality. Choose JPG when the image must open everywhere."], LOCAL, FREE],
  },
  resize: {
    slug: "resize-image",
    title: "Resize Image Online Free, by Pixels or Percent",
    description: "Change image size by exact pixels or by percent. Resize many photos at once and download them as a ZIP. Free, with no sign-up, in your browser.",
    steps: ["Add one or more images.", "Choose percent, or type the width and height in pixels.", "Resize, then download each image or all as a ZIP."],
    faq: [["Can I make a small image bigger without blur?", "Resizing alone won't add detail. Use the image upscaler for that."], LOCAL, FREE],
  },
  convert: {
    slug: "convert-image",
    title: "Convert Images to JPG, PNG, WEBP or AVIF Free",
    description: "Convert images between PNG, JPG, WEBP and AVIF, in any direction and many at once. Free online image converter with no sign-up and no upload.",
    steps: ["Add one or more images.", "Choose JPG, PNG, WEBP or AVIF.", "Convert, then download each image or all as a ZIP."],
    faq: [["How do I convert WEBP to JPG?", "Add the WEBP file, choose JPG as the output format, then convert and download."], ["Which format keeps transparency?", "PNG, WEBP and AVIF do. JPG doesn't."], LOCAL],
  },
  "pdf-merge": {
    slug: "merge-pdf",
    title: "Merge PDF Files Online Free",
    description: "Join several PDF files into one, in any order. Free PDF merger with no sign-up and no watermark. Your files are not uploaded.",
    steps: ["Add the PDFs you want to join.", "Use the arrows to set the order.", "Merge, then download in high, medium or low quality."],
    faq: [["Which quality should I choose?", "High keeps the original quality and is best for printing. Medium and Low make the pictures inside the PDF smaller, so the file is easier to send. Typed text stays sharp in all three, but text in scanned pages is a picture, so it gets softer."], ["Is there a size limit?", "Each PDF can be up to 200 MB."], LOCAL, FREE],
  },
  "pdf-split": {
    slug: "split-pdf",
    title: "Split PDF Online Free, Extract Pages",
    description: "Split a PDF into single pages or page ranges, or take out only the pages you need. Free, with no sign-up. Your file is not uploaded.",
    steps: ["Upload a PDF.", "Choose every page, ranges, or extract pages, such as 1-3, 5.", "Split, then download."],
    faq: [["How do I save only some pages?", "Choose Extract pages and type the pages to keep. You get one PDF with only those pages."], LOCAL, FREE],
  },
  "pdf-compress": {
    slug: "compress-pdf",
    title: "Compress PDF Online Free, Reduce PDF Size",
    description: "Make big scanned or photo-heavy PDFs much smaller. Choose light, medium or strong compression. Free, with no sign-up. Your file is not uploaded.",
    steps: ["Upload a PDF.", "Choose light, medium or strong compression.", "Compress, check the new size, then download."],
    faq: [["Can I still select the text afterwards?", "No. Pages are saved again as images, so keep the original if you need to copy or search its text."], ["Why did my PDF not get smaller?", "A PDF that is mostly text is often small already. Scans and photos shrink the most."], LOCAL],
  },
  "image-to-pdf": {
    slug: "image-to-pdf",
    title: "Image to PDF Converter Free (JPG, PNG to PDF)",
    description: "Turn JPG, PNG and WEBP photos or scans into one PDF. Set the order, page size and margin. Free, with no sign-up. Your photos are not uploaded.",
    steps: ["Add your photos or scans.", "Set the order, the page size (A4, Letter or fit image) and the margin.", "Create the PDF and download it."],
    faq: [["Can I put several photos in one PDF?", "Yes. Each photo gets its own page, in the order you set."], LOCAL, FREE],
  },
};

export const SITE = "https://tools.pixenor.com/";
export const HOME_TITLE = "Pixenor Tools: Free Online Image, Video and PDF Tools";
export const HOME_DESCRIPTION = "Free online tools to remove backgrounds, compress and convert images, record your screen, edit videos, and merge or split PDFs. No sign-up, right in your browser.";
export const pageTitle = (id?: string) => (id && PAGES[id] ? `${PAGES[id].title} | Pixenor Tools` : HOME_TITLE);
