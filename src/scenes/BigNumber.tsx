import { interpolate, useCurrentFrame } from "remotion";
import type { SceneOf } from "../schema";
import { useEnter, useProgress } from "../components/anim";
import { formatNumber } from "../lib/format";
import { C, body, display, toneColor } from "../theme";

export const BigNumber: React.FC<{ scene: SceneOf<"bignumber"> }> = ({ scene }) => {
  const { value, prefix = "", suffix = "", decimals, label, tone, note } = scene.props;
  const count = useProgress(4, 40);
  const e = useEnter(30);
  const frame = useCurrentFrame();
  // A bouncy "land" when the count finishes, then a slow breathing glow.
  const land = useEnter(36, 8);
  const scale = interpolate(land, [0, 1], [1, 1.06]) - interpolate(land, [0, 1], [0, 0.06]) * Math.min(1, Math.max(0, (frame - 46) / 10));
  const glow = 20 + 14 * Math.sin(frame / 18);
  const bar = useProgress(38, 58);
  const color = toneColor(tone);
  const text = `${prefix}${formatNumber(value * count, decimals)}${suffix}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <div
        style={{
          fontFamily: display,
          fontSize: text.length > 9 ? 230 : 300,
          color,
          lineHeight: 1,
          scale,
          textShadow: `0 0 ${glow * count}px ${color}55`,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {text}
      </div>
      <div style={{ height: 8, width: 360 * bar, background: color, borderRadius: 4, marginTop: 6, opacity: 0.9 }} />
      <div style={{ fontFamily: body, fontWeight: 800, fontSize: 56, color: C.text, marginTop: 20, opacity: e, maxWidth: 1500 }}>{label}</div>
      {note ? <div style={{ fontFamily: body, fontSize: 30, color: C.dim, marginTop: 18, opacity: e }}>{note}</div> : null}
    </div>
  );
};
