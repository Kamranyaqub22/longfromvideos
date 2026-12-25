import { z } from "zod";
import { Voice } from "../schema";

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;
export const REEL_FPS = 30;

export const ReelVisual = z.enum(["dead", "charger", "powerkey", "torch", "spill", "fixed"]);
export type ReelVisual = z.infer<typeof ReelVisual>;

export const ReelScene = z.object({
  visual: ReelVisual,
  /** Minimum length; a scene grows to fit its narration. */
  seconds: z.number().min(2).max(12),
  narration: z.string().min(1).max(300).optional(),
  kicker: z.string().max(26).optional(),
  /** One string per line; short lines keep the type big. */
  title: z.array(z.string().min(1).max(18)).min(1).max(3),
  text: z.string().max(95).optional(),
  tone: z.enum(["accent", "up", "down", "neutral"]).default("accent"),
});
export type ReelScene = z.infer<typeof ReelScene>;

export const ReelScript = z.object({
  brand: z.string().min(1).max(30),
  caption: z.string().min(1),
  /** Set this and every scene's narration for a voice-over; leave both out for music only. */
  voice: Voice.optional(),
  scenes: z.array(ReelScene).min(2).max(12),
});
export type ReelScript = z.infer<typeof ReelScript>;

export type ReelProps = { script: ReelScript; music: string | null; voice: (string | null)[] };

/** Silence before and after each spoken line. */
export const VOICE_LEAD = 0.25;
export const VOICE_TAIL = 0.35;

export const sceneFrames = (s: ReelScene) => Math.round(s.seconds * REEL_FPS);
export const reelFrames = (s: ReelScript) => s.scenes.reduce((n, x) => n + sceneFrames(x), 0);
