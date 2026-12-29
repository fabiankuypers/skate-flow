/**
 * src/flow/balance.ts: ein Balance-Modell für Manual, Grind und Lip (instabiles Pendel, 60 Hz).
 * Der Zeiger läuft von -4000 bis +4000, darüber hinaus fällt man. Je länger man in einer Kombo
 * balanciert, desto nervöser wird er; Zeit, Lage und Schwung bleiben innerhalb der Kombo erhalten.
 */
import type { Rng } from '../core/rng';
import { TUNING as T } from '../core/tuning';

export type BalanceKind = 'manual' | 'grind' | 'lip';
export const NEEDLE_MAX = 4000;

interface Memory {
  time: number;
  lean: number;
  dir: number;
  cheese: number;
  /** Schon einmal in dieser Kombo benutzt. */
  used: boolean;
}

const fresh = (): Memory => ({ time: 0, lean: 0, dir: 0, cheese: 0, used: false });

/** Übernahme beim Neustart in derselben Kombo: [Schwung, Lage]. */
const REPEAT: Record<BalanceKind, readonly [number, number]> = { manual: [0.25, 0.8], grind: [0.2, 0.55], lip: [1, 1] };
const MIN_DIR: Record<BalanceKind, number> = { manual: 5, grind: 5, lip: 10 };
const CHEESE_FRAMES: Record<BalanceKind, number> = { manual: 100, grind: 30, lip: 180 };

const cheeseOf = (k: BalanceKind): number => (k === 'manual' ? T.F_BAL_CHEESE_MANUAL : k === 'grind' ? T.F_BAL_CHEESE_GRIND : T.F_BAL_CHEESE_LIP);

export class Balance {
  private mem: Record<BalanceKind, Memory> = { manual: fresh(), grind: fresh(), lip: fresh() };
  private kind: BalanceKind | null = null;
  private heldFrames = 0;
  private lastRail: string | null = null;

  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  get active(): BalanceKind | null {
    return this.kind;
  }

  /** -1..1 für die Anzeige. */
  get needle(): number {
    return this.kind ? Math.max(-1, Math.min(1, this.mem[this.kind].lean / NEEDLE_MAX)) : 0;
  }

  /** Sekunden, die in dieser Kombo schon balanciert wurden (Test und Anzeige). */
  time(kind: BalanceKind): number {
    return this.mem[kind].time;
  }

  start(kind: BalanceKind, bias: 1 | -1 | 0, railId: string | null = null): void {
    const m = this.mem[kind];
    const rnd = kind === 'manual' ? T.F_BAL_RND_MANUAL : kind === 'grind' ? T.F_BAL_RND_GRIND : T.F_BAL_RND_LIP;
    const sign = bias !== 0 ? bias : this.rng.sign();
    const [kDir, kLean] = REPEAT[kind];
    if (m.used) {
      if (railId !== null) {
        if (railId === this.lastRail) m.time += T.F_BAL_SAME_RAIL_S;
        else {
          m.time = Math.max(0, m.time - T.F_BAL_NEW_RAIL_S);
          m.cheese = 0;
        }
      }
      m.dir *= kDir;
      m.lean *= kLean;
      m.lean += m.cheese * (m.lean >= 0 ? 1 : -1);
      if (Math.abs(m.lean) > NEEDLE_MAX * 0.9) m.lean = Math.sign(m.lean) * NEEDLE_MAX * 0.9;
    }
    if (Math.abs(m.dir) < rnd) m.dir = sign * rnd;
    m.cheese = cheeseOf(kind);
    m.used = true;
    if (railId !== null) this.lastRail = railId;
    this.kind = kind;
    this.heldFrames = 0;
  }

  /** Neuer Trick im selben Manual: Der Schwung fängt sich halb, die Zeit läuft weiter. */
  fange(): void {
    if (!this.kind) return;
    const m = this.mem[this.kind];
    m.dir *= 0.4;
    m.lean *= 0.55;
    this.heldFrames = 0;
  }

  /** Kinozeitlupe: Lage und Schwung klingen aus, niemand kippt mitten in der Szene um. */
  beruhige(): void {
    if (!this.kind) return;
    const m = this.mem[this.kind];
    m.lean *= 0.94;
    m.dir *= 0.94;
  }

  /** Nach einem verrückten Flug: Er kommt frisch auf der Leine an und hat Zeit, sich zu orientieren. */
  erhole(): void {
    if (!this.kind) return;
    const m = this.mem[this.kind];
    m.time = Math.min(m.time * 0.4, 6);
    m.lean = m.cheese = 0;
    m.dir = Math.sign(m.dir || 1) * Math.min(Math.abs(m.dir), 5);
  }

  stop(): void {
    this.kind = null;
  }

  /** Kombo zu Ende: alles vergessen. */
  reset(): void {
    this.mem = { manual: fresh(), grind: fresh(), lip: fresh() };
    this.kind = null;
    this.lastRail = null;
  }

  /** Ein 60-Hz-Bild. press: -1 = links/hoch, +1 = rechts/runter. true = heruntergefallen. */
  frame(press: -1 | 0 | 1, ruhe = 1): boolean {
    if (!this.kind) return false;
    const m = this.mem[this.kind];
    const rate = this.kind === 'manual' ? T.F_BAL_RATE_MANUAL : this.kind === 'grind' ? T.F_BAL_RATE_GRIND : T.F_BAL_RATE_LIP;
    m.cheese = Math.max(0, m.cheese - cheeseOf(this.kind) / CHEESE_FRAMES[this.kind]);
    m.time += ruhe / 60;
    this.heldFrames += 1;
    const inst = 1 + m.time * rate;
    m.lean += m.lean * T.F_BAL_GRAV * inst;
    m.lean += m.dir * inst;
    if (press !== 0) {
      // Anfangs schadet eine noch gehaltene falsche Richtung (vom Trick) kaum.
      const worse = Math.sign(m.lean) === press;
      const ramp = worse && T.F_BAL_RAMP_MS > 0 ? Math.min(1, (this.heldFrames * (1000 / 60)) / T.F_BAL_RAMP_MS) : 1;
      m.dir += press * T.F_BAL_ACC * ramp;
    } else {
      const s = m.dir >= 0 ? 1 : -1;
      if (Math.abs(m.dir) < MIN_DIR[this.kind]) m.dir = s * Math.max(1, this.rng.next() * MIN_DIR[this.kind] * 2);
      else m.dir += s * this.rng.next() * 0.5;
    }
    return Math.abs(m.lean) > NEEDLE_MAX;
  }
}
