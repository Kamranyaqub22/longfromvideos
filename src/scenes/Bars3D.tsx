import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { useSceneDuration } from "../components/SceneContext";
import { useEnter } from "../components/anim";
import { Stage, orbit, project } from "../three/Stage";
import { Column, seg } from "../three/models";
import { C, body, display, toneColor } from "../theme";
import { SourceNote } from "./common";

/** Bar chart as glowing 3D columns on a stage; the camera drifts around them; labels follow the columns. */
export const Bars3D: React.FC<{ scene: SceneOf<"bars3d"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const D = useSceneDuration();
  const { width, height } = useVideoConfig();
  const t = Math.min(1, frame / D);
  const { title, bars, source } = scene.props;
  const n = bars.length;
  const max = Math.max(...bars.map((b) => b.value));
  const gap = n > 3 ? 3.2 : 2.8, H = 4.6;
  const xs = bars.map((_, i) => (i - (n - 1) / 2) * gap);
  const span = (n - 1) * gap;
  // Look slightly below the columns' middle so the tallest one (and its label) stays clear of the title.
  const cam = orbit([0, H * 0.48, 0], 12.5 + Math.max(span, 5) * 0.9, -0.28 + 0.36 * t, 2.4 - 0.6 * t, 38);
  const te = useEnter(2);
  return (
    <>
      <AbsoluteFill>
        <Stage width={width} height={height} cam={cam} dust={frame}>
          {bars.map((b, i) => {
            const grow = seg(t, 0.05 + (i / n) * 0.35, 0.25 + (i / n) * 0.35);
            return <Column key={i} x={xs[i]} h={(b.value / max) * H} color={toneColor(b.tone ?? "neutral")} grow={grow} w={1.3} frame={frame} />;
          })}
        </Stage>
        {bars.map((b, i) => {
          const grow = seg(t, 0.05 + (i / n) * 0.35, 0.25 + (i / n) * 0.35);
          const top = project([xs[i], (b.value / max) * H * grow + 0.5, 0], cam, width, height);
          const base = project([xs[i], 0, 1.2], cam, width, height);
          return (
            <div key={i}>
              <div style={{ position: "absolute", left: top.x, top: top.y, transform: "translate(-50%, -100%)", fontFamily: display, fontSize: n > 3 ? 48 : 62, color: C.text, opacity: grow, whiteSpace: "nowrap", textShadow: "0 4px 18px rgba(0,0,0,0.9)" }}>
                {b.display ?? String(b.value)}
              </div>
              <div style={{ position: "absolute", left: base.x, top: base.y + 6, transform: "translateX(-50%)", fontFamily: body, fontWeight: 800, fontSize: n > 3 ? 26 : 32, color: C.text, whiteSpace: "nowrap", textShadow: "0 3px 12px rgba(0,0,0,0.9)" }}>
                {b.label}
              </div>
            </div>
          );
        })}
        <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bg}cc 0%, transparent 22%)` }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", top: 90, left: 140, right: 140, fontFamily: display, fontSize: 64, color: C.text, textTransform: "uppercase", opacity: te, textShadow: "0 4px 20px rgba(0,0,0,0.8)" }}>{title}</div>
      <SourceNote>{source}</SourceNote>
    </>
  );
};
