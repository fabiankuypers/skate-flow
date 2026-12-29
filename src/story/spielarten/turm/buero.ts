import { abstand } from "../oper/raum";
import type { Stand } from "./regel";
import { weil, type Ergebnis, type Takt } from "../baukasten";
// Fünf Teile pro Arbeitsplatz. Der Treffer läuft von der Schallwand bis zum Wasserspender.
export const schreibtische = [
  [62, 164],
  [85, 170],
  [106, 161],
  [123, 181],
  [108, 194],
  [85, 187],
  [65, 193],
  [47, 182],
  [71, 177],
  [98, 178],
].map(([x, z], i) => ({ x, y: 12, z, typ: i % 3 }));
export const stecker = { x: 119, z: 156, y: 12 };
// Die Nebenplätze bilden die Gänge zwischen den zehn Domino-Auslösern.
// Jede Reihe kippt vom Kollisionspunkt aus, die Bruchstücke bleiben liegen.
export const reihen = [155, 161, 168, 175, 182, 189, 196, 202].flatMap((z, i) =>
  Array.from({ length: 22 }, (_, j) => ({ x: 41 + j * 4, z, i, j })).filter(
    (p) =>
      p.j % 6 !== 4 &&
      Math.abs(p.x - 84) > 2.1 &&
      !schreibtische.some(
        (a) => Math.abs(p.x - a.x - 1) < 4.4 && Math.abs(p.z - a.z) < 5.35,
      ) &&
      !(
        p.x > 50 &&
        p.x < 77 &&
        (Math.abs(p.z - 170) < 3 || Math.abs(p.z - 182) < 3)
      ) &&
      !(p.x > 91 && p.x < 119 && p.z > 170 && p.z < 191) &&
      abstand(p, stecker) > 3.4 &&
      abstand(p, { x: 48, z: 164 }) > 5,
  ),
);
export const schicht = () => ({
  truemmer: reihen.map(() => -99),
  zeiten: schreibtische.map(() => -99),
  mann: { x: 40, z: 178 },
  verfolger: false,
});
export function platz(l: Stand) {
  const b = l.buero;
  return schreibtische
    .filter((_, i) => b.zeiten[i] < 0)
    .sort((a, b) => abstand(l.pos, a) - abstand(l.pos, b))[0];
}
export function abbau(l: Stand, t: Takt): Ergebnis {
  const b = l.buero,
    p = l.pos;
  for (const [j, a] of reihen.entries()) {
    if (b.truemmer[j] >= 0) continue;
    if (abstand(p, a) < 3.15) {
      b.truemmer[j] = t.zeit;
      l.n++;
    }
    else if (l.n && l.zeit - l.treffer < 1.6) {
      for (const [i, d] of schreibtische.entries()) {
        const dist = abstand(d, a);
        if (b.zeiten[i] > 0 && dist < 11 && t.zeit - b.zeiten[i] > dist * 0.092)
{
          b.truemmer[j] = t.zeit;
          l.n++;
        }
      }
    }
  }
  if (l.n >= 50) {
    const d = abstand(b.mann, p);
    b.verfolger = true;
    if (d < 1.6 / t.fang && !l.luft)
      return weil("Der Wachmann hat dich erwischt! Fahr vor ihm weg.");
    if (d > 0) {
      b.mann.x += ((p.x - b.mann.x) * t.dt * 4.85) / d;
      b.mann.z += ((p.z - b.mann.z) * t.dt * 4.85) / d;
    }
  }
  if (!l.weg && abstand(p, stecker) < 2.9) {
    l.weg = true;
    for (const i of [3, 4, 9])
      if (b.zeiten[i] < 0) {
        b.zeiten[i] = t.zeit;
        l.n += 5;
      }
    l.treffer = t.zeit;
  }
  for (const [i, d] of schreibtische.entries()) {
    if (
      b.zeiten[i] >= 0 ||
      abstand(d, p) > 3.15 * t.fang ||
      Math.abs(p.y - 12) > 2.3
    )
      continue;
    b.zeiten[i] = l.treffer = t.zeit;
    l.n += 5;
  }
  if (l.n >= 100) {
    l.n = 100;
    return "ziel";
  }
  return "weiter";
}
