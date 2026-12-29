import type { Stand } from "./regel";
import { stock } from "../../../levels/kronenturm";
import { weil, type Ergebnis, type Takt } from "../baukasten";
import { abstand } from "../oper/raum";
import { TUNING as T } from "../../../core/tuning";
// Die Krone prallt nach jedem Stoß von der anderen Seite der Kaskade zurück.
// An der letzten Kurve bleibt sie im Türkreuz hängen, bis Cass wieder steht.
export const kurven = [
  [88, 38],
  [76, 68],
  [91, 99],
  [81, 130],
  [75, 156],
  [90, 193],
  [98, 221],
  [79, 248],
  [81, 255],
  [78, 302],
];
export function kugel(l: Stand) {
  if (l.n >= 10) return { ...l.prall, u: 1, y: stock(l.prall.z) };
  const i = l.n,
    [x, z] = kurven[i],
    [a, b] = i === 9 ? [84, 280] : (kurven[i - 1] ?? [84, 30]);
  const u = Math.min(
    1,
    Math.max(0, ((l.zeit - l.stoss) * (6.45 + i * 0.36)) / (z - b)),
  );
  // Beim Abprall ist der Startpunkt der tatsächliche Kontakt. Danach nimmt
  // die Krone wieder die Linie zur nächsten Kurve auf.
  const rest = Math.max(0, 1 - (l.zeit - l.stoss) / 1.3) ** 2;
  const h = b + (z - b) * u + (l.prall.z - b) * rest;
  return {
    x: a + (x - a) * u + Math.sin(Math.PI * u) * 3 + (l.prall.x - a) * rest,
    z: h,
    y: stock(h),
    u,
  };
}
export function jagen(l: Stand, t: Takt): Ergebnis {
  const k = kugel(l),
    p = l.pos;
  if (l.n === 8) {
    l.hand = true;
    if (abstand({ x: 81, z: 255 }, p) < 4 * l.hilfe) {
      l.prall = { x: 84, z: 280 };
      l.n++;
      l.stoss = l.treffer = l.zeit;
    }
    return "weiter";
  }
  if (!l.weg && l.n === 9 && Math.hypot(p.x - 84, p.z - 280) < 3) {
    l.weg = true;
    l.ton = l.zeit;
  }
  const d = abstand(k, p);
  if (k.u > 0.45 && d < T.TURM_STOSS * l.hilfe) {
    l.prall = { x: k.x, z: k.z };
    l.n++;
    l.stoss = l.treffer = l.zeit;
    if (l.n === 10) return "ziel";
  }
  if (l.n < 8 && k.u === 1 && t.zeit - l.stoss > 7.5 * t.fang)
    return weil("Die Krone ist dir entwischt! Ramm sie schneller.");
  if (l.n < 8 && p.z > k.z + 8)
    return weil("Du hast die Krone überholt! Bleib dicht hinter ihr.");
  return "weiter";
}
