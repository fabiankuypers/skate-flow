import { TUNING as T } from '../../core/tuning';
import { umwerfen, weil, type Takt, type Ergebnis } from './baukasten';
import type { Lage } from './west';
export const startReifen = (i: number) => ({ s: 24, q: [2.8, -3.3, 3.8][i] });
export const zielReifen = (i: number) => ({ s: 105, q: [-2.8, 3.3, -1.8][i] });
export const soll = (i: number) => (i === 2 ? 21 : 7);
export const linie = 64;
export const pins = (i: number) =>
  Array.from({ length: i === 2 ? 30 : 10 }, (_, j) => {
    const z = zielReifen(i),
      n = j % 10,
      reihe = Math.floor((Math.sqrt(1 + 8 * n) - 1) / 2);
    return { s: z.s + reihe * 1.35, q: z.q + (n - (reihe * (reihe + 2)) / 2) * 1.25, h: Math.floor(j / 10) * 1.8 };
  });
const felder = [pins(0), pins(1), pins(2)];
export function reifen(l: Lage) {
  const i = Math.min(2, l.halt),
    a = startReifen(i),
    u = (l.rad - 96) / 16;
  return { s: l.rad || a.s, q: l.rad ? l.radQ : a.q, h: i === 2 && u > 0 && u < 1 ? Math.sin(Math.PI * u) * 2.1 : 0 };
}
export function bowling(l: Lage, t: Takt): Ergebnis {
  const a = startReifen(l.halt),
    z = zielReifen(l.halt),
    k = t.bild.skater;
  if (!l.rad) {
    if (l.s < a.s - 1.65) return 'weiter';
    if (Math.abs(l.q - a.q) > 1.75 * t.fang || l.h > 0.55 || k.speed < (T.CAB_STOSS - 2) / t.fang)
      return weil(k.speed < (T.CAB_STOSS - 2) / t.fang ? 'Zu langsam! Halte die Leertaste für mehr Schwung.' : l.h > 0.55 ? 'Nicht springen! Roll in den Reifen hinein.' : 'Reifen verfehlt! Fahr genau in ihn hinein.');
    l.rad = a.s;
    l.radQ = a.q;
    l.schub = k.speed * 0.92;
    l.drift = (a.q - l.q) * 1.72 + l.quer * 0.56;
    l.treffer = t.zeit;
  }
  // Kontaktimpulse vor dem Foulstrich, danach rollt der Reifen frei.
  const ab = l.rad - l.s;
  if (l.s < linie && ab < 2.75 && ab > 0 && Math.abs(l.q - l.radQ) < 1.9 && k.state !== 'Air' && l.h < 0.35) {
    l.schub = Math.max(l.schub, k.speed + 0.12);
    if (l.griff) {
      // Hand am Profil. Der Reifen richtet sich allmählich entlang der
      // Fahrtrichtung aus, die Kontaktfläche begrenzt den Seitenimpuls.
      l.drift += t.dt * (l.quer - l.drift) * 2.8;
      l.radQ += t.dt * (l.q - l.radQ) * 2;
    }
  }
  l.schub -= t.dt * 0.125;
  l.rad += t.dt * l.schub;
  l.radQ += l.drift * t.dt;
  if (Math.abs(l.radQ) > 7.1) {
    l.radQ = Math.sign(l.radQ) * 7.1;
    l.drift *= -T.CAB_ABPRALL;
    l.schub *= 0.91;
    l.treffer = t.zeit;
  }
  if (l.vor < linie && l.s >= linie) {
    l.linie = true;
  }
  if (l.rad > 96 && l.halt === 2 && Math.abs(l.radQ - z.q) > 3.4 * t.fang) return weil('Der Reifen rollt vorbei! Triff ihn genauer.');
  const r = reifen(l);
  const vorher = l.pins.length;
  if (umwerfen(r, felder[l.halt], l.pins, t.zeit, 1.35, 1.98 * t.fang) && !vorher) l.treffer = t.zeit;
  if (l.rad > z.s + 9) {
    if (l.pins.filter(Boolean).length < soll(l.halt)) return weil('Zu wenige Pylonen! Triff den Reifen genauer.');
    if (++l.halt === 3) return 'ziel';
    return 'wechsel';
  }
  return 'weiter';
}
