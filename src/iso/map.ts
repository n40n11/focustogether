// A map is a small grid of tiles, each with a kind and a height. It says
// which tiles can be walked on, and which of them can be stepped between.

export type Kind =
  | 'stone' // sand and stone to arrive on
  | 'slab' // a stone slab set in the grass
  | 'door' // the house door, outside; stepping on it goes in
  | 'grass' // the garden
  | 'bed' // a growing bed (not walkable)
  | 'house' // the house's footprint (not walkable)
  | 'sign' // the plinth (settings)
  | 'board' // the noticeboard (friends)
  | 'shed' // the pavilion (shop)
  | 'water' // the pond
  | 'tree' // the blossom tree
  | 'cypress' // a cypress in its planter
  | 'hedge' // a clipped hedge
  | 'rock' // a rock
  | 'spire' // a tall black rock (the stormy island)
  | 'palm' // a palm tree
  | 'flowers' // grass with flowers
  | 'step' // a stair between terraces: one level between the two
  | 'floor' // the stepwell's bottom
  | 'ledge' // a seat in the stepwell
  | 'fountain' // the stepwell's fountain (not walkable)
  | 'exit'; // the way out, inside

export type Tile = {
  c: number;
  r: number;
  h: number;
  kind: Kind;
  walkable: boolean;
};

export type IsoMap = {
  name: string;
  cols: number;
  rows: number;
  /** Every tile that exists, back to front. */
  tiles: Tile[];
  at: (c: number, r: number) => Tile | null;
};

export type Legend = Record<string, { kind: Kind; walkable: boolean }>;

/**
 * Builds a map from two pictures of it: `kinds` (one character a tile, '.' for
 * nothing) and `heights` (a digit a tile, the same shape).
 */
export function parseMap(
  name: string,
  kinds: readonly string[],
  heights: readonly string[],
  legend: Legend
): IsoMap {
  const rows = kinds.length;
  const cols = Math.max(...kinds.map((k) => k.length));
  const grid: (Tile | null)[][] = [];
  const tiles: Tile[] = [];
  for (let r = 0; r < rows; r++) {
    grid.push([]);
    for (let c = 0; c < cols; c++) {
      const ch = kinds[r][c] ?? '.';
      if (ch === '.' || ch === ' ') {
        grid[r].push(null);
        continue;
      }
      const spec = legend[ch];
      if (!spec) throw new Error(`${name}: no tile called '${ch}' at ${c},${r}`);
      const t: Tile = { c, r, h: Number(heights[r]?.[c] ?? '0'), ...spec };
      grid[r].push(t);
      tiles.push(t);
    }
  }
  tiles.sort((a, b) => a.c + a.r - (b.c + b.r) || a.h - b.h);
  return {
    name,
    cols,
    rows,
    tiles,
    at: (c, r) => grid[r]?.[c] ?? null,
  };
}

/** A heights picture from a kinds picture: `byChar` says how high each character sits (default 0). */
export function heightsFrom(kinds: readonly string[], byChar: Record<string, number>): string[] {
  return kinds.map((row) => [...row].map((ch) => String(byChar[ch] ?? 0)).join(''));
}

export const key = (c: number, r: number) => `${c},${r}`;

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The walkable tiles you can step to from here: next door, up to one level apart. */
export function neighbours(map: IsoMap, c: number, r: number): Tile[] {
  const here = map.at(c, r);
  if (!here) return [];
  const out: Tile[] = [];
  for (const [dc, dr] of STEPS) {
    const t = map.at(c + dc, r + dr);
    if (t && t.walkable && Math.abs(t.h - here.h) <= 1) out.push(t);
  }
  return out;
}
