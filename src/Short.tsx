import { Audio } from "@remotion/media";
import { useMemo } from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { Timeline, Word } from "./schema";
import { Background } from "./components/Background";
import { FrameSizeProvider } from "./components/SceneContext";
import { SceneShell } from "./components/SceneShell";
import { useEnter } from "./components/anim";
import { SceneView } from "./scenes";
import { SFX, sfxFor } from "./lib/sfx";
import { C, body, display } from "./theme";

export type ShortProps = { slug: string; timeline: Timeline | null; title: string; cta: string };

/** The 16:9 scene box, scaled to the Short's width with a little side crop (inside the scenes' 140px padding). */
const BOX_SCALE = 0.66;
const BOX_W = 1920 * BOX_SCALE, BOX_H = 1080 * BOX_SCALE;
const BOX_TOP = 500;

/**
 * Vertical Short: hook title on top, the episode's scenes in the middle, big word-by-word captions
 * below, a pointer to the full video at the bottom, and a progress bar. Same audio and sound cues.
 */
export const Short: React.FC<ShortProps> = ({ timeline, title, cta }) => {
  if (!timeline) throw new Error("Short rendered without a timeline");
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const te = useEnter(0);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Background />
      {/* scenes */}
      <div style={{ position: "absolute", left: (1080 - BOX_W) / 2, top: BOX_TOP, width: BOX_W, height: BOX_H, overflow: "hidden", borderRadius: 28, boxShadow: "0 20px 80px rgba(0,0,0,0.6)", border: `2px solid ${C.line}` }}>
        <div style={{ width: 1920, height: 1080, transform: `scale(${BOX_SCALE})`, transformOrigin: "0 0", position: "relative", overflow: "hidden" }}>
          <FrameSizeProvider value={{ width: 1920, height: 1080 }}>
            <AbsoluteFill style={{ width: 1920, height: 1080 }}>
              <Background />
              {timeline.scenes.map((s, i) => (
                <Sequence key={i} from={s.startFrame} durationInFrames={s.durationInFrames} name={`${i + 1}-${s.type}`}>
                  <SceneShell durationInFrames={s.durationInFrames} first={i === 0}>
                    <SceneView scene={s} />
                  </SceneShell>
                </Sequence>
              ))}
            </AbsoluteFill>
          </FrameSizeProvider>
        </div>
      </div>
      {/* hook title */}
      <AbsoluteFill style={{ top: 130, height: 340, justifyContent: "center", alignItems: "center", padding: "0 60px" }}>
        <div style={{ fontFamily: display, fontSize: title.length > 22 ? 96 : 118, lineHeight: 1.02, color: C.text, textTransform: "uppercase", textAlign: "center", opacity: te, transform: `scale(${0.92 + 0.08 * te})`, textShadow: "0 6px 30px rgba(0,0,0,0.7)" }}>
          {title}
        </div>
      </AbsoluteFill>
      {/* captions, audio and cues per scene */}
      {timeline.scenes.map((s, i) => (
        <Sequence key={i} from={s.startFrame} durationInFrames={s.durationInFrames} name={`audio-${i + 1}`}>
          <BigCaptions words={s.words} />
          {timeline.mock ? null : <Audio src={staticFile(s.audio)} />}
          <ShortSfx scene={s} index={i} />
        </Sequence>
      ))}
      {/* cta and progress */}
      <AbsoluteFill style={{ top: 1640, height: 80, alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: body, fontWeight: 800, fontSize: 38, color: C.bg, background: C.accent, padding: "12px 30px", borderRadius: 40, opacity: interpolate(frame, [durationInFrames * 0.5, durationInFrames * 0.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          {cta}
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, height: 10, width: `${(frame / durationInFrames) * 100}%`, background: C.accent }} />
    </AbsoluteFill>
  );
};

/** Three words at a time, huge, the spoken word in accent: Shorts are mostly watched muted at first. */
const BigCaptions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const groups = useMemo(() => {
    const g: Word[][] = [];
    let cur: Word[] = [];
    for (const w of words) {
      cur.push(w);
      if (cur.length >= 3 || /[.!?,;:]$/.test(w.text)) { g.push(cur); cur = []; }
    }
    if (cur.length) g.push(cur);
    return g;
  }, [words]);
  const idx = groups.findIndex((g, i) => t >= g[0].start && (i === groups.length - 1 || t < groups[i + 1][0].start));
  if (idx < 0) return null;
  const g = groups[idx];
  const pop = Math.min(1, (t - g[0].start) * 8);
  return (
    <AbsoluteFill style={{ top: 1200, height: 380, justifyContent: "center", alignItems: "center", padding: "0 50px" }}>
      <div style={{ fontFamily: display, fontSize: 104, lineHeight: 1.05, textAlign: "center", textTransform: "uppercase", transform: `scale(${0.9 + 0.1 * pop})`, textShadow: "0 6px 0 rgba(0,0,0,0.8), 0 0 30px rgba(0,0,0,0.6)" }}>
        {g.map((w, i) => (
          <span key={i} style={{ color: t >= w.start && t < w.end + 0.05 ? C.accent : C.text }}>
            {w.text.replace(/[,;:]$/, "")}
            {i < g.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const ShortSfx: React.FC<{ scene: Timeline["scenes"][number]; index: number }> = ({ scene, index }) => {
  const cue = sfxFor(scene, index);
  if (!cue) return null;
  const { src, volume } = SFX[cue.cue];
  return (
    <Sequence from={cue.at} layout="none" name={`sfx-${cue.cue}`}>
      <Audio src={staticFile(src)} volume={volume} />
    </Sequence>
  );
};
