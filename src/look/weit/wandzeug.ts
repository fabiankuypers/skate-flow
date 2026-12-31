/**
 * src/look/weit/wandzeug.ts: was an langen kahlen Wänden der Fahrfläche hängt. Fallrohre, Zählerkästen, Kabelrohre, Lüftungsgitter,
 * Leuchten. Alles höchstens 25 cm tief und ohne Kollision: Man fährt daran vorbei wie an der Wand selbst. Die Wände kommen aus den
 * fertigen Bauteilen der Karte, Ausschnitte für Türen und Läden (theme.cuts) bleiben frei.
 */
import type { BuiltLevel, EnvironmentPreset } from '../../levels/types';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { artAspect, artUv, KUERZEL, leafMat, ZUEGE, type DecalName, type LeafName } from '../art';
import { conduit, downspout } from '../parts';
import type { LookTheme } from '../theme';
import type { LookId } from '../surfaces';

export interface Wand { readonly f: Frame; readonly lang: number; readonly hoch: number; /** Wirkliche Höhe an der Stelle a, denn unter schrägen Kanten wächst die Wand (mittlerer von fünf Messpunkten, einzelne Dreiecksecken messen zu kurz). */ readonly oben: (a: number) => number }

/** Zusammenhängende senkrechte Wände: Rahmen am linken Fuß, Länge, geringste Höhe. */
export function waende(built: BuiltLevel, k: Kit, theme: LookTheme): Wand[] {
  const ebenen = new Map<string, { n: readonly [number, number]; fern: number; y: number; s: Map<number, number> }>(), cuts = theme.cuts(built), S = built.def.size;
  for (const p of built.parts) {
    if (p.material === 'boundary' || p.role === 'coping') continue;
    const pos = p.geometry.getAttribute('position'), nr = p.geometry.getAttribute('normal'), ix = p.geometry.index;
    for (let i = 0, n = ix?.count ?? pos.count; i + 2 < n; i += 3) {
      const v = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)), nx = nr.getX(v[0]!), nz = nr.getZ(v[0]!);
      // Nur achsparallele, wirklich senkrechte Flächen
      if (Math.max(Math.abs(nx), Math.abs(nz)) < 0.995) continue;
      const N = [Math.round(nx), Math.round(nz)] as const, P = v.map((q) => [pos.getX(q) * N[1] - pos.getZ(q) * N[0], pos.getY(q)] as const), fern = pos.getX(v[0]!) * N[0] + pos.getZ(v[0]!) * N[1];
      const a0 = Math.min(...P.map((q) => q[0])), a1 = Math.max(...P.map((q) => q[0]));
      for (let a = Math.ceil(a0 * 2) / 2; a <= a1; a += 0.5) {
        let y0 = Infinity, y1 = -Infinity;
        for (let e = 0; e < 3; e++) { const [sa, ya] = P[e]!, [sb, yb] = P[(e + 1) % 3]!; if ((a - sa) * (a - sb) > 0 || Math.abs(sb - sa) < 1e-5) continue; const y = ya + ((yb - ya) * (a - sa)) / (sb - sa); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        if (y1 - y0 < 0.3) continue;
        const x = a * N[1] + fern * N[0], z = -a * N[0] + fern * N[1];
        if (x < -1 || z < -1 || x > S.x + 1 || z > S.z + 1) continue;
        for (const b of k.boden.lagen(x + N[0] * 0.2, z + N[1] * 0.2)) {
          if (b > y1 - 0.3 || b < y0 - 0.1) { if (b > y1 || y0 - b > 3) continue; }
          const s = `${N},${fern.toFixed(1)},${Math.round(b * 2)}`, w = ebenen.get(s) ?? { n: N, fern, y: b, s: new Map<number, number>() };
          ebenen.set(s, w); w.s.set(a, Math.max(w.s.get(a) ?? 0, y1 - b));
        }
      }
    }
  }
  const aus: Wand[] = [];
  for (const w of ebenen.values()) {
    const facing = w.n[1] < 0 ? 'north' : w.n[1] > 0 ? 'south' : w.n[0] > 0 ? 'east' : 'west';
    const frei = (a: number): boolean => { const x = a * w.n[1] + w.fern * w.n[0], z = -a * w.n[0] + w.fern * w.n[1], q = w.n[1] ? x : z; return !cuts.some((c) => c.facing === facing && Math.abs(c.at - w.fern * (w.n[0] + w.n[1])) < 0.4 && q > c.a[0] - 0.5 && q < c.a[1] + 0.5); };
    let von: number | null = null, bis = 0, h = Infinity;
    const zu = (): void => { const v0 = von ?? 0; if (von !== null && bis - von >= 6 && h >= 2.4) aus.push({ oben: (a) => [-1, -0.5, 0, 0.5, 1].map((d) => w.s.get(Math.round((v0 + a + d) * 2) / 2) ?? 0).sort((p, q) => p - q)[2]!, f: new Frame([von * w.n[1] + w.fern * w.n[0], w.y, -von * w.n[0] + w.fern * w.n[1]], [w.n[0], 0, w.n[1]]), lang: bis - von, hoch: h }); von = null; h = Infinity; };
    for (const a of [...w.s.keys()].sort((p, q) => p - q)) {
      const hoch = w.s.get(a)!;
      if (hoch < 2.4 || !frei(a) || (von !== null && (a - bis > 0.6 || Math.abs(hoch - h) > 1.5))) zu();
      if (hoch < 2.4 || !frei(a)) continue;
      von ??= a; bis = a; h = Math.min(h, hoch);
    }
    zu();
  }
  return aus;
}

type Stil = {
  readonly rohr: readonly Tint[]; readonly kasten: number; readonly gitter: Tint; readonly leuchte: Tint | null;
  /** Laub, das über die Oberkante hängt: Blattkarten, Anteil der Wandlänge, Farbe. */
  readonly ranke?: readonly [blatt: readonly LeafName[], anteil: number, farbe: readonly [number, number, number]];
  /** Wilder Wein, der vom Fuß hochklettert: Anteil der Felder. */
  readonly klettert?: number;
  /** Plakatreste, Schriftzüge, Kürzel: Anteil der Felder von 5 m, die etwas tragen. */
  readonly malerei?: number;
};
const STIL: Partial<Record<EnvironmentPreset, Stil>> = {
  arroyo: { rohr: ['#8d8474', '#6d675c', '#7b8583'], kasten: 1, gitter: '#5b5f5e', leuchte: '#ffd9a0', ranke: [['efeu', 'efeu', 'bougain'], 0.34, [0.95, 1, 0.7]], klettert: 0.42 },
  northside: { rohr: ['#c9cfcd', '#9aa3a2'], kasten: 0.5, gitter: '#6b7472', leuchte: '#fff0d0', ranke: [['efeu', 'efeu', 'bougain'], 0.42, [1, 1.05, 0.8]], klettert: 0.4 },
  westside: { rohr: ['#5b6064', '#43484c'], kasten: 1, gitter: '#3b4044', leuchte: '#ffc27a', ranke: [['efeu'], 0.2, [0.85, 0.95, 0.75]], malerei: 0.7 },
  stahlwerk: { rohr: ['#747d82', '#a8623f', '#5c3a2a'], kasten: 1, gitter: '#3e4448', leuchte: '#ffd08a', ranke: [['efeu'], 0.26, [0.95, 0.95, 0.6]], klettert: 0.4, malerei: 0.55 },
  canggu: { rohr: ['#9aa09c', '#c9c2b2'], kasten: 1, gitter: '#6f7470', leuchte: '#ffdca8', ranke: [['broad', 'bougain', 'broad'], 0.34, [1, 1.05, 0.85]] },
  kohPhangan: { rohr: ['#7f8a86', '#a07a55'], kasten: 1, gitter: '#5b6562', leuchte: '#ffcf8a', ranke: [['broad', 'broad', 'bougain'], 0.46, [1, 1.05, 0.8]], klettert: 0.4 },
  sriThanu: { rohr: ['#8a7a60'], kasten: 0.3, gitter: '#6d6250', leuchte: '#ffcf8a', ranke: [['broad', 'bougain'], 0.4, [1, 1.05, 0.8]] },
  laternenbucht: { rohr: ['#8a7a60'], kasten: 0.2, gitter: '#5a4a34', leuchte: '#ffc070', ranke: [['bougain', 'broad', 'bougain'], 0.42, [1, 1.05, 0.8]], klettert: 0.2 },
  // Nur Grün, keine Technik: Dort trägt die Wand schon ihren eigenen Schmuck
  regenbogen: { rohr: [], kasten: 0, gitter: '#343a44', leuchte: '#ffd9a8', ranke: [['efeu', 'bougain', 'efeu'], 0.5, [0.95, 1.05, 0.75]], klettert: 0.45 },
  kronenturm: { rohr: [], kasten: 0, gitter: '#3a332c', leuchte: null, ranke: [['efeu', 'bougain'], 0.36, [0.9, 1, 0.72]], klettert: 0.25 },
  uluwatu: { rohr: [], kasten: 0, gitter: '#6d6250', leuchte: null, ranke: [['broad', 'bougain', 'broad'], 0.4, [1, 1.05, 0.8]], klettert: 0.35 },
};

/** Wandleuchte: Gitterkorb in einem Rahmen, darunter ein kurzer Lichtfleck am Tag nur als helles Glas. */
function leuchte(k: Kit, f: Frame, a: number, y: number, licht: Tint, eisen: Tint): void {
  k.box('lack', f, a - 0.17, a + 0.17, y - 0.1, y + 0.1, 0, 0.09, eisen, 'b');
  k.box('glow', f, a - 0.13, a + 0.13, y - 0.065, y + 0.065, 0.09, 0.15, scale(licht, k.nacht ? 1.9 : 0.75), 'b');
  for (const q of [-0.09, 0, 0.09]) k.tube('guss', [f.p(a + q, y - 0.09, 0.1), f.p(a + q, y - 0.08, 0.175), f.p(a + q, y + 0.08, 0.175), f.p(a + q, y + 0.09, 0.1)], 0.007, 4, eisen, { cap: false });
  if (k.nacht) { k.halo(f.p(a, y, 0.3), 1.1, licht, 0.35); k.lamp(f.p(a, y - 0.5, 0.8), licht, 46, 8); }
}
/** Lüftungsgitter mit Rahmen und schrägen Lamellen. */
function gitter(k: Kit, f: Frame, a: number, y: number, tint: Tint): void {
  for (const [p, q, u, v] of [[-0.42, 0.42, -0.32, -0.27], [-0.42, 0.42, 0.27, 0.32], [-0.42, -0.37, -0.27, 0.27], [0.37, 0.42, -0.27, 0.27]] as const) k.box('lack', f, a + p, a + q, y + u, y + v, 0, 0.045, tint, 'b');
  k.box('dark', f, a - 0.37, a + 0.37, y - 0.27, y + 0.27, 0, 0.006, '#141516', 'btulr');
  for (let i = 0; i < 6; i++) { const u = y - 0.225 + i * 0.09; k.quad('lack', [f.p(a - 0.37, u - 0.03, 0.038), f.p(a + 0.37, u - 0.03, 0.038), f.p(a + 0.37, u + 0.035, 0.008), f.p(a - 0.37, u + 0.035, 0.008)], scale(tint, 1.1), [0, 0], { shadow: false }); }
}

/** Bewuchs, der von der Oberkante herabhängt (mass = Größe der Blätter und Länge, für hohe Wände in der Weite): Stränge aus überlappenden Laubkarten, zur Spitze hin schmaler und heller. */
export function ranken(k: Kit, w: Wand, von: number, bis: number, st: NonNullable<Stil['ranke']>, r: () => number, mass = 1): void {
  const f = w.f, frei = Math.min(w.hoch - 1.2, 3.4 * mass);
  if (frei < 0.7) return;
  // Nur wo die Wand wirklich endet und oben jemand gehen könnte, sonst klebt das Laub mitten auf einem Haus
  const m = f.p((von + bis) / 2, w.hoch, -0.6);
  if (!k.boden.lagen(m[0], m[2]).some((y) => Math.abs(y - m[1]) < 0.4)) return;
  for (let a = von; a < bis; a += (0.26 + r() * 0.24) * mass) {
    // Liegt vor der Wand gleich hoher Boden (Rampendeck vor einem Podest), stünde das Laub als Halme aus der Fuge
    const vorn = f.p(a, w.hoch, 0.5);
    if (k.boden.lagen(vorn[0], vorn[2]).some((y) => y > vorn[1] - 1)) continue;
    const rand = Math.min(1, (a - von) / 1.2, (bis - a) / 1.2), lang = frei * (0.18 + 0.82 * r() ** 1.5) * (0.35 + 0.65 * rand), blatt = st[0][Math.floor(r() * st[0].length)]!, uv = artUv('leaf', blatt);
    for (let y = 0; y < lang; y += 0.27 * mass) {
      const t = y / Math.max(0.6, lang), s = (0.62 - 0.26 * t) * (0.8 + r() * 0.4) * mass, g = (0.5 + 0.55 * t + r() * 0.22) * (blatt === 'bougain' ? 1.1 : 1), dreh = (r() - 0.5) * 1.6, c = Math.cos(dreh) * s * 0.5, q = Math.sin(dreh) * s * 0.5, m = a + (r() - 0.5) * 0.2, h = w.hoch + 0.06 - y - r() * 0.1 - (mass - 1) * 0.3, d = 0.07 + r() * 0.1, kipp = 0.05 + r() * 0.12;
      const P = (u: number, v: number): P3 => f.p(m + u * c - v * q, h + u * q + v * c, d - v * kipp), n: P3 = [f.n[0] * 0.8, 0.58, f.n[2] * 0.8];
      k.art(leafMat(blatt), [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], uv, [g * st[2][0], g * st[2][1], g * st[2][2]], [n, n, n, n]);
    }
  }
}
/** Wilder Wein: verholzte Triebe fächern vom Fuß auf, das Laub sitzt dicht am Trieb und wird zur Spitze kleiner und heller. */
function kletterer(k: Kit, w: Wand, a0: number, st: NonNullable<Stil['ranke']>, r: () => number): void {
  const f = w.f, H = Math.min(w.hoch - 0.25, 4.2) * (0.5 + 0.5 * r()), uv = artUv('leaf', 'efeu'), n: P3 = [f.n[0] * 0.8, 0.58, f.n[2] * 0.8], T = 4 + Math.floor(r() * 4);
  for (let i = 0; i < T; i++) {
    const neig = ((i + 0.5) / T - 0.5) * 1.7 + (r() - 0.5) * 0.3, l = H * (1 - 0.45 * Math.abs(neig)) * (0.65 + 0.35 * r()), ph = r() * 6.3;
    const ort = (y: number): number => Math.min(w.lang - 0.2, Math.max(0.2, a0 + (i - T / 2) * 0.07 + neig * y * 0.62 + 0.09 * Math.sin(y * 3.1 + ph)));
    k.tube('teak', [0, 0.3, 0.6, 0.92].map((t): P3 => f.p(ort(l * t), l * t, 0.02)), [0.016, 0.012, 0.008, 0.004], 4, '#5b4a38', { cap: false });
    for (let y = 0.1 + r() * 0.15; y < l; y += 0.15 + r() * 0.1) {
      const t = y / l, s = (0.62 - 0.34 * t) * (0.6 + r() * 0.6), g = 0.46 + 0.5 * t + r() * 0.24, d = 0.05 + r() * 0.08, dreh = r() * 6.3, c = Math.cos(dreh) * s * 0.5, q = Math.sin(dreh) * s * 0.5, m = ort(y) + (r() - 0.5) * 0.22 * (1.2 - t);
      const P = (u: number, v: number): P3 => f.p(m + u * c - v * q, Math.max(0.01, y + u * q + v * c), d - v * 0.04 * s);
      k.art('leaf', [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], uv, [g * st[2][0], g * st[2][1], g * st[2][2]], [n, n, n, n]);
    }
  }
}
/** Zieht eins aus L, aber keins der zuletzt gemerkten: Derselbe Schriftzug steht nie zweimal nebeneinander. */
function andere(L: readonly DecalName[], q: number, letzte: DecalName[]): DecalName {
  const i = Math.floor(q * L.length), n = L.map((_, j) => L[(i + j) % L.length]!).find((x) => !letzte.includes(x)) ?? L[i]!;
  letzte.push(n); if (letzte.length >= L.length) letzte.shift();
  return n;
}
/** Was Jahre auf einer Wand hinterlassen: Rostläufer unter der Kante, Plakatreste, Schriftzüge, Kürzel. Nur Farbe, keine Tiefe. */
function malerei(k: Kit, w: Wand, anteil: number, r: () => number): void {
  for (let a = 1.6; a < w.lang - 1.2; a += 2.2 + r() * 3) k.decal(w.f, a, w.hoch - 1.75, 0.5 + r() * 0.5, 'leak', '#b8aa98', 1.7, 0.009);
  const zug: DecalName[] = [], kurz: DecalName[] = [];
  for (let a = 4.6; a < w.lang - 3.4; a += 5.2) {
    if (r() > anteil) continue;
    const x = a + (r() - 0.5) * 0.8, z = r();
    if (z < 0.4) k.decal(w.f, x, 0.75 + r() * 0.2, 2.5, 'paste', '#d8d2c6', undefined, 0.014);
    else if (z < 0.75) {
      const y = 0.35 + r() * 0.3, b = Math.min(4, 2.9 * artAspect('decal', 'g1') / 2.4), n = andere(ZUEGE, r(), zug), fig = n === 'g2' ? 'f1' : n === 'g6' ? 'f2' : null;
      k.decal(w.f, x, y, b, n, '#e2ddd2', undefined, 0.012);
      if (fig && x + b / 2 + 0.9 < w.lang) k.decal(w.f, x + b / 2 + 0.25, y, b / artAspect('decal', n), fig, '#e2ddd2', undefined, 0.013);
    }
    else for (let i = 0; i < 2; i++) k.decal(w.f, x - 0.9 + i * 1.6, 0.9 + r() * 0.8, 0.9 + r() * 0.5, andere(KUERZEL, r(), kurz), '#d5d2cb', undefined, 0.012);
  }
}

/** Leuchtkasten der Ladenstraße: Messingrahmen, Plakat, Lichtleiste darüber und darunter. */
function plakatkasten(k: Kit, f: Frame, a: number, n: number): void {
  const name = (['p1', 'p2', 'p3', 'p4'] as const)[n % 4]!, h = 1.5, b = h * artAspect('sign', name), y = 0.62;
  k.box('lack', f, a - b / 2 - 0.09, a + b / 2 + 0.09, y - 0.09, y + h + 0.13, 0, 0.12, '#1f1c1a', 'b');
  for (const [p, q, u, v] of [[-b / 2 - 0.09, b / 2 + 0.09, y - 0.09, y - 0.03], [-b / 2 - 0.09, b / 2 + 0.09, y + h + 0.08, y + h + 0.13]] as const) k.box('messing', f, a + p, a + q, u, v, 0.12, 0.15, '#c9a45c', 'b');
  k.box('glow', f, a - b / 2, a + b / 2, y + h + 0.03, y + h + 0.06, 0.1, 0.17, scale('#ffe6bf', 1.7), 'b');
  k.art('sign', [f.p(a - b / 2, y, 0.126), f.p(a + b / 2, y, 0.126), f.p(a + b / 2, y + h, 0.126), f.p(a - b / 2, y + h, 0.126)], artUv('sign', name));
  k.lamp(f.p(a, y + h, 0.9), '#ffe2b8', k.nacht ? 26 : 12, 6);
}

/** Gliederung der langen Marmorwände: dunkler Granitsockel mit Messingkante, flache Wandpfeiler zwischen den Plakaten, darüber ein Gesims. */
function ladenwand(k: Kit, w: Wand): void {
  const f = w.f, H = w.hoch - 0.06, L = w.lang;
  k.box('granit', f, 0, L, 0, 0.4, 0, 0.05, '#4a4542', 'bu'); k.box('messing', f, 0, L, 0.4, 0.43, 0, 0.056, '#b8934f', 'bu');
  k.box('marmorWand', f, 0, L, H - 0.26, H - 0.02, 0, 0.07, '#d9cfbf', 'b'); k.box('messing', f, 0, L, H - 0.29, H - 0.26, 0, 0.05, '#b8934f', 'b');
  for (let a = 6.6; a < L - 0.6; a += 6.8) {
    k.box('marmorWand', f, a - 0.3, a + 0.3, 0.43, H - 0.29, 0, 0.055, '#c4b7a4', 'bu'); k.box('marmorWand', f, a - 0.36, a + 0.36, H - 0.46, H - 0.29, 0, 0.075, '#d9cfbf', 'b'); k.box('marmorWand', f, a - 0.36, a + 0.36, 0.43, 0.58, 0, 0.075, '#d9cfbf', 'b');
    for (const e of [-0.13, 0, 0.13]) k.box('dark', f, a + e - 0.018, a + e + 0.018, 0.75, H - 0.62, 0.05, 0.0565, '#6d6356', 'blr');
  }
  // Wo die Wand über dem Gesims weiterwächst: Pfeiler laufen durch, dazwischen gerahmte Felder aus farbigem Marmor, oben mit der Kante schräg
  const steine = ['#8f6f60', '#7c8578', '#a08a6c'];
  for (let a = -0.2, i = 0; a < L; a += 6.8, i++) {
    const p = Math.min(w.oben(a + 6.5), w.oben(a + 7.1)) - 0.24;
    if (a + 7.2 < L && p > H + 0.5) k.box('marmorWand', f, a + 6.5, a + 7.1, H, p, 0, 0.055, '#c4b7a4', 'b');
    const u = Math.max(0.5, a + 0.75), v = Math.min(L - 0.5, a + 6.05), y0 = H + 0.3, y1 = w.oben(u) - 0.42, y2 = w.oben(v) - 0.42;
    if (v - u < 2 || Math.min(y1, y2) < y0 + 0.5) continue;
    const eck = [[u, y0], [v, y0], [v, y2], [u, y1]] as const, P = eck.map(([x, y]) => f.p(x, y, 0.012));
    k.poly('marmorWand', P, eck.map(([x, y]) => [x, y] as const), steine[i % 3]!);
    k.tube('marmorWand', [0, 1, 2, 3, 0].map((q) => f.p(eck[q]![0], eck[q]![1], 0.012)), 0.055, 6, '#d9cfbf');
    if (i % 3 === 2) continue;
    // Einlegearbeit wie in einem alten Kaufhaus: Rauten in hellem Marmor mit Messingkern, im Wechsel mit Sonnenfächern. Jedes dritte Feld bleibt ruhig
    const O = (x: number): number => y1 + ((y2 - y1) * (x - u)) / (v - u) - 0.14, U = y0 + 0.14, flach = (Q: readonly (readonly [number, number])[], tief: number, mat: LookId, c: Tint): void => k.poly(mat, Q.map(([x, y]) => f.p(x, y, tief)), Q.map(([x, y]) => [x, y] as const), c);
    const hier = Math.min(O(u), O(v)) - U, zahl = Math.max(2, Math.round((v - u - 0.3) / Math.max(0.9, Math.min(1.7, hier * 1.1)))), br = (v - u - 0.3) / zahl;
    for (let q = 0; q < zahl; q++) {
      const m = u + 0.15 + br * (q + 0.5), o = Math.min(O(m - br * 0.5), O(m + br * 0.5), O(m)), h = o - U, y = (o + U) / 2;
      if (i % 3 === 0) {
        for (const [t, tief, mat, c] of [[0.5, 0.016, 'messing', '#b8934f'], [0.45, 0.019, 'marmorWand', '#e2d8c6'], [0.24, 0.022, 'messing', '#b8934f'], [0.2, 0.025, 'marmorWand', '#4f5a55']] as const) flach([[m - br * t, y], [m, y - h * t], [m + br * t, y], [m, y + h * t]], tief, mat, c);
      } else {
        // Fächer: neun Strahlen aus der Mitte unten, abwechselnd hell und dunkel, darum ein Messingbogen
        const rad = Math.min(br * 0.47, h * 0.94), B = (t: number, e: number): [number, number] => [m - Math.cos(Math.PI * t) * e, U + Math.sin(Math.PI * t) * e];
        for (let j = 0; j < 9; j++) flach([B(j / 9, rad * 0.2), B(j / 9, rad), B((j + 1) / 9, rad), B((j + 1) / 9, rad * 0.2)].reverse(), 0.018, 'marmorWand', j % 2 ? '#e2d8c6' : '#4f5a55');
        for (const e of [1, 0.2]) k.tube('messing', Array.from({ length: 13 }, (_, j): P3 => f.p(...B(j / 12, rad * e), 0.018)), 0.016, 4, '#b8934f');
      }
    }
  }
}

/** Freibadwand: Rettungsring am Haken mit Leine, daneben die ausgeblichene Tafel mit Badezeichen. */
function badewand(k: Kit, w: Frame, a: number, n: number): void {
  const f = new Frame(w.p(0, 0, 0.05), w.n);
  const y = 1.62, B = (u: number, r: number, d = 0.09): P3 => f.p(a + Math.cos(u) * r, y + Math.sin(u) * r, d);
  k.box('lack', f, a - 0.46, a + 0.46, y - 0.5, y + 0.5, 0, 0.02, '#d7d2c2', 'b');
  for (let i = 0; i < 8; i++) k.tube('lack', Array.from({ length: 5 }, (_, j): P3 => B(((i + j / 4) / 8) * Math.PI * 2 + 0.39, 0.29)), i % 2 ? 0.078 : 0.075, 8, i % 2 ? '#b8382c' : '#e6e1d4', { cap: false });
  for (let i = 0; i < 4; i++) k.tube('cloth', Array.from({ length: 5 }, (_, j): P3 => B(((i + j / 4) / 4) * Math.PI * 2, 0.375 + 0.035 * Math.sin((j / 4) * Math.PI), 0.1)), 0.011, 4, '#c9b98e', { cap: false });
  k.tube('steel', [f.p(a, y + 0.24, 0), f.p(a, y + 0.24, 0.17), f.p(a, y + 0.29, 0.18)], 0.014, 5, '#8f938f');
  if (n % 2) return;
  const x = a + 1.25, blau = '#3f7892', weiss = '#dcd8cb';
  k.box('lack', f, x - 0.5, x + 0.5, 1.0, 2.35, 0, 0.03, weiss, 'b'); k.box('lack', f, x - 0.46, x + 0.46, 2.08, 2.31, 0.03, 0.036, blau, 'b');
  for (let i = 0; i < 6; i++) {
    const c = x - 0.29 + (i % 3) * 0.29, v = 1.8 - Math.floor(i / 3) * 0.42, rot = i % 2 === 0, S = Array.from({ length: 13 }, (_, j): P3 => f.p(c + Math.cos((j / 12) * Math.PI * 2) * 0.11, v + Math.sin((j / 12) * Math.PI * 2) * 0.11, 0.034));
    k.tube('lack', S, 0.012, 4, rot ? '#a8392e' : blau, { cap: false }); k.box('lack', f, c - 0.03, c + 0.03, v - 0.06, v + 0.03, 0.03, 0.034, '#2a2f33', 'b'); k.box('lack', f, c - 0.022, c + 0.022, v + 0.038, v + 0.075, 0.03, 0.034, '#2a2f33', 'b');
    if (rot) k.tube('lack', [f.p(c - 0.075, v + 0.075, 0.037), f.p(c + 0.075, v - 0.075, 0.037)], 0.01, 4, '#a8392e');
  }
  for (const q of [-0.45, 0.45]) for (const v of [1.05, 2.3]) k.box('steel', f, x + q - 0.015, x + q + 0.015, v - 0.015, v + 0.015, 0.03, 0.042, '#7c8180', 'b');
}

export function wandzeug(k: Kit, built: BuiltLevel, theme: LookTheme): void {
  const s = STIL[built.def.environment];
  if (built.def.environment === 'galleria') { k.requisit(() => { for (const [i, w] of waende(built, k, theme).entries()) { ladenwand(k, w); for (let a = 3.2, n = i; a < w.lang - 2.4; a += 6.8, n++) plakatkasten(k, w.f, a, n); } }); return; }
  if (!s) return;
  k.requisit(() => {
    for (const [i, w] of waende(built, k, theme).entries()) {
      const r = rng(i * 57 + 5), H = Math.min(w.hoch - 0.12, 9), technik = s.rohr.length > 0, ton = s.rohr[i % s.rohr.length] ?? s.gitter, f = w.f, rechts = r() < 0.5, von = (a: number): number => (rechts ? w.lang - a : a);
      // Technik sitzt am Ende der Wand, die Mitte gehört Bildern und Schriftzügen
      if (technik) downspout(k, f, von(0.45), 0, H, ton);
      if (r() < s.kasten && H > 2.2) conduit(k, f, von(1.25), 0, H);
      if (technik && w.lang > 14) downspout(k, f, von(w.lang - 0.45), 0, H, ton);
      if (technik && w.lang > 9 && H > 2.6) gitter(k, f, von(2.6 + r()), H > 4 ? 3.1 : H - 0.55, s.gitter);
      if (s.leuchte && H > 2.7) for (let a = 5.5 + r() * 2; a < w.lang - 3; a += 11 + r() * 3) leuchte(k, f, von(a), Math.min(3.4, H - 0.3), s.leuchte, scale(ton, 0.45));
      if (built.def.environment === 'northside' && H > 2.5 && w.lang > 8) for (let a = 4.2, n = i; a < w.lang - 3; a += 13, n++) badewand(k, f, a, n);
      if (s.ranke) for (let a = 1 + r() * 4; a < w.lang - 2; a += 3 + r() * 5) { const l = 1.6 + r() * 3.4; if (r() < s.ranke[1] * 1.6) ranken(k, w, a, Math.min(w.lang - 0.5, a + l), s.ranke, r); a += l; }
      if (s.ranke && s.klettert) for (let a = 1.8 + r() * 3; a < w.lang - 1.6; a += 2.6 + r() * 4) if (r() < s.klettert) kletterer(k, w, a, s.ranke, r);
      if (s.malerei) malerei(k, w, s.malerei, r);
      // Kabelrohr auf ganzer Länge unter der Oberkante, von Schelle zu Schelle
      if (technik && w.lang > 9) { const y = Math.min(H - 0.18, 3.75); k.tube('galv', [f.p(1, y, 0.045), f.p(w.lang - 1, y, 0.045)], 0.02, 5, '#8f938f', { cap: false }); for (let a = 1.6; a < w.lang - 1; a += 2.4) k.box('steel', f, a - 0.03, a + 0.03, y - 0.045, y + 0.045, 0, 0.075, '#6e736f', 'b'); }
    }
  });
}
