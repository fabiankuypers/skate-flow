/**
 * src/story/kapitel.ts: die Aufträge in Arroyo, im Freibad und in der Galleria: eine Nacht als Sandwichkurier in
 * Arroyo. Jeder Auftrag übt eine Sache, alle gehen mit der Tastatur. Orte passen zu levels/arroyo.ts. Fahrplan: npx vite-node dev/auftrag-probe.ts
 */
import { SPIELPLATZ, type Spiel as PlatzSpiel } from './spielarten/platz/daten';
import { TURM,type Spiel as TurmSpiel } from './spielarten/turm/daten';
import { UNTEN, type Spiel } from './spielarten/unten/daten';
import { OPER_AUFTRAEGE,type Aufgabe } from './spielarten/oper/partitur';
import { WEST_AUFTRAEGE,type Art } from './spielarten/daten';
import type { Button } from '../core/types';

export type Ort = readonly [x: number, y: number, z: number];
export interface Kasten { readonly x: readonly [number, number]; readonly z: readonly [number, number]; readonly y?: readonly [number, number] }
export type TrickArt = 'flip' | 'grab' | 'boneless';

export type Bedingung =
  | {readonly art:'platz';readonly spiel:PlatzSpiel;readonly dauer:number;readonly anzahl:number;readonly gold:number;readonly limit:number}
  | {readonly art:'turm';readonly spiel:TurmSpiel;readonly dauer:number;readonly anzahl:number;readonly gold:number;readonly limit:number;readonly punkte:boolean}
  | {readonly art:'unten';readonly spiel:Spiel;readonly dauer:number;readonly anzahl:number;readonly gold:number;readonly limit:number}
  | {readonly art:'oper';readonly spiel:Aufgabe;readonly dauer:number;readonly anzahl:number;readonly gold:number;readonly limit:number;readonly punkte:boolean}
  | {readonly art:'spiel';readonly spiel:Art;readonly dauer:number;readonly anzahl:number;readonly gold:number;readonly limit:number}
  | {readonly art:'lichtflip'} | {readonly art:'folgen'} | {readonly art:'band'} | {readonly art:'rampe'} | {readonly art:'pogo'}
  | {readonly art:'fruehstueck'}
  | { readonly art: 'boden'; readonly r: number }
  | { readonly art: 'ringe' }
  | { readonly art: 'fahne'; readonly deck: Kasten; readonly mast: Ort }
  /** Hinrollen. */
  | { readonly art: 'ort'; readonly r: number }
  /** Ein Gap der Karte landen. */
  | { readonly art: 'gap'; readonly gap: string }
  /** Über den Kasten springen und stehen, auf Wunsch mit einem Trick in der Luft. */
  | { readonly art: 'sprung'; readonly ueber: Kasten; readonly trick?: TrickArt }
  /** So viele Meter am Stück auf einer dieser Schienen. */
  | { readonly art: 'schiene'; readonly schienen: readonly string[]; readonly m: number; readonly licht?:boolean; readonly marken?: readonly [number, number] }
  | { readonly art: 'wand'; readonly s: number; readonly in: Kasten }
  | { readonly art: 'manual'; readonly s: number }
  /** Beides in einer gelandeten Kombo. */
  | { readonly art: 'kombo'; readonly mit: readonly ('grind' | 'manual' | 'flip' | 'grab')[] }
  /** Alle Orte der Reihe nach, bevor die Zeit um ist. */
  | { readonly art: 'touren'; readonly r: number; readonly s: number; readonly orte: readonly Ort[] };

export interface Kunde { readonly rolle: 'kunde1' | 'kunde2' | 'kunde3'; readonly ort: Ort; readonly yaw: number; /** Bekommt sein Sandwich, sobald der Auftrag geschafft ist (bei Touren: an diesem Halt). */ readonly halt?: number }
export interface Auftrag {
  readonly id: string;
  /** Ganzer Satz: Was ist zu tun? */
  readonly text: string;
  /** Wie es geht, mit diesen Tasten davor. */
  readonly tipp: string;
  readonly tasten: readonly Button[];
  readonly ist: Bedingung;
  /** Hier schwebt das Zeichen. */
  readonly ziel: Ort;
  /** Leuchtende Linie an der Stelle, um die es geht. */
  readonly linie?: readonly Ort[];
  /** Platz und Blickrichtung für den Neustart. */
  readonly start: { readonly pos: Ort; readonly dir: readonly [number, number] };
  readonly kunde?: Kunde;
  /** Einmaliger Ruf vor dem ersten Versuch oder nach sicherer Landung. */
  readonly ende?: string;
  readonly abholung?: string;
  readonly marke?: readonly Ort[];
  readonly flut?: boolean;
  readonly funk?: string;
}

const kante = (k: Kasten, y: number): Ort[] => [[k.x[0], y, k.z[0]], [k.x[1], y, k.z[0]], [k.x[1], y, k.z[1]], [k.x[0], y, k.z[1]], [k.x[0], y, k.z[0]]];
const BEET: Kasten = { x: [25, 31], z: [27, 33] };
const schiene = [[32, 0.56, 46], [44, 0.56, 46]] as const;
const absprung = (x: number, z: number): Ort[] => [[x, 0.05, z - 1.7], [x, 0.05, z + 1.7]];

export const MAST_WERK: Ort=[76,8,7];
export const MAST_GALLERIA: Ort=[65,12.55,5.98];
export const MAST_POOL: Ort=[40,9.7,2.5];
export const AUFTRAEGE: readonly Auftrag[] = [
  { id: 'K1_M01', text: 'Bring Rudi sein Sandwich.', tipp: 'Lenk mit ← und → zum schwebenden Sandwich.',
    tasten: [], ist: { art: 'ort', r: 3 }, ziel: [30, 0, 40], start: { pos: [12, 0, 50], dir: [1, 0] }, kunde: { rolle: 'kunde1', ort: [31.2, 0, 39.2], yaw: 60 } },
  { id: 'K1_M02', text: 'Spring am Strich durch das Sandwich.', tipp: 'Halte die Leertaste und lass sie am Strich los.',
    tasten: ['ollie'], ist: { art: 'sprung', ueber: { x: [30.5, 33], z: [15, 21] } }, ziel: [31.5, 0, 18], linie: absprung(27.5, 18), start: { pos: [14, 0, 18], dir: [1, 0] }, funk: 'K1_M02_RUDI_01' },
  { id: 'K1_M03', text: 'Spring zum Sandwich auf der Marktstufe.', tipp: 'Lass die Leertaste an der gelben Linie los und lande oben.',
    tasten: ['ollie'], ist: { art: 'gap', gap: 'A-G10' }, ziel: [42, 1.5, 13], linie: absprung(37.8, 13), start: { pos: [24, 0, 13], dir: [1, 0] }, ende: 'K1_M03_RUDI_01' },
  { id: 'K1_M04', text: 'Hol beide Zutaten an der Wand.', tipp: 'Halte gleich V, um an der Wand zu fahren.',
    tasten: ['grind'], ist: { art: 'wand', s: 0.35, in: { x: [42, 63], z: [11, 14.5] } }, ziel: [46.4, 2.8, 12.55], linie: [[44, 2.7, 12.08], [48, 2.7, 12.08]], start: { pos: [43.5, 1.5, 12.8], dir: [1, -0.08] } },
  { id: 'K1_M05', text: 'Fahr im Manual durch alle drei Zutaten.', tipp: 'Tipp schnell ↑ und dann ↓. Dann rollst du nur noch auf zwei Rädern.',
    tasten: [], ist: { art: 'manual', s: 1 }, ziel: [16, 0, 70], start: { pos: [16, 0, 90], dir: [0, -1] } },
  { id: 'K1_M06', text: 'Lande einen Flip durch das Sandwich.', tipp: 'Spring am Strich ab und drück in der Luft ← und C zusammen.',
    tasten: ['ollie', 'flip'], ist: { art: 'sprung', ueber: { x: [22, 40], z: [36, 43] }, trick: 'flip' }, ziel: [30, 0, 39], linie: absprung(25, 39), start: { pos: [12, 0, 39], dir: [1, 0] }, funk: 'K1_M06_SUB_01' },
  { id: 'K1_M07', text: 'Spring mit einem Flip über das Beet.', tipp: 'Spring kurz vorm Beet ab und drück gleich ← und C.',
    tasten: ['ollie', 'flip'], ist: { art: 'sprung', ueber: BEET, trick: 'flip' }, ziel: [28, 0.5, 30], linie: kante(BEET, 0.56), marke: absprung(32, 30), start: { pos: [45, 0, 29.5], dir: [-1, 0] } },
  { id: 'K1_M08', text: 'Grinde durch die ersten beiden Zutaten.', tipp: 'Spring am Strich ab und halte in der Luft V.',
    tasten: ['ollie', 'grind'], ist: { art: 'schiene', schienen: ['A-FL1'], m: 2 }, ziel: [38, 0.5, 46], linie: schiene, marke: absprung(29.8, 46), start: { pos: [17, 0, 46], dir: [1, 0] } },
  { id: 'K1_M09', text: 'Grinde die ganze Schiene entlang.', tipp: 'Folge den Ringen. Spring am Strich ab und halte V.',
    tasten: ['ollie', 'grind'], ist: { art: 'schiene', schienen: ['A-FL1'], m: 8, marken: [34, 42] }, ziel: [48, 0, 46], start: { pos: [40, 0, 88], dir: [-1, 0] }, ende: 'K1_M09_SUB_01' },
  { id: 'K1_M10', text: 'Bring die Sandwiches vor Ablauf der Zeit zum Tor.', tipp: 'Folge den Ringen. Jede Zutat schenkt dir eine Sekunde.',
    tasten: [], ist: { art: 'ort', r: 3.5 }, ziel: [108, 0, 46], start: { pos: [12, 0, 38], dir: [1, 0] }, funk: 'K1_M10_MIKA_01' },
  { id: 'K2_M01', text: 'Fahr um das Becken und roll ins tiefe Ende.', tipp: 'Folge den Ringen und roll ohne Sprung über den Rand.', tasten: [], ist: { art: 'boden', r: 4 }, ziel: [40,-3,26], start: { pos: [52, 0, 11], dir: [-1, 0] } },
  { id: 'K2_M02', text: 'Verbinde am Becken einen Grind mit einem Manual.', tipp: 'Spring am Strich ab und halte V. Lass V am Ende los und tipp in der Luft ↑ und dann ↓.', tasten: ['ollie','grind'], ist: {art:'schiene', schienen:['N-SÜD'],m:3}, ziel:[47,0,42],start: { pos: [12, 0, 18], dir: [0, 1] }, ende:'K2_M02_WANDA_01' },
  SPIELPLATZ[0]!,
  { id: 'K2_M03', text: 'Bleib über dem Wasser und fahr durch alle Ringe.', tipp: 'Fahr am trockenen Rand entlang durch die Ringe.', tasten: [], ist:{art:'ringe'}, ziel:[60,0,23],start: { pos: [28, 0, 43], dir: [1, 0] }, flut:true },
  SPIELPLATZ[1]!,
  { id: 'K2_M04', text: 'Lass dich mit dem Schwamm auf den Turm schleudern.', tipp: 'Folge den Ringen in die Turmfontäne. Sie wirft dich hoch.', tasten: [], ist:{art:'fahne',mast:MAST_POOL,deck:{x:[38,43],y:[9.6,10],z:[2,8]}},ziel:[40,9.7,5],start: { pos: [12, 0, 12], dir: [0, 1] } },
  { id: 'K3_M01',text: 'Folge dem Licht und lande drei Flips.', tipp: 'Folge den Ringen. Spring am Strich ab und drück ← und C zusammen.',tasten:['ollie','flip'],ist:{art:'lichtflip'},ziel:[76,0,76],start:{pos:[71.8,0,95],dir:[0,-1]} },
  { id: 'K3_M02',text: 'Folge dem Licht durch die Ringe und spring an jedem gelben Strich.', tipp: 'Halte die Leertaste und lass sie am Strich los.',tasten:['ollie'],ist:{art:'folgen'},ziel:[15,0,37],start:{pos:[64,0,80],dir:[-1,-1]},funk:'K3_M02_WANDA_01' },
  SPIELPLATZ[2]!,
  { id: 'K3_M03',text: 'Folge dem Licht und grinde beide Schienen.', tipp: 'Folge den Ringen. Spring am Strich ab und halte V.',tasten:['ollie','grind'],ist:{art:'schiene',schienen:['G-N2','G-N1'],m:3,licht:true},ziel:[23,0,24],start: { pos: [113, 0, 46], dir: [0, -1] } },
  SPIELPLATZ[3]!,
  { id: 'K3_M04',text: 'Flieg mit dem Schwamm hoch zum Plakat.', tipp: 'Spring an jedem Strich. Am Ende wirft dich das Katapult hoch.',tasten:['ollie'],ist:{art:'fahne',mast:MAST_GALLERIA,deck:{x:[61,67],y:[8.9,9.3],z:[9,14]}},ziel:[64,9,11],start: { pos: [94, 0, 29], dir: [0, 1] } },
  { id: 'K3_M05',abholung:'K3_M05_SUB_01',text: 'Hol zwei Brötchen und bring sie zu Mika am Kiosk.', tipp: 'Folge den Ringen zur Bäckerei und weiter zum Kiosk.',tasten:[],ist:{art:'fruehstueck'},ziel:[12,0,76],start: { pos: [12, 0, 94], dir: [1, 0] } },
  { id:'K4_M01', text: 'Fahr im Manual übers Band und schaff die Hallenrunde.', tipp: 'Tipp auf jedem Band schnell ↑ und dann ↓. Spring am Strich wieder ab.',tasten:[],ist:{art:'band'},ziel:[66,0,60],start:{pos:[10,0,60],dir:[1,0]},ende:'K4_M01_WANDA_01' },
  { id:'K4_M02', text: 'Grinde erst hinter der rechten, dann hinter der linken Rampe.', tipp: 'Folge den Ringen. Spring am Strich ab und halte V.',tasten:['ollie','grind'],ist:{art:'rampe'},ziel:[119,0.56,49],start:{pos:[42,0,67],dir:[1,0]} },
  SPIELPLATZ[4]!,
  { id:'K4_M03', text: 'Lande auf der Hallenrunde sechs Flips.', tipp: 'Spring am Strich ab und drück in der Luft ← und C zusammen.',tasten:['ollie','flip'],ist:{art:'ringe'},ziel:[121,0,49],start:{pos:[33,0,60],dir:[1,0]} },
  SPIELPLATZ[5]!,
  { id:'K4_M04', text: 'Flieg mit dem Schwamm auf den Hallenkran.', tipp: 'Grinde beide Schienen mit V. Dann wirft dich das Katapult hoch.',tasten:['ollie','grind'],ist:{art:'fahne',mast:MAST_WERK,deck:{x:[73,79],z:[6,14],y:[7.95,8.2]}},ziel:[76,8,10],start: { pos: [12, 0, 60], dir: [1, 0] } },
  { id:'K4_M05', text:'Fahr für Rudi ins tiefe Becken. Diesmal gehört die Fahrt dir.',tipp:'Roll gerade über den Rand, ohne abzuspringen.',tasten:[],ist:{art:'boden',r:4},ziel:[40,-3,26],start:{pos:[40,0,51],dir:[0,-1]},ende:'K4_M05_RUDI_01' },
  ...WEST_AUFTRAEGE,
  ...OPER_AUFTRAEGE,...UNTEN,...TURM,
];
export const TOUR_KUNDEN: readonly Kunde[] = [];
