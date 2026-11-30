import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneDurationProvider } from "../components/SceneContext";
import { Background } from "../components/Background";
import { Stage, orbit } from "./Stage";
import { Car3D, Globe3D, Orb, Robot3D, Rocket3D, Column } from "./models";
import { C } from "../theme";

/** Dev-only composition to eyeball the 3D models (not used by episodes). */
export const Test3D: React.FC<{ which: string }> = ({ which }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const a = -0.6 + t * 1.2;
  return (
    <SceneDurationProvider value={durationInFrames}>
      <AbsoluteFill>
        <Background />
        {which === "car" ? (
          <Stage width={width} height={height} cam={orbit([0, 0.9, 0], 8, a + 0.9, 2.2)}><Car3D frame={frame} t={t} scan={1} battery={0.7} /></Stage>
        ) : which === "robot" ? (
          <Stage width={width} height={height} cam={orbit([0, 2.6, 0], 7.5, a, 0.6)}><Robot3D frame={frame} t={t} wave={1} /></Stage>
        ) : which === "rocket" ? (
          <Stage width={width} height={height} cam={orbit([0, 5, 0], 18, a, 1)}><Rocket3D frame={frame} t={t} lift={0.2} /></Stage>
        ) : which === "globe" ? (
          <Stage width={width} height={height} floor={false} cam={orbit([0, 0, 0], 11, a, 1)}><Globe3D frame={frame} t={t} sats={300} /></Stage>
        ) : (
          <Stage width={width} height={height} cam={orbit([0, 2, 0], 12, a, 3)}>
            <Orb r={1.6} color={C.neutral} position={[-2.5, 2, 0]} frame={frame} />
            <Orb r={1.5} color={C.down} position={[2.5, 2, 0]} frame={frame} />
            <Column h={3} color={C.accent} x={-5} grow={1} />
            <Column h={5} color={C.up} x={5} grow={1} />
          </Stage>
        )}
      </AbsoluteFill>
    </SceneDurationProvider>
  );
};
