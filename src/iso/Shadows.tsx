import { memo, useMemo } from 'react';
import { ClipPath, Defs, G, Polygon } from 'react-native-svg';

import { diamond, P, pts } from './Solid';
import { project } from './grid';
import type { IsoMap, Kind } from './map';

type Quad = [number, number][];

/**
 * One light, from the top left, so every standing thing throws a soft
 * shadow towards the bottom right (along +c). A shadow is a flat shape on
 * the ground, in tile coordinates.
 */
function cast(box: { c0: number; c1: number; r0: number; r1: number }, length: number): Quad {
  return [
    [box.c1, box.r0],
    [box.c1 + length, box.r0 + length * 0.12],
    [box.c1 + length, box.r1 + length * 0.12],
    [box.c1, box.r1],
    [box.c0, box.r1],
    [box.c0, box.r0],
  ];
}

const blob = (c: number, r: number, rc: number, rr: number): Quad =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return [c + Math.cos(a) * rc, r + Math.sin(a) * rr] as [number, number];
  });

/** How tall (in tiles of shadow) each thing is, and what shape it casts. */
const SHAPES: Partial<Record<Kind, (c: number, r: number) => Quad>> = {
  hedge: (c, r) => cast({ c0: c - 0.5, c1: c + 0.5, r0: r - 0.5, r1: r + 0.5 }, 0.9),
  tree: (c, r) => blob(c + 0.95, r + 0.1, 0.75, 0.45),
  palm: (c, r) => blob(c + 0.95, r + 0.1, 0.8, 0.4),
  cypress: (c, r) => cast({ c0: c - 0.3, c1: c + 0.3, r0: r - 0.2, r1: r + 0.2 }, 1.7),
  shed: (c, r) => cast({ c0: c - 0.36, c1: c + 0.36, r0: r - 0.36, r1: r + 0.36 }, 1.7),
  sign: (c, r) => cast({ c0: c - 0.3, c1: c + 0.3, r0: r - 0.3, r1: r + 0.3 }, 0.9),
  board: (c, r) => cast({ c0: c - 0.5, c1: c + 0.5, r0: r - 0.05, r1: r + 0.05 }, 1.0),
  spire: (c, r) => cast({ c0: c - 0.4, c1: c + 0.4, r0: r - 0.35, r1: r + 0.35 }, 2.4),
  rock: (c, r) => cast({ c0: c - 0.4, c1: c + 0.3, r0: r - 0.3, r1: r + 0.3 }, 0.6),
  bed: (c, r) => cast({ c0: c - 0.5, c1: c + 0.5, r0: r - 0.5, r1: r + 0.5 }, 0.2),
};

/**
 * The shadows on an open island, clipped to the island so none falls into the
 * sea. Drawn over the ground and under everything that stands on it.
 */
export const Shadows = memo(function Shadows({
  map,
  id,
  colour,
  opacity,
}: {
  map: IsoMap;
  id: string;
  colour: string;
  opacity: number;
}) {
  const { shapes, clip } = useMemo(() => {
    const out: string[] = [];
    const house = map.tiles.filter((t) => t.kind === 'house');
    if (house.length) {
      const c0 = Math.min(...house.map((t) => t.c)) - 0.5;
      const c1 = Math.max(...house.map((t) => t.c)) + 0.5;
      const r0 = Math.min(...house.map((t) => t.r)) - 0.5;
      const r1 = Math.max(...house.map((t) => t.r)) + 0.5;
      out.push(pts(...cast({ c0, c1, r0, r1 }, 1.9).map(([c, r]) => P(c, r, house[0].h))));
    }
    for (const t of map.tiles) {
      const f = SHAPES[t.kind];
      if (f) out.push(pts(...f(t.c, t.r).map(([c, r]) => P(c, r, t.h))));
    }
    const tops = map.tiles.map((t) => pts(...diamond(project(t.c, t.r, t.h))));
    return { shapes: out, clip: tops };
  }, [map]);
  return (
    <G>
      <Defs>
        <ClipPath id={id}>
          {clip.map((p, i) => (
            <Polygon key={i} points={p} />
          ))}
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        {shapes.map((p, i) => (
          <Polygon key={i} points={p} fill={colour} opacity={opacity} />
        ))}
      </G>
    </G>
  );
});
