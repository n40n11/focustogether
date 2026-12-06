// Colours for the island. Placeholder art after the three reference pictures:
// a coral cliff, sand and grass on top, a terracotta roof, a turquoise sea; and
// inside, a glowing peach stepwell. One light from the top left, so left faces
// are mid and right faces darker.

type RGB = [number, number, number];
const toRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) =>
  '#' +
  c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('');

/** Mixes two colours: 0 is all `a`, 1 is all `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as RGB);
}

/** Darkens (f < 1) or lightens (f > 1) a colour. */
export const shade = (hex: string, f: number) =>
  f < 1 ? mix(hex, '#1d2027', 1 - f) : mix(hex, '#ffffff', f - 1);

export type Faces = { top: string; left: string; right: string };

/** Top, left and right faces of a solid in one material. */
export const solid = (top: string): Faces => ({
  top,
  left: shade(top, 0.86),
  right: shade(top, 0.72),
});

/** A material with its own side colours (the rim of a grass tile is sand). */
const rimmed = (top: string, side: string): Faces => ({
  top,
  left: shade(side, 0.92),
  right: shade(side, 0.78),
});

export const MATERIAL = {
  // the island
  sand: solid('#efd9b4'),
  sandAlt: solid('#e9d0a8'),
  grass: rimmed('#a4c460', '#ecd3aa'),
  path: solid('#efd9b4'),
  soil: solid('#9a7456'),
  hedge: solid('#79a34c'),
  cliff: { top: '#efd9b4', left: '#e9946f', right: '#c76f58' } as Faces,
  // houses and things
  wall: { top: '#f3d9b4', left: '#ecc79d', right: '#d9a77c' } as Faces,
  roof: solid('#e4846c'),
  wood: solid('#b08558'),
  plinth: solid('#e6d2b0'),
  blossom: solid('#f08fa0'),
  trunk: solid('#8a5a44'),
  dome: solid('#7fd3c3'),
  coral: solid('#e98f6c'),
  // inside
  ledge: { top: '#f6c883', left: '#e9a867', right: '#cf855a' } as Faces,
  ledgeAlt: { top: '#f3c07a', left: '#e5a063', right: '#c97f56' } as Faces,
  floor: { top: '#f8d9a0', left: '#ebb274', right: '#d38f62' } as Faces,
  stepwell: { top: '#f6c883', left: '#9b6670', right: '#7c4f61' } as Faces,
  inner: solid('#d9774f'),
} as const;

export type Material = keyof typeof MATERIAL;

/** The sea behind the island, from day to night. */
export const sea = (daylight: number) => ({
  top: mix('#1f2d52', '#3aa7a8', daylight),
  bottom: mix('#25365e', '#33b3ae', daylight),
  glint: mix('#8fa4d0', '#e9fbf6', daylight),
});

/** The dark around the stepwell. */
export const pit = (daylight: number) => ({
  top: mix('#1b1830', '#2b2540', daylight),
  bottom: mix('#221d3a', '#352c4a', daylight),
});

export const WINDOW = '#f2d8a2';
export const DOORGLOW = '#ffb85c';
export const OUTLINE = 'rgba(80, 40, 30, 0.14)';

/** The arrival island is always dark and stormy: wet slate, black cliffs, a heavy sea. */
export const STORM = {
  sand: solid('#707684'),
  sandAlt: solid('#666c7a'),
  cliff: { left: '#4b5060', right: '#353946' },
  rock: solid('#5d6372'),
  sea: (daylight: number) => ({
    top: mix('#0f1624', '#1d2a3b', daylight),
    bottom: mix('#131c2c', '#26364a', daylight),
    glint: mix('#5a6a88', '#7f93b0', daylight),
  }),
  veil: { color: '#0d1424', opacity: 0.2 },
} as const;
