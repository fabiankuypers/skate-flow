/**
 * src/audio/schlaege.ts: Einzelgeräusche aus den Aufnahmen. Jeder Eintrag schichtet eine bis drei Aufnahmen mit
 * eigener Tonhöhe und eigenem Pegel (dazu wenig Synthese für Gewicht und Wischen). Gibt es keine Aufnahme, liefert
 * spielSchlag null und die Tonmaschine nimmt die synthetische Fassung aus voices.ts.
 * Pegel und Tonhöhen hier sind eigene Hypothesen; das Muster (Zufallsaufnahme plus Zufallshöhe, Pop am lautesten)
 * folgt recherche/07-audio.md, Abschnitt 4.
 */

import type { SchlagArt, TonBank } from './bank';
import { SILENT, ahr, clamp01, filter, finite, gain, noise, perc, tone, type Dest } from './synth';
import type { VoiceId, VoiceParams } from './voices';

interface Lage {
  /** Pegel 0..1. */
  readonly g: number;
  /** Tonhöhe, 1 = wie aufgenommen. */
  readonly r?: number;
  /** Streuung der Tonhöhe (Standard ± 6 %). */
  readonly s?: number;
  readonly tief?: number;
  readonly hoch?: number;
  readonly nach?: number;
  /** Anhebung in dB zwischen zwei Zeiten nach dem Einsatz (s). */
  readonly hub?: readonly [number, number, number];
  /** Höchstdauer in Sekunden, danach kurz ausblenden. */
  readonly kurz?: number;
}

/** Eine Aufnahme spielen; liefert, wie lange sie klingt (0 = keine Aufnahme da). */
export function aufnahme(d: Dest, bank: TonBank, art: SchlagArt, l: Lage): number {
  const a = bank.schlag(art);
  if (!a) return 0;
  const t = d.t + (l.nach ?? 0);
  const rate = Math.max(0.25, (l.r ?? 1) * bank.streu(l.s ?? 0.06));
  const src = d.ctx.createBufferSource();
  src.buffer = a.buffer;
  src.playbackRate.value = rate;
  const g = gain(d.ctx, l.g * bank.streu(0.12));
  let kopf: AudioNode = src;
  if (l.tief) kopf = kopf.connect(filter(d.ctx, 'lowpass', l.tief));
  if (l.hoch) kopf = kopf.connect(filter(d.ctx, 'highpass', l.hoch));
  kopf.connect(g).connect(d.out);
  const ganz = a.dauer / rate;
  const klingt = Math.min(ganz, l.kurz ?? ganz);
  if (klingt < ganz) g.gain.setTargetAtTime(SILENT, t + klingt * 0.6, klingt * 0.12);
  if (l.hub) {
    const [dB, von, bis] = l.hub;
    const v = g.gain.value;
    g.gain.setValueAtTime(v, t + von);
    g.gain.linearRampToValueAtTime(v * Math.pow(10, dB / 20), t + von + 0.012);
    g.gain.setValueAtTime(v * Math.pow(10, dB / 20), t + bis);
    g.gain.linearRampToValueAtTime(v, t + bis + 0.03);
  }
  src.start(t, a.von);
  src.stop(t + klingt);
  return klingt + (l.nach ?? 0);
}

/** Tiefer Körper unter Pop und Landung: gibt Gewicht, ohne zu dröhnen. */
function wucht(d: Dest, f0: number, f1: number, dauer: number, pegel: number): void {
  const g = gain(d.ctx, SILENT);
  g.connect(d.out);
  perc(g.gain, d.t, pegel, 0.003, dauer);
  const o = tone(d.ctx, 'sine', f0, d.t, dauer + 0.05, g);
  o.frequency.exponentialRampToValueAtTime(f1, d.t + dauer * 0.6);
}

/** Ein Ton, der von f0 nach f1 gleitet: hohles Holz oder Federn. */
function ton(d: Dest, art: OscillatorType, f0: number, f1: number, dauer: number, pegel: number, nach: number): void {
  const g = gain(d.ctx, SILENT), t = d.t + nach;
  g.connect(d.out);
  perc(g.gain, t, pegel, 0.004, dauer);
  tone(d.ctx, art, f0, t, dauer + 0.05, g).frequency.exponentialRampToValueAtTime(f1, t + dauer * 0.7);
}

export const BONELESS_PROBE = { art: 'a' };

/** Rauschen durch ein wanderndes Band: Brett dreht sich durch die Luft. */
function wisch(d: Dest, bank: TonBank, f0: number, f1: number, dauer: number, pegel: number, nach = 0): void {
  const t = d.t + nach;
  const f = filter(d.ctx, 'bandpass', f0, 1.4);
  const g = gain(d.ctx, SILENT);
  f.connect(g).connect(d.out);
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dauer * 0.6);
  ahr(g.gain, t, pegel, dauer * 0.4, dauer * 0.1, dauer * 0.5);
  noise(d.ctx, t, dauer + 0.05, f, bank.wurf() * 1.8);
}

const st = (p: VoiceParams, sonst: number): number => clamp01(finite(p.intensity ?? sonst, sonst));

type Schlagfn = (d: Dest, p: VoiceParams, bank: TonBank) => number;

function schienenschlag(d: Dest, p: VoiceParams, bank: TonBank, pegel: number): number {
  const v = p.variant ?? 'rail';
  const i = 0.75 + 0.25 * st(p, 0.7);
  if (v === 'ledge') {
    aufnahme(d, bank, 'land', { g: 0.3 * pegel * i, r: 1.25, tief: 2600, kurz: 0.12 });
    return aufnahme(d, bank, 'kante', { g: 0.85 * pegel * i, r: 0.95 });
  }
  if (v === 'coping') {
    aufnahme(d, bank, 'schiene', { g: 0.35 * pegel * i, r: 0.62, tief: 3500, kurz: 0.25 });
    return aufnahme(d, bank, 'coping', { g: 0.9 * pegel * i });
  }
  aufnahme(d, bank, 'kante', { g: 0.4 * pegel * i, r: 1.15, kurz: 0.08 });
  return aufnahme(d, bank, 'schiene', { g: 0.95 * pegel * i, s: 0.05 });
}

export const SCHLAEGE: Readonly<Partial<Record<VoiceId, Schlagfn>>> = {
  push: (d, p, b) => aufnahme(d, b, 'revert', { g: 0.35 * st(p, 0.5), r: 0.62, tief: 1800, kurz: 0.16 }),
  pop: (d, p, b) => {
    const i = 0.78 + 0.22 * st(p, 0.5);
    wucht(d, 190, 95, 0.06, 0.28 * i);
    return aufnahme(d, b, 'pop', { g: i, r: 1.04 });
  },
  boneless: (d, p, b) => {
    const i = 0.8 + 0.2 * st(p, 0.7), art = BONELESS_PROBE.art;
    // Der Fuß stampft auf: Wucht, Sohle, kurzes Reiben.
    wucht(d, 150, 48, 0.17, 0.78 * i);
    aufnahme(d, b, 'koerper', { g: 0.55 * i, r: 1.15, kurz: 0.13 });
    aufnahme(d, b, 'revert', { g: (art === 'c' ? 0.6 : 0.32) * i, r: 0.72, tief: 3200, kurz: art === 'c' ? 0.19 : 0.11 });
    // Das Brett knallt tief und hohl hinterher.
    aufnahme(d, b, 'pop', { g: 0.95 * i, r: 0.72, s: 0.04, nach: 0.028 });
    aufnahme(d, b, 'pop', { g: 0.4 * i, r: 1.02, s: 0.04, nach: 0.031 });
    ton(d, 'triangle', 212, 150, 0.15, 0.26 * i, 0.03);
    if (art === 'b') ton(d, 'sine', 130, 430, 0.24, 0.3 * i, 0.045);
    // Die Hand reißt es hoch.
    wisch(d, b, 260, 1900, 0.34, 0.3 * i, 0.05);
    return 0.5;
  },
  flick: (d, p, b) => {
    const i = 0.16 * st(p, 0.7) * b.streu(0.2);
    const k = b.streu(0.12);
    wisch(d, b, 700 * k, 2600 * k, 0.12, i);
    wisch(d, b, 900 * k, 3200 * k, 0.12, i * 0.7, 0.13);
    return 0.27;
  },
  /** Füße fangen das Brett. */
  fang: (d, p, b) => p.variant === 'boneless' ? aufnahme(d, b, 'pop', { g: 0.3, r: 1.28, tief: 5200, kurz: 0.09 }) + aufnahme(d, b, 'fuge', { g: 0.42, r: 1.15 }) : aufnahme(d, b, 'fuge', { g: 0.3 * st(p, 0.6), r: 1.35, s: 0.1 }),
  land: (d, p, b) => {
    const i = st(p, 0.4);
    // Kleiner Hüpfer: kurzes Klacken. Großer Fall: tiefer, länger, mit Wucht und scheppernden Achsen.
    const n = aufnahme(d, b, 'land', { g: 0.42 + 0.58 * i, r: 1.12 - 0.24 * i, tief: 4500 + 9000 * i, kurz: 0.16 + 0.34 * i });
    if (i > 0.15) wucht(d, 105, 44, 0.12 + 0.16 * i, 0.75 * i);
    if (i > 0.55) aufnahme(d, b, 'sturzbrett', { g: 0.22 * i, r: 1.1, kurz: 0.2, nach: 0.012 });
    // Ab etwa 4 m setzt die zweite Achse hörbar nach: −8 dB unter dem Hauptschlag, der sonst nur noch Bass wäre.
    if (i > 0.82) aufnahme(d, b, 'coping', { g: 0.65, r: 0.95, hoch: 250, nach: 0.045, kurz: 0.14 });
    if (p.variant === 'ok') aufnahme(d, b, 'revert', { g: 0.4, r: 1.1, nach: 0.03, kurz: 0.2 });
    return n;
  },
  grindOn: (d, p, b) => schienenschlag(d, p, b, 1),
  grindSwitch: (d, p, b) => schienenschlag(d, p, b, 0.6),
  grindOff: (d, p, b) => {
    if ((p.variant ?? 'rail') === 'rail') aufnahme(d, b, 'schiene', { g: 0.22, r: 1.3, kurz: 0.2 });
    return aufnahme(d, b, 'ab', { g: 0.6 });
  },
  lipStall: (d, p, b) => schienenschlag(d, { ...p, variant: 'coping' }, b, 0.95),
  /** Hinterachse setzt auf: ein leises Klacken, kein Quietschen bei jedem Manual. */
  manualSqueak: (d, _p, b) => aufnahme(d, b, 'fuge', { g: 0.45, r: 0.85, s: 0.08 }),
  revertScuff: (d, p, b) => {
    aufnahme(d, b, 'fuge', { g: 0.24, r: 0.8 });
    return aufnahme(d, b, 'revert', { g: 0.75 * (0.5 + 0.5 * st(p, 0.8)), s: 0.08, hub: [2, 0.035, 0.14] });
  },
  /** Rollen klatschen flach an die Wand und reiben kurz. */
  wandAn: (d, _p, b) => {
    aufnahme(d, b, 'revert', { g: 0.4, r: 0.78, nach: 0.01 });
    return aufnahme(d, b, 'land', { g: 0.7, r: 1.2, tief: 5000, kurz: 0.2 });
  },
  /** Fuß stemmt sich gegen die Wand. */
  wandTritt: (d, _p, b) => {
    wucht(d, 120, 60, 0.1, 0.35);
    return aufnahme(d, b, 'koerper', { g: 0.6, r: 1.35, kurz: 0.18 });
  },
  /** Schuhsohle: dumpfer Aufsatz und ein Hauch Reiben. Landung schwerer, Griff an der Kante trocken. */
  schritt: (d, p, b) => {
    const i = st(p, 0.6);
    if (p.variant === 'landung') {
      wucht(d, 105, 52, 0.09, 0.2 + 0.4 * i);
      aufnahme(d, b, 'revert', { g: 0.10 + 0.12 * i, r: 0.7, tief: 2400, kurz: 0.09 });
      return aufnahme(d, b, 'koerper', { g: 0.24 + 0.36 * i, r: 1.5, kurz: 0.14 });
    }
    if (p.variant === 'griff') return aufnahme(d, b, 'koerper', { g: 0.32, r: 1.8, tief: 3200, kurz: 0.09 });
    if (p.variant === 'sprung') return aufnahme(d, b, 'revert', { g: 0.2, r: 0.8, tief: 2600, kurz: 0.1 });
    wucht(d, 120, 70, 0.045, 0.10 + 0.08 * i);
    aufnahme(d, b, 'revert', { g: 0.05 + 0.05 * i, r: 0.95 * b.streu(0.1), tief: 3200, kurz: 0.05 });
    return aufnahme(d, b, 'koerper', { g: 0.10 + 0.12 * i, r: 1.9 * b.streu(0.12), s: 0.08, kurz: 0.07 });
  },
  transfer: (d, _p, b) => {
    wisch(d, b, 350, 1300, 0.45, 0.13);
    return 0.5;
  },
  bail: (d, p, b) => {
    const i = 0.65 + 0.35 * st(p, 0.6);
    wucht(d, 95, 40, 0.22, 0.6 * i);
    aufnahme(d, b, 'koerper', { g: 0.95 * i, r: 0.92 });
    aufnahme(d, b, 'revert', { g: 0.3 * i, r: 0.6, tief: 2500, nach: 0.1 });
    return aufnahme(d, b, 'sturzbrett', { g: 0.75 * i, nach: 0.07 });
  },
  crack: (d, p, b) => aufnahme(d, b, 'fuge', { g: st(p, 0.6), s: 0.07, tief: 3000 + 4500 * st(p, 0.6) }),
};

/** Spielt die Aufnahme zur Stimme; null = keine da, also synthetisch spielen. */
export function spielSchlag(id: VoiceId, d: Dest, p: VoiceParams, bank: TonBank): number | null {
  const fn = SCHLAEGE[id];
  return fn && bank.bereit ? fn(d, p, bank) : null;
}
