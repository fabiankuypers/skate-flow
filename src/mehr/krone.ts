/**
 * src/mehr/krone.ts: Kronenjagd ohne Bild und Netz. Eine Krone für alle: Wer den Träger berührt, hat sie. Ein Sturz oder ein Feuerball
 * schlägt sie vom Kopf, dann schwebt sie über der Stelle. Gewertet wird, wie lange jemand sie hatte. Zeiten in ms auf der Uhr des Aufrufers.
 */
import type { SimSnapshot, Vec3 } from '../core/types';
import type { LevelRaycaster } from '../levels/lib/bvh';
import { M } from './werte';

/** Worum es in einer Runde geht. */
export type Spiel = 'punkte' | 'krone';
export const NIEMAND = -1;

/** Endstand und Anzeige zählen Zehntelsekunden: Was gleich aussieht, ist auch gleich. */
export const zehntel = (ms: number): number => Math.max(0, Math.floor(ms / 100));

/** Reicht der Fahrer am Fußpunkt p an die Krone? auf = Fußpunkt des Trägers oder der Boden unter der freien Krone. */
export function reicht(p: Vec3, auf: Vec3, frei: boolean, dazu = 0): boolean {
  const dy = p.y - auf.y;
  return Math.hypot(p.x - auf.x, p.z - auf.z) <= (frei ? M.KRONE_FREI_M : M.KRONE_GRIFF_M) + dazu && dy > -M.KRONE_HOCH_M - dazu && dy < (frei ? M.KRONE_HOCH_M + 1 : M.KRONE_HOCH_M) + dazu;
}
/** Wer liegt, kann weder tragen noch zugreifen. */
export const liegt = (s: SimSnapshot): boolean => s.skater.state === 'Bail' || s.skater.state === 'GetUp';
/** Fester Boden unter den Füßen: Nur dort darf die Krone liegen bleiben, sonst hinge sie über einem Abgrund. */
export const steht = (s: SimSnapshot): boolean => s.reise === undefined && ['Grounded', 'Crouch', 'Manual', 'Walk'].includes(s.skater.state);

/** Wo die Krone am Anfang schwebt: ein Stück vor dem Start, für alle gleich weit. */
export function kronenplatz(ray: LevelRaycaster, { pos, dir }: { readonly pos: Vec3; readonly dir: Vec3 }): Vec3 {
  for (const d of [16, 13, 10, 8, 6, 4]) {
    const x = pos.x + dir.x * d, z = pos.z + dir.z * d, b = ray.raycast({ x, y: pos.y + 2.5, z }, { x: 0, y: -1, z: 0 }, 5.5);
    if (!b || b.normal.y < 0.8) continue;
    const wand = ray.raycast({ x: pos.x, y: pos.y + 1.1, z: pos.z }, dir, d + 0.6);
    if (!wand || wand.normal.y > 0.35) return { x, y: b.point.y, z };
  }
  return { ...pos };
}

export class Krone {
  /** Zählt jeden Wechsel. Eine Bitte gilt nur für den Stand, den sie gesehen hat. */
  nr = 0;
  /** Platz des Trägers oder NIEMAND. */
  wer = NIEMAND;
  /** Wer sie zuletzt verloren hat. */
  von = NIEMAND;
  /** Seit wann es so ist. */
  um = 0;
  /** Danach zählt nichts mehr. */
  bis = Infinity;
  readonly ort = { x: 0, y: 0, z: 0 };
  /** Gesammelte Zeit je Platz bis um. */
  readonly zeiten: number[];
  private heim: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(n: number) { this.zeiten = Array.from({ length: n }, () => 0); }

  beginne(heim: Vec3, um: number, bis: number): void {
    this.heim = heim;
    this.nr = 1; this.wer = this.von = NIEMAND; this.um = um; this.bis = bis;
    this.zeiten.fill(0);
    Object.assign(this.ort, heim);
  }
  zeit(i: number, jetzt: number): number { return this.zeiten[i]! + (this.wer === i ? Math.max(0, Math.min(jetzt, this.bis) - this.um) : 0); }
  /** Frisch geholt: Der Träger ist kurz sicher, sonst ginge sie zwischen zwei Rädern hin und her. */
  sicher(i: number, jetzt: number): boolean { return this.wer === i && jetzt < this.um + M.KRONE_SCHUTZ_S * 1000; }
  /** Darf Platz i sie jetzt nehmen, wenn er nah genug ist? */
  darf(i: number, jetzt: number): boolean {
    if (this.wer === i) return false;
    return this.wer === NIEMAND ? this.von !== i || jetzt >= this.um + M.KRONE_SPERRE_S * 1000 : !this.sicher(this.wer, jetzt);
  }
  private wechsel(wer: number, jetzt: number): void {
    const t = Math.max(this.um, jetzt);
    if (this.wer !== NIEMAND) { this.zeiten[this.wer] = this.zeit(this.wer, t); this.von = this.wer; }
    this.wer = wer;
    this.um = t;
    this.nr = (this.nr + 1) & 0xffff;
  }
  nimm(i: number, jetzt: number): void { this.wechsel(i, jetzt); }
  falle(ort: Vec3, jetzt: number): void {
    if (this.wer === NIEMAND) return;
    this.wechsel(NIEMAND, jetzt);
    this.ort.x = ort.x; this.ort.y = ort.y; this.ort.z = ort.z;
  }
  /** Liegt sie zu lange herum, kommt sie zum Anfang zurück. true = gerade eben. */
  heimkehr(jetzt: number): boolean {
    if (this.wer !== NIEMAND || jetzt < this.um + M.KRONE_HEIM_S * 1000 || (this.ort.x === this.heim.x && this.ort.z === this.heim.z)) return false;
    this.wechsel(NIEMAND, jetzt);
    this.von = NIEMAND;
    Object.assign(this.ort, this.heim);
    return true;
  }
}
