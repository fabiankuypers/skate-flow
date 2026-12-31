/**
 * src/levels/laternenbucht.ts: „Laternenbucht“, Vietnam (Entwurf: ENTWURF.md im Projektordner).
 *
 * Der Park ist die Altstadt am Kanal. Alles trifft sich auf dem Laternenplatz am Westende der Holzbrücke. Der Kanal schlängelt sich von
 * Norden nach Süden durch den ganzen Park, ist nur knöcheltief und fährt sich wie eine Schlangenbahn; beide Ufer sind durchgehend
 * gebogene Kanten. Westlich liegen die Häuser und der Kai, östlich zwei Reisstufen und die Suppenschüssel.
 */
import { mitAnschluss } from './anschluss';
import { postPrims, posts } from './posten';
import { mitWelt, schwung } from './weit/basis';
import { LATERNENBUCHT_WEIT } from './weit/laternenbucht';
import { xzy } from '../core/math';
import type { GoalCondition, GoalDef } from '../data/goals';
import { mitParkinseln } from './parkinseln';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

/** Maße des Parks. */
export const X = 156, Z = 132;
/** Reisstufen im Osten und die Höhe der Brücke. */
export const STUFE1 = 1.3, STUFE2 = 2.6, BRUECKE = 1.8;
/** Mitte des Kanals zu jedem z. */
export const kanalX = (z: number): number => 72 + 7 * Math.sin(((z - 66) * 2 * Math.PI) / 76);
export const KANAL = { z0: 28, z1: 106, breite: 6, tief: 1.0 } as const;
/** Vier Altstadthäuser in einer Reihe und das Teehaus im Garten: Grundriss, Traufe, First (läuft Nord-Süd). */
export const HAEUSER = [{ id: 'V-HAUS1', x0: 22, z0: 38, x1: 38, z1: 54 }, { id: 'V-HAUS2', x0: 22, z0: 76, x1: 38, z1: 92 }, { id: 'V-HAUS3', x0: 22, z0: 6, x1: 38, z1: 26 }, { id: 'V-HAUS4', x0: 22, z0: 112, x1: 38, z1: 126 }, { id: 'V-TEEHAUS', x0: 90, z0: 30, x1: 106, z1: 48 }] as const;
export const TRAUFE = 4.6, FIRST = 6.8;

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });

const pfosten = posts('V', 'pfahl', 1.0, [[42, 0, 58], [42, 0, 74], [90, 0, 80], [8, 0, 66], [112, 0, 22]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'V-PLATZ', rect: { x0: 0, z0: 0, x1: X, z1: Z }, y: 0, material: 'concrete' },
  { kind: 'channel', id: 'V-KANAL', centreline: Array.from({ length: (KANAL.z1 - KANAL.z0) / 2 + 1 }, (_, i) => { const z = KANAL.z0 + i * 2; return { x: kanalX(z), z }; }), width: KANAL.breite, floorY: -KANAL.tief, wallRadius: 3, wallHeight: KANAL.tief, openEndRampM: 4, rimRailIds: ['V-UFERO', 'V-UFERW'], material: 'slopeConcrete' },
  // Holzbrücke mit Rampen an beiden Enden, darunter kann man im Kanal durchfahren.
  { kind: 'box', id: 'V-BRUECKE', rect: { x0: 62, z0: 60, x1: 82, z1: 72 }, y0: BRUECKE - 0.35, height: 0.35, material: 'woodPanel' },
  { kind: 'bank', id: 'V-BRW', rect: { x0: 55, z0: 60, x1: 62, z1: 72 }, yHigh: BRUECKE, yLow: 0, downhill: 'west', material: 'woodPanel' },
  { kind: 'bank', id: 'V-BRO', rect: { x0: 82, z0: 60, x1: 90, z1: 72 }, yHigh: BRUECKE, yLow: 0, downhill: 'east', material: 'woodPanel' },
  // Lange Wellen im Norden (Mauer unter dem Tempelhügel) und im Süden (Hafenmauer der Dächer).
  { kind: 'quarterPipe', id: 'V-QPN', facing: 'south', footLine: 7, copingLine: 4, span: [44, 150], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'V-QPN-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'V-QPS', facing: 'north', footLine: 125, copingLine: 128, span: [44, 150], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'V-QPS-C', material: 'slopeConcrete' },
  // Altstadthäuser mit Satteldach.
  ...HAEUSER.flatMap((h): Primitive[] => { const m = (h.x0 + h.x1) / 2; return [
    solid(h.id, h.x0, h.z0, h.x1, h.z1, TRAUFE, { material: 'brick' }),
    { kind: 'bank', id: `${h.id}W`, rect: { x0: h.x0, z0: h.z0, x1: m, z1: h.z1 }, yHigh: FIRST, yLow: TRAUFE, downhill: 'west', material: 'roofTar' },
    { kind: 'bank', id: `${h.id}O`, rect: { x0: m, z0: h.z0, x1: h.x1, z1: h.z1 }, yHigh: FIRST, yLow: TRAUFE, downhill: 'east', material: 'roofTar' },
  ]; }),
  // Zwei Reisstufen, daneben Rampen: Wer den Sprung verpasst, rollt hinauf.
  solid('V-REIS1', 112, 31, 149, 48, STUFE1, { material: 'plazaTile' }), solid('V-REIS2', 112, 48, 149, 86, STUFE2, { material: 'plazaTile' }),
  { kind: 'bank', id: 'V-REISR1', rect: { x0: 136, z0: 24.5, x1: 144, z1: 31 }, yHigh: STUFE1, yLow: 0, downhill: 'north', material: 'slopeConcrete' },
  { kind: 'bank', id: 'V-REISR2', rect: { x0: 136, z0: 42.5, x1: 144, z1: 48 }, yHigh: STUFE2, yLow: STUFE1, downhill: 'north', material: 'slopeConcrete' },
  { kind: 'bank', id: 'V-REISR3', rect: { x0: 112, z0: 86, x1: 149, z1: 93 }, yHigh: STUFE2, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'V-QO', facing: 'west', footLine: 149, copingLine: 152, span: [49, 85], baseY: STUFE2, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'V-QO-C', material: 'slopeConcrete' },
  // Die Nudelsuppe: ein rundes Becken, darüber zwei Essstäbchen.
  { kind: 'bowl', id: 'V-SUPPE', rect: { x0: 115, z0: 97, x1: 133, z1: 115 }, depth: 2.4, wallRadius: 2.2, cornerRadius: 8.6, copingRailId: 'V-SUPPE-C', material: 'slopeConcrete' },
];

const kurve = (id: string, name: string, y: number, p: readonly (readonly [number, number])[], extra: Partial<RailDef> = {}): RailDef => ({ ...schwung(id, name, p.map(([x, z]) => [x, z, y])), ...extra });
const OFFEN = { tags: ['offen'] } as const;

export const V_KURVEN = {
  /** Rückgrat der Altstadtrunde: das Kaigeländer in einem weiten Bogen am Hafen entlang. Hinter jeder Lücke läuft die nächste Schiene fünf Meter geradeaus, damit der Flug mit vollem Tempo auf ihr landet. */
  kai: kurve('V-KAI', 'Kaigeländer', 0.5, Array.from({ length: 16 }, (_, i): [number, number] => [14 + 1.1 * (1 - Math.cos((i * 2 * Math.PI) / 15)), 87 - i * 2]), OFFEN),
  ufer: kurve('V-UFERG', 'Ufergeländer', 0.5, [[52, 75], [52.4, 81.5], [52, 88]], OFFEN),
  uferbogen: kurve('V-UFERB', 'Uferbogen', 0.5, [[51.9, 92.6], [51.6, 98], [49.8, 102.4], [46.4, 104.6], [42, 105]], OFFEN),
  markt: kurve('V-MARKTG', 'Marktgeländer', 0.5, [[37, 105], [30, 105], [23, 103.8], [17, 100], [14.4, 95.6], [14, 92]], OFFEN),
  nordkehre: kurve('V-KEHRE', 'Hafenkehre', 0.5, [[14, 52.4], [14, 46], [14.2, 41.4], [16.2, 37.2], [20, 34.8], [25, 34.2], [29.6, 34.2]], OFFEN),
  platzbogen: kurve('V-PLATZB', 'Platzbogen', 0.5, [[34.6, 34.2], [40, 34.2], [44.6, 34.3], [48.8, 35.9], [51.3, 39.4], [52, 44], [52, 49]], OFFEN),
  gasse: kurve('V-GASSE', 'Gassengeländer', 0.5, [[46, 51], [45.9, 45.5], [46, 40]], OFFEN),
  torbogen: kurve('V-TORBOGEN', 'Torbogen', 0.5, [[46, 31], [46, 26], [47.8, 21.6], [52, 18.7], [58, 18]], OFFEN),
  nord: kurve('V-NORD', 'Tempelmauer', 0.5, [[64, 18], [74, 16.8], [84, 17.2], [93, 18.4]], OFFEN),
  /** Der Drache legt sich um die Kehre der Kanalrunde. */
  drache: { ...schwung('V-DRACHE', 'Drachengeländer', [[88.5, 63, 2.3], [96, 63.2, 2.05], [102.6, 65, 1.7], [107, 70, 1.3], [107.8, 77.4, 0.95], [105.4, 84.4, 0.65], [100, 89, 0.5], [93, 90, 0.5]]), ...OFFEN },
  /** Bambusrinne: das Reiswasser läuft von der oberen Stufe zur Brücke, man fährt darauf mit hinunter. */
  rinne: { ...schwung('V-RINNE', 'Reiswasserrinne', [[128, 64, 3.1], [128, 70, 3.1], [126.2, 74.4, 3.12], [121.4, 76.4, 3.14], [113, 75.2, 3.14], [104, 71.4, 3.05], [96, 69.3, 2.75], [89, 69, 2.45]]), ...OFFEN },
  brueckeN: kurve('V-BRUECKN', 'Brückengeländer Nord', BRUECKE + 0.5, [[63, 63], [72, 62.6], [81, 63]], OFFEN),
  brueckeS: kurve('V-BRUECKS', 'Brückengeländer Süd', BRUECKE + 0.5, [[81, 69], [72, 69.4], [63, 69]], OFFEN),
  suppe: kurve('V-LOEFFEL', 'Löffelstiel', 0.5, [[144, 112.4], [148.4, 108.6], [149.6, 102.4], [147, 97.2], [141, 95.4]], OFFEN),
} as const;

/** Rücken des Wasserpuppen-Drachen im Kanal: hebt und senkt sich wie ein schwimmender Drache. */
export const PUPPE: RailDef = { ...schwung('V-PUPPE', 'Wasserpuppen-Drache', Array.from({ length: 9 }, (_, i): [number, number, number] => { const z = 76 + i * 1.75; return [kanalX(z), z, 0.1 + 0.3 * Math.sin(i * 1.35)]; })), ...OFFEN };

/** Firste und Laternendrähte der vier Häuser sind eine einzige Linie: vorn zieht sie vom Kai hinauf, hinten rutscht man wieder hinunter. */
export const DACHLINIE: RailDef = { ...schwung('V-DACHLINIE', 'Dachlinie', [[12, 47.5, 0.5], [9, 38, 0.5], [7.4, 27, 1.0], [9, 17, 2.8], [14.6, 10.6, 5.2], [22, 9.6, 6.9], [28, 13, 7.15], [30, 20, 7.15], [30, 27, 7.1], [30, 32, 6.95], [30, 37, 7.1], [30, 46, 7.15], [30, 54, 7.1], [30, 65, 6.8], [30, 76, 7.1], [30, 84, 7.15], [30, 92, 7.1], [30, 102, 6.9], [30, 112, 7.1], [28.6, 118, 7.1], [24, 122.4, 6.6], [16.4, 123, 4.4], [9.6, 118.6, 2], [7.2, 110, 0.6], [8, 104, 0.5], [10, 98.6, 0.5]]), strom: 20, ...OFFEN };
export const TEELINIE: RailDef = { ...schwung('V-TEELINIE', 'Teehausfirst', [[99, 21.6, 4], [98.4, 26, 6.1], [98, 31, 7.1], [98, 39, 7.15], [98, 46, 7.1], [97.4, 52, 6.2], [95, 57.4, 4.4]]), strom: 15, ...OFFEN };

const rails: RailDef[] = [
  ...Object.values(V_KURVEN), PUPPE,
  // Quer über den Platz liegt das Geländer flach im Pflaster, man rollt einfach darüber.
  { ...schwung('V-PLATZM', 'Laternenplatz', [[52, 54, 0.5], [51.7, 58, 0.14], [51.8, 63, 0.14], [52, 67.4, 0.4]]), ...OFFEN },
  DACHLINIE, TEELINIE,
  { id: 'V-STAB1', kind: 'rail', name: 'Essstäbchen', points: [xzy(111, 101, 0.5), xzy(138, 107, 0.7)], tags: ['offen'] },
  { id: 'V-STAB2', kind: 'rail', name: 'Essstäbchen', points: [xzy(111, 104.5, 0.5), xzy(138, 111, 0.7)], tags: ['offen'] },
];

const lang = (id: string, name: string, base: number, rail: string, minM: number): GapDef => ({ id, name, base, rule: { kind: 'grindDistance', rails: [rail], minM } });
const hoch = (id: string, name: string, base: number, x: readonly [number, number], z: readonly [number, number], minApexY: number): GapDef => ({ id, name, base, rule: { kind: 'airApexIn', within: { x, z }, minApexY } });
const B0 = [-0.1, 0.1] as const, KN = [-0.1, 0.6] as const;

const gaps: GapDef[] = [
  { id: 'V-G01', name: 'DAS GANZE UFER ENTLANG', base: 1500, rule: { kind: 'grindDistance', rails: ['V-UFERO', 'V-UFERW'], minM: 70 } },
  lang('V-G02', 'DEN HAFEN ENTLANG', 500, 'V-KAI', 28), lang('V-G03', 'DEM DRACHEN DEN RÜCKEN KRATZEN', 500, 'V-DRACHE', 32),
  { id: 'V-G04', name: 'ÜBER DEN KANAL', base: 400, rule: { kind: 'airBoxToBox', start: { x: [78, 100], y: KN, z: [82, 104] }, land: { x: [50, 75], y: KN, z: [82, 104] }, eitherDirection: true } },
  { id: 'V-G05', name: 'DEN DRACHEN GEWECKT', base: 750, rule: { kind: 'grindDistance', rails: ['V-PUPPE'], minM: 10 } },
  { id: 'V-G06', name: 'ERSTE REISSTUFE', base: 200, rule: { kind: 'airBoxToBox', start: { x: [112, 149], y: B0, z: [14, 31] }, land: { x: [112, 149], y: [STUFE1 - 0.1, STUFE1 + 0.1], z: [31, 48] } } },
  { id: 'V-G07', name: 'ZWEITE REISSTUFE', base: 200, rule: { kind: 'airBoxToBox', start: { x: [112, 149], y: [STUFE1 - 0.1, STUFE1 + 0.1], z: [31, 48] }, land: { x: [112, 149], y: [STUFE2 - 0.1, STUFE2 + 0.1], z: [48, 68] } } },
  { id: 'V-G08', name: 'RUNTER VOM REISFELD', base: 300, rule: { kind: 'airBoxToBox', start: { x: [111.4, 126], y: [STUFE2 - 0.1, STUFE2 + 0.6], z: [46, 86] }, land: { x: [84, 112], y: [-0.1, 1.9], z: [46, 86] } } },
  { id: 'V-G09', name: 'BRÜCKENTAG', base: 300, rule: { kind: 'grindDistance', rails: ['V-BRUECKN', 'V-BRUECKS'], minM: 13 } },
  lang('V-G10', 'DURCH DIE LATERNENGASSE', 200, 'V-GASSE', 9), lang('V-G11', 'UNTER DEM TEMPELHÜGEL', 300, 'V-NORD', 20), lang('V-G12', 'AM UFER DER ALTSTADT', 200, 'V-UFERG', 9),
  { id: 'V-G13', name: 'MIT STÄBCHEN GEGESSEN', base: 500, rule: { kind: 'grindDistance', rails: ['V-STAB1', 'V-STAB2'], minM: 20 } },
  { id: 'V-G14', name: 'FLIEGE IN DER SUPPE', base: 750, rule: { kind: 'dropIn', surfaces: ['V-SUPPE'], minStartY: 0.45 } },
  { id: 'V-G15', name: 'EINMAL ÜBER DEN TELLERRAND', base: 750, rule: { kind: 'airBoxToBox', start: { x: [100, 117], y: KN, z: [94, 120] }, land: { x: [131, 150], y: KN, z: [94, 120] }, eitherDirection: true } },
  { id: 'V-G16', name: 'ÜBER ALLE DÄCHER', base: 2000, rule: { kind: 'grindDistance', rails: ['V-DACHLINIE'], minM: 90 } },
  { id: 'V-G17', name: 'VOM DACH AUF DEN PLATZ', base: 400, rule: { kind: 'airBoxToBox', start: { x: [21, 39], y: [TRAUFE - 0.1, FIRST + 1.2], z: [37, 93] }, land: { x: [0, 62], y: B0, z: [20, 110] } } },
  { id: 'V-G18', name: 'BRÜCKENMANUAL', base: 500, rule: { kind: 'manualSpan', within: { x: [54, 91], y: [-0.1, 1.9], z: [59, 73] }, axis: 'x', from: { op: '<=', value: 64 }, to: { op: '>=', value: 80 }, eitherDirection: true } },
  { id: 'V-G19', name: 'BARFUSS DURCHS WASSER', base: 500, rule: { kind: 'manualSpan', within: { x: [60, 84], y: [-1.1, -0.8] }, axis: 'z', from: { op: '<=', value: 40 }, to: { op: '>=', value: 56 }, eitherDirection: true } },
  hoch('V-G20', 'BLICK ZUM TEMPEL', 300, [40, 120], [0, 9], 6), hoch('V-G21', 'BLICK ÜBER DIE DÄCHER', 300, [20, 140], [122, 132], 6), hoch('V-G22', 'HOCH ÜBER DEM REIS', 300, [146, 156], [47, 85], 8.6),
  { id: 'V-G23', name: 'REIS AN DER BRÜCKE ABGELIEFERT', base: 1000, rule: { kind: 'grindSequence', steps: [['V-RINNE'], ['V-BRUECKS']], noGroundContact: false } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `V-Z${String(index).padStart(2, '0')}`, levelId: 'laternenbucht', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Spring über den Kanal.', { kind: 'gapsInCombo', gapIds: ['V-G04'] }),
  goal(5, 'Weck den Drachen im Kanal: Grinde über seinen Rücken.', { kind: 'gapsInCombo', gapIds: ['V-G05'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Grinde ein Essstäbchen über die ganze Suppe.', { kind: 'gapsInCombo', gapIds: ['V-G13'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Spring beide Reisstufen hinauf und hinunter zur Brücke, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['V-G06', 'V-G07', 'V-G08'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'laternenbucht',
  name: 'Laternenbucht',
  size: { x: X, z: Z },
  boundaryHeight: 26,
  environment: 'laternenbucht',
  spawn: { pos: xzy(46, 66, 0), facing: 'east' },
  spawnArea: { x0: 43, z0: 63, x1: 49, z1: 69 },
  primitives,
  posts: pfosten,
  rails,
  gaps,
  letters: [
    { letter: 'S', pos: xzy(46, 66, 1.6) },
    { letter: 'K', pos: xzy(14, 66, 1.6) },
    { letter: 'A', pos: xzy(72, 66, 3.4) },
    { letter: 'T', pos: xzy(128, 60, 4.2) },
    { letter: 'E', pos: xzy(124, 106, 1.6) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const LATERNENBUCHT = mitParkinseln(mitAnschluss(mitWelt(PARK, LATERNENBUCHT_WEIT)));
