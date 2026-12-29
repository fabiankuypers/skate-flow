import type { Stand } from "./regel";
import type { Ergebnis } from "../baukasten";
import { abstand } from "../oper/raum";
export const freunde = [
  [62, 278],
  [50, 264],
  [77, 258],
  [98, 269],
  [124, 258],
  [136, 289],
  [116, 302],
  [88, 291],
  [72, 302],
  [53, 296],
  [82, 274],
].map(([x, z]) => ({ x, y: 0, z }));
export const rudi = { x: 95, y: 0, z: 285 };
export function gast(l: Stand) {
  return l.n >= 11
    ? rudi
    : freunde
        .filter((_, i) => !l.reihe.includes(i))
        .sort((a, b) => abstand(l.pos, a) - abstand(l.pos, b))[0];
}
export function feiern(l: Stand): Ergebnis {
  if (!l.spur.length || abstand(l.pos, l.spur.at(-1)!) > 0.46) {
    l.spur.push({ ...l.pos });
    if (l.spur.length > 110) l.spur.shift();
  }
  if (l.n === 11) {
    if (abstand(rudi, l.pos) < 4) {
      l.n++;
      return "ziel";
    }
  } else
    for (const [i, g] of freunde.entries()) {
      if (l.reihe.includes(i) || abstand(g, l.pos) > 3.7) continue;
      if (l.n === 0 && i !== 0) l.weg = true;
      l.reihe.push(i);
      l.n++;
      l.treffer = l.zeit;
    }
  return "weiter";
}
