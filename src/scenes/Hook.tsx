import type { SceneOf } from "../schema";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { useCueFrames } from "../components/SceneContext";
import { useEnter } from "../components/anim";
import { C, display } from "../theme";

const Line: React.FC<{ text: string; accent?: string; delay: number; size: number }> = ({ text, accent, delay, size }) => {
  const frame = useCurrentFrame();
  const e = useEnter(delay, 14);
  const isAccent = !!accent && text.toUpperCase().includes(accent.toUpperCase());
  // The accent line gets a highlighter swipe behind it once it has landed.
  const marker = isAccent
    ? interpolate(frame, [delay + 8, delay + 22], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.65, 0, 0.35, 1) })
    : 0;
  return (
    <div
      style={{
        padding: "0 24px",
        backgroundImage: `linear-gradient(${C.accent}, ${C.accent})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${marker}% 86%`,
        backgroundPosition: "0 60%",
        fontFamily: display,
        fontSize: size,
        lineHeight: 1.02,
        textTransform: "uppercase",
        color: isAccent ? (marker > 55 ? C.bg : C.accent) : C.text,
        opacity: Math.min(1, e * 1.5),
        transform: `translateY(${(1 - e) * 60}px) scale(${0.9 + e * 0.1})`,
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
};

export const Hook: React.FC<{ scene: SceneOf<"hook"> }> = ({ scene }) => {
  const { lines, accent } = scene.props;
  const starts = useCueFrames(lines, { share: 0.6, firstImmediate: true });
  const longest = Math.max(...lines.map((l) => l.length));
  // Anton uppercase ≈ 0.5em per char; fit 1640px, cap at 170px.
  const size = Math.min(170, Math.floor(1640 / (longest * 0.5)), lines.length > 3 ? 130 : 170);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      {lines.map((l, i) => (
        <Line key={i} text={l} accent={accent} size={size} delay={starts[i]} />
      ))}
    </div>
  );
};
