import { useCallback, useEffect, useRef, useState } from 'react';

import type { Mark, Walker } from '@/iso/IsoView';
import { key, type Tile } from '@/iso/map';
import { destination, nearestReachable, placeAt, STEP_MS, winsTile, type Cell } from '@/iso/path';
import { useTapWalker } from '@/iso/useTapWalker';
import { api, type Seat } from '@/lib/api';
import { defaultLooks } from '@/lib/looks';
import { nameFor, useWorld } from '@/world/World';

import { useIslandLink, type Heard } from './link';
import { MAPS, type Where } from './maps';

/** How long the ring on a tapped tile stays once you've stopped. */
const MARK_MS = 700;

const SAME = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

/** A number from a name, the same everywhere. */
const hash = (s: string) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * A tile for someone you haven't heard from (they're in the old game, or their
 * link is quiet): picked by their name, so they stay put between redraws.
 */
function tileFor(username: string, tiles: Tile[], taken: ReadonlySet<string>): Tile | null {
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[(hash(username) + i) % tiles.length];
    if (!taken.has(key(t.c, t.r))) return t;
  }
  return null;
}

/** The server's name for the part of the world each map is. */
const PLACE = { arrival: 'outside', house: 'office', garden: 'garden' } as const;

/**
 * You and everyone else on one of the island's maps: walking about by tapping,
 * with one person to a tile. `walkTo` walks you somewhere and then does
 * something; `people` is everyone to draw; `freeSeat` finds you a ledge.
 */
export function useIsland(
  where: Where,
  start: Cell,
  {
    sitting = false,
    seats = [],
    arrives = false,
  }: {
    sitting?: boolean;
    seats?: Seat[];
    /** Being here is being at work. */ arrives?: boolean;
  } = {}
) {
  const map = MAPS[where];
  const { me, setMe, friends, friendsOfFriends, looks, revealed } = useWorld();

  // Say where you are, once, as you come onto the map. Not again: a screen
  // you're leaving is still about for a moment, and mustn't put you back.
  // Looking round the island doesn't clock you in, unless it `arrives`.
  const told = useRef(false);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    if (me.status === 'focused' || me.place === PLACE[where]) return;
    if (me.status !== 'absent' || arrives) api.setPlace(PLACE[where]).then(setMe, () => {});
  }, [me.status, me.place, where, arrives, setMe]);
  const { heard, join, moved } = useIslandLink();
  /** What to do when you get where you're going. */
  const then = useRef<(() => void) | null>(null);
  /** Tiles other people are on or heading for, as of the last draw. */
  const takenRef = useRef<ReadonlySet<string>>(new Set());
  const blocked = useCallback(() => takenRef.current, []);

  const onArrive = useCallback(() => {
    const act = then.current;
    then.current = null;
    act?.();
  }, []);
  const { place, go, teleport, walk } = useTapWalker(map, start, {
    blocked,
    onGo: moved,
    onArrive,
  });

  useEffect(() => join(where, walk), [join, where, walk]);

  // Friends' walks are played here, a frame at a time while any is under way.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let frame = 0;
    const walking = (w: Heard) => Date.now() - w.startedAt < w.path.length * STEP_MS;
    function step() {
      setNow(Date.now());
      if (Object.values(heard).some(walking)) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [heard]);

  // Everyone else: where you heard them walk, else where the server says they are.
  const known = [...friends, ...friendsOfFriends].filter((f) => f.status !== 'absent');
  const taken = new Set<string>();
  const people: Walker[] = [];
  const spare = map.tiles.filter((t) =>
    where === 'house' ? t.kind === 'ledge' : t.walkable && t.kind !== 'door'
  );
  const add = (
    f: (typeof known)[number],
    at: { c: number; r: number; h: number },
    rest: Pick<Walker, 'pose' | 'phase'>
  ) =>
    people.push({
      id: f.username,
      c: at.c,
      r: at.r,
      h: at.h,
      looks: looks[f.username] ?? defaultLooks(f.username),
      name: nameFor(f, revealed),
      ...rest,
    });
  const quiet: typeof known = [];
  for (const f of known) {
    const seat =
      where === 'house' && f.status === 'focused'
        ? seats.find((s) => s.username === f.username)
        : undefined;
    const w = heard[f.username];
    const seatTile = seat && map.at(seat.col, seat.row);
    if (seatTile) {
      taken.add(key(seatTile.c, seatTile.r));
      add(f, seatTile, { pose: 'sit' });
    } else if (w && f.status !== 'focused') {
      if (w.map !== where) continue;
      const p = placeAt(map, w.from, w.path, now - w.startedAt);
      const end = destination(w);
      taken.add(key(end[0], end[1]));
      const ledge = !p.walking && map.at(p.cell[0], p.cell[1])?.kind === 'ledge';
      add(f, p, { pose: p.walking ? 'walk' : ledge ? 'sit' : 'stand', phase: p.phase });
    } else if (where === 'house' ? f.status === 'focused' : f.place === PLACE[where]) {
      quiet.push(f);
    }
  }
  // They keep off your tile too.
  const avoid = new Set([...taken, key(...place.cell)]);
  for (const f of quiet) {
    const t = tileFor(f.username, spare, avoid);
    if (!t) continue;
    avoid.add(key(t.c, t.r));
    taken.add(key(t.c, t.r));
    add(f, t, { pose: where === 'house' ? 'sit' : 'stand' });
  }

  const onLedge = !place.walking && map.at(place.cell[0], place.cell[1])?.kind === 'ledge';
  people.push({
    id: me.username,
    c: place.c,
    r: place.r,
    h: place.h,
    looks: looks[me.username] ?? defaultLooks(me.username),
    pose: place.walking ? 'walk' : sitting || onLedge ? 'sit' : 'stand',
    phase: place.phase,
    me: true,
  });

  const takenKey = [...taken].sort().join(' ');
  useEffect(() => {
    takenRef.current = new Set(takenKey.split(' '));
  }, [takenKey]);

  // One to a tile. If two of you end up on one (or heading for it), someone
  // standing there keeps it; else whoever set off first; and between two who
  // are standing (out of the same door, say), the lower username.
  useEffect(() => {
    if (sitting) return;
    const mine = walk();
    const end = destination(mine);
    const standing = (w: { path: Cell[]; startedAt: number }) =>
      Date.now() - w.startedAt >= w.path.length * STEP_MS;
    const beaten = Object.entries(heard).some(([user, w]) => {
      if (w.map !== where || !SAME(destination(w), end)) return false;
      if (standing(w) !== standing(mine)) return standing(w);
      if (standing(w)) return user < me.username;
      return winsTile({ user, at: w.startedAt }, { user: me.username, at: mine.startedAt });
    });
    if (!beaten) return;
    // Not onto a doorway or a stair: a place to stand (or, indoors, to sit).
    const ways = map.tiles
      .filter((t) => t.kind === 'door' || t.kind === 'exit' || t.kind === 'step')
      .map((t) => key(t.c, t.r));
    const off = new Set([...takenRef.current, ...ways, key(...end)]);
    const spot = nearestReachable(map, end, end, off);
    if (spot) {
      then.current = null;
      go(spot);
    }
  }, [heard, sitting, where, map, me.username, walk, go]);

  // Where you tapped: ringed until you're there, or red if you can't be.
  const [mark, setMark] = useState<Mark | null>(null);
  useEffect(() => {
    if (!mark || place.walking) return;
    const id = setTimeout(() => setMark(null), MARK_MS);
    return () => clearTimeout(id);
  }, [mark, place.walking]);

  /** Walk to a tile, then do something. Nothing happens if someone's on it. */
  const walkTo = useCallback(
    (to: Cell, act?: () => void) => {
      then.current = act ?? null;
      const ring = (kind: Mark['kind']) => setMark({ c: to[0], r: to[1], kind });
      if (go(to)) return ring('target');
      const w = walk();
      if (w.path.length === 0 && SAME(w.from, to)) {
        ring('target');
        onArrive();
      } else {
        ring('blocked');
        then.current = null;
      }
    },
    [go, walk, onArrive]
  );

  const freeSeat = useCallback(
    () =>
      tileFor(
        me.username,
        MAPS.house.tiles.filter((t) => t.kind === 'ledge'),
        takenRef.current
      ),
    [me.username]
  );

  const marks = mark ? [mark] : [];
  return { map, people, marks, place, walkTo, teleport, freeSeat };
}
