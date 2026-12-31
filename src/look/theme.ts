/**
 * src/look/theme.ts: eine Bildwelt je Level. Licht, Himmel, Dunst, Oberflächen, Materialzuordnung und Dekor stehen
 * zusammen in einem Datensatz; Shader und Bausatz kennen keinen Ort. Eine neue Map bekommt ein EnvironmentPreset und eine
 * Datei in themes/, mehr nicht. Presets ohne Eintrag zeichnen wie bisher (render/).
 */

import { ECKEN_KRAFT, eckenKraft } from './ecken';
import { Color, Vector3 } from 'three';
import { TUNING } from '../core/tuning';
import { TURM_THEME } from './themes/kronenturm';
import type { BuiltLevel, EnvironmentPreset, MaterialId } from '../levels/types';
import { sunDirection } from '../render/lib/shadowSnap';
import type { Kit, Tint } from './kit';
import type { Buehne } from './weit/leben';
import { HIMMEL, type HimmelId } from './himmelData';
import { LOOK } from './shared';
import type { LookId, SurfacePatch } from './surfaces';
import { ARROYO_THEME } from './themes/arroyo';
import { CANGGU_THEME } from './themes/canggu';
import { KOH_PHANGAN_THEME } from './themes/kohPhangan';
import { OPER_THEME } from './themes/oper';
import { WESTSIDE_THEME } from './themes/westside';
import { STAHLWERK_THEME } from './themes/stahlwerk';
import { GALLERIA_THEME } from './themes/galleria';
import { LATERNENBUCHT_THEME } from './themes/laternenbucht';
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
    /** Himmelsfoto (himmelData.ts): ersetzt die gemalten Farben und Wolken. hell = mittlere Helligkeit, ton = Farbfilter. */
    readonly foto?: HimmelId;
    readonly hell?: number;
    readonly ton?: string;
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
    /** Nachts: warmer Schein der Stadt am Horizont und unter den Wolken, 1 = Großstadt. */
    readonly stadt?: number;
    /** Land statt Meer am Horizont: Himmelsrichtung und halbe Breite in Grad. */
    readonly land?: readonly [azimuthDeg: number, halfDeg: number];
  };
  /** Höhenbereich mit gebackenem Licht, wenn die Map tiefer oder höher als -0,9 bis 21 m reicht. */
  /** Schattenbereich der weiten Welt: x0, z0, x1, z1, höchster Punkt. */
  readonly schatten?: readonly [number, number, number, number, number];
  readonly heights?: readonly [number, number];
  /** Gebackenes Licht über die Mitte hinaus: x0, z0, x1, z1 und Rasterweite in m (Vorgabe 1,05). */
  readonly lichtraum?: readonly [number, number, number, number, number];
  /** Von nachtVon gesetzt: diese Fassung ist die Nacht. */
  readonly istNacht?: boolean;
  readonly fogDensity: number;
  /** Dunst dicht über dem Boden, 0 bis 1 (Vorgabe 1; in Hallen 0, sonst wird das Schwarz grau). */
  readonly bodenDunst?: number;
  /** Tiefe der Eckenschatten bei Tag, 1 = Vorgabe. Karten unter hellem Himmel wirken sonst flau. */
  readonly eckenTag?: number;
  /** Dunst der Nachtfassung gegenüber dem Tag (Vorgabe 0,8). */
  readonly nachtdunst?: number;
  readonly bounce: number;
  /** Wie kräftig alles Leuchtende seine Umgebung anstrahlt (Vorgabe 0,6; 0 = gar nicht). */
  readonly lampen?: number;
  /** Lichtinseln der Nachtfassung (nachtlicht.ts), 1 = Vorgabe, 0 = keine. */
  readonly nachtlicht?: number;
  /** Himmelslicht der Nachtfassung, 1 = Vorgabe. */
  readonly nachthimmel?: number;
  /** Mondlicht der Nachtfassung, 1 = Vorgabe. */
  readonly nachtmond?: number;
  /** Räume, die nachts mehr oder weniger Licht brauchen: x0, z0, x1, z1, Faktor. */
  readonly nachtzonen?: readonly (readonly [number, number, number, number, number])[];
  /** Anteil der Hausfenster, hinter denen Licht brennt (0 bis 1). */
  readonly fensterLicht?: number;
  readonly exposure: number;
  /** Farbgebung des fertigen Bildes. */
  readonly bild?: { /** Belichtung nur bei Tag: Sonnige Bilder brauchen helle Lichter (Vorlagen: 5 % der Fläche über Lab-Helligkeit 88), die Nacht bleibt. */ readonly tag?: number; readonly kontrast?: number; readonly satt?: number; readonly glanz?: number; readonly fuss?: number; readonly schatten?: string; readonly licht?: string; /** Weißabgleich in Mitten und Lichtern: 0 = warm wie gerechnet, 1 = Tageslichtfilm. */ readonly rein?: number };
  /** Erleuchtete Fenster ferner Häuser: Anteil und Helligkeit. */
  readonly fenster?: readonly [number, number];
  /** Dasselbe für die Nacht. */
  readonly fensterNacht?: readonly [number, number];
  /** Abweichungen von den Grundwerten in surfaces.ts. */
  readonly surfaces: SurfacePatch;
  /** Levelmaterial je Rolle. */
  readonly level: Partial<Record<MaterialId, { readonly wall: LookId; readonly surface: LookId }>>;
  /** Stoffe des Baukastens austauschen, auch auf bewegten Stücken (kit.tausch). */
  readonly stoffe?: (mat: LookId, tint: Tint, oben: boolean) => LookId;
  /** Einzelne Flächen der Karte (surfaceId) mit eigenem Belag. */
  readonly belag?: Readonly<Record<string, LookId>>;
  readonly fallback: LookId;
  cuts(built: BuiltLevel): readonly CutRect[];
  dress(kit: Kit, built: BuiltLevel): void;
  /** Kulisse der weiten Welt. Vorher bleibt ihr Platz in dress() frei. */
  readonly weit?: (k: Kit, built: BuiltLevel) => void;
  /** Alles, was sich von selbst bewegt (weit/leben.ts). */
  readonly leben?: (b: Buehne) => void;
}

export const THEMES: Partial<Record<EnvironmentPreset, LookTheme>> = { arroyo: ARROYO_THEME, tropen: TROPEN_THEME, canggu: CANGGU_THEME, kohPhangan: KOH_PHANGAN_THEME, sriThanu: SRI_THANU_THEME, laternenbucht: LATERNENBUCHT_THEME, ubud: UBUD_THEME, uluwatu: ULUWATU_THEME, regenbogen: REGENBOGEN_THEME, northside: NORTHSIDE_THEME, galleria:GALLERIA_THEME, oper:OPER_THEME, kronenturm:TURM_THEME, westside:WESTSIDE_THEME, stahlwerk:STAHLWERK_THEME };

let nacht = false;
const naechte = new Map<LookTheme, LookTheme>();
/** Dieselbe Karte bei Nacht (Turnier). Vor dem Aufbau von Himmel, Licht und Karte setzen. */
export function setNacht(an: boolean): void {
  nacht = an;
}
export const istNacht = (): boolean => nacht;
/** Vollmond statt Sonne: Alle Flächen bleiben lesbar, die Lampen der Karte und das Publikum tragen die Farbe. */
export function nachtVon(t: LookTheme): LookTheme {
  let n = naechte.get(t);
  if (!n && t.sky.druck) {
    // Die Druckerei hat immer Spätschicht und ihren eigenen Himmel: nachts nur dunkler und kühler, damit Bühne und Farben übernehmen
    n = { ...t, istNacht: true, sun: { ...t.sun, color: '#c3b4e8', intensity: t.sun.intensity * 0.22 }, sky: { ...t.sky, hell: (t.sky.hell ?? 0.6) * 0.28, light: t.sky.light * 1.5, ton: '#bfc6ff' }, exposure: t.exposure * 1.25, bild: { ...t.bild, tag: 1 } };
    naechte.set(t, n);
  }
  if (!n) {
    const sea = t.sky.sea;
    n = {
      ...t, istNacht: true,
      sun: { azimuthDeg: t.sun.azimuthDeg, elevationDeg: Math.max(36, t.sun.elevationDeg), color: '#b4c8ff', intensity: 1.15 * (t.nachtmond ?? 1) },
      sky: {
        zenith: '#080d20', mid: '#142042', horizon: '#363a54', sunGlow: '#7f93cf', ground: '#1d1a22', clouds: 0, light: t.sky.light * 3.9 * (t.nachthimmel ?? 1), stadt: sea ? 0.3 : 1, haze: t.sky.haze ?? 0.26, sterne: 1, ...(t.sky.foto ? { foto: t.sky.foto, hell: t.sky.hell ?? 0.6 } : {}),
        ...(sea ? { sea: { deep: '#03101c', shallow: '#0d3440', horizon: sea.horizon } } : {}), ...(t.sky.land ? { land: t.sky.land } : {}),
      },
      fensterLicht: Math.max(0.38, t.fensterLicht ?? 0), fogDensity: t.fogDensity * (t.nachtdunst ?? 0.8), bounce: t.bounce, exposure: t.exposure * 1.15,
      // Schatten offen, Tiefen kühl, Lichter warm: so liest man den Boden auch neben den Lichtinseln
      bild: { ...t.bild, tag: 1, fuss: Math.min(1.05, t.bild?.fuss ?? 1.33), schatten: '#e6ecff', licht: '#fff4e6' },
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

let gilt: LookTheme | null = null;
/** Vor jedem Bild: Während eine Karte lädt, zeichnet das Menü noch seine Kulisse. Wer zuletzt fertig wird, ließe sonst seinen Dunst und seine Farben stehen. */
export const haltTheme = (theme: LookTheme): void => { if (gilt !== theme) applyTheme(theme); };

/** Die gemeinsamen Uniforms auf diese Bildwelt stellen. */
export function applyTheme(theme: LookTheme): void {
  gilt = theme;
  themeSunDir(theme, LOOK.lookSunDir.value);
  LOOK.lookSkyZenith.value = new Color(theme.sky.zenith);
  LOOK.lookSkyMid.value = new Color(theme.sky.mid);
  LOOK.lookSkyHorizon.value = new Color(theme.sky.horizon);
  LOOK.lookSunGlow.value = new Color(theme.sky.sunGlow);
  const foto = theme.sky.foto && !theme.sky.sterne ? HIMMEL[theme.sky.foto] : null;
  if (foto) {
    // Dunst und Horizont in den Farben des Fotos, das Gegenlicht begrenzt.
    const h = theme.sky.hell ?? 0.6, ton = new Color(theme.sky.ton ?? '#ffffff'), f = (c: readonly [number, number, number], max = 9): Color => {
      const k = Math.min(1, max / Math.max(...c));
      return new Color(c[0] * k * h * ton.r, c[1] * k * h * ton.g, c[2] * k * h * ton.b);
    };
    LOOK.lookSkyZenith.value = f(foto.zenith);
    LOOK.lookSkyMid.value = f(foto.mid);
    LOOK.lookSkyHorizon.value = f(foto.horizon);
    LOOK.lookSunGlow.value = f(foto.glow, 1.7);
  }
  const b = theme.bild ?? {}, mittel = (c: Color): Color => c.multiplyScalar(3 / Math.max(0.01, c.r + c.g + c.b));
  LOOK.lookBild.value.set(b.kontrast ?? 1, b.satt ?? 1, b.glanz ?? 0.05, b.fuss ?? 1.33);
  LOOK.lookTonS.value = mittel(new Color(b.schatten ?? '#ffffff'));
  // Gemessen an Vorlagen: Tagbilder waren in den Lichtern 10 bis 20 Stufen (Lab b) gelber als Film. Lampenlicht bei Nacht bleibt warm.
  const rein = theme.sky.sterne ? 0 : b.rein ?? TUNING.TAG_WEISS_REIN, weiss = new Color(b.licht ?? '#ffffff');
  LOOK.lookTonL.value = mittel(weiss.setRGB(weiss.r * (1 - 0.05 * rein), weiss.g, weiss.b * (1 + 0.15 * rein)));
  LOOK.lookFenster.value.set(...(theme.sky.sterne ? theme.fensterNacht ?? [0.4, 1.2] as const : theme.fenster ?? [0.06, 0.6] as const));
  LOOK.lookHazeBand.value = theme.sky.haze ?? 0.26;
  const deep = new Color(theme.sky.sea?.deep ?? '#000000');
  LOOK.lookSea.value.set(deep.r, deep.g, deep.b, theme.sky.sea?.horizon ?? 0);
  LOOK.lookSeaShallow.value = new Color(theme.sky.sea?.shallow ?? '#ffffff');
  const land = theme.sky.land, la = ((land?.[0] ?? 0) * Math.PI) / 180;
  LOOK.lookLand.value.set(Math.sin(la), -Math.cos(la), land ? Math.cos((land[1] * Math.PI) / 180) : 2);
  LOOK.lookFogDensity.value = theme.fogDensity;
  LOOK.lookBodenDunst.value = theme.bodenDunst ?? 1;
  LOOK.lookBounceGain.value = theme.bounce;
  ECKEN_KRAFT.value = eckenKraft(!!theme.istNacht, theme.eckenTag);
  LOOK.lookDeckel.value = theme.sky.sterne ? TUNING.NACHT_DECKEL : 0;
  LOOK.lookRim.value.set(theme.sky.sterne ? (theme.id === 'stahlwerk' ? 0x33485f : 0x26364c) : theme.id === 'regenbogen' ? 0x2c3a5c : 0);
}
