import { memo } from 'react';
import { G, Polygon } from 'react-native-svg';

import type { IsoMap } from './map';
import { OUTLINE, mix, shade } from './palette';
import { Arch, Slit, type Plane } from './pieces';
import { P } from './Solid';

const pts = (...ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${p.y}`).join(' ');

/**
 * The stepwell's two tall back walls, warm orange, with arched doorways and
 * slits of light, standing behind the top terrace. The two real doorways lead out:
 * the left to the arrival island, the right to the garden.
 */
export const Walls = memo(function Walls({
  map,
  top,
  toArrival,
  toGarden,
  glow,
}: {
  map: IsoMap;
  /** The top terrace's level. */
  top: number;
  /** The left wall's door (to the stormy island) is over this column; the right wall's (to the garden) over this row. */
  toArrival: number;
  toGarden: number;
  /** 0 … 1: how bright the light through the slits is. */
  glow: number;
}) {
  const high = top + 7;
  const low = -1;
  const lit = mix('#f08a5a', '#ffc98a', glow);
  const left: Plane = { axis: 'r', at: -0.5 };
  const right: Plane = { axis: 'c', at: -0.5 };
  const end = map.cols - 0.5;
  const base = { left: '#e0764f', right: '#cf6845' };
  return (
    <G stroke={OUTLINE} strokeWidth={0.6}>
      {/* facing +r (left) and facing +c (right) */}
      {/* the walls are lit from below, where the light pools, and darker towards the top */}
      {Array.from({ length: 28 }, (_, i) => {
        const l0 = low + ((high - low) * i) / 28;
        const l1 = low + ((high - low) * (i + 1)) / 28 + 0.05;
        const k = i / 27;
        return (
          <G key={i} stroke="none">
            <Polygon
              points={pts(P(-0.5, -0.5, l1), P(end, -0.5, l1), P(end, -0.5, l0), P(-0.5, -0.5, l0))}
              fill={mix('#ee8a5c', '#b9533f', k)}
            />
            <Polygon
              points={pts(P(-0.5, -0.5, l1), P(-0.5, end, l1), P(-0.5, end, l0), P(-0.5, -0.5, l0))}
              fill={mix('#e57b53', '#a84a3b', k)}
            />
          </G>
        );
      })}
      {/* the way out, and its twin on the other wall */}
      <Arch
        plane={left}
        centre={toArrival}
        width={0.9}
        from={top}
        spring={top + 1.6}
        fill="#ffc98a"
        stroke="#f5b46a"
      />
      <Arch
        plane={left}
        centre={toArrival}
        width={0.62}
        from={top}
        spring={top + 1.4}
        fill="#5a2f35"
      />
      <Arch
        plane={right}
        centre={toGarden}
        width={0.9}
        from={top}
        spring={top + 1.6}
        fill="#ffc98a"
        stroke="#f5b46a"
      />
      <Arch
        plane={right}
        centre={toGarden}
        width={0.62}
        from={top}
        spring={top + 1.4}
        fill="#5a2f35"
      />
      {/* blind arches */}
      <Arch
        plane={left}
        centre={5.6}
        width={0.8}
        from={top}
        spring={top + 2.2}
        fill={shade(base.left, 0.86)}
      />
      <Arch
        plane={right}
        centre={5.4}
        width={0.8}
        from={top}
        spring={top + 2.2}
        fill={shade(base.right, 0.86)}
      />
      {/* light through slits */}
      {[-0.28, 0, 0.28].map((o) => (
        <Slit
          key={o}
          plane={left}
          at={toArrival + 2.0 + o * 1.4}
          from={top + 2.6}
          to={top + 4.1}
          glow={glow}
        />
      ))}
      {[-0.28, 0, 0.28].map((o) => (
        <Slit
          key={o}
          plane={right}
          at={toGarden + 2.0 + o * 1.4}
          from={top + 2.6}
          to={top + 4.1}
          glow={glow}
        />
      ))}
      {/* a pale pool of light on the top terrace under the slits */}
      <Polygon
        points={pts(
          P(toArrival + 1.4, 0, top),
          P(toArrival + 2.7, 0, top),
          P(toArrival + 3.4, 1.2, top),
          P(toArrival + 2.1, 1.2, top)
        )}
        fill={lit}
        opacity={0.28 * glow}
        stroke="none"
      />
    </G>
  );
});
