/**
 * src/audio/filmTon.ts: Ton der Geschichte: gesprochene Zeilen (public/story), Mika über Funk, dazu in den Filmszenen Gemurmel, Jubel und
 * die Trommeln der Einmärsche. Läuft am Musikweg vorbei; die Musik weicht der Stimme aus.
 */
import LIPPEN from '../film/lippen.json';
import type { RummelBank } from './rummelBank';
import { SILENT, filter, gain } from './synth';

export interface Sprechprobe {
  /** Sekunden seit Beginn der Aufnahme. */
  zeit(): number;
  stopp(): void;
}
export type MengenRuf = 'jubelKlein' | 'jubelGross' | 'raunen' | 'hey';
interface Wege { readonly ctx: AudioContext; readonly out: AudioNode; readonly musik: AudioParam }

const STIMME_PEGEL = 1.5, FUNK_PEGEL = 1.25, MUSIK_LEISE = 0.32, TROMMEL_BPM = 96;
/** Schläge eines Takts der Trommeln in Achteln: Stärke der tiefen und der hohen Trommel. */
const TIEF = [1, 0, 0, 0.55, 0.9, 0, 0.4, 0], HOCH = [0, 0, 0.5, 0, 0, 0.35, 0.6, 0.7];

/** Kennzeichen der Aufnahme: neu Eingesprochenes hat andere Längen und kommt so am Zwischenspeicher vorbei. */
const fassung = (id: string): string => { const l = (LIPPEN as Readonly<Record<string, { readonly dauer: number; readonly ende: number } | undefined>>)[id]; return l ? `${l.dauer}-${l.ende}` : '0'; };

export class FilmTon {
  private readonly puffer = new Map<string, Promise<AudioBuffer | null>>();
  private readonly wege: () => Wege | null;
  private readonly bank: RummelBank;
  private murmeln: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private trommel: { g: GainNode; naechster: number; schlag: number; uhr: ReturnType<typeof setInterval> } | null = null;
  private spricht = 0;

  constructor(bank: RummelBank, wege: () => Wege | null) {
    this.bank = bank;
    this.wege = wege;
  }

  /** Derselbe Ausgang wie die Dialoge. Auch Änderungen der Lautstärke wirken sofort. */
  video(v: HTMLVideoElement): () => void {
    const w=this.wege();
    if(!w){v.muted=true;return ()=>{};}
    const source=w.ctx.createMediaElementSource(v);
    source.connect(w.out);
    return ()=>source.disconnect();
  }

  private hol(id: string): Promise<AudioBuffer | null> {
    let p = this.puffer.get(id);
    const w = this.wege();
    if (!w) return Promise.resolve(null);
    if (!p) {
      p = fetch(new URL(`${import.meta.env?.BASE_URL ?? './'}story/${id}.mp3?v=${fassung(id)}`, document.baseURI)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((a) => w.ctx.decodeAudioData(a))
        .catch((e: unknown) => { console.warn(`Stimme ${id} fehlt:`, e); return null; });
      this.puffer.set(id, p);
    }
    return p;
  }
  async lade(ids: readonly string[]): Promise<void> {
    const w = this.wege();
    if (w) this.bank.hol(w.ctx, 'publikum');
    await Promise.all(ids.map((id) => this.hol(id)));
  }

  /** Eine Zeile sprechen; null, wenn es keinen Ton gibt (dann läuft nur der Untertitel). */
  async sprich(id: string, funk = false): Promise<Sprechprobe | null> {
    const b = await this.hol(id), w = this.wege();
    if (!b || !w || w.ctx.state !== 'running') return null;
    const { ctx } = w, src = ctx.createBufferSource(), g = gain(ctx, funk ? FUNK_PEGEL : STIMME_PEGEL), t0 = ctx.currentTime + 0.02;
    src.buffer = b;
    if (funk) src.connect(filter(ctx, 'highpass', 420)).connect(filter(ctx, 'peaking', 1700)).connect(filter(ctx, 'lowpass', 3600)).connect(g).connect(w.out);
    else src.connect(g).connect(w.out);
    this.spricht += 1;
    w.musik.cancelScheduledValues(t0);
    w.musik.setTargetAtTime(MUSIK_LEISE, t0, 0.12);
    src.start(t0);
    let zu = false;
    const aus = (): void => {
      if (zu) return;
      zu = true;
      this.spricht -= 1;
      if (this.spricht === 0) { const t = ctx.currentTime; w.musik.cancelScheduledValues(t); w.musik.setTargetAtTime(1, t + 0.15, 0.4); }
    };
    src.onended = aus;
    return {
      zeit: () => ctx.currentTime - t0,
      stopp() { if (zu) return; g.gain.setTargetAtTime(SILENT, ctx.currentTime, 0.02); src.stop(ctx.currentTime + 0.1); aus(); },
    };
  }

  /** Gemurmel der Menge, 0 = still. */
  menge(pegel: number, inS = 0.8): void {
    const w = this.wege(), s = w && this.bank.schleife('publikum', 'murmeln');
    if (!w || !s) return;
    if (!this.murmeln) {
      const src = w.ctx.createBufferSource(), g = gain(w.ctx, SILENT);
      src.buffer = s.buffer; src.loop = true; src.loopStart = s.von; src.loopEnd = s.bis;
      src.connect(g).connect(w.out);
      src.start(0, s.von);
      this.murmeln = { src, g };
    }
    this.murmeln.g.gain.setTargetAtTime(Math.max(SILENT, pegel), w.ctx.currentTime, inS / 3);
  }
  ruf(art: MengenRuf, pegel = 0.5): void {
    const w = this.wege();
    if (w) this.bank.spiele(w.ctx, w.out, 'publikum', art, { pegel });
  }

  /** Trommeln der Einmärsche an, aus oder leiser. */
  trommeln(pegel: number, inS = 0.4): void {
    const w = this.wege();
    if (!w) return;
    const { ctx } = w;
    if (!this.trommel) {
      if (pegel <= 0) return;
      const g = gain(ctx, SILENT);
      g.connect(w.out);
      this.trommel = { g, naechster: ctx.currentTime + 0.1, schlag: 0, uhr: setInterval(() => this.takt(), 80) };
    }
    this.trommel.g.gain.setTargetAtTime(Math.max(SILENT, pegel), ctx.currentTime, inS / 3);
  }
  private takt(): void {
    const w = this.wege(), t = this.trommel;
    if (!w || !t) return;
    while (t.naechster < w.ctx.currentTime + 0.25) {
      const i = t.schlag % 8, a = TIEF[i]!, b = HOCH[i]!;
      if (a) this.fell(w.ctx, t.g, t.naechster, 74, a);
      if (b) this.fell(w.ctx, t.g, t.naechster + 0.004, 138, b * 0.55);
      t.schlag += 1;
      t.naechster += 60 / TROMMEL_BPM / 2;
    }
  }
  private fell(ctx: AudioContext, out: AudioNode, t: number, hz: number, kraft: number): void {
    const o = ctx.createOscillator(), g = gain(ctx, SILENT);
    o.type = 'sine';
    o.frequency.setValueAtTime(hz * 1.9, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.07);
    g.gain.setValueAtTime(kraft * 0.9, t);
    g.gain.exponentialRampToValueAtTime(SILENT, t + 0.42);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + 0.45);
    // Schlägel auf dem Fell
    const n = ctx.createBufferSource(), l = Math.floor(ctx.sampleRate * 0.05), b = ctx.createBuffer(1, l, ctx.sampleRate), d = b.getChannelData(0), h = gain(ctx, kraft * 0.35);
    for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / l) ** 3;
    n.buffer = b;
    n.connect(filter(ctx, 'lowpass', hz * 9)).connect(h).connect(out);
    n.start(t);
  }

  /** Stoff, Papier, Kreide: kurze Geräusche der Requisiten. */
  geraeusch(art: 'papier' | 'stoff' | 'kreide' | 'biss' | 'luft'): void {
    const w = this.wege();
    if (!w) return;
    const { ctx } = w, [dauer, hz, q, pegel, koerner] = ({ papier: [0.35, 4200, 0.7, 0.3, 26], stoff: [0.4, 900, 0.5, 0.35, 5], kreide: [0.24, 2600, 2.2, 0.22, 60], biss: [0.16, 1500, 0.8, 0.4, 9], luft: [1.3, 700, 0.6, 0.25, 0] } as const)[art];
    const l = Math.floor(ctx.sampleRate * dauer), b = ctx.createBuffer(1, l, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < l; i++) { const u = i / l; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u) * (koerner ? 0.35 + 0.65 * Math.abs(Math.sin(u * koerner + Math.sin(u * 17) * 2)) : 1); }
    const src = ctx.createBufferSource(), f = filter(ctx, 'bandpass', hz);
    f.Q.value = q;
    src.buffer = b;
    src.connect(f).connect(gain(ctx, pegel)).connect(w.out);
    src.start();
  }

  /** Alles still, nach dem Film. */
  ende(): void {
    const t = this.wege()?.ctx.currentTime ?? 0, m = this.murmeln, d = this.trommel;
    if (m) { m.g.gain.setTargetAtTime(SILENT, t, 0.25); m.src.stop(t + 1.2); }
    if (d) { clearInterval(d.uhr); d.g.gain.setTargetAtTime(SILENT, t, 0.15); setTimeout(() => d.g.disconnect(), 900); }
    this.murmeln = this.trommel = null;
  }
}
