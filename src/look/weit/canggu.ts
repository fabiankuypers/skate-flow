/** src/look/weit/canggu.ts: Bambustürme, Riesendrachen, Villen über den Reisfeldern, Stromleitung mit Kabelgewirr, Rollerstau, zwei brechende Wellen. */
import type { BuiltLevel } from '../../levels/types';
import { rollerfahrer } from './leben';
import { EAST, Frame, NORTH, SOUTH, WEST, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { FLOSS, WELLE } from '../../levels/weit/canggu';
import { bale, cableRun, islandPole, lampion, lightChain, pennants, scooter, surfboard, thatchHip } from '../ortBau';
import { brettstapel, grasfranse, jukung, surfer, topf } from '../ortBauBali';
import { dunst } from '../wasser';
import { boulder } from '../tropenFlora';
import { at } from '../tropenBau';
import { dachbild, dachflecken, dachhaus, flaeche, leinenSchmuck, schleudern, seilbock, schaumsaum, wattfilm, wellenband, wellentunnel, type Schnitt, type Dachhaus, type Rechteck } from './bau';

/** Die beiden Wellen: Rücken, umgebogene Enden, Wellentunnel in der Mitte und dahinter das Floß mit dem Blasloch. */
function welle(k: Kit): void {
  const W = WELLE, M = { fuss: -1, y: W.y, r: 6, deck: 5, meer: -1.55 } as const, mz = W.kamm - W.r, grad = Math.PI / 180;
  // Zur Lücke hin werden die Rücken schmal, damit das Floß frei liegt.
  const mitte = (d: number): number => { const t = Math.min(1, d / 26); return 8 + 16 * t * t * (3 - 2 * t); };
  const gerade = (x0: number, x1: number, rand: number): Schnitt[] => { const n = Math.round(Math.abs(x1 - x0) / 2.4); return Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n, d = Math.abs(x - rand); return { x, z: W.kamm, ox: 0, oz: 1, a: 1, tief: mitte(d) }; }); };
  const kurve = (x: number, von: number, bis: number): Schnitt[] => { const n = Math.round(Math.abs(bis - von) / 5); return Array.from({ length: n + 1 }, (_, i) => { const w = (von + ((bis - von) * i) / n) * grad; return { x: x + W.r * Math.cos(w), z: mz + W.r * Math.sin(w), ox: Math.cos(w), oz: Math.sin(w), a: 1, tief: 24 }; }); };
  /** Auslauf: Die Welle wird flacher, dreht nach außen ab und verschwindet im Meer. */
  const auslauf = (s: Schnitt, dreh: number, lang: number): Schnitt[] => { const n = 16, out: Schnitt[] = [s]; let x = s.x, z = s.z, w = Math.atan2(s.oz, s.ox); const vor = Math.sign(dreh); for (let i = 1; i <= n; i++) { w += dreh / n; const t = i / n; x += vor * Math.sin(w) * (lang / n) * -1; z += vor * Math.cos(w) * (lang / n); out.push({ x, z, ox: Math.cos(w), oz: Math.sin(w), a: (1 - t) ** 1.25 * 0.999, tief: 24 - 10 * t }); } return out; };
  const ost = [...kurve(W.ost, W.ostGrad, 90), ...gerade(W.ost, W.mitteO, W.mitteO).slice(1)], westEnde: Schnitt = { x: W.west - W.r, z: W.westZ, ox: -1, oz: 0, a: 1, tief: 24 };
  const west = [...gerade(W.mitteW, W.west, W.mitteW), ...kurve(W.west, 90, 180).slice(1), ...Array.from({ length: 7 }, (_, i): Schnitt => ({ ...westEnde, z: mz + ((W.westZ - mz) * (i + 1)) / 7 }))];
  wellenband(k, ost, M, true); wellenband(k, west, M, true);
  wellenband(k, auslauf(ost[0]!, -0.9, 22), M); wellenband(k, auslauf(westEnde, 0.9, 30), M);
  const mx = (W.mitteW + W.mitteO) / 2;
  wellentunnel(k, mx, 5, W.kamm, M, 8, 5);
  // Schaum vor dem ganzen Fuß, in der Lücke geschlossenes Wasser bis zum Floß
  const fuss = (x: number, z: number): number => (x > W.ost ? W.r - 6 - Math.hypot(x - W.ost, z - mz) : x < W.west ? (z > mz ? W.r - 6 - Math.hypot(x - W.west, z - mz) : x - (W.west - 6)) : W.fuss - z);
  schaumsaum(k, [-37.2, 111, 211.2, 136.7], -0.985, fuss, 3.4, 3);
  k.quad('woge', [[W.mitteW - 0.4, -0.984, FLOSS.z0], [W.mitteO + 0.4, -0.984, FLOSS.z0], [W.mitteO + 0.4, -0.984, W.fuss], [W.mitteW - 0.4, -0.984, W.fuss]], '#ffffff', [0, 0], { shadow: false });
  // Gischtfahnen über den Kämmen und um die Kurven
  for (let x = W.west; x < W.ost; x += 9) if (Math.abs(x - mx) > 10) dunst(k, x, 6.6, W.kamm + 3, 17, 4.6, 0.5);
  for (const s of [...ost.slice(0, 24), ...west.slice(-26)].filter((_, i) => i % 5 === 0)) dunst(k, s.x + s.ox * 3, 6.4, s.z + s.oz * 3, 13, 4.4, 0.45);
  floss(k);
}

/** Bambusfloß hinter der Welle: Treffpunkt der Surfer, in der Mitte bläst das Blasloch. */
function floss(k: Kit): void {
  const { x0, z0, x1, z1 } = FLOSS, y = -1, mx = (x0 + x1) / 2, r = rng(91), C: Tint[] = ['#c9502f', '#e2b33a', '#2f8f94', '#efe6d2', '#8a3a5a'];
  for (let i = 0; i < 40; i++) { const x = x0 + 0.25 + (i * (x1 - x0 - 0.5)) / 39; k.tube('bambooPole', [[x, y - 0.22, z0 - 0.3 - r() * 0.4], [x, y - 0.22, z1 + 0.3 + r() * 0.5]], 0.25, 8, i % 5 ? '#d2aa62' : '#b88b45'); }
  // Bastmatten als Wegweiser zum Blasloch
  for (const [q, c] of [[7.4, '#2f8f94'], [6.7, '#efe6d2'], [6, '#c9502f'], [5.3, '#efe6d2']] as const) k.poly('weave', Array.from({ length: 28 }, (_, i): P3 => [mx + Math.cos((-i * Math.PI * 2) / 28) * q, y + 0.05 + (7.4 - q) * 0.012, 165.4 + Math.sin((-i * Math.PI * 2) / 28) * q]), Array.from({ length: 28 }, (_, i) => [Math.cos(i / 4.456) * q, Math.sin(i / 4.456) * q] as const), c, { normal: [0, 1, 0], shadow: false });
  for (const [x, z] of [[x0, z0], [x0, (z0 + z1) / 2], [x0, z1], [mx, z1], [x1, z1], [x1, (z0 + z1) / 2], [x1, z0]] as const) { k.tube('bambooPole', [[x, y - 0.8, z], [x, y + 3.6, z]], 0.13, 8, '#cfa45c'); lampion(k, [x, y + 3.9, z], 0.34, '#ffcf80', 1); k.tube('weave', [[x, y + 0.55, z], [x, y + 0.95, z]], 0.2, 8, '#c98f4a'); }
  const oben = y + 3.4, E: P3[] = [[x1, oben, z0], [x1, oben, (z0 + z1) / 2], [x1, oben, z1], [mx, oben, z1], [x0, oben, z1], [x0, oben, (z0 + z1) / 2], [x0, oben, z0]];
  for (let i = 0; i + 1 < E.length; i++) { pennants(k, E[i]!, E[i + 1]!, 0.6, ['#d9382e', '#f6f1e6', '#e2b33a', '#2f8f94']); for (const h of [0.8, 1.3]) k.wire([E[i]![0], y + h, E[i]![2]], [E[i + 1]![0], y + h, E[i + 1]![2]], 0.18, 0.035, '#e8dcc0'); }
  bale(k, at(x0 + 2.6, y, z1 - 2.6, 135), 3.4, 2.8, '#c9502f'); bale(k, at(x1 - 2.6, y, z1 - 2.6, 225), 3.4, 2.8, '#2f8f94');
  brettstapel(k, x0 + 1.3, y, z0 + 5, 90, 6, 4);
  for (let i = 0; i < 6; i++) surfboard(k, [x1 - 0.5, y + 1.15, z0 + 1.6 + i * 0.8], 2.2, C[i % 5]!, [0.16, 0.98, 0], [-1, 0.16, 0]);
  for (let i = 0; i < 12; i++) { const a = i * 1.7, x = i % 2 ? x0 - 0.5 : x1 + 0.5, z = z0 + 0.8 + (i * (z1 - z0 - 1.6)) / 11; k.tube('paint', [[x, y - 0.5, z - 0.4], [x, y - 0.35, z - 0.3], [x, y - 0.3, z], [x, y - 0.35, z + 0.3], [x, y - 0.5, z + 0.4]], [0.05, 0.3, 0.36, 0.3, 0.05], 10, C[Math.floor(a) % 5]!); }
  jukung(k, at(x0 - 4.2, -1.45, z0 + 8, 12), '#2f8f94', '#e2b33a', 3, 7, ['#d9382e', '#f6f1e6']); jukung(k, at(x1 + 4.4, -1.45, z0 + 10, -14), '#c9502f', '#efe6d2', 5, 7, ['#e2b33a', '#2f8f94']);
}

/** Bambusturm unter einem Deck: Stangengerüst mit Kreuzen, geflochtene Wände, Grasdachkränze in jedem Stock. */
function bambusturm(k: Kit, r: Rechteck & { readonly y: number }, seed: number): void {
  const q = rng(seed), st = 4.6, n = Math.max(2, Math.round(r.y / st));
  for (const c of ['north', 'south', 'east', 'west'] as const) {
    const f = wallFrame(c, r.x0 - 0.3, r.z0 - 0.3, r.x1 + 0.3, r.z1 + 0.3, -0.5), w = (c === 'north' || c === 'south' ? r.x1 - r.x0 : r.z1 - r.z0) + 0.6, H = r.y + 0.4, m = Math.round(w / 4.2);
    k.quad('bamboo', [f.p(0, 0, 0), f.p(w, 0, 0), f.p(w, H, 0), f.p(0, H, 0)], '#d8b47c');
    for (let i = 0; i <= m; i++) k.tube('bambooPole', [f.p((i * w) / m, 0, 0.18), f.p((i * w) / m, H, 0.18)], 0.15, 8, '#cfa45c');
    for (let l = 0; l < n; l++) {
      const y0 = (l * H) / n, y1 = ((l + 1) * H) / n;
      for (let i = 0; i < m; i++) {
        const a = (i * w) / m, b = ((i + 1) * w) / m;
        if ((i + l) % 2 === 0) for (const [u, v] of [[a, b], [b, a]] as const) k.tube('bambooPole', [f.p(u, y0, 0.24), f.p(v, y1, 0.24)], 0.07, 6, '#e0bd78');
        else if (l > 0 && q() < 0.75) { k.box('dark', f, a + 0.7, b - 0.7, y0 + 0.9, y1 - 1, 0.02, 0.05, '#3a2a1c', 'b'); k.box('glow', f, a + 0.9, b - 0.9, y0 + 1, y1 - 1.3, 0.05, 0.07, [1.0, 0.62, 0.28], 'bltru'); k.box('teak', f, a + 0.6, b - 0.6, y0 + 0.7, y0 + 0.9, 0.02, 0.5, '#8a5f3c', 'b'); }
      }
      if (l > 0) { k.tube('bambooPole', [f.p(-0.3, y0, 0.3), f.p(w + 0.3, y0, 0.3)], 0.12, 7, '#b98a48'); grasfranse(k, f, -0.4, w + 0.4, y0 + 0.2, 1.3, 0.8); }
    }
    grasfranse(k, f, -0.2, w + 0.2, H - 0.06, 0.8, 0.5);
    lightChain(k, f.p(0.3, H - 1.1, 1.1), f.p(w - 0.3, H - 1.1, 1.1), 0.7, { gap: 0.9, every: 6, power: 0.5, halo: 0.3 });
  }
}

/** Drachen: Körper aus zwei Flügelbögen, langer Schweif. Mitte, Größe, Farben. */
function drachen(k: Kit, x: number, y: number, z: number, s: number, yaw: number, c: readonly [Tint, Tint, Tint], schweif: number): void {
  const f = at(x, y, z, yaw), P = (a: number, h: number, d: number): P3 => f.p(a * s, h * s, d * s);
  const n = 9;
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
    const q = (t: number): [P3, P3] => { const a = e * t * 1.55, o = 0.42 + 0.34 * Math.sin(t * 2.6) - t * t * 0.42, u = -0.4 + 0.1 * Math.sin(t * 6.3) + t * t * 0.62; return [P(a, o, t * t * 0.35), P(a, u, t * t * 0.45 + 0.06)]; };
    const [a0, b0] = q(i / n), [a1, b1] = q((i + 1) / n);
    k.quad('cloth', [b0, b1, a1, a0], c[i % 3 === 1 ? 1 : i >= n - 2 ? 2 : 0]!, [i, 0]);
    k.tube('bambooPole', [a0, b0], 0.03 * s ** 0.5, 5, '#8a6442', { cap: false });
  }
  k.poly('cloth', [P(-0.2, 0.3, -0.05), P(0.2, 0.3, -0.05), P(0.12, 0.95, -0.1), P(0, 1.15, -0.1), P(-0.12, 0.95, -0.1)], [[0, 0], [1, 0], [1, 1], [0.5, 1.4], [0, 1]], c[2]);
  for (const e of [-1, 1]) k.tube('paint', [P(e * 0.07, 0.86, -0.13), P(e * 0.07, 0.86, -0.19)], 0.055 * s, 9, '#f6f1e6');
  k.poly('cloth', [P(0, -0.35, 0.05), P(0.5, -1.25, 0.2), P(0, -0.95, 0.12), P(-0.5, -1.25, 0.2)], [[0, 1], [1, 0], [0.5, 0.3], [0, 0]], c[0]);
  // Schweif: wehendes Band
  const m = Math.round(schweif / 1.6), S = (i: number, b: number): P3 => { const t = i / m; return [f.p(0, 0, 0)[0] + f.n[0] * (s * 0.3 + t * schweif) + f.u[0] * (Math.sin(t * 11) * 1.8 * t + b), y - s * 0.7 + Math.sin(t * 9 + 1) * 2.4 * t - t * schweif * 0.12, f.p(0, 0, 0)[2] + f.n[2] * (s * 0.3 + t * schweif) + f.u[2] * (Math.sin(t * 11) * 1.8 * t + b)]; };
  for (let i = 0; i < m; i++) { const w = 0.09 * s * (1 - (i / m) * 0.7), v = 0.09 * s * (1 - ((i + 1) / m) * 0.7); k.quad('cloth', [S(i, -w), S(i + 1, -v), S(i + 1, v), S(i, w)], c[Math.floor(i / 2) % 3]!, [i, 0]); }
}

const VILLEN: readonly (readonly [string, Dachhaus])[] = [
  ['C-VILLA1', { tint: '#efe6d6', seed: 31, front: 'swo', trim: '#6f5238', awn: '#c9502f' }], ['C-VILLA2', { tint: '#e3cdb0', seed: 32, front: 'swo', trim: '#2f7f8a' }], ['C-VILLA3', { tint: '#c9d3c0', seed: 33, front: 'swo', trim: '#8a5f3c', awn: '#e2b33a' }], ['C-VILLA4', { tint: '#efe6d6', seed: 34, front: 'swo', trim: '#3a4a4c' }], ['C-VILLAW', { tint: '#e0b49a', seed: 35, front: 'osn', trim: '#2f7f8a', awn: '#efe0c4' }],
];

export function dressCangguWeit(k: Kit, built: BuiltLevel): void {
  for (const [i, id] of ['C-TURM', 'C-TURMSUED', 'C-TURMMEER', 'C-TURMNORD'].entries()) { const f = flaeche(built, id); bambusturm(k, f, 50 + i); for (const [x, z] of [[f.x0 + 1.6, f.z1 - 1.6], [f.x1 - 1.6, f.z1 - 1.6]] as const) topf(k, x, f.y, z, 0.42, i + Math.round(x), 'banane'); }
  // Grasdach und Tor auf dem hohen Turm, hinter der Rampe
  thatchHip(k, at(227, 26, 39.6, 270), -3.6, 3.6, -1.4, 3.6, 4.4, 3.4, 1.2);
  for (const z of [36.4, 42.8]) for (const x of [223.4, 227.4]) k.tube('bambooPole', [[x, 26, z], [x, 30.6, z]], 0.13, 8, '#cfa45c');
  for (const [id, s] of VILLEN) {
    const f = flaeche(built, id);
    dachhaus(k, f, { ...s, fern: 'facA', stock: 3.9, breite: 5 });
    dachflecken(k, f, s.seed, ['#c9bda4', '#8f8474', '#a8937a']);
    for (const c of [SOUTH, id === 'C-VILLAW' ? EAST : SOUTH]) { const w = c === SOUTH ? f.x1 - f.x0 : f.z1 - f.z0; grasfranse(k, new Frame(c === SOUTH ? [f.x0, f.y - 0.1, f.z1 + 0.3] : [f.x1 + 0.3, f.y - 0.1, f.z1], c), 0, w, -0.1, 0.9, 0.6); }
    for (const [x, z] of [[f.x0 + 1.5, f.z1 - 1.5], [f.x1 - 1.5, f.z1 - 1.5]] as const) topf(k, x, f.y, z, 0.4, Math.round(x) + s.seed, 'bluete');
  }
  const B = (id: string, ...a: [Parameters<typeof dachbild>[2], Parameters<typeof dachbild>[3], number, number, number, number]): void => dachbild(k, flaeche(built, id), ...a);
  B('C-VILLA1', 'wellen', ['#2f7f8a', '#efe6d2', '#e2b33a'], 2, -35, 35, -14); B('C-VILLA2', 'sonne', ['#e2b33a', '#c9502f', '#efe0c4'], 51, -35, 80, -14); B('C-VILLA3', 'feld', ['#3f8f8a', '#f0e8d4', '#c9502f'], 98, -35, 126, -14); B('C-VILLA4', 'teppich', ['#8a3a3a', '#e2b33a', '#2f7f8a'], 145, -35, 180, -14); B('C-VILLAW', 'wellen', ['#c9502f', '#efe0c4', '#2f7f8a'], -35, -34, -14, 42);
  B('C-TURM', 'sonne', ['#c9502f', '#e2b33a', '#efe0c4'], 199, 13, 221, 41); B('C-TURMSUED', 'teppich', ['#2f7f8a', '#efe0c4', '#c9502f'], 199, 58, 221, 85); B('C-TURMMEER', 'wellen', ['#2f7f8a', '#efe0c4', '#e2b33a'], 183, 101, 209, 121); B('C-TURMNORD', 'schach', ['#c9502f', '#e2b33a', '#2f7f8a'], 199, -33, 221, -4);
  // Der Riesendrachen, um den die Leine läuft, und kleinere über dem Meer
  drachen(k, 4, 46, 104, 15, 205, ['#d9382e', '#f6f1e6', '#1f1d1a'], 62);
  k.wire([4, 45, 103], [70, 0.4, 92], 6, 0.03, '#e8e2d0');
  // Stromleitung: Betonmasten in der Straße, Kabelgewirr daneben
  const m = ([[148, -9.6], [118, -8.9], [98, -8.9], [78, -8.9], [58, -8.9], [34, -9.8], [8, -9.4]] as const).map(([x, z], i) => islandPole(k, x, 1.2, z, 11.4, i + 90, i % 2 === 0));
  // Wo die Grindleitung die Mastreihe kreuzt, hängen die Kabel drei Meter tiefer.
  for (let i = 0; i + 1 < m.length; i++) { const t = i === 0 || i >= 4 ? 3.2 : 0, u = (p: P3): P3 => [p[0], p[1] - t, p[2]]; cableRun(k, u(m[i]!), u(m[i + 1]!), 9, i + 130, 8.4 - t); }
  for (const x of [118, 98, 78, 58]) k.tube('steel', [[x, 10.6, -8.9], [x, 10.5, -6.7]], 0.05, 5, '#77736a');
  // Straße mit Rollerstau
  k.quad('asphalt', [[-10, 1.36, -2.4], [190, 1.36, -2.4], [190, 1.36, -10.6], [-10, 1.36, -10.6]], '#ffffff', [0, 0], { shadow: false });
  const r = rng(64), C: Tint[] = ['#c9502f', '#2b2a28', '#e2b33a', '#2f7f8a', '#efe6d2', '#8a3a5a', '#3f6fc4'];
  for (let i = 0; i < 44; i++) { const x = 4 + i * 3.9 + r() * 1.4, z = -4.4 - (i % 3) * 1.25 - r() * 0.4; if (i % 3 === 2 || m.some((p) => Math.hypot(p[0] - x, p[2] - z) < 1.1)) continue; const yaw = 84 + r() * 14; scooter(k, x, 1.36, z, yaw, C[i % 7]!, i % 5 === 0 ? '#efe8d8' : null, 0); rollerfahrer(k, x, 1.36, z, yaw, C[(i * 3 + 1) % 7]!, C[(i * 2 + 4) % 7]!); }
  // Wellen
  welle(k);
  k.quad('sand', [[-31, -1.04, 101], [0, -1.04, 101], [0, -1.04, 90.9], [-31, -1.04, 90.9]], '#cfc6ba', [-31, 0], { shadow: false });
  k.quad('sand', [[160, -1.04, 101], [205, -1.04, 101], [205, -1.04, 90.9], [184, -1.04, 90.9]], '#cfc6ba', [160, 0], { shadow: false });
  // Felsen links und rechts des Sands: hier ist der Strand zu Ende (C-FELSW und C-FELSO)
  for (let i = 0; i < 20; i++) boulder(k, i % 2 ? 204.9 : -31, -1.5, 92 + (i >> 1) * 2.3, 1.3 + r() * 0.8, i + 60);
  for (let i = 0; i < 26; i++) boulder(k, i % 2 ? 214 + r() * 5 : -33 - r() * 6, -1.4, i % 2 ? 100 + r() * 12 : 93 + r() * 9, 0.6 + r() * 1.5, i);
  wattfilm(k, -30, 100, 204, 135, -1, 2, 0.14);
  for (const [x, z, c] of [[30, 176, '#c9502f'], [64, 182, '#2b2a28'], [120, 178, '#e0b04a'], [168, 184, '#3f8f8a']] as const) surfer(k, x, -1.5, z, x, c);
  for (let i = 0; i < 7; i++) surfboard(k, [-24 + i * 1.1, 0.1, 131], 2.3, C[i]!, [0.08, 0.99, 0.1], [1, -0.08, 0]);
  leinenSchmuck(k, built, 'C-DRACHEN', { farben: ['#d9382e', '#f6f1e6', '#1f1d1a'] }); leinenSchmuck(k, built, 'C-BAMBUSSEIL', { farben: ['#e2b33a', '#c9502f', '#f6f1e6'], laternen: '#ffcf80', alle: 9, ab: 11.8 });
  for (const r of ['C-RANDVW', 'C-RANDT1', 'C-RANDT2']) leinenSchmuck(k, built, r, { farben: ['#ff5fae', '#ffe066', '#f6f1e6'] });
  leinenSchmuck(k, built, 'C-RUECK', { farben: ['#f6f1e6', '#2f8f94'] }); leinenSchmuck(k, built, 'C-SPULE', { farben: ['#e2b33a', '#f6f1e6'], ab: 7.4 });
  seilbock(k, 197.4, 26, 27, 3.6, 90);
  schleudern(k, built, ['#e2b33a', '#2f8f94']);
  void [NORTH, WEST];
}
