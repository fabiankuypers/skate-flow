/**
 * src/look/themes/tropen.ts: gemeinsame Grundlage der Tropen-Maps. tropenTheme() füllt Licht, Himmel und Materialzuordnung aus,
 * eine Map überschreibt, was bei ihr anders ist, und bringt ihr eigenes dress() mit (Anleitung: src/look/ANLEITUNG.md).
 * Das Preset 'tropen' selbst ist die neutrale Fassung für Rohbauten: Grün, Palmen und Hügel rund um die Map.
 */

import type { BuiltLevel } from '../../levels/types';
import type { Kit } from '../kit';
import { rng } from '../noise';
import type { LookTheme } from '../theme';
import { coconut, greenBelt, jungleWall } from '../tropenFlora';
import { hills } from '../town';

type Sky = LookTheme['sky'];
type Sun = LookTheme['sun'];

/** Tageszeiten: Sonne und Himmel passen zusammen. Azimut in Grad ab Norden im Uhrzeigersinn, jede Map darf ihn drehen. */
export const TAGESZEIT: Readonly<Record<'vormittag' | 'nachmittag' | 'abend' | 'schwuel', { readonly sun: Sun; readonly sky: Sky; readonly fogDensity: number; readonly bounce: number }>> = {
  vormittag: {
    sun: { azimuthDeg: 70, elevationDeg: 46, color: '#fff0d8', intensity: 5.0 },
    sky: { zenith: '#2f74bf', mid: '#7fb9e2', horizon: '#dbe7e6', sunGlow: '#fff0cf', ground: '#7d8060', clouds: 0.35, cumulus: 0.62, haze: 0.3, light: 1.3 },
    fogDensity: 0.0044, bounce: 1.15,
  },
  nachmittag: {
    sun: { azimuthDeg: 285, elevationDeg: 34, color: '#ffe6bf', intensity: 4.9 },
    sky: { zenith: '#3a78bb', mid: '#8dbbd9', horizon: '#ebe3cf', sunGlow: '#ffe0a8', ground: '#86795a', clouds: 0.45, cumulus: 0.58, haze: 0.34, light: 1.3 },
    fogDensity: 0.005, bounce: 1.15,
  },
  abend: {
    sun: { azimuthDeg: 268, elevationDeg: 15, color: '#ffc389', intensity: 4.4 },
    sky: { zenith: '#4a6ea6', mid: '#b3aab8', horizon: '#f3cfa4', sunGlow: '#ffb468', ground: '#7a6450', clouds: 0.8, cumulus: 0.5, haze: 0.42, light: 1.45 },
    fogDensity: 0.0054, bounce: 1.25,
  },
  schwuel: {
    sun: { azimuthDeg: 40, elevationDeg: 58, color: '#fff3e2', intensity: 3.6 },
    sky: { zenith: '#6c97bd', mid: '#a9c4cf', horizon: '#dfe4dc', sunGlow: '#fff3dc', ground: '#6d7455', clouds: 0.9, cumulus: 0.72, haze: 0.48, light: 1.6 },
    fogDensity: 0.0066, bounce: 1.05,
  },
};

/** Meeresfarben für theme.sky.sea. */
export const MEER = {
  lagune: { deep: '#0e4a63', shallow: '#4fb3a6', horizon: 0.62 },
  brandung: { deep: '#123f56', shallow: '#4c8a86', horizon: 0.2 },
} as const;

export interface TropenOpts {
  readonly id: string;
  readonly zeit: keyof typeof TAGESZEIT;
  readonly sun?: Partial<Sun>;
  readonly sky?: Partial<Sky>;
  readonly surfaces?: LookTheme['surfaces'];
  readonly level?: LookTheme['level'];
  readonly bild?: LookTheme['bild'];
  readonly bounce?: number;
  readonly lampen?: number;
  readonly fensterLicht?: number;
  readonly fenster?: LookTheme['fenster'];
  readonly fogDensity?: number;
  readonly bodenDunst?: number;
  readonly eckenTag?: number;
  readonly nachtdunst?: number;
  readonly heights?: LookTheme['heights'];
  readonly lichtraum?: LookTheme['lichtraum'];
  readonly schatten?: LookTheme['schatten'];
  readonly cuts?: LookTheme['cuts'];
  readonly dress: LookTheme['dress'];
  readonly weit?: LookTheme['weit'];
  readonly leben?: LookTheme['leben'];
  /** Faktor auf das Laternenlicht der Nachtfassung. */
  readonly nachtlicht?: number;
  readonly nachthimmel?: number;
  readonly nachtmond?: number;
  readonly nachtzonen?: LookTheme['nachtzonen'];
}

export function tropenTheme(o: TropenOpts): LookTheme {
  const t = TAGESZEIT[o.zeit];
  return {
    id: o.id,
    sun: { ...t.sun, ...o.sun },
    sky: { ...t.sky, ...o.sky },
    fogDensity: o.fogDensity ?? t.fogDensity,
    bodenDunst: o.bodenDunst ?? 1,
    bounce: o.bounce ?? 0.95,
    ...(o.eckenTag !== undefined ? { eckenTag: o.eckenTag } : {}),
    ...(o.nachtdunst !== undefined ? { nachtdunst: o.nachtdunst } : {}),
    exposure: 1,
    ...(o.lampen !== undefined ? { lampen: o.lampen } : {}),
    ...(o.fenster ? { fenster: o.fenster } : {}),
    ...(o.fensterLicht !== undefined ? { fensterLicht: o.fensterLicht } : {}),
    bild: { kontrast: 1.08, satt: 1.03, glanz: 0.07, schatten: '#e8f0ff', licht: '#fff8ea', ...o.bild },
    ...(o.heights ? { heights: o.heights } : {}),
    ...(o.lichtraum ? { lichtraum: o.lichtraum } : {}),
    ...(o.schatten ? { schatten: o.schatten } : {}),
    surfaces: { asphalt: { tint: '#5f5a50' }, concFloor: { tint: '#b9b09c' }, concSlope: { tint: '#c9c0ac' }, ...o.surfaces },
    level: {
      concrete: { wall: 'coralConc', surface: 'concFloor' },
      slopeConcrete: { wall: 'coralConc', surface: 'concSlope' },
      plazaTile: { wall: 'paras', surface: 'paras' },
      asphalt: { wall: 'coralConc', surface: 'asphalt' },
      brick: { wall: 'mossWall', surface: 'cobble' },
      granite: { wall: 'lavaStone', surface: 'paras' },
      marble: { wall: 'coralConc', surface: 'sand' },
      woodPanel: { wall: 'teakDeck', surface: 'teakDeck' },
      maple: { wall: 'teakDeck', surface: 'teakDeck' },
      metalPanel: { wall: 'corrRust', surface: 'corrRust' },
      roofTar: { wall: 'coralConc', surface: 'coralConc' },
      water: { wall: 'woge', surface: 'woge' },
      ...o.level,
    },
    fallback: 'coralConc',
    cuts: o.cuts ?? (() => []),
    dress: o.dress,
    ...(o.weit ? { weit: o.weit } : {}),
    ...(o.leben ? { leben: o.leben } : {}),
    ...(o.nachtlicht !== undefined ? { nachtlicht: o.nachtlicht } : {}),
    ...(o.nachthimmel !== undefined ? { nachthimmel: o.nachthimmel } : {}),
    ...(o.nachtmond !== undefined ? { nachtmond: o.nachtmond } : {}),
    ...(o.nachtzonen ? { nachtzonen: o.nachtzonen } : {}),
  };
}

/** Umgebung für einen Rohbau: Wiese, Pflanzstreifen, Palmen, Waldrand und Hügel um das Rechteck der Map. */
export function rohbauUmgebung(k: Kit, built: BuiltLevel, sides = 'nesw'): void {
  const { x: X, z: Z } = built.def.size, y = -0.03, R = 260, r = rng(5), M = 14;
  for (const [a, b, c, d] of [[-R, -R, X + R, 0], [-R, Z, X + R, Z + R], [-R, 0, 0, Z], [X, 0, X + R, Z]] as const) k.quad('grass', [[a, y, d], [c, y, d], [c, y, b], [a, y, b]], '#ffffff', [a, b], { shadow: false });
  const edge: Record<string, readonly [readonly [number, number], readonly [number, number]]> = { n: [[X, -2.5], [0, -2.5]], e: [[X + 2.5, Z], [X + 2.5, 0]], s: [[0, Z + 2.5], [X, Z + 2.5]], w: [[-2.5, 0], [-2.5, Z]] };
  const far: Record<string, readonly (readonly [number, number])[]> = { n: [[-60, -M - 34], [X + 60, -M - 34]], e: [[X + M + 34, -60], [X + M + 34, Z + 60]], s: [[X + 60, Z + M + 34], [-60, Z + M + 34]], w: [[-M - 34, Z + 60], [-M - 34, -60]] };
  [...sides].forEach((s, i) => {
    const [a, b] = edge[s]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    greenBelt(k, a, b, y, 7, 11 + i);
    for (let q = 4; q < len; q += 9 + r() * 7) {
      const t = q / len, o = 3 + r() * 9;
      coconut(k, a[0] + (b[0] - a[0]) * t + nx * o, y, a[1] + (b[1] - a[1]) * t + nz * o, 9 + r() * 6, 100 + i * 40 + q);
    }
    jungleWall(k, far[s]!, y, 9, 21 + i, 0.8);
  });
  hills(k, X / 2, Z / 2, 170, 330, (a) => 26 + 16 * Math.sin(a * 2 + 0.7), 41, 'hillGreen');
}

export const TROPEN_THEME: LookTheme = tropenTheme({ id: 'tropen', zeit: 'vormittag', dress: (k, built) => rohbauUmgebung(k, built) });
