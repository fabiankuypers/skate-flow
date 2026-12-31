/**
 * src/levels/parkinseln.ts: feste Inseln auf großen leeren Flächen: Beete, Stahllager, Parkstreifen. Man kann darauf stehen, an beiden
 * Längskanten grinden und nirgends hindurchfahren. Gleiche Maße für Fahrfläche und Bild (look/weit/parkinseln.ts). Freie Plätze
 * findet dev/insel-suche.ts, das Fahren prüft der Bot in allen Missionen.
 */
import { xzy } from '../core/math';
import type { LevelId } from '../core/types';
import type { LevelDef, Primitive, RailDef } from './types';

export type InselArt = 'beet' | 'palme' | 'rollen' | 'barren' | 'faesser' | 'parkstreifen' | 'liegen' | 'maschine' | 'cases' | 'cafe' | 'roller' | 'fels' | 'rohre' | 'baum' | 'laterne' | 'saeule';
/** Mitte, Länge, Breite, Höhe. quer = Länge entlang z statt x. */
export interface ParkInsel { readonly art: InselArt; readonly x: number; readonly z: number; readonly l: number; readonly b: number; readonly h: number; readonly quer?: boolean; /** Höhe des Decks, auf dem sie steht. */ readonly y?: number }
const I = (art: InselArt, x: number, z: number, l: number, b: number, h: number, quer = false, y = 0): ParkInsel => ({ art, x, z, l, b, h, quer, y });

/** Straßenbaum in einem quadratischen Trog mit Sitzkante. */
const B = (x: number, z: number): ParkInsel => I('baum', x, z, 2.2, 2.2, 0.5);

/** Laterne mit zwei Armen auf einem kleinen Trog. */
const L = (x: number, z: number, quer = false, y = 0): ParkInsel => I('laterne', x, z, 1.5, 1.5, 0.45, quer, y);

export const PARKINSELN: Partial<Record<LevelId, readonly ParkInsel[]>> = {
  westside: [I('parkstreifen', 85, 28, 30, 1.7, 0.42), I('parkstreifen', 85, 140, 30, 1.7, 0.42), I('parkstreifen', 29, 95.5, 18, 1.7, 0.42, true), I('parkstreifen', 139, 95.5, 18, 1.7, 0.42, true), B(143, 58), B(145, 69), B(78, 92), B(62, 91), B(64, 114), B(104, 115), B(120, 100), B(116, 62), B(44, 72), B(44, 110)],
  stahlwerk: [
    I('rollen', 63, 42.4, 7, 2.2, 0.42), I('barren', 79, 43, 7, 2.4, 0.42), I('rollen', 93.5, 43, 8, 2.4, 0.42), I('barren', 107, 55.8, 9, 2, 0.42), I('rollen', 107, 64.4, 9, 2.2, 0.42),
    I('rollen', 39.5, 97.4, 9, 2.6, 0.42), I('faesser', 54, 97, 9, 2.2, 0.42), I('faesser', 85.5, 21, 8, 2.2, 0.42),
    I('maschine', 140.4, 28.4, 7, 2.4, 0.36), I('maschine', 4, 109, 12, 2.6, 0.36, true), I('maschine', 138, 94, 9, 2.6, 0.36),
    I('faesser', 95.5, 55, 6, 2.1, 0.42), I('maschine', 95.5, 64.5, 6, 2.2, 0.42), I('maschine', 81, 76, 6, 2.2, 0.36), I('maschine', 98, 82.4, 8, 2.2, 0.36),
  ],
  galleria: [I('beet', 102.6, 69.6, 6.6, 1.7, 0.5), I('palme', 116, 75, 3.4, 3.4, 0.5), I('palme', 121, 25, 3.4, 3.4, 0.5), I('cafe', 4, 69, 6, 2.4, 0.16, true), I('cafe', 4, 84, 8, 2.4, 0.16, true), I('cafe', 124, 69.6, 6, 2.4, 0.16, true), I('cafe', 124, 84, 8, 2.4, 0.16, true)],
  kronenturm: [
    I('beet', 60, 298, 9, 2, 0.5), I('beet', 96, 297, 9, 2, 0.5), I('beet', 35, 284, 9, 2, 0.5, true), I('beet', 133, 277, 9, 2, 0.5, true),
    I('beet', 68, 255, 9, 2, 0.5), I('beet', 100, 254.5, 9, 2, 0.5), B(99, 290), B(42, 288), B(135, 289),
  ],
  oper: [
    // Litfaßsäulen auf dem Vorplatz
    I('saeule', 101, 221.5, 2.2, 2.2, 0.4), I('saeule', 107, 257, 2.2, 2.2, 0.4), I('saeule', 137, 222, 2.2, 2.2, 0.4), I('saeule', 52, 232, 2.2, 2.2, 0.4), I('saeule', 170, 243, 2.2, 2.2, 0.4), I('saeule', 63, 244, 2.2, 2.2, 0.4),
    I('beet', 90, 226, 10, 2.2, 0.5), I('beet', 98, 245, 9, 2, 0.5), I('beet', 132, 241, 10, 2.2, 0.5), I('beet', 158, 239.5, 10, 2.2, 0.5), I('beet', 127, 222.8, 8, 2, 0.5),
    I('beet', 23, 230, 10, 2.2, 0.5, true), I('beet', 200, 230, 10, 2.2, 0.5, true),
  ],
  regenbogen: [
    I('beet', 94.6, 80, 6.6, 1.6, 0.5, true), I('beet', 98, 63, 6, 1.6, 0.5, true), I('beet', 74, 98, 7, 1.8, 0.5), I('cases', 66, 54, 5, 1.7, 0.18, true), I('cases', 62, 130, 7, 1.7, 0.18), I('cases', 96, 132, 7, 1.7, 0.18), I('cases', 126, 62, 6, 1.7, 0.18), I('beet', 134, 66, 8, 1.8, 0.5, true), I('beet', 84, 18, 10, 2, 0.5), I('beet', 69, 21, 9, 2, 0.5), I('cases', 96, 37, 6, 1.7, 0.18, true), I('cases', 92, -82, 7, 1.7, 0.18, false, 44), I('cases', 104, -98, 7, 1.7, 0.18, true, 44), I('cases', 45, -99, 7, 1.7, 0.18, true, 44), I('cases', 55, -89, 6, 1.7, 0.18, false, 44), I('cases', 84, -88, 6, 1.7, 0.18, false, 44), I('palme', 53, -84, 3, 3, 0.5, false, 44), I('palme', 91, -89, 3, 3, 0.5, false, 44), I('cases', 67, 88, 3, 1.6, 0.18), I('cases', 90, 100, 3, 1.6, 0.18), I('cases', 66, 41, 6, 1.7, 0.18, true), I('palme', 89, 44, 3.2, 3.2, 0.5), I('palme', 72, 43, 3.2, 3.2, 0.5), I('palme', 13, 137, 3.4, 3.4, 0.5), I('palme', 148, 137, 3.4, 3.4, 0.5), B(128, 75), B(22, 75), B(90, 9), B(95, 26), ...[31, 44, 91, 107].flatMap((z) => [I('palme', 5, z, 3.4, 3.4, 0.5), I('palme', 155, z, 3.4, 3.4, 0.5)]),
    // Startplatz oben
    I('cases', 88, -106, 7, 1.7, 0.18, true, 44), I('cases', 51, -113, 7, 1.7, 0.18, true, 44), I('palme', 96, -112, 3.2, 3.2, 0.5, false, 44), I('palme', 47, -121, 3.2, 3.2, 0.5, false, 44), I('beet', 57, -104, 6, 1.6, 0.5, true, 44),
  ],
  kohPhangan: [L(91, 79), L(76, 37), L(91, 108), I('beet', 65, 95.6, 9, 2, 0.5), I('palme', 123, 96, 3.4, 3.4, 0.5), I('palme', 92.3, 73, 3.2, 3.2, 0.5), I('beet', 119, 53, 6, 1.6, 0.5, true), I('beet', 131, 129, 10, 1.6, 0.5), I('beet', 149, 129, 10, 1.6, 0.5),
    // Startplatz oben
    I('beet', -106, -14, 9, 2, 0.5, true, 32), I('palme', -105, -2.6, 3.4, 3.4, 0.5, false, 32), I('liegen', -101.6, -12, 6, 2.4, 0.2, true, 32), I('beet', -118.2, -5, 7, 1.7, 0.5, true, 32), L(-118.6, -16, false, 32),
  ],
  canggu: [
    I('beet', 47, 75, 14, 1.5, 0.5), I('beet', 34, 74, 7, 1.5, 0.5), I('roller', 14, 67, 6, 2.5, 0.16), I('roller', 14, 82, 5, 2.4, 0.16),
    I('roller', 180.5, 60, 7, 2.4, 0.16), L(13, 74.5), L(23, 83), L(78, 76), L(5, 52),
    // Startplatz oben
    I('beet', 208, 17, 8, 1.7, 0.5, true, 26), I('liegen', 200.6, 17, 7, 2.4, 0.2, true, 26), I('cafe', 200.8, 35.5, 8, 2.4, 0.16, true, 26), I('palme', 219, 39, 3.2, 3.2, 0.5, false, 26), L(200.6, 23.4, false, 26),
  ],
  ubud: [I('fels', 56, 3, 6, 2.4, 0.42), I('fels', 104, 4, 6, 2.4, 0.42), I('fels', 90, 18, 4.6, 1.8, 0.42), I('fels', 97, 18, 4, 1.8, 0.42), I('fels', 96, 99, 4, 1.8, 0.42), I('fels', 103, 74, 4, 1.8, 0.42, true), I('beet', 104, 28, 7, 1.6, 0.5, true), I('beet', 104, 40, 7, 1.6, 0.5, true), L(90, 75)],
  arroyo: [I('rohre', 57, 69.5, 8, 2.4, 0.2, true), I('rohre', 58, 31, 7, 2.2, 0.2, true), I('rohre', 80, 37, 5, 2.2, 0.2), B(53, 27), L(30, 24), L(58, 38.2), L(80, 63), L(4, 95), B(53, 37),
    // Startplatz oben
    I('beet', -26, -31, 9, 1.8, 0.5, false, 16), I('liegen', 3, -31, 6, 2.4, 0.2, false, 16), I('cafe', -8, -17.4, 8, 2.4, 0.16, false, 16), I('beet', 19, -17.6, 9, 1.8, 0.5, false, 16), L(-17, -31, true, 16), L(8, -17.6, true, 16),
  ],
  northside: [I('liegen', 6, 16, 4.5, 2.4, 0.2, true), I('liegen', 40, 69.6, 6, 2.4, 0.2), I('liegen', 10, 59, 5.4, 2.3, 0.2)],
  sriThanu: [
    I('beet', 54, 53, 11, 1.8, 0.5, true), I('beet', 34.5, 49, 9, 2, 0.5), I('palme', 12, 81, 3.4, 3.4, 0.5), I('palme', 14, 65, 3.4, 3.4, 0.5), I('beet', 24, 85, 9, 2, 0.5), I('beet', 119, 31, 14, 2, 0.5, true),
    I('beet', 119, 88, 14, 2, 0.5, true), L(111, 62), L(119, 42), L(119, 76), L(27, 72), L(34, 44), L(28, 18), L(99, 104), L(23, 95),
    // Startplatz oben
    I('palme', 226, 70.5, 3.4, 3.4, 0.5, false, 38), I('cafe', 237.4, 41, 8, 2.4, 0.16, true, 38), I('liegen', 236.6, 76.6, 7, 2.4, 0.2, true, 38), I('beet', 222, 51, 6, 1.7, 0.5, false, 38), L(231, 52.4, false, 38), L(231, 68, false, 38),
    // Deck am Lianenseil
    I('cafe', 180, -0.6, 9, 2.4, 0.16, false, 25), I('palme', 189.5, -1, 3.2, 3.2, 0.5, false, 25), I('beet', 168.5, -1, 8, 1.8, 0.5, false, 25), L(174, -4.6, false, 25), L(187, -5, false, 25),
  ],
  uluwatu: [I('palme', 50, 164, 3.4, 3.4, 0.5), I('beet', 40, 165, 9, 2, 0.5), I('palme', 57.5, 164, 3.4, 3.4, 0.5), I('palme', 29, 146, 3.4, 3.4, 0.5), I('beet', 49, 135, 7, 1.8, 0.5), I('palme', 95, 162, 3.4, 3.4, 0.5), I('beet', 103, 160, 7, 2, 0.5), I('palme', 113, 138, 3.4, 3.4, 0.5), I('palme', 15, 161, 3.4, 3.4, 0.5), B(62, 162), B(82, 161), L(61, 133), L(76, 150), L(95, 138), L(49, 147), L(34, 161)],
};

/** Geparkte Wagen im Hof von Westside: Mitte, Blick in Grad (Nase nach +z vor der Drehung), Farbe. */
export interface ParkAuto { readonly x: number; readonly z: number; readonly dreh: number; readonly farbe: number }
export const PARKAUTOS: readonly ParkAuto[] = [[28, 0], [140, 0], [29, 1], [139, 1]].flatMap(([m, quer], block) =>
  [-1, 1].flatMap((s) => (quer ? [-6.5, -1.5, 3.5, 8] : [-12, -7, -2, 3, 8, 13]).flatMap((a, i): ParkAuto[] => {
    // Gut ein Drittel der Plätze bleibt frei, dort fährt man auf die Insel
    if ((i * 5 + block * 3 + (s > 0 ? 2 : 0)) % 7 > 3) return [];
    const d = m! + s * 3.55, l = (quer ? 95.5 : 85) + a, farbe = i * 3 + block * 5 + (s > 0 ? 1 : 0);
    return [quer ? { x: d, z: l, dreh: s > 0 ? -90 : 90, farbe } : { x: l, z: d, dreh: s > 0 ? 180 : 0, farbe }];
  })));

/** Hohe Fracht in der Mitte einer Insel: fest, aber mit Abstand zu den Kanten, damit man dort grinden kann. */
const FRACHT: Partial<Record<InselArt, readonly [breit: number, hoch: number]>> = { rollen: [1.1, 1.35], barren: [0.95, 0.75], faesser: [1.1, 0.95], liegen: [1.5, 0.35], maschine: [1.5, 2.1], cases: [1.05, 1], saeule: [1.3, 3.5], cafe: [1.3, 0.75], roller: [1.4, 1.05], fels: [0.9, 0.7], rohre: [1.35, 1.5] };

export function mitParkinseln<L extends LevelDef>(def: L): L {
  const inseln = PARKINSELN[def.id];
  if (!inseln) return def;
  const primitives: Primitive[] = [], rails: RailDef[] = [], unsichtbar = (id: string, x: number, z: number, w: number, d: number, y0: number, height: number): void => { primitives.push({ kind: 'box', id, rect: { x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 }, y0, height, bild: false }); };
  for (const [i, { art, x, z, l, b, h, quer, y: y0 = 0 }] of inseln.entries()) {
    const id = `INSEL-${def.id}-${i}`, w = quer ? b : l, d = quer ? l : b, f = FRACHT[art];
    primitives.push({ kind: 'box', id, rect: { x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 }, y0, height: h, material: 'concrete' });
    if (f) unsichtbar(`${id}-F`, x, z, quer ? f[0] : l - 1, quer ? l - 1 : f[0], y0 + h, f[1]);
    for (const s of [-1, 1]) {
      const q = s * (b / 2 - 0.08), a = l / 2 - 0.05;
      rails.push({ id: `${id}${s < 0 ? 'A' : 'B'}`, name: art === 'beet' || art === 'palme' || art === 'baum' || art === 'laterne' || art === 'saeule' ? 'Beetkante' : art === 'parkstreifen' ? 'Bordstein' : art === 'liegen' || art === 'cafe' ? 'Sonnendeck' : art === 'roller' ? 'Bordstein' : art === 'fels' ? 'Beetkante' : 'Ladekante', kind: 'coping', tags: ['offen'], points: quer ? [xzy(x + q, z - a, y0 + h + 0.04), xzy(x + q, z + a, y0 + h + 0.04)] : [xzy(x - a, z + q, y0 + h + 0.04), xzy(x + a, z + q, y0 + h + 0.04)] });
    }
  }
  if (def.id === 'westside') for (const [i, a] of PARKAUTOS.entries()) {
    const laengs = a.dreh % 180 === 0;
    unsichtbar(`AUTO-${i}`, a.x, a.z, laengs ? 1.8 : 4.5, laengs ? 4.5 : 1.8, 0, 0.95);
    // Das Dach sitzt etwas hinter der Mitte
    const r = (a.dreh * Math.PI) / 180;
    unsichtbar(`AUTO-${i}-D`, a.x - Math.sin(r) * 0.35, a.z - Math.cos(r) * 0.35, laengs ? 1.45 : 1.9, laengs ? 1.9 : 1.45, 0.95, 0.45);
  }
  return { ...def, primitives: [...def.primitives, ...primitives], rails: [...def.rails, ...rails] };
}
