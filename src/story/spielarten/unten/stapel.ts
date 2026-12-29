import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import { abstand } from '../oper/raum';
import type { Stand } from './regel';
export const stapel = () => ({
  kipp: 0,
  wucht: 0,
  letzte: 0,
  kran: false,
  alteFahrt: 0,
});
export const bandZ = [51, 60, 69],
  magnet = { x: 97, y: 2.6, z: 60 };
export const rezept = [0, 1, 0, 2, 1, 0, 1, 2, 0, 2, 1, 0, 1, 2, 0];
export const teile = ['Spring zum Brot.', 'Fang die Tomate im Sprung.', 'Fang den Käse im Sprung.'];
export const richtung = (i: number, t: number) => ((i + Math.floor(t / 5)) % 2 ? 1 : -1);
export function bandware(i: number, t: number) {
  const band = i % 3,
    seite = Math.floor(i / 3),
    art = (band + seite * 2) % 3;
  const x = 56 + seite * 21 + 3.6 * Math.sin(Math.PI * (t / 5 - 0.5) + Math.PI * band);
  return { x, z: bandZ[band], y: 2.28 + 0.28 * Math.sin(t * 4 + i), art };
}
export function bestellung(l: Stand) {
  return rezept[Math.floor(l.n / 4)];
}
export function ziele(l: Stand) {
  const ware = Array.from({ length: 6 }, (_, i) => bandware(i, l.zeit));
  return ware.filter((a) => a.art === bestellung(l)).sort((a, b) => abstand(a, l.pos) - abstand(b, l.pos));
}
export function schrott(i: number, t: number) {
  return {
    x: 66 + 2.3 * Math.cos(t * 0.65 + i * 2),
    z: bandZ[i],
    y: 0.64 + Math.max(0, 1.8 - ((2 * (t + i)) % 5)),
  };
}
export function belegen(l: Stand, t: Takt): Ergebnis {
  const b = l.stapel,
    p = l.pos,
    k = t.bild.skater;
  // Lenken und Abbremsen regen den Stapel an. Mit B klemmt Sub den Stapel ein.
  const a = Math.atan2(l.blick.z, l.blick.x),
    d = a - b.letzte;
  b.letzte = a;
  b.wucht +=
    Math.sin(d) * k.speed * (0.16 + l.n * 0.0027) +
    0.09 * (b.alteFahrt - k.speed) +
    (-6 * b.kipp - (l.greifen ? 11 : 2.6) * b.wucht) * t.dt;
  b.alteFahrt = k.speed;
  b.kipp += t.dt * b.wucht;
  // Ohne Sandwich auf dem Kopf kann nichts kippen.
  if (!l.n) b.kipp = b.wucht = 0;
  if (Math.abs(b.kipp) > T.UNTEN_STAPEL * t.fang && !b.kran) return weil('Der Stapel ist umgekippt! Lenk sanfter.');
  for (let i = 0; i < 3; i++) {
    const s = schrott(i, l.zeit);
    if (!b.kran && abstand(p, s) < 0.67 / t.fang && p.y < 0.46 && s.y < 1.1) return weil('Der Schrott hat dich getroffen! Fahr um ihn herum.');
  }
  if (l.luft && l.zeit - l.pop < 0.84 && p.y > 0.54) {
    if (l.n >= 12 && l.n < 44 && !l.weg && abstand(p, magnet) < 4) {
      l.weg = b.kran = true;
      l.n += 12;
      l.treffer = l.zeit;
    } else if (l.zeit - l.treffer > 0.87 && ziele(l).some((a) => abstand(a, p) < 2.78 * t.fang)) {
      l.n += 4;
      l.treffer = l.zeit;
      if (l.n === 60) return 'ziel';
    }
  }
  return 'weiter';
}
