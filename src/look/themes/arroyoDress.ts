/**
 * src/look/themes/arroyoDress.ts: was in Arroyo wo steht.
 * Alles ist Dekor ohne Kollision. Fassaden liegen in den Körpern (die Levelwand dahinter wird ausgeschnitten), nichts ragt in
 * die Spuren z = 18, 42, 50, 58, 82 (je 2 m breit, 5 m Luft) und die Kurvenbögen um x = 28 und x = 122.
 */

import type { BuiltLevel } from '../../levels/types';
import { artAspect, artUv } from '../art';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import {
  acUnit, awning, billboard, conduit, crate, dish, downspout, duct, dumpster, facade, fence, gooseneck, hedge, palm, patch, planter, pylon, streetLight,
  trashCan, tuft, utilityPole, ventPipe, wallAc, waterTank, type Bay, type FacadeSpec,
} from '../parts';
import { leadTo, type LeadStyle } from '../rails';
import type { CutRect } from '../theme';
import { hanghaeuser, hills, house, mass, tower, palmRow } from '../town';
import { dickicht } from '../weit/dickicht';

type Facing = 'north' | 'south' | 'east' | 'west';
interface Body { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number; readonly y0: number; readonly y1: number }

const LOMA: Body = { x0: 42, z0: 0, x1: 62, z1: 12, y0: 0, y1: 9.5 };
const FOTO: Body = { x0: 68, z0: 0, x1: 87, z1: 12, y0: 0, y1: 13 };
const SURCO: Body = { x0: 90, z0: 88, x1: 117, z1: 100, y0: 0, y1: 12.5 };
const CASA: Body = { x0: 145, z0: 28, x1: 150, z1: 72, y0: 6, y1: 15 };

const PLASTER = '#dccfb6', CREAM = '#e6dcc6', PETROL = '#2b6264', RED = '#b04036', FADE = '#d9c7a4';

const cut = (b: Body, facing: Facing): CutRect => {
  const alongX = facing === 'north' || facing === 'south';
  return {
    facing, at: facing === 'north' ? b.z0 : facing === 'south' ? b.z1 : facing === 'west' ? b.x0 : b.x1,
    a: alongX ? [b.x0, b.x1] : [b.z0, b.z1], b: [b.y0, b.y1],
  };
};

/** Kanal- und Ladenwände: Bereich der Levelwand und Rahmen der neuen Wand. */
interface Wall { readonly facing: Facing; readonly at: number; readonly a: readonly [number, number]; readonly y: readonly [number, number] }
const W_LADEN: Wall = { facing: 'west', at: 62, a: [61, 100], y: [0, 3] };
const W_BRUECKE: Wall = { facing: 'south', at: 42, a: [84, 104], y: [0, 3] };
const W_GALERIE: Wall = { facing: 'south', at: 42, a: [62, 77], y: [0, 3] };
const W_KANAL: Wall = { facing: 'north', at: 55, a: [55, 76], y: [0, 3] };
const W_VORD: Wall = { facing: 'north', at: 50, a: [84, 106], y: [0, 3] };
const W_MARKT: Wall = { facing: 'west', at: 111.5, a: [62, 76], y: [0, 6] };
const W_HOFN: Wall = { facing: 'south', at: 61, a: [55, 62], y: [0, 3] };
const WALLS = [W_LADEN, W_BRUECKE, W_GALERIE, W_KANAL, W_VORD, W_MARKT, W_HOFN];

export const ARROYO_CUTS: readonly CutRect[] = [
  ...(['south', 'west', 'east'] as const).map((f) => cut(LOMA, f)),
  ...(['south', 'west', 'east'] as const).map((f) => cut(FOTO, f)),
  ...(['north', 'west', 'east'] as const).map((f) => cut(SURCO, f)),
  cut(CASA, 'west'), cut(CASA, 'north'), cut(CASA, 'south'),
  ...WALLS.map((w): CutRect => ({ facing: w.facing, at: w.at, a: w.a, b: w.y })),
];

const frameOf = (w: Wall): Frame => {
  switch (w.facing) {
    case 'south': return new Frame([w.a[0], w.y[0], w.at], SOUTH);
    case 'north': return new Frame([w.a[1], w.y[0], w.at], NORTH);
    case 'east': return new Frame([w.at, w.y[0], w.a[1]], EAST);
    case 'west': return new Frame([w.at, w.y[0], w.a[0]], WEST);
  }
};
const side = (b: Body, f: Facing, y = b.y0): Frame => wallFrame(f, b.x0, b.z0, b.x1, b.z1, y);

const repeat = (n: number, a0: number, step: number, make: (a: number, i: number) => Bay | Bay[] | null): Bay[] =>
  Array.from({ length: n }, (_, i) => make(a0 + i * step, i)).flatMap((b) => b ?? []);

function lomaMiga(k: Kit): void {
  const f = side(LOMA, 'south', 1.5);
  const arches = [1.0, 7.4, 13.8].map((a): Bay => ({ kind: 'shop', a0: a, a1: a + 5.2, y0: 0.08, y1: 3.75, arch: 1.35, trim: PETROL, mullions: 4 }));
  facade(k, f, 20, 8, {
    wall: 'stucco', tint: PLASTER, depth: 0.38,
    bays: [...arches, ...repeat(6, 1.75, 3.05, (a, i) => ({ kind: 'window', a0: a, a1: a + 1.25, y0: 5.05, y1: 6.95, sill: true, trim: PETROL, ...(i % 3 === 1 ? {} : { awning: { drop: 0.62, out: 0.75, tint: RED, stripe: FADE, lift: 0.1 } }) }))],
    plinth: { h: 0.62, mat: 'brick', tint: '#c9b7a4' },
    bands: [{ y: 4.36, h: 0.24, out: 0.13, tint: CREAM }, { y: 7.55, h: 0.3, out: 0.22, tint: CREAM }],
    parapet: { h: 0.7, tint: CREAM },
  }, 3);
  // Stoffbahnen über den Bögen, dazwischen der Name auf Keramik.
  for (const a of [1.0, 7.4, 13.8]) awning(k, f, a - 0.2, a + 5.4, 3.98, { drop: 0.95, out: 1.55, tint: RED });
  k.sign(f, 10, 7.98, 4.4, 'loma', 0.02, 0.12, PETROL);
  k.box('steel', f, 7.7, 7.8, 7.8, 8.0, 0, 0.1, '#444');
  gooseneck(k, f, 8.6, 8.85);
  gooseneck(k, f, 11.4, 8.85);
  const cu = artUv('sign', 'clock');
  k.box('steel', f, 9.66, 10.34, 4.72, 5.4, 0, 0.14, '#3a3833', 'f');
  k.art('sign', [f.p(9.66, 4.72, 0.141), f.p(10.34, 4.72, 0.141), f.p(10.34, 5.4, 0.141), f.p(9.66, 5.4, 0.141)], cu);
  for (const a of [0.35, 19.65]) downspout(k, f, a, 0, 7.5, '#a08f76');
  hedge(k, f, 6.35, 7.25, 0.75, 0.08, 0.6, 5);
  hedge(k, f, 12.75, 13.65, 0.75, 0.08, 0.6, 6);

  // Westseite: Wandbild einer Bäckerei von früher, Klimageräte, Zähler.
  const w = side(LOMA, 'west', 0);
  facade(k, w, 12, 9.5, {
    wall: 'stucco', tint: scale(PLASTER, 0.97), depth: 0.3,
    bays: [
      { kind: 'window', a0: 1.6, a1: 2.8, y0: 6.5, y1: 8.3, sill: true, trim: PETROL },
      { kind: 'window', a0: 9.4, a1: 10.6, y0: 6.5, y1: 8.3, sill: true, trim: PETROL },
      { kind: 'shutter', a0: 8.6, a1: 11.3, y0: 0.1, y1: 3.1, trim: '#6f8f8c', art: 'g2' },
    ],
    plinth: { h: 1.1, mat: 'brick', tint: '#c9b7a4' },
    bands: [{ y: 9.05, h: 0.3, out: 0.22, tint: CREAM }],
    parapet: { h: 0.7, tint: CREAM },
  }, 8);
  k.decal(w, 6.0, 5.6, 5.0, 'ghost', '#ffffff', 2.4);
  k.sign(w, 6.0, 3.55, 5.4, 'pan', 0.02, 0.1, '#7d4a3f');
  gooseneck(k, w, 4.6, 4.9);
  gooseneck(k, w, 7.4, 4.9);
  wallAc(k, w, 4.2, 6.6);
  conduit(k, w, 0.55, 0, 9);
  downspout(k, w, 11.75, 0, 9);
  for (const [a, n] of [[1.4, 'p1'], [2.35, 'p3'], [3.3, 'p1']] as const) k.sign(w, a, 1.45, 0.85, n, 0.0, 0.015, '#d8ccb0');

  const e = side(LOMA, 'east', 3);
  facade(k, e, 12, 6.5, {
    wall: 'brickPaint', tint: '#c9a487', depth: 0.25,
    bays: [{ kind: 'door', a0: 1.0, a1: 2.0, y0: 0.05, y1: 2.2 }, { kind: 'vent', a0: 4, a1: 5, y0: 2.4, y1: 3.2 }, { kind: 'window', a0: 7.6, a1: 8.8, y0: 3.3, y1: 4.9, sill: true, trim: PETROL }],
    parapet: { h: 0.7, tint: CREAM },
  }, 5);
  conduit(k, e, 3.0, 0, 6);
  k.decal(e, 6.2, 0.3, 3.4, 'g4');

  // Dach
  const y = 9.52;
  acUnit(k, 46, y, 3.4, 1.3);
  acUnit(k, 49.3, y, 4, 1.0, 90);
  ventPipe(k, 52, y, 6, 1.6, 0.16);
  ventPipe(k, 52.8, y, 6.3, 1.1, 0.1);
  // Der Backofen hat einen gemauerten Schornstein.
  k.block('brick', 57.5, y, 3, 1.5, 3.4, 1.1, '#e0c4ae');
  k.block('concRaw', 57.5, y + 3.4, 3, 1.75, 0.16, 1.35, '#cbbfa9');
  ventPipe(k, 57.2, y + 3.5, 3, 0.7, 0.16);
}

function dobleOcho(k: Kit): void {
  // Untere Zone folgt der Terrassenstufe bei x = 82.
  const f = side(FOTO, 'south', 3);
  const glassBand = repeat(8, 0.9, 2.2, (a) => ({ kind: 'window', a0: a, a1: a + 2.02, y0: 4.35, y1: 5.7, trim: '#3b3a36' }));
  facade(k, f, 19, 10, {
    wall: 'stucco', tint: '#d6cdba', depth: 0.42,
    bays: [
      { kind: 'shop', a0: 0.8, a1: 5.0, y0: 0.1, y1: 3.0, trim: '#3b3a36', awning: { drop: 0.55, out: 1.1, tint: '#d8c9a5', stripe: '#8d3b32' } },
      { kind: 'door', a0: 5.9, a1: 6.9, y0: 0.1, y1: 2.35 },
      { kind: 'shop', a0: 7.8, a1: 13.2, y0: 0.1, y1: 3.0, trim: '#3b3a36' },
      { kind: 'shutter', a0: 15.0, a1: 18.3, y0: 1.6, y1: 4.0, trim: '#8c9a94', art: 'g1' },
      ...glassBand.filter((b) => b.a1 < 14.6 || b.y0 > 4.3),
    ],
    plinth: { h: 0.5, mat: 'tileWall', tint: '#8c3a30' },
    bands: [{ y: 3.55, h: 0.3, out: 0.16, tint: CREAM }, { y: 6.15, h: 0.18, out: 0.1, tint: CREAM }],
    parapet: { h: 0.55, tint: '#e9dcc0' },
  }, 11);
  // Obergeschoss: Lochkeramik als Raster vor dunkler Tiefe.
  const g = f.at(0.8, 6.6, 0.02);
  k.quad('dark', [g.p(0, 0, 0.0), g.p(17.4, 0, 0.0), g.p(17.4, 3.0, 0.0), g.p(0, 3.0, 0.0)], '#4a3f34');
  const n = 29;
  for (let i = 0; i <= n; i++) k.box('stucco', g, i * 0.6 - 0.05, i * 0.6 + 0.05, 0, 3, 0, 0.2, '#e3d2b0', 'b');
  for (let j = 0; j <= 5; j++) k.box('stucco', g, -0.05, 17.45, j * 0.6 - 0.05, j * 0.6 + 0.05, 0, 0.17, '#e3d2b0', 'b');
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) if ((i * 7 + j * 3) % 5 < 2) k.box('stucco', g, i * 0.6 + 0.05, i * 0.6 + 0.55, j * 0.6 + 0.05, j * 0.6 + 0.55, 0.02, 0.1, (i + j) % 3 ? '#dcc7a2' : '#c98a68', 'b');
  // Senkrechter Kasten
  const H = 5.6, W = H * artAspect('sign', 'foto');
  for (const [fr, off] of [[new Frame(f.p(1.75, 0, 0), f.u), 1], [new Frame(f.p(1.45, 0, 0), [-f.u[0], 0, -f.u[2]]), -1]] as const) {
    const a0 = off > 0 ? -0.35 - W : 0.35;
    k.art('sign', [fr.p(a0, 6.4, 0.001), fr.p(a0 + W, 6.4, 0.001), fr.p(a0 + W, 6.4 + H, 0.001), fr.p(a0, 6.4 + H, 0.001)], artUv('sign', 'foto'));
  }
  k.box('steel', f, 1.45, 1.75, 6.4, 6.4 + H, 0.35, 0.35 + W, RED, 'lr');
  for (const y of [7.0, 11.4]) k.box('steel', f, 1.55, 1.65, y, y + 0.08, 0, 0.36, '#3b3a36');
  const uv = artUv('sign', 'tariff');
  k.art('sign', [f.p(11.4, 0.9, -0.36), f.p(12.5, 0.9, -0.36), f.p(12.5, 2.0, -0.36), f.p(11.4, 2.0, -0.36)], uv);

  const w = side(FOTO, 'west', 3);
  facade(k, w, 12, 10, {
    wall: 'stucco', tint: '#cfa98c', depth: 0.28,
    bays: [{ kind: 'window', a0: 8.6, a1: 9.8, y0: 4.2, y1: 5.8, sill: true, trim: '#3b3a36' }, { kind: 'window', a0: 8.6, a1: 9.8, y0: 7.4, y1: 9.0, sill: true, trim: '#3b3a36' }, { kind: 'vent', a0: 1.0, a1: 1.9, y0: 3.6, y1: 4.5 }],
    parapet: { h: 0.55, tint: '#e9dcc0' },
  }, 21);
  k.decal(w, 4.9, 4.6, 6.0, 'fisch', '#ffffff');
  conduit(k, w, 11.2, 0, 9.6);
  wallAc(k, w, 7.2, 7.8);
  const e = side(FOTO, 'east', 4.5);
  facade(k, e, 12, 8.5, {
    wall: 'stucco', tint: '#d6cdba', depth: 0.28,
    bays: repeat(3, 1.6, 3.4, (a, i) => [{ kind: 'window', a0: a, a1: a + 1.4, y0: 1.2, y1: 2.8, sill: true, trim: '#3b3a36' }, ...(i === 1 ? [] : [{ kind: 'window' as const, a0: a, a1: a + 1.4, y0: 4.6, y1: 6.2, sill: true, trim: '#3b3a36' }])]),
    parapet: { h: 0.55, tint: '#e9dcc0' },
  }, 25);
  downspout(k, e, 0.4, 0, 8.3);
  const y = 13.02;
  billboard(k, new Frame([79, y, 7.2], SOUTH), 9.4, 1.5, 'board1');
  acUnit(k, 71, y, 5, 1.5);
  acUnit(k, 72.8, y, 5.2, 1.1);
  waterTank(k, 85, y, 3.2, 1.15, 2.2, 2.1);
}

function surcoSeco(k: Kit): void {
  // Nordseite: links (Osten) liegt das Dach auf 6 m, rechts die Rampe.
  const f = side(SURCO, 'north', 6);
  facade(k, f, 27, 6.5, {
    wall: 'stucco', tint: '#d2c0a2', depth: 0.34,
    bays: [
      { kind: 'shutter', a0: 2.2, a1: 6.6, y0: 0.05, y1: 3.7, trim: '#7fa3ac', art: 'g3' },
      { kind: 'shutter', a0: 8.8, a1: 12.4, y0: 0.05, y1: 2.9, trim: '#7fa3ac', open: 0.28 },
      { kind: 'door', a0: 13.3, a1: 14.3, y0: 0.05, y1: 2.2, trim: '#8fb0b6' },
      ...repeat(4, 16.2, 2.6, (a) => ({ kind: 'window', a0: a, a1: a + 1.7, y0: 1.6, y1: 3.1, sill: true, trim: '#7fa3ac' })),
    ],
    plinth: { h: 0.9, mat: 'stucco', tint: '#c3b498' },
    bands: [{ y: 6.1, h: 0.26, out: 0.1, tint: '#ead8b6' }],
  }, 31);
  // Untergeschoss zur Rampe: gleicher Putz, hellblauer Streifen wie an den Toren, Lisenen im Fensterraster.
  k.quad('stucco', [f.p(15, -3, 0), f.p(27, -3, 0), f.p(27, 0, 0), f.p(15, 0, 0)], '#d8c8ac');
  k.box('paint', f, 15, 27, -0.42, -0.02, 0, 0.03, '#8fb7c4');
  for (const a of [15.2, 18.2, 20.8, 23.4, 26.7]) k.box('stucco', f, a - 0.17, a + 0.17, -3, 0.9, 0, 0.09, '#e2d4b8');
  for (const a of [19.5, 24.9]) k.art('sign', [f.p(a - 0.6, -1.5, 0.012), f.p(a + 0.6, -1.5, 0.012), f.p(a + 0.6, -0.8, 0.012), f.p(a - 0.6, -0.8, 0.012)], artUv('sign', 'grille'));
  k.decal(f, 22.1, -2.2, 2.0, 't2');
  k.quad('concRaw', [f.p(0, -6, 0), f.p(15, -6, 0), f.p(15, 0, 0), f.p(0, 0, 0)], '#b9ab96');
  // Handgemalt, 5,2 m breit; daneben das saubere Rechteck des alten Schilds.
  const h = 6.4 / artAspect('sign', 'surco');
  k.decal(f, 23, 4.0, 3.0, 'ghost', '#fff6e0', 1.3);
  k.art('sign', [f.p(4.6, 4.15, 0.012), f.p(11, 4.15, 0.012), f.p(11, 4.15 + h, 0.012), f.p(4.6, 4.15 + h, 0.012)], artUv('sign', 'surco'));
  for (const a of [5.6, 7.8, 10]) gooseneck(k, f, a, 5.72);
  // Hellblaue Stahlwinkel unter der Traufe
  for (let i = 0; i < 10; i++) {
    const a = 1.3 + i * 2.7;
    k.tube('steel', [f.p(a, 5.35, 0.02), f.p(a, 6.05, 0.62)], 0.03, 5, '#8fb7c4');
    k.box('steel', f, a - 0.03, a + 0.03, 6.02, 6.1, 0, 0.7, '#8fb7c4', 'b');
  }
  k.box('corr', f, 0, 27, 6.1, 6.16, 0, 0.8, '#b9b6a8', 'b');
  downspout(k, f, 14.8, 0, 6, '#8fb7c4');
  conduit(k, f, 12.85, 0, 5.8);

  const w = side(SURCO, 'west', 3);
  facade(k, w, 12, 9.5, {
    wall: 'stucco', tint: '#cbb697', depth: 0.3,
    bays: [{ kind: 'shutter', a0: 0.9, a1: 3.6, y0: 0.05, y1: 2.8, trim: '#8a9a96', art: 'g4' }, { kind: 'window', a0: 5.0, a1: 6.6, y0: 6.1, y1: 7.6, sill: true, trim: '#7fa3ac' }, { kind: 'window', a0: 1.4, a1: 3.0, y0: 6.1, y1: 7.6, sill: true, trim: '#7fa3ac' }],
    plinth: { h: 0.9, mat: 'concRaw', tint: '#a99b86' },
    bands: [{ y: 9.1, h: 0.26, out: 0.1, tint: '#ead8b6' }],
  }, 35);
  k.sign(w, 2.25, 3.4, 3.6, 'llantas', 0.02, 0.12, '#5b4422');
  k.decal(w, 6.3, 3.5, 1.6, 'paste');
  downspout(k, w, 4.35, 0, 9, '#8fb7c4');
  wallAc(k, w, 4.0, 6.4);
  const e = side(SURCO, 'east', 6);
  facade(k, e, 12, 6.5, { wall: 'stucco', tint: '#cbb697', depth: 0.3, bays: repeat(3, 1.4, 3.4, (a) => ({ kind: 'window', a0: a, a1: a + 1.8, y0: 2.4, y1: 4.2, sill: true, trim: '#7fa3ac' })), plinth: { h: 0.9, mat: 'concRaw', tint: '#a99b86' } }, 38);
  k.quad('concRaw', [e.p(0, -6, 0), e.p(12, -6, 0), e.p(12, 0, 0), e.p(0, 0, 0)], '#b9ab96');

  // Sägezahndach, Glas nach Norden
  const y = 12.52, teeth = 6, tw = 27 / teeth;
  for (let i = 0; i < teeth; i++) {
    const x0 = 90 + i * tw, x1 = x0 + tw;
    const A: P3 = [x0, y, 88.2], B: P3 = [x0, y, 99.8], C: P3 = [x1, y, 99.8], D: P3 = [x1, y, 88.2], E: P3 = [x0 + 0.05, y + 2.3, 88.2], F: P3 = [x0 + 0.05, y + 2.3, 99.8];
    k.quad('glass', [A, B, F, E], '#8f8a80', [i * 3.6, 0]);
    k.quad('corr', [C, D, E, F], '#b7ada0');
    k.poly('stucco', [D, A, E], [[0, 0], [tw, 0], [tw, 2.3]], '#d8bf98');
    k.poly('stucco', [B, C, F], [[0, 0], [tw, 0], [0, 2.3]], '#d8bf98');
    k.tube('steel', [E, F], 0.05, 5, '#8fb7c4');
  }
}

function casaCauce(k: Kit): void {
  const f = side(CASA, 'west', 6);
  const vents = repeat(5, 3.0, 4.4, (a) => ({ kind: 'vent', a0: a, a1: a + 1.5, y0: 6.6, y1: 7.6 }));
  facade(k, f, 44, 9, {
    wall: 'stucco', tint: '#e6dac0', depth: 0.34,
    bays: [
      ...vents,
      { kind: 'shutter', a0: 3, a1: 7, y0: 0.05, y1: 3.2, trim: '#5f7f86', art: 'g1' },
      { kind: 'door', a0: 9.2, a1: 10.2, y0: 0.05, y1: 2.2 },
      ...repeat(4, 12.2, 3.1, (a) => ({ kind: 'shop', a0: a, a1: a + 2.4, y0: 0.6, y1: 2.9, trim: PETROL })),
      ...repeat(3, 34, 3.0, (a) => ({ kind: 'window', a0: a, a1: a + 1.2, y0: 5.4, y1: 7.2, sill: true, trim: PETROL })),
      { kind: 'shutter', a0: 34.2, a1: 38.4, y0: 0.05, y1: 3.2, trim: '#5f7f86' },
    ],
    plinth: { h: 1.0, mat: 'tileWall', tint: '#2b6264' },
    bands: [{ y: 4.2, h: 0.24, out: 0.1, tint: '#efe4cb' }, { y: 8.5, h: 0.32, out: 0.2, tint: '#efe4cb' }],
    parapet: { h: 0.6, tint: '#efe4cb' },
  }, 41);
  k.sign(f, 17.6, 3.0, 6.4, 'cauce', 0.02, 0.1, '#7d7463');
  // Laufsteg auf 4,2 m
  k.box('galv', f, 1, 30, 4.44, 4.5, 0.02, 1.15, '#a29c8e', 'b');
  for (let a = 1.2; a < 30; a += 2.4) k.tube('steel', [f.p(a, 3.6, 0.02), f.p(a, 4.44, 1.1)], 0.03, 5, '#4f6d70');
  fence(k, f.p(1, 4.5, 1.1), f.p(30, 4.5, 1.1), 1.05, '#4f6d70');
  // Treppenturm mit Falda und Wasserpegel
  const t = f.at(24.2, 0, 0.02);
  k.box('stucco', t, 0, 6.2, 0, 13.5, 0, 0.5, '#d2a180', 'bu');
  k.box('stucco', t, -0.15, 6.35, 13.5, 13.9, -0.2, 0.65, '#efe4cb', 'b');
  k.block('stucco', 147.4, 15, 28 + 24.2 + 3.1, 6.2, 4.5, 4.8, '#d2a180', 90);
  k.block('roofTile', 147.4, 19.5, 28 + 24.2 + 3.1, 6.8, 0.22, 5.4, '#ffffff', 90);
  k.decal(t.at(0, 0, 0.5), 3.1, 8.6, 4.8, 'falda');
  k.box('dark', t, 2.95, 3.25, 1.2, 8.0, 0.5, 0.505, '#1b1613', 'b');
  const ru = artUv('sign', 'relief');
  for (let j = 0; j < 3; j++) k.art('sign', [t.p(4.2, 1.6 + j * 1.75, 0.506), t.p(5.7, 1.6 + j * 1.75, 0.506), t.p(5.7, 3.2 + j * 1.75, 0.506), t.p(4.2, 3.2 + j * 1.75, 0.506)], ru);
  for (const z of [36, 63]) {
    k.block('galv', 147.5, 15, z, 2.0, 1.1, 2.0, '#b9b2a2');
    k.tube('galv', [[147.5, 16.1, z], [147.5, 17.2, z], [146.6, 17.9, z], [145.8, 17.9, z]], 0.55, 14, '#c5beaf');
  }
  for (const a of [11.4, 32.4, 43.5]) downspout(k, f, a, 0, 8.4, '#8a7f6e');
  for (const fc of ['north', 'south'] as const) facade(k, side(CASA, fc, 6), 5, 9, { wall: 'stucco', tint: '#e0d2b5', bays: [], parapet: { h: 0.6, tint: '#efe4cb' } });
  billboard(k, new Frame([147.6, 15, 40.5], WEST), 8, 1.6, 'board2');
}

/** Läden an der Hofkante (x = 62): die Spur z = 82 bleibt frei von allem, was vorsteht. */
function hofShops(k: Kit): void {
  const f = frameOf(W_LADEN);
  facade(k, f, 39, 3, {
    wall: 'stucco', tint: '#cfa98a', depth: 0.42,
    bays: [
      { kind: 'shop', a0: 1.0, a1: 5.2, y0: 0.08, y1: 2.45, trim: '#7b3a30' },
      { kind: 'door', a0: 5.7, a1: 6.6, y0: 0.05, y1: 2.15 },
      { kind: 'shutter', a0: 7.6, a1: 11.2, y0: 0.05, y1: 2.45, trim: '#a9805a', art: 'g2' },
      { kind: 'shop', a0: 12.2, a1: 16.6, y0: 0.08, y1: 2.45, trim: PETROL },
      { kind: 'vent', a0: 17.4, a1: 18.2, y0: 1.7, y1: 2.4 },
      { kind: 'dark', a0: 24.4, a1: 26.6, y0: 0, y1: 2.0 },
      { kind: 'shutter', a0: 28.6, a1: 32.2, y0: 0.05, y1: 2.4, trim: '#8d9a94', art: 'g3' },
      { kind: 'door', a0: 33.4, a1: 34.3, y0: 0.05, y1: 2.15 },
    ],
    plinth: { h: 0.45, mat: 'tileWall', tint: '#9c4a38' },
    bands: [{ y: 2.62, h: 0.2, out: 0.06, tint: CREAM }],
  }, 51);
  awning(k, f, 0.8, 5.4, 2.52, { drop: 0.5, out: 1.15, tint: '#c9a24a', stripe: '#efe2c0' });
  awning(k, f, 12.0, 16.8, 2.52, { drop: 0.5, out: 1.15, tint: '#2f6f94', stripe: '#e9e2cf' });
  wallAc(k, f, 9.4, 1.0);
  conduit(k, f, 18.6, 0, 2.6);
  k.sign(f, 6.15, 2.28, 1.3, 'tacos', 0.02, 0.05);
  for (const [a, n] of [[22.6, 'p2'], [23.5, 'p4'], [27.4, 'p1']] as const) k.sign(f, a, 0.95, 0.8, n, 0, 0.012, '#d8ccb0');
  const n = frameOf(W_HOFN);
  facade(k, n, 7, 3, { wall: 'stucco', tint: '#cfa98a', depth: 0.42, bays: [{ kind: 'shutter', a0: 1.4, a1: 5.4, y0: 0.05, y1: 2.45, trim: '#6f8f8c', art: 'g4' }], plinth: { h: 0.45, mat: 'tileWall', tint: '#9c4a38' }, bands: [{ y: 2.62, h: 0.2, out: 0.06, tint: CREAM }] }, 57);
}

/** Marktzeile auf der Terrasse (x = 111,5, z 62 bis 71). */
function terraceShops(k: Kit): void {
  const f = frameOf(W_MARKT).at(0, 3);
  facade(k, f, 14, 3, {
    wall: 'stucco', tint: '#dcc39b', depth: 0.42,
    bays: [
      { kind: 'shop', a0: 0.8, a1: 4.2, y0: 0.08, y1: 2.35, trim: PETROL },
      { kind: 'shop', a0: 4.7, a1: 8.3, y0: 0.08, y1: 2.35, trim: PETROL },
    ],
    plinth: { h: 0.4, mat: 'tileWall', tint: '#2f6d70' },
    bands: [{ y: 2.66, h: 0.2, out: 0.06, tint: CREAM }],
  }, 61);
  awning(k, f, 0.6, 8.5, 2.5, { drop: 0.5, out: 1.2, tint: RED, stripe: '#ead9b8' });
  k.quad('concRaw', [f.p(0, -3, 0), f.p(14, -3, 0), f.p(14, 0, 0), f.p(0, 0, 0)], '#b9ab96');
  for (const [a, t] of [[1.2, '#c98a3a'], [2.0, '#7d9a4a'], [5.4, '#b5523a'], [6.3, '#d0a04a']] as const) {
    crate(k, 111.5 - 0.45, 3, 62 + a, 0.6, 90);
    k.block('cloth', 111.5 - 0.45, 3.32, 62 + a, 0.44, 0.09, 0.5, t, 90);
  }
}

/** Sichtbetonwände am Kanal: flache Bögen an der Brücke, Rippen und Pegel. */
function canal(k: Kit): void {
  const spec = (bays: Bay[], depth: number): FacadeSpec => ({ wall: 'concRaw', tint: '#ffffff', depth, bays });
  const b = frameOf(W_BRUECKE);
  facade(k, b, 20, 3, spec([1.0, 7.3, 13.6].map((a): Bay => ({ kind: 'conc', a0: a, a1: a + 5.4, y0: 0, y1: 2.35, arch: 1.0, trim: '#8c8272' })), 1.5));
  for (const a of [0.5, 6.85, 13.15, 19.5]) {
    k.box('concRaw', b, a - 0.32, a + 0.32, 0, 2.55, 0, 0.14, '#efe4d2', 'bu');
    k.box('dark', b, a - 0.24, a + 0.24, 2.55, 2.66, 0, 0.12, '#2c2824', 'b');
    k.decal(b, a, 0.05, 0.42, 'pegel', '#ffffff', 1.8, 0.145);
  }
  const g = frameOf(W_GALERIE);
  facade(k, g, 15, 3, spec([1.0, 5.6, 10.2].map((a): Bay => ({ kind: 'conc', a0: a, a1: a + 3.8, y0: 0, y1: 2.3, arch: 0.8, trim: '#8c8272' })), 1.2));
  for (const a of [0.5, 5.2, 9.8, 14.5]) k.box('concRaw', g, a - 0.28, a + 0.28, 0, 2.55, 0, 0.12, '#efe4d2', 'bu');
  // Südlicher Kanalrand: Ader 17 über drei Auslässen
  const s = frameOf(W_KANAL);
  facade(k, s, 21, 3, spec([3.2, 17.2].map((a): Bay => ({ kind: 'dark', a0: a, a1: a + 1.3, y0: 0.35, y1: 1.65, arch: 0.65 })), 0.9));
  for (const a of [3.85, 17.85]) {
    k.decal(s, a, 0.0, 1.1, 'leak', '#5d5348', 0.7, 0.015);
    for (let i = 0; i < 6; i++) k.box('steel', s, a - 0.58 + i * 0.22, a - 0.555 + i * 0.22, 0.35, 1.62, -0.12, -0.095, '#5a4a3c');
  }
  k.decal(s, 10.6, 0.42, 5.4, 'ader');
  k.decal(s, 7.0, 0.3, 2.0, 't2');
  k.decal(s, 14.8, 0.5, 1.5, 't1');
  const v = frameOf(W_VORD);
  facade(k, v, 22, 3, spec([2, 7.2, 12.4, 17.6].map((a): Bay => ({ kind: 'conc', a0: a, a1: a + 2.6, y0: 0.5, y1: 2.2, trim: '#857b6c' })), 0.35));
  for (const a of [5.9, 11.1, 16.3]) k.decal(v, a, 1.0, 0.7, 'leak', '#ffffff', 1.9);
  k.decal(v, 13.7, 0.55, 2.5, 't3', '#ffffff', undefined, -0.33);
}

/** Alte Kachelbänder an den Stufen der Marktterrassen: machen jede Stufe schon von weitem lesbar. */
function risers(k: Kit): void {
  const tints = ['#2f6d70', '#b5583f', '#c99a4b', '#2f6d70'] as const;
  [42, 62, 82, 102].forEach((x, i) => {
    const y = 1.5 * i;
    const f = new Frame([x, y, 12], WEST);
    k.quad('tileWall', [f.p(0, 0.12, 0.008), f.p(9, 0.12, 0.008), f.p(9, 0.62, 0.008), f.p(0, 0.62, 0.008)], tints[i]!, [0, 0], { shadow: false });
    k.quad('tileWall', [f.p(0, 0.62, 0.008), f.p(9, 0.62, 0.008), f.p(9, 1.3, 0.008), f.p(0, 1.3, 0.008)], '#e8dcc2', [0, 0.62], { shadow: false });
    // Helle Vorderkante
    k.quad('nosing', [f.p(0, 1.42, 0.007), f.p(9, 1.42, 0.007), f.p(9, 1.507, 0.007), f.p(0, 1.507, 0.007)], '#ffffff', [0, 0.05]);
    k.quad('nosing', [f.p(0, 1.507, 0.007), f.p(9, 1.507, 0.007), f.p(9, 1.507, -0.13), f.p(0, 1.507, -0.13)], '#ffffff', [0, 0.09]);
  });
}

function floors(k: Kit): void {
  // Hof: ausgeblichene Parkbuchten und Fahrpfeile, Ölflecken; Landeflächen bleiben ruhig.
  for (let i = 0; i < 8; i++) k.floor(31.5 + i * 2.9, 0, 86.8, 0.1, 'white', 0, '#ffffff', 4.6);
  k.floor(41.6, 0, 89.2, 20.4, 'white', 0, '#ffffff', 0.1);
  for (const [x, z, s] of [[33, 86, 1.4], [38.6, 87.5, 1.1], [47.4, 86.3, 1.7], [36, 66, 1.2], [58, 65, 1.3], [37, 9.5, 1.3], [58, 28, 1.2], [40, 27, 1.5]] as const) k.floor(x, 0, z, s, 'oil', x * 31);
  for (const [x, z] of [[36.5, 14.6], [57, 78.6], [35, 60], [90, 46]] as const) k.floor(x, 0, z, 0.8, 'manhole', x * 17);
  // Zebrastreifen vom Park zum Markt
  for (let i = 0; i < 9; i++) k.floor(31.4 + i * 1.05, 0, 31.8, 0.5, 'white', 0, '#f4ecd8', 3.2);
  k.floor(36, 0, 36.0, 12, 'yellow', 0, '#ffffff', 0.12);
  for (const [x, z, a] of [[44, 26, 12], [52, 34.4, -8], [33, 70, 40], [48, 77, -20], [58, 91, 5]] as const) k.floor(x, 0, z, 4.2, 'crack', a);
  for (const [x, z, a] of [[47, 41.2, 3], [40, 58.7, -4], [66, 46.5, 2], [96, 45.2, -3], [100, 72.5, 90], [88, 73.4, 85]] as const) k.floor(x, z > 62 ? 3 : 0, z, 3.4, 'skid', a, '#ffffff', 0.7);
  // Niedrigwasserrinne: feuchter, algendunkler Streifen neben der Spur, mit Einlaufrosten nur am Rand
  for (let i = 0; i < 8; i++) k.floor(62.5 + i * 5.6, 0, 45.6, 7.4, 'damp', (i % 2) * 180, '#ffffff', 2.0);
  for (const x of [79.2, 81.8]) k.floor(x, 0, 41.2, 1.0, 'grate');
  // Brückendeck: abgefahrene Mittellinie und Haltebalken
  k.floor(94, 3, 33, 19, 'yellow', 0, '#ffffff', 0.11);
  k.floor(94, 3, 33.24, 19, 'yellow', 0, '#ffffff', 0.11);
  k.floor(94, 3, 25.4, 19, 'white', 0, '#ffffff', 0.12);
}

function weeds(k: Kit): void {
  // Angewehtes Laub und Papier in den toten Ecken
  for (const [x, y, z, w, a] of [[61, 0, 54.2, 1.5, 10], [84.7, 0, 43, 1.6, 80], [76.4, 0, 43.0, 1.4, 200], [41.3, 0, 20.4, 1.3, 40], [32.4, 0, 36.6, 1.6, 0], [61.2, 0, 62.4, 1.5, 120], [90.6, 3, 87.2, 1.4, 60], [67.4, 3, 12.7, 1.3, 20], [103.4, 0, 48.9, 1.5, 0], [101.3, 3, 76.9, 1.3, 90], [83.3, 3, 23.2, 1.2, 0]] as const) k.floor(x, y, z, w, 'litter', a);
  let s = 1;
  const row = (x0: number, z0: number, x1: number, z1: number, y: number, n: number, size = 0.4): void => {
    const r = rng(s * 13 + 5);
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), 1.0);
      const q = r();
      tuft(k, x0 + (x1 - x0) * t + (r() - 0.5) * 0.12, y, z0 + (z1 - z0) * t + (r() - 0.5) * 0.12, size * (0.5 + r() * 0.9), s++, q < 0.62 ? 'grass' : q < 0.85 ? 'grassGreen' : 'weed');
    }
  };
  // Wildwuchs aus den Fugen, wo niemand fährt: dieselben Wandfüße wie das Gras
  const busch = (x0: number, z0: number, x1: number, z1: number, y: number, n: number): void => {
    const r = rng(n * 71 + Math.round(x0 * 3));
    for (let i = 0; i < n; i++) { const t = (i + 0.2 + r() * 0.6) / n; k.fundus((['bodendecker_a', 'strauch_a', 'bodendecker_b', 'strauch_c'] as const)[Math.floor(r() * 4)]!, [x0 + (x1 - x0) * t, y - 0.02, z0 + (z1 - z0) * t], { dreh: r() * 360, mass: 0.32 + r() * 0.3, farbe: '#efe6c0' }); }
  };
  busch(55.6, 54.8, 75.4, 54.8, 0, 9); busch(62.6, 42.2, 76.4, 42.2, 0, 6); busch(84.6, 42.2, 103.4, 42.2, 0, 8); busch(42.5, 24.2, 61.6, 24.2, 0, 8); busch(104, 24.4, 104, 39.4, 0, 6);
  row(55.5, 54.88, 75.5, 54.88, 0, 26, 0.42);
  row(62.4, 42.12, 76.6, 42.12, 0, 16, 0.42);
  row(84.4, 42.12, 103.6, 42.12, 0, 18, 0.45);
  row(84.4, 49.88, 105.6, 49.88, 0, 20, 0.36);
  row(41.88, 12.3, 41.88, 15.6, 0, 9, 0.36);
  row(61.88, 62, 61.88, 79, 0, 12, 0.3);
  row(42.3, 24.12, 61.8, 24.12, 0, 20, 0.42);
  row(30.2, 36.05, 61.8, 36.05, 0, 20, 0.26);
  row(30.05, 4.5, 30.05, 14, 0, 6, 0.28);
  row(62.2, 12.2, 67.8, 12.2, 3, 5, 0.3);
  row(89.88, 88.4, 89.88, 92, 3, 6, 0.4);
  row(104, 24.2, 104, 39.6, 0, 9, 0.4);
}

function greenery(k: Kit): void {
  // Beete im Westpark: Erde, Gräser, eine Palmengruppe
  for (const [cz, seed] of [[30, 1], [70, 2]] as const) {
    k.block('dirt', 28, 0.48, cz, 5.2, 0.03, 5.2, '#ffffff');
    const r = rng(seed * 77);
    dickicht(k, [25.5, cz - 2.5, 30.5, cz + 2.5], 0.5, () => 2.4, 900 + seed, { abstand: 1.15, min: 0, dicht: 0.85, mass: 0.62, ton: [1.02, 1, 0.82] });
    for (let i = 0; i < 26; i++) tuft(k, 28 + (r() - 0.5) * 4.7, 0.5, cz + (r() - 0.5) * 4.7, 0.45 + r() * 0.5, seed * 100 + i, r() < 0.5 ? 'grass' : r() < 0.6 ? 'grassGreen' : 'weed');
    palm(k, 27.5, 0.5, seed === 1 ? 28.25 : cz - 0.7, seed === 1 ? 15.5 : 13.4, 'fan', seed * 3 + 1);
    palm(k, 28.5, 0.5, seed === 1 ? 31.75 : cz + 0.8, seed === 1 ? 6.2 : 7.4, 'feather', seed * 3 + 2);
    if (seed === 2) palm(k, 27.3, 0.5, cz + 0.6, 17.2, 'fan', 9);
    else palm(k, 29.4, 0.5, 28.3, 9.6, 'fan', 10);
  }
  // Gruppen am Rand, ungleich
  const solo: readonly (readonly [number, number, number, number, 'fan' | 'feather', number])[] = [
    [38.6, 0, 2.2, 16.5, 'fan', 11], [40.3, 0, 1.2, 13.2, 'fan', 12], [36.6, 0, 0.6, 18.3, 'fan', 13],
    [65, 3, 2.6, 17.4, 'fan', 14], [66.4, 3, 1.4, 14.2, 'fan', 15],
    [104, 4.5, 2.2, 6.2, 'feather', 16],
    [-3.2, 0, 34.6, 16.8, 'fan', 21], [-4.6, 0, 36.2, 14.4, 'fan', 22], [-2.6, 0, 64.8, 18.4, 'fan', 23], [-4.2, 0, 66.4, 7.2, 'feather', 24], [-5.4, 0, 63.2, 13.6, 'fan', 25],
    [-3, 0, 12, 17.5, 'fan', 26], [-4.5, 0, 90, 15.8, 'fan', 27],
    [152.6, 0, 22, 19, 'fan', 31], [153.6, 0, 24.4, 16.5, 'fan', 32], [152.4, 0, 76.8, 20.5, 'fan', 33], [153.8, 0, 79, 17.8, 'fan', 34], [153, 0, 81.6, 21.5, 'fan', 35],
    [58.6, 0, 101.6, 16, 'fan', 41], [61, 0, 102.4, 12.8, 'fan', 42], [24, 0, 102, 15.2, 'fan', 43], [130, 0, 101.8, 19.5, 'fan', 44], [133, 0, 102.6, 21, 'fan', 45],
  ];
  for (const [x, y, z, h, kind, seed] of solo) palm(k, x, y, z, h, kind, seed);
}

function furniture(k: Kit): void {
  // Straßenlaternen am Rand, eine Holzmastreihe quer über den Fluss (Kabel ab 11 m).
  streetLight(k, 31.2, 0, 1.4, 8.4, 180 + 45);
  streetLight(k, 1.2, 0, 37.2, 8.6, 90);
  streetLight(k, 1.2, 0, 61.4, 8.6, 90);
  streetLight(k, 63.2, 3, 98.8, 8, 0 + 180);
  streetLight(k, 137, 6, 98.9, 8, 200);
  streetLight(k, 112.6, 6, 1.2, 8, 20);
  // Nachts streift die Hoflampe die Ranken an der Mauer
  if (k.nacht) k.lamp([94, 6.2, 79.6], '#ffbe7c', 34, 6.5);
  const line = (pts: readonly (readonly [number, number, number])[], h: number, yaw: number, tr: number): void => {
    let prev: P3[] | null = null;
    pts.forEach(([x, y, z], i) => {
      const cur = utilityPole(k, x, y, z, h, yaw, i === tr);
      if (prev) cur.forEach((p, j) => k.wire(prev![j]!, p, 0.55 + (j % 3) * 0.12, 0.013));
      prev = cur;
    });
  };
  line([[-22, 0, -3.4], [12, 0, -3.4], [44.5, 0, -2.2], [77, 0, -2.6], [108, 0, -3.2], [140, 0, -3], [172, 0, -4]], 14.5, 0, 2);
  line([[-18, 0, 103.4], [16, 0, 103], [50, 0, 102.6], [84, 0, 102.8], [118, 0, 103], [152, 0, 103.4]], 13.5, 0, 2);
  line([[-7.5, 0, -30], [-7.2, 0, 8], [-7, 0, 37], [-5.6, 0, 70], [-5.6, 0, 104], [-6, 0, 140]], 15.4, 90, 3);
  // Zwei Spannfelder quer über den Fluss, 12 m und höher
  for (const [a, b] of [[[44.5, 13.1, -2.2], [50, 12.2, 102.6]], [[108, 13.1, -3.2], [118, 12.2, 103]]] as const) for (const o of [-1.1, 0.35, 1.1]) k.wire([a[0] + o, a[1] + 0.9, a[2]], [b[0] + o, b[1] + 0.9, b[2]], 1.5 + Math.abs(o) * 0.3, 0.013);
  // Kleinkram an den Rändern
  trashCan(k, 63.0, 3, 11.4);
  trashCan(k, 41.4, 0, 10.9, '#7b5a3a');
  dumpster(k, 65, 3, 9.8, 0);
  dumpster(k, 60.6, 0, 98.9, 180, '#7a4a35');
  planter(k, 81.4, 3, 12.7, 0.8, 5);
  planter(k, 68.6, 3, 12.7, 0.8, 9, 'grassGreen');
  crate(k, 88.7, 3, 98.6, 0.9, 12);
  crate(k, 88.9, 3.56, 98.7, 0.7, 40, '#b5885a');
  // Solarfelder auf den flachen Podesten im Ostdach: Zellen, Leiterbahnen, Alurahmen
  for (const z of [30, 70]) {
    const f = new Frame([122, 6.553, z], SOUTH);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const a = -2.5 + i * 1.28, d = -2.45 + j * 2.5;
      const strich = (a0: number, d0: number, a1: number, d1: number, y: number, t: Tint): void => k.quad('paint', [f.p(a0, y, d1), f.p(a1, y, d1), f.p(a1, y, d0), f.p(a0, y, d0)], t);
      k.quad('glass', [f.p(a, 0, d + 2.3), f.p(a + 1.14, 0, d + 2.3), f.p(a + 1.14, 0, d), f.p(a, 0, d)], (i + j) % 3 ? '#33445c' : '#3a4a5e', [i * 3.6, 0.2]);
      for (let n = 1; n < 4; n++) strich(a + n * 0.285 - 0.009, d, a + n * 0.285 + 0.009, d + 2.3, 0.004, '#66737f');
      for (let n = 1; n < 8; n++) strich(a, d + n * 0.2875 - (n === 4 ? 0.018 : 0.009), a + 1.14, d + n * 0.2875 + (n === 4 ? 0.018 : 0.009), 0.005, n === 4 ? '#8b949b' : '#66737f');
      for (const e of [0, 1.105]) strich(a + e, d, a + e + 0.035, d + 2.3, 0.007, '#a9adb0');
      for (const e of [0, 2.265]) strich(a, d + e, a + 1.14, d + e + 0.035, 0.007, '#a9adb0');
    }
  }
  // Dachtechnik im Osten, außerhalb der Kehre
  for (const [x, z, s, a] of [[148, 6, 1.5, 0], [147.6, 9, 1.2, 90], [148.4, 92, 1.5, 0], [146.4, 96.4, 1.3, 90]] as const) acUnit(k, x, 6, z, s, a);
}

/** Pumpenhaus und alles jenseits der Mapgrenze. */
function beyond(k: Kit): void {
  // Pumpenhalle: überstrichene Ziegel, Oberlichter, schräges Wellblech, Trockenfisch
  const P: Body = { x0: -13, z0: 38, x1: -0.35, z1: 62, y0: 0, y1: 10.6 };
  const f = side(P, 'east');
  facade(k, f, 24, 10.6, { wall: 'brickPaint', tint: '#e3d8c0', depth: 0.22, bays: repeat(7, 1.3, 3.15, (a) => ({ kind: 'window', a0: a, a1: a + 2.4, y0: 9.2, y1: 10.05, trim: '#6b3a30' })) }, 71);
  k.decal(f, 12, 4.85, 9.8, 'fisch', '#ffffff');
  k.decal(f, 21.4, 4.7, 3.0, 't1');
  for (const fc of ['north', 'south'] as const) facade(k, side(P, fc), 12.65, 10.6, { wall: 'brickPaint', tint: '#d8c9ac', depth: 0.22, bays: [{ kind: 'shutter', a0: 4, a1: 8, y0: 0, y1: 3.6, trim: '#7a8f92' }] }, 73);
  k.quad('corrRust', [[0.45, 10.55, 62.6], [0.45, 10.55, 37.4], [-13.4, 13.3, 37.4], [-13.4, 13.3, 62.6]], '#ffffff');
  k.quad('corrRust', [[0.45, 10.49, 37.4], [0.45, 10.49, 62.6], [-13.4, 13.24, 62.6], [-13.4, 13.24, 37.4]], '#8a8278');
  for (const [z, fc] of [[62, 1], [38, -1]] as const) {
    const tri: P3[] = [[-13, 10.6, z], [-0.35, 10.6, z], [-13, 13.2, z]];
    k.poly('brickPaint', fc > 0 ? tri : [...tri].reverse(), fc > 0 ? [[0, 0], [12.6, 0], [0, 2.6]] : [[0, 2.6], [12.6, 0], [0, 0]], '#d8c9ac');
  }
  for (const z of [44, 50, 56]) ventPipe(k, -5, 11.4, z, 1.6, 0.22);

  // Nachbarn: erste Reihe
  const near: readonly (readonly [number, number, number, number, number, Facing, Tint, number, Tint | null])[] = [
    [-15, 4, -6, 33, 6.4, 'east', '#d9b98e', 1, '#8d3b32'], [-17, 68, -6, 86, 7.4, 'east', '#c98f74', 2, '#2f6f74'], [-16, 88, -6, 104, 10.6, 'east', '#dccdaf', 3, null], [-18, -18, -6, 2, 10.4, 'east', '#b9c0b4', 4, '#c9a24a'],
    [-4, -17, 13, -6, 7.2, 'south', '#dfcaa2', 5, '#8d3b32'], [15, -18, 33, -6, 10.8, 'south', '#c7a284', 6, null], [35, -16, 41, -6, 6.6, 'south', '#e6dcc4', 7, '#2f6f74'], [88, -17, 110, -5, 14.6, 'south', '#d2b28c', 8, null], [112, -17, 133, -6, 11.2, 'south', '#b8b7a6', 9, null], [136, -18, 156, -6, 15, 'south', '#d9a98a', 10, null],
    [-4, 106, 14, 118, 7.6, 'north', '#d3bd98', 11, '#2f6f74'], [17, 106, 36, 119, 10.4, 'north', '#e0cfae', 12, null], [38, 105, 56, 118, 7.0, 'north', '#c48d70', 13, '#c9a24a'], [63, 105, 86, 118, 10.6, 'north', '#dccba6', 14, null], [119, 105, 141, 118, 13.8, 'north', '#cdb48f', 15, null],
    [156, -4, 170, 18, 13.6, 'west', '#d8c5a0', 16, null], [157, 84, 171, 104, 14.4, 'west', '#c79a7c', 17, null], [156, 30, 170, 70, 11, 'west', '#cfc6b0', 18, null],
  ];
  for (const [x0, z0, x1, z1, h, facing, tint, seed, awn] of near) house(k, { x0, z0, x1, z1, h, facing, tint, seed, ...(awn ? { awn } : {}), trim: seed % 2 ? PETROL : '#5b5046', ...(seed % 5 === 4 ? { wall: 'brickPaint' as const } : {}) });
  billboard(k, new Frame([-10, 7.5, 77], EAST), 9, 1.8, 'board3');
  billboard(k, new Frame([122, 11.3, -11], SOUTH), 9, 1.8, 'board2');
  k.sign(new Frame([-6, 0, 100], EAST), -4, 4.4, 2.2, 'hotel', 0.2, 0.3, RED);

  // Boden bis zum Horizont
  const G = 330;
  const ring = (x0: number, z0: number, x1: number, z1: number): void => k.quad('lot', [[x0, -0.06, z1], [x1, -0.06, z1], [x1, -0.06, z0], [x0, -0.06, z0]], '#ffffff', [x0, z0], { shadow: false });
  ring(-G + 75, -G + 50, 75 + G, 0.02);
  ring(-G + 75, 99.98, 75 + G, 50 + G);
  ring(-G + 75, 0.02, 0.02, 99.98);
  ring(149.98, 0.02, 75 + G, 99.98);

  // Zweite Reihe bis 170 m
  const r = rng(1729);
  let seed = 200;
  for (let i = 0; i < 150; i++) {
    const a = r() * 6.283, d = 1.32 + r() * 1.25;
    const x = 75 + Math.cos(a) * 82 * d, z = 50 + Math.sin(a) * 62 * d;
    if (x > -26 && x < 178 && z > -26 && z < 126) continue;
    const w = 9 + r() * 14, dd = 9 + r() * 14, h = 4.5 + Math.pow(r(), 2.2) * 15;
    mass(k, x - w / 2, z - dd / 2, x + w / 2, z + dd / 2, h, seed++);
  }
  // Innenstadt im Nordosten, einzelne Türme
  for (const [x, z, w, h] of [[286, -62, 20, 78], [306, -36, 18, 104], [276, -30, 15, 52], [322, -14, 22, 92], [298, 2, 16, 66], [334, 14, 18, 120], [286, 24, 15, 44], [318, 40, 20, 70], [344, -44, 20, 88], [302, 62, 15, 38], [264, -84, 16, 46]] as const) tower(k, x, z, w, h, seed++);

  palmRow(k, [-28, -10], [-30, 130], 13, 15, 300);
  palmRow(k, [-62, -40], [-66, 150], 14, 17, 320);
  palmRow(k, [-20, 124], [170, 126], 13, 15, 340);
  palmRow(k, [-20, -26], [170, -24], 13, 16, 360);
  palmRow(k, [178, -20], [182, 120], 11, 18, 380);
  palmRow(k, [210, -60], [214, 160], 9, 19, 400);
  // Hochspannung am anderen Ufer
  const m = [pylon(k, -46, -52, 34, 6.4, 8), pylon(k, -52, 34, 36, 6.4, 4), pylon(k, -56, 118, 34, 6.4, 0), pylon(k, -60, 200, 34, 6.4, 0)];
  for (let i = 0; i + 1 < m.length; i++) m[i]!.forEach((p, j) => k.wire(p, m[i + 1]![j]!, 3.6, 0.03, '#4a4843'));
  // Hügel: im Norden und Westen höher, im Süden flach
  const berge = (a: number): number => 24 + 20 * Math.pow(Math.max(0, Math.cos(a + 2.35)), 1.5) + 8 * Math.sin(a * 2 + 1);
  hills(k, 75, 50, 205, 318, berge, 77);
  hanghaeuser(k, 75, 50, 205, 318, berge, 77, 300, 811);
  // Dahinter steht im Dunst die hohe Bergkette
  hills(k, 75, 50, 380, 640, (a) => 84 + 30 * Math.sin(a * 2 - 0.6) + 12 * Math.sin(a * 5 + 1.2) + 26 * (1 - Math.abs(Math.sin(a * 9 + 0.8 * Math.sin(a * 3)))) + 13 * (1 - Math.abs(Math.sin(a * 23 + 1.1 * Math.sin(a * 7)))), 131, 'hill', 0, 360, '#a89c90');
}

/** Belagwechsel, die auf einen Einstieg zeigen: 14 m Laufbohlen vor den geteilten Dachkurven, eine Pflasterbahn zum schrägen Geländer. */
function leads(k: Kit, built: BuiltLevel): void {
  const roof: LeadStyle = { mat: 'sidewalk', width: [2.2, 0.8], line: '#d08a2c', lengthM: 14 };
  leadTo(k, built, 'A-KN1', roof);
  leadTo(k, built, 'A-KS1', roof);
  leadTo(k, built, 'A-SCHRAEG', { mat: 'paver', width: [1.3, 0.8], line: '#d8a23c', lengthM: 10 });
}

/** Dachflächen: Bahnen, Teerflicken, Silberanstrich und Pfützenränder sind flach; was Höhe hat, steht hinter Rampen oder in toten Ecken. */
function roofs(k: Kit): void {
  const TAR = '#2f2a26', FELT = '#4a443c', COAT = '#a39d90', GREEN = '#7f8a7c';
  const flat = (y: number, l: readonly (readonly [x: number, z: number, w: number, d: number, yaw: number, tint: Tint])[]): void => l.forEach(([x, z, w, d, yaw, tint]) => patch(k, x, y, z, w, d, yaw, tint));
  // Ostdach
  flat(6, [
    [106.6, 13, 6.4, 4.2, 4, COAT], [115.5, 11.6, 5.2, 2.1, 90, TAR], [127, 13.4, 9, 2.0, 2, GREEN], [139, 33, 3.2, 8.4, 3, COAT],
    [114.6, 30, 4.6, 9.4, 2, COAT], [131, 47.4, 7.2, 3.6, -8, TAR], [120.4, 49.6, 9.5, 1.1, 0, FELT], [140.4, 50, 4.2, 12, 0, GREEN],
    [129.4, 56.2, 5.4, 2.6, 12, COAT], [115.4, 70.4, 5.2, 7.2, -3, TAR], [139.6, 68.4, 3.4, 7.2, -4, COAT], [108.4, 81.4, 8.4, 4.4, 3, COAT],
    [120.6, 87.2, 10.5, 2.4, 1, GREEN], [131, 79.5, 2.2, 6, 24, TAR], [143.4, 24, 1.1, 8, 0, FELT], [124, 41.6, 1.1, 12, 90, FELT],
  ]);
  // Vordächer, Läden im Süden
  flat(3, [
    [92, 52.6, 6.4, 3.4, 2, COAT], [101.4, 59.6, 5.6, 3.6, -3, TAR], [88.6, 58.6, 4.4, 5, 5, GREEN], [66, 58, 7.4, 4, 2, COAT],
    [84.6, 78.6, 5.6, 3.2, 3, COAT], [90.4, 83.6, 1.05, 9.4, 90, TAR], [87.6, 85.4, 4.6, 3.2, -6, TAR], [72, 79.6, 8, 3.2, 1, GREEN], [97, 78.4, 3.6, 2.6, 14, COAT], [75, 90, 7, 3, -2, COAT],
  ]);
  for (const [x, y, z, w, a] of [[117.4, 6, 44.4, 3.6, 10], [134.6, 6, 28, 3, 70], [126.6, 6, 50.4, 4.4, 140], [108, 6, 18.4, 3.2, 30], [137, 6, 74.4, 3.4, 200], [113.6, 6, 84.6, 2.8, 95], [85.4, 3, 80.4, 3.4, 40], [94.4, 3, 80.6, 2.4, 120], [81, 3, 86.2, 2.6, 10], [97.8, 3, 53, 2.6, 60], [70.4, 3, 57.2, 2.8, 170], [90, 0, 47.6, 3.4, 20], [70, 0, 52.4, 4, 100], [50, 0, 45, 3, 45], [12, 0, 26, 3, 80], [18, 0, 60, 3.6, 10]] as const) k.floor(x, y, z, w, 'puddle', a);
  // Ausstiegsklappen, bündig
  for (const [x, z] of [[133.4, 51.6], [106.4, 8.8], [112.8, 80]] as const) {
    k.floor(x, 6, z, 1.1, 'grate', x * 13);
  }
  // Skyline auf dem Dach: hinter den Rampen im Norden, Osten und Süden
  waterTank(k, 113.4, 6, 1.9, 1.7, 3.2, 3.4);
  duct(k, 119, 6, 2.2, 9, 1.0, 1.0, 0);
  duct(k, 121, 7.1, 1.0, 6, 0.7, 0.7, 0, '#aeb0a6');
  acUnit(k, 131, 6, 2.0, 2.6, 0);
  acUnit(k, 134.6, 6, 1.8, 2.2, 0);
  for (const [x, z, h] of [[118, 1.2, 4.2], [129, 1.0, 3.8], [137.4, 2.6, 4.6]] as const) ventPipe(k, x, 6, z, h, 0.16);
  billboard(k, new Frame([125, 9.4, 1.2], SOUTH), 7, 1.2, 'board1');
  duct(k, 131.6, 6, 98.2, 11, 1.1, 1.1, 180, '#b5b2a5');
  for (const [x, z, h] of [[119.6, 98.6, 4.4], [121.2, 97.4, 3.9], [133, 98.4, 4.8]] as const) ventPipe(k, x, 6, z, h, 0.18);
  dish(k, 126, 9.6, 98.6, 0.9, 150);
  k.block('concRaw', 126, 6, 98.4, 3.2, 3.6, 2.2, '#d6c8ae');
  // Vor der Casa: Klappe, Lüfter und Leitungen an der Wand
  for (const [z, h] of [[45.4, 1.1], [46.6, 0.8], [54.4, 1.2]] as const) ventPipe(k, 144.4, 6, z, h, 0.13);
  dish(k, 148.6, 15, 32, 1.1, 230);
  dish(k, 148.2, 15, 66.4, 0.8, 250);
  waterTank(k, 148, 15, 69.4, 1.2, 2.2, 1.6);
  // Tote Ecke am Aufgang neben Surco
  acUnit(k, 90.7, 3, 87.2, 1.0, 180);
  ventPipe(k, 89.3, 3, 87.4, 1.0, 0.12);
}

/** Kanal: jeder Abschnitt bekommt ein eigenes Gesicht. */
function canalFaces(k: Kit): void {
  // Galerie: Kachelstreifen und bemalte Nischen
  const g = frameOf(W_GALERIE);
  for (const [a0, a1] of [[0, 1.0], [4.8, 5.6], [9.4, 10.2], [14, 15]] as const) k.quad('tileWall', [g.p(a0, 0.3, 0.014), g.p(a1, 0.3, 0.014), g.p(a1, 2.2, 0.014), g.p(a0, 2.2, 0.014)], '#c99a4b', [a0, 0], { shadow: false });
  k.quad('tileWall', [g.p(0, 2.42, 0.014), g.p(15, 2.42, 0.014), g.p(15, 2.78, 0.014), g.p(0, 2.78, 0.014)], '#2f6d70', [0, 0], { shadow: false });
  [['#2f6d70', 'g2'], ['#b5583f', 'fisch'], ['#c99a4b', 'g1']].forEach(([tint, art], i) => {
    const a = 1.0 + i * 4.6;
    k.quad('paint', [g.p(a, 0, -1.19), g.p(a + 3.8, 0, -1.19), g.p(a + 3.8, 2.3, -1.19), g.p(a, 2.3, -1.19)], tint!, [0, 0], { shadow: false });
    k.decal(g, a + 1.9, 0.45, 3.2, art as 'g1', '#ffffff', undefined, -1.17);
  });
  // Brücke: Roststreifen aus Auslässen, ein zugemauertes Feld
  const b = frameOf(W_BRUECKE);
  for (const a of [3.7, 16.3]) {
    k.tube('steel', [b.p(a, 1.5, -1.5), b.p(a, 1.5, -1.25)], 0.26, 14, '#6a5a4a');
    k.decal(b, a, 0, 0.8, 'leak', '#8a5a3c', 1.4, -1.47);
  }
  k.quad('brick', [b.p(7.3, 0, -1.48), b.p(12.7, 0, -1.48), b.p(12.7, 2.35, -1.48), b.p(7.3, 2.35, -1.48)], '#e8d8c8', [0, 0], { shadow: false });
  k.decal(b, 10, 0.4, 4.2, 'g3', '#ffffff', undefined, -1.46);
  // Vordach: blassblauer Pegelstreifen, Leitungen, Steigeisen
  const v = frameOf(W_VORD);
  k.quad('paint', [v.p(0, 2.36, 0.012), v.p(22, 2.36, 0.012), v.p(22, 2.62, 0.012), v.p(0, 2.62, 0.012)], '#7fa6ae', [0, 0], { shadow: false });
  for (const [y, r] of [[2.86, 0.035], [2.76, 0.022]] as const) k.tube('galv', [v.p(0.2, y, 0.05), v.p(21.8, y, 0.05)], r, 6, '#a59d8d');
  for (let y = 0.4; y < 2.9; y += 0.32) k.tube('steel', [v.p(20.8, y, 0), v.p(20.8, y, 0.07), v.p(21.3, y, 0.07), v.p(21.3, y, 0)], 0.014, 4, '#6e5a46');
  // Stirnseiten an der Nische: im Osten Kacheln und Fallrohr, im Westen Wasserstände
  const e = new Frame([77, 0, 42], EAST);
  k.quad('tileWall', [e.p(0, 1.5, 0.01), e.p(11.6, 1.5, 0.01), e.p(11.6, 2.1, 0.01), e.p(0, 2.1, 0.01)], '#b5583f', [0, 0], { shadow: false });
  k.quad('tileWall', [e.p(0, 2.1, 0.01), e.p(11.6, 2.1, 0.01), e.p(11.6, 2.24, 0.01), e.p(0, 2.24, 0.01)], '#e2d3b2', [0, 0], { shadow: false });
  k.decal(e, 6.2, 0.15, 3.6, 'g3');
  for (const a of [2.2, 9.6]) k.decal(e, a, 0.05, 0.8, 'leak', '#ffffff', 1.45, 0.012);
  downspout(k, e, 11.3, 0, 2.9);
  const w = new Frame([84, 0, 30.4], WEST);
  k.quad('paint', [w.p(0, 0, 0.01), w.p(11.6, 0, 0.01), w.p(11.6, 0.9, 0.01), w.p(0, 0.9, 0.01)], '#8c9a90', [0, 0], { shadow: false });
  for (const a of [1.6, 5.8, 10]) k.decal(w, a, 0.05, 0.42, 'pegel', '#ffffff', 2.2, 0.014);
  k.decal(w, 7.9, 1.1, 2.4, 't4', '#3c4a52');
  // Marktstände auf der Terrasse: verblasste Standflächen
  for (let i = 0; i < 5; i++) k.floor(86.4 + i * 3.1, 3, 73.2, 0.07, 'white', 0, '#f4ecd8', 3.6);
  k.floor(92.6, 3, 71.4, 12.4, 'white', 0, '#f4ecd8', 0.07);
  k.floor(92.6, 3, 75.0, 12.4, 'white', 0, '#f4ecd8', 0.07);
}

export function dressArroyo(k: Kit, built: BuiltLevel): void {
  leads(k, built);
  roofs(k);

  lomaMiga(k);
  dobleOcho(k);
  surcoSeco(k);
  casaCauce(k);
  hofShops(k);
  terraceShops(k);
  canal(k);
  canalFaces(k);
  risers(k);
  floors(k);
  weeds(k);
  greenery(k);
  furniture(k);
  beyond(k);
}
