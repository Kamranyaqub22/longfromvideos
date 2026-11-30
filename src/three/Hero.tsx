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
/** Camera shake (rocket ignition), deterministic per frame. */
const shake = (frame: number, amt: number): Vec3 => [Math.sin(frame * 1.7) * amt, Math.sin(frame * 2.3 + 1) * amt, Math.sin(frame * 1.1 + 2) * amt * 0.5];

/** Ease-out for arrivals. */
const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export function heroCamera(object: HeroObject, t: number, shift = 0, aspect = 16 / 9, frame = 0): CameraSpec {
  const sweep = -0.45 + 0.9 * t; // radians across the scene
  const s = shift * (aspect > 1.5 ? 1 : 0.6);
  switch (object) {
    case "rocket": {
      // Starts low on the pad, tilts up to follow the climb.
      const lift = seg(t, 0.15, 0.85);
      // Aim at the rocket's middle as it climbs (rocket body spans y+0.6 … y+8).
      const target: Vec3 = [-s * 4.5, 6 + lift * lift * 15.5, 0];
      const c = orbit(target, 25 - 3 * seg(t, 0, 0.15), sweep * 0.6, 1.5 - lift * 2.5);
      const k = seg(t, 0.1, 0.18) * (1 - seg(t, 0.3, 0.6)); // rumble at ignition, fading as it climbs
      const sh = shake(frame, 0.12 * k);
      return { ...c, pos: [c.pos[0] + sh[0], c.pos[1] + sh[1], c.pos[2] + sh[2]] };
    }
    case "car": {
      // Low tracking shot as the car arrives, then a slow arc round the front.
      const arrive = easeOut(t / 0.3);
      return orbit([-s * 2.6 + carX(t) * 0.5, 0.9, 0], 10 - 1.4 * t, 0.35 + 0.75 * arrive + 0.25 * t, 1.2 + 0.9 * arrive);
    }
    case "robot":
      return orbit([-s * 2.2, 2.6, robotZ(t) * 0.5], 9.6 - 1.2 * t, sweep * 0.8, 0.6);
    case "globe":
      return orbit([-s * 4.2, 0, 0], 12 - 2 * t, sweep * 0.5, 1.2);
    case "orbs":
      return orbit([-s * 2.4, 1.8, 0], 13.5, sweep * 0.7, 2.5);
  }
}

/** Car drives in from far left and pulls up (world x over the scene). */
const carX = (t: number) => -16 * (1 - easeOut(t / 0.3));
/** Robot walks toward the camera from the back of the stage. */
const robotZ = (t: number) => -5 * (1 - seg(t, 0, 0.38));

/** The 3D object itself, animated through the scene (t: 0→1). `sats` sets the globe's satellite count. */
export const HeroModel: React.FC<{ object: HeroObject; frame: number; t: number; sats?: number }> = ({ object, frame, t, sats }) => {
  switch (object) {
    case "rocket":
      return <Rocket3D frame={frame} t={t} arms={seg(t, 0.0, 0.1)} ignite={seg(t, 0.08, 0.14)} lift={seg(t, 0.15, 0.88)} />;
    case "car": {
      const x = carX(t);
      // Wheel angle follows distance travelled (rolling, no slip); then a slow creep.
      const spin = -(x + 16) / 0.45 - t * 4;
      return (
        <group position={[x, 0, 0]}>
          <Car3D frame={frame} t={t} spin={spin} lights={0.35 + 0.65 * seg(t, 0.28, 0.34)} scan={seg(t, 0.55, 0.65)} battery={seg(t, 0.36, 0.6)} />
        </group>
      );
    }
    case "robot": {
      const walking = 1 - seg(t, 0.3, 0.4);
      return (
        <group position={[0, 0, robotZ(t)]}>
          <Robot3D frame={frame} t={t} wake={seg(t, 0.0, 0.12)} walk={walking} phase={frame * 0.16} look={0.35 * seg(t, 0.4, 0.5) * (1 - seg(t, 0.8, 0.9))} wave={seg(t, 0.45, 0.55) * (1 - seg(t, 0.85, 0.95))} />
        </group>
      );
    }
    case "globe":
      return <Globe3D frame={frame} t={t} sats={sats ?? 40 + 260 * seg(t, 0.05, 0.8)} />;
    case "orbs":
      return (
        <group>
          <Orb r={1.5} color={C.neutral} position={[-2.4, 1.9 + 0.15 * Math.sin(frame * 0.05), 0]} frame={frame} />
          <Orb r={1.5} color={C.down} position={[2.4, 1.9 + 0.15 * Math.sin(frame * 0.05 + 2), 0]} frame={frame} />
          {/* energy link between them */}
          <mesh position={[0, 1.9, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}>
            <cylinderGeometry args={[0.04, 0.04, 1.8, 12]} />
            <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={2 + Math.sin(frame * 0.4)} toneMapped={false} transparent opacity={0.6 + 0.3 * Math.sin(frame * 0.3)} />
          </mesh>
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
    <Stage width={width} height={height} cam={heroCamera(object, t, shift, width / height, frame)} floor={object !== "globe"} dust={frame}>
      <HeroModel object={object} frame={frame} t={t} sats={sats} />
    </Stage>
  );
};
