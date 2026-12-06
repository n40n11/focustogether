import { parseMap, type Legend } from '../iso/map';

// Two islands, with the house between them.
//
//   The ARRIVAL island is dark, stormy and rocky: wet stone to arrive on, black
//   spires, the plinth (settings) and the noticeboard (friends). The house's
//   door is on its front left wall.
//
//   The GARDEN island is a little paradise: grass, flowers, palms, a pond, a
//   blossom tree, hedges and the pavilion (the shop). It has the same house,
//   with its door on the front RIGHT wall: you go in one side and out of the
//   other.
//
// See docs/PLAN.md.
//
//   s stone   p slab   g grass   f flowers   d the house door   H the house
//   w pond   t tree   T palm   c cypress   e hedge   u spire
//   S the pavilion (shop)   P the plinth (settings)   N the noticeboard (friends)

const LEGEND: Legend = {
  s: { kind: 'stone', walkable: true },
  p: { kind: 'slab', walkable: true },
  g: { kind: 'grass', walkable: true },
  f: { kind: 'flowers', walkable: true },
  d: { kind: 'door', walkable: true },
  H: { kind: 'house', walkable: false },
  w: { kind: 'water', walkable: false },
  t: { kind: 'tree', walkable: false },
  T: { kind: 'palm', walkable: false },
  c: { kind: 'cypress', walkable: false },
  e: { kind: 'hedge', walkable: false },
  u: { kind: 'spire', walkable: false },
  b: { kind: 'bed', walkable: false },
  S: { kind: 'shed', walkable: false },
  P: { kind: 'sign', walkable: false },
  N: { kind: 'board', walkable: false },
};

const flat = (kinds: string[]) => kinds.map((k) => k.replace(/./g, '0'));

const ARRIVAL_KINDS = [
  '.........',
  '.HHHsu...',
  '.HHHss...',
  '.HHHsssu.',
  '.sdsssss.',
  '.sssssss.',
  '.usPssNs.',
  '..ssssss.',
  '...sss...',
];

const GARDEN_KINDS = [
  '...gggg...',
  '.HHHggfgt.',
  '.HHHdgggfg',
  '.HHHgwwgpg',
  '.cggpwwggg',
  '.gfggpppSg',
  '.gTgggeeeg',
  '..gggfgg..',
  '...gggg...',
];

export const ARRIVAL = parseMap('arrival', ARRIVAL_KINDS, flat(ARRIVAL_KINDS), LEGEND);
export const GARDEN = parseMap('garden', GARDEN_KINDS, flat(GARDEN_KINDS), LEGEND);

type Cell = readonly [number, number];

/** Where you appear on the arrival island when you first open the game. */
export const ARRIVAL_START: Cell = [4, 8];
/** The door in (on its front left wall), and where you stand coming back out of it. */
export const ARRIVAL_DOOR: Cell = [2, 4];
export const ARRIVAL_OUT: Cell = [2, 5];

/** The garden island: the house's other door (on its front right wall), and where you stand coming out of it. */
export const GARDEN_DOOR: Cell = [4, 2];
export const GARDEN_OUT: Cell = [5, 2];

/**
 * The tappable things: the tile each is on, and the tile you walk to in order
 * to use it (a door is walked onto itself).
 */
export const ARRIVAL_THINGS = {
  door: { at: [2, 4], stand: [2, 4] },
  sign: { at: [3, 6], stand: [3, 7] },
  board: { at: [6, 6], stand: [5, 6] },
} as const;

export const GARDEN_THINGS = {
  door: { at: [4, 2], stand: [4, 2] },
  shed: { at: [8, 5], stand: [7, 5] },
} as const;

export type Thing = 'door' | 'sign' | 'board' | 'shed';
