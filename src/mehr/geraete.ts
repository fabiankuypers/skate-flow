/**
 * src/mehr/geraete.ts: wer an einem Bildschirm womit spielt. Jeder Platz bekommt eine eigene Eingabe, die nur sein Gerät hört: die
 * Tastatur oder genau einen Controller. Dazu das Mitmachen vor der Fahrt: einmal drücken = dabei, noch einmal = bereit.
 */
import { createInputSystem, type InputSystemOptions } from '../input/system';
import type { GamepadLike, InputSystem } from '../input/types';
import { SPIELER_MAX } from './heimpartie';

type Pads = NonNullable<InputSystemOptions['getGamepads']>;

export class Geraet {
  /** Nummer des Controllers, null = Tastatur. */
  nr: number | null;
  readonly name: string;
  readonly eingabe: InputSystem;
  constructor(nr: number | null, name: string, pads: () => readonly GamepadLike[]) {
    this.nr = nr;
    this.name = name;
    this.eingabe = createInputSystem({ getGamepads: pads });
  }
}

export class Geraete {
  readonly alle: Geraet[] = [];
  private readonly pads: Pads;
  private readonly tastatur: Geraet;

  constructor(pads: Pads, fenster: Window | null, maus?: HTMLElement) {
    this.pads = pads;
    this.tastatur = new Geraet(null, 'keyboard', () => []);
    if (fenster) this.tastatur.eingabe.attach(fenster, maus);
    this.alle.push(this.tastatur);
  }
  private gute(): GamepadLike[] { return this.pads().filter((p): p is GamepadLike => !!p && p.connected && p.mapping === 'standard'); }
  private frei(p: GamepadLike): boolean { return !this.alle.some((g) => g.nr === p.index); }

  /** Neue Controller aufnehmen, solange noch gewählt wird. */
  suche(): void { for (const p of this.gute()) if (this.frei(p)) this.nimm(p); }
  private nimm(p: GamepadLike): void { const g: Geraet = new Geraet(p.index, p.id, () => this.fuer(g)); this.alle.push(g); }
  /** Der Controller eines Platzes. Kommt er unter anderer Nummer wieder, gehört ihm die neue. */
  private fuer(g: Geraet): GamepadLike[] {
    const da = this.gute(), p = da.find((e) => e.index === g.nr) ?? da.find((e) => e.id === g.name && this.frei(e)) ?? da.find((e) => this.frei(e));
    if (!p) return [];
    g.nr = p.index;
    return [p];
  }
  /** Ein Controller ist da, aber der Browser kennt seine Tastenlage nicht. */
  get fremd(): boolean { return this.pads().some((p) => !!p && p.connected && p.mapping !== 'standard'); }
  get controller(): number { return this.alle.length - 1; }
  behalte(liste: readonly Geraet[]): void { for (const g of [...this.alle]) if (g !== this.tastatur && !liste.includes(g)) this.alle.splice(this.alle.indexOf(g), 1); }
  dispose(): void { for (const g of this.alle) g.eingabe.setRumbleLoop(null); this.tastatur.eingabe.detach(); }
}

export interface Platz<G> { readonly geraet: G; bereit: boolean }
/** Das Mitmachen ohne Bild: höchstens vier Plätze, los geht es, wenn alle bereit sind. */
export class Beitritt<G> {
  readonly plaetze: Platz<G>[] = [];
  druck(g: G): void {
    const p = this.plaetze.find((e) => e.geraet === g);
    if (p) p.bereit = !p.bereit;
    else if (this.plaetze.length < SPIELER_MAX) this.plaetze.push({ geraet: g, bereit: false });
  }
  /** false = Dieses Gerät ist gar nicht dabei. */
  zurueck(g: G): boolean {
    const i = this.plaetze.findIndex((e) => e.geraet === g), p = this.plaetze[i];
    if (!p) return false;
    if (p.bereit) p.bereit = false; else this.plaetze.splice(i, 1);
    return true;
  }
  weg(g: G): void { const i = this.plaetze.findIndex((e) => e.geraet === g); if (i >= 0) this.plaetze.splice(i, 1); }
  get los(): boolean { return this.plaetze.length >= 2 && this.plaetze.every((p) => p.bereit); }
}
