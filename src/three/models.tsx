import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";
import { rng, seg } from "../illustrations/common";
import { C } from "../theme";
import { Glow, glowTexture } from "./env";

/**
 * Code-built 3D models. Generic objects only: no real vehicle's shape, livery or logo, no real people.
 * Every model is a pure function of its props (driven by useCurrentFrame upstream): no self-running animation.
 */
type Anim = { frame: number; t: number };

// ------------------------------------------------------------------ shared materials & helpers
const Paint: React.FC<{ color: string; rough?: number }> = ({ color, rough = 0.28 }) => (
  <meshPhysicalMaterial color={color} metalness={0.55} roughness={rough} clearcoat={1} clearcoatRoughness={0.08} />
);
const Metal: React.FC<{ color?: string; rough?: number; metalness?: number }> = ({ color = "#8a94a6", rough = 0.3, metalness = 0.9 }) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metalness} />
);
const Rubber: React.FC = () => <meshStandardMaterial color="#14171d" roughness={0.85} metalness={0.05} />;
const Emit: React.FC<{ color: string; intensity?: number; opacity?: number }> = ({ color, intensity = 2.5, opacity = 1 }) => (
  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
);

/** Rounded box via an extruded rounded rectangle (panels, helmets, battery packs). */
const roundedBoxCache = new Map<string, THREE.BufferGeometry>();
export function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const key = [w, h, d, r].join(",");
  const hit = roundedBoxCache.get(key);
  if (hit) return hit;
  const rr = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const s = new THREE.Shape();
  const x = -w / 2 + rr, y = -h / 2 + rr, W = w - 2 * rr, H = h - 2 * rr;
  s.moveTo(x, y);
  s.lineTo(x + W, y);
  s.lineTo(x + W, y + H);
  s.lineTo(x, y + H);
  s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * rr, bevelEnabled: true, bevelSize: rr, bevelThickness: rr, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -(d - 2 * rr) / 2);
  g.computeVertexNormals();
  roundedBoxCache.set(key, g);
  return g;
}

/** Soft shadow under an object (radial gradient, no shadow maps: cheap on a software renderer). */
export const ContactShadow: React.FC<{ r: number; opacity?: number; y?: number; position?: [number, number, number] }> = ({ r, opacity = 0.65, y = 0.012, position = [0, 0, 0] }) => {
  const map = useMemo(() => glowTexture(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[position[0], y, position[2]]}>
      <planeGeometry args={[r * 2.4, r * 2.4]} />
      <meshBasicMaterial map={map} color="#000000" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
};

// ------------------------------------------------------------------ rocket
let smoke: THREE.Texture | null = null;
/** A puffy cloud texture: several overlapping soft blobs, drawn once. */
function smokeTex(): THREE.Texture {
  if (smoke) return smoke;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = 34 + r() * 60, y = 34 + r() * 60, rad = 22 + r() * 22;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  smoke = new THREE.CanvasTexture(c);
  return smoke;
}
const fairingGeo = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24; // ogive nose
    pts.push(new THREE.Vector2(0.66 * Math.sqrt(Math.max(0, 1 - k * k)) * (1 - 0.05 * k), k * 2.4));
  }
  return new THREE.LatheGeometry(pts, 48);
})();

const Engine: React.FC<{ x: number; z: number; ignite: number; frame: number; i: number }> = ({ x, z, ignite, frame, i }) => {
  const f = 0.85 + 0.15 * Math.sin(frame * 2.1 + i) + 0.08 * Math.sin(frame * 3.7 + i * 2);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.07, 0.15, 0.36, 20, 1, true]} />
        <meshStandardMaterial color="#2b2f38" metalness={0.9} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {ignite > 0 ? (
        <mesh position={[0, -0.36 - 0.45 * ignite * f, 0]} rotation={[Math.PI, 0, 0]} scale={[1, ignite * f, 1]}>
          <coneGeometry args={[0.13, 0.9, 12, 1, true]} />
          <Emit color="#fff2c4" intensity={4} opacity={0.9} />
        </mesh>
      ) : null}
    </group>
  );
};

/**
 * Two-stage rocket on a lattice tower. `arms` 0→1 swings the access arms away, `ignite` lights the
 * nine engines (plume, glow, smoke), `lift` raises the rocket.
 */
export const Rocket3D: React.FC<Anim & { lift?: number; ignite?: number; arms?: number }> = ({ frame, lift = 0, ignite = 1, arms = 1 }) => {
  const puffs = useMemo(() => {
    const g = rng(11);
    return Array.from({ length: 70 }, () => ({ a: g() * Math.PI * 2, s: 0.5 + g() * 0.9, born: g(), up: g(), shade: 0.75 + g() * 0.25 }));
  }, []);
  const flicker = 0.88 + 0.12 * Math.sin(frame * 1.9) + 0.06 * Math.sin(frame * 3.3);
  const y = 1.0 + lift * lift * 16;
  const engines: [number, number][] = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 0.4, Math.sin((i / 8) * Math.PI * 2) * 0.4] as [number, number])];
  const plume = ignite * (0.8 + 1.4 * lift) * flicker;
  return (
    <group>
      {/* launch mount and flame trench */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[2.6, 3, 0.9, 48]} />
        <meshStandardMaterial color="#3a4352" roughness={0.75} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.91, 0]}>
        <torusGeometry args={[1.1, 0.12, 12, 48]} />
        <Metal color="#5d6676" />
      </mesh>
      {/* lattice tower */}
      <group position={[-2.4, 0, 0]}>
        {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z], i) => (
          <mesh key={i} position={[x, 6, z]}>
            <boxGeometry args={[0.1, 12, 0.1]} />
            <Metal color="#4c5566" rough={0.5} />
          </mesh>
        ))}
        {Array.from({ length: 14 }, (_, i) => (
          <group key={i} position={[0, 0.6 + i * 0.82, 0]}>
            {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r, k) => (
              <mesh key={k} rotation={[0, r, 0.78]} position={[Math.sin(r) * 0.4, 0, Math.cos(r) * 0.4]}>
                <boxGeometry args={[0.05, 1.13, 0.05]} />
                <Metal color="#6b7486" rough={0.5} />
              </mesh>
            ))}
          </group>
        ))}
        {/* access arms swing away before ignition */}
        {[5.5, 9.2].map((h, i) => (
          <group key={i} position={[0.4, h, 0]} rotation={[0, -arms * 1.3, 0]}>
            <mesh position={[0.9, 0, 0]}>
              <boxGeometry args={[1.8, 0.22, 0.4]} />
              <Metal color="#5d6676" rough={0.5} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 12.2, 0]}>
          <sphereGeometry args={[0.12, 12, 8]} />
          <Emit color={C.down} intensity={2 + 2 * Math.sin(frame * 0.3)} />
        </mesh>
      </group>

      <group position={[0, y, 0]}>
        {/* first stage */}
        <mesh position={[0, 3.4, 0]}>
          <cylinderGeometry args={[0.66, 0.66, 6.8, 48]} />
          <Paint color="#eef1f6" rough={0.35} />
        </mesh>
        {[1.2, 2.6, 4.0, 5.4].map((h) => (
          <mesh key={h} position={[0, h, 0]}>
            <torusGeometry args={[0.665, 0.012, 6, 64]} />
            <Metal color="#9aa3b2" />
          </mesh>
        ))}
        {/* interstage */}
        <mesh position={[0, 7.15, 0]}>
          <cylinderGeometry args={[0.67, 0.67, 0.7, 48]} />
          <meshStandardMaterial color="#1c2230" roughness={0.6} metalness={0.4} />
        </mesh>
        {/* grid fins */}
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2;
          return (
            <group key={i} position={[Math.sin(a) * 0.78, 7.0, Math.cos(a) * 0.78]} rotation={[0, a, 0]}>
              <mesh>
                <boxGeometry args={[0.5, 0.42, 0.05]} />
                <Metal color="#3b4250" rough={0.4} />
              </mesh>
              {[-0.12, 0, 0.12].map((o) => (
                <mesh key={o} position={[o, 0, 0.03]}>
                  <boxGeometry args={[0.02, 0.42, 0.02]} />
                  <Metal color="#9aa3b2" />
                </mesh>
              ))}
            </group>
          );
        })}
        {/* second stage and fairing */}
        <mesh position={[0, 8.6, 0]}>
          <cylinderGeometry args={[0.66, 0.66, 2.2, 48]} />
          <Paint color="#eef1f6" rough={0.35} />
        </mesh>
        <mesh position={[0, 9.7, 0]} geometry={fairingGeo}>
          <Paint color="#f6f8fb" rough={0.3} />
        </mesh>
        <mesh position={[0, 9.72, 0]}>
          <torusGeometry args={[0.665, 0.015, 6, 64]} />
          <meshStandardMaterial color={C.neutral} emissive={C.neutral} emissiveIntensity={0.6} />
        </mesh>
        {/* landing legs, folded */}
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh key={i} position={[Math.sin(a) * 0.7, 1.1, Math.cos(a) * 0.7]} rotation={[0, a, 0]}>
              <boxGeometry args={[0.16, 2.0, 0.08]} />
              <meshStandardMaterial color="#20252f" roughness={0.5} metalness={0.6} />
            </mesh>
          );
        })}
        {/* engine skirt and nine engines */}
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.66, 0.7, 0.1, 48]} />
          <meshStandardMaterial color="#2b2f38" roughness={0.6} metalness={0.6} />
        </mesh>
        {engines.map(([x, z], i) => <Engine key={i} x={x} z={z} ignite={ignite} frame={frame} i={i} />)}
        {/* combined plume with shock diamonds */}
        {ignite > 0 ? (
          <group position={[0, -0.4, 0]}>
            <mesh position={[0, -2.2 * plume, 0]} rotation={[Math.PI, 0, 0]} scale={[1, plume, 1]}>
              <coneGeometry args={[0.75, 4.4, 32, 1, true]} />
              <Emit color="#ffb347" intensity={2.6} opacity={0.75} />
            </mesh>
            {[0.6, 1.2, 1.8, 2.4].map((d, i) => (
              <mesh key={i} position={[0, -d * plume, 0]} scale={[1, 0.6, 1]}>
                <sphereGeometry args={[0.2 - i * 0.03, 12, 8]} />
                <Emit color="#ffffff" intensity={4} opacity={0.8 * ignite} />
              </mesh>
            ))}
            <Glow color="#ffb347" size={6 * ignite * flicker} position={[0, -1.2, 0]} />
            <Glow color="#fff1c2" size={2.6 * ignite} position={[0, -0.4, 0]} />
            <pointLight position={[0, -1.6, 0]} intensity={60 * ignite * flicker} distance={22} color="#ffb347" />
          </group>
        ) : null}
      </group>

      {/* smoke and steam billowing out of the trench: soft sprites, lit warm near the flame */}
      {puffs.map((p, i) => {
        const age = (frame / 80 + p.born) % 1;
        const k = age * ignite;
        if (k <= 0.01) return null;
        const r = 2.2 + k * 9 * (0.6 + p.s * 0.5);
        const warm = Math.max(0, 1 - age * 2.5) * ignite;
        const col = new THREE.Color(p.shade, p.shade * 0.96, p.shade * 0.92).lerp(new THREE.Color("#ffc58a"), warm * 0.5);
        const size = (1.6 + k * 5.5) * p.s;
        return (
          <sprite key={i} position={[Math.cos(p.a) * r, 0.8 + p.up * k * 3.5 + size * 0.25, Math.sin(p.a) * r]} scale={[size, size, size]}>
            <spriteMaterial map={smokeTex()} color={col} transparent opacity={0.7 * (1 - age) * ignite} depthWrite={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ electric car
function extrudeProfile(points: [number, number][], depth: number, bevel = 0.1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) s.lineTo(...points[i]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
const curve = (pts: [number, number][], n = 10): [number, number][] => {
  // Catmull-Rom smoothing so the extruded profile reads as a sculpted surface, not a polygon.
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return c.getPoints(pts.length * n).map((p) => [p.x, p.y]);
};
const CAR = (() => {
  // Lower body: side profile (x forward), wheel arches cut as notches.
  const lower = extrudeProfile(
    [
      ...curve([[-2.42, 0.42], [-2.5, 0.7], [-2.44, 1.0], [-2.1, 1.12]], 6),
      [-1.0, 1.15], [0.6, 1.12], [1.7, 1.08],
      ...curve([[2.3, 0.98], [2.58, 0.8], [2.6, 0.55], [2.5, 0.38]], 6),
      // front arch
      ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return [1.55 + Math.cos(a) * 0.52, 0.38 + Math.sin(a) * 0.48] as [number, number]; }),
      // rear arch
      ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return [-1.5 + Math.cos(a) * 0.52, 0.38 + Math.sin(a) * 0.48] as [number, number]; }),
    ],
    1.78,
    0.14,
  );
  const cabin = extrudeProfile(curve([[-2.02, 1.12], [-1.3, 1.5], [-0.3, 1.78], [0.6, 1.76], [1.3, 1.45], [1.75, 1.12]], 8), 1.46, 0.12);
  const sill = extrudeProfile([[-1.0, 0.36], [1.05, 0.36], [1.0, 0.5], [-0.95, 0.5]], 1.9, 0.03);
  return { lower, cabin, sill };
})();

const Wheel: React.FC<{ spin: number; side: 1 | -1 }> = ({ spin, side }) => (
  <group rotation={[0, 0, spin]}>
    <mesh rotation={[0, 0, 0]}>
      <torusGeometry args={[0.33, 0.12, 16, 40]} />
      <Rubber />
    </mesh>
    {/* rim: dished disc with ten spokes */}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.02]}>
      <cylinderGeometry args={[0.3, 0.3, 0.06, 40]} />
      <Metal color="#2a2f39" rough={0.35} />
    </mesh>
    {Array.from({ length: 10 }, (_, i) => (
      <mesh key={i} rotation={[0, 0, (i / 10) * Math.PI * 2]} position={[0, 0, side * 0.06]}>
        <boxGeometry args={[0.04, 0.5, 0.03]} />
        <Metal color="#c9ced8" rough={0.18} />
      </mesh>
    ))}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.08]}>
      <cylinderGeometry args={[0.07, 0.07, 0.03, 20]} />
      <Metal color="#e3e7ee" rough={0.15} />
    </mesh>
  </group>
);

/**
 * A generic sleek electric car. `spin` is the wheel angle (radians), `lights` 0→1 its light bars,
 * `scan` its sensor sweep, `battery` a charge glow in the floor pack.
 */
export const Car3D: React.FC<Anim & { color?: string; scan?: number; battery?: number; spin?: number; lights?: number }> = ({ frame, color = "#aeb5c2", scan = 0, battery = 0, spin = 0, lights = 1 }) => {
  const wheels: [number, number][] = [[-1.5, 1], [1.55, 1], [-1.5, -1], [1.55, -1]];
  return (
    <group>
      <ContactShadow r={3.2} opacity={0.8} />
      <mesh geometry={CAR.lower}>
        <Paint color={color} />
      </mesh>
      <mesh geometry={CAR.cabin}>
        <meshPhysicalMaterial color="#0a1220" metalness={0.6} roughness={0.04} clearcoat={1} clearcoatRoughness={0.02} />
      </mesh>
      <mesh geometry={CAR.sill}>
        <meshStandardMaterial color="#141820" roughness={0.6} metalness={0.4} />
      </mesh>
      {/* door seams and flush handles */}
      {[1, -1].map((s) => (
        <group key={s}>
          {[-0.25, 0.95].map((x) => (
            <mesh key={x} position={[x, 0.8, s * 1.03]}>
              <boxGeometry args={[0.015, 0.62, 0.01]} />
              <meshStandardMaterial color="#5c6370" roughness={0.6} />
            </mesh>
          ))}
          {[0.1, 1.3].map((x) => (
            <mesh key={x} position={[x - 0.15, 1.0, s * 1.035]}>
              <boxGeometry args={[0.22, 0.035, 0.01]} />
              <Metal color="#a7aebb" rough={0.2} />
            </mesh>
          ))}
          {/* mirror */}
          <group position={[1.15, 1.22, s * 1.0]}>
            <mesh position={[0, 0, s * 0.1]}>
              <boxGeometry args={[0.08, 0.04, 0.16]} />
              <meshStandardMaterial color="#141820" />
            </mesh>
            <mesh position={[0.02, 0.04, s * 0.22]} geometry={roundedBox(0.2, 0.12, 0.12, 0.04)}>
              <Paint color={color} />
            </mesh>
          </group>
        </group>
      ))}
      {/* front light bar and rear light strip */}
      <mesh position={[2.6, 0.83, 0]}>
        <boxGeometry args={[0.04, 0.05, 1.7]} />
        <Emit color="#eaf4ff" intensity={0.5 + 3 * lights} />
      </mesh>
      {[0.8, -0.8].map((z) => <Glow key={z} color="#cfe6ff" size={0.8 * lights} position={[2.7, 0.83, z]} opacity={lights} />)}
      <mesh position={[-2.55, 0.98, 0]}>
        <boxGeometry args={[0.04, 0.06, 1.76]} />
        <Emit color={C.down} intensity={0.6 + 2.6 * lights} />
      </mesh>
      <Glow color={C.down} size={1.6 * lights} position={[-2.65, 0.98, 0]} opacity={0.7 * lights} />
      {lights > 0.05 ? <spotLight position={[2.7, 0.9, 0]} target-position={[8, 0, 0]} angle={0.5} penumbra={0.8} intensity={14 * lights} distance={12} color="#dbeaff" /> : null}
      {/* wheels with brake calipers */}
      {wheels.map(([x, z], i) => (
        <group key={i} position={[x, 0.45, z * 0.93]}>
          <Wheel spin={spin} side={z as 1 | -1} />
          <mesh position={[0.16, 0.12, z * -0.02]}>
            <boxGeometry args={[0.12, 0.18, 0.08]} />
            <meshStandardMaterial color={C.down} roughness={0.4} metalness={0.3} />
          </mesh>
        </group>
      ))}
      {/* battery pack glowing through the floor */}
      {battery > 0 ? (
        <group position={[0, 0.3, 0]}>
          <mesh geometry={roundedBox(3.0, 0.14, 1.5, 0.05)}>
            <meshStandardMaterial color="#0d2418" roughness={0.5} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position={[-1.37 + i * 0.25, 0.02, 0]}>
              <boxGeometry args={[0.2, 0.16, 1.36]} />
              <Emit color={C.up} intensity={i / 12 < battery ? 1.6 : 0.08} />
            </mesh>
          ))}
          <Glow color={C.up} size={4.5 * battery} position={[0, -0.05, 0]} opacity={0.6} />
          {/* charge port */}
          <mesh position={[-2.2, 0.62, -1.02]}>
            <boxGeometry args={[0.16, 0.1, 0.01]} />
            <Emit color={C.up} intensity={2 * battery} />
          </mesh>
        </group>
      ) : null}
      {/* sensor sweep */}
      {scan > 0 ? (
        <group position={[0.4, 1.78, 0]}>
          <mesh position={[4.2, -0.6, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[2.4 + 0.4 * Math.sin(frame * 0.15), 7.6, 40, 1, true]} />
            <meshBasicMaterial color={C.neutral} transparent opacity={0.05 * scan} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <Glow color={C.neutral} size={0.6} opacity={scan} />
        </group>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ humanoid robot
const WHITE = "#e9edf3", JOINT = "#2d3340", DARK = "#151a24";

const Panel: React.FC<{ w: number; h: number; d: number; r?: number; position?: [number, number, number]; color?: string; rotation?: [number, number, number] }> = ({ w, h, d, r = 0.06, position, color = WHITE, rotation }) => (
  <mesh geometry={roundedBox(w, h, d, r)} position={position} rotation={rotation}>
    <Paint color={color} rough={0.32} />
  </mesh>
);
const Joint: React.FC<{ r: number; position?: [number, number, number] }> = ({ r, position }) => (
  <mesh position={position}>
    <sphereGeometry args={[r, 20, 14]} />
    <Metal color={JOINT} rough={0.35} metalness={0.8} />
  </mesh>
);

const Hand: React.FC<{ side: 1 | -1; grip: number }> = ({ side, grip }) => (
  <group>
    <Panel w={0.2} h={0.22} d={0.09} r={0.03} position={[0, -0.11, 0]} color={JOINT} />
    {[-0.07, -0.023, 0.023, 0.07].map((x, i) => (
      <group key={i} position={[x, -0.22, 0]} rotation={[grip * 0.9, 0, 0]}>
        <mesh position={[0, -0.05, 0]}>
          <capsuleGeometry args={[0.018, 0.07, 4, 8]} />
          <Metal color={JOINT} />
        </mesh>
        <group position={[0, -0.1, 0]} rotation={[grip * 0.8, 0, 0]}>
          <mesh position={[0, -0.04, 0]}>
            <capsuleGeometry args={[0.016, 0.05, 4, 8]} />
            <Metal color="#4a5263" />
          </mesh>
        </group>
      </group>
    ))}
    <group position={[side * -0.11, -0.12, 0.02]} rotation={[0, 0, side * 0.7]}>
      <mesh position={[0, -0.05, 0]}>
        <capsuleGeometry args={[0.02, 0.07, 4, 8]} />
        <Metal color={JOINT} />
      </mesh>
    </group>
  </group>
);

/** Leg: hip (x rotation) → thigh → knee → shin → ankle → foot. */
const Leg: React.FC<{ side: 1 | -1; hip: number; knee: number }> = ({ side, hip, knee }) => (
  <group position={[side * 0.28, 2.35, 0]} rotation={[hip, 0, 0]}>
    <Joint r={0.16} />
    <Panel w={0.26} h={0.9} d={0.3} r={0.1} position={[0, -0.55, 0]} />
    <mesh position={[side * 0.13, -0.55, 0]}>
      <boxGeometry args={[0.01, 0.6, 0.12]} />
      <Emit color={C.neutral} intensity={1.2} />
    </mesh>
    <group position={[0, -1.08, 0]} rotation={[knee, 0, 0]}>
      <Joint r={0.14} />
      <Panel w={0.22} h={0.88} d={0.26} r={0.09} position={[0, -0.52, 0]} />
      <group position={[0, -1.02, 0]} rotation={[-hip - knee, 0, 0]}>
        <Joint r={0.09} />
        <Panel w={0.26} h={0.12} d={0.5} r={0.05} position={[0, -0.1, 0.1]} color={JOINT} />
      </group>
    </group>
  </group>
);

/** Arm: shoulder (x swing, z raise) → upper arm → elbow → forearm → hand. */
const Arm: React.FC<{ side: 1 | -1; swing: number; raise: number; elbow: number; wrist?: number; grip?: number }> = ({ side, swing, raise, elbow, wrist = 0, grip = 0.3 }) => (
  <group position={[side * 0.74, 3.95, 0]} rotation={[swing, 0, side * raise]}>
    <Joint r={0.17} />
    <Panel w={0.34} h={0.26} d={0.36} r={0.1} position={[side * 0.06, 0.06, 0]} />
    <Panel w={0.2} h={0.72} d={0.22} r={0.08} position={[0, -0.45, 0]} />
    <group position={[0, -0.86, 0]} rotation={[elbow, 0, 0]}>
      <Joint r={0.11} />
      <Panel w={0.18} h={0.66} d={0.2} r={0.07} position={[0, -0.38, 0]} />
      <group position={[0, -0.76, 0]} rotation={[0, wrist, 0]}>
        <Hand side={side} grip={grip} />
      </group>
    </group>
  </group>
);

/**
 * A generic humanoid robot with a walk cycle. `walk` 0→1 blends the stride in, `phase` drives it,
 * `wave` raises the right arm, `look` turns the head, `wake` lights eyes and chest.
 */
export const Robot3D: React.FC<Anim & { wake?: number; wave?: number; walk?: number; phase?: number; look?: number }> = ({ frame, wake = 1, wave = 0, walk = 0, phase = 0, look = 0 }) => {
  const stride = Math.sin(phase) * 0.55 * walk;
  const kneeL = Math.max(0, Math.sin(phase + Math.PI / 2)) * 0.9 * walk + 0.05;
  const kneeR = Math.max(0, Math.sin(phase - Math.PI / 2)) * 0.9 * walk + 0.05;
  const bob = Math.abs(Math.cos(phase)) * 0.06 * walk + Math.sin(frame * 0.07) * 0.015;
  const twist = Math.sin(phase) * 0.08 * walk;
  const waveSwing = Math.sin(frame * 0.22) * 0.35 * wave;
  return (
    <group position={[0, bob, 0]}>
      <ContactShadow r={1.4} />
      <Leg side={-1} hip={stride} knee={kneeL} />
      <Leg side={1} hip={-stride} knee={kneeR} />
      <group rotation={[0.04 * walk, twist, 0]}>
        {/* pelvis and waist actuator */}
        <Panel w={0.9} h={0.34} d={0.5} r={0.12} position={[0, 2.5, 0]} color={JOINT} />
        <mesh position={[0, 2.78, 0]}>
          <cylinderGeometry args={[0.26, 0.3, 0.3, 24]} />
          <Metal color="#3b4352" />
        </mesh>
        {/* torso: chest shell, abdomen, back pack */}
        <Panel w={1.12} h={0.86} d={0.62} r={0.24} position={[0, 3.55, 0]} />
        <Panel w={0.8} h={0.42} d={0.5} r={0.14} position={[0, 3.0, 0]} />
        <Panel w={0.86} h={0.8} d={0.24} r={0.08} position={[0, 3.5, -0.38]} color={JOINT} />
        {/* chest light strip + battery gauge */}
        <mesh position={[0, 3.86, 0.31]}>
          <boxGeometry args={[0.6, 0.03, 0.02]} />
          <Emit color={C.neutral} intensity={2 * wake} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0.26, 3.2 + i * 0.1, 0.3]}>
            <boxGeometry args={[0.14, 0.06, 0.02]} />
            <Emit color={C.up} intensity={i < Math.ceil(wake * 5) ? 1.8 : 0.05} />
          </mesh>
        ))}
        <Arm side={-1} swing={-stride * 0.9} raise={0.1} elbow={-0.25 - 0.2 * walk} />
        <Arm side={1} swing={stride * 0.9 * (1 - wave) - wave * 0.2} raise={0.1 + wave * 2.5 + waveSwing} elbow={-0.25 - wave * 0.9} wrist={wave * 0.4} grip={0.3 * (1 - wave)} />
        {/* neck and head */}
        <mesh position={[0, 4.12, 0]}>
          <cylinderGeometry args={[0.11, 0.14, 0.24, 20]} />
          <Metal color="#3b4352" />
        </mesh>
        <group position={[0, 4.55, 0]} rotation={[0, look, 0]}>
          <Panel w={0.62} h={0.62} d={0.66} r={0.24} />
          {/* face visor */}
          <mesh position={[0, 0.0, 0.18]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.3, 32, 1, false, -0.95, 1.9]} />
            <meshPhysicalMaterial color={DARK} metalness={0.7} roughness={0.05} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0.02, 0.47]}>
            <boxGeometry args={[0.32, 0.035, 0.01]} />
            <Emit color={C.neutral} intensity={3 * wake} />
          </mesh>
          <Glow color={C.neutral} size={0.6 * wake} position={[0, 0.02, 0.5]} opacity={wake} />
          {/* ear modules */}
          {[1, -1].map((s) => (
            <mesh key={s} position={[s * 0.33, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.1, 0.1, 0.06, 20]} />
              <Metal color={JOINT} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ globe with satellites
let landPoints: [number, number, number][] | null = null;
/** Fibonacci-sphere points that fall on land (Natural Earth 1:110m), on a unit sphere. Computed once. */
function landDots(n = 9000): [number, number, number][] {
  if (landPoints) return landPoints;
  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const land = feature(topo, topo.objects.land);
  const out: [number, number, number][] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const x = Math.cos(g * i) * rad, z = Math.sin(g * i) * rad;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(z, x) * 180) / Math.PI;
    if (geoContains(land, [lon, lat])) out.push([x, y, z]);
  }
  landPoints = out;
  return out;
}

/** A planet with dotted continents, layered atmosphere, orbit rings and `sats` moving satellites. */
export const Globe3D: React.FC<Anim & { sats?: number; r?: number }> = ({ frame, sats = 60, r = 3 }) => {
  const dots = useMemo(() => landDots(), []);
  const dotRef = useRef<THREE.InstancedMesh>(null);
  const satRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = dotRef.current;
    if (!m) return;
    const mat = new THREE.Matrix4();
    dots.forEach(([x, y, z], i) => m.setMatrixAt(i, mat.makeTranslation(x * r * 1.004, y * r * 1.004, z * r * 1.004)));
    m.instanceMatrix.needsUpdate = true;
  }, [dots, r]);
  const orbits = useMemo(() => {
    const g = rng(4);
    return Array.from({ length: 400 }, () => ({ tilt: (g() - 0.5) * Math.PI * 0.9, yaw: g() * Math.PI, phase: g() * Math.PI * 2, rr: r * (1.12 + g() * 0.3), speed: 0.006 + g() * 0.006 }));
  }, [r]);
  const count = Math.min(400, Math.max(0, Math.round(sats)));
  useLayoutEffect(() => {
    const m = satRef.current;
    if (!m) return;
    const mat = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const o = orbits[i];
      const a = o.phase + frame * o.speed;
      v.set(Math.cos(a) * o.rr, 0, Math.sin(a) * o.rr).applyEuler(e.set(o.tilt, o.yaw, 0));
      m.setMatrixAt(i, mat.makeTranslation(v.x, v.y, v.z));
    }
    m.count = count;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group rotation={[0.38, 0, 0.1]}>
      <group rotation={[0, frame * 0.0035 - 1.2, 0]}>
        <mesh>
          <sphereGeometry args={[r, 96, 64]} />
          <meshPhysicalMaterial color="#0a2246" roughness={0.45} metalness={0.1} clearcoat={0.6} clearcoatRoughness={0.3} emissive="#041024" />
        </mesh>
        <instancedMesh ref={dotRef} args={[undefined, undefined, dots.length]}>
          <sphereGeometry args={[0.013 * r, 6, 4]} />
          <Emit color="#5fa8f2" intensity={0.9} />
        </instancedMesh>
      </group>
      {/* atmosphere layers */}
      <mesh scale={1.04}>
        <sphereGeometry args={[r, 64, 48]} />
        <meshBasicMaterial color="#5aa9ff" transparent opacity={0.12} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh scale={1.12}>
        <sphereGeometry args={[r, 48, 32]} />
        <meshBasicMaterial color="#5aa9ff" transparent opacity={0.06} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <Glow color="#3d7fd6" size={r * 3.4} opacity={0.35} />
      {/* orbit rings */}
      {[[1.22, 0.4, 0], [1.32, -0.6, 0.8], [1.4, 1.2, -0.4]].map(([k, a, b], i) => (
        <mesh key={i} rotation={[Math.PI / 2 + a, b, 0]}>
          <torusGeometry args={[r * k, 0.006 * r, 6, 160]} />
          <meshBasicMaterial color={C.accent} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
      <instancedMesh ref={satRef} args={[undefined, undefined, 400]}>
        <boxGeometry args={[0.03 * r, 0.012 * r, 0.03 * r]} />
        <Emit color={C.accent} intensity={2.4} />
      </instancedMesh>
    </group>
  );
};

// ------------------------------------------------------------------ company orbs, columns, bursts
/** A glowing orb standing for a company or a sum of money: glass shell, energy core, rings, satellites. */
export const Orb: React.FC<{ r: number; color: string; position?: [number, number, number]; opacity?: number; frame: number }> = ({ r, color, position = [0, 0, 0], opacity = 1, frame }) => {
  const motes = useMemo(() => {
    const g = rng(Math.round(r * 100) + color.length);
    return Array.from({ length: 10 }, () => ({ tilt: g() * Math.PI, ph: g() * Math.PI * 2, sp: 0.02 + g() * 0.02, rr: 1.25 + g() * 0.35 }));
  }, [r, color]);
  const pulse = 1 + 0.04 * Math.sin(frame * 0.12);
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[r, 64, 48]} />
        <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.25} metalness={0.1} roughness={0.08} clearcoat={1} transparent opacity={0.55 * opacity} depthWrite={false} />
      </mesh>
      <mesh scale={0.55 * pulse}>
        <icosahedronGeometry args={[r, 2]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} wireframe toneMapped={false} transparent opacity={opacity} />
      </mesh>
      <mesh scale={0.32 * pulse}>
        <sphereGeometry args={[r, 32, 24]} />
        <Emit color="#ffffff" intensity={2} opacity={opacity} />
      </mesh>
      <Glow color={color} size={r * 4.2} opacity={0.55 * opacity} />
      <mesh rotation={[Math.PI / 2 + 0.35, frame * 0.012, 0]}>
        <torusGeometry args={[r * 1.38, r * 0.012, 8, 128]} />
        <Emit color={color} intensity={2} opacity={opacity} />
      </mesh>
      <mesh rotation={[Math.PI / 2 - 0.5, -frame * 0.009, 0.6]}>
        <torusGeometry args={[r * 1.55, r * 0.008, 8, 128]} />
        <Emit color="#ffffff" intensity={1.2} opacity={0.6 * opacity} />
      </mesh>
      {motes.map((m, i) => {
        const a = m.ph + frame * m.sp;
        return (
          <group key={i} rotation={[m.tilt, 0, 0]}>
            <mesh position={[Math.cos(a) * r * m.rr, 0, Math.sin(a) * r * m.rr]}>
              <sphereGeometry args={[r * 0.035, 8, 6]} />
              <Emit color="#ffffff" intensity={3} opacity={opacity} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** A data column: grows from 0 to `h`, glass-and-light body, glowing cap and sparks rising off the top. */
export const Column: React.FC<{ h: number; color: string; x: number; w?: number; grow: number; frame?: number }> = ({ h, color, x, w = 1.2, grow, frame = 0 }) => {
  const hh = Math.max(0.001, h * grow);
  const sparks = useMemo(() => { const g = rng(Math.round(x * 10) + 50); return Array.from({ length: 8 }, () => ({ ox: (g() - 0.5) * w, oz: (g() - 0.5) * w, ph: g() })); }, [x, w]);
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.04, 0]} geometry={roundedBox(w * 1.35, 0.08, w * 1.35, 0.03)}>
        <Metal color="#2a3446" rough={0.4} />
      </mesh>
      <mesh position={[0, hh / 2 + 0.08, 0]}>
        <boxGeometry args={[w, hh, w]} />
        <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.4} metalness={0.2} roughness={0.12} clearcoat={1} transparent opacity={0.95} />
      </mesh>
      {/* edge lights */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} position={[(sx * w) / 2, hh / 2 + 0.08, (sz * w) / 2]}>
          <boxGeometry args={[0.03, hh, 0.03]} />
          <Emit color="#ffffff" intensity={1.2} opacity={0.7} />
        </mesh>
      ))}
      <mesh position={[0, hh + 0.11, 0]}>
        <boxGeometry args={[w * 1.04, 0.06, w * 1.04]} />
        <Emit color={color} intensity={3} />
      </mesh>
      <Glow color={color} size={w * 2.6} position={[0, hh + 0.12, 0]} opacity={0.5 * grow} />
      {grow > 0.05
        ? sparks.map((s, i) => {
            const k = (frame / 60 + s.ph) % 1;
            return (
              <mesh key={i} position={[s.ox, hh + 0.12 + k * 1.4, s.oz]}>
                <sphereGeometry args={[0.035, 6, 4]} />
                <Emit color={color} intensity={3} opacity={(1 - k) * grow} />
              </mesh>
            );
          })
        : null}
    </group>
  );
};

/** Particles bursting outward plus an expanding shockwave ring (the moment two orbs fuse). */
export const Burst: React.FC<{ k: number; color: string; n?: number; r?: number }> = ({ k, color, n = 120, r = 6 }) => {
  const parts = useMemo(() => {
    const g = rng(21);
    return Array.from({ length: n }, () => {
      const th = g() * Math.PI * 2, ph = Math.acos(2 * g() - 1);
      return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th), 0.4 + g() * 0.6] as const;
    });
  }, [n]);
  if (k <= 0 || k >= 1) return null;
  const e = 1 - Math.pow(1 - k, 3);
  return (
    <group>
      {parts.map(([x, y, z, s], i) => (
        <mesh key={i} position={[x * r * e * s, y * r * e * s, z * r * e * s]}>
          <sphereGeometry args={[0.07, 6, 4]} />
          <Emit color={i % 3 ? color : "#ffffff"} intensity={3} opacity={1 - k} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={0.5 + e * r}>
        <torusGeometry args={[1, 0.02, 8, 96]} />
        <Emit color="#ffffff" intensity={3} opacity={(1 - k) * 0.9} />
      </mesh>
      <Glow color={color} size={4 + 10 * e} opacity={(1 - k) * 0.9} />
    </group>
  );
};

export { seg };
