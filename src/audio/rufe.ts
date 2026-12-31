/**
 * src/audio/rufe.ts: Einzelrufe eines Ortes. Über der Umgebungsschleife meldet sich alle paar Sekunden etwas, das es nur hier gibt:
 * Sirene und Hubschrauber in der Stadt, Feuerwerk und Longtail-Boote vor Koh Phangan, Tokeh im Tal, Brandung und Wal an der Klippe.
 * Aufnahmen in public/ton/rufe-<ort>.m4a, Lage in rufe.json (gebaut mit tools/ton-rufe.py). Fehlt etwas, bleibt es einfach still.
 */

import type { LevelId, Vec3 } from '../core/types';
import type { Stelle } from './bank';
import { SILENT, gain } from './synth';
import { holen, holePuffer } from '../render/holen';

export interface RufListe {
  readonly [ort: string]: { readonly datei: string; readonly rufe: Readonly<Record<string, readonly Stelle[]>> };
}

/** Pausen zwischen zwei Rufen in Sekunden. */
const PAUSE: readonly [number, number] = [6, 17];
/** Die ersten Sekunden gehören dem Ort: der erste Ruf kommt früh. */
const ERSTER_S = 2.5;
const RAND_S = 0.02;

/** Fällt man hier ins Wasser? */
export function nass(karte: LevelId, pos: Vec3): boolean {
  return karte === 'uluwatu' || (karte === 'kohPhangan' && pos.x < 10) || (karte === 'canggu' && pos.z > 100) || (karte === 'sriThanu' && pos.x < -16) || (karte === 'laternenbucht' && pos.x < -16);
}

export class OrtsRufe {
  private readonly basis: string;
  private readonly zufall: () => number;
  private liste: RufListe | null = null;
  private readonly puffer = new Map<string, AudioBuffer>();
  private readonly bestellt = new Set<string>();
  private karte: LevelId | null = null;
  private warte = ERSTER_S;
  private letzter = '';

  constructor(basis: string, zufall: () => number = Math.random) {
    this.basis = basis;
    this.zufall = zufall;
  }

  async lade(): Promise<void> {
    try {
      const r = await holen(`${this.basis}rufe.json`);
      if (r.ok) this.liste = (await r.json()) as RufListe;
    } catch {
      this.liste = null;
    }
  }

  /** Für Tests und Hörproben: fertige Daten einsetzen. */
  setze(liste: RufListe, puffer: ReadonlyMap<string, AudioBuffer>): void {
    this.liste = liste;
    for (const [n, b] of puffer) this.puffer.set(n, b);
  }

  private hol(ctx: BaseAudioContext, ort: string): AudioBuffer | null {
    const b = this.puffer.get(ort), e = this.liste?.[ort];
    if (b || !e || this.bestellt.has(ort)) return b ?? null;
    this.bestellt.add(ort);
    holePuffer(this.basis + e.datei).then((a) => ctx.decodeAudioData(a))
      .then((a) => void this.puffer.set(ort, a), (f: unknown) => console.warn('Rufe fehlen:', f));
    return null;
  }

  private spiele(ctx: BaseAudioContext, out: AudioNode, ort: string, name: string, pegel: number, weite: number, rate = 1): number {
    const b = this.hol(ctx, ort), l = this.liste?.[ort]?.rufe[name];
    if (!b || !l || l.length === 0) return 0;
    const [von, dauer] = l[Math.min(l.length - 1, Math.floor(this.zufall() * l.length))] as Stelle;
    const src = ctx.createBufferSource(), g = gain(ctx, SILENT), t = ctx.currentTime;
    src.buffer = b;
    src.playbackRate.value = rate;
    g.gain.setValueAtTime(SILENT, t);
    g.gain.linearRampToValueAtTime(pegel, t + RAND_S);
    src.connect(g);
    if (weite > 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = (this.zufall() * 2 - 1) * weite;
      g.connect(p).connect(out);
    } else g.connect(out);
    src.start(t, von);
    src.stop(t + dauer / rate);
    return dauer / rate;
  }

  /** Spielklang (Schleuder, Sturz ins Wasser). false = keine Aufnahme da. */
  einzeln(ctx: BaseAudioContext, out: AudioNode, name: string, pegel: number): boolean {
    return this.spiele(ctx, out, 'spiel', name, pegel, 0, 0.94 + this.zufall() * 0.12) > 0;
  }

  /** Je Bild: Zeit läuft nur, solange gefahren wird. */
  update(ctx: BaseAudioContext, out: AudioNode, karte: LevelId, dtS: number, pegel: number): void {
    this.hol(ctx, 'spiel');
    if (karte !== this.karte) {
      this.karte = karte;
      this.warte = ERSTER_S;
      this.letzter = '';
    }
    this.hol(ctx, karte);
    this.warte -= dtS;
    const e = this.liste?.[karte];
    if (this.warte > 0 || !e || !this.puffer.has(karte)) return;
    const namen = Object.keys(e.rufe), frei = namen.filter((n) => n !== this.letzter), wahl = frei.length > 0 ? frei : namen;
    const name = wahl[Math.min(wahl.length - 1, Math.floor(this.zufall() * wahl.length))];
    if (name === undefined) return;
    this.letzter = name;
    const s = this.spiele(ctx, out, karte, name, pegel * (0.65 + 0.35 * this.zufall()), 0.75, 0.97 + this.zufall() * 0.06);
    this.warte = s + PAUSE[0] + this.zufall() * (PAUSE[1] - PAUSE[0]);
  }
}
