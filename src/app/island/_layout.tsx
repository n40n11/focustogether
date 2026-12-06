import { Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { BetaBanner } from '@/components/BetaBanner';
import { Toast } from '@/components/Chrome';
import { TestPanel } from '@/components/TestPanel';
import { IslandLink } from '@/island/link';
import { loadPrefs, setPrefs } from '@/lib/prefs';
import { BACKDROP } from '@/lib/theme';
import { useInviteOnArrival, usePayoutPrompt } from '@/world/arrival';
import { useWorld, WorldProvider } from '@/world/World';

/**
 * The island trial: the same accounts, chips and friends as the old places
 * (src/app/(app)), in a new look. See docs/PLAN.md.
 */
export default function IslandLayout() {
  // This device opens here from now on, until you switch back in settings.
  useEffect(() => {
    loadPrefs().then(() => setPrefs({ island: true }));
  }, []);
  return (
    <WorldProvider>
      <IslandLink>
        <World />
      </IslandLink>
    </WorldProvider>
  );
}

function World() {
  const pathname = usePathname();
  const [note, clearNote] = useInviteOnArrival('/island/house');
  return (
    <View style={styles.fill}>
      {/* Not in the house, which is for studying (as with the old office). */}
      <BetaBanner hidden={pathname === '/island/house'}>
        <Places />
      </BetaBanner>
      <TestPanel />
      {note && <Toast key={note} text={note} onDone={clearNote} />}
    </View>
  );
}

function Places() {
  const { me } = useWorld();
  const studying = me.status === 'focused';
  usePayoutPrompt('/island/payout');
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        gestureEnabled: false,
        contentStyle: { backgroundColor: BACKDROP },
      }}
    >
      {/* While a session runs, the house is the only place there is. */}
      <Stack.Protected guard={!studying}>
        <Stack.Screen name="index" />
        <Stack.Screen name="garden" />
        <Stack.Screen name="payout" />
      </Stack.Protected>
      <Stack.Screen name="house" />
    </Stack>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
