import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { playSound } from '@/audio/sound';
import { Body, Panel, Toast } from '@/components/Chrome';
import { StudyPanel } from '@/components/StudyPanel';
import { usePolled } from '@/hooks/usePolled';
import { IslandScreen } from '@/island/IslandScreen';
import { IslandSheet, type Open } from '@/island/Sheets';
import { useIsland } from '@/island/useIsland';
import type { Spot, Tap } from '@/iso/IsoView';
import { api, type Place } from '@/lib/api';
import {
  HOUSE_FROM_ARRIVAL,
  HOUSE_FROM_GARDEN,
  HOUSE_SEATS,
  HOUSE_TO_ARRIVAL,
  HOUSE_TO_GARDEN,
} from '@/world/houseMap';
import { useWorld } from '@/world/World';

const SEATS_POLL_MS = 15_000;

/**
 * Inside the house: a stepwell. Tap a ledge to sit there, then focus; while a
 * session runs this is the only place there is.
 */
export default function House() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { me, setMe, refresh } = useWorld();
  const router = useRouter();
  const focused = me.status === 'focused';
  const seats = usePolled(api.getSeats, SEATS_POLL_MS);
  const { map, people, place, walkTo, teleport, freeSeat } = useIsland(
    'house',
    from === 'garden' ? HOUSE_FROM_GARDEN : HOUSE_FROM_ARRIVAL,
    { sitting: focused, seats: seats.data ?? [] }
  );
  const [open, setOpen] = useState<Open | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const clearNote = useCallback(() => setNote(null), []);

  // Being in here is being at work.
  const inside = focused || me.place === 'office';
  useEffect(() => {
    if (!inside) api.setPlace('office').then(setMe, () => {});
  }, [inside, setMe]);

  // Studying, you're on your ledge: the one you took, or one found for you (a
  // session joined by invite, or started in the old game).
  const mine = seats.data?.find((s) => s.username === me.username);
  const onLedge = map.at(place.cell[0], place.cell[1])?.kind === 'ledge';
  const loaded = seats.data !== null;
  useEffect(() => {
    if (!focused || !loaded) return;
    if (mine) {
      if (mine.col !== place.cell[0] || mine.row !== place.cell[1]) teleport([mine.col, mine.row]);
    } else if (!onLedge) {
      const t = freeSeat();
      if (t) teleport([t.c, t.r]);
    }
  }, [focused, loaded, mine, onLedge, place.cell, teleport, freeSeat]);

  const leave = (cell: readonly [number, number], to: Place, href: '/island' | '/island/garden') =>
    walkTo(cell, () => {
      playSound('door');
      api.setPlace(to).then(
        (next) => {
          setMe(next);
          router.replace(`${href}?from=house`);
        },
        (e: Error) => setNote(e.message)
      );
    });
  const toArrival = () => leave(HOUSE_TO_ARRIVAL, 'outside', '/island');
  const toGarden = () => leave(HOUSE_TO_GARDEN, 'garden', '/island/garden');
  const settings = () => setOpen('settings');

  const onTap = ({ tile, object }: Tap) => {
    if (object?.kind === 'fountain' && !tile?.walkable) return settings();
    if (focused || !tile?.walkable) return;
    if (tile.c === HOUSE_TO_ARRIVAL[0] && tile.r === HOUSE_TO_ARRIVAL[1]) toArrival();
    else if (tile.c === HOUSE_TO_GARDEN[0] && tile.r === HOUSE_TO_GARDEN[1]) toGarden();
    else walkTo([tile.c, tile.r]);
  };

  const fountain = map.tiles.find((t) => t.kind === 'fountain')!;
  const ways: Spot[] = [
    {
      c: HOUSE_TO_ARRIVAL[0],
      r: HOUSE_TO_ARRIVAL[1],
      label: 'The door to the arrival island',
      onPress: toArrival,
    },
    {
      c: HOUSE_TO_GARDEN[0],
      r: HOUSE_TO_GARDEN[1],
      label: 'The door to the garden',
      onPress: toGarden,
    },
    ...HOUSE_SEATS.map(([c, r]) => ({
      c,
      r,
      label: `Ledge ${c}, ${r}`,
      onPress: () => walkTo([c, r]),
    })),
  ];
  const spots: Spot[] = [
    { c: fountain.c, r: fountain.r, lift: 1, label: 'The fountain (settings)', onPress: settings },
    ...(focused ? [] : ways),
  ];

  // The session's seat is taken just before it starts, so nobody else gets it.
  const takeSeat = async () => {
    await api.takeSeat(place.cell[0], place.cell[1]);
    await seats.refresh();
  };

  return (
    <IslandScreen
      map={map}
      ambience="indoors"
      people={people}
      spots={spots}
      onTap={onTap}
      title="The house"
      hint={
        focused
          ? 'The fountain is settings.'
          : 'Left door: arrival. Right door: garden. The fountain is settings.'
      }
      detail={focused ? undefined : `${me.chips} chips`}
    >
      {focused || (onLedge && !place.walking) ? (
        <StudyPanel me={me} setMe={setMe} refresh={refresh} beforeStart={takeSeat} verb="Focus" />
      ) : (
        <Panel>
          <Body>Tap a ledge to choose where you&apos;ll sit.</Body>
        </Panel>
      )}
      {open && <IslandSheet open={open} onClose={() => setOpen(null)} />}
      {note && <Toast key={note} text={note} onDone={clearNote} />}
    </IslandScreen>
  );
}
