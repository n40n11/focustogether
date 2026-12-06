import { Component, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { playSound, useAmbience, useSound } from '@/audio/sound';
import type { Ambience } from '@/audio/types';
import { tones } from '@/lib/theme';
import {
  CATALOGUE,
  GROUPS,
  initialValues,
  type Control,
  type Entry,
  type Group,
  type Values,
} from './catalogue';

const T = tones.day;

/** One broken piece of art shouldn't blank the page. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Text style={{ color: T.danger, fontSize: 12, padding: 8 }}>This one won&apos;t draw.</Text>
    ) : (
      this.props.children
    );
  }
}

function Preview({
  entry,
  values,
  zoom,
  dark,
  max,
}: {
  entry: Entry;
  values: Values;
  zoom: number;
  dark: boolean;
  /** Shrink to fit this width if it would be wider. */
  max?: number;
}) {
  const scale = max ? Math.min(zoom, max / entry.w) : zoom;
  const size = { w: entry.w, h: entry.h };
  return (
    <View
      style={{
        width: entry.w * scale,
        height: entry.h * scale,
        backgroundColor: dark ? '#2a2f3b' : '#e9e4d8',
        borderRadius: 6,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: entry.w,
          height: entry.h,
          transform: [{ scale }],
          transformOrigin: '0 0',
        }}
      >
        <Guard>{entry.render?.(values, size)}</Guard>
      </View>
    </View>
  );
}

function Button({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={{
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 6,
        backgroundColor: on ? T.accent : T.raised,
        borderWidth: 1,
        borderColor: T.line,
      }}
    >
      <Text style={{ color: on ? T.accentText : T.text, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

function ControlRow({
  control,
  value,
  onChange,
}: {
  control: Control;
  value: string | number;
  onChange: (v: string | number) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: T.muted, fontSize: 12 }}>
        {control.label}
        {control.kind === 'range' ? `: ${value}` : ''}
      </Text>
      {control.kind === 'options' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {control.options.map((o) => (
            <Button key={o} label={o} on={o === value} onPress={() => onChange(o)} />
          ))}
        </View>
      ) : (
        <input
          type="range"
          aria-label={control.label}
          min={control.min}
          max={control.max}
          step={control.step}
          value={Number(value)}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ width: '100%' }}
        />
      )}
    </View>
  );
}

function playEntry(e: Entry, setAmbience: (a: Ambience) => void) {
  if (!e.play) return;
  if ('sfx' in e.play) playSound(e.play.sfx);
  else setAmbience(e.play.ambience);
}

export default function Studio() {
  const sound = useSound();
  const { width: screenWidth } = useWindowDimensions();
  const [group, setGroup] = useState<Group>('items');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [values, setValues] = useState<Values>({});
  const [zoom, setZoom] = useState(2);
  const [dark, setDark] = useState(false);
  const [ambience, setAmbience] = useState<Ambience>('quiet');
  useAmbience(ambience);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOGUE.filter(
      (e) =>
        (q ? true : e.group === group) &&
        (!q || `${e.name} ${e.id} ${e.facts.map((f) => f[1]).join(' ')}`.toLowerCase().includes(q))
    );
  }, [group, query]);

  const open = CATALOGUE.find((e) => e.id === openId) ?? null;
  const current = GROUPS.find((g) => g.id === group)!;

  const choose = (e: Entry) => {
    setOpenId(e.id);
    setValues(initialValues(e));
    // Big scenes open at full size; small pieces are magnified.
    setZoom(e.w >= 300 ? 1 : 2);
    playEntry(e, setAmbience);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f1ede4', flexDirection: 'row' }}>
      <View style={{ width: 200, padding: 16, gap: 8, borderRightWidth: 1, borderColor: T.line }}>
        <Text style={{ color: T.text, fontSize: 18, fontWeight: '600' }}>Asset studio</Text>
        <Text style={{ color: T.muted, fontSize: 12, marginBottom: 8 }}>
          Everything the game draws and plays.
        </Text>
        {GROUPS.map((g) => (
          <Button
            key={g.id}
            label={`${g.name} (${CATALOGUE.filter((e) => e.group === g.id).length})`}
            on={!query && g.id === group}
            onPress={() => {
              setQuery('');
              setGroup(g.id);
            }}
          />
        ))}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search all"
          accessibilityLabel="Search all"
          placeholderTextColor={T.muted}
          style={{
            marginTop: 8,
            padding: 8,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: T.line,
            backgroundColor: T.raised,
            color: T.text,
          }}
        />
        {!sound.unlocked && (
          <Text style={{ color: T.muted, fontSize: 12, marginTop: 8 }}>
            Sound starts after your first tap.
          </Text>
        )}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Text style={{ color: T.text, fontSize: 16, fontWeight: '600' }}>
          {query ? `Matching "${query}"` : current.name}
        </Text>
        {!query && <Text style={{ color: T.muted, fontSize: 13 }}>{current.note}</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {shown.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={e.name}
              onPress={() => choose(e)}
              style={{
                width: 148,
                padding: 8,
                gap: 6,
                borderRadius: 8,
                backgroundColor: T.raised,
                borderWidth: 1,
                borderColor: e.id === openId ? T.accent : T.line,
              }}
            >
              {e.render ? (
                <Preview entry={e} values={initialValues(e)} zoom={2} dark={false} max={130} />
              ) : (
                <View
                  style={{
                    height: 56,
                    borderRadius: 6,
                    backgroundColor: '#e9e4d8',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: T.muted, fontSize: 13 }}>Play</Text>
                </View>
              )}
              <Text style={{ color: T.text, fontSize: 13 }}>{e.name}</Text>
            </Pressable>
          ))}
          {shown.length === 0 && <Text style={{ color: T.muted }}>Nothing matches that.</Text>}
        </View>
      </ScrollView>

      {open && (
        <ScrollView
          style={{
            // Wide enough for the picture, but never most of the screen.
            width: Math.max(340, Math.min(open.w * zoom + 40, screenWidth * 0.66)),
            borderLeftWidth: 1,
            borderColor: T.line,
            backgroundColor: T.panel,
          }}
          contentContainerStyle={{ padding: 16, gap: 14 }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: T.text, fontSize: 16, fontWeight: '600', flex: 1 }}>
              {open.name}
            </Text>
            <Button label="Close" onPress={() => setOpenId(null)} />
          </View>

          {open.render && (
            <>
              <ScrollView horizontal>
                <Preview entry={open} values={values} zoom={zoom} dark={dark} />
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {[1, 2, 3, 4].map((z) => (
                  <Button key={z} label={`${z}x`} on={zoom === z} onPress={() => setZoom(z)} />
                ))}
                <Button
                  label={dark ? 'Dark backdrop' : 'Light backdrop'}
                  onPress={() => setDark(!dark)}
                />
              </View>
            </>
          )}
          {open.play && <Button label="Play again" onPress={() => playEntry(open, setAmbience)} />}

          {(open.controls ?? []).map((c) => (
            <ControlRow
              key={c.key}
              control={c}
              value={values[c.key]}
              onChange={(v) => setValues((old) => ({ ...old, [c.key]: v }))}
            />
          ))}

          <View style={{ gap: 4 }}>
            {open.facts.map(([k, v]) => (
              <Text key={k} style={{ color: T.text, fontSize: 13 }}>
                <Text style={{ color: T.muted }}>{k}: </Text>
                {v}
              </Text>
            ))}
            <Text style={{ color: T.muted, fontSize: 12, marginTop: 6 }}>{open.source}</Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
