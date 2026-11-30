import { createContext, useContext } from "react";
import { useVideoConfig } from "remotion";

/**
 * Length of the current scene in frames.
 * Needed because useVideoConfig().durationInFrames inside a <Sequence> is the WHOLE video's length.
 */
const SceneDuration = createContext<number | null>(null);
export const SceneDurationProvider = SceneDuration.Provider;

export function useSceneDuration(): number {
  const d = useContext(SceneDuration);
  if (d === null) throw new Error("useSceneDuration() used outside a scene");
  return d;
}

/** True inside the video's opening scene, which must show content from frame 0. */
const FirstScene = createContext(false);
export const FirstSceneProvider = FirstScene.Provider;
export const useIsFirstScene = () => useContext(FirstScene);

/**
 * Pixel size of the frame a scene is drawn into. Normally the composition size; a vertical Short draws
 * 16:9 scenes into a 1920×1080 box, so 3D canvases and label projection must use that, not 1080×1920.
 */
const FrameSize = createContext<{ width: number; height: number } | null>(null);
export const FrameSizeProvider = FrameSize.Provider;
export function useFrameSize(): { width: number; height: number } {
  const ctx = useContext(FrameSize);
  const { width, height } = useVideoConfig();
  return ctx ?? { width, height };
}
