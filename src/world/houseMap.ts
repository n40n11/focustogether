import { parseMap, type Legend } from '../iso/map';

// Inside the house: a tall stepwell. Square terraces step down towards you,
// two levels at a time, to a floor with a fountain. Between each pair there is
// a stair down either side, one tile that is the step in the middle: two steps
// of a level each. Every plain terrace tile is a seat; you sit where you stand
// when you focus. The two doors at the top back are the ways out: the left one
// to the stormy arrival island, the right one to the garden island.

const SIZE = 8;
/** Terrace k is 2 × (RINGS - k) levels up; from terrace RINGS inwards it's the floor. */
const RINGS = 4;

/** The door in the back left wall (to the arrival island) and in the back right wall (to the garden). */
export const HOUSE_TO_ARRIVAL: readonly [number, number] = [3, 0];
export const HOUSE_TO_GARDEN: readonly [number, number] = [0, 3];

const LEGEND: Legend = {
  l: { kind: 'ledge', walkable: true },
  s: { kind: 'step', walkable: true },
  f: { kind: 'floor', walkable: true },
  e: { kind: 'exit', walkable: true },
  o: { kind: 'fountain', walkable: false },
};

/** Which column the stair into ring j is at on the left arm: alternating ends, so stairs zigzag down. */
const stairAt = (j: number) => (j % 2 === 1 ? SIZE - 1 : SIZE - 2);

const kinds: string[] = [];
const heights: string[] = [];
for (let r = 0; r < SIZE; r++) {
  let k = '';
  let h = '';
  for (let c = 0; c < SIZE; c++) {
    const ring = Math.min(c, r);
    const base = 2 * Math.max(0, RINGS - ring);
    const exit =
      (c === HOUSE_TO_ARRIVAL[0] && r === HOUSE_TO_ARRIVAL[1]) ||
      (c === HOUSE_TO_GARDEN[0] && r === HOUSE_TO_GARDEN[1]);
    const fountain = (c === 5 || c === 6) && (r === 5 || r === 6);
    // The stair into ring j: on the left arm (r = j) at column stairAt(j), on the right arm (c = j) at the same row.
    const stair =
      ring >= 1 &&
      ring <= RINGS &&
      ((r === ring && c === stairAt(ring)) || (c === ring && r === stairAt(ring)));
    if (stair && !(c === ring && r === ring)) {
      k += 's';
      h += String(base + 1);
    } else {
      k += exit ? 'e' : fountain ? 'o' : base > 0 ? 'l' : 'f';
      h += String(base);
    }
  }
  kinds.push(k);
  heights.push(h);
}

export const HOUSE = parseMap('house', kinds, heights, LEGEND);

/** Where you appear on coming in: just inside the door you came through. */
export const HOUSE_FROM_ARRIVAL: readonly [number, number] = [4, 0];
export const HOUSE_FROM_GARDEN: readonly [number, number] = [0, 4];
export const HOUSE_START = HOUSE_FROM_ARRIVAL;

/** The top terrace's level: the back walls rise from here. */
export const HOUSE_TOP = 2 * RINGS;

/** Every seat. */
export const HOUSE_SEATS: readonly (readonly [number, number])[] = HOUSE.tiles
  .filter((t) => t.kind === 'ledge')
  .map((t) => [t.c, t.r] as const);
