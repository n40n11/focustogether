import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { neighbours } from '@/iso/map';
import type { Cell } from '@/iso/path';
import type { Walk } from '@/iso/useTapWalker';
import { supabase } from '@/lib/supabase';
import { useWorld } from '@/world/World';

import { MAPS, type Where } from './maps';

// The island's live link: who is walking where. Each player has a private
// Realtime channel, "island:<username>" (see 0022_island.sql). Nothing is
// streamed: a walk is sent once, as the tiles to step on, and everyone else
// plays it back at the same speed. "hello" asks where people are, "bye" says
// you've gone. A standing player repeats themselves now and then.

const HEARTBEAT_MS = 20_000;
const GONE_AFTER_MS = 50_000;
const MAX_STEPS = 100;

export type Heard = Walk & { map: Where; heardAt: number };

type Link = {
  /** The walks of friends (and theirs) you've heard, by username. */
  heard: Record<string, Heard>;
  /** Says which map you're on and how to find your walk; call the result to leave. */
  join: (map: Where, walk: () => Walk) => () => void;
  /** Your walk changed: say so. */
  moved: () => void;
};

const LinkContext = createContext<Link | null>(null);

export function useIslandLink() {
  const link = use(LinkContext);
  if (!link) throw new Error('useIslandLink must be used inside <IslandLink>');
  return link;
}

const isCell = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]);

/** A walk someone sent, if it makes sense on that map. */
function walkFrom(payload: Record<string, unknown> | undefined): Heard | null {
  const { m, f, p, t } = payload ?? {};
  if (typeof m !== 'string' || !Object.hasOwn(MAPS, m)) return null;
  if (!isCell(f) || !Array.isArray(p) || p.length > MAX_STEPS || !p.every(isCell)) return null;
  const map = MAPS[m as Where];
  if (!map.at(f[0], f[1])?.walkable) return null;
  // Each step has to be to a tile next door.
  let from: Cell = f;
  for (const to of p as Cell[]) {
    if (!neighbours(map, from[0], from[1]).some((n) => n.c === to[0] && n.r === to[1])) return null;
    from = to;
  }
  const elapsed = Number.isFinite(t) ? Math.max(0, t as number) : 0;
  const now = Date.now();
  return { map: m as Where, from: f, path: p as Cell[], startedAt: now - elapsed, heardAt: now };
}

export function IslandLink({ children }: { children: ReactNode }) {
  const { me, friends, friendsOfFriends } = useWorld();
  const [heard, setHeard] = useState<Record<string, Heard>>({});
  const here = useRef<{ map: Where; walk: () => Walk } | null>(null);
  const mine = useRef<RealtimeChannel | null>(null);
  const ready = useRef(false);

  const send = useCallback((event: string, payload: object) => {
    if (ready.current) mine.current?.send({ type: 'broadcast', event, payload });
  }, []);

  const moved = useCallback(() => {
    const at = here.current;
    if (!at) return;
    const { from, path, startedAt } = at.walk();
    const t = path.length ? Math.max(0, Date.now() - startedAt) : 0;
    send('go', { m: at.map, f: from, p: path, t });
  }, [send]);

  const join = useCallback(
    (map: Where, walk: () => Walk) => {
      here.current = { map, walk };
      moved();
      return () => {
        here.current = null;
        send('bye', {});
      };
    },
    [moved, send]
  );

  const username = me.username;
  const others = [...friends, ...friendsOfFriends]
    .map((f) => f.username)
    .sort()
    .join(',');

  useEffect(() => {
    let greeted = false;
    const greet = () => {
      if (greeted || !ready.current) return;
      greeted = true;
      send('hello', {});
      moved();
    };
    const forget = (who: string) =>
      setHeard((h) => {
        if (!h[who]) return h;
        const rest = { ...h };
        delete rest[who];
        return rest;
      });
    const channels = [username, ...(others ? others.split(',') : [])].map((who) => {
      const channel = supabase.channel(`island:${who}`, { config: { private: true } });
      if (who !== username) {
        channel
          .on('broadcast', { event: 'go' }, ({ payload }) => {
            const walk = walkFrom(payload);
            if (walk) setHeard((h) => ({ ...h, [who]: walk }));
          })
          .on('broadcast', { event: 'hello' }, () => moved())
          .on('broadcast', { event: 'bye' }, () => forget(who));
      }
      return channel;
    });
    mine.current = channels[0];
    let settled = 0;
    channels.forEach((channel, i) =>
      channel.subscribe((status) => {
        if (i === 0 && status === 'SUBSCRIBED') ready.current = true;
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          settled += 1;
          if (settled >= channels.length) greet();
        }
      })
    );
    // Don't wait forever on a channel that won't join.
    const fallback = setTimeout(greet, 4000);
    const heartbeat = setInterval(moved, HEARTBEAT_MS);
    const sweep = setInterval(() => {
      const cutoff = Date.now() - GONE_AFTER_MS;
      setHeard((h) => {
        const kept = Object.entries(h).filter(([, w]) => w.heardAt >= cutoff);
        return kept.length === Object.keys(h).length ? h : Object.fromEntries(kept);
      });
    }, 5000);
    return () => {
      clearTimeout(fallback);
      clearInterval(heartbeat);
      clearInterval(sweep);
      send('bye', {});
      ready.current = false;
      mine.current = null;
      channels.forEach((c) => supabase.removeChannel(c));
      setHeard({});
    };
  }, [username, others, send, moved]);

  const value = useMemo(() => ({ heard, join, moved }), [heard, join, moved]);
  return <LinkContext value={value}>{children}</LinkContext>;
}
