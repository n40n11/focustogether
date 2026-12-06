import { memo, useId, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, G, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';

import { rand } from '@/art/motion';
import { WeatherLayer } from '@/art/Weather';
import type { Looks } from '@/lib/looks';
import { PRESETS, type Conditions } from '@/weather/conditions';

import { TILE_H, TILE_W, bounds, project, type Point } from './grid';
import { key, type IsoMap, type Tile } from './map';
import { MATERIAL, STORM, pit, sea, type Faces } from './palette';
import { IsoPerson, type Pose } from './Person';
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
  RockPiece,
  ShedPiece,
  SignPiece,
  SlabPiece,
  SpirePiece,
  StepPiece,
  TreePiece,
  type RoofName,
} from './pieces';
import { Rock, type RockShape } from './Rock';
import { Shadows } from './Shadows';
import { TileSolid } from './Solid';
import { Walls } from './Walls';

/** Someone standing or walking on the map. c and r may be fractions part-way along a step. */
export type Walker = {
  id: string;
  c: number;
  r: number;
  /** Level, which can be a fraction on a stair. */
  h: number;
  looks: Looks;
  pose: Pose;
  phase?: number;
  name?: string;
  me?: boolean;
};

/** A highlight on a tile, over everything. */
export type Mark = { c: number; r: number; kind: 'path' | 'target' | 'seat' | 'taken' | 'blocked' };

export type Tap = {
  /** The tile whose top face was tapped, if any. */
  tile: Tile | null;
  /** Failing that, the nearest object (house, pavilion, plinth, board) close to the tap. */
  object: Tile | null;
};

/**
 * A named place to press, over a tile (or `lift` levels above it): the door,
 * the noticeboard, a ledge. It does what tapping there does, and gives screen
 * readers, keyboards and the browser tests something to press.
 */
export type Spot = {
  c: number;
  r: number;
  lift?: number;
  /** Stretch it to cover this too, in tiles and levels from the spot: a doorway over its step. */
  reach?: { c: number; r: number; up: number };
  label: string;
  onPress: () => void;
};

export type Look = {
  roof?: RoofName;
  walls?: number;
  rock?: RockShape | false;
  /** 0 … 1: how grown the beds are. */
  growth?: number;
};

/** Room round the tiles for what stands above them (the house, the walls) and below (the rock). */
const PAD = {
  island: { top: 130, side: 22, bottom: 14 },
  house: { top: 190, side: 24, bottom: 20 },
};

const MARK_COLOUR: Record<Mark['kind'], string> = {
  path: '#fff3d0',
  target: '#fffdf8',
  seat: '#7fd3c3',
  taken: '#c9657a',
  blocked: '#a4553f',
};

function faces(tile: Tile, storm: boolean): Faces {
  // One surface, one colour: no chequerboard.
  const alt = false;
  switch (tile.kind) {
    case 'grass':
    case 'flowers':
    case 'slab':
    case 'water':
    case 'tree':
    case 'hedge':
    case 'shed':
      return MATERIAL.grass;
    case 'bed':
      return MATERIAL.soil;
    case 'floor':
      return MATERIAL.floor;
    case 'ledge':
    case 'step':
    case 'exit':
      return alt ? MATERIAL.ledgeAlt : MATERIAL.ledge;
    case 'fountain':
      return MATERIAL.floor;
    default:
      if (storm) return alt ? STORM.sandAlt : STORM.sand;
      return alt ? MATERIAL.sandAlt : MATERIAL.sand;
  }
}

/** Blocks of one kind drawn as a single thing over all their tiles (the house, the fountain). */
function block(map: IsoMap, kind: Tile['kind']) {
  const ts = map.tiles.filter((t) => t.kind === kind);
  if (!ts.length) return null;
  return {
    c0: Math.min(...ts.map((t) => t.c)),
    r0: Math.min(...ts.map((t) => t.r)),
    c1: Math.max(...ts.map((t) => t.c)),
    r1: Math.max(...ts.map((t) => t.r)),
    h: ts[0].h,
  };
}

/** Everything that stands on the tiles of one diagonal (c + r = d), drawn back to front. */
const Diagonal = memo(function Diagonal({
  map,
  d,
  look,
  glow,
  rim,
  inside,
  storm,
  pass,
}: {
  map: IsoMap;
  d: number;
  /** On an open island the ground is drawn first, then shadows, then what stands on it. */
  pass: 'all' | 'ground' | 'things';
  look: Look;
  glow: number;
  rim: number;
  inside: boolean;
  storm: boolean;
}) {
  const showGround = pass !== 'things';
  const showThings = pass !== 'ground';
  const tiles = map.tiles.filter((t) => t.c + t.r === d).sort((a, b) => a.h - b.h);
  const house = block(map, 'house');
  const fountain = block(map, 'fountain');
  const pond = block(map, 'water');
  const door = map.tiles.find((t) => t.kind === 'door');
  return (
    <G>
      {tiles.map((t) => {
        const left = map.at(t.c, t.r + 1);
        const right = map.at(t.c + 1, t.r);
        const f = faces(t, storm);
        // A side with a tile beside it shows only the step down; one with nothing
        // beside it hangs over the edge: a rim of sand, or the dark of the pit.
        const dropL = left ? Math.max(0, t.h - left.h) : t.h + rim;
        const dropR = right ? Math.max(0, t.h - right.h) : t.h + rim;
        return (
          <G key={key(t.c, t.r)}>
            {showGround && (
              <TileSolid
                c={t.c}
                r={t.r}
                h={t.h}
                faces={f}
                dropLeft={dropL}
                dropRight={dropR}
                leftFill={inside && !left ? MATERIAL.stepwell.left : undefined}
                rightFill={inside && !right ? MATERIAL.stepwell.right : undefined}
              />
            )}
            {showGround && t.kind === 'door' && <MatPiece c={t.c} r={t.r} h={t.h} />}
            {showGround && t.kind === 'exit' && (
              <MatPiece c={t.c} r={t.r} h={t.h} colour="#fff0c4" />
            )}
            {showGround && t.kind === 'slab' && <SlabPiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'bed' && (
              <BedPiece c={t.c} r={t.r} h={t.h} growth={look.growth ?? 0.6} />
            )}
            {showThings && t.kind === 'hedge' && <HedgePiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'tree' && <TreePiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'cypress' && <CypressPiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'rock' && <RockPiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'spire' && <SpirePiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'palm' && <PalmPiece c={t.c} r={t.r} h={t.h} />}
            {showGround && t.kind === 'flowers' && <FlowersPiece c={t.c} r={t.r} h={t.h} />}
            {showGround && t.kind === 'step' && (
              <StepPiece c={t.c} r={t.r} h={t.h} along={t.r <= t.c ? 'r' : 'c'} />
            )}
            {showThings && t.kind === 'shed' && <ShedPiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'sign' && <SignPiece c={t.c} r={t.r} h={t.h} />}
            {showThings && t.kind === 'board' && <BoardPiece c={t.c} r={t.r} h={t.h} />}
          </G>
        );
      })}
      {showThings && house && house.c1 + house.r1 === d && (
        <House
          c0={house.c0}
          r0={house.r0}
          w={house.c1 - house.c0 + 1}
          d={house.r1 - house.r0 + 1}
          door={door && door.c > house.c1 ? 'right' : 'left'}
          doorAt={door ? (door.c > house.c1 ? door.r : door.c) : house.c0 + 1}
          roof={look.roof}
          walls={look.walls}
          glow={glow}
        />
      )}
      {showGround && pond && pond.c1 + pond.r1 === d && (
        <PondBlock c0={pond.c0} r0={pond.r0} c1={pond.c1} r1={pond.r1} h={pond.h} />
      )}
      {showThings && fountain && fountain.c1 + fountain.r1 === d && (
        <FountainPiece c0={fountain.c0} r0={fountain.r0} h={fountain.h} />
      )}
    </G>
  );
});

/** Glints on the water: pale slivers, scattered the same way every time. */
const Glints = memo(function Glints({
  x,
  y,
  w,
  h,
  colour,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  colour: string;
}) {
  const shapes = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const gx = x + rand(i, 1) * w;
        const gy = y + rand(i, 2) * h;
        const len = 26 + rand(i, 3) * 54;
        const hgt = 5 + rand(i, 4) * 7;
        return {
          points: `${gx},${gy} ${gx + len},${gy} ${gx + len - hgt * 2.2},${gy + hgt} ${gx - hgt * 2.2},${gy + hgt}`,
          o: 0.14 + rand(i, 5) * 0.2,
        };
      }),
    [x, y, w, h]
  );
  return (
    <G>
      {shapes.map((s, i) => (
        <Polygon key={i} points={s.points} fill={colour} opacity={s.o} />
      ))}
    </G>
  );
});

function MarkShape({ mark, map }: { mark: Mark; map: IsoMap }) {
  const tile = map.at(mark.c, mark.r);
  if (!tile) return null;
  const t = project(tile.c, tile.r, tile.h);
  const colour = MARK_COLOUR[mark.kind];
  const k = mark.kind === 'path' ? 0.34 : mark.kind === 'target' ? 0.9 : 0.8;
  const hw = (TILE_W / 2) * k;
  const hh = (TILE_H / 2) * k;
  const points = `${t.x},${t.y - hh} ${t.x + hw},${t.y} ${t.x},${t.y + hh} ${t.x - hw},${t.y}`;
  if (mark.kind === 'target' || mark.kind === 'blocked') {
    return (
      <G>
        <Polygon
          points={points}
          fill={colour}
          fillOpacity={0.35}
          stroke="#2d2b26"
          strokeWidth={6}
        />
        <Polygon points={points} fill="none" stroke={colour} strokeWidth={3} />
      </G>
    );
  }
  return (
    <Polygon
      points={points}
      fill={mark.kind === 'path' || mark.kind === 'seat' ? colour : 'none'}
      fillOpacity={mark.kind === 'seat' ? 0.5 : 0.85}
      stroke={colour}
      strokeWidth={mark.kind === 'path' || mark.kind === 'seat' ? 0 : 2}
      strokeOpacity={0.9}
    />
  );
}

/** The object nearest a tap that missed every tile's top: the house wall, the pavilion's dome. */
function nearestObject(p: Point, map: IsoMap): Tile | null {
  let best: { tile: Tile; d: number } | null = null;
  for (const t of map.tiles) {
    if (t.walkable) continue;
    const reach = t.kind === 'house' ? 1.6 : t.kind === 'tree' ? 2 : 1.0;
    const m = project(t.c, t.r, t.h + reach);
    const d = Math.hypot(p.x - m.x, (p.y - m.y) * 0.8);
    if (d < TILE_W * 0.62 && (!best || d < best.d)) best = { tile: t, d };
  }
  return best?.tile ?? null;
}

/**
 * A map on screen: the sea (or the dark of the stepwell), the rock underneath,
 * the tiles and what stands on them, and people, all in the right order. Taps
 * come back as the tile or object under them. Draws with react-native-svg; the
 * weather is the same layer the old places use, laid over the top.
 */
export function IsoView({
  map,
  people = [],
  width,
  height,
  light,
  conditions,
  marks = [],
  look: lookIn,
  onTap,
  spots = [],
  children,
}: {
  map: IsoMap;
  people?: Walker[];
  width: number;
  height: number;
  /** How the scene is lit; defaults to full daylight. */
  light?: Conditions['light'];
  /** If given, its weather is drawn over the scene. */
  conditions?: Conditions;
  marks?: Mark[];
  look?: Look;
  onTap?: (tap: Tap, at: Point) => void;
  spots?: Spot[];
  children?: ReactNode;
}) {
  // The same look in new clothes must not redraw the scenery on every frame of a walk.
  const { roof: lookRoof, walls: lookWalls, growth: lookGrowth } = lookIn ?? {};
  const look = useMemo<Look>(
    () => ({ roof: lookRoof, walls: lookWalls, growth: lookGrowth }),
    [lookRoof, lookWalls, lookGrowth]
  );
  const lookRock = lookIn?.rock;
  const inside = map.name === 'house';
  // The arrival island is always dark and stormy, whatever the real weather.
  const storm = map.name === 'arrival';
  // Every view on a web page shares one document, so a gradient needs an id of its own.
  const gid = `sky${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const daylight = light?.daylight ?? 1;
  const glow = Math.max(light?.glow ?? 0, inside ? 0.7 : 0.45);
  const noRock = lookRock === false;
  const rockDepth = (lookRock && lookRock.depth) || 190;
  const rockJag = lookRock ? lookRock.jag : 0.45;
  const rock = useMemo(
    () => (noRock ? (false as const) : { depth: rockDepth, jag: rockJag }),
    [noRock, rockDepth, rockJag]
  );
  const rim = inside ? 2.6 : 0.5;
  const pad = inside ? PAD.house : PAD.island;
  const view = useMemo(() => {
    const b = bounds(
      map.tiles,
      !inside && rock ? rock.depth * 1.3 + 40 : inside ? rim * 22 + 30 : 40
    );
    return {
      x: b.minX - pad.side,
      y: b.minY - pad.top,
      w: b.width + pad.side * 2,
      h: b.height + pad.top + pad.bottom,
    };
  }, [map, rock, rim, inside, pad]);

  const scale = Math.min(width / view.w, height / view.h);
  const offX = (width - view.w * scale) / 2;
  const offY = (height - view.h * scale) / 2;

  const diagonals = useMemo(() => {
    const ds = new Set(map.tiles.map((t) => t.c + t.r));
    return [...ds].sort((a, b) => a - b);
  }, [map]);
  const top = useMemo(() => Math.max(...map.tiles.map((t) => t.h)), [map]);
  // The two ways out of the stepwell: the left wall's door is over one column, the right wall's over one row.
  const doors = useMemo(() => {
    const exits = map.tiles.filter((t) => t.kind === 'exit');
    return {
      toArrival: exits.find((t) => t.r === 0)?.c ?? 3,
      toGarden: exits.find((t) => t.c === 0)?.r ?? 3,
    };
  }, [map]);
  const shownConditions = useMemo<Conditions | undefined>(() => {
    if (!storm) return conditions;
    const w = PRESETS.storm;
    const l = conditions?.light ?? light;
    return l ? { weather: w, light: l, wet: w.rain, label: 'storm' } : undefined;
  }, [storm, conditions, light]);

  const behind = people.filter((p) => Math.round(p.c + p.r) < diagonals[0]);
  const sky = inside ? pit(daylight) : storm ? STORM.sea(daylight) : sea(daylight);

  const handle = (e: GestureResponderEvent) => {
    if (!onTap) return;
    // A native app says where with locationX; a browser's click, with offsetX.
    const n = e.nativeEvent as { locationX?: number; offsetX?: number } & {
      locationY?: number;
      offsetY?: number;
    };
    const px = n.locationX ?? n.offsetX;
    const py = n.locationY ?? n.offsetY;
    // A key press has no place: the named spots are for those.
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    const at = {
      x: view.x + (px! - offX) / scale,
      y: view.y + (py! - offY) / scale,
    };
    let tile: Tile | null = null;
    let bestDepth = -Infinity;
    for (const t of map.tiles) {
      const m = project(t.c, t.r, t.h);
      if (Math.abs(at.x - m.x) / (TILE_W / 2) + Math.abs(at.y - m.y) / (TILE_H / 2) > 1) continue;
      const depth = (t.c + t.r) * 10 + t.h;
      if (depth > bestDepth) {
        bestDepth = depth;
        tile = t;
      }
    }
    // Tapping the wall of the house or the dome of the pavilion counts as tapping it.
    const object = tile && !tile.walkable ? tile : nearestObject(at, map);
    onTap({ tile, object }, at);
  };

  const ext = { x: view.x - 400, y: view.y - 400, w: view.w + 800, h: view.h + 800 };
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.bottom} />
          </LinearGradient>
        </Defs>
        <Rect x={ext.x} y={ext.y} width={ext.w} height={ext.h} fill={`url(#${gid})`} />
        {!inside && (
          <Glints
            x={view.x - 60}
            y={view.y - 40}
            w={view.w + 120}
            h={view.h + 80}
            colour={(storm ? STORM.sea(daylight) : sea(daylight)).glint}
          />
        )}
        {inside && (
          <Walls
            map={map}
            top={top}
            toArrival={doors.toArrival}
            toGarden={doors.toGarden}
            glow={glow}
          />
        )}
        {!inside && rock !== false && (
          <Rock
            map={map}
            depth={rock.depth}
            jag={rock.jag}
            rim={rim}
            cliff={storm ? STORM.cliff : undefined}
          />
        )}
        {behind.map((p) => (
          <Person key={p.id} p={p} />
        ))}
        {!inside &&
          diagonals.map((d) => (
            <Diagonal
              key={`g${d}`}
              map={map}
              d={d}
              look={look}
              glow={glow}
              rim={rim}
              inside={false}
              storm={storm}
              pass="ground"
            />
          ))}
        {!inside && (
          <Shadows
            map={map}
            id={`${gid}clip`}
            colour={storm ? '#05070d' : '#3a4a2a'}
            opacity={storm ? 0.26 : 0.13}
          />
        )}
        {diagonals.map((d) => (
          <G key={d}>
            <Diagonal
              map={map}
              d={d}
              look={look}
              glow={glow}
              rim={rim}
              inside={inside}
              storm={storm}
              pass={inside ? 'all' : 'things'}
            />
            {people
              .filter((p) => Math.round(p.c + p.r) === d)
              .map((p) => (
                <Person key={p.id} p={p} />
              ))}
          </G>
        ))}
        {people
          .filter((p) => Math.round(p.c + p.r) > diagonals[diagonals.length - 1])
          .map((p) => (
            <Person key={p.id} p={p} />
          ))}
        <G>
          {marks.map((m) => (
            <MarkShape key={`${m.kind}-${m.c}-${m.r}`} mark={m} map={map} />
          ))}
        </G>
        {storm && (
          <Rect
            x={ext.x}
            y={ext.y}
            width={ext.w}
            height={ext.h}
            fill={STORM.veil.color}
            opacity={STORM.veil.opacity}
          />
        )}
        {light && light.tint.opacity > 0 && (
          <Rect
            x={ext.x}
            y={ext.y}
            width={ext.w}
            height={ext.h}
            fill={light.tint.color}
            opacity={light.tint.opacity}
          />
        )}
        {children}
      </Svg>
      {shownConditions && (
        <WeatherLayer conditions={shownConditions} size={{ width, height }} outdoor={!inside} />
      )}
      {onTap && (
        <Pressable
          accessibilityLabel={`The ${map.name}`}
          onPress={handle}
          style={StyleSheet.absoluteFill}
          testID={`iso-${map.name}`}
        />
      )}
      {spots.map((s) => {
        const tile = map.at(s.c, s.r);
        if (!tile) return null;
        const h0 = tile.h + (s.lift ?? 0);
        const m = project(s.c, s.r, h0);
        const far = s.reach ? project(s.c + s.reach.c, s.r + s.reach.r, h0 + s.reach.up) : m;
        // No bigger than the tile's top, so a spot never takes its neighbour's taps.
        const w = TILE_W * 0.45 * scale;
        const h = TILE_H * 0.7 * scale;
        return (
          <Pressable
            key={s.label}
            accessibilityRole="button"
            accessibilityLabel={s.label}
            onPress={s.onPress}
            style={{
              position: 'absolute',
              left: offX + (Math.min(m.x, far.x) - view.x) * scale - w / 2,
              top: offY + (Math.min(m.y, far.y) - view.y) * scale - h / 2,
              width: w + Math.abs(far.x - m.x) * scale,
              height: h + Math.abs(far.y - m.y) * scale,
            }}
          />
        );
      })}
    </View>
  );
}

function Person({ p }: { p: Walker }) {
  const m = project(p.c, p.r, p.h);
  return (
    <IsoPerson
      x={m.x}
      y={m.y}
      looks={p.looks}
      pose={p.pose}
      phase={p.phase}
      name={p.name}
      me={p.me}
    />
  );
}
