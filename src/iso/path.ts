// Finding a way along the tiles, and where someone is part-way along it.
// Pure: friends' devices use the same functions to play a walk they are sent.

import { key, neighbours, type IsoMap } from './map';

export type Cell = readonly [number, number];

/** How long one step takes, in ms. Everyone uses the same, so walks look the same. */
export const STEP_MS = 340;

/**
 * The shortest way from one tile to another, as the tiles to step on (not
 * including the one you're on). `blocked` are tiles somebody is on or heading
 * for. Null if there's no way; an empty path if you're already there.
 */
export function findPath(
  map: IsoMap,
  from: Cell,
  to: Cell,
  blocked: ReadonlySet<string> = new Set()
): Cell[] | null {
  const goal = map.at(to[0], to[1]);
  if (!goal || !goal.walkable || blocked.has(key(to[0], to[1]))) return null;
  if (from[0] === to[0] && from[1] === to[1]) return [];

  const came = new Map<string, string>();
  const start = key(from[0], from[1]);
  came.set(start, '');
  const queue: Cell[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const [c, r] = queue[i];
    for (const n of neighbours(map, c, r)) {
      const k = key(n.c, n.r);
      if (came.has(k) || blocked.has(k)) continue;
      came.set(k, key(c, r));
      if (n.c === to[0] && n.r === to[1]) {
        const path: Cell[] = [];
        for (let at = k; at !== start; at = came.get(at)!) {
          const [pc, pr] = at.split(',').map(Number);
          path.push([pc, pr]);
        }
        return path.reverse();
      }
      queue.push([n.c, n.r]);
    }
  }
  return null;
}

/** The free tile nearest to `to` that can be reached from `from`, or null. */
export function nearestReachable(
  map: IsoMap,
  from: Cell,
  to: Cell,
  blocked: ReadonlySet<string> = new Set()
): Cell | null {
  let best: { cell: Cell; d: number; steps: number } | null = null;
  for (const t of map.tiles) {
    if (!t.walkable || blocked.has(key(t.c, t.r))) continue;
    const path = findPath(map, from, [t.c, t.r], blocked);
    if (!path) continue;
    const d = Math.abs(t.c - to[0]) + Math.abs(t.r - to[1]);
    if (!best || d < best.d || (d === best.d && path.length < best.steps)) {
      best = { cell: [t.c, t.r], d, steps: path.length };
    }
  }
  return best?.cell ?? null;
}

/**
 * Where someone is `elapsed` ms into a walk that starts on `from`: the tile
 * they're leaving, the one they're heading for, and how far between (0 to 1).
 * Past the end, they're on the last tile.
 */
export function along(from: Cell, path: readonly Cell[], elapsed: number) {
  if (path.length === 0 || elapsed <= 0) {
    return { from, to: path[0] ?? from, t: 0, done: path.length === 0, index: 0 };
  }
  const steps = elapsed / STEP_MS;
  if (steps >= path.length) {
    const last = path[path.length - 1];
    return { from: last, to: last, t: 0, done: true, index: path.length };
  }
  const i = Math.floor(steps);
  return {
    from: i === 0 ? from : path[i - 1],
    to: path[i],
    t: steps - i,
    done: false,
    index: i,
  };
}

/**
 * Where someone is on the map `elapsed` ms into a walk: tile coordinates
 * (fractions between tiles), the level (which climbs smoothly on a stair),
 * whether they're still walking, how far round the stride they are, and the
 * tile they're nearest.
 */
export function placeAt(map: IsoMap, from: Cell, path: readonly Cell[], elapsed: number) {
  const a = along(from, path, elapsed);
  const h = (cell: Cell) => map.at(cell[0], cell[1])?.h ?? 0;
  const t = a.t;
  return {
    c: a.from[0] + (a.to[0] - a.from[0]) * t,
    r: a.from[1] + (a.to[1] - a.from[1]) * t,
    h: h(a.from) + (h(a.to) - h(a.from)) * t,
    walking: path.length > 0 && !a.done,
    phase: (Math.max(0, elapsed) / (STEP_MS * 2)) % 1,
    cell: (t < 0.5 ? a.from : a.to) as Cell,
  };
}

/** A walk someone sent: they were on `from` at `at` (ms since 1970), and then took `path`. */
export type Go = { user: string; from: Cell; path: Cell[]; at: number };

/** Where someone will end up. */
export const destination = (g: Pick<Go, 'from' | 'path'>): Cell =>
  g.path.length ? g.path[g.path.length - 1] : g.from;

/**
 * Two people reaching for the same tile at once: the one who set off first
 * gets it, and if it's a tie, the lower username does. True if `a` wins.
 */
export function winsTile(a: Pick<Go, 'at' | 'user'>, b: Pick<Go, 'at' | 'user'>): boolean {
  if (a.at !== b.at) return a.at < b.at;
  return a.user < b.user;
}
