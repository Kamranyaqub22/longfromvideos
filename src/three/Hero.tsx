import { useCurrentFrame, useVideoConfig } from "remotion";
import { useSceneDuration } from "../components/SceneContext";
import { C } from "../theme";
import { CameraSpec, Stage, Vec3, orbit } from "./Stage";
import { Car3D, Globe3D, Orb, Robot3D, Rocket3D, seg } from "./models";

export const HERO_OBJECTS = ["rocket", "car", "robot", "globe", "orbs"] as const;
export type HeroObject = (typeof HERO_OBJECTS)[number];

/**
 * Per-object camera: a slow orbit (never a static frame) framed so the object sits at `shift`
 * (-1 = left third, 0 = centre, 1 = right third of the frame).
 */
export function heroCamera(object: HeroObject, t: number, shift = 0, aspect = 16 / 9): CameraSpec {
  const sweep = -0.45 + 0.9 * t; // radians across the scene
  const s = shift * (aspect > 1.5 ? 1 : 0.6);
  switch (object) {
    case "rocket": {
      // Starts low on the pad, tilts up to follow the climb.
      const lift = seg(t, 0.15, 0.85);
      // Aim at the rocket's middle as it climbs (rocket body spans y+0.6 … y+8).
      const target: Vec3 = [-s * 4.5, 4.2 + lift * lift * 13.5, 0];
      return orbit(target, 21, sweep * 0.6, 1.5 - lift * 2.5);
    }
    case "car":
      return orbit([-s * 2.6, 0.9, 0], 9.6 - 1.0 * t, sweep + 0.85, 2.1);
    case "robot":
      return orbit([-s * 2.2, 2.6, 0], 9.4 - 1.0 * t, sweep * 0.8, 0.6);
    case "globe":
      return orbit([-s * 4.2, 0, 0], 12 - 2 * t, sweep * 0.5, 1.2);
    case "orbs":
      return orbit([-s * 2.4, 1.8, 0], 13.5, sweep * 0.7, 2.5);
  }
}

/** The 3D object itself, animated through the scene (t: 0→1). `sats` sets the globe's satellite count. */
export const HeroModel: React.FC<{ object: HeroObject; frame: number; t: number; sats?: number }> = ({ object, frame, t, sats }) => {
  switch (object) {
    case "rocket":
      return <Rocket3D frame={frame} t={t} ignite={seg(t, 0.02, 0.12)} lift={seg(t, 0.15, 0.85)} />;
    case "car":
      return <Car3D frame={frame} t={t} scan={seg(t, 0.35, 0.5)} battery={seg(t, 0.15, 0.6)} />;
    case "robot":
      return <Robot3D frame={frame} t={t} wake={seg(t, 0.02, 0.2)} wave={seg(t, 0.3, 0.45)} />;
    case "globe":
      return <Globe3D frame={frame} t={t} sats={sats ?? 40 + 260 * seg(t, 0.05, 0.8)} />;
    case "orbs":
      return (
        <group>
          <Orb r={1.5} color={C.neutral} position={[-2.2, 1.8, 0]} frame={frame} />
          <Orb r={1.5} color={C.down} position={[2.2, 1.8, 0]} frame={frame} />
        </group>
      );
  }
};

/** Full-frame 3D object with its camera, for scenes, backdrops and thumbnails. */
export const Hero3D: React.FC<{ object: HeroObject; shift?: number; sats?: number; t?: number }> = ({ object, shift = 0, sats, t: tOverride }) => {
  const frame = useCurrentFrame();
  const D = useSceneDuration();
  const { width, height } = useVideoConfig();
  const t = tOverride ?? Math.min(1, frame / D);
  return (
    <Stage width={width} height={height} cam={heroCamera(object, t, shift, width / height)} floor={object !== "globe"}>
      <HeroModel object={object} frame={frame} t={t} sats={sats} />
    </Stage>
  );
};
