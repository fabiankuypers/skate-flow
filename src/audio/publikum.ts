/**
 * src/audio/publikum.ts: die Zuschauer. Leises Gemurmel, das mit der Kombo zu Anfeuern und Jubel wächst, dazu Ausrufe zu dem,
 * was der Fahrer gerade getan hat. Aufnahmen aus rummelBank.ts; ohne sie bleibt es still.
 */

import type { SimEvent } from '../core/events';
import type { SimSnapshot } from '../core/types';
import type { Schleife } from './bank';
import { NoiseLoop } from './loops';
import type { RummelBank } from './rummelBank';
import { clamp01, finite } from './synth';
import { WAHN_EINSCHLAG_S } from './voices';

/** Dieselben Schwellen wie STUFEN in render/fx/show.ts (ein Test vergleicht sie). */
export const STUFEN = [4, 8, 14, 22] as const;
export const stufeVon = (tricks: number): number => STUFEN.filter((s) => tricks >= s).length;
/** Ab so vielen Punkten jubelt jemand, ab JUBEL_VOLL tobt alles. */
const JUBEL_AB = 5000;
const JUBEL_VOLL = 200000;
/** Alle vier Schläge ein „Hey“, sobald die Kombo heiß ist. */
const HEY_SCHLAEGE = 4;
const HEY_AB = 0.4;
const ORT = 'publikum';

/** Kombostufe und Großereignis zu 0..1. */
export function wildVon(s: Pick<SimSnapshot, 'combo' | 'wahn'>): number {
  const wahn = s.wahn !== undefined && s.wahn.rest !== null;
  // Normaler Modus (keine Wahnsinn-Leiste): Die Leute bleiben gelassener.
  return wahn ? 1 : (s.wahn ? 0.85 : 0.45) * clamp01(stufeVon(finite(s.combo?.multiplier ?? 0, 0)) / 4);
}

/** Größe des Jubels 0..1, oder null unter der Schwelle. */
export function jubelVon(punkte: number): number | null {
  const p = finite(punkte, 0);
  return p < JUBEL_AB ? null : clamp01(Math.log(p / JUBEL_AB) / Math.log(JUBEL_VOLL / JUBEL_AB));
}

class Menge extends NoiseLoop {
  private readonly src: AudioBufferSourceNode;
  private readonly rate: number;
  constructor(ctx: BaseAudioContext, out: AudioNode, s: Schleife, wurf: number, rate = 1) {
    super(ctx, out);
    this.rate = rate;
    this.src = this.schleifeInto(this.out, s, wurf);
  }
  /** Aufgeregte Leute klingen etwas höher. */
  protected shape(wild: number, now: number): void {
    this.src.playbackRate.setTargetAtTime(this.rate * (0.96 + 0.1 * wild), now, 0.5);
  }
}

export class Publikum {
  private readonly bank: RummelBank;
  private murmeln: Menge | null = null;
  /** Zweimal dieselbe Aufnahme, verschieden schnell und im Wechsel: So kehrt der Pfiff darin nicht hörbar regelmäßig wieder. */
  private jubel: readonly [Menge, Menge] | null = null;
  /** Aufregung, weich nachgeführt; stoss kommt von einzelnen Taten dazu und klingt ab. */
  wild = 0;
  private stoss = 0;
  private heyT = -9;
  private raunT = -9;
  private heyTakt = 0;

  constructor(bank: RummelBank) {
    this.bank = bank;
  }

  onEvent(ctx: BaseAudioContext, out: AudioNode, e: SimEvent): void {
    const t = ctx.currentTime, b = this.bank, z = b.zufall;
    const seite = (): number => (z() * 2 - 1) * 0.6;
    if (e.type === 'comboBanked') {
      const k = jubelVon(e.final);
      if (k === null) return;
      b.spiele(ctx, out, ORT, 'jubelKlein', { pegel: 0.3 + 0.35 * k, rate: 0.96 + 0.08 * z(), seite: seite(), t: t + 0.12 });
      if (k > 0.4) b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.25 + 0.55 * k, rate: 0.98 + 0.05 * z(), t: t + 0.2 });
      this.stoss = Math.max(this.stoss, 0.3 + 0.6 * k);
    } else if (e.type === 'gap') {
      if (t - this.heyT < 1.4) return;
      this.heyT = t;
      b.spiele(ctx, out, ORT, 'hey', { pegel: 0.34, rate: 0.95 + 0.14 * z(), seite: seite(), t: t + 0.1 });
    } else if (e.type === 'bail') {
      if (t - this.raunT < 2.5) return;
      this.raunT = t;
      this.stoss = 0;
      b.spiele(ctx, out, ORT, 'raunen', { pegel: 0.55, rate: 0.93 + 0.07 * z(), t: t + 0.22 });
    } else if (e.type === 'station') {
      b.spiele(ctx, out, ORT, 'jubelKlein', { pegel: e.rest > 2 ? 0.35 : 0.45, rate: 1 + 0.06 * z(), seite: seite(), t: t + 0.15 });
      this.stoss = Math.max(this.stoss, 0.5);
    } else if (e.type === 'runde' || ((e.type === 'koenig' || e.type === 'aufgabe') && e.stand === 'sieg')) {
      // Erst staunen, dann im Einschlag der Fanfare losbrüllen.
      const da = t + WAHN_EINSCHLAG_S;
      b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.85, seite: -0.4, t: da });
      b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.7, rate: 0.91, seite: 0.45, t: da + 0.35 });
      const riesig = e.type === 'koenig' || (e.type === 'aufgabe' ? e.neu : e.amStueck);
      if (riesig) {
        b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.7, rate: 1.07, t: da + 1.1 });
        b.spiele(ctx, out, ORT, 'jubelKlein', { pegel: 0.6, rate: 1.1, seite: 0.2, t: da + 0.1 });
      }
      this.stoss = riesig ? 2 : 1.5;
    } else if (e.type === 'skateComplete') {
      b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.8, seite: -0.35, t: t + 0.1 });
      b.spiele(ctx, out, ORT, 'jubelGross', { pegel: 0.65, rate: 0.9, seite: 0.4, t: t + 0.7 });
      b.spiele(ctx, out, ORT, 'jubelKlein', { pegel: 0.5, rate: 1.05, t: t + 0.25 });
      this.stoss = 1.6;
    }
  }

  update(ctx: BaseAudioContext, out: AudioNode, s: SimSnapshot, dtS: number, takt: number, schlagS: number): void {
    if (!this.bank.hol(ctx, ORT)) return;
    this.stoss = Math.max(0, this.stoss - dtS / 5);
    const ziel = Math.max(wildVon(s), clamp01(this.stoss));
    this.wild += (ziel - this.wild) * Math.min(1, dtS / (ziel > this.wild ? 0.7 : 2.2));
    const z = this.bank.zufall, m = this.bank.schleife(ORT, 'murmeln'), j = this.bank.schleife(ORT, 'jubel');
    if (!this.murmeln && m) this.murmeln = new Menge(ctx, out, m, z());
    if (!this.jubel && j) this.jubel = [new Menge(ctx, out, j, z()), new Menge(ctx, out, j, z(), 0.87)];
    this.murmeln?.set(0.42 * (1 - 0.45 * this.wild), this.wild, 0.3);
    const w = 0.25 * Math.PI * (1 + Math.sin(ctx.currentTime * 0.47)), laut = 0.48 * Math.pow(this.wild, 1.6);
    this.jubel?.[0].set(laut * Math.cos(w), this.wild, 0.3);
    this.jubel?.[1].set(laut * Math.sin(w), this.wild, 0.3);
    // Anfeuern: Das Hey fällt auf den Schlag, etwas vorgeplant.
    const n = Math.floor(takt / HEY_SCHLAEGE) * HEY_SCHLAEGE + HEY_SCHLAEGE, in_s = (n - takt) * schlagS;
    if (this.wild < HEY_AB || n === this.heyTakt || in_s > 0.1) return;
    this.heyTakt = n;
    this.bank.spiele(ctx, out, ORT, 'hey', { pegel: 0.12 + 0.2 * this.wild, rate: 0.92 + 0.2 * z(), seite: (z() * 2 - 1) * 0.8, t: ctx.currentTime + in_s });
  }

  /** Menü: alle gehen nach Hause. */
  stop(): void {
    this.murmeln?.stop();
    this.jubel?.forEach((e) => e.stop());
    this.murmeln = this.jubel = null;
    this.wild = this.stoss = 0;
  }
}
