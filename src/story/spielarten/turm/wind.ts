import type { Stand } from "./regel";
import { weil, type Ergebnis, type Takt } from "../baukasten";
import type { Vec3 } from "../../../core/types";
import { abstand } from "../oper/raum";

// Acht Türme. Die nördliche Kante bleibt außerhalb der drehenden Krone. Zwischen den Auflagen liegen bis zu 29 m freier Fall.
export const first = 65;
export const boeen = [
  [62, 49],
  [84, 37],
  [106, 50],
  [87, 64],
  [62, 68],
  [126, 34],
].map(([x, z]) => ({ x, y: first, z }));
export const daecher = [
  { x: 41, y: first, z: 57 },
  ...boeen,
  { x: 76, y: first, z: 54 },
];
export function landeplatz(p: Vec3) {
  const i = daecher.findIndex(
    (a) => Math.abs(p.x - a.x) <= 7.5 && Math.abs(p.z - a.z) <= 7.5,
  );
  return i >= 0 ? { id: "T-Wind" + i, y: first } : null;
}
export const heli = (t: number) => ({
  x: 67 + 2.4 * Math.sin(t * 0.74),
  z: 45,
  y: first + 5.25,
});
export function windZiel(l: Stand) {
  return l.n === 5
    ? heli(l.zeit)
    : boeen
        .filter((_, i) => !l.wind.includes(i))
        .sort((a, b) => abstand(a, l.pos) - abstand(b, l.pos))[0];
}
export function segeln(l: Stand, t: Takt): Ergebnis {
  if (l.pos.y < first - 6 || l.q > 86 || l.q < 20 || l.s < 22 || l.s > 145)
    return weil(
      "Abgestürzt! Halte B, um weiter zu segeln, und lass über dem Dach los.",
    );
  if (l.n === 5) {
    const o = heli(l.zeit);
    if (
      l.luft &&
      Math.abs(l.pos.y + 0.8 - o.y) < 2.55 * t.fang &&
      abstand(o, l.pos) < 3.35 * t.fang
    ) {
      l.n = 6;
      return "ziel";
    }
  } else if (
    !l.luft &&
    l.pos.y >= first - 0.1
  ) {
    for (const [i, b] of boeen.entries()) {
      if (
        l.wind.includes(i) ||
        abstand(b, l.pos) > 5 * t.fang
      )
        continue;
      l.wind.push(i);
      l.n++;
      l.treffer = l.zeit;
      break;
    }
  }
  return "weiter";
}
