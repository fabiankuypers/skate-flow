/**
 * src/look/ortKunst.ts: gemalte Schilder und Wandbilder je Ort, ein Atlas pro Map. Dasselbe Bild dient zwei Materialien:
 * 'schildX' deckt voll, 'maleX' lässt den Untergrund durch (Wandmalerei). Namen sind erfunden. Thailändische Wörter kommen aus der
 * Systemschrift; kennt das Gerät keine, steht dort die lateinische Umschrift.
 */

import type { Texture } from 'three';
import { age, ATLAS, createCellAtlas, fit, plain, type Cell, type G2, type Painter, type UvRect } from './art';
import { drawText, type TextStyle } from './glyphs';
import type { Frame, Kit, P3, Tint } from './kit';
import { rng } from './noise';
import type { LookId } from './surfaces';

export type Place = 'canggu' | 'phangan';

const CREAM = '#efe3c8', INK = '#23211d', RED = '#b5382c', TEAL = '#1d6a70', SUN = '#e6a73a', ROSE = '#d6705c', LEAF = '#3d6b3c', SEA = '#2b86a0';

// --- Handwerk -------------------------------------------------------------------------------------------------------

/** Abgewetzte Wandmalerei: Löcher, Risse und eine ausgefranste Unterkante. */
function erode(g: G2, w: number, h: number, seed: number, amount = 1): void {
  const r = rng(seed);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h * amount) / 2600; i++) {
    const x = r() * w, y = h * (1 - r() * r()), s = 1 + r() * r() * r() * r() * 15;
    g.globalAlpha = 0.35 + r() * 0.6;
    g.beginPath();
    // Abgeplatzte Farbe: eckige Splitter statt runder Tupfen
    for (let j = 0, n = 5 + Math.floor(r() * 4); j < n; j++) {
      const a = (j / n) * 6.283, q = s * (0.5 + r() * 0.9);
      g.lineTo(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.8);
    }
    g.closePath();
    g.fill();
  }
  for (let i = 0; i < w / 170; i++) {
    let x = r() * w, y = r() * h * 0.6;
    g.globalAlpha = 0.6;
    g.lineWidth = 0.6 + r() * 1.1;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 7; j++) g.lineTo((x += (r() - 0.5) * 40), (y += r() * h * 0.08));
    g.stroke();
  }
  g.restore();
}

const curve = (g: G2, pts: readonly (readonly [number, number])[], close = true): void => {
  g.beginPath();
  const n = pts.length;
  const m = (i: number): [number, number] => [(pts[i % n]![0] + pts[(i + 1) % n]![0]) / 2, (pts[i % n]![1] + pts[(i + 1) % n]![1]) / 2];
  if (close) {
    g.moveTo(...m(0));
    for (let i = 1; i <= n; i++) g.quadraticCurveTo(...pts[i % n]!, ...m(i));
  } else {
    g.moveTo(...pts[0]!);
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...pts[i]!, ...m(i));
    g.lineTo(...pts[n - 1]!);
  }
};

/** Brett mit Rahmen, Maserung und handgemalter Schrift. */
function board(bg: string, text: string, s: Omit<TextStyle, 'size'>, o: { sub?: string; rim?: string; seed?: number; deco?: Painter; wood?: boolean; scale?: number; dx?: number } = {}): Painter {
  return (g, w, h) => {
    plain(g, w, h, bg);
    const r = rng(o.seed ?? 9);
    if (o.wood) for (let i = 0; i < 60; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(40,24,12,0.16)' : 'rgba(255,230,190,0.1)';
      g.lineWidth = 1 + r() * 3;
      const y = r() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 14, w * 0.7, y + (r() - 0.5) * 14, w, y + (r() - 0.5) * 8);
      g.stroke();
    }
    o.deco?.(g, w, h);
    if (o.rim) {
      g.strokeStyle = o.rim;
      g.lineWidth = h * 0.04;
      g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    }
    const x = w / 2 + (o.dx ?? 0) * w;
    drawText(g, text, x, h * (o.sub ? 0.4 : 0.5), fit(text, { ...s, size: h * (o.scale ?? (o.sub ? 0.44 : 0.54)) }, w * (0.86 - Math.abs(o.dx ?? 0) * 1.6)));
    if (o.sub) drawText(g, o.sub, x, h * 0.79, fit(o.sub, { size: h * 0.14, weight: 0.17, fill: s.fill, spacing: 0.24, round: true }, w * (0.8 - Math.abs(o.dx ?? 0) * 1.6)));
    age(g, w, h, o.seed ?? 9, 0.55);
  };
}

const wavelet = (g: G2, x: number, y: number, s: number, c: string): void => {
  g.strokeStyle = c;
  g.lineWidth = s * 0.16;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(x - s, y + i * s * 0.42);
    g.bezierCurveTo(x - s * 0.5, y - s * 0.4 + i * s * 0.42, x - s * 0.2, y + s * 0.4 + i * s * 0.42, x + s * 0.3, y + i * s * 0.42);
    g.bezierCurveTo(x + s * 0.6, y - s * 0.24 + i * s * 0.42, x + s * 0.8, y + i * s * 0.42, x + s, y + i * s * 0.42);
    g.stroke();
  }
};

// --- Canggu -----------------------------------------------------------------------------------------------------------

/** Große Welle mit Sonne, freie Umrisse. */
const ombak: Painter = (g, w, h) => {
  const r = rng(71);
  g.fillStyle = SUN;
  g.beginPath();
  g.arc(w * 0.71, h * 0.4, h * 0.27, 0, 7);
  g.fill();
  g.strokeStyle = '#f3d08a';
  g.lineWidth = h * 0.016;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283, q = h * (0.31 + (i % 2) * 0.03);
    g.beginPath();
    g.moveTo(w * 0.71 + Math.cos(a) * q, h * 0.4 + Math.sin(a) * q);
    g.lineTo(w * 0.71 + Math.cos(a) * q * 1.18, h * 0.4 + Math.sin(a) * q * 1.18);
    g.stroke();
  }
  // Wellenkörper in vier Tönen, von hinten nach vorn
  const tone = ['#15434f', '#1f6a78', '#3796a0', '#7cc3bb'];
  for (let k = 0; k < 4; k++) {
    const o = k * 0.06, p: [number, number][] = [
      [-0.02, 1.04], [-0.02, 0.66 + o], [0.08, 0.5 + o], [0.17, 0.26 + o], [0.29, 0.06 + o * 1.3], [0.42, 0.04 + o * 1.5], [0.51, 0.16 + o * 1.2], [0.52, 0.31 + o * 0.6], [0.46, 0.3 + o * 0.7],
      [0.4, 0.24 + o], [0.34, 0.31 + o], [0.33, 0.48 + o * 0.9], [0.41, 0.63 + o * 0.8], [0.56, 0.7 + o * 0.7], [0.74, 0.66 + o], [0.9, 0.72 + o], [1.02, 0.66 + o], [1.02, 1.04],
    ];
    g.fillStyle = tone[k]!;
    curve(g, p.map(([x, y]) => [x * w, y * h]));
    g.fill();
  }
  g.strokeStyle = CREAM;
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const t = i / 22, x = w * (0.03 + t * 0.3), y = h * (0.94 - Math.pow(t, 1.35) * 0.72);
    g.lineWidth = h * 0.007 * (1 + r());
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w * 0.05, y - h * 0.16, x + w * (0.1 + r() * 0.03), y - h * (0.2 + r() * 0.06));
    g.stroke();
  }
  // Gischtfinger am Kamm
  g.fillStyle = CREAM;
  for (let i = 0; i < 46; i++) {
    const t = i / 45, a = Math.PI * (1.12 + t * 1.12), x = w * (0.4 + Math.cos(a) * 0.125), y = h * (0.27 + Math.sin(a) * 0.235), s = h * (0.014 + r() * 0.03);
    g.beginPath();
    g.arc(x + (r() - 0.5) * 18, y + (r() - 0.5) * 16, s, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.arc(w * (0.36 + r() * 0.3), h * (0.03 + r() * 0.3), h * 0.004 + r() * h * 0.01, 0, 7);
    g.fill();
  }
  drawText(g, 'OMBAK', w * 0.86, h * 0.83, { size: h * 0.15, weight: 0.19, fill: CREAM, slant: 0.15, round: true, wobble: 0.5, shadow: ['#123c46', 0.05, 0.06] });
  erode(g, w, h, 5);
};

/** Gecko, von oben. */
const gecko: Painter = (g, w, h) => {
  const P = (x: number, y: number): [number, number] => [x * w, y * h];
  g.fillStyle = '#d9623a';
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.52, w * 0.4, h * 0.42, -0.2, 0, 7);
  g.fill();
  const shape = (c: string, grow: number): void => {
    g.strokeStyle = g.fillStyle = c;
    g.lineCap = g.lineJoin = 'round';
    for (const [pts, lw] of [
      [[P(0.42, 0.36), P(0.3, 0.3), P(0.24, 0.18)], 0.05], [[P(0.55, 0.32), P(0.66, 0.24), P(0.68, 0.1)], 0.05],
      [[P(0.46, 0.66), P(0.33, 0.7), P(0.26, 0.86)], 0.055], [[P(0.6, 0.62), P(0.72, 0.7), P(0.8, 0.62)], 0.055],
      [[P(0.54, 0.66), P(0.6, 0.86), P(0.76, 0.93), P(0.92, 0.84), P(0.9, 0.74)], 0.045],
    ] as const) {
      g.lineWidth = h * lw + grow;
      curve(g, pts, false);
      g.stroke();
    }
    for (const [x, y] of [[0.24, 0.18], [0.68, 0.1], [0.26, 0.86], [0.8, 0.62]] as const) for (let i = 0; i < 5; i++) {
      const a = i * 1.1 + x * 5;
      g.lineWidth = h * 0.022 + grow * 0.7;
      g.beginPath();
      g.moveTo(...P(x, y));
      g.lineTo(x * w + Math.cos(a) * h * 0.075, y * h + Math.sin(a) * h * 0.075);
      g.stroke();
    }
    curve(g, [P(0.36, 0.1), P(0.44, 0.03), P(0.5, 0.12), P(0.53, 0.24), P(0.6, 0.38), P(0.62, 0.58), P(0.54, 0.72), P(0.44, 0.66), P(0.41, 0.46), P(0.42, 0.3), P(0.36, 0.22)]);
    g.lineWidth = grow * 2 + 2;
    g.fill();
    g.stroke();
  };
  shape(INK, h * 0.026);
  shape('#6fa83e', 0);
  const r = rng(81);
  for (let i = 0; i < 34; i++) {
    g.fillStyle = i % 3 ? '#f0d25a' : '#2f6a3a';
    g.beginPath();
    g.arc(w * (0.45 + r() * 0.13), h * (0.16 + r() * 0.48), h * (0.008 + r() * 0.012), 0, 7);
    g.fill();
  }
  for (const [x, y] of [[0.375, 0.115], [0.475, 0.1]] as const) {
    g.fillStyle = CREAM;
    g.beginPath();
    g.arc(...P(x, y), h * 0.026, 0, 7);
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(...P(x, y), h * 0.008, h * 0.02, 0, 0, 7);
    g.fill();
  }
  erode(g, w, h, 6, 0.8);
};

/** Blätterfries: Monstera, Banane, Strelitzie auf Petrol. */
const daun: Painter = (g, w, h) => {
  const r = rng(91);
  plain(g, w, h, '#1c4a4a');
  for (let i = 0; i < 46; i++) {
    const x = r() * w, y = h * (0.15 + r() * 0.95), s = h * (0.24 + r() * 0.3), a = (r() - 0.5) * 2, c = ['#2f7a52', '#5f9a48', '#1f5f4c', '#8fb457', '#dd8258', '#e4b65a'][Math.floor(r() * (i > 30 ? 6 : 4))]!;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = c;
    if (i % 3 === 0) {
      // Monstera: Herz mit Einschnitten
      curve(g, [[0, 0], [-s * 0.42, -s * 0.12], [-s * 0.46, -s * 0.55], [-s * 0.1, -s * 0.98], [s * 0.1, -s * 0.98], [s * 0.46, -s * 0.55], [s * 0.42, -s * 0.12]]);
      g.fill();
      g.strokeStyle = '#1c4a4a';
      g.lineWidth = s * 0.05;
      for (let k = 0; k < 4; k++) for (const e of [-1, 1]) {
        g.beginPath();
        g.moveTo(e * s * 0.14, -s * (0.22 + k * 0.16));
        g.lineTo(e * s * 0.5, -s * (0.26 + k * 0.19));
        g.stroke();
      }
    } else {
      curve(g, [[0, 0], [-s * 0.17, -s * 0.4], [-s * 0.1, -s * 0.9], [0, -s * 1.1], [s * 0.1, -s * 0.9], [s * 0.17, -s * 0.4]]);
      g.fill();
    }
    g.strokeStyle = 'rgba(240,232,190,0.5)';
    g.lineWidth = Math.max(1.5, s * 0.018);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -s * 0.94);
    g.stroke();
    g.restore();
  }
  erode(g, w, h, 7, 0.9);
};

/** Sonnengesicht zwischen zwei Brettern. */
const matahari: Painter = (g, w, h) => {
  plain(g, w, h, '#e9cfa0');
  const cx = w * 0.5, cy = h * 0.56, R = h * 0.27;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 6.283, a2 = ((i + 1) / 48) * 6.283;
    g.fillStyle = i % 2 ? '#dd6a3c' : '#e8b04a';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
    g.lineTo(cx + Math.cos(a2) * w, cy + Math.sin(a2) * w);
    g.fill();
  }
  g.fillStyle = '#f3dfae';
  g.beginPath();
  g.arc(cx, cy, R * 1.12, 0, 7);
  g.fill();
  g.fillStyle = '#e6943c';
  g.beginPath();
  g.arc(cx, cy, R, 0, 7);
  g.fill();
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = h * 0.016;
  g.lineCap = 'round';
  for (const e of [-1, 1]) {
    g.beginPath();
    g.arc(cx + e * R * 0.38, cy - R * 0.08, R * 0.2, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy + R * 0.18, R * 0.42, 0.25, Math.PI - 0.25);
  g.stroke();
  for (const [e, c, d] of [[-1, TEAL, CREAM], [1, CREAM, TEAL]] as const) {
    g.save();
    g.translate(cx + e * w * 0.34, h * 0.52);
    g.rotate(e * 0.16);
    g.fillStyle = c;
    curve(g, [[0, -h * 0.46], [-h * 0.1, -h * 0.26], [-h * 0.115, h * 0.06], [-h * 0.07, h * 0.4], [h * 0.07, h * 0.4], [h * 0.115, h * 0.06], [h * 0.1, -h * 0.26]]);
    g.fill();
    g.fillStyle = d;
    g.fillRect(-h * 0.105, -h * 0.05, h * 0.21, h * 0.05);
    g.fillRect(-h * 0.105, h * 0.03, h * 0.21, h * 0.02);
    g.strokeStyle = d;
    g.lineWidth = h * 0.007;
    g.beginPath();
    g.moveTo(0, -h * 0.42);
    g.lineTo(0, h * 0.38);
    g.stroke();
    g.restore();
  }
  erode(g, w, h, 8, 0.9);
};

/** Fischschwarm als Fries. */
const ikan: Painter = (g, w, h) => {
  const r = rng(101);
  for (let i = 0; i < 17; i++) {
    const x = w * (0.1 + (i % 4) * 0.26 + r() * 0.06), y = h * (0.1 + Math.floor(i / 4) * 0.2 + r() * 0.05), s = h * (0.13 + r() * 0.05), c = [SEA, ROSE, SUN, TEAL, '#efe3c8'][i % 5]!;
    g.save();
    g.translate(x, y);
    g.rotate((r() - 0.5) * 0.5);
    g.fillStyle = c;
    g.strokeStyle = INK;
    g.lineWidth = h * 0.006;
    curve(g, [[-s, 0], [-s * 0.4, -s * 0.44], [s * 0.4, -s * 0.34], [s * 0.72, 0], [s * 1.15, -s * 0.36], [s * 1.02, 0], [s * 1.15, s * 0.36], [s * 0.72, 0], [s * 0.4, s * 0.34], [-s * 0.4, s * 0.44]]);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(-s * 0.56, -s * 0.08, s * 0.07, 0, 7);
    g.fill();
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(-s * 0.1 + k * s * 0.2, 0, s * 0.24, -1, 1);
      g.stroke();
    }
    g.restore();
  }
  erode(g, w, h, 9);
};

/** Tafel mit Kreideschrift. */
const tafel = (title: string, rows: readonly (readonly [string, string])[], bg = '#23302c', chalk = '#e9e4d3'): Painter => (g, w, h) => {
  plain(g, w, h, '#8a6440');
  g.fillStyle = bg;
  g.fillRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
  drawText(g, title, w / 2, h * 0.14, fit(title, { size: h * 0.1, weight: 0.15, fill: '#f0b14c', round: true, wobble: 0.9 }, w * 0.7));
  rows.forEach(([a, b], i) => {
    const y = h * (0.29 + (i * 0.62) / rows.length), s = Math.min(h * 0.055, w * 0.075);
    drawText(g, a, w * 0.12, y, { size: s, weight: 0.13, fill: i % 3 === 1 ? '#8fc7b2' : chalk, round: true, wobble: 0.8, align: 'left' });
    drawText(g, b, w * 0.8, y, { size: s, weight: 0.13, fill: chalk, round: true, wobble: 0.8 });
  });
  age(g, w, h, 3, 0.4);
};

/** Plakat: Surfwettbewerb, Mondnacht. */
const plakat = (sky: readonly string[], a: string, b: string, kind: 'welle' | 'mond' | 'boot'): Painter => (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  sky.forEach((c, i) => gr.addColorStop(i / (sky.length - 1), c));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = kind === 'mond' ? '#f4edd6' : '#f7dc9a';
  g.beginPath();
  g.arc(w * 0.5, h * 0.42, w * 0.27, 0, 7);
  g.fill();
  g.fillStyle = kind === 'mond' ? '#141c3a' : '#1c4d5c';
  if (kind === 'boot') {
    curve(g, [[w * 0.12, h * 0.5], [w * 0.2, h * 0.62], [w * 0.8, h * 0.62], [w * 0.95, h * 0.42], [w * 0.78, h * 0.55], [w * 0.3, h * 0.56]]);
    g.fill();
    g.fillRect(w * 0.34, h * 0.42, w * 0.3, h * 0.02);
    for (const x of [0.36, 0.61]) g.fillRect(w * x, h * 0.42, w * 0.012, h * 0.15);
  } else {
    curve(g, [[-w * 0.1, h * 1.05], [-w * 0.1, h * 0.6], [w * 0.3, h * 0.5], [w * 0.62, h * 0.4], [w * 0.8, h * 0.52], [w * 0.62, h * 0.56], [w * 0.7, h * 0.66], [w * 1.1, h * 0.66], [w * 1.1, h * 1.05]]);
    g.fill();
  }
  g.fillStyle = kind === 'mond' ? '#0c1226' : '#143a45';
  g.fillRect(0, h * 0.68, w, h * 0.32);
  drawText(g, a, w / 2, h * 0.11, fit(a, { size: h * 0.11, weight: 0.2, fill: '#f7efd8', round: true, slant: 0.1 }, w * 0.84));
  drawText(g, b, w / 2, h * 0.8, fit(b, { size: h * 0.09, weight: 0.17, fill: '#f0b14c', round: true }, w * 0.8));
  for (let i = 0; i < 3; i++) {
    g.fillStyle = 'rgba(247,239,216,0.7)';
    g.fillRect(w * (0.2 + i * 0.06), h * (0.88 + i * 0.025), w * (0.6 - i * 0.12), h * 0.008);
  }
  age(g, w, h, 12, 0.6);
};

/** Fahnenstoff: Farbverlauf mit Welle und senkrechter Schrift. */
const fahne = (c0: string, c1: string, text: string): Painter => (g, w, h) => {
  plain(g, w, h, c0);
  g.fillStyle = c1;
  g.fillRect(0, h * 0.72, w, h * 0.28);
  for (let i = 0; i < 4; i++) wavelet(g, w * 0.5, h * (0.76 + i * 0.05), w * 0.4, c0);
  g.save();
  g.translate(w / 2, h * 0.36);
  g.rotate(-Math.PI / 2);
  drawText(g, text, 0, 0, fit(text, { size: w * 0.56, weight: 0.2, fill: '#f6efdc', round: true, slant: 0.1 }, h * 0.62));
  g.restore();
};

const CANGGU_ART: Readonly<Record<string, Cell>> = {
  ombak: [0, 0, 1400, 420, ombak],
  gecko: [1408, 0, 640, 420, gecko],
  daun: [0, 428, 1024, 420, daun],
  matahari: [1032, 428, 1016, 420, matahari],
  warung: [0, 856, 1020, 204, board('#2a6f6b', 'WARUNG SAWAH', { weight: 0.2, fill: CREAM, round: true, wobble: 0.3, shadow: ['#173f3d', 0.04, 0.05] }, { sub: 'NASI - MIE - KOPI', rim: SUN, seed: 21 })],
  surf: [1028, 856, 1020, 204, board('#e8dcc0', 'PAPAN & SURF', { weight: 0.24, fill: '#c9502f', slant: 0.16, round: true, shadow: ['#e6a73a', 0.045, 0.05] }, { sub: 'SEWA - LES - REPARASI', seed: 22, dx: 0.07, deco: (g, _w, h) => wavelet(g, h * 0.72, h * 0.38, h * 0.36, SEA) })],
  kopi: [0, 1068, 508, 204, board('#5a3826', 'KOPI', { weight: 0.22, fill: '#f0d9a8', round: true, spacing: 0.3 }, { sub: 'TUBRUK - ES - SUSU', rim: '#c99a5c', seed: 23, wood: true })],
  motor: [516, 1068, 508, 204, board('#d8a32e', 'SEWA MOTOR', { weight: 0.22, fill: INK, stretch: 0.8 }, { sub: '24 JAM', rim: INK, seed: 24 })],
  buah: [1032, 1068, 508, 204, board('#7fae4a', 'JUS BUAH', { weight: 0.22, fill: '#fdf4d8', round: true, wobble: 0.5, shadow: [LEAF, 0.05, 0.06] }, { seed: 25, sub: 'MANGGA - NAGA - SIRSAK' })],
  laundry: [1548, 1068, 500, 204, board('#dfe6e0', 'LAUNDRY', { weight: 0.2, fill: '#2b5f9a', stretch: 0.85 }, { sub: 'KILO - EKSPRES', rim: '#2b5f9a', seed: 26 })],
  klub: [0, 1280, 1020, 200, board('#6b4a30', 'SENJA', { weight: 0.15, fill: '#f3e3bd', spacing: 0.75, round: true }, { seed: 27, wood: true, scale: 0.5 })],
  nasi: [1028, 1280, 508, 200, board(RED, 'NASI CAMPUR', { weight: 0.22, fill: '#f6dfa0', stretch: 0.85, round: true }, { rim: '#f6dfa0', seed: 28, sub: 'PEDAS!' })],
  pantai: [1544, 1280, 504, 200, board('#efe3c8', 'PANTAI', { weight: 0.2, fill: TEAL, round: true, wobble: 0.6 }, {
    seed: 29, dx: -0.07, wood: true,
    deco: (g, w, h) => {
      g.fillStyle = '#c9502f';
      g.beginPath();
      g.moveTo(w * 0.8, h * 0.2);
      g.lineTo(w * 0.95, h * 0.5);
      g.lineTo(w * 0.8, h * 0.8);
      g.fill();
    },
  })],
  tafel1: [0, 1488, 380, 560, tafel('MENU', [['NASI GORENG', '35'], ['MIE GORENG', '35'], ['GADO GADO', '30'], ['SATE AYAM', '40'], ['ES KELAPA', '25'], ['KOPI BALI', '15']])],
  tafel2: [388, 1488, 300, 560, tafel('OMBAK', [['PASANG', '16:20'], ['SURUT', '10:05'], ['TINGGI', '1.8'], ['ANGIN', 'TIM']], '#1f3f4a')],
  plakat1: [696, 1488, 330, 560, plakat(['#d9623a', '#e8a04a', '#f3d59a'], 'LOMBA', 'OMBAK PAGI', 'welle')],
  plakat2: [1034, 1488, 330, 560, plakat(['#1c2f5a', '#5a4a7a', '#c96a6a'], 'MUSIK', 'MALAM SABTU', 'mond')],
  fahne1: [1372, 1488, 140, 560, fahne('#c9502f', '#e6a73a', 'OMBAK')],
  fahne2: [1520, 1488, 140, 560, fahne('#1d6a70', '#7cc3bb', 'LES SURF')],
  ikan: [1668, 1488, 380, 560, ikan],
};

// --- Koh Phangan --------------------------------------------------------------------------------------------------------

/** Kennt das Gerät thailändische Schrift? Vergleicht zwei verschiedene Zeichen: fehlende sehen gleich aus. */
let thaiOk: boolean | null = null;
const THAI = '"Noto Sans Thai", "Sukhumvit Set", Thonburi, "Leelawadee UI", "Noto Looped Thai", Tahoma, sans-serif';
function hasThai(): boolean {
  if (thaiOk !== null) return thaiOk;
  const px = (ch: string): string => {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    const g = c.getContext('2d', { willReadFrequently: true }) as G2;
    g.font = `700 28px ${THAI}`;
    g.fillText(ch, 6, 30);
    return g.getImageData(0, 0, 40, 40).data.join();
  };
  return (thaiOk = px('ก') !== px('ฟ') && px('ก') !== px('\u0e7f'));
}

/** Schild mit thailändischem Wort, darunter die Umschrift oder Übersetzung. */
const thai = (bg: string, ink: string, word: string, latin: string, o: { rim?: string; seed?: number; deco?: Painter; neon?: boolean } = {}): Painter => (g, w, h) => {
  plain(g, w, h, bg);
  o.deco?.(g, w, h);
  if (o.rim) {
    g.strokeStyle = o.rim;
    g.lineWidth = h * 0.045;
    g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
  }
  if (hasThai()) {
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    let s = h * 0.56;
    g.font = `700 ${s}px ${THAI}`;
    const m = g.measureText(word).width;
    if (m > w * 0.8) s *= (w * 0.8) / m;
    g.font = `700 ${s}px ${THAI}`;
    g.fillText(word, w / 2, h * 0.62);
    drawText(g, latin, w / 2, h * 0.82, fit(latin, { size: h * 0.13, weight: 0.17, fill: ink, spacing: 0.3 }, w * 0.8));
  } else drawText(g, latin, w / 2, h / 2, fit(latin, { size: h * 0.5, weight: 0.2, fill: ink, round: true }, w * 0.8));
  if (!o.neon) age(g, w, h, o.seed ?? 4, 0.5);
};

/** Tintenfisch über dem Markt. */
const krake: Painter = (g, w, h) => {
  const r = rng(131);
  g.fillStyle = '#1b3f5c';
  curve(g, [[w * 0.02, h * 0.5], [w * 0.1, h * 0.08], [w * 0.5, h * 0.02], [w * 0.92, h * 0.1], [w * 0.98, h * 0.55], [w * 0.88, h * 0.95], [w * 0.5, h * 0.99], [w * 0.1, h * 0.92]]);
  g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const e = i < 4 ? -1 : 1, k = i % 4, x0 = w * (0.5 + e * (0.02 + k * 0.025)), y0 = h * 0.52;
    for (const [c, lw] of [[INK, 0.11], ['#e0674a', 0.085]] as const) {
      const pts: [number, number][] = [[x0, y0], [x0 + e * w * (0.06 + k * 0.05), h * (0.7 + (k % 2) * 0.12)], [x0 + e * w * (0.14 + k * 0.08), h * (0.62 - k * 0.08)], [x0 + e * w * (0.2 + k * 0.08), h * (0.85 - k * 0.14)], [x0 + e * w * (0.26 + k * 0.05), h * (0.66 - k * 0.12)]];
      g.strokeStyle = c;
      g.lineWidth = h * lw * (1 - k * 0.08);
      curve(g, pts, false);
      g.stroke();
      if (c !== INK) for (let j = 0; j < 9; j++) {
        const t = j / 9, p = pts[Math.floor(t * 4)]!, q = pts[Math.floor(t * 4) + 1]!, f = (t * 4) % 1;
        g.fillStyle = '#f3c9a4';
        g.beginPath();
        g.arc(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, h * 0.013, 0, 7);
        g.fill();
      }
    }
  }
  for (const [c, q] of [[INK, 1.06], ['#e0674a', 1]] as const) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.33, w * 0.1 * q, h * 0.27 * q, 0, 0, 7);
    g.fill();
  }
  for (const e of [-1, 1]) {
    g.fillStyle = CREAM;
    g.beginPath();
    g.arc(w * (0.5 + e * 0.045), h * 0.42, h * 0.055, 0, 7);
    g.fill();
    g.fillStyle = INK;
    g.fillRect(w * (0.5 + e * 0.045) - h * 0.035, h * 0.41, h * 0.07, h * 0.02);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(180,220,220,0.5)';
    g.beginPath();
    g.arc(w * r(), h * (0.1 + r() * 0.8), h * (0.004 + r() * 0.012), 0, 7);
    g.fill();
  }
  erode(g, w, h, 11, 0.8);
};

/** Longtail vor Kalkfelsen im Abendlicht. */
const bucht: Painter = (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h * 0.62);
  for (const [t, c] of [[0, '#4a5f9a'], [0.5, '#d98a72'], [1, '#f4cf8a']] as const) gr.addColorStop(t, c);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h * 0.62);
  g.fillStyle = '#fbe9b8';
  g.beginPath();
  g.arc(w * 0.62, h * 0.52, h * 0.13, 0, 7);
  g.fill();
  const r = rng(141);
  for (const [x, s, c] of [[0.12, 0.5, '#4f6a6a'], [0.3, 0.34, '#6a8078'], [0.86, 0.56, '#3f5a58']] as const) {
    g.fillStyle = c;
    curve(g, [[w * (x - 0.1), h * 0.64], [w * (x - 0.08), h * (0.62 - s * 0.7)], [w * (x - 0.02), h * (0.62 - s)], [w * (x + 0.05), h * (0.62 - s * 0.9)], [w * (x + 0.09), h * (0.62 - s * 0.4)], [w * (x + 0.1), h * 0.64]]);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 26; i++) {
      const u = r(), v = r();
      g.fillStyle = i % 3 ? 'rgba(18,34,40,0.35)' : 'rgba(240,170,130,0.3)';
      g.fillRect(w * (x - 0.1 + 0.2 * u), h * (0.62 - s * v), w * (0.004 + 0.006 * r()), h * s * (0.08 + 0.2 * r()));
    }
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2f5a3f' : '#46714a'; g.beginPath(); g.ellipse(w * (x - 0.09 + 0.18 * r()), h * (0.62 - s * (0.55 + 0.42 * r())), w * 0.014, h * 0.02, 0, 0, 7); g.fill(); }
    g.restore();
  }
  g.fillStyle = '#1f6f7f';
  g.fillRect(0, h * 0.62, w, h * 0.38);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = r() < 0.4 ? 'rgba(250,215,150,0.6)' : 'rgba(120,190,190,0.5)';
    g.fillRect(w * r(), h * (0.63 + r() * 0.36), w * (0.01 + r() * 0.05), h * 0.007);
  }
  g.fillStyle = '#5a2f24';
  curve(g, [[w * 0.3, h * 0.72], [w * 0.36, h * 0.82], [w * 0.62, h * 0.82], [w * 0.75, h * 0.56], [w * 0.62, h * 0.74], [w * 0.4, h * 0.75]]);
  g.fill();
  g.fillStyle = '#e0503c';
  g.fillRect(w * 0.42, h * 0.6, w * 0.13, h * 0.025);
  g.fillStyle = INK;
  for (const x of [0.43, 0.535]) g.fillRect(w * x, h * 0.61, w * 0.005, h * 0.14);
  // Mit der Rolle gemalt: ungleicher Rand mit Bahnen und Läufern statt eines glatten Rechtecks
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  // Vier Seiten, jede als feiner, langsam wandernder Rand; dazu trockene Borstenspuren
  for (let seite = 0; seite < 4; seite++) {
    const quer = seite < 2, lang = quer ? w : h, tief = quer ? h : w, n = Math.round(lang / 3);
    let t = 0.03, ziel = 0.03;
    for (let i = 0; i < n; i++) {
      if (r() < 0.045) ziel = 0.008 + 0.055 * r() * r();
      t += (ziel - t) * 0.22;
      const d = tief * t * (quer ? 1 : 0.6) + 2.5 * r(), u = (i / n) * lang, b = lang / n + 0.6, q = seite % 2 ? tief - d : 0;
      if (quer) g.fillRect(u, q, b, d); else g.fillRect(q, u, d, b);
      if (quer && r() < 0.12) { const l = tief * 0.04 * r(); g.fillRect(u, seite % 2 ? tief - d - l : d, b * 0.6, l); }
      else if (!quer && r() < 0.1) { g.beginPath(); g.ellipse(seite % 2 ? tief - d : d, u, 3 + 9 * r(), 2 + 4 * r(), r() * 3, 0, 7); g.fill(); }
    }
  }
  g.restore();
  erode(g, w, h, 12, 0.7);
};

const kiste = (bg: string, a: string, b: string): Painter => (g, w, h) => {
  // Containerbeschriftung: nur Schrift, der Lack scheint durch.
  drawText(g, a, w * 0.5, h * 0.33, fit(a, { size: h * 0.44, weight: 0.2, fill: bg, stretch: 0.9 }, w * 0.9));
  drawText(g, b, w * 0.5, h * 0.78, fit(b, { size: h * 0.18, weight: 0.17, fill: bg, spacing: 0.3 }, w * 0.7));
  erode(g, w, h, 13, 1.4);
};

/** Aufbau der Fähre: Fensterband mit Türen, wiederholbar. */
const kabine: Painter = (g, w, h) => {
  plain(g, w, h, '#e9e6dc');
  for (let i = 0; i < 9; i++) {
    const x = w * (0.02 + i * 0.109), door = i === 4;
    g.fillStyle = '#243440';
    g.beginPath();
    g.roundRect(x, h * 0.2, w * 0.08, h * (door ? 0.76 : 0.42), h * 0.05);
    g.fill();
    g.fillStyle = 'rgba(255,214,140,0.55)';
    if (i % 3 !== 1) g.fillRect(x + w * 0.01, h * 0.26, w * 0.06, h * 0.3);
  }
  g.fillStyle = '#c9402f';
  g.fillRect(0, h * 0.05, w, h * 0.05);
  age(g, w, h, 14, 0.7);
};

const PHANGAN_ART: Readonly<Record<string, Cell>> = {
  krake: [0, 0, 1020, 420, krake],
  bucht: [1028, 0, 1020, 420, bucht],
  talat: [0, 428, 1020, 220, thai('#b5302a', '#ffe08a', 'ตลาด', 'TALAT - NIGHT MARKET', { rim: '#ffe08a', neon: true })],
  tharuea: [1028, 428, 1020, 220, thai('#1f4f7a', '#f2ead6', 'ท่าเรือ', 'PIER - FERRY', { rim: '#f2ead6', seed: 31 })],
  kafae: [0, 656, 504, 220, thai('#5a3826', '#f3d79a', 'กาแฟ', 'KAFAE', { rim: '#c99a5c', seed: 32 })],
  ahan: [512, 656, 504, 220, thai('#d9822a', '#fff3d2', 'อาหาร', 'FOOD', { seed: 33, neon: true })],
  phonlamai: [1024, 656, 504, 220, thai('#3f8a4a', '#fdf4c8', 'ผลไม้', 'FRUIT', { rim: '#fdf4c8', seed: 34 })],
  pla: [1536, 656, 512, 220, thai('#1d6a80', '#f4ecd2', 'ปลา', 'SEAFOOD', { seed: 35, deco: (g, w, h) => wavelet(g, w * 0.14, h * 0.45, h * 0.2, '#7cc3d0') })],
  nam: [0, 884, 504, 200, thai('#d8486a', '#fff1dc', 'น้ำ', 'SMOOTHIE', { seed: 36, neon: true })],
  khao: [512, 884, 504, 200, thai('#e6c23a', '#7a2418', 'ข้าว', 'RICE', { rim: '#7a2418', seed: 37 })],
  nuat: [1024, 884, 504, 200, thai('#6a4a8a', '#f7e6f2', 'นวด', 'MASSAGE', { seed: 38 })],
  tickets: [1536, 884, 512, 200, board('#f2ead6', 'TICKETS', { weight: 0.22, fill: '#1f4f7a', stretch: 0.9 }, { rim: '#1f4f7a', seed: 39 })],
  buehne: [0, 1092, 1020, 240, board('#241c3a', 'MOON STAGE', { weight: 0.18, fill: '#ffe2a0', round: true, slant: 0.1, shadow: ['#d8486a', 0.05, 0.05] }, {
    seed: 40, deco: (g, w, h) => {
      const r = rng(151);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,240,210,${0.2 + r() * 0.7})`;
        g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3);
      }
      g.fillStyle = '#f4edd6';
      g.beginPath();
      g.arc(w * 0.1, h * 0.36, h * 0.2, 0, 7);
      g.fill();
      g.fillStyle = '#241c3a';
      g.beginPath();
      g.arc(w * 0.125, h * 0.3, h * 0.17, 0, 7);
      g.fill();
    },
  })],
  kabine: [1028, 1092, 1020, 240, kabine],
  kiste1: [0, 1340, 700, 230, kiste('#f2ead6', 'ISLA', 'SAMUI - PHANGAN - 40218')],
  kiste2: [708, 1340, 700, 230, kiste('#f2ead6', 'NAVA 7', 'CARGO - 88 104 3')],
  kiste3: [1416, 1340, 632, 230, kiste('#2a2620', 'ANDA', 'MAX 30 480 KG')],
  tafel1: [0, 1580, 340, 468, tafel('MENU', [['PAD THAI', '60'], ['SOM TAM', '50'], ['MANGO RICE', '80'], ['SATAY', '20'], ['COCONUT', '40']])],
  tafel2: [348, 1580, 340, 468, tafel('BOATS', [['KOH TAO', '10:30'], ['SAMUI', '12:00'], ['HAAD YUAN', '13:15'], ['SURAT', '17:45']], '#1f3a4f')],
  plakat1: [696, 1580, 300, 468, plakat(['#141c3a', '#3a2f6a', '#c9567a'], 'MOONLIT', 'BEACH NIGHT', 'mond')],
  plakat2: [1004, 1580, 300, 468, plakat(['#d9623a', '#f0a85a', '#f8dfa8'], 'LONGTAIL', 'ISLAND TOUR', 'boot')],
  hemd1: [1312, 1580, 230, 228, (g, w, h) => {
    plain(g, w, h, '#2f7f8a');
    wavelet(g, w / 2, h * 0.4, w * 0.3, CREAM);
  }],
  hemd2: [1550, 1580, 230, 228, (g, w, h) => {
    plain(g, w, h, '#d8486a');
    drawText(g, 'PHANGAN', w / 2, h / 2, fit('PHANGAN', { size: h * 0.2, weight: 0.22, fill: CREAM, round: true }, w * 0.8));
  }],
  hemd3: [1788, 1580, 260, 228, (g, w, h) => {
    plain(g, w, h, '#f2ead6');
    g.fillStyle = '#e6943c';
    g.beginPath();
    g.arc(w / 2, h / 2, h * 0.24, 0, 7);
    g.fill();
  }],
  warnung: [1312, 1816, 736, 110, (g, w, h) => {
    plain(g, w, h, '#e2b02c');
    g.fillStyle = '#24211c';
    for (let x = -h; x < w; x += h * 0.9) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + h, 0);
      g.lineTo(x + h * 1.45, 0);
      g.lineTo(x + h * 0.45, h);
      g.fill();
    }
    erode(g, w, h, 15, 2);
  }],
  hafen: [1312, 1934, 736, 114, board('#f2ead6', 'KEEP CLEAR', { weight: 0.22, fill: RED, stretch: 0.9 }, { rim: RED, seed: 41 })],
};

const ART: Readonly<Record<Place, Readonly<Record<string, Cell>>>> = { canggu: CANGGU_ART, phangan: PHANGAN_ART };
export type CangguArt = 'ombak' | 'gecko' | 'daun' | 'matahari' | 'warung' | 'surf' | 'kopi' | 'motor' | 'buah' | 'laundry' | 'klub' | 'nasi' | 'pantai' | 'tafel1' | 'tafel2' | 'plakat1' | 'plakat2' | 'fahne1' | 'fahne2' | 'ikan';
export type PhanganArt = 'krake' | 'bucht' | 'talat' | 'tharuea' | 'kafae' | 'ahan' | 'phonlamai' | 'pla' | 'nam' | 'khao' | 'nuat' | 'tickets' | 'buehne' | 'kabine' | 'kiste1' | 'kiste2' | 'kiste3' | 'tafel1' | 'tafel2' | 'plakat1' | 'plakat2' | 'hemd1' | 'hemd2' | 'hemd3' | 'warnung' | 'hafen';

export const createPlaceAtlas = (place: Place): Texture => createCellAtlas(`ort:${place}`, ART[place]);

export function placeUv(place: Place, name: string): UvRect {
  const c = ART[place][name];
  if (!c) throw new Error(`look: Bild ${name} fehlt in ${place}`);
  const [x, y, w, h] = c;
  return [(x + 1) / ATLAS, 1 - (y + h - 1) / ATLAS, (x + w - 1) / ATLAS, 1 - (y + 1) / ATLAS];
}

export const placeAspect = (place: Place, name: string): number => ART[place][name]![2] / ART[place][name]![3];

const matOf = (place: Place, cut: boolean): LookId => (place === 'canggu' ? (cut ? 'maleC' : 'schildC') : cut ? 'maleP' : 'schildP');

/** Bild auf vier freie Ecken (unten links, unten rechts, oben rechts, oben links). */
export function placeQuad(k: Kit, place: Place, name: string, p: readonly [P3, P3, P3, P3], o: { cut?: boolean; tint?: Tint; uv?: UvRect } = {}): void {
  const uv = o.uv ?? placeUv(place, name);
  k.poly(matOf(place, o.cut ?? false), p, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], o.tint ?? '#ffffff');
}

/** Schild mit Kasten, Mitte a, Unterkante y; gibt die Höhe zurück. */
export function placeSign(k: Kit, place: Place, f: Frame, a: number, y: number, w: number, name: string, o: { d?: number; thick?: number; side?: Tint; glow?: number } = {}): number {
  const h = w / placeAspect(place, name), d = o.d ?? 0.02, D = d + (o.thick ?? 0.07);
  k.box('teak', f, a - w / 2 - 0.03, a + w / 2 + 0.03, y - 0.03, y + h + 0.03, d, D - 0.004, o.side ?? '#6f5238', '');
  placeQuad(k, place, name, [f.p(a - w / 2, y, D), f.p(a + w / 2, y, D), f.p(a + w / 2, y + h, D), f.p(a - w / 2, y + h, D)]);
  return h;
}

/** Wandmalerei: Mitte a, Unterkante y. */
export function mural(k: Kit, place: Place, f: Frame, a: number, y: number, w: number, name: string, o: { h?: number; tint?: Tint; d?: number } = {}): void {
  const h = o.h ?? w / placeAspect(place, name), d = o.d ?? 0.014;
  placeQuad(k, place, name, [f.p(a - w / 2, y, d), f.p(a + w / 2, y, d), f.p(a + w / 2, y + h, d), f.p(a - w / 2, y + h, d)], { cut: true, ...(o.tint ? { tint: o.tint } : {}) });
}
