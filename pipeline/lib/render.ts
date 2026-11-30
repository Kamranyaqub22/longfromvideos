import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { thumbnailFrame, type ShortSpec, type ThumbnailProps, type Timeline } from "../../src/schema";
import { shortTimeline } from "../../src/lib/shorts";
import { ROOT, browserExecutable, paths } from "./paths";
import { run } from "./proc";

let bundled: Promise<string> | null = null;
/** Bundle the Remotion project once per process. */
export const getBundle = () =>
  (bundled ??= bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") }));

const common = () => ({ browserExecutable: browserExecutable(), chromiumOptions: { gl: "swangle" as const } });

/** Frame 0, then one still per scene at 85% of its length (all elements on screen): a visual review sheet. */
export async function renderSceneStills(slug: string, timeline: Timeline): Promise<string[]> {
  const p = paths(slug);
  rmSync(p.stillsDir, { recursive: true, force: true }); // never mix in stills of scenes that no longer exist
  mkdirSync(p.stillsDir, { recursive: true });
  const serveUrl = await getBundle();
  const inputProps = { slug, timeline };
  const composition = await selectComposition({ serveUrl, id: "Episode", inputProps, ...common() });
  // The very first frame is the video's preview and first impression: review it too.
  const firstFrame = path.join(p.stillsDir, "00-first-frame.jpg");
  await renderStill({ serveUrl, composition, inputProps, frame: 0, output: firstFrame, imageFormat: "jpeg", jpegQuality: 80, ...common() });
  const files: string[] = [firstFrame];
  for (const [i, s] of timeline.scenes.entries()) {
    const file = path.join(p.stillsDir, `${String(i + 1).padStart(2, "0")}-${s.type}.jpg`);
    await renderStill({ serveUrl, composition, inputProps, frame: s.startFrame + Math.floor(s.durationInFrames * 0.85), output: file, imageFormat: "jpeg", jpegQuality: 80, ...common() });
    files.push(file);
  }
  return files;
}

export async function renderEpisode(slug: string, timeline: Timeline) {
  const p = paths(slug);
  mkdirSync(p.outDir, { recursive: true });
  const serveUrl = await getBundle();
  const inputProps = { slug, timeline };
  const composition = await selectComposition({ serveUrl, id: "Episode", inputProps, ...common() });
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: "h264",
    crf: 18,
    pixelFormat: "yuv420p",
    colorSpace: "bt709", // without this, JPEG frames yield full-range yuvj420p
    audioCodec: "aac",
    enforceAudioTrack: true,
    outputLocation: p.rawVideo,
    concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4),
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= last + 10) { last = pct; console.log(`render: ${pct}%`); }
    },
    ...common(),
  });
}

/** Normalize to YouTube's loudness target (-14 LUFS, -1.5 dBTP) without re-encoding video. */
export async function master(slug: string) {
  const p = paths(slug);
  await run("ffmpeg", [
    "-y", "-v", "error", "-i", p.rawVideo,
    "-c:v", "copy",
    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
    "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
    "-movflags", "+faststart",
    p.video,
  ]);
}

export async function renderThumbnails(slug: string, variants: ThumbnailProps[]) {
  const p = paths(slug);
  mkdirSync(p.outDir, { recursive: true });
  const serveUrl = await getBundle();
  for (const [i, props] of variants.entries()) {
    const composition = await selectComposition({ serveUrl, id: "Thumbnail", inputProps: props, ...common() });
    await renderStill({ serveUrl, composition, inputProps: props, frame: thumbnailFrame(props), output: p.thumbnail(i), imageFormat: "png", ...common() });
  }
}

/** Render each vertical Short from the episode's own timeline (same audio), then master loudness. */
export async function renderShorts(slug: string, timeline: Timeline, specs: ShortSpec[]): Promise<string[]> {
  const p = paths(slug);
  mkdirSync(p.outDir, { recursive: true });
  const serveUrl = await getBundle();
  const out: string[] = [];
  for (const [i, spec] of specs.entries()) {
    const inputProps = { slug, timeline: shortTimeline(timeline, spec), title: spec.title, cta: spec.cta };
    const composition = await selectComposition({ serveUrl, id: "Short", inputProps, ...common() });
    await renderMedia({
      serveUrl, composition, inputProps, codec: "h264", crf: 18, pixelFormat: "yuv420p", colorSpace: "bt709",
      audioCodec: "aac", enforceAudioTrack: true, outputLocation: p.short(i, true),
      concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4), ...common(),
    });
    await run("ffmpeg", ["-y", "-v", "error", "-i", p.short(i, true), "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", p.short(i)]);
    rmSync(p.short(i, true), { force: true });
    console.log(`shorts: ${i + 1}/${specs.length} → ${p.short(i)}`);
    out.push(p.short(i));
  }
  return out;
}
