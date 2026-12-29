/**
 * src/look/weit/himmelBau.ts: gemeinsame Verkleidung und Belebung für die Luftinseln, Portale und Himmelsschienen der fünf Storykarten
 * (Oper, Westside, Stahlwerk, Galleria, Northside). Jede Insel hat ein eigenes Gesicht passend zur Karte; Portale blenden sich in
 * Missionen und Turnieren automatisch aus.
 */
import { Quaternion, Vector3, type Group } from 'three';
import { TUNING as T } from '../../core/tuning';
import { ORT_HIMMEL } from '../../levels/himmelOrte';
import { torRinge } from '../../levels/tore';
import type { InselDef, RailDef, TorDef } from '../../levels/types';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { ball, disc } from '../ortBau';
import type { LookId } from '../surfaces';
import type { Buehne } from './leben';
import { RUMMEL as R } from './rummel';

const TAU = Math.PI * 2;
const kreis = (x: number, y: number, z: number, r: number, n = 40): P3[] =>
  Array.from({ length: n + 1 }, (_, i): P3 => { const a = (i * TAU) / n; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; });

const dreh = (k: Kit, mat: LookId, x: number, z: number, p: readonly (readonly [number, number])[], tint: Tint, n = 28): void =>
  k.tube(mat, p.map(([, y]): P3 => [x, y, z]), p.map(([r]) => Math.max(0.01, r)), n, tint, { cap: false, shadow: false });

function torte(k: Kit, mat: LookId, i: InselDef, r0: number, r1: number, n: number, farbe: (j: number) => Tint, lift: number): void {
  for (let j = 0; j < n; j++) {
    const a0 = (j * TAU) / n, a1 = ((j + 1) * TAU) / n;
    const P = (r: number, a: number): P3 => [i.x + r * Math.cos(a), i.y + lift, i.z + r * Math.sin(a)];
    const v: P3[] = [P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1)].reverse() as P3[];
    k.poly(mat, v, v.map((e) => [e[0], -e[2]] as const), farbe(j), { normal: [0, 1, 0], shadow: false });
  }
}

function leuchtrand(k: Kit, i: InselDef, kante: Tint, birnen: readonly Tint[]): void {
  dreh(k, 'paint', i.x, i.z, [[i.r - 0.02, i.y + 0.01], [i.r + 0.25, i.y + 0.02], [i.r + 0.38, i.y - 0.16], [i.r + 0.28, i.y - 0.42], [i.r, i.y - 0.5]].reverse() as [number, number][], kante, 40);
  const n = Math.round(i.r * 2.8);
  for (let j = 0; j < n; j++) {
    const a = (j * TAU) / n, p: P3 = [i.x + Math.cos(a) * (i.r + 0.42), i.y - 0.22, i.z + Math.sin(a) * (i.r + 0.42)], c = birnen[j % birnen.length]!;
    ball(k, p, 0.12, scale(c, 1.4), 'glow', 6);
    if (j % 4 === 0) k.halo(p, 1.1, c, 0.38);
    if (j % 8 === 0) k.lamp([p[0], p[1] - 0.6, p[2]], c, 24);
  }
}

interface Stil {
  readonly rand: Tint;
  readonly licht: readonly [Tint, Tint];
  readonly schiene: Tint;
  readonly schieneLicht: Tint;
  readonly tor: readonly [Tint, Tint];
}

const STILE: Readonly<Record<string, Stil>> = {
  oper: { rand: '#e7a443', licht: ['#ffc24d', '#ff4d79'], schiene: '#e7a443', schieneLicht: '#ffdf9a', tor: ['#ffc24d', '#ff4d79'] },
  westside: { rand: '#ffc215', licht: ['#2ff9fb', '#ff4688'], schiene: '#2ff9fb', schieneLicht: '#ffc215', tor: ['#2ff9fb', '#ff4688'] },
  stahlwerk: { rand: '#ffad25', licht: ['#ff6723', '#65e4ff'], schiene: '#ff6723', schieneLicht: '#ffd873', tor: ['#ff6723', '#ffd873'] },
  galleria: { rand: '#ffd04a', licht: ['#ff4d9d', '#4fe3c1'], schiene: '#ff4d9d', schieneLicht: '#4fe3c1', tor: ['#ff4d9d', '#4fe3c1'] },
  northside: { rand: '#fff1e4', licht: ['#ff4f93', '#35d6d0'], schiene: '#35d6d0', schieneLicht: '#ffc93c', tor: ['#35d6d0', '#ff4f93'] },
};

function inselDress(k: Kit, i: InselDef, st: Stil): void {
  if (i.id === 'O-IKLANG') {
    // Gilded copper timpani drum
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#fff0d2', 0.058, 40);
    torte(k, 'paint', i, i.r - 1.4, i.r - 0.1, 24, (j) => (j % 2 ? '#e7a443' : '#861234'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.082, i.z, i.r * 0.62, 40), 0.06, 5, '#ffc24d', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[1.4, i.y - 6.8], [5.8, i.y - 4.8], [9.2, i.y - 2.0], [i.r + 0.15, i.y - 0.45]], '#c4632b', 32);
    for (let j = 0; j < 12; j++) { const a = (j * TAU) / 12; k.tube('steel', [[i.x + Math.cos(a) * (i.r + 0.25), i.y - 0.5, i.z + Math.sin(a) * (i.r + 0.25)], [i.x + Math.cos(a) * 6.0, i.y - 4.8, i.z + Math.sin(a) * 6.0]], 0.12, 6, '#e7a443', { shadow: false }); }
  } else if (i.id === 'O-IDIRIGENT') {
    // Velvet & gold conductor balcony
    disc(k, 'cloth', i.x, i.y, i.z, i.r, '#861234', 0.058, 40);
    torte(k, 'paint', i, 2.2, i.r - 0.4, 16, (j) => (j % 2 ? '#690d31' : '#a91c42'), 0.068);
    k.tube('glow', kreis(i.x, i.y + 0.08, i.z, 2.4, 32), 0.07, 5, '#ffd86a', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[0.8, i.y - 7.4], [3.6, i.y - 5.2], [7.6, i.y - 2.2], [i.r + 0.15, i.y - 0.45]], '#410f27', 30);
    dreh(k, 'glow', i.x, i.z, [[3.8, i.y - 5.1], [4.1, i.y - 4.7]], '#ffc24d', 24);
  } else if (i.id === 'W-IHELI') {
    // Neon rooftop helipad P9
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#222d47', 0.058, 40);
    torte(k, 'paint', i, i.r - 1.5, i.r - 0.2, 24, (j) => (j % 2 ? '#ffc215' : '#172337'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.085, i.z, 6.4, 40), 0.09, 5, '#ffc215', { shadow: false });
    // Glowing H in the center
    k.quad('glow', [[i.x - 3.2, i.y + 0.085, i.z + 3.4], [i.x - 2.1, i.y + 0.085, i.z + 3.4], [i.x - 2.1, i.y + 0.085, i.z - 3.4], [i.x - 3.2, i.y + 0.085, i.z - 3.4]], '#ffc215', [0, 0], { shadow: false });
    k.quad('glow', [[i.x + 2.1, i.y + 0.085, i.z + 3.4], [i.x + 3.2, i.y + 0.085, i.z + 3.4], [i.x + 3.2, i.y + 0.085, i.z - 3.4], [i.x + 2.1, i.y + 0.085, i.z - 3.4]], '#ffc215', [0, 0], { shadow: false });
    k.quad('glow', [[i.x - 2.1, i.y + 0.085, i.z + 0.55], [i.x + 2.1, i.y + 0.085, i.z + 0.55], [i.x + 2.1, i.y + 0.085, i.z - 0.55], [i.x - 2.1, i.y + 0.085, i.z - 0.55]], '#ffc215', [0, 0], { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[2.2, i.y - 5.2], [7.8, i.y - 2.4], [i.r + 0.15, i.y - 0.45]], '#172337', 28);
  } else if (i.id === 'W-IWIND') {
    // Neon wind turbine ring
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#143347', 0.058, 40);
    torte(k, 'paint', i, 2.2, i.r - 0.3, 18, (j) => (j % 2 ? '#2ff9fb' : '#172337'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, 2.4, 32), 0.08, 5, '#ff4688', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[4.2, i.y - 4.8], [8.2, i.y - 2.0], [i.r + 0.15, i.y - 0.45]], '#27405e', 28);
    k.halo([i.x, i.y - 5.2, i.z], 9, '#2ff9fb', 0.5);
  } else if (i.id === 'W-IMOND') {
    // Low-gravity neon skyline deck
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#2c1e52', 0.058, 40);
    torte(k, 'paint', i, 5.2, i.r - 0.3, 20, (j) => (j % 2 ? '#ff4688' : '#3d2a72'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, 5.1, 36), 0.08, 5, '#ffe9ab', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[1.8, i.y - 5.8], [7.2, i.y - 2.4], [i.r + 0.15, i.y - 0.45]], '#1d1438', 28);
  } else if (i.id === 'H-IOFEN') {
    // Furnace turbo catwalk
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#203642', 0.058, 36);
    torte(k, 'paint', i, i.r - 1.6, i.r - 0.2, 24, (j) => (j % 2 ? '#ffad25' : '#131b22'), 0.072);
    disc(k, 'glow', i.x, i.y, i.z, 3.6, '#ff6723', 0.075, 24);
    dreh(k, 'paint', i.x, i.z, [[3.8, i.y - 2.3], [7.8, i.y - 1.2], [i.r + 0.15, i.y - 0.45]], '#b44622', 24);
    k.halo([i.x, i.y - 2.5, i.z], 7, '#ff6723', 0.55);
  } else if (i.id === 'H-IMAGNET') {
    // Giant industrial electromagnet platform
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#28404d', 0.058, 36);
    torte(k, 'paint', i, 3.2, i.r - 0.4, 16, (j) => (j % 2 ? '#397779' : '#203642'), 0.072);
    for (const r of [3.2, 6.2]) k.tube('glow', kreis(i.x, i.y + 0.084, i.z, r, 36), 0.08, 5, '#65e4ff', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[3.6, i.y - 2.3], [7.8, i.y - 1.2], [i.r + 0.15, i.y - 0.45]], '#5d7f8c', 24);
    dreh(k, 'glow', i.x, i.z, [[6.0, i.y - 1.8], [6.4, i.y - 1.4]], '#65e4ff', 24);
  } else if (i.id === 'G-IMODE') {
    // Fashion giant-mode balcony
    disc(k, 'tileWall', i.x, i.y, i.z, i.r, '#ffe4b9', 0.058, 40);
    torte(k, 'paint', i, 2.0, i.r - 0.3, 16, (j) => (j % 2 ? '#ff4d9d' : '#fff0d6'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, i.r - 0.6, 40), 0.07, 5, '#ffd04a', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[1.8, i.y - 4.2], [6.8, i.y - 1.8], [i.r + 0.15, i.y - 0.45]], '#76274b', 28);
  } else if (i.id === 'G-IARCADE') {
    // Retro arcade bounce balcony
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#153044', 0.058, 40);
    torte(k, 'paint', i, 1.8, i.r - 0.3, 20, (j) => (j % 2 ? '#4fe3c1' : '#245d79'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, 4.4, 36), 0.07, 5, '#ff4d9d', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[1.8, i.y - 4.2], [6.8, i.y - 1.8], [i.r + 0.15, i.y - 0.45]], '#153044', 28);
  } else if (i.id === 'N-IFEDER') {
    // Pool springboard bounce island
    disc(k, 'tileWall', i.x, i.y, i.z, i.r, '#35d6d0', 0.058, 36);
    torte(k, 'paint', i, 2.0, i.r - 0.4, 16, (j) => (j % 2 ? '#fff6ea' : '#2fa7a6'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, 4.5, 36), 0.07, 5, '#ffc93c', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[3.2, i.y - 2.1], [6.8, i.y - 1.0], [i.r + 0.15, i.y - 0.45]], '#174973', 28);
  } else {
    // Flamingo-Deck (low-G pool float island)
    disc(k, 'paint', i.x, i.y, i.z, i.r, '#ff4f93', 0.058, 36);
    torte(k, 'paint', i, 2.2, i.r - 0.3, 16, (j) => (j % 2 ? '#ff9cc0' : '#fff1e4'), 0.072);
    k.tube('glow', kreis(i.x, i.y + 0.084, i.z, i.r - 0.5, 36), 0.08, 5, '#ff4f93', { shadow: false });
    dreh(k, 'paint', i.x, i.z, [[3.2, i.y - 2.1], [6.8, i.y - 1.0], [i.r + 0.15, i.y - 0.45]], '#e02a74', 28);
  }
  leuchtrand(k, i, st.rand, st.licht);
}

function schienenDress(k: Kit, rails: readonly RailDef[], st: Stil): void {
  for (const r of rails) {
    const pts = r.points;
    k.tube('paint', pts.map((p): P3 => [p.x, p.y - 0.3, p.z]), 0.055, 6, st.schiene, { shadow: false });
    k.tube('glow', pts.map((p): P3 => [p.x, p.y - 0.12, p.z]), 0.036, 5, st.schieneLicht, { shadow: false });
    let s = 0, next = 3.2;
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1]!, b = pts[j]!, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      while (next <= s + l) {
        const q = (next - s) / (l || 1), p: P3 = [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, a.z + (b.z - a.z) * q];
        k.tube('paint', [[p[0], p[1] - 0.05, p[2]], [p[0], p[1] - 0.85, p[2]]], 0.032, 5, st.schiene, { shadow: false });
        ball(k, [p[0], p[1] - 0.95, p[2]], 0.24, st.schieneLicht, 'glow', 6);
        k.halo([p[0], p[1] - 0.95, p[2]], 1.4, st.schieneLicht, 0.36);
        next += 7.5;
      }
      s += l;
    }
  }
}

function toreDress(k: Kit, tore: readonly TorDef[], st: Stil): void {
  const [c, h] = st.tor, r = T.F_TOR_R + 0.32;
  for (const { an, hinein } of tore.flatMap(torRinge)) {
    const F = new Frame([an.x, an.y, an.z], [-hinein.x, 0, -hinein.z]);
    const B = (q: number, d: number): P3[] => Array.from({ length: 33 }, (_, n): P3 => {
      const a = -0.5 + ((Math.PI + 1.0) * n) / 32;
      return F.p(Math.cos(a) * q, 2.35 + Math.sin(a) * q * 1.02, d);
    });
    for (const d of [-0.28, 0.28]) k.tube('paint', B(r, d), 0.18, 8, st.rand);
    k.tube('glow', B(r - 0.05, 0), 0.22, 8, c, { shadow: false });
    k.tube('glow', B(r + 0.44, 0), 0.065, 6, h, { shadow: false });
    k.halo(F.p(0, 2.35, 0), 5.2, c, 0.4);
    k.lamp(F.p(0, 2.35, 0.8), c, 52);
    for (let q = 0; q < 3; q++) for (const s of [-1, 1]) {
      const d = 1.5 + q * 1.0, v: P3[] = [F.p(0, 0.05, d), F.p(s * 0.9, 0.05, d + 0.68), F.p(s * 0.9, 0.05, d + 1.0), F.p(0, 0.05, d + 0.32)];
      k.poly('glow', s > 0 ? v : [...v].reverse(), v.map(() => [0, 0] as const), q % 2 ? h : c, { normal: [0, 1, 0], shadow: false });
    }
  }
}

/** Statische Verkleidung der Luftinseln und Himmelsschienen einer Storykarte. */
export function himmelOrtDress(k: Kit, id: string): void {
  const h = ORT_HIMMEL[id], st = STILE[id];
  if (!h || !st) return;
  for (const i of h.inseln) inselDress(k, i, st);
  schienenDress(k, h.rails, st);
}

/** Bewegte Portale, Wirbel und Windpartikel der Luftwelt (ruhen in Missionen und Turnieren). */
export function himmelOrtLeben(b: Buehne, id: string): void {
  const h = ORT_HIMMEL[id], st = STILE[id];
  if (!h || !st) return;
  const dreht: [Group, (t: number, g: Group) => void][] = [];
  const torbau = b.stueck((k) => toreDress(k, h.tore, st));
  dreht.push([torbau, (_, g) => { g.visible = !R.eigenRuhe; }]);
  const q = new Quaternion(), vorn = new Vector3(0, 0, 1), [c, hi] = st.tor;
  for (const { an, hinein } of h.tore.flatMap(torRinge)) {
    const n = new Vector3(-hinein.x, 0, -hinein.z);
    for (const [s, m] of [[1, c], [-1, hi]] as const) {
      const g = b.stueck((k) => {
        for (let a = 0; a < 5; a++) {
          k.tube('glow', Array.from({ length: 17 }, (_, j): P3 => {
            const u = j / 16, w = (a * TAU) / 5 + u * 3.2 * s;
            return [Math.cos(w) * u * 2.25, Math.sin(w) * u * 2.25, s * 0.05];
          }), 0.08, 5, m, { shadow: false });
        }
      });
      g.position.set(an.x, an.y + 2.35, an.z);
      const d2 = new Quaternion();
      dreht.push([g, (z) => {
        g.visible = !R.eigenRuhe;
        if (!g.visible) return;
        q.setFromUnitVectors(vorn, n);
        d2.setFromAxisAngle(vorn, z * 2.3 * s);
        g.quaternion.copy(q).multiply(d2);
        const e = 1 + 0.05 * Math.sin(z * 4.8 + s);
        g.scale.set(e, e, 1);
      }]);
    }
  }
  const wind = h.inseln.find((i) => i.art === 'wind');
  const luftP = wind ? b.punkte(72, 0.7) : null;
  b.jeBild((t) => {
    for (const [g, je] of dreht) je(t, g);
    if (wind && luftP) {
      for (let j = 0; j < 72; j++) {
        const u = (t * 0.44 + j * 0.618) % 1, a = j * 2.4 + t * 1.4, d = 1 + ((j * 7) % 9);
        luftP.pos.set([wind.x + Math.cos(a) * d, wind.y + u * T.F_WIND_HOCH, wind.z + Math.sin(a) * d], j * 3);
        const s = Math.sin(u * Math.PI) * 0.8;
        luftP.col.set([0.2 * s, 0.95 * s, 1.0 * s], j * 3);
      }
      luftP.fertig();
    }
  });
}
