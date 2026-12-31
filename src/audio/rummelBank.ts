/**
 * src/audio/rummelBank.ts: die Aufnahmen für den Rummel (public/ton/rummel-*.m4a, CC0, gebaut mit tools/ton-rummel.py). Je Karte
 * eine Datei mit Krempel und Großereignissen, dazu das Publikum für alle. Geladen wird erst, was die Karte braucht. Fehlt etwas,
 * liefert die Bank null, und der Rufer bleibt still oder spielt Synthese.
 */

import { Beutel, type Schleife, type Stelle } from './bank';
import { SILENT, filter, gain } from './synth';
import { holen, holePuffer } from '../render/holen';

export interface RummelListe {
  readonly [ort: string]: { readonly datei: string; readonly stellen: Readonly<Record<string, readonly Stelle[]>> };
}
export interface Wurf {
  readonly pegel: number;
  readonly rate?: number;
  /** −1..1, Lage im Stereobild. */
  readonly seite?: number;
  readonly tief?: number;
  readonly hoch?: number;
  readonly t?: number;
}

const ORTE = ['arroyo', 'kohPhangan', 'canggu', 'ubud', 'uluwatu', 'regenbogen'];
/** Karten ohne eigenen Rummel (Übungsplatz) leihen sich den aus Arroyo, Sri Thanu den vom Meer. */
export const rummelOrt = (karte: string): string => (ORTE.includes(karte) ? karte : karte === 'sriThanu' ? 'uluwatu' : karte === 'laternenbucht' ? 'canggu' : 'arroyo');

/** Der Codec verschiebt um einige Hundertstel: die erste hörbare Stelle in den ersten 70 ms suchen. */
function einsatz(b: AudioBuffer, [von, dauer]: Stelle): Stelle {
  const d = b.getChannelData(0), a = Math.floor(von * b.sampleRate), e = Math.min(d.length, a + Math.floor(dauer * b.sampleRate));
  let spitze = 0;
  for (let i = a; i < e; i++) spitze = Math.max(spitze, Math.abs(d[i] as number));
  const ende = Math.min(e, a + Math.floor(0.07 * b.sampleRate));
  for (let i = a; i < ende; i++) {
    if (Math.abs(d[i] as number) <= spitze * 0.04) continue;
    const vor = Math.max(0, (i - a) / b.sampleRate - 0.002);
    return [von + vor, dauer - vor];
  }
  return [von, dauer];
}

export function schwenk(ctx: BaseAudioContext, seite: number, out: AudioNode): AudioNode {
  if (seite === 0 || typeof ctx.createStereoPanner !== 'function') return out;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, seite));
  p.connect(out);
  return p;
}

export class RummelBank {
  private readonly basis: string;
  readonly zufall: () => number;
  private liste: RummelListe | null = null;
  private readonly puffer = new Map<string, AudioBuffer>();
  private readonly bestellt = new Set<string>();
  private readonly stellen = new Map<string, readonly Stelle[]>();
  private readonly beutel = new Map<string, Beutel>();

  constructor(basis: string, zufall: () => number = Math.random) {
    this.basis = basis;
    this.zufall = zufall;
  }

  get bereit(): boolean {
    return this.liste !== null;
  }

  async lade(): Promise<void> {
    try {
      const r = await holen(`${this.basis}rummel.json`);
      if (r.ok) this.liste = (await r.json()) as RummelListe;
    } catch {
      this.liste = null;
    }
  }

  /** Für Tests und Hörproben: fertige Daten einsetzen. */
  setze(liste: RummelListe, puffer: ReadonlyMap<string, AudioBuffer>): void {
    this.liste = liste;
    for (const [n, b] of puffer) this.puffer.set(n, b);
  }

  /** Holt die Datei eines Ortes; true, sobald sie da ist. */
  hol(ctx: BaseAudioContext, ort: string): boolean {
    const e = this.liste?.[ort];
    if (this.puffer.has(ort)) return true;
    if (!e || this.bestellt.has(ort)) return false;
    this.bestellt.add(ort);
    holePuffer(this.basis + e.datei).then((a) => ctx.decodeAudioData(a))
      .then((a) => void this.puffer.set(ort, a), (f: unknown) => console.warn('Rummelton fehlt:', f));
    return false;
  }

  schleife(ort: string, name: string): Schleife | null {
    const buffer = this.puffer.get(ort), s = this.liste?.[ort]?.stellen[name]?.[0];
    return buffer && s ? { buffer, von: s[0], bis: s[0] + s[1] } : null;
  }

  /** Spielt eine Aufnahme, nie zweimal dieselbe Fassung hintereinander. Liefert die Dauer, 0 = keine da. */
  spiele(ctx: BaseAudioContext, out: AudioNode, ort: string, name: string, w: Wurf): number {
    const b = this.puffer.get(ort), roh = this.liste?.[ort]?.stellen[name], k = `${ort}/${name}`;
    if (!b || !roh || roh.length === 0) return 0;
    let l = this.stellen.get(k), z = this.beutel.get(k);
    if (!l) this.stellen.set(k, (l = roh.map((s) => einsatz(b, s))));
    if (!z) this.beutel.set(k, (z = new Beutel(l.length, this.zufall)));
    const [von, dauer] = l[z.zieh()] as Stelle, rate = Math.max(0.2, w.rate ?? 1), t = Math.max(ctx.currentTime, w.t ?? 0);
    const src = ctx.createBufferSource(), g = gain(ctx, w.pegel);
    src.buffer = b;
    src.playbackRate.value = rate;
    let ende: AudioNode = src;
    if (w.tief) ende = ende.connect(filter(ctx, 'lowpass', w.tief));
    if (w.hoch) ende = ende.connect(filter(ctx, 'highpass', w.hoch));
    ende.connect(g).connect(schwenk(ctx, w.seite ?? 0, out));
    const s = dauer / rate;
    g.gain.setValueAtTime(w.pegel, t + s * 0.9);
    g.gain.linearRampToValueAtTime(SILENT, t + s);
    src.start(t, von);
    src.stop(t + s);
    return s;
  }
}
