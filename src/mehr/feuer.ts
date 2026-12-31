/**
 * src/mehr/feuer.ts: Feuerbälle ohne Bild: wann einer entsteht, wie er fliegt, wen er trifft und was das kostet. Rein und für beide
 * Rechner gleich. Ob ein Ball trifft, entscheidet immer der Rechner des Getroffenen mit seiner eigenen Lage: Wer auf seinem
 * Bildschirm ausweicht, ist ausgewichen.
 */
import type { Vec3 } from '../core/types';
import type { LevelRaycaster } from '../levels/lib/bvh';
import { M } from './werte';

export const BAELLE_MAX = 12;
const DEG = Math.PI / 180, SCHRITT_S = 1 / 60;

/** Stufe des Tricks: 1, 2, 3 Bälle. Vorzeichen = Richtung: + nach vorn, - nach hinten. 0 = kein Feuertrick. */
export const feuerStufe = (flipId: string | null): number => {
  switch (flipId) {
    case 'impossible': return 1;
    case 'double_impossible': return 2;
    case 'triple_impossible': return 3;
    case 'pop_shove_it': return -1;
    case 'shove_it_360': return -2;
    case 'shove_it_540': return -3;
    default: return 0;
  }
};

/** Verfolgt die Flips der eigenen Figur und sagt, wann ein neuer Ball fällig ist: jeder Druck einer. */
export class Abzug {
  private stufe = 0;
  private phase = 0;
  /** Liefert die Nummer des Balls im Trick (1 bis 3, Vorzeichen = Richtung) oder 0. */
  takt(luft: boolean, flipId: string | null, flipPhase: number): number {
    const s = luft ? feuerStufe(flipId) : 0, neu = s !== 0 && (Math.sign(s) !== Math.sign(this.stufe) || Math.abs(s) > Math.abs(this.stufe) || (Math.abs(s) < Math.abs(this.stufe)) || (s === this.stufe && flipPhase < this.phase - 0.4));
    this.stufe = s;
    this.phase = flipPhase;
    return neu ? s : 0;
  }
}

/** Kraft 0..1 aus dem Wert der laufenden Kombo. */
export const kraft = (kombo: number): number => Math.min(1, Math.sqrt(Math.max(0, kombo) / M.VOLL_KOMBO));
export const radius = (k: number): number => M.RADIUS_MIN_M + (M.RADIUS_MAX_M - M.RADIUS_MIN_M) * k;
export const wirftUm = (k: number): boolean => k >= M.STURZ_AB;
/** Was ein Treffer den Getroffenen kostet. Punkte verbrennen, sie wandern nicht. Der Anteil an seinen Punkten ist die oberste Grenze, auch für den Mindestschaden. */
export const schaden = (kombo: number, punkte: number): number =>
  Math.floor(Math.max(0, Math.min(M.SCHADEN_ANTEIL * punkte, M.SCHADEN_MAX, Math.max(M.SCHADEN_MIN, M.SCHADEN * kombo))));

export interface Ball {
  /** -1 = Platz ist frei. */
  nr: number; mein: boolean;
  x: number; y: number; z: number; rx: number; rz: number; tempo: number; hoch: number;
  kraft: number; kombo: number; alter: number; rest: number;
}
export const leererBall = (): Ball => ({ nr: -1, mein: false, x: 0, y: 0, z: 0, rx: 0, rz: 1, tempo: 0, hoch: 0, kraft: 0, kombo: 0, alter: 0, rest: 0 });

/** Abschuss aus der Lage des Schützen. nr3 = 1, 2, 3 (Mitte, links, rechts), vor = nach vorn. */
export function richte(b: Ball, pos: Vec3, vel: Vec3, blick: Vec3, vor: boolean, nr3: number, kombo: number): void {
  const h = Math.hypot(vel.x, vel.z), l = Math.hypot(blick.x, blick.z) || 1, s = vor ? 1 : -1, dx = h > 1.5 ? vel.x / h : blick.x / l, dz = h > 1.5 ? vel.z / h : blick.z / l;
  const w = (nr3 === 2 ? 1 : nr3 === 3 ? -1 : 0) * M.FAECHER_GRAD * DEG, c = Math.cos(w), n = Math.sin(w);
  b.rx = s * (dx * c - dz * n); b.rz = s * (dx * n + dz * c);
  b.tempo = vor ? h + M.TEMPO_VOR : M.TEMPO_ZURUECK;
  b.kraft = kraft(kombo); b.kombo = kombo; b.hoch = 0; b.alter = 0; b.rest = 0;
  b.x = pos.x + b.rx * 0.9; b.y = pos.y + M.BRUST_M; b.z = pos.z + b.rz * 0.9;
}

const o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
export type Flug = 'fliegt' | 'wand' | 'aus';

/** Liegt p vor dem Ball, nah genug und im Lenkkegel? */
export function lenkbar(b: Ball, p: Vec3): boolean {
  const x = p.x - b.x, z = p.z - b.z, weit = Math.hypot(x, z);
  return weit > 0.01 && weit < M.LENK_WEIT_M && b.rx * x + b.rz * z >= weit * Math.cos(M.LENK_KEGEL_GRAD * DEG);
}

/** Ein fester Schritt. ziel = Fußpunkt des Gegners oder null. */
function schritt(b: Ball, ray: LevelRaycaster, ziel: Vec3 | null): Flug {
  b.alter += SCHRITT_S;
  if (b.alter >= M.LEBEN_S) return 'aus';
  const D = SCHRITT_S, r = radius(b.kraft);
  let sollY = NaN;
  if (ziel) {
    const zx = ziel.x - b.x, zz = ziel.z - b.z, weit = Math.hypot(zx, zz);
    if (weit > 0.01 && weit < M.LENK_WEIT_M) {
      const quer = (b.rx * zz - b.rz * zx) / weit, laengs = (b.rx * zx + b.rz * zz) / weit, w = Math.atan2(quer, laengs);
      if (Math.abs(w) <= M.LENK_KEGEL_GRAD * DEG) {
        if (weit > M.LENK_AB_M) {
          const g = Math.max(-1, Math.min(1, w / (M.LENK_GRAD_S * DEG * D))) * M.LENK_GRAD_S * DEG * D, c = Math.cos(g), s = Math.sin(g), x = b.rx * c - b.rz * s;
          b.rz = b.rx * s + b.rz * c; b.rx = x;
        }
        // Höhe des Ziels nur grob halten: Ein Sprung hebt einen über den Ball.
        sollY = ziel.y + M.BRUST_M;
      }
    }
  }
  // Boden unter dem Ball: Er folgt ihm in Brusthöhe, solange er kein höheres oder tieferes Ziel hat.
  o.x = b.x; o.y = b.y + 0.2; o.z = b.z; d.x = 0; d.y = -1; d.z = 0;
  const unten = ray.raycast(o, d, 6), boden = unten && Math.abs(unten.normal.y) > 0.35 ? unten.point.y + Math.max(M.BRUST_M, r + 0.05) : NaN;
  if (Number.isNaN(sollY)) sollY = Number.isNaN(boden) ? b.y - 3 * D : boden;
  const hoch = Math.max(-M.STEIG_M_S, Math.min(M.STEIG_M_S, (sollY - b.y) * 6));
  b.hoch += (hoch - b.hoch) * Math.min(1, D * 10);
  let y = b.y + b.hoch * D;
  if (!Number.isNaN(boden) && y < boden - 0.25) y = Math.min(boden, y + 14 * D);
  // Vor ihm: Rampen hebt es ihn hinauf, an Wänden zerplatzt er.
  const w = b.tempo * D;
  o.x = b.x; o.y = y; o.z = b.z; d.x = b.rx; d.y = 0; d.z = b.rz;
  const vorn = ray.raycast(o, d, w + 0.3);
  if (vorn) {
    if (Math.abs(vorn.normal.y) < 0.35) { b.x += b.rx * Math.max(0, vorn.distance - 0.1); b.z += b.rz * Math.max(0, vorn.distance - 0.1); b.y = y; return 'wand'; }
    y += w * Math.min(3, Math.sqrt(1 - vorn.normal.y * vorn.normal.y) / Math.abs(vorn.normal.y)) + 0.05;
  }
  b.x += b.rx * w; b.z += b.rz * w; b.y = y;
  return 'fliegt';
}

/** Berührt der Ball auf dem Weg von (ax, ay, az) hierher den Körper über dem Fußpunkt p? */
export function beruehrt(ax: number, ay: number, az: number, b: Ball, p: Vec3, oben: Vec3): boolean {
  const r = radius(b.kraft) + M.KOERPER_M;
  // Körpermitte und eine Strecke von den Knien zur Schulter entlang der eigenen Hochachse, gegen die Strecke des Balls.
  for (let i = 0; i < 3; i++) {
    const h = 0.4 + i * 0.5, kx = p.x + oben.x * h, ky = p.y + oben.y * h, kz = p.z + oben.z * h;
    const ex = b.x - ax, ey = b.y - ay, ez = b.z - az, l2 = ex * ex + ey * ey + ez * ez, f = l2 > 0 ? Math.max(0, Math.min(1, ((kx - ax) * ex + (ky - ay) * ey + (kz - az) * ez) / l2)) : 0;
    const mx = ax + ex * f - kx, my = ay + ey * f - ky, mz = az + ez * f - kz;
    if (mx * mx + my * my + mz * mz <= r * r) return true;
  }
  return false;
}

/** Rückt einen Ball um dt vor (in festen Schritten). treffer wird nach jedem Schritt gefragt; true beendet den Flug. */
export function fliege(b: Ball, dt: number, ray: LevelRaycaster, ziel: Vec3 | null, treffer: ((ax: number, ay: number, az: number, b: Ball) => boolean) | null): Flug | 'treffer' {
  b.rest = Math.min(0.25, b.rest + dt);
  while (b.rest >= SCHRITT_S) {
    b.rest -= SCHRITT_S;
    const { x, y, z } = b, f = schritt(b, ray, ziel);
    if (treffer?.(x, y, z, b)) return 'treffer';
    if (f !== 'fliegt') return f;
  }
  return 'fliegt';
}

/** Nimmt nur so viele fremde Schüsse an, wie das Spiel wirklich hergibt: drei je Trick, und jeder Trick braucht einen Sprung. */
export class SchussWaechter {
  private vorrat = 6;
  private um = 0;
  private letzte = -1;
  erlaubt(nr: number, jetzt: number): boolean {
    if (nr <= this.letzte && this.letzte - nr < 32768) return false; // schon gesehen oder wiederholt
    this.vorrat = Math.min(6, this.vorrat + Math.max(0, jetzt - this.um) / 250);
    this.um = jetzt;
    if (this.vorrat < 1) return false;
    this.vorrat -= 1;
    this.letzte = nr;
    return true;
  }
  /** Neue Sitzung, neue Zählung. Der Vorrat bleibt: Sonst füllte ihn jede erfundene Sitzung wieder auf. */
  leere(): void { this.letzte = -1; }
}
