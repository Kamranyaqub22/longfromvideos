import { AbsoluteFill, useVideoConfig } from "remotion";
import { SceneDurationProvider } from "../components/SceneContext";
import { Background } from "../components/Background";
import { Hero3D, type HeroObject } from "./Hero";

/** Dev-only composition to eyeball the 3D models and their animation (not used by episodes). */
export const Test3D: React.FC<{ which: string }> = ({ which }) => {
  const { durationInFrames } = useVideoConfig();
  return (
    <SceneDurationProvider value={durationInFrames}>
      <AbsoluteFill>
        <Background />
        <Hero3D object={which as HeroObject} />
      </AbsoluteFill>
    </SceneDurationProvider>
  );
};
