import { memo, useMemo } from 'react';
import { G, Polygon } from 'react-native-svg';

import { rand } from '@/art/motion';

import { LEVEL_H, TILE_H, TILE_W, project } from './grid';
import type { IsoMap } from './map';
import { MATERIAL, shade } from './palette';

/** How the rock under an island is shaped, in pixels. */
export type RockShape = { depth: number; jag: number };

type Pt = readonly [number, number];

/** The island's lower edge, x by x: the lowest edge of any tile. */
function lowerEdge(map: IsoMap, rim: number): Pt[] {
  const lowest = new Map<number, number>();
  const STEP = 6;
  for (const t of map.tiles) {
    const m = project(t.c, t.r, t.h);
    for (let dx = -TILE_W / 2; dx <= TILE_W / 2; dx += STEP) {
      const x = Math.round((m.x + dx) / STEP) * STEP;
      const lower = m.y + TILE_H / 2 - (Math.abs(dx) / (TILE_W / 2)) * (TILE_H / 2);
      // The side faces go down to a little below ground.
      const y = lower + (t.h + rim) * LEVEL_H;
      lowest.set(x, Math.max(lowest.get(x) ?? -Infinity, y));
    }
  }
  return [...lowest.keys()].sort((a, b) => a - b).map((x) => [x, lowest.get(x)!] as const);
}

const fmt = (ps: readonly Pt[]) => ps.map((p) => `${p[0]},${p[1]}`).join(' ');

/**
 * The rock the island floats on, as the references have it: first a tall wall
 * of wide facets cut on slants, then a second tier that draws in, then a
 * sharp point. Neighbouring facets share their corners, so nothing shows
 * between them.
 */
export function rockFacets(
  map: IsoMap,
  { depth, jag }: RockShape,
  rim = 0.5,
  cliff: { left: string; right: string } = MATERIAL.cliff
) {
  const out: { points: string; fill: string }[] = [];
  const top = lowerEdge(map, rim);
  if (top.length < 2) return out;
  const left = top[0][0];
  const right = top[top.length - 1][0];
  const width = right - left;
  const yAt = (x: number) => {
    let best = top[0];
    for (const p of top) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
    return best[1];
  };
  const tipX = left + width * (0.47 + 0.08 * (rand(3, 5) - 0.5));
  // Breakpoints along the island's lower edge, wide and uneven.
  const n = Math.max(5, Math.round(width / 58));
  const xs: number[] = [left];
  for (let i = 1; i < n; i++)
    xs.push(left + (width * i) / n + (rand(i, 21) - 0.5) * (width / n) * 0.55);
  xs.push(right);
  // Snap to the samples of the edge so neighbouring facets meet exactly.
  for (let i = 1; i < xs.length - 1; i++) xs[i] = Math.round(xs[i] / 6) * 6;
  xs.sort((p, q) => p - q);
  const wall = depth * 0.5;
  // Tier one: the wall. Its foot is uneven and slants a little.
  const foot: Pt[] = xs.map(
    (x, i) =>
      [x + (rand(i, 51) - 0.5) * 10 * jag, yAt(x) + wall * (0.78 + 0.5 * rand(i, 33))] as const
  );
  // Tier two: draws in towards the tip.
  const mid: Pt[] = xs.map((x, i) => {
    const pull = 0.5 + 0.25 * rand(i, 61);
    return [tipX + (x - tipX) * pull, foot[i][1] + depth * (0.22 + 0.2 * rand(i, 71))] as const;
  });
  const tip: Pt = [tipX, Math.max(...mid.map((m) => m[1])) + depth * 0.42];
  // Start the wall well up under the rim, which is drawn over it, so no sea shows between.
  const edge = (a: number, b: number) =>
    top.filter((p) => p[0] >= a && p[0] <= b).map((p) => [p[0], p[1] - 16] as const);
  for (let i = 0; i < xs.length - 1; i++) {
    const side = (xs[i] + xs[i + 1]) / 2 <= tipX ? cliff.left : cliff.right;
    const k = 0.93 + 0.14 * rand(i, 41);
    out.push({
      points: fmt([...edge(xs[i], xs[i + 1]), foot[i + 1], foot[i]]),
      fill: shade(side, k),
    });
    out.push({
      points: fmt([foot[i], foot[i + 1], mid[i + 1], mid[i]]),
      fill: shade(side, k * 0.9),
    });
    out.push({
      points: fmt([mid[i], mid[i + 1], tip]),
      fill: shade(side, k * (i % 2 ? 0.8 : 0.96)),
    });
  }
  return out;
}

export const Rock = memo(function Rock({
  map,
  depth = 190,
  jag = 0.45,
  rim = 0.5,
  cliff = MATERIAL.cliff,
}: {
  map: IsoMap;
  depth?: number;
  jag?: number;
  /** How many levels of the tiles' own sides show above the rock. */
  rim?: number;
  /** The cliff's two shades, left and right of the middle. */
  cliff?: { left: string; right: string };
}) {
  const facets = useMemo(
    () => rockFacets(map, { depth, jag }, rim, cliff),
    [map, depth, jag, rim, cliff]
  );
  return (
    <G>
      {facets.map((f, i) => (
        <Polygon
          key={i}
          points={f.points}
          fill={f.fill}
          stroke={f.fill}
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
      ))}
    </G>
  );
});
