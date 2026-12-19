import { useMemo } from "react";
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, MultiPoint } from "geojson";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import type { SceneOf } from "../schema";
import { useCueFrames } from "../components/SceneContext";
import { anchor, centreLongitude, countries, getCountry, mainland } from "../lib/geo";
import { C, body, toneColor } from "../theme";
import { SourceNote, Title } from "./common";

const W = 1640;

/** Smallest view: ~25° across, so tiny countries (Singapore) still show their surroundings. */
const MAX_SCALE_PER_WIDTH = 2.2;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const MapScene: React.FC<{ scene: SceneOf<"map"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { title, view, highlights, routes, source } = scene.props;
  // Countries light up and routes draw as the narration names them (even stagger otherwise).
  const starts = useCueFrames([...highlights.map((h) => h.country), ...routes.map((r) => `${r.from} ${r.to}`)], { share: 0.6, lead: 10, ordered: false, latest: 0.6 });
  const H = title ? 600 : 720;

  const geo = useMemo(() => {
    const hl = highlights.map((h) => ({ ...h, c: getCountry(h.country) }));
    const rt = routes.map((r) => ({ ...r, a: anchor(getCountry(r.from)), b: anchor(getCountry(r.to)) }));

    const keyPoints = [...hl.map((h) => anchor(h.c)), ...rt.flatMap((r) => [r.a, r.b, geoInterpolate(r.a, r.b)(0.5)])];
    const projection = geoNaturalEarth1().rotate([-centreLongitude(keyPoints), 0]);
    if (view === "world") {
      projection.fitExtent([[10, 10], [W - 10, H - 10]], { type: "Sphere" });
    } else {
      const ends: Feature<MultiPoint> = { type: "Feature", properties: {}, geometry: { type: "MultiPoint", coordinates: rt.flatMap((r) => [r.a, r.b]) } };
      projection.fitExtent([[90, 70], [W - 90, H - 50]], { type: "FeatureCollection", features: [...hl.map((h) => mainland(h.c)), ...(rt.length ? [ends] : [])] });
      const maxScale = MAX_SCALE_PER_WIDTH * W;
      if (projection.scale() > maxScale) {
        // Zoom out around the same centre.
        const centre = projection.invert!([W / 2, H / 2])!;
        projection.scale(maxScale);
        const [x, y] = projection(centre)!;
        const [tx, ty] = projection.translate();
        projection.translate([tx + W / 2 - x, ty + H / 2 - y]);
      }
    }
    const path = geoPath(projection);

    const base = countries().map((c) => path(c) ?? "");
    const graticule = path(geoGraticule10()) ?? "";
    const sphere = path({ type: "Sphere" }) ?? "";
    const hlPaths = hl.map((h) => {
      const [[x0, y0], [x1, y1]] = path.bounds(h.c);
      // Too small to see when filled (Singapore, Taiwan at world scale): add a marker ring.
      const tiny = x1 - x0 < 16 && y1 - y0 < 16;
      const at = projection(anchor(h.c));
      // Label sits just above the country (or its marker) instead of covering it.
      const [[, mTop], [, mBottom]] = path.bounds(mainland(h.c));
      const top = tiny && at ? at[1] - 22 : mTop;
      const bottom = tiny && at ? at[1] + 22 : mBottom;
      return { d: path(h.c) ?? "", tone: h.tone, label: h.label, at, labelAt: null as [number, number] | null, tiny, top, bottom };
    });
    // Highlight labels sit just above their country; if that hits an earlier label
    // (neighbours like the UK and Germany), try below it, then further out, then sideways.
    const placed: Box[] = [];
    for (const h of hlPaths) {
      if (!h.label || !h.at) continue;
      const x = h.at[0];
      const w = labelWidth(h.label);
      const above = Math.max(34, h.top - 34);
      const below = Math.min(H - 34, h.bottom + 34);
      const candidates: [number, number][] = [
        [x, above], [x, below], [x, Math.max(34, above - 64)], [x, Math.min(H - 34, below + 64)],
        [x - w / 2 - 20, above], [x + w / 2 + 20, above], [x - w / 2 - 20, below], [x + w / 2 + 20, below],
      ];
      const pick = candidates.find(([cx, cy]) => !placed.some((o) => overlaps(o, box(cx, cy, h.label!)))) ?? candidates[0];
      h.labelAt = pick;
      placed.push(box(pick[0], pick[1], h.label));
    }

    // Great-circle arcs, sampled; split where the projection wraps around the map edge.
    const rtPaths = rt.map((r) => {
      const ip = geoInterpolate(r.a, r.b);
      const pts = Array.from({ length: 81 }, (_, i) => projection(ip(i / 80))).filter((p): p is [number, number] => !!p);
      const segs: [number, number][][] = [[]];
      pts.forEach((p, i) => {
        if (i && Math.abs(p[0] - pts[i - 1][0]) > W / 2) segs.push([]);
        segs[segs.length - 1].push(p);
      });
      return { ...r, pts, segs };
    });
    // Route labels: try points along the arc, take the first that doesn't hit another label.
    const rtLabels = rtPaths.map((r) => {
      if (!r.label) return null;
      for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const p = r.pts[Math.round(f * (r.pts.length - 1))];
        const b = box(p[0], p[1] - 40, r.label);
        if (!placed.some((o) => overlaps(o, b))) { placed.push(b); return [p[0], p[1] - 40] as [number, number]; }
      }
      const p = r.pts[Math.round(0.5 * (r.pts.length - 1))];
      return [p[0], p[1] - 40] as [number, number];
    });
    return { base, graticule, sphere, hlPaths, rtPaths, rtLabels };
  }, [highlights, routes, view, H]);

  const mapIn = interpolate(frame, [0, 15], [0, 1], clamp);

  return (
    <>
      {title ? <Title>{title}</Title> : null}
      <svg width={W} height={H} style={{ overflow: "hidden", borderRadius: 18, opacity: mapIn }}>
        <path d={geo.sphere} fill="#0f1830" />
        <path d={geo.graticule} fill="none" stroke={C.line} strokeWidth={0.6} opacity={0.5} />
        {geo.base.map((d, i) => (
          <path key={i} d={d} fill="#1e2840" stroke="#33405e" strokeWidth={0.7} />
        ))}
        {geo.hlPaths.map((h, i) => {
          const start = starts[i];
          const t = interpolate(frame, [start, start + 15], [0, 1], clamp);
          const pulse = 1 + 0.25 * Math.sin((frame / 30) * Math.PI * 2);
          // One ripple from the country's anchor when it lights up.
          const ripple = interpolate(frame, [start, start + 30], [0, 1], clamp);
          // Brief bright flash on reveal, settling to the normal fill.
          const flash = interpolate(frame, [start, start + 8, start + 22], [0, 1, 0.85], clamp);
          return (
            <g key={i}>
              <path d={h.d} fill={toneColor(h.tone)} fillOpacity={flash} stroke={toneColor(h.tone)} strokeWidth={1.5 + 3 * (1 - ripple) * t} strokeOpacity={t} />
              {h.at && ripple > 0 && ripple < 1 ? (
                <circle cx={h.at[0]} cy={h.at[1]} r={20 + 90 * ripple} fill="none" stroke={toneColor(h.tone)} strokeWidth={4} opacity={(1 - ripple) * 0.9} />
              ) : null}
              {h.tiny && h.at ? (
                <circle cx={h.at[0]} cy={h.at[1]} r={16 * pulse * t} fill={toneColor(h.tone)} fillOpacity={0.35} stroke={toneColor(h.tone)} strokeWidth={4} opacity={t} />
              ) : null}
            </g>
          );
        })}
        {geo.rtPaths.map((r, i) => {
          const start = starts[geo.hlPaths.length + i];
          const t = interpolate(frame, [start, start + 40], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });
          const upto = Math.max(1, Math.round(t * (r.pts.length - 1)));
          let left = upto;
          const color = toneColor(r.tone);
          const head = r.pts[upto];
          return (
            <g key={i}>
              {r.segs.map((seg, k) => {
                const take = seg.slice(0, Math.max(0, Math.min(seg.length, left + 1)));
                left -= seg.length;
                return take.length > 1 ? (
                  <polyline key={k} points={take.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
                ) : null;
              })}
              {t > 0 ? <circle cx={r.pts[0][0]} cy={r.pts[0][1]} r={9} fill={C.text} /> : null}
              {t > 0 ? <circle cx={head[0]} cy={head[1]} r={12} fill={color} stroke={C.bg} strokeWidth={3} /> : null}
              {r.label && geo.rtLabels[i] && t >= 1 ? <Label x={geo.rtLabels[i]![0]} y={geo.rtLabels[i]![1]} text={r.label} color={color} pop={interpolate(frame, [start + 40, start + 50], [0, 1], clamp)} /> : null}
            </g>
          );
        })}
        {geo.hlPaths.map((h, i) => {
          const at = starts[i] + 10;
          return h.label && h.labelAt && frame >= at ? (
            <Label key={i} x={h.labelAt[0]} y={h.labelAt[1]} text={h.label} color={toneColor(h.tone)} pop={interpolate(frame, [at, at + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) })} />
          ) : null;
        })}
      </svg>
      <SourceNote>{source ? `${source} · map data: Natural Earth` : "Natural Earth (map data)"}</SourceNote>
    </>
  );
};

const labelWidth = (text: string) => text.length * 17 + 36;
type Box = { x0: number; y0: number; x1: number; y1: number };
const box = (x: number, y: number, text: string): Box => {
  const w = labelWidth(text);
  return { x0: x - w / 2 - 6, x1: x + w / 2 + 6, y0: y - 32, y1: y + 32 };
};
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const Label: React.FC<{ x: number; y: number; text: string; color: string; pop?: number }> = ({ x, y, text, color, pop = 1 }) => {
  const w = labelWidth(text);
  const cx = Math.min(Math.max(x, w / 2 + 8), W - w / 2 - 8);
  return (
    <g opacity={Math.min(1, pop)} transform={`translate(${cx} ${y}) scale(${0.6 + 0.4 * pop}) translate(${-cx} ${-y})`}>
      <rect x={cx - w / 2} y={y - 26} width={w} height={52} rx={12} fill={C.bg} stroke={color} strokeWidth={3} />
      <text x={cx} y={y + 10} textAnchor="middle" fill={C.text} fontFamily={body} fontWeight={800} fontSize={30}>
        {text}
      </text>
    </g>
  );
};
