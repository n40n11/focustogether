import { useCallback, useEffect, useRef, useState } from 'react';

import type { IsoMap } from './map';
import { along, findPath, placeAt, STEP_MS, type Cell, type Go } from './path';

export type Placed = ReturnType<typeof placeAt>;

export type Walk = { from: Cell; path: Cell[]; startedAt: number };

/**
 * Walking by tapping: ask to go to a tile and you walk there along the tiles.
 * Re-renders only while you're moving, once a frame (a map this small is
 * cheap to redraw, and the still parts of it are memoised in IsoView).
 *
 * `onGo` is told of each walk as it starts (this is all that's sent to
 * friends: where from, the tiles to step on, and when), and `onArrive` when
 * you get there. `walk` is the walk under way, for telling someone who has
 * only just arrived. `now` is the clock, replaceable for tests.
 */
export function useTapWalker(
  map: IsoMap,
  start: Cell,
  {
    blocked,
    onGo,
    onArrive,
    now = Date.now,
  }: {
    /** Tiles other people are on or heading for. */
    blocked?: () => ReadonlySet<string>;
    onGo?: (go: Omit<Go, 'user'>) => void;
    onArrive?: (cell: Cell) => void;
    now?: () => number;
  } = {}
) {
  const walk = useRef<Walk>({ from: start, path: [], startedAt: 0 });
  const [place, setPlace] = useState<Placed>(() => placeAt(map, start, [], 0));
  /** Counts the walks, so each new one starts the frames again. */
  const [walking, setWalking] = useState(0);
  const arrived = useRef(onArrive);
  useEffect(() => {
    arrived.current = onArrive;
  });

  useEffect(() => {
    if (!walking) return;
    let frame = 0;
    function step() {
      const w = walk.current;
      const p = placeAt(map, w.from, w.path, now() - w.startedAt);
      setPlace(p);
      if (p.walking) {
        frame = requestAnimationFrame(step);
      } else if (w.path.length) {
        // Arrived: stand still on the last tile.
        const last = w.path[w.path.length - 1];
        walk.current = { from: last, path: [], startedAt: 0 };
        arrived.current?.(last);
      }
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [walking, map, now]);

  /** Walk to a tile. False if there's no way there (or it's taken, or you're on it). */
  const go = useCallback(
    (to: Cell): boolean => {
      const t = now();
      const { from, path, startedAt } = walk.current;
      const here = placeAt(map, from, path, t - startedAt);
      const taken = blocked?.() ?? new Set<string>();
      let next: Walk;
      if (here.walking) {
        // Finish the step you're on, then carry on to the new place.
        const a = along(from, path, t - startedAt);
        const rest = findPath(map, a.to, to, taken);
        if (!rest) return false;
        next = { from: a.from, path: [a.to, ...rest], startedAt: t - a.t * STEP_MS };
      } else {
        const found = findPath(map, here.cell, to, taken);
        if (!found || found.length === 0) return false;
        next = { from: here.cell, path: found, startedAt: t };
      }
      walk.current = next;
      // At once, not on the next frame: you're no longer on the tile you were.
      setPlace(placeAt(map, next.from, next.path, t - next.startedAt));
      onGo?.({ from: next.from, path: next.path, at: next.startedAt });
      setWalking((n) => n + 1);
      return true;
    },
    [map, blocked, onGo, now]
  );

  /** Put yourself on a tile, without walking. */
  const teleport = useCallback(
    (cell: Cell) => {
      walk.current = { from: cell, path: [], startedAt: 0 };
      setPlace(placeAt(map, cell, [], 0));
    },
    [map]
  );

  const current = useCallback(() => walk.current, []);

  return { place, go, teleport, walk: current };
}
