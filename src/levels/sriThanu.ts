/**
 * src/levels/sriThanu.ts: „Sri Thanu“, die ruhige Westküste von Koh Phangan.
 *
 * Alles trifft sich auf dem Dorfplatz (Torspur x=66, Fahrtrichtung Süden, 0 m). Von dort gibt es drei Runden, jede wendet in einer
 * Quarterpipe: rechts herum über die Kehre auf die Strandpromenade und zurück durchs Café, geradeaus die Längsachse zwischen Café und
 * Hängemattendeck, links herum ums leere Eisbecken in die Halfpipe unter den Terrassen. Die Promenade ist das Rückgrat: ein
 * durchgehend gebogenes Geländer in S-Kurven am ganzen Strand entlang. Westen = Meer, Osten = Hang mit dem Aussichtspunkt.
 */
import { mitAnschluss } from './anschluss';
import { postPrims, posts } from './posten';
import { mitWelt, schwung } from './weit/basis';
import { SRI_THANU_WEIT } from './weit/sriThanu';
import { xzy } from '../core/math';
import type { GoalCondition, GoalDef } from '../data/goals';
import { mitParkinseln } from './parkinseln';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

/** Höhe der Terrasse und aller Podeste hinter den Rampen. */
const DECK = 3;
const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });

const pfosten = posts('S', 'pfahl', 1.0, [[59, 0, 62], [92, 0, 50], [104, 0, 60], [20, 0, 64], [55, 0, 70]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'S-PLATZ', rect: { x0: 0, z0: 0, x1: 150, z1: 128 }, y: 0, material: 'concrete' },
  // Promenade: an beiden Enden eine lange Welle.
  { kind: 'quarterPipe', id: 'S-QPN', facing: 'south', footLine: 7, copingLine: 4, span: [3, 50], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QPN-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QPS', facing: 'north', footLine: 121, copingLine: 124, span: [3, 50], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QPS-C', material: 'slopeConcrete' },
  // Längsachse: Dachterrasse des Cafés im Norden, Hängemattendeck im Süden.
  { kind: 'quarterPipe', id: 'S-QN', facing: 'south', footLine: 24, copingLine: 21, span: [54, 88], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QN-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QS', facing: 'north', footLine: 112, copingLine: 115, span: [56, 92], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QS-C', material: 'slopeConcrete' },
  solid('S-CAFE', 54, 3, 88, 18, DECK, { material: 'woodPanel' }),
  solid('S-MATTEN', 56, 118, 92, 126, DECK, { material: 'woodPanel' }),
  // Halfpipe: die Rückwand der Terrassen und ihr Gegenüber, in der Mitte offen für die Beckenrunde.
  { kind: 'quarterPipe', id: 'S-QTERR', facing: 'west', footLine: 127, copingLine: 130, span: [18, 102], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QTERR-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QGN', facing: 'east', footLine: 112, copingLine: 109, span: [20, 45], copingHeight: 3, radius: 3, deckDepth: 2, copingRailId: 'S-QGN-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QGS', facing: 'east', footLine: 112, copingLine: 109, span: [79, 100], copingHeight: 3, radius: 3, deckDepth: 2, copingRailId: 'S-QGS-C', material: 'slopeConcrete' },
  { kind: 'bank', id: 'S-AUFN', rect: { x0: 100, z0: 20, x1: 107, z1: 45 }, yHigh: DECK, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'S-AUFS', rect: { x0: 100, z0: 79, x1: 107, z1: 100 }, yHigh: DECK, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  solid('S-TERRASSE', 133, 18, 150, 102, DECK, { material: 'woodPanel' }),
  { kind: 'bank', id: 'S-TERRN', rect: { x0: 133, z0: 10, x1: 143, z1: 18 }, yHigh: DECK, yLow: 0, downhill: 'north', material: 'slopeConcrete' },
  { kind: 'bank', id: 'S-TERRS', rect: { x0: 133, z0: 102, x1: 143, z1: 110 }, yHigh: DECK, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QON', facing: 'west', footLine: 144, copingLine: 147, span: [0.5, 18], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QON-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'S-QOS', facing: 'west', footLine: 144, copingLine: 147, span: [102, 127.5], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'S-QOS-C', material: 'slopeConcrete' },
  // Kleine Shala auf der Terrasse: Das Palmdach reicht bis zum Boden, oben läuft der First.
  { kind: 'bank', id: 'S-DACHW', rect: { x0: 136, z0: 52, x1: 141, z1: 72 }, yHigh: DECK + 2.2, yLow: DECK, downhill: 'west', material: 'roofTar' },
  { kind: 'bank', id: 'S-DACHO', rect: { x0: 141, z0: 52, x1: 146, z1: 72 }, yHigh: DECK + 2.2, yLow: DECK, downhill: 'east', material: 'roofTar' },
  // Das leere Eisbecken.
  { kind: 'bowl', id: 'S-EIS', rect: { x0: 82, z0: 53.5, x1: 98, z1: 67 }, depth: 2.4, wallRadius: 2.2, cornerRadius: 4.5, copingRailId: 'S-EIS-C', material: 'slopeConcrete' },
];

/** Mittellinie der Promenade: x zu z, 57 m lange Wellen, 5 m Ausschlag; beide Geländerenden zeigen gerade in die Rampen. */
export const promenade = (z: number): number => 31 + 5 * Math.sin(((z - 59.85) * 2 * Math.PI) / 57);
const kurve = (id: string, name: string, y: number, p: readonly (readonly [number, number])[], extra: Partial<RailDef> = {}): RailDef => ({ ...schwung(id, name, p.map(([x, z]) => [x, z, y])), ...extra });
const OFFEN = { tags: ['offen'] } as const;

export const S_KURVEN = {
  promenade: { id: 'S-PROM', kind: 'rail', name: 'Promenadengeländer', points: Array.from({ length: 89 }, (_, i) => { const z = 18 + i; return xzy(promenade(z), z, 0.5); }) } as RailDef,
  cafe: kurve('S-CAFEG', 'Cafégeländer', 0.5, [[42.5, 23.5], [47, 30], [53, 35.2], [58.4, 40], [61.4, 46]]),
  kehre: kurve('S-KEHRE', 'Kehre', 0.5, [[67, 72], [66.6, 77.5], [62.5, 85], [55, 88.8], [47.5, 88], [42.6, 82], [37.7, 73]]),
  platz: kurve('S-PLATZG', 'Platzgeländer', 0.5, [[73.3, 31], [72.7, 37], [73.1, 43]]),
  smoothie: kurve('S-SMOOTHIE', 'Smoothiegeländer', 0.5, [[73, 79], [72.6, 84.5], [73.6, 90]], OFFEN),
  matten: kurve('S-MATTENG', 'Mattengeländer', 0.5, [[77, 98], [78.4, 91], [77.6, 84]], OFFEN),
  schatten: kurve('S-SCHATTEN', 'Palmengeländer', 0.5, [[75.9, 71], [76, 62], [76.2, 53]], OFFEN),
  shala: kurve('S-SHALAG', 'Shalageländer', 0.5, [[105, 51.8], [96, 47], [86, 44.6], [77.5, 45.8], [71.2, 50.6], [68.6, 58]], OFFEN),
  becken: kurve('S-BECKENG', 'Beckengeländer', 0.5, [[87, 74.6], [95, 75], [102.4, 73.4], [109.4, 69.8]]),
} as const;

const rails: RailDef[] = [
  ...Object.values(S_KURVEN),
  // Terrasse: First der kleinen Shala mit hochgezogenen Enden, davor und dahinter geschwungene Geländer.
  schwung('S-FIRST', 'First der kleinen Shala', [[141, 50.6, DECK + 3.1], [141, 56, DECK + 2.8], [141, 62, DECK + 2.7], [141, 68, DECK + 2.8], [141, 73.4, DECK + 3.1]]),
  kurve('S-TERRG1', 'Terrassengeländer Nord', DECK + 0.5, [[134.6, 49], [136.4, 36], [138.4, 24]]), kurve('S-TERRG2', 'Terrassengeländer Süd', DECK + 0.5, [[134.6, 75], [136.4, 87], [138.4, 97]]),
  // Strand: angeschwemmter Stamm und Auslegerboot.
  kurve('S-TREIB', 'Treibholz', 0.6, [[14, 23], [17.6, 37], [17, 53]]), kurve('S-BOOT', 'Auslegerboot', 0.7, [[17, 84], [17.4, 90], [18.4, 97], [16, 107]]),
];

const INF = Infinity;
const lang = (id: string, name: string, base: number, rail: string, minM: number): GapDef => ({ id, name, base, rule: { kind: 'grindDistance', rails: [rail], minM } });
const hoch = (id: string, name: string, base: number, x: readonly [number, number], z: readonly [number, number], minApexY: number): GapDef => ({ id, name, base, rule: { kind: 'airApexIn', within: { x, z }, minApexY } });
const F = [-0.1, 0.6] as const;

const gaps: GapDef[] = [
  lang('S-G01', 'DIE GANZE PROMENADE', 1500, 'S-PROM', 82), lang('S-G02', 'STRANDSPAZIERGANG', 400, 'S-PROM', 40),
  lang('S-G03', 'INNERE KEHRTWENDE', 500, 'S-KEHRE', 38),
  { id: 'S-G04', name: 'ALLES IM FLUSS', base: 750, rule: { kind: 'grindSequence', steps: [['S-KEHRE'], ['S-PROM']], noGroundContact: true } },
  lang('S-G05', 'NUR KURZ INS CAFÉ', 200, 'S-CAFEG', 17), lang('S-G06', 'SCHLANGE VOR DEM SMOOTHIE', 200, 'S-SMOOTHIE', 8), lang('S-G07', 'FRISCH AUS DER HÄNGEMATTE', 200, 'S-MATTENG', 10),
  lang('S-G08', 'PAUSE IM SCHATTEN', 200, 'S-SCHATTEN', 13), lang('S-G09', 'BITTE SCHUHE AUSZIEHEN', 250, 'S-SHALAG', 38), lang('S-G25', 'QUER ÜBER DEN PLATZ', 200, 'S-PLATZG', 9), lang('S-G10', 'EINMAL UMS EISBAD', 300, 'S-BECKENG', 20),
  { id: 'S-G11', name: 'VOM DECK INS EISBAD', base: 1000, rule: { kind: 'dropIn', surfaces: ['S-EIS'], minStartY: 2.5 } },
  { id: 'S-G12', name: 'EISBAD ÜBERSPRUNGEN', base: 750, rule: { kind: 'airBoxToBox', start: { x: [97.5, 108], y: F, z: [48, 74] }, land: { x: [66, 82.5], y: F, z: [48, 74] }, eitherDirection: true } },
  { id: 'S-G13', name: 'EINFACH LOSLASSEN', base: 300, rule: { kind: 'airBoxToBox', start: { x: [129.5, 150], y: [DECK - 0.1, INF], z: [18, 102] }, land: { x: [108, 127.5], y: [-0.1, 0.1] } } },
  { id: 'S-G14', name: 'VOM CAFÉDACH AUF DEN PLATZ', base: 400, rule: { kind: 'airBoxToBox', start: { x: [54, 88], y: [DECK - 0.1, DECK + 0.6], z: [3, 21.5] }, land: { x: [50, 92], y: [-0.1, 0.1], z: [23, 60] } } },
  { id: 'S-G15', name: 'AUS DER HÄNGEMATTE GEFALLEN', base: 400, rule: { kind: 'airBoxToBox', start: { x: [56, 92], y: [DECK - 0.1, DECK + 0.6], z: [114.5, 126.5] }, land: { x: [50, 96], y: [-0.1, 0.1], z: [74, 113] } } },
  hoch('S-G16', 'HEILSAME HÖHE', 300, [126, 137], [18, 102], 6.2), hoch('S-G17', 'KOPF FREI', 300, [54, 88], [14, 26], 6), hoch('S-G18', 'TIEF DURCHATMEN', 300, [56, 92], [110, 120], 6), hoch('S-G19', 'ÜBER DER BUCHT', 300, [3, 50], [0, 9], 6),
  lang('S-G20', 'FIRSTKLASSIG', 500, 'S-FIRST', 17),
  { id: 'S-G21', name: 'ATEMÜBUNG AUF DER TERRASSE', base: 500, rule: { kind: 'manualSpan', within: { x: [133, 150], y: [DECK - 0.1, DECK + 0.1] }, axis: 'z', from: { op: '<=', value: 76 }, to: { op: '>=', value: 96 }, eitherDirection: true } },
  lang('S-G22', 'TREIBHOLZ', 300, 'S-TREIB', 18), lang('S-G23', 'ALLE MANN AN BORD', 300, 'S-BOOT', 15),
  { id: 'S-G24', name: 'BARFUSS ÜBER DEN PLATZ', base: 300, rule: { kind: 'manualSpan', within: { x: [56, 80], y: [-0.1, 0.1] }, axis: 'z', from: { op: '<=', value: 50 }, to: { op: '>=', value: 66 }, eitherDirection: true } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `S-Z${String(index).padStart(2, '0')}`, levelId: 'sriThanu', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Grinde die Kehre und spring direkt auf die Promenade.', { kind: 'gapsInCombo', gapIds: ['S-G04'] }),
  goal(5, 'Spring über das ganze Eisbad.', { kind: 'gapsInCombo', gapIds: ['S-G12'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Grinde die Promenade von einem Ende zum anderen.', { kind: 'gapsInCombo', gapIds: ['S-G01'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Flieg am Café und an den Hängematten hoch aus der Rampe, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['S-G17', 'S-G18'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'sriThanu',
  name: 'Sri Thanu',
  size: { x: 150, z: 128 },
  boundaryHeight: 26,
  environment: 'sriThanu',
  spawn: { pos: xzy(66, 40, 0), facing: 'south' },
  spawnArea: { x0: 63, z0: 37, x1: 69, z1: 43 },
  primitives,
  posts: pfosten,
  rails,
  senken: [xzy(80.2, -15.4, 12.5)],
  gaps,
  letters: [
    { letter: 'S', pos: xzy(66, 62, 1.6) },
    { letter: 'K', pos: xzy(promenade(40), 40, 1.6) },
    { letter: 'A', pos: xzy(128, 60, 5) },
    { letter: 'T', pos: xzy(76, 114.5, 5) },
    { letter: 'E', pos: xzy(90, 60, 1) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const SRI_THANU = mitParkinseln(mitAnschluss(mitWelt(PARK, SRI_THANU_WEIT)));
