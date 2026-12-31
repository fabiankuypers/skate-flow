/** src/look/weit/mengeDinge.ts: was die Zuschauer tragen und halten, in ein einziges Netz gebündelt. Jede Ecke weiß, wem sie gehört und an welchem Gelenk sie hängt. */
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { onSprache, t as text } from '../../core/sprache';
import { GLIED } from './mengeMensch';
import { Netz, lin, type V3 } from './mengeNetz';

export type DingName = 'strohhut' | 'kegelhut' | 'kappe' | 'sonnenhut' | 'kranz' | 'stirnband' | 'brille' | 'handy' | 'kokos' | 'becher' | 'schild' | 'stab' | 'brett' | 'schirm' | 'laptop' | 'rollschuh' | 'kamera' | 'megafon' | 'klappe' | 'angel' | 'korb' | 'faecher' | 'kopfhoerer';
export const WORTE = ['MEHR!', 'WOW', '10', 'NOCHMAL', 'JAAA!', 'HÖHER!', 'IRRE', 'ZUGABE'] as const;
const FELD = 4;

/** Schilder: handgemalte Wörter auf Pappe, zwei Spalten mal vier Zeilen. */
export function schriftBild(): Texture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!, PAPPE = ['#f4efe2', '#ffd84a', '#f4efe2', '#ff8f6b', '#8fd8e8', '#f4efe2', '#ffd84a', '#f7b7cf'], TINTE = ['#c8202a', '#1c2430', '#1b57a8', '#1c2430', '#1c2430', '#1f7a45', '#c8202a', '#1c2430'];
  const male = (): void => WORTE.forEach((wort, i) => {
    const w = text(wort), x = (i % 2) * 512, y = Math.floor(i / 2) * 256;
    g.fillStyle = PAPPE[i]!; g.fillRect(x, y, 512, 256);
    g.strokeStyle = TINTE[i]!; g.lineWidth = 9; g.strokeRect(x + 16, y + 16, 480, 224);
    g.save();
    g.translate(x + 256, y + 134); g.rotate(i % 3 === 0 ? -0.05 : i % 3 === 1 ? 0.04 : 0);
    g.fillStyle = TINTE[i]!; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 190;
    do { s -= 6; g.font = `900 ${s}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; } while (g.measureText(w).width > 420);
    g.fillText(w, 0, 0);
    g.restore();
  });
  male();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const ab = onSprache(() => { male(); t.needsUpdate = true; });
  t.addEventListener('dispose', ab);
  return t;
}

export class Dinge {
  readonly netz = new Netz();
  private wer = 0;

  private teil(glied: number, seite: number, hex: string, wurf = false, glut = 0, k = 1): Record<string, readonly number[]> {
    return (this.netz.jetzt = { aTeil: [glied, seite], aWer: [this.wer], aFarbe: [...lin(hex, k), glut], aMehr: [-1, -1, wurf ? 1 : 0] });
  }

  dazu(wer: number, name: DingName, c: string, extra: { wort?: number; wurf?: boolean; seite?: number; c2?: string; glut?: number } = {}): void {
    this.wer = wer;
    const n = this.netz, wurf = extra.wurf ?? false, K = GLIED.dKopf, H = GLIED.dHand, s = extra.seite ?? -1, c2 = extra.c2 ?? '#2b2a28';
    const scheibe = (g: number, e: number, hex: string, ringe: readonly (readonly [number, number, number])[], seg: number, w = wurf, glut = 0): void => { this.teil(g, e, hex, w, glut); n.rohr(ringe.map(([y, r, z]) => [y, r, r, z, 0]), seg, 0, true, true, 'aLeer'); };
    switch (name) {
      case 'strohhut': case 'sonnenhut': {
        const R = name === 'strohhut' ? 0.19 : 0.235;
        scheibe(K, 0, c, [[0.045, R, -0.008], [0.058, R + 0.004, -0.008], [0.07, 0.112, -0.006], [0.135, 0.1, -0.006], [0.16, 0.07, -0.006], [0.163, 0.02, -0.006]], 14);
        scheibe(K, 0, c2, [[0.066, 0.1165, -0.006], [0.094, 0.1125, -0.006]], 14);
        break;
      }
      case 'kegelhut':
        scheibe(K, 0, c, [[0.03, 0.235, 0], [0.036, 0.242, 0], [0.1, 0.155, 0], [0.165, 0.07, 0], [0.2, 0.012, 0]], 16);
        break;
      case 'kappe': {
        // Baseballkappe aus sechs Bahnen: gewölbte Krone, vorn steiler, Nähte und Knopf, Abzeichen, ein gebogener Schirm von 7 cm mit Dicke
        const [f0, f1, f2] = lin(c), g = f0 * 0.3 + f1 * 0.55 + f2 * 0.15, matt = 0.72 / (1 + 1.1 * Math.max(0, Math.max(f0, f1, f2) - 0.2)), ton = (k: number, w2 = 0): readonly number[] => [f0, f1, f2].map((v) => ((v * 0.68 + g * 0.32) * matt * k) * (1 - w2) + 0.5 * w2);
        const farbe = (k: number, w2 = 0): void => { this.teil(K, 0, c, wurf); this.netz.jetzt.aFarbe = [...ton(k, w2), 0]; }, leer = { aLeer: [0] }, U = 0.02;
        const krone = (w: number, h: number, dick = 0): V3 => { const r = Math.cos(h) ** 0.72 + dick, vorn = Math.max(0, Math.cos(w)); return [Math.sin(w) * (0.0915 * r), U + (0.108 + 0.006 * vorn) * Math.sin(h) + dick * 0.09 * Math.sin(h), -0.002 + Math.cos(w) * (0.109 + 0.004 * Math.sin(h * 2) * vorn) * r]; };
        farbe(1); n.anfang();
        const S = 18, R = 5, netz = Array.from({ length: R + 1 }, (_, i) => Array.from({ length: i === R ? 1 : S }, (__, k) => n.ecke(...krone((k / S) * Math.PI * 2, (i / R) * Math.PI * 0.5), leer)));
        for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const o = netz[i]!, u = netz[i + 1]!, q = u.length, x = o[k]!, y = o[(k + 1) % S]!, v = u[k % q]!, z = u[(k + 1) % q]!; if (v !== z) n.idx.push(x, y, z); n.idx.push(x, z, v); }
        n.ende();
        farbe(0.62); for (let i = 0; i < 6; i++) n.schlauch(Array.from({ length: 5 }, (_, j) => krone((i / 6) * Math.PI * 2, (j / 4) * 1.5, 0.004)), 0.0013, 3, () => leer);
        n.kugel(6, 3, ([x, y, z]) => ({ p: [x * 0.008, U + 0.109 + y * 0.005, z * 0.008 - 0.002], f: leer }));
        farbe(1, 0.6); for (const e of [-1, 0]) { const v = [[e, 0.42], [e + 1, 0.42], [(e + 1) * 0.85, 0.8], [e * 0.85, 0.8]].map(([w, h]) => krone(w! * 0.2, h!, 0.022)); n.flaeche(v, false, v.map(() => leer)); }
        const schirm = (q: number, t: number, d: number): V3 => { const w = q * 1.12, l = 0.074 * Math.cos(q * 1.35) ** 0.55, i = krone(w, 0.02, -0.02), x = i[0] + Math.sin(w) * l * 0.35 * t; return [x, U + 0.006 - 0.012 * t - 0.2 * Math.abs(x) ** 1.35 + 0.0125 - d, i[2] + l * t]; };
        for (const [d, k, um] of [[0, 0.92, false], [0.0035, 0.45, true]] as const) {
          farbe(k); n.anfang();
          const B = 10, e = [0, 0.5, 1].map((t) => Array.from({ length: B + 1 }, (_, i) => n.ecke(...schirm((i / B) * 2 - 1, t, d), leer)));
          for (let t = 0; t < 2; t++) for (let i = 0; i < B; i++) { const x = e[t]![i]!, y = e[t]![i + 1]!, v = e[t + 1]![i]!, z = e[t + 1]![i + 1]!; if (um) n.idx.push(x, z, v, x, y, z); else n.idx.push(x, v, z, x, z, y); }
          n.ende();
        }
        farbe(0.7); n.schlauch(Array.from({ length: 9 }, (_, i) => schirm((i / 8) * 2 - 1, 1, 0.0018)), 0.0022, 4, () => leer);
        break;
      }
      case 'kranz':
        // Grünes Band, darauf offene Blüten mit fünf Blättern und gelber Mitte, dazwischen Laub
        this.teil(K, 0, '#3f5c2a', wurf);
        n.rohr([[0.055, 0.0935, 0.1095, 0, 0], [0.062, 0.0975, 0.1135, 0, 0], [0.069, 0.0925, 0.1085, 0, 0]], 12, 0, false, false, 'aLeer');
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2, blume = i % 2 === 0, S = Math.sin(a), C = Math.cos(a), g = 0.9 + 0.2 * Math.sin(i * 2.4), kipp = 0.35 + 0.25 * Math.sin(i * 1.7), dr = i * 1.3;
          const ort = (u: number, v: number, w: number): V3 => { const q = (blume ? 0.102 : 0.097) + w * Math.cos(kipp) - v * Math.sin(kipp), y = 0.062 + v * Math.cos(kipp) + w * Math.sin(kipp); return [S * q + C * u, y, C * (q + 0.016) - S * u]; };
          const stern = (hex: string, ecken: number, r: (j: number) => number, w: (j: number) => number, mitte: number): void => {
            this.teil(K, 0, hex, wurf);
            const v: V3[] = [ort(0, 0, mitte), ...Array.from({ length: ecken + 1 }, (_, j): V3 => { const t = dr + ((j % ecken) / ecken) * Math.PI * 2; return ort(Math.cos(t) * r(j) * g, Math.sin(t) * r(j) * g, w(j)); })];
            n.flaeche(v, false, v.map(() => ({ aLeer: [0] })));
          };
          if (blume) { stern(i % 6 === 0 ? c2 : c, 15, (j) => (j % 3 === 0 ? 0.012 : 0.028), (j) => (j % 3 === 0 ? 0.003 : 0.011), 0.002); stern('#e8b23a', 5, () => 0.0065, () => 0.004, 0.009); }
          else stern('#4c7034', 4, (j) => (j % 2 === 0 ? 0.027 : 0.009), (j) => (j % 2 === 0 ? 0.006 : 0), 0.004);
        }
        break;
      case 'stirnband': scheibe(K, 0, c, [[0.036, 0.096, 0], [0.04, 0.104, 0], [0.062, 0.1, 0], [0.064, 0.09, 0]], 12, false); break;
      case 'brille':
        for (const e of [-1, 1]) { this.teil(K, 0, c); n.kugel(8, 3, ([x, y, z]) => ({ p: [e * 0.033 + x * 0.024, 0.006 + y * 0.019, 0.094 - Math.abs(x) * 0.006 + z * 0.006], f: { aLeer: [0] } })); n.schlauch([[e * 0.054, 0.012, 0.086], [e * 0.08, 0.012, 0.04], [e * 0.084, 0.006, -0.01]], 0.004, 4, () => ({ aLeer: [0] })); }
        break;
      case 'kopfhoerer':
        for (const e of [-1, 1]) { this.teil(K, 0, c); n.kugel(7, 4, ([x, y, z]) => ({ p: [e * 0.092 + x * 0.02, y * 0.036, z * 0.034 - 0.006], f: { aLeer: [0] } })); }
        this.teil(K, 0, c); n.schlauch(Array.from({ length: 7 }, (_, i): V3 => { const a = (i / 6 - 0.5) * Math.PI; return [Math.sin(a) * 0.098, Math.cos(a) * 0.142, -0.006]; }), 0.009, 4, () => ({ aLeer: [0] }));
        break;
      case 'handy':
        this.quader(H, s, '#17181b', [0, 0.05, 0.03], [0.078, 0.15, 0.01], false, 0);
        this.quader(H, s, '#9fc4e8', [0, 0.05, 0.0235], [0.066, 0.134, 0.002], false, 0.7);
        break;
      case 'kamera':
        this.quader(H, s, '#1d1e21', [0, 0.05, 0.02], [0.15, 0.1, 0.09], false, 0);
        this.teil(H, s, '#2c2e33'); n.schlauch([[0, 0.05, 0.06], [0, 0.05, 0.17]], [0.042, 0.048], 9, () => ({ aLeer: [0] }));
        this.quader(H, s, '#ff3b30', [0.05, 0.106, 0.03], [0.014, 0.012, 0.014], false, 2.2);
        break;
      case 'kokos':
        this.teil(H, s, c, wurf); n.kugel(9, 6, ([x, y, z]) => ({ p: [x * 0.078, Math.min(0.055, y * 0.085) + 0.035, z * 0.078 + 0.035], f: { aLeer: [0] } }));
        this.teil(H, s, '#fff6e6', wurf); n.schlauch([[0, 0.088, 0.035], [0, 0.093, 0.035]], 0.05, 9, () => ({ aLeer: [0] }));
        this.teil(H, s, c2, wurf); n.schlauch([[0.01, 0.07, 0.045], [0.02, 0.17, 0.05], [0.045, 0.2, 0.05]], 0.0055, 4, () => ({ aLeer: [0] }));
        break;
      case 'becher': this.teil(H, s, c, wurf); n.schlauch([[0, -0.03, 0.035], [0, 0.09, 0.035]], [0.028, 0.038], 8, () => ({ aLeer: [0] })); break;
      case 'faecher': { this.teil(H, s, c, wurf); const f: V3[] = [[0, 0, 0.02], ...Array.from({ length: 8 }, (_, i): V3 => { const a = (i / 7 - 0.5) * 2.4; return [Math.sin(a) * 0.17, 0.03 + Math.cos(a) * 0.19, 0.03]; })]; n.flaeche(f, true, f.map(() => ({ aLeer: [0] }))); break; }
      case 'stab': {
        // Leuchtstab: heller Kern, zeigt aus der Faust nach oben
        this.teil(H, s, c, wurf, extra.glut ?? 2.6); n.schlauch([[0, -0.05, 0.03], [0, 0.0, 0.03], [0, 0.3, 0.03], [0, 0.32, 0.03]], [0.01, 0.014, 0.014, 0.006], 6, () => ({ aLeer: [0] }));
        break;
      }
      case 'megafon': this.teil(H, s, c); n.schlauch([[0, 0.05, -0.06], [0, 0.05, 0.06], [0, 0.06, 0.2], [0, 0.065, 0.27]], [0.028, 0.034, 0.075, 0.12], 16, () => ({ aLeer: [0] })); this.teil(H, s, '#1d1e21'); n.schlauch([[0, 0.065, 0.268], [0, 0.0652, 0.2712]], [0.108, 0.108], 16, () => ({ aLeer: [0] })); this.teil(H, s, c); n.schlauch([[0, 0.063, 0.24], [0, 0.0652, 0.276]], [0.02, 0.03], 8, () => ({ aLeer: [0] })); this.quader(H, s, '#26272b', [0, -0.005, 0.01], [0.03, 0.09, 0.04], false, 0); break;
      case 'klappe': this.quader(H, s, '#20242a', [0, 0.14, 0.02], [0.28, 0.2, 0.014], wurf, 0); for (let i = 0; i < 5; i++) this.quader(H, s, i % 2 ? '#1a1c20' : '#f2efe6', [-0.112 + i * 0.056, 0.262, 0.02], [0.056, 0.036, 0.018], wurf, 0); break;
      case 'angel': {
        const A = GLIED.dHandAufrecht;
        this.teil(A, s, '#2b2c30'); n.schlauch([[0, -0.35, 0], [0, 0.6, 0.25], [0, 1.35, 0.85]], [0.014, 0.012, 0.009], 5, () => ({ aLeer: [0] }));
        this.teil(A, s, c); n.kugel(7, 5, ([x, y, z]) => ({ p: [x * 0.055, 1.3 + y * 0.055, 0.9 + z * 0.15], f: { aLeer: [0] } }));
        break;
      }
      case 'schild': {
        const A = GLIED.dHandAufrecht, i = extra.wort ?? 0, u0 = (i % 2) * 0.5 + 0.004, v1 = 1 - Math.floor(i / 2) * 0.25 - 0.004, u1 = u0 + 0.492, v0 = v1 - 0.242, b = 0.36, y0 = 0.3, y1 = 0.66, z = 0.045;
        this.quader(A, s, '#b98a58', [0, 0.16, 0.02], [0.028, 0.95, 0.018], false, 0);
        this.quader(A, s, '#cfc3a8', [0, (y0 + y1) / 2, 0.036], [b * 2, y1 - y0, 0.012], false, 0);
        // Vorn und hinten beschriftet, beide Seiten lesbar
        for (const h of [1, -1]) {
          const zz = h > 0 ? z : 0.027, P: V3[] = [[-b * h, y0, zz], [b * h, y0, zz], [b * h, y1, zz], [-b * h, y1, zz]], uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
          this.teil(A, s, '#ffffff'); n.flaeche(P, false, uv.map((q) => ({ aMehr: [q[0]!, q[1]!, 0], aLeer: [0] })));
        }
        break;
      }
      case 'brett': {
        const A = GLIED.dHandAufrecht, m = 24, l = 1.95;
        this.netz.anfang();
        // Aufrecht neben dem Körper: Umriss mit runder Nase, dünn, mit Mittelstreifen
        this.teil(A, s, c);
        n.kugel(26, m, ([x, y, z]) => { const h = Math.asin(Math.max(-1, Math.min(1, y))) / (Math.PI / 2), w = 0.255 * Math.sqrt(Math.max(0, 1 - Math.abs(h) ** (h > 0 ? 2.1 : 3.4))), q = Math.hypot(x, z) || 1; const u = (x / q) * w, v = (z / q) * 0.026 * Math.min(1, w * 8); return { p: [s * (0.2 + u * 0.72 - v * 0.69), 0.135 + h * l * 0.5, 0.05 + u * 0.69 * 1 + v * 0.72], f: { aLeer: [0], aFarbe: [...lin(h > 0.72 || h < -0.86 ? c2 : c), 0] } }; });
        // Holzleiste in der Mitte und drei Finnen
        for (const e of [-1, 1]) n.schlauch(Array.from({ length: 13 }, (_, i) => { const h = -0.9 + i * 0.15, v = e * 0.0235; return [s * (0.2 - v * 0.69), 0.135 + h * l * 0.5, 0.05 + v * 0.72]; }), 0.0045, 4, () => ({ aLeer: [0], aFarbe: [...lin('#4a3524'), 0] }));
        for (const [u, h] of [[0, -0.86], [-0.11, -0.72], [0.11, -0.72]] as const) n.schlauch([[s * (0.2 + u * 0.72 + 0.02 * 0.69), 0.135 + h * l * 0.5 + 0.05, 0.05 + u * 0.69 - 0.02 * 0.72], [s * (0.2 + u * 0.72 + 0.12 * 0.69), 0.135 + h * l * 0.5 - 0.03, 0.05 + u * 0.69 - 0.12 * 0.72]], [0.035, 0.008], 5, () => ({ aLeer: [0], aFarbe: [...lin('#23272a'), 0] }));
        break;
      }
      case 'schirm': {
        const A = GLIED.dHandAufrecht, y = 0.98, seg = 10;
        this.teil(A, s, '#7a5c3c'); n.schlauch([[0, -0.12, 0.03], [0, y + 0.03, 0.03]], 0.011, 5, () => ({ aLeer: [0] }));
        for (const u of [false, true]) {
          n.anfang();
          const e: number[][] = [];
          for (let r = 0; r <= 3; r++) e.push(Array.from({ length: seg + 1 }, (_, k) => { const a = (k / seg) * Math.PI * 2, q = r / 3, R = 0.64 * Math.sin(q * 1.25) / Math.sin(1.25); this.teil(A, s, k % 2 ? c : c2, false, 0, u ? 0.7 : 1); return n.ecke(Math.sin(a) * R, y - 0.24 * q * q, 0.03 + Math.cos(a) * R, { aLeer: [0] }); }));
          for (let r = 0; r < 3; r++) for (let k = 0; k < seg; k++) { const a = e[r]![k]!, b = e[r]![k + 1]!, d = e[r + 1]![k]!, f = e[r + 1]![k + 1]!; if (u) n.idx.push(a, b, f, a, f, d); else n.idx.push(a, f, b, a, d, f); }
          n.ende();
        }
        break;
      }
      case 'laptop': {
        const B = GLIED.dBecken;
        this.quader(B, 0, '#b9bcc2', [0, 0.115, 0.36], [0.31, 0.014, 0.21], false, 0);
        this.quader(B, 0, '#a5a8ae', [0, 0.215, 0.475], [0.31, 0.2, 0.01], false, 0);
        this.quader(B, 0, '#bcd8ff', [0, 0.216, 0.4685], [0.285, 0.172, 0.002], false, 0.6);
        break;
      }
      case 'korb': this.teil(GLIED.dHandAufrecht, s, c); n.schlauch([[0, -0.36, 0.03], [0, -0.2, 0.03], [0, -0.12, 0.03]], [0.12, 0.17, 0.16], 10, () => ({ aLeer: [0] })); n.schlauch(Array.from({ length: 7 }, (_, i): V3 => { const a = (i / 6 - 0.5) * Math.PI; return [Math.sin(a) * 0.15, -0.13 + Math.cos(a) * 0.15, 0.03]; }), 0.01, 4, () => ({ aLeer: [0] })); break;
      case 'rollschuh':
        for (const e of [-1, 1]) {
          this.quader(GLIED.dFuss, e, c, [0, -0.015, 0.045], [0.1, 0.095, 0.27], false, 0);
          for (const x of [-0.04, 0.04]) for (const z of [-0.04, 0.13]) { this.teil(GLIED.dFuss, e, c2); n.schlauch([[x - 0.014, -0.085, z], [x + 0.014, -0.085, z]], 0.032, 7, () => ({ aLeer: [0] })); }
        }
        break;
    }
  }

  private quader(g: number, s: number, hex: string, m: V3, d: V3, wurf: boolean, glut: number): void {
    this.teil(g, s, hex, wurf, glut);
    const [x, y, z] = m, [a, b, c] = [d[0] / 2, d[1] / 2, d[2] / 2], P = (i: number, j: number, k: number): V3 => [x + i * a, y + j * b, z + k * c], L = Array.from({ length: FELD }, () => ({ aLeer: [0] }));
    for (const f of [[P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], [P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], [P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)]]) this.netz.flaeche(f, false, L);
  }
}
