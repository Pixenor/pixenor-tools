import {
  ALL_FORMATS, BlobSource, BufferTarget, canEncodeAudio, Conversion, FlacOutputFormat, Input, Mp3OutputFormat, Mp4OutputFormat,
  OggOutputFormat, Output, Quality, UnsupportedInputFormatError, UrlSource, WavOutputFormat, type ConversionAudioOptions, type OutputFormat,
} from "mediabunny";
import { ROOT } from "./route";

export type AudioFormat = "mp3" | "wav" | "original";
export type AudioResult = { blob: Blob; ext: string };

/** An error whose message can be shown to the visitor as it is. */
export class UserError extends Error {}

const PAGE_SITES = ["youtube.com", "youtu.be", "instagram.com", "tiktok.com", "twitter.com", "x.com", "vimeo.com", "dailymotion.com"];

const onSite = (url: URL, sites: string[]) => {
  const host = url.hostname.toLowerCase();
  return sites.some((s) => host === s || host.endsWith(`.${s}`));
};

export const isFacebookLink = (url: URL) => onSite(url, ["facebook.com", "fb.watch"]);

const FACEBOOK_ERRORS: Record<string, string> = {
  private: "Facebook doesn't show this video without signing in, or its owner doesn't let other sites play it. Only public videos work here. If the video is yours, download it from Facebook and upload the file.",
  link: "No video was found at that Facebook link. Open the video on Facebook, choose Share, then Copy link, and paste that.",
  busy: "That's a lot of Facebook links at once. Wait a minute, then try again.",
};

/** Asks our own server (public/api/facebook.php) where the file of a public Facebook video is. */
async function facebookFile(url: URL, signal: AbortSignal): Promise<URL> {
  let data: { video?: string; error?: string };
  try {
    const link = new URL(url);
    link.protocol = "https:";
    const res = await fetch(new URL(`${ROOT}api/facebook.php?url=${encodeURIComponent(link.href)}`, location.origin), { signal });
    data = await res.json();
  } catch (e) {
    if (signal.aborted) throw e;
    data = {};
  }
  if (data.video) return new URL(data.video);
  throw new UserError(FACEBOOK_ERRORS[data.error ?? ""] ?? "Couldn't get this video from Facebook right now. Try again later, or upload the video file.");
}

/** Checks a pasted link and returns it as a URL, or throws a UserError saying what is wrong with it. */
export function parseVideoLink(text: string): URL {
  const raw = text.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new UserError("That doesn't look like a link. It should look like https://example.com/video.mp4");
  }
  if (!/^https?:$/.test(url.protocol)) throw new UserError("Only http and https links work here.");
  if (onSite(url, PAGE_SITES))
    throw new UserError("This is a link to a page, not to a video file, and that site doesn't allow downloading from it here. If the video is yours, download it from your account there and upload the file below.");
  return url;
}

export function linkName(url: URL) {
  if (isFacebookLink(url)) return "Facebook video";
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  try {
    return decodeURIComponent(last) || url.hostname;
  } catch {
    return last;
  }
}

/** Container that can hold each codec without re-encoding it. */
function originalFormat(codec: string): { format: OutputFormat; ext: string } | null {
  if (codec === "aac") return { format: new Mp4OutputFormat(), ext: "m4a" };
  if (codec === "mp3") return { format: new Mp3OutputFormat(), ext: "mp3" };
  if (codec === "opus" || codec === "vorbis") return { format: new OggOutputFormat(), ext: codec === "opus" ? "opus" : "ogg" };
  if (codec === "flac") return { format: new FlacOutputFormat(), ext: "flac" };
  if (codec.startsWith("pcm-")) return { format: new WavOutputFormat(), ext: "wav" };
  return null;
}

async function mp3Ready() {
  if (await canEncodeAudio("mp3")) return;
  const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
  registerMp3Encoder();
}

/** Takes the sound out of a video. A URL is read straight from its server by the browser. */
export async function extractAudio(
  source: File | URL,
  opts: { format: AudioFormat; kbps: number },
  onProgress: (pct: number) => void,
  signal: AbortSignal
): Promise<AudioResult> {
  if (source instanceof URL && isFacebookLink(source)) source = await facebookFile(source, signal);
  let networkFailed = false;
  const input = new Input({
    formats: ALL_FORMATS,
    source:
      source instanceof URL
        ? new UrlSource(source, {
            requestInit: { credentials: "omit", referrerPolicy: "no-referrer" },
            getRetryDelay: (attempts) => (attempts < 2 ? 0.5 : null),
            fetchFn: async (req, init) => {
              try {
                const res = await fetch(req, init);
                networkFailed = !res.ok;
                return res;
              } catch (e) {
                networkFailed = !init?.signal?.aborted;
                throw e;
              }
            },
          })
        : new BlobSource(source),
  });

  let conversion: Conversion | null = null;
  const abort = () => {
    void conversion?.cancel();
    input.dispose();
  };
  signal.addEventListener("abort", abort);

  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new UserError("This video has no sound in it.");
    const codec = await track.getCodec();
    if (!codec) throw new UserError("The sound in this video uses a format that isn't supported.");

    let out: { format: OutputFormat; ext: string };
    let audio: ConversionAudioOptions;
    if (opts.format === "original") {
      const found = originalFormat(codec);
      if (!found) throw new UserError("This sound can't be saved in its original format. Choose MP3 instead.");
      out = found;
      audio = {};
    } else {
      if (!(await track.canDecode())) throw new UserError("This browser can't convert this sound. Choose Original, or try the latest Chrome or Edge.");
      if (opts.format === "mp3") {
        await mp3Ready();
        out = { format: new Mp3OutputFormat(), ext: "mp3" };
        // MP3 holds at most two channels and 48 kHz.
        audio = {
          codec: "mp3",
          quality: new Quality({ bitrate: opts.kbps * 1000, bitrateMode: "constant" }),
          forceTranscode: true,
          numberOfChannels: Math.min(2, await track.getNumberOfChannels()),
          sampleRate: (await track.getSampleRate()) === 44100 ? 44100 : 48000,
        };
      } else {
        out = { format: new WavOutputFormat(), ext: "wav" };
        audio = { codec: "pcm-s16" };
      }
    }

    const target = new BufferTarget();
    conversion = await Conversion.init({
      input,
      output: new Output({ format: out.format, target }),
      tracks: "primary",
      video: { discard: true },
      audio,
      showWarnings: false,
    });
    if (!conversion.isValid) throw new UserError("This sound can't be converted to that format. Try another one.");
    conversion.onProgress = (p) => onProgress(Math.round(p * 100));
    if (signal.aborted) throw signal.reason;
    await conversion.execute();
    return { blob: new Blob([target.buffer!], { type: await conversion.output.getMimeType() }), ext: out.ext };
  } catch (e) {
    if (signal.aborted || e instanceof UserError) throw e;
    console.error(e);
    if (networkFailed)
      throw new UserError("Couldn't read that link. The site may block other websites from reading its files, or the link may be wrong. Open the link, save the video, then upload the file below.");
    if (e instanceof UnsupportedInputFormatError)
      throw new UserError(source instanceof URL ? "That link doesn't open a video file. It should go straight to the file, like https://example.com/video.mp4" : "This file isn't a video format that can be read here.");
    throw new UserError("Something went wrong while taking out the sound. The video may be damaged.");
  } finally {
    signal.removeEventListener("abort", abort);
    input.dispose();
  }
}
