import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export type Category = "AI tools" | "Screen & video" | "Edit images" | "Optimise images" | "PDF tools";

export type Tool = {
  id: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
  category: Category;
  badge?: string;
  Component: LazyExoticComponent<ComponentType>;
};

const ImageBatch = () => import("./ImageBatch");
const CropBg = () => import("./CropBg");

export const TOOLS: Tool[] = [
  { id: "remove-bg", name: "Remove background", desc: "Cut out people, products and pets automatically.", icon: "🪄", color: "from-indigo-500 to-violet-500", category: "AI tools", badge: "AI",
    Component: lazy(() => CropBg().then((m) => ({ default: () => <m.default tab="bg" /> }))) },
  { id: "upscale", name: "Image upscaler", desc: "Make small or blurry photos 2× or 4× bigger and sharper.", icon: "🔎", color: "from-sky-500 to-indigo-500", category: "AI tools", badge: "AI", Component: lazy(() => import("./Upscale")) },
  { id: "ocr", name: "Image to text (OCR)", desc: "Pull text out of photos and screenshots. Supports Bangla.", icon: "🔤", color: "from-emerald-500 to-teal-500", category: "AI tools", badge: "AI", Component: lazy(() => import("./Ocr")) },
  { id: "face-blur", name: "Face blur", desc: "Find and blur, pixelate or hide faces for privacy.", icon: "🙈", color: "from-amber-500 to-orange-500", category: "AI tools", badge: "AI", Component: lazy(() => import("./FaceBlur")) },
  { id: "object-erase", name: "Object eraser", desc: "Paint over anything unwanted and AI fills the gap.", icon: "🧽", color: "from-pink-500 to-rose-500", category: "AI tools", badge: "AI", Component: lazy(() => import("./ObjectErase")) },

  { id: "screenshot", name: "Screenshot", desc: "Capture, select an area, add arrows and text, Ctrl+C to copy.", icon: "📸", color: "from-blue-500 to-indigo-600", category: "Screen & video", Component: lazy(() => import("./Screenshot")) },
  { id: "screen-recorder", name: "Screen recorder", desc: "Record your screen with mic and system sound. No install.", icon: "🎥", color: "from-red-500 to-pink-600", category: "Screen & video", Component: lazy(() => import("./ScreenRecorder")) },
  { id: "video-trim", name: "Video editor", desc: "Trim, split, cut, speed up and resize for Reels, TikTok and YouTube.", icon: "🎬", color: "from-purple-500 to-indigo-600", category: "Screen & video", Component: lazy(() => import("./VideoTrim")) },
  { id: "video-to-audio", name: "Video to audio", desc: "Paste a Facebook or video file link, or upload a video, and download its sound as MP3.", icon: "🎵", color: "from-teal-500 to-cyan-600", category: "Screen & video", Component: lazy(() => import("./VideoToAudio")) },

  { id: "crop", name: "Crop image", desc: "Crop, rotate and flip with social media presets.", icon: "✂️", color: "from-zinc-600 to-zinc-800", category: "Edit images",
    Component: lazy(() => CropBg().then((m) => ({ default: () => <m.default tab="crop" /> }))) },
  { id: "collage", name: "Collage maker", desc: "Combine photos into beautiful grid layouts.", icon: "🧩", color: "from-fuchsia-500 to-pink-500", category: "Edit images", Component: lazy(() => import("./Collage")) },
  { id: "meme", name: "Meme maker", desc: "Add classic top and bottom meme text to any image.", icon: "😂", color: "from-yellow-400 to-amber-500", category: "Edit images", Component: lazy(() => import("./Meme")) },

  { id: "compress", name: "Compress image", desc: "Shrink file size while keeping quality. Batch supported.", icon: "🗜️", color: "from-green-500 to-emerald-600", category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="compress" /> }))) },
  { id: "resize", name: "Resize image", desc: "Change dimensions by percent or exact pixels.", icon: "📐", color: "from-cyan-500 to-sky-600", category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="resize" /> }))) },
  { id: "convert", name: "Convert format", desc: "PNG, JPG, WEBP and AVIF, in any direction.", icon: "🔁", color: "from-violet-500 to-purple-600", category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="convert" /> }))) },

  { id: "pdf-merge", name: "Merge PDF", desc: "Join several PDFs into one, in any order.", icon: "📚", color: "from-red-500 to-rose-600", category: "PDF tools", Component: lazy(() => import("./PdfMerge")) },
  { id: "pdf-split", name: "Split PDF", desc: "Split into pages or ranges, or extract pages.", icon: "📑", color: "from-orange-500 to-red-500", category: "PDF tools", Component: lazy(() => import("./PdfSplit")) },
  { id: "pdf-compress", name: "Compress PDF", desc: "Make big scanned PDFs much smaller.", icon: "📉", color: "from-rose-500 to-pink-600", category: "PDF tools", Component: lazy(() => import("./PdfCompress")) },
  { id: "image-to-pdf", name: "Image to PDF", desc: "Turn photos and scans into a single PDF.", icon: "🖼️", color: "from-red-400 to-orange-500", category: "PDF tools", Component: lazy(() => import("./ImageToPdf")) },
];

export const CATEGORIES: Category[] = ["AI tools", "Screen & video", "Edit images", "Optimise images", "PDF tools"];
