/**
 * src/render/fx/krempelFormen.ts: was an welchem Ort herumliegt. Ein Sammelstück und vier Sorten Krempel je Karte, gebaut mit dem
 * Bausatz der Kulisse, zusammengefasst zu je einer Geometrie mit Vertexfarben.
 */
import { Group, MeshBasicMaterial, type BufferGeometry, type Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LevelId } from '../../core/types';
import { Kit, type P3, type Tint } from '../../look/kit';
import { ball, surfboard } from '../../look/ortBau';
import type { LookMaterialSet } from '../../look/surfaces';

type Bau = (k: Kit) => void;
const TAU = Math.PI * 2;

/** Drehkörper: [Radius, Höhe] von unten nach oben. */
const dreh = (k: Kit, p: readonly (readonly [number, number])[], tint: Tint, n = 16, x = 0, z = 0): void =>
  k.tube('paint', p.map(([, y]): P3 => [x, y, z]), p.map(([r]) => Math.max(0.002, r)), n, tint);
/** Ring in der xy-Ebene, optional mit Farbwechsel. */
const ring = (k: Kit, R: number, r: number, y: number, farben: readonly Tint[], n = 24, von = 0, bis = TAU, z = 0): void => {
  const m = farben.length, je = Math.ceil(n / m);
  for (let f = 0; f < m; f++) {
    const P: P3[] = Array.from({ length: je + 1 }, (_, i) => { const a = von + ((bis - von) * (f * je + i)) / (je * m); return [Math.cos(a) * R, y + Math.sin(a) * R, z]; });
    k.tube('paint', P, r, 12, farben[f]!, { cap: false });
  }
};

const donut: Bau = (k) => {
  ring(k, 0.27, 0.14, 0, ['#d9964e']);
  for (const z of [0.045, -0.045]) ring(k, 0.27, 0.135, 0, ['#ff6fa8'], 24, 0, TAU, z);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.2 + (i % 5) * 0.035, z = (i % 2 ? 1 : -1) * 0.175; k.tube('paint', [[Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a + 0.18) * r, Math.sin(a + 0.18) * r, z]], 0.014, 4, ['#ffffff', '#ffd23f', '#39d0c8', '#8f6bff'][i % 4]!); }
};
const leuchtring: Bau = (k) => { ring(k, 0.3, 0.05, 0, ['#ff3dc8', '#3df0ff', '#c8ff3d']); ring(k, 0.18, 0.04, 0, ['#ffd23f', '#ff3dc8', '#3df0ff']); };
const kokos: Bau = (k) => {
  dreh(k, [[0.05, -0.28], [0.22, -0.24], [0.3, -0.06], [0.29, 0.1], [0.2, 0.2]], '#6fc23c'); dreh(k, [[0.2, 0.2], [0.19, 0.205]], '#fdf8ea');
  k.tube('paint', [[0.05, 0.1, 0], [0.12, 0.42, 0], [0.24, 0.5, 0]], 0.022, 7, '#ff3d6e');
  k.tube('paint', [[-0.08, 0.18, 0.04], [-0.12, 0.44, 0.06]], 0.01, 5, '#c79c6c'); dreh(k, [[0.17, 0.4], [0.09, 0.46], [0.01, 0.5]], '#ffd23f', 12, -0.12, 0.06);
};
const banane: Bau = (k) => {
  const P: P3[] = Array.from({ length: 11 }, (_, i) => { const a = -0.35 + (i / 10) * 2.5; return [Math.cos(a) * 0.36 - 0.12, Math.sin(a) * 0.36 - 0.14, 0]; });
  k.tube('paint', P, [0.02, 0.06, 0.09, 0.105, 0.11, 0.11, 0.105, 0.095, 0.07, 0.035, 0.03], 10, '#ffd21f'); ball(k, P[0]!, 0.03, '#4a3416'); k.tube('paint', [P[10]!, [P[10]![0] - 0.09, P[10]![1] + 0.03, 0]], 0.032, 7, '#8aa32c');
};
const muschel: Bau = (k) => {
  const n = 9;
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.3, l = 0.5 - 0.09 * Math.abs(a); k.tube('paint', [[0, -0.24, 0], [Math.sin(a) * l * 0.55, -0.24 + Math.cos(a) * l * 0.62, 0.07], [Math.sin(a) * l, -0.24 + Math.cos(a) * l, 0]], [0.03, 0.075, 0.06], 8, i % 2 ? '#ff9a7a' : '#ffe6d2'); }
  ball(k, [0, 0, 0.15], 0.1, '#ffffff');
};

/** Locherschnipsel: eine dicke Papierscheibe aus sieben farbigen Lagen. */
/** Kleine Seidenlaterne: roter Bauch, goldene Kappen, Quaste. */
const miniLaterne: Bau = (k) => { dreh(k, [[0.1, 0.5], [0.12, 0.42], [0.3, 0.2], [0.33, 0], [0.3, -0.2], [0.12, -0.36], [0.09, -0.4]], '#ff5a2e', 16); dreh(k, [[0.13, 0.41], [0.13, 0.48], [0.02, 0.5]], '#ffd23f', 12); dreh(k, [[0.02, -0.46], [0.13, -0.44], [0.13, -0.36]], '#ffd23f', 12); k.tube('paint', [[0, -0.44, 0], [0, -0.66, 0]], [0.03, 0.06], 7, '#ffd23f'); };
const schnipsel: Bau = (k) => { ['#ff315f', '#ff842e', '#ffe457', '#91f548', '#20e8d0', '#3976ff', '#aa48ff'].forEach((c, i) => { const z = (i - 3) * 0.036; k.tube('paint', [[0, 0, z - 0.017], [0, 0, z + 0.017]], 0.36 - Math.abs(i - 3) * 0.012, 28, c); }); };

/** Goldene Mini-Krone für den Kronenturm. */
const miniKrone: Bau = (k) => {
  k.tube('paint', Array.from({ length: 17 }, (_, i): P3 => { const a = (i / 16) * TAU; return [Math.cos(a) * 0.28, -0.14, Math.sin(a) * 0.28]; }), 0.065, 8, '#ffc83f', { cap: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27;
    k.tube('paint', [[x, -0.1, z], [x * 1.08, 0.24, z * 1.08]], [0.065, 0.018], 6, '#ffb42e');
    ball(k, [x * 1.08, 0.28, z * 1.08], 0.055, i % 2 ? '#8ff4ea' : '#fff3c9', 'paint', 7);
  }
};
/** Goldene Musiknote für die Oper. */
const noteStueck: Bau = (k) => {
  ball(k, [-0.14, -0.22, 0], 0.16, '#ffc24d', 'paint', 10);
  k.tube('paint', [[0.0, -0.2, 0], [0.0, 0.34, 0]], 0.042, 8, '#ffd86a');
  k.tube('paint', [[0.0, 0.34, 0], [0.22, 0.24, 0], [0.28, 0.04, 0]], [0.055, 0.048, 0.025], 8, '#ff4d79');
};
/** Taxi-Münze mit Schachbrett-Rand für Westside. */
const taxiMuenze: Bau = (k) => {
  k.tube('paint', [[0, 0, -0.05], [0, 0, 0.05]], 0.34, 24, '#ffc215');
  ring(k, 0.33, 0.055, 0, ['#172337', '#ffc215', '#172337', '#ffc215', '#172337', '#ffc215'], 24);
  ring(k, 0.17, 0.04, 0, ['#2ff9fb'], 18, 0, TAU, 0.05);
  ring(k, 0.17, 0.04, 0, ['#2ff9fb'], 18, 0, TAU, -0.05);
};
/** Glühendes Stahl-Zahnrad für das Stahlwerk. */
const gluhZahnrad: Bau = (k) => {
  ring(k, 0.24, 0.07, 0, ['#ff6a1e'], 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    k.tube('paint', [[Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0], [Math.cos(a) * 0.39, Math.sin(a) * 0.39, 0]], 0.065, 6, i % 2 ? '#ffd23f' : '#ff8a2e');
  }
};
/** Neon-Arcade-Chip für die Galleria. */
const arcadeChip: Bau = (k) => {
  k.tube('paint', [[0, 0, -0.045], [0, 0, 0.045]], 0.34, 24, '#ff4d9d');
  ring(k, 0.34, 0.05, 0, ['#4fe3c1', '#ffd04a', '#4fe3c1', '#ffd04a'], 24);
  ball(k, [0, 0, 0.05], 0.12, '#fff0d6', 'paint', 8);
  ball(k, [0, 0, -0.05], 0.12, '#fff0d6', 'paint', 8);
};
/** Gelbe Quietscheente für Northside Pool. */
const quietscheEnte: Bau = (k) => {
  k.tube('paint', [[0, -0.1, -0.24], [0, -0.06, 0], [0, -0.08, 0.22]], [0.1, 0.22, 0.16], 12, '#ffd21f');
  ball(k, [0, 0.16, 0.16], 0.15, '#ffd21f', 'paint', 10);
  k.tube('paint', [[0, 0.14, 0.29], [0, 0.12, 0.4]], [0.065, 0.025], 8, '#ff7a22');
  for (const s of [-1, 1]) ball(k, [s * 0.07, 0.2, 0.28], 0.028, '#17141f', 'paint', 6);
};

// --- Krempel: steht mit dem Fuß auf y = 0 ---
const KREMPEL: Readonly<Record<LevelId, readonly [Bau, Bau, Bau, Bau]>> = (() => {
  const tonne: Bau = (k) => { dreh(k, [[0.24, 0], [0.26, 0.04], [0.3, 0.78], [0.32, 0.8]], '#8d979b'); for (const y of [0.25, 0.5]) dreh(k, [[0.27 + y * 0.05, y], [0.3 + y * 0.05, y + 0.03], [0.28 + y * 0.05, y + 0.06]], '#b3bcbf'); dreh(k, [[0.35, 0.8], [0.34, 0.86], [0.18, 0.95], [0.02, 0.97]], '#6d777b'); k.tube('paint', [[-0.09, 0.95, 0], [-0.06, 1.03, 0], [0.06, 1.03, 0], [0.09, 0.95, 0]], 0.018, 6, '#4c5457'); };
  const flamingo: Bau = (k) => { for (const e of [-0.06, 0.06]) k.tube('paint', [[e, 0, 0], [e, 0.55, 0]], 0.014, 5, '#3a3936'); k.tube('paint', [[0, 0.62, -0.28], [0, 0.66, -0.14], [0, 0.68, 0.05], [0, 0.66, 0.2]], [0.03, 0.14, 0.17, 0.09], 12, '#ff5fa0'); k.tube('paint', [[0, 0.68, 0.18], [0, 0.84, 0.3], [0, 1.02, 0.24], [0, 1.12, 0.3], [0, 1.08, 0.4]], [0.07, 0.045, 0.045, 0.06, 0.045], 9, '#ff7fb4'); k.tube('paint', [[0, 1.08, 0.4], [0, 0.99, 0.49]], [0.035, 0.012], 6, '#26211f'); };
  const popcorn: Bau = (k) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, P = (q: number, r: number, y: number): P3 => [Math.cos(q) * r, y, Math.sin(q) * r]; k.quad('paint', [P(b, 0.2, 0), P(a, 0.2, 0), P(a, 0.3, 0.6), P(b, 0.3, 0.6)], i % 2 ? '#e8302a' : '#fff6e4'); } for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.24 * Math.sqrt((i % 13) / 13); ball(k, [Math.cos(a) * r, 0.62 + 0.13 * (1 - r / 0.26) + (i % 3) * 0.02, Math.sin(a) * r], 0.065, i % 3 ? '#fff3cf' : '#ffd777', 'paint', 6); } };
  const huetchen: Bau = (k) => { k.block('paint', 0, 0, 0, 0.46, 0.05, 0.46, '#26282a'); dreh(k, [[0.18, 0.05], [0.135, 0.25]], '#ff6a1f'); dreh(k, [[0.135, 0.25], [0.1, 0.4]], '#fff8ee'); dreh(k, [[0.1, 0.4], [0.035, 0.7], [0.01, 0.71]], '#ff6a1f'); };
  const eimer = (c: Tint): Bau => (k) => { dreh(k, [[0.17, 0], [0.24, 0.42], [0.255, 0.44]], c); dreh(k, [[0.22, 0.4], [0.05, 0.41]], '#ff8d5c'); (['#3df0ff', '#ffd23f', '#ff3dc8', '#c8ff3d'] as const).forEach((t, i) => k.tube('paint', [[(i - 1.5) * 0.05, 0.36, 0.02 * i], [(i - 1.5) * 0.13, 0.78, 0.05 * i], [(i - 1.5) * 0.19, 0.84, 0.05 * i]], 0.016, 6, t)); };
  const reifen: Bau = (k) => { for (const [y, r] of [[0.13, 0.34], [0.36, 0.3], [0.56, 0.25]] as const) for (let f = 0; f < 8; f++) k.tube('paint', Array.from({ length: 4 }, (_, i): P3 => { const a = ((f + i / 3) / 8) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.12, 10, f % 2 ? '#fff6ec' : y < 0.2 ? '#ff3d6e' : y < 0.4 ? '#2fb6d8' : '#ffc52e', { cap: false }); };
  const laterne: Bau = (k) => { dreh(k, [[0.16, 0], [0.16, 0.05]], '#3a2a20'); dreh(k, [[0.13, 0.05], [0.27, 0.22], [0.29, 0.4], [0.24, 0.58], [0.12, 0.68]], '#ff9d3a'); for (const y of [0.2, 0.36, 0.52]) dreh(k, [[0.28, y], [0.3, y + 0.012], [0.28, y + 0.024]], '#c94a1c'); dreh(k, [[0.12, 0.68], [0.14, 0.74], [0.02, 0.78]], '#3a2a20'); };
  const kokosstapel: Bau = (k) => { for (const [x, y, z] of [[-0.19, 0.17, -0.11], [0.19, 0.17, -0.11], [0, 0.17, 0.22], [0, 0.46, 0]] as const) { ball(k, [x, y, z], 0.185, '#7a4f2c', 'paint', 10); for (const e of [-0.045, 0.045]) ball(k, [x + e, y + 0.09, z + 0.155], 0.022, '#2a190d', 'paint', 5); } };
  const korb = (obst: readonly Tint[]): Bau => (k) => { dreh(k, [[0.2, 0], [0.27, 0.12], [0.31, 0.3], [0.33, 0.33]], '#c08a4a'); for (const y of [0.08, 0.18, 0.27]) dreh(k, [[0.24 + y * 0.22, y], [0.27 + y * 0.22, y + 0.02], [0.24 + y * 0.22, y + 0.04]], '#9a6a34'); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.23 * Math.sqrt((i + 0.5) / 12); ball(k, [Math.cos(a) * r, 0.42 - r * 0.45 + (i < 3 ? 0.09 : 0), Math.sin(a) * r], 0.1, obst[i % obst.length]!, 'paint', 8); } };
  const brett: Bau = (k) => { surfboard(k, [0, 0.98, 0], 1.9, '#39c6c0', [0.06, 0.998, 0], [0, 0, 1], '#ffd23f'); surfboard(k, [0.16, 0.86, 0.2], 1.65, '#ff7a4a', [-0.08, 0.996, 0], [0, 0, 1], '#fff6e4'); };
  const kaefig: Bau = (k) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; k.tube('paint', Array.from({ length: 6 }, (_, j): P3 => { const q = j / 5, r = 0.34 * Math.cos(q * 1.35); return [Math.cos(a + q * 0.5) * r, 0.66 * Math.sin(q * 1.5), Math.sin(a + q * 0.5) * r]; }), 0.014, 4, '#d9ae68'); } for (const y of [0.02, 0.3]) dreh(k, [[0.34 - y * 0.2, y], [0.355 - y * 0.2, y + 0.02], [0.34 - y * 0.2, y + 0.04]], '#b98a48'); ball(k, [0, 0.2, 0], 0.15, '#fff6ea', 'paint', 9); ball(k, [0, 0.37, 0.11], 0.07, '#fff6ea', 'paint', 8); ball(k, [0, 0.44, 0.11], 0.035, '#e8302a', 'paint', 6); k.tube('paint', [[0, 0.37, 0.17], [0, 0.35, 0.23]], [0.022, 0.004], 5, '#ffb01f'); };
  const blume: Bau = (k) => { dreh(k, [[0.15, 0], [0.23, 0.3], [0.25, 0.34]], '#d9603a'); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.07; k.tube('paint', [[0, 0.3, 0], [Math.cos(a) * r, 0.6 + (i % 4) * 0.07, Math.sin(a) * r]], [0.02, 0.012], 5, '#4f9a3a'); ball(k, [Math.cos(a) * r, 0.64 + (i % 4) * 0.07, Math.sin(a) * r], 0.085, ['#ff3d8e', '#ffb82e', '#ff6a4a'][i % 3]!, 'paint', 7); } };
  const krug: Bau = (k) => { dreh(k, [[0.13, 0], [0.26, 0.2], [0.29, 0.4], [0.2, 0.6], [0.12, 0.68], [0.17, 0.76]], '#b8653a', 20); for (const y of [0.3, 0.42]) dreh(k, [[0.28, y], [0.3, y + 0.015], [0.285, y + 0.03]], '#f0dcb4', 20); };
  const bambus: Bau = (k) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i / 8), h = 1.05 + (i % 3) * 0.16; k.tube('paint', [[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 1.5, h, Math.sin(a) * r * 1.5]], 0.045, 7, i % 2 ? '#a8bd4a' : '#8fae3c'); for (const q of [0.3, 0.62]) dreh(k, [[0.045, h * q], [0.055, h * q + 0.012], [0.045, h * q + 0.024]], '#6f8a2c', 7, Math.cos(a) * r * (1 + q / 2), Math.sin(a) * r * (1 + q / 2)); } dreh(k, [[0.19, 0.5], [0.205, 0.53], [0.19, 0.57]], '#c98a3c'); };
  const staude: Bau = (k) => { k.tube('paint', [[0, 0, 0], [0.03, 0.5, 0], [0, 0.95, 0]], 0.035, 6, '#6f8a2c'); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.15 + (i / 26) * 0.68, r = 0.07 + 0.14 * (1 - i / 34); k.tube('paint', [[Math.cos(a) * 0.04, y, Math.sin(a) * 0.04], [Math.cos(a) * r * 1.2, y + 0.03, Math.sin(a) * r * 1.2], [Math.cos(a) * r * 1.35, y + 0.17, Math.sin(a) * r * 1.35]], [0.025, 0.045, 0.012], 6, i % 4 ? '#ffcf1f' : '#d9d23a'); } };
  const liege: Bau = (k) => { for (const e of [-0.24, 0.24]) { k.tube('paint', [[e, 0.02, -0.42], [e, 0.82, 0.42]], 0.028, 6, '#c98f56'); k.tube('paint', [[e, 0.02, 0.38], [e, 0.44, -0.4]], 0.028, 6, '#c98f56'); } const S = (t: number): P3 => [0, 0.42 + 0.4 * t - 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.55, -0.4 + 0.82 * t]; for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = S(i / 8), b = S((i + 1) / 8), q: [P3, P3, P3, P3] = [[-0.23, a[1], a[2]], [0.23, a[1], a[2]], [0.23, b[1], b[2]], [-0.23, b[1], b[2]]]; k.quad('paint', s > 0 ? [q[3], q[2], q[1], q[0]] : q, i % 2 ? '#fff6ea' : '#ff5a4a'); } };
  const schirm: Bau = (k) => { dreh(k, [[0.2, 0], [0.19, 0.06]], '#e8e2d4'); k.tube('paint', [[0, 0, 0], [0, 1.5, 0]], 0.022, 6, '#f2ead8'); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = ((i + 1) / 10) * TAU, P = (q: number, r: number, y: number): P3 => [Math.cos(q) * r, y, Math.sin(q) * r], t = i % 2 ? '#fff6ea' : '#1fb0b8'; k.quad('paint', [P(b, 0.62, 1.2), P(a, 0.62, 1.2), P(a, 0.02, 1.5), P(b, 0.02, 1.5)].reverse() as [P3, P3, P3, P3], t); k.quad('paint', [P(b, 0.62, 1.2), P(a, 0.62, 1.2), P(a, 0.02, 1.49), P(b, 0.02, 1.49)], t); } };
  const kuehlbox: Bau = (k) => { k.block('paint', 0, 0, 0, 0.62, 0.36, 0.4, '#ff4a4a'); k.block('paint', 0, 0.36, 0, 0.66, 0.09, 0.44, '#fffaf0'); k.tube('paint', [[-0.27, 0.38, 0.2], [-0.27, 0.58, 0.2], [0.27, 0.58, 0.2], [0.27, 0.38, 0.2]], 0.018, 6, '#e8e8e8'); for (const [x, t] of [[-0.12, '#3fae5a'], [0.08, '#ffb52e']] as const) dreh(k, [[0.05, 0.45], [0.05, 0.6], [0.02, 0.68], [0.02, 0.76]], t, 9, x, 0); };
  const papierrolle: Bau = (k) => { dreh(k, [[0.24, 0], [0.24, 0.92]], '#fff3d9', 20); dreh(k, [[0.24, 0.92], [0.08, 0.925]], '#f1dfc0', 20); dreh(k, [[0.08, 0.9], [0.075, 0.96]], '#b98a5a', 12); for (const [y, c] of [[0.2, '#ff315f'], [0.42, '#ffe457'], [0.64, '#20e8d0']] as const) dreh(k, [[0.245, y], [0.247, y + 0.1]], c, 20); };
  const farbeimer = (c: Tint): Bau => (k) => { dreh(k, [[0.24, 0], [0.27, 0.44], [0.29, 0.46]], '#fff3d9', 18); dreh(k, [[0.27, 0.45], [0.02, 0.47]], c, 18); for (const a of [0.4, 1.3, 3.6]) k.tube('paint', [[Math.cos(a) * 0.29, 0.46, Math.sin(a) * 0.29], [Math.cos(a) * 0.28, 0.3 - a * 0.03, Math.sin(a) * 0.28]], 0.035, 6, c); };
  const kegel: Bau = (k) => { dreh(k, [[0.27, 0], [0.012, 0.86]], '#fff3d9', 14); for (const [y, c] of [[0.16, '#3976ff'], [0.42, '#ff315f']] as const) dreh(k, [[0.275 * (1 - y / 0.87), y], [0.275 * (1 - (y + 0.14) / 0.87), y + 0.14]], c, 14); };
  const koffer: Bau = (k) => { k.block('paint', 0, 0, 0, 0.62, 0.44, 0.22, '#2d293a'); k.block('paint', 0, 0.18, 0, 0.64, 0.05, 0.24, '#e8aa3c'); k.tube('paint', [[-0.12, 0.44, 0], [-0.12, 0.54, 0], [0.12, 0.54, 0], [0.12, 0.44, 0]], 0.022, 6, '#e8aa3c'); };
  const goldbarren: Bau = (k) => { for (const [x, y, z] of [[-0.18, 0, 0], [0.18, 0, 0], [0, 0.16, 0], [-0.1, 0, 0.22], [0.1, 0.16, 0.2]] as const) k.block('paint', x, y, z, 0.3, 0.15, 0.18, '#ffc83f'); };
  const absperrung: Bau = (k) => { dreh(k, [[0.2, 0], [0.18, 0.06], [0.04, 0.09], [0.035, 0.88]], '#e7a443', 14); ball(k, [0, 0.94, 0], 0.08, '#ffd86a', 'paint', 8); k.tube('paint', [[0, 0.78, 0], [0.24, 0.62, 0], [0.44, 0.78, 0]], 0.045, 7, '#a3172b'); };
  const stahlrolle: Bau = (k) => { k.tube('paint', [[-0.3, 0.32, 0], [0.3, 0.32, 0]], 0.32, 18, '#5d7f8c'); k.tube('paint', [[-0.31, 0.32, 0], [0.31, 0.32, 0]], 0.15, 14, '#28404d'); k.block('paint', 0, 0, 0, 0.56, 0.08, 0.42, '#b44622'); };
  const gasflasche: Bau = (k) => { dreh(k, [[0.16, 0], [0.17, 0.72], [0.12, 0.88], [0.05, 0.96], [0.05, 1.04]], '#d4582a', 14); dreh(k, [[0.175, 0.55], [0.175, 0.68]], '#ffb52e', 14); };
  const einkaufstuete: Bau = (k) => { k.block('paint', 0, 0, 0, 0.46, 0.58, 0.26, '#ff4d9d'); k.block('paint', 0, 0.24, 0, 0.48, 0.12, 0.27, '#4fe3c1'); k.tube('paint', [[-0.12, 0.58, 0], [-0.1, 0.74, 0], [0.1, 0.74, 0], [0.12, 0.58, 0]], 0.018, 6, '#ffd04a'); };
  const oelfass: Bau = (k) => { dreh(k, [[0.25, 0], [0.26, 0.82]], '#27405e', 16); for (const y of [0.22, 0.56]) dreh(k, [[0.28, y], [0.28, y + 0.08]], '#ffc215', 16); };
  return {
    regenbogen: [papierrolle, farbeimer('#ff315f'), kegel, farbeimer('#3976ff')],
    arroyo: [tonne, flamingo, popcorn, huetchen], kohPhangan: [eimer('#3d8cff'), reifen, laterne, eimer('#ff3d8e')], canggu: [korb(['#ff8a2e', '#e8302a', '#ffd23f']), brett, kaefig, blume],
    ubud: [krug, staude, bambus, korb(['#ff6a2e', '#a8d23f', '#c23a6e'])], uluwatu: [liege, kokosstapel, schirm, kuehlbox],
    sriThanu: [krug, laterne, kokosstapel, korb(['#ffb03a', '#e8553a', '#a8d23f'])],
    laternenbucht: [laterne, bambus, korb(['#ff8a2e', '#e8302a', '#a8d23f']), krug],
    oper: [absperrung, koffer, blume, laterne],
    kronenturm: [koffer, goldbarren, papierrolle, blume],
    westside: [huetchen, reifen, oelfass, tonne],
    stahlwerk: [stahlrolle, gasflasche, huetchen, oelfass],
    galleria: [popcorn, einkaufstuete, blume, kegel],
    northside: [liege, schirm, kuehlbox, reifen],
    training: [tonne, flamingo, popcorn, huetchen], testBox: [tonne, flamingo, popcorn, huetchen],
  } as Readonly<Record<LevelId, readonly [Bau, Bau, Bau, Bau]>>;
})();

const STUECK: Partial<Record<LevelId, Bau>> = {
  arroyo: donut, kohPhangan: leuchtring, canggu: kokos, ubud: banane, uluwatu: muschel, sriThanu: muschel, laternenbucht: miniLaterne, regenbogen: schnipsel,
  kronenturm: miniKrone, oper: noteStueck, westside: taxiMuenze, stahlwerk: gluhZahnrad, galleria: arcadeChip, northside: quietscheEnte,
};

function forme(bau: Bau): BufferGeometry {
  const k = new Kit(), g = new Group(), m = new MeshBasicMaterial();
  k.ungeteilt = true;
  bau(k);
  k.build(g, { get: () => m } as unknown as LookMaterialSet, { geometries: [] });
  const teile = g.children.map((c) => (c as Mesh).geometry);
  m.dispose();
  return teile.length === 1 ? teile[0]! : mergeGeometries(teile, false)!;
}

export const stueckForm = (id: LevelId): BufferGeometry => forme(STUECK[id] ?? donut);
export const krempelFormen = (id: LevelId): BufferGeometry[] => (KREMPEL[id] ?? KREMPEL.arroyo).map(forme);
