import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { C } from "../theme";

/**
 * Section-break transition: an accent panel sweeps across the frame and off again
 * at the start of a chapter scene. Runs inside the scene's own time, so it never
 * changes scene lengths or audio sync.
 */
export const ChapterWipe: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.65, 0, 0.35, 1);
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  if (frame > 24) return null;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: C.accent,
        translate: interpolate(frame, [0, 10, 13, 24], ["-120% 0%", "0% 0%", "0% 0%", "120% 0%"], { ...clamp, easing: ease }),
        transform: "skewX(-10deg) scaleX(1.25)",
      }}
    />
  );
};
