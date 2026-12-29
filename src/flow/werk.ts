/** Werkhalle. Ein gemeinsamer Takt für den Einsatz im Fahrkern, das Warnsignal und den Kran. */
import type { Vec3 } from '../core/types';
import { TUNING as T } from '../core/tuning';
import type { BuiltCollider } from '../levels/types';
import { createCollisionWorld, type CollisionWorld } from '../sim/collision';

export type WerkPlan = 'still' | 'band' | 'wechsel' | 'zurueck' | 'pogo' | 'eins' | 'zwei' | 'finale';
export type Feld = 49 | 71;
export interface WerkStand {
  readonly feld: Feld | null;
  readonly ziel: Feld;
  readonly warnung: boolean;
  readonly flug: number;
  readonly zeit: number;
  /** Zieltempo des Einzugsbands. Im Pogo-Auftrag läuft es gemütlich, sonst ist es ein Beschleuniger. */
  readonly tempo: number;
}
export function kran(plan: WerkPlan, t: number): WerkStand {
  const fest = plan === 'still' || plan === 'band',
    probe = plan === 'wechsel' || plan === 'zurueck' || plan === 'pogo',
    schnell = plan === 'zwei';
  // Breakers erster Umbau startet zur Halbzeit. Danach verkürzt sich der Takt.
  if(plan==='finale'){
    const ab=15, takt=7, i=t<ab?0:1+Math.floor((t-ab)/takt), seit=i?(t-ab)%takt:t;
    const ziel:Feld=i%2?71:49, flug=i?Math.min(1,seit/T.STORY_UMBAU):1;
    const warnung=seit >= (i?takt:ab)-T.STORY_FAUST;
    return {feld:flug===1?ziel:null,ziel:warnung?(ziel===49?71:49):ziel,warnung,flug,zeit:t,tempo:T.F_SCHUB_TEMPO*(i?1.18:1)};
  }
  const dauer = schnell ? T.STORY_KRAN_ZWEI : T.STORY_KRAN_EINS;
  const i = fest ? 0 : probe ? (plan === 'zurueck' ? 2 : 1) : Math.floor(t / dauer);
  const seit = fest ? Infinity : probe ? t : t - i * dauer;
  const ziel: Feld = i % 2 ? 71 : 49;
  const flug = i === 0 ? 1 : Math.min(1, seit / T.STORY_UMBAU);
  const warnung = !fest && !probe && seit >= dauer - T.STORY_FAUST;
  return {
    feld: flug === 1 ? ziel : null,
    ziel: warnung ? (ziel === 49 ? 71 : 49) : ziel,
    warnung,
    flug,
    zeit: t,
    tempo: plan === 'pogo' ? T.STORY_BAND_POGO : T.F_SCHUB_TEMPO,
  };
}
/** Die beiden Beschleuniger der Halle: Welche Richtung (x) schießt hier? Sie laufen in jedem Lauf und jedem Auftrag. */
export function antrieb(p: { readonly x: number; readonly z: number }): -1 | 0 | 1 {
  if (p.x >= 22 && p.x <= 54 && Math.abs(p.z - 60) <= 4) return 1;
  if (p.x >= 68 && p.x <= 116 && Math.abs(p.z - 92) <= 4) return -1;
  return 0;
}
// Die Seiten laufen zur Ebene hin aus. Dieselben Dreiecke gehen an die Grafik und an die Kollision.
export function keil(z: number): number[] {
  const a = [84, 0, z - 4],
    b = [84, 0, z + 4],
    c = [90, 1.4, z - 3],
    d = [90, 1.4, z + 3],
    e = [96, 0, z - 4],
    f = [96, 0, z + 4];
  return [a, b, c, b, d, c, c, d, e, d, f, e, a, c, e, b, f, d].flat();
}
function einsatz(b: BuiltCollider, z: Feld): CollisionWorld {
  const p = keil(z),
    n = b.triangleCount + p.length / 9;
  const positions = new Float32Array(n * 9);
  positions.set(b.positions);
  positions.set(p, b.positions.length);
  const triTag = new Uint8Array(n),
    triSurface = new Uint16Array(n);
  triTag.set(b.triTag);
  triSurface.set(b.triSurface);
  triSurface.fill(b.surfaceIds.length, b.triangleCount);
  return createCollisionWorld({ positions, triangleCount: n, triTag, triSurface, surfaceIds: [...b.surfaceIds, 'H-RAMPE' + z] });
}
const belegt = (z: Feld, p: Vec3) => p.x > 83 && p.x < 97 && Math.abs(p.z - z) < 5;
export class Werk {
  readonly nord: CollisionWorld;
  readonly sued: CollisionWorld;
  stand: WerkStand;
  private ab = 0;
  private plan: WerkPlan;
  private readonly flach: CollisionWorld;
  constructor(plan: WerkPlan, b: BuiltCollider, flach: CollisionWorld) {
    this.plan = plan;
    this.flach = flach;
    this.nord = einsatz(b, 49);
    this.sued = einsatz(b, 71);
    this.stand = kran(plan, 0);
  }
  reset(t: number, plan = this.plan) {
    this.plan = plan;
    this.ab = t;
    this.stand = kran(this.plan, 0);
  }
  schritt(t: number, p: Vec3, plan = this.plan): CollisionWorld {
    if (plan !== this.plan) this.reset(t, plan);
    const neu = kran(this.plan, (t - this.ab) / T.SIM_HZ);
    const alt = this.stand.feld;
    // Auch im Sprung die bisherige Fläche bis hinter den Auslauf behalten.
    if (alt !== neu.feld && ((alt && belegt(alt, p)) || (neu.feld && belegt(neu.feld, p)))) {
      this.ab++;
      this.stand = { ...this.stand, warnung: true, ziel: neu.ziel };
    } else this.stand = neu;
    return this.stand.feld === 49 ? this.nord : this.stand.feld === 71 ? this.sued : this.flach;
  }
}
