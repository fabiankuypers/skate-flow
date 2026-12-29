/** src/look/artTropen.ts: gemalte Felder des Tropen-Laubatlas (2048²). Eigene Arbeit, entsteht beim Start auf einem Canvas. */

import { rng } from './noise';

type G2 = CanvasRenderingContext2D;
type Cell = readonly [x: number, y: number, w: number, h: number, paint: (g: G2, w: number, h: number) => void];

const pick = (r: () => number, l: readonly string[]): string => l[Math.floor(r() * l.length)] as string;

/** Kokoswedel: lange, hängende Fiedern, helle Mittelrippe. Fuß unten Mitte. */
function coco(cols: readonly string[], rib: string, seed: number, gaps: number) {
  return (g: G2, w: number, h: number): void => {
    const r = rng(seed), n = 82;
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = h * (0.93 - t * 0.9);
      const len = w * 0.49 * Math.pow(Math.sin(Math.PI * (0.13 + t * 0.83)), 0.5);
      for (const s of [-1, 1]) {
        if (r() < gaps) continue;
        const l = len * (0.82 + r() * 0.2), rise = h * (0.075 - t * 0.02) * (0.7 + r() * 0.6);
        const x1 = w / 2 + s * l, y1 = y - rise * 0.55 + h * 0.02 * r(), k = w * (0.011 + 0.006 * r());
        g.fillStyle = pick(r, cols);
        g.beginPath();
        g.moveTo(w / 2, y + k);
        g.quadraticCurveTo(w / 2 + s * l * 0.45, y - rise * 0.75 + k, x1, y1);
        g.quadraticCurveTo(w / 2 + s * l * 0.45, y - rise * 0.75 - k * 1.3, w / 2, y - k);
        g.fill();
        g.strokeStyle = 'rgba(30,38,12,0.28)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + s * l * 0.45, y - rise * 0.75, x1, y1);
        g.stroke();
      }
    }
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, rib);
    gr.addColorStop(1, cols[0] as string);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w * 0.475, h);
    g.lineTo(w * 0.497, h * 0.03);
    g.lineTo(w * 0.503, h * 0.03);
    g.lineTo(w * 0.525, h);
    g.fill();
  };
}

/** Bananenblatt: breite Spreite, quer eingerissen. */
function banana(g: G2, w: number, h: number): void {
  const r = rng(503), n = 64;
  for (const s of [-1, 1]) {
    let tear = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, t2 = (i + 1.25) / n;
      const wid = (u: number): number => w * 0.46 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.93)), 0.42);
      const y = h * (0.88 - t * 0.85), y2 = h * (0.88 - t2 * 0.85);
      if (r() < 0.16) tear = 1.4 + r() * 3;
      const gap = tear > 1 ? h * 0.007 * r() : 0, dip = h * 0.035;
      tear *= 0.3;
      const c = 0.85 + r() * 0.28;
      const gr = g.createLinearGradient(w / 2, 0, w / 2 + s * w * 0.46, 0);
      gr.addColorStop(0, `rgb(${Math.round(124 * c)},${Math.round(150 * c)},${Math.round(62 * c)})`);
      gr.addColorStop(0.75, `rgb(${Math.round(84 * c)},${Math.round(122 * c)},${Math.round(44 * c)})`);
      gr.addColorStop(1, r() < 0.2 ? '#9a8648' : `rgb(${Math.round(100 * c)},${Math.round(126 * c)},${Math.round(50 * c)})`);
      g.fillStyle = gr;
      const e = wid(t) * (1 - r() * 0.04), e2 = wid(Math.min(1, t2)) * (1 - r() * 0.04);
      g.beginPath();
      g.moveTo(w / 2, y);
      g.lineTo(w / 2 + s * e, y - dip - gap);
      g.lineTo(w / 2 + s * e2, y2 - dip + gap);
      g.lineTo(w / 2, y2);
      g.fill();
      g.strokeStyle = 'rgba(210,220,140,0.16)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(w / 2, y);
      g.lineTo(w / 2 + s * e * 0.96, y - dip);
      g.stroke();
    }
  }
  g.fillStyle = '#c3c47e';
  g.beginPath();
  g.moveTo(w * 0.465, h);
  g.lineTo(w * 0.495, h * 0.03);
  g.lineTo(w * 0.505, h * 0.03);
  g.lineTo(w * 0.535, h);
  g.fill();
}

/** Farnwedel: doppelt gefiedert, spitz zulaufend. */
function fern(g: G2, w: number, h: number): void {
  const r = rng(601);
  g.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const t = i / 39, y = h * (0.9 - t * 0.87), l = w * 0.46 * Math.pow(1 - t, 0.75) * Math.min(1, 0.45 + t * 5);
    for (const s of [-1, 1]) {
      const col = pick(r, ['#5d7a2f', '#6f8f3a', '#4b6627', '#83a047']);
      const m = Math.max(4, Math.round(l / 13));
      for (let j = 1; j <= m; j++) {
        const u = j / m, x = w / 2 + s * l * u, yy = y - h * 0.045 * u * u - h * 0.012 * u;
        const q = h * 0.0135 * (1.15 - u * 0.8);
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x, yy, 7.5, q, s * 0.25, 0, 7);
        g.fill();
      }
      g.strokeStyle = '#5a6a2c';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w / 2, y);
      g.quadraticCurveTo(w / 2 + s * l * 0.5, y - h * 0.018, w / 2 + s * l, y - h * 0.057);
      g.stroke();
    }
  }
  g.strokeStyle = '#8a8a48';
  g.lineWidth = w * 0.018;
  g.beginPath();
  g.moveTo(w / 2, h);
  g.lineTo(w / 2, h * 0.04);
  g.stroke();
}

/** Blattrosette einer Frangipani, von oben, mit Blütenbüschel. */
function frangi(petal: string, heart: string, seed: number) {
  return (g: G2, w: number, h: number): void => {
    const r = rng(seed), cx = w / 2, cy = h / 2;
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996 + r() * 0.3, l = w * (0.33 + r() * 0.13), k = w * 0.062;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      const gr = g.createLinearGradient(0, 0, l, 0);
      gr.addColorStop(0, '#6f8a3c');
      gr.addColorStop(1, pick(r, ['#4f6f2c', '#5d7c33', '#45622a']));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(w * 0.03, 0);
      g.bezierCurveTo(l * 0.4, -k * 1.1, l * 0.8, -k * 1.2, l, 0);
      g.bezierCurveTo(l * 0.8, k * 1.2, l * 0.4, k * 1.1, w * 0.03, 0);
      g.fill();
      g.strokeStyle = 'rgba(190,205,120,0.7)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w * 0.03, 0);
      g.lineTo(l * 0.95, 0);
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.283, d = w * 0.13 * Math.sqrt(r()), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = w * 0.052;
      for (let j = 0; j < 5; j++) {
        const b = (j / 5) * 6.283 + a;
        const gr = g.createRadialGradient(x, y, 0, x, y, s * 1.5);
        gr.addColorStop(0.1, heart);
        gr.addColorStop(0.6, petal);
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(x + Math.cos(b) * s * 0.72, y + Math.sin(b) * s * 0.72, s * 0.78, s * 0.46, b + 0.25, 0, 7);
        g.fill();
      }
    }
  };
}

function rice(cols: readonly string[], ears: string | null, seed: number) {
  return (g: G2, w: number, h: number): void => {
    const r = rng(seed);
    for (let i = 0; i < 130; i++) {
      const x = w * (0.5 + (r() - 0.5) * 0.72), l = h * (0.5 + r() * 0.45), b = (x / w - 0.5) * w * 0.34 + (r() - 0.5) * w * 0.2, k = 3 + r() * 3.5;
      g.fillStyle = pick(r, cols);
      g.beginPath();
      g.moveTo(x - k, h);
      g.quadraticCurveTo(x + b * 0.15 - k * 0.5, h - l * 0.7, x + b, h - l);
      g.quadraticCurveTo(x + b * 0.15 + k, h - l * 0.7, x + k, h);
      g.fill();
      if (ears && r() < 0.5) {
        g.fillStyle = ears;
        for (let j = 0; j < 9; j++) {
          g.beginPath();
          g.ellipse(x + b + Math.sign(b) * j * 4 + (r() - 0.5) * 7, h - l + j * j * 1.1, 6, 3.4, 1.1, 0, 7);
          g.fill();
        }
      }
    }
  };
}

/** Niedriges Großlaub: herzförmige und geschlitzte Blätter auf Stielen. */
function broad(g: G2, w: number, h: number): void {
  const r = rng(701);
  const leaves = Array.from({ length: 15 }, (_, i) => ({ x: w * (0.2 + 0.6 * r()), y: h * (0.2 + 0.5 * (i / 15) + r() * 0.1), s: w * (0.14 + r() * 0.07), a: (r() - 0.5) * 1.6 }));
  for (const l of leaves) {
    g.strokeStyle = '#6d7a3c';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(w / 2 + (l.x - w / 2) * 0.25, h);
    g.quadraticCurveTo(l.x * 0.7 + w * 0.15, h * 0.75, l.x, l.y);
    g.stroke();
  }
  for (const l of leaves) {
    g.save();
    g.translate(l.x, l.y);
    g.rotate(l.a);
    const gr = g.createLinearGradient(0, -l.s, 0, l.s);
    gr.addColorStop(0, pick(r, ['#6f933a', '#5c8234']));
    gr.addColorStop(1, pick(r, ['#3f6127', '#4a6d2c', '#35531f']));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -l.s * 0.55);
    g.bezierCurveTo(l.s * 0.7, -l.s * 1.1, l.s * 1.15, -l.s * 0.1, 0, l.s * 1.15);
    g.bezierCurveTo(-l.s * 1.15, -l.s * 0.1, -l.s * 0.7, -l.s * 1.1, 0, -l.s * 0.55);
    g.fill();
    g.strokeStyle = 'rgba(196,212,130,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -l.s * 0.5);
    g.lineTo(0, l.s);
    for (const s of [-1, 1]) for (const t of [-0.3, 0.05, 0.4]) {
      g.moveTo(0, l.s * t);
      g.lineTo(s * l.s * (0.62 - Math.max(0, t) * 0.7), l.s * (t + 0.22));
    }
    g.stroke();
    g.restore();
  }
}

/** Waldrand aus der Ferne: Ballen aus Laub, oben unregelmäßig, dazwischen Stämme und Palmkronen. */
function jungle(g: G2, w: number, h: number): void {
  const r = rng(811);
  // Zu beiden Seiten läuft der Waldrand rund aus, damit gestaffelte Karten keine senkrechten Kanten zeigen.
  const end = (x: number): number => Math.pow(Math.abs(x / w - 0.5) * 2, 5) * 0.5;
  const top = (x: number): number => h * (end(x) + 0.34 + 0.13 * Math.sin((x / w) * 6.283 * 2 + 1) + 0.08 * Math.sin((x / w) * 6.283 * 5));
  g.fillStyle = '#26331a';
  g.beginPath();
  g.moveTo(w * 0.05, h);
  for (let x = w * 0.05; x <= w * 0.95; x += 8) g.lineTo(x, Math.min(h, top(x) + h * 0.1));
  g.lineTo(w * 0.95, h);
  g.fill();
  for (let i = 0; i < 420; i++) {
    const x = w * (0.05 + 0.9 * r()), base = top(x), y = base + (h * 0.92 - base) * Math.pow(i / 420, 0.8), s = h * (0.035 + 0.05 * r());
    const lum = 1.15 - ((y - base) / h) * 0.75;
    const c = [[74, 98, 40], [92, 116, 50], [58, 84, 34], [104, 118, 54]][Math.floor(r() * 4)] as [number, number, number];
    for (let j = 0; j < 26; j++) {
      const a = r() * 6.283, d = s * Math.sqrt(r()), hi = lum * (0.72 + 0.5 * (0.5 - (Math.sin(a) * d) / s / 2));
      {
        g.fillStyle = `rgb(${Math.round(c[0] * hi)},${Math.round(c[1] * hi)},${Math.round(c[2] * hi)})`;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, s * 0.2, s * 0.1, r() * 3.1, 0, 7);
        g.fill();
      }
    }
  }
}

/** Ferne Kokoskrone. */
function crown(g: G2, w: number, h: number): void {
  const r = rng(907), cx = w / 2, cy = h * 0.42;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + r() * 0.15, l = w * (0.4 + r() * 0.07), up = Math.sin(a);
    const x = cx + Math.cos(a) * l, y = cy + up * l * 0.62 + h * (up > -0.4 ? 0.13 : 0.02);
    const mx = cx + Math.cos(a) * l * 0.55, my = cy + up * l * 0.5 - h * 0.05;
    const col = pick(r, ['#5d7a34', '#6c8a3c', '#4c662b', '#80924a']);
    for (let k = 2; k < 22; k++) {
      const t = k / 22, q = 1 - t, bx = q * q * cx + 2 * q * t * mx + t * t * x, by = q * q * cy + 2 * q * t * my + t * t * y;
      g.strokeStyle = col;
      g.lineWidth = 4.5;
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(bx, by);
        g.lineTo(bx + s * 9 + Math.cos(a) * 10, by + 30 * (1 - t * 0.55));
      }
      g.stroke();
    }
  }
}

/** Bougainvillea: dichte Blätter, darüber Hochblätter in Büscheln. */
function bougain(g: G2, w: number, h: number): void {
  const r = rng(977);
  const dab = (cols: readonly string[], n: number, s: number, edge: number, lumps: readonly (readonly [number, number, number])[]): void => {
    for (let i = 0; i < n; i++) {
      const l = lumps[Math.floor(r() * lumps.length)]!, a = r() * 6.283, d = l[2] * Math.sqrt(r());
      const x = l[0] + Math.cos(a) * d, y = l[1] + Math.sin(a) * d;
      if (Math.min(x, w - x, y, h - y) < edge) continue;
      g.fillStyle = pick(r, cols);
      g.beginPath();
      g.ellipse(x, y, s, s * 0.62, r() * 6.28, 0, 7);
      g.fill();
    }
  };
  const all = Array.from({ length: 26 }, () => [w * (0.14 + r() * 0.72), h * (0.14 + r() * 0.72), w * 0.12] as const);
  dab(['#4c672c', '#5f7d36', '#3a5222'], 1300, 11, 12, all);
  dab(['#c42f78', '#d8478e', '#a92366', '#e068a4'], 900, 10, 16, all.slice(0, 14));
}

export const TROPEN: Readonly<Record<string, Cell>> = {
  coco: [0, 0, 512, 1024, coco(['#6a8238', '#7f9644', '#587030', '#93a452'], '#b9ab62', 401, 0.03)],
  cocoDry: [512, 0, 512, 1024, coco(['#a5824c', '#bb9a62', '#8a6a3c'], '#b08d58', 402, 0.3)],
  banana: [1024, 0, 512, 1024, banana],
  fern: [1536, 0, 512, 1024, fern],
  frangi: [0, 1024, 512, 512, frangi('#f6efdc', '#f0b93a', 501)],
  rice: [512, 1024, 512, 512, rice(['#7f9c3c', '#95b04a', '#6a8832', '#a9b958'], null, 551)],
  riceGold: [1024, 1024, 512, 512, rice(['#a8a04a', '#bfae58', '#8d9440', '#c9b96c'], '#cfae5a', 552)],
  broad: [1536, 1024, 512, 512, broad],
  jungle: [0, 1536, 1024, 512, jungle],
  cocoFar: [1024, 1536, 512, 512, crown],
  bougain: [1536, 1536, 512, 512, bougain],
};
export type TropicLeaf = 'coco' | 'cocoDry' | 'banana' | 'fern' | 'frangi' | 'rice' | 'riceGold' | 'broad' | 'jungle' | 'cocoFar' | 'bougain';
