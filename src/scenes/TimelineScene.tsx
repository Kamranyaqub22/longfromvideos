import type { SceneOf } from "../schema";
import { interpolate, useCurrentFrame } from "remotion";
import { useCueFrames } from "../components/SceneContext";
import { useEnter } from "../components/anim";
import { C, body } from "../theme";
import { Title } from "./common";

const Event: React.FC<{ date: string; text: string; delay: number; width: number }> = ({ date, text, delay, width }) => {
  const frame = useCurrentFrame();
  const e = useEnter(delay);
  const dot = useEnter(delay, 8);
  // A ring ripples out from the dot as the event lands.
  const ring = interpolate(frame, [delay, delay + 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ width, display: "flex", flexDirection: "column", alignItems: "center", opacity: e, transform: `translateY(${(1 - e) * 30}px)` }}>
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 34, color: C.accent, marginBottom: 24 }}>{date}</div>
      <div style={{ position: "relative", width: 30, height: 30 }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 15, border: `3px solid ${C.accent}`, scale: 1 + ring * 2.2, opacity: (1 - ring) * 0.8 }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 15, background: C.accent, boxShadow: `0 0 0 8px rgba(255,204,51,0.2)`, scale: dot }} />
      </div>
      <div style={{ fontFamily: body, fontWeight: 600, fontSize: 30, color: C.text, marginTop: 28, textAlign: "center", lineHeight: 1.25 }}>{text}</div>
    </div>
  );
};

export const TimelineScene: React.FC<{ scene: SceneOf<"timeline"> }> = ({ scene }) => {
  const { title, events } = scene.props;
  const frame = useCurrentFrame();
  const w = 1640 / events.length;
  const starts = useCueFrames(events.map((e) => `${e.date} ${e.text}`));
  // The connecting line reaches each dot as that event appears.
  const line = interpolate(frame, starts.length > 1 ? starts : [starts[0], starts[0] + 1], starts.length > 1 ? starts.map((_, i) => i / (starts.length - 1)) : [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <>
      <Title>{title}</Title>
      <div style={{ position: "relative" }}>
        <div style={{ position: "absolute", top: 82, left: w / 2, height: 4, width: (1640 - w) * line, background: C.line }} />
        <div style={{ display: "flex" }}>
          {events.map((ev, i) => (
            <Event key={i} {...ev} width={w} delay={starts[i]} />
          ))}
        </div>
      </div>
    </>
  );
};
