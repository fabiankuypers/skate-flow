/**
 * src/levels/arroyo.ts: „Arroyo“, ein erfundenes Viertel in L.A. an einem Betonfluss.
 *
 * Ebenen: Flussbett und Park 0 m, Vordächer und Brücke 3 m, Dächer und Leitungen 6 m.
 * Rundlauf: im Westpark losfahren, über N (Marktterrassen, z=18) oder S (Kabelaufzug, z=82) aufs
 * Ostdach, dort in der Kurve wählen: G (Galerie, z=42), P (Flussteiler, z=50) oder D (Doppeldraht,
 * z=58) zurück, im Westpark wieder in N oder S einbiegen. Die Spuren z=18/42/50/58/82 und die
 * Kurvenbögen (Radien 12, 16, 20) bleiben frei. Wer etwas verfehlt, landet auf der Ebene darunter
 * und kommt über Seitenrampen wieder hoch.
 */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { mitWelt } from './weit/basis';
import { ARROYO_WEIT } from './weit/arroyo';
import { postPrims, posts } from './posten';
import { xzy } from '../core/math';
import type { Vec3 } from '../core/types';
import type { GoalCondition, GoalDef } from '../data/goals';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });

/** Punkte eines Bogens, Grad wie im Level: 0 = Osten, 90 = Süden. */
const arc = (cx: number, cz: number, r: number, from: number, to: number, y: number): Vec3[] => {
  const n = Math.ceil(Math.abs(to - from) / 8);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return xzy(cx + Math.cos(a) * r, cz + Math.sin(a) * r, y);
  });
};

const STEPS = [42, 62, 82, 102] as const;

const pfosten = posts('A', 'hydrant', 0.82, [[30, 0, 54], [18, 0, 84], [16.5, 0, 16.5], [42, 0, 85.5], [99, 3, 57], [91.5, 3, 78]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'A-PARK', rect: { x0: 0, z0: 0, x1: 30, z1: 100 }, y: 0, material: 'plazaTile' },
  { kind: 'ground', id: 'A-MARKT', rect: { x0: 30, z0: 0, x1: 62, z1: 36 }, y: 0, material: 'asphalt' },
  { kind: 'ground', id: 'A-FLUSS', rect: { x0: 30, z0: 36, x1: 62, z1: 62 }, y: 0, material: 'concrete' },
  { kind: 'ground', id: 'A-HOF', rect: { x0: 30, z0: 62, x1: 62, z1: 100 }, y: 0, material: 'asphalt' },
  { kind: 'ground', id: 'A-KANAL', rect: { x0: 62, z0: 24, x1: 114, z1: 76 }, y: 0, material: 'concrete' },

  // --- N: Marktterrassen -------------------------------------------------------------------------
  solid('A-T1', 42, 12, 62, 24, 1.5, { material: 'plazaTile' }),
  solid('A-T2', 62, 0, 82, 24, 3, { material: 'plazaTile' }),
  solid('A-T3', 82, 0, 102, 24, 4.5, { material: 'plazaTile' }),
  ...STEPS.map((x, i): Primitive => ({ kind: 'bank', id: `A-NB${i + 1}`, rect: { x0: x - 6, z0: 21, x1: x, z1: 24 }, yHigh: 1.5 * (i + 1), yLow: 1.5 * i, downhill: 'west', material: 'slopeConcrete' })),
  { kind: 'building', id: 'A-LOMA', rect: { x0: 42, z0: 0, x1: 62, z1: 12 }, height: 9.5, style: 'block', material: 'brick' },
  { kind: 'building', id: 'A-FOTO', rect: { x0: 68, z0: 0, x1: 87, z1: 12 }, height: 13, style: 'block', material: 'concrete' },
  { kind: 'quarterPipe', id: 'A-QGASSE', facing: 'south', footLine: 8, copingLine: 5, span: [62, 68], baseY: 3, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QGASSE-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QMARKT', facing: 'south', footLine: 12, copingLine: 8.5, span: [88, 101], baseY: 4.5, copingHeight: 3.5, radius: 3.5, deckDepth: 3, copingRailId: 'A-QMARKT-C', material: 'slopeConcrete' },

  // --- Ostdach (6 m) -----------------------------------------------------------------------------
  solid('A-D1', 102, 0, 111.5, 24, 6, { material: 'roofTar' }),
  solid('A-D2', 111.5, 0, 150, 46, 6, { material: 'roofTar' }),
  solid('A-D3', 113.5, 46, 150, 55, 6, { material: 'roofTar' }),
  // Dachnasen: verkürzen den Absprung, damit er auch mit wenig Tempo aus der Kurve reicht.
  { kind: 'box', id: 'A-NASEG', rect: { x0: 109, z0: 38.5, x1: 111.5, z1: 45.5 }, y0: 5.5, height: 0.5, material: 'roofTar' },
  { kind: 'box', id: 'A-NASEP', rect: { x0: 111, z0: 46.5, x1: 113.5, z1: 54 }, y0: 5.5, height: 0.5, material: 'roofTar' },
  solid('A-D4', 119.5, 55, 150, 62, 6, { material: 'roofTar' }),
  solid('A-D5', 111.5, 62, 150, 76, 6, { material: 'roofTar' }),
  solid('A-D6', 102, 76, 150, 100, 6, { material: 'roofTar' }),
  { kind: 'quarterPipe', id: 'A-QDN', facing: 'south', footLine: 10, copingLine: 7, span: [104, 134], baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDN-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'A-QDNO', centre: { x: 134, z: 18 }, copingR: 11, fromDeg: -90, toDeg: 0, baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDNO-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QDO1', facing: 'west', footLine: 142, copingLine: 145, span: [18, 28], baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDO1-C', material: 'slopeConcrete' },
  { kind: 'building', id: 'A-CASA', rect: { x0: 145, z0: 28, x1: 150, z1: 72 }, y0: 6, height: 9, style: 'block', material: 'concrete' },
  { kind: 'quarterPipe', id: 'A-QDO2', facing: 'west', footLine: 142, copingLine: 145, span: [72, 82], baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDO2-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'A-QDSO', centre: { x: 134, z: 82 }, copingR: 11, fromDeg: 0, toDeg: 90, baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDSO-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QDS', facing: 'north', footLine: 90, copingLine: 93, span: [118, 134], baseY: 6, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QDS-C', material: 'slopeConcrete' },
  { kind: 'box', id: 'A-LICHTN', rect: { x0: 119, z0: 27, x1: 125, z1: 33 }, y0: 6, height: 0.55, grindable: true, material: 'concrete' },
  { kind: 'box', id: 'A-LICHTS', rect: { x0: 119, z0: 67, x1: 125, z1: 73 }, y0: 6, height: 0.55, grindable: true, material: 'concrete' },

  // --- Mitte: Brücke, Galerie, Vordächer (3 m), Kanal ------------------------------------------------
  solid('A-BRUECKE', 84, 24, 104, 42, 3, { material: 'asphalt' }),
  solid('A-GALERIE', 62, 24, 77, 42, 3, { material: 'brick' }),
  { kind: 'quarterPipe', id: 'A-QNISCHE', facing: 'south', footLine: 30, copingLine: 27, span: [77, 84], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QNISCHE-C', material: 'slopeConcrete' },
  solid('A-VORDACHO', 84, 50, 106, 55, 3, { material: 'roofTar' }),
  solid('A-VORDACHD', 84, 55, 112, 62, 3, { material: 'roofTar' }),
  solid('A-RAMPED', 112, 55, 119.5, 62, 3),
  { kind: 'bank', id: 'A-DRAHTRAMPE', rect: { x0: 112, z0: 55, x1: 119.5, z1: 62 }, yHigh: 6, yLow: 3, downhill: 'west', material: 'slopeConcrete' },
  solid('A-TERRASSE', 84, 62, 111.5, 76, 3, { material: 'brick' }),
  { kind: 'bank', id: 'A-TERRAMPE', rect: { x0: 103.5, z0: 71, x1: 111.5, z1: 76 }, yHigh: 6, yLow: 3, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'box', id: 'A-PODEST', rect: { x0: 89, z0: 66.5, x1: 100, z1: 69.5 }, y0: 3, height: 0.4, grindable: true, material: 'concrete' },
  { kind: 'quarterPipe', id: 'A-QFLUSS', facing: 'west', footLine: 105.5, copingLine: 109, span: [25, 37], copingHeight: 3.5, radius: 3.5, deckDepth: 2.5, copingRailId: 'A-QFLUSS-C', material: 'slopeConcrete' },
  { kind: 'spine', id: 'A-SPINE', axis: 'z', centre: 57, span: [46, 54], copingHeight: 3, radius: 3, gapWidth: 2, copingRailIds: ['A-SPINE-W', 'A-SPINE-O'], material: 'slopeConcrete' },
  solid('A-VORDACHW', 55, 55, 76, 61, 3, { material: 'roofTar' }),
  solid('A-STEG', 62, 61, 76, 76, 3, { material: 'woodPanel' }),
  { kind: 'quarterPipe', id: 'A-QGASSES', facing: 'north', footLine: 71, copingLine: 74, span: [76, 84], copingHeight: 3, radius: 3, deckDepth: 2, copingRailId: 'A-QGASSES-C', material: 'slopeConcrete' },
  { kind: 'box', id: 'A-PADN', rect: { x0: 44, z0: 30, x1: 54, z1: 33 }, y0: 0, height: 0.25, grindable: true, material: 'concrete' },

  // --- S: Kabelaufzug ----------------------------------------------------------------------------
  solid('A-LADEN', 62, 76, 102, 88, 3, { material: 'roofTar' }),
  solid('A-LADENS', 62, 88, 90, 100, 3, { material: 'roofTar' }),
  { kind: 'bank', id: 'A-SB1', rect: { x0: 52, z0: 85, x1: 62, z1: 88 }, yHigh: 3, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'A-SB2', rect: { x0: 92, z0: 85, x1: 102, z1: 88 }, yHigh: 6, yLow: 3, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'building', id: 'A-SURCO', rect: { x0: 90, z0: 88, x1: 117, z1: 100 }, height: 12.5, style: 'block', material: 'brick' },
  { kind: 'quarterPipe', id: 'A-QSUED2', facing: 'north', footLine: 92.5, copingLine: 96, span: [63, 89], baseY: 3, copingHeight: 3.5, radius: 3.5, deckDepth: 3, copingRailId: 'A-QSUED2-C', material: 'slopeConcrete' },
  { kind: 'pyramid', id: 'A-HOFPYR', rect: { x0: 41, z0: 67.5, x1: 46, z1: 70.5 }, height: 1.2, rampRunM: 3.5, material: 'slopeConcrete' },

  // --- Westpark ----------------------------------------------------------------------------------
  { kind: 'quarterPipe', id: 'A-QWN', facing: 'south', footLine: 7, copingLine: 4, span: [15, 40], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWN-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'A-QWNW', centre: { x: 15, z: 15 }, copingR: 11, fromDeg: 180, toDeg: 270, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWNW-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QWW1', facing: 'east', footLine: 7, copingLine: 4, span: [15, 38], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWW1-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QPUMPE', facing: 'east', footLine: 8, copingLine: 3.5, span: [40, 60], copingHeight: 4.5, radius: 4.5, deckDepth: 2.5, copingRailId: 'A-QPUMPE-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QWW2', facing: 'east', footLine: 7, copingLine: 4, span: [62, 85], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWW2-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'A-QWSW', centre: { x: 15, z: 85 }, copingR: 11, fromDeg: 90, toDeg: 180, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWSW-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QWS', facing: 'north', footLine: 93, copingLine: 96, span: [15, 36], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'A-QWS-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'A-QSUED1', facing: 'north', footLine: 92, copingLine: 96, span: [38, 61], copingHeight: 4, radius: 4, deckDepth: 3, copingRailId: 'A-QSUED1-C', material: 'slopeConcrete' },
  { kind: 'box', id: 'A-BEETN', rect: { x0: 25, z0: 27, x1: 31, z1: 33 }, y0: 0, height: 0.5, grindable: true, material: 'concrete' },
  { kind: 'box', id: 'A-BEETS', rect: { x0: 25, z0: 67, x1: 31, z1: 73 }, y0: 0, height: 0.5, grindable: true, material: 'concrete' },

  // Leitungen ohne Stützen im Weg.
  { kind: 'railPipe', id: 'A-W1P', railId: 'A-W1', style: 'flatbar', posts: false },
  { kind: 'railPipe', id: 'A-W2P', railId: 'A-W2', style: 'flatbar', posts: false },
];

const rails: RailDef[] = [
  { id: 'A-BR1', kind: 'ledge', points: [xzy(104, 42, 3), xzy(84, 42, 3)], name: 'Brückenkante' },
  { id: 'A-BR2', kind: 'ledge', points: [xzy(77, 42, 3), xzy(62, 42, 3)], name: 'Galeriekante' },
  { id: 'A-VD', kind: 'ledge', points: [xzy(106, 50, 3), xzy(84, 50, 3)], name: 'Vordachkante' },
  { id: 'A-W1', kind: 'rail', points: [xzy(120.5, 58, 6.45), xzy(119, 58, 6.45), xzy(117, 58, 6), xzy(103, 58, 6)], name: 'Erster Draht' },
  { id: 'A-W2', kind: 'rail', points: [xzy(95, 58, 6), xzy(81, 58, 6)], name: 'Zweiter Draht' },
  // Eine Handbreit neben der Spur: Wer die Rail verpasst, rollt an ihr vorbei zur Schräge und nicht gegen die Hauswand.
  { id: 'A-S1', kind: 'rail', points: [xzy(40, 81.85, 0.5), xzy(46, 81.85, 0.5), xzy(54, 81.85, 1.5), xzy(59, 81.85, 1.5)], name: 'Kabelaufzug unten' },
  { id: 'A-S2', kind: 'rail', points: [xzy(80, 82, 3.5), xzy(86, 82, 3.5), xzy(94, 82, 4.5), xzy(99, 82, 4.5)], name: 'Kabelaufzug oben' },
  // Die zweite Stufe hat das lange Geländer nah an der Spur, die anderen das kurze am Rand.
  ...STEPS.map((x, i): RailDef => {
    const z = i === 1 ? 16 : 14, top = i === 1 ? 5.5 : 2;
    return {
      id: `A-H${i + 1}`, kind: 'rail', name: 'Treppengeländer',
      points: [xzy(x + top, z, 1.5 * (i + 1) + 0.6), xzy(x, z, 1.5 * (i + 1) + 0.6), xzy(x - 5, z, 1.5 * i + 0.6), xzy(x - 6.5, z, 1.5 * i + 0.6)],
    };
  }),
  // Seitenweg an der dritten Stufe: schräg über die Galerie, dann über die Nische auf die Brücke.
  { id: 'A-SCHRAEG', kind: 'rail', points: [xzy(68, 20.2, 3.5), xzy(76, 26.5, 3.5)], name: 'Schräges Geländer' },
  { id: 'A-T1E', kind: 'ledge', points: [xzy(42, 24, 1.5), xzy(56, 24, 1.5)], name: 'Terrassenkante' },
  { id: 'A-T3E', kind: 'ledge', points: [xzy(82, 24, 4.5), xzy(96, 24, 4.5)], name: 'Hohe Terrassenkante' },
  { id: 'A-DKN', kind: 'ledge', points: [xzy(111.5, 24, 6), xzy(111.5, 38, 6)], name: 'Dachkante' },
  { id: 'A-DKS', kind: 'ledge', points: [xzy(111.5, 62, 6), xzy(111.5, 71, 6)], name: 'Dachkante' },
  { id: 'A-LK', kind: 'ledge', points: [xzy(62, 88, 3), xzy(62, 62, 3)], name: 'Ladenkante' },
  { id: 'A-VWK', kind: 'ledge', points: [xzy(76, 55, 3), xzy(55, 55, 3)], name: 'Kante am Rücken' },
  { id: 'A-FL1', kind: 'rail', points: [xzy(44, 46, 0.5), xzy(32, 46, 0.5)], name: 'Flussgeländer' },
  { id: 'A-FL2', kind: 'rail', points: [xzy(44, 54, 0.5), xzy(32, 54, 0.5)], name: 'Flussgeländer' },
  { id: 'A-HR1', kind: 'rail', points: [xzy(34, 64, 0.5), xzy(34, 75, 0.5)], name: 'Hofgeländer' },
  { id: 'A-HR2', kind: 'rail', points: [xzy(52, 64, 0.5), xzy(52, 69, 0.5), xzy(53, 75, 0.9)], name: 'Hofgeländer' },
  { id: 'A-BOGEN1', kind: 'rail', points: arc(28, 30, 9, 100, 260, 0.5), name: 'Marktbogen' },
  { id: 'A-BOGEN2', kind: 'rail', points: arc(28, 70, 9, 100, 260, 0.5), name: 'Hofbogen' },
  { id: 'A-BOGEN3', kind: 'rail', tags: ['offen'], points: arc(122, 30, 9, -80, 80, 6.5), name: 'Dachbogen Nord' },
  { id: 'A-BOGEN4', kind: 'rail', tags: ['offen'], points: arc(122, 70, 9, -80, 80, 6.5), name: 'Dachbogen Süd' },
  // Ostdach: zwischen den Kurvenspuren je ein geteiltes und ein langes Bogengeländer. Die geteilten laufen
  // gerade aus und trennen dabei die drei Rückwege (Galerie | Flussteiler | Drähte) schon lange vor der Dachkante.
  // Der erste Teil dreht am Ende enger ein, der zweite beginnt gerade in genau dieser Richtung:
  // Kurzer und voller Ollie kommen beide an, ohne zu lenken.
  { id: 'A-KN1', kind: 'rail', tags: ['offen'], points: [...arc(122, 32, 14, -42, -8, 6.5), ...arc(128.93, 31.03, 7, 2, 53, 6.5), xzy(131.14, 38.12, 6.5)], name: 'Dachkurve Nord, erster Teil' },
  { id: 'A-KN2', kind: 'rail', tags: ['offen'], points: [xzy(127.14, 41.12, 6.5), ...arc(119.3, 42, 4, 53, 90, 6.5), xzy(113.8, 46, 6.5)], name: 'Dachkurve Nord, zweiter Teil' },
  { id: 'A-KN3', kind: 'rail', points: arc(122, 36, 18, -38, 26, 6.7), name: 'Lange Dachkurve Nord' },
  { id: 'A-KS1', kind: 'rail', tags: ['offen'], points: [...arc(122, 68, 14, 42, 8, 6.5), ...arc(128.93, 68.97, 7, -2, -53, 6.5), xzy(131.14, 61.88, 6.5)], name: 'Dachkurve Süd, erster Teil' },
  { id: 'A-KS2', kind: 'rail', tags: ['offen'], points: [xzy(127.14, 58.88, 6.5), ...arc(119.3, 58, 4, -53, -90, 6.5), xzy(113.8, 54, 6.5)], name: 'Dachkurve Süd, zweiter Teil' },
  { id: 'A-KS3', kind: 'rail', points: arc(122, 64, 18, 38, -26, 6.7), name: 'Lange Dachkurve Süd' },
  { id: 'A-TORG', kind: 'rail', points: [xzy(119, 39.5, 6.5), xzy(112, 39.5, 6.5)], name: 'Geländer zur Galerie' },
  { id: 'A-TORD', kind: 'rail', points: [xzy(127, 60.5, 6.5), xzy(120, 60.5, 6.5)], name: 'Geländer zu den Drähten' },
  { id: 'A-SPINE-W', kind: 'coping', points: [xzy(56, 46, 3), xzy(56, 54, 3)], tags: ['transfer'], transferPlane: { axis: 'x', at: 57 } },
  { id: 'A-SPINE-O', kind: 'coping', points: [xzy(58, 46, 3), xzy(58, 54, 3)], tags: ['transfer'], transferPlane: { axis: 'x', at: 57 } },
];

const INF = Infinity;
const span = (id: string, name: string, base: number, rail: string, from: number, to: number): GapDef =>
  ({ id, name, base, rule: { kind: 'grindSpan', rails: [rail], axis: 'x', from: { op: from > to ? '>=' : '<=', value: from }, to: { op: from > to ? '<=' : '>=', value: to }, eitherDirection: true } });
const step = (i: number, name: string): GapDef => ({
  id: `A-G1${i}`, name, base: 100 + 50 * i,
  rule: { kind: 'airBoxToBox', start: { x: [STEPS[i]! - 9, STEPS[i]!], y: [1.5 * i - 0.1, 1.5 * i + 0.1], z: [12, 21] }, land: { x: [STEPS[i]!, STEPS[i]! + 18], y: [1.5 * i + 1.4, 1.5 * i + 1.6], z: [12, 24] } },
});
const corner = (id: string, name: string, surface: string, x: number, z: number): GapDef =>
  ({ id, name, base: 500, rule: { kind: 'surfaceAzimuth', surface, centre: { x, z }, minDeltaDeg: 25 } });

const gaps: GapDef[] = [
  { id: 'A-G01', name: 'BRÜCKENWECHSEL', base: 500, rule: { kind: 'grindSequence', steps: [['A-BR1'], ['A-BR2']], noGroundContact: true } },
  { id: 'A-G02', name: 'DOPPELDRAHT', base: 750, rule: { kind: 'grindSequence', steps: [['A-W1'], ['A-W2']], noGroundContact: true } },
  { id: 'A-G03', name: 'KABELAUFZUG', base: 750, rule: { kind: 'grindSequence', steps: [['A-S1'], ['A-S2']], noGroundContact: false } },
  { id: 'A-G04', name: 'ÜBER DEN FLUSSTEILER', base: 500, rule: { kind: 'transferOn', rails: ['A-SPINE-W', 'A-SPINE-O'] } },
  span('A-G05', 'GANZE BRÜCKE', 250, 'A-BR1', 101, 87),
  span('A-G06', 'GANZE GALERIE', 250, 'A-BR2', 75, 64.5),
  span('A-G07', 'GANZES VORDACH', 250, 'A-VD', 102, 87),
  span('A-G08', 'ERSTER DRAHT', 200, 'A-W1', 111, 105),
  span('A-G09', 'ZWEITER DRAHT', 200, 'A-W2', 93, 83.5),
  step(0, 'MARKTSTUFE'), step(1, 'BÄCKERSTUFE'), step(2, 'FOTOSTUFE'), step(3, 'DACHSTUFE'),
  { id: 'A-G15', name: 'VOM DACH INS FLUSSBETT', base: 1000, rule: { kind: 'airBoxToBox', start: { y: [5.8, INF] }, land: { y: [-1, 0.3] } } },
  { id: 'A-G16', name: 'VORDACH INS BETONBETT', base: 250, rule: { kind: 'airBoxToBox', start: { y: [2.9, 3.6], x: [52, 90], z: [38, 62] }, land: { y: [-1, 0.3] } } },
  { id: 'A-G17', name: 'DACHKANTE ACID DROP', base: 1000, rule: { kind: 'dropIn', surfaces: ['A-QFLUSS'], minStartY: 5.5 } },
  { id: 'A-G18', name: 'NISCHENHIMMEL', base: 300, rule: { kind: 'airApexIn', within: { x: [77, 84], z: [24, 31] }, minApexY: 7 } },
  { id: 'A-G19', name: 'GASSENHIMMEL', base: 300, rule: { kind: 'airApexIn', within: { x: [76, 84], z: [70, 77] }, minApexY: 7 } },
  { id: 'A-G20', name: 'ÜBER DER FLUSSMAUER', base: 400, rule: { kind: 'airApexIn', within: { x: [105, 112], z: [24, 38] }, minApexY: 7.5 } },
  { id: 'A-G21', name: 'ÜBER DEM PUMPENHAUS', base: 750, rule: { kind: 'airApexIn', within: { x: [0, 8], z: [40, 60] }, minApexY: 8 } },
  corner('A-G22', 'NORDWESTKURVE', 'A-QWNW', 15, 15), corner('A-G23', 'SÜDWESTKURVE', 'A-QWSW', 15, 85),
  corner('A-G24', 'DACHKURVE NORD', 'A-QDNO', 134, 18), corner('A-G25', 'DACHKURVE SÜD', 'A-QDSO', 134, 82),
  { id: 'A-G26', name: 'MARKTBOGEN', base: 300, rule: { kind: 'grindDistance', rails: ['A-BOGEN1'], minM: 18 } },
  { id: 'A-G27', name: 'HOFBOGEN', base: 300, rule: { kind: 'grindDistance', rails: ['A-BOGEN2'], minM: 18 } },
  { id: 'A-G28', name: 'DACHBOGEN NORD', base: 300, rule: { kind: 'grindDistance', rails: ['A-BOGEN3'], minM: 18 } },
  { id: 'A-G29', name: 'DACHBOGEN SÜD', base: 300, rule: { kind: 'grindDistance', rails: ['A-BOGEN4'], minM: 18 } },
  { id: 'A-G33', name: 'DACHSPRUNG NORD', base: 500, rule: { kind: 'grindSequence', steps: [['A-KN1'], ['A-KN2']], noGroundContact: true } },
  { id: 'A-G34', name: 'DACHSPRUNG SÜD', base: 500, rule: { kind: 'grindSequence', steps: [['A-KS1'], ['A-KS2']], noGroundContact: true } },
  { id: 'A-G35', name: 'LANGE DACHKURVE', base: 400, rule: { kind: 'grindDistance', rails: ['A-KN3', 'A-KS3'], minM: 17 } },
  { id: 'A-G36', name: 'ÜBER DIE NISCHE', base: 500, rule: { kind: 'airBoxToBox', start: { x: [70, 77.5], y: [2.9, 3.7], z: [20, 32] }, land: { x: [84, 104], y: [2.9, 3.1], z: [24, 42] } } },
  { id: 'A-G30', name: 'DACHMANUAL', base: 500, rule: { kind: 'manualSpan', within: { x: [111, 150], y: [5.9, 6.2] }, axis: 'z', from: { op: '<=', value: 22 }, to: { op: '>=', value: 38 }, eitherDirection: true } },
  { id: 'A-G31', name: 'DACHMANUAL SÜD', base: 500, rule: { kind: 'manualSpan', within: { x: [111, 150], y: [5.9, 6.2] }, axis: 'z', from: { op: '<=', value: 62 }, to: { op: '>=', value: 78 }, eitherDirection: true } },
  { id: 'A-G32', name: 'PARKMANUAL', base: 500, rule: { kind: 'manualSpan', within: { x: [6, 30], y: [-0.1, 0.1] }, axis: 'z', from: { op: '<=', value: 22 }, to: { op: '>=', value: 38 }, eitherDirection: true } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `A-Z${String(index).padStart(2, '0')}`, levelId: 'arroyo', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Flieg über den Flussteiler.', { kind: 'gapsInCombo', gapIds: ['A-G04'] }),
  goal(5, 'Grinde beide Drähte in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['A-G02'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Spring vom Dach bis ins Flussbett.', { kind: 'gapsInCombo', gapIds: ['A-G15'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Fahr alle vier Marktstufen und die ganze Brücke in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['A-G10', 'A-G11', 'A-G12', 'A-G13', 'A-G05'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'arroyo',
  name: 'Arroyo',
  size: { x: 150, z: 100 },
  boundaryHeight: 26,
  environment: 'arroyo',
  spawn: { pos: xzy(27, 18, 0), facing: 'east' },
  spawnArea: { x0: 24, z0: 14, x1: 30, z1: 22 },
  primitives,
  posts: pfosten,
  rails,
  senken: [xzy(30.4, 17.8, 0), xzy(28.6, 42, 0), xzy(126, 42, 6), xzy(126, 58, 6),
    xzy(-29, 80, 10), xzy(160.5, -29.7, 30), xzy(57.2, -20.7, 16), xzy(57.2, -25, 16), xzy(65.8, -24.8, 16), xzy(172, 29, 24), xzy(10, -25, 16)],
  gaps,
  // S liegt auf dem Weg nach oben im Norden, K im Süden, A über dem Flussteiler, E zwischen den Drähten; T verlangt einen hohen Sprung.
  letters: [
    { letter: 'S', pos: xzy(60, 18, 4) },
    { letter: 'K', pos: xzy(77.5, 82, 5) },
    { letter: 'A', pos: xzy(57, 50, 5.6) },
    { letter: 'T', pos: xzy(4.2, 50, 7.4) },
    { letter: 'E', pos: xzy(99.5, 58, 8.7) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const ARROYO = mitParkinseln(mitAnschluss(mitWelt(PARK, ARROYO_WEIT)));
