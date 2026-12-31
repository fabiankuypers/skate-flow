/**
 * src/levels/weit/regenbogen.ts: der Weg des Papiers durch die Maschine, ein geschlossener Kreis. Start auf dem Papierstapel 44 m über dem
 * Tisch. Von dort läuft die frische Bahn als Halfpipe in einer Spirale hinunter auf den Tisch, oder man nimmt das Einzugsband zum
 * Weststapel. Dann über den Regenbogen (sieben Schienen nebeneinander) auf den Südstapel, der Locher wirft den Fahrer durch das große
 * Plakat, die Abreißkante führt um das Blatt herum zum Oststapel, und auf dem Rücklauf trägt ihn das Papier in einer Schraube wieder nach
 * oben. Die Wolken unter allem sind weich: Wer hineinfällt, fliegt zurück.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef, RinnePrim } from '../types';
import { anLeine, bogen, dach, grenze, leine, leinenGap, rampe, raumGap, sprungGap, type Weit } from './basis';

export const HOCH = 44, WEST = 12, SUED = 12, OST = 8, FANG = 12;
/** Oberseite der Wolken, in die man fällt. */
export const WOLKEN = -15;
/** Das Plakat: Ebene z, Mitte und Halbmesser des Lochs, Blattgröße. */
export const PLAKAT = { z: 210, x: 80, y: 56, r: 14, x0: 8, x1: 152, y0: 4, y1: 100 } as const;
/** Bühne vor dem Plakat: Mitte, Vorderkante, Breite, Tiefe, Oberkante. */
export const BUEHNE = { x: 80, z0: 198, b: 112, t: 9, y: 12 } as const;
const H = 0.55;
type P = readonly [number, number, number];

const start = dach('R-START', 38, -138, 112, -76, HOCH, HOCH - 5, 'woodPanel', 'w');
const west = dach('R-STAPELW', -76, 60, -34, 126, WEST, WEST - 7, 'woodPanel', 'w'), sued = dach('R-STAPELS', 56, 150, 104, 184, SUED, SUED - 7, 'woodPanel', '');
const ost = dach('R-STAPELO', 188, 66, 224, 128, OST, OST - 7, 'woodPanel', 'o'), fang = dach('R-FANG', 54, 240, 110, 286, FANG, FANG - 7, 'woodPanel', '');
const d1 = dach('R-DOSE1', 126, -106, 152, -82, 38, 28, 'metalPanel', 'ns'), d2 = dach('R-DOSE2', 166, -106, 190, -80, 31, 21, 'metalPanel', 'wo'), d3 = dach('R-DOSE3', 152, -62, 178, -36, 23, 13, 'metalPanel', 'wo'), d4 = dach('R-DOSE4', 134, -20, 160, 3, 12, 2, 'metalPanel', 'wo');

// --- Frische Bahn: Halfpipe vom Startstapel hinunter auf den Tisch, einmal ganz herum unter sich selbst hindurch ------------------------------
const kreis = (cx: number, cz: number, r: number, von: number, bis: number, y0: number, y1: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((von + ((bis - von) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cz + r * Math.sin(a), y0 + ((y1 - y0) * i) / n] as const; });
const bahn = (id: string, p: readonly P[], breite: number, zug: number, anlauf: readonly [number, number]): RinnePrim =>
  ({ kind: 'rinne', id, mitte: bogen(p, 1.6), breite, radius: 3.1, wand: 3.1, anlauf, zug, rimRailIds: [`${id}-L`, `${id}-R`], material: 'neon' });
const FRISCH = bahn('R-FRISCH', [[78, -76.3, HOCH + 0.01], [78, -71, HOCH - 0.5], ...kreis(104, -64, 26, 180, -180, HOCH - 2.4, 9, 16), [77, -50, 5.9], [72, -30, 2.6], [67, -12, 0.6], [65.6, 0.6, 0.015]], 6.4, 21, [9, 14]);

// --- Fernleinen ---------------------------------------------------------------------------------------------------------------------------------
const A: P = [-46, 105.5, WEST + H], E: P = [68, 160, SUED + H];
const einzug = leine('R-EINZUGSBAND', 'Einzugsband', [[60, -92, HOCH + H], [60, -82, HOCH + H], [59, -70, HOCH + 0.2], [44, -38, 37.5], [2, 6, 27], [-40, 40, 18.6], [-62, 66, 14.4], [-69, 84, 12.9], [-65.6, 95, WEST + H], [-57.4, 100, WEST + H], A], 27);
/** Der Regenbogen: sieben Bahnen von Violett (innen, Norden) bis Rot (außen, Süden), eine Armlänge auseinander und in der Mitte gestaffelt. */
export const FARBEN = ['VIOLETT', 'BLAU', 'TUERKIS', 'GRUEN', 'GELB', 'ORANGE', 'ROT'] as const;
export const FARBNAMEN = ['Violett', 'Blau', 'Türkis', 'Grün', 'Gelb', 'Orange', 'Rot'] as const;
export const BOGENHOEHE = 30;
const L = Math.hypot(E[0] - A[0], E[1] - A[1]), DX = (E[0] - A[0]) / L, DZ = (E[1] - A[1]) / L;
const weich = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** Punkt des Regenbogens nach s Metern in der Draufsicht, q = seitlicher Abstand von der grünen Mitte. */
export const regenbogenAn = (s: number, q: number): P => {
  const u = Math.min(1, Math.max(0, (s - 9) / (L - 18))), y = BOGENHOEHE * (1 - (2 * u - 1) ** 2) * weich(u * 7) * weich((1 - u) * 7);
  return [A[0] + DX * s - DZ * q, A[1] + DZ * s + DX * q, WEST + H + y + 0.42 * q * weich(y / 9)];
};
export const REGENBOGEN_L = L;
export const SPUR = 1.35;
/** Zwei Spuren aus Sammelstücken pendeln über alle Farben: Wer ihnen folgt, wechselt von allein. Eine beginnt außen auf Rot, eine innen auf Violett. */
const PENDEL = [0, 0, 1, 2, 3, 3, 4, 5, 6, 6, 5, 4, 3, 3, 2, 1, 0, 0] as const, PENDEL_M = 8;
const farben = FARBEN.map((f, i): RailDef => ({ id: `R-${f}`, kind: 'rail', name: `Regenbogen ${FARBNAMEN[i]!}`, zug: 25, beute: PENDEL.flatMap((p, k) => (p === i || 6 - p === i ? [6 + k * PENDEL_M] : [])), points: Array.from({ length: 67 }, (_, k) => { const p = regenbogenAn((L * k) / 66, (i - 3) * SPUR); return xzy(p[0], p[1], p[2]); }) }));
const abriss = leine('R-ABRISS', 'Abreißkante', [[80, 264, FANG + H], [80, 276, FANG + H], [84, 289, 14], [101, 300, 17.6], [130, 300, 21.4], [160, 286, 23.4], [186, 262, 22.8], [201, 230, 20.4], [205.4, 190, 16.6], [205, 150, 11.6], [204, 126, OST + H + 0.1], [204, 112, OST + H], [204, 98, OST + H]], 28);
const RUECK: readonly P[] = [[204, 66.3, OST + 0.01], [204, 56, OST + 0.5], [204, 30, 10.4], ...kreis(232, -12, 28, 180, 540, 14.4, 34, 16), [203.6, -36, 36.4], [199, -72, 39.6], [186, -104, 42], [160, -123, 43.7], [138, -128, HOCH + 0.05], [121, -128, HOCH + 0.03], [111.7, -128, HOCH + 0.01]];
const RUECKLAUF = bahn('R-RUECK', RUECK, 6, 21, [10, 9]);
/** Der Aufwickler: Schiene unter Strom, genau in der Mitte des Rücklaufs. Wer abrutscht, den trägt das Papier weiter. */
export const AUFWICKLER: RailDef = { id: 'R-WICKEL', kind: 'rail', name: 'Aufwickler', strom: 26, tags: ['offen'], points: [
  ...bogen([[204, 98, OST + H], [204, 82, OST + H], [204, 66.3, OST + H]], 1.6), ...RUECKLAUF.mitte.slice(1).map((p) => xzy(p.x, p.z, p.y + H)),
  ...bogen([[111.7, -128, HOCH + H], [92, -127.4, HOCH + H], [74, -122.6, HOCH + H], [63.4, -111, HOCH + H], [60, -100, HOCH + H], [60, -92, HOCH + H]], 1.6).slice(1),
] };
const lang = [einzug, ...farben, abriss];

const primitives: Primitive[] = [
  start, west, sued, ost, fang,
  // Die Festivalbühne vor der Leuchtwand (Kulisse: buehnenbau.ts)
  dach('R-BUEHNE', BUEHNE.x - BUEHNE.b / 2, BUEHNE.z0, BUEHNE.x + BUEHNE.b / 2, BUEHNE.z0 + BUEHNE.t, BUEHNE.y, BUEHNE.y - 0.5, 'woodPanel', ''),
  // Breite Mündungen: Wer im Auslauf über den niedrigen Rand fährt, steht auf Papier statt im Leeren.
  dach('R-MUNDS', 112, -138, 121, -118, HOCH, HOCH - 5, 'woodPanel', ''), dach('R-MUNDO', 194, 57, 214, 66, OST, OST - 7, 'woodPanel', ''),
  d1, d2, d3, d4, FRISCH, RUECKLAUF,
  rampe('R-QSTART', 'south', -132, [42, 92], HOCH, 3, 2), rampe('R-QWEST', 'north', 120, [-64, -36], WEST, 3, 2), rampe('R-QOST', 'north', 122, [207, 222], OST, 3, 2), rampe('R-QOSTL', 'north', 122, [190, 201], OST, 3, 2),
  rampe('R-QSO', 'west', 99, [152, 182], SUED, 3, 2), rampe('R-QSS', 'north', 179, [60, 98], SUED, 3, 2), rampe('R-QFW', 'east', 60, [243, 284], FANG, 3, 2), rampe('R-QFO', 'west', 104, [243, 284], FANG, 3, 2),
  // Abfahrten von den Stapeln über die Lippe in die Halfpipes, vom Tisch hinauf zum Locher.
  { kind: 'bank', id: 'R-ABW', rect: { x0: -34, z0: 64, x1: 10, z1: 78 }, yHigh: WEST, yLow: 3, downhill: 'east', material: 'woodPanel' },
  { kind: 'bank', id: 'R-ABO', rect: { x0: 150, z0: 70, x1: 188, z1: 84 }, yHigh: OST, yLow: 3, downhill: 'west', material: 'woodPanel' },
  { kind: 'bank', id: 'R-AUFS', rect: { x0: 68, z0: 114, x1: 90, z1: 150 }, yHigh: SUED, yLow: 0, downhill: 'north', material: 'woodPanel' },
  ...[...lang, AUFWICKLER].map((r): Primitive => ({ kind: 'railPipe', id: `${r.id}P`, railId: r.id, style: 'rainbow', posts: false, radius: 0.06 })),
];

const wolke = (id: string, x0: number, z0: number, x1: number, z1: number, x: number, z: number, y: number, frei: number, apex: number) => ({ id, name: 'Weiche Wolke', kind: 'trampolin', rect: { x0, z0, x1, z1 }, y: WOLKEN, to: xzy(x, z, y), apex, meer: frei }) as const;
const { x0: PX0, x1: PX1, y0: PY0, y1: PY1, z: PZ, x: PX, y: PY, r: PR } = PLAKAT;

/** Papier über und unter dem runden Loch, in 14 schmalen Streifen. */
const LOCHRAND = Array.from({ length: 14 }, (_, i) => {
  const a = PX - PR + (i * PR) / 7, b = a + PR / 7, h = Math.sqrt(PR * PR - ((a + b) / 2 - PX) ** 2);
  return [...grenze('R-PLAKATU', PY0, PY - h, [a, PZ], [b, PZ]), ...grenze('R-PLAKATO', PY + h, PY1, [a, PZ], [b, PZ])];
}).flat();

export const REGENBOGEN_WEIT: Weit = {
  welt: {
    rect: { x0: -110, z0: -170, x1: 310, z1: 345 }, hoehe: 125, boden: WOLKEN - 9,
    // Das Papier des Plakats ist fest, nur das Loch in der Mitte ist frei.
    unsicht: [...grenze('R-PLAKATL', PY0, PY1, [PX0, PZ], [PX - PR, PZ]), ...grenze('R-PLAKATR', PY0, PY1, [PX + PR, PZ], [PX1, PZ]), ...LOCHRAND],
  },
  spawn: { pos: xzy(78, -112, HOCH), facing: 'south' },
  primitives, rails: [...lang, AUFWICKLER],
  ziele: [
    ['Grinde das Einzugsband und spring direkt auf den Regenbogen.', 'R-W08'],
    ['Grinde den Regenbogen und wechsle dabei zweimal die Farbe.', 'R-W07'],
    ['Flieg durch das Plakat und grinde in derselben Kombo die Abreißkante.', 'R-W03', 'R-W04'],
    ['Grinde den Aufwickler ganz nach oben und direkt auf das Einzugsband.', 'R-W09'],
    ['Spring über alle vier Farbdosen bis auf den Tisch, in einer Kombo.', 'R-W10', 'R-W11', 'R-W12', 'R-W13', 'R-W14'],
    ['Fahr den ganzen Kreis in einer einzigen Kombo.', 'R-W01', 'R-W02', 'R-W03', 'R-W04', 'R-W05'],
  ],
  launchers: [
    { id: 'R-LOCHER', name: 'Locher', kind: 'trampolin', rect: { x0: 75, z0: 159.5, x1: 85, z1: 169.5 }, y: SUED, to: xzy(80, 256, FANG), apex: 57 },
    { id: 'R-AUSWURF', name: 'Papierauswurf', kind: 'trampolin', rect: { x0: 22, z0: 119.5, x1: 27, z1: 124.5 }, y: 0, to: xzy(64, -106, HOCH), apex: 78 },
    { id: 'R-TINTE', name: 'Tintenstrahl', kind: 'geysir', rect: { x0: 134.5, z0: 117.5, x1: 139.5, z1: 122.5 }, y: 0, to: xzy(213, 104, OST), apex: 34 },
    wolke('R-WK1', 0, -30, 160, 150, 58, 22, 0, 6, 15), wolke('R-WK2', -110, -30, 0, 345, -58, 84, WEST, 15, 26), wolke('R-WK7', 160, -30, 310, 48, 213, 92, OST, 46, 54), wolke('R-WK3', 160, 48, 310, 200, 213, 92, OST, 11, 24),
    wolke('R-WK4', 0, 150, 160, 209, 66, 156, SUED, 15, 24), wolke('R-WK5', 0, 209, 310, 345, 72, 250, FANG, 15, 26), wolke('R-WK6', -110, -170, 310, -30, 60, -104, HOCH, 50, 57),
  ],
  letters: [{ letter: 'S', pos: anLeine(einzug, 0.5) }, { letter: 'K', pos: anLeine(farben[3]!, 0.5) }, { letter: 'T', pos: anLeine(abriss, 0.5) }, { letter: 'E', pos: anLeine(AUFWICKLER, 0.116) }],
  gaps: [
    leinenGap('R-W01', einzug, 'AB IN DEN DRUCK', 2500), { id: 'R-W02', name: 'ÜBER DEN REGENBOGEN', base: 4000, rule: { kind: 'grindDistance', rails: farben.map((f) => f.id), minM: 95, gesamt: true } },
    raumGap('R-W03', 'DURCHS PLAKAT', 3000, [73, 87, 157.5, 171.5, SUED - 1, SUED + 2], [54, 110, 240, 286, FANG - 0.5, FANG + 4]),
    leinenGap('R-W04', abriss, 'IMMER AM RAND ENTLANG', 3000), leinenGap('R-W05', AUFWICKLER, 'GANZ AUFGEWICKELT', 4000, 0.75),
    { id: 'R-W06', name: 'FARBWECHSEL', base: 1000, rule: { kind: 'grindSequence', steps: [farben.map((f) => f.id), farben.map((f) => f.id)], noGroundContact: true, verschieden: true } },
    { id: 'R-W07', name: 'DREI FARBEN IN EINEM ZUG', base: 2500, rule: { kind: 'grindSequence', steps: [farben.map((f) => f.id), farben.map((f) => f.id), farben.map((f) => f.id)], noGroundContact: true, verschieden: true } },
    { id: 'R-W08', name: 'FRISCH AUF DEN REGENBOGEN', base: 3000, rule: { kind: 'grindSequence', steps: [['R-EINZUGSBAND'], farben.map((f) => f.id)], noGroundContact: true } },
    { id: 'R-W09', name: 'NOCH EINMAL VON VORN', base: 4000, rule: { kind: 'grindSequence', steps: [['R-WICKEL'], ['R-EINZUGSBAND']], noGroundContact: true } },
    sprungGap('R-W10', 'ERSTE DOSE', 600, start, d1, false), sprungGap('R-W11', 'ZWEITE DOSE', 700, d1, d2, false), sprungGap('R-W12', 'DRITTE DOSE', 800, d2, d3, false), sprungGap('R-W13', 'LETZTE DOSE', 900, d3, d4, false),
    raumGap('R-W14', 'VON DER DOSE AUF DEN TISCH', 1200, [133, 161, -21, 4, 11.8, 16], [100, 160, 3, 70, -0.2, 3.6]),
  ],
};
