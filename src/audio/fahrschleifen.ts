/**
 * src/audio/fahrschleifen.ts: Rollen, Grind und Stadt aus Aufnahmen (bank.ts). Tonhöhe, Helligkeit und Pegel folgen
 * dem Tempo; der Grind wandert leicht und wird heller und rauer, je weiter die Balance kippt (man hört sie).
 * Verlauf und Richtung nach recherche/07-audio.md (Rollen 70 bis 100 % Höhe, Manual höher und leiser), Zahlen eigen.
 */

import type { RailKind } from '../core/types';
import type { Schleife, SchleifenName, TonBank } from './bank';
import { NoiseLoop } from './loops';
import { clamp01, filter, finite, gain, glide } from './synth';
import type { Untergrund } from './untergrund';

/** Die Schleifen liegen auf −23 LUFS; so viel lauter tragen sie im Spiel. */
const HUB = 1.5;
/** Kurvenreibung: Band 900 bis 2.200 Hz, bis +4 dB auf zwei Rollen (sonst +2), voll ab dieser Querbeschleunigung (m/s²). */
const KURVE_HZ = 1407;
const KURVE_GUETE = 1.08;
const KURVE_DB = 2;
const KURVE_MANUAL_DB = 4;
const KURVE_VOLL = 10;

interface RollKlang {
  readonly aus: SchleifenName;
  readonly rate: number;
  readonly pegel: number;
  /** Tiefpass bei Stillstand und bei vollem Tempo (Hz). */
  readonly hell: readonly [number, number];
  readonly hoch: number;
  /** Resonanzen: Frequenz, Güte, dB. */
  readonly klingt?: readonly (readonly [number, number, number])[];
  /** Zweite, leisere Spur: Schleife und Pegel in dB unter der Hauptspur. */
  readonly dazu?: readonly [SchleifenName, number];
  /** Fugenabstand als Vielfaches von AUDIO_CRACK_SPACING_M (0 = keine) und Lautstärke des Klicks. */
  readonly fuge: readonly [number, number];
}

export const ROLL_KLANG: Readonly<Record<Untergrund, RollKlang>> = {
  beton: { aus: 'beton', rate: 1, pegel: 1, hell: [1200, 9000], hoch: 60, fuge: [2.4, 0.55] },
  rampe: { aus: 'rampe', rate: 1, pegel: 0.9, hell: [1100, 7000], hoch: 60, fuge: [0, 0] },
  platten: { aus: 'platten', rate: 1, pegel: 0.95, hell: [1300, 9000], hoch: 70, fuge: [1, 0.9] },
  asphalt: { aus: 'asphalt', rate: 1, pegel: 1.1, hell: [1500, 11000], hoch: 60, fuge: [4, 0.4] },
  dach: { aus: 'dach', rate: 0.92, pegel: 1, hell: [900, 4500], hoch: 45, klingt: [[140, 1.2, 4]], fuge: [3, 0.4] },
  holz: { aus: 'holz', rate: 1, pegel: 1, hell: [1200, 7000], hoch: 50, klingt: [[190, 2, 5]], fuge: [0.8, 0.5] },
  metall: { aus: 'metall', rate: 1, pegel: 0.95, hell: [2000, 10000], hoch: 80, dazu: ['holz', -9], fuge: [1.3, 0.7] },
  wand: { aus: 'beton', rate: 0.86, pegel: 1.05, hell: [1800, 5200], hoch: 300, klingt: [[1300, 2, 5]], fuge: [0, 0] },
};

/** Rollen auf einem Untergrund. */
export class RollTon extends NoiseLoop {
  readonly untergrund: Untergrund;
  private readonly quelle: AudioBufferSourceNode;
  private readonly tief: BiquadFilterNode;
  private readonly hoch: BiquadFilterNode;
  /** Reibung der Rollen in der Kurve. */
  private readonly kurve: BiquadFilterNode;
  private readonly unten: AudioBufferSourceNode | null;
  private last = 0;
  private manual = false;

  constructor(ctx: BaseAudioContext, dest: AudioNode, bank: TonBank, s: Schleife, untergrund: Untergrund) {
    super(ctx, dest);
    this.untergrund = untergrund;
    const k = ROLL_KLANG[untergrund];
    this.hoch = filter(ctx, 'highpass', k.hoch);
    this.tief = filter(ctx, 'lowpass', k.hell[0], 0.5);
    let ende: AudioNode = this.hoch.connect(this.tief);
    for (const [f, q, dB] of k.klingt ?? []) {
      const r = filter(ctx, 'peaking', f, q);
      r.gain.value = dB;
      ende = ende.connect(r);
    }
    this.kurve = filter(ctx, 'peaking', KURVE_HZ, KURVE_GUETE);
    this.kurve.gain.value = 0;
    ende.connect(this.kurve).connect(gain(ctx, HUB * k.pegel)).connect(this.out);
    this.quelle = this.schleifeInto(this.hoch, s, bank.wurf());
    const zweite = k.dazu ? bank.schleife(k.dazu[0]) : null;
    if (zweite && k.dazu) {
      const g = gain(ctx, Math.pow(10, k.dazu[1] / 20));
      g.connect(this.hoch);
      this.unten = this.schleifeInto(g, zweite, bank.wurf());
    } else this.unten = null;
  }

  /**
   * pegel 0..1, tempo 0..1; auf zwei Rollen klingt es dünner, höher und leiser. querMs2 = Querbeschleunigung:
   * in belasteten Kurven reiben die Rollen, geradeaus bleibt es ruhig.
   */
  fahre(pegel: number, tempo: number, manual: boolean, querMs2 = 0): void {
    this.manual = manual;
    const last = (manual ? KURVE_MANUAL_DB : KURVE_DB) * clamp01(Math.abs(finite(querMs2, 0)) / KURVE_VOLL);
    glide(this.kurve.gain, last, this.ctx.currentTime, last > this.last ? 0.08 / 3 : 0.18 / 3);
    this.last += (last - this.last) * 0.3;
    // Abheben schneidet das Rollen sofort ab, Aufsetzen bringt es sofort zurück.
    this.set(pegel * (manual ? 0.55 : 1), tempo, pegel <= 0 ? 0.012 : 0.03);
  }

  protected shape(tempo: number, now: number): void {
    const k = ROLL_KLANG[this.untergrund];
    const rate = k.rate * (0.7 + 0.45 * tempo) * (this.manual ? 1.2 : 1);
    glide(this.quelle.playbackRate, rate, now, 0.06);
    if (this.unten) glide(this.unten.playbackRate, rate, now, 0.06);
    glide(this.tief.frequency, k.hell[0] + (k.hell[1] - k.hell[0]) * Math.pow(tempo, 1.4), now, 0.06);
    glide(this.hoch.frequency, this.manual ? 280 : k.hoch, now, 0.04);
  }
}

interface GrindKlang {
  readonly aus: SchleifenName;
  readonly rate: number;
  readonly pegel: number;
  readonly hell: readonly [number, number];
  /** Singender Anteil: Resonanzen des Geländers. */
  readonly klingt: readonly (readonly [number, number, number])[];
}
export const GRIND_KLANG: Readonly<Record<RailKind, GrindKlang>> = {
  rail: { aus: 'schiene', rate: 1, pegel: 1, hell: [5500, 14000], klingt: [[1825, 8, -2]] },
  ledge: { aus: 'kante', rate: 0.95, pegel: 1.15, hell: [2200, 5500], klingt: [] },
  coping: { aus: 'coping', rate: 1, pegel: 1.1, hell: [3500, 9000], klingt: [[740, 6, 5]] },
};

export class GrindTon extends NoiseLoop {
  readonly kind: RailKind;
  private readonly quelle: AudioBufferSourceNode;
  private readonly tief: BiquadFilterNode;
  private readonly bank: TonBank;
  private wander = 0;
  private ziel = 0;
  private kippt = 0;

  constructor(ctx: BaseAudioContext, dest: AudioNode, bank: TonBank, s: Schleife, kind: RailKind) {
    super(ctx, dest);
    this.kind = kind;
    this.bank = bank;
    const k = GRIND_KLANG[kind];
    this.tief = filter(ctx, 'lowpass', k.hell[0], 0.6);
    let ende: AudioNode = this.tief;
    for (const [f, q, dB] of k.klingt) {
      const r = filter(ctx, 'peaking', f, q);
      r.gain.value = dB;
      ende = ende.connect(r);
    }
    ende.connect(gain(ctx, HUB * k.pegel)).connect(this.out);
    this.quelle = this.schleifeInto(this.tief, s, bank.wurf());
  }

  /** nadel = Balance −1..1. */
  reibe(pegel: number, tempo: number, nadel: number, dtS: number): void {
    const dt = Math.max(0, Math.min(0.1, finite(dtS, 0)));
    // Alle paar Zehntel ein neues Ziel, dazwischen weich: der Ton lebt, ohne zu leiern.
    if (this.bank.wurf() < dt * 5) this.ziel = this.bank.wurf() * 2 - 1;
    this.wander += (this.ziel - this.wander) * Math.min(1, dt * 7);
    this.kippt = clamp01(Math.abs(finite(nadel, 0)));
    this.set(pegel * (0.6 + 0.4 * clamp01(tempo)) * (1 + 0.16 * this.wander + 0.2 * this.kippt), tempo, 0.025);
  }

  protected shape(tempo: number, now: number): void {
    const k = GRIND_KLANG[this.kind];
    glide(this.quelle.playbackRate, k.rate * (0.8 + 0.32 * tempo) * (1 + 0.035 * this.wander + 0.05 * this.kippt), now, 0.05);
    glide(this.tief.frequency, k.hell[0] + (k.hell[1] - k.hell[0]) * clamp01(0.7 * tempo + 0.5 * this.kippt), now, 0.05);
  }
}

/** Leise Stadt im Hintergrund. */
export class StadtTon extends NoiseLoop {
  constructor(ctx: BaseAudioContext, dest: AudioNode, bank: TonBank, s: Schleife) {
    super(ctx, dest);
    this.schleifeInto(this.out, s, bank.wurf());
  }

  protected shape(): void {}
}
