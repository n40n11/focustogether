// Unit tests for the isometric core and the maps: npm run test:iso
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  HOUSE,
  HOUSE_FROM_ARRIVAL,
  HOUSE_FROM_GARDEN,
  HOUSE_SEATS,
  HOUSE_TO_ARRIVAL,
  HOUSE_TO_GARDEN,
} from '../world/houseMap';
import {
  ARRIVAL,
  ARRIVAL_DOOR,
  ARRIVAL_OUT,
  ARRIVAL_START,
  ARRIVAL_THINGS,
  GARDEN,
  GARDEN_DOOR,
  GARDEN_OUT,
  GARDEN_THINGS,
} from '../world/islandMap';
import { LEVEL_H, TILE_H, TILE_W, bounds, depth, onTop, pick, project } from './grid';
import { key, neighbours, parseMap } from './map';
import { STEP_MS, along, destination, findPath, nearestReachable, placeAt, winsTile } from './path';

const legend = { s: { kind: 'stone', walkable: true }, x: { kind: 'house', walkable: false } };
const flat = (rows, heights = rows.map((r) => r.replace(/./g, '0'))) =>
  parseMap('test', rows, heights, legend);

describe('projection', () => {
  test('tiles go down and sideways in 2:1 diamonds, and higher tiles rise', () => {
    assert.deepEqual(project(0, 0), { x: 0, y: 0 });
    assert.deepEqual(project(1, 0), { x: TILE_W / 2, y: TILE_H / 2 });
    assert.deepEqual(project(0, 1), { x: -TILE_W / 2, y: TILE_H / 2 });
    assert.deepEqual(project(2, 2, 1), { x: 0, y: 2 * TILE_H - LEVEL_H });
  });

  test('a point is on a tile if it is inside the diamond', () => {
    const m = project(3, 2, 1);
    assert.ok(onTop(m, 3, 2, 1));
    assert.ok(onTop({ x: m.x + TILE_W / 2 - 1, y: m.y }, 3, 2, 1));
    assert.ok(!onTop({ x: m.x + TILE_W / 2 + 1, y: m.y }, 3, 2, 1));
    assert.ok(!onTop({ x: m.x + TILE_W / 2 - 4, y: m.y + TILE_H / 2 - 4 }, 3, 2, 1));
  });

  test('picking inverts projecting, for every tile of both maps', () => {
    for (const map of [ARRIVAL, GARDEN, HOUSE]) {
      for (const t of map.tiles) {
        const got = pick(project(t.c, t.r, t.h), map.tiles);
        assert.deepEqual([got.c, got.r], [t.c, t.r], `${map.name} ${t.c},${t.r}`);
      }
    }
  });

  test('where tiles overlap on screen the nearer one is picked', () => {
    const low = { c: 1, r: 1, h: 0 };
    const high = { c: 2, r: 2, h: 3 };
    const p = project(2, 2, 3);
    assert.ok(onTop(p, 2, 2, 3));
    assert.deepEqual(pick(p, [low, high]), high);
    assert.ok(depth(2, 2, 0) > depth(1, 1, 3));
  });

  test('bounds hold every tile', () => {
    const b = bounds(ARRIVAL.tiles);
    for (const t of ARRIVAL.tiles) {
      const m = project(t.c, t.r, t.h);
      assert.ok(m.x >= b.minX && m.x <= b.maxX && m.y >= b.minY && m.y <= b.maxY);
    }
  });
});

describe('maps', () => {
  test('you step between neighbours up to one level apart, over walkable tiles only', () => {
    const m = parseMap('t', ['sss', 'sxs'], ['012', '030'], legend);
    const ids = (c, r) =>
      neighbours(m, c, r)
        .map((t) => key(t.c, t.r))
        .sort();
    assert.deepEqual(ids(0, 0), ['0,1', '1,0']);
    assert.deepEqual(ids(1, 0), ['0,0', '2,0'], 'a step of 1 is fine, the house is not walkable');
    assert.deepEqual(ids(2, 0), ['1,0'], 'a drop of 2 is too far');
    assert.deepEqual(ids(2, 1), [], 'and so is a climb of 2');
  });

  test('every walkable tile can be reached from where you arrive', () => {
    for (const [map, start] of [
      [ARRIVAL, ARRIVAL_START],
      [GARDEN, GARDEN_OUT],
      [HOUSE, HOUSE_FROM_ARRIVAL],
      [HOUSE, HOUSE_FROM_GARDEN],
    ]) {
      for (const t of map.tiles.filter((t) => t.walkable)) {
        assert.ok(findPath(map, start, [t.c, t.r]), `${map.name}: ${t.c},${t.r} is cut off`);
      }
    }
  });

  test('you can get from either door of the house to the other, and to every seat', () => {
    assert.ok(findPath(HOUSE, HOUSE_TO_ARRIVAL, HOUSE_TO_GARDEN));
    for (const [c, r] of HOUSE_SEATS) {
      assert.ok(findPath(HOUSE, HOUSE_TO_ARRIVAL, [c, r]), `seat ${c},${r}`);
      assert.ok(findPath(HOUSE, HOUSE_TO_GARDEN, [c, r]), `seat ${c},${r} from the garden door`);
    }
  });

  test('the stairs are the only way between terraces: one tile, a level either side', () => {
    const steps = HOUSE.tiles.filter((t) => t.kind === 'step');
    assert.equal(steps.length, 8, 'a stair down each side, four terraces');
    for (const s of steps) {
      const around = neighbours(HOUSE, s.c, s.r).map((n) => n.h);
      assert.ok(
        around.some((h) => h === s.h + 1),
        `${s.c},${s.r} has a way up`
      );
      assert.ok(
        around.some((h) => h === s.h - 1),
        `${s.c},${s.r} has a way down`
      );
    }
    // Terraces are two levels apart, so no one steps between them except by a stair.
    const heights = new Set(HOUSE.tiles.filter((t) => t.kind === 'ledge').map((t) => t.h));
    assert.deepEqual(
      [...heights].sort((a, b) => a - b),
      [2, 4, 6, 8]
    );
    for (const t of HOUSE.tiles.filter((t) => t.kind === 'ledge')) {
      for (const n of neighbours(HOUSE, t.c, t.r)) {
        assert.ok(n.kind !== 'ledge' || n.h === t.h, 'ledges only join ledges on their own level');
      }
    }
  });

  test('each island has one door into the house, on opposite sides of it', () => {
    for (const [map, door] of [
      [ARRIVAL, ARRIVAL_DOOR],
      [GARDEN, GARDEN_DOOR],
    ]) {
      assert.equal(
        map.tiles.filter((t) => t.kind === 'door').length,
        1,
        `${map.name} has one door`
      );
      assert.equal(map.at(...door).kind, 'door');
    }
    // The house is the same size on both islands.
    const size = (map) => {
      const h = map.tiles.filter((t) => t.kind === 'house');
      return [
        Math.max(...h.map((t) => t.c)) - Math.min(...h.map((t) => t.c)) + 1,
        Math.max(...h.map((t) => t.r)) - Math.min(...h.map((t) => t.r)) + 1,
      ];
    };
    assert.deepEqual(size(ARRIVAL), size(GARDEN));
    // Arrival: the door is south of the house (its front left wall); garden: east of it (the right wall).
    const house = (map) => map.tiles.filter((t) => t.kind === 'house');
    assert.ok(ARRIVAL_DOOR[1] > Math.max(...house(ARRIVAL).map((t) => t.r)));
    assert.ok(GARDEN_DOOR[0] > Math.max(...house(GARDEN).map((t) => t.c)));
    assert.deepEqual([...ARRIVAL_OUT], [ARRIVAL_DOOR[0], ARRIVAL_DOOR[1] + 1]);
  });

  test('the tappable things are where they say, with a place to stand', () => {
    for (const [map, things] of [
      [ARRIVAL, ARRIVAL_THINGS],
      [GARDEN, GARDEN_THINGS],
    ]) {
      for (const [name, { at, stand }] of Object.entries(things)) {
        assert.ok(map.at(...at), `${map.name}: ${name} is on a tile`);
        assert.ok(map.at(...stand)?.walkable, `${map.name}: you can stand to use ${name}`);
      }
    }
  });

  test('the house has two ways out, one to each island', () => {
    assert.equal(HOUSE.at(...HOUSE_TO_ARRIVAL).kind, 'exit');
    assert.equal(HOUSE.at(...HOUSE_TO_GARDEN).kind, 'exit');
    assert.equal(HOUSE.tiles.filter((t) => t.kind === 'exit').length, 2);
    assert.ok(HOUSE_SEATS.length >= 12);
    for (const [c, r] of HOUSE_SEATS) {
      assert.equal(HOUSE.at(c, r).kind, 'ledge');
      assert.ok(c >= 0 && c <= 15 && r >= 0 && r <= 15, 'seats fit the database');
    }
  });
});

describe('walking', () => {
  const m = flat(['ssss', 'ssss', 'ssss']);

  test('finds the shortest way, round anyone in the road', () => {
    assert.equal(findPath(m, [0, 0], [3, 2]).length, 5);
    assert.deepEqual(findPath(m, [0, 0], [0, 0]), []);
    const blocked = new Set(['1,0', '0,1']);
    assert.equal(findPath(m, [0, 0], [3, 2], blocked), null, 'boxed in');
    assert.equal(findPath(m, [0, 0], [2, 0], new Set(['1,0'])).length, 4);
    assert.equal(findPath(m, [0, 0], [2, 0], new Set(['2,0'])), null, 'the goal is taken');
    assert.equal(findPath(m, [0, 0], [9, 9]), null, 'off the map');
  });

  test('stairs and ledges are climbed a level at a time', () => {
    const t = parseMap('t', ['sss'], ['012'], legend);
    assert.equal(findPath(t, [0, 0], [2, 0]).length, 2);
    const cliff = parseMap('t', ['sss'], ['003'], legend);
    assert.equal(findPath(cliff, [0, 0], [2, 0]), null);
  });

  test('the nearest free tile is found when the one you wanted is taken', () => {
    const blocked = new Set(['3,2']);
    const got = nearestReachable(m, [0, 0], [3, 2], blocked);
    assert.ok(got && key(...got) !== '3,2');
    assert.equal(Math.abs(got[0] - 3) + Math.abs(got[1] - 2), 1);
  });

  test('where someone is part-way along a walk, the same on every device', () => {
    const path = [
      [1, 0],
      [2, 0],
      [2, 1],
    ];
    assert.deepEqual(along([0, 0], path, 0), {
      from: [0, 0],
      to: [1, 0],
      t: 0,
      done: false,
      index: 0,
    });
    const half = along([0, 0], path, STEP_MS * 1.5);
    assert.deepEqual(
      [half.from, half.to],
      [
        [1, 0],
        [2, 0],
      ]
    );
    assert.ok(Math.abs(half.t - 0.5) < 1e-9);
    const end = along([0, 0], path, STEP_MS * 3);
    assert.deepEqual([end.from, end.done], [[2, 1], true]);
    assert.equal(along([0, 0], [], 5000).done, true);
    assert.deepEqual(destination({ from: [0, 0], path }), [2, 1]);
    assert.deepEqual(destination({ from: [4, 4], path: [] }), [4, 4]);
  });

  test('a walk is placed between its tiles, climbing stairs smoothly, the same on every device', () => {
    const t = parseMap('t', ['sss'], ['012'], legend);
    const path = [
      [1, 0],
      [2, 0],
    ];
    const start = placeAt(t, [0, 0], path, 0);
    assert.deepEqual([start.c, start.r, start.h, start.walking], [0, 0, 0, true]);
    const mid = placeAt(t, [0, 0], path, STEP_MS * 0.5);
    assert.deepEqual([mid.c, mid.h], [0.5, 0.5]);
    assert.deepEqual(mid.cell, [1, 0], 'nearest tile at the half way mark');
    const late = placeAt(t, [0, 0], path, STEP_MS * 1.25);
    assert.deepEqual([late.c, late.h], [1.25, 1.25]);
    const done = placeAt(t, [0, 0], path, STEP_MS * 5);
    assert.deepEqual([done.c, done.h, done.walking, done.cell], [2, 2, false, [2, 0]]);
    assert.equal(placeAt(t, [1, 0], [], 99).walking, false);
  });

  test('two people reaching for one tile: whoever set off first, then the lower name', () => {
    assert.equal(winsTile({ at: 1, user: 'bob' }, { at: 2, user: 'alice' }), true);
    assert.equal(winsTile({ at: 2, user: 'alice' }, { at: 1, user: 'bob' }), false);
    assert.equal(winsTile({ at: 5, user: 'alice' }, { at: 5, user: 'bob' }), true);
    assert.equal(winsTile({ at: 5, user: 'bob' }, { at: 5, user: 'alice' }), false);
  });
});
