import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useTone } from '@/art/Scene';
import { playSound } from '@/audio/sound';
import { Button } from '@/components/Button';
import { Body, Muted, Panel, Toast } from '@/components/Chrome';
import { Countdown } from '@/components/Countdown';
import { IslandScreen } from '@/island/IslandScreen';
import { useIsland } from '@/island/useIsland';
import { api } from '@/lib/api';
import { cancelSessionEnd } from '@/lib/notifications';
import { HOUSE_START } from '@/world/houseMap';
import { markPayoutSeen, useWorld } from '@/world/World';

/** A session done: what it earned, and where next. */
export default function Payout() {
  const { me, setMe } = useWorld();
  const router = useRouter();
  const { map, people } = useIsland('house', HOUSE_START);
  const session = me.status === 'on_break' ? me.last_completed : null;
  const sessionId = session?.id;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const clearNote = useCallback(() => setNote(null), []);

  useEffect(() => {
    if (sessionId === undefined) return;
    markPayoutSeen(sessionId);
    playSound('chime');
  }, [sessionId]);

  const goHome = async () => {
    setBusy(true);
    try {
      setMe(await api.goHome());
      cancelSessionEnd();
      router.replace('/island');
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <IslandScreen map={map} ambience="indoors" people={people} title="Session done">
      <Panel>
        {session ? (
          <>
            <Earned chips={session.chips} />
            <Muted style={styles.center}>{`${session.duration_min} minutes studied`}</Muted>
            {me.break_ends_at && (
              <Body style={styles.center}>
                {`You've earned a ${session.break_min} min break. `}
                <Countdown until={me.break_ends_at} minutes />
                {' left.'}
              </Body>
            )}
            <Button title="Take a break" onPress={() => router.replace('/island/garden')} />
            <Button title="Go home" variant="quiet" onPress={goHome} disabled={busy} />
          </>
        ) : (
          <>
            <Body>{"There's nothing to collect right now."}</Body>
            <Button title="Back to the island" onPress={() => router.replace('/island')} />
          </>
        )}
      </Panel>
      {note && <Toast key={note} text={note} onDone={clearNote} />}
    </IslandScreen>
  );
}

function Earned({ chips }: { chips: number }) {
  const tone = useTone();
  return <Text style={[styles.earned, { color: tone.chip }]}>+{chips} chips</Text>;
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  earned: { fontSize: 30, fontWeight: '600', textAlign: 'center' },
});
