/**
 * src/look/weit/einrichtung.ts: füllt leere Ränder mit Dingen, die zum Ort gehören. Die Stellen stehen in dingOrte.ts und sind geprüft
 * (dev/ding-orte.ts): kein Rail, keine Fahrspur, keine Landezone, kein Zuschauer. Nur Bild, keine Kollision.
 */
import { AUTOFARBEN, auto } from './auto';
import type { FundusId } from '../fundus';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import type { LookId } from '../surfaces';
import { DING_ORTE } from './dingOrte';
import { liege, schirm } from './strand';
import { kuebel } from './zierde';

/** Der Platzfinder rechnet ohne die Einrichtung, sonst stünde sie sich selbst im Weg. */
export const einrichtung = { an: true };

type Teil = readonly [id: FundusId, a: number, d: number, dreh?: number, mass?: number, y?: number, farbe?: Tint];
type Bau = (k: Kit, f: Frame, r: () => number, seed: number) => void;
type Ding = readonly Teil[] | Bau;

const grad = (f: Frame): number => (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI;
const wahl = <T,>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length) % l.length]!;

const BLATT = ['pachira_d', 'busch_a', 'calathea_a', 'busch_c', 'pachira_a', 'busch_b', 'anthurium_a'] as const, TIEF = ['farn_b', 'calathea_c', 'bodendecker_b', 'anthurium_b', 'farn_a', 'bodendecker_a'] as const;

/** Pflanztrog: Wanne mit Rand, Erde, zwei Reihen Grün. b = halbe Breite. */
const trog = (mat: LookId, farbe: Tint, b = 1, laub: Tint = '#ffffff'): Bau => (k, f, r) => {
  const h = 0.44, t = 0.3;
  k.requisit(() => {
    k.box(mat, f, -b, b, 0, h, -t, t, farbe);
    k.box(mat, f, -b - 0.03, b + 0.03, h, h + 0.05, -t - 0.03, t + 0.03, scale(farbe, 1.12));
    k.box('dirt', f, -b + 0.05, b - 0.05, h + 0.05, h + 0.056, -t + 0.05, t - 0.05, '#4a382a');
  });
  for (let a = -b + 0.3; a < b - 0.1; a += 0.55) k.fundus(wahl(r, BLATT), f.p(a + (r() - 0.5) * 0.12, h + 0.03, -0.06), { dreh: r() * 360, mass: 0.62 + r() * 0.3, farbe: laub });
  for (let a = -b + 0.15; a < b; a += 0.42) k.fundus(wahl(r, TIEF), f.p(a, h + 0.03, 0.17), { dreh: r() * 360, mass: 0.42 + r() * 0.24, farbe: laub });
};
/** Beet direkt im Boden, nur für Gras, Sand und Erde. */
const beet = (steine: boolean): Bau => (k, f, r) => {
  const g = grad(f);
  k.fundus(wahl(r, BLATT), f.p(-0.35, -0.03, -0.4), { dreh: r() * 360, mass: 1.1 + r() * 0.5 });
  k.fundus(wahl(r, BLATT), f.p(0.5, -0.03, -0.3), { dreh: r() * 360, mass: 0.8 + r() * 0.4 });
  for (let i = 0; i < 4; i++) k.fundus(wahl(r, TIEF), f.p(-0.85 + i * 0.55, -0.02, 0.2 + r() * 0.4), { dreh: r() * 360, mass: 0.7 + r() * 0.5 });
  if (steine) k.fundus(wahl(r, ['fels_rock03', 'fels_rock04', 'fels_rock01'] as const), f.p(0.85, -0.08, 0.35), { dreh: g + r() * 360, mass: 0.2 + r() * 0.14 });
};
const topf = (art: 'kugel' | 'baum' | 'blatt', stein: Tint, s = 0.82): Bau => (k, f, r, seed) => kuebel(k, f.o[0], f.o[1], f.o[2], s * (0.85 + r() * 0.3), art, seed, stein);
const sonne = (tuecher: readonly Tint[], a: Tint, b: Tint, holz: Tint = '#e9e4d8'): Bau => (k, f, r) => {
  const g = grad(f), [x, y, z] = f.p(0.62, 0, 0);
  k.requisit(() => {
    liege(k, x, y, z, g + (r() - 0.5) * 9, 24 + r() * 26, holz, '#f1ede2', r() < 0.6 ? wahl(r, tuecher) : null);
    const q = f.p(-0.62, 0, 0.05);
    if (r() < 0.75) liege(k, q[0], q[1], q[2], g + (r() - 0.5) * 9, 20 + r() * 30, holz, '#f1ede2', r() < 0.6 ? wahl(r, tuecher) : null);
    const s = f.p(0, 0, -0.75);
    schirm(k, s[0], s[1], s[2], 1.25, 2.35, a, b, 0.06, r() * 360, r() < 0.7);
  });
};
const BEET = beet(true);
/** Kaffeehausstuhl: Das Modell liefert nur den runden Sitz, Beine und die gebogene Lehne kommen aus dünnem Rohr. nach = Seite, zu der man schaut. */
const bugholz = (k: Kit, f: Frame, a: number, d: number, nach: 1 | -1): void => {
  if (!k.fundus('bar_chair_round_01', f.p(a, -0.225, d), {})) return;
  const P = (u: number, y: number, v: number): P3 => f.p(a + u, y, d + v), rohr = '#1f1d1b';
  k.requisit(() => {
    for (const u of [-1, 1]) for (const v of [-1, 1]) k.tube('lack', [P(u * 0.13, 0.4, v * 0.13), P(u * 0.19, 0, v * 0.19)], 0.013, 4, rohr, { cap: false });
    for (const [b, h] of [[0.19, 0.44], [0.11, 0.35]] as const) k.tube('lack', Array.from({ length: 8 }, (_, i): P3 => { const w = (i / 7) * Math.PI; return P(-nach * (0.17 + 0.07 * Math.sin(w)), 0.42 + h * Math.sin(w) ** 0.6, Math.cos(w) * b); }), 0.013, 3, rohr, { cap: false });
  });
};
/** Was auf einem Cafétisch steht: Tassen auf Untertassen, Karte im Ständer, Serviettenhalter, manchmal ein Teller. */
const geschirr = (k: Kit, f: Frame, r: () => number): void => k.requisit(() => {
  const y = 0.757, t = (a: number, d: number, h: number, ra: number, c: Tint, n = 7): void => k.tube('putz', [f.p(a, y + 0.002, d), f.p(a, y + h, d)], ra, n, c, { shadow: false });
  for (const e of [-1, 1]) if (r() < 0.8) { const d = (r() - 0.5) * 0.16; t(e * 0.22, d, 0.01, 0.07, '#efeae0', 8); t(e * 0.22, d, 0.075, 0.036, '#f4f0e8'); k.tube('dark', [f.p(e * 0.22, y + 0.075, d), f.p(e * 0.22, y + 0.0755, d)], 0.03, 7, '#2a1a10', { shadow: false }); }
  if (r() < 0.6) { t(0.02, -0.2, 0.012, 0.09, '#e6dfd0', 9); k.tube('teak', [f.p(0, y + 0.012, -0.2), f.p(0.02, y + 0.05, -0.2)], [0.05, 0.03], 8, '#b9793d', { shadow: false }); }
  k.box('lack', f, -0.05, 0.05, y, y + 0.09, 0.13, 0.17, '#c4c9cc'); k.box('putz', f, -0.045, 0.045, y + 0.02, y + 0.12, 0.138, 0.162, '#f6f3ec');
  k.box('putz', f, -0.02, 0.09, y, y + 0.19, 0.02, 0.028, ['#7a2f2a', '#2f4f46', '#d9b45a'][Math.floor(r() * 3)]!);
});
/** Runder Bistrotisch mit zwei Stühlen, manchmal mit Schirm. */
export const bistro = (stuhl: FundusId, a: Tint | null, b: Tint = '#f3ead8'): Bau => (k, f, r) => {
  const g = grad(f);
  k.requisit(() => {
    k.tube('guss', [f.p(0, 0.02, 0), f.p(0, 0.72, 0)], 0.035, 8, '#2b2e30');
    k.tube('guss', [f.p(0, 0, 0), f.p(0, 0.03, 0)], 0.24, 16, '#2b2e30');
    k.tube('putz', [f.p(0, 0.72, 0), f.p(0, 0.755, 0)], 0.38, 22, '#e7e0d2');
    if (a) schirm(k, ...f.p(0, 0, -0.06), 1.15, 2.4, a, b, 0, r() * 360, true);
  });
  if (stuhl === 'bar_chair_round_01') { for (const e of [-1, 1] as const) bugholz(k, f, e * 0.74, 0.07, e < 0 ? 1 : -1); geschirr(k, f, r); return; }
  k.fundus(stuhl, f.p(-0.74, 0, 0.05), { dreh: g + 90 + (r() - 0.5) * 40 });
  k.fundus(stuhl, f.p(0.74, 0, 0.1), { dreh: g - 90 + (r() - 0.5) * 40 });
};
/** Holzrad mit Eisenreif, Nabe und zehn Speichen, senkrecht zur Tiefe des Rahmens. */
const speichenrad = (k: Kit, f: Frame, a: number, y: number, d: number, r: number, holz: Tint): void => {
  const kreis = (q: number): P3[] => Array.from({ length: 17 }, (_, i) => f.p(a + Math.cos(i * 0.3927) * q, y + Math.sin(i * 0.3927) * q, d));
  k.tube('guss', kreis(r - 0.012), 0.014, 4, '#3a3632', { cap: false }); k.tube('teak', kreis(r - 0.045), 0.026, 4, holz, { cap: false });
  k.tube('teak', [f.p(a, y, d - 0.05), f.p(a, y, d + 0.05)], 0.055, 12, holz); k.tube('guss', [f.p(a, y, d + 0.05), f.p(a, y, d + 0.07)], 0.03, 8, '#3a3632');
  for (let i = 0; i < 10; i++) { const w = i * 0.62832 + 0.2; k.tube('teak', [f.p(a + Math.cos(w) * 0.05, y + Math.sin(w) * 0.05, d), f.p(a + Math.cos(w) * (r - 0.05), y + Math.sin(w) * (r - 0.05), d)], 0.013, 3, holz, { cap: false }); }
};
/** Marktkarren: Räder, Theke, gestreiftes Dach. */
const karren = (a: Tint, b: Tint, holz: Tint): Bau => (k, f, r) => {
  k.requisit(() => {
    k.box('teak', f, -0.85, 0.85, 0.5, 0.95, -0.42, 0.42, holz);
    k.box('teak', f, -0.92, 0.92, 0.95, 1, -0.5, 0.5, scale(holz, 1.25));
    for (const s of [-1, 1]) {
      for (const d of [-0.4, 0.4]) k.tube('guss', [f.p(s * 0.84, 1, d), f.p(s * 0.84, 2.05, d)], 0.02, 6, '#d9d4c8', { cap: false });
      speichenrad(k, f, s * 0.55, 0.33, 0.48, 0.33, scale(holz, 0.85));
      k.box('teak', f, s * 0.76 - 0.04, s * 0.76 + 0.04, 0, 0.5, -0.36, -0.28, scale(holz, 0.7));
    }
    for (let i = 0; i < 8; i++) { const q = -1 + i * 0.25; k.quad('cloth', [f.p(q, 1.98, 0.72), f.p(q + 0.25, 1.98, 0.72), f.p(q + 0.25, 2.3, 0), f.p(q, 2.3, 0)], i % 2 ? a : b); k.quad('cloth', [f.p(q, 2.3, 0), f.p(q + 0.25, 2.3, 0), f.p(q + 0.25, 1.98, -0.72), f.p(q, 1.98, -0.72)], i % 2 ? a : b); k.quad('cloth', [f.p(q, 1.8, 0.73), f.p(q + 0.25, 1.8, 0.73), f.p(q + 0.25, 1.98, 0.72), f.p(q, 1.98, 0.72)], i % 2 ? a : b); }
  });
  const g = grad(f);
  k.fundus('wicker_basket_01', f.p(-0.5, 1, 0.1), { dreh: g + r() * 30, mass: 1.2 });
  k.fundus('wicker_basket_01', f.p(0.05, 1, 0.15), { dreh: g + 80, mass: 1.1 });
  k.fundus('plastic_crate_01', f.p(0.52, 1, 0.05), { dreh: g + 90, mass: 0.95 });
};
/** Traversenkoffer (Flightcases) mit Kanten aus Alu. */
export const koffer: Bau = (k, f, r) => {
  k.requisit(() => {
    const kiste = (a: number, d: number, y: number, w: number, h: number, t: number, farbe: Tint): void => {
      k.box('lack', f, a - w / 2, a + w / 2, y, y + h, d - t / 2, d + t / 2, farbe);
      for (const s of [-1, 1]) for (const u of [-1, 1]) k.box('galv', f, a + (s * w) / 2 - 0.02, a + (s * w) / 2 + 0.02, y, y + h, d + (u * t) / 2 - 0.02, d + (u * t) / 2 + 0.02, '#c3c8cc');
      for (const e of [0, h * 0.62, h]) k.box('galv', f, a - w / 2 - 0.01, a + w / 2 + 0.01, y + e - 0.016, y + e + 0.016, d - t / 2 - 0.01, d + t / 2 + 0.01, '#aab0b5');
      k.box('guss', f, a - 0.1, a + 0.1, y + h * 0.3, y + h * 0.42, d + t / 2, d + t / 2 + 0.03, '#1b1c1e');
    };
    kiste(-0.45, -0.2, 0.1, 1.05, 0.72, 0.6, '#23262b'); kiste(0.6, -0.1, 0.1, 0.8, 0.95, 0.62, '#2c2440');
    if (r() < 0.7) kiste(-0.5, -0.2, 0.84, 0.75, 0.42, 0.5, '#1f3a44');
    for (const a of [-0.88, -0.05, 0.28, 0.92]) k.tube('guss', [f.p(a, 0.05, 0.1), f.p(a + 0.03, 0.05, 0.1)], 0.05, 8, '#151515');
  });
};
/** Boxenturm mit Membranen. */
const boxen = (rand: Tint): Bau => (k, f) => k.requisit(() => {
  for (const [y, h, w] of [[0, 0.9, 1], [0.92, 0.55, 0.9], [1.49, 0.55, 0.9]] as const) {
    k.box('lack', f, -w / 2, w / 2, y, y + h, -0.35, 0.3, '#17181b');
    k.box('guss', f, -w / 2 + 0.03, w / 2 - 0.03, y + 0.03, y + h - 0.03, 0.3, 0.315, '#2a2c30');
    for (const s of h > 0.8 ? [0] : [-0.21, 0.21]) { const q = h > 0.8 ? 0.36 : 0.17; k.tube('guss', [f.p(s, y + h / 2, 0.31), f.p(s, y + h / 2, 0.335)], q, 22, rand); k.tube('guss', [f.p(s, y + h / 2, 0.32), f.p(s, y + h / 2, 0.345)], q * 0.86, 22, '#0f1012'); k.tube('guss', [f.p(s, y + h / 2, 0.33), f.p(s, y + h / 2, 0.37)], q * 0.3, 14, '#3a3d42'); }
  }
});
/** Absperrpfosten mit Kordel. */
const absperrung = (metall: Tint, stoff: Tint): Bau => (k, f) => k.requisit(() => {
  for (const a of [-0.9, 0, 0.9]) { k.tube('messing', [f.p(a, 0, 0), f.p(a, 0.04, 0)], 0.17, 16, metall); k.tube('messing', [f.p(a, 0.04, 0), f.p(a, 0.95, 0)], 0.028, 8, metall); k.tube('messing', [f.p(a, 0.95, 0), f.p(a, 1.03, 0)], 0.05, 10, metall); }
  for (const a of [-0.9, 0]) k.tube('cloth', Array.from({ length: 9 }, (_, i) => f.p(a + (0.9 * i) / 8, 0.88 - 0.22 * Math.sin((Math.PI * i) / 8), 0)), 0.028, 7, stoff, { cap: false });
});
/** Büste oder Vase auf Sockel. */
const sockel = (id: FundusId, mass: number, stein: Tint, mat: LookId = 'marmorWand'): Bau => (k, f, r) => {
  k.requisit(() => { k.box(mat, f, -0.3, 0.3, 0, 0.12, -0.3, 0.3, stein); k.box(mat, f, -0.23, 0.23, 0.12, 0.92, -0.23, 0.23, scale(stein, 0.94)); k.box(mat, f, -0.28, 0.28, 0.92, 1, -0.28, 0.28, stein); });
  k.fundus(id, f.p(0, 1, 0), { dreh: grad(f) + (r() - 0.5) * 20, mass });
};

const T = (...t: Teil[]): Ding => t;
const AUTO: Bau = (k, f, r, i) => auto(k, ...f.p(0, 0, 0), grad(f) + (r() - 0.5) * 6, AUTOFARBEN[i % AUTOFARBEN.length]!, i), MUELL = T(['tonne', -0.5, -0.3, 5], ['tonne', 0.4, -0.25, -8], ['trashbag', 0.95, 0.15, 160], ['trashbag', -0.2, 0.55, 30, 0.9]), EINZELTONNE = T(['tonne', 0, 0, 0, 1, 0, [2.6, 2.5, 2.3]]), KISTEN = T(['wooden_crate_02', -0.4, -0.2, 90, 1.3], ['wooden_crate_02', -0.35, -0.18, 84, 1.2, 0.6], ['wooden_crate_01', 0.7, -0.1, 12, 1.2], ['cardboard_box_01', 0.7, 0, 40, 1.2, 0.41]), REIFEN = T(['old_tyre', 0, 0, 10, 1, 0.02], ['old_tyre', 0.03, 0.02, 40, 1, 0.24], ['old_tyre', -0.02, 0, 70, 1, 0.46]), FASS = T(['barrel_03', -0.28, 0, 0], ['Barrel_01', 0.33, 0.1, 40]);
const TUCH = ['#d84f3f', '#e8b23c', '#2f8f9d', '#f0ead8', '#d77fa1'] as const;

/** Kleinkram dicht an Wänden: das, was Leute stehen lassen. Wenige Flächen je Stück, jede Farbe schon einmal draußen gelegen. */
const eimer = (farbe: Tint): Bau => (k, f, r) => k.requisit(() => {
  const a = (r() - 0.5) * 0.2;
  k.tube('lack', [f.p(a, 0, 0), f.p(a, 0.3, 0)], [0.115, 0.15], 16, farbe); k.tube('guss', [f.p(a, 0.288, 0), f.p(a, 0.302, 0)], 0.156, 16, scale(farbe, 0.7)); k.tube('dark', [f.p(a, 0.3, 0), f.p(a, 0.304, 0)], 0.138, 16, '#1a1815');
  k.tube('guss', Array.from({ length: 9 }, (_, i) => f.p(a + Math.cos((i / 8) * Math.PI) * 0.15, 0.29 - Math.sin((i / 8) * Math.PI) * 0.1, 0.05 + Math.sin((i / 8) * Math.PI) * 0.15)), 0.005, 5, '#8e8f8c', { cap: false });
});
const GLAS = ['#3d4a22', '#4a2a12', '#c9d6cc', '#3a5a34'] as const;
const flaschen = (deckel: Tint): Bau => (k, f, r) => k.requisit(() => {
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = -0.24 + i * 0.15 + r() * 0.05, d = (r() - 0.5) * 0.24, c = wahl(r, GLAS);
    // Eine liegt meistens
    if (i === n - 1 && r() < 0.6) { const w = r() * 6.28, q = (l: number): P3 => f.p(a + Math.cos(w) * l, 0.034, d + Math.sin(w) * l); k.tube('lack', [q(0), q(0.15), q(0.2), q(0.25)], [0.033, 0.033, 0.013, 0.013], 10, c); continue; }
    k.tube('lack', [f.p(a, 0, d), f.p(a, 0.15, d), f.p(a, 0.195, d), f.p(a, 0.25, d)], [0.033, 0.033, 0.013, 0.013], 10, c); k.tube('putz', [f.p(a, 0.05, d), f.p(a, 0.11, d)], 0.0342, 10, wahl(r, ['#e9e0c8', '#c8452f', '#e0b23f'])); if (r() < 0.5) k.tube('guss', [f.p(a, 0.247, d), f.p(a, 0.258, d)], 0.0145, 8, deckel);
  }
});
const BECHER: Bau = (k, f, r) => k.requisit(() => {
  for (let i = 0; i < 3; i++) {
    const a = (r() - 0.5) * 0.7, d = (r() - 0.5) * 0.4, w = r() * 6.28, c = wahl(r, ['#d9d2c2', '#b8372c', '#d8d8d4', '#3f7a86']);
    if (r() < 0.5) k.tube('putz', [f.p(a, 0, d), f.p(a, 0.12, d)], [0.03, 0.042], 12, c);
    else k.tube(i ? 'lack' : 'putz', [f.p(a, 0.034, d), f.p(a + Math.cos(w) * 0.12, 0.034, d + Math.sin(w) * 0.12)], 0.033, 12, c);
  }
});
/** Aufgerolltes Seil oder Kabel, dazu ein loses Ende. */
const rolle = (farbe: Tint, dick = 0.016): Bau => (k, f, r) => k.requisit(() => {
  const p: P3[] = Array.from({ length: 32 }, (_, i) => { const w = i * 0.81, q = 0.2 + 0.035 * Math.sin(i * 1.7) + 0.02 * r(); return f.p(Math.cos(w) * q, dick + (i / 32) * dick * 5, Math.sin(w) * q); });
  p.push(f.p(0.34, dick, 0.12), f.p(0.5, dick, 0.02), f.p(0.62, dick, 0.1)); k.tube('cloth', p, dick, 4, farbe);
});
/** Besen und Schrubber, an die Wand gelehnt. Der Rahmen zeigt von der Wand weg. */
const BESEN: Bau = (k, f, r) => k.requisit(() => {
  for (const [a, c] of r() < 0.5 ? [[-0.12, '#c9a05a']] as const : [[-0.18, '#c9a05a'], [0.14, '#3f7a86']] as const) {
    k.tube('teak', [f.p(a, 0.12, 0.1), f.p(a + 0.05, 1.36, -0.32)], 0.013, 7, '#a88458'); k.box('teak', f, a - 0.17, a + 0.17, 0.09, 0.13, 0.07, 0.13, '#8a6a44');
    for (let i = 0; i < 7; i++) k.tube('cloth', [f.p(a - 0.15 + i * 0.05, 0.1, 0.1), f.p(a - 0.16 + i * 0.053, 0, 0.12)], 0.02, 5, c, { cap: false });
  }
});
const ZEITUNG: Bau = (k, f, r) => k.requisit(() => {
  let y = 0; const n = 3 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) { const h = 0.018 + r() * 0.02, q = new Frame(f.p((r() - 0.5) * 0.04, y, (r() - 0.5) * 0.04), [f.n[0] + (r() - 0.5) * 0.14, 0, f.n[2] + (r() - 0.5) * 0.14]); k.box('putz', q, -0.15, 0.15, 0, h, -0.2, 0.2, wahl(r, ['#cfc7b4', '#bdb5a3', '#d8d1c0'])); y += h; }
  k.box('cloth', f, -0.158, 0.158, 0, y + 0.004, -0.008, 0.008, '#8a7a5c');
});
const KOKOS: Bau = (k, f, r) => k.requisit(() => { for (const [a, y, d] of [[-0.16, 0.1, 0], [0.08, 0.1, 0.05], [-0.03, 0.1, -0.2], [-0.04, 0.26, -0.05]] as const) { const q = 0.095 + r() * 0.015, c = r() < 0.6 ? '#7d8a3a' : '#7a5a34'; k.tube('bark', [-1, -0.8, -0.35, 0.1, 0.55, 0.88, 1].map((t): P3 => f.p(a + t * q * 1.12, y, d + t * 0.02)), [0.25, 0.62, 0.95, 1, 0.84, 0.48, 0.15].map((t) => t * q), 8, c); } });
const SANDALEN: Bau = (k, f, r) => k.requisit(() => { for (let i = 0; i < 3; i++) { const c = wahl(r, TUCH), a = -0.35 + i * 0.32, w = (r() - 0.5) * 0.9; for (const s of [-0.06, 0.06]) { const q = new Frame(f.p(a + s, 0, (r() - 0.5) * 0.1), [f.n[0] + w, 0, f.n[2] - w]); k.box('cloth', q, -0.045, 0.045, 0, 0.018, -0.13, 0.13, c); k.tube('cloth', [q.p(-0.04, 0.02, 0.0), q.p(0, 0.05, 0.06), q.p(0.04, 0.02, 0.0)], 0.007, 5, '#2b2723', { cap: false }); } } });
/** Unkraut in der Fuge zwischen Wand und Boden. */
const FUGENGRUEN: Bau = (k, f, r) => { for (let i = 0; i < 3; i++) k.fundus(wahl(r, TIEF), f.p(-0.35 + i * 0.35 + (r() - 0.5) * 0.12, -0.02, -0.12 + r() * 0.1), { dreh: r() * 360, mass: 0.24 + r() * 0.3 }); };
/** Windlicht am Boden, eine Kerze brennt. */
const WINDLICHT: Bau = (k, f, r) => k.requisit(() => { for (const a of r() < 0.5 ? [0] : [-0.14, 0.16]) { const h = 0.24 + r() * 0.12; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box('teak', f, a + u * 0.075 - 0.009, a + u * 0.075 + 0.009, 0, h, v * 0.075 - 0.009, v * 0.075 + 0.009, '#5a4026'); k.box('teak', f, a - 0.09, a + 0.09, 0, 0.02, -0.09, 0.09, '#4d3620'); k.box('teak', f, a - 0.09, a + 0.09, h, h + 0.02, -0.09, 0.09, '#4d3620'); k.tube('putz', [f.p(a, 0.02, 0), f.p(a, 0.12, 0)], 0.03, 10, '#efe2c0'); k.tube('glow', [f.p(a, 0.125, 0), f.p(a, 0.15, 0), f.p(a, 0.18, 0)], [0.006, 0.013, 0.002], 7, [3.4, 1.7, 0.5]); } });
const kiste = (...ids: FundusId[]): Bau => (k, f, r) => { const id = wahl(r, ids); k.fundus(id, f.p(0, 0, 0), { dreh: grad(f) + (r() - 0.5) * 60, mass: 0.85 + r() * 0.3 }); };
const STADT: readonly Ding[] = [FUGENGRUEN, BECHER, flaschen('#c9a53f'), kiste('cardboard_box_01', 'plastic_crate_01'), ZEITUNG, FUGENGRUEN, eimer('#8f958f'), BESEN, BECHER, kiste('trashbag'), rolle('#26272a'), FUGENGRUEN, flaschen('#b8372c')];
const INSEL: readonly Ding[] = [FUGENGRUEN, KOKOS, flaschen('#c9a53f'), WINDLICHT, SANDALEN, rolle('#b79a6a', 0.02), kiste('wicker_basket_01', 'plastic_crate_02'), eimer('#3f7a86'), BESEN, FUGENGRUEN, kiste('planter_pot_clay', 'plastic_crate_01'), eimer('#b8452f'), BECHER];

/** Kabeltrommel auf ihren Bordscheiben, das Ende hängt lose herunter. */
const TROMMEL: Bau = (k, f, r) => k.requisit(() => {
  const g = r() < 0.6 ? 0.36 : 0.28, b = 0.26, kabel = wahl(r, ['#1f2124', '#b5561f', '#2c4a5e'] as const), y = g + 0.005;
  for (const s of [-1, 1]) k.tube('planks', [f.p(s * b - 0.02, y, 0), f.p(s * b + 0.02, y, 0)], g, 20, '#a88a5f');
  k.tube('dark', [f.p(-b, y, 0), f.p(b, y, 0)], g * 0.72, 18, kabel, { cap: false });
  for (let i = 0; i < 5; i++) { const a = -b + 0.05 + i * 0.105; k.tube('dark', [f.p(a, y, 0), f.p(a + 0.05, y, 0)], g * 0.755, 18, scale(kabel, 1.25), { cap: false }); }
  k.tube('dark', [f.p(0.12, y, g * 0.75), f.p(0.13, y * 0.5, g * 0.85), f.p(0.16, 0.02, g + 0.06), f.p(0.32, 0.016, g + 0.12), f.p(0.5, 0.016, g + 0.02)], 0.014, 5, kabel);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const w = i * 1.0472; k.tube('galv', [f.p(s * (b + 0.02), y + Math.sin(w) * g * 0.4, Math.cos(w) * g * 0.4), f.p(s * (b + 0.032), y + Math.sin(w) * g * 0.4, Math.cos(w) * g * 0.4)], 0.014, 6, '#8d9094'); }
});
const FEIN_ORT: readonly Ding[] = [WINDLICHT, flaschen('#d6ab56'), ZEITUNG, topf('kugel', '#cbbf9f', 0.5), kiste('Ottoman_01'), rolle('#7a1f2e', 0.02), kiste('planter_pot_clay', 'potted_plant_04'), flaschen('#e9e0c8'), topf('blatt', '#a99a7d', 0.5), BECHER];
const WERK: readonly Ding[] = [rolle('#26272a'), FUGENGRUEN, eimer('#6f6a60'), BESEN, FUGENGRUEN, rolle('#b06a2c', 0.02), flaschen('#c9a53f'), kiste('cement_bag', 'plastic_crate_01'), BECHER, eimer('#a8862e'), kiste('old_tyre'), T(['WetFloorSign_01', 0, 0, 10]), kiste('cardboard_box_01')];
const BAD: readonly Ding[] = [SANDALEN, FUGENGRUEN, eimer('#e4574c'), T(['life_jacket', 0, 0, 30, 0.8]), kiste('plastic_crate_02'), rolle('#e9e4d8', 0.02), SANDALEN, flaschen('#c9a53f'), BECHER, BESEN, eimer('#2f8f9d'), T(['rubber_duck_toy', 0, 0, 20, 1.6])];

// --- An Kanten: Stege, Kaimauern, Podeste ---------------------------------------------------------------------------------------------------
/** Poller mit umgelegtem Tau, ein loses Ende hängt über die Kante. Der Rahmen zeigt vom Wasser weg. */
const poller = (eisen: Tint, tau: Tint): Bau => (k, f, r) => k.requisit(() => {
  k.tube('guss', [f.p(0, 0, 0), f.p(0, 0.03, 0), f.p(0, 0.05, 0), f.p(0, 0.3, 0), f.p(0, 0.36, 0), f.p(0, 0.43, 0), f.p(0, 0.46, 0)], [0.19, 0.19, 0.11, 0.095, 0.17, 0.17, 0.08], 14, eisen);
  k.tube('cloth', Array.from({ length: 24 }, (_, i) => { const w = i * 0.8, q = 0.118 + 0.008 * r(); return f.p(Math.cos(w) * q, 0.09 + i * 0.007, Math.sin(w) * q); }).concat([f.p(0.2, 0.12, -0.1), f.p(0.3, 0.02, -0.26), f.p(0.33, 0.016, -0.45), f.p(0.34, -0.1, -0.62)]), 0.016, 5, tau);
});
/** Kühlbox, daneben liegt der Fang im Korb. */
const eisbox = (deckel: Tint): Bau => (k, f, r) => {
  k.requisit(() => { const b = 0.36 + r() * 0.1; k.box('lack', f, -b, b, 0.02, 0.36, -0.22, 0.22, '#e6e4dc'); k.box('lack', f, -b - 0.012, b + 0.012, 0.365, 0.43, -0.232, 0.232, deckel); k.box('lack', f, -b * 0.4, b * 0.4, 0.23, 0.26, 0.22, 0.25, scale(deckel, 0.8)); });
  if (r() < 0.6) k.fundus('wicker_basket_01', f.p(0.72, 0, 0.05), { dreh: r() * 360, mass: 1.3 });
};
/** Netz auf einem Haufen, Schwimmer dazwischen. */
const netz = (farbe: Tint, schwimmer: Tint): Bau => (k, f, r) => k.requisit(() => {
  for (let j = 0; j < 3; j++) k.tube('cloth', Array.from({ length: 22 }, (_, i) => { const w = i * 0.93 + j * 2, q = 0.06 + r() * (0.44 - j * 0.12); return f.p(Math.cos(w) * q * 1.3, 0.03 + j * 0.075 + r() * 0.05, Math.sin(w) * q); }), 0.036, 4, scale(farbe, 0.8 + r() * 0.35));
  for (let i = 0; i < 6; i++) { const w = i * 1.05 + r(), q = 0.24 + r() * 0.22, y = 0.11 + r() * 0.1; k.tube('lack', [f.p(Math.cos(w) * q * 1.2, y - 0.045, Math.sin(w) * q), f.p(Math.cos(w) * q * 1.2, y, Math.sin(w) * q), f.p(Math.cos(w) * q * 1.2, y + 0.045, Math.sin(w) * q)], [0.02, 0.05, 0.02], 8, schwimmer); }
});
/** Reusen aus Rattan, übereinander gestapelt. */
const reusen: Bau = (k, f, r) => k.requisit(() => { for (const [a, y] of [[-0.42, 0], [0.42, 0], [0.02, 0.33]] as const) if (y === 0 || r() < 0.7) { const q = f.p(a, y, (r() - 0.5) * 0.12); k.block('weave', ...q, 0.72, 0.32, 0.5, '#b8925a', grad(f) + (r() - 0.5) * 16); } });
const KISTENSTAPEL: Bau = (k, f, r) => { const n = 2 + Math.floor(r() * 2.5); for (let i = 0; i < n; i++) k.fundus(i % 2 ? 'plastic_crate_01' : 'plastic_crate_02', f.p((r() - 0.5) * 0.05, i * 0.31, 0), { dreh: grad(f) + (r() - 0.5) * 14, mass: 1.2 }); if (r() < 0.6) k.fundus('plastic_crate_02', f.p(0.68, 0, 0.1), { dreh: r() * 90, mass: 1.15 }); };
const HAFEN = (tau: Tint, a: Tint, b: Tint): Plan['kante'] => ({
  klein: [poller('#2f3b40', tau), KISTENSTAPEL, eisbox(a), poller('#2f3b40', tau), netz('#3f8a86', '#e07a2e'), reusen, poller('#4a3a30', tau), T(['wine_barrel_01', 0, 0, 0, 0.95]), eisbox(b), T(['wicker_basket_01', -0.25, 0, 0, 2], ['wicker_basket_01', 0.4, 0.05, 60, 1.6])],
  kram: [rolle(tau, 0.02), WINDLICHT, KOKOS, SANDALEN, eimer('#3f7a86'), rolle('#3a5f6a', 0.02), T(['life_jacket', 0, 0, 30, 0.9]), WINDLICHT, flaschen('#c9a53f'), eimer('#b8452f'), kiste('wicker_basket_01', 'plastic_crate_01')],
});

/** Je Karte: große Stücke (Radius 2,5 m), Gruppen (1,25 m), Einzelstücke (0,7 m), Kleinkram an Wänden (0,4 m), höchstens so viele von jeder Klasse. */
interface Plan { readonly gross: readonly Ding[]; readonly mittel: readonly Ding[]; readonly klein: readonly Ding[]; readonly kram?: readonly Ding[]; readonly max: readonly [number, number, number, number?]; readonly kante?: { readonly klein: readonly Ding[]; readonly kram: readonly Ding[] } }
const tropen = (o: { stein: Tint; holz: Tint; a: Tint; b: Tint }): Plan => ({
  gross: [T(['wooden_picnic_table', 0, 0, 0, 0.95], ['potted_plant_01', 1.9, -0.8, 20, 1.2], ['fels_rock05', -1.8, -0.9, 40, 0.35])],
  mittel: [trog('teak', o.holz), sonne(TUCH, o.a, o.b), BEET, bistro('plastic_monobloc_chair_01', o.a, o.b), trog('paras', o.stein, 0.95), karren(o.a, o.b, o.holz), T(['wooden_crate_01', -0.55, -0.2, 6, 1.4], ['wicker_basket_01', -0.55, -0.15, 20, 1.6, 0.43], ['wicker_basket_01', 0.35, 0, 70, 2], ['plastic_crate_02', 0.9, 0.2, 80, 1.2]), BEET, T(['painted_wooden_bench', 0, -0.2, 0, 1.2], ['potted_plant_02', 0.95, -0.1, 40, 1.1])],
  klein: [topf('blatt', o.stein), T(['potted_plant_01', 0, 0, 30, 1.1]), topf('baum', scale(o.stein, 0.85)), T(['potted_plant_02', -0.2, 0, 10, 1.1], ['planter_pot_clay', 0.35, 0.2, 0, 1.4]), T(['wine_barrel_01', 0, 0, 0, 0.95]), T(['plastic_crate_02', 0, 0, 12, 1.2], ['plastic_crate_01', 0, 0.02, 50, 1.2, 0.31]), topf('blatt', '#8c4f34', 0.7), T(['wicker_basket_01', 0, 0, 0, 2.2]), EINZELTONNE],
  kram: INSEL, kante: HAFEN('#b79a6a', o.a, '#b8452f'),
  max: [8, 105, 170],
});
const PLAN: Readonly<Record<string, Plan>> = {
  arroyo: {
    gross: [AUTO, T(['wooden_picnic_table', 0, 0, 0, 0.95], ['potted_plant_01', 1.9, -0.8, 20, 1.2]), AUTO],
    mittel: [trog('putz', '#b8694a', 1), MUELL, bistro('plastic_monobloc_chair_01', '#c9502f', '#f2ead8'), KISTEN, trog('paras', '#c9bda4', 1.05), T(['utility_box_02', -0.5, -0.4, 0], ['utility_box_02', 0.55, -0.4, 0, 0.9]), karren('#2f8f94', '#f2ead8', '#7a5a3c'), T(['painted_wooden_bench', 0, -0.2, 0, 1.35], ['potted_plant_04', 0.95, -0.2, 0, 2.4]), T(['concrete_road_barrier_02', 0, 0, 3], ['trashbag', 0.75, 0.55, 40]), trog('teak', '#6f5138', 1.05)],
    klein: [topf('blatt', '#b8694a', 1.05), topf('baum', '#b8694a', 1.1), EINZELTONNE, T(['potted_plant_01', 0, 0, 30, 1.2]), REIFEN, topf('baum', '#c9bda4', 0.95), T(['fire_hydrant', 0, 0, 0, 0.9]), T(['trashbag', -0.2, 0, 0], ['cardboard_box_01', 0.35, 0.15, 40, 1.1]), topf('blatt', '#2b6264', 0.9), T(['plastic_crate_02', 0, 0, 12, 1.2], ['plastic_crate_01', 0, 0.02, 50, 1.2, 0.31]), FASS],
    max: [10, 105, 170],
  },
  northside: {
    gross: [sonne(TUCH, '#f2c14e', '#f4efe2')],
    mittel: [sonne(TUCH, '#e4574c', '#f4efe2')],
    klein: [topf('blatt', '#d8cfbf', 0.75), T(['plastic_monobloc_chair_01', 0, 0, 0, 1]), T(['potted_plant_02', 0, 0, 0, 1.1]), T(['plastic_crate_02', 0, 0, 12, 1.1], ['life_jacket', 0, 0.02, 20, 0.7, 0.28]), EINZELTONNE],
    kram: BAD, kante: { klein: [T(['plastic_monobloc_chair_01', 0, 0, 0, 1])], kram: BAD },
    max: [4, 105, 170],
  },
  galleria: {
    gross: [T(['CoffeeCart_01', 0, -0.4, 0, 1.15], ['round_wooden_table_01', 1.6, 0.6, 0, 0.7], ['standing_chalkboard_01', -1.7, 0.6, 15])],
    mittel: [trog('teak', '#7a4a2b', 1.05), bistro('modern_arm_chair_01', null), T(['sofa_02', 0, -0.35, 0, 1], ['modern_coffee_table_01', 0, 0.6, 90, 0.85]), trog('marmorWand', '#d9cfbd', 1), karren('#c8402f', '#f1e7d2', '#6d452b'), T(['painted_wooden_bench', 0, 0, 0, 1.35], ['potted_plant_04', 0.95, 0, 0, 2.4])],
    klein: [topf('blatt', '#cfc6b4', 1.02), topf('baum', '#b9ac96', 1.1), T(['Ottoman_01', 0, 0, 0, 0.9]), T(['potted_plant_01', 0, 0, 30, 1.2]), T(['standing_chalkboard_01', 0, 0, 0, 0.9]), EINZELTONNE, topf('kugel', '#8f8472', 0.8)],
    kram: FEIN_ORT,
    max: [4, 105, 170],
  },
  kronenturm: {
    gross: [T(['sofa_03', 0, -1.3, 0, 1], ['modern_coffee_table_01', 0, 0, 90, 1.2], ['mid_century_lounge_chair', -1.6, 0.6, 130, 0.95], ['mid_century_lounge_chair', 1.6, 0.6, -130, 0.95])],
    mittel: [trog('marmorWand', '#cbbf9f', 1.05), trog('teak', '#8a6544', 1.05), absperrung('#d6ab56', '#7a1f2e'), trog('lack', '#2c2a35', 1), bistro('modern_arm_chair_01', null), trog('lack', '#23303a', 1.05)],
    klein: [topf('baum', '#d8cbb0', 1.12), topf('kugel', '#d8cbb0', 1), sockel('marble_bust_01', 1.35, '#cfc4ad'), topf('blatt', '#2f2c38', 1.05), topf('baum', '#2f2c38', 1.1), topf('kugel', '#cbbf9f', 1.05), sockel('brass_vase_01', 1.1, '#3a3540'), topf('blatt', '#cbbf9f', 1.05), sockel('horse_statue_01', 2.6, '#cfc4ad')],
    kram: FEIN_ORT,
    max: [8, 105, 170],
  },
  oper: {
    gross: [T(['gothic_statue', 0, -0.4, 0, 1.2])],
    mittel: [absperrung('#cfa04c', '#8e1f27'), T(['GreenChair_01', -0.6, -0.1, 25, 1.05], ['GreenChair_01', 0.6, -0.1, -25, 1.05], ['side_table_01', 0, -0.35, 0, 0.95]), trog('marmorWand', '#d3c6ac', 1), T(['ClassicConsole_01', 0, -0.4, 0, 1.1], ['antique_ceramic_vase_01', -0.45, -0.4, 0, 1.3, 0.97], ['brass_candleholders', 0.3, -0.4, 0, 0.6, 0.97]), bistro('GreenChair_01', null), T(['Sofa_01', 0, -0.3, 0, 1.05], ['Ottoman_01', 0, 0.6, 0, 0.75]), trog('marmorWand', '#b7a88c', 1)],
    klein: [topf('baum', '#c4b594', 1.12), topf('kugel', '#cdbf9f', 1.05), sockel('marble_bust_01', 1.35, '#d3c6ac'), topf('kugel', '#a99a7d', 1.1), topf('baum', '#cdbf9f', 1.12), sockel('antique_ceramic_vase_01', 1.5, '#8f3a35'), T(['GreenChair_01', 0, 0, 0, 1.05]), T(['vintage_grandfather_clock_01', 0, 0, 0, 1]), topf('blatt', '#a99a7d', 0.85)],
    kram: FEIN_ORT,
    max: [4, 105, 170],
  },
  westside: {
    gross: [AUTO],
    mittel: [MUELL, T(['tool_cart', -0.35, -0.3, 4], ['barrel_03', 0.75, -0.3, 0], ['WetFloorSign_01', 0.5, 0.6, 20]), KISTEN, T(['utility_box_02', -0.5, -0.4, 0], ['utility_box_02', 0.55, -0.4, 0, 0.9], ['propane_tank', 0.95, 0.2, 0, 1.2]), T(['concrete_road_barrier_02', 0, 0, 3], ['plastic_crate_02', 0.75, 0.55, 40]), T(['sofa_02', 0, -0.3, 0, 1, 0, '#8a7462'], ['boombox', 0.1, 0.65, 20, 1], ['trashbag', -0.95, 0.4, 0, 0.8])],
    klein: [REIFEN, FASS, T(['fire_hydrant', 0, 0, 0, 0.9]), EINZELTONNE, T(['trashbag', -0.2, 0, 0], ['trashbag', 0.3, 0.15, 90, 0.9]), T(['cardboard_box_01', 0, 0, 0, 1.3], ['cardboard_box_01', 0.05, 0.03, 50, 1, 0.42]), T(['hand_truck', 0, 0, 20])],
    max: [12, 105, 170],
  },
  stahlwerk: {
    gross: [T(['old_military_compressor', -1.1, -0.2, 90, 1.15], ['steel_frame_shelves_03', 1, -1.2, 0, 0.95])],
    mittel: [TROMMEL, T(['drill_press_01', -0.7, -0.4, 0, 1.25], ['old_drill_press', 0.35, -0.4, 8, 1.2], ['metal_tool_chest', 1, 0.1, 0]), T(['industrial_storage_cart', 0, 0, 90, 1.05], ['cement_bag', 0.1, 0.1, 12, 1, 0.6]), T(['steel_frame_shelves_03', 0, -0.4, 0, 0.95], ['propane_tank', 0.8, 0.45, 0, 1.4]), FASS, T(['portable_generator', -0.5, 0, 15, 1.2], ['tool_cart', 0.65, -0.2, 84, 0.95]), KISTEN, T(['barrel_stove', -0.4, 0, 0, 1.1], ['hand_truck', 0.6, -0.1, 200], ['cement_bag', 0.4, 0.7, 60])],
    klein: [TROMMEL, T(['barrel_03', 0, 0, 0]), T(['Barrel_01', -0.2, 0, 30], ['old_tyre', 0.35, 0.25, 0, 0.9, 0.01]), T(['propane_tank', -0.2, 0, 0, 1.6], ['propane_tank', 0.25, 0.1, 40, 1.6]), T(['hand_truck', 0, 0, 190]), T(['metal_tool_chest', 0, 0, 0, 1.05]), T(['korean_fire_extinguisher_01', 0, 0, 0, 1.1]), T(['cement_bag', 0, 0, 10], ['cement_bag', 0.02, 0.03, 30, 1, 0.18], ['cement_bag', -0.03, 0, -14, 1, 0.36])],
    kram: WERK, kante: { klein: [T(['barrel_03', 0, 0, 0]), T(['propane_tank', -0.2, 0, 0, 1.6], ['propane_tank', 0.25, 0.1, 40, 1.6]), T(['metal_tool_chest', 0, 0, 0, 1.05]), T(['Barrel_01', -0.2, 0, 30], ['old_tyre', 0.35, 0.1, 0, 0.9, 0.01]), T(['cement_bag', 0, 0, 10], ['cement_bag', 0.02, 0.03, 30, 1, 0.18], ['cement_bag', -0.03, 0, -14, 1, 0.36])], kram: WERK },
    max: [6, 105, 170],
  },
  regenbogen: {
    gross: [T(['sofa_03', 0, -1, 0, 1, 0, '#e08fb4'], ['modern_coffee_table_01', 0, 0.3, 90, 1.1])],
    mittel: [trog('lack', '#2b6f86', 1), koffer, trog('teak', '#6b4a78', 1), boxen('#e0559c'), karren('#e0559c', '#f6efe0', '#4b3f7a'), T(['flood_lights', 0, 0, 0, 0.42]), koffer, trog('lack', '#3d2f6b', 1, '#e8f4ff'), boxen('#3fb8c9'), T(['mid_century_lounge_chair', -0.55, 0, 20, 0.95], ['mid_century_lounge_chair', 0.6, 0, -20, 0.95])],
    klein: [topf('baum', '#5a3f8f', 1.1), topf('kugel', '#a3456f', 1), topf('blatt', '#2b6f86', 1.05), T(['Ottoman_01', 0, 0, 0, 0.9, 0, '#7ccfe0']), topf('baum', '#2b6f86', 1.12), T(['boombox', 0, 0, 0, 1.3]), T(['potted_plant_01', 0, 0, 0, 1.2]), topf('baum', '#a3456f', 0.85)],
    max: [4, 105, 170],
  },
  canggu: tropen({ stein: '#b4aa98', holz: '#8a6a49', a: '#e2744f', b: '#f3ead6' }),
  kohPhangan: tropen({ stein: '#c2b29a', holz: '#7f5f40', a: '#2f8f9d', b: '#f3ead6' }),
  ubud: { ...tropen({ stein: '#8d897c', holz: '#77593b', a: '#d8a53a', b: '#f0e4c4' }), max: [4, 105, 170] },
  sriThanu: tropen({ stein: '#b9aa8f', holz: '#8d6c47', a: '#c96f4a', b: '#efe3cb' }),
  // Altstadt statt Strand: keine Sonnenliegen
  laternenbucht: ((p: Plan): Plan => ({ ...p, mittel: p.mittel.filter((_, i) => i !== 1) }))(tropen({ stein: '#a89a80', holz: '#6d4a30', a: '#c8442e', b: '#f0dcae' })),
  uluwatu: tropen({ stein: '#d6cbb4', holz: '#97805f', a: '#f0ead8', b: '#d9b87a' }),
};

/** Setzt die Einrichtung einer Karte. Ein Beet entsteht nur, wo Gras, Sand oder Erde liegt. */
export function einrichten(k: Kit, karte: string): void {
  const p = PLAN[karte], orte = DING_ORTE[karte];
  if (!einrichtung.an || !p || !orte) return;
  // Von Hand gesetzt: Marktkarren im Sand neben der Strandbahn, bei den Leuten mit den Brettern
  if (karte === 'uluwatu') karren('#efe3c6', '#d99a4a', '#7a5836')(k, new Frame([60.9, 0.005, 159.7], [0.3, 0, -0.95]), rng(41), 0);
  // Die beiden Stege nach Westen: Ränder neben der Fahrspur z = 42
  if (karte === 'kohPhangan') for (const [i, [x, z, ding]] of ([
    [43.2, 36.6, poller('#2f3b40', '#c9b78e')], [40.9, 36.8, KISTENSTAPEL], [38.9, 36.7, netz('#3f8a86', '#e07a2e')], [36.7, 36.6, poller('#2f3b40', '#c9b78e')], [29.3, 36.6, poller('#2f3b40', '#c9b78e')], [27, 36.8, eisbox('#2f6f9d')], [24.6, 36.8, reusen], [22.7, 36.6, poller('#2f3b40', '#c9b78e')],
    [43.2, 49.4, poller('#2f3b40', '#c9b78e')], [41, 49.2, reusen], [39, 49.2, eisbox('#b8452f')], [36.7, 49.4, poller('#2f3b40', '#c9b78e')], [28.6, 49.3, KISTENSTAPEL], [25.4, 49.3, netz('#3a6f9a', '#e8b23c')],
  ] as const).entries()) ding(k, new Frame([x, 0, z], [0, 0, z < 42 ? 1 : -1]), rng(700 + i), 0);
  const n = [0, 0, 0, 0, 0, 0];
  for (const [i, o] of orte.entries()) {
    const [x, y, z, yaw, klasse, wo, weich] = o as [number, number, number, number, number, number, number];
    // An Kanten zählt eine eigene Reihe, damit sich Tau, Netz und Kisten abwechseln
    const art = wo === 2 ? klasse + 2 : klasse;
    if (n[art]! >= (p.max[art] ?? 240)) continue;
    let liste = [p.gross, p.mittel, p.klein, p.kram ?? STADT, p.kante?.klein ?? [], p.kante?.kram ?? []][art]!;
    if (!weich) liste = liste.filter((d) => d !== BEET);
    if (!liste.length) continue;
    const r = rng(i * 131 + 17), ding = liste[(n[art]! + (r() < 0.25 ? 1 : 0)) % liste.length]!, f = new Frame([x, y, z], [Math.sin(yaw), 0, Math.cos(yaw)]), g = grad(f), s = r() < 0.5 ? -1 : 1;
    n[art]!++;
    if (typeof ding === 'function') { ding(k, f, r, i + 1); continue; }
    let steht = true;
    for (const [id, a, d, dreh = 0, mass = 1, h = 0, farbe] of ding) {
      if (h > 0 && !steht) continue;
      const da = k.fundus(id, f.p(s * a, h, d), { dreh: g + s * dreh + (h ? 0 : (r() - 0.5) * 9), mass, ...(farbe ? { farbe } : {}) });
      if (h === 0) steht = da;
    }
  }
}
