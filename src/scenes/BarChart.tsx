import type { SceneOf } from "../schema";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { useCueFrames } from "../components/SceneContext";
import { formatNumber } from "../lib/format";
import { C, body, toneColor } from "../theme";
import { SourceNote, Title } from "./common";

const Bar: React.FC<{ label: string; value: number; max: number; display: string; color: string; delay: number; count: number }> = (p) => {
  const frame = useCurrentFrame();
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  // Bars grow with a slight overshoot, then settle; the value label rises with the bar.
  const g = interpolate(frame, [p.delay, p.delay + 26], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
  const shine = interpolate(frame, [p.delay + 20, p.delay + 44], [-40, 140], clamp);
  const h = 470 * (p.value / p.max) * g;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width: Math.min(230, 1400 / p.count) }}>
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 40, color: C.text, opacity: Math.min(1, g), marginBottom: 12, translate: `0px ${(1 - Math.min(1, g)) * 30}px` }}>{p.display}</div>
      <div
        style={{
          width: "72%",
          height: Math.max(h, 2),
          borderRadius: "10px 10px 0 0",
          background: `linear-gradient(100deg, transparent ${shine - 20}%, rgba(255,255,255,0.35) ${shine}%, transparent ${shine + 20}%), ${p.color}`,
        }}
      />
      <div style={{ fontFamily: body, fontWeight: 600, fontSize: 28, color: C.dim, marginTop: 16, textAlign: "center", height: 70 }}>{p.label}</div>
    </div>
  );
};

export const BarChart: React.FC<{ scene: SceneOf<"barchart"> }> = ({ scene }) => {
  const { title, bars, source } = scene.props;
  const starts = useCueFrames(bars.map((b) => b.label), { share: 0.5, ordered: false, latest: 0.6 });
  const max = Math.max(...bars.map((b) => b.value)) || 1;
  return (
    <>
      <Title>{title}</Title>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 40, borderBottom: `2px solid ${C.line}` }}>
        {bars.map((b, i) => (
          <Bar
            key={i}
            label={b.label}
            value={b.value}
            max={max}
            count={bars.length}
            display={b.display ?? formatNumber(b.value)}
            color={toneColor(b.tone ?? (i === bars.length - 1 ? "accent" : "neutral"))}
            delay={starts[i]}
          />
        ))}
      </div>
      <SourceNote>{source}</SourceNote>
    </>
  );
};
