/**
 * src/levels/lib/rinne.ts: die Rinne, eine Halfpipe entlang einer Raumkurve. Flacher Boden, beidseits eine Hohlkehle bis zur Lippe; an den
 * Enden wachsen die Wände aus dem Boden, damit man geradeaus hinein- und hinausrollt. Fläche und Lippen kommen aus denselben Punkten.
 */
import type { Vec3 } from '../../core/types';
import { TUNING } from '../../core/tuning';
import type { RinnePrim } from '../types';
import { norm3 } from '../../core/math';

export interface RinnenPunkt { readonly p: Vec3; readonly n: Vec3; /** Quer 0 (links) bis 1 (rechts), nach Bogenlänge. */ readonly q: number }
export interface RinnenSchnitt {
  /** Fahrfläche von der linken zur rechten Lippe. */
  readonly innen: readonly RinnenPunkt[];
  /** Außenhaut in derselben Reihenfolge. */
  readonly aussen: readonly Vec3[];
  readonly along: number;
  readonly wand: number;
  readonly t: Vec3;
}
const DICK = 0.3;
const weich = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Anteil der Wandhöhe an der Stelle s einer Bahn der Länge l. */
const anteil = (p: RinnePrim, s: number, l: number): number => Math.min(p.anlauf[0] > 0 ? weich(s / p.anlauf[0]) : 1, p.anlauf[1] > 0 ? weich((l - s) / p.anlauf[1]) : 1);

export function rinnenSchnitte(p: RinnePrim): RinnenSchnitt[] {
  const c = p.mitte, n = c.length, R = p.radius, halb = p.breite / 2;
  const along = [0];
  for (let i = 1; i < n; i++) along.push(along[i - 1]! + Math.hypot(c[i]!.x - c[i - 1]!.x, c[i]!.y - c[i - 1]!.y, c[i]!.z - c[i - 1]!.z));
  const l = along[n - 1]!, segs = Math.ceil(90 / TUNING.LEVELS_ARC_SEG_DEG);
  return c.map((o, i) => {
    const a = c[Math.max(0, i - 1)]!, b = c[Math.min(n - 1, i + 1)]!, t = norm3({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
    // m zeigt nach rechts, w ist die Bahnnormale: Der Querschnitt steht senkrecht auf der Fahrtrichtung.
    const mh = Math.hypot(t.x, t.z), m = { x: -t.z / mh, y: 0, z: t.x / mh }, w = { x: -t.x * t.y / mh, y: mh, z: -t.z * t.y / mh };
    const h = Math.max(0.02, p.wand * anteil(p, along[i]!, l)), ende = Math.acos(Math.max(-1, 1 - h / R));
    // Immer gleich viele Punkte je Schnitt, auch wo die Wand noch niedrig ist.
    const kehle = Array.from({ length: segs + 1 }, (_, j) => { const th = ende * (j / segs); return { u: R * Math.sin(th), h: R - R * Math.cos(th), nu: Math.sin(th), nh: Math.cos(th), s: R * th }; });
    const quer = [...[...kehle].reverse().map((e) => ({ o: -halb - e.u, h: e.h, no: e.nu, nh: e.nh, s: -halb - e.s })), ...[-0.5, 0, 0.5].map((f) => ({ o: halb * f, h: 0, no: 0, nh: 1, s: halb * f })), ...kehle.map((e) => ({ o: halb + e.u, h: e.h, no: -e.nu, nh: e.nh, s: halb + e.s }))];
    const S = halb + kehle[segs]!.s;
    const P = (q: number, y: number): Vec3 => ({ x: o.x + m.x * q + w.x * y, y: o.y + w.y * y, z: o.z + m.z * q + w.z * y });
    return {
      innen: quer.map((e) => ({ p: P(e.o, e.h), n: { x: m.x * e.no + w.x * e.nh, y: w.y * e.nh, z: m.z * e.no + w.z * e.nh }, q: (e.s + S) / (2 * S) })),
      aussen: quer.map((e) => P(e.o - e.no * DICK, e.h - e.nh * DICK)),
      along: along[i]!, wand: h, t,
    };
  });
}

/** Die beiden Lippen, links und rechts in Fahrtrichtung, soweit die Wand steil genug zum Hochfliegen ist. */
export function rinnenLippen(p: RinnePrim): [Vec3[], Vec3[]] {
  const s = rinnenSchnitte(p).filter((e) => e.wand > p.wand * 0.25);
  return [s.map((e) => e.innen[0]!.p), s.map((e) => e.innen[e.innen.length - 1]!.p)];
}
