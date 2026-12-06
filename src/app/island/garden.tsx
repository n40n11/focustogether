import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { playSound } from '@/audio/sound';
import { Toast } from '@/components/Chrome';
import { Countdown } from '@/components/Countdown';
import { IslandScreen } from '@/island/IslandScreen';
import { IslandSheet, type Open } from '@/island/Sheets';
import { useIsland } from '@/island/useIsland';
import type { Tap } from '@/iso/IsoView';
import { api } from '@/lib/api';
import { GARDEN_OUT, GARDEN_THINGS } from '@/world/islandMap';
import { useWorld } from '@/world/World';

/** The garden island, for breaks: walking about, friends, and the shed. */
export default function Garden() {
  const { me, setMe } = useWorld();
  const router = useRouter();
  const { map, people, walkTo } = useIsland('garden', GARDEN_OUT);
  const [open, setOpen] = useState<Open | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const clearNote = useCallback(() => setNote(null), []);

  const there = me.status === 'absent' || me.place === 'garden';
  useEffect(() => {
    if (!there) api.setPlace('garden').then(setMe, () => {});
  }, [there, setMe]);

  const goIn = () =>
    walkTo(GARDEN_THINGS.door.stand, () => {
      playSound('door');
      api.setPlace('office').then(
        (next) => {
          setMe(next);
          router.replace('/island/house?from=garden');
        },
        (e: Error) => setNote(e.message)
      );
    });
  const shed = () => walkTo(GARDEN_THINGS.shed.stand, () => setOpen('shed'));

  const onTap = ({ tile, object }: Tap) => {
    if (tile?.kind === 'door') return goIn();
    if (tile?.walkable) return walkTo([tile.c, tile.r]);
    if (object?.kind === 'house') goIn();
    else if (object?.kind === 'shed') shed();
  };

  const [dc, dr] = GARDEN_THINGS.door.at;
  const [sc, sr] = GARDEN_THINGS.shed.at;

  return (
    <IslandScreen
      map={map}
      ambience="garden"
      people={people}
      onTap={onTap}
      spots={[
        { c: dc, r: dr, label: 'The door into the house', onPress: goIn },
        { c: sc, r: sr, lift: 1, label: 'The pavilion (the shed)', onPress: shed },
      ]}
      title="The garden"
      hint="Tap to walk. The door goes back in; the pavilion is the shed."
      detail={
        me.status === 'on_break' && me.break_ends_at ? (
          <>
            <Countdown until={me.break_ends_at} minutes />
            {' of break left'}
          </>
        ) : (
          `${me.chips} chips`
        )
      }
    >
      {open && <IslandSheet open={open} onClose={() => setOpen(null)} />}
      {note && <Toast key={note} text={note} onDone={clearNote} />}
    </IslandScreen>
  );
}
