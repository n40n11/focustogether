import { StyleSheet, Text, View } from 'react-native';

import { ItemIcon } from '@/art/ItemIcon';
import { useTone } from '@/art/Scene';
import { Button } from '@/components/Button';
import { ChipIcon, Muted } from '@/components/Chrome';
import { SMOKE_MINUTES, type ShopItem } from '@/lib/api';
import { itemInfo } from '@/lib/catalog';
import { formatHours } from '@/lib/time';

/** One thing in the shed: what it is, its price, and buying it. */
export function ShopRow({
  item,
  chips,
  busy,
  onBuy,
}: {
  item: ShopItem;
  chips: number;
  busy: boolean;
  onBuy: () => void;
}) {
  const tone = useTone();
  const oneOff = item.kind === 'vehicle' || item.kind === 'desk';
  const owned = oneOff && item.owned > 0;
  const detail =
    item.kind === 'seed'
      ? `${item.pack_size} seeds, one plant each · ripe in ${formatHours(item.grow_hours ?? 0)}, sooner if watered · ${item.yield === 1 ? 'one' : item.yield} to pick per plant`
      : item.kind === 'cigarette'
        ? `Pack of ${item.pack_size} · each burns for ${SMOKE_MINUTES} minutes`
        : null;
  return (
    <View style={[styles.row, { borderColor: tone.line }]}>
      <ItemIcon slug={item.slug} />
      <View style={styles.rowText}>
        <Text style={{ color: tone.text, fontSize: 15, fontWeight: '600' }}>{item.name}</Text>
        {detail && <Muted>{detail}</Muted>}
        {!oneOff && item.owned > 0 && <Muted>{`You have ${item.owned}`}</Muted>}
      </View>
      {owned ? (
        <Muted>Yours</Muted>
      ) : (
        <View style={styles.buy}>
          <View style={styles.price}>
            <ChipIcon size={11} />
            <Text style={{ color: tone.chip, fontWeight: '600' }}>{item.price}</Text>
          </View>
          <Button
            title="Buy"
            small
            variant="quiet"
            onPress={onBuy}
            disabled={busy || chips < item.price}
            accessibilityLabel={`Buy ${itemInfo(item.slug).name} for ${item.price} chips`}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
  buy: { alignItems: 'flex-end', gap: 6 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
