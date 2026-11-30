import type { ShortSpec, Timeline } from "../schema";

export const SHORT_W = 1080, SHORT_H = 1920;

/** The episode timeline cut to a Short's scenes, re-based to start at frame 0. */
export function shortTimeline(t: Timeline, spec: Pick<ShortSpec, "from" | "to">): Timeline {
  const scenes = t.scenes.slice(spec.from - 1, spec.to);
  if (!scenes.length) throw new Error(`short: no scenes ${spec.from}–${spec.to}`);
  const base = scenes[0].startFrame;
  const rebased = scenes.map((s) => ({ ...s, startFrame: s.startFrame - base }));
  const last = rebased[rebased.length - 1];
  return { ...t, width: SHORT_W, height: SHORT_H, scenes: rebased, durationInFrames: last.startFrame + last.durationInFrames };
}
