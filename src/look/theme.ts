import { TURM_THEME } from './themes/kronenturm';
/**
 * src/look/theme.ts: eine Bildwelt je Level. Licht, Himmel, Dunst, Oberflächen, Materialzuordnung und Dekor stehen
 * zusammen in einem Datensatz; Shader und Bausatz kennen keinen Ort. Eine neue Map bekommt ein EnvironmentPreset und eine
 * Datei in themes/, mehr nicht. Presets ohne Eintrag zeichnen wie bisher (render/).
 */

import { Color, Vector3 } from 'three';
import type { BuiltLevel, EnvironmentPreset, MaterialId } from '../levels/types';
import { sunDirection } from '../render/lib/shadowSnap';
import type { Kit } from './kit';
import type { Buehne } from './weit/leben';
import { LOOK } from './shared';
import type { LookId, SurfacePatch } from './surfaces';
import { ARROYO_THEME } from './themes/arroyo';
import { CANGGU_THEME } from './themes/canggu';
import { KOH_PHANGAN_THEME } from './themes/kohPhangan';
import { OPER_THEME } from './themes/oper';
import { WESTSIDE_THEME } from './themes/westside';
import { STAHLWERK_THEME } from './themes/stahlwerk';
import { GALLERIA_THEME } from './themes/galleria';
import { NORTHSIDE_THEME } from './themes/northside';
import { REGENBOGEN_THEME } from './themes/regenbogen';
import { SRI_THANU_THEME } from './themes/sriThanu';
import { TROPEN_THEME } from './themes/tropen';
import { UBUD_THEME } from './themes/ubud';
import { ULUWATU_THEME } from './themes/uluwatu';

/** Ebenes Rechteck einer Levelwand, das durch eine Fassade mit Tiefe ersetzt wird. */
export interface CutRect {
  readonly facing: 'north' | 'south' | 'east' | 'west' | 'up';
  /** Lage der Ebene: z für north/south, x für east/west, y für up. */
  readonly at: number;
  /** Bereich entlang der Wand (x bzw. z), bei up: x. */
  readonly a: readonly [number, number];
  /** Höhe, bei up: z. */
  readonly b: readonly [number, number];
}

export interface LookTheme {
  /** Bei hoher Pixeldichte reicht für diese Oberflächen die vierfache Glättung der Geometrie. */
  readonly msaaRetina?: boolean;
  readonly id: string;
  readonly sun: { readonly azimuthDeg: number; readonly elevationDeg: number; readonly color: string; readonly intensity: number };
  readonly sky: {
    readonly zenith: string;
    readonly mid: string;
    readonly horizon: string;
    readonly sunGlow: string;
    /** Boden in der Spiegelumgebung. */
    readonly ground: string;
    /** 0 = wolkenlos. */
    readonly clouds: number;
    /** Stärke des Himmelslichts gegenüber dem sichtbaren Himmel. */
    readonly light: number;
    /** Quellwolken über dem Horizont, 0 bis 1. */
    readonly cumulus?: number;
    /** Höhe des Dunstbandes, 0,26 = trockene Luft, 0,45 = schwül. */
    readonly haze?: number;
    /** Meer bis zum Horizont: Tiefwasser, Flachwasser, Deutlichkeit der Horizontlinie. */
    readonly sea?: { readonly deep: string; readonly shallow: string; readonly horizon: number };
    /** 1 = halb gedruckter Regenbogen und Rasterpunkte am Himmel. */
    readonly druck?: number;
    /** 1 = Sterne und Mond statt Sonnenscheibe. */
    readonly sterne?: number;
    /** Land statt Meer am Horizont: Himmelsrichtung und halbe Breite in Grad. */
    readonly land?: readonly [azimuthDeg: number, halfDeg: number];
  };
  /** Höhenbereich mit gebackenem Licht, wenn die Map tiefer oder höher als -0,9 bis 21 m reicht. */
  /** Schattenbereich der weiten Welt: x0, z0, x1, z1, höchster Punkt. */
  readonly schatten?: readonly [number, number, number, number, number];
  readonly heights?: readonly [number, number];
  readonly fogDensity: number;
  readonly bounce: number;
  readonly exposure: number;
  /** Abweichungen von den Grundwerten in surfaces.ts. */
  readonly surfaces: SurfacePatch;
  /** Levelmaterial je Rolle. */
  readonly level: Partial<Record<MaterialId, { readonly wall: LookId; readonly surface: LookId }>>;
  readonly fallback: LookId;
  cuts(built: BuiltLevel): readonly CutRect[];
  dress(kit: Kit, built: BuiltLevel): void;
  /** Kulisse der weiten Welt. Vorher bleibt ihr Platz in dress() frei. */
  readonly weit?: (k: Kit, built: BuiltLevel) => void;
  /** Alles, was sich von selbst bewegt (weit/leben.ts). */
  readonly leben?: (b: Buehne) => void;
}

export const THEMES: Partial<Record<EnvironmentPreset, LookTheme>> = { arroyo: ARROYO_THEME, tropen: TROPEN_THEME, canggu: CANGGU_THEME, kohPhangan: KOH_PHANGAN_THEME, sriThanu: SRI_THANU_THEME, ubud: UBUD_THEME, uluwatu: ULUWATU_THEME, regenbogen: REGENBOGEN_THEME, northside: NORTHSIDE_THEME, galleria:GALLERIA_THEME, oper:OPER_THEME, kronenturm:TURM_THEME, westside:WESTSIDE_THEME, stahlwerk:STAHLWERK_THEME };

let nacht = false;
const naechte = new Map<LookTheme, LookTheme>();
/** Dieselbe Karte bei Nacht (Turnier). Vor dem Aufbau von Himmel, Licht und Karte setzen. */
export function setNacht(an: boolean): void {
  nacht = an;
}
export const istNacht = (): boolean => nacht;
/** Vollmond statt Sonne: Alle Flächen bleiben lesbar, die Lampen der Karte und das Publikum tragen die Farbe. */
export function nachtVon(t: LookTheme): LookTheme {
  if (t.sky.druck) return t;
  let n = naechte.get(t);
  if (!n) {
    const sea = t.sky.sea;
    n = {
      ...t,
      sun: { azimuthDeg: t.sun.azimuthDeg, elevationDeg: Math.max(36, t.sun.elevationDeg), color: '#b9ccff', intensity: 1.7 },
      sky: {
        zenith: '#050a1f', mid: '#0d1838', horizon: '#26305a', sunGlow: '#7f93cf', ground: '#141420', clouds: 0, light: t.sky.light * 3.5, haze: t.sky.haze ?? 0.26, sterne: 1,
        ...(sea ? { sea: { deep: '#03101c', shallow: '#0d3440', horizon: sea.horizon } } : {}), ...(t.sky.land ? { land: t.sky.land } : {}),
      },
      fogDensity: t.fogDensity * 0.8, bounce: t.bounce, exposure: t.exposure * 1.15,
    };
    naechte.set(t, n);
  }
  return n;
}

export function lookThemeFor(environment: EnvironmentPreset): LookTheme | null {
  const t = THEMES[environment] ?? null;
  return t && nacht ? nachtVon(t) : t;
}

/** Eine Bildwelt austauschen, bevor Himmel und Level gebaut werden (Probeszenen unter dev/). */
export function registerTheme(environment: EnvironmentPreset, theme: LookTheme): void {
  THEMES[environment] = theme;
}

export function themeSunDir(theme: LookTheme, out = new Vector3()): Vector3 {
  return sunDirection(theme.sun.elevationDeg, theme.sun.azimuthDeg, out);
}

/** Die gemeinsamen Uniforms auf diese Bildwelt stellen. */
export function applyTheme(theme: LookTheme): void {
  themeSunDir(theme, LOOK.lookSunDir.value);
  LOOK.lookSkyZenith.value = new Color(theme.sky.zenith);
  LOOK.lookSkyMid.value = new Color(theme.sky.mid);
  LOOK.lookSkyHorizon.value = new Color(theme.sky.horizon);
  LOOK.lookSunGlow.value = new Color(theme.sky.sunGlow);
  LOOK.lookHazeBand.value = theme.sky.haze ?? 0.26;
  const deep = new Color(theme.sky.sea?.deep ?? '#000000');
  LOOK.lookSea.value.set(deep.r, deep.g, deep.b, theme.sky.sea?.horizon ?? 0);
  LOOK.lookSeaShallow.value = new Color(theme.sky.sea?.shallow ?? '#ffffff');
  const land = theme.sky.land, la = ((land?.[0] ?? 0) * Math.PI) / 180;
  LOOK.lookLand.value.set(Math.sin(la), -Math.cos(la), land ? Math.cos((land[1] * Math.PI) / 180) : 2);
  LOOK.lookFogDensity.value = theme.fogDensity;
  LOOK.lookBounceGain.value = theme.bounce;
  LOOK.lookRim.value.set(theme.id === 'stahlwerk' && theme.sky.sterne ? 0x658db8 : 0);
}
