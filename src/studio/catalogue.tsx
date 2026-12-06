import type { ReactNode } from 'react';
import { View } from 'react-native';

import {
  Bench,
  Bin,
  Hedge,
  MarketTable,
  Plant,
  PostBox,
  RaisedBed,
  Shed,
  Sign,
} from '@/art/Garden';
import { ItemIcon } from '@/art/ItemIcon';
import { DeskItem, PottedPlant } from '@/art/Office';
import { Person } from '@/art/People';
import { Box } from '@/art/primitives';
import { Bike, Car } from '@/art/Vehicles';
import { WeatherLayer } from '@/art/Weather';
import { AMBIENCES, SFX_NAMES, SFX_NOTES, type Ambience, type Sfx } from '@/audio/types';
import type { Plot } from '@/lib/api';
import { ITEMS } from '@/lib/catalog';
import { COLOURS, HAIRSTYLES, HAIR_COLOURS, SKINS, type Hairstyle } from '@/lib/looks';
import { PRESETS } from '@/weather/conditions';
import { lightAt } from '@/weather/light';
import { describe } from '@/weather/weather';

import { islandEntries } from './island';

export type Group = 'items' | 'people' | 'places' | 'island' | 'weather' | 'sound';

export const GROUPS: { id: Group; name: string; note: string }[] = [
  { id: 'items', name: 'Items', note: 'What the shed sells, and what the garden grows.' },
  { id: 'people', name: 'People', note: 'Looks, hair and poses.' },
  { id: 'places', name: 'Office and garden', note: 'Furniture, plants and garden pieces.' },
  {
    id: 'island',
    name: 'Island',
    note: 'Tiles, the house, the garden and the people on them, drawn isometrically. Tap a walk entry to move about it.',
  },
  { id: 'weather', name: 'Weather', note: 'The six kinds of weather, at any hour.' },
  { id: 'sound', name: 'Sound', note: 'One-shots and soundscapes, all made in the browser.' },
];

export type Control =
  | { key: string; label: string; kind: 'options'; options: string[]; initial: string }
  | {
      key: string;
      label: string;
      kind: 'range';
      min: number;
      max: number;
      step: number;
      initial: number;
    };

export type Values = Record<string, string | number>;

export type Entry = {
  id: string;
  group: Group;
  name: string;
  /** Where it's drawn or defined, for finding it in the code. */
  source: string;
  /** Facts about it, shown beside the preview. */
  facts: [string, string][];
  /** The size of the box it's drawn in, in stage units. Draw at its centre. */
  w: number;
  h: number;
  controls?: Control[];
  render?: (v: Values, size: { w: number; h: number }) => ReactNode;
  /** Sounds have no picture: this plays them. */
  play?: { sfx: Sfx } | { ambience: Ambience };
};

/**
 * What the shed charges. The client doesn't know prices (they live in
 * public.items), so these are copied from supabase/migrations/0002_game.sql
 * and no later migration changes them. Produce can't be bought.
 */
export const PRICES: Record<string, { price: number | null; pack: number }> = {
  bike: { price: 60, pack: 1 },
  hatchback: { price: 300, pack: 1 },
  estate: { price: 500, pack: 1 },
  campervan: { price: 800, pack: 1 },
  roadster: { price: 1200, pack: 1 },
  mug: { price: 10, pack: 1 },
  duck: { price: 15, pack: 1 },
  succulent: { price: 20, pack: 1 },
  photo: { price: 30, pack: 1 },
  lamp: { price: 40, pack: 1 },
  lava_lamp: { price: 60, pack: 1 },
  radio: { price: 80, pack: 1 },
  bonsai: { price: 150, pack: 1 },
  radish_seeds: { price: 6, pack: 3 },
  carrot_seeds: { price: 8, pack: 3 },
  sunflower_seeds: { price: 10, pack: 3 },
  strawberry_seeds: { price: 12, pack: 3 },
  tomato_seeds: { price: 15, pack: 3 },
  pumpkin_seeds: { price: 25, pack: 3 },
  radish: { price: null, pack: 1 },
  carrot: { price: null, pack: 1 },
  sunflower: { price: null, pack: 1 },
  strawberry: { price: null, pack: 1 },
  tomato: { price: null, pack: 1 },
  pumpkin: { price: null, pack: 1 },
  cigarette: { price: 8, pack: 5 },
};

const CROPS = ['radish', 'carrot', 'sunflower', 'strawberry', 'tomato', 'pumpkin'];
const CARS = ['hatchback', 'estate', 'campervan', 'roadster'];
const DESK_ITEMS = Object.keys(ITEMS).filter((s) => ITEMS[s].kind === 'desk');

const num = (v: Values, k: string) => Number(v[k]);

function priceFact(slug: string): [string, string] {
  const p = PRICES[slug];
  if (!p) return ['Price', 'not listed'];
  if (p.price === null) return ['Price', 'not for sale (grown, then sold on stalls)'];
  return ['Price', p.pack > 1 ? `${p.price} chips for ${p.pack}` : `${p.price} chips`];
}

const items: Entry[] = Object.entries(ITEMS).map(([slug, info]) => ({
  id: `item-${slug}`,
  group: 'items',
  name: info.name,
  source: 'src/lib/catalog.ts, src/art/ItemIcon.tsx',
  facts: [['Slug', slug], ['Kind', info.kind], ['Colour', info.colour], priceFact(slug)],
  w: 120,
  h: 120,
  controls: [
    { key: 'size', label: 'Size', kind: 'range', min: 24, max: 112, step: 4, initial: 88 },
  ],
  render: (v) => (
    <View
      style={{ position: 'absolute', left: 60 - num(v, 'size') / 2, top: 60 - num(v, 'size') / 2 }}
    >
      <ItemIcon slug={slug} size={num(v, 'size')} />
    </View>
  ),
}));

const vehicles: Entry[] = [
  ...CARS.map<Entry>((model) => ({
    id: `car-${model}`,
    group: 'items',
    name: `${ITEMS[model].name}, parked`,
    source: 'src/art/Vehicles.tsx (Car)',
    facts: [['Slug', model], ['Colour', ITEMS[model].colour], priceFact(model)],
    w: 100,
    h: 120,
    controls: [
      { key: 'health', label: 'Health', kind: 'range', min: 0, max: 100, step: 5, initial: 100 },
    ],
    render: (v) => <Car model={model} x={50} y={100} health={num(v, 'health')} />,
  })),
  {
    id: 'bike-parked',
    group: 'items',
    name: 'Bicycle, parked',
    source: 'src/art/Vehicles.tsx (Bike)',
    facts: [['Slug', 'bike'], ['Colour', ITEMS.bike.colour], priceFact('bike')],
    w: 100,
    h: 100,
    controls: [
      { key: 'health', label: 'Health', kind: 'range', min: 0, max: 100, step: 5, initial: 100 },
    ],
    render: (v) => <Bike x={50} y={86} health={num(v, 'health')} />,
  },
];

const people: Entry[] = HAIRSTYLES.map<Entry>((style) => ({
  id: `person-${style}`,
  group: 'people',
  name: `Person, ${style} hair`,
  source: 'src/art/People.tsx, src/lib/looks.ts',
  facts: [
    ['Hairstyle', style],
    ['Skin tones', String(SKINS.length)],
    ['Shirt colours', String(COLOURS.length)],
    ['Hair colours', String(HAIR_COLOURS.length)],
  ],
  w: 70,
  h: 80,
  controls: [
    {
      key: 'skin',
      label: 'Skin',
      kind: 'options',
      options: SKINS.map((s) => s.name),
      initial: SKINS[0].name,
    },
    {
      key: 'colour',
      label: 'Shirt',
      kind: 'options',
      options: COLOURS.map((s) => s.name),
      initial: COLOURS[0].name,
    },
    {
      key: 'hair',
      label: 'Hair colour',
      kind: 'options',
      options: HAIR_COLOURS.map((s) => s.name),
      initial: HAIR_COLOURS[0].name,
    },
    {
      key: 'pose',
      label: 'Pose',
      kind: 'options',
      options: ['stand', 'sit', 'bench'],
      initial: 'stand',
    },
  ],
  render: (v) => (
    <Person
      username="studio"
      x={35}
      y={68}
      pose={v.pose as 'stand' | 'sit' | 'bench'}
      looks={{
        skin: Math.max(
          0,
          SKINS.findIndex((s) => s.name === v.skin)
        ),
        colour: Math.max(
          0,
          COLOURS.findIndex((s) => s.name === v.colour)
        ),
        hair: style as Hairstyle,
        hair_colour: Math.max(
          0,
          HAIR_COLOURS.findIndex((s) => s.name === v.hair)
        ),
      }}
    />
  ),
}));

const deskThings: Entry[] = DESK_ITEMS.map((slug) => ({
  id: `desk-${slug}`,
  group: 'places',
  name: `${ITEMS[slug].name}, on a desk`,
  source: 'src/art/Office.tsx (DeskItem)',
  facts: [['Slug', slug], priceFact(slug)],
  w: 120,
  h: 110,
  controls: [
    { key: 'scale', label: 'Scale', kind: 'range', min: 1, max: 5, step: 0.5, initial: 3 },
  ],
  render: (v) => <DeskItem item={slug} x={60} y={80} scale={num(v, 'scale')} />,
}));

const crops: Entry[] = CROPS.map((crop) => ({
  id: `plant-${crop}`,
  group: 'places',
  name: `${ITEMS[crop].name}, growing`,
  source: 'src/art/Garden.tsx (Plant)',
  facts: [
    ['Slug', crop],
    ['Seed', `${crop}_seeds`],
    ['Colour', ITEMS[crop].colour],
  ],
  w: 100,
  h: 100,
  controls: [
    { key: 'progress', label: 'Growth', kind: 'range', min: 0, max: 1, step: 0.05, initial: 1 },
    {
      key: 'look',
      label: 'Look',
      kind: 'options',
      options: ['fresh', 'over', 'withered'],
      initial: 'fresh',
    },
  ],
  render: (v) => (
    <Plant
      crop={crop}
      progress={num(v, 'progress')}
      ripe={num(v, 'progress') >= 1}
      look={v.look as 'fresh' | 'over' | 'withered'}
      x={50}
      y={80}
    />
  ),
}));
const bedPlants = (crop: string, count: number, watered: boolean): Plot[] =>
  Array.from({ length: count }, (_, spot) => ({
    bed: 0,
    spot,
    crop,
    progress: 1,
    grow_hours: 1,
    yield: 1,
    ripe: true,
    withered: false,
    planted_at: '',
    ripe_at: '',
    withers_at: '',
    watered,
    dry_at: null,
  }));

const pieces: Entry[] = [
  {
    id: 'bed',
    group: 'places',
    name: 'Raised bed',
    source: 'src/art/Garden.tsx (RaisedBed)',
    facts: [['Holds', 'four plants']],
    w: 120,
    h: 90,
    controls: [
      { key: 'crop', label: 'Crop', kind: 'options', options: CROPS, initial: 'tomato' },
      { key: 'plants', label: 'Plants', kind: 'range', min: 0, max: 4, step: 1, initial: 4 },
      { key: 'wet', label: 'Soil', kind: 'options', options: ['dry', 'watered'], initial: 'dry' },
    ],
    render: (v) => (
      <RaisedBed
        x={32}
        y={22}
        plants={bedPlants(String(v.crop), num(v, 'plants'), v.wet === 'watered')}
        wet={v.wet === 'watered'}
        now={0}
      />
    ),
  },
  {
    id: 'shed',
    group: 'places',
    name: 'Shed',
    source: 'src/art/Garden.tsx',
    facts: [['Sells', 'seeds, and repairs vehicles']],
    w: 130,
    h: 120,
    render: () => <Shed x={23} y={14} />,
  },
  {
    id: 'bench',
    group: 'places',
    name: 'Bench',
    source: 'src/art/Garden.tsx',
    facts: [],
    w: 100,
    h: 70,
    render: () => <Bench x={20} y={20} />,
  },
  {
    id: 'hedge',
    group: 'places',
    name: 'Hedge',
    source: 'src/art/Garden.tsx',
    facts: [],
    w: 60,
    h: 140,
    controls: [
      { key: 'h', label: 'Height', kind: 'range', min: 40, max: 120, step: 10, initial: 100 },
    ],
    render: (v) => <Hedge y={10} h={num(v, 'h')} />,
  },
  {
    id: 'market',
    group: 'places',
    name: 'Market table',
    source: 'src/art/Garden.tsx (MarketTable)',
    facts: [['Goods', 'whatever a friend has set out']],
    w: 130,
    h: 90,
    controls: [
      {
        key: 'goods',
        label: 'Goods',
        kind: 'options',
        options: ['none', ...CROPS],
        initial: 'tomato',
      },
    ],
    render: (v) => (
      <MarketTable x={30} y={30} goods={v.goods === 'none' ? [] : [String(v.goods)]} />
    ),
  },
  {
    id: 'sign',
    group: 'places',
    name: 'Sign',
    source: 'src/art/Garden.tsx',
    facts: [],
    w: 80,
    h: 80,
    render: () => <Sign x={20} y={20} />,
  },
  {
    id: 'postbox',
    group: 'places',
    name: 'Post box',
    source: 'src/art/Garden.tsx (PostBox)',
    facts: [['Holds', 'trade offers']],
    w: 80,
    h: 90,
    controls: [
      {
        key: 'waiting',
        label: 'Post',
        kind: 'options',
        options: ['none', 'waiting'],
        initial: 'none',
      },
    ],
    render: (v) => <PostBox x={40} y={70} waiting={v.waiting === 'waiting'} />,
  },
  {
    id: 'bin',
    group: 'places',
    name: 'Bin',
    source: 'src/art/Garden.tsx',
    facts: [],
    w: 80,
    h: 80,
    controls: [
      {
        key: 'colour',
        label: 'Colour',
        kind: 'options',
        options: ['green', 'grey'],
        initial: 'green',
      },
    ],
    render: (v) => <Bin x={40} y={55} colour={v.colour === 'green' ? '#6d8c78' : '#7a7d82'} />,
  },
  {
    id: 'potted-plant',
    group: 'places',
    name: 'Potted plant',
    source: 'src/art/Office.tsx',
    facts: [['Where', 'the office']],
    w: 100,
    h: 100,
    controls: [
      { key: 'size', label: 'Size', kind: 'range', min: 1, max: 3, step: 0.5, initial: 1.5 },
    ],
    render: (v) => <PottedPlant x={50} y={86} size={num(v, 'size')} />,
  },
];

const weather: Entry[] = Object.entries(PRESETS).map(([name, w]) => ({
  id: `weather-${name}`,
  group: 'weather',
  name: name[0].toUpperCase() + name.slice(1),
  source: 'src/weather/conditions.ts, src/art/Weather.tsx',
  facts: [
    ['Description', describe(w)],
    ['Cloud', String(w.cloud)],
    ['Rain', String(w.rain)],
    ['Wind', String(w.wind)],
    ['Storm', String(w.storm)],
    ['Mist', String(w.fog)],
  ],
  w: 180,
  h: 240,
  controls: [{ key: 'hour', label: 'Hour', kind: 'range', min: 0, max: 23, step: 1, initial: 12 }],
  render: (v, size) => {
    const day = new Date();
    day.setHours(num(v, 'hour'), 0, 0, 0);
    const light = lightAt(day.getTime(), w);
    return (
      <>
        <Box x={0} y={0} w={size.w} h={size.h} c="#8aa07a" />
        <Box x={0} y={size.h * 0.6} w={size.w} h={size.h * 0.4} c="#a89c86" />
        <WeatherLayer
          conditions={{ weather: w, light, wet: w.rain, label: describe(w) }}
          size={{ width: size.w, height: size.h }}
          outdoor
        />
        <Box x={0} y={0} w={size.w} h={size.h} c={light.tint.color} o={light.tint.opacity} />
      </>
    );
  },
}));

const sounds: Entry[] = [
  ...SFX_NAMES.map<Entry>((sfx) => ({
    id: `sfx-${sfx}`,
    group: 'sound',
    name: sfx.replace('_', ' '),
    source: 'src/audio/engine.web.ts',
    facts: [
      ['Name', sfx],
      ['Plays when', SFX_NOTES[sfx]],
    ],
    w: 120,
    h: 80,
    play: { sfx },
  })),
  ...AMBIENCES.map<Entry>((ambience) => ({
    id: `ambience-${ambience}`,
    group: 'sound',
    name: `${ambience}, ambience`,
    source: 'src/audio/engine.web.ts',
    facts: [
      ['Name', ambience],
      ['Plays', 'until you pick another, or move to another place'],
    ],
    w: 120,
    h: 80,
    play: { ambience },
  })),
];

export const CATALOGUE: Entry[] = [
  ...items,
  ...vehicles,
  ...people,
  ...deskThings,
  ...crops,
  ...pieces,
  ...islandEntries,
  ...weather,
  ...sounds,
];

export const initialValues = (e: Entry): Values =>
  Object.fromEntries((e.controls ?? []).map((c) => [c.key, c.initial]));
