import { useCurrentFrame } from "remotion";
import { useSceneDuration } from "../components/SceneContext";
import { C } from "../theme";
import { seg } from "./common";

/**
 * Generic machines (no real model's shape, livery or logo), drawn in the 1000×700 diagram box.
 * Each exports anchor points for its labelled parts.
 */
type ArtProps = { highlight?: string };
const glow = (on: boolean) => (on ? { filter: "drop-shadow(0 0 14px rgba(255,204,51,0.9))" } : {});

// ------------------------------------------------------------------ electric car
export const CAR_ANCHORS = { battery: [500, 470], motor: [770, 470], sensors: [520, 250], factory: [150, 230] } as const;
export const CarArt: React.FC<ArtProps> = ({ highlight }) => {
  const frame = useCurrentFrame();
  const D = useSceneDuration();
  const t = frame / D;
  const roll = seg(t, 0, 0.25); // drives in from the left
  const x = -260 * (1 - roll);
  const spin = frame * 14;
  const charge = 0.35 + 0.65 * seg(t, 0.2, 0.8);
  const scan = (frame * 0.03) % 1;
  const Wheel: React.FC<{ cx: number }> = ({ cx }) => (
    <g transform={`translate(${cx} 520)`}>
      <circle r={72} fill="#141c2b" stroke="#2a3a52" strokeWidth={6} />
      <circle r={44} fill="#3a4a64" />
      <g transform={`rotate(${spin})`}>
        {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={-5} y={-42} width={10} height={36} rx={4} fill="#9aa4b8" transform={`rotate(${a})`} />)}
      </g>
      <circle r={10} fill="#c4ccd8" />
    </g>
  );
  return (
    <g>
      {/* road and a distant factory */}
      <rect x={0} y={592} width={1000} height={108} fill="#101a2a" />
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={((i * 150 - frame * 9) % 1200 + 1200) % 1200 - 100} y={640} width={80} height={8} fill="#45597a" />)}
      <g style={glow(highlight === "factory")} opacity={0.8}>
        <path d="M40 300 L40 200 L100 240 L100 200 L160 240 L160 200 L220 240 L260 240 L260 300 Z" fill="#1b2d4a" stroke="#5aa9ff" strokeOpacity={0.5} strokeWidth={3} />
        <rect x={232} y={150} width={18} height={90} fill="#1b2d4a" />
        {Array.from({ length: 3 }, (_, i) => {
          const k = (frame * 0.012 + i / 3) % 1;
          return <circle key={i} cx={241 + k * 30} cy={140 - k * 90} r={10 + k * 22} fill="#9aa4b8" opacity={0.35 * (1 - k)} />;
        })}
      </g>
      <g transform={`translate(${x} 0)`}>
        {/* body: low sleek silhouette */}
        <path d="M160 520 L150 440 Q160 400 230 390 L360 380 Q430 300 520 290 L640 292 Q720 300 790 380 L860 398 Q900 410 900 460 L895 520 Z" fill="#dfe5ee" />
        <path d="M380 380 Q440 315 520 308 L620 310 Q690 318 750 380 Z" fill="#1b2d4a" />
        <line x1={565} y1={309} x2={560} y2={380} stroke="#dfe5ee" strokeWidth={8} />
        <path d="M160 470 L895 470" stroke="#c4ccd8" strokeWidth={3} />
        <rect x={866} y={420} width={30} height={14} rx={6} fill={C.accent} />
        <rect x={152} y={420} width={24} height={14} rx={6} fill={C.down} />
        {/* battery pack in the floor */}
        <g style={glow(highlight === "battery")}>
          <rect x={290} y={480} width={420} height={34} rx={6} fill="#0f2a1c" stroke={C.up} strokeWidth={3} />
          <rect x={296} y={486} width={408 * charge} height={22} rx={4} fill={C.up} opacity={0.85} />
          {Array.from({ length: 9 }, (_, i) => <line key={i} x1={336 + i * 42} y1={482} x2={336 + i * 42} y2={512} stroke="#0f2a1c" strokeWidth={3} />)}
        </g>
        {/* electric motor at the rear axle */}
        <g style={glow(highlight === "motor")}>
          <circle cx={770} cy={470} r={30} fill="#2a3a52" stroke={C.neutral} strokeWidth={4} />
          <path d={`M752 470 l12 -16 l-2 12 l14 -2 l-12 18 l2 -12 Z`} fill={C.accent} />
        </g>
        {/* cameras and a scanning cone (self-driving) */}
        <g style={glow(highlight === "sensors")}>
          <circle cx={520} cy={300} r={9} fill={C.neutral} />
          <path d={`M520 300 L1000 ${230 - 30 * scan} L1000 ${370 + 30 * scan} Z`} fill={C.neutral} opacity={0.08 + 0.06 * Math.sin(frame * 0.2)} />
          <path d={`M520 300 L1000 300`} stroke={C.neutral} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="10 10" strokeDashoffset={-frame * 4} />
        </g>
        <Wheel cx={300} />
        <Wheel cx={760} />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ humanoid robot
export const ROBOT_ANCHORS = { head: [500, 150], hands: [690, 420], battery: [500, 320], legs: [500, 560] } as const;
export const RobotArt: React.FC<ArtProps> = ({ highlight }) => {
  const frame = useCurrentFrame();
  const D = useSceneDuration();
  const t = frame / D;
  const wake = seg(t, 0.02, 0.2);
  const wave = Math.sin(frame * 0.12) * 18 * seg(t, 0.25, 0.4);
  const breathe = Math.sin(frame * 0.06) * 3;
  const blink = frame % 90 < 4 ? 0.15 : 1;
  const limb = "#dfe5ee", joint = "#3a4a64", dark = "#1b2d4a";
  return (
    <g>
      <rect x={0} y={640} width={1000} height={60} fill="#101a2a" />
      <ellipse cx={500} cy={642} rx={190} ry={16} fill="#000" opacity={0.35} />
      {/* crates it is stacking */}
      {[0, 1, 2].map((i) => (
        <rect key={i} x={760} y={560 - i * 80} width={120} height={78} rx={4} fill="#5a4630" stroke="#8a6a44" strokeWidth={3} opacity={i < 1 + Math.floor(seg(t, 0.3, 0.9) * 2.99) ? 1 : 0.15} />
      ))}
      <g transform={`translate(0 ${breathe})`}>
        {/* legs */}
        <g style={glow(highlight === "legs")}>
          {[-1, 1].map((s) => (
            <g key={s}>
              <rect x={500 + s * 45 - 22} y={420} width={44} height={110} rx={18} fill={limb} />
              <circle cx={500 + s * 45} cy={530} r={20} fill={joint} />
              <rect x={500 + s * 45 - 20} y={535} width={40} height={90} rx={16} fill={limb} />
              <rect x={500 + s * 45 - 34} y={620} width={68} height={22} rx={8} fill={joint} />
            </g>
          ))}
        </g>
        {/* torso */}
        <path d="M400 230 Q500 200 600 230 L585 420 Q500 440 415 420 Z" fill={limb} />
        <g style={glow(highlight === "battery")}>
          <rect x={455} y={280} width={90} height={80} rx={10} fill={dark} />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={467} y={340 - i * 17} width={66} height={11} rx={3} fill={i < 1 + Math.floor(wake * 3.99) ? C.up : "#24375a"} />)}
        </g>
        {/* arms: left hangs, right waves / reaches */}
        <g>
          <circle cx={392} cy={248} r={22} fill={joint} />
          <rect x={372} y={250} width={38} height={110} rx={16} fill={limb} transform="rotate(8 392 250)" />
          <rect x={360} y={355} width={36} height={100} rx={14} fill={limb} transform="rotate(4 378 355)" />
        </g>
        <g style={glow(highlight === "hands")}>
          <circle cx={608} cy={248} r={22} fill={joint} />
          <g transform={`rotate(${-35 + wave} 608 250)`}>
            <rect x={590} y={250} width={38} height={110} rx={16} fill={limb} />
            <g transform="rotate(-40 609 355)">
              <rect x={592} y={352} width={36} height={100} rx={14} fill={limb} />
              <circle cx={610} cy={462} r={20} fill={joint} />
              {[-12, -4, 4, 12].map((fx) => <rect key={fx} x={606 + fx} y={470} width={7} height={22} rx={3} fill={joint} />)}
            </g>
          </g>
        </g>
        {/* head */}
        <g style={glow(highlight === "head")}>
          <rect x={488} y={190} width={24} height={26} fill={joint} />
          <rect x={440} y={90} width={120} height={110} rx={40} fill={limb} />
          <rect x={452} y={118} width={96} height={46} rx={20} fill={dark} />
          {[-1, 1].map((s) => <ellipse key={s} cx={500 + s * 22} cy={141} rx={9} ry={9 * blink * wake} fill={C.neutral} />)}
        </g>
      </g>
    </g>
  );
};
