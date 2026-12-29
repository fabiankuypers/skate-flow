/**
 * src/audio/rempler.ts: Stimmen der Leute, die der Fahrer aus dem Weg schubst. Alles synthetisch: ein Sägezahn als Stimmband, drei
 * Formantfilter als Mund, dazu Hauch und Konsonanten aus Rauschen. Niemand sagt echte Wörter, alle reden in derselben Quatschsprache,
 * darum passt es zu jeder Karte und beiden Sprachen. Jede Person behält ihre Stimme (Tonhöhe und Mundgröße aus `stimme`).
 */
import type { Rempler } from '../look/weit/rummel';
import { schwenk } from './rummelBank';
import { SILENT, clamp01, filter, gain, noise, tone, type Dest } from './synth';

type Vokal = 'a' | 'ae' | 'e' | 'i' | 'o' | 'u' | 'm';
const FORMANT: Readonly<Record<Vokal, readonly [number, number, number]>> = {
  a: [820, 1250, 2550], ae: [680, 1720, 2500], e: [440, 1950, 2600], i: [300, 2250, 3050], o: [460, 820, 2600], u: [330, 700, 2500], m: [260, 900, 2200],
};
/** Silbe: Beginn, Dauer, Tonhöhe am Anfang, in der Mitte und am Ende (mal Grundton), Vokal von/bis, Lautstärke, Anlaut. */
interface Silbe { readonly t: number; readonly d: number; readonly f: readonly [number, number, number]; readonly v: readonly [Vokal, Vokal]; readonly laut?: number; readonly an?: 'h' | 't' | 's' | 'f' }

/** Spricht Silben ab d.t; liefert die Dauer. grund = Tonhöhe in Hz, mund = Streckung der Formanten. */
function sprich(d: Dest, silben: readonly Silbe[], grund: number, mund: number): number {
  const { ctx, t } = d, ende = Math.max(...silben.map((s) => s.t + s.d)), o = ctx.createOscillator(), o2 = ctx.createOscillator(), huelle = gain(ctx, SILENT), roh = gain(ctx, 0.5);
  o.type = 'sawtooth'; o2.type = 'square';
  const g2 = gain(ctx, 0.22);
  o.connect(roh); o2.connect(g2).connect(roh);
  roh.connect(huelle);
  const f = [0, 1, 2].map((i) => { const b = filter(ctx, 'bandpass', FORMANT.a[i as 0], [5, 8, 9][i]!); huelle.connect(b).connect(gain(ctx, [1.5, 1.05, 0.55][i]!)).connect(d.out); return b; });
  huelle.connect(filter(ctx, 'lowpass', 420)).connect(gain(ctx, 0.22)).connect(d.out);
  huelle.gain.setValueAtTime(SILENT, t);
  for (const [k, s] of silben.entries()) {
    const a = t + s.t, e = a + s.d, laut = s.laut ?? 1;
    for (const q of [o, o2]) {
      if (k === 0) q.frequency.setValueAtTime(grund * s.f[0], a); else q.frequency.exponentialRampToValueAtTime(grund * s.f[0], a);
      q.frequency.exponentialRampToValueAtTime(grund * s.f[1], a + s.d * 0.4); q.frequency.exponentialRampToValueAtTime(grund * s.f[2], e);
    }
    f.forEach((b, i) => { const von = FORMANT[s.v[0]][i]! * mund, bis = FORMANT[s.v[1]][i]! * mund; if (k === 0) b.frequency.setValueAtTime(von, a); else b.frequency.linearRampToValueAtTime(von, a); b.frequency.setValueAtTime(von, a + s.d * 0.25); b.frequency.linearRampToValueAtTime(bis, a + s.d * 0.8); });
    huelle.gain.setValueAtTime(SILENT, a); huelle.gain.linearRampToValueAtTime(laut, a + Math.min(0.03, s.d * 0.3)); huelle.gain.setValueAtTime(laut * 0.85, a + s.d * 0.6); huelle.gain.linearRampToValueAtTime(SILENT, e);
    if (s.an) {
      const [hz, laenge, pegel] = ({ h: [1500, 0.07, 0.35], t: [3600, 0.022, 0.5], s: [5600, 0.06, 0.3], f: [2600, 0.12, 0.3] } as const)[s.an], w = gain(ctx, SILENT), von = Math.max(t, s.an === 'f' ? e - 0.02 : a - laenge * 0.5);
      w.gain.setValueAtTime(SILENT, von); w.gain.linearRampToValueAtTime(pegel * laut, von + laenge * 0.3); w.gain.linearRampToValueAtTime(SILENT, von + laenge);
      noise(ctx, von, laenge + 0.02, w, von * 7);
      w.connect(filter(ctx, 'bandpass', hz * mund, 1.1)).connect(d.out);
    }
  }
  for (const q of [o, o2]) { q.start(t); q.stop(t + ende + 0.05); }
  return ende + 0.15;
}

/** Quatschrede: fünf bis acht Silben, in der Mitte eine laute, am Ende ein langes Ausrufezeichen. */
function schimpfe(z: () => number): Silbe[] {
  const V: readonly Vokal[] = ['a', 'ae', 'o', 'e', 'a', 'u'], n = 5 + Math.floor(z() * 4), hoch = 1 + Math.floor(z() * (n - 2)), l: Silbe[] = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const letzte = i === n - 1, d = letzte ? 0.3 : i === hoch ? 0.19 : 0.09 + 0.05 * z(), h = (letzte ? 1.55 : i === hoch ? 1.75 : 1.25 - 0.03 * i) * (0.94 + 0.12 * z()), v = V[Math.floor(z() * V.length)]!;
    l.push({ t, d, f: [h * 0.9, h * 1.12, letzte ? h * 0.62 : h * 0.88], v: [v, letzte ? 'a' : V[Math.floor(z() * V.length)]!], laut: letzte || i === hoch ? 1 : 0.7, ...(z() < 0.6 ? { an: (['t', 'h', 's'] as const)[Math.floor(z() * 3)]! } : {}) });
    t += d + 0.018 + (i === hoch ? 0.05 : 0);
  }
  return l;
}

const RUFE: Readonly<Record<'schubs' | 'weicht' | 'versoehnt' | 'lacht', readonly (readonly Silbe[])[]>> = {
  schubs: [
    [{ t: 0.02, d: 0.3, f: [1.25, 1.95, 1.15], v: ['e', 'i'], an: 'h' }],
    [{ t: 0, d: 0.46, f: [1, 2.3, 1.5], v: ['u', 'a'] }],
    [{ t: 0, d: 0.13, f: [1.5, 1.35, 0.8], v: ['u', 'u'], an: 'f' }],
    [{ t: 0, d: 0.12, f: [1.3, 1.6, 1.5], v: ['o', 'o'] }, { t: 0.13, d: 0.26, f: [1.6, 2, 1.05], v: ['o', 'i'] }],
    [0, 1, 2, 3].map((i) => ({ t: i * 0.1, d: 0.085, f: [1.5 + 0.12 * i, 1.8 + 0.12 * i, 1.4] as const, v: ['ae', 'a'] as const, laut: 0.75 + 0.08 * i })),
  ],
  weicht: [
    [{ t: 0, d: 0.13, f: [1.3, 1.5, 1.6], v: ['o', 'o'] }, { t: 0.15, d: 0.34, f: [1.7, 2.1, 1.75], v: ['e', 'e'] }],
    [{ t: 0, d: 0.3, f: [1, 2, 2.3], v: ['u', 'i'], an: 'h' }],
  ],
  versoehnt: [
    [{ t: 0, d: 0.13, f: [1, 1.05, 1], v: ['m', 'm'], laut: 0.9 }, { t: 0.17, d: 0.26, f: [1.25, 1.42, 1.3], v: ['m', 'm'], laut: 0.9 }],
    [{ t: 0, d: 0.5, f: [1.35, 1.25, 0.9], v: ['a', 'o'], laut: 0.6, an: 'h' }],
    [{ t: 0, d: 0.14, f: [1.3, 1.4, 1.3], v: ['a', 'a'], laut: 0.6, an: 'h' }, { t: 0.17, d: 0.14, f: [1.2, 1.25, 1.1], v: ['a', 'a'], laut: 0.5, an: 'h' }],
  ],
  lacht: [[0, 1, 2, 3, 4, 5].map((i) => ({ t: i * 0.145, d: 0.095, f: [1.75 - i * 0.09, 1.9 - i * 0.1, 1.5 - i * 0.09] as const, v: ['a', 'a'] as const, laut: 1 - i * 0.08, an: 'h' as const }))],
};

/** Hund jault, Affe kreischt. */
function tier(d: Dest, wer: 'hund' | 'affe', sauer: boolean, z: () => number): number {
  const hund = wer === 'hund', n = sauer ? 3 + Math.floor(z() * 3) : hund ? 2 : 3;
  return sprich(d, Array.from({ length: n }, (_, i) => hund ? (sauer ? { t: i * 0.2, d: 0.1, f: [1.1, 1.3, 0.7] as const, v: ['a', 'o'] as const, an: 'h' as const } : { t: i * 0.17, d: 0.13, f: [2.2, 3.1, 1.7] as const, v: ['i', 'e'] as const, laut: 0.7 })
    : { t: i * 0.13, d: 0.1, f: [1.8 + 0.15 * i, 2.7 + 0.2 * i, 2] as const, v: ['u', 'ae'] as const, laut: 0.8 }), hund ? 290 : 380, 1.35);
}

export class Remplerstimmen {
  private readonly z: () => number;
  private zuletzt: Record<string, number> = {};
  private belegt: { bis: number; was: string }[] = [];
  private rumsT = -9;

  constructor(zufall: () => number = Math.random) { this.z = zufall; }

  /** ohr: Ort und Blickrichtung des Fahrers. */
  spiele(ctx: BaseAudioContext, out: AudioNode, r: Rempler, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }, pegel: number): void {
    const t = ctx.currentTime, dx = r.x - ohr.x, dz = r.z - ohr.z, weit = Math.hypot(dx, r.y - ohr.y, dz), leise = pegel / (1 + (weit / 11) ** 2), z = this.z;
    const seite = weit < 0.5 ? 0 : (0.75 * (dx * -ohr.dz + dz * ohr.dx)) / weit;
    if (r.was === 'schubs' && t - this.rumsT > 0.06) {
      // Weicher Rumms: Schulter gegen Schulter, dazu Stoff
      this.rumsT = t;
      const g = gain(ctx, SILENT), k = pegel * (0.55 + 0.6 * clamp01(r.kraft)), w = gain(ctx, SILENT);
      g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(SILENT, t + 0.16); g.connect(out);
      tone(ctx, 'triangle', 165, t, 0.18, g).frequency.exponentialRampToValueAtTime(58, t + 0.1);
      w.gain.setValueAtTime(k * 0.5, t); w.gain.exponentialRampToValueAtTime(SILENT, t + 0.11); w.connect(filter(ctx, 'bandpass', 1100, 0.8)).connect(out);
      noise(ctx, t, 0.13, w, t * 3);
    }
    // Höchstens drei Stimmen zugleich, davon zwei, die schimpfen
    this.belegt = this.belegt.filter((b) => b.bis > t);
    if (this.belegt.length >= 3 || (r.was === 'schimpf' && this.belegt.filter((b) => b.was === 'schimpf').length >= 2)) return;
    const an = t + (r.was === 'schubs' ? 0.03 + 0.05 * z() : 0.02), g = gain(ctx, leise * (r.was === 'versoehnt' ? 0.7 : 1)), d: Dest = { ctx, out: g, t: an };
    g.connect(filter(ctx, 'lowpass', Math.max(1800, 9000 - weit * 260))).connect(schwenk(ctx, seite, out));
    let dauer: number;
    if (r.wer !== 'mensch') dauer = tier(d, r.wer, r.was === 'schimpf', z);
    else {
      // Etwa die Hälfte klingt tief, die andere hoch
      const tief = (r.stimme * 13.7) % 1 < 0.5, q = (r.stimme * 5.3) % 1, grund = tief ? 112 + 38 * q : 195 + 60 * q, mund = tief ? 0.93 + 0.08 * q : 1.1 + 0.1 * q;
      if (r.was === 'schimpf') dauer = sprich(d, schimpfe(z), grund, mund);
      else {
        const l = RUFE[r.was];
        let i = Math.floor(z() * l.length);
        if (l.length > 1 && i === this.zuletzt[r.was]) i = (i + 1) % l.length;
        this.zuletzt[r.was] = i;
        dauer = sprich(d, l[i]!, grund, mund);
      }
    }
    this.belegt.push({ bis: an + dauer, was: r.was });
  }
}
