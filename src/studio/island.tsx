// The asset studio's "Island" group: the isometric art, drawn by the real
// components (src/iso), so what you tune here is what the game shows.
import type { ReactNode } from 'react';
import Svg from 'react-native-svg';

import { HAIRSTYLES, defaultLooks, type Looks } from '@/lib/looks';
import { IsoView, type Mark, type Walker } from '@/iso/IsoView';
import { IsoPerson } from '@/iso/Person';
import {
  BedPiece,
  BoardPiece,
  CypressPiece,
  FlowersPiece,
  FountainPiece,
  HedgePiece,
  House,
  MatPiece,
  PalmPiece,
  PondBlock,
  ROOFS,
  RockPiece,
  ShedPiece,
  SignPiece,
  SpirePiece,
  TreePiece,
  type RoofName,
} from '@/iso/pieces';
import { Rock } from '@/iso/Rock';
import { TileSolid } from '@/iso/Solid';
import { MATERIAL } from '@/iso/palette';
import { key, parseMap, type IsoMap } from '@/iso/map';
import { STEP_MS } from '@/iso/path';
import { useTapWalker } from '@/iso/useTapWalker';
import { HOUSE, HOUSE_FROM_ARRIVAL, HOUSE_SEATS } from '@/world/houseMap';
import { ARRIVAL, ARRIVAL_START, GARDEN, GARDEN_OUT } from '@/world/islandMap';
import { PRESETS, type Conditions } from '@/weather/conditions';
import { lightAt } from '@/weather/light';
import { describe } from '@/weather/weather';

import type { Control, Entry, Values } from './catalogue';

const num = (v: Values, k: string) => Number(v[k]);
const str = (v: Values, k: string) => String(v[k]);

const HOUR: Control = {
  key: 'hour',
  label: 'Hour',
  kind: 'range',
  min: 0,
  max: 23,
  step: 1,
  initial: 12,
};
const WEATHER: Control = {
  key: 'weather',
  label: 'Weather',
  kind: 'options',
  options: Object.keys(PRESETS),
  initial: 'clear',
};

function conditionsFor(v: Values): Conditions {
  const w = PRESETS[str(v, 'weather')] ?? PRESETS.clear;
  const day = new Date();
  day.setHours(num(v, 'hour'), 0, 0, 0);
  return { weather: w, light: lightAt(day.getTime(), w), wet: w.rain, label: describe(w) };
}

/** A canvas for one piece: its tile's top-face centre is a little below the middle. */
function Canvas({
  size,
  children,
  down = 0.72,
}: {
  size: { w: number; h: number };
  children: ReactNode;
  down?: number;
}) {
  return (
    <Svg
      width={size.w}
      height={size.h}
      viewBox={`${-size.w / 2} ${-size.h * down} ${size.w} ${size.h}`}
    >
      {children}
    </Svg>
  );
}

/** A tile-and-walk playground: tap a tile to walk there. */
function WalkPreview({
  map,
  start,
  size,
  v,
  seats,
}: {
  map: IsoMap;
  start: readonly [number, number];
  size: { w: number; h: number };
  v: Values;
  seats?: boolean;
}) {
  const other = str(v, 'other') === 'on';
  const otherAt: [number, number] =
    map.name === 'arrival' ? [4, 5] : map.name === 'garden' ? [4, 4] : [3, 2];
  const walker = useTapWalker(map, [start[0], start[1]], {
    blocked: () => (other ? new Set([key(otherAt[0], otherAt[1])]) : new Set()),
  });
  const me = walker.place;
  const people: Walker[] = [
    {
      id: 'me',
      c: me.c,
      r: me.r,
      h: me.h,
      looks: defaultLooks('studio'),
      pose: me.walking
        ? 'walk'
        : seats && map.at(me.cell[0], me.cell[1])?.kind === 'ledge'
          ? 'sit'
          : 'stand',
      phase: me.phase,
      me: true,
    },
  ];
  if (other) {
    const t = map.at(otherAt[0], otherAt[1])!;
    people.push({
      id: 'other',
      c: t.c,
      r: t.r,
      h: t.h,
      looks: defaultLooks('friend'),
      pose: 'stand',
      name: 'Friend',
    });
  }
  const marks: Mark[] = [];
  if (other) marks.push({ c: otherAt[0], r: otherAt[1], kind: 'taken' });
  if (str(v, 'show') === 'seats') {
    for (const t of map.tiles) if (t.kind === 'ledge') marks.push({ c: t.c, r: t.r, kind: 'seat' });
  }
  if (str(v, 'show') === 'blocked') {
    for (const t of map.tiles) if (!t.walkable) marks.push({ c: t.c, r: t.r, kind: 'blocked' });
  }
  return (
    <IsoView
      map={map}
      width={size.w}
      height={size.h}
      people={people}
      marks={marks}
      conditions={conditionsFor(v)}
      light={conditionsFor(v).light}
      onTap={({ tile }) => {
        if (tile?.walkable) walker.go([tile.c, tile.r]);
      }}
    />
  );
}

const sceneControls: Control[] = [
  HOUR,
  WEATHER,
  {
    key: 'roof',
    label: 'Roof',
    kind: 'options',
    options: Object.keys(ROOFS),
    initial: 'terracotta',
  },
  {
    key: 'walls',
    label: 'House height',
    kind: 'range',
    min: 1.5,
    max: 4.2,
    step: 0.1,
    initial: 3.3,
  },
  { key: 'rock', label: 'Rock depth', kind: 'range', min: 0, max: 260, step: 10, initial: 190 },
  {
    key: 'jag',
    label: 'Rock jaggedness',
    kind: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    initial: 0.45,
  },
  { key: 'growth', label: 'Bed growth', kind: 'range', min: 0, max: 1, step: 0.1, initial: 0.6 },
];

const scene = (
  id: string,
  name: string,
  map: IsoMap,
  w: number,
  h: number,
  facts: [string, string][]
): Entry => ({
  id,
  group: 'island',
  name,
  source: `src/world/${map.name}Map.ts, src/iso/IsoView.tsx`,
  facts: [['Tiles', String(map.tiles.length)], ...facts],
  w,
  h,
  controls: sceneControls,
  render: (v, size) => {
    const c = conditionsFor(v);
    return (
      <IsoView
        map={map}
        width={size.w}
        height={size.h}
        light={c.light}
        conditions={c}
        look={{
          roof: str(v, 'roof') as RoofName,
          walls: num(v, 'walls'),
          rock: num(v, 'rock') > 0 ? { depth: num(v, 'rock'), jag: num(v, 'jag') } : false,
          growth: num(v, 'growth'),
        }}
      />
    );
  },
});

const walkControls: Control[] = [
  HOUR,
  WEATHER,
  {
    key: 'other',
    label: 'A friend stands on a tile (nobody can share it)',
    kind: 'options',
    options: ['off', 'on'],
    initial: 'off',
  },
  {
    key: 'show',
    label: 'Show',
    kind: 'options',
    options: ['nothing', 'seats', 'blocked'],
    initial: 'nothing',
  },
];

const tileEntry = (
  id: string,
  name: string,
  faces: (typeof MATERIAL)[keyof typeof MATERIAL],
  extra?: (h: number) => ReactNode
): Entry => ({
  id,
  group: 'island',
  name,
  source: 'src/iso/Solid.tsx, src/iso/palette.ts',
  facts: [
    ['Size', '64 × 32 px top face, 22 px a level'],
    ['Faces', 'top, left (lit), right (shaded)'],
  ],
  w: 140,
  h: 140,
  controls: [
    { key: 'level', label: 'Level', kind: 'range', min: 0, max: 3, step: 1, initial: 1 },
    {
      key: 'drop',
      label: 'Side shown (levels)',
      kind: 'range',
      min: 0,
      max: 4,
      step: 1,
      initial: 2,
    },
  ],
  render: (v, size) => (
    <Canvas size={size}>
      <TileSolid
        c={0}
        r={0}
        h={num(v, 'level')}
        faces={faces}
        dropLeft={num(v, 'drop')}
        dropRight={num(v, 'drop')}
      />
      {extra?.(num(v, 'level'))}
    </Canvas>
  ),
});

const looksControls: Control[] = [
  {
    key: 'pose',
    label: 'Pose',
    kind: 'options',
    options: ['stand', 'walk', 'sit'],
    initial: 'stand',
  },
  { key: 'phase', label: 'Stride', kind: 'range', min: 0, max: 1, step: 0.05, initial: 0.25 },
  { key: 'skin', label: 'Skin', kind: 'range', min: 0, max: 5, step: 1, initial: 1 },
  { key: 'colour', label: 'Shirt', kind: 'range', min: 0, max: 7, step: 1, initial: 2 },
  { key: 'hair', label: 'Hair', kind: 'options', options: [...HAIRSTYLES], initial: 'short' },
  { key: 'hair_colour', label: 'Hair colour', kind: 'range', min: 0, max: 5, step: 1, initial: 1 },
  { key: 'me', label: 'Ring (yourself)', kind: 'options', options: ['off', 'on'], initial: 'off' },
];

export const islandEntries: Entry[] = [
  scene('island-arrival', 'Arrival island (stormy)', ARRIVAL, 420, 560, [
    [
      'Mood',
      'dark, stormy and rocky: always, whatever the real weather (the weather control is ignored)',
    ],
    ['Arrive at', `tile ${ARRIVAL_START.join(',')}`],
    ['Tappable', 'the house door (left wall), the plinth, the noticeboard'],
  ]),
  scene('island-garden', 'Garden island (paradise)', GARDEN, 470, 560, [
    ['Mood', 'a little paradise: flowers, palms, a pond; the real weather and time of day apply'],
    ['Come out at', `tile ${GARDEN_OUT.join(',')}, from the right-hand door of the house`],
    ['Tappable', 'the house door (right wall), the pavilion'],
  ]),
  scene('island-house', 'Inside the house (stepwell)', HOUSE, 420, 520, [
    ['Seats', String(HOUSE_SEATS.length)],
    ['Doors', 'left wall to the stormy island, right wall to the garden'],
    ['Stairs', 'one down each side between terraces: two steps of a level'],
  ]),
  {
    id: 'island-walk-arrival',
    group: 'island',
    name: 'Walk the arrival island',
    source: 'src/iso/useTapWalker.ts, src/iso/path.ts',
    facts: [
      ['Try', 'tap a tile to walk there'],
      ['Step', `${STEP_MS} ms a tile`],
      ['One to a tile', 'turn the friend on and walk to their tile'],
    ],
    w: 400,
    h: 460,
    controls: walkControls,
    render: (v, size) => (
      <WalkPreview key="arrival" map={ARRIVAL} start={ARRIVAL_START} size={size} v={v} />
    ),
  },
  {
    id: 'island-walk-garden',
    group: 'island',
    name: 'Walk the garden island',
    source: 'src/iso/useTapWalker.ts, src/iso/path.ts',
    facts: [['Try', 'tap a tile to walk there']],
    w: 420,
    h: 440,
    controls: walkControls,
    render: (v, size) => (
      <WalkPreview key="garden" map={GARDEN} start={GARDEN_OUT} size={size} v={v} />
    ),
  },
  {
    id: 'island-walk-house',
    group: 'island',
    name: 'Walk the house',
    source: 'src/iso/useTapWalker.ts, src/world/houseMap.ts',
    facts: [
      ['Try', 'tap a terrace to walk there and sit; the stairs take you up and down'],
      ['Seats', 'every terrace tile; the database holds one person to each'],
    ],
    w: 420,
    h: 520,
    controls: walkControls,
    render: (v, size) => (
      <WalkPreview key="house" map={HOUSE} start={HOUSE_FROM_ARRIVAL} size={size} v={v} seats />
    ),
  },
  {
    id: 'island-person',
    group: 'island',
    name: 'Character',
    source: 'src/iso/Person.tsx',
    facts: [
      ['Looks', 'the same choices as everywhere (src/lib/looks.ts)'],
      ['Poses', 'stand, walk, sit'],
    ],
    w: 140,
    h: 150,
    controls: looksControls,
    render: (v, size) => {
      const looks: Looks = {
        skin: num(v, 'skin'),
        colour: num(v, 'colour'),
        hair: str(v, 'hair') as Looks['hair'],
        hair_colour: num(v, 'hair_colour'),
      };
      return (
        <Canvas size={size} down={0.78}>
          <IsoPerson
            x={0}
            y={0}
            looks={looks}
            pose={str(v, 'pose') as 'stand' | 'walk' | 'sit'}
            phase={num(v, 'phase')}
            name="Name"
            me={str(v, 'me') === 'on'}
          />
        </Canvas>
      );
    },
  },
  {
    id: 'island-house-piece',
    group: 'island',
    name: 'House',
    source: 'src/iso/pieces.tsx',
    facts: [
      ['Door', 'on the front left wall, by the doorstep tile'],
      ['Windows', 'glow after dark'],
    ],
    w: 260,
    h: 260,
    controls: [
      {
        key: 'door',
        label: 'The one door is on the',
        kind: 'options',
        options: ['left', 'right'],
        initial: 'left',
      },
      {
        key: 'roof',
        label: 'Roof',
        kind: 'options',
        options: Object.keys(ROOFS),
        initial: 'terracotta',
      },
      {
        key: 'walls',
        label: 'Wall height',
        kind: 'range',
        min: 1.5,
        max: 4.2,
        step: 0.1,
        initial: 3.3,
      },
      {
        key: 'rise',
        label: 'Roof rise',
        kind: 'range',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        initial: 1.5,
      },
      {
        key: 'glow',
        label: 'Doorway glow',
        kind: 'range',
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.6,
      },
    ],
    render: (v, size) => (
      <Canvas size={size} down={0.62}>
        <House
          c0={0}
          r0={0}
          w={3}
          d={3}
          door={str(v, 'door') as 'left' | 'right'}
          doorAt={1}
          roof={str(v, 'roof') as RoofName}
          walls={num(v, 'walls')}
          rise={num(v, 'rise')}
          glow={num(v, 'glow')}
        />
      </Canvas>
    ),
  },
  {
    id: 'island-pavilion',
    group: 'island',
    name: 'Pavilion (the shop)',
    source: 'src/iso/pieces.tsx',
    facts: [['Opens', 'the shop (the old shed)']],
    w: 120,
    h: 130,
    render: (_v, size) => (
      <Canvas size={size}>
        <ShedPiece c={0} r={0} h={0} />
      </Canvas>
    ),
  },
  {
    id: 'island-bed',
    group: 'island',
    name: 'Growing bed',
    source: 'src/iso/pieces.tsx',
    facts: [['Later', 'tap a bed to plant, water or pick']],
    w: 120,
    h: 100,
    controls: [
      { key: 'growth', label: 'Growth', kind: 'range', min: 0, max: 1, step: 0.1, initial: 0.6 },
    ],
    render: (v, size) => (
      <Canvas size={size} down={0.5}>
        <TileSolid c={0} r={0} h={0} faces={MATERIAL.soil} dropLeft={1} dropRight={1} />
        <BedPiece c={0} r={0} h={0} growth={num(v, 'growth')} />
      </Canvas>
    ),
  },
  {
    id: 'island-plinth',
    group: 'island',
    name: 'Plinth (settings)',
    source: 'src/iso/pieces.tsx',
    facts: [['Opens', 'settings (sound, hard mode, email, the old game, log out)']],
    w: 100,
    h: 130,
    render: (_v, size) => (
      <Canvas size={size}>
        <SignPiece c={0} r={0} h={0} />
      </Canvas>
    ),
  },
  {
    id: 'island-board',
    group: 'island',
    name: 'Noticeboard',
    source: 'src/iso/pieces.tsx',
    facts: [['Opens', 'friends, requests and invites']],
    w: 120,
    h: 130,
    render: (_v, size) => (
      <Canvas size={size}>
        <BoardPiece c={0} r={0} h={0} />
      </Canvas>
    ),
  },
  ...(
    [
      ['island-cypress', 'Cypress', 'a cypress in a stone planter', CypressPiece, 120, 150],
      [
        'island-tree',
        'Blossom tree',
        'square clouds of pink, as in the garden picture',
        TreePiece,
        140,
        200,
      ],
      [
        'island-hedge',
        'Hedge',
        'clipped, one tile; hedges wall in the garden',
        HedgePiece,
        110,
        110,
      ],
      ['island-rockpiece', 'Coral rock', 'a small outcrop on the sand', RockPiece, 110, 100],
      ['island-spire', 'Black spire', 'rock of the stormy island', SpirePiece, 110, 190],
      ['island-palm', 'Palm tree', 'on the garden island', PalmPiece, 140, 190],
      ['island-flowers', 'Flowers', 'a patch of grass in bloom', FlowersPiece, 110, 90],
    ] as const
  ).map(([id, name, note, Piece, w, h]): Entry => ({
    id,
    group: 'island',
    name,
    source: 'src/iso/pieces.tsx',
    facts: [['What', note]],
    w,
    h,
    render: (_v, size) => (
      <Canvas size={size} down={0.78}>
        <TileSolid c={0} r={0} h={0} faces={MATERIAL.grass} dropLeft={0.5} dropRight={0.5} />
        <Piece c={0} r={0} h={0} />
      </Canvas>
    ),
  })),
  {
    id: 'island-pond',
    group: 'island',
    name: 'Pond',
    source: 'src/iso/pieces.tsx',
    facts: [['What', 'a pool with a raised coping and lilies, over a block of tiles']],
    w: 220,
    h: 150,
    controls: [
      { key: 'cols', label: 'Tiles across', kind: 'range', min: 1, max: 4, step: 1, initial: 2 },
      { key: 'rows', label: 'Tiles deep', kind: 'range', min: 1, max: 4, step: 1, initial: 2 },
    ],
    render: (v, size) => (
      <Canvas size={size} down={0.4}>
        <PondBlock c0={0} r0={0} c1={num(v, 'cols') - 1} r1={num(v, 'rows') - 1} h={0} />
      </Canvas>
    ),
  },
  {
    id: 'island-fountain',
    group: 'island',
    name: 'Fountain',
    source: 'src/iso/pieces.tsx',
    facts: [['Where', 'the floor of the stepwell (the house)']],
    w: 200,
    h: 170,
    render: (_v, size) => (
      <Canvas size={size} down={0.62}>
        <FountainPiece c0={0} r0={0} h={0} />
      </Canvas>
    ),
  },
  tileEntry('island-tile-sand', 'Sand tile', MATERIAL.sand),
  tileEntry('island-tile-grass', 'Garden tile', MATERIAL.grass),
  tileEntry('island-tile-ledge', 'Ledge', MATERIAL.ledge),
  tileEntry('island-tile-mat', 'Doorstep', MATERIAL.sand, (h) => <MatPiece c={0} r={0} h={h} />),
  {
    id: 'island-rock',
    group: 'island',
    name: 'Floating rock',
    source: 'src/iso/Rock.tsx',
    facts: [['Shape', 'hangs from the tiles and tapers to a point']],
    w: 320,
    h: 320,
    controls: [
      { key: 'depth', label: 'Depth', kind: 'range', min: 40, max: 240, step: 10, initial: 190 },
      { key: 'jag', label: 'Jaggedness', kind: 'range', min: 0, max: 1, step: 0.05, initial: 0.45 },
    ],
    render: (v, size) => {
      const map = parseMap(
        'rock',
        ['ssss', 'ssss', 'ssss', 'ssss'],
        ['0000', '0000', '0000', '0000'],
        {
          s: { kind: 'stone', walkable: true },
        }
      );
      return (
        <Canvas size={size} down={0.3}>
          <Rock map={map} depth={num(v, 'depth')} jag={num(v, 'jag')} />
          {map.tiles.map((t) => (
            <TileSolid
              key={key(t.c, t.r)}
              c={t.c}
              r={t.r}
              h={0}
              faces={MATERIAL.sand}
              dropLeft={t.r === 3 ? 1 : 0}
              dropRight={t.c === 3 ? 1 : 0}
            />
          ))}
        </Canvas>
      );
    },
  },
];
