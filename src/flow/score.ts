/**
 * src/flow/score.ts: Kombo und Punkte. Wert = Summe der Trick-Punkte x Anzahl der Tricks.
 * Wiederholungen im selben Lauf zählen 100/75/50/25/10 %. Ein Spin vervielfacht den ersten Trick
 * des Sprungs. Haltezeit (Grind, Manual, Lip, Grab) gibt Punkte je Sekunde.
 */
import type { BaseTrickId, ComboElementView, ComboView, ElementId, LandQuality, TrickCategory, TrickVariantId } from '../core/types';
import { getTrick, trickName } from '../data/tricks';

const REPEAT = [1, 0.75, 0.5, 0.25, 0.1];
const SPIN = [1, 1.5, 2, 2.5, 3, 3.5];

export interface Element {
  id: ElementId;
  base: BaseTrickId | null;
  category: TrickCategory;
  name: string;
  points: number;
  repeat: number;
  halfTurns: number;
  holdRate: number;
  accrual: number;
  open: boolean;
  railId: string | null;
  /** Außerhalb des Lichts gemacht: bringt weder Punkte noch einen Multiplikator. */
  stumm: boolean;
}

export interface Banked {
  readonly final: number;
  readonly base: number;
  readonly multiplier: number;
  readonly elements: readonly Element[];
}

const worth = (e: Element): number => e.stumm ? e.accrual : e.points * e.repeat * (SPIN[Math.min(e.halfTurns, SPIN.length - 1)] as number) + e.accrual;

export class Score {
  private uses = new Map<string, number>();
  private combo: Element[] | null = null;
  /** Turnier: Zählt gerade, was gemacht wird? Setzt der Fahrkern jeden Tick nach der Hausregel. */
  zaehlt = true;
  private fed = 0;
  /** Punkte aus Beute in der laufenden Kombo. */
  private beute = 0;
  total = 0;
  best = 0;
  last = 0;

  neueRunde(): void {
    this.uses.clear();
    this.total = this.best = this.last = 0;
  }

  get alive(): boolean {
    return this.combo !== null;
  }

  get elements(): readonly Element[] {
    return this.combo ?? [];
  }

  get base(): number {
    let s = this.beute;
    for (const e of this.elements) s += worth(e);
    return Math.floor(s + 1e-6);
  }

  add(id: BaseTrickId, holdRate = 0, railId: string | null = null): Element {
    const t = getTrick(id);
    const used = this.uses.get(id) ?? 0;
    if (this.zaehlt) this.uses.set(id, used + 1);
    return this.push({
      id, base: id, category: t.category, name: trickName(id as TrickVariantId), points: t.base, repeat: REPEAT[Math.min(used, REPEAT.length - 1)] as number,
      halfTurns: 0, holdRate, accrual: 0, open: holdRate > 0, railId, stumm: !this.zaehlt,
    });
  }

  addGap(id: string, name: string, points: number): Element {
    const open = this.elements.find((e) => e.open);
    const el = this.push({ id: `gap:${id}`, base: null, category: 'gap', name, points, repeat: 1, halfTurns: 0, holdRate: 0, accrual: 0, open: false, railId: null, stumm: !this.zaehlt });
    // Eine Lücke unterbricht den laufenden Grind oder Manual nicht.
    if (open) open.open = true;
    return el;
  }

  /** Doppelter Druck: der Trick wird zur größeren Fassung. */
  upgrade(el: Element, id: BaseTrickId): void {
    if (el.stumm) {
      Object.assign(el, { id, base: id, name: trickName(id as TrickVariantId) });
      return;
    }
    const n = this.uses.get(el.id) ?? 1;
    if (n <= 1) this.uses.delete(el.id);
    else this.uses.set(el.id, n - 1);
    const t = getTrick(id);
    const used = this.uses.get(id) ?? 0;
    this.uses.set(id, used + 1);
    el.id = id;
    el.base = id;
    el.name = trickName(id as TrickVariantId);
    el.points = t.base;
    el.repeat = REPEAT[Math.min(used, REPEAT.length - 1)] as number;
  }

  spin(el: Element, halfTurns: number): void {
    el.halfTurns = halfTurns;
    if (halfTurns > 0) el.name = `${halfTurns * 180} ${el.name}`;
  }

  accrue(dt: number): void {
    for (const e of this.elements) if (e.open && this.zaehlt) e.accrual += e.holdRate * dt;
  }

  close(): void {
    for (const e of this.elements) {
      if (!e.open) continue;
      e.open = false;
      e.accrual = Math.round(e.accrual);
    }
  }

  /** So viele Tricks zählen als Multiplikator. Wer im Licht weitergrindet, was draußen begann, bekommt seine Punkte einfach. */
  get zahl(): number {
    const n = this.elements.filter((e) => !e.stumm).length;
    return n === 0 && this.elements.some((e) => e.accrual > 0) ? 1 : n;
  }

  /** Zuwachs des Kombo-Werts seit dem letzten Aufruf (füllt die Special-Leiste). */
  takeGrowth(): number {
    // Beute füllt die Wahnsinn-Leiste, nicht Special: sonst käme das Extratempo mitten in eine Linie.
    const pot = (this.base - this.beute) * this.zahl;
    const d = Math.max(0, pot - this.fed);
    this.fed = Math.max(this.fed, pot);
    return d;
  }

  /** Beute: in der Kombo ein Teil des Werts, sonst sofort gutgeschrieben. */
  extra(points: number): void {
    if (this.combo) this.beute += points;
    else this.total += points;
  }

  /** Sofortpunkte außerhalb einer Kombo. */
  bonus(points: number): void {
    this.total += points;
  }

  /** factor: Punkte mal, im SKATE-Rausch. */
  bank(factor = 1): Banked {
    this.close();
    const els = this.combo ?? [];
    const base = this.base, zahl = this.zahl;
    const final = Math.round(base * zahl * factor);
    this.total += final;
    this.best = Math.max(this.best, final);
    if (els.length > 0) this.last = final;
    this.combo = null;
    this.fed = 0;
    this.beute = 0;
    return { final, base, multiplier: zahl, elements: els };
  }

  /** Sturz: Die Kombo ist weg. `final` sagt, wie viele Punkte sie gebracht hätte. */
  lose(factor = 1): Banked {
    const els = this.combo ?? [];
    const out = { final: Math.round(this.base * this.zahl * factor), base: this.base, multiplier: els.length, elements: els };
    // Verlorene Tricks nutzen sich nicht ab.
    for (const e of els) {
      if (e.stumm) continue;
      const n = this.uses.get(e.id) ?? 0;
      if (n > 0) this.uses.set(e.id, n - 1);
    }
    this.combo = null;
    this.fed = 0;
    this.beute = 0;
    return out;
  }

  elementView(e: Element): ComboElementView {
    return { id: e.id, category: e.category, name: e.name, value: Math.round(worth(e) - e.accrual), accrual: Math.round(e.accrual), open: e.open };
  }

  view(): ComboView | null {
    if (!this.combo) return null;
    const els = this.combo;
    const base = this.base;
    return {
      elements: els.map((e) => this.elementView(e)), names: els.map((e) => e.name), base, multiplier: this.zahl,
      spin180s: els.reduce((s, e) => s + e.halfTurns, 0), final: base * this.zahl,
    };
  }

  private push(e: Element): Element {
    if (!this.combo) this.combo = [];
    this.close();
    this.combo.push(e);
    return e;
  }
}

export function quality(final: number, straight: boolean): LandQuality {
  if (final >= 100_000) return 'insane';
  if (final >= 25_000) return 'sick';
  return straight ? 'clean' : 'ok';
}
