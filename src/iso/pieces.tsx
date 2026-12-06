// The island's scenery, drawn with SVG shapes in tile space (see grid.ts).
// Each piece is placed by the tile it stands on and the level that tile is at.
// Placeholder art after the reference pictures, tuned in the asset studio
// (/studio, group "Island").

import { memo } from 'react';
import { Circle, Ellipse, G, Path, Polygon } from 'react-native-svg';

import { project } from './grid';
import { DOORGLOW, MATERIAL, OUTLINE, WINDOW, mix, shade, solid } from './palette';
import { Box, P } from './Solid';

const pts = (...ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${p.y}`).join(' ');
const num = (n: number) => Math.round(n * 100) / 100;

export const ROOFS = {
  terracotta: '#e4846c',
  clay: '#c9795f',
  slate: '#7d8fa3',
  moss: '#7d9c70',
} as const;
export type RoofName = keyof typeof ROOFS;

/** A wall plane: fixed r (the left faces, spanning c) or fixed c (the right faces, spanning r). */
export type Plane = { axis: 'r' | 'c'; at: number };
const onPlane = (pl: Plane, along: number, level: number) =>
  pl.axis === 'r' ? P(along, pl.at, level) : P(pl.at, along, level);

/** An arched doorway or window on a wall: `centre` along the wall, from `from` level up to its spring, round at the top. */
export function Arch({
  plane,
  centre,
  width,
  from,
  spring,
  fill,
  stroke = OUTLINE,
  opacity,
}: {
  plane: Plane;
  centre: number;
  width: number;
  from: number;
  spring: number;
  fill: string;
  stroke?: string;
  opacity?: number;
}) {
  const w = width / 2;
  const q = (a: number, l: number) => {
    const p = onPlane(plane, a, l);
    return `${num(p.x)} ${num(p.y)}`;
  };
  const apex = spring + width * 0.62;
  const d =
    `M ${q(centre - w, from)} L ${q(centre + w, from)} L ${q(centre + w, spring)} ` +
    `C ${q(centre + w, spring + width * 0.4)} ${q(centre + w * 0.5, apex)} ${q(centre, apex)} ` +
    `C ${q(centre - w * 0.5, apex)} ${q(centre - w, spring + width * 0.4)} ${q(centre - w, spring)} Z`;
  return <Path d={d} fill={fill} stroke={stroke} strokeWidth={0.6} opacity={opacity} />;
}

/** A tall thin slot of light in a wall. */
export function Slit({
  plane,
  at,
  from,
  to,
  glow = 1,
}: {
  plane: Plane;
  at: number;
  from: number;
  to: number;
  glow?: number;
}) {
  return (
    <Polygon
      points={pts(
        onPlane(plane, at - 0.07, from),
        onPlane(plane, at + 0.07, from),
        onPlane(plane, at + 0.07, to),
        onPlane(plane, at - 0.07, to)
      )}
      fill={mix('#d98a62', '#ffe2a8', glow)}
    />
  );
}

/** A square carved into a wall. */
export function Inset({
  plane,
  from,
  to,
  low,
  high,
  fill,
  opacity = 1,
}: {
  plane: Plane;
  from: number;
  to: number;
  low: number;
  high: number;
  fill: string;
  opacity?: number;
}) {
  return (
    <Polygon
      points={pts(
        onPlane(plane, from, low),
        onPlane(plane, to, low),
        onPlane(plane, to, high),
        onPlane(plane, from, high)
      )}
      fill={fill}
      opacity={opacity}
    />
  );
}

/** A ring on a wall, like the carved medallions in the drawings. */
export function Medallion({
  plane,
  at,
  level,
  radius = 0.2,
  fill,
  stroke,
}: {
  plane: Plane;
  at: number;
  level: number;
  radius?: number;
  fill: string;
  stroke: string;
}) {
  const ring = (k: number) =>
    pts(
      ...Array.from({ length: 20 }, (_, i) =>
        onPlane(
          plane,
          at + Math.cos((i / 20) * Math.PI * 2) * radius * k,
          level + Math.sin((i / 20) * Math.PI * 2) * radius * k * 1.18
        )
      )
    );
  return (
    <G>
      <Polygon points={ring(1)} fill={fill} stroke={stroke} strokeWidth={1.1} />
      <Polygon points={ring(0.55)} fill="none" stroke={stroke} strokeWidth={0.9} opacity={0.75} />
    </G>
  );
}

/** Thin courses of stone across a wall, so a big face isn't one flat colour. */
function Courses({
  plane,
  from,
  to,
  levels,
  colour,
}: {
  plane: Plane;
  from: number;
  to: number;
  levels: number[];
  colour: string;
}) {
  return (
    <G>
      {levels.map((l) => {
        const a = onPlane(plane, from, l);
        const b = onPlane(plane, to, l);
        return (
          <Path
            key={l}
            d={`M ${num(a.x)} ${num(a.y)} L ${num(b.x)} ${num(b.y)}`}
            stroke={colour}
            strokeOpacity={0.22}
            strokeWidth={0.9}
          />
        );
      })}
    </G>
  );
}

/**
 * The house: cream stone walls on a low plinth, with carved panels and
 * medallions, a deep terracotta roof with a thick eave and a ridge cap, and
 * ONE framed, arched, glowing door, on the front left wall or the right wall.
 * It is the same house on both islands: the arrival island's door is on the
 * left, the garden's on the right.
 */
export const House = memo(function House({
  c0,
  r0,
  w,
  d,
  door = 'left',
  doorAt,
  walls = 3.3,
  rise = 2.1,
  roof = 'terracotta',
  glow = 0.5,
}: {
  c0: number;
  r0: number;
  w: number;
  d: number;
  /** Which wall the one door is on: the front left wall (along c) or the right wall (along r). */
  door?: 'left' | 'right';
  /** Where along that wall the door's middle is: a column for the left wall, a row for the right. */
  doorAt: number;
  /** Wall height in levels. */
  walls?: number;
  /** How far the roof rises above the walls. */
  rise?: number;
  roof?: RoofName;
  /** 0 … 1: how brightly the doorways glow. */
  glow?: number;
}) {
  const cW = c0 - 0.5;
  const cE = c0 + w - 0.5;
  const rN = r0 - 0.5;
  const rS = r0 + d - 0.5;
  const rM = (rN + rS) / 2;
  const ridge = walls + rise;
  const wall = MATERIAL.wall;
  const tile = solid(ROOFS[roof]);
  const base = solid(mix(wall.top, '#9a7a62', 0.35));
  const left: Plane = { axis: 'r', at: rS };
  const right: Plane = { axis: 'c', at: cE };
  const lit = mix('#f0a050', DOORGLOW, glow);
  const deep = mix(lit, '#b8541f', 0.5);
  const onLeft = door === 'left';
  const doorPlane = onLeft ? left : right;
  const otherPlane = onLeft ? right : left;
  const edge = shade(wall.left, 0.82);
  // The other wall's carved panels sit clear of its corners.
  const otherSpan = onLeft ? [rN, rS] : [cW, cE];
  const otherMid = (otherSpan[0] + otherSpan[1]) / 2;
  const doorSpan = onLeft ? [cW, cE] : [rN, rS];
  return (
    <G>
      {/* a low plinth the walls stand on */}
      <Box c0={c0 - 0.06} r0={r0 - 0.06} w={w + 0.12} d={d + 0.12} from={0} to={0.3} faces={base} />
      <Box c0={c0} r0={r0} w={w} d={d} from={0.3} to={walls} faces={wall} />
      {/* courses of stone */}
      <Courses plane={left} from={cW} to={cE} levels={[1.0, 1.7, 2.4]} colour={edge} />
      <Courses plane={right} from={rN} to={rS} levels={[1.0, 1.7, 2.4]} colour={edge} />
      {/* the cornice under the eaves */}
      <Box
        c0={c0 - 0.08}
        r0={r0 - 0.08}
        w={w + 0.16}
        d={d + 0.16}
        from={walls - 0.14}
        to={walls}
        faces={solid(shade(wall.top, 1.04))}
      />

      {/* the gable end, on the right, with its own thick edge */}
      <Polygon
        points={pts(P(cE, rN, walls), P(cE, rS, walls), P(cE, rM, ridge))}
        fill={wall.right}
      />
      <Polygon
        points={pts(
          P(cE, rS + 0.12, walls - 0.1),
          P(cE + 0.16, rS + 0.2, walls - 0.1),
          P(cE + 0.16, rM, ridge + 0.08),
          P(cE, rM, ridge)
        )}
        fill={tile.right}
      />
      {/* the front slope: an overhang, shingle lines, a thick eave and a ridge cap */}
      <Polygon
        points={pts(
          P(cW - 0.2, rS + 0.26, walls - 0.14),
          P(cE + 0.2, rS + 0.26, walls - 0.14),
          P(cE + 0.2, rM, ridge + 0.1),
          P(cW - 0.2, rM, ridge + 0.1)
        )}
        fill={tile.left}
        stroke={tile.left}
        strokeWidth={0.8}
        strokeLinejoin="round"
      />
      {[0.22, 0.44, 0.66, 0.84].map((u) => {
        const a = P(
          cW - 0.2,
          rS + 0.26 + (rM - rS - 0.26) * u,
          walls - 0.14 + (ridge + 0.1 - walls + 0.14) * u
        );
        const b = P(
          cE + 0.2,
          rS + 0.26 + (rM - rS - 0.26) * u,
          walls - 0.14 + (ridge + 0.1 - walls + 0.14) * u
        );
        return (
          <Path
            key={u}
            d={`M ${num(a.x)} ${num(a.y)} L ${num(b.x)} ${num(b.y)}`}
            stroke={shade(tile.left, 0.8)}
            strokeOpacity={0.45}
            strokeWidth={1}
          />
        );
      })}
      <Polygon
        points={pts(
          P(cW - 0.2, rS + 0.26, walls - 0.14),
          P(cE + 0.2, rS + 0.26, walls - 0.14),
          P(cE + 0.2, rS + 0.26, walls - 0.34),
          P(cW - 0.2, rS + 0.26, walls - 0.34)
        )}
        fill={tile.right}
      />
      <Polygon
        points={pts(
          P(cW - 0.2, rM, ridge + 0.1),
          P(cE + 0.2, rM, ridge + 0.1),
          P(cE + 0.2, rM - 0.08, ridge + 0.2),
          P(cW - 0.2, rM - 0.08, ridge + 0.2)
        )}
        fill={shade(tile.left, 1.12)}
      />

      {/* the one door: framed, arched, with a lintel ring and a doorstep */}
      <Inset
        plane={doorPlane}
        from={doorAt - 0.6}
        to={doorAt + 0.6}
        low={0.3}
        high={2.35}
        fill={shade(wall.left, 1.05)}
        opacity={0.55}
      />
      <Arch
        plane={doorPlane}
        centre={doorAt}
        width={0.98}
        from={0.3}
        spring={1.45}
        fill={shade(wall.top, 1.06)}
        stroke={edge}
      />
      <Arch
        plane={doorPlane}
        centre={doorAt}
        width={0.78}
        from={0.3}
        spring={1.4}
        fill={deep}
        stroke={edge}
      />
      <Arch
        plane={doorPlane}
        centre={doorAt + (onLeft ? -0.06 : -0.06)}
        width={0.56}
        from={0.3}
        spring={1.3}
        fill={lit}
        stroke="none"
      />
      <Medallion
        plane={doorPlane}
        at={doorAt}
        level={2.1}
        radius={0.2}
        fill={shade(wall.top, 1.04)}
        stroke={edge}
      />
      {onLeft ? (
        <>
          <Box c0={doorAt + 0.05} r0={rS + 0.5} w={0.96} d={0.34} from={0} to={0.14} faces={base} />
          <Box
            c0={doorAt + 0.05}
            r0={rS + 0.5}
            w={0.8}
            d={0.2}
            from={0.14}
            to={0.28}
            faces={solid(shade(wall.top, 0.96))}
          />
        </>
      ) : (
        <>
          <Box c0={cE + 0.5} r0={doorAt + 0.05} w={0.34} d={0.96} from={0} to={0.14} faces={base} />
          <Box
            c0={cE + 0.5}
            r0={doorAt + 0.05}
            w={0.2}
            d={0.8}
            from={0.14}
            to={0.28}
            faces={solid(shade(wall.top, 0.96))}
          />
        </>
      )}

      {/* carved panels on both walls, away from the door */}
      {[doorSpan[0] + 0.62, doorSpan[1] - 0.62]
        .filter((a) => Math.abs(a - doorAt) > 0.95)
        .map((a) => (
          <G key={a}>
            <Inset
              plane={doorPlane}
              from={a - 0.26}
              to={a + 0.26}
              low={0.75}
              high={1.45}
              fill={wall.right}
              opacity={0.4}
            />
            <Medallion
              plane={doorPlane}
              at={a}
              level={1.1}
              radius={0.16}
              fill="none"
              stroke={edge}
            />
          </G>
        ))}
      <Inset
        plane={otherPlane}
        from={otherMid - 0.55}
        to={otherMid + 0.55}
        low={0.7}
        high={2.2}
        fill={wall.right}
        opacity={0.32}
      />
      <Medallion
        plane={otherPlane}
        at={otherMid}
        level={1.55}
        radius={0.3}
        fill="none"
        stroke={edge}
      />
      <Slit
        plane={otherPlane}
        at={otherMid - (onLeft ? 0.8 : 0.8)}
        from={0.9}
        to={2.0}
        glow={glow}
      />
    </G>
  );
});

/** The pavilion (the shop): an open arcade of slim piers under a teal dome. */
export const ShedPiece = memo(function ShedPiece({ c, r, h }: { c: number; r: number; h: number }) {
  const body = MATERIAL.plinth;
  const top = h + 2.3;
  const cx = P(c, r, top + 0.2);
  const hole = shade(body.right, 0.55);
  const rr = r + 0.4;
  const cc = c + 0.4;
  return (
    <G>
      <Box
        c0={c - 0.46}
        r0={r - 0.46}
        w={0.92}
        d={0.92}
        from={h}
        to={h + 0.16}
        faces={
          shade(body.top, 0.97) === body.top
            ? body
            : {
                top: shade(body.top, 0.97),
                left: shade(body.left, 0.97),
                right: shade(body.right, 0.97),
              }
        }
      />
      <Box c0={c - 0.4} r0={r - 0.4} w={0.8} d={0.8} from={h + 0.16} to={top} faces={body} />
      <Arch
        plane={{ axis: 'r', at: rr }}
        centre={c}
        width={0.5}
        from={h + 0.16}
        spring={h + 1.15}
        fill={hole}
      />
      <Arch
        plane={{ axis: 'c', at: cc }}
        centre={r}
        width={0.5}
        from={h + 0.16}
        spring={h + 1.15}
        fill={shade(hole, 0.85)}
      />
      <Box
        c0={c - 0.5}
        r0={r - 0.5}
        w={1}
        d={1}
        from={top}
        to={top + 0.2}
        faces={solid(shade(body.top, 1.03))}
      />
      <Path
        d={`M ${cx.x - 25} ${cx.y} A 25 24 0 0 1 ${cx.x + 25} ${cx.y} Z`}
        fill={MATERIAL.dome.left}
        stroke={OUTLINE}
        strokeWidth={0.6}
      />
      <Path
        d={`M ${cx.x} ${cx.y - 24} A 25 24 0 0 1 ${cx.x + 25} ${cx.y} L ${cx.x} ${cx.y} Z`}
        fill={MATERIAL.dome.right}
      />
      <Path
        d={`M ${cx.x - 15} ${cx.y - 15} Q ${cx.x - 8} ${cx.y - 21} ${cx.x - 1} ${cx.y - 21}`}
        stroke="#d9f6ee"
        strokeOpacity={0.6}
        strokeWidth={1.6}
        fill="none"
      />
      <Circle cx={cx.x} cy={cx.y - 27} r={2.4} fill={MATERIAL.dome.top} />
    </G>
  );
});

/** A growing bed: soil and a few sprouts. */
export const BedPiece = memo(function BedPiece({
  c,
  r,
  h,
  growth = 0.5,
}: {
  c: number;
  r: number;
  h: number;
  /** 0 … 1: bare soil to full grown. */
  growth?: number;
}) {
  const t = project(c, r, h);
  const green = mix('#8eab72', '#6f9a58', growth);
  const size = 2 + growth * 6;
  return (
    <G>
      <Polygon
        points={pts(
          { x: t.x, y: t.y - 12 },
          { x: t.x + 24, y: t.y },
          { x: t.x, y: t.y + 12 },
          { x: t.x - 24, y: t.y }
        )}
        fill={MATERIAL.soil.top}
        stroke={OUTLINE}
        strokeWidth={0.6}
      />
      {[-12, 0, 12].map((dx) => (
        <G key={dx}>
          <Ellipse
            cx={t.x + dx}
            cy={t.y + 1 + (dx === 0 ? 4 : 0)}
            rx={size * 0.7}
            ry={size * 0.4}
            fill={green}
          />
          <Circle
            cx={t.x + dx}
            cy={t.y - size * 0.7 + (dx === 0 ? 4 : 0)}
            r={size * 0.5}
            fill={shade(green, 1.08)}
          />
        </G>
      ))}
    </G>
  );
});

/** The plinth (settings): a carved stone block with a ring on its front. */
export const SignPiece = memo(function SignPiece({ c, r, h }: { c: number; r: number; h: number }) {
  const f = MATERIAL.plinth;
  const front = r + 0.3;
  const ring = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return P(c + Math.cos(a) * 0.14, front, h + 0.62 + Math.sin(a) * 0.16);
  });
  return (
    <G>
      <Box c0={c - 0.3} r0={r - 0.3} w={0.6} d={0.6} from={h} to={h + 1.0} faces={f} />
      <Box c0={c - 0.36} r0={r - 0.36} w={0.72} d={0.72} from={h + 1.0} to={h + 1.14} faces={f} />
      <Polygon points={pts(...ring)} fill="none" stroke={shade(f.right, 0.8)} strokeWidth={1.4} />
    </G>
  );
});

/** The noticeboard (friends and invites), with a few slips pinned to it. */
export const BoardPiece = memo(function BoardPiece({
  c,
  r,
  h,
}: {
  c: number;
  r: number;
  h: number;
}) {
  const wood = MATERIAL.wood;
  const face = r + 0.05;
  return (
    <G>
      <Box c0={c - 0.45} r0={r - 0.05} w={0.1} d={0.1} from={h} to={h + 1.5} faces={wood} />
      <Box c0={c + 0.35} r0={r - 0.05} w={0.1} d={0.1} from={h} to={h + 1.5} faces={wood} />
      <Box
        c0={c - 0.5}
        r0={r - 0.05}
        w={1.0}
        d={0.1}
        from={h + 0.6}
        to={h + 1.55}
        faces={solid('#c9a06a')}
      />
      {[
        [-0.38, 1.0],
        [-0.04, 1.2],
        [0.26, 0.9],
      ].map(([dc, lv]) => (
        <Polygon
          key={dc}
          points={pts(
            P(c + dc, face, h + lv),
            P(c + dc + 0.2, face, h + lv),
            P(c + dc + 0.2, face, h + lv + 0.28),
            P(c + dc, face, h + lv + 0.28)
          )}
          fill="#f8f1e2"
          stroke={OUTLINE}
          strokeWidth={0.5}
        />
      ))}
    </G>
  );
});

/** A mat (or a worn stone) on the doorstep. */
export const MatPiece = memo(function MatPiece({
  c,
  r,
  h,
  colour = '#e0c79c',
}: {
  c: number;
  r: number;
  h: number;
  colour?: string;
}) {
  const t = project(c, r, h);
  return (
    <Polygon
      points={pts(
        { x: t.x, y: t.y - 9 },
        { x: t.x + 20, y: t.y },
        { x: t.x, y: t.y + 9 },
        { x: t.x - 20, y: t.y }
      )}
      fill={colour}
      stroke={OUTLINE}
      strokeWidth={0.5}
    />
  );
});

/** A stone slab set in the grass. */
export const SlabPiece = memo(function SlabPiece({ c, r, h }: { c: number; r: number; h: number }) {
  const t = project(c, r, h);
  return (
    <G>
      <Polygon
        points={pts(
          { x: t.x, y: t.y - 10 },
          { x: t.x + 22, y: t.y },
          { x: t.x, y: t.y + 10 },
          { x: t.x - 22, y: t.y }
        )}
        fill={MATERIAL.sand.top}
        stroke={shade(MATERIAL.sand.right, 0.9)}
        strokeWidth={1.2}
      />
    </G>
  );
});

/** A clipped hedge, one tile of it. */
export const HedgePiece = memo(function HedgePiece({
  c,
  r,
  h,
  high = 1.1,
}: {
  c: number;
  r: number;
  h: number;
  high?: number;
}) {
  return (
    <Box c0={c - 0.5} r0={r - 0.5} w={1} d={1} from={h} to={h + high} faces={MATERIAL.hedge} />
  );
});

/** A cypress in a low stone planter. */
export const CypressPiece = memo(function CypressPiece({
  c,
  r,
  h,
}: {
  c: number;
  r: number;
  h: number;
}) {
  const base = P(c, r, h + 0.35);
  return (
    <G>
      <Box c0={c - 0.5} r0={r - 0.3} w={1} d={0.6} from={h} to={h + 0.35} faces={MATERIAL.plinth} />
      {[
        [-9, 20, 0],
        [0, 27, -3],
        [9, 18, 1],
      ].map(([dx, ry, dy]) => (
        <G key={dx}>
          <Ellipse cx={base.x + dx} cy={base.y - ry + dy} rx={5.5} ry={ry} fill="#5a9a52" />
          <Path
            d={`M ${base.x + dx} ${base.y - ry * 2 + dy} A 5.5 ${ry} 0 0 1 ${base.x + dx} ${base.y + dy} Z`}
            fill="#447c40"
          />
        </G>
      ))}
    </G>
  );
});

/** The blossom tree: a forked trunk holding square clouds of pink. */
export const TreePiece = memo(function TreePiece({ c, r, h }: { c: number; r: number; h: number }) {
  const bloom = MATERIAL.blossom;
  const lit = solid('#f6a1b0');
  const pale = solid('#f9b6c1');
  return (
    <G>
      <Box c0={c - 0.1} r0={r - 0.1} w={0.2} d={0.2} from={h} to={h + 1.3} faces={MATERIAL.trunk} />
      <Box
        c0={c - 0.34}
        r0={r - 0.08}
        w={0.2}
        d={0.16}
        from={h + 1.2}
        to={h + 2.0}
        faces={MATERIAL.trunk}
      />
      <Box
        c0={c + 0.14}
        r0={r - 0.08}
        w={0.2}
        d={0.16}
        from={h + 1.2}
        to={h + 2.2}
        faces={MATERIAL.trunk}
      />
      <Box
        c0={c - 0.95}
        r0={r - 0.45}
        w={0.85}
        d={0.85}
        from={h + 1.7}
        to={h + 2.55}
        faces={bloom}
      />
      <Box c0={c + 0.0} r0={r - 0.65} w={0.95} d={0.95} from={h + 2.0} to={h + 3.0} faces={lit} />
      <Box c0={c - 0.55} r0={r - 0.25} w={0.9} d={0.9} from={h + 2.5} to={h + 3.4} faces={pale} />
      <Box
        c0={c + 0.4}
        r0={r - 0.2}
        w={0.55}
        d={0.55}
        from={h + 2.95}
        to={h + 3.55}
        faces={bloom}
      />
    </G>
  );
});

/** The pond as one pool over a block of tiles: a raised sand coping round still water and lilies. */
export const PondBlock = memo(function PondBlock({
  c0,
  r0,
  c1,
  r1,
  h,
}: {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  h: number;
}) {
  const cW = c0 - 0.5;
  const cE = c1 + 0.5;
  const rN = r0 - 0.5;
  const rS = r1 + 0.5;
  const q = (c: number, r: number, l = h) => P(c, r, l);
  const inset = 0.2;
  const water = mix('#4fb3b6', '#74d0c6', 0.4);
  const lilies: [number, number, number][] = [
    [0.3, 0.35, 0.2],
    [0.62, 0.62, 0.16],
    [0.74, 0.28, 0.13],
  ];
  const lotus = q(cW + (cE - cW) * 0.62 + 0.05, rN + (rS - rN) * 0.62 - 0.02);
  return (
    <G>
      {/* coping: the sand rim, a little raised */}
      <Polygon
        points={pts(q(cW, rS, h + 0.14), q(cE, rS, h + 0.14), q(cE, rS, h), q(cW, rS, h))}
        fill={MATERIAL.sand.left}
      />
      <Polygon
        points={pts(q(cE, rS, h + 0.14), q(cE, rN, h + 0.14), q(cE, rN, h), q(cE, rS, h))}
        fill={MATERIAL.sand.right}
      />
      <Polygon
        points={pts(
          q(cW, rN, h + 0.14),
          q(cE, rN, h + 0.14),
          q(cE, rS, h + 0.14),
          q(cW, rS, h + 0.14)
        )}
        fill={MATERIAL.sand.top}
        stroke={MATERIAL.sand.top}
        strokeWidth={1}
      />
      {/* the water, set in below the coping */}
      <Polygon
        points={pts(
          q(cW + inset, rN + inset, h + 0.14),
          q(cE - inset, rN + inset, h + 0.14),
          q(cE - inset, rS - inset, h + 0.14),
          q(cW + inset, rS - inset, h + 0.14)
        )}
        fill={shade(water, 0.82)}
      />
      <Polygon
        points={pts(
          q(cW + inset, rN + inset + 0.1, h + 0.04),
          q(cE - inset - 0.1, rN + inset + 0.1, h + 0.04),
          q(cE - inset - 0.1, rS - inset, h + 0.04),
          q(cW + inset, rS - inset, h + 0.04)
        )}
        fill={water}
      />
      <Polygon
        points={pts(
          q(cW + inset + 0.15, rN + inset + 0.3, h + 0.04),
          q(cW + inset + 0.8, rN + inset + 0.3, h + 0.04),
          q(cW + inset + 0.55, rN + inset + 0.5, h + 0.04),
          q(cW + inset + 0.15, rN + inset + 0.5, h + 0.04)
        )}
        fill="#c9f1e6"
        opacity={0.35}
      />
      {lilies.map(([u, v, k], i) => {
        const p = q(cW + (cE - cW) * u, rN + (rS - rN) * v, h + 0.05);
        return (
          <Ellipse
            key={i}
            cx={p.x}
            cy={p.y}
            rx={k * 52}
            ry={k * 26}
            fill={i % 2 ? '#7bb766' : '#6ea85a'}
          />
        );
      })}
      <Ellipse cx={lotus.x} cy={lotus.y - 3} rx={5} ry={3.4} fill="#fff8ee" />
      <Ellipse cx={lotus.x} cy={lotus.y - 5} rx={2.4} ry={2.6} fill="#ffd877" />
    </G>
  );
});

/** A small outcrop of coral rock. */
export const RockPiece = memo(function RockPiece({ c, r, h }: { c: number; r: number; h: number }) {
  return (
    <G>
      <Box
        c0={c - 0.4}
        r0={r - 0.3}
        w={0.7}
        d={0.6}
        from={h}
        to={h + 0.75}
        faces={MATERIAL.coral}
      />
      <Box
        c0={c + 0.0}
        r0={r + 0.0}
        w={0.4}
        d={0.35}
        from={h}
        to={h + 0.4}
        faces={solid('#f09f7c')}
      />
    </G>
  );
});

/** The stepwell's fountain over a 2×2 block of tiles, with its octagonal basin. */
export const FountainPiece = memo(function FountainPiece({
  c0,
  r0,
  h,
}: {
  c0: number;
  r0: number;
  h: number;
}) {
  const m = project(c0 + 0.5, r0 + 0.5, h + 0.5);
  const pillar = P(c0 + 0.5, r0 + 0.5, h);
  const oct = (k: number) =>
    pts(
      { x: m.x - 20 * k, y: m.y - 21 * k },
      { x: m.x + 20 * k, y: m.y - 21 * k },
      { x: m.x + 60 * k, y: m.y },
      { x: m.x + 20 * k, y: m.y + 21 * k },
      { x: m.x - 20 * k, y: m.y + 21 * k },
      { x: m.x - 60 * k, y: m.y }
    );
  void pillar;
  return (
    <G>
      <Box
        c0={c0}
        r0={r0}
        w={2}
        d={2}
        from={h}
        to={h + 0.5}
        faces={{ top: '#f6c883', left: '#e9a867', right: '#cf855a' }}
      />
      <Polygon points={oct(0.62)} fill="#7fbfae" stroke={OUTLINE} strokeWidth={0.6} />
      <Polygon points={oct(0.62)} fill="#bfe9d8" opacity={0.25} />
      <Box
        c0={c0 + 0.7}
        r0={r0 + 0.7}
        w={0.6}
        d={0.6}
        from={h + 0.5}
        to={h + 1.7}
        faces={{ top: '#f6c883', left: '#e9a867', right: '#cf855a' }}
      />
      <Box
        c0={c0 + 0.62}
        r0={r0 + 0.62}
        w={0.76}
        d={0.76}
        from={h + 1.7}
        to={h + 1.85}
        faces={{ top: '#f6c883', left: '#e9a867', right: '#cf855a' }}
      />
    </G>
  );
});

/** A glow around a point, for lamps and windows. */
export const Pool = memo(function Pool({
  x,
  y,
  r,
  opacity,
}: {
  x: number;
  y: number;
  r: number;
  opacity: number;
}) {
  if (opacity <= 0.01) return null;
  return <Circle cx={x} cy={y} r={r} fill={WINDOW} opacity={opacity * 0.25} />;
});

/** A tall black spire of rock, for the stormy island. */
export const SpirePiece = memo(function SpirePiece({
  c,
  r,
  h,
}: {
  c: number;
  r: number;
  h: number;
}) {
  const rock = solid('#5d6372');
  return (
    <G>
      <Box c0={c - 0.42} r0={r - 0.38} w={0.8} d={0.76} from={h} to={h + 1.5} faces={rock} />
      <Box
        c0={c - 0.3}
        r0={r - 0.26}
        w={0.56}
        d={0.5}
        from={h + 1.5}
        to={h + 2.6}
        faces={solid('#666d7d')}
      />
      <Box
        c0={c - 0.16}
        r0={r - 0.14}
        w={0.3}
        d={0.26}
        from={h + 2.6}
        to={h + 3.3}
        faces={solid('#707787')}
      />
    </G>
  );
});

/** A palm tree: a leaning trunk and a crown of fronds. */
export const PalmPiece = memo(function PalmPiece({ c, r, h }: { c: number; r: number; h: number }) {
  const base = P(c, r, h);
  const top = { x: base.x + 7, y: base.y - 62 };
  const frond = (angle: number, len: number, shadeBy: number) => {
    const a = (angle * Math.PI) / 180;
    const tip = { x: top.x + Math.cos(a) * len, y: top.y + Math.sin(a) * len * 0.55 + len * 0.28 };
    const mid = { x: top.x + Math.cos(a) * len * 0.55, y: top.y + Math.sin(a) * len * 0.3 - 9 };
    return (
      <Path
        key={angle}
        d={`M ${top.x} ${top.y} Q ${mid.x} ${mid.y - 4} ${tip.x} ${tip.y} Q ${mid.x} ${mid.y + 5} ${top.x} ${top.y} Z`}
        fill={shade('#58a85a', shadeBy)}
        stroke={OUTLINE}
        strokeWidth={0.5}
      />
    );
  };
  return (
    <G>
      <Ellipse cx={base.x} cy={base.y} rx={9} ry={4} fill="#1d2027" opacity={0.15} />
      <Path
        d={`M ${base.x - 3} ${base.y} Q ${base.x + 2} ${base.y - 30} ${top.x - 2} ${top.y} L ${top.x + 3} ${top.y} Q ${base.x + 7} ${base.y - 30} ${base.x + 3} ${base.y} Z`}
        fill="#a6805a"
        stroke={OUTLINE}
        strokeWidth={0.5}
      />
      {[200, 245, 300, 340, 20, 160].map((a, i) => frond(a, 30, 0.8 + (i % 3) * 0.12))}
      <Circle cx={top.x - 2} cy={top.y + 3} r={2.4} fill="#8a6a44" />
      <Circle cx={top.x + 3} cy={top.y + 4} r={2.4} fill="#7a5c3a" />
    </G>
  );
});

/** Grass with little flowers in it. */
export const FlowersPiece = memo(function FlowersPiece({
  c,
  r,
  h,
}: {
  c: number;
  r: number;
  h: number;
}) {
  const t = project(c, r, h);
  const colours = ['#f6a3b4', '#fff0b0', '#ffffff', '#c9a6f0', '#ffb36b'];
  return (
    <G>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i * 137.5 * Math.PI) / 180;
        const rad = 4 + (i % 4) * 5;
        return (
          <Circle
            key={i}
            cx={t.x + Math.cos(a) * rad * 1.5}
            cy={t.y + Math.sin(a) * rad * 0.7}
            r={1.9}
            fill={colours[(i + c + r) % colours.length]}
          />
        );
      })}
    </G>
  );
});

/** A stair between two terraces: one level between the upper and lower, so two steps in all. */
export const StepPiece = memo(function StepPiece({
  c,
  r,
  h,
  along = 'r',
}: {
  c: number;
  r: number;
  h: number;
  along?: 'c' | 'r';
}) {
  const lines = [-0.4, -0.27, -0.13, 0.0, 0.13, 0.27, 0.4].map((o) =>
    along === 'r'
      ? [P(c - 0.5, r + o, h), P(c + 0.5, r + o, h)]
      : [P(c + o, r - 0.5, h), P(c + o, r + 0.5, h)]
  );
  return (
    <G>
      {lines.map(([a, b], i) => (
        <Path
          key={i}
          d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`}
          stroke="#a8613c"
          strokeOpacity={0.5}
          strokeWidth={1.5}
        />
      ))}
    </G>
  );
});
