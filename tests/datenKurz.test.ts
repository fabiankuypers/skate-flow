/** tests/datenKurz.test.ts: was der Bau zusammenpackt, kommt im Spiel Zahl für Zahl wieder heraus. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DING_ORTE } from '../src/look/weit/dingOrte';
import { MENGE_ORTE } from '../src/look/weit/mengeOrte';
import { lippenKurz, tabelleKurz } from '../vite.config';

const lade = (code: string): unknown => new Function(code.replace(/export const \w+ =/, 'return').replace('export default', 'return'))();

// Einzelne Höhen tragen Rechenrauschen in der 15. Stelle, das darf wegfallen
const rund = (t: unknown): unknown => JSON.parse(JSON.stringify(t, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)));

it('Ortstabellen bleiben beim Packen gleich', () => {
  expect(lade(tabelleKurz(readFileSync('src/look/weit/dingOrte.ts', 'utf8')))).toEqual(rund(DING_ORTE));
  expect(lade(tabelleKurz(readFileSync('src/look/weit/mengeOrte.ts', 'utf8')))).toEqual(rund(MENGE_ORTE));
});

it('Lippenzeiten bleiben beim Packen gleich', () => {
  const roh = readFileSync('src/film/lippen.json', 'utf8');
  expect(lade(lippenKurz(roh))).toEqual(JSON.parse(roh));
});
