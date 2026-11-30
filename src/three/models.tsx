import { useMemo } from "react";
import * as THREE from "three";
import { rng, seg } from "../illustrations/common";
import { C } from "../theme";

/**
 * Code-built 3D models. Generic objects only: no real vehicle's shape, livery or logo, no real people.
 * Every model is a pure function of `frame` / `t` (0→1 through the scene): no self-running animation.
 */
type Anim = { frame: number; t: number };

const metal = (color: string, rough = 0.35, metalness = 0.55) => <meshStandardMaterial color={color} roughness={rough} metalness={metalness} />;
const glowMat = (color: string, intensity = 2) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />;

/** Soft dark disc under an object (cheap stand-in for a shadow). */
export const ContactShadow: React.FC<{ r: number; opacity?: number; y?: number }> = ({ r, opacity = 0.5, y = 0.01 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
    <circleGeometry args={[r, 48]} />
    <meshBasicMaterial color="#000" transparent opacity={opacity} depthWrite={false} />
  </mesh>
);

// ------------------------------------------------------------------ rocket
/** Rocket on a pad. `lift` 0→1 raises it; smoke billows from ignition. */
export const Rocket3D: React.FC<Anim & { lift?: number; ignite?: number }> = ({ frame, lift = 0, ignite = 1 }) => {
  const puffs = useMemo(() => {
    const g = rng(11);
    return Array.from({ length: 36 }, () => ({ a: g() * Math.PI * 2, s: 0.4 + g() * 0.8, born: g(), up: g() }));
  }, []);
  const flicker = 0.85 + 0.15 * Math.sin(frame * 1.9) + 0.07 * Math.sin(frame * 3.3);
  const y = 0.6 + lift * lift * 14;
  return (
    <group>
      {/* pad and tower */}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[2.4, 2.6, 0.5, 40]} />
        {metal("#2a3a52", 0.7, 0.3)}
      </mesh>
      <group position={[-2.1, 0, 0]}>
        <mesh position={[0, 4.5, 0]}>
          <boxGeometry args={[0.5, 9, 0.5]} />
          {metal("#3a4a64", 0.6, 0.4)}
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[0.45, 1 + i * 1.05, 0]}>
            <boxGeometry args={[0.6, 0.08, 0.08]} />
            {metal("#56637a")}
          </mesh>
        ))}
      </group>
      <group position={[0, y, 0]}>
        <mesh position={[0, 3.2, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 6.4, 40]} />
          {metal("#eef2f8", 0.25, 0.35)}
        </mesh>
        <mesh position={[0, 4.6, 0]}>
          <cylinderGeometry args={[0.63, 0.63, 0.35, 40]} />
          {metal("#1b2d4a", 0.4, 0.5)}
        </mesh>
        <mesh position={[0, 7.3, 0]}>
          <coneGeometry args={[0.62, 1.8, 40]} />
          {metal("#eef2f8", 0.25, 0.35)}
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.sin((i * Math.PI) / 2) * 0.75, 0.6, Math.cos((i * Math.PI) / 2) * 0.75]} rotation={[0, (i * Math.PI) / 2, 0]}>
            <boxGeometry args={[0.08, 1.2, 0.7]} />
            {metal(C.neutral, 0.4, 0.4)}
          </mesh>
        ))}
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.35, 0.55, 0.5, 24]} />
          {metal("#56637a", 0.5, 0.7)}
        </mesh>
        {/* flame */}
        <mesh position={[0, -1.6 * flicker * ignite - 0.5, 0]} rotation={[Math.PI, 0, 0]} scale={[1, ignite * (1 + lift) * flicker, 1]}>
          <coneGeometry args={[0.45, 2.6, 24, 1, true]} />
          {glowMat("#ffb347", 3)}
        </mesh>
        <mesh position={[0, -1.0 * ignite - 0.4, 0]} rotation={[Math.PI, 0, 0]} scale={[1, ignite * flicker, 1]}>
          <coneGeometry args={[0.25, 1.4, 16, 1, true]} />
          {glowMat("#fff6c8", 4)}
        </mesh>
        <pointLight position={[0, -1.5, 0]} intensity={30 * ignite} distance={14} color="#ffb347" />
      </group>
      {/* smoke */}
      {puffs.map((p, i) => {
        const age = (frame / 90 + p.born) % 1;
        const k = age * ignite;
        const r = 2.5 + k * 6;
        return (
          <mesh key={i} position={[Math.cos(p.a) * r, 0.5 + p.up * k * 2.5, Math.sin(p.a) * r]} scale={p.s * (0.6 + k * 2.4)}>
            <sphereGeometry args={[0.6, 12, 10]} />
            <meshStandardMaterial color="#d9dee8" transparent opacity={0.5 * (1 - age) * ignite} depthWrite={false} roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ electric car
const carBody = (() => {
  // Side profile (x forward, y up), extruded across the car's width.
  const s = new THREE.Shape();
  s.moveTo(-2.4, 0.35);
  s.lineTo(-2.45, 0.85);
  s.quadraticCurveTo(-2.35, 1.1, -1.8, 1.15);
  s.lineTo(-1.1, 1.2);
  s.quadraticCurveTo(-0.5, 1.85, 0.3, 1.88);
  s.lineTo(0.8, 1.86);
  s.quadraticCurveTo(1.4, 1.7, 1.95, 1.2);
  s.lineTo(2.35, 1.05);
  s.quadraticCurveTo(2.6, 0.95, 2.55, 0.6);
  s.lineTo(2.5, 0.35);
  s.lineTo(-2.4, 0.35);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -0.95);
  return g;
})();
const carGlass = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.95, 1.22);
  s.quadraticCurveTo(-0.45, 1.78, 0.3, 1.8);
  s.lineTo(0.75, 1.78);
  s.quadraticCurveTo(1.3, 1.64, 1.75, 1.22);
  s.lineTo(-0.95, 1.22);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.18, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -1.09);
  return g;
})();

/** A generic sleek electric car. `drive` spins the wheels; `scan` shows a sensor sweep. */
export const Car3D: React.FC<Anim & { color?: string; scan?: number; battery?: number }> = ({ frame, color = "#dfe5ee", scan = 0, battery = 0 }) => {
  const spin = -frame * 0.25;
  return (
    <group>
      <ContactShadow r={2.9} opacity={0.55} />
      <mesh geometry={carBody}>
        <meshStandardMaterial color={color} metalness={0.75} roughness={0.22} />
      </mesh>
      <mesh geometry={carGlass}>
        <meshStandardMaterial color="#0d1a2e" metalness={0.9} roughness={0.08} />
      </mesh>
      {/* light bars */}
      <mesh position={[2.58, 0.82, 0]}>
        <boxGeometry args={[0.06, 0.07, 1.7]} />
        {glowMat("#e9f3ff", 3)}
      </mesh>
      <mesh position={[-2.52, 0.95, 0]}>
        <boxGeometry args={[0.06, 0.08, 1.8]} />
        {glowMat(C.down, 2.5)}
      </mesh>
      {/* wheels */}
      {[[-1.5, 1], [1.55, 1], [-1.5, -1], [1.55, -1]].map(([x, z], i) => (
        <group key={i} position={[x, 0.42, z * 1.0]} rotation={[Math.PI / 2, 0, 0]}>
          <group rotation={[0, spin, 0]}>
            <mesh>
              <cylinderGeometry args={[0.42, 0.42, 0.3, 32]} />
              {metal("#141c2b", 0.8, 0.2)}
            </mesh>
            <mesh position={[0, z * 0.16, 0]}>
              <cylinderGeometry args={[0.27, 0.27, 0.02, 5]} />
              {metal("#9aa4b8", 0.3, 0.9)}
            </mesh>
          </group>
        </group>
      ))}
      {/* battery pack glowing in the floor */}
      {battery > 0 ? (
        <group position={[0, 0.3, 0]}>
          <mesh>
            <boxGeometry args={[3.2, 0.12, 1.6]} />
            <meshStandardMaterial color="#0f2a1c" transparent opacity={0.9} />
          </mesh>
          <mesh position={[-1.6 + 1.6 * battery, 0.02, 0]}>
            <boxGeometry args={[3.2 * battery, 0.14, 1.5]} />
            {glowMat(C.up, 1.5)}
          </mesh>
        </group>
      ) : null}
      {/* sensor sweep */}
      {scan > 0 ? (
        <mesh position={[5.2, 1.1, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[2.2 + 0.4 * Math.sin(frame * 0.15), 5.2, 32, 1, true]} />
          <meshBasicMaterial color={C.neutral} transparent opacity={0.13 * scan} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ humanoid robot
const Limb: React.FC<{ from: [number, number, number]; len: number; r: number; rot?: [number, number, number]; color?: string; children?: React.ReactNode }> = ({ from, len, r, rot = [0, 0, 0], color = "#dfe5ee", children }) => (
  <group position={from} rotation={rot}>
    <mesh position={[0, -len / 2, 0]}>
      <capsuleGeometry args={[r, len - 2 * r, 6, 16]} />
      <meshStandardMaterial color={color} metalness={0.5} roughness={0.3} />
    </mesh>
    <mesh>
      <sphereGeometry args={[r * 1.12, 16, 12]} />
      {metal("#3a4a64", 0.4, 0.6)}
    </mesh>
    <group position={[0, -len, 0]}>{children}</group>
  </group>
);

/** A generic humanoid robot. `wake` lights its eyes and chest; `wave` raises its right arm. */
export const Robot3D: React.FC<Anim & { wake?: number; wave?: number }> = ({ frame, wake = 1, wave = 0 }) => {
  const breathe = Math.sin(frame * 0.07) * 0.02;
  const armSwing = -0.3 - 1.9 * wave + Math.sin(frame * 0.18) * 0.25 * wave;
  return (
    <group position={[0, breathe, 0]}>
      <ContactShadow r={1.3} />
      {/* legs */}
      {[-1, 1].map((s) => (
        <Limb key={s} from={[s * 0.32, 2.35, 0]} len={1.15} r={0.17}>
          <Limb from={[0, 0, 0]} len={1.05} r={0.15}>
            <mesh position={[0, -0.05, 0.12]}>
              <boxGeometry args={[0.34, 0.14, 0.56]} />
              {metal("#3a4a64")}
            </mesh>
          </Limb>
        </Limb>
      ))}
      {/* pelvis & torso */}
      <mesh position={[0, 2.5, 0]}>
        <boxGeometry args={[0.95, 0.35, 0.5]} />
        {metal("#3a4a64")}
      </mesh>
      <mesh position={[0, 3.35, 0]} scale={[1, 1.15, 0.65]}>
        <sphereGeometry args={[0.72, 32, 24]} />
        <meshStandardMaterial color="#dfe5ee" metalness={0.5} roughness={0.28} />
      </mesh>
      {/* chest battery gauge */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 3.05 + i * 0.16, 0.47]}>
          <boxGeometry args={[0.42, 0.1, 0.04]} />
          {i < Math.ceil(wake * 4) ? glowMat(C.up, 1.6) : metal("#24375a")}
        </mesh>
      ))}
      {/* arms */}
      <Limb from={[-0.8, 3.85, 0]} len={0.95} r={0.13} rot={[0, 0, -0.18]}>
        <Limb from={[0, 0, 0]} len={0.9} r={0.12} rot={[0.3, 0, 0]} />
      </Limb>
      <Limb from={[0.8, 3.85, 0]} len={0.95} r={0.13} rot={[0, 0, -armSwing * 0.6]}>
        <Limb from={[0, 0, 0]} len={0.9} r={0.12} rot={[0, 0, -0.5 * wave]} />
      </Limb>
      {/* head */}
      <mesh position={[0, 4.15, 0]}>
        <cylinderGeometry args={[0.12, 0.14, 0.25, 16]} />
        {metal("#3a4a64")}
      </mesh>
      <group position={[0, 4.62, 0]}>
        <mesh scale={[1, 1.1, 1]}>
          <sphereGeometry args={[0.42, 32, 24]} />
          <meshStandardMaterial color="#dfe5ee" metalness={0.5} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.02, 0.2]} scale={[1, 0.45, 0.6]}>
          <sphereGeometry args={[0.36, 32, 16]} />
          <meshStandardMaterial color="#0d1a2e" metalness={0.9} roughness={0.1} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.12, 0.03, 0.41]}>
            <sphereGeometry args={[0.045, 12, 8]} />
            {glowMat(C.neutral, 3 * wake)}
          </mesh>
        ))}
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ globe with satellites
const fib = (n: number, r: number) => {
  const pts: [number, number, number][] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    pts.push([Math.cos(g * i) * rad * r, y * r, Math.sin(g * i) * rad * r]);
  }
  return pts;
};

/** A planet with a glowing atmosphere, a dotted lattice and `sats` satellites on tilted orbits. */
export const Globe3D: React.FC<Anim & { sats?: number; r?: number }> = ({ frame, sats = 60, r = 3 }) => {
  const dots = useMemo(() => fib(900, r * 1.005), [r]);
  const orbits = useMemo(() => {
    const g = rng(4);
    return Array.from({ length: 400 }, () => ({ tilt: g() * Math.PI, phase: g() * Math.PI * 2, rr: r * (1.18 + g() * 0.35), speed: 0.004 + g() * 0.004 }));
  }, [r]);
  const dotGeo = useMemo(() => new THREE.SphereGeometry(0.025 * r, 6, 4), [r]);
  const satGeo = useMemo(() => new THREE.BoxGeometry(0.022 * r, 0.022 * r, 0.022 * r), [r]);
  return (
    <group rotation={[0.35, frame * 0.004, 0]}>
      <mesh>
        <sphereGeometry args={[r, 64, 48]} />
        <meshStandardMaterial color="#0d2a52" metalness={0.2} roughness={0.7} emissive="#06162e" />
      </mesh>
      <mesh scale={1.06}>
        <sphereGeometry args={[r, 48, 32]} />
        <meshBasicMaterial color={C.neutral} transparent opacity={0.12} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      {dots.map((p, i) => (
        <mesh key={i} position={p} geometry={dotGeo}>
          <meshBasicMaterial color="#5aa9ff" transparent opacity={0.55} />
        </mesh>
      ))}
      {orbits.slice(0, Math.min(400, Math.round(sats))).map((o, i) => {
        const a = o.phase + frame * o.speed;
        return (
          <group key={i} rotation={[o.tilt, 0, 0]}>
            <mesh position={[Math.cos(a) * o.rr, 0, Math.sin(a) * o.rr]} geometry={satGeo}>
              {glowMat(C.accent, 2)}
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ company orbs and columns
/** A glowing orb standing for a company or a sum of money. */
export const Orb: React.FC<{ r: number; color: string; position?: [number, number, number]; opacity?: number; frame: number }> = ({ r, color, position = [0, 0, 0], opacity = 1, frame }) => (
  <group position={position}>
    <mesh>
      <sphereGeometry args={[r, 64, 48]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} metalness={0.3} roughness={0.15} transparent opacity={0.92 * opacity} />
    </mesh>
    <mesh rotation={[Math.PI / 2 + 0.3, frame * 0.01, 0]}>
      <torusGeometry args={[r * 1.35, r * 0.015, 8, 96]} />
      {glowMat(color, 1.5)}
    </mesh>
    <mesh scale={1.12}>
      <sphereGeometry args={[r, 32, 24]} />
      <meshBasicMaterial color={color} transparent opacity={0.1 * opacity} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  </group>
);

/** A data column: grows from 0 to `h`, with a glowing cap. */
export const Column: React.FC<{ h: number; color: string; x: number; w?: number; grow: number }> = ({ h, color, x, w = 1.2, grow }) => {
  const hh = Math.max(0.001, h * grow);
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, hh / 2, 0]}>
        <boxGeometry args={[w, hh, w]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.25} emissive={color} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, hh + 0.03, 0]}>
        <boxGeometry args={[w * 1.02, 0.06, w * 1.02]} />
        {glowMat(color, 2.5)}
      </mesh>
    </group>
  );
};

/** Particles bursting outward from a point (for the moment two orbs fuse). */
export const Burst: React.FC<{ k: number; color: string; n?: number; r?: number }> = ({ k, color, n = 80, r = 6 }) => {
  const parts = useMemo(() => {
    const g = rng(21);
    return Array.from({ length: n }, () => {
      const th = g() * Math.PI * 2, ph = Math.acos(2 * g() - 1);
      return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th), 0.4 + g() * 0.6] as const;
    });
  }, [n]);
  if (k <= 0 || k >= 1) return null;
  return (
    <group>
      {parts.map(([x, y, z, s], i) => (
        <mesh key={i} position={[x * r * k * s, y * r * k * s, z * r * k * s]}>
          <sphereGeometry args={[0.06, 6, 4]} />
          <meshBasicMaterial color={color} transparent opacity={1 - k} />
        </mesh>
      ))}
    </group>
  );
};

export { seg };
