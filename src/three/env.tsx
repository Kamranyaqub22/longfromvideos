import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { rng } from "../illustrations/common";

/**
 * Studio reflections: a pre-filtered RoomEnvironment as scene.environment, so metal and paint
 * pick up soft highlights from every side (the single biggest step from "flat plastic" to "rendered").
 * Built once per canvas; deterministic.
 */
export const StudioEnvironment: React.FC<{ intensity?: number }> = ({ intensity = 0.6 }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
};

let glowTex: THREE.Texture | null = null;
/** A soft radial-gradient sprite texture (drawn once on a canvas). */
export function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Additive glow halo (fake bloom) around lights, flames, engines and orbs. */
export const Glow: React.FC<{ color: string; size: number; position?: [number, number, number]; opacity?: number }> = ({ color, size, position = [0, 0, 0], opacity = 1 }) => {
  const map = useMemo(() => glowTexture(), []);
  return (
    <sprite position={position} scale={[size, size, size]}>
      <spriteMaterial map={map} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

/** Slow-drifting dust motes in the air: depth cues for every camera move. Driven by `frame`. */
export const Dust: React.FC<{ frame: number; n?: number; spread?: number; color?: string }> = ({ frame, n = 160, spread = 30, color = "#9ec8ff" }) => {
  const geo = useMemo(() => {
    const r = rng(77);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * spread;
      pos[i * 3 + 1] = r() * spread * 0.45;
      pos[i * 3 + 2] = (r() - 0.5) * spread;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [n, spread]);
  const map = useMemo(() => glowTexture(), []);
  return (
    <points geometry={geo} position={[Math.sin(frame * 0.004) * 0.6, (frame * 0.004) % 2 - 1, Math.cos(frame * 0.003) * 0.6]}>
      <pointsMaterial map={map} color={color} size={0.12} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation />
    </points>
  );
};

/** Place `count` instances from a list of matrices (InstancedMesh needs imperative setup). */
export function useInstanceMatrices(mesh: React.RefObject<THREE.InstancedMesh | null>, matrices: THREE.Matrix4[], deps: unknown[]) {
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    matrices.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.count = matrices.length;
    m.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
