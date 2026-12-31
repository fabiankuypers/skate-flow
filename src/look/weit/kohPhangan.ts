/** src/look/weit/kohPhangan.ts: Karstfelsen im Meer, der Mondballon, die Nachtfähre, Ladenhäuser mit Dächern, Hafenkran, Himmelslaternen. */
import { dickicht } from './dickicht';
import type { BuiltLevel } from '../../levels/types';
import { MOND } from '../../levels/weit/kohPhangan';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, type Kit, type P3 } from '../kit';
import { rng } from '../noise';
import { lampion, lightChain, tyre } from '../ortBau';
import { carpet, inRect, laneField, strauch, strecke, wiese } from '../ortBauBali';
import { placeSign } from '../ortKunst';
import { tuft, waterTank } from '../parts';
import { coconut, farCoconut } from '../tropenFlora';
import { dunst } from '../wasser';
import { ausleger, dachbild, dachflecken, dachhaus, felsgruppe, flaeche, gittermast, leinenSchmuck, schleudern, seilbock, type Dachhaus } from './bau';

const MEER = -2.1;

function felsen(k: Kit, built: BuiltLevel): void {
  for (const [i, id] of ['K-FELS1', 'K-FELS2', 'K-FELS3', 'K-SAEULE1', 'K-SAEULE2'].entries()) {
    const f = flaeche(built, id), r = rng(80 + i), gross = i < 3, mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2;
    felsgruppe(k, f, MEER - 1, f.y, 620 + i, { amp: gross ? 2.6 : 1.5, notch: 3.4, gruen: 2.6, vor: 0.7 });
    if (!gross) continue;
    const rampe = i === 2 ? 'n' : 'w', innen = laneField([strecke(mx + (rampe === 'w' ? 2 : 0), f.z0 + 6, mx + (rampe === 'w' ? 2 : 0), f.z1 - 6, 7), strecke(f.x0 + 8, mz, f.x1 - 4, mz, 6), strecke(mx, mz, f.x1, f.z1 - 8, 4)]), rand = inRect([f.x0, f.z0, f.x1, f.z1]);
    wiese(k, [f.x0, f.z0, f.x1, f.z1], f.y, (x, z) => Math.min(innen(x, z), rand(x, z) - 0.3, rampe === 'w' ? x - f.x0 - 5.2 : z - f.z0 - 5.2), 90 + i, { tint: '#e2ecae' });
    for (let j = 0; j < 130; j++) {
      const x = f.x0 + 0.7 + r() * (f.x1 - f.x0 - 1.4), z = f.z0 + 0.7 + r() * (f.z1 - f.z0 - 1.4);
      if (Math.abs(x - mx) < (f.x1 - f.x0) / 2 - 4 || Math.abs(z - mz) < (f.z1 - f.z0) / 2 - 4) continue;
      if (r() < 0.75) tuft(k, x, f.y, z, 0.3 + r() * 0.4, j, 'grassGreen'); else strauch(k, x, f.y, z, 0.7 + r() * 0.6, j, 'broad');
    }
    for (const [x, z] of [[f.x1 - 2, f.z0 + 2.2], [f.x0 + 1.6, f.z1 - 1.8]] as const) coconut(k, x, f.y, z, 9 + i, x + z, undefined, 0.2);
    // Dichter Saum an der Felskante, die Fahrkreuze bleiben frei
    dickicht(k, [f.x0 + 0.5, f.z0 + 0.5, f.x1 - 0.5, f.z1 - 0.5], f.y, (x, z) => Math.min(innen(x, z) - 0.6, rampe === 'w' ? x - f.x0 - 6 : z - f.z0 - 6), 620 + i, { abstand: 2.1, min: 0.4, dicht: 0.75, baum: 4, ton: [0.92, 1, 0.84] });
    // Büsche hängen über die Kante, nur neben den Fahrkreuzen
    const kante = (x: number, z: number): void => { if (innen(x, z) > 1) k.fundus((['busch_a', 'busch_c', 'busch_b', 'farn_a'] as const)[Math.floor(r() * 4)]!, [x, f.y - 1.5 - r() * 0.7, z], { amRand: true, dreh: r() * 360, mass: 1.6 + r() * 1.1, farbe: [1.2, 1.36, 1.06] }); };
    for (let a = 1; a < f.x1 - f.x0; a += 0.9 + r() * 0.8) { kante(f.x0 + a, f.z1 + 2.9); if (rampe === 'w') kante(f.x0 + a, f.z0 - 2.9); }
    for (let a = 1; a < f.z1 - f.z0; a += 0.9 + r() * 0.8) { kante(f.x1 + 2.9, f.z0 + a); if (rampe === 'n') kante(f.x0 - 2.9, f.z0 + a); }
    // Kleine Bar aus Lichterketten an der Rampenseite
    const c: P3[] = [[f.x0 + 1, f.y + 3.4, f.z0 + 1], [f.x1 - 1, f.y + 3.4, f.z0 + 1]];
    for (const p of c) k.tube('bambooPole', [[p[0], f.y, p[2]], p], 0.06, 6, '#cfae6e');
    lightChain(k, c[0]!, c[1]!, 0.9, { gap: 0.8, every: 7, power: 0.5, halo: 0.3 });
  }
  for (const [x, z, a, h, s] of [[-206, 20, 18, 44, 1], [-186, -92, 14, 30, 2], [-196, 150, 20, 36, 3], [-92, 150, 8, 14, 4], [-60, -86, 9, 20, 5]] as const) {
    felsgruppe(k, { x0: x - a, x1: x + a, z0: z - a * 0.8, z1: z + a * 0.8 }, MEER - 1, h, 640 + s, { amp: 3.6, notch: 3.4, gruen: 3.4, zacken: 5, cell: 2.4 });
    k.quad('grass', [[x - a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z - a * 0.8], [x - a, h - 0.3, z - a * 0.8]], '#7d8f55');
    for (let j = 0; j < 7; j++) farCoconut(k, x + Math.sin(j * 2.4) * a * 0.6, h - 0.3, z + Math.cos(j * 2.4) * a * 0.5, 8 + (j % 3) * 2, j + s * 10);
  }
}

/** Der Vollmond: ein leuchtender Ballon mit Mondmeeren und Kratern, mit Tauen an den Felsen festgemacht. Vor Sonnenuntergang ist er blasser, dann trägt die Zeichnung. */
function mond(k: Kit): void {
  const { x, y, z, r } = MOND, n = 34, m = 56, tag = !k.nacht;
  const D = (i: number, j: number): P3 => { const b = (i / n) * Math.PI, a = (j / m) * Math.PI * 2; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
  // Die Zeichnung (Meere, Krater) rechnet der Stoff 'mondball' aus Länge und Breite
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const e = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const, d = e.map(([a, b]) => D(a, b));
    k.poly('mondball', d.map((v): P3 => [x + v[0] * r, y + v[1] * r, z + v[2] * r]), e.map(([a, b]) => [(b / m) * Math.PI * 2, (a / n) * Math.PI] as const), tag ? [1, 1, 1] : [0, 0, 0], { normals: d, shadow: false });
  }
  k.halo([x, y, z], r * 2.3, '#ffe9b8', tag ? 0.28 : 0.5);
  for (const [a, b, c] of [[-113, 32, 3.4], [-128, 32, 3.4], [-116, 24, 60.6], [-134, 24, 60.6]] as const) k.wire([x + (a - x) * 0.32, y + (b - y) * 0.7, z + (c - z) * 0.22], [a, b, c], 1.1, 0.05, '#c9b78e');
  k.lamp([x, y - r - 2, z], '#ffe9b8', 6);
}

/** Startplatz: Mondkalender auf dem Boden. Acht Mondphasen um einen Ring, der Vollmond zeigt zum Mondseil. Dazu verwehter Sand und alte Fugen. */
function mondkalender(k: Kit): void {
  const cx = -112.6, cz = -21.6, y = 32.012, A = '#d9cba6', B = '#3d5a68', C = '#c9723f';
  const T = (a: number, g: number, x = cx, z = cz, h = 0): P3 => [x + Math.cos(a) * g, y + h, z + Math.sin(a) * g];
  const ring = (r0: number, r1: number, t: string, x = cx, z = cz, h = 0, n = 40): void => { const u = r0 === 0 ? 0.5 : 0.42; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; k.poly('coat', [T(b, r0, x, z, h), T(b, r1, x, z, h), T(a, r1, x, z, h), T(a, r0, x, z, h)], [[u, 0.5], [1 - 0.42, 0.5], [1 - 0.42, 0.5], [u, 0.5]], t, { normal: [0, 1, 0], shadow: false }); } };
  ring(3.5, 3.62, A); ring(5.3, 5.55, B); ring(5.62, 5.7, A);
  for (let i = 0; i < 56; i++) { const a = (i / 56) * 6.2832, l = i % 7 ? 0.16 : 0.42; k.poly('coat', [T(a + 0.014, 5.3 - l), T(a + 0.014, 5.3), T(a - 0.014, 5.3), T(a - 0.014, 5.3 - l)], [[0.45, 0.45], [0.55, 0.45], [0.55, 0.55], [0.45, 0.55]], A, { normal: [0, 1, 0], shadow: false }); }
  // Phasen: dunkle Scheibe, darauf der helle Teil zwischen Rand und Schattengrenze
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 + (i / 8) * 6.2832, x = cx + Math.cos(a) * 4.45, z = cz + Math.sin(a) * 4.45, R = i === 0 ? 0.72 : 0.55, voll = Math.cos((i / 8) * 6.2832), n = 18;
    ring(0, R, i === 0 ? C : B, x, z, 0.002, 22);
    const s = i <= 4 ? 1 : -1, kante = (v: number): number => Math.sqrt(Math.max(0, 1 - v * v)) * R * 0.88;
    if (i !== 4) for (let j = 0; j < n; j++) {
      const v0 = -1 + (2 * j) / n, v1 = -1 + (2 * (j + 1)) / n, P = (v: number, e: number): P3 => [x + s * e * kante(v), y + 0.005, z + v * R * 0.88];
      const c: P3[] = [P(v0, 1), P(v1, 1), P(v1, -voll), P(v0, -voll)];
      const fl = (c[1]![0] - c[0]![0]) * (c[2]![2] - c[0]![2]) - (c[1]![2] - c[0]![2]) * (c[2]![0] - c[0]![0]) + (c[2]![0] - c[0]![0]) * (c[3]![2] - c[0]![2]) - (c[2]![2] - c[0]![2]) * (c[3]![0] - c[0]![0]);
      k.poly('coat', fl > 0 ? c.reverse() : c, [[0.45, 0.45], [0.55, 0.45], [0.55, 0.55], [0.45, 0.55]], A, { normal: [0, 1, 0], shadow: false });
    }
  }
  // Sand vom Strand, den der Wind an die Beete und die Rampe geweht hat
  const sand = (f: (x: number, z: number) => number, r: readonly [number, number, number, number]): void => carpet(k, 'sand', r, y + 0.004, (x, z) => f(x, z) + 0.5 * Math.sin(x * 1.3 + z * 0.7) + 0.3 * Math.sin(x * 2.9 - z * 2.1), { res: 0.8, tint: '#cbb28c' });
  sand((x, z) => 1.5 - (x + 125) * 0.9 - Math.abs(z + 20) * 0.05, [-125, -31, -120, -3]); sand((x, z) => 1.3 + (x + 99.4) * 0.8 - Math.abs(z + 24) * 0.12, [-104, -34, -99, -14]);
}

function faehre(k: Kit, built: BuiltLevel): void {
  const d = flaeche(built, 'K-DECK'), WEISS = '#d5cfbf', BLAU = '#24536f', ROT = '#8f3a2c', V = 0.3;
  // Rumpf: rotes Unterwasserschiff, blaues Band, weiße Bordwand; vorn läuft er spitz zu
  const umriss: [number, number][] = [[d.x0 - V, d.z1 + V], [d.x0 - V, d.z0 + 4], [d.x0 + 2, d.z0 - 5], [d.x0 + 8, d.z0 - 13], [(d.x0 + d.x1) / 2, d.z0 - 18], [d.x1 - 8, d.z0 - 13], [d.x1 - 2, d.z0 - 5], [d.x1 + V, d.z0 + 4], [d.x1 + V, d.z1 + V], [d.x0 - V, d.z1 + V]];
  for (let i = 0; i + 1 < umriss.length; i++) {
    const [ax, az] = umriss[i]!, [bx, bz] = umriss[i + 1]!, mitte = (d.x0 + d.x1) / 2, e = (v: number, q: number, l: number): number => (v < q ? v + l : v > q ? v - l : v);
    for (const [y0, y1, t, l0, l1] of [[-3, -1.2, ROT, 0, 0], [-1.2, 2.2, BLAU, 0, 0], [2.2, 5.92, WEISS, 0, 0]] as const) k.quad('steel', [[e(bx, mitte, l0), y0, bz], [e(ax, mitte, l0), y0, az], [ax === mitte ? ax : e(ax, mitte, l1), y1, az], [e(bx, mitte, l1), y1, bz]], t);
  }
  k.poly('steel', umriss.slice(1, 8).map(([x, z]): P3 => [x, 5.85, z]).reverse(), umriss.slice(1, 8).map(([x, z]): [number, number] => [x, z]).reverse(), '#8f9a94', { normal: [0, 1, 0] });
  // Scheuerleiste, Reling-Verschanzung, Speigatten, Bullaugen, Namenszug, Festmacher und Rettungsringe: Eine Fähre ist nie eine glatte Wand
  for (const [x, f] of [[d.x1 + V, EAST], [d.x0 - V, WEST]] as const) {
    const L = d.z1 - d.z0 - 4, F = new Frame([x, 0, f === EAST ? d.z1 + V : d.z0 + 4], f);
    for (const [y, h, t, c] of [[2.02, 0.3, 0.2, '#1a2126'], [5.62, 0.26, 0.12, '#c9c2b0'], [-1.26, 0.1, 0.03, '#c9c2b0']] as const) k.box('steel', F, 0.2, L, y, y + h, 0, t, c, 'b');
    for (let a = 2.2; a < L - 1; a += 4.5) { k.box('dark', F, a - 0.32, a + 0.32, 5.12, 5.3, 0, 0.03, '#0d0f10', 'b'); k.box('steel', F, a - 0.4, a + 0.4, 5.02, 5.1, 0, 0.1, '#8d8778', 'b'); }
    for (let a = 4.6; a < L - 2; a += 2.3) {
      const c = F.p(a, 3.95, 0.02), an = Math.abs(Math.sin(a * 7.7)) > 0.55;
      k.tube('messing', Array.from({ length: 13 }, (_, i): P3 => F.p(a + 0.24 * Math.cos(i * 0.5236), 3.95 + 0.24 * Math.sin(i * 0.5236), 0.04)), 0.045, 6, '#9a7a45', { cap: false, shadow: false });
      k.tube(an ? 'glow' : 'dunkelglas', [c, F.p(a, 3.95, 0.05)], 0.22, 14, an ? scale('#ffb866', 0.55) : '#10161b', { shadow: false });
    }
  }
  // Wasserlinie: nasser Algenrand mit unruhiger Oberkante und Seepocken, Plattenstöße, Rostläufer unter den Speigatten
  for (const [x, f] of [[d.x1 + V, EAST], [d.x0 - V, WEST]] as const) {
    const L = d.z1 - d.z0 - 4, F = new Frame([x, 0, f === EAST ? d.z1 + V : d.z0 + 4], f), hoch = (a: number): number => 0.72 + 0.2 * Math.sin(a * 0.9) + 0.13 * Math.sin(a * 2.7 + 1) + 0.07 * Math.sin(a * 7.1);
    for (let a = 0.2; a < L - 0.1; a += 0.55) {
      const b = Math.min(L, a + 0.55), P = (q: number, y: number, t: number): P3 => F.p(q, y, t);
      k.quad('steel', [P(a, -0.4, 0.012), P(b, -0.4, 0.012), P(b, hoch(b) * 0.62, 0.012), P(a, hoch(a) * 0.62, 0.012)], '#141f12');
      k.quad('steel', [P(a, hoch(a) * 0.62, 0.011), P(b, hoch(b) * 0.62, 0.011), P(b, hoch(b), 0.011), P(a, hoch(a), 0.011)], '#2f4324');
    }
    for (let a = 3; a < L - 1; a += 6) k.box('dark', F, a, a + 0.025, 0.9, 5.6, 0, 0.008, '#2a2d2e', 'b');
    for (let a = 2.2, i = 0; a < L - 1; a += 4.5, i++) { k.decal(F, a, 5.02 - 2.4 - (i % 3) * 0.5, 0.8 + (i % 2) * 0.35, 'leak', '#b0683c', 2.4 + (i % 3) * 0.5, 0.02); if (i % 2) k.decal(F, a + 1.7, 0.55, 0.7, 'leak', '#a4552c', 1.5, 0.02); }
  }
  for (let z = d.z0 + 14; z < d.z1 - 4; z += 17) {
    k.wire([d.x1 + 0.4, 5.3, z], [d.x1 + 5.4, 0.55, z + 6], 0.5, 0.045, '#a8946a');
    k.tube('guss', [[d.x1 + 5.4, 0, z + 6], [d.x1 + 5.4, 0.5, z + 6], [d.x1 + 5.4, 0.62, z + 6]], [0.17, 0.15, 0.24], 10, '#23262a');
  }
  for (let z = d.z0 + 8; z < d.z1; z += 9) { tyre(k, [d.x1 + 0.55, 0.6, z], EAST, 0.6); }
  // Aufbauten mit Fensterbändern
  for (const [id, n] of [['K-SALON', 2], ['K-BRUECKE', 1]] as const) {
    const s = flaeche(built, id), H = s.y - s.y0 - 0.08;
    for (const [f, w] of [[new Frame([s.x0 - V, s.y0, s.z1 + V], SOUTH), s.x1 - s.x0 + 2 * V], [new Frame([s.x1 + V, s.y0, s.z0 - V], NORTH), s.x1 - s.x0 + 2 * V], [new Frame([s.x1 + V, s.y0, s.z1 + V], EAST), s.z1 - s.z0 + 2 * V], [new Frame([s.x0 - V, s.y0, s.z0 - V], WEST), s.z1 - s.z0 + 2 * V]] as const) {
      const g = f.n === SOUTH ? 1 : 0;
      if (g) continue; // Südseite trägt die Rampe
      k.box('steel', f, 0, w, 0, H, -0.2, 0, WEISS, 'btu');
      for (let l = 0; l < n; l++) for (let a = 0.8; a + 1.5 < w; a += 2.1) { const y = 0.9 + l * 2.1 + (n === 1 ? 1.4 : 0); // Kabinenfenster: Rahmen, Scheibe, Vorhang, nur manche beleuchtet
        const hell = Math.abs(Math.sin(a * 12.9 + l * 7.3 + w)) , an = hell > 0.42;
        k.box('guss', f, a - 0.07, a + 1.57, y - 0.07, y + 1.12, 0, 0.05, '#6d747a', 'b');
        if (!an) k.box('dunkelglas', f, a, a + 1.5, y, y + 1.05, 0.05, 0.056, '#10161b', 'bltru');
        else {
          // Kabine im Lampenlicht: oben hell, zu den Ecken und zum Boden dunkler, davor Umrisse von Lehne und Schirmlampe
          const m = a + 0.45 + 0.6 * Math.abs(Math.sin(a * 5.1 + l)), T = (u: number, v: number): P3 => f.p(a + u * 1.5, y + v * 1.05, 0.056), L = (u: number, v: number): readonly [number, number, number] => scale('#ffb766', (0.28 + 0.8 * hell) * (0.2 + 0.8 * v ** 1.3) * (1 - 0.5 * Math.abs(u - (m - a) / 1.5)));
          for (let i = 0; i < 4; i++) for (const [v0, v1] of [[0, 0.45], [0.45, 1]] as const) { const E = [[i / 4, v0], [(i + 1) / 4, v0], [(i + 1) / 4, v1], [i / 4, v1]] as const; k.poly('glow', E.map(([u, v]) => T(u, v)), E, '#ffffff', { normal: f.n, tints: E.map(([u, v]) => L(u, v)), shadow: false }); }
          k.box('dark', f, m - 0.24, m + 0.2, y, y + 0.3 + 0.16 * hell, 0.057, 0.06, '#1c1410', 'bltru');
        }
        if (an) for (const [p, q] of [[a, a + 0.14 + 0.3 * hell], [a + 1.5 - 0.2, a + 1.5]] as const) k.box('cloth', f, p, q, y, y + 1.05, 0.056, 0.062, '#8a6a4a', 'bltru');
        k.box('guss', f, a + 0.72, a + 0.78, y, y + 1.05, 0.05, 0.075, '#6d747a', 'b');
        k.box('guss', f, a - 0.1, a + 1.6, y - 0.13, y - 0.07, 0, 0.12, '#8b9196', 'b'); }
      k.box('steel', f, 0, w, H - 0.32, H - 0.03, 0, 0.12, BLAU, 'b');
    }
  }
  // Schornsteine, Mast und Lichter über die Toppen, außerhalb der Fahrwege
  for (const x of [d.x0 + 1.2, d.x1 - 1.2]) { k.tube('steel', [[x, 6, 100], [x, 14, 101]], 0.95, 14, ROT); k.tube('steel', [[x, 12.4, 100.8], [x, 13.5, 100.94]], 0.99, 14, WEISS, { cap: false }); dunst(k, x, 16, 102, 5, 5, 0.25); }
  const m: P3 = [-29, 27, 43], bug: P3 = [-29, 8.4, d.z0 - 16], heck: P3 = [-29, 12, 113];
  k.tube('steel', [[m[0], 16, m[2]], m], [0.2, 0.1], 7, WEISS); k.tube('steel', [[-29, 5.9, bug[2]], bug], 0.1, 6, WEISS); k.tube('steel', [[-29, 5.9, 111.6], heck], 0.1, 6, WEISS);
  const BUNT = ['#ff6a5c', '#ffd23f', '#5fd4c0', '#ff9ec4', '#8fc8ff'];
  for (const [a, b] of [[m, bug], [m, heck]] as const) for (const e of [-1, 1]) lightChain(k, a, [b[0] + e * 6, b[1], b[2]], 1.2, { gap: 1.2, every: 6, power: 0.7, halo: 0.5, tints: BUNT });
  for (let z = d.z0 + 2; z < d.z1; z += 6) for (const x of [d.x0 + 0.1, d.x1 - 0.1]) if (x < -30 || z < 48 || z > 62) lampion(k, [x, 5.2, z], 0.24, BUNT[Math.round(z) % 5]!, 0.6);
}

/** Haus an der Uferstraße: unten Läden mit Markisen, darüber Balkone, Glastüren und Zimmerlicht. */
const HAUS = (tint: string, seed: number, front: string, laden: string, awn: string): Dachhaus => ({ tint, seed, front, trim: laden, awn, stock: 3.6, hotel: { putz: tint, holz: '#7a5a40', ziegel: '#a4583c', seed, licht: 0.45, laden } });
const HAEUSER: readonly (readonly [string, Dachhaus])[] = [
  ['K-HAUS1', HAUS('#d9a48c', 21, 'nws', '#2f7f86', '#d9822e')], ['K-HAUS2', HAUS('#a3bdb0', 22, 'nws', '#6f4a30', '#b83a2e')], ['K-HAUS3', HAUS('#e2d6bc', 23, 'nws', '#3a6f9a', '#2f7f86')],
  ['K-HAUSN1', HAUS('#d2b277', 24, 'swo', '#2f7f86', '#b83a2e')], ['K-HAUSN2', HAUS('#d8cfc4', 25, 'swo', '#8a4a34', '#e2d3b4')], ['K-HAUSS1', HAUS('#b7c3a0', 26, 'nwo', '#a04030', '#d9a83e')], ['K-HAUSS2', HAUS('#dcc598', 27, 'nwo', '#2f7f86', '#c9604a')],
];

export function dressKohPhanganWeit(k: Kit, built: BuiltLevel): void {
  felsen(k, built);
  mond(k); mondkalender(k);
  faehre(k, built);
  for (const [id, s] of HAEUSER) { const f = flaeche(built, id); dachhaus(k, f, { ...s, fern: 'facA' }); dachflecken(k, f, s.seed, ['#8a7f6c', '#c9bfa8', '#6f8f8a', '#a8604a']); }
  const B = (id: string, ...a: [Parameters<typeof dachbild>[2], Parameters<typeof dachbild>[3], number, number, number, number]): void => dachbild(k, flaeche(built, id), ...a);
  B('K-HAUS1', 'teppich', ['#a83a3a', '#e8c060', '#2f7f86'], 180, -30, 198, 34); B('K-HAUS2', 'sonne', ['#ffd23f', '#e8502f', '#f0dcb4'], 178, 50, 199, 82); B('K-HAUS3', 'wellen', ['#2f7f86', '#f0dcb4', '#3a6f9a'], 178, 100, 199, 164);
  B('K-HAUSN1', 'feld', ['#2f7f86', '#f0e8d4', '#c9502f'], 134, -33, 163, -13); B('K-HAUSN2', 'sonne', ['#e06a8a', '#ffd23f', '#2f7f86'], 88, -33, 114, -13); B('K-HAUSS1', 'teppich', ['#2f5f7a', '#f0dcb4', '#e8862e'], 132, 144, 163, 164); B('K-HAUSS2', 'schach', ['#c9502f', '#e8c060', '#2f7f86'], 86, 144, 113, 164);
  B('K-DECK', 'streifen', ['#1f5f86', '#eee9dc', '#b5402f'], -39, 16.4, -19, 36); B('K-SALON', 'teppich', ['#1f5f86', '#eee9dc', '#e8862e'], -36, 65, -22, 86);
  const tafel = (f: Frame, w: number, n: string): void => { for (const e of [-0.4, 0.4]) k.tube('steel', [f.p(w * e, 0, -0.1), f.p(w * e, 3.4, -0.1)], 0.1, 6, '#5b564c'); placeSign(k, 'phangan', f, 0, 2.4, w, n, { d: 0, thick: 0.16 }); for (let i = 0; i <= 6; i++) k.halo(f.p(-w / 2 + (i * w) / 6, 2.2, 0.4), 0.7, '#ffcf80', 0.8); };
  tafel(new Frame([206.4, 13, -6], WEST), 9, 'talat'); tafel(new Frame([206.4, 13, 66], WEST), 9, 'kafae'); tafel(new Frame([148, 13, -40.4], SOUTH), 9, 'tharuea'); tafel(new Frame([100, 13, -40.4], SOUTH), 8, 'ahan'); tafel(new Frame([148, 10, 172.4], NORTH), 9, 'nuat'); tafel(new Frame([98, 10, 172.4], NORTH), 8, 'phonlamai');
  for (const [x, y, z] of [[203.4, 13, 35.6], [203.4, 13, 48.4], [203.6, 10.5, 98.4], [86.4, 13, -38.4], [164, 10, 169.6]] as const) waterTank(k, x, y, z, 1.2, 1.8, 1.6);
  // Hafenkran: Portal in der Straße, Ausleger bis über den Kai
  const T = '#d9742c', a: P3 = [186, 13.55, 76], b: P3 = [62, 13.55, 98], X = (q: number, y: number): P3 => [a[0] + (b[0] - a[0]) * q, y, a[2] + (b[2] - a[2]) * q], m = X(0.13, 0);
  ausleger(k, X(0.105, 13.55), b, 1.9, 1.8, T);
  for (const e of [-1, 1]) gittermast(k, m[0], m[2] + e * 3.6, 0, 15, 1.4, T);
  const kopf: P3 = [m[0], 33, m[2]];
  k.tube('steel', [[m[0], 32.6, m[2] - 1.2], [m[0], 32.6, m[2] + 1.2]], 0.12, 6, T);
  for (const e of [-1, 1]) { k.tube('steel', [[m[0], 15, m[2] + e * 3.6], kopf], 0.17, 6, T); for (const q of [0.4, 0.7, 0.97]) k.wire([kopf[0], 32.6, kopf[2] + e * 1.1], [X(q, 0)[0], 12, X(q, 0)[2] + e * 1.1], 0.4, 0.035, '#4a4843'); k.wire(kopf, [184, 13.2, 78 + e * 5], 0.2, 0.035, '#4a4843'); }
  const BUNT = ['#e8502f', '#ffd23f', '#2f8f94', '#e06a8a'];
  leinenSchmuck(k, built, 'K-LATERNEN', { farben: BUNT, laternen: '#ff9a4c', alle: 6, tief: 0.8 }); leinenSchmuck(k, built, 'K-MARKTSEIL', { farben: BUNT, laternen: '#ffcf70', alle: 8, ab: 7.4 });
  leinenSchmuck(k, built, 'K-RANDSO', { farben: BUNT }); leinenSchmuck(k, built, 'K-RANDNO', { farben: BUNT });
  leinenSchmuck(k, built, 'K-FAEHRSEIL', { farben: BUNT }); leinenSchmuck(k, built, 'K-MONDSEIL', { farben: ['#fff0cc', '#8fc8ff'], laternen: '#fff0cc', alle: 14, tief: 0.7 });
  seilbock(k, -113, 32, 1.4, 3.6, 0); seilbock(k, -15, 22, -26, 3.6, 90);
  leinenSchmuck(k, built, 'K-POST', { farben: BUNT, laternen: '#ff9a4c', alle: 9, ab: 7 });
  schleudern(k, built, ['#e8502f', '#ffd23f']);
}
