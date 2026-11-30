import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { useSceneDuration } from "../components/SceneContext";
import { useEnter } from "../components/anim";
import { Stage, orbit, project } from "../three/Stage";
import { Burst, Orb, seg } from "../three/models";
import { C, body, display, toneColor } from "../theme";
import { SourceNote } from "./common";

/**
 * Two companies as glowing 3D orbs (volume ∝ value) that drift together and fuse into one, with a burst.
 * Beats: orbs appear (0–12%), drift together (15–50%), fuse (48–60%), camera swings round the result.
 */
export const Merge: React.FC<{ scene: SceneOf<"merge"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const D = useSceneDuration();
  const { width, height } = useVideoConfig();
  const t = Math.min(1, frame / D);
  const { title, left, right, combined, note, source } = scene.props;
  const total = left.value + right.value;
  const RC = 2.3; // combined radius
  const r = (v: number) => RC * Math.cbrt(v / total);
  const rl = r(left.value), rr = r(right.value);
  const appear = seg(t, 0, 0.12), slide = seg(t, 0.15, 0.5), fuse = seg(t, 0.48, 0.6);
  const Y = 2.6;
  const lx = -5.2 + (5.2 - rl * 0.5) * slide, rx = 5.2 - (5.2 - rr * 0.5) * slide;
  const cam = orbit([0, 2.4, 0], 15 - 2 * t, -0.25 + 0.5 * t, 1.6);
  const lc = toneColor(left.tone ?? "neutral"), rc = toneColor(right.tone ?? "down");
  const pl = project([lx, Y - rl - 0.4, 0], cam, width, height);
  const pr = project([rx, Y - rr - 0.4, 0], cam, width, height);
  const pc = project([0, Y, 0], cam, width, height);
  const te = useEnter(2);
  const tag = (x: number, y: number, name: string, value: string, color: string, o: number) => (
    <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, 0)", textAlign: "center", opacity: o, whiteSpace: "nowrap", textShadow: "0 4px 18px rgba(0,0,0,0.9)" }}>
      <div style={{ fontFamily: display, fontSize: 84, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 38, color: C.text }}>{name}</div>
    </div>
  );
  return (
    <>
      <AbsoluteFill>
        <Stage width={width} height={height} cam={cam} dust={frame}>
          {fuse < 1 ? (
            <group scale={appear}>
              <Orb r={rl} color={lc} position={[lx, Y, 0]} opacity={1 - fuse} frame={frame} />
              <Orb r={rr} color={rc} position={[rx, Y, 0]} opacity={1 - fuse} frame={frame} />
            </group>
          ) : null}
          {fuse > 0 ? (
            <group position={[0, Y, 0]} scale={0.6 + 0.4 * fuse + 0.02 * Math.sin(frame * 0.15)}>
              <Orb r={RC} color={C.accent} opacity={fuse} frame={frame} />
            </group>
          ) : null}
          <group position={[0, Y, 0]}>
            <Burst k={seg(t, 0.5, 0.75)} color={C.accent} r={7} />
          </group>
          <pointLight position={[0, Y, 4]} intensity={20 * fuse} distance={12} color={C.accent} />
        </Stage>
        {tag(pl.x, pl.y, left.label, left.display, lc, appear * (1 - fuse))}
        {tag(pr.x, pr.y, right.label, right.display, rc, appear * (1 - fuse))}
        <div style={{ position: "absolute", left: pc.x, top: pc.y, transform: "translate(-50%, -50%)", textAlign: "center", opacity: fuse, whiteSpace: "nowrap", textShadow: "0 4px 24px rgba(0,0,0,0.9)" }}>
          <div style={{ fontFamily: display, fontSize: combined.display.length > 7 ? 130 : 160, color: C.text, lineHeight: 1 }}>{combined.display}</div>
          <div style={{ fontFamily: body, fontWeight: 800, fontSize: 42, color: C.text }}>{combined.label}</div>
        </div>
        <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bg}cc 0%, transparent 22%)` }} />
      </AbsoluteFill>
      {title ? <div style={{ position: "absolute", top: 90, left: 140, right: 140, fontFamily: display, fontSize: 64, color: C.text, textTransform: "uppercase", opacity: te, textShadow: "0 4px 20px rgba(0,0,0,0.8)" }}>{title}</div> : null}
      {note ? <div style={{ position: "absolute", bottom: 240, left: 0, right: 0, textAlign: "center", fontFamily: body, fontSize: 34, color: C.text, opacity: fuse, textShadow: "0 3px 14px rgba(0,0,0,0.9)" }}>{note}</div> : null}
      <SourceNote>{source}</SourceNote>
    </>
  );
};
