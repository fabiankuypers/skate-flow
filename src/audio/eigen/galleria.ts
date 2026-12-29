/** Federbügel und der nachrasselnde Drahtkorb. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const GALLERIA_KLAENGE: Readonly<Record<string, Klangbau>> = {
  galleriaBuegel: ({ ctx, out, t }, k, n) => {
    for (let i = 0; i < n; i++) {
      const a = t + i * 0.055, g = gain(ctx, SILENT);
      perc(g.gain, a, 0.31 * k, 0.002, 0.09); g.connect(out);
      tone(ctx, 'triangle', 760 + i * 32, a, 0.11, g).frequency.exponentialRampToValueAtTime(340, a + 0.054);
      const f = filter(ctx, 'highpass', 2400); f.connect(g); noise(ctx, a, 0.043, f, i);
    }
    return 0.26;
  },
  galleriaKorb: ({ ctx, out, t }, k) => {
    for (let i = 0; i < 5; i++) {
      const a = t + 0.026 * i * i, g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 2400 - i * 110, 2);
      perc(g.gain, a, k * 0.58 / (i + 1), 0.002, 0.17); f.connect(g).connect(out);
      noise(ctx, a, 0.13, f, i); tone(ctx, 'sine', i ? 1138 : 175, a, 0.18, g);
    }
    // Der Draht schwingt nach
    for (const [f, p, l] of [[1138, 0.1, 0.9], [2710, 0.06, 0.6], [4370, 0.03, 0.4]] as const) { const z = gain(ctx, SILENT); perc(z.gain, t + 0.03, p * k, 0.004, l); z.connect(out); tone(ctx, 'sine', f, t + 0.03, l + 0.05, z); }
    return 1;
  },
};
