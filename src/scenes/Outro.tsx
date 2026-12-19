import { useCurrentFrame } from "remotion";
import type { SceneOf } from "../schema";
import { useEnter } from "../components/anim";
import { C, body, display } from "../theme";

export const Outro: React.FC<{ scene: SceneOf<"outro"> }> = ({ scene }) => {
  const { title, cta = "Subscribe for the stories behind the headlines" } = scene.props;
  const e = useEnter(4);
  const b = useEnter(24, 12);
  const frame = useCurrentFrame();
  const breathe = frame > 50 ? 1 + 0.035 * Math.sin((frame - 50) / 9) : 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <div style={{ fontFamily: display, fontSize: 130, color: C.text, textTransform: "uppercase", opacity: e, translate: `0px ${(1 - e) * 40}px`, letterSpacing: `${(1 - e) * 12}px` }}>{title}</div>
      <div style={{ marginTop: 50, fontFamily: body, fontWeight: 800, fontSize: 44, color: C.bg, background: C.accent, padding: "22px 48px", borderRadius: 999, scale: b * breathe, boxShadow: `0 0 ${30 * b}px rgba(255,204,51,0.35)` }}>
        {cta}
      </div>
    </div>
  );
};
