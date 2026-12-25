/** Vertical reels: `npm run reel -- <slug> [--stills] [--spend]`. Reads reels/<slug>.json, writes out/reels/<slug>/.
 * Free unless the reel has a voice-over with new narration, which needs --spend (ElevenLabs credits). */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { REEL_FPS, VOICE_LEAD, VOICE_TAIL, ReelScript, reelFrames, sceneFrames, type ReelProps } from "../src/reels/schema";
import { synthMusic } from "./lib/music";
import { ROOT, browserExecutable } from "./lib/paths";
import { run } from "./lib/proc";
import { getBundle } from "./lib/render";
import { voiceEpisode } from "./lib/voice";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
if (!slug || !/^[a-z0-9-]+$/.test(slug)) throw new Error("usage: npm run reel -- <slug> [--stills] [--spend]");

const script = ReelScript.parse(JSON.parse(readFileSync(path.join(ROOT, "reels", `${slug}.json`), "utf8")));
const out = path.join(ROOT, "out/reels", slug);
const music = `reels/${slug}/music.wav`;
rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, "stills"), { recursive: true });
mkdirSync(path.join(ROOT, "public/reels", slug), { recursive: true });

let voice: (string | null)[] = [];
if (script.voice) {
  const scenes = script.scenes.map((s, i) => {
    if (!s.narration) throw new Error(`scene ${i + 1} has no narration`);
    return { narration: s.narration };
  });
  // Stills never cost anything: they use estimated timings.
  const voiced = await voiceEpisode(slug, { voice: script.voice, scenes }, { mock: args.includes("--stills"), spend: args.includes("--spend") },
    { audioDir: path.join(ROOT, "public/reels", slug, "audio"), publicRel: `reels/${slug}` });
  voice = voiced.map((v) => v.audio);
  script.scenes.forEach((s, i) => { s.seconds = Math.max(s.seconds, VOICE_LEAD + voiced[i].duration + VOICE_TAIL); });
}

const cuts: number[] = [];
let at = 0;
for (const s of script.scenes) { cuts.push(at / REEL_FPS); at += sceneFrames(s); }
writeFileSync(path.join(ROOT, "public", music), synthMusic(reelFrames(script) / REEL_FPS, cuts));

const inputProps: ReelProps = { script, music, voice };
const serveUrl = await getBundle();
const common = { serveUrl, inputProps, browserExecutable: browserExecutable(), chromiumOptions: { gl: "swangle" as const } };
const composition = await selectComposition({ ...common, id: "Reel" });

for (const [i, s] of script.scenes.entries()) {
  const frame = Math.round(cuts[i] * REEL_FPS) + Math.floor(sceneFrames(s) * 0.6);
  await renderStill({ ...common, composition, frame, imageFormat: "jpeg", output: path.join(out, "stills", `${String(i + 1).padStart(2, "0")}-${s.visual}.jpg`) });
}
if (!args.includes("--stills")) {
  await renderStill({ ...common, composition, frame: 0, output: path.join(out, "cover.png") });
  const raw = path.join(out, "raw.mp4");
  await renderMedia({ ...common, composition, codec: "h264", crf: 18, pixelFormat: "yuv420p", colorSpace: "bt709", audioCodec: "aac", outputLocation: raw, concurrency: 4 });
  await run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", path.join(out, "video.mp4")]);
  rmSync(raw);
  writeFileSync(path.join(out, "caption.txt"), script.caption + "\n");
}
console.log(`done: out/reels/${slug}`);
