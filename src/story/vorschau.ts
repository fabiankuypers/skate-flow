/**
 * src/story/vorschau.ts: die Vorführung vor einer Mission. Eine aufgezeichnete Fahrt läuft auf der echten Strecke ab: im Zeitraffer, und
 * langsam an jeder Stelle, an der etwas Neues zu lernen ist. Kennt weder Bild noch Ton. Die Fahrten liegen in public/story/fahrten und
 * entstehen mit dev/vorschau-packen.ts; tests/vorschau.test.ts fährt sie alle nach.
 */
import { BUTTONS, type Button, type ButtonState, type DirOrNeutral } from '../core/types';
import type { RawTickInput } from '../input/types';
import { TUNING as T } from '../core/tuning';
import type { AuftragStand } from './auftrag';
import { lehre, type Rat } from './hinweis';

/** Anzahl Ticks, gehaltene Tasten, Richtung. */
export type Rolle = readonly [n: number, h: string, d: DirOrNeutral];
/** bis = nach so vielen Ticks ist alles gezeigt. */
export interface Fahrt { readonly bis: number; readonly saetze: number; readonly rollen: readonly Rolle[] }

/** Diese Missionen haben eine Vorführung. Die Übungen am Anfang brauchen keine, Punkterunden auch nicht. */
export const VORFUEHRUNGEN: ReadonlySet<string> = new Set([
  'K1_M09', 'K1_M10', 'K2_M01', 'K2_M02', 'K2_M03', 'K2_M04', 'K2_M05', 'K2_M06',
  'K3_M01', 'K3_M02', 'K3_M03', 'K3_M04', 'K3_M05', 'K3_M06', 'K3_M07',
  'K4_M01', 'K4_M02', 'K4_M03', 'K4_M04', 'K4_M06', 'K4_M07',
  'K5_M01', 'K5_M02', 'K5_M03', 'K5_M04', 'K5_M05', 'K5_M06', 'K5_TF',
  'K6_M01', 'K6_M02', 'K6_M03', 'K6_M04', 'K6_M05', 'K6_M06',
  'K7_M01', 'K7_M02', 'K7_M03', 'K7_M04', 'K7_M05', 'K7_M06', 'K7_M07',
  'K8_M01', 'K8_M02', 'K8_M03', 'K8_M04', 'K8_M05', 'K8_TF2',
]);
const STUMM: ReadonlySet<string> = new Set(['', 'Geschafft!', 'Gleich geht es weiter.', 'Der Stapel ist fertig!', 'Treffer!']);

/** Neue Sätze einer Fahrt, der Reihe nach. */
export class Saetze {
  private readonly gesehen = new Set<string>();
  /** Der Satz zu diesem Stand, wenn er zum ersten Mal kommt. */
  neu(s: AuftragStand): Rat | null {
    if (s.fertig || this.gesehen.size >= T.VORSCHAU_SAETZE) return null;
    const r = lehre(s);
    if (STUMM.has(r.tipp) || this.gesehen.has(r.tipp)) return null;
    return r;
  }
  merke(r: Rat): number {
    this.gesehen.add(r.tipp);
    return this.gesehen.size;
  }
}

export class Vorschau {
  /** Gerade erklärter Satz, vor dem ersten der Auftrag selbst. */
  satz: (Rat & { readonly nr: number }) | null = null;
  tick = 0;
  /** Zeit seit Beginn, in echten Sekunden. */
  wand = 0;
  gedrueckt: readonly Button[] = [];
  private seit = 0;
  private rest = 0;
  private wartet: Rat | null = null;
  private rolle = 0;
  private inRolle = 0;
  private aus = 0;
  private readonly saetze = new Saetze();
  private readonly raffer: number;
  private readonly fahrt: Fahrt;

  constructor(fahrt: Fahrt) {
    this.fahrt = fahrt;
    const frei = fahrt.bis / T.SIM_HZ - fahrt.saetze * T.VORSCHAU_SATZ_S * T.VORSCHAU_LANGSAM;
    this.raffer = Math.min(T.VORSCHAU_RAFFER, Math.max(1.5, frei / T.VORSCHAU_FREI_S));
  }
  /** Am Anfang steht das Ziel im Bild, die Fahrt beginnt danach. */
  get ziel(): boolean {
    return this.wand < T.VORSCHAU_ZIEL_S;
  }
  get fertig(): boolean {
    return this.aus >= T.VORSCHAU_AUS_S;
  }
  /** 1 = Nahaufnahme, 0 = Überblick. */
  get nah(): boolean {
    return this.satz !== null;
  }
  get tempo(): number {
    if (this.ziel) return 0;
    if (this.satz) return this.wartet ? T.VORSCHAU_STAU : T.VORSCHAU_LANGSAM;
    return this.raffer;
  }
  /** Wie weit das Bild zwischen zwei Schritten liegt, für weiche Bewegung in Zeitlupe. */
  get anteil(): number {
    return Math.min(1, this.rest);
  }
  /** So viele Schritte gehören in dieses Bild. */
  takte(dt: number): number {
    this.wand += dt;
    if (this.ziel) return 0;
    if (this.satz) {
      this.seit += dt;
      if (this.seit >= T.VORSCHAU_SATZ_S) {
        this.satz = null;
        if (this.wartet) this.beginne(this.wartet);
      }
    }
    if (this.tick >= this.fahrt.bis) {
      if (!this.satz) this.aus += dt;
      return 0;
    }
    this.rest += dt * this.tempo * T.SIM_HZ;
    const n = Math.min(Math.floor(this.rest), T.VORSCHAU_TAKTE, this.fahrt.bis - this.tick);
    this.rest = Math.min(1, this.rest - n);
    return n;
  }
  eingabe(): RawTickInput {
    const r = this.fahrt.rollen[this.rolle];
    if (r && ++this.inRolle >= r[0]) {
      this.rolle++;
      this.inRolle = 0;
    }
    this.tick++;
    const tasten = (r?.[1] ?? '').split(',');
    this.gedrueckt = BUTTONS.filter((b) => tasten.includes(b));
    return {
      held: Object.fromEntries(BUTTONS.map((b) => [b, tasten.includes(b)])) as ButtonState,
      stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, dpad: r?.[2] ?? 'N', source: 'script',
    };
  }
  /** Nach jedem Schritt. true = Hier wird es langsam, das Bild ist zu Ende. */
  sieh(s: AuftragStand): boolean {
    if (this.wartet) return false;
    const r = this.saetze.neu(s);
    if (!r) return false;
    if (this.satz) this.wartet = r;
    else this.beginne(r);
    return true;
  }
  /** Die Mission ist geschafft oder die Vorführung kann nicht weiter. */
  schluss(): void {
    this.tick = this.fahrt.bis;
  }
  private beginne(r: Rat): void {
    this.wartet = null;
    this.seit = this.rest = 0;
    this.satz = { ...r, nr: this.saetze.merke(r) };
  }
}

export async function ladeFahrt(id: string): Promise<Fahrt | null> {
  if (!VORFUEHRUNGEN.has(id)) return null;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}story/fahrten/${id}.json`);
    return r.ok ? ((await r.json()) as Fahrt) : null;
  } catch {
    return null;
  }
}
