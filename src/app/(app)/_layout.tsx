import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BetaBanner } from '@/components/BetaBanner';
import { Toast } from '@/components/Chrome';
import { TestPanel } from '@/components/TestPanel';
import { getPrefs, loadPrefs } from '@/lib/prefs';
import { BACKDROP } from '@/lib/theme';
import { useInviteOnArrival, usePayoutPrompt } from '@/world/arrival';
import { useWorld, WorldProvider } from '@/world/World';

export default function AppLayout() {
  // If this device last used the island, open there instead.
  const [island, setIsland] = useState<boolean | null>(null);
  useEffect(() => {
    loadPrefs().then(() => setIsland(getPrefs().island));
  }, []);
  if (island === null) return null;
  if (island) return <Redirect href="/island" />;
  return (
    <WorldProvider>
      <World />
    </WorldProvider>
  );
}

function World() {
  const pathname = usePathname();
  const [note, clearNote] = useInviteOnArrival('/office');
  return (
    <View style={styles.fill}>
      {/* Not in the office, which is for studying. Every session runs there,
          and in hard mode on a phone, opening WhatsApp mid-session would stop it. */}
      <BetaBanner hidden={pathname === '/office'}>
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
  usePayoutPrompt('/payout');

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        gestureEnabled: false,
        contentStyle: { backgroundColor: BACKDROP },
      }}
    >
      {/* While a session runs, the office is the only place that exists: the
          other screens leave the navigator, so links and Back can't reach them. */}
      <Stack.Protected guard={!studying}>
        <Stack.Screen name="index" />
        <Stack.Screen name="payout" />
        <Stack.Screen name="garden" />
        <Stack.Screen name="shop" />
        <Stack.Screen name="friends" />
      </Stack.Protected>
      <Stack.Screen name="office" />
    </Stack>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
