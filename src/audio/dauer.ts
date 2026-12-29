/**
 * src/audio/dauer.ts: Klänge, die stehen bleiben, solange etwas läuft: Triebwerk und Schweben der Wunderkisten, dazu die Betten
 * der Großereignisse (Untertasse, Wind am Drachen, Unterwasser, Beben mit Wasserfall). Alles Synthese auf NoiseLoop.
 */

import type { EffektId } from '../core/types';
import { NoiseLoop } from './loops';
import { filter, gain, glide } from './synth';

/** Raketenbrett: tiefes Grollen, Brennergeräusch und ein dünnes Pfeifen, das mit dem Tempo steigt. */
class Triebwerk extends NoiseLoop {
  private readonly band: BiquadFilterNode;
  private readonly pfiff: OscillatorNode;
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    const tief = filter(ctx, 'lowpass', 170, 1.5);
    tief.connect(gain(ctx, 1.1)).connect(this.out);
    this.noiseInto(tief, 0.2);
    this.band = filter(ctx, 'bandpass', 900, 0.8);
    const flackern = gain(ctx, 0.21), hub = gain(ctx, 0.08);
    this.band.connect(flackern).connect(this.out);
    this.oscInto(hub, 'triangle', 23);
    hub.connect(flackern.gain);
    this.noiseInto(this.band, 1.3);
    const duenn = gain(ctx, 0.022);
    duenn.connect(this.out);
    this.pfiff = this.oscInto(duenn, 'sine', 1500);
  }
  protected shape(tempo: number, now: number): void {
    glide(this.band.frequency, 700 + 1100 * tempo, now, 0.1);
    glide(this.pfiff.frequency, 1300 + 900 * tempo, now, 0.15);
  }
}

/** Mondschwerkraft: zwei weiche Töne, die gegeneinander atmen. */
class Schweben extends NoiseLoop {
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    for (const [f, takt, v] of [[293.7, 0.31, 0.12], [440, 0.23, 0.09], [587.3, 0.41, 0.05]] as const) {
      const g = gain(ctx, v), atem = gain(ctx, v * 0.7), beben = gain(ctx, 9);
      g.connect(this.out);
      this.oscInto(atem, 'sine', takt);
      atem.connect(g.gain);
      const o = this.oscInto(g, 'sine', f);
      this.oscInto(beben, 'sine', 4.3 + takt);
      beben.connect(o.detune);
    }
    const luft = filter(ctx, 'bandpass', 2600, 2);
    luft.connect(gain(ctx, 0.05)).connect(this.out);
    this.noiseInto(luft, 0.6);
  }
  protected shape(): void {}
}

/** Untertassen: drei schwirrende Töne mit schnellem Zittern und langsamem Kreisen. */
class Untertasse extends NoiseLoop {
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    const lp = filter(ctx, 'lowpass', 2400, 1);
    lp.connect(this.out);
    for (const [f, zittern, kreis, v] of [[311, 11, 0.23, 0.16], [466, 13.5, 0.31, 0.1], [87, 6.5, 0.17, 0.26]] as const) {
      const g = gain(ctx, v), am = gain(ctx, v * 0.55), weit = gain(ctx, 260);
      g.connect(lp);
      this.oscInto(am, 'sine', zittern);
      am.connect(g.gain);
      const o = this.oscInto(g, 'triangle', f);
      this.oscInto(weit, 'sine', kreis);
      weit.connect(o.detune);
    }
  }
  protected shape(): void {}
}

/** Stoffdrache: Fahrtwind, der an- und abschwillt. */
class Drachenwind extends NoiseLoop {
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    const f = filter(ctx, 'bandpass', 520, 0.9), weit = gain(ctx, 240), g = gain(ctx, 0.7), am = gain(ctx, 0.3);
    f.connect(g).connect(this.out);
    this.oscInto(weit, 'sine', 0.19);
    weit.connect(f.frequency);
    this.oscInto(am, 'sine', 0.27);
    am.connect(g.gain);
    this.noiseInto(f, 0.4);
  }
  protected shape(): void {}
}

/** Der Himmel ist ein Meer: dumpfes Strömen. */
class Unterwasser extends NoiseLoop {
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    const f = filter(ctx, 'lowpass', 330, 1.4), weit = gain(ctx, 130);
    f.connect(gain(ctx, 0.9)).connect(this.out);
    this.oscInto(weit, 'sine', 0.14);
    weit.connect(f.frequency);
    this.noiseInto(f, 1.1);
  }
  protected shape(): void {}
}

/** Die Insel reißt sich los: Grollen aus der Tiefe, darüber stürzt Wasser. */
class Inselbeben extends NoiseLoop {
  constructor(ctx: BaseAudioContext, out: AudioNode) {
    super(ctx, out);
    const tief = filter(ctx, 'lowpass', 115, 2), g = gain(ctx, 1.5), am = gain(ctx, 0.7);
    tief.connect(g).connect(this.out);
    this.oscInto(am, 'sine', 0.37);
    am.connect(g.gain);
    this.noiseInto(tief, 0.1);
    // Oben gedämpft, sonst verdeckt das Wasser die Rollen.
    const fall = filter(ctx, 'bandpass', 1300, 0.5), dumpf = filter(ctx, 'lowpass', 3600, 0.5);
    fall.connect(dumpf).connect(gain(ctx, 0.3)).connect(this.out);
    this.noiseInto(fall, 1.4);
  }
  protected shape(): void {}
}

export const EFFEKT_DAUER: Readonly<Partial<Record<EffektId, new (ctx: BaseAudioContext, out: AudioNode) => NoiseLoop>>> = { turbo: Triebwerk, mond: Schweben };
export const BETT = { untertasse: Untertasse, drachenwind: Drachenwind, unterwasser: Unterwasser, inselbeben: Inselbeben } as const;
export type BettName = keyof typeof BETT;

/** Ein stehender Klang mit weichem Ende: erst leiser werden, dann die Quellen anhalten. */
export class Halter {
  private laeuft: { readonly name: string; readonly ton: NoiseLoop } | null = null;
  private readonly gehen: { readonly ton: NoiseLoop; rest: number }[] = [];

  /** Je Bild: was klingen soll (null = nichts), wie laut, wie schnell es ausklingt. */
  halte(name: string | null, bau: () => NoiseLoop | null, pegel: number, form: number, dtS: number, ausS = 0.5): void {
    for (const g of this.gehen) if ((g.rest -= dtS) <= 0) g.ton.stop();
    while (this.gehen.length > 0 && (this.gehen[0] as { rest: number }).rest <= 0) this.gehen.shift();
    if (this.laeuft && this.laeuft.name !== name) {
      this.laeuft.ton.set(0, form, ausS / 3);
      this.gehen.push({ ton: this.laeuft.ton, rest: ausS * 1.6 });
      this.laeuft = null;
    }
    if (name === null) return;
    if (!this.laeuft) {
      const ton = bau();
      if (!ton) return;
      this.laeuft = { name, ton };
    }
    this.laeuft.ton.set(pegel, form, 0.15);
  }

  stop(): void {
    this.laeuft?.ton.stop();
    for (const g of this.gehen) g.ton.stop();
    this.laeuft = null;
    this.gehen.length = 0;
  }
}
