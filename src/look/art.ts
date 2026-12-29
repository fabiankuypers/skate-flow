/**
 * src/look/art.ts: eigene Grafik als Atlanten, beim Laden auf Canvas gezeichnet: Schilder, Plakate, Graffiti,
 * Fahrbahnmarkierungen, Flecken, Blätter, Gräser und das Innere der Läden. Namen und Motive sind für Arroyo erfunden.
 */

import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture } from 'three';
import { TROPEN, type TropicLeaf } from './artTropen';
import { drawText, textWidth, type TextStyle } from './glyphs';
import { rng } from './noise';

export type G2 = CanvasRenderingContext2D;
export type Painter = (g: G2, w: number, h: number) => void;
/** Atlasfeld in Pixeln (2048 x 2048), y nach unten. */
export type Cell = readonly [x: number, y: number, w: number, h: number, paint: Painter];

export const ATLAS = 2048;

const TEAL = '#1f5a5c', CREAM = '#efe2c4', RED = '#a93b30', INK = '#26241f';

export function plain(g: G2, w: number, h: number, bg: string): void {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
}

/** Abgeblätterte und ausgeblichene Stellen, damit nichts druckfrisch aussieht. */
export function age(g: G2, w: number, h: number, seed: number, amount: number): void {
  const r = rng(seed);
  for (let i = 0; i < (w * h * amount) / 900; i++) {
    const x = r() * w, y = r() * h, s = 0.6 + r() * r() * 5;
    g.fillStyle = r() < 0.6 ? 'rgba(214,200,172,0.28)' : 'rgba(52,40,28,0.22)';
    g.beginPath();
    g.ellipse(x, y, s, s * (0.4 + r()), r() * 3, 0, 7);
    g.fill();
  }
  for (let i = 0; i < w / 26; i++) {
    const x = r() * w, l = h * (0.2 + r() * 0.7), gr = g.createLinearGradient(0, 0, 0, l);
    gr.addColorStop(0, 'rgba(66,48,32,0.25)');
    gr.addColorStop(1, 'rgba(66,48,32,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 1 + r() * 3, l);
  }
}

export function fit(text: string, s: TextStyle, w: number): TextStyle {
  const tw = textWidth(text, s);
  return tw <= w ? s : { ...s, size: (s.size * w) / tw };
}

function band(bg: string, text: string, s: Omit<TextStyle, 'size'>, opts: { sub?: string; rim?: string; seed?: number; deco?: Painter } = {}): Painter {
  return (g, w, h) => {
    plain(g, w, h, bg);
    if (opts.rim) {
      g.strokeStyle = opts.rim;
      g.lineWidth = h * 0.045;
      g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    }
    opts.deco?.(g, w, h);
    const main = fit(text, { ...s, size: h * (opts.sub ? 0.46 : 0.56) }, w * 0.84);
    drawText(g, text, w / 2, h * (opts.sub ? 0.42 : 0.5), main);
    if (opts.sub) drawText(g, opts.sub, w / 2, h * 0.81, fit(opts.sub, { size: h * 0.13, weight: 0.16, fill: s.fill, spacing: 0.3 }, w * 0.8));
    age(g, w, h, opts.seed ?? 5, 0.5);
  };
}

const sunset: Painter = (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  for (const [t, c] of [[0, '#2e5f7a'], [0.45, '#d98b52'], [0.7, '#eec07a'], [0.71, '#7a3f34'], [1, '#3b2726']] as const) gr.addColorStop(t, c);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#f6dfa6';
  g.beginPath();
  g.arc(w * 0.72, h * 0.6, h * 0.2, Math.PI, 0);
  g.fill();
  g.strokeStyle = '#2a1c1c';
  g.lineWidth = h * 0.016;
  for (const [x, t] of [[0.08, 0.2], [0.13, 0.34], [0.93, 0.26]] as const) {
    g.beginPath();
    g.moveTo(w * x, h);
    g.quadraticCurveTo(w * (x + 0.012), h * 0.6, w * x, h * t);
    g.stroke();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      g.beginPath();
      g.moveTo(w * x, h * t);
      g.quadraticCurveTo(w * x + Math.cos(a) * h * 0.09, h * t + Math.sin(a) * h * 0.13, w * x + Math.cos(a) * h * 0.17, h * t + Math.sin(a) * h * 0.05 + h * 0.05);
      g.stroke();
    }
  }
};

const poster = (bg: string, fg: string, a: string, b: string, seed: number): Painter => (g, w, h) => {
  plain(g, w, h, bg);
  const r = rng(seed);
  g.fillStyle = fg;
  g.globalAlpha = 0.9;
  const kind = seed % 3;
  if (kind === 0) for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(w / 2, h * 0.55, w * 0.42 * (1 - i / 6), 0, 7);
    g.fillStyle = i % 2 ? bg : fg;
    g.fill();
  } else if (kind === 1) for (let i = 0; i < 9; i++) g.fillRect(w * 0.1, h * (0.32 + i * 0.055), w * (0.25 + r() * 0.55), h * 0.028);
  else for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.moveTo(w / 2, h * 0.58);
    g.arc(w / 2, h * 0.58, w * 0.45, (i / 12) * 6.283, (i / 12) * 6.283 + 0.26);
    g.fill();
  }
  g.globalAlpha = 1;
  drawText(g, a, w / 2, h * 0.14, fit(a, { size: h * 0.16, weight: 0.24, fill: fg, stretch: 0.7 }, w * 0.86));
  drawText(g, b, w / 2, h * 0.92, fit(b, { size: h * 0.07, weight: 0.18, fill: fg }, w * 0.8));
  age(g, w, h, seed, 1.2);
};

const SIGNS: Readonly<Record<string, Cell>> = {
  // Loma Miga: petrolfarbene Keramik, cremefarbene Buchstaben.
  loma: [0, 0, 1240, 224, (g, w, h) => {
    plain(g, w, h, TEAL);
    const t = h / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x * t < w; x++) {
      g.fillStyle = `rgba(${(x * 7 + y * 3) % 2 ? '255,255,255' : '0,20,24'},${0.03 + (((x * 13 + y * 29) % 7) / 7) * 0.08})`;
      g.fillRect(x * t + 1.5, y * t + 1.5, t - 3, t - 3);
    }
    const s: TextStyle = { size: h * 0.6, weight: 0.2, fill: CREAM, shadow: ['rgba(8,28,30,0.7)', 0.04, 0.05], round: true, spacing: 0.2 };
    drawText(g, 'LOMA', w * 0.27, h * 0.5, s);
    drawText(g, 'MIGA', w * 0.73, h * 0.5, s);
    age(g, w, h, 3, 0.35);
  }],
  mercado: [0, 232, 1240, 210, band(RED, 'MERCADO ARROYO', { weight: 0.25, fill: '#f3e6c6', shadow: ['#5b1c18', 0.05, 0.06], stretch: 0.82 }, { sub: 'FRUTA - CARNE - HIELO', seed: 8 })],
  llantas: [0, 450, 1024, 210, band('#d9a531', 'LLANTAS', { weight: 0.28, fill: INK, slant: 0.18, stretch: 1.1 }, { sub: 'USADAS Y NUEVAS', seed: 9, deco: (g, w, h) => {
    for (const x of [0.07, 0.93]) {
      g.strokeStyle = INK;
      g.lineWidth = h * 0.13;
      g.beginPath();
      g.arc(w * x, h * 0.5, h * 0.27, 0, 7);
      g.stroke();
    }
  } })],
  lava: [0, 668, 1024, 200, band('#2f6f94', 'LAVANDERIA', { weight: 0.2, fill: '#f2efe4', round: true, stretch: 0.85 }, { sub: 'ABIERTO HASTA LAS 11', rim: '#f2efe4', seed: 11 })],
  pan: [0, 876, 900, 200, band('#c9787c', 'PAN DULCE', { weight: 0.22, fill: '#fff0d8', round: true, shadow: ['#7a3340', 0.04, 0.05] }, { seed: 13 })],
  // Surco Seco: handgemalt, drei Rillen im offenen Kreis.
  surco: [0, 1084, 1240, 260, (g, w, h) => {
    plain(g, w, h, '#d8cbb0');
    drawText(g, 'SURCO SECO', w * 0.57, h * 0.5, fit('SURCO SECO', { size: h * 0.56, weight: 0.22, fill: '#2b4a55', slant: 0.2, wobble: 0.5, round: true, shadow: ['#b65a3c', -0.05, 0.05] }, w * 0.74));
    g.strokeStyle = '#2b4a55';
    g.lineCap = 'round';
    g.lineWidth = h * 0.06;
    g.beginPath();
    g.arc(w * 0.1, h * 0.5, h * 0.36, 0.5, 5.6);
    g.stroke();
    g.lineWidth = h * 0.035;
    for (let i = 1; i <= 3; i++) {
      g.beginPath();
      g.arc(w * 0.1, h * 0.5, h * 0.08 * i, -0.9, 0.9);
      g.stroke();
    }
    age(g, w, h, 21, 1.1);
  }],
  cauce: [0, 1352, 1240, 170, band('#cfc3a8', 'CASA CAUCE', { weight: 0.15, fill: '#40505a', spacing: 0.4, stretch: 1.1 }, { seed: 31 })],
  tacos: [0, 1530, 900, 220, band('#e4d6b4', 'TACOS EL CODO', { weight: 0.24, fill: RED, stretch: 0.8, slant: 0.12, wobble: 0.35, round: true }, { sub: 'AL CARBON - 555 0147', seed: 17 })],
  // Doble Ocho Foto: stehender Kasten, zwei versetzte Filmspulen.
  foto: [1256, 0, 190, 808, (g, w, h) => {
    plain(g, w, h, RED);
    g.strokeStyle = CREAM;
    g.lineWidth = 6;
    g.strokeRect(9, 9, w - 18, h - 18);
    for (const [x, y] of [[0.43, 0.115], [0.57, 0.285]] as const) {
      g.fillStyle = CREAM;
      g.beginPath();
      g.arc(w * x, h * y, w * 0.35, 0, 7);
      g.fill();
      g.fillStyle = RED;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(w * x + Math.cos(i * 1.2566) * w * 0.2, h * y + Math.sin(i * 1.2566) * w * 0.2, w * 0.075, 0, 7);
        g.fill();
      }
      g.beginPath();
      g.arc(w * x, h * y, w * 0.05, 0, 7);
      g.fill();
    }
    [...'FOTO'].forEach((c, i) => drawText(g, c, w / 2, h * (0.48 + i * 0.137), { size: h * 0.105, weight: 0.24, fill: CREAM, stretch: 1.25 }));
    age(g, w, h, 41, 0.6);
  }],
  hotel: [1454, 0, 190, 808, (g, w, h) => {
    plain(g, w, h, '#24434f');
    [...'HOTEL'].forEach((c, i) => drawText(g, c, w / 2, h * (0.13 + i * 0.16), { size: h * 0.11, weight: 0.18, fill: '#f0d9a0', stretch: 1.2, round: true }));
    drawText(g, 'CAUCE', w / 2, h * 0.92, { size: h * 0.035, weight: 0.2, fill: '#e9a36c' });
    age(g, w, h, 43, 0.6);
  }],
  board1: [1256, 816, 792, 396, (g, w, h) => {
    sunset(g, w, h);
    drawText(g, 'EL RIO', w * 0.4, h * 0.27, { size: h * 0.26, weight: 0.24, fill: '#fbeecb', shadow: ['#3b2726', 0.05, 0.06], stretch: 0.95 });
    drawText(g, 'NO DUERME', w * 0.4, h * 0.6, { size: h * 0.17, weight: 0.24, fill: '#fbeecb', shadow: ['#3b2726', 0.05, 0.06], stretch: 0.8 });
    drawText(g, 'RADIO 88.8', w * 0.4, h * 0.86, { size: h * 0.09, weight: 0.2, fill: '#f3c679' });
    age(g, w, h, 51, 0.5);
  }],
  board2: [1256, 1220, 792, 396, (g, w, h) => {
    plain(g, w, h, '#e9e1cd');
    g.fillStyle = '#c1452f';
    g.fillRect(0, h * 0.68, w, h * 0.32);
    // Limoflasche als Motiv
    g.save();
    g.translate(w * 0.82, h * 0.5);
    g.rotate(0.24);
    g.fillStyle = '#d98a2b';
    g.beginPath();
    g.roundRect(-h * 0.13, -h * 0.2, h * 0.26, h * 0.62, h * 0.05);
    g.fill();
    g.fillRect(-h * 0.05, -h * 0.42, h * 0.1, h * 0.26);
    g.fillStyle = '#f4ead2';
    g.fillRect(-h * 0.13, 0, h * 0.26, h * 0.2);
    drawText(g, 'NADA', 0, h * 0.1, { size: h * 0.075, weight: 0.24, fill: '#c1452f' });
    g.restore();
    drawText(g, 'NADA', w * 0.36, h * 0.35, { size: h * 0.42, weight: 0.27, fill: '#c1452f', slant: 0.12 });
    drawText(g, 'SABE A MAS', w * 0.36, h * 0.84, { size: h * 0.1, weight: 0.2, fill: '#f4ead2', stretch: 0.8 });
    age(g, w, h, 52, 0.6);
  }],
  board3: [1256, 1624, 792, 396, (g, w, h) => {
    plain(g, w, h, '#e2b63c');
    drawText(g, '¿CHOCASTE?', w * 0.5, h * 0.3, fit('¿CHOCASTE?', { size: h * 0.33, weight: 0.27, fill: INK, stretch: 0.8 }, w * 0.9));
    g.fillStyle = INK;
    g.fillRect(0, h * 0.56, w, h * 0.44);
    drawText(g, '555 0188', w * 0.5, h * 0.78, { size: h * 0.26, weight: 0.24, fill: '#f0cf62', stretch: 0.95 });
    age(g, w, h, 53, 0.7);
  }],
  p1: [908, 876, 160, 200, poster('#d9c79c', '#8f2f2a', 'BAILE', 'SABADO', 60)],
  p2: [1076, 876, 160, 200, poster('#28525a', '#efd9a4', 'RIO', 'EN VIVO', 61)],
  p3: [908, 1530, 160, 200, poster('#c35a37', '#f5e5bf', 'LUCHA', '8 PM', 62)],
  p4: [1076, 1530, 160, 200, poster('#e7dfcd', '#2d3a48', 'SE RENTA', '555 0121', 64)],
  tariff: [1032, 450, 208, 210, (g, w, h) => {
    plain(g, w, h, '#eadfc4');
    const r = rng(77);
    drawText(g, 'HOY', w / 2, h * 0.14, { size: h * 0.15, weight: 0.24, fill: RED });
    for (let i = 0; i < 6; i++) {
      g.fillStyle = INK;
      g.fillRect(w * 0.1, h * (0.3 + i * 0.11), w * (0.25 + r() * 0.25), h * 0.03);
      drawText(g, `$${1 + Math.floor(r() * 8)}`, w * 0.82, h * (0.315 + i * 0.11), { size: h * 0.07, weight: 0.2, fill: RED });
    }
    age(g, w, h, 78, 1.4);
  }],
  street: [1032, 668, 208, 60, (g, w, h) => {
    plain(g, w, h, '#1d5a44');
    drawText(g, 'CAUCE ST', w / 2, h / 2, { size: h * 0.5, weight: 0.17, fill: '#f0eee4', stretch: 0.8 });
  }],
  noskate: [1032, 736, 130, 132, (g, w, h) => {
    plain(g, w, h, '#ece6d8');
    drawText(g, 'NO', w / 2, h * 0.2, { size: h * 0.2, weight: 0.26, fill: RED });
    drawText(g, 'PATINAR', w / 2, h * 0.48, { size: h * 0.16, weight: 0.2, fill: INK, stretch: 0.7 });
    drawText(g, 'JAMAS', w / 2, h * 0.75, { size: h * 0.16, weight: 0.2, fill: INK, stretch: 0.8 });
    age(g, w, h, 79, 2);
  }],
  stop: [1652, 0, 190, 190, (g, w, h) => {
    plain(g, w, h, '#a82a25');
    drawText(g, 'ALTO', w / 2, h / 2, { size: h * 0.34, weight: 0.17, fill: '#f3efe6', stretch: 0.75 });
    age(g, w, h, 80, 0.8);
  }],
  clock: [1652, 198, 190, 190, (g, w, h) => {
    plain(g, w, h, '#efe6d0');
    g.translate(w / 2, h / 2);
    g.strokeStyle = INK;
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * 6.2832);
      g.lineWidth = i % 3 ? 4 : 9;
      g.beginPath();
      g.moveTo(0, -h * 0.42);
      g.lineTo(0, -h * 0.33);
      g.stroke();
      g.restore();
    }
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(-h * 0.24, -h * 0.06);
    g.lineTo(0, 0);
    g.lineTo(h * 0.09, -h * 0.34);
    g.stroke();
  }],
  door: [1850, 0, 190, 400, (g, w, h) => {
    plain(g, w, h, '#4e6f73');
    g.strokeStyle = 'rgba(20,34,36,0.7)';
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 6);
    for (const [y, hh] of [[0.08, 0.36], [0.54, 0.38]] as const) {
      g.fillStyle = 'rgba(16,30,32,0.25)';
      g.fillRect(w * 0.14, h * y, w * 0.72, h * hh);
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.fillRect(w * 0.16, h * (y + 0.01), w * 0.68, h * (hh - 0.02));
    }
    g.fillStyle = '#c9b98c';
    g.beginPath();
    g.arc(w * 0.88, h * 0.5, 8, 0, 7);
    g.fill();
    age(g, w, h, 81, 1.4);
    // zwei offene Klammern: Zeichen an jeder Wartungstür
    g.strokeStyle = CREAM;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(w * 0.46, h * 0.25, 26, 2, 4.3);
    g.stroke();
    g.beginPath();
    g.arc(w * 0.54, h * 0.25, 26, -1.15, 1.15);
    g.stroke();
  }],
  grille: [1652, 396, 190, 190, (g, w, h) => {
    plain(g, w, h, '#b9b3a6');
    for (let i = 0; i < 15; i++) {
      g.fillStyle = 'rgba(30,28,25,0.8)';
      g.fillRect(12, 12 + i * 11.3, w - 24, 5);
    }
    age(g, w, h, 82, 1);
  }],
  fan: [1850, 408, 190, 190, (g, w, h) => {
    plain(g, w, h, '#a7a296');
    g.fillStyle = '#22211f';
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.42, 0, 7);
    g.fill();
    g.strokeStyle = '#8b867b';
    for (let i = 1; i < 6; i++) {
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.07 * i, 0, 7);
      g.stroke();
    }
    age(g, w, h, 83, 1);
  }],
  meter: [1652, 594, 190, 210, (g, w, h) => {
    plain(g, w, h, '#8e9189');
    g.strokeStyle = 'rgba(30,30,28,0.65)';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#d9b13c';
    g.beginPath();
    g.moveTo(w / 2, h * 0.24);
    g.lineTo(w * 0.72, h * 0.58);
    g.lineTo(w * 0.28, h * 0.58);
    g.fill();
    age(g, w, h, 84, 1.5);
  }],
  // Reliefplatte am Kühlhaus: Wasserpegel in drei Stufen.
  relief: [1850, 606, 190, 200, (g, w, h) => {
    plain(g, w, h, '#a86f4e');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = '#3a2219';
      g.beginPath();
      g.ellipse(w * (0.125 + x * 0.25), h * (0.125 + y * 0.25), w * 0.085, h * 0.05, (x + y) % 2 ? 0.7 : -0.7, 0, 7);
      g.fill();
    }
  }],
};

// --- Aufkleber und Wandmalerei (mit Alpha) -----------------------------------------------------------

function speckle(g: G2, w: number, h: number, seed: number, density: number, max = 7): void {
  const r = rng(seed);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h * density) / 700; i++) {
    g.globalAlpha = 0.3 + r() * 0.7;
    g.beginPath();
    const s = 0.5 + r() * r() * r() * max;
    g.ellipse(r() * w, r() * h, s, s * (0.3 + r()), r() * 3, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Großes Stück: Schatten, Kontur, Füllung mit Verlauf, Glanzlichter, Tropfen. */
function piece(text: string, c1: string, c2: string, line: string, back: string, seed: number): Painter {
  return (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = back;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse(w * (0.12 + (i / 8) * 0.76), h * (0.52 + (r() - 0.5) * 0.12), h * (0.3 + r() * 0.12), h * (0.33 + r() * 0.08), 0, 0, 7);
      g.fill();
    }
    const s: TextStyle = fit(text, { size: h * 0.6, weight: 0.36, fill: c1, spacing: -0.13, wobble: 1, round: true, slant: 0.06 }, w * 0.8);
    drawText(g, text, w / 2, h * 0.52, { ...s, fill: line, outline: [line, 0.055], shadow: [line, 0.06, 0.07] });
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const l = layer.getContext('2d') as G2;
    drawText(l, text, w / 2, h * 0.52, s);
    l.globalCompositeOperation = 'source-atop';
    const gr = l.createLinearGradient(0, h * 0.2, 0, h * 0.85);
    gr.addColorStop(0, c1);
    gr.addColorStop(0.55, c1);
    gr.addColorStop(0.6, c2);
    gr.addColorStop(1, c2);
    l.fillStyle = gr;
    l.fillRect(0, 0, w, h);
    l.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 26; i++) {
      l.beginPath();
      l.arc(r() * w, h * (0.2 + r() * 0.6), 2 + r() * h * 0.03, 0, 7);
      l.fill();
    }
    g.drawImage(layer, 0, 0);
    drawText(g, text, w / 2 - h * 0.025, h * 0.49, { ...s, weight: 0.03, fill: 'rgba(255,250,235,0.75)', spacing: s.spacing as number + 0.33 });
    g.fillStyle = line;
    for (let i = 0; i < 10; i++) g.fillRect(w * (0.12 + r() * 0.76), h * 0.8, 2 + r() * 2, h * (0.04 + r() * 0.14));
    speckle(g, w, h, seed, 0.5);
  };
}

const tag = (text: string, color: string, seed: number): Painter => (g, w, h) => {
  drawText(g, text, w / 2, h / 2, fit(text, { size: h * 0.56, weight: 0.075, fill: color, slant: 0.32, wobble: 1, round: true, spacing: 0.02 }, w * 0.8));
  g.strokeStyle = color;
  g.lineWidth = h * 0.045;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w * 0.14, h * 0.88);
  g.quadraticCurveTo(w * 0.5, h * 0.78, w * 0.88, h * 0.9);
  g.stroke();
  speckle(g, w, h, seed, 0.3, 3);
};

const DECALS: Readonly<Record<string, Cell>> = {
  // Ader 17: Netz aus Regenrinnen, mattblau, dreimal übermalt.
  ader: [0, 0, 1024, 420, (g, w, h) => {
    for (const [c, seed, a] of [['#8a9aa2', 5, 0.55], ['#35566a', 9, 0.75], ['#5f8398', 14, 0.95]] as const) {
      const r = rng(seed);
      g.globalAlpha = a;
      g.strokeStyle = c;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const branch = (x: number, y: number, dx: number, dy: number, lw: number, n: number): void => {
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x, y);
        for (let i = 0; i < 4; i++) {
          x += dx * (0.7 + r() * 0.6);
          y += dy * (0.7 + r() * 0.6);
          if (r() < 0.5) g.lineTo(x, y - dy * 0.3);
          g.lineTo(x, y);
        }
        g.stroke();
        if (n > 0) for (let k = 0; k < 2; k++) branch(x, y, dx * (0.75 + r() * 0.2), dy + (k ? 1 : -1) * h * (0.03 + r() * 0.035), lw * 0.62, n - 1);
      };
      branch(w * 0.03, h * (0.4 + r() * 0.2), w * 0.05, h * 0.006, h * 0.065, 4);
    }
    g.globalAlpha = 1;
    drawText(g, '17', w * 0.86, h * 0.8, { size: h * 0.2, weight: 0.2, fill: '#35566a', slant: 0.2 });
    speckle(g, w, h, 90, 0.7);
  }],
  // Trockenfisch: fünf gebrochene Bögen, der Fisch bleibt als freier Putz stehen.
  fisch: [0, 428, 1024, 420, (g, w, h) => {
    plain(g, w, h, 'rgba(226,216,192,0.92)');
    const cols = ['#9c4a34', '#24505a', '#b8663f', '#2f6468', '#8a3b2c'];
    g.lineCap = 'butt';
    cols.forEach((c, i) => {
      g.strokeStyle = c;
      g.lineWidth = h * 0.085;
      g.setLineDash([w * (0.13 + i * 0.03), w * 0.022]);
      g.beginPath();
      g.ellipse(w * 0.5, h * 1.18, w * (0.52 - i * 0.075), h * (1.02 - i * 0.14), 0, Math.PI, 0);
      g.stroke();
    });
    g.setLineDash([]);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(w * 0.24, h * 0.55);
    g.bezierCurveTo(w * 0.4, h * 0.22, w * 0.6, h * 0.3, w * 0.7, h * 0.52);
    g.lineTo(w * 0.8, h * 0.36);
    g.lineTo(w * 0.775, h * 0.56);
    g.lineTo(w * 0.8, h * 0.76);
    g.lineTo(w * 0.7, h * 0.6);
    g.bezierCurveTo(w * 0.6, h * 0.82, w * 0.4, h * 0.86, w * 0.24, h * 0.55);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#24505a';
    g.lineWidth = 7;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(w * (0.4 + i * 0.055), h * 0.56, h * 0.12, -0.8, 0.8);
      g.stroke();
    }
    speckle(g, w, h, 91, 1.4, 11);
  }],
  // Falda: drei fächerförmige Papierblätter.
  falda: [0, 856, 512, 400, (g, w, h) => {
    for (const [x, y, s, c, d] of [[0.3, 0.92, 0.62, '#b9573a', '#7c3425'], [0.62, 0.95, 0.74, '#2d6165', '#173e42'], [0.86, 0.95, 0.46, '#d7a044', '#93682a']] as const) {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI * (1.12 + (i / n) * 0.76), a1 = Math.PI * (1.12 + ((i + 1) / n) * 0.76);
        g.fillStyle = i % 2 ? c : d;
        g.beginPath();
        g.moveTo(w * x, h * y);
        g.lineTo(w * x + Math.cos(a0) * h * s, h * y + Math.sin(a0) * h * s * (i % 2 ? 1 : 1.06));
        g.lineTo(w * x + Math.cos(a1) * h * s, h * y + Math.sin(a1) * h * s * (i % 2 ? 1.06 : 1));
        g.fill();
      }
    }
    speckle(g, w, h, 92, 0.6);
  }],
  g1: [1032, 0, 1016, 330, piece('SECO', '#d7b04a', '#b4532f', '#1c1d22', 'rgba(188,196,190,0.85)', 101)],
  g2: [1032, 338, 1016, 330, piece('KAUZ', '#7fb3ae', '#2e6d78', '#231c22', 'rgba(214,184,160,0.8)', 102)],
  g3: [1032, 676, 1016, 330, piece('ORO', '#c9c5bb', '#8b8f96', '#20242c', 'rgba(150,62,48,0.85)', 103)],
  g4: [520, 856, 504, 200, piece('NIX', '#c4604c', '#7d2f3a', '#1d1b20', 'rgba(222,206,170,0.8)', 104)],
  t1: [520, 1064, 246, 90, tag('KAUZ', '#1d1d24', 111)],
  t2: [774, 1064, 246, 90, tag('17 SECO', '#2f4d77', 112)],
  t3: [520, 1162, 246, 90, tag('RIOS', '#7c2a2c', 113)],
  t4: [774, 1162, 246, 90, tag('MOKO', '#e7e2d4', 114)],
  // Pegelmarken in verwaschenem Blau.
  pegel: [1032, 1014, 150, 640, (g, w, h) => {
    g.fillStyle = '#33506e';
    for (let i = 0; i <= 20; i++) g.fillRect(w * 0.1, h * (0.02 + i * 0.048), w * (i % 5 ? 0.24 : 0.5), i % 5 ? 5 : 9);
    for (let i = 0; i < 4; i++) drawText(g, `${4 - i}`, w * 0.8, h * (0.03 + i * 0.24 + 0.02), { size: h * 0.055, weight: 0.17, fill: '#33506e' });
    speckle(g, w, h, 93, 2, 8);
  }],
  // Wasserfahnen und Ausblühung unter Abläufen
  leak: [1190, 1014, 260, 640, (g, w, h) => {
    const r = rng(121);
    for (let i = 0; i < 60; i++) {
      const x = w * (0.5 + (r() - 0.5) * (r() * 0.9)), l = h * (0.25 + r() * 0.72), lw = 2 + r() * 16;
      const gr = g.createLinearGradient(0, 0, 0, l);
      const c = r() < 0.55 ? '48,38,28' : r() < 0.5 ? '120,74,40' : '226,220,204';
      gr.addColorStop(0, `rgba(${c},0.3)`);
      gr.addColorStop(0.7, `rgba(${c},0.12)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - lw / 2, 0, lw, l);
    }
  }],
  oil: [1458, 1014, 300, 300, (g, w, h) => {
    const r = rng(131);
    for (let i = 0; i < 40; i++) {
      const a = r() * 6.283, d = r() * r() * w * 0.36, s = w * (0.03 + r() * 0.12);
      const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, 'rgba(22,19,16,0.34)');
      gr.addColorStop(0.75, 'rgba(22,19,16,0.2)');
      gr.addColorStop(1, 'rgba(22,19,16,0)');
      g.fillStyle = gr;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }],
  manhole: [1766, 1014, 282, 282, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.fillStyle = '#4b463e';
    g.beginPath();
    g.arc(0, 0, w * 0.49, 0, 7);
    g.fill();
    g.fillStyle = '#6b655a';
    g.beginPath();
    g.arc(0, 0, w * 0.43, 0, 7);
    g.fill();
    g.fillStyle = '#48433b';
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (x * x + y * y < 58) g.fillRect(x * w * 0.052 - 5, y * w * 0.052 - 5, 9, 9);
    g.strokeStyle = '#26231f';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, w * 0.445, 0, 7);
    g.stroke();
  }],
  bars: [1458, 1322, 590, 200, (g, w, h) => {
    g.fillStyle = 'rgba(232,226,210,0.92)';
    for (let i = 0; i < 8; i++) g.fillRect(w * (0.01 + i * 0.125), 0, w * 0.075, h);
    speckle(g, w, h, 141, 3.2, 11);
  }],
  yellow: [1458, 1530, 590, 60, (g, w, h) => {
    g.fillStyle = 'rgba(214,160,46,0.95)';
    g.fillRect(0, h * 0.12, w, h * 0.27);
    g.fillRect(0, h * 0.61, w, h * 0.27);
    speckle(g, w, h, 142, 3.4, 7);
  }],
  white: [1458, 1598, 590, 40, (g, w, h) => {
    g.fillStyle = 'rgba(230,224,208,0.92)';
    g.fillRect(0, h * 0.12, w, h * 0.76);
    speckle(g, w, h, 143, 3.4, 6);
  }],
  skid: [0, 1264, 512, 130, (g, w, h) => {
    for (const y of [0.3, 0.62]) {
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(20,18,16,0)');
      gr.addColorStop(0.35, 'rgba(20,18,16,0.42)');
      gr.addColorStop(1, 'rgba(20,18,16,0.05)');
      g.strokeStyle = gr;
      g.lineWidth = h * 0.13;
      g.beginPath();
      g.moveTo(0, h * y);
      g.quadraticCurveTo(w * 0.6, h * (y - 0.1), w, h * (y + 0.14));
      g.stroke();
    }
    speckle(g, w, h, 144, 3, 4);
  }],
  // Dehnriss mit Verzweigung
  crack: [0, 1402, 1024, 250, (g, w, h) => {
    const r = rng(151);
    const go = (x: number, y: number, dir: number, lw: number, n: number): void => {
      g.strokeStyle = 'rgba(38,32,26,0.85)';
      while (x < w && x > 0 && y > 4 && y < h - 4 && n > 0) {
        const nx = x + Math.cos(dir) * (6 + r() * 16), ny = y + Math.sin(dir) * (6 + r() * 16);
        g.lineWidth = Math.max(0.8, lw * (0.6 + r() * 0.8));
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        x = nx;
        y = ny;
        dir += (r() - 0.5) * 0.9 - dir * 0.12;
        n -= 1;
        if (r() < 0.07 && lw > 1.4) go(x, y, dir + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), lw * 0.55, 14);
      }
    };
    go(4, h * 0.5, 0, 3.4, 200);
  }],
  grate: [1458, 1646, 300, 150, (g, w, h) => {
    plain(g, w, h, '#54504a');
    g.fillStyle = '#0f0e0d';
    for (let i = 0; i < 13; i++) g.fillRect(10 + i * 22, 12, 13, h - 24);
  }],
  paste: [0, 1660, 512, 380, (g, w, h) => {
    const r = rng(161);
    const cs = [['#d8c79d', '#8f2f2a', 'BAILE'], ['#2c5158', '#efd9a4', 'RIO'], ['#c25b38', '#f5e5bf', 'LUCHA'], ['#d9d3c4', '#2d3a48', 'SE RENTA']] as const;
    for (let i = 0; i < 8; i++) {
      const c = cs[i % 4] as (typeof cs)[number], pw = w * 0.235, ph = h * 0.46;
      g.save();
      g.translate(w * (0.13 + (i % 4) * 0.245), h * (0.26 + Math.floor(i / 4) * 0.48));
      g.rotate((r() - 0.5) * 0.08);
      g.translate(-pw / 2, -ph / 2);
      poster(c[0], c[1], c[2], '555 0121', 170 + i)(g, pw, ph);
      g.restore();
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      const x = r() * w, y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) g.lineTo(x + (r() - 0.3) * 60, y + (r() - 0.5) * 80);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    speckle(g, w, h, 162, 1);
  }],
  litter: [520, 1660, 300, 300, (g, w, h) => {
    const r = rng(181);
    for (let i = 0; i < 46; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(r() * 6);
      g.fillStyle = ['#d8cfb8', '#6b5a3c', '#8a7348', '#b9ad90', '#4f4631', '#a4552f'][Math.floor(r() * 6)] as string;
      if (i % 5) {
        g.beginPath();
        g.ellipse(0, 0, 3 + r() * 5, 1.4 + r() * 2, 0, 0, 7);
        g.fill();
      } else g.fillRect(0, 0, 6 + r() * 12, 4 + r() * 8);
      g.restore();
    }
  }],
  // Alter Schildstand: sauberes Rechteck mit vier Bohrlöchern
  damp: [1032, 1816, 1010, 220, (g, w, h) => {
    const r = rng(151);
    for (let i = 0; i < 200; i++) {
      const x = r() * w, y = h * (0.5 + (r() + r() - 1) * 0.36), e = Math.min(1, Math.min(x, w - x) / (w * 0.12));
      const rad = h * (0.05 + r() * 0.13);
      const q = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.72 ? '62,58,48' : '74,80,52';
      q.addColorStop(0, `rgba(${c},${(0.085 * e).toFixed(3)})`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.save();
      g.translate(x, y);
      g.scale(3.2, 1);
      g.translate(-x, -y);
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      g.restore();
    }
  }],
  // Pfützenrand: getrocknete Kalk- und Staubringe, innen etwas dunkler.
  puddle: [830, 1758, 194, 194, (g, w, h) => {
    const r = rng(163), ph = Array.from({ length: 5 }, () => r() * 6.283);
    const ring = (s: number): void => {
      g.beginPath();
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        const q = s * (0.8 + 0.09 * Math.sin(a * 2 + ph[0]!) + 0.06 * Math.sin(a * 3 + ph[1]!) + 0.04 * Math.sin(a * 5 + ph[2]!) + 0.02 * Math.sin(a * 9 + ph[3]!));
        g.lineTo(w / 2 + Math.cos(a) * q * w * 0.5, h / 2 + Math.sin(a) * q * h * 0.5);
      }
      g.closePath();
    };
    for (const [s, fill, line, lw] of [[0.98, 'rgba(58,52,44,0.10)', 'rgba(214,202,178,0.20)', 5], [0.84, 'rgba(58,52,44,0.10)', 'rgba(70,60,48,0.12)', 5], [0.66, 'rgba(48,44,38,0.12)', 'rgba(214,202,176,0.12)', 4], [0.45, 'rgba(44,40,34,0.12)', 'rgba(60,52,42,0.08)', 6]] as const) {
      ring(s);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = line;
      g.lineWidth = lw;
      g.stroke();
    }
  }],
  // Handgemaltes Ladenschild für Warungs, helle Schrift ohne Grund.
  warung: [830, 1954, 194, 92, (g, w, h) => {
    drawText(g, 'WARUNG', w / 2, h * 0.32, { size: h * 0.4, weight: 0.2, fill: '#f3ead2', stretch: 0.72, wobble: 0.5, round: true });
    drawText(g, 'IBU SARI', w / 2, h * 0.76, { size: h * 0.26, weight: 0.16, fill: '#f0c23c', stretch: 0.9, wobble: 0.6, round: true });
  }],
  ghost: [830, 1660, 194, 90, (g, w, h) => {
    plain(g, w, h, 'rgba(244,234,212,0.4)');
    g.fillStyle = 'rgba(44,34,26,0.85)';
    for (const x of [0.06, 0.94]) for (const y of [0.16, 0.84]) {
      g.beginPath();
      g.arc(w * x, h * y, 3, 0, 7);
      g.fill();
      g.fillRect(w * x - 1, h * y, 2, h * 0.2);
    }
  }],
};

// --- Pflanzen ----------------------------------------------------------------------------------------

const FOLIAGE: Readonly<Record<string, Cell>> = {
  // Fächerblatt: Stiel unten Mitte, etwa 44 spitze Segmente, außen geschlitzt.
  fan: [0, 0, 1024, 1024, (g, w, h) => fanLeaf(g, w, h, ['#6f7d42', '#8a944f', '#5b6a38'], 1)],
  fanDry: [1024, 0, 1024, 1024, (g, w, h) => fanLeaf(g, w, h, ['#a98a58', '#c0a270', '#8a6c42'], 2)],
  // Fiederwedel: Mittelrippe senkrecht, Fiedern zu beiden Seiten.
  feather: [0, 1024, 512, 1024, (g, w, h) => {
    const r = rng(7);
    for (let i = 0; i < 74; i++) {
      const t = i / 73, y = h * (0.985 - t * 0.95);
      const len = w * 0.47 * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.86)), 0.6);
      for (const s of [-1, 1]) {
        const l = len * (0.86 + r() * 0.2), rise = h * (0.05 + t * 0.045);
        g.strokeStyle = ['#66763d', '#7f8b48', '#556433', '#8f9654'][Math.floor(r() * 4)] as string;
        g.lineWidth = w * 0.017;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + s * l * 0.5, y - rise * 0.7, w / 2 + s * l, y - rise * (0.5 + r() * 0.6));
        g.stroke();
      }
    }
    g.strokeStyle = '#a89b62';
    g.lineWidth = w * 0.02;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, h * 0.04);
    g.stroke();
  }],
  grass: [512, 1024, 512, 512, (g, w, h) => blades(g, w, h, ['#b59c62', '#c9b27a', '#8f8248', '#7d7a40'], 90, 21)],
  grassGreen: [1024, 1024, 512, 512, (g, w, h) => blades(g, w, h, ['#727c3e', '#8d9350', '#a89a58', '#5e6a34'], 80, 22)],
  // Heckenlaub: dichte kleine Blätter
  hedge: [512, 1536, 512, 512, (g, w, h) => {
    const r = rng(31);
    for (let i = 0; i < 1500; i++) {
      const x = r() * w, y = r() * h;
      const e = Math.min(x, w - x, y, h - y);
      if (e < 40 && r() < 0.6 - e / 90) continue;
      g.fillStyle = ['#46552a', '#5b6a34', '#38451f', '#76823f', '#6a4a30'][Math.floor(r() * 4.15)] as string;
      g.beginPath();
      g.ellipse(x, y, 13, 6, r() * 6.28, 0, 7);
      g.fill();
    }
  }],
  // Krone aus der Ferne
  crown: [1024, 1536, 512, 512, (g, w, h) => {
    const r = rng(41);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.283 + r() * 0.1, l = w * (0.33 + r() * 0.13);
      g.strokeStyle = i % 5 ? '#5a6838' : '#8d7a4c';
      g.lineWidth = 11;
      g.lineCap = 'round';
      const x = w / 2 + Math.cos(a) * l, y = h * 0.44 + Math.sin(a) * l * 0.72 + h * 0.08;
      g.beginPath();
      g.moveTo(w / 2, h * 0.46);
      g.quadraticCurveTo(w / 2 + Math.cos(a) * l * 0.6, h * 0.42 + Math.sin(a) * l * 0.5 - h * 0.04, x, y);
      g.stroke();
      g.lineWidth = 4;
      for (let k = 0; k < 9; k++) {
        const t = 0.35 + k * 0.08, bx = w / 2 + (x - w / 2) * t, by = h * 0.46 + (y - h * 0.46) * t - h * 0.02;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(a + 0.6) * 22, by + Math.sin(a + 0.6) * 22 + 8);
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(a - 0.6) * 22, by + Math.sin(a - 0.6) * 22 + 8);
        g.stroke();
      }
    }
  }],
  weed: [1536, 1024, 512, 512, (g, w, h) => {
    const r = rng(51);
    for (let i = 0; i < 34; i++) {
      let x = w * (0.44 + r() * 0.12), y = h, a = -Math.PI / 2 + (r() - 0.5) * 1.7;
      g.strokeStyle = ['#7a7c42', '#98935a', '#676b38'][i % 3] as string;
      for (let k = 0; k < 11; k++) {
        const nx = x + Math.cos(a) * h * 0.062, ny = y + Math.sin(a) * h * 0.062;
        g.lineWidth = 5 - k * 0.35;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        g.fillStyle = g.strokeStyle;
        g.beginPath();
        g.ellipse(nx + (r() - 0.5) * 20, ny + (r() - 0.5) * 14, 13, 5, r() * 6.28, 0, 7);
        g.fill();
        x = nx;
        y = ny;
        a += (r() - 0.5) * 0.5;
      }
    }
  }],
};

function fanLeaf(g: G2, w: number, h: number, cols: readonly string[], seed: number): void {
  const r = rng(seed);
  const cx = w / 2, cy = h * 0.8, n = 46;
  g.strokeStyle = cols[1] as string;
  g.lineWidth = w * 0.02;
  g.beginPath();
  g.moveTo(cx, h);
  g.lineTo(cx, cy);
  g.stroke();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = Math.PI * (-0.17 + t * 1.34) + Math.PI, da = (Math.PI * 1.34) / n;
    const len = h * 0.76 * (0.74 + 0.26 * Math.sin(Math.PI * t)) * (0.9 + r() * 0.1) * (Math.abs(t - 0.5) > 0.42 ? 0.72 : 1);
    const lx = Math.min(w * 0.49 / Math.max(0.05, Math.abs(Math.cos(a))), len);
    const tip = [cx + Math.cos(a) * lx, cy + Math.sin(a) * lx] as const;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, len);
    gr.addColorStop(0, cols[2] as string);
    gr.addColorStop(0.55, cols[i % 2] as string);
    gr.addColorStop(0.86, cols[1] as string);
    gr.addColorStop(1, '#b49a62');
    g.fillStyle = gr;
    const m = lx * 0.62;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a - da * 0.54) * m, cy + Math.sin(a - da * 0.54) * m);
    g.lineTo(tip[0] + (r() - 0.5) * 12, tip[1] + r() * 14);
    g.lineTo(cx + Math.cos(a + da * 0.54) * m, cy + Math.sin(a + da * 0.54) * m);
    g.fill();
    g.strokeStyle = 'rgba(40,44,18,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * lx * 0.9, cy + Math.sin(a) * lx * 0.9);
    g.stroke();
  }
}

function blades(g: G2, w: number, h: number, cols: readonly string[], n: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = w * (0.5 + (r() - 0.5) * 0.5), l = h * (0.35 + r() * 0.6), b = (x / w - 0.5) * w * 0.9 + (r() - 0.5) * w * 0.3;
    g.fillStyle = cols[Math.floor(r() * cols.length)] as string;
    const k = 4 + r() * 5;
    g.beginPath();
    g.moveTo(x - k, h);
    g.quadraticCurveTo(x + b * 0.2 - k * 0.4, h - l * 0.6, x + b, h - l);
    g.quadraticCurveTo(x + b * 0.2 + k * 0.8, h - l * 0.6, x + k, h);
    g.fill();
  }
}

// --- Innenräume ---------------------------------------------------------------------------------------

function interior(g: G2, w: number, h: number): void {
  const r = rng(301);
  const cw = w / 4;
  const pick = (l: readonly string[]): string => l[Math.floor(r() * l.length)] as string;
  const shelf = (y: number, x0: number, x1: number, item: (x: number, base: number) => number): void => {
    g.fillStyle = 'rgba(28,22,16,0.5)';
    g.fillRect(x0, y - h * 0.13, x1 - x0, h * 0.13);
    let x = x0 + cw * 0.02;
    while (x < x1 - cw * 0.05) x += item(x, y);
    g.fillStyle = '#b89f78';
    g.fillRect(x0, y, x1 - x0, h * 0.013);
  };
  const cells: readonly (() => void)[] = [
    // Auslage: Körbe mit Broten, Tafel darüber
    () => {
      plain(g, cw, h, '#9c8464');
      g.fillStyle = '#2b2f2c';
      g.fillRect(cw * 0.1, h * 0.12, cw * 0.8, h * 0.2);
      g.fillStyle = 'rgba(235,228,205,0.75)';
      for (let c = 0; c < 3; c++) for (let i = 0; i < 5; i++) g.fillRect(cw * (0.14 + c * 0.26), h * (0.15 + i * 0.032), cw * (0.08 + r() * 0.1), h * 0.011);
      for (const y of [0.5, 0.66]) shelf(h * y, cw * 0.05, cw * 0.95, (x, base) => {
        const bw = cw * 0.2;
        for (let i = 0; i < 7; i++) {
          g.fillStyle = pick(['#c08a4c', '#a86c34', '#d3a262', '#8f5628']);
          g.beginPath();
          g.ellipse(x + bw * (0.15 + 0.7 * r()), base - h * (0.03 + 0.035 * r()), bw * 0.17, h * 0.021, r(), 0, 6.3);
          g.fill();
        }
        g.fillStyle = '#7a5a38';
        g.fillRect(x, base - h * 0.035, bw * 0.94, h * 0.035);
        return bw;
      });
    },
    // Regal mit Dosen und Kartons
    () => {
      plain(g, cw, h, '#6f746c');
      for (let i = 0; i < 4; i++) shelf(h * (0.34 + i * 0.15), cw * 0.05, cw * 0.95, (x, base) => {
        const n = 2 + Math.floor(r() * 5), c = pick(['#8d4438', '#b08a48', '#cfc6ac', '#4f7370', '#6b5140', '#95604a', '#59636a']);
        const bw = cw * (0.03 + r() * 0.03), bh = h * (0.05 + r() * 0.06);
        for (let k = 0; k < n; k++) {
          g.fillStyle = c;
          g.fillRect(x + k * bw, base - bh, bw * 0.88, bh);
          g.fillStyle = 'rgba(240,235,215,0.35)';
          g.fillRect(x + k * bw, base - bh * 0.65, bw * 0.88, bh * 0.28);
        }
        return n * bw + cw * 0.02;
      });
    },
    // Tresen mit Lampen und Bildern
    () => {
      plain(g, cw, h, '#a08e72');
      for (const [x, y, ww, hh, c] of [[0.12, 0.2, 0.22, 0.24, '#5d3f33'], [0.42, 0.17, 0.16, 0.3, '#33565a'], [0.68, 0.22, 0.22, 0.17, '#8a5a3a']] as const) {
        g.fillStyle = '#e2d8bf';
        g.fillRect(cw * x - 4, h * y - 4, cw * ww + 8, h * hh + 8);
        g.fillStyle = c;
        g.fillRect(cw * x, h * y, cw * ww, h * hh);
      }
      g.fillStyle = '#5c422d';
      g.fillRect(0, h * 0.68, cw, h * 0.32);
      g.fillStyle = '#a98656';
      g.fillRect(0, h * 0.66, cw, h * 0.028);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = pick(['#d9d2be', '#7b8a7c', '#b5664a']);
        g.fillRect(cw * (0.08 + i * 0.18), h * (0.6 + r() * 0.02), cw * 0.07, h * 0.06);
      }
    },
    // Lagerwand mit Tür und Kleiderstange
    () => {
      plain(g, cw, h, '#7f7565');
      g.fillStyle = '#4d5a58';
      g.fillRect(cw * 0.68, h * 0.3, cw * 0.24, h * 0.7);
      g.fillStyle = '#5a5046';
      g.fillRect(cw * 0.06, h * 0.36, cw * 0.54, h * 0.012);
      for (let i = 0; i < 13; i++) {
        g.fillStyle = pick(['#8c5a46', '#4c5f66', '#b59a72', '#6d6a5c', '#a3766a', '#39474a']);
        g.fillRect(cw * (0.07 + i * 0.041), h * 0.37, cw * 0.034, h * (0.24 + r() * 0.1));
      }
    },
  ];
  cells.forEach((paint, c) => {
    g.save();
    g.translate(c * cw, 0);
    g.beginPath();
    g.rect(0, 0, cw, h);
    g.clip();
    paint();
    const sh = g.createLinearGradient(0, 0, 0, h);
    sh.addColorStop(0, 'rgba(12,10,8,0.6)');
    sh.addColorStop(0.35, 'rgba(12,10,8,0)');
    sh.addColorStop(1, 'rgba(12,10,8,0.45)');
    g.fillStyle = sh;
    g.fillRect(0, 0, cw, h);
    g.restore();
  });
}

// --- Texturen ------------------------------------------------------------------------------------------

const canCanvas = (): boolean => typeof document !== 'undefined' && typeof Path2D !== 'undefined' && typeof DOMMatrix !== 'undefined';

function blank(): Texture {
  const t = new DataTexture(new Uint8Array([200, 190, 170, 255]), 1, 1, RGBAFormat);
  t.needsUpdate = true;
  return t;
}

/** Füllt transparente Ränder mit Nachbarfarbe, sonst ziehen Mipmaps dunkle Säume um Blätter und Schrift. */
function bleed(g: G2, w: number, h: number): void {
  const img = g.getImageData(0, 0, w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const k = c.getContext('2d') as G2;
  for (const s of [256, 64, 16, 8, 4, 2]) {
    k.globalAlpha = 1;
    k.drawImage(g.canvas, 0, 0, w / s, h / s);
    k.drawImage(c, 0, 0, w / s, h / s, 0, 0, w, h);
  }
  // Unten liegt jetzt die weich gezogene Farbe: voll deckend machen und das Original darüberlegen.
  const back = k.getImageData(0, 0, w, h).data;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = (d[i + 3] as number) / 255;
    if (a > 0.98) continue;
    const ba = Math.max(1, back[i + 3] as number);
    for (let j = 0; j < 3; j++) {
      const b = ba > 6 ? (back[i + j] as number) : 110;
      d[i + j] = Math.round((d[i + j] as number) * a + b * (1 - a));
    }
  }
  g.putImageData(img, 0, 0);
  c.width = c.height = 0;
}

function atlas(cells: Readonly<Record<string, Cell>>, bg: string | null, name: string): Texture {
  if (!canCanvas()) return blank();
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS;
  const g = c.getContext('2d', { willReadFrequently: true }) as G2;
  if (bg) plain(g, ATLAS, ATLAS, bg);
  for (const [x, y, w, h, paint] of Object.values(cells)) {
    const t = document.createElement('canvas');
    t.width = w;
    t.height = h;
    paint(t.getContext('2d') as G2, w, h);
    g.drawImage(t, x, y);
    // Sofort freigeben: Der Browser hält Zeichenflächen sonst, bis er irgendwann aufräumt.
    t.width = t.height = 0;
  }
  let tex: Texture;
  if (!bg) {
    bleed(g, ATLAS, ATLAS);
    // Rohdaten statt Canvas: ein Canvas speichert vormultipliziert und verlöre die Randfarbe wieder.
    const src = g.getImageData(0, 0, ATLAS, ATLAS).data;
    const flipped = new Uint8Array(src.length);
    const row = ATLAS * 4;
    for (let y = 0; y < ATLAS; y++) flipped.set(src.subarray(y * row, (y + 1) * row), (ATLAS - 1 - y) * row);
    tex = new DataTexture(flipped, ATLAS, ATLAS, RGBAFormat);
    c.width = c.height = 0;
  } else tex = new CanvasTexture(c);
  tex.name = `look:${name}`;
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const made = new Map<string, Texture>();
/** Alle gemalten Atlanten, für das Aufräumen beim Kartenwechsel (scene.ts). */
export const gemalteBilder = (): Iterable<Texture> => made.values();
const once = (key: string, make: () => Texture): Texture => {
  let t = made.get(key);
  if (!t) {
    t = make();
    made.set(key, t);
  }
  return t;
};

export const createArtAtlas = (kind: 'sign' | 'decal'): Texture => once(kind, () => (kind === 'sign' ? atlas(SIGNS, '#b8ab92', 'schilder') : atlas(DECALS, null, 'malerei')));
export const createFoliageAtlas = (): Texture => once('leaf', () => atlas(FOLIAGE, null, 'laub'));
export const createTropicAtlas = (): Texture => once('leafT', () => atlas(TROPEN, null, 'tropenlaub'));
/** Weitere Atlanten mit transparentem Grund (ortKunst.ts, weitere Orte): einmal zeichnen, danach aus dem Speicher. */
export const createCellAtlas = (key: string, cells: Readonly<Record<string, Cell>>): Texture => once(key, () => atlas(cells, null, key));
/** Welcher Laubatlas ein Feld trägt: der trockene oder der tropische. Themen laden nur, was sie benutzen. */
export const leafMat = (name: LeafName): 'leaf' | 'leafT' => (name in TROPEN ? 'leafT' : 'leaf');
export const createInteriorTexture = (): Texture => once('interior', () => {
  if (!canCanvas()) return blank();
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  interior(c.getContext('2d') as G2, 1024, 256);
  const t = new CanvasTexture(c);
  t.name = 'look:innen';
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.anisotropy = 4;
  return t;
});

export type SignName = 'loma' | 'mercado' | 'llantas' | 'lava' | 'pan' | 'surco' | 'cauce' | 'tacos' | 'foto' | 'hotel' | 'board1' | 'board2' | 'board3' | 'p1' | 'p2' | 'p3' | 'p4' | 'tariff' | 'street' | 'noskate' | 'stop' | 'clock' | 'door' | 'grille' | 'fan' | 'meter' | 'relief';
export type DecalName = 'ader' | 'fisch' | 'falda' | 'g1' | 'g2' | 'g3' | 'g4' | 't1' | 't2' | 't3' | 't4' | 'pegel' | 'leak' | 'oil' | 'manhole' | 'bars' | 'yellow' | 'white' | 'skid' | 'crack' | 'grate' | 'paste' | 'litter' | 'ghost' | 'damp' | 'puddle' | 'warung';
export type LeafName = 'fan' | 'fanDry' | 'feather' | 'grass' | 'grassGreen' | 'hedge' | 'crown' | 'weed' | TropicLeaf;

export type UvRect = readonly [u0: number, v0: number, u1: number, v1: number];

/** Atlasfeld als uv (v nach oben), am Rand um einen Pixel eingerückt. */
export function artUv(kind: 'sign' | 'decal' | 'leaf', name: string): UvRect {
  const c = (kind === 'sign' ? SIGNS : kind === 'decal' ? DECALS : FOLIAGE[name] ? FOLIAGE : TROPEN)[name];
  if (!c) throw new Error(`look: Atlasfeld ${name} fehlt`);
  const [x, y, w, h] = c;
  return [(x + 1) / ATLAS, 1 - (y + h - 1) / ATLAS, (x + w - 1) / ATLAS, 1 - (y + 1) / ATLAS];
}

/** Seitenverhältnis Breite zu Höhe eines Feldes. */
export function artAspect(kind: 'sign' | 'decal' | 'leaf', name: string): number {
  const c = (kind === 'sign' ? SIGNS : kind === 'decal' ? DECALS : FOLIAGE[name] ? FOLIAGE : TROPEN)[name] as Cell;
  return c[2] / c[3];
}
