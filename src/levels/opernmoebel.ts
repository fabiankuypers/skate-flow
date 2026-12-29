// Gemeinsame Maße von Fahrflächen und Ausstattung. Die Rundkurse schneiden
// zwischen den Gruppen durch, die kurzen Seitenwege führen über die Möbel.
export const moebel = [
  ['koffer', 78, 149, 10, 2.4, 0.78],
  ['koffer', 146, 149, 10, 2.4, 0.78],
  ['koffer', 75, 110, 8, 2.2, 0.82],
  ['koffer', 148, 59, 8, 2.2, 0.82],
  ['koffer', 74, 52, 10, 2, 0.75],
  ['koffer', 92, 17, 9, 2, 0.75],
  ['blumen', 82, 216, 10, 2.4, 0.86],
  ['blumen', 142, 216, 10, 2.4, 0.86],
  ['blumen', 70, 249, 12, 2.4, 0.86],
  ['blumen', 154, 249, 12, 2.4, 0.86],
  ['blumen', 48, 151, 7, 2.2, 0.86],
  ['blumen', 176, 151, 7, 2.2, 0.86],
  ['tisch', 46, 224, 4, 3.8, 0.94],
  ['tisch', 178, 224, 4, 3.8, 0.94],
  ['tisch', 40, 235, 4, 3.8, 0.94],
  ['tisch', 184, 235, 4, 3.8, 0.94],
  ['tisch', 70, 223, 4, 3.8, 0.94],
  ['tisch', 154, 223, 4, 3.8, 0.94],
] as const;
export const baenke = [87, 90.1, 97, 100.1].flatMap((z) => [78, 97, 127, 140].map((x) => ({ x, z })));

/** Oberkante der Samtwände. Im Osten läuft die große Abfahrt vom Dach darüber: Die Wand endet unter ihr, sonst fährt man hindurch. */
export const samtOben = (v: number, z: number): number => (v < 0 || z < 48 ? 28 : Math.min(28, z < 78 ? 30 - (z - 48) * 0.1 : 27 - ((z - 78) * 17) / 92) - 1.2);
export const SAMT_Z = Array.from({ length: 17 }, (_, i) => 11 + 8.8 * i);
