import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";
import { C } from "../theme";
import { Dust, StudioEnvironment, glowTexture } from "./env";

export type Vec3 = [number, number, number];
export type CameraSpec = { pos: Vec3; target: Vec3; fov?: number };

/** Applies the camera for this frame (no useFrame: everything is driven by useCurrentFrame in the parent). */
const CameraRig: React.FC<{ cam: CameraSpec }> = ({ cam }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...cam.pos);
    camera.fov = cam.fov ?? 40;
    camera.near = 0.1;
    camera.far = 400;
    camera.lookAt(...cam.target);
    camera.updateProjectionMatrix();
  }, [camera, cam.pos[0], cam.pos[1], cam.pos[2], cam.target[0], cam.target[1], cam.target[2], cam.fov]);
  return null;
};

/** Orbit helper: camera on a circle of `radius` around `target`, at `angle` radians, `height` above it. */
export function orbit(target: Vec3, radius: number, angle: number, height: number, fov = 40): CameraSpec {
  return { pos: [target[0] + Math.sin(angle) * radius, target[1] + height, target[2] + Math.cos(angle) * radius], target, fov };
}

/**
 * Project a world point to pixel coordinates for HTML labels laid over the canvas.
 * Uses the same camera maths as the canvas, so labels stick to objects as the camera moves.
 */
export function project(p: Vec3, cam: CameraSpec, width: number, height: number): { x: number; y: number; visible: boolean } {
  const c = new THREE.PerspectiveCamera(cam.fov ?? 40, width / height, 0.1, 400);
  c.position.set(...cam.pos);
  c.lookAt(...cam.target);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(c);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, visible: v.z < 1 };
}

/**
 * A 3D stage: lights, fog, a glossy floor with a glowing grid. Children are the models.
 * `floor` false for space scenes.
 */
export const Stage: React.FC<{
  width: number;
  height: number;
  cam: CameraSpec;
  floor?: boolean;
  fog?: [number, number];
  /** Frame for the drifting dust (omit for none). */
  dust?: number;
  children: React.ReactNode;
}> = ({ width, height, cam, floor = true, fog = [22, 70], dust, children }) => (
  <ThreeCanvas width={width} height={height} gl={{ antialias: true, preserveDrawingBuffer: true }} style={{ position: "absolute", inset: 0 }}>
    <CameraRig cam={cam} />
    <StudioEnvironment />
    <fog attach="fog" args={[C.bg, fog[0], fog[1]]} />
    <ambientLight intensity={0.25} />
    <hemisphereLight args={["#bcd6ff", "#0b0f1a", 0.45]} />
    {/* key, cool rim from behind, warm fill */}
    <directionalLight position={[6, 10, 8]} intensity={2.2} />
    <directionalLight position={[-6, 5, -9]} intensity={2.4} color={C.neutral} />
    <pointLight position={[-4, 2.5, 7]} intensity={10} distance={22} color={C.accent} />
    {floor ? (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <planeGeometry args={[200, 200]} />
          <meshStandardMaterial color="#03060c" metalness={0} roughness={0.92} envMapIntensity={0} />
        </mesh>
        <gridHelper args={[200, 100, "#2c4a78", "#1a2a44"]} position={[0, 0.002, 0]} />
        {/* spotlight pool on the floor under the subject */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
          <planeGeometry args={[14, 14]} />
          <meshBasicMaterial map={glowTexture()} color="#2a5596" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      </group>
    ) : null}
    {dust !== undefined ? <Dust frame={dust} /> : null}
    {children}
  </ThreeCanvas>
);
