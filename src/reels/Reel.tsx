import { Audio } from "@remotion/media";
import { AbsoluteFill, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, body, display, toneColor } from "../theme";
import { Visual } from "./Visuals";
import { VOICE_LEAD, reelFrames, sceneFrames, type ReelProps, type ReelScene } from "./schema";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) };

// Text stays inside the area Reels and Shorts leave clear: top 220px, bottom 380px are app UI.
const Scene: React.FC<{ scene: ReelScene; first: boolean }> = ({ scene, first }) => {
  const frame = useCurrentFrame();
  const color = toneColor(scene.tone);
  // The opening title is fully visible on frame 0: it is what people see before deciding to scroll.
  const f = first ? frame + 30 : frame;
  return (
    <AbsoluteFill style={{ opacity: interpolate(f, [0, 5], [0, 1], clamp) }}>
      <div style={{ position: "absolute", top: 235, left: 70, right: 70 }}>
        {scene.kicker ? (
          <div style={{ display: "inline-block", background: color, color: C.bg, fontFamily: body, fontWeight: 800, fontSize: 40, padding: "12px 26px", borderRadius: 14, marginBottom: 26 }}>
            {scene.kicker}
          </div>
        ) : null}
        {scene.title.map((line, i) => (
          <div key={i} style={{
            fontFamily: display, fontSize: 132, lineHeight: 1.12, textTransform: "uppercase",
            color: i === scene.title.length - 1 ? color : C.text,
            opacity: interpolate(f, [2 + i * 4, 10 + i * 4], [0, 1], clamp),
            translate: interpolate(f, [2 + i * 4, 18 + i * 4], ["0px 50px", "0px 0px"], ease),
          }}>{line}</div>
        ))}
      </div>
      <div style={{ position: "absolute", top: 700, left: 60, scale: interpolate(f, [0, 20], [0.9, 1], ease) }}>
        <Visual kind={scene.visual} />
      </div>
      {scene.text ? (
        <div style={{
          position: "absolute", top: 1370, left: 70, right: 130, fontFamily: body, fontWeight: 600, fontSize: 48, lineHeight: 1.3,
          color: C.text, borderLeft: `10px solid ${color}`, paddingLeft: 30, textWrap: "balance",
          opacity: interpolate(f, [16, 28], [0, 1], clamp),
          translate: interpolate(f, [16, 34], ["-30px 0px", "0px 0px"], ease),
        }}>{scene.text}</div>
      ) : null}
    </AbsoluteFill>
  );
};

const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", top: 0, left: 0, height: 12, width: `${(100 * frame) / total}%`, background: C.accent }} />;
};

export const Reel: React.FC<ReelProps> = ({ script, music, voice }) => {
  const { fps, durationInFrames } = useVideoConfig();
  let from = 0;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 52%, #22304f 0%, ${C.bg2} 45%, ${C.bg} 100%)` }}>
      {script.scenes.map((s, i) => {
        const start = from;
        from += sceneFrames(s);
        return <Sequence key={i} from={start} durationInFrames={sceneFrames(s)}>
            <Scene scene={s} first={i === 0} />
            {voice[i] ? <Sequence from={Math.round(VOICE_LEAD * fps)} layout="none"><Audio src={staticFile(voice[i])} /></Sequence> : null}
          </Sequence>;
      })}
      <div style={{ position: "absolute", top: 160, left: 70, fontFamily: body, fontWeight: 800, fontSize: 32, color: C.dim }}>{script.brand}</div>
      <Progress total={durationInFrames} />
      {music ? <Audio src={staticFile(music)} volume={voice.some(Boolean) ? 0.16 : 0.8} /> : null}
    </AbsoluteFill>
  );
};

export const reelMetadata = ({ props }: { props: ReelProps }) => ({ durationInFrames: reelFrames(props.script) });
