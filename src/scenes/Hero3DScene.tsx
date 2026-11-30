import { AbsoluteFill } from "remotion";
import type { SceneOf } from "../schema";
import { useSceneDuration } from "../components/SceneContext";
import { staggerFrame, useEnter, useProgress } from "../components/anim";
import { formatNumber } from "../lib/format";
import { Hero3D } from "../three/Hero";
import { C, body, display } from "../theme";
import { SourceNote } from "./common";

const Callout: React.FC<{ text: string; delay: number }> = ({ text, delay }) => {
  const e = useEnter(delay);
  return (
    <div style={{ opacity: e, transform: `translateX(${(1 - e) * -50}px)`, fontFamily: body, fontWeight: 800, fontSize: 40, lineHeight: 1.2, color: C.text, background: "rgba(11,15,26,0.72)", borderLeft: `6px solid ${C.accent}`, padding: "16px 24px", borderRadius: 8, marginBottom: 22, maxWidth: 680 }}>
      {text}
    </div>
  );
};

const Stat: React.FC<{ stat: NonNullable<SceneOf<"hero3d">["props"]["stat"]> }> = ({ stat }) => {
  const count = useProgress(8, 50);
  const e = useEnter(20);
  const text = `${stat.prefix ?? ""}${formatNumber(stat.value * count, stat.decimals)}${stat.suffix ?? ""}`;
  return (
    <div style={{ marginBottom: 30 }}>
      <div style={{ fontFamily: display, fontSize: text.length > 8 ? 150 : 190, lineHeight: 1, color: C.accent, textShadow: "0 6px 30px rgba(0,0,0,0.6)" }}>{text}</div>
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 44, color: C.text, opacity: e, maxWidth: 700, textShadow: "0 3px 16px rgba(0,0,0,0.8)" }}>{stat.label}</div>
    </div>
  );
};

/** A code-built 3D object on a stage with a moving camera; optional figure and callouts on the left. */
export const Hero3DScene: React.FC<{ scene: SceneOf<"hero3d"> }> = ({ scene }) => {
  const D = useSceneDuration();
  const { object, title, stat, callouts, note, source, sats } = scene.props;
  const side = !!stat || callouts.length > 0;
  const te = useEnter(4);
  return (
    <>
      <AbsoluteFill style={{ left: 0, top: 0 }}>
        <Hero3D object={object} shift={side ? 1 : 0} sats={sats} />
        <AbsoluteFill style={{ background: side ? `linear-gradient(90deg, ${C.bg}d0 0%, ${C.bg}66 38%, transparent 60%)` : `linear-gradient(180deg, ${C.bg}b0 0%, transparent 30%)` }} />
      </AbsoluteFill>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "flex-start", alignSelf: side ? "flex-start" : "center", marginTop: side ? 0 : -420, maxWidth: side ? 760 : 1640 }}>
        {title ? (
          <div style={{ fontFamily: display, fontSize: 64, color: C.text, textTransform: "uppercase", lineHeight: 1.05, marginBottom: 34, opacity: te, textShadow: "0 4px 20px rgba(0,0,0,0.8)" }}>{title}</div>
        ) : null}
        {stat ? <Stat stat={stat} /> : null}
        {callouts.map((c, i) => <Callout key={i} text={c} delay={staggerFrame(i, callouts.length, D, 0.6, Math.round(D * 0.15))} />)}
        {note ? <div style={{ fontFamily: body, fontSize: 30, color: C.dim, marginTop: 8 }}>{note}</div> : null}
      </div>
      <SourceNote>{source}</SourceNote>
    </>
  );
};
