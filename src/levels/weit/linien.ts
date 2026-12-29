/**
 * src/levels/weit/linien.ts: Verbindungsstücke der alten Karten. Sie schließen die vorhandenen Geländer zu Rundwegen, die man in einer
 * einzigen Kombo fahren kann, und lassen an jedem Ende eine Wahl. Alle Lücken sind Sprünge von 4 bis 9 m (Tag offen: kein Rohr).
 * Jedes Stück ist ein Gegenstand des Ortes (kleid, gebaut in look/linienkleid.ts) und hält Abstand zu den festen Fahrlinien.
 * Punkte: [x, z, y]. Kanten auf 0,14 m sind flach genug, um einfach darüberzurollen.
 */
import type { RailDef } from '../types';
import { schwung } from './basis';

type P = readonly [number, number, number];
const stueck = (kleid: NonNullable<RailDef['kleid']>) => (id: string, name: string, ...p: readonly P[]): RailDef => ({ ...schwung(id, name, p), kleid, tags: ['offen'] });
/** Dieselbe Linie in Ost-West-Richtung gespiegelt. */
const spiegel = (breite: number, p: readonly P[]): P[] => p.map(([x, z, y]) => [breite - x, z, y]);

// Ubud: Das Tal wird zum Bachlauf. Bambusrinnen führen das Wasser der Reisfelder im Kreis: T1, Rinne, T2, Südbogen, F1, Rinne, F2, Nordbogen.
// Oben laufen die Hanggeländer über zwei Rinnen auf das Seil quer über das Tal.
const rinne = stueck('rinne');
const HANG: readonly P[] = [[29, 51.5, 4.5], [31.5, 48.6, 4.5], [35.5, 46.6, 4.5], [41.5, 46, 4.5]];
const ubud: RailDef[] = [
  rinne('U-RINNE1', 'Bachrinne unter der Brücke', [85.6, 34.6, 0.5], [86.2, 42, 0.5], [84.6, 49.5, 0.22], [84.8, 57, 0.14], [85.6, 61, 0.2], [87, 64.5, 0.5]),
  rinne('U-RINNE2', 'Bachrinne Süd', [87.5, 73.5, 0.5], [85.9, 79, 0.5], [84.6, 85, 0.5], [84.8, 92, 0.5], [87, 98, 0.5], [90.6, 102.4, 0.5], [96, 105.6, 0.5], [102.5, 107.4, 0.5]),
  rinne('U-RINNE3', 'Bachrinne West', [62.4, 64.5, 0.5], [62.7, 61, 0.14], [62.2, 54, 0.14], [61, 50.5, 0.4]),
  rinne('U-RINNES', 'Südbogen der Rinne', [78, 97.8, 0.5], [76, 101.5, 0.5], [71, 104, 0.5], [64, 104, 0.5], [57.8, 102, 0.5], [54.8, 96, 0.5], [54.3, 88, 0.5]),
  rinne('U-RINNEN', 'Nordbogen der Rinne', [56.2, 35.4, 0.5], [56.1, 27, 0.5], [59, 21, 0.5], [65, 19.6, 0.5], [71, 21.8, 0.5], [77, 26.8, 0.5]),
  rinne('U-RINNEW', 'Hangrinne West', ...HANG), rinne('U-RINNEO', 'Hangrinne Ost', ...spiegel(160, HANG)),
];

// Uluwatu: Niedrige Tempelmauern schlängeln sich von Terrasse zu Terrasse. Jede nimmt das Geländer auf und legt den Fahrer an die Kante,
// über die es drei Meter tiefer weitergeht. Unten führt die Mauer am Strand auf den Spülsaum.
const mauer = stueck('mauer');
const uluwatu: RailDef[] = [
  mauer('L-MAUER1', 'Tempelmauer oben', [51, 19.6, 9.3], [55, 21.6, 9.14], [57.6, 26, 9.14], [55.6, 31, 9.14], [50, 34, 9.4], [42, 34.8, 9.5]),
  mauer('L-WANGE1', 'Mauer unter der Klippe', [45, 45.4, 6.5], [40.6, 48.6, 6.5], [39, 54, 6.5], [41, 59.4, 6.5]),
  mauer('L-MAUER3', 'Mauer um die Bank', [41.5, 64.8, 6.5], [37, 69.5, 6.5], [36.4, 75, 6.5], [40, 79.4, 6.5], [47, 80.8, 6.5]),
  mauer('L-MAUER4', 'Mauer am Restaurant', [91.4, 65.4, 6.5], [94.8, 70, 6.5], [93, 76, 6.5], [87, 79.8, 6.5], [77.5, 81, 6.5]),
  mauer('L-WANGE2', 'Mauer unterm Café', [57.6, 91.4, 3.5], [61, 94.4, 3.5], [61.8, 99.5, 3.5], [59, 104.2, 3.5]),
  mauer('L-MAUER5', 'Mauer überm Strand', [41.5, 110.8, 3.5], [37, 115.5, 3.5], [36.4, 121, 3.5], [40, 125.4, 3.5], [47, 126.8, 3.5]),
  mauer('L-WANGE3', 'Mauer am Pool', [99, 137.6, 0.5], [98.4, 144, 0.5], [95, 149.4, 0.5], [89.6, 151.6, 0.5]),
  mauer('L-MAUER7', 'Strandmauer zum Riff', [68, 157, 0.5], [67.5, 163, 0.5], [70, 169.5, 0.5], [75, 174.5, 0.5], [81, 177, 0.5], [87, 177.4, 0.5]),
  mauer('U-NADELSTEG', 'Mauer auf der Nadel', [-104, 58, 26.5], [-104, 63, 26.5], [-104, 68, 26.5]),
];

// Canggu: eine Runde um das ganze Dorf. Bambusgeländer mit Surfbrettern schließen die Gasse und die Promenade.
const bambus = stueck('bambus');
const canggu: RailDef[] = [
  bambus('C-ZAUN1', 'Bretterzaun Ost', [131.5, 22.8, 2], [125, 22.3, 2], [117, 22.3, 2], [109.5, 22.8, 2]),
  bambus('C-ZAUN2', 'Bretterzaun an den Warungs', [87.5, 22.8, 2], [81, 22.4, 2], [72, 22.3, 2], [64, 22.4, 2], [57.5, 23, 2]),
  bambus('C-ZAUN3', 'Bretterzaun am Strand', [111.5, 83.8, 0.5], [118, 82.7, 0.5], [125.5, 82.5, 0.5]),
  { ...bambus('C-AUFGANG', 'Surferaufgang', [30, 77, 0.5], [26, 73.6, 0.5], [24, 68, 0.5], [23.6, 60, 0.5], [23.6, 54, 0.75], [23.6, 49, 2.1], [23.8, 45, 2.1], [25.6, 40, 2.1], [29.6, 35.4, 2]), zug: 15 },
  bambus('C-HAUSZAUN', 'Zaun am Strandhaus', [160.4, 48.5, 2.1], [160.2, 42, 2.1], [159.6, 35, 2.1], [156.6, 30, 2.1], [150.6, 28.4, 2]),
];

// Koh Phangan: Hafenleinen mit Laternen ringeln sich um den Marktblock. Ganz im Westen zieht eine Festmacherleine die Post auf den Pierkopf.
const hafen = stueck('laternen');
const kohPhangan: RailDef[] = [
  hafen('K-LEINE1', 'Laternenleine Mitte', [77, 45.5, 0.5], [75.6, 51, 0.5], [75.4, 58, 0.5], [76.6, 65, 0.5]),
  hafen('K-LEINE2', 'Laternenleine Süd', [77, 83.4, 0.5], [72, 84.6, 0.5], [65, 84.4, 0.5], [59.4, 82, 0.5], [56.2, 76.6, 0.5], [55.6, 70, 0.5]),
  hafen('K-LEINE3', 'Laternenleine am Ufer', [56.5, 52.5, 0.5], [57.4, 48.9, 0.5], [60.6, 46.4, 0.5], [65.4, 46, 0.5], [70.8, 46.8, 0.5]),
  hafen('K-LEINE4', 'Laternenleine um die Buden', [55.4, 23, 0.5], [57.8, 20.2, 0.5], [62, 18.8, 0.5], [69, 18.6, 0.5], [74, 18.5, 0.5], [77.6, 19.4, 0.5]),
  hafen('K-LEINE5', 'Festmacherleine', [15.8, 79.5, 0.5], [15.6, 75.5, 0.5], [15.4, 71, 0.5]),
];

// Sri Thanu: Der Strand bekommt seine eigene Runde aus Treibholz, neben der Promenade. Am Steg liegen die Stämme flach im Sand.
const holz = stueck('treibholz');
const sriThanu: RailDef[] = [
  holz('S-HOLZSTEG1', 'Stamm am Steg Nord', [-14, 61.5, 0.14], [-5, 61.6, 0.14], [4, 61.4, 0.14], [11, 60.2, 0.25], [15.6, 57, 0.5]),
  holz('S-HOLZSTEG2', 'Stamm am Steg Süd', [-14, 66.6, 0.14], [-5, 66.5, 0.14], [4, 66.8, 0.14], [11, 69, 0.3], [15, 74.5, 0.5], [16.6, 79.5, 0.6]),
  holz('S-HOLZN', 'Stamm in der Nordbucht', [15.4, 17.4, 0.5], [19.5, 13.4, 0.5], [26, 12.4, 0.5], [31.6, 14.8, 0.5]),
  holz('S-HOLZS', 'Stamm in der Südbucht', [24.8, 111.4, 0.5], [22.6, 114.6, 0.5], [19.6, 116, 0.5], [16.2, 114, 0.5], [15.4, 110.6, 0.5]),
  holz('S-HOLZM', 'Stamm am Dorfstrand', [20.6, 78.5, 0.5], [22.6, 73, 0.3], [23.4, 67.5, 0.14], [23.2, 61.5, 0.14], [21.4, 57, 0.4]),
];

// Regenbogen: Gefalzte Papierkanten legen einen Ring um jeden Farbtopf. In der Mitte sind sie flach.
const falz = stueck('falz');
const regenbogen: RailDef[] = [
  falz('R-FALZ1', 'Falz zum Magentabogen', [74.6, 61.5, 0.14], [75.8, 66, 0.14], [75.8, 70.5, 0.14], [75, 74, 0.14]),
  falz('R-FALZ2', 'Falz am Westrand', [29, 83, 0.14], [27.2, 77, 0.14], [27.4, 71, 0.14], [29, 66.4, 0.14]),
  falz('R-FALZ3', 'Falz am Ostrand', [132.4, 80, 0.14], [133.6, 74.5, 0.14], [130.6, 69.4, 0.14], [125, 67.6, 0.14]),
  falz('R-FALZ4', 'Falz zur blauen Kurve', [95.6, 69.6, 0.14], [92.4, 71.6, 0.14], [90.8, 75, 0.14]),
  falz('R-FALZ5', 'Falz in der Mitte', [85.4, 69.4, 0.14], [85.8, 72.4, 0.14], [86.5, 75.4, 0.14]),
];

export const LINIEN = { ubud, uluwatu, canggu, kohPhangan, sriThanu, regenbogen } as const;
