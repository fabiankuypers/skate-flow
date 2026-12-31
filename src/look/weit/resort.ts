/** src/look/weit/resort.ts: Hotelbau der Tropen unter einem hohen Deck: Putz, Balkone, Glastüren mit Holzrahmen, Ziegelvordach, Pflanzkästen. */
import { scale, wallFrame, type Frame, type Kit, type P3, type Tint } from '../kit';
import { artUv, leafMat } from '../art';
import { rng } from '../noise';
import type { Rechteck } from './bau';

export interface Resort { readonly putz: Tint; readonly holz: Tint; readonly ziegel: Tint; readonly seed: number; /** Anteil der Zimmer, in denen abends Licht brennt. */ readonly licht?: number; /** Kunterbunte Läden statt Holzton. */ readonly laden?: Tint }

const SEGEL = ['#c9502f', '#2f7f8a', '#e2a83a'] as const;

/** Bougainvillea, die über eine Brüstung hängt: oben buschig, nach unten schmaler und lichter. */
function bluete(k: Kit, f: Frame, a: number, y: number, d: number, r: () => number): void {
  const uv = artUv('leaf', 'bougain'), n: P3 = [f.n[0] * 0.8, 0.58, f.n[2] * 0.8], breit = 0.5 + r() * 0.7, lang = 0.7 + r() * 0.9, ton = [[1.15, 0.9, 1], [1.2, 0.72, 0.62], [1.1, 1.05, 1.15]][Math.floor(r() * 3)]!;
  for (let i = 0; i < 13; i++) {
    const t = i / 12, s = (0.6 - 0.24 * t) * (0.8 + r() * 0.4), w = (r() - 0.5) * 1.6, c = Math.cos(w) * s * 0.5, q = Math.sin(w) * s * 0.5, m = a + (r() - 0.5) * 2 * breit * (1 - 0.6 * t), h = y + 0.12 - lang * t, e = d + 0.03 + r() * 0.12, g = 0.6 + 0.4 * r();
    const P = (u: number, v: number): P3 => f.p(m + u * c - v * q, h + u * q + v * c, e - v * 0.05);
    k.art(leafMat('bougain'), [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], uv, [g * ton[0]!, g * ton[1]!, g * ton[2]!], [n, n, n, n]);
  }
}

/** Geschosse mit Balkonen, Glastüren und Pflanzen an einer Wand f der Breite w: von y0 an n Stück zu je st m. unten = Erdgeschoss ohne Balkon. */
export function geschosse(k: Kit, f: Frame, w: number, g: { readonly y0: number; readonly n: number; readonly st: number; readonly unten: boolean; readonly tief?: number }, s: Resort, q: () => number): void {
  // Ohne eigene Angabe brennt nur bei Nacht Licht, aus einem eigenen Zufall: der Bau bleibt Tag und Nacht derselbe
  const licht = s.licht ?? (k.nacht ? 0.4 : 0), los = s.licht ? q : rng(s.seed * 131 + Math.round(f.o[0] * 7 + f.o[2] * 3));
  const gruen = rng(s.seed * 57 + Math.round(f.o[0] * 5 + f.o[2] * 11));
  const vor = rng(s.seed * 91 + Math.round(f.o[0] * 3 + f.o[2] * 13));
  const { n, st } = g, T = g.tief ?? 1.2, m = Math.max(2, Math.round((w - 1) / 4.4)), b = (w - 1) / m, dreh = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI;
  for (let l = 0; l < n; l++) {
    const y = g.y0 + l * st, massiv = (l + s.seed) % 2 === 0;
    for (let i = 0; i < m; i++) {
      // Tief im Balkon ist es dunkel: Rückwand in eigenem Schattenton, darüber hier und da ein Sonnensegel
      if (l > 0 || !g.unten) { k.quad('putz', [f.p(0.5 + i * b, y, 0.012), f.p(0.5 + (i + 1) * b, y, 0.012), f.p(0.5 + (i + 1) * b, y + st - 0.24, 0.012), f.p(0.5 + i * b, y + st - 0.24, 0.012)], scale(s.putz, 0.52), [0, 0], { shadow: false });
        if ((i * 7 + l * 3 + s.seed) % 5 === 0) { const c = SEGEL[(i + l + s.seed) % SEGEL.length]!, o = T + 0.95, h1 = y + st - 0.3, h0 = h1 - 0.75, u0 = 0.7 + i * b, u1 = u0 + b - 0.4; for (let j = 0; j < 8; j++) { const p = u0 + ((u1 - u0) * j) / 8, r = u0 + ((u1 - u0) * (j + 1)) / 8, F = j % 2 ? '#efe6d2' : c; k.quad('cloth', [f.p(p, h0, o), f.p(r, h0, o), f.p(r, h1, T), f.p(p, h1, T)], F); k.quad('cloth', [f.p(p, h0 - 0.22, o), f.p(r, h0 - 0.22, o), f.p(r, h0, o), f.p(p, h0, o)], scale(F, 0.9)); } } }
      const a = 0.5 + i * b, a0 = a + 0.55, a1 = a + b - 0.55, t = y + 2.45, z = q();
      // Glastür, Rahmen, Schatten der Laibung; wo jemand zu Hause ist, brennt hinter dem Vorhang warmes Licht
      if (licht && los() < licht) { const h = 5.5 + 6 * los(), v = 0.2 + 0.5 * los(); k.quad('glass', [f.p(a0, y + 0.06, 0.02), f.p(a1, y + 0.06, 0.02), f.p(a1, t, 0.02), f.p(a0, t, 0.02)], ([[h, h * 0.66, h * 0.32], [h, h * 0.76, h * 0.46], [h, h * 0.58, h * 0.24]] as const)[Math.floor(los() * 3)]!, [i * 3.1 + s.seed, l * 2.3], { shadow: false }); for (const [u0, u1] of [[a0, a0 + v], [a1 - v * 0.7, a1]] as const) k.quad('cloth', [f.p(u0, y + 0.06, 0.03), f.p(u1, y + 0.06, 0.03), f.p(u1, t, 0.03), f.p(u0, t, 0.03)], '#a88a66', [0, 0], { shadow: false }); k.box('dark', f, a0 + v + 0.1, a0 + v + 0.6, y + 0.06, y + 0.5 + 0.5 * los(), 0.021, 0.026, '#3a2a20', 'bltru'); }
      else {
        k.quad('glass', [f.p(a0, y + 0.06, 0.02), f.p(a1, y + 0.06, 0.02), f.p(a1, t, 0.02), f.p(a0, t, 0.02)], '#18242a', [i * 3.1 + s.seed, l * 2.3], { shadow: false });
        // Tags helle Vorhänge hinter dem Glas, mal halb zugezogen, mal nur ein Streifen
        const v = 0.16 + 0.75 * vor() ** 2, u = vor(), c = (['#d9cfbd', '#c9bda6', '#b9c0b8'] as const)[Math.floor(vor() * 3)]!;
        if (u < 0.75) for (const [p0, p1] of [[a0, a0 + v], [a1 - (u < 0.4 ? 0.22 : v), a1]] as const) k.quad('cloth', [f.p(p0, y + 0.1, 0.03), f.p(p1, y + 0.1, 0.03), f.p(p1, t, 0.03), f.p(p0, t, 0.03)], scale(c, 0.62), [0, 0], { shadow: false });
      }
      for (const [u, v] of [[a0 - 0.1, a0 + 0.02], [a1 - 0.02, a1 + 0.1], [(a0 + a1) / 2 - 0.05, (a0 + a1) / 2 + 0.05]] as const) k.box('teak', f, u, v, y, t, 0, 0.1, s.holz, 'bt');
      k.box('teak', f, a0 - 0.1, a1 + 0.1, t, t + 0.14, 0, 0.13, s.holz, 'b');
      k.box('putz', f, a0 - 0.28, a1 + 0.28, t + 0.14, t + 0.24, 0, 0.3, scale(s.putz, 0.94), 'b');
      // Vorhang oder Klappladen
      if (z < 0.4) for (let j = 0; j < 8; j++) k.box('teak', f, a1 + 0.12 - 0.86, a1 + 0.06, y + 0.25 + j * 0.262, y + 0.41 + j * 0.262, 0.07, 0.13, scale(s.laden ?? s.holz, 0.9 + 0.15 * (j % 2)), 'b');
      if ((l > 0 || !g.unten) && z > 0.72) k.fundus('klima', f.p(a0 - 0.32, y + 0.55, 0.42), { dreh, mass: 0.95 });
      if (z > 0.5 && (l > 0 || !g.unten)) { k.box('glow', f, a0 - 0.32, a0 - 0.2, y + 1.7, y + 1.95, 0.06, 0.16, '#ffd9a0'); k.halo(f.p(a0 - 0.26, y + 1.8, 0.3), 0.8, '#ffc27a', 0.16); }
    }
    if (l === 0 && g.unten) continue;
    // Balkonplatte mit Brüstung, dazwischen Trennwände
    k.box('putz', f, 0.25, w - 0.25, y - 0.24, y, 0, T + 0.15, scale(s.putz, 0.97), 'b');
    k.box('teak', f, 0.25, w - 0.25, y - 0.34, y - 0.24, T - 0.08, T + 0.1, s.holz);
    for (let i = 0; i <= m; i++) { const a = 0.5 + i * b; k.box('putz', f, a - 0.1, a + 0.1, y, y + st - 0.24, 0, T, s.putz, 'bt'); }
    for (let i = 0; i < m; i++) {
      const a0 = 0.5 + i * b + 0.1, a1 = a0 + b - 0.2;
      if (massiv) { k.box('putz', f, a0, a1, y, y + 0.62, T, T + 0.12, scale(s.putz, 1.02), 'b'); k.box('teak', f, a0, a1, y + 0.95, y + 1.02, T, T + 0.12, s.holz); for (const a of [a0 + 0.3, a1 - 0.3]) k.box('guss', f, a - 0.02, a + 0.02, y + 0.62, y + 0.95, T + 0.04, T + 0.08, '#2a2623'); }
      else { for (const h of [0.08, 0.98]) k.box('teak', f, a0, a1, y + h, y + h + 0.07, T + 0.02, T + 0.1, s.holz); for (let a = a0 + 0.08; a < a1; a += 0.17) k.box('teak', f, a, a + 0.05, y + 0.15, y + 0.98, T + 0.04, T + 0.08, scale(s.holz, 0.92), 'tbu'); }
      if (q() < 0.55) for (let j = 0; j < 2; j++) k.fundus(j ? 'busch_d' : 'bodendecker_a', f.p(a0 + 0.6 + j * 1.5 + q() * 0.4, y + (massiv ? 0.42 : 0.05), massiv ? T + 0.02 : T - 0.25), { dreh: q() * 360, mass: 0.62 + q() * 0.25, farbe: q() < 0.3 ? '#ffd9d2' : '#ffffff' });
      else if (q() < 0.4) k.fundus('plastic_monobloc_chair_01', f.p(a0 + 1 + q(), y, T * 0.54), { dreh: dreh + q() * 80 - 40, mass: 1 });
      if (gruen() < 0.34) bluete(k, f, a0 + 0.5 + gruen() * (a1 - a0 - 1.4), y + (massiv ? 0.66 : 1), T + 0.17, gruen);
    }
  }
}

export function resort(k: Kit, r: Rechteck & { readonly y: number }, s: Resort): void {
  const q = rng(s.seed * 77 + 5), H = r.y + 0.4, n = Math.max(2, Math.round((H - 1) / 3.5)), st = (H - 0.5) / n;
  for (const c of ['north', 'south', 'east', 'west'] as const) {
    const f = wallFrame(c, r.x0 - 0.3, r.z0 - 0.3, r.x1 + 0.3, r.z1 + 0.3, -0.5), w = (c === 'north' || c === 'south' ? r.x1 - r.x0 : r.z1 - r.z0) + 0.6;
    k.quad('putz', [f.p(0, 0, 0), f.p(w, 0, 0), f.p(w, H, 0), f.p(0, H, 0)], s.putz);
    // Sockel aus Lavastein, Eckpfeiler
    k.box('lavaStone', f, -0.1, w + 0.1, 0, 1.15, 0, 0.16, '#a39a90', 'b');
    for (const a of [0, w - 0.9]) k.box('paras', f, a - (a ? 0 : 0.14), a + 0.9 + (a ? 0.14 : 0), 1.15, H - 0.4, 0, 0.14, '#cbbfa8', 'b');
    geschosse(k, f, w, { y0: 0.5, n, st, unten: true }, s, q);
    // Ziegelvordach unter dem Deck
    const y1 = H - 0.12, y0 = H - 0.95, P = (a: number, y: number, d: number): P3 => f.p(a, y, d);
    k.quad('roofTile', [P(-1.65, y0, 1.7), P(w + 1.65, y0, 1.7), P(w, y1, 0), P(0, y1, 0)], s.ziegel);
    k.quad('teak', [P(0, y1 - 0.12, 0), P(w, y1 - 0.12, 0), P(w + 1.6, y0 - 0.1, 1.66), P(-1.6, y0 - 0.1, 1.66)], scale(s.holz, 0.75));
    k.box('teak', f, -1.6, w + 1.6, y0 - 0.12, y0 + 0.02, 1.6, 1.7, s.holz);
    for (let a = -1; a < w + 1; a += 0.9) k.tube('teak', [P(Math.min(w, Math.max(0, a)), y1 - 0.2, 0.05), P(a, y0 - 0.14, 1.6)], 0.045, 4, scale(s.holz, 0.85), { cap: false });
    // Bepflanzung am Fuß
    for (let a = 0.6; a < w; a += 1.25) k.fundus((['busch_a', 'calathea_a', 'busch_b', 'farn_b', 'busch_c', 'pachira_a'] as const)[Math.floor(q() * 6)]!, f.p(a, 0.45, 0.75 + q() * 0.4), { dreh: q() * 360, mass: 0.9 + q() * 0.6 });
  }
}
