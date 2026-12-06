import { memo } from 'react';
import { G, Polygon } from 'react-native-svg';

import { LEVEL_H, TILE_H, TILE_W, project, type Point } from './grid';
import { type Faces } from './palette';

/** A point in tile space (c and r may be fractions; h is in levels) as screen pixels. */
export const P = (c: number, r: number, h = 0) => project(c, r, h);

export const pts = (...ps: Point[]) =>
  ps.map((p) => `${Math.round(p.x * 100) / 100},${Math.round(p.y * 100) / 100}`).join(' ');

/** The points of a tile's top diamond centred on `m`, scaled by `k` (1 is the whole tile). */
export const diamond = (m: Point, k = 1): Point[] => [
  { x: m.x, y: m.y - (TILE_H / 2) * k },
  { x: m.x + (TILE_W / 2) * k, y: m.y },
  { x: m.x, y: m.y + (TILE_H / 2) * k },
  { x: m.x - (TILE_W / 2) * k, y: m.y },
];

/**
 * Flat colour with no outline: faces are drawn with a stroke of their own
 * colour so neighbouring shapes meet without hairline seams.
 */
export const flat = (fill: string, w = 0.9) => ({
  fill,
  stroke: fill,
  strokeWidth: w,
  strokeLinejoin: 'round' as const,
});

/**
 * A box over a block of tiles: it covers tiles c0 … c0+w-1 and r0 … r0+d-1,
 * standing from level `from` up to level `to`. Fractions are fine.
 */
export const Box = memo(function Box({
  c0,
  r0,
  w = 1,
  d = 1,
  from,
  to,
  faces,
  opacity,
}: {
  c0: number;
  r0: number;
  w?: number;
  d?: number;
  from: number;
  to: number;
  faces: Faces;
  opacity?: number;
}) {
  const cW = c0 - 0.5;
  const cE = c0 + w - 0.5;
  const rN = r0 - 0.5;
  const rS = r0 + d - 0.5;
  return (
    <G opacity={opacity}>
      {/* the left face looks towards +r, the right face towards +c */}
      <Polygon
        points={pts(P(cW, rS, to), P(cE, rS, to), P(cE, rS, from), P(cW, rS, from))}
        {...flat(faces.left)}
      />
      <Polygon
        points={pts(P(cE, rS, to), P(cE, rN, to), P(cE, rN, from), P(cE, rS, from))}
        {...flat(faces.right)}
      />
      <Polygon
        points={pts(P(cW, rN, to), P(cE, rN, to), P(cE, rS, to), P(cW, rS, to))}
        {...flat(faces.top)}
      />
    </G>
  );
});

/**
 * One tile: its top face and the sides that show. Tops and sides are flat
 * colour with no outline, so a field of them reads as one surface.
 */
export const TileSolid = memo(function TileSolid({
  c,
  r,
  h,
  faces,
  dropLeft,
  dropRight,
  leftFill,
  rightFill,
}: {
  c: number;
  r: number;
  h: number;
  faces: Faces;
  /** How many levels the left and right sides show (0 if a neighbour hides them). */
  dropLeft: number;
  dropRight: number;
  /** Colours for the sides, if not the faces' own (the edge of the stepwell, say). */
  leftFill?: string;
  rightFill?: string;
}) {
  const t = project(c, r, h);
  const [top, right, bottom, left] = diamond(t);
  const down = (p: Point, n: number) => ({ x: p.x, y: p.y + n * LEVEL_H });
  return (
    <G>
      {dropLeft > 0 && (
        <Polygon
          points={pts(left, bottom, down(bottom, dropLeft), down(left, dropLeft))}
          {...flat(leftFill ?? faces.left)}
        />
      )}
      {dropRight > 0 && (
        <Polygon
          points={pts(bottom, right, down(right, dropRight), down(bottom, dropRight))}
          {...flat(rightFill ?? faces.right)}
        />
      )}
      <Polygon points={pts(top, right, bottom, left)} {...flat(faces.top, 1.6)} />
    </G>
  );
});
