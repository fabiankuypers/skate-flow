/** src/look/blattwerk.ts: Bausteine für gemalte Blätter. Jede Fieder läuft spitz zu, ist in der Mitte gefaltet (eine Hälfte heller) und am Ansatz dunkler. */

import { rng } from './noise';

type G2 = CanvasRenderingContext2D;
type R = () => number;

/** Schmales Blatt entlang einer Kurve von (x0,y0) über (xm,ym) nach (x1,y1), k = halbe Breite. */
export function fieder(g: G2, x0: number, y0: number, xm: number, ym: number, x1: number, y1: number, k: number, unten: string, farbe: string, spitze: string): void {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * k, ny = (dx / l) * k;
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, unten); gr.addColorStop(0.32, farbe); gr.addColorStop(0.88, farbe); gr.addColorStop(1, spitze);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x0 + nx, y0 + ny);
  g.quadraticCurveTo(xm + nx * 1.5, ym + ny * 1.5, x1, y1);
  g.quadraticCurveTo(xm - nx * 1.5, ym - ny * 1.5, x0 - nx, y0 - ny);
  g.fill();
  // Untere Hälfte im Schatten der Falte
  g.fillStyle = 'rgba(14,24,6,0.26)';
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(xm, ym, x1, y1);
  if (ny * (dx < 0 ? -1 : 1) > 0) { g.quadraticCurveTo(xm + nx * 1.5, ym + ny * 1.5, x0 + nx, y0 + ny); } else g.quadraticCurveTo(xm - nx * 1.5, ym - ny * 1.5, x0 - nx, y0 - ny);
  g.fill();
}

/** Weiche helle und dunkle Wolken nur auf dem schon Gemalten: Blätter altern nicht gleichmäßig. */
export function altern(g: G2, w: number, h: number, seed: number, stark = 1): void {
  const r = rng(seed);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 34; i++) {
    const x = r() * w, y = r() * h, s = w * (0.05 + r() * 0.16), a = stark * (0.06 + r() * 0.12), c = ['190,176,84', '20,34,10', '206,214,130', '120,92,44'][i % 4]!;
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, `rgba(${c},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.restore();
}

/** Palmwedel, Fuß unten Mitte. cols: drei bis vier Töne, der dritte ist der dunkelste. */
export function wedel(cols: readonly string[], rib: string, seed: number, luecken: number, n = 104, breit = 1) {
  return (g: G2, w: number, h: number): void => {
    // Fiedern stehen erst nach vorn und hängen außen durch; der Wind zieht kleine Gruppen leicht zusammen, dazwischen fehlt ab und zu eine
    const r = rng(seed), q = rng(seed * 31 + 7), gruppe = [-1, 1].map(() => { const o: [number, number, number][] = []; while (o.length < n) { const m = 4 + Math.floor(q() * 8), l = 0.88 + q() * 0.14, st = 0.8 + q() * 0.45; for (let j = 0; j < m; j++) o.push([l, st, j === m - 1 && q() < 0.3 ? 2 : j / m - 0.5]); } return o; });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = h * (0.94 - t * 0.85), len = w * 0.49 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.8)), 0.55);
      for (const s of [-1, 1]) {
        const [bl, steil, zug] = gruppe[s < 0 ? 0 : 1]![i]!;
        if (r() < luecken || zug === 2) continue;
        // Zur Spitze hin legen sich die Fiedern nach vorn
        const vorn = Math.max(0, t - 0.86) / 0.14, l = len * bl * (0.86 + r() * 0.16) * (1 - 0.72 * vorn * vorn), rise = Math.min(y - h * 0.012, h * (0.085 - t * 0.03 + 0.05 * vorn) * steil * (0.9 + r() * 0.2));
        const x1 = w / 2 + s * l, y1 = y - rise * (0.62 + 0.3 * r() + 0.1 * vorn) + h * 0.009 * zug * (1 - vorn), f = cols[Math.floor(r() * cols.length)]!;
        fieder(g, w / 2, y, w / 2 + s * l * 0.5, y - rise * 0.92, x1, y1, w * (0.0075 + 0.0035 * r()) * breit, cols[2]!, f, r() < 0.3 ? rib : f);
      }
    }
    const gr = g.createLinearGradient(w * 0.475, 0, w * 0.525, 0), hoch = g.createLinearGradient(0, h, 0, h * 0.08);
    gr.addColorStop(0, 'rgba(30,30,8,0.4)'); gr.addColorStop(0.4, 'rgba(255,250,200,0.16)'); gr.addColorStop(1, 'rgba(30,30,8,0.35)');
    hoch.addColorStop(0, rib); hoch.addColorStop(1, cols[0]!);
    for (const f of [hoch, gr]) {
      g.fillStyle = f;
      g.beginPath(); g.moveTo(w * 0.478, h); g.lineTo(w * 0.497, h * 0.08); g.lineTo(w * 0.503, h * 0.08); g.lineTo(w * 0.522, h); g.fill();
    }
    altern(g, w, h, seed + 5);
  };
}

/** Fächerblatt: gefaltete Segmente, außen geschlitzt, Spitzen angetrocknet und teils geknickt. */
export function faecher(g: G2, w: number, h: number, cols: readonly string[], seed: number): void {
  const r = rng(seed), cx = w / 2, cy = h * 0.8, n = 46, da = (Math.PI * 1.34) / n;
  g.strokeStyle = cols[1]!; g.lineWidth = w * 0.018;
  g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, cy); g.stroke();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = Math.PI * (-0.17 + t * 1.34) + Math.PI + (r() - 0.5) * da * 0.35;
    const len = h * 0.76 * (0.74 + 0.26 * Math.sin(Math.PI * t)) * (0.84 + r() * 0.16) * (Math.abs(t - 0.5) > 0.42 ? 0.72 : 1);
    const lx = Math.min((w * 0.49) / Math.max(0.05, Math.abs(Math.cos(a))), len), m = lx * (0.52 + r() * 0.12), P = (b: number, l: number): [number, number] => [cx + Math.cos(b) * l, cy + Math.sin(b) * l];
    const tip = P(a + (r() - 0.5) * da * 1.1, lx), trocken = 0.8 + r() * 0.14, ton = cols[Math.floor(r() * 2)]!;
    for (const s of [-1, 1]) {
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, lx);
      gr.addColorStop(0, cols[2]!); gr.addColorStop(0.2, cols[2]!); gr.addColorStop(0.55, ton); gr.addColorStop(trocken, ton); gr.addColorStop(1, '#a88f58');
      g.fillStyle = gr;
      const zug = (): void => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(...P(a + s * da * 0.53, m)); g.quadraticCurveTo(...P(a + s * da * 0.34, lx * 0.84), ...tip); g.lineTo(...P(a, m)); g.fill(); };
      zug();
      // Die Falte: eine Seite liegt im Licht, die andere im Schatten
      g.fillStyle = s < 0 ? 'rgba(236,240,170,0.13)' : 'rgba(16,24,6,0.3)';
      zug();
    }
    g.strokeStyle = 'rgba(214,218,150,0.28)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(...P(a, lx * 0.08)); g.lineTo(...P(a, lx * 0.86)); g.stroke();
  }
  altern(g, w, h, seed + 11);
}

/** Halme im Büschel: unten dunkel und dicht, oben hell oder trocken. */
export function halme(g: G2, w: number, h: number, cols: readonly string[], n: number, seed: number, streu = 0.5, dick = 1): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = w * (0.5 + (r() - 0.5) * streu), l = h * (0.35 + r() * 0.6), b = (x / w - 0.5) * w * 0.9 * (0.5 / streu) + (r() - 0.5) * w * 0.3, k = (3.4 + r() * 4.4) * dick;
    const f = cols[Math.floor(r() * cols.length)]!, x1 = Math.max(4, Math.min(w - 4, x + b)), y1 = h - l + Math.abs(b) * 0.12;
    fieder(g, x, h + 2, x + b * 0.2, h - l * 0.72, x1, y1, k, '#3a4220', f, r() < 0.4 ? cols[1]! : f);
  }
  // Fußschatten
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(0, h, 0, h * 0.55);
  gr.addColorStop(0, 'rgba(18,22,6,0.55)'); gr.addColorStop(1, 'rgba(18,22,6,0)');
  g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5);
  g.restore();
}

/** Palmkrone aus der Ferne: gebogene Wedel, von denen dünne Fiedern hängen. trocken = Anteil dürrer Wedel. */
export function krone(cols: readonly string[], duerr: string, seed: number, trocken: number) {
  return (g: G2, w: number, h: number): void => {
    const r = rng(seed), cx = w / 2, cy = h * 0.44, wedelZahl = 30;
    // Hinten liegende Wedel zuerst
    const alle = Array.from({ length: wedelZahl }, (_, i) => ({ a: (i / wedelZahl) * 6.283 + (r() - 0.5) * 0.22, l: w * (0.39 + r() * 0.08), q: r() })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    for (const { a, l, q } of alle) {
      const auf = Math.sin(a), alt = auf > 0.35 && q < trocken, x = cx + Math.cos(a) * l, y = cy + auf * l * 0.66 + h * (auf > -0.4 ? 0.12 : 0.02), mx = cx + Math.cos(a) * l * 0.55, my = cy + auf * l * 0.46 - h * 0.07;
      const f = alt ? duerr : cols[Math.floor(q * cols.length)]!;
      for (let k = 3; k < 34; k++) {
        const t = k / 34, u = 1 - t, bx = u * u * cx + 2 * u * t * mx + t * t * x, by = u * u * cy + 2 * u * t * my + t * t * y, lang = 34 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.84)), 0.6) * (0.8 + r() * 0.35);
        for (const s of [-1, 1]) fieder(g, bx, by, bx + s * 7 + Math.cos(a) * 7, by + lang * 0.3, bx + s * 10 + Math.cos(a) * 13, by + lang, 2.3, cols[2]!, f, f);
      }
      g.strokeStyle = alt ? duerr : cols[1]!; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(mx, my, x, y); g.stroke();
    }
    altern(g, w, h, seed + 3, 0.8);
  };
}

/** Dichtes Kleinlaub einer Hecke: unten dunkle, oben helle Blätter mit Mittelrippe. */
export function kleinlaub(g: G2, w: number, h: number, r: R): void {
  const schicht = [['#29351a', '#334120', '#222d15'], ['#46582b', '#526530', '#3d4e25', '#5b4a2c'], ['#647a39', '#728843', '#5a7034', '#86944c']];
  for (let i = 0; i < 1700; i++) {
    const x = r() * w, y = r() * h, e = Math.min(x, w - x, y, h - y), t = i / 1700;
    if (e < 40 && r() < 0.6 - e / 90) continue;
    const c = schicht[t < 0.34 ? 0 : t < 0.72 ? 1 : 2]!, a = r() * 6.283, l = 11 + r() * 7;
    g.fillStyle = c[Math.floor(r() * c.length)]!;
    g.beginPath(); g.ellipse(x, y, l, l * 0.44, a, 0, 7); g.fill();
    g.fillStyle = 'rgba(10,18,4,0.25)';
    g.beginPath(); g.ellipse(x, y, l, l * 0.44, a, 0, Math.PI); g.fill();
  }
}
