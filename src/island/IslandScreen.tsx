import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PanelContext, ToneContext, usePageBackground } from '@/art/Scene';
import { useAmbience, type Ambience } from '@/audio/sound';
import { IsoView, type Mark, type Spot, type Tap, type Walker } from '@/iso/IsoView';
import type { IsoMap } from '@/iso/map';
import { pit, sea, STORM } from '@/iso/palette';
import { TESTING } from '@/lib/testing';
import { tones } from '@/lib/theme';
import { useConditions } from '@/weather/useConditions';

/** On your own machine the Test button sits top left, so the words start below it. */
const TEST_BUTTON = 40;

/**
 * A place on the island: the picture, filling the screen above whatever panel
 * is up, with a line or two of words over the top. `children` are the panels
 * and sheets.
 */
export function IslandScreen({
  map,
  ambience,
  people,
  marks,
  spots,
  onTap,
  title,
  hint,
  detail,
  children,
}: {
  map: IsoMap;
  ambience: Ambience;
  people: Walker[];
  marks?: Mark[];
  spots?: Spot[];
  onTap?: (tap: Tap) => void;
  title: string;
  hint?: ReactNode;
  /** Top right, in plain words: your chips, or your break. */
  detail?: ReactNode;
  children?: ReactNode;
}) {
  useAmbience(ambience);
  const conditions = useConditions();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [panel, setPanel] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  const { light } = conditions;
  const water = map.name === 'house' ? pit : map.name === 'arrival' ? STORM.sea : sea;
  const ground = water(light.daylight).bottom;
  usePageBackground(ground, light.tint);
  const tone = light.daylight < 0.4 ? tones.night : tones.day;

  return (
    <ToneContext value={tone}>
      <View style={[styles.root, { backgroundColor: ground }]} onLayout={onLayout}>
        {size.width > 0 && (
          <IsoView
            map={map}
            width={size.width}
            height={Math.max(1, size.height - panel)}
            people={people}
            marks={marks}
            spots={spots}
            onTap={onTap}
            light={light}
            conditions={conditions}
          />
        )}
        <View
          pointerEvents="none"
          style={[styles.top, { top: insets.top + (TESTING ? TEST_BUTTON : 8) }]}
        >
          <View style={[styles.words, { backgroundColor: tone.panel }]}>
            <Text style={[styles.title, { color: tone.text }]}>{title}</Text>
            {hint ? <Text style={[styles.hint, { color: tone.muted }]}>{hint}</Text> : null}
          </View>
          {detail ? (
            <View style={[styles.words, styles.detail, { backgroundColor: tone.panel }]}>
              <Text style={[styles.hint, { color: tone.text }]}>{detail}</Text>
            </View>
          ) : null}
        </View>
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <PanelContext value={setPanel}>{children}</PanelContext>
        </View>
      </View>
    </ToneContext>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  top: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  words: { flexShrink: 1, borderRadius: 14, paddingVertical: 7, paddingHorizontal: 12 },
  detail: { flexShrink: 0 },
  title: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 12, lineHeight: 17 },
});
