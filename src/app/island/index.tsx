import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { playSound } from '@/audio/sound';
import { Toast } from '@/components/Chrome';
import { IslandScreen } from '@/island/IslandScreen';
import { IslandSheet, type Open } from '@/island/Sheets';
import { useIsland } from '@/island/useIsland';
import type { Tap } from '@/iso/IsoView';
import { api } from '@/lib/api';
import { ARRIVAL_OUT, ARRIVAL_START, ARRIVAL_THINGS } from '@/world/islandMap';
import { useWorld } from '@/world/World';

/** The arrival island: stone, storm, the house, the noticeboard and the plinth. */
export default function Arrival() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { me, setMe } = useWorld();
  const router = useRouter();
  const { map, people, walkTo } = useIsland(
    'arrival',
    from === 'house' ? ARRIVAL_OUT : ARRIVAL_START
  );
  const [open, setOpen] = useState<Open | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const clearNote = useCallback(() => setNote(null), []);

  // Only if you're already at work: looking at the island doesn't clock you in.
  const outside = me.status === 'absent' || me.place === 'outside';
  useEffect(() => {
    if (!outside) api.setPlace('outside').then(setMe, () => {});
  }, [outside, setMe]);

  const goIn = () =>
    walkTo(ARRIVAL_THINGS.door.stand, () => {
      playSound('door');
      api.setPlace('office').then(
        (next) => {
          setMe(next);
          router.replace('/island/house?from=arrival');
        },
        (e: Error) => setNote(e.message)
      );
    });
  const friends = () => walkTo(ARRIVAL_THINGS.board.stand, () => setOpen('friends'));
  const settings = () => walkTo(ARRIVAL_THINGS.sign.stand, () => setOpen('settings'));

  const onTap = ({ tile, object }: Tap) => {
    if (tile?.kind === 'door') return goIn();
    if (tile?.walkable) return walkTo([tile.c, tile.r]);
    if (object?.kind === 'house') goIn();
    else if (object?.kind === 'board') friends();
    else if (object?.kind === 'sign') settings();
  };

  const [dc, dr] = ARRIVAL_THINGS.door.at;
  const [bc, br] = ARRIVAL_THINGS.board.at;
  const [sc, sr] = ARRIVAL_THINGS.sign.at;

  return (
    <IslandScreen
      map={map}
      ambience="quiet"
      people={people}
      onTap={onTap}
      spots={[
        { c: dc, r: dr, label: 'The door into the house', onPress: goIn },
        { c: bc, r: br, lift: 1, label: 'The noticeboard (friends)', onPress: friends },
        { c: sc, r: sr, lift: 1, label: 'The plinth (settings)', onPress: settings },
      ]}
      title="Namaste Focused · नमस्कार लक्ष्यम्"
      hint="Tap to walk. The door goes in, the board is your friends, the plinth is settings."
      detail={`${me.chips} chips`}
    >
      {open && <IslandSheet open={open} onClose={() => setOpen(null)} />}
      {note && <Toast key={note} text={note} onDone={clearNote} />}
    </IslandScreen>
  );
}
