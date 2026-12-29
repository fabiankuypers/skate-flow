/**
 * src/look/ortKunstBali.ts: Schilder, Wandbilder und Gemälde für Ubud und Uluwatu, ein gemeinsamer Atlas. 'schildB' deckt voll,
 * 'maleB' lässt den Untergrund durch. Alle Namen und Motive sind erfunden, nichts Religiöses.
 */

import type { Texture } from 'three';
import { age, ATLAS, createCellAtlas, fit, plain, type Cell, type G2, type Painter, type UvRect } from './art';
import { drawText, type TextStyle } from './glyphs';
import { Frame, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { onRamp, type Quarter } from './ortBau';

const CREAM = '#efe3c8', INK = '#25231f', RED = '#b04a32', SUN = '#e3a63c', LEAF = '#46713f', DEEP = '#234a3c', TEAL = '#1f6a72', AQUA = '#55aaa8', ROSE = '#d98a78';

// --- Handwerk --------------------------------------------------------------------------------------------------------------

/** Abgewetzte Malerei: Löcher, Risse, unten mehr als oben. */
function worn(g: G2, w: number, h: number, seed: number, amount = 1): void {
  const r = rng(seed);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h * amount) / 2800; i++) {
    const s = 1 + r() ** 3 * 24;
    g.globalAlpha = 0.35 + r() * 0.6;
    g.beginPath();
    g.ellipse(r() * w, h * (1 - r() * r()), s * (0.6 + r()), s * (0.3 + r() * 0.6), r() * 3, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Weiche geschlossene Form durch Stützpunkte (Anteile von w und h). */
function blob(g: G2, w: number, h: number, c: string, pts: readonly (readonly [number, number])[]): void {
  const n = pts.length, m = (i: number): [number, number] => [((pts[i % n]![0] + pts[(i + 1) % n]![0]) / 2) * w, ((pts[i % n]![1] + pts[(i + 1) % n]![1]) / 2) * h];
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(...m(0));
  for (let i = 1; i <= n; i++) g.quadraticCurveTo(pts[i % n]![0] * w, pts[i % n]![1] * h, ...m(i));
  g.fill();
}

const disc = (g: G2, x: number, y: number, r: number, c: string): void => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

function line(g: G2, c: string, lw: number, pts: readonly (readonly [number, number])[]): void {
  g.strokeStyle = c;
  g.lineWidth = lw;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...(pts[0] as [number, number]));
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i]![0], pts[i]![1], (pts[i]![0] + pts[i + 1]![0]) / 2, (pts[i]![1] + pts[i + 1]![1]) / 2);
  g.lineTo(...(pts[pts.length - 1] as [number, number]));
  g.stroke();
}

/** Schmales Blatt vom Fuß (x, y) in Richtung a, Länge l. */
function blade(g: G2, x: number, y: number, a: number, l: number, b: number, c: string, rib = ''): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(l * 0.4, -b, l, 0);
  g.quadraticCurveTo(l * 0.4, b, 0, 0);
  g.fill();
  if (rib) line(g, rib, b * 0.12, [[l * 0.04, 0], [l * 0.5, 0], [l * 0.94, 0]]);
  g.restore();
}

const strata = (g: G2, w: number, h: number, y0: number, tones: readonly string[], seed: number, amp = 0.05): void => {
  const r = rng(seed);
  tones.forEach((c, i) => {
    const y = y0 + ((1 - y0) * i) / tones.length, p: [number, number][] = [[-0.05, 1.05]], n = 7, ph = r() * 6;
    for (let k = 0; k <= n; k++) p.push([-0.05 + (1.1 * k) / n, y + Math.sin(k * 1.35 + ph) * amp]);
    p.push([1.05, 1.05]);
    blob(g, w, h, c, p);
  });
};

// --- Wandbilder --------------------------------------------------------------------------------------------------------------

/** Weißer Reiher im Reisfeld. */
const reiher: Painter = (g, w, h) => {
  const r = rng(11);
  disc(g, w * 0.7, h * 0.42, h * 0.36, SUN);
  strata(g, w, h, 0.52, [LEAF, '#6f9a4a', DEEP, '#83a955'], 5);
  for (let i = 0; i < 70; i++) blade(g, r() * w, h * (0.72 + r() * 0.3), -1.57 + (r() - 0.5) * 0.7, h * (0.16 + r() * 0.2), h * 0.022, ['#a9bf62', '#c6cf7d', '#5d8a45'][Math.floor(r() * 3)]!);
  // Reiher: Körper, S-Hals, Schnabel, Beine
  line(g, INK, h * 0.018, [[w * 0.335, h * 0.62], [w * 0.332, h * 0.8], [w * 0.34, h * 0.98]]);
  line(g, INK, h * 0.018, [[w * 0.36, h * 0.62], [w * 0.366, h * 0.8], [w * 0.362, h * 0.98]]);
  blob(g, w, h, '#f7f0de', [[0.23, 0.6], [0.25, 0.4], [0.33, 0.34], [0.41, 0.42], [0.4, 0.58], [0.32, 0.68]]);
  blob(g, w, h, '#dfd8c4', [[0.2, 0.66], [0.25, 0.5], [0.35, 0.46], [0.37, 0.56], [0.28, 0.68]]);
  line(g, '#f7f0de', h * 0.075, [[w * 0.385, h * 0.46], [w * 0.45, h * 0.34], [w * 0.385, h * 0.22], [w * 0.425, h * 0.1]]);
  disc(g, w * 0.43, h * 0.1, h * 0.055, '#f7f0de');
  blade(g, w * 0.44, h * 0.1, 0.12, h * 0.3, h * 0.026, SUN);
  disc(g, w * 0.434, h * 0.088, h * 0.011, INK);
  worn(g, w, h, 12);
};

/** Frosch zwischen Seerosenblättern. */
const frosch: Painter = (g, w, h) => {
  const r = rng(21);
  strata(g, w, h, 0.3, ['#2f7f80', '#256a70', TEAL], 9, 0.04);
  for (let i = 0; i < 8; i++) {
    const x = w * (0.05 + i * 0.13), y = h * (0.62 + r() * 0.3), s = h * (0.12 + r() * 0.08);
    g.fillStyle = i % 2 ? '#6f9a4a' : '#8fb35a';
    g.beginPath();
    g.moveTo(x, y);
    g.ellipse(x, y, s * 1.7, s * 0.62, 0, 0.35, 6.1);
    g.fill();
  }
  const G = '#8dbb4a', D = '#5f8f38';
  blob(g, w, h, D, [[0.3, 0.86], [0.26, 0.6], [0.34, 0.52], [0.42, 0.7], [0.4, 0.88]]);
  blob(g, w, h, D, [[0.7, 0.86], [0.74, 0.6], [0.66, 0.52], [0.58, 0.7], [0.6, 0.88]]);
  blob(g, w, h, G, [[0.36, 0.9], [0.33, 0.62], [0.36, 0.34], [0.5, 0.24], [0.64, 0.34], [0.67, 0.62], [0.64, 0.9]]);
  blob(g, w, h, '#efe6b8', [[0.41, 0.92], [0.4, 0.68], [0.5, 0.58], [0.6, 0.68], [0.59, 0.92]]);
  for (const x of [0.415, 0.585]) {
    disc(g, w * x, h * 0.25, h * 0.13, G);
    disc(g, w * x, h * 0.24, h * 0.085, SUN);
    g.fillStyle = INK;
    g.fillRect(w * x - h * 0.06, h * 0.225, h * 0.12, h * 0.03);
  }
  line(g, DEEP, h * 0.022, [[w * 0.39, h * 0.46], [w * 0.5, h * 0.58], [w * 0.61, h * 0.46]]);
  for (let i = 0; i < 9; i++) disc(g, w * (0.38 + r() * 0.24), h * (0.36 + r() * 0.12), h * 0.013, D);
  for (const [x, y] of [[0.12, 0.5], [0.86, 0.46]] as const) for (let i = 0; i < 9; i++) blade(g, w * x, h * y, -3.0 + i * 0.36, h * 0.2, h * 0.034, i % 2 ? '#efb9c0' : '#e28a9a');
  worn(g, w, h, 22);
};

/** Großes Blattwerk. */
const blatt: Painter = (g, w, h) => {
  const r = rng(31);
  for (let i = 0; i < 13; i++) {
    const x = w * (0.02 + i * 0.08), c = [DEEP, LEAF, '#7fa04a', '#2f7f70', RED, SUN][i % 6]!;
    blade(g, x, h * 1.02, -1.57 + (r() - 0.5) * 0.9, h * (0.75 + r() * 0.35), h * (0.16 + r() * 0.08), c, i % 6 === 4 ? '#efc9a0' : '#dfe3a8');
  }
  for (let i = 0; i < 7; i++) {
    const x = w * (0.09 + i * 0.14), y = h * (0.3 + r() * 0.3);
    for (let p = 0; p < 6; p++) blade(g, x, y, p * 1.047, h * 0.1, h * 0.032, i % 2 ? ROSE : CREAM);
    disc(g, x, y, h * 0.026, SUN);
  }
  worn(g, w, h, 32);
};

/** Manta über Wellenlinien. */
const manta: Painter = (g, w, h) => {
  strata(g, w, h, 0.05, ['#2f8a94', TEAL, '#1b4f60'], 13, 0.06);
  for (let i = 0; i < 7; i++) line(g, i % 2 ? AQUA : '#8fd0c4', h * 0.012, Array.from({ length: 12 }, (_, j): [number, number] => [w * (j / 11), h * (0.12 + i * 0.13 + 0.03 * Math.sin(j * 1.1 + i))]));
  blob(g, w, h, INK, [[0.5, 0.16], [0.58, 0.24], [0.74, 0.3], [0.94, 0.2], [0.82, 0.5], [0.62, 0.62], [0.5, 0.74], [0.38, 0.62], [0.18, 0.5], [0.06, 0.2], [0.26, 0.3], [0.42, 0.24]]);
  blob(g, w, h, CREAM, [[0.5, 0.28], [0.6, 0.36], [0.72, 0.38], [0.6, 0.52], [0.5, 0.6], [0.4, 0.52], [0.28, 0.38], [0.4, 0.36]]);
  for (const e of [-1, 1]) {
    line(g, INK, h * 0.045, [[w * (0.5 + e * 0.035), h * 0.2], [w * (0.5 + e * 0.06), h * 0.1], [w * (0.5 + e * 0.03), h * 0.04]]);
    for (let i = 0; i < 3; i++) line(g, INK, h * 0.012, [[w * (0.5 + e * (0.03 + i * 0.016)), h * 0.36], [w * (0.5 + e * (0.04 + i * 0.018)), h * 0.41], [w * (0.5 + e * (0.03 + i * 0.016)), h * 0.46]]);
  }
  line(g, INK, h * 0.018, [[w * 0.5, h * 0.7], [w * 0.52, h * 0.86], [w * 0.49, h * 0.98]]);
  worn(g, w, h, 42);
};

/** Meeresschildkröte. */
const penyu: Painter = (g, w, h) => {
  strata(g, w, h, 0.1, [AQUA, '#3b949a', '#2a7a86'], 15, 0.05);
  const G = '#6f8f4a';
  for (const [x, y, a, l] of [[0.42, 0.34, -2.5, 0.42], [0.42, 0.66, 2.4, 0.4], [0.62, 0.3, -0.9, 0.24], [0.62, 0.7, 0.9, 0.24]] as const) blade(g, w * x, h * y, a, h * l * 1.5, h * 0.1, G);
  blob(g, w, h, G, [[0.36, 0.44], [0.26, 0.4], [0.21, 0.5], [0.26, 0.6], [0.36, 0.56]]);
  disc(g, w * 0.252, h * 0.46, h * 0.018, INK);
  g.fillStyle = '#7a4a2c';
  g.beginPath();
  g.ellipse(w * 0.52, h * 0.5, w * 0.16, h * 0.32, 0, 0, 7);
  g.fill();
  for (let i = 0; i < 5; i++) for (const e of [-1, 0, 1]) {
    const x = w * (0.41 + i * 0.054), y = h * (0.5 + e * (0.19 - Math.abs(i - 2) * 0.03));
    g.fillStyle = e ? '#c98f4a' : SUN;
    g.beginPath();
    for (let q = 0; q < 6; q++) g.lineTo(x + Math.cos(q * 1.047) * h * 0.072, y + Math.sin(q * 1.047) * h * 0.082);
    g.fill();
  }
  worn(g, w, h, 44);
};

/** Dünung in Streifen vor tiefer Sonne. */
const alun: Painter = (g, w, h) => {
  disc(g, w * 0.3, h * 0.46, h * 0.38, '#e8894a');
  disc(g, w * 0.3, h * 0.46, h * 0.3, SUN);
  strata(g, w, h, 0.42, [AQUA, CREAM, TEAL, '#8fc9bd', '#1b4f60', CREAM, TEAL], 17, 0.045);
  worn(g, w, h, 46);
};

// --- Schilder ------------------------------------------------------------------------------------------------------------------

function brett(bg: string, text: string, s: Omit<TextStyle, 'size'>, o: { sub?: string; rim?: string; seed: number; wood?: boolean }): Painter {
  return (g, w, h) => {
    plain(g, w, h, bg);
    const r = rng(o.seed);
    if (o.wood) for (let i = 0; i < 50; i++) line(g, r() < 0.5 ? 'rgba(40,24,12,0.18)' : 'rgba(255,230,190,0.1)', 1 + r() * 3, [[0, r() * h], [w / 2, r() * h * 0.2 + h * 0.4 * r()], [w, r() * h]]);
    if (o.rim) {
      g.strokeStyle = o.rim;
      g.lineWidth = h * 0.04;
      g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    }
    drawText(g, text, w / 2, h * (o.sub ? 0.4 : 0.5), fit(text, { ...s, size: h * (o.sub ? 0.44 : 0.54) }, w * 0.86));
    if (o.sub) drawText(g, o.sub, w / 2, h * 0.79, fit(o.sub, { size: h * 0.14, weight: 0.17, fill: s.fill, spacing: 0.24, round: true }, w * 0.8));
    age(g, w, h, o.seed, 0.55);
  };
}

const kreide = (title: string, rows: readonly (readonly [string, string])[], bg: string): Painter => (g, w, h) => {
  plain(g, w, h, bg);
  drawText(g, title, w / 2, h * 0.12, fit(title, { size: h * 0.12, weight: 0.17, fill: '#f0e4c4', round: true, wobble: 0.8 }, w * 0.8));
  rows.forEach(([a, b], i) => {
    const y = h * (0.29 + (i * 0.64) / rows.length), s = h * 0.06;
    drawText(g, a, w * 0.08, y, { ...fit(a, { size: s, weight: 0.15, fill: '#dcd6c4', round: true, wobble: 0.8 }, w * 0.56), align: 'left' });
    drawText(g, b, w * 0.84, y, { size: s, weight: 0.17, fill: SUN, round: true, wobble: 0.8 });
  });
  age(g, w, h, 6, 0.6);
};

// --- Gemälde der Werkstatt --------------------------------------------------------------------------------------------------------

const rahmen = (g: G2, w: number, h: number, c: string): void => {
  g.strokeStyle = c;
  g.lineWidth = w * 0.07;
  g.strokeRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
};
const terrassen: Painter = (g, w, h) => {
  plain(g, w, h, '#d9e2c8');
  disc(g, w * 0.66, h * 0.24, w * 0.13, '#f0c063');
  strata(g, w, h, 0.36, ['#8fae9a', '#5f8f6a', '#86a84e', '#4c7a40', '#a9b95a', '#3c6636', '#c3c46c', '#2f5630'], 61, 0.035);
  rahmen(g, w, h, '#6a4a2e');
};
const vogel: Painter = (g, w, h) => {
  plain(g, w, h, '#1f3f3a');
  for (let i = 0; i < 9; i++) blade(g, w * (i / 8), h, -1.57 + (i - 4) * 0.12, h * 0.6, w * 0.07, i % 2 ? '#3f7a50' : '#6a9a4a', '#a9c070');
  blob(g, w, h, '#d9543a', [[0.3, 0.5], [0.42, 0.34], [0.6, 0.36], [0.68, 0.52], [0.5, 0.66]]);
  blade(g, w * 0.6, h * 0.5, 0.9, h * 0.34, w * 0.06, '#e3a63c');
  disc(g, w * 0.4, h * 0.36, w * 0.09, '#efe3c8');
  blade(g, w * 0.33, h * 0.36, 3.0, w * 0.15, w * 0.03, SUN);
  disc(g, w * 0.385, h * 0.35, w * 0.018, INK);
  rahmen(g, w, h, '#c9a05a');
};
const farben: Painter = (g, w, h) => {
  const r = rng(71);
  plain(g, w, h, CREAM);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = [RED, SUN, TEAL, ROSE, LEAF, INK][i % 6]!;
    g.save();
    g.translate(r() * w, r() * h);
    g.rotate((r() - 0.5) * 0.8);
    g.fillRect(-w * 0.16, -h * 0.03, w * (0.18 + r() * 0.24), h * (0.03 + r() * 0.07));
    g.restore();
  }
  rahmen(g, w, h, '#3a2c20');
};
const bluete: Painter = (g, w, h) => {
  plain(g, w, h, '#e3b8a0');
  for (let i = 0; i < 12; i++) blade(g, w / 2, h * 0.5, i * 0.5236, w * 0.44, w * 0.09, i % 2 ? '#f6ecd8' : '#d9705a');
  disc(g, w / 2, h * 0.5, w * 0.09, SUN);
  rahmen(g, w, h, '#f2ead6');
};
const markt: Painter = (g, w, h) => {
  plain(g, w, h, '#e8c98a');
  strata(g, w, h, 0.7, ['#c98a52', '#a5683c'], 81, 0.02);
  for (let i = 0; i < 5; i++) {
    const x = w * (0.16 + i * 0.17), y = h * (0.56 + (i % 2) * 0.08);
    blob(g, w, h, [RED, TEAL, '#7a4a7a', LEAF, SUN][i]!, [[x / w - 0.06, y / h + 0.2], [x / w - 0.045, y / h], [x / w + 0.045, y / h], [x / w + 0.06, y / h + 0.2]]);
    disc(g, x, y - h * 0.03, w * 0.035, '#7a4a30');
    blob(g, w, h, '#d9b070', [[x / w - 0.09, y / h - 0.07], [x / w, y / h - 0.13], [x / w + 0.09, y / h - 0.07]]);
  }
  rahmen(g, w, h, '#6a4a2e');
};

const ART: Readonly<Record<string, Cell>> = {
  reiher: [0, 0, 1020, 420, reiher],
  frosch: [1028, 0, 1020, 420, frosch],
  blatt: [0, 428, 1020, 420, blatt],
  manta: [1028, 428, 1020, 420, manta],
  penyu: [0, 856, 1020, 420, penyu],
  alun: [1028, 856, 1020, 420, alun],
  kopi: [0, 1284, 1020, 200, brett('#5b3b28', 'KOPI LEMBAH', { weight: 0.2, fill: '#f1dcae', round: true, wobble: 0.3, shadow: ['#2f1d12', 0.04, 0.05] }, { sub: 'TUBRUK - PISANG - TEH', rim: '#c99a5c', seed: 21, wood: true })],
  lukis: [1028, 1284, 1020, 200, brett('#2c6f66', 'RUMAH LUKIS', { weight: 0.18, fill: CREAM, round: true, wobble: 0.5, shadow: ['#173f3a', 0.04, 0.05] }, { sub: 'UKIR - CAT - KANVAS', rim: SUN, seed: 22 })],
  ukir: [0, 1492, 508, 160, brett('#8a5f3c', 'UKIR KAYU', { weight: 0.2, fill: '#f3e0b6', round: true }, { seed: 23, wood: true, rim: '#5b3b28' })],
  sewa: [516, 1492, 508, 160, brett('#e8dcc0', 'SEWA PAPAN', { weight: 0.22, fill: '#c9502f', slant: 0.14, round: true }, { seed: 24, sub: 'JAM - HARI' })],
  karang: [1032, 1492, 508, 160, brett('#efe5cd', 'KAFE KARANG', { weight: 0.17, fill: TEAL, round: true, spacing: 0.24 }, { seed: 25, rim: TEAL })],
  ikan: [1548, 1492, 500, 160, brett(RED, 'IKAN BAKAR', { weight: 0.21, fill: '#f8e6b4', round: true }, { seed: 26, sub: 'SEGAR TIAP HARI', rim: '#f8e6b4' })],
  bild1: [0, 1660, 292, 388, terrassen],
  bild2: [300, 1660, 292, 388, vogel],
  bild3: [600, 1660, 292, 388, farben],
  bild4: [900, 1660, 292, 388, bluete],
  bild5: [1200, 1660, 292, 388, markt],
  tafel1: [1500, 1660, 270, 388, kreide('HARI INI', [['KOPI TUBRUK', '12'], ['ES JERUK', '15'], ['PISANG', '18'], ['BUBUR', '20'], ['TEH JAHE', '10']], '#26302a')],
  tafel2: [1778, 1660, 270, 388, kreide('OMBAK', [['PASANG', '15:40'], ['SURUT', '09:20'], ['TINGGI', '2.4'], ['PERIODE', '16']], '#1f3f4a')],
};

export const createBaliAtlas = (): Texture => createCellAtlas('ort:bali', ART);

export function baliUv(name: string): UvRect {
  const c = ART[name];
  if (!c) throw new Error(`look: Bild ${name} fehlt in bali`);
  const [x, y, w, h] = c;
  return [(x + 1) / ATLAS, 1 - (y + h - 1) / ATLAS, (x + w - 1) / ATLAS, 1 - (y + 1) / ATLAS];
}
export const baliAspect = (name: string): number => ART[name]![2] / ART[name]![3];

/** Bild auf vier Ecken (unten links, unten rechts, oben rechts, oben links); cut = Malerei auf dem Untergrund. */
export function baliQuad(k: Kit, name: string, p: readonly [P3, P3, P3, P3], cut = false, tint: Tint = '#ffffff'): void {
  const uv = baliUv(name);
  k.poly(cut ? 'maleB' : 'schildB', p, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], tint);
}

/** Holzschild, Mitte a, Unterkante y; gibt die Höhe zurück. */
export function baliSign(k: Kit, f: Frame, a: number, y: number, w: number, name: string, d = 0.02, thick = 0.07): number {
  const h = w / baliAspect(name), D = d + thick;
  k.box('teak', f, a - w / 2 - 0.04, a + w / 2 + 0.04, y - 0.04, y + h + 0.04, d, D - 0.004, '#6f5238', '');
  baliQuad(k, name, [f.p(a - w / 2, y, D), f.p(a + w / 2, y, D), f.p(a + w / 2, y + h, D), f.p(a - w / 2, y + h, D)]);
  return h;
}

export function baliMural(k: Kit, f: Frame, a: number, y: number, w: number, name: string, o: { h?: number; d?: number; tint?: Tint } = {}): void {
  const h = o.h ?? w / baliAspect(name), d = o.d ?? 0.014;
  baliQuad(k, name, [f.p(a - w / 2, y, d), f.p(a + w / 2, y, d), f.p(a + w / 2, y + h, d), f.p(a - w / 2, y + h, d)], true, o.tint);
}

/** Wandbild auf einer Quarterpipe: Mitte l, Breite w, Unterkante bei t0 (0 Fuß, 1 Kante). */
export function baliRamp(k: Kit, q: Quarter, l: number, w: number, name: string, t0 = 0.1, tint: Tint = '#ffffff'): void {
  const h = w / baliAspect(name) / (q.r * Math.PI * 0.5);
  onRamp(k, q, l - w / 2, l + w / 2, t0, Math.min(0.96, t0 + h), { mat: 'maleB', uv: baliUv(name), tint });
}

/** Klapptafel, von beiden Seiten lesbar. */
export function baliAufsteller(k: Kit, f: Frame, name: string, w = 0.62): void {
  const h = w / baliAspect(name);
  for (const e of [1, -1]) {
    const g = e > 0 ? f : new Frame(f.o, [-f.n[0], 0, -f.n[2]]);
    const P = (a: number, t: number, o = 0): readonly [number, number, number] => g.p(a, 0.05 + t * h, 0.3 - t * 0.26 + o);
    baliQuad(k, name, [P(-w / 2, 0, 0.01), P(w / 2, 0, 0.01), P(w / 2, 1, 0.01), P(-w / 2, 1, 0.01)]);
    k.quad('dark', [P(w / 2, 0), P(-w / 2, 0), P(-w / 2, 1), P(w / 2, 1)], '#3a2d20');
    for (const a of [-w / 2, w / 2]) k.tube('teak', [P(a, -0.06), P(a, 1.02)], 0.022, 4, '#9a7450');
  }
}
