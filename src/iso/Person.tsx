import { memo } from 'react';
import { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { paint, type Looks } from '@/lib/looks';

import { shade } from './palette';

export type Pose = 'stand' | 'walk' | 'sit';

/**
 * Someone on the island, drawn at (x, y): where their feet are on the tile
 * (the middle of its top face). Seen from the front and a little above, like
 * everything else. Placeholder shapes: a shirt, trousers, a head and hair.
 */
export const IsoPerson = memo(function IsoPerson({
  x,
  y,
  looks,
  pose = 'stand',
  phase = 0,
  name,
  me = false,
}: {
  x: number;
  y: number;
  looks: Looks;
  pose?: Pose;
  /** 0 … 1 round a step, for the legs and the bob of a walk. */
  phase?: number;
  name?: string;
  /** Yourself: a soft ring under you, so you can find yourself. */
  me?: boolean;
}) {
  const { skin, shirt, hair, style } = paint(looks);
  const trousers = '#5d6575';
  const swing = pose === 'walk' ? Math.sin(phase * Math.PI * 2) : 0;
  const bob = pose === 'walk' ? -Math.abs(Math.sin(phase * Math.PI * 2)) * 1.6 : 0;
  const sit = pose === 'sit';
  // Sitting lowers the body and puts the legs out in front.
  const hip = sit ? 7 : 11;
  const top = y + bob - hip - 14;
  return (
    <G>
      {me && (
        <Ellipse
          cx={x}
          cy={y}
          rx={13}
          ry={6.5}
          fill="none"
          stroke="#f2d8a2"
          strokeWidth={1.6}
          opacity={0.9}
        />
      )}
      <Ellipse cx={x} cy={y} rx={9} ry={4.2} fill="#1d2027" opacity={0.2} />
      {sit ? (
        <G>
          <Rect x={x - 5.5} y={y - 6} width={4.6} height={7} rx={2} fill={trousers} />
          <Rect x={x + 0.9} y={y - 6} width={4.6} height={7} rx={2} fill={shade(trousers, 0.9)} />
        </G>
      ) : (
        <G>
          <Rect
            x={x - 5 + swing * 1.6}
            y={y - 12 + bob}
            width={4.4}
            height={12}
            rx={2}
            fill={trousers}
          />
          <Rect
            x={x + 0.6 - swing * 1.6}
            y={y - 12 + bob}
            width={4.4}
            height={12}
            rx={2}
            fill={shade(trousers, 0.9)}
          />
        </G>
      )}
      <Rect x={x - 6.5} y={top + 6} width={13} height={hip + 6} rx={4.5} fill={shirt} />
      <Rect
        x={x - 6.5}
        y={top + 6}
        width={13}
        height={4}
        rx={2}
        fill={shade(shirt, 1.12)}
        opacity={0.6}
      />
      <Hair x={x} y={top} style={style} colour={hair} behind />
      <Circle cx={x} cy={top + 1} r={5.6} fill={skin} />
      <Hair x={x} y={top} style={style} colour={hair} />
      {name ? (
        <G>
          <SvgText
            x={x}
            y={top - 10}
            fontSize={14}
            fill="#f8f4ec"
            stroke="#f8f4ec"
            strokeWidth={3.5}
            strokeLinejoin="round"
            textAnchor="middle"
          >
            {name}
          </SvgText>
          <SvgText x={x} y={top - 10} fontSize={14} fill="#2d2b26" textAnchor="middle">
            {name}
          </SvgText>
        </G>
      ) : null}
    </G>
  );
});

function Hair({
  x,
  y,
  style,
  colour,
  behind = false,
}: {
  x: number;
  y: number;
  style: Looks['hair'];
  colour: string;
  /** The part drawn before the head (long hair at the back). */
  behind?: boolean;
}) {
  if (behind) {
    if (style === 'long')
      return <Rect x={x - 6.6} y={y - 3} width={13.2} height={13} rx={5} fill={colour} />;
    if (style === 'bun') return <Circle cx={x} cy={y - 7} r={3.6} fill={colour} />;
    return null;
  }
  switch (style) {
    case 'shaved':
      return <Path d={`M ${x - 5} ${y - 1} a 5 3 0 0 1 10 0`} fill={colour} opacity={0.35} />;
    case 'curly':
      return (
        <G fill={colour}>
          <Circle cx={x - 4} cy={y - 3} r={3.2} />
          <Circle cx={x} cy={y - 5} r={3.4} />
          <Circle cx={x + 4} cy={y - 3} r={3.2} />
        </G>
      );
    default:
      return (
        <Path
          d={`M ${x - 5.8} ${y + 0.5} a 5.8 5.2 0 0 1 11.6 0 q -5.8 -3.2 -11.6 0 z`}
          fill={colour}
        />
      );
  }
}
