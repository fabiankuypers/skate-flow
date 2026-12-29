/**
 * src/look/themes/cangguWohnung.ts: das Obergeschoss des Strandhauses in Canggu. Ein bewohntes Zimmer unter dem offenen Satteldach, an beiden
 * Giebeln steht ein großes Fenster offen, und mitten hindurch läuft die Drachenleine. Hier steht nur, was fest ist; wer darin wohnt und was
 * durch die Luft fliegt, macht look/weit/wohnzimmer.ts. Maße aus levels/weit/canggu.ts (WOHNUNG).
 */
import { TERRASSE as T, WOHNUNG as H } from '../../levels/weit/canggu';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, type Kit, type P3, type Tint } from '../kit';
import { bulb, lampion, panel, pot, surfboard } from '../ortBau';
import { facade } from '../parts';
import { at, roof } from '../tropenBau';
import { bananaPlant, clump, fernBush } from '../tropenFlora';

const PUTZ: Tint = '#ece3d0', HOLZ: Tint = '#8a5f3c', DUNKEL: Tint = '#6b4527', LADEN: Tint = '#2f8f94', NORD: Tint = '#f7cfa4', SUED: Tint = '#b4dccf', GIEBEL: Tint = '#f1e2c2';
const F0 = H.f0 - H.z0, F1 = H.f1 - H.z0, HOCH = H.fOben - H.boden, TRAUFE = H.traufe - H.boden, FIRST = H.first - H.boden, FALL = (H.first - H.traufe) / (H.z1 - H.rail);
/** Dachhöhe über dem Fußboden bei z. */
const dachBei = (z: number): number => FIRST - FALL * Math.abs(z - H.rail);

/** Giebelwand außen: offenes Fenster mit Holzrahmen, weit aufgeschlagenen Läden und Blumenkästen, darüber zwei gekreuzte Surfbretter. */
function giebelAussen(k: Kit, f: Frame, seed: number): void {
  const w = H.z1 - H.z0;
  k.wall('stucco', f, 0, w, 0, TRAUFE, [{ a0: F0, a1: F1, y0: 0, y1: HOCH }], H.wand, PUTZ, HOLZ);
  k.poly('stucco', [f.p(0, TRAUFE, 0), f.p(w, TRAUFE, 0), f.p(w / 2, FIRST, 0)], [[0, TRAUFE], [w, TRAUFE], [w / 2, FIRST]], PUTZ);
  // Fachwerk: Eckpfosten, Traufbalken, Streben
  for (const a of [0, w - 0.34]) k.box('teak', f, a, a + 0.34, 0, TRAUFE, -0.02, 0.1, HOLZ, 'b');
  k.box('teak', f, 0, w, TRAUFE - 0.12, TRAUFE + 0.16, -0.02, 0.13, HOLZ, 'b');
  for (const e of [-1, 1]) {
    k.quad('teak', ((): [P3, P3, P3, P3] => { const a = w / 2 + e * 3.1, q: [P3, P3, P3, P3] = [f.p(a - 0.14, TRAUFE + 0.16, 0.05), f.p(a + 0.14, TRAUFE + 0.16, 0.05), f.p(a + 0.14, TRAUFE + FALL * 5.8, 0.05), f.p(a - 0.14, TRAUFE + FALL * 5.8, 0.05)]; return q; })(), HOLZ);
  }
  // Rahmen um das Fenster
  for (const [a0, a1, y0, y1] of [[F0 - 0.24, F0, 0, HOCH + 0.24], [F1, F1 + 0.24, 0, HOCH + 0.24], [F0, F1, HOCH, HOCH + 0.24]] as const) k.box('teak', f, a0, a1, y0, y1, -0.05, 0.14, DUNKEL, 'b');
  k.box('teak', f, F0 - 0.4, F1 + 0.4, -0.1, 0.02, 0, 0.3, HOLZ, 'b');
  // Läden, nach außen an die Wand geklappt
  for (const [a0, a1] of [[F0 - 2.2, F0 - 0.3], [F1 + 0.3, F1 + 2.2]] as const) {
    k.box('teak', f, a0, a1, 0.12, HOCH, 0.06, 0.1, scale(LADEN, 0.7), 'b');
    for (const [p, q, u, v] of [[a0, a0 + 0.13, 0.12, HOCH], [a1 - 0.13, a1, 0.12, HOCH], [a0, a1, 0.12, 0.28], [a0, a1, HOCH / 2, HOCH / 2 + 0.16], [a0, a1, HOCH - 0.16, HOCH]] as const) k.box('teak', f, p, q, u, v, 0.1, 0.16, LADEN, 'b');
    for (let y = 0.36; y < HOCH - 0.2; y += 0.17) if (Math.abs(y - HOCH / 2) > 0.14) k.quad('teak', [f.p(a0 + 0.13, y, 0.11), f.p(a1 - 0.13, y, 0.11), f.p(a1 - 0.13, y + 0.13, 0.15), f.p(a0 + 0.13, y + 0.13, 0.15)], scale(LADEN, 1.12));
  }
  // Blumenkästen links und rechts der Leine
  for (const [a0, a1] of [[F0 + 0.1, F0 + 1.75], [F1 - 1.75, F1 - 0.1]] as const) {
    k.box('teak', f, a0, a1, -0.06, 0.26, 0.05, 0.42, '#a5603c', 'b');
    for (let i = 0; i < 4; i++) { const p = f.p(a0 + 0.22 + i * 0.4, 0.2, 0.24); clump(k, p[0], p[1], p[2], 0.3, seed * 7 + i, i % 2 ? 'bougain' : 'broad'); }
  }
  // Gekreuzte Bretter unter dem First
  for (const e of [-1, 1]) surfboard(k, f.p(w / 2 + e * 0.62, TRAUFE + 0.5, 0.12 + 0.06 * e), 1.75, e > 0 ? '#e2b33a' : '#d9482e', ((): P3 => { const c = f.u; return [-c[0] * e * 0.5, 0.86, -c[2] * e * 0.5]; })(), ((): P3 => { const c = f.u; return [c[0] * 0.86, e * 0.5, c[2] * 0.86]; })());
}

/** Giebelwand innen, dasselbe Fenster. b = Breite des Zimmers. */
function giebelInnen(k: Kit, f: Frame): void {
  const b = H.s - H.n, a0 = H.f0 - H.n, a1 = H.f1 - H.n, y = dachBei(H.n);
  k.wall('stucco', f, 0, b, 0, y, [{ a0, a1, y0: 0, y1: HOCH }], 0.01, GIEBEL);
  k.poly('stucco', [f.p(0, y, 0), f.p(b, y, 0), f.p(b / 2, FIRST, 0)], [[0, y], [b, y], [b / 2, FIRST]], GIEBEL);
  for (const [p, q, u, v] of [[a0 - 0.2, a0, 0, HOCH + 0.2], [a1, a1 + 0.2, 0, HOCH + 0.2], [a0, a1, HOCH, HOCH + 0.2]] as const) k.box('teak', f, p, q, u, v, 0, 0.09, HOLZ, 'b');
  // Vorhangstange
  k.tube('teak', [f.p(a0 - 0.7, HOCH + 0.34, 0.2), f.p(a1 + 0.7, HOCH + 0.34, 0.2)], 0.045, 8, DUNKEL);
}

const rahmen = (k: Kit, f: Frame, a: number, y: number, w: number, h: number, bild: Tint, akzent: Tint, art: number): void => {
  k.box('teak', f, a - w / 2, a + w / 2, y, y + h, 0, 0.06, DUNKEL, 'b');
  const i = 0.07, d = 0.066, q = (x0: number, x1: number, y0: number, y1: number, t: Tint, e = 0): void => k.quad('paint', [f.p(x0, y0, d + e), f.p(x1, y0, d + e), f.p(x1, y1, d + e), f.p(x0, y1, d + e)], t);
  q(a - w / 2 + i, a + w / 2 - i, y + i, y + h - i, '#f4ecdb');
  q(a - w / 2 + 2 * i, a + w / 2 - 2 * i, y + 2 * i, y + h - 2 * i, bild, 0.002);
  if (art === 0) {
    // Sonne über dem Meer
    q(a - w / 2 + 2 * i, a + w / 2 - 2 * i, y + 2 * i, y + h * 0.42, akzent, 0.004);
    const n = 16, r = h * 0.17; k.poly('paint', Array.from({ length: n }, (_, j) => f.p(a + Math.cos((j / n) * 6.283) * r, y + h * 0.56 + Math.sin((j / n) * 6.283) * r, d + 0.006)), Array.from({ length: n }, () => [0, 0]), '#ffd36b');
  } else for (let j = 0; j < 4; j++) q(a - w / 2 + 2 * i + ((w - 4 * i) * j) / 4, a - w / 2 + 2 * i + ((w - 4 * i) * (j + 0.55)) / 4, y + 2 * i, y + 2 * i + (h - 4 * i) * (0.35 + 0.6 * Math.abs(Math.sin(j * 2.1 + a))), akzent, 0.004);
};

function regal(k: Kit, f: Frame, a: number, w: number, y0: number, boeden: number, seed: number): void {
  for (let i = 0; i < boeden; i++) {
    const y = y0 + i * 0.52;
    k.box('teak', f, a - w / 2, a + w / 2, y, y + 0.05, 0, 0.32, HOLZ, 'b');
    const T: Tint[] = ['#c8382e', '#2f6fae', '#e2b33a', '#3f8f5a', '#f0e6d0', '#7a4a9a', '#d9742c'];
    for (let p = a - w / 2 + 0.08, j = 0; p < a + w / 2 - 0.2; j++) {
      const r = Math.abs(Math.sin(seed * 9.1 + i * 5.7 + j * 3.3)), b = 0.05 + 0.05 * r;
      if (r > 0.93) { const q = f.p(p + 0.12, y + 0.05, 0.16); pot(k, q[0], q[1], q[2], 0.09, '#a5603c'); fernBush(k, q[0], q[1] + 0.12, q[2], 0.26, j + seed); p += 0.34; continue; }
      k.box('paint', f, p, p + b, y + 0.05, y + 0.27 + 0.14 * r, 0.04, 0.26, T[(j * 3 + i + seed) % 7]!, 'bu');
      p += b + 0.008;
    }
  }
}

export function wohnung(k: Kit): void {
  // Die Leine hält sonst alles Grün im Umkreis von 5 m fern; Blätter im Weg schneidet Kit.putze() trotzdem ab.
  const leinen = k.leinen;
  k.leinen = [];
  const b = H.boden, n = new Frame([H.x1, b, H.z0], NORTH), s = new Frame([H.x0, b, H.z1], SOUTH);
  // Außen: Längsseiten mit Fenstern, Giebel mit der Durchfahrt
  const win = (a: number, l: number): { kind: 'window'; a0: number; a1: number; y0: number; y1: number; trim: Tint; sill: true } => ({ kind: 'window', a0: a, a1: a + l, y0: 1, y1: 3, trim: HOLZ as string, sill: true });
  for (const [f, g] of [[n, 21], [s, 25]] as const) {
    facade(k, f, H.x1 - H.x0, TRAUFE, { wall: 'stucco', tint: PUTZ, depth: 0.3, bays: [win(1.6, 2.6), win(5.6, 2.6), win(9.8, 2.6), win(13.8, 2.6)] }, g);
    for (const a of [0, 4.72, 8.83, 12.94, 17.66]) k.box('teak', f, a, a + 0.34, 0, TRAUFE, -0.02, 0.1, HOLZ, 'b');
    for (const a of [1.6, 5.6, 9.8, 13.8]) for (const [p, q] of [[a - 0.72, a - 0.06], [a + 2.66, a + 3.32]] as const) { k.box('teak', f, p, q, 0.98, 3.02, 0.02, 0.08, LADEN, 'b'); for (let y = 1.1; y < 2.9; y += 0.17) k.quad('teak', [f.p(p + 0.08, y, 0.085), f.p(q - 0.08, y, 0.085), f.p(q - 0.08, y + 0.12, 0.12), f.p(p + 0.08, y + 0.12, 0.12)], scale(LADEN, 1.12)); }
  }
  giebelAussen(k, new Frame([H.x0, b, H.z0], WEST), 3);
  giebelAussen(k, new Frame([H.x1, b, H.z1], EAST), 5);
  // Dach: Satteldach mit Untersicht aus Bambusmatte
  roof(k, at((H.x0 + H.x1) / 2, 0, H.rail, 0), -9, 9, -9, 9, { mat: 'roofTile', y: H.traufe - FALL * H.dachrand + 0.03, rise: H.first - H.traufe + FALL * H.dachrand, over: H.dachrand, ridge: 1, tint: '#cbb0a2' });
  for (const x of [H.x0 - H.dachrand, H.x1 + H.dachrand]) for (const v of [-1, 1]) k.tube('teak', [[x, H.traufe - FALL * H.dachrand - 0.02, H.rail + v * (9 + H.dachrand)], [x, H.first - 0.02, H.rail]], 0.13, 6, HOLZ);
  for (const v of [-1, 1]) {
    const z0 = v < 0 ? H.n : H.s, y0 = b + dachBei(z0) - 0.07, y1 = H.first - 0.07, q: [P3, P3, P3, P3] = v < 0 ? [[H.x1, y0, z0], [H.x0, y0, z0], [H.x0, y1, H.rail], [H.x1, y1, H.rail]] : [[H.x0, y0, z0], [H.x1, y0, z0], [H.x1, y1, H.rail], [H.x0, y1, H.rail]];
    k.quad('weave', [q[1], q[0], q[3], q[2]], '#e6c898', [0, 0], { shadow: false });
    // Sparren
    for (let x = H.x0 + 1.2; x < H.x1; x += 1.6) k.tube('bambooPole', [[x, y0 - 0.06, z0], [x, y1 - 0.06, H.rail]], 0.06, 6, '#b98d58');
  }
  // Ziegelschürze zwischen erstem und zweitem Stock, an den Ecken auf Gehrung
  const y1 = b - 0.06, y0 = b - 0.72, o = 1.3, E = (sx: number, sz: number, a: number, y: number): P3 => [sx < 0 ? H.x0 - a : H.x1 + a, y, sz < 0 ? H.z0 - a : H.z1 + a];
  for (const [p, q] of [[[1, -1], [-1, -1]], [[-1, 1], [1, 1]], [[-1, -1], [-1, 1]], [[1, 1], [1, -1]]] as const) {
    const u: [P3, P3, P3, P3] = [E(p[0], p[1], o, y0), E(q[0], q[1], o, y0), E(q[0], q[1], 0, y1), E(p[0], p[1], 0, y1)], l = 18 + 2 * o, h = Math.hypot(o, y1 - y0), uv: [number, number][] = [[0, 0], [l, 0], [l - o, h], [o, h]];
    k.poly('roofTile', u, uv, '#cbb0a2');
    k.poly('teak', [...u].reverse().map((v): P3 => [v[0], v[1] - 0.05, v[2]]), [...uv].reverse(), scale(HOLZ, 0.8));
    k.tube('teak', [u[0], u[1]], 0.06, 6, HOLZ);
  }

  // Terrasse vor dem Westfenster: Dielen, Randbalken und Pfosten mit Streben
  panel(k, 'teakDeck', T.x0, T.z0, T.x1, T.z1, b, '#d9ab80', { lift: 0.008 });
  for (const [p, q] of [[[T.x0, T.z0], [T.x0, T.z1]], [[T.x0, T.z0], [T.x1, T.z0]], [[T.x0, T.z1], [T.x1, T.z1]]] as const) k.tube('teak', [[p[0], b - 0.17, p[1]], [q[0], b - 0.17, q[1]]], 0.17, 6, HOLZ);
  for (const z of [T.z0 + 0.4, H.rail + 1, T.z1 - 0.4]) {
    k.tube('teak', [[T.x0 + 0.4, 1.4, z], [T.x0 + 0.4, b - 0.3, z]], 0.16, 8, HOLZ);
    k.tube('teak', [[T.x0 + 0.4, b - 1.9, z], [T.x0 + 2, b - 0.3, z]], 0.1, 6, HOLZ);
    k.tube('teak', [[T.x0 + 0.4, b - 0.4, z], [T.x1, b - 0.4, z]], 0.12, 6, HOLZ);
  }

  // Innen: Boden, Wände, Balken
  panel(k, 'teakDeck', H.x0 + 0.01, H.n, H.x1 - 0.01, H.s, b, '#f0c79a', { lift: 0.008 });
  panel(k, 'cloth', 144.9, 40.9, 151.1, 45.9, b, '#b8433a', { lift: 0.018, rim: '#e8c878', rimMat: 'cloth', rimW: 0.22 });
  panel(k, 'cloth', 145.6, 41.6, 150.4, 45.2, b, '#e9dcc0', { lift: 0.022, rim: '#2f8f94', rimMat: 'cloth', rimW: 0.12 });
  const wn = new Frame([H.x0, b, H.n], SOUTH), ws = new Frame([H.x1, b, H.s], NORTH), y = dachBei(H.n), L = H.x1 - H.x0;
  // Tür zum Bad: warmes Licht, Fliesen
  k.wall('stucco', wn, 0, L, 0, y, [{ a0: 12.2, a1: 13.6, y0: 0, y1: 2.3 }], 0.3, NORD);
  k.quad('tileWall', [wn.p(11.9, 0, -0.9), wn.p(13.9, 0, -0.9), wn.p(13.9, 2.5, -0.9), wn.p(11.9, 2.5, -0.9)], '#d9f0ee');
  k.lamp(wn.p(12.9, 1.9, -0.4), '#ffe8c0', 1.4);
  for (const [p, q, u, v] of [[12.05, 12.2, 0, 2.45], [13.6, 13.75, 0, 2.45], [12.2, 13.6, 2.3, 2.45]] as const) k.box('teak', wn, p, q, u, v, 0, 0.07, HOLZ, 'b');
  k.quad('stucco', [ws.p(0, 0, 0), ws.p(L, 0, 0), ws.p(L, y, 0), ws.p(0, y, 0)], SUED);
  for (const f of [wn, ws]) { k.box('teak', f, 0, L, 0, 0.16, 0, 0.04, HOLZ, 'b'); k.box('teak', f, 0, L, y - 0.24, y, 0, 0.16, HOLZ, 'b'); for (const a of [0.35, 4.6, 9, 13.9, L - 0.65]) k.box('teak', f, a, a + 0.26, 0.16, y - 0.24, 0, 0.1, HOLZ, 'b'); }
  giebelInnen(k, new Frame([H.x0 + H.wand, b, H.s], EAST));
  giebelInnen(k, new Frame([H.x1 - H.wand, b, H.n], WEST));
  for (const x of [144.7, 149.1, 153.9]) {
    k.box('teak', new Frame([x, H.traufe + 0.15, H.n], WEST), 0, H.s - H.n, 0, 0.26, -0.13, 0.13, HOLZ);
    k.box('teak', new Frame([x, H.traufe + 0.41, H.rail], WEST), -0.12, 0.12, 0, H.first - H.traufe - 0.5, -0.1, 0.1, HOLZ, 'ut');
  }
  // An der Wand: Bilder, Regale, Uhr
  rahmen(k, wn, 7.0, 1.9, 1.5, 1.05, '#f0915c', '#2f7f8a', 0); rahmen(k, wn, 8.5, 2.1, 0.8, 0.8, '#26364a', '#e2b33a', 1); rahmen(k, wn, 5.6, 2.1, 0.8, 0.8, '#c9502f', '#efe3c8', 1); rahmen(k, wn, 16, 1.9, 1.3, 1, '#8fb8d8', '#3f8f5a', 0);
  regal(k, wn, 2.6, 2.4, 1.5, 3, 2); regal(k, wn, 10.6, 1.8, 1.7, 2, 5);
  regal(k, ws, 5.2, 3, 1.75, 3, 7); rahmen(k, ws, 9.8, 2.9, 1.9, 1.15, '#e8c8a0', '#c9502f', 1); regal(k, ws, 15.4, 2.2, 1.9, 2, 11);
  const uhr = ws.p(12.3, 3.1, 0.05), ring = 20;
  k.tube('teak', [ws.p(12.3, 3.1, 0), ws.p(12.3, 3.1, 0.08)], 0.36, ring, DUNKEL); k.tube('paint', [ws.p(12.3, 3.1, 0.06), ws.p(12.3, 3.1, 0.09)], 0.31, ring, '#f6efe0');
  for (const [dx, dy, r] of [[0.13, 0.1, 0.018], [-0.05, 0.24, 0.013]] as const) k.tube('paint', [[uhr[0], uhr[1], ws.p(0, 0, 0.1)[2]], [uhr[0] + dx, uhr[1] + dy, ws.p(0, 0, 0.1)[2]]], r, 4, '#1c1a18');
  // Pflanzen in den Ecken, weit weg von der Leine
  for (const [x, z, h] of [[141.2, 38.2, 2.1], [156.9, 48, 2.3], [156.9, 38.1, 1.7]] as const) { pot(k, x, b, z, 0.32, '#3a6f78'); bananaPlant(k, x, b + 0.35, z, h, x + z, 2); }
  // Licht: Korblampen und Birnen
  for (const [x, z, t] of [[143.6, 39.7, '#ffc98a'], [148, 39.6, '#ffb870'], [153.4, 46.8, '#ffcf94'], [144, 46.8, '#ffb870'], [156.2, 40, '#ffc98a']] as const) { k.tube('wire', [[x, b + dachBei(z), z], [x, 11.1, z]], 0.012, 4, '#2b2622'); lampion(k, [x, 10.75, z], 0.36, t, 9); }
  for (const x of [146.3, 151.6]) for (const z of [41.2, 44.8]) bulb(k, [x, 11.75, z], b + dachBei(z) - 11.85, 5);
  // Tageslicht, das durch beide Fenster in den Raum fällt
  for (const x of [141.6, 145, 149, 153, 156.4]) k.lamp([x, 10.4, 43], '#ffe9cc', 11);
  k.leinen = leinen;
}
