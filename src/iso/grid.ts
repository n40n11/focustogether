// The isometric grid: tiles to screen and back. Pure maths, no React, so it
// can be tested on its own (src/iso/iso.test.mjs).
//
// A tile is (c, r) with a height h in whole levels. c runs towards the bottom
// right of the screen, r towards the bottom left; a taller tile sits higher.
// The picture is the usual 2:1 diamond.

export const TILE_W = 72;
export const TILE_H = 36;
/** How far one level of height lifts a tile on screen. */
export const LEVEL_H = 25;

export type Point = { x: number; y: number };

/** The middle of a tile's top face, in map pixels. */
export function project(c: number, r: number, h = 0): Point {
  return { x: ((c - r) * TILE_W) / 2, y: ((c + r) * TILE_H) / 2 - h * LEVEL_H };
}

/** Is the point on the diamond that is the top of tile (c, r, h)? */
export function onTop(p: Point, c: number, r: number, h: number): boolean {
  const m = project(c, r, h);
  return Math.abs(p.x - m.x) / (TILE_W / 2) + Math.abs(p.y - m.y) / (TILE_H / 2) <= 1;
}

/**
 * Drawing order: further back first. Higher tiles are drawn after lower ones
 * on the same diagonal, so they cover what is behind them.
 */
export function depth(c: number, r: number, h = 0): number {
  return (c + r) * 10 + h;
}

export type Tile3 = { c: number; r: number; h: number };

/**
 * The tile whose top face is under a point, the nearest to the viewer if
 * several overlap. `tiles` need not be sorted.
 */
export function pick(p: Point, tiles: readonly Tile3[]): Tile3 | null {
  let best: Tile3 | null = null;
  for (const t of tiles) {
    if (!onTop(p, t.c, t.r, t.h)) continue;
    if (!best || depth(t.c, t.r, t.h) > depth(best.c, best.r, best.h)) best = t;
  }
  return best;
}

/** The box that holds every tile, so a scene can size and centre itself. */
export function bounds(tiles: readonly Tile3[], depthBelow = 0) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const t of tiles) {
    const m = project(t.c, t.r, t.h);
    minX = Math.min(minX, m.x - TILE_W / 2);
    maxX = Math.max(maxX, m.x + TILE_W / 2);
    minY = Math.min(minY, m.y - TILE_H / 2);
    maxY = Math.max(maxY, m.y + TILE_H / 2 + depthBelow);
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}
