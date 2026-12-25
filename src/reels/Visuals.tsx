import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, body, display } from "../theme";
import type { ReelVisual } from "./schema";

/** Generic laptop artwork, drawn in code. No Apple logo: we are an independent repairer. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) };
const METAL = "#c3c9d4";
const METAL_DARK = "#8a92a3";

const useSeconds = () => useCurrentFrame() / useVideoConfig().fps;

const Laptop: React.FC<{ children?: React.ReactNode; screen?: string }> = ({ children, screen = "#05070c" }) => (
  <g>
    <rect x={130} y={40} width={640} height={420} rx={26} fill={METAL_DARK} />
    <rect x={136} y={46} width={628} height={408} rx={22} fill="#11151f" />
    <rect x={154} y={64} width={592} height={372} rx={8} fill={screen} />
    {children}
    <path d="M60 462 H840 V480 Q840 502 806 502 H94 Q60 502 60 480 Z" fill={METAL} />
    <path d="M60 484 Q64 502 94 502 H806 Q836 502 840 484 Z" fill={METAL_DARK} />
    <path d="M385 462 H515 Q512 476 498 476 H402 Q388 476 385 462 Z" fill={METAL_DARK} />
  </g>
);

const Desktop: React.FC = () => (
  <g clipPath="url(#desktop-clip)">
    <defs><clipPath id="desktop-clip"><rect x={154} y={64} width={592} height={372} rx={8} /></clipPath></defs>
    <rect x={154} y={64} width={592} height={372} rx={8} fill="#2a4d8f" />
    <circle cx={620} cy={400} r={210} fill="#3f6fc4" />
    <circle cx={260} cy={440} r={170} fill="#5a8be0" />
    <rect x={154} y={64} width={592} height={22} fill="rgba(255,255,255,0.35)" />
    <rect x={220} y={130} width={270} height={170} rx={10} fill="#f4f6fb" />
    <rect x={220} y={130} width={270} height={28} rx={10} fill="#ccd4e4" />
    {[0, 1, 2].map((i) => <rect key={i} x={242} y={182 + i * 32} width={[210, 170, 120][i]} height={12} rx={6} fill="#9aa4b8" />)}
    <rect x={300} y={382} width={300} height={42} rx={14} fill="rgba(255,255,255,0.4)" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={314 + i * 46} y={389} width={28} height={28} rx={8} fill={[C.up, C.accent, C.down, C.neutral, "#fff", "#b58cff"][i]} />
    ))}
  </g>
);

const Dead: React.FC = () => {
  const t = useSeconds();
  const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 3));
  return (
    <Laptop>
      <g stroke={C.down} strokeWidth={16} strokeLinecap="round" fill="none" opacity={pulse}>
        <path d="M412 203 A62 62 0 1 0 488 203" />
        <path d="M450 172 V246" />
      </g>
    </Laptop>
  );
};

const Charger: React.FC = () => {
  const t = useSeconds();
  const dx = interpolate(t, [0.5, 1.5], [230, 0], ease);
  const level = interpolate(t, [1.7, 4.6], [0.05, 0.85], clamp);
  const on = t > 1.6;
  return (
    <g>
      <Laptop>
        <g opacity={on ? 1 : 0.25}>
          <rect x={335} y={185} width={210} height={112} rx={20} fill="none" stroke={C.text} strokeWidth={10} />
          <rect x={550} y={220} width={16} height={42} rx={6} fill={C.text} />
          <rect x={350} y={200} width={180 * level} height={82} rx={9} fill={level < 0.25 ? C.down : C.up} />
          {on ? <path d="M452 198 L412 248 H440 L428 286 L472 234 H444 Z" fill={C.text} stroke="#05070c" strokeWidth={4} /> : null}
        </g>
      </Laptop>
      <g transform={`translate(${dx} 0)`}>
        <path d="M900 481 C980 481 930 600 800 600 S600 560 500 640" fill="none" stroke="#fff" strokeWidth={13} strokeLinecap="round" />
        <rect x={858} y={467} width={62} height={28} rx={8} fill="#fff" />
        <rect x={838} y={474} width={24} height={14} rx={3} fill={METAL_DARK} />
        {on ? <circle cx={894} cy={481} r={6} fill={C.accent} /> : null}
      </g>
    </g>
  );
};

const PowerKey: React.FC = () => {
  const t = useSeconds();
  const press = interpolate(t, [0.7, 1], [0, 1], clamp) * interpolate(t, [4.4, 4.7], [1, 0], clamp);
  // The ten real seconds are shown sped up.
  const held = interpolate(t, [1, 4.4], [0, 10], clamp);
  const len = 2 * Math.PI * 92;
  const hand = interpolate(t, [0.1, 0.8], [260, 0], ease) + (1 - press) * 24;
  return (
    <g>
      <rect x={40} y={90} width={820} height={440} rx={36} fill={METAL} />
      <rect x={74} y={124} width={752} height={372} rx={22} fill="#1a1f2b" />
      {[0, 1, 2, 3].map((r) =>
        Array.from({ length: 8 }, (_, c) => {
          const power = r === 0 && c === 7;
          return (
            <rect key={`${r}-${c}`} x={90 + c * 91} y={140 + r * 87 + (power ? press * 6 : 0)} width={80} height={76} rx={13}
              fill={power ? C.accent : "#2c3446"} />
          );
        }),
      )}
      <g stroke="#1a1f2b" strokeWidth={7} strokeLinecap="round" fill="none" transform={`translate(767 ${178 + press * 6})`}>
        <path d="M-12 -13 A18 18 0 1 0 12 -13" /><path d="M0 -22 V-2" />
      </g>
      <circle cx={767} cy={178} r={92} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={14} />
      <circle cx={767} cy={178} r={92} fill="none" stroke={C.accent} strokeWidth={14} strokeLinecap="round"
        strokeDasharray={len} strokeDashoffset={len * (1 - held / 10)} transform="rotate(-90 767 178)" opacity={held > 0 ? 1 : 0} />
      {/* fingertip, pointing up at the key */}
      <g transform={`translate(${hand * 0.4} ${hand})`}>
        <path d="M730 640 V246 Q730 200 768 200 Q806 200 806 246 V640 Z" fill="#e2a985" />
        <path d="M744 250 Q744 216 768 216 Q792 216 792 250 V266 H744 Z" fill="#f6d5c3" />
      </g>
      <g opacity={interpolate(t, [0.9, 1.1], [0, 1], clamp)}>
        <rect x={250} y={210} width={330} height={210} rx={32} fill="#0b0f1a" stroke={C.accent} strokeWidth={6} />
        <text x={415} y={352} textAnchor="middle" fontFamily={display} fontSize={130} fill={C.accent}>{Math.floor(held)}s</text>
        <text x={415} y={396} textAnchor="middle" fontFamily={body} fontWeight={600} fontSize={30} fill={C.text}>{held >= 10 ? "now let go" : "keep holding"}</text>
      </g>
    </g>
  );
};

const Torch: React.FC = () => {
  const t = useSeconds();
  const x = interpolate(t, [0.6, 2.4, 4.4, 6], [230, 640, 350, 470], { ...clamp, easing: Easing.inOut(Easing.ease) });
  const on = interpolate(t, [0.5, 0.8], [0, 1], clamp);
  return (
    <g>
      <defs>
        <clipPath id="torch-screen"><rect x={154} y={64} width={592} height={372} rx={8} /></clipPath>
        <radialGradient id="torch-spot"><stop offset="0.55" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
        <mask id="torch-mask"><circle cx={x} cy={240} r={150} fill="url(#torch-spot)" /></mask>
        <linearGradient id="torch-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.6" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <Laptop>
        <g clipPath="url(#torch-screen)" opacity={on}>
          <g mask="url(#torch-mask)"><g opacity={0.6}><Desktop /></g></g>
          <circle cx={x} cy={240} r={150} fill="#fff3c4" opacity={0.1} />
        </g>
      </Laptop>
      <path d={`M${x - 36} 560 L${x - 148} 240 H${x + 148} L${x + 36} 560 Z`} fill="url(#torch-beam)" opacity={on} />
      <g transform={`translate(${x} 0)`}>
        <path d="M-46 556 H46 L30 604 H-30 Z" fill={C.accent} />
        <rect x={-30} y={604} width={60} height={48} rx={8} fill="#5b6784" />
        <rect x={-9} y={614} width={18} height={26} rx={9} fill={C.up} />
      </g>
    </g>
  );
};

const Spill: React.FC = () => {
  const t = useSeconds();
  const tip = interpolate(t, [0.3, 0.9], [0, -68], ease);
  const pool = interpolate(t, [0.8, 2.2], [0, 1], ease);
  const x = interpolate(t, [2.2, 2.5], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return (
    <g>
      <Laptop />
      <ellipse cx={600} cy={512} rx={270 * pool} ry={26 * pool} fill="#5aa9ff" opacity={0.85} />
      {[0, 1, 2, 3].map((i) => {
        const p = (t * 1.3 + i / 4) % 1;
        return t > 0.8 && t < 3 ? <circle key={i} cx={735 - p * 45 + i * 6} cy={350 + p * 145} r={13 - i} fill="#5aa9ff" /> : null;
      })}
      <g transform={`rotate(${tip} 850 400)`}>
        <path d="M770 270 H900 L884 440 H786 Z" fill="#f4f6fb" />
        <path d="M898 300 Q950 305 938 350 Q928 388 889 384" fill="none" stroke="#f4f6fb" strokeWidth={16} />
        <rect x={775} y={300} width={118} height={16} fill={C.neutral} opacity={0.7} />
      </g>
      <g transform={`translate(400 250) scale(${x})`}>
        <circle r={116} fill="#0b0f1a" stroke={C.down} strokeWidth={18} />
        <path d="M16 -66 L-42 10 H-4 L-18 66 L44 -14 H6 Z" fill={C.accent} />
        <path d="M-80 -80 L80 80" stroke={C.down} strokeWidth={18} />
      </g>
    </g>
  );
};

const Fixed: React.FC = () => {
  const t = useSeconds();
  const on = interpolate(t, [0.3, 0.8], [0, 1], clamp);
  const tick = interpolate(t, [0.9, 1.4], [0, 1], ease);
  const pop = interpolate(t, [0.7, 1.05], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return (
    <g>
      <ellipse cx={450} cy={260} rx={430} ry={280} fill={C.up} opacity={0.12 * on} />
      <Laptop><g opacity={on}><Desktop /></g></Laptop>
      <g transform={`translate(450 250) scale(${pop})`}>
        <circle r={112} fill={C.up} />
        <path d="M-50 4 L-14 42 L54 -36" fill="none" stroke="#fff" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={160} strokeDashoffset={160 * (1 - tick)} />
      </g>
    </g>
  );
};

const map: Record<ReelVisual, React.FC> = { dead: Dead, charger: Charger, powerkey: PowerKey, torch: Torch, spill: Spill, fixed: Fixed };

export const Visual: React.FC<{ kind: ReelVisual }> = ({ kind }) => {
  const V = map[kind];
  return <svg viewBox="0 0 960 720" width={960} height={720} style={{ overflow: "visible" }}><V /></svg>;
};
