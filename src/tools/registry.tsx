import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import {
  Camera, Clapperboard, Combine, Crop, Eraser, FileDown, FileImage, ImageUpscale, Laugh, LayoutDashboard, Minimize2, MonitorDot, Music, RefreshCw, Scaling, ScanFace, ScanText, Scissors, WandSparkles, type LucideIcon,
} from "lucide-react";

export type Category = "AI tools" | "Screen & video" | "Edit images" | "Optimise images" | "PDF tools";

export type Tool = {
  id: string;
  name: string;
  desc: string;
  icon: LucideIcon;
  category: Category;
  badge?: string;
  Component: LazyExoticComponent<ComponentType>;
};

const ImageBatch = () => import("./ImageBatch");
const CropBg = () => import("./CropBg");

export const TOOLS: Tool[] = [
  { id: "remove-bg", name: "Remove background", desc: "Cut out people, products and pets automatically.", icon: WandSparkles, category: "AI tools", badge: "AI",
    Component: lazy(() => CropBg().then((m) => ({ default: () => <m.default tab="bg" /> }))) },
  { id: "upscale", name: "Image upscaler", desc: "Make small or blurry photos 2× or 4× bigger and sharper.", icon: ImageUpscale, category: "AI tools", badge: "AI", Component: lazy(() => import("./Upscale")) },
  { id: "ocr", name: "Image to text (OCR)", desc: "Pull text out of photos and screenshots. Supports Bangla.", icon: ScanText, category: "AI tools", badge: "AI", Component: lazy(() => import("./Ocr")) },
  { id: "face-blur", name: "Face blur", desc: "Find and blur, pixelate or hide faces for privacy.", icon: ScanFace, category: "AI tools", badge: "AI", Component: lazy(() => import("./FaceBlur")) },
  { id: "object-erase", name: "Object eraser", desc: "Paint over anything unwanted and AI fills the gap.", icon: Eraser, category: "AI tools", badge: "AI", Component: lazy(() => import("./ObjectErase")) },

  { id: "screenshot", name: "Screenshot", desc: "Capture, select an area, add arrows and text, Ctrl+C to copy.", icon: Camera, category: "Screen & video", Component: lazy(() => import("./Screenshot")) },
  { id: "screen-recorder", name: "Screen recorder", desc: "Record your screen with mic and system sound. No install.", icon: MonitorDot, category: "Screen & video", Component: lazy(() => import("./ScreenRecorder")) },
  { id: "video-trim", name: "Video editor", desc: "Trim, split, cut, speed up and resize for Reels, TikTok and YouTube.", icon: Clapperboard, category: "Screen & video", Component: lazy(() => import("./VideoTrim")) },
  { id: "video-to-audio", name: "Video to audio", desc: "Paste a Facebook or video file link, or upload a video, and download its sound as MP3.", icon: Music, category: "Screen & video", Component: lazy(() => import("./VideoToAudio")) },

  { id: "crop", name: "Crop image", desc: "Crop, rotate and flip with social media presets.", icon: Crop, category: "Edit images",
    Component: lazy(() => CropBg().then((m) => ({ default: () => <m.default tab="crop" /> }))) },
  { id: "collage", name: "Collage maker", desc: "Combine photos into beautiful grid layouts.", icon: LayoutDashboard, category: "Edit images", Component: lazy(() => import("./Collage")) },
  { id: "meme", name: "Meme maker", desc: "Add classic top and bottom meme text to any image.", icon: Laugh, category: "Edit images", Component: lazy(() => import("./Meme")) },

  { id: "compress", name: "Compress image", desc: "Shrink file size while keeping quality. Batch supported.", icon: Minimize2, category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="compress" /> }))) },
  { id: "resize", name: "Resize image", desc: "Change dimensions by percent or exact pixels.", icon: Scaling, category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="resize" /> }))) },
  { id: "convert", name: "Convert image", desc: "PNG, JPG, WEBP and AVIF, in any direction.", icon: RefreshCw, category: "Optimise images",
    Component: lazy(() => ImageBatch().then((m) => ({ default: () => <m.default mode="convert" /> }))) },

  { id: "pdf-merge", name: "Merge PDF", desc: "Join several PDFs into one, in any order.", icon: Combine, category: "PDF tools", Component: lazy(() => import("./PdfMerge")) },
  { id: "pdf-split", name: "Split PDF", desc: "Split into pages or ranges, or extract pages.", icon: Scissors, category: "PDF tools", Component: lazy(() => import("./PdfSplit")) },
  { id: "pdf-compress", name: "Compress PDF", desc: "Make big scanned PDFs much smaller.", icon: FileDown, category: "PDF tools", Component: lazy(() => import("./PdfCompress")) },
  { id: "image-to-pdf", name: "Image to PDF", desc: "Turn photos and scans into a single PDF.", icon: FileImage, category: "PDF tools", Component: lazy(() => import("./ImageToPdf")) },
];

export const CATEGORIES: Category[] = ["AI tools", "Screen & video", "Edit images", "Optimise images", "PDF tools"];
