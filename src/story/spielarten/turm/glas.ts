import { stock } from "../../../levels/kronenturm";
import type { Stand } from "./regel";
import { abstand } from "../oper/raum";
import { weil, type Ergebnis, type Takt } from "../baukasten";
// Die Krone besteht aus echten Flächenzellen. Nur gewischte Zellen verschwinden.
export const flecken = Array.from({ length: 101 * 65 }, (_, i) => {
  const x = ((i % 101) - 50) * 0.5,
    z = Math.floor(i / 101) * 0.5,
    d = Math.abs(x);
  const spitze = Math.min(d * 1.04, 2 + (24 - d) * 1.04);
  const rand = d < 24.7 - z * 0.19;
  const perle =
    x * x + (z - 1.6) ** 2 < 2.8 || (d - 23.55) ** 2 + (z - 3.1) ** 2 < 2.1;
  const flaeche = rand && z > spitze + 1 && (z < 25 || (z > 26.5 && z < 31));
  const h = z + 85;
  return { x: x + 84, z: h, y: stock(h), aktiv: flaeche || perle };
}).filter((p) => p.aktiv);
export const eimer = { x: 111, y: 24, z: 101 };
export function gondel(l: Stand, i: number) {
  const z = 91 + 18 * i + 3 * Math.sin(l.zeit * 1.35 + i);
  return {
    x: 84 + 27 * Math.sin(l.zeit * 0.55 + i * 2),
    y: stock(z),
    z,
  };
}
export function glasZiel(l: Stand) {
  let min = Infinity,
    ort;
  for (const [i, a] of flecken.entries())
    if (!l.sauber[i]) {
      const d = abstand(l.pos, a);
      if (d < min) {
        ort = a;
        min = d;
      }
    }
  return ort;
}
export function wischen(l: Stand, t: Takt): Ergebnis {
  const p = l.pos;
  if (l.s < 25 || l.s > 142 || l.q > 149 || l.q < 60)
    return weil("Du bist vom Glas gerollt! Bleib auf der blauen Scheibe.");
  for (let i = 0; i < 2; i++) {
    const a = gondel(l, i);
    if (
      Math.abs(a.x - l.s) < 3.05 / t.fang &&
      Math.abs(a.z - l.q) < 0.92 / t.fang &&
      p.y - stock(l.q) < 0.65 &&
      !l.luft
    )
      return weil("Die Gondel hat dich gerammt! Spring über die Gondeln.");
  }
  const kippen = !l.weg && abstand(eimer, p) < 4;
  if (kippen) {
    l.weg = true;
    l.seife = l.zeit;
  }
  if (!kippen && (!l.greifen || l.luft))
    return "weiter";
  const radius = (kippen ? 19 : 3.85) * t.fang;
  for (let i = 0; i < flecken.length; i++) {
    if (l.sauber[i]) continue;
    const f = flecken[i];
    if (
      Math.abs(p.z - f.z) < radius &&
      (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < radius * radius
    ) {
      l.sauber[i] = true;
      l.geputzt++;
    }
  }
  l.n = Math.min(80, Math.floor((100 * l.geputzt) / flecken.length));
  if (l.n >= l.marke + 6) {
    l.treffer = l.zeit;
    l.marke = l.n;
  }
  if (l.n === 80) return "ziel";
  return "weiter";
}
