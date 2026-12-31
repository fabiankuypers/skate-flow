/**
 * src/look/weit/mengeLeben.ts: was in den Köpfen der Zuschauer vorgeht, ohne Bild und ohne three. Jede Person dreht sich federnd zum Fahrer,
 * lässt sich von seiner Kombo anstecken und bekommt von jeder Tat eine Welle ab, die vom Ort der Tat nach außen läuft.
 * Das Ergebnis steht in `wandel` (vier Texel je Person, Bedeutung in mengeMensch.ts).
 */
import type { Rummel } from './rummel';
import { dreh, weich } from './mengeNetz';
import { Schubser, type Boden } from './mengeSchubs';

export interface Kopf {
  readonly x: number; readonly y: number; readonly z: number;
  /** Blick in Ruhe (0 = Süden) und Zufallszahl 0..1. */
  readonly yaw: number; readonly ph: number;
  readonly sitzt: boolean;
  /** Sitzt auf einem Stuhl und bleibt auch bei Tricks sitzen. */
  readonly stuhl?: boolean;
  /** Dreht im Großereignis Runden. */
  readonly rennt: boolean;
}
/** Welle läuft mit diesem Tempo (m/s) nach außen. */
export const WELLE_MS = 30;
const NAH = 45, FERN = 95;
/** Zahlen je Person in `wandel`. */
export const W = 16;
interface Welle { /** 1 = Tat des Spielers, 2 = des Gegners. */ wer: 1 | 2; n: number; x: number; y: number; z: number; t: number; k: number; weit: number }

/** Wucht und Vorzeichen einer Tat: plus = Jubel, minus = Schreck. 0 = lässt kalt. */
export function wucht(art: string, kraft: number): number {
  switch (art) {
    case 'bank': return 0.55 + 0.45 * kraft;
    case 'gap': return 0.6 + 0.4 * kraft;
    case 'schleuder': return 0.6;
    case 'landung': return kraft < 0.15 ? 0 : 0.12 + 0.4 * kraft;
    case 'sturz': return -(0.65 + 0.35 * kraft);
    case 'krach': return -(0.35 + 0.3 * kraft);
    default: return 0;
  }
}

export class Menge {
  readonly wandel: Float32Array;
  readonly schubser: Schubser;
  private readonly leute: readonly Kopf[];
  private readonly vYaw: Float32Array;
  private readonly vKopf: Float32Array;
  /** Letzte Welle, die eine Person schon erreicht hat. */
  private readonly gesehen: Int32Array;
  private readonly wellen: Welle[] = Array.from({ length: 4 }, () => ({ wer: 1, n: 0, x: 0, y: 0, z: 0, t: -99, k: 0, weit: 0 }));
  private nr = 0;
  private tatN = -1;
  private tatG = -1;
  private ola = -1;
  private t = Number.NaN;

  constructor(leute: readonly Kopf[], boden: Boden = () => null) {
    this.leute = leute;
    this.schubser = new Schubser(leute, boden);
    this.wandel = new Float32Array(leute.length * W);
    this.vYaw = new Float32Array(leute.length);
    this.vKopf = new Float32Array(leute.length);
    this.gesehen = new Int32Array(leute.length);
    leute.forEach((p, i) => { this.wandel[i * W] = p.yaw; this.wandel[i * W + 4] = 99; });
  }

  private welle(x: number, y: number, z: number, t: number, k: number, weit: number, wer: 1 | 2 = 1): void {
    const w = this.wellen[this.nr++ % this.wellen.length]!;
    w.wer = wer; w.n = this.nr; w.x = x; w.y = y; w.z = z; w.t = t; w.k = k; w.weit = weit;
  }

  schritt(r: Rummel): void {
    const sprung = !(Math.abs(r.t - this.t) < 1), dt = sprung ? 0 : Math.min(0.1, Math.max(0, r.t - this.t)), d = this.wandel;
    this.t = r.t;
    if (sprung) { this.vYaw.fill(0); this.vKopf.fill(0); for (const w of this.wellen) w.t = -99; for (let i = 0; i < this.leute.length; i++) d[i * W + 4] = 99; }
    if (r.tat.n !== this.tatN) {
      const k = wucht(r.tat.art, r.tat.kraft);
      if (k !== 0 && this.tatN !== -1 && Math.abs(r.t - r.tat.t) < 3) this.welle(r.tat.x, r.tat.y, r.tat.z, r.tat.t, k, 30 + 110 * Math.abs(k));
      this.tatN = r.tat.n;
    }
    const f = r.fans;
    if (f && f.tat.n !== this.tatG) {
      const k = wucht(f.tat.art, f.tat.kraft);
      if (k !== 0 && this.tatG !== -1 && Math.abs(r.t - f.tat.t) < 3) this.welle(f.tat.x, f.tat.y, f.tat.z, f.tat.t, k, 30 + 110 * Math.abs(k), 2);
      this.tatG = f.tat.n;
    }
    // Ist die Stimmung oben, geht alle sechzehn Schläge von selbst eine La-Ola durch die Ränge
    const o = Math.floor(r.takt / 16);
    if (o !== this.ola) { if (this.ola >= 0 && !f && r.wild > 0.6 && !sprung) this.welle(r.x, r.y, r.z, r.t, 0.5, 90); this.ola = o; }
    this.schubser.schritt(r);
    const teil = dt > 0.034 ? 3 : 1, h = dt / teil;
    for (let i = 0; i < this.leute.length; i++) {
      const p = this.leute[i]!, g = this.schubser.wer[i]!, weg = g.phase !== 'ruhe', q = i * W, rang = p.ph * 97.31 - Math.floor(p.ph * 97.31);
      // Turnier: 1 = sieht dem Spieler zu, 2 = dem Gegner, 0 = keinem. Jeder hat seinen festen Platz in der Reihe, so drehen sich die Köpfe nacheinander um.
      const wem = !f || rang < f.spieler ? 1 : rang > 1 - f.gegner ? 2 : 0, dx = (f && wem === 2 ? f.gx : r.x) - p.x, dy = (f && wem === 2 ? f.gy : r.y) - p.y, dz = (f && wem === 2 ? f.gz : r.z) - p.z, weit = Math.hypot(dx, dy, dz);
      const auf = f ? 1 - weich(FERN - 25, FERN, weit) : 1 - weich(NAH - 9, NAH, weit), wild = f ? (wem === 1 ? f.hitze : wem === 2 ? f.hitzeG : 0) : r.wild, wahn = r.wahn, renn = p.rennt && !weg ? weich(0.25, 0.8, wahn) : 0;
      // Reaktion: die Front erreicht nahe Leute zuerst, jeder zögert etwas anders
      d[q + 4] = Math.min(99, d[q + 4]! + dt);
      for (const w of this.wellen) {
        if (w.n <= this.gesehen[i]! || r.t < w.t) continue;
        const l = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z);
        if (r.t < w.t + l / WELLE_MS + p.ph * 0.16) continue;
        this.gesehen[i] = Math.max(this.gesehen[i]!, w.n);
        if (l > w.weit || (f && w.wer !== wem)) continue;
        const k = w.k * (1 - 0.45 * (l / w.weit)), alt = d[q + 5]! * (d[q + 4]! < 1.6 ? 1 : 0);
        // Wer gerade selbst dran ist, erschrickt nicht über andere
        if (Math.abs(k) < Math.abs(alt) * 0.75 || (weg && k < 0)) continue;
        d[q + 4] = r.t - (w.t + l / WELLE_MS + p.ph * 0.16);
        d[q + 5] = k;
      }
      if (g.gestossen) { d[q + 4] = 0; d[q + 5] = 0; } else if (g.freut) { d[q + 4] = 0; d[q + 5] = 0.75; }
      // Aufregung: jeder steckt sich verschieden schnell an
      const wz = (g.laune > 0 ? 0.1 : 1) * Math.min(1, Math.max(wild * (0.72 + 0.5 * p.ph), wahn) * (0.55 + 0.45 * Math.max(auf, wahn)));
      d[q + 3] = sprung ? wz : d[q + 3]! + (wz - d[q + 3]!) * (1 - Math.exp(-dt * (1.2 + 3 * p.ph)));
      const steht = p.stuhl ? (weg ? 0 : 2) : p.sitzt && !weg && d[q + 3]! < 0.4 && !(d[q + 4]! < 2.4 && Math.abs(d[q + 5]!) > 0.3) ? 1 : 0;
      d[q + 7] = sprung ? steht : d[q + 7]! + (steht - d[q + 7]!) * (1 - Math.exp(-dt * (steht ? 2.2 : 7)));
      d[q + 6] = sprung ? renn : d[q + 6]! + (renn - d[q + 6]!) * (1 - Math.exp(-dt * 4));
      // Körper und Kopf: Federn mit etwas Nachschwingen, der Kopf ist schneller
      const zu = Math.atan2(dx, dz) + (wem === 0 ? Math.PI + 1.1 * (p.ph - 0.5) : 0), sitz = Math.min(1, d[q + 7]!);
      let ziel = p.yaw + 0.25 * Math.sin(r.t * 0.23 + p.ph * 40) * (1 - auf);
      if (auf > 0) ziel = p.yaw + dreh(zu - p.yaw) * auf * (1 - 0.75 * sitz);
      const lauf = r.t * (2.6 + p.ph) * (p.ph > 0.5 ? 1 : -1) + p.ph * 20;
      if (d[q + 6]! > 0.4 && !weg) ziel = lauf + (p.ph > 0.5 ? Math.PI / 2 : -Math.PI / 2);
      if (g.phase === 'heim') ziel = g.heim;
      if (sprung) { d[q] = ziel; } else for (let s = 0; s < teil; s++) {
        const f = d[q + 6]! > 0.4 ? 120 : 26 + 20 * p.ph;
        this.vYaw[i]! += (dreh(ziel - d[q]!) * f - this.vYaw[i]! * 1.25 * Math.sqrt(f)) * h;
        d[q]! += this.vYaw[i]! * h;
      }
      const schau = auf > 0 && wem !== 0 ? auf * dreh(zu - d[q]!) : 0, um = (1 - auf) * 0.55 * Math.sin(r.t * 0.37 + p.ph * 50) * Math.sin(r.t * 0.13 + p.ph * 23), kz = Math.max(-1.2, Math.min(1.2, schau + um));
      if (sprung) d[q + 1] = kz; else for (let s = 0; s < teil; s++) { this.vKopf[i]! += ((kz - d[q + 1]!) * 90 - this.vKopf[i]! * 14) * h; d[q + 1]! += this.vKopf[i]! * h; }
      // Wer nicht zusieht, starrt aufs Telefon oder redet mit den Nachbarn.
      const nick = wem === 0 ? (rang > 0.55 ? 0.5 : 0.08) : auf * Math.max(-0.65, Math.min(0.65, -Math.atan2(dy, Math.max(2, Math.hypot(dx, dz)))));
      d[q + 2] = sprung ? nick : d[q + 2]! + (nick - d[q + 2]!) * (1 - Math.exp(-dt * 9));
      const kreis = weg ? 0 : 0.26 * d[q + 6]!;
      d[q + 8] = Math.sin(lauf) * kreis; d[q + 9] = Math.cos(lauf) * kreis; d[q + 10] = auf;
      if (g.geht > 0) d[q + 6] = 0.5 * g.geht;
      d[q + 8]! += g.dx; d[q + 9]! += g.dz; d[q + 11] = g.dy; d[q + 12] = g.spin; d[q + 13] = g.kipp; d[q + 14] = g.laune;
    }
  }
}
