/** src/look/weit/stoffe.ts: Goldtöne erkennen, damit derselbe Bau je Karte echtes Messing statt gelber Farbe bekommt (theme.stoffe). */
import { Color } from 'three';
import type { Tint } from '../kit';

const bekannt = new Map<string, boolean>(), c = new Color(), h = { h: 0, s: 0, l: 0 };
/** Warmes Gelb bis Ocker, weder blass noch fast schwarz. */
export function istGold(tint: Tint): boolean {
  if (typeof tint !== 'string') return false;
  let g = bekannt.get(tint);
  if (g === undefined) {
    c.set(tint).getHSL(h, 'srgb');
    g = h.h > 0.075 && h.h < 0.145 && h.s > 0.45 && h.l > 0.3 && h.l < 0.75;
    bekannt.set(tint, g);
  }
  return g;
}
