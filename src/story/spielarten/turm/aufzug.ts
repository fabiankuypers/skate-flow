import type { Stand } from "./regel";
import type { Vec3 } from "../../../core/types";
import { weil, type Ergebnis } from "../baukasten";
import { abstand } from "../oper/raum";
import { TUNING as T } from "../../../core/tuning";
export function kabine(l: Stand, i: number) {
  const zeit = l.zeit - Math.min(5, Math.max(0, l.zeit - l.notruf));
  const hub = Math.sin(zeit * (i < 3 ? 1.05 : 1.55) + i * 2.7);
  const ankunft = i * 6 + 0.87 + hub * 0.53;
  const u = Math.min(1, Math.max(0, (l.zeit - l.hub[i]) / 1.42));
  const y = ankunft + (6 * (i + 1) - ankunft) * u * u * (3 - 2 * u);
  return { x: 48 + i * 16, z: 280 + (i % 2 ? 3 : -3), y };
}
export function auflage(l: Stand, p: Vec3) {
  for (let i = 0; i < 6; i++) {
    const a = kabine(l, i);
    if (Math.abs(p.x - a.x) < 7.46 && Math.abs(p.z - a.z) < 7.45)
      return { y: a.y, id: "T-Lift" + i };
  }
  return null;
}
// Gleicher Auslöser für die gelb-schwarzen Kanten und den Kontakt.
export const sperre = (l: Stand, i: number) =>
  i >= 1 &&
  i <= 3 &&
  l.n <= i + 1 &&
  l.hilfe === 1 &&
  (!l.weg || l.zeit - l.notruf >= 5);
export function fahren(l: Stand): Ergebnis {
  const i = l.n,
    k = kabine(l, Math.min(5, i));
  if (l.gleich <= l.zeit) {
    if (l.zeit - l.gleich < 1.44) return "weiter";
    l.n = 6;
    return "ziel";
  }
  if (l.ruf && !l.weg && i >= 1 && i <= 4) {
    l.notruf = l.ton = l.zeit;
    l.weg = true;
  }
  if (!l.luft && Math.abs(l.pos.x - k.x) < 7.6 && Math.abs(l.pos.y - k.y) < 0.35) l.oben = i;
  if (sperre(l, i - 1) && l.s > k.x - 8.94 && l.s < k.x - 7.7 && !l.luft)
    return weil("Zu spät abgesprungen! Spring vor der gelben Kante.");
  if (
    (l.pos.y < i * 6 - 1.9 && l.s > k.x - 7.5) ||
    (l.pos.y < 0.15 && l.s > 40.6 && !l.luft)
  )
    return weil(
      l.oben === i
        ? "An der Glocke vorbei! Halte V im grünen Kreis."
        : "Heruntergefallen! Spring auf das nächste Aufzugdach.",
    );
  if (
    l.griff &&
    !l.luft &&
    Math.abs(l.pos.y - k.y) < 0.2 &&
    (abstand(l.pos, k) < T.TURM_KLINGEL * l.hilfe ||
      (l.weg &&
        l.zeit - l.notruf < 5 &&
        abstand(l.pos, { x: k.x, z: 280 }) < 1.6)) &&
    l.pop > 0 &&
    l.pop > l.treffer
  ) {
    l.hub[i] = l.treffer = l.zeit;
    if (i === 5) l.gleich = l.zeit;
    else l.n++;
  }
  return "weiter";
}
