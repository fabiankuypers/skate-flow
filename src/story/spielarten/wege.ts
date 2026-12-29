import { toBuiltRail } from '../../levels/lib/rails';
import { route, type Bahn } from './baukasten';
import { ort, richtung, koordinaten, TAL, DECK } from '../../levels/spirale';
const bogen = (r: number) => [(Math.abs(r) * Math.PI) / 2, r] as const;
const spirale = { ort, richtung, koordinaten, laenge: TAL };
export const wege = {
  taxi: route(18, 151, 0, [[112], bogen(-21), [92], bogen(-21), [115]]),
  daecher: route(22, 18, Math.PI / 2, [[104], bogen(-24), [104]], () => 19),
  kugel: spirale,
  essen: route(15, 76, 0, [[114], bogen(21), [32], bogen(21), [112]]),
  reifen: route(18, 19, Math.PI / 2, [[130]]),
  fahne: route(18, 17, 0, [[103], bogen(24), [85], bogen(24), [101]], (s) => Math.max(0, Math.min(32, (s - 8) / 10))),
  rennen: spirale,
} satisfies Record<string, Bahn & { laenge: number }>;
export const ende = { taxi: 343, daecher: 239, kugel: TAL - 4, essen: 307, reifen: 115, fahne: 348, rennen: TAL - 4 };
export const startS = { taxi: 4, daecher: 4, kugel: 2, essen: 4, reifen: 4, fahne: 4, rennen: 10 };
// Fluchtsteg auf der Innenseite. Vom ersten Absprung bis zur Ausfahrt ein
// ganzes Deck, die engere Kurve spart rund 18 Meter. Zwei getrennte Einstiege.
export const stege = [DECK * 2, DECK * 5];
export function steg(s: number) {
  const u = stege.map((a) => (s - a) / DECK).find((x) => x >= 0 && x <= 1);
  if (u === undefined) return null;
  return -8.8 - 6 * Math.sin(Math.PI * u);
}

export const zusatz = {
  daecher: [39, 176].map((s, i) =>
    toBuiltRail({
      id: 'dach' + (i ? 8 : 2),
      kind: 'rail',
      name: 'Leitplanke',
      tags: ['offen'],
      points: [s - 8.8, s + 4.5].map((x) => wege.daecher.ort(x, i ? 3.7 : -3.2, 2.03)),
    }),
  ),
  essen: [
    toBuiltRail({
      id: 'W-kurier',
      kind: 'rail',
      name: 'Parkschiene',
      tags: ['offen'],
      points: [81, 107].map((s) => wege.essen.ort(s, -2.05, 0.56)),
    }),
  ],
};
