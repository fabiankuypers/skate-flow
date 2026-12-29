import type { Stand } from "./regel";
import { weil, type Ergebnis, type Takt } from "../baukasten";
import { stock } from "../../../levels/kronenturm";
import { abstand } from "../oper/raum";
// Die breite Außenlinie führt abwechselnd nach links und rechts. Die zweite Seite
// der Übergabe ist näher, dafür muss der Stab über einen engeren Punkt.
export const paare = [
  [94, 160, 78],
  [64, 123, 84],
  [99, 86, 66],
  [76, 43, 100],
].map(([x, z, u]) => [x, u].map((a) => ({ x: a, y: stock(z), z })));
export function stab(l: Stand) {
  const p = paare[Math.min(3, l.n)];
  return abstand(l.pos, p[0]) < abstand(l.pos, p[1]) ? p[0] : p[1];
}
export function wechsel(l: Stand, t: Takt): Ergebnis {
  const [a, b] = paare[l.n];
  if (l.q < a.z - 8)
    return weil("Am Staffelstab vorbeigefahren! Lenk in den leuchtenden Ring.");
  if (l.n === 2 && l.q - a.z < 15 && l.q > a.z) l.kraft = l.zeit;
  const innen = abstand(l.pos, b) < 2.7 * t.fang;
  if (!innen && abstand(l.pos, a) > 2.9 * t.fang) return "weiter";
  if (innen) l.weg = true;
  l.treffer = l.zeit;
  l.kraft = -20;
  l.n++;
  return l.n === 4 ? "ziel" : "weiter";
}
