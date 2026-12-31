/**
 * src/look/graffiti.ts: Schriftzüge aus der Dose für den Malerei-Atlas (art.ts). Jeder Buchstabe wird einzeln gesetzt und liegt
 * über seinem Nachbarn: Grundnebel, Heiligenschein, Körper in die Tiefe, dann Buchstabe für Buchstabe Kontur, Füllung, Glanz.
 * Vier Handschriften (blase, block, chrom, wild) und zwei Figuren. Alle Namen sind erfunden.
 */
import { drawText, textWidth, type TextStyle } from './glyphs';
import { rng } from './noise';

type G2 = CanvasRenderingContext2D;
type Maler = (g: G2, w: number, h: number) => void;

export interface Zug {
  readonly art: 'blase' | 'block' | 'chrom' | 'wild';
  /** Füllung von oben nach unten. */
  readonly farben: readonly string[];
  readonly kontur: string;
  /** Körper in die Tiefe und Schein um das Ganze. */
  readonly tiefe: string;
  readonly schein: string;
  /** Nebel auf der Wand, als "r,g,b". */
  readonly nebel: string;
}

const flaeche = (w: number, h: number): [HTMLCanvasElement, G2] => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d') as G2];
};

/** Weicher Sprühstoß: innen dicht, außen einzelne Tröpfchen. */
function stoss(g: G2, x: number, y: number, q: number, rgb: string, a: number, r: () => number): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, q);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - q, y - q, q * 2, q * 2);
  g.fillStyle = `rgba(${rgb},${Math.min(1, a * 1.5)})`;
  for (let i = 0; i < 7; i++) { const u = r() * 6.283, d = q * (0.75 + r() * 0.55); g.beginPath(); g.arc(x + Math.cos(u) * d, y + Math.sin(u) * d, 0.5 + r() * r() * 2.4, 0, 7); g.fill(); }
}

function laeufer(g: G2, x: number, y: number, l: number, b: number, farbe: string): void {
  g.strokeStyle = farbe; g.lineCap = 'round'; g.lineWidth = b;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + l); g.stroke();
  g.fillStyle = farbe; g.beginPath(); g.arc(x, y + l, b * 0.8, 0, 7); g.fill();
}

function stern(g: G2, x: number, y: number, s: number, farbe: string): void {
  g.fillStyle = farbe;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = i % 2 ? s * 0.16 : s; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
}

function pfeil(g: G2, x: number, y: number, a: number, s: number): void {
  g.save();
  g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(-s, -s * 0.3); g.lineTo(0, -s * 0.3); g.lineTo(-s * 0.05, -s * 0.85); g.lineTo(s * 1.05, 0); g.lineTo(-s * 0.05, s * 0.85); g.lineTo(0, s * 0.3); g.lineTo(-s, s * 0.3); g.closePath();
  g.restore();
}

export function schriftzug(text: string, z: Zug, seed: number): Maler {
  return (g, w, h) => {
    const r = rng(seed), rund = z.art === 'blase' || z.art === 'chrom', n = text.length;
    const basis: TextStyle = { size: h * (rund ? 0.48 : 0.53), weight: rund ? 0.4 : z.art === 'block' ? 0.27 : 0.24, fill: '#fff', round: rund, stretch: z.art === 'block' ? 1.15 : 1.05 };
    // Buchstaben einzeln setzen: Sie überlappen, kippen und wechseln die Höhe
    // Schmale Zeichen (I) dürfen nicht unter ihren Nachbarn verschwinden
    const breiten = [...text].map((c) => Math.max(textWidth(c, basis) + basis.size * basis.weight, basis.size * basis.weight * 1.9)), eng = rund ? 0.76 : z.art === 'wild' ? 0.84 : 0.93;
    const roh = breiten.reduce((a, b) => a + b * eng, 0) + basis.size * 0.2, k = Math.min(1.12, (w * 0.86) / roh), S = basis.size * k;
    let x = w / 2 - (roh * k) / 2;
    const satz = [...text].map((c, i) => {
      const b = breiten[i]! * k * eng, m = x + b / 2 + S * 0.1; x += b;
      return { c, x: m, y: h * (0.472 + (r() - 0.5) * (z.art === 'block' ? 0.02 : 0.045)), a: (r() - 0.5) * (z.art === 'block' ? 0.03 : 0.2), g: S * (i === 0 || i === n - 1 ? 1.08 : 0.94 + r() * 0.1) };
    });
    const setze = (t: G2, b: (typeof satz)[number], farbe: string, mehr: number, dx = 0, dy = 0): void => {
      t.save(); t.translate(b.x + dx, b.y + dy); t.rotate(b.a);
      drawText(t, b.c, 0, 0, { ...basis, size: b.g, weight: basis.weight + mehr * 2, fill: farbe, slant: z.art === 'wild' ? 0.16 : z.art === 'block' ? 0.1 : 0 });
      t.restore();
    };
    for (let i = 0; i < 60; i++) stoss(g, w * (0.07 + 0.86 * r()), h * (0.5 + (r() + r() - 1) * 0.3), h * (0.1 + r() * 0.17), z.nebel, 0.3, r);
    const tx = S * 0.011, ty = S * 0.009, N = z.art === 'blase' ? 9 : 14, dick = 0.045;
    for (const b of satz) for (let i = N; i >= 0; i--) setze(g, b, z.schein, dick + 0.035, tx * i, ty * i);
    for (const b of satz) for (let i = N; i > 0; i--) setze(g, b, z.kontur, dick, tx * i, ty * i);
    for (const b of satz) for (let i = N - 1; i > 0; i--) setze(g, b, z.tiefe, dick * 0.35, tx * i, ty * i);
    if (z.art === 'wild') for (const [px, py, a] of [[satz[0]!.x - S * 0.42, h * 0.72, 2.75], [satz[n - 1]!.x + S * 0.45, h * 0.27, -0.5]] as const) {
      pfeil(g, px, py, a, S * 0.2); g.lineJoin = 'round'; g.lineWidth = S * 0.13; g.strokeStyle = z.schein; g.stroke(); g.lineWidth = S * 0.075; g.strokeStyle = z.kontur; g.stroke(); g.fillStyle = z.farben[0]!; g.fill();
    }
    for (const [i, b] of satz.entries()) {
      setze(g, b, z.kontur, dick);
      const [c, l] = flaeche(w, h);
      setze(l, b, '#fff', 0);
      l.globalCompositeOperation = 'source-atop';
      const o = b.y - b.g * 0.62, u = b.y + b.g * 0.62, gr = l.createLinearGradient(0, o, 0, u);
      if (z.art === 'chrom') for (const [q, f] of [[0, '#5f7f9c'], [0.3, '#c9d8e2'], [0.47, '#ffffff'], [0.5, '#2b3038'], [0.6, '#6d6a66'], [0.86, '#d8cfc0'], [1, '#ffffff']] as const) gr.addColorStop(q, f);
      else z.farben.forEach((f, j) => gr.addColorStop(z.farben.length < 2 ? 0 : j / (z.farben.length - 1), f));
      l.fillStyle = gr; l.fillRect(0, 0, w, h);
      // Dosenspuren: Die Füllung ist nie ganz gleichmäßig
      for (let j = 0; j < 9; j++) stoss(l, b.x + (r() - 0.5) * b.g, b.y + (r() - 0.5) * b.g * 1.2, b.g * (0.08 + r() * 0.14), r() < 0.5 ? '255,255,255' : '0,0,0', 0.1, r);
      if (z.art === 'blase') { l.fillStyle = 'rgba(255,255,255,0.22)'; for (let j = 0; j < 7; j++) { l.beginPath(); l.arc(b.x + (r() - 0.5) * b.g, b.y + b.g * (0.12 + r() * 0.45), b.g * (0.018 + r() * 0.05), 0, 7); l.fill(); } }
      if (z.art === 'block') { l.strokeStyle = z.tiefe; l.globalAlpha = 0.5; l.lineWidth = b.g * 0.025; for (let j = 0; j < 6; j++) { const y = b.y + b.g * (0.1 + j * 0.1); l.beginPath(); l.moveTo(b.x - b.g, y); l.lineTo(b.x + b.g, y - b.g * 0.12); l.stroke(); } l.globalAlpha = 1; }
      // Schatten des nächsten Buchstabens und heller Rand links oben
      if (i < n - 1) { const q = satz[i + 1]!; l.globalAlpha = 0.28; setze(l, q, '#000', dick * 1.6, -S * 0.03, 0); l.globalAlpha = 1; }
      if (rund) {
        const oben = -b.g * (0.5 + basis.weight * 0.2), links = -((breiten[i]! * k) / 2) * 0.62;
        l.save(); l.translate(b.x, b.y); l.rotate(b.a); l.strokeStyle = 'rgba(255,255,255,0.9)'; l.lineCap = 'round'; l.lineWidth = b.g * 0.035;
        l.beginPath(); l.moveTo(links, oben + b.g * 0.3); l.quadraticCurveTo(links, oben, links + b.g * 0.2, oben); l.stroke(); l.beginPath(); l.arc(links + b.g * 0.31, oben + b.g * 0.01, b.g * 0.02, 0, 7); l.fillStyle = '#fff'; l.fill();
        l.restore();
      }
      g.drawImage(c, 0, 0); c.width = c.height = 0;
    }
    const l0 = satz[0]!, l1 = satz[n - 1]!;
    stern(g, l0.x - S * 0.18, l0.y - S * 0.55, S * 0.14, '#fffdf2'); stern(g, l1.x + S * 0.22, l1.y - S * 0.34, S * 0.1, '#fffdf2');
    for (let i = 0; i < 5; i++) { const b = satz[Math.floor(r() * n)]!; laeufer(g, b.x + (r() - 0.5) * S * 0.6, b.y + S * 0.68, h * (0.03 + r() * 0.1), 1.6 + r() * 2.2, r() < 0.6 ? z.kontur : z.tiefe); }
  };
}

/** Figur neben dem Schriftzug: Kauz mit Mütze (0) oder Kater mit Dose (1). */
export function figur(welche: 0 | 1, seed: number): Maler {
  return (g, w, h) => {
    const r = rng(seed), L = '#1b1a20', s = h, X = (v: number): number => w * v, Y = (v: number): number => h * v;
    const koerper = welche ? ['#e08a3a', '#b9562c'] : ['#8f6bb0', '#54407c'];
    for (let i = 0; i < 26; i++) stoss(g, X(0.2 + 0.6 * r()), Y(0.3 + 0.5 * r()), s * (0.12 + r() * 0.12), welche ? '120,178,176' : '224,190,120', 0.32, r);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = L; g.lineWidth = s * 0.028;
    const male = (f: string | CanvasGradient): void => { g.fillStyle = f; g.fill(); g.stroke(); };
    const gr = g.createLinearGradient(0, Y(0.15), 0, Y(0.95)); gr.addColorStop(0, koerper[0]!); gr.addColorStop(1, koerper[1]!);
    if (welche) { g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(X(0.72), Y(0.88)); g.bezierCurveTo(X(0.98), Y(0.86), X(0.8), Y(0.6), X(0.93), Y(0.5)); g.stroke(); g.lineWidth = s * 0.055; g.strokeStyle = koerper[1]!; g.stroke(); g.strokeStyle = L; g.lineWidth = s * 0.028; }
    g.beginPath(); g.ellipse(X(0.5), Y(0.66), s * 0.27, s * 0.27, 0, 0, 7); male(gr);
    g.beginPath(); g.ellipse(X(0.5), Y(0.74), s * 0.16, s * 0.17, 0, 0, 7); male('#f1e2c2');
    // Kopf mit Ohren oder Federbüscheln
    g.beginPath(); g.moveTo(X(0.2), Y(0.14)); g.quadraticCurveTo(X(0.36), Y(0.24), X(0.5), Y(0.2)); g.quadraticCurveTo(X(0.64), Y(0.24), X(0.8), Y(0.14)); g.bezierCurveTo(X(0.9), Y(0.44), X(0.76), Y(0.62), X(0.5), Y(0.62)); g.bezierCurveTo(X(0.24), Y(0.62), X(0.1), Y(0.44), X(0.2), Y(0.14)); g.closePath(); male(gr);
    if (welche) { g.lineWidth = s * 0.02; for (const q of [-1, 1]) for (const d of [0.47, 0.52]) { g.beginPath(); g.moveTo(X(0.5 + q * 0.17), Y(d)); g.lineTo(X(0.5 + q * 0.4), Y(d + (d - 0.5) * 1.6)); g.stroke(); } g.lineWidth = s * 0.028; }
    for (const q of [-1, 1]) {
      g.beginPath(); g.ellipse(X(0.5 + q * 0.135), Y(0.38), s * (welche ? 0.095 : 0.13), s * 0.13, 0, 0, 7); male('#fdf6e0');
      g.beginPath(); g.ellipse(X(0.5 + q * 0.11), Y(0.4), s * 0.042, s * 0.06, 0, 0, 7); g.fillStyle = L; g.fill();
      g.beginPath(); g.arc(X(0.5 + q * 0.11) + s * 0.012, Y(0.375), s * 0.014, 0, 7); g.fillStyle = '#fff'; g.fill();
      // Halb geschlossene Lider: gelangweilt
      g.save(); g.beginPath(); g.ellipse(X(0.5 + q * 0.135), Y(0.38), s * (welche ? 0.095 : 0.13), s * 0.13, 0, 0, 7); g.clip(); g.fillStyle = koerper[1]!; g.fillRect(X(0.5 + q * 0.135) - s * 0.14, Y(0.24), s * 0.28, h * 0.095); g.restore();
      g.beginPath(); g.moveTo(X(0.5 + q * 0.135) - s * 0.12, Y(0.335)); g.lineTo(X(0.5 + q * 0.135) + s * 0.12, Y(0.335)); g.stroke();
    }
    g.beginPath(); g.moveTo(X(0.455), Y(0.47)); g.lineTo(X(0.545), Y(0.47)); g.lineTo(X(0.5), Y(welche ? 0.51 : 0.56)); g.closePath(); male(welche ? '#d56a78' : '#e8a63a');
    if (welche) { g.beginPath(); g.moveTo(X(0.42), Y(0.55)); g.quadraticCurveTo(X(0.5), Y(0.59), X(0.62), Y(0.53)); g.stroke(); g.beginPath(); g.rect(X(0.17), Y(0.6), s * 0.11, s * 0.19); male('#4fa7a5'); g.beginPath(); g.rect(X(0.17) + s * 0.03, Y(0.565), s * 0.05, s * 0.035); male('#e6e1d4'); g.beginPath(); g.ellipse(X(0.27), Y(0.7), s * 0.055, s * 0.05, 0, 0, 7); male(koerper[0]!); } else {
      g.beginPath(); g.moveTo(X(0.22), Y(0.25)); g.bezierCurveTo(X(0.26), Y(0.0), X(0.74), Y(0.0), X(0.78), Y(0.25)); g.quadraticCurveTo(X(0.5), Y(0.17), X(0.22), Y(0.25)); g.closePath(); male('#c94f3d');
      g.beginPath(); g.moveTo(X(0.2), Y(0.25)); g.quadraticCurveTo(X(0.5), Y(0.17), X(0.8), Y(0.25)); g.lineWidth = s * 0.075; g.stroke(); g.lineWidth = s * 0.038; g.strokeStyle = '#efe3c6'; g.stroke(); g.strokeStyle = L; g.lineWidth = s * 0.02;
      for (const [a, b] of [[0.42, 0.7], [0.5, 0.72], [0.58, 0.7], [0.46, 0.78], [0.54, 0.78]] as const) { g.beginPath(); g.arc(X(a), Y(b), s * 0.03, 0.3, 2.84); g.stroke(); }
    }
    for (let i = 0; i < 3; i++) laeufer(g, X(0.35 + i * 0.13 + r() * 0.05), Y(0.92), h * (0.01 + r() * 0.045), 2 + r() * 2, L);
  };
}
