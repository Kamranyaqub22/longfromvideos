import { z } from "zod";

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;
export const REEL_FPS = 30;

export const ReelVisual = z.enum(["dead", "charger", "powerkey", "torch", "spill", "fixed"]);
export type ReelVisual = z.infer<typeof ReelVisual>;

export const ReelScene = z.object({
  visual: ReelVisual,
  seconds: z.number().min(2).max(12),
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
  scenes: z.array(ReelScene).min(2).max(12),
});
export type ReelScript = z.infer<typeof ReelScript>;

export type ReelProps = { script: ReelScript; music: string | null };

export const sceneFrames = (s: ReelScene) => Math.round(s.seconds * REEL_FPS);
export const reelFrames = (s: ReelScript) => s.scenes.reduce((n, x) => n + sceneFrames(x), 0);
