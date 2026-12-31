/**
 * src/audio/voices.ts (audio track): every one-shot sound effect, synthesized (REQ-AUD-01).
 * A voice schedules its own nodes on dest.ctx starting at dest.t and returns how long its tail rings,
 * in seconds (the dev harness renders each one offline for that long and measures RMS).
 * The numbers here are sound design (frequencies, envelope times), not gameplay tunables; mix levels
 * live in src/core/tuning/audio.ts.
 */

import type { BrettKlang } from '../data/bretter';
import { SILENT, ahr, clamp01, driveCurve, filter, finite, gain, mtof, noise, perc, tone, type Dest } from './synth';

export interface VoiceParams {
  /** 0..1 loudness / energy of the moment (pop charge, landing speed, bank size). */
  readonly intensity?: number;
  /** Voice specific flavour: land quality, rail kind, bank quality. */
  readonly variant?: string;
  /** Voice specific index: letter number, seconds left. */
  readonly index?: number;
}

export const VOICE_IDS = [
  'push', 'pop', 'boneless', 'flick', 'land', 'grindOn', 'grindSwitch', 'grindOff', 'lipStall', 'manualSqueak',
  'revertScuff', 'transfer', 'bail', 'specialReady', 'specialUsed', 'gap', 'letter', 'macguffin', 'goal', 'rausch', 'rauschEnde', 'schleuder', 'schub', 'platsch',
  'comboBank', 'comboLost', 'clockTick', 'runEndHorn', 'crack', 'fang', 'wandAn', 'wandTritt', 'schritt',
  'stueck', 'krempel', 'kiste', 'mond', 'riese', 'magnet', 'gold', 'turbo', 'effektEnde', 'wahnStart', 'wahnEnde', 'station', 'runde',
  'pogo', 'hupe', 'doppelsprung', 'schwung', 'brettSchlag', 'brettWeg', 'brettDa', 'uhrTick', 'uhrAus',
  'uiMove', 'uiConfirm', 'uiBack', 'uiError', 'uiToast',
] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

type VoiceFn = (d: Dest, p: VoiceParams) => number;

function level(p: VoiceParams, fallback = 1): number {
  return clamp01(finite(p.intensity ?? fallback, fallback));
}

/** Short noise burst through a filter with a percussive envelope. */
function burst(d: Dest, type: BiquadFilterType, freq: number, q: number, peak: number, decay: number, at = 0, offset = 0): void {
  const f = filter(d.ctx, type, freq, q);
  const g = gain(d.ctx, SILENT);
  f.connect(g).connect(d.out);
  perc(g.gain, d.t + at, peak, 0.002, decay);
  noise(d.ctx, d.t + at, decay + 0.05, f, offset);
}

/** A pitched thump: oscillator sweeping from f0 to f1. */
function thump(d: Dest, type: OscillatorType, f0: number, f1: number, sweep: number, peak: number, decay: number, at = 0): void {
  const g = gain(d.ctx, SILENT);
  g.connect(d.out);
  perc(g.gain, d.t + at, peak, 0.002, decay);
  const o = tone(d.ctx, type, f0, d.t + at, decay + 0.05, g);
  o.frequency.exponentialRampToValueAtTime(f1, d.t + at + sweep);
}

/** Inharmonic metal partials (rails, coping, bells). */
function partials(d: Dest, freqs: readonly number[], peak: number, decay: number, at = 0, type: OscillatorType = 'sine'): void {
  const g = gain(d.ctx, SILENT);
  g.connect(d.out);
  perc(g.gain, d.t + at, peak, 0.002, decay);
  freqs.forEach((f, i) => {
    const pg = gain(d.ctx, 1 / (i + 1));
    pg.connect(g);
    tone(d.ctx, type, f, d.t + at, decay + 0.05, pg);
  });
}

/** Noise through a band-pass whose centre sweeps: whooshes and scrapes. */
function sweep(d: Dest, f0: number, f1: number, q: number, peak: number, attack: number, hold: number, release: number, at = 0): void {
  const f = filter(d.ctx, 'bandpass', f0, q);
  const g = gain(d.ctx, SILENT);
  f.connect(g).connect(d.out);
  const t = d.t + at;
  const dur = attack + hold + release;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  ahr(g.gain, t, peak, attack, hold, release);
  noise(d.ctx, t, dur + 0.05, f, at * 7);
}

/** A plucked / belled note sequence: each note starts `gap` after the last. */
function notes(d: Dest, midis: readonly number[], gapS: number, type: OscillatorType, peak: number, decay: number, lastDecay = decay): void {
  midis.forEach((m, i) => {
    const last = i === midis.length - 1;
    partials(d, [mtof(m), mtof(m) * 2], peak, last ? lastDecay : decay, i * gapS, type);
  });
}

/** Detuned sawtooth brass through an opening low-pass (fanfare, horn). */
function brass(d: Dest, midi: number, at: number, hold: number, peak: number, drive = 0): void {
  const t = d.t + at;
  const lp = filter(d.ctx, 'lowpass', 500, 1.2);
  const g = gain(d.ctx, SILENT);
  if (drive > 0) {
    const ws = d.ctx.createWaveShaper();
    ws.curve = driveCurve(drive);
    lp.connect(ws).connect(g);
  } else {
    lp.connect(g);
  }
  g.connect(d.out);
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
  lp.frequency.exponentialRampToValueAtTime(1400, t + hold + 0.2);
  ahr(g.gain, t, peak, 0.02, hold, 0.25);
  for (const cents of [-8, 0, 7]) tone(d.ctx, 'sawtooth', mtof(midi), t, hold + 0.35, lp, cents);
}

const PENTATONIK = [0, 2, 4, 7, 9];
/** Stufen der Tonleiter bis ganz oben: zwölf Schritte sind zwei Oktaven und eine Terz. */
export const STUECK_STUFEN = 12;
/** Oben angekommen wandert die Kette durch die obere Oktave, statt zwischen zwei Tönen zu piepen wie ein Wecker. */
const OBEN_WEG = [0, 3, 1, 4, 2, 5, 3] as const;
/** So lange läuft der Wahnsinn an, dann schlägt er ein. */
/** Ein Ton mit weicher Kante, der von f0 nach f1 gleitet. */
function gleite(d: Dest, typ: OscillatorType, f0: number, f1: number, at: number, dauer: number, peak: number): void {
  const g = gain(d.ctx, SILENT);
  g.connect(d.out);
  ahr(g.gain, d.t + at, peak, 0.012, dauer * 0.6, dauer * 0.4);
  tone(d.ctx, typ, f0, d.t + at, dauer + 0.05, g).frequency.exponentialRampToValueAtTime(f1, d.t + at + dauer);
}
/** Laute der verrückten Bretter (data/bretter.ts), Rückgabe = Dauer in s. */
const BRETT_LAUT: Readonly<Record<BrettKlang, (d: Dest, i: number) => number>> = {
  strom: (d, i) => { [0, 4, 7, 12].forEach((n, k) => gleite(d, 'square', mtof(72 + n), mtof(72 + n), 0.05 + k * 0.055, 0.09, 0.09 * i)); return 0.45; },
  weich: (d, i) => { thump(d, 'sine', 210, 80, 0.06, 0.6 * i, 0.14, 0.02); burst(d, 'lowpass', 700, 1, 0.4 * i, 0.08, 0.02); return 0.35; },
  holz: (d, i) => { thump(d, 'triangle', 190, 130, 0.03, 0.6 * i, 0.16, 0.01); partials(d, [520, 870], 0.14 * i, 0.12, 0.01); return 0.35; },
  blech: (d, i) => { partials(d, [610, 1370, 2210, 3480], 0.13 * i, 0.4, 0.01); sweep(d, 3000, 6000, 1, 0.3 * i, 0.05, 0.1, 0.25, 0.2); return 0.75; },
  tasten: (d, i) => { [60, 64, 67, 71, 74].forEach((n, k) => partials(d, [mtof(n), mtof(n) * 2, mtof(n) * 3.01], 0.13 * i, 0.7, 0.03 + k * 0.05)); return 1; },
  platsch: (d, i) => { for (const at of [0, 0.13]) { burst(d, 'bandpass', 900, 0.8, 0.7 * i, 0.06, at); thump(d, 'sine', 320, 110, 0.05, 0.45 * i, 0.1, at); } return 0.45; },
  tuer: (d, i) => { for (const at of [0.08, 0.22, 0.36]) thump(d, 'triangle', 240, 150, 0.02, 0.75 * i, 0.08, at); return 0.6; },
  schellen: (d, i) => { for (let k = 0; k < 5; k++) partials(d, [4180 + k * 60, 5630, 7020], 0.08 * i, 0.16, 0.04 + k * 0.11); return 0.8; },
  ente: (d, i) => { gleite(d, 'sawtooth', 620, 1180, 0.05, 0.09, 0.16 * i); gleite(d, 'sawtooth', 1080, 540, 0.17, 0.12, 0.13 * i); return 0.45; },
  tuch: (d, i) => { for (const at of [0.02, 0.16, 0.29]) sweep(d, 500, 1500, 0.9, 0.4 * i, 0.03, 0.02, 0.09, at); [76, 77, 80, 81].forEach((n, k) => gleite(d, 'triangle', mtof(n), mtof(n), 0.1 + k * 0.09, 0.1, 0.1 * i)); return 0.65; },
  sirene: (d, i) => { for (let k = 0; k < 2; k++) { gleite(d, 'square', 440, 440, 0.05 + k * 0.5, 0.22, 0.08 * i); gleite(d, 'square', 587, 587, 0.3 + k * 0.5, 0.22, 0.08 * i); } return 1.15; },
  zisch: (d, i) => { sweep(d, 300, 3200, 0.7, 0.8 * i, 0.12, 0.25, 0.4, 0.02); thump(d, 'sine', 90, 45, 0.3, 0.6 * i, 0.5, 0.05); return 0.95; },
  ufo: (d, i) => { for (let k = 0; k < 4; k++) gleite(d, 'sine', k % 2 ? 1250 : 620, k % 2 ? 620 : 1250, 0.04 + k * 0.14, 0.15, 0.16 * i); return 0.75; },
  spuelung: (d, i) => { [67, 72, 76, 79].forEach((n, k) => gleite(d, 'square', mtof(n), mtof(n), 0.04 + k * 0.08, k === 3 ? 0.3 : 0.08, 0.08 * i)); sweep(d, 1800, 320, 0.8, 0.55 * i, 0.15, 0.4, 0.6, 0.45); return 1.7; },
};

export const WAHN_EINSCHLAG_S = 0.9;
/** Akkorde der Stationen, von der letzten rückwärts: Jeder liegt höher als der davor, der letzte drängt nach C zur Fanfare. */
export const STATION_AKKORDE = [[67, 71, 74, 77], [65, 69, 72], [64, 67, 71], [62, 65, 69], [60, 64, 67], [57, 60, 64]] as const;
const METAL_RAIL = [620, 1347, 2213, 3471];
const METAL_COPING = [380, 913, 1652];

function railClack(d: Dest, kind: string, peak: number): number {
  if (kind === 'ledge') {
    burst(d, 'bandpass', 1300, 1.4, peak * 0.8, 0.09);
    thump(d, 'triangle', 170, 70, 0.05, peak * 0.6, 0.1);
    return 0.2;
  }
  const freqs = kind === 'coping' ? METAL_COPING : METAL_RAIL;
  partials(d, freqs, peak * 0.35, kind === 'coping' ? 0.35 : 0.28);
  burst(d, 'highpass', 3000, 0.7, peak * 0.5, 0.03);
  thump(d, 'triangle', 220, 90, 0.04, peak * 0.4, 0.07);
  return 0.4;
}

export const VOICES: Readonly<Record<VoiceId, VoiceFn>> = {
  push: (d, p) => {
    const i = level(p, 0.7);
    burst(d, 'bandpass', 900, 1, 0.3 * i, 0.13);
    thump(d, 'sine', 110, 70, 0.05, 0.2 * i, 0.07);
    return 0.2;
  },
  pop: (d, p) => {
    const i = 0.6 + 0.4 * level(p, 0.5);
    burst(d, 'highpass', 1800, 0.7, 0.9 * i, 0.035);
    thump(d, 'triangle', 260, 110, 0.05, 0.7 * i, 0.09);
    burst(d, 'bandpass', 700, 4, 0.45 * i, 0.06, 0.004, 0.3);
    return 0.15;
  },
  /** Boneless: Fuß stampft auf, Brett knallt hohl, wird mit der Hand hochgerissen. */
  boneless: (d, p) => {
    const i = 0.7 + 0.3 * level(p, 0.7);
    thump(d, 'sine', 150, 48, 0.1, 0.9 * i, 0.18);
    burst(d, 'lowpass', 2200, 0.8, 0.5 * i, 0.06);
    thump(d, 'triangle', 230, 140, 0.05, 0.6 * i, 0.13, 0.028);
    burst(d, 'bandpass', 900, 3, 0.5 * i, 0.05, 0.028, 0.3);
    sweep(d, 260, 1900, 1.4, 0.25 * i, 0.12, 0.04, 0.16, 0.05);
    return 0.4;
  },
  flick: (d, p) => {
    sweep(d, 600, 3500, 2, 0.25 * level(p, 0.7), 0.03, 0.03, 0.09);
    return 0.2;
  },
  land: (d, p) => {
    const i = 0.5 + 0.5 * level(p, 0.6);
    thump(d, 'sine', 120, 42, 0.12, 1.0 * i, 0.3);
    burst(d, 'lowpass', 2500, 0.8, 0.6 * i, 0.08);
    burst(d, 'bandpass', 420, 0.8, 0.35 * i, 0.16, 0, 0.5);
    if (p.variant === 'ok') {
      // Sloppy: a second slap and a skid.
      burst(d, 'lowpass', 1800, 0.8, 0.45 * i, 0.06, 0.045, 0.9);
      sweep(d, 1600, 500, 1.2, 0.22 * i, 0.02, 0.06, 0.12, 0.05);
      return 0.4;
    }
    return 0.35;
  },
  grindOn: (d, p) => railClack(d, p.variant ?? 'rail', 0.8),
  grindSwitch: (d, p) => {
    const tail = railClack(d, p.variant ?? 'rail', 0.6);
    sweep(d, 2600, 1800, 1.5, 0.2, 0.01, 0.04, 0.08);
    return tail;
  },
  grindOff: (d, p) => {
    burst(d, 'highpass', 2500, 0.7, 0.4, 0.03);
    if ((p.variant ?? 'rail') !== 'ledge') partials(d, [1810, 2710], 0.12, 0.08);
    return 0.12;
  },
  lipStall: (d) => {
    thump(d, 'triangle', 210, 80, 0.06, 0.6, 0.13);
    partials(d, [423, 1031, 1870], 0.25, 0.22);
    sweep(d, 1900, 1200, 1.2, 0.18, 0.01, 0.05, 0.1, 0.02);
    return 0.3;
  },
  /** Hinterachse setzt auf: leises Klacken. */
  manualSqueak: (d) => {
    burst(d, 'bandpass', 900, 2, 0.3, 0.035);
    thump(d, 'triangle', 170, 90, 0.03, 0.2, 0.05);
    return 0.1;
  },
  /** Pogo: Die Brettspitze stampft hohl auf Beton. */
  pogo: (d, p) => {
    const i = level(p, 0.7);
    thump(d, 'triangle', 300, 120, 0.05, 0.6 * i, 0.1);
    burst(d, 'bandpass', 1100, 2.2, 0.55 * i, 0.04);
    burst(d, 'highpass', 3000, 0.7, 0.2 * i, 0.02, 0.012, 0.2);
    return 0.16;
  },
  /** Schlag mit dem Brett durch die Luft: erst ein kurzes Ausholen, dann saust das Holz vorbei. */
  schwung: (d, p) => {
    const i = level(p, 0.9);
    sweep(d, 300, 620, 1.2, 0.22 * i, 0.05, 0.02, 0.06);
    sweep(d, 700, 2600, 1.6, 0.75 * i, 0.08, 0.04, 0.18, 0.09);
    sweep(d, 260, 900, 1.1, 0.5 * i, 0.08, 0.04, 0.2, 0.09);
    return 0.5;
  },
  /** Das Brett trifft eine Wand: trockenes Ahornholz, und die Achsen klappern nach. */
  brettSchlag: (d, p) => {
    const i = level(p, 1);
    burst(d, 'bandpass', 1900, 1.1, 0.8 * i, 0.03);
    thump(d, 'triangle', 420, 210, 0.03, 0.75 * i, 0.09);
    thump(d, 'sine', 150, 90, 0.04, 0.6 * i, 0.11);
    partials(d, [2350, 3710], 0.1 * i, 0.07, 0.03);
    partials(d, [2100, 3300], 0.06 * i, 0.06, 0.08);
    return 0.3;
  },
  /** Das alte Brett fliegt davon: kräftiger Wurf, das Trudeln wird leiser, und ganz hinten am Himmel blitzt es auf. */
  brettWeg: (d, p) => {
    const i = level(p, 0.9);
    sweep(d, 380, 2400, 1.4, 0.8 * i, 0.04, 0.03, 0.16, 0.1);
    for (let n = 0; n < 7; n++) sweep(d, 1100 - n * 70, 520 - n * 30, 1.8, 0.2 * i * 0.72 ** n, 0.04, 0.02, 0.07, 0.26 + n * 0.23);
    partials(d, [2637, 3951, 5274], 0.09 * i, 0.5, 2.35);
    return 2.95;
  },
  /** Das neue Brett klatscht in die Hand, und jede Sorte meldet sich mit ihrem eigenen Laut. */
  brettDa: (d, p) => {
    const i = level(p, 0.9), art = (typeof p.variant === 'string' ? p.variant : '') as BrettKlang;
    burst(d, 'bandpass', 1500, 1.2, 0.6 * i, 0.03);
    thump(d, 'triangle', 300, 150, 0.03, 0.6 * i, 0.09);
    return Math.max(0.3, BRETT_LAUT[art]?.(d, i) ?? 0);
  },
  /** Doppelsprung zu Fuß: Sohle stößt sich von der Luft ab, federnder Ton nach oben, dazu fliegt Stoff vorbei. */
  doppelsprung: (d, p) => {
    const i = level(p, 0.9);
    burst(d, 'bandpass', 1450, 1.8, 0.65 * i, 0.045);
    thump(d, 'sine', 175, 72, 0.085, 0.78 * i, 0.16);
    // Zwei leicht verstimmte Gleiter geben das Federn, der obere kommt einen Hauch später.
    for (const [typ, von, bis, at, peak] of [['triangle', 210, 760, 0, 0.3], ['sine', 318, 1180, 0.022, 0.17]] as const) {
      const g = gain(d.ctx, SILENT);
      g.connect(d.out);
      ahr(g.gain, d.t + at, peak * i, 0.012, 0.05, 0.16);
      tone(d.ctx, typ, von, d.t + at, 0.3, g).frequency.exponentialRampToValueAtTime(bis, d.t + at + 0.17);
    }
    sweep(d, 420, 3400, 1.3, 0.5 * i, 0.05, 0.04, 0.2, 0.01);
    // Der Körper dreht sich: ein zweiter, dunklerer Luftzug.
    sweep(d, 1500, 480, 1.6, 0.24 * i, 0.06, 0.03, 0.16, 0.2);
    return 0.5;
  },
  /** Stoppuhr: trockenes Räderwerk, abwechselnd Tick und Tack. index = Schlag, variant 'eng' = die letzten Sekunden. */
  uhrTick: (d, p) => {
    const hoch = finite(p.index ?? 0, 0) % 2 === 0, eng = p.variant === 'eng', i = level(p, 0.8), f = (hoch ? 2650 : 2050) * (eng ? 1.18 : 1);
    burst(d, 'bandpass', f, 5, 2.6 * i, 0.03);
    burst(d, 'highpass', 5200, 0.8, 0.4 * i, 0.012);
    thump(d, 'triangle', f * 0.42, f * 0.36, 0.015, 0.42 * i, 0.05);
    partials(d, [3200, 4930, 7100], 0.19 * i, 0.045, 0.009);
    if (eng) partials(d, [f * 1.5], 0.14 * i, 0.09);
    return 0.12;
  },
  /** Die Zeit ist um: kurzes Rasseln einer Weckerglocke. */
  uhrAus: (d) => {
    for (let k = 0; k < 7; k++) partials(d, k % 2 ? [1920, 4390, 7040] : [1780, 4070, 6530], 0.16, k === 6 ? 0.55 : 0.07, k * 0.045);
    return 0.95;
  },
  /** Clown: Ballhupe, zwei gequetschte Töne dicht hintereinander. */
  hupe: (d, p) => {
    const i = level(p, 0.8);
    for (const [at, f, peak, lang] of [[0, 392, 0.34, 0.09], [0.1, 294, 0.42, 0.17]] as const) {
      const g = gain(d.ctx, SILENT), f1 = filter(d.ctx, 'bandpass', 1150, 1.4);
      f1.connect(g).connect(d.out);
      perc(g.gain, d.t + at, peak * i, 0.012, lang);
      for (const [typ, mal] of [['sawtooth', 1], ['square', 1.006], ['sawtooth', 2.01]] as const) tone(d.ctx, typ, f * mal, d.t + at, lang + 0.06, f1).frequency.exponentialRampToValueAtTime(f * mal * 0.86, d.t + at + lang);
    }
    thump(d, 'triangle', 260, 110, 0.05, 0.35 * i, 0.09);
    return 0.4;
  },
  revertScuff: (d, p) => {
    const i = level(p, 0.7);
    sweep(d, 2200, 500, 1.2, 0.5 * i, 0.02, 0.14, 0.16);
    thump(d, 'sine', 80, 50, 0.2, 0.2 * i, 0.25);
    return 0.35;
  },
  transfer: (d) => {
    sweep(d, 400, 1600, 1.2, 0.22, 0.2, 0.05, 0.25);
    return 0.5;
  },
  bail: (d, p) => {
    const i = 0.6 + 0.4 * level(p, 0.7);
    thump(d, 'sine', 95, 35, 0.2, 1.0 * i, 0.3);
    burst(d, 'lowpass', 900, 0.7, 0.8 * i, 0.22);
    sweep(d, 1800, 650, 0.8, 0.4 * i, 0.03, 0.2, 0.55, 0.08);
    for (const [at, f] of [[0.18, 320], [0.31, 270], [0.42, 360]] as const) thump(d, 'triangle', f, f * 0.6, 0.03, 0.3 * i, 0.06, at);
    return 0.95;
  },
  specialReady: (d) => {
    for (const [k, m] of [76, 83, 88].entries()) partials(d, [mtof(m), mtof(m) * 2], 0.2, 0.7, k * 0.07);
    burst(d, 'highpass', 6000, 0.7, 0.06, 0.2);
    return 1.1;
  },
  specialUsed: (d) => {
    sweep(d, 300, 5000, 1.5, 0.5, 0.22, 0.03, 0.15);
    thump(d, 'sine', 160, 45, 0.35, 0.5, 0.4, 0.2);
    return 0.65;
  },
  /** Gap: zwei weiche Töne, die mit jedem Gap derselben Kombo eine Stufe höher liegen. */
  gap: (d, p) => {
    const n = Math.max(0, Math.min(7, Math.round(finite(p.index ?? 0, 0))));
    const m = 72 + (PENTATONIK[n % 5] ?? 0) + 12 * Math.floor(n / 5);
    notes(d, [m, m + 7], 0.07, 'sine', 0.2 * level(p, 1), 0.16, 0.32);
    return 0.5;
  },
  /** Jeder Buchstabe eine Stufe höher, der letzte geht in die Fanfare über. */
  letter: (d, p) => {
    const step = [0, 2, 4, 7, 12][Math.max(0, Math.min(4, Math.round(finite(p.index ?? 0, 0))))] ?? 0;
    [0, 4, 7].forEach((m, k) => brass(d, 60 + step + m, k * 0.05, 0.12, 0.1));
    thump(d, 'sine', 150, 50, 0.2, 0.4, 0.22);
    partials(d, [mtof(84 + step), mtof(84 + step) * 2, mtof(84 + step) * 3.01], 0.3, 0.6);
    burst(d, 'highpass', 5000, 0.7, 0.15, 0.02);
    return 0.7;
  },
  macguffin: (d) => {
    const run = [72, 76, 79];
    run.forEach((m, k) => brass(d, m, k * 0.11, 0.06, 0.16));
    for (const m of [72, 76, 79, 84]) brass(d, m, 0.34, 0.85, 0.11);
    for (const [k, m] of [96, 100, 103].entries()) partials(d, [mtof(m)], 0.08, 0.7, 0.34 + k * 0.09);
    return 1.7;
  },
  /** S-K-A-T-E: aufsteigende Fanfare, voller Akkord, Knall und Glitzern in Wellen, dazu das Prasseln des Feuerwerks. */
  rausch: (d) => {
    sweep(d, 200, 6500, 1.2, 0.4, 0.42, 0.04, 0.12);
    [60, 64, 67, 72, 76].forEach((m, k) => brass(d, m, 0.08 + k * 0.09, 0.09, 0.15));
    for (const m of [48, 60, 67, 72, 76, 79, 84]) brass(d, m, 0.58, 1.3, 0.085);
    thump(d, 'sine', 130, 34, 0.5, 0.9, 0.6, 0.56);
    burst(d, 'highpass', 5200, 0.7, 0.3, 0.9, 0.57);
    for (let k = 0; k < 14; k++) partials(d, [mtof(84 + (PENTATONIK[k % 5] ?? 0) + 12 * Math.floor(k / 5) * 0.5)], 0.09, 0.6, 0.6 + k * 0.08);
    for (const at of [1.0, 1.35, 1.8, 2.2]) {
      thump(d, 'sine', 90, 40, 0.25, 0.45, 0.35, at);
      burst(d, 'bandpass', 2600, 0.6, 0.14, 0.45, at + 0.05);
    }
    return 3;
  },
  rauschEnde: (d) => {
    notes(d, [84, 79, 72], 0.1, 'triangle', 0.14, 0.2, 0.5);
    return 0.8;
  },
  goal: (d) => {
    notes(d, [79, 84, 88], 0.09, 'square', 0.1, 0.18, 0.5);
    partials(d, [mtof(76), mtof(79), mtof(84)], 0.08, 0.6, 0.18, 'triangle');
    return 0.85;
  },
  comboBank: (d, p) => {
    const i = 0.5 + 0.5 * level(p, 0.5);
    const extra = p.variant === 'insane' ? [91, 95, 100] : p.variant === 'sick' ? [91] : [];
    const run = [76, 83, 88, ...extra];
    const lp = filter(d.ctx, 'lowpass', 4200, 0.7);
    lp.connect(d.out);
    const sub: Dest = { ctx: d.ctx, out: lp, t: d.t };
    notes(sub, run, 0.055, 'square', 0.1 * i, 0.16, 0.4);
    if (extra.length > 0) burst(d, 'highpass', 7000, 0.7, 0.15 * i, 0.35, 0.05);
    return 0.5 + run.length * 0.055;
  },
  /** Riesenschleuder: tiefer Schub, dann Wind, der einem um die Ohren pfeift. */
  schleuder: (d, p) => {
    thump(d, 'sine', p.variant === 'trampolin' ? 90 : 60, 210, 0.22, 0.7, 0.4);
    sweep(d, 180, 2600, 0.9, 0.55, 0.12, 0.25, 1.1);
    if (p.variant === 'geysir') burst(d, 'highpass', 2400, 0.6, 0.3, 0.9);
    return 1.6;
  },
  /** Beschleuniger: Er zündet mit einem tiefen Schlag, heult hoch und reißt den Fahrtwind mit. */
  schub: (d) => {
    thump(d, 'sine', 150, 42, 0.2, 0.75, 0.42);
    const lp = filter(d.ctx, 'lowpass', 500, 5), g = gain(d.ctx, SILENT);
    lp.connect(g).connect(d.out);
    lp.frequency.setValueAtTime(500, d.t);
    lp.frequency.exponentialRampToValueAtTime(5200, d.t + 0.5);
    ahr(g.gain, d.t, 0.24, 0.02, 0.34, 0.45);
    for (const cents of [-9, 0, 14]) {
      const o = tone(d.ctx, 'sawtooth', 82, d.t, 0.95, lp, cents);
      o.frequency.exponentialRampToValueAtTime(660, d.t + 0.5);
    }
    sweep(d, 320, 6200, 0.8, 0.6, 0.05, 0.4, 0.8);
    return 1.4;
  },
  platsch: (d) => {
    thump(d, 'sine', 120, 45, 0.14, 0.6, 0.22);
    burst(d, 'lowpass', 1500, 0.6, 0.8, 0.35);
    sweep(d, 3200, 700, 0.6, 0.35, 0.03, 0.15, 0.8, 0.05);
    return 1.1;
  },
  comboLost: (d) => {
    const lp = filter(d.ctx, 'lowpass', 2000, 2);
    const g = gain(d.ctx, SILENT);
    lp.connect(g).connect(d.out);
    lp.frequency.setValueAtTime(2000, d.t);
    lp.frequency.exponentialRampToValueAtTime(260, d.t + 0.5);
    ahr(g.gain, d.t, 0.28, 0.01, 0.2, 0.3);
    for (const cents of [0, 18]) {
      const o = tone(d.ctx, 'sawtooth', 330, d.t, 0.6, lp, cents);
      o.frequency.exponentialRampToValueAtTime(98, d.t + 0.5);
    }
    return 0.6;
  },
  clockTick: (d, p) => {
    const last = finite(p.index ?? 10, 10) <= 3;
    thump(d, 'sine', last ? 2400 : 1800, last ? 2300 : 1700, 0.02, 0.3, 0.045);
    thump(d, 'triangle', last ? 1200 : 900, last ? 1150 : 860, 0.02, 0.15, 0.05);
    return 0.1;
  },
  runEndHorn: (d) => {
    for (const m of [70, 74, 77]) {
      const t = d.t;
      const lp = filter(d.ctx, 'lowpass', 2600, 1);
      const ws = d.ctx.createWaveShaper();
      ws.curve = driveCurve(2.5);
      const g = gain(d.ctx, SILENT);
      lp.connect(ws).connect(g).connect(d.out);
      ahr(g.gain, t, 0.12, 0.03, 0.9, 0.25);
      for (const cents of [-6, 6]) {
        const o = tone(d.ctx, 'sawtooth', mtof(m) * 0.8, t, 1.25, lp, cents);
        o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
      }
    }
    return 1.3;
  },
  crack: (d, p) => {
    const i = level(p, 0.6);
    burst(d, 'bandpass', 950, 2, 0.16 * i, 0.03);
    thump(d, 'sine', 150, 100, 0.02, 0.12 * i, 0.035);
    return 0.08;
  },
  fang: (d, p) => {
    burst(d, 'bandpass', 1500, 2, 0.12 * level(p, 0.6), 0.025);
    return 0.06;
  },
  wandAn: (d) => {
    burst(d, 'lowpass', 2600, 0.8, 0.5, 0.07);
    sweep(d, 1500, 700, 1.2, 0.2, 0.02, 0.08, 0.12, 0.01);
    return 0.3;
  },
  wandTritt: (d) => {
    thump(d, 'sine', 120, 60, 0.08, 0.5, 0.12);
    burst(d, 'lowpass', 1200, 0.8, 0.4, 0.06);
    return 0.2;
  },
  schritt: (d, p) => {
    const i = level(p, 0.6);
    thump(d, 'sine', 120, 65, 0.04, 0.12 + 0.2 * i, 0.06);
    burst(d, 'lowpass', 1500, 0.8, 0.08 + 0.12 * i, 0.04);
    return 0.12;
  },
  /** Beutestück: Glöckchen mit Körper, je Stück der Kette eine Stufe höher über gut zwei Oktaven, danach oben mit Glitzer. */
  stueck: (d, p) => {
    const n = Math.max(0, Math.round(finite(p.index ?? 0, 0))), oben = n > STUECK_STUFEN, k = oben ? STUECK_STUFEN - (OBEN_WEG[n % OBEN_WEG.length] ?? 0) : n;
    const f = mtof(72 + (PENTATONIK[k % 5] ?? 0) + 12 * Math.floor(k / 5)), i = level(p, 1) * (1 - 0.4 * (k / STUECK_STUFEN)) * (oben && n % 2 ? 0.56 : 1);
    partials(d, [f, f * 2, f * 3.01], 0.42 * i, oben ? 0.1 : 0.17);
    partials(d, [f * 4.2, f * 5.4], 0.09 * i, 0.05);
    thump(d, 'triangle', f / 2, f / 2.1, 0.03, 0.2 * i, 0.06);
    if (oben && n % 4 === 0) partials(d, [mtof(108 + (PENTATONIK[n % 5] ?? 0))], 0.05 * i, 0.12, 0.03);
    return 0.24;
  },
  /** Umgefahrener Krempel ohne Aufnahme: Holz, Blech und ein Plumps. */
  krempel: (d, p) => {
    const i = 0.35 + 0.65 * level(p, 0.6);
    burst(d, 'bandpass', 1400, 1, 0.7 * i, 0.12);
    partials(d, [530, 1190, 2040], 0.2 * i, 0.22, 0.03);
    for (const [at, f] of [[0, 210], [0.09, 330], [0.17, 260]] as const) thump(d, 'triangle', f, f * 0.55, 0.05, 0.4 * i, 0.08, at);
    return 0.4;
  },
  /** Wunderkiste: Deckel knarzt auf, Luft entweicht, Glitzern perlt nach oben. Danach kommt der Klang des Effekts. */
  kiste: (d) => {
    thump(d, 'triangle', 180, 80, 0.05, 0.6, 0.12);
    burst(d, 'bandpass', 900, 1.5, 0.35, 0.07);
    sweep(d, 500, 5200, 1.1, 0.2, 0.12, 0.04, 0.2, 0.02);
    [79, 84, 86, 91, 96].forEach((m, k) => partials(d, [mtof(m), mtof(m) * 2.76], 0.13, 0.3, 0.05 + k * 0.035));
    return 0.6;
  },
  /** Mondschwerkraft: ein Ton hebt langsam ab, das Beben zittert nach. */
  mond: (d) => {
    for (const [f, v] of [[220, 0.2], [330, 0.13], [441, 0.09]] as const) {
      const g = gain(d.ctx, SILENT);
      g.connect(d.out);
      ahr(g.gain, d.t + 0.22, v, 0.25, 0.25, 0.8);
      const o = tone(d.ctx, 'sine', f, d.t + 0.22, 1.35, g);
      o.frequency.exponentialRampToValueAtTime(f * 2, d.t + 1.1);
      const l = gain(d.ctx, 22);
      l.connect(o.detune);
      tone(d.ctx, 'sine', 5.2, d.t + 0.22, 1.35, l);
    }
    return 1.6;
  },
  /** Riesig: drei schwere Schritte, jeder tiefer, der Körper wächst knarrend mit. */
  riese: (d) => {
    [0.22, 0.46, 0.74].forEach((at, k) => {
      thump(d, 'sine', 150 - 25 * k, 52 - 8 * k, 0.12, 0.55 + 0.15 * k, 0.24 + 0.12 * k, at);
      brass(d, 43 - 5 * k, at, 0.09 + 0.12 * k, 0.226 + 0.042 * k, 1.5);
    });
    burst(d, 'lowpass', 500, 0.7, 0.5, 0.35, 0.74);
    return 1.4;
  },
  /** Magnet: ein Surren zieht sich zusammen und schnappt mit Metall zu. */
  magnet: (d) => {
    const lp = filter(d.ctx, 'bandpass', 700, 3), g = gain(d.ctx, SILENT), t = d.t + 0.2;
    lp.connect(g).connect(d.out);
    ahr(g.gain, t, 0.32, 0.3, 0.12, 0.06);
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    for (const c of [0, 24]) tone(d.ctx, 'sawtooth', 92, t, 0.5, lp, c).frequency.exponentialRampToValueAtTime(370, t + 0.45);
    partials(d, [784, 1870, 3120], 0.24, 0.45, 0.66);
    burst(d, 'highpass', 2600, 0.7, 0.3, 0.04, 0.66);
    return 1.2;
  },
  /** Dreifache Punkte: drei Kassenglocken und ein Schauer Münzen. */
  gold: (d) => {
    [91, 95, 98].forEach((m, k) => partials(d, [mtof(m), mtof(m) * 2.4], 0.2, k === 2 ? 0.8 : 0.3, 0.22 + k * 0.1));
    for (let k = 0; k < 12; k++) partials(d, [3100 + ((k * 7919) % 2700), 5200 + ((k * 3571) % 2400)], 0.05, 0.07, 0.5 + k * 0.045);
    return 1.4;
  },
  /** Raketenbrett: Zündung, Stichflamme, Schub nach vorn. */
  turbo: (d) => {
    for (let k = 0; k < 3; k++) burst(d, 'bandpass', 2200, 1.5, 0.22, 0.03, 0.18 + k * 0.05);
    thump(d, 'sine', 140, 38, 0.3, 0.8, 0.5, 0.36);
    burst(d, 'lowpass', 1800, 0.7, 0.6, 0.5, 0.36);
    sweep(d, 260, 3600, 0.8, 0.4, 0.1, 0.12, 0.6, 0.36);
    return 1.4;
  },
  /** Der Effekt läuft aus: ein Luftballon verliert die Puste. */
  effektEnde: (d) => {
    const g = gain(d.ctx, SILENT);
    g.connect(d.out);
    ahr(g.gain, d.t, 0.16, 0.01, 0.2, 0.25);
    tone(d.ctx, 'triangle', 660, d.t, 0.5, g).frequency.exponentialRampToValueAtTime(165, d.t + 0.42);
    sweep(d, 1800, 400, 1, 0.12, 0.02, 0.1, 0.3);
    thump(d, 'sine', 170, 80, 0.06, 0.3, 0.12, 0.42);
    return 0.65;
  },
  /** Station geschafft: kurzer stolzer Akkord, je weniger übrig sind, desto höher. index = Stationen, die noch fehlen. */
  station: (d, p) => {
    const rest = Math.max(0, Math.min(STATION_AKKORDE.length - 1, Math.round(finite(p.index ?? 0, 0)))), a = STATION_AKKORDE[rest] as readonly number[];
    // Nach der letzten setzt sofort die Fanfare ein, also kurz.
    const lang = rest === 0 ? 0.05 : 0.3, oben = a[a.length - 1] as number;
    a.forEach((m, k) => brass(d, m, rest === 0 ? 0 : k * 0.045, lang, 0.11));
    brass(d, (a[0] as number) - 12, 0, lang, 0.1);
    thump(d, 'sine', 140, 55, 0.15, 0.4, 0.2);
    partials(d, [mtof(oben + 12), mtof(oben + 24)], rest === 0 ? 0.14 : 0.18, rest === 0 ? 0.2 : 0.6, rest === 0 ? 0.09 : 0.045);
    return rest === 0 ? 0.4 : 0.85;
  },
  /** Runde geschafft: Der Lauf steigt an und löst sich genau im Einschlag des Wahnsinns nach C auf. Am Stück eine Oktave weiter. */
  runde: (d, p) => {
    const gross = p.variant === 'amStueck', e = WAHN_EINSCHLAG_S, von = 0.16;
    const lauf = gross ? [55, 60, 64, 67, 72, 76, 79, 83] : [55, 60, 64, 67, 71];
    lauf.forEach((m, k) => {
      const at = von + ((e - von) * k) / lauf.length, lang = (0.55 * (e - von)) / lauf.length;
      brass(d, m, at, lang, 0.15);
      brass(d, m - 12, at, lang, 0.09);
    });
    const halt = gross ? 1.9 : 1.2;
    for (const m of [48, 60, 64, 67, 72, 76, ...(gross ? [79, 84, 88] : [])]) brass(d, m, e, halt, gross ? 0.075 : 0.085);
    for (let k = 0; k < (gross ? 20 : 10); k++) partials(d, [mtof(84 + (PENTATONIK[k % 5] ?? 0) + 12 * Math.min(1, Math.floor(k / 5)))], 0.08, 0.5, e + 0.12 + k * 0.08);
    // Am Stück: ein zweiter Ruf obendrauf.
    if (gross) [79, 79, 84].forEach((m, k) => brass(d, m, e + 0.75 + k * 0.17, k === 2 ? 0.8 : 0.08, 0.1));
    return e + halt + 0.5;
  },
  /**
   * Die Karte dreht durch: Anlauf aus Rauschen und steigenden Tönen, kurze Leere, dann der Einschlag mit Nachbeben.
   * variant 'runde': Die Fanfare trägt Töne und Akkord, hier bleiben Wind, Wirbel und Wucht.
   */
  wahnStart: (d, p) => {
    const mitFanfare = p.variant === 'runde';
    const lp = filter(d.ctx, 'lowpass', 500, 2), g = gain(d.ctx, SILENT), e = WAHN_EINSCHLAG_S;
    lp.connect(g).connect(d.out);
    lp.frequency.setValueAtTime(400, d.t);
    lp.frequency.exponentialRampToValueAtTime(6500, d.t + e - 0.07);
    g.gain.setValueAtTime(SILENT, d.t);
    g.gain.exponentialRampToValueAtTime(0.2, d.t + e - 0.08);
    g.gain.linearRampToValueAtTime(SILENT, d.t + e - 0.03);
    if (!mitFanfare) for (const [f, c] of [[73.4, -9], [73.4, 9], [110, 4], [146.8, -5]] as const) tone(d.ctx, 'sawtooth', f, d.t, e, lp, c).frequency.exponentialRampToValueAtTime(f * 4, d.t + e);
    sweep(d, 250, 7500, 0.9, 0.42, e - 0.1, 0.02, 0.05);
    for (let k = 0; k < 9; k++) thump(d, 'triangle', 170 + 12 * k, 90, 0.04, 0.12 + 0.035 * k, 0.07, e * (1 - Math.pow(1 - k / 9, 1.7)) * 0.95);
    thump(d, 'sine', 118, 27, 0.55, 0.62, 1.25, e);
    burst(d, 'lowpass', 1300, 0.6, 0.38, 0.4, e);
    burst(d, 'highpass', 3800, 0.6, 0.17, 1.2, e);
    if (mitFanfare) return 2.7;
    for (const m of [26, 38, 45, 50, 57]) brass(d, m, e, 0.55, 0.065, 2);
    partials(d, [mtof(86), mtof(93), mtof(98)], 0.07, 1.4, e + 0.03);
    return 2.7;
  },
  /** Alles wieder gut: der Riese atmet aus, ein Glockenspiel hinterher. */
  wahnEnde: (d) => {
    sweep(d, 2400, 180, 0.7, 0.3, 0.05, 0.1, 1.1);
    thump(d, 'sine', 80, 32, 0.6, 0.5, 0.9);
    notes(d, [91, 86, 84, 79], 0.13, 'sine', 0.12, 0.3, 0.7);
    return 1.4;
  },
  uiMove: (d) => {
    partials(d, [880], 0.12, 0.05, 0, 'triangle');
    return 0.08;
  },
  uiConfirm: (d) => {
    notes(d, [81, 88], 0.06, 'triangle', 0.13, 0.08, 0.15);
    return 0.25;
  },
  uiBack: (d) => {
    notes(d, [79, 74], 0.06, 'triangle', 0.12, 0.07, 0.12);
    return 0.2;
  },
  uiError: (d) => {
    const lp = filter(d.ctx, 'lowpass', 1400, 0.7);
    const g = gain(d.ctx, SILENT);
    lp.connect(g).connect(d.out);
    ahr(g.gain, d.t, 0.14, 0.005, 0.14, 0.05);
    tone(d.ctx, 'square', 180, d.t, 0.22, lp);
    tone(d.ctx, 'square', 191, d.t, 0.22, lp);
    return 0.22;
  },
  uiToast: (d) => {
    notes(d, [88, 93], 0.07, 'sine', 0.12, 0.2, 0.3);
    return 0.4;
  },
};

export function playVoice(id: VoiceId, d: Dest, p: VoiceParams = {}): number {
  return VOICES[id](d, p);
}

