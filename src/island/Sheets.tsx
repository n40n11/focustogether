import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTone } from '@/art/Scene';
import { playSound } from '@/audio/sound';
import { Muted, Sheet } from '@/components/Chrome';
import { Noticeboard } from '@/components/Noticeboard';
import { SettingsSheet } from '@/components/Settings';
import { ShopRow } from '@/components/ShopRow';
import { api, type Shop, type ShopItem } from '@/lib/api';
import { useWorld } from '@/world/World';

export type Open = 'settings' | 'friends' | 'shed';

/** What the island's things open: the plinth, the noticeboard and the pavilion. */
export function IslandSheet({ open, onClose }: { open: Open; onClose: () => void }) {
  if (open === 'settings') return <SettingsSheet onClose={onClose} />;
  if (open === 'friends') {
    return (
      <Sheet title="The noticeboard" onClose={onClose}>
        <View style={styles.board}>
          <Noticeboard />
        </View>
      </Sheet>
    );
  }
  return <Shed onClose={onClose} />;
}

/** The pavilion: seeds, for now. Desks and vehicles belong to the old game. */
function Shed({ onClose }: { onClose: () => void }) {
  const tone = useTone();
  const { me, refresh } = useWorld();
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api.getShop().then(setShop, (e: Error) => setError(e.message));
  }, []);

  const buy = async (item: ShopItem) => {
    setBusy(item.slug);
    setError(null);
    try {
      setShop(await api.buy(item.slug));
      playSound('coin');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet title="The shed" onClose={onClose}>
      <Muted>{`You have ${me.chips} chips. For now, seeds are planted in the old game's garden.`}</Muted>
      {error && <Text style={{ color: tone.danger }}>{error}</Text>}
      {!shop ? (
        !error && <ActivityIndicator color={tone.muted} />
      ) : (
        <ScrollView style={styles.list}>
          {shop.items
            .filter((i) => i.kind === 'seed')
            .map((item) => (
              <ShopRow
                key={item.slug}
                item={item}
                chips={shop.chips}
                busy={busy === item.slug}
                onBuy={() => buy(item)}
              />
            ))}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  board: { flexShrink: 1, gap: 10 },
  list: { flexShrink: 1 },
});
