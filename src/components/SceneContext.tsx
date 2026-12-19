import { createContext, useContext, useMemo } from "react";
import { useVideoConfig } from "remotion";
import type { Word } from "../schema";
import { cueTimes } from "../lib/cues";
import { staggerFrame } from "./anim";

/**
 * Length of the current scene in frames.
 * Needed because useVideoConfig().durationInFrames inside a <Sequence> is the WHOLE video's length.
 */
const SceneDuration = createContext<number | null>(null);
export const SceneDurationProvider = SceneDuration.Provider;

/** Word timings of the current scene's narration (seconds, relative to the scene start). */
const SceneWords = createContext<Word[]>([]);
export const SceneWordsProvider = SceneWords.Provider;

export function useSceneDuration(): number {
  const d = useContext(SceneDuration);
  if (d === null) throw new Error("useSceneDuration() used outside a scene");
  return d;
}

export type CueOptions = {
  /** Fallback stagger spreads items over this share of the scene. */
  share?: number;
  /** First fallback frame. */
  lead?: number;
  /** Ordered items build up in narration order and never go backwards (lists, timelines). */
  ordered?: boolean;
  /** A cue later than this share of the scene is ignored (falls back to the stagger), so
   *  nothing pops in just as the scene ends because it was named in the last sentence. */
  latest?: number;
  /** Show the first item right away instead of waiting for its word (hook titles). */
  firstImmediate?: boolean;
};

/**
 * Start frame for each on-screen item, timed to when the narration mentions it.
 * Items the narration never names fall back to an even stagger over `share` of the scene.
 * Ordered results are strictly increasing, at least 6 frames apart.
 */
export function useCueFrames(items: string[], opts: CueOptions = {}): number[] {
  const { share = 0.75, lead = 6, ordered = true, latest = 0.85, firstImmediate = false } = opts;
  const words = useContext(SceneWords);
  const duration = useSceneDuration();
  const { fps } = useVideoConfig();
  const key = items.join("\u0000");
  return useMemo(() => {
    const cues = cueTimes(items, words, ordered);
    const out: number[] = [];
    cues.forEach((t, i) => {
      const fallback = staggerFrame(i, items.length, duration, share, lead);
      // Appear a few frames before the word so the eye lands as the ear hears it.
      const cued = t === null ? null : Math.max(0, Math.round(t * fps) - 4);
      let f = cued === null || cued > duration * latest ? fallback : cued;
      if (i === 0 && firstImmediate) f = Math.min(f, lead);
      f = Math.min(f, Math.max(0, duration - 20));
      // Strictly increasing (interpolate() needs that) and never bunched together.
      if (ordered && i > 0) f = Math.max(f, out[i - 1] + 6);
      out.push(f);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, words, duration, fps, share, lead, ordered, latest, firstImmediate]);
}
