/**
 * Zielsprung: Wer vom Rail seitlich abspringt, will meistens auf das nächste Rail.
 * Liegt auf der gedrückten Seite eines in Reichweite, dreht der Absprung genau dorthin.
 * Höhe und Dauer des Sprungs bleiben, wie sie sind. Ohne Ziel ändert sich nichts.
 */
import type { Vec3 } from '../core/types';
import type { BuiltRail } from '../levels/types';

export interface ZielWerte {
  /** Schwerkraft in der Luft. */
  g: number;
  /** So weit darf der Absprung höchstens drehen, in Grad. */
  maxGrad: number;
  /** Lieblingswinkel: schräg nach vorn klein, ganz zur Seite groß. */
  wunschGrad: number;
  /** Fangradius der Grind-Taste. Was der gewöhnliche Sprung damit trifft, braucht keine Hilfe. */
  fang: number;
}

export interface Ziel {
  v: Vec3;
  rail: BuiltRail;
  punkt: Vec3;
  grad: number;
  t: number;
}

/** Trifft ein Strahl von a nach b etwas Festes? */
export type Zu = (a: Vec3, b: Vec3) => boolean;

const HOCH = 0.12;

/**
 * v: Geschwindigkeit am Rail, vy: Sprungkraft nach oben, side: 1 = links, -1 = rechts.
 * gerade: Geschwindigkeit des gewöhnlichen Seitensprungs, für den Vergleich.
 */
export const zielsprung = (rails: readonly BuiltRail[], pos: Vec3, v: Vec3, gerade: Vec3, side: 1 | -1, eigen: string, w: ZielWerte, zu: Zu): Ziel | null => {
  const tempo = Math.hypot(v.x, v.z), vy = gerade.y;
  if (tempo < 4) return null;
  const dx = v.x / tempo, dz = v.z / tempo;
  const reihe: { z: Ziel; kosten: number }[] = [];
  for (const r of rails) {
    if (r.id === eigen) continue;
    for (const s of r.segments) {
      const n = Math.max(1, Math.ceil(s.length / 0.6));
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = s.a.x + (s.b.x - s.a.x) * k, y = s.a.y + (s.b.y - s.a.y) * k, z = s.a.z + (s.b.z - s.a.z) * k;
        const wx = x - pos.x, wz = z - pos.z, weg = Math.hypot(wx, wz);
        if (weg < 1.2 || weg > tempo * 1.2) continue;
        // Wann der Sprung im Fallen auf dieser Höhe ist.
        const wurzel = vy * vy - 2 * w.g * (y + HOCH - pos.y);
        if (wurzel < 0) continue;
        const t = (vy + Math.sqrt(wurzel)) / w.g;
        if (t < 0.2 || t > 1.15) continue;
        const e = { x: gerade.x * t - wx, z: gerade.z * t - wz };
        const u = s.tangent, uh = Math.hypot(u.x, u.z);
        if (uh < 0.3) continue;
        const laengs = (wx * u.x + wz * u.z) / (weg * uh), dot = Math.abs(laengs);
        // Der gewöhnliche Sprung trifft schon: so lassen.
        if (Math.hypot(e.x, e.z) * (2 - dot) < w.fang * 0.8) return null;
        const vor = (wx * dx + wz * dz) / weg, grad = (Math.acos(Math.max(-1, Math.min(1, vor))) * 180) / Math.PI;
        // Links von der Fahrt ist, wo die Drehung um die Hochachse positiv ist.
        if ((wx * dz - wz * dx) * side <= 0 || grad < 4 || grad > w.maxGrad || dot < 0.5) continue;
        const f = weg / t / tempo;
        if (f < 0.7 || f > 1.08) continue;
        const l = s.start + s.length * k, rest = r.closed ? 99 : laengs >= 0 ? r.length - l : l;
        if (rest < 2.5) continue;
        const kosten = Math.abs(grad - w.wunschGrad) * 0.09 + Math.abs(1 - f) * 4 + (1 - dot) * 3 + Math.max(0, 6 - rest) * 0.15 + (r.kind === 'coping' ? 0.8 : 0);
        reihe.push({ kosten, z: { v: { x: wx / t, y: vy, z: wz / t }, rail: r, punkt: { x, y, z }, grad, t } });
      }
    }
  }
  reihe.sort((a, b) => a.kosten - b.kosten);
  // Freie Bahn für Füße und Brust, die besten zuerst. Zwölf Versuche genügen.
  for (const e of reihe.slice(0, 12)) {
    let frei = true;
    for (const h of [0.12, 1]) {
      let a = { x: pos.x, y: pos.y + h, z: pos.z };
      for (let i = 1; i <= 4 && frei; i++) {
        const t = (e.z.t * i) / 4 - (i === 4 ? 0.03 : 0), b = { x: pos.x + e.z.v.x * t, y: pos.y + h + vy * t - (w.g / 2) * t * t, z: pos.z + e.z.v.z * t };
        if (zu(a, b)) frei = false;
        a = b;
      }
    }
    if (frei) return e.z;
  }
  return null;
};
