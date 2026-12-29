import type { Vec3 } from '../core/types';
/** Zwei Windungen, je vier Ausweichdecks. s ist die Bogenlänge der Mittellinie in Metern. */
export const R = 36,
  MITTE = 84,
  DECK = (R * Math.PI) / 2,
  TAL = DECK * 8;
export function hoehe(s: number) {
  const u = Math.max(0, Math.min(8, s / DECK)),
    i = Math.floor(u);
  return 32 - 4 * i - 4 * Math.max(0, Math.min(1, (u - i - 0.25) / 0.75));
}
export function ort(s: number, q = 0, h = 0): Vec3 {
  const a = s / R;
  return { x: MITTE + (R + q) * Math.sin(a), z: MITTE - (R + q) * Math.cos(a), y: hoehe(s) + h };
}
export function richtung(s: number, vor = 1): Vec3 {
  return { x: vor * Math.cos(s / R), y: 0, z: vor * Math.sin(s / R) };
}
export function koordinaten(p: Vec3, bei: number) {
  const x = p.x - MITTE,
    z = MITTE - p.z,
    a = Math.atan2(x, z) * R;
  return { s: a + Math.round((bei - a) / (4 * DECK)) * 4 * DECK, q: Math.hypot(x, z) - R };
}
