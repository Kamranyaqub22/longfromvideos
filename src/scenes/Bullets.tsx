import { Easing, interpolate, useCurrentFrame } from "remotion";
import type { SceneOf } from "../schema";
import { useCueFrames } from "../components/SceneContext";
import { useEnter } from "../components/anim";
import { C, body, display } from "../theme";
import { Title } from "./common";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** One list item: slides in when the narrator reaches it, then steps back when the next one arrives. */
const Item: React.FC<{ n: number; text: string; delay: number; next: number | null }> = ({ n, text, delay, next }) => {
  const frame = useCurrentFrame();
  const e = useEnter(delay);
  const pop = useEnter(delay, 10);
  const focus = next === null ? 1 : interpolate(frame, [next, next + 10], [1, 0.5], clamp);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 34,
        marginBottom: 30,
        opacity: e * focus,
        translate: `${(1 - e) * -60}px 0px`,
      }}
    >
      <div
        style={{
          fontFamily: display,
          fontSize: 64,
          color: C.bg,
          background: C.accent,
          width: 92,
          height: 92,
          borderRadius: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          scale: interpolate(pop, [0, 1], [0.4, 1]),
          rotate: interpolate(frame, [delay, delay + 14], ["-25deg", "0deg"], { ...clamp, easing: Easing.out(Easing.back(2)) }),
        }}
      >
        {n}
      </div>
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 52, color: C.text }}>{text}</div>
    </div>
  );
};

export const Bullets: React.FC<{ scene: SceneOf<"bullets"> }> = ({ scene }) => {
  const { title, items } = scene.props;
  const starts = useCueFrames(items);
  return (
    <>
      <Title>{title}</Title>
      {items.map((t, i) => (
        <Item key={i} n={i + 1} text={t} delay={starts[i]} next={i < items.length - 1 ? starts[i + 1] : null} />
      ))}
    </>
  );
};
