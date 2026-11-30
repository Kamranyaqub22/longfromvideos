import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C } from "../theme";

/**
 * Dark gradient over a 3D perspective floor whose grid glides toward the viewer, with a glowing horizon:
 * gives every scene depth and constant motion, never a fully static frame.
 */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = (frame * 1.2) % 100;
  const sway = Math.sin(frame / 160) * 6;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 35%, ${C.bg2} 0%, ${C.bg} 70%)`, overflow: "hidden" }}>
      <AbsoluteFill style={{ perspective: 900, perspectiveOrigin: `${50 + sway}% 38%` }}>
        <div
          style={{
            position: "absolute",
            left: "-60%",
            width: "220%",
            top: "52%",
            height: "140%",
            transform: "rotateX(76deg)",
            transformOrigin: "50% 0%",
            backgroundImage: `linear-gradient(rgba(90,169,255,0.28) 2px, transparent 2px), linear-gradient(90deg, rgba(90,169,255,0.28) 2px, transparent 2px)`,
            backgroundSize: "100px 100px",
            backgroundPosition: `0px ${drift}px`,
            maskImage: "linear-gradient(180deg, transparent 0%, black 25%, black 60%, transparent 100%)",
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 12% at 50% 52%, rgba(90,169,255,0.22) 0%, transparent 100%)` }} />
    </AbsoluteFill>
  );
};
