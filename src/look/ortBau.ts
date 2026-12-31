/**
 * src/look/ortBau.ts: Ausstattung für bewohnte Orte: Roller, Läden, Nachtmarkt, Hafen, Malerei auf Rampen. Ergänzt tropenBau.ts,
 * gleiche Regeln: Rahmen aus at(), keine Kollision, Aufrufer hält die Spuren frei.
 */

import type { BowlPrim, BuiltLevel } from '../levels/types';
import type { DecalName } from './art';
import { artAspect, artUv, KUERZEL, ZUEGE } from './art';
import { Frame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { mural, placeAspect, placeQuad, placeSign, placeUv, type Place } from './ortKunst';
import { leuchtkopf } from './parts';
import type { LookId } from './surfaces';
import { abendlaterne, at, leanTo, stool, type RoofMat } from './tropenBau';

const WARM: Tint = '#ffc67a';
export const ball = (k: Kit, p: P3, r: number, tint: Tint, mat: LookId = 'paint', n = 8, sy = 1, shadow = false): void =>
  k.tube(mat, [[p[0], p[1] - r * sy, p[2]], [p[0], p[1] - r * 0.7 * sy, p[2]], [p[0], p[1], p[2]], [p[0], p[1] + r * 0.7 * sy, p[2]], [p[0], p[1] + r * sy, p[2]]], [r * 0.12, r * 0.72, r, r * 0.72, r * 0.12], n, tint, { cap: false, shadow });
const rod = (k: Kit, f: Frame, a: P3, b: P3, r: number, tint: Tint, mat: LookId = 'steel', n = 5): void => k.tube(mat, [f.p(...a), f.p(...b)], r, n, tint);

// --- Boden ---------------------------------------------------------------------------------------------------------------

/** Ebenes Feld eines anderen Belags, 4 mm über dem Levelboden, unter Zuführungen und Flecken. rim = Farbe einer schmalen Einfassung. */
export function panel(k: Kit, mat: LookId, x0: number, z0: number, x1: number, z1: number, y: number, tint: Tint = '#ffffff', o: { lift?: number; rim?: Tint; rimMat?: LookId; rimW?: number } = {}): void {
  const L = y + (o.lift ?? 0.004);
  const q = (m: LookId, a: number, b: number, c: number, d: number, t: Tint, h: number): void => k.quad(m, [[a, h, d], [c, h, d], [c, h, b], [a, h, b]], t, [a, -d], { shadow: false });
  q(mat, x0, z0, x1, z1, tint, L);
  if (!o.rim) return;
  const w = o.rimW ?? 0.16, m = o.rimMat ?? 'paras';
  for (const [a, b, c, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]] as const) q(m, a, b, c, d, o.rim, L + 0.007);
}

/** Runde Bodenfläche (Rasen, Pflaster, Sand). */
export function disc(k: Kit, mat: LookId, x: number, y: number, z: number, r: number, tint: Tint = '#ffffff', lift = 0.012, n = 28, wob = 0): void {
  const P = (i: number): P3 => {
    const a = (-i / n) * 6.2832, q = r * (1 + wob * Math.sin(i * 2.7 + x) + wob * 0.6 * Math.sin(i * 5.1 + z));
    return [x + Math.cos(a) * q, y + lift, z + Math.sin(a) * q];
  };
  const c: P3 = [x, y + lift, z];
  for (let i = 0; i < n; i++) {
    const p = P(i), q = P(i + 1);
    k.poly(mat, [c, p, q], [[x, -z], [p[0], -p[2]], [q[0], -q[2]]], tint, { normal: [0, 1, 0], shadow: false });
  }
}

/** Beet mit Steinkante: Erde, Rand, Platz für Pflanzen darüber. */
export function bed(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h = 0.35, mat: LookId = 'mossWall', soil: LookId = 'grass'): void {
  const t = 0.24, f = new Frame([x0, y, z1], [0, 0, 1]), w = x1 - x0, d = z1 - z0;
  for (const [a0, a1, d0, d1] of [[0, w, -t, 0], [0, w, -d, -d + t], [0, t, -d + t, -t], [w - t, w, -d + t, -t]] as const) k.box(mat, f, a0, a1, 0, h, d0, d1, '#e8e2d4');
  k.quad(soil, [[x0 + t, y + h * 0.82, z1 - t], [x1 - t, y + h * 0.82, z1 - t], [x1 - t, y + h * 0.82, z0 + t], [x0 + t, y + h * 0.82, z0 + t]], '#ffffff', [x0, z0], { shadow: false });
}

/** Flecken, Risse und Streifen in einem Rechteck, gleichmäßig verteilt. */
export function stains(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, n: number, seed: number, kinds: readonly DecalName[] = ['oil', 'crack', 'skid'], tint: Tint = '#ffffff'): void {
  const r = rng(seed * 83 + 5);
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(r() * kinds.length)]!, w = kind === 'skid' ? 2.5 + r() * 2.5 : kind === 'crack' ? 2 + r() * 2 : 0.7 + r() * 1.5;
    k.floor(x0 + (x1 - x0) * ((i + r()) / n), y, z0 + (z1 - z0) * r(), w, kind, kind === 'skid' ? (r() - 0.5) * 24 : r() * 360, tint);
  }
}

/** Wellenband im Pflaster: läuft von x0 nach x1 um die Linie z, wie auf alten Strandpromenaden. */
export function waveBand(k: Kit, mat: LookId, x0: number, x1: number, z: number, amp: number, period: number, width: number, y: number, tint: Tint, phase = 0): void {
  const n = Math.max(2, Math.round((x1 - x0) / (period / 24))), at_ = (i: number, e: number): P3 => {
    const x = x0 + ((x1 - x0) * i) / n, a = (x / period) * 6.2832 + phase;
    return [x, y + 0.007, z + Math.sin(a) * amp + e * width * (0.5 + 0.32 * Math.cos(a))];
  };
  for (let i = 0; i < n; i++) {
    const q = [at_(i, 0.5), at_(i + 1, 0.5), at_(i + 1, -0.5), at_(i, -0.5)] as const;
    k.poly(mat === 'concRaw' ? 'anstrich' : mat, q, q.map((p): [number, number] => [p[0], -p[2]]), tint, { normal: [0, 1, 0], shadow: false });
  }
}

/** Linien eines kleinen Spielfelds, Mitte (x, z), Maße w × d. */
export function court(k: Kit, x: number, z: number, w: number, d: number, y: number, yaw: number, line: Tint): void {
  const f = at(x, y, z, yaw), L = 0.012, bar = (a0: number, a1: number, d0: number, d1: number): void => k.poly('coat', [f.p(a0, L, d1), f.p(a1, L, d1), f.p(a1, L, d0), f.p(a0, L, d0)], [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]], line, { normal: [0, 1, 0], shadow: false });
  const t = 0.06, W = w / 2, D = d / 2;
  for (const q of [-D, -D * 0.3, 0, D * 0.3, D]) bar(-W, W, q - t / 2, q + t / 2);
  for (const q of [-W, -W * 0.85, W * 0.85, W]) bar(q - t / 2, q + t / 2, -D, D);
  for (const e of [-1, 1]) bar(-t / 2, t / 2, Math.min(e * D, e * D * 0.3), Math.max(e * D, e * D * 0.3));
}

/** Sandverwehung mit weichem Rand. */
export function drift(k: Kit, x: number, y: number, z: number, w: number, d: number, yaw: number, tint: Tint): void {
  const a = (yaw * Math.PI) / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2;
  const P = (u: number, v: number): P3 => [x + u * w * c + v * d * s, y + 0.009, z - u * w * s + v * d * c];
  k.poly('coat', [P(-1, 1), P(1, 1), P(1, -1), P(-1, -1)], [[0, 0], [1, 0], [1, 1], [0, 1]], tint, { normal: [0, 1, 0], shadow: false });
}

// --- Rampen ----------------------------------------------------------------------------------------------------------------

export interface Quarter {
  readonly facing: 'north' | 'south' | 'east' | 'west';
  readonly foot: number;
  readonly r: number;
  readonly y: number;
}

/** Punkt auf einer Quarterpipe: l = Lage längs (x oder z), t = 0 am Fuß bis 1 an der Kante (Bogenlänge). */
export function onQuarter(q: Quarter, l: number, t: number, lift = 0.012): { p: P3; n: P3 } {
  const a = t * Math.PI * 0.5, s = Math.sin(a) * q.r, h = q.r - Math.cos(a) * q.r, R = q.r - lift;
  const d = Math.sin(a) * R, y = q.y + h + Math.cos(a) * lift, c = Math.cos(a), sn = Math.sin(a);
  void s;
  switch (q.facing) {
    case 'west': return { p: [q.foot + d, y, l], n: [-sn, c, 0] };
    case 'east': return { p: [q.foot - d, y, l], n: [sn, c, 0] };
    case 'south': return { p: [l, y, q.foot - d], n: [0, c, sn] };
    case 'north': return { p: [l, y, q.foot + d], n: [0, c, -sn] };
  }
}

type RampPaint = { readonly mat: LookId; readonly uv: readonly [number, number, number, number]; readonly tint?: Tint };
/** Bild, Aufkleber oder Farbfeld auf die gekrümmte Fläche legen: l0..l1 längs (von links nach rechts gesehen), t0..t1 hoch. */
export function onRamp(k: Kit, q: Quarter, l0: number, l1: number, t0: number, t1: number, s: RampPaint, lift = 0.014, n = 8): void {
  const flip = q.facing === 'north' || q.facing === 'east';
  // Von vorn gesehen läuft links nach rechts: Süd +x, Nord -x, Ost -z, West +z.
  const [a, b] = flip ? [Math.max(l0, l1), Math.min(l0, l1)] : [Math.min(l0, l1), Math.max(l0, l1)];
  for (let i = 0; i < n; i++) {
    const u = t0 + ((t1 - t0) * i) / n, v = t0 + ((t1 - t0) * (i + 1)) / n;
    const A = onQuarter(q, a, u, lift), B = onQuarter(q, b, u, lift), C = onQuarter(q, b, v, lift), D = onQuarter(q, a, v, lift);
    const v0 = s.uv[1] + ((s.uv[3] - s.uv[1]) * i) / n, v1 = s.uv[1] + ((s.uv[3] - s.uv[1]) * (i + 1)) / n;
    k.poly(s.mat, [A.p, B.p, C.p, D.p], [[s.uv[0], v0], [s.uv[2], v0], [s.uv[2], v1], [s.uv[0], v1]], s.tint ?? '#ffffff', { normals: [A.n, B.n, C.n, D.n], shadow: false });
  }
}

/** Wandbild des Ortes auf einer Quarterpipe, Mitte l, Breite w, Unterkante bei t0. */
export function rampMural(k: Kit, place: Place, q: Quarter, l: number, w: number, name: string, t0 = 0.12, tint: Tint = '#ffffff'): void {
  const arc = q.r * Math.PI * 0.5, h = w / placeAspect(place, name) / arc;
  onRamp(k, q, l - w / 2, l + w / 2, t0, Math.min(0.97, t0 + h), { mat: place === 'canggu' ? 'maleC' : 'maleP', uv: placeUv(place, name), tint });
}

/** Rampen, die ihre Spuren schon haben (rampenSpuren lässt sie aus). */
const GEZEICHNET = new WeakMap<Kit, (readonly [Quarter, number, number])[]>();

/** Zuletzt gesprühte Züge der Karte: Auch auf der nächsten Rampe steht nicht gleich wieder derselbe. */
const GESPRUEHT = new WeakMap<Kit, DecalName[]>();

/** Gebrauchsspuren auf einer Quarterpipe: Rollenstreifen am Fuß, Ausbesserungen, Wasserfahnen, Tags. */
export function rampWear(k: Kit, q: Quarter, l0: number, l1: number, seed: number, tags = 0.5, /** Mitte und Breite eines Wandbilds: Dort bleiben Schriftzüge weg, sonst ragen sie halb darunter hervor. */ bild?: readonly [number, number]): void {
  GEZEICHNET.set(k, [...(GEZEICHNET.get(k) ?? []), [q, l0, l1]]);
  const r = rng(seed * 379 + 7), len = l1 - l0, d = (n: DecalName): RampPaint['uv'] => artUv('decal', n);
  const TAGS = [...KUERZEL, ...ZUEGE], letzte = GESPRUEHT.get(k) ?? []; GESPRUEHT.set(k, letzte);
  for (let l = l0 + 1.5; l < l1 - 2; l += 2.6 + r() * 2.4) {
    const z = r(), w = 1.6 + r() * 1.8;
    if (z < 0.3) onRamp(k, q, l, l + w, 0.02, 0.5 + r() * 0.25, { mat: 'coat', uv: [0, 0, 1, 1], tint: r() < 0.5 ? '#a59b88' : '#8b8272' }, 0.008);
    else if (z < 0.75) onRamp(k, q, l, l + w * 0.6, 0.35 + r() * 0.2, 0.97, { mat: 'decal', uv: d('leak') });
    if (r() < tags * 0.5) {
      const i = Math.floor(r() * TAGS.length), n = TAGS.map((_, j) => TAGS[(i + j) % TAGS.length]!).find((x) => !letzte.includes(x))!, big = n[0] === 'g';
      letzte.push(n); if (letzte.length > 9) letzte.shift();
      const l2 = l + 0.3 + (big ? 3.2 : 1.7), t0 = 0.3 + r() * 0.12, hoch = big ? 0.72 : 0.55 + r() * 0.1;
      if (bild && l2 > bild[0] - bild[1] / 2 - 0.2 && l + 0.3 < bild[0] + bild[1] / 2 + 0.2) continue;
      onRamp(k, q, l + 0.3, l2, t0, hoch, { mat: 'decal', uv: d(n) }, 0.018);
    }
  }
  // Dunkle Rollspuren längs und quer
  for (let i = 0; i < len / 2; i++) {
    const l = l0 + 1 + r() * (len - 2.6), t = r() * 0.3;
    onRamp(k, q, l, l + 0.5 + r() * 0.7, t, t + 0.35 + r() * 0.3, { mat: 'decal', uv: ((u) => [u[0], u[1], u[2], u[3]] as const)(d('skid')), tint: '#ffffff' }, 0.016);
  }
}

/** Tropenregen: grüne Moosfahnen laufen von der Kante herab und sammeln sich in Streifen. Nur Farbe. */
function moosfahnen(k: Kit, q: Quarter, l0: number, l1: number, seed: number): void {
  const r = rng(seed * 91 + 5), uv = artUv('decal', 'leak'), T = ['#7f9a4a', '#6d8a44', '#93a05a'];
  for (let l = l0; l < l1 - 1.4; l += 1.2 + r() * 2.8) onRamp(k, q, l, l + 0.6 + r() * 1.1, 0.3 + r() * 0.35, 0.985, { mat: 'decal', uv: r() < 0.5 ? uv : [uv[2], uv[1], uv[0], uv[3]], tint: T[Math.floor(r() * 3)]! }, 0.01);
}

/** Leeres Becken in den Tropen: Ablaufgitter in der Mitte, darum ein feuchter Algenrand, an den vier Wänden Rollspuren, Wasserfahnen und Moos. Nur Farbe. */
function beckenSpuren(k: Kit, b: BowlPrim, i: number, tags: number, moos: boolean): void {
  const { x0, z0, x1, z1 } = b.rect, y = (b.rimY ?? 0) - b.depth, R = b.wallRadius, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = rng(i * 53 + 19), c = Math.max(b.cornerRadius, R) + 0.2;
  const lege = (n: DecalName, x: number, z: number, w: number, d: number, a: number, tint: Tint, hoch: number): void => {
    const u = artUv('decal', n), C = Math.cos(a), S = Math.sin(a), P = (p: number, q: number): P3 => [x + p * C + q * S, y + hoch, z - p * S + q * C];
    k.poly('decal', [P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)], [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]], tint, { normal: [0, 1, 0], shadow: false });
  };
  // Das Wasser zieht zur Mitte: große matte Ränder, zum Gitter hin dunkler und grüner
  const T = ['#6f7a55', '#5d6a48', '#7d8264'];
  for (let j = 0; j < 7; j++) { const a = (j / 7) * 2 * Math.PI + r() * 0.5, q = 0.5 + r() * 0.5; lege('puddle', cx + Math.cos(a) * q, cz + Math.sin(a) * q, 1.7 + r(), 1.4 + r() * 0.9, r() * 2 * Math.PI, T[j % 3]!, 0.008 + j * 0.0012); }
  for (let j = 0; j < 4; j++) { const a = (j / 4) * 2 * Math.PI + 0.5 + r() * 0.6; lege('damp', cx + Math.cos(a) * 2, cz + Math.sin(a) * 1.6, 3.4 + r(), 0.8, -a, T[(j + 1) % 3]!, 0.017 + j * 0.0012); }
  lege('grate', cx, cz, 0.9, 0.45, 0, '#c4bfb2', 0.024);
  if (R > b.depth + 0.01) return;
  const W: readonly (readonly [Quarter, number, number])[] = [
    [{ facing: 'east', foot: x0 + R, r: R, y }, z0 + c, z1 - c], [{ facing: 'west', foot: x1 - R, r: R, y }, z0 + c, z1 - c],
    [{ facing: 'south', foot: z0 + R, r: R, y }, x0 + c, x1 - c], [{ facing: 'north', foot: z1 - R, r: R, y }, x0 + c, x1 - c],
  ];
  for (const [j, [q, a, e]] of W.entries()) { if (e - a < 2.5) continue; rampWear(k, q, a, e, i * 7 + j + 401, tags * 0.5); if (moos) moosfahnen(k, q, a, e, i * 7 + j + 90); }
}

/** Spuren auf jeder Quarterpipe aus Beton, die noch keine hat: Die Gebiete rings um die Mitte sahen sonst frisch gegossen aus. */
export function rampenSpuren(k: Kit, built: BuiltLevel, tags: number, moos = false): void {
  const da = GEZEICHNET.get(k) ?? [];
  for (const [i, p] of built.def.primitives.entries()) {
    if (p.kind === 'bowl') beckenSpuren(k, p, i, tags, moos);
    if (p.kind !== 'quarterPipe' || p.material !== 'slopeConcrete' || p.span[1] - p.span[0] < 5) continue;
    const q: Quarter = { facing: p.facing, foot: p.footLine, r: p.radius, y: p.baseY ?? 0 }, [a, b] = p.span;
    if (moos) moosfahnen(k, q, a + 0.3, b - 0.3, i + 77);
    if (da.some(([d, l0, l1]) => d.facing === q.facing && Math.abs(d.foot - q.foot) < 0.3 && Math.abs(d.y - q.y) < 0.5 && l0 < b && l1 > a)) continue;
    rampWear(k, q, a + 0.4, b - 0.4, i + 201, tags);
  }
}

/** Bemalte Rampen wie in alten Skateparks: überstrichene Felder, darauf große Schriftzüge, darüber Kürzel in Schichten. Zwischen den Gruppen bleibt der Beton frei. Nur Farbe. */
export function bemalteRampen(k: Kit, built: BuiltLevel, dicht: number): void {
  const d = (n: DecalName): RampPaint['uv'] => artUv('decal', n), G = ZUEGE, T = KUERZEL;
  const TON = ['#ffffff', '#ffd2b4', '#bcdcff', '#dcf2bc', '#ffc6d8', '#ffffff'], STRICH = ['#ffffff', '#e9b949', '#7fd0d6', '#f08a6a', '#ffffff'], GRUND = ['#b7ab97', '#8d9a9a', '#a48b78', '#c2b7a4'];
  // Doppelrampen bestehen aus zwei Rücken an Rücken stehenden Viertelrampen
  const rampen = built.def.primitives.flatMap((p, i) => p.material !== 'slopeConcrete' ? [] : p.kind === 'quarterPipe' ? [{ i, facing: p.facing, footLine: p.footLine, radius: p.radius, baseY: p.baseY ?? 0, span: p.span }]
    : p.kind === 'spine' ? ([-1, 1] as const).map((s) => ({ i: i + s * 1000, facing: (p.axis === 'z' ? (s < 0 ? 'west' : 'east') : s < 0 ? 'north' : 'south') as Quarter['facing'], footLine: p.centre + s * (p.gapWidth / 2 + p.radius), radius: p.radius, baseY: p.copingHeight - p.radius, span: p.span })) : []);
  for (const p of rampen) {
    if (p.span[1] - p.span[0] < 6) continue;
    const i = p.i, q: Quarter = { facing: p.facing, foot: p.footLine, r: p.radius, y: p.baseY }, bogen = p.radius * Math.PI * 0.5, r = rng(i * 97 + 31), ende = p.span[1] - 0.5;
    let g = Math.floor(r() * G.length), kz = Math.floor(r() * T.length);
    for (let l = p.span[0] + 0.5 + r() * 2.5; l < ende - 3.4;) {
      const lang = Math.min(ende - l, 6 + r() * 11);
      if (r() < dicht) {
        // Übermalte Felder: Die Stadt streicht, die Sprayer kommen wieder
        for (let a = l; a < l + lang - 1.5; a += 1.8 + r() * 2.4) onRamp(k, q, a, Math.min(ende, a + 2 + r() * 1.8), 0.16 + r() * 0.2, 0.55 + r() * 0.3, { mat: 'coat', uv: [0, 0, 1, 1], tint: GRUND[Math.floor(r() * 4)]! }, 0.016, 5);
        for (let a = l + r() * 0.6; a < l + lang - 2.6;) {
          const w = Math.min(l + lang - a, Math.min(6.4, 3.4 + p.radius * 0.35 + r() * 2)), n = G[g % G.length]!, h = w / artAspect('decal', n) / bogen, t0 = 0.2 + r() * 0.16; g += 1 + Math.floor(r() * 2);
          onRamp(k, q, a, a + w, t0, Math.min(0.94, t0 + h), { mat: 'decal', uv: d(n), tint: TON[Math.floor(r() * 6)]! }, 0.02);
          // Neben KAUZ und MIAU sitzt die Figur dazu
          if ((n === 'g2' || n === 'g6') && a + w * 0.9 + h * bogen < Math.min(ende, l + lang + 0.8)) {
            onRamp(k, q, a + w * 0.9, a + w * 0.9 + h * bogen, t0, Math.min(0.94, t0 + h), { mat: 'decal', uv: d(n === 'g2' ? 'f1' : 'f2') }, 0.021);
            a += h * bogen;
          }
          a += w * (0.82 + r() * 0.3);
        }
        for (let a = l; a < l + lang - 1.2; a += 0.7 + r() * 1.5) {
          const w = 0.9 + r() * 1.3, n = T[kz++ % T.length]!, h = w / artAspect('decal', n) / bogen, t0 = r() < 0.45 ? 0.08 + r() * 0.14 : 0.52 + r() * 0.3;
          if (a + w < ende) onRamp(k, q, a, a + w, t0, Math.min(0.97, t0 + h), { mat: 'decal', uv: d(n), tint: STRICH[Math.floor(r() * 5)]! }, 0.024, 3);
        }
      }
      l += lang + 0.8 + r() * 3;
    }
  }
}

/** Gebrauchsspuren auf allen geraden Rampen einer Map: Rollstreifen in Fahrtrichtung, Risse, Ausbesserungen, Staub am Fuß. */
export function bankWear(k: Kit, built: BuiltLevel, seed: number): void {
  const r = rng(seed * 211 + 3);
  for (const p of built.def.primitives) {
    if (p.kind !== 'bank') continue;
    const { x0, x1, z0, z1 } = p.rect, ew = p.downhill === 'east' || p.downhill === 'west', rev = p.downhill === 'west' || p.downhill === 'north';
    const L = ew ? x1 - x0 : z1 - z0, W = ew ? z1 - z0 : x1 - x0, H = p.yHigh - p.yLow, q = Math.hypot(L, H), n: P3 = ew ? [((rev ? -1 : 1) * H) / q, L / q, 0] : [0, L / q, ((rev ? -1 : 1) * H) / q];
    // t = 0 oben, 1 unten; w quer
    const V = (t: number, w: number, o: number): P3 => {
      const s = (rev ? 1 - t : t) * L, y = p.yHigh - H * t;
      return ew ? [x0 + s + n[0] * o, y + n[1] * o, z0 + w * W] : [x0 + w * W, y + n[1] * o, z0 + s + n[2] * o];
    };
    const feld = (mat: LookId, uv: readonly [number, number, number, number], t0: number, t1: number, w0: number, w1: number, o: number, tint: Tint): void => {
      const c: P3[] = [V(t0, w0, o), V(t1, w0, o), V(t1, w1, o), V(t0, w1, o)], u: [number, number][] = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
      const a = c[0]!, b = c[1]!, d = c[3]!, cy = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
      k.poly(mat, cy > 0 ? c : [...c].reverse(), cy > 0 ? u : [...u].reverse(), tint, { normal: n, shadow: false });
    };
    const m = Math.max(2, Math.round((L * W) / 14));
    for (let i = 0; i < m; i++) {
      const z = r(), w = 0.04 + r() * 0.8, t = 0.04 + r() * 0.4;
      if (z < 0.5) feld('decal', artUv('decal', 'skid'), t, Math.min(0.97, t + 2.6 / L), w, Math.min(0.97, w + 0.65 / W), 0.012, '#ffffff');
      else if (z < 0.75) feld('coat', [0, 0, 1, 1], t, Math.min(0.95, t + (1.2 + r() * 1.6) / L), w, Math.min(0.96, w + (1.6 + r() * 2) / W), 0.007, r() < 0.5 ? '#a59b88' : '#8b8272');
      else feld('decal', artUv('decal', 'crack'), t, Math.min(0.97, t + 3 / L), w, Math.min(0.97, w + 0.8 / W), 0.01, '#ffffff');
    }
    for (let w = 0; w < 0.98; w += 3.2 / W) feld('decal', artUv('decal', 'damp'), 0.99, Math.max(0.6, 1 - 0.55 / L), w, Math.min(1, w + 3.2 / W), 0.009, '#8a7a62');
  }
}

// --- Fahrzeuge -------------------------------------------------------------------------------------------------------------

/** Geschwungener Körper aus elliptischen Querschnitten entlang einer Linie in der Ebene Höhe/Tiefe: [Höhe, Tiefe, halbe Breite, halbe Dicke]. */
export function loft(k: Kit, f: Frame, pts: readonly (readonly [number, number, number, number])[], tint: Tint, mat: LookId = 'paint', lean = 0, n = 10): void {
  const m = pts.length;
  const ring = pts.map(([h, d, w, t], j) => {
    const a = pts[Math.max(0, j - 1)]!, b = pts[Math.min(m - 1, j + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nh = (b[1] - a[1]) / l, nd = -(b[0] - a[0]) / l;
    return Array.from({ length: n + 1 }, (_, i) => {
      const q = (i / n) * 6.2832, c = Math.cos(q), s = Math.sin(q), sc = Math.sign(c) * Math.pow(Math.abs(c), 0.8), ss = Math.sign(s) * Math.pow(Math.abs(s), 0.8);
      const y = h + ss * t * nh, p = f.p(sc * w + y * lean, y, d + ss * t * nd), v: P3 = [c / w, (s / t) * nh, (s / t) * nd], u = Math.hypot(...v) || 1;
      const g: P3 = [(f.u[0] * v[0] + f.n[0] * v[2]) / u, v[1] / u, (f.u[2] * v[0] + f.n[2] * v[2]) / u];
      return { p, g };
    });
  });
  for (let j = 0; j + 1 < m; j++) for (let i = 0; i < n; i++) {
    let q = [ring[j]![i]!, ring[j]![i + 1]!, ring[j + 1]![i + 1]!, ring[j + 1]![i]!];
    const [a, b, , d] = q.map((e) => e.p) as [P3, P3, P3, P3], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const, g = q[0]!.g;
    if ((u[1] * v[2] - u[2] * v[1]) * g[0] + (u[2] * v[0] - u[0] * v[2]) * g[1] + (u[0] * v[1] - u[1] * v[0]) * g[2] < 0) q = [...q].reverse();
    k.poly(mat, q.map((e) => e.p), q.map((e): [number, number] => [e.p[0] + e.p[2], e.p[1]]), tint, { normals: q.map((e) => e.g) });
  }
}

/** Roller mit Sitzbank, Beinschild und Spiegeln; Front zeigt in Richtung n. board = Surfbrett am Halter. */
export const scooter: typeof scooterBau = (...a) => a[0].requisit(() => scooterBau(...a));
function scooterBau(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint, board: Tint | null = null, lean = 0.06): void {
  const f = at(x, y, z, yaw), L = (a: number, h: number, d: number): P3 => [a + h * lean, h, d];
  for (const d of [0.62, -0.62]) {
    const R = (w: number, r: number, u = 0): P3 => f.p(u + (0.27 + Math.sin(w) * r) * lean, 0.27 + Math.sin(w) * r, d + Math.cos(w) * r), TAU = Math.PI * 2;
    k.tube('gummi', Array.from({ length: 15 }, (_, i) => R((i * TAU) / 14, 0.215)), 0.055, 5, '#1d1c1b', { cap: false });
    k.tube('galv', Array.from({ length: 13 }, (_, i) => R((i * TAU) / 12, 0.158)), 0.016, 3, '#c9c5bb', { cap: false });
    k.tube('galv', [R(0, 0, -0.07), R(0, 0, 0.07)], 0.045, 7, '#a9a59b');
    for (let i = 0; i < 5; i++) k.tube('galv', [R((i * TAU) / 5, 0.03), R((i * TAU) / 5 + 0.12, 0.155)], [0.026, 0.016], 3, '#c9c5bb', { cap: false });
  }
  const B = (pts: readonly (readonly [number, number, number, number])[], t: Tint, mat: LookId = 'paint'): void => loft(k, f, pts, t, mat, lean);
  // Heck mit Rundung, Seitenverkleidung, Trittbrett, Beinschild, Schutzblech, Lenkerkopf, Sitzbank
  B([[0.42, -0.06, 0.05, 0.1], [0.46, -0.16, 0.14, 0.19], [0.53, -0.42, 0.18, 0.2], [0.6, -0.72, 0.16, 0.16], [0.67, -0.94, 0.09, 0.08], [0.69, -1.02, 0.03, 0.03]], tint);
  B([[0.28, 0.42, 0.13, 0.04], [0.26, 0.2, 0.17, 0.045], [0.27, -0.12, 0.16, 0.05], [0.34, -0.3, 0.1, 0.06]], '#2b2a28');
  B([[0.3, 0.36, 0.14, 0.05], [0.48, 0.42, 0.22, 0.07], [0.7, 0.38, 0.21, 0.07], [0.88, 0.32, 0.13, 0.07], [0.98, 0.29, 0.06, 0.05]], tint);
  B([[0.42, 0.24, 0.03, 0.03], [0.55, 0.4, 0.08, 0.05], [0.61, 0.6, 0.085, 0.045], [0.52, 0.84, 0.075, 0.04], [0.38, 0.95, 0.03, 0.02]], scale(tint, 0.96));
  B([[0.98, 0.18, 0.06, 0.05], [1.0, 0.25, 0.15, 0.085], [1.0, 0.33, 0.13, 0.08], [0.99, 0.39, 0.07, 0.05]], tint);
  B([[0.74, -0.08, 0.06, 0.03], [0.77, -0.2, 0.13, 0.055], [0.79, -0.5, 0.15, 0.06], [0.83, -0.8, 0.12, 0.06], [0.84, -0.93, 0.05, 0.03]], '#2a2622', 'cloth');
  B([[0.27, -0.2, 0.1, 0.09], [0.29, -0.62, 0.09, 0.08]], '#4a4742', 'galv');
  rod(k, f, L(-0.33, 1.02, 0.2), L(0.33, 1.02, 0.2), 0.02, '#2b2a28');
  for (const e of [-1, 1]) {
    rod(k, f, L(e * 0.08, 0.28, 0.62), L(e * 0.07, 0.62, 0.48), 0.022, '#8f8b82');
    rod(k, f, L(e * 0.24, 1.03, 0.22), L(e * 0.32, 1.24, 0.18), 0.008, '#2b2a28');
    ball(k, f.p(...L(e * 0.33, 1.28, 0.18)), 0.055, '#39434a', 'dark', 9, 0.8);
  }
  ball(k, f.p(...L(0, 1.0, 0.39)), 0.062, '#f6efdc', 'paint', 11);
  k.box('paint', f.at(0.66 * lean, 0, 0), -0.06, 0.06, 0.63, 0.69, -1.02, -0.98, '#c9302a');
  k.box('paint', f.at(0.5 * lean, 0, 0), -0.09, 0.09, 0.4, 0.52, -1.0, -0.985, '#efe9da');
  rod(k, f, L(-0.12, 0.3, -0.1), [-0.3, 0, -0.16], 0.014, '#3a3936');
  if (board) {
    for (const d of [-0.5, 0.2]) rod(k, f, L(0.14, 0.5, d), L(0.38, 0.5, d), 0.016, '#8f8b82');
    surfboard(k, f.p(0.34, 0.52, 0), 2.0, board, [f.n[0], 0, f.n[2]], [0, 1, 0]);
  }
}

/** Ein Surfbrett: Mitte p, Längsachse dir, Breite entlang side (beide Einheitsvektoren). Dünn, beidseitig. */
export function surfboard(k: Kit, p: P3, len: number, tint: Tint, dir: P3, side: P3, stripe: Tint = '#f2ead8'): void {
  const n: P3 = [side[1] * dir[2] - side[2] * dir[1], side[2] * dir[0] - side[0] * dir[2], side[0] * dir[1] - side[1] * dir[0]], m = 10, W = len * 0.125;
  const E = (j: number, e: number, o: number): P3 => {
    const q = j / m, b = W * Math.pow(Math.sin(Math.PI * Math.min(0.995, 0.05 + q * 0.95)), 0.55), s = (q - 0.5) * len, rk = 0.12 * Math.pow(Math.abs(q - 0.35), 2.4);
    return [p[0] + dir[0] * s + side[0] * e * b + n[0] * (o + rk), p[1] + dir[1] * s + side[1] * e * b + n[1] * (o + rk), p[2] + dir[2] * s + side[2] * e * b + n[2] * (o + rk)];
  };
  for (let j = 0; j < m; j++) {
    const g = j === 6 ? stripe : tint;
    for (const [e0, e1, t] of [[-1, -0.06, g], [-0.06, 0.06, '#6b5a44'], [0.06, 1, g]] as const) k.quad('paint', [E(j, e0, 0.028), E(j, e1, 0.028), E(j + 1, e1, 0.028), E(j + 1, e0, 0.028)], t);
    k.quad('paint', [E(j, 1, -0.028), E(j, -1, -0.028), E(j + 1, -1, -0.028), E(j + 1, 1, -0.028)], scale(tint, 0.86));
    for (const e of [-1, 1]) k.quad('paint', e > 0 ? [E(j, 1, 0.028), E(j, 1, -0.028), E(j + 1, 1, -0.028), E(j + 1, 1, 0.028)] : [E(j, -1, -0.028), E(j, -1, 0.028), E(j + 1, -1, 0.028), E(j + 1, -1, -0.028)], scale(tint, 0.94));
  }
}

/** An eine Wand gelehnte Bretter, f = Wandrahmen am Boden. */
export function leaningBoards(k: Kit, f: Frame, a0: number, n: number, seed: number, gap = 0.62): void {
  const r = rng(seed * 47 + 3), c: Tint[] = ['#f0e8d6', '#e2b33a', '#2f8f94', '#d9623a', '#efe8d8', '#7fb3c8', '#c94a5a'];
  for (let i = 0; i < n; i++) {
    const len = 1.9 + r() * 0.8, a = a0 + i * gap, t = 0.17, up: P3 = [-f.n[0] * t, Math.sqrt(1 - t * t), -f.n[2] * t], base = f.p(a, 0.02, 0.42);
    surfboard(k, [base[0] + up[0] * len * 0.5, base[1] + up[1] * len * 0.5, base[2] + up[2] * len * 0.5], len, c[Math.floor(r() * 7)]!, up, f.u, c[Math.floor(r() * 7)]!);
  }
}

// --- Strand und Sitzen -------------------------------------------------------------------------------------------------------

export function beanbag(k: Kit, x: number, y: number, z: number, tint: Tint, yaw: number): void {
  const f = at(x, y, z, yaw), P = (h: number, d: number): P3 => f.p(0, h, d);
  // Zusammengesackt: vorn die Sitzmulde, hinten die hochgezogene Lehne
  const n = 24, rows: readonly (readonly [number, number, number, number])[] = [[0, 0.34, 0.36, 0.02], [0.07, 0.44, 0.5, 0.02], [0.2, 0.47, 0.52, 0], [0.33, 0.42, 0.42, -0.08], [0.42, 0.36, 0.25, -0.22], [0.58, 0.3, 0.17, -0.33], [0.74, 0.21, 0.11, -0.4], [0.83, 0.09, 0.06, -0.43], [0.86, 0.004, 0.004, -0.43]];
  // Der Bezug wirft Falten, die von der Naht nach unten laufen
  const falte = (i: number, j: number): number => Math.sin((i / n) * 44 + 1.6 * Math.sin(j * 1.3 + x)) * (0.5 + 0.5 * Math.sin((i / n) * 12.57 + z + j * 0.6));
  const V = (i: number, j: number): P3 => {
    const [h, ra, rd, o] = rows[j]!, a = (i / n) * 6.2832, w = 1 + 0.03 * Math.sin(a * 2 + j * 1.7 + x) + falte(i, j) * 0.022;
    return f.p(Math.cos(a) * ra * w, h + 0.015 * Math.sin(a * 2 + z), o + Math.sin(a) * rd * w);
  };
  void P;
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) {
    const q: [P3, P3, P3, P3] = [V(i + 1, j), V(i, j), V(i, j + 1), V(i + 1, j + 1)], c = f.p(0, 0.3, -0.1), nn = q.map((p, m): P3 => {
      const u = i + (m === 0 || m === 3 ? 1 : 0), v = j + (m > 1 ? 1 : 0), s = (falte(u + 0.5, v) - falte(u - 0.5, v)) * 0.3;
      const e: P3 = [p[0] - c[0], (p[1] - c[1]) * 1.3, p[2] - c[2]], d: P3 = [e[0] + e[2] * s, e[1], e[2] - e[0] * s], l = Math.hypot(...d) || 1;
      return [d[0] / l, d[1] / l, d[2] / l];
    });
    k.poly('cloth', q, [[i * 0.1, j * 0.2], [i * 0.1 + 0.1, j * 0.2], [i * 0.1 + 0.1, j * 0.2 + 0.2], [i * 0.1, j * 0.2 + 0.2]], tint, { normals: nn });
  }
}

/** Plastikstuhl. */
export const chair: typeof chairBau = (...a) => a[0].requisit(() => chairBau(...a));
function chairBau(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint): void {
  const f = at(x, y, z, yaw);
  k.box('paint', f, -0.21, 0.21, 0.42, 0.45, -0.2, 0.22, tint, '');
  k.quad('paint', [f.p(-0.2, 0.46, -0.2), f.p(0.2, 0.46, -0.2), f.p(0.18, 0.86, -0.3), f.p(-0.18, 0.86, -0.3)], tint);
  k.quad('paint', [f.p(0.2, 0.46, -0.215), f.p(-0.2, 0.46, -0.215), f.p(-0.18, 0.86, -0.315), f.p(0.18, 0.86, -0.315)], scale(tint, 0.85));
  for (const [a, d] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]] as const) k.tube('paint', [f.p(a * 1.15, 0, d * 1.15), f.p(a, 0.42, d)], 0.02, 4, tint);
}

/** Klapptafel vor dem Laden. */
export const aBoard: typeof aBoardBau = (...a) => a[0].requisit(() => aBoardBau(...a));
function aBoardBau(k: Kit, place: Place, x: number, y: number, z: number, yaw: number, name: string): void {
  const f = at(x, y, z, yaw), w = 0.62, h = w / placeAspect(place, name);
  for (const e of [1, -1]) {
    const g = e > 0 ? f : new Frame(f.o, [-f.n[0], 0, -f.n[2]]);
    const P = (a: number, t: number, o = 0): P3 => g.p(a, 0.05 + t * h, 0.3 - t * 0.26 + o);
    placeQuad(k, place, name, [P(-w / 2, 0, 0.01), P(w / 2, 0, 0.01), P(w / 2, 1, 0.01), P(-w / 2, 1, 0.01)]);
    k.quad('dark', [P(w / 2, 0), P(-w / 2, 0), P(-w / 2, 1), P(w / 2, 1)], '#3a2d20');
    for (const a of [-w / 2, w / 2]) k.tube('teak', [P(a, -0.06), P(a, 1.02)], 0.022, 4, '#9a7450');
  }
}

/** Hohe Strandfahne am gebogenen Mast. */
export const featherFlag: typeof featherFlagBau = (...a) => a[0].requisit(() => featherFlagBau(...a));
function featherFlagBau(k: Kit, place: Place, x: number, y: number, z: number, h: number, yaw: number, name: string): void {
  const f = at(x, y, z, yaw), uv = placeUv(place, name), n = 9, W = h * 0.2;
  const m = (t: number): P3 => f.p(W * 0.9 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2), h * (t - 0.06 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2)), 0);
  k.tube('galv', Array.from({ length: 12 }, (_, i) => m(i / 11)), 0.02, 5, '#8f8b82');
  const row = (i: number): [P3, P3] => {
    const t = 0.16 + (0.83 * i) / n, p = m(t), e = W * Math.min(1, 0.35 + (1 - t) * 3) * (1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 2) * 0.86), b = Math.sin(i * 1.1 + x) * 0.07;
    return [p, [p[0] + f.u[0] * e + f.n[0] * b, p[1] - 0.02, p[2] + f.u[2] * e + f.n[2] * b]];
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = row(i), [d, c] = row(i + 1), v = (j: number): number => uv[1] + ((uv[3] - uv[1]) * j) / n;
    const U = (e: number): number => uv[0] + (uv[2] - uv[0]) * e;
    k.poly(place === 'canggu' ? 'schildC' : 'schildP', [a, b, c, d], [[U(0), v(i)], [U(1), v(i)], [U(1), v(i + 1)], [U(0), v(i + 1)]], '#ffffff');
    k.poly(place === 'canggu' ? 'schildC' : 'schildP', [b, a, d, c], [[U(0), v(i)], [U(1), v(i)], [U(1), v(i + 1)], [U(0), v(i + 1)]], '#d8d2c4');
  }
}

/** Wimpelkette. */
export function pennants(k: Kit, a: P3, b: P3, sag: number, tints: readonly Tint[]): void {
  k.wire(a, b, sag, 0.008, '#d8cdb4');
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(len / 0.42), ux = (b[0] - a[0]) / len, uz = (b[2] - a[2]) / len;
  for (let i = 0; i < n; i++) {
    const P = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    const p = P((i + 0.12) / n), q = P((i + 0.88) / n), m = P((i + 0.5) / n), s = 0.06 * Math.sin(i * 2.3);
    k.poly('cloth', [p, [m[0] - uz * s, m[1] - 0.34, m[2] + ux * s], q], [[0, 0], [0.15, 0.3], [0.3, 0]], tints[i % tints.length]!, { shadow: false });
  }
}

/** Wäscheleine zwischen zwei Punkten. */
export function laundry(k: Kit, a: P3, b: P3, seed: number): void {
  const r = rng(seed * 31 + 1), len = Math.hypot(b[0] - a[0], b[2] - a[2]), c: Tint[] = ['#e9e2d2', '#c9502f', '#3f7f9a', '#e0b04a', '#7a9a5a', '#d88a9a'], ux = (b[0] - a[0]) / len, uz = (b[2] - a[2]) / len;
  k.wire(a, b, 0.18, 0.007, '#cfc4ae');
  for (let s = 0.3; s < len - 0.8; ) {
    const w = 0.4 + r() * 0.7, h = 0.55 + r() * 0.6, t = c[Math.floor(r() * 6)]!, y = a[1] + (b[1] - a[1]) * (s / len) - 0.72 * (s / len) * (1 - s / len);
    const P = (u: number, d: number): P3 => [a[0] + ux * (s + u) - uz * 0.05 * Math.sin(s * 3 + d * 3), y - d, a[2] + uz * (s + u) + ux * 0.05 * Math.sin(s * 3 + d * 3)];
    k.quad('cloth', [P(0, h), P(w, h * 0.96), P(w, 0), P(0, 0)], t);
    s += w + 0.12 + r() * 0.3;
  }
}

/** Bunte Leuchtkette: selbstleuchtende Birnen mit Lichthof. every = jede wievielte Birne wirft Schein. */
export function lightChain(k: Kit, a: P3, b: P3, sag: number, o: { tints?: readonly Tint[]; gap?: number; power?: number; every?: number; halo?: number } = {}): void {
  k.wire(a, b, sag, 0.009);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(len / (o.gap ?? 0.7))), T = o.tints ?? [WARM], every = o.every ?? 5;
  for (let i = 1; i < n; i++) {
    const t = i / n, p: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t) - 0.09, a[2] + (b[2] - a[2]) * t], c = T[i % T.length]!;
    k.tube('glow', [[p[0], p[1] + 0.07, p[2]], [p[0], p[1], p[2]], [p[0], p[1] - 0.06, p[2]]], [0.016, 0.042, 0.012], 6, scale(c, 1.9), { cap: false, shadow: false });
    if (o.halo !== 0) k.halo(p, o.halo ?? 0.3, c, 0.55);
    if ((i + 2) % every === 0) k.lamp(p, c, (o.power ?? 0.7));
  }
}

/** Papierlampion, leuchtet. */
export function lampion(k: Kit, p: P3, r: number, tint: Tint, power = 1.4): void {
  const n = r > 0.7 ? 14 : 7, y = (i: number): number => r * 0.88 * Math.cos((i / n) * Math.PI), q = (i: number): number => Math.max(r * 0.16, r * Math.sin((i / n) * Math.PI));
  k.tube('glow', Array.from({ length: n + 1 }, (_, i): P3 => [p[0], p[1] - y(i), p[2]]), Array.from({ length: n + 1 }, (_, i) => q(i)), r > 0.7 ? 28 : r > 0.3 ? 14 : 12, scale(tint, 0.95), { cap: false, shadow: false });
  for (const e of [-1, 1]) k.tube('paint', [[p[0], p[1] + e * r * 0.84, p[2]], [p[0], p[1] + e * r * 0.95, p[2]]], r * 0.2, 8, '#3a2a1c');
  k.halo(p, r * 3.4, tint, 0.4);
  k.lamp(p, tint, power);
}

/** Nackte Glühbirne am Kabel. */
export function bulb(k: Kit, p: P3, hang: number, power = 1.6, tint: Tint = WARM): void {
  k.tube('wire', [[p[0], p[1] + hang, p[2]], [p[0], p[1] + 0.08, p[2]]], 0.007, 3, '#24211d', { cap: false });
  k.tube('glow', [[p[0], p[1] + 0.09, p[2]], [p[0], p[1], p[2]], [p[0], p[1] - 0.07, p[2]]], [0.02, 0.055, 0.015], 7, scale(tint, 2.4), { cap: false, shadow: false });
  k.halo(p, 0.55, tint, 0.8);
  k.lamp([p[0], p[1] - 0.1, p[2]], tint, power);
}

// --- Läden in Wänden ----------------------------------------------------------------------------------------------------------

export type ShopKind = 'warung' | 'kopi' | 'surf' | 'buah' | 'kram';
export interface ShopSpec {
  readonly kind: ShopKind;
  readonly tint: Tint;
  readonly seed: number;
  /** Tiefe des Raums hinter der Wandebene. */
  readonly depth?: number;
  /** Vordach: Ausladung, Belag, Höhe hinten und vorn. */
  readonly roof?: { readonly out: number; readonly mat: RoofMat | 'cloth'; readonly y0: number; readonly y1: number; readonly tint?: Tint };
  readonly lamps?: boolean;
}

const WARES: readonly Tint[] = ['#c8382e', '#e2b33a', '#2f6fae', '#3f8f5a', '#e8e2d0', '#d9742c', '#7a2f1c', '#d88a9a'];
const jar = (k: Kit, p: P3, h: number, r: number, t: Tint): void => k.tube('paint', [p, [p[0], p[1] + h * 0.8, p[2]], [p[0], p[1] + h, p[2]]], [r, r, r * 0.7], 7, t, { shadow: false });

/** Offener Laden hinter einer (ausgeschnittenen) Wand: Raum mit Regal, Tresen, Ware, Vordach. f = linke untere Ecke, w × h = Öffnung. */
export function shopfront(k: Kit, f: Frame, w: number, h: number, s: ShopSpec): void {
  const D = s.depth ?? 2.2, r = rng(s.seed * 101 + 9), in_ = '#b9a184';
  const room = (m: LookId, a: P3, b: P3, c: P3, d: P3, t: Tint): void => k.quad(m, [f.p(...a), f.p(...b), f.p(...c), f.p(...d)], t);
  room('weave', [0, 0, -D], [w, 0, -D], [w, h, -D], [0, h, -D], in_);
  room('planks', [0, 0, 0], [0, 0, -D], [0, h, -D], [0, h, 0], scale(s.tint, 0.8));
  room('planks', [w, 0, -D], [w, 0, 0], [w, h, 0], [w, h, -D], scale(s.tint, 0.8));
  room('concRaw', [0, 0.03, 0.1], [w, 0.03, 0.1], [w, 0.03, -D], [0, 0.03, -D], '#a89a84');
  room('teak', [0, h, -D], [w, h, -D], [w, h, 0], [0, h, 0], '#8a6f52');
  for (const a of [0.06, w - 0.06]) k.box('teak', f, a - 0.07, a + 0.07, 0, h, -0.12, 0.03, '#a27a52', 'b');
  k.box('teak', f, 0, w, h - 0.16, h, -0.1, 0.05, '#a27a52', 'b');
  const shelf = (y: number, d = 0.34, a0 = 0.2, a1 = w - 0.2): void => k.box('teak', f, a0, a1, y, y + 0.035, -D + 0.02, -D + 0.02 + d, '#94714c', '');
  const row = (y: number, step: number, put: (p: P3, i: number) => void, a0 = 0.35, a1 = w - 0.3): void => {
    for (let a = a0, i = 0; a < a1; a += step * (0.85 + r() * 0.3), i++) put(f.p(a, y, -D + 0.2), i);
  };
  const pickW = (): Tint => WARES[Math.floor(r() * WARES.length)]!;
  if (s.kind === 'surf') {
    // Bretter stehen an der Rückwand, davor ein Ständer
    const c: Tint[] = ['#f0e8d6', '#e2b33a', '#2f8f94', '#d9623a', '#efe8d8', '#7fb3c8', '#c94a5a'];
    for (let a = 0.5; a < w - 0.35; a += 0.55) {
      const len = Math.min(h - 0.2, 2.0 + r() * 0.8), p = f.p(a, 0.06 + len / 2, -D + 0.24);
      surfboard(k, p, len, c[Math.floor(r() * 7)]!, [0, 1, 0], f.u, c[Math.floor(r() * 7)]!);
    }
    k.box('teak', f, w * 0.62, w - 0.4, 0.03, 0.98, -0.95, -0.5, '#b58a5e', '');
    for (let i = 0; i < 5; i++) k.box('paint', f, w * 0.65 + i * 0.22, w * 0.65 + i * 0.22 + 0.14, 0.98, 1.06 + r() * 0.12, -0.85, -0.65, pickW());
  } else {
    for (const y of [1.15, 1.6, 2.05].filter((q) => q < h - 0.4)) {
      shelf(y);
      row(y + 0.035, 0.2, (p) => (r() < 0.5 ? jar(k, p, 0.2 + r() * 0.12, 0.05, pickW()) : k.block('paint', p[0], p[1], p[2], 0.12, 0.12 + r() * 0.18, 0.1, pickW())));
    }
    // Tresen mit Aufsatz
    const c1 = w * (s.kind === 'kram' ? 0.9 : 0.68);
    k.box('planks', f, 0.14, c1, 0.03, 0.98, -0.62, -0.1, s.tint, 'b');
    k.box('teak', f, 0.1, c1 + 0.06, 0.98, 1.04, -0.7, 0.02, '#c8a071', '');
    if (s.kind === 'kopi') {
      k.box('galv', f, 0.5, 1.2, 1.04, 1.5, -0.62, -0.25, '#d8d4c8', 'u');
      for (let i = 0; i < 6; i++) jar(k, f.p(1.5 + i * 0.16, 1.04, -0.25), 0.12, 0.045, '#f2ead8');
      for (let i = 0; i < 4; i++) jar(k, f.p(1.5 + i * 0.26, 1.04, -0.5), 0.3, 0.09, '#5a3826');
    } else if (s.kind === 'buah') {
      const fr: Tint[] = ['#e6b93a', '#d9772a', '#b8322a', '#6f9a3a', '#c94a7a'];
      for (let i = 0; i < Math.floor((c1 - 0.3) / 0.6); i++) {
        const a = 0.46 + i * 0.6, c = fr[i % 5]!;
        k.box('weave', f, a - 0.24, a + 0.24, 1.04, 1.16, -0.56, -0.12, '#c9a468', 'u');
        for (let j = 0; j < 10; j++) ball(k, f.p(a + ((j % 4) - 1.5) * 0.11, 1.2 + Math.floor(j / 7) * 0.08, -0.44 + Math.floor(j / 4) * 0.11), 0.062, scale(c, 0.85 + r() * 0.3), 'paint', 6);
      }
    } else {
      // Glasvitrine mit Schüsseln
      k.box('galv', f, 0.3, Math.min(c1 - 0.3, 2.0), 1.04, 1.09, -0.6, -0.14, '#d8d4c8', '');
      for (let i = 0; i < 6; i++) jar(k, f.p(0.46 + i * 0.27, 1.09, -0.36), 0.09, 0.115, ['#c9702a', '#7a4a22', '#6f8f3a', '#e6c26a', '#b8322a', '#f0e8d2'][i]!);
      for (const [a, b] of [[0.3, 0.33], [Math.min(c1 - 0.33, 1.97), Math.min(c1 - 0.3, 2.0)]] as const) k.box('teak', f, a, b, 1.09, 1.5, -0.6, -0.14, '#c8a071');
      k.box('teak', f, 0.28, Math.min(c1 - 0.28, 2.02), 1.5, 1.53, -0.62, -0.12, '#c8a071', '');
    }
    // Tüten, Kellen, Körbe am Balken
    for (let a = 0.35; a < w - 0.3; a += 0.26 + r() * 0.12) {
      const y = h - 0.18, l = 0.18 + r() * 0.26, t = pickW();
      k.quad('cloth', [f.p(a, y - l, -0.07), f.p(a + 0.17, y - l, -0.07), f.p(a + 0.17, y, -0.07), f.p(a, y, -0.07)], t, [a, 0], { shadow: false });
    }
  }
  if (s.lamps !== false) for (let a = w * 0.25; a < w; a += Math.max(1.8, w * 0.5)) bulb(k, f.p(a, h - 0.55, -D * 0.5), 0.5, 2.2);
  if (s.roof) {
    const q = s.roof;
    if (q.mat === 'cloth') {
      const n = Math.max(3, Math.round(w / 0.45)), c0 = q.tint ?? s.tint;
      for (let i = 0; i < n; i++) {
        const a = -0.15 + ((w + 0.3) * i) / n, b = -0.15 + ((w + 0.3) * (i + 1)) / n, t = i % 2 ? '#efe6d2' : c0, m = (q.y0 + q.y1) / 2 - 0.05;
        k.quad('cloth', [f.p(a, m, q.out * 0.5), f.p(b, m, q.out * 0.5), f.p(b, q.y0, 0.04), f.p(a, q.y0, 0.04)], t);
        k.quad('cloth', [f.p(a, q.y1, q.out), f.p(b, q.y1, q.out), f.p(b, m, q.out * 0.5), f.p(a, m, q.out * 0.5)], t);
        k.poly('cloth', [f.p(a, q.y1 - 0.2, q.out + 0.01), f.p((a + b) / 2, q.y1 - 0.27, q.out + 0.01), f.p(b, q.y1 - 0.2, q.out + 0.01), f.p(b, q.y1, q.out), f.p(a, q.y1, q.out)], [[a, 0], [a, 0], [b, 0], [b, 0.2], [a, 0.2]], t);
      }
    } else leanTo(k, f, -0.2, w + 0.2, 0.02, q.out, q.y0, q.y1, q.mat, q.tint ?? '#d8cbb8');
    for (const a of [0.05, w - 0.05]) k.tube('bambooPole', [f.p(a, 0, q.out - 0.12), f.p(a, q.y1 + 0.02, q.out - 0.12)], 0.045, 7, '#c4a468');
  }
}

/** Gestrichene Putzwand mit Sockel und Fahnen vom Regen. */
export function paintedWall(k: Kit, f: Frame, w: number, h: number, tint: Tint, o: { plinth?: Tint; plinthH?: number; mat?: LookId } = {}): void {
  k.quad(o.mat ?? 'stucco', [f.p(0, 0, 0), f.p(w, 0, 0), f.p(w, h, 0), f.p(0, h, 0)], tint);
  const p = o.plinthH ?? 0.45;
  if (o.plinth) k.box(o.mat ?? 'stucco', f, 0, w, 0, p, 0, 0.03, o.plinth, 'b');
  for (let a = 1; a < w - 0.8; a += 3.1) k.decal(f, a + 0.6, 0.02, 3, 'damp', '#ffffff', Math.min(1, h * 0.6), 0.034);
}

// --- Strom --------------------------------------------------------------------------------------------------------------------

/** Kabelgewirr zwischen zwei Masten: viele Leitungen, verschieden durchhängend, dazu Aufroller am Mast. low = tiefste erlaubte Höhe. */
export function cableRun(k: Kit, a: P3, b: P3, n: number, seed: number, low: number): void {
  const r = rng(seed * 53 + 7);
  for (let i = 0; i < n; i++) {
    const ya = a[1] - r() * 1.1, yb = b[1] - r() * 1.1, sag = Math.min(0.25 + r() * 0.9, Math.max(0.1, Math.min(ya, yb) - low)), o = (r() - 0.5) * 0.3;
    k.wire([a[0] + o * 0.4, ya, a[2] + o], [b[0] + o * 0.4, yb, b[2] + o], sag, 0.011 + r() * 0.012, r() < 0.8 ? '#24221f' : '#4a4640');
  }
}

/** Betonmast mit Zählerkästen, Kabelrollen und Trafo; liefert die Höhe der Leitungen. */
export function islandPole(k: Kit, x: number, y: number, z: number, h: number, seed: number, trafo = false, arm: readonly [number, number] | null = null): P3 {
  if (k.zu(x, z, 0.5, y + h)) return [x, y + h, z];
  if (arm) {
    // Ausleger mit Straßenleuchte über der Gasse
    const q = y + Math.min(6.4, h * 0.66), g = new Frame([x + arm[0] * 2.1, q + 0.42, z + arm[1] * 2.1], [arm[0], 0, arm[1]]);
    k.tube('galv', [[x, q, z], [x + arm[0] * 0.9, q + 0.42, z + arm[1] * 0.9], [x + arm[0] * 2, q + 0.5, z + arm[1] * 2]], 0.032, 7, '#8f9188'); k.box('galv', g, -0.14, 0.14, 0, 0.13, -0.36, 0.36, '#8f9188');
    leuchtkopf(k, g, y, '#ffc07c', 420);
  }
  const r = rng(seed * 61 + 11), f = at(x, y, z, r() * 360);
  k.tube('coralConc', [[x, y - 0.1, z], [x, y + h, z]], [0.19, 0.12], 8, '#d9d0be');
  k.box('steel', f, -0.9, 0.9, h - 0.62, h - 0.52, 0.1, 0.2, '#77736a', '');
  k.box('steel', f, -0.7, 0.7, h - 1.42, h - 1.32, 0.1, 0.2, '#77736a', '');
  for (const a of [-0.8, -0.4, 0.4, 0.8]) k.tube('paint', [f.p(a, h - 0.52, 0.15), f.p(a, h - 0.3, 0.15)], 0.045, 6, '#c9c4b4');
  for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
    const c = f.p((r() - 0.5) * 0.7, h - 1.7 - r() * 0.7, 0.24), R = 0.16 + r() * 0.12, pts: P3[] = [];
    for (let j = 0; j <= 30; j++) pts.push([c[0] + f.u[0] * Math.cos(j * 0.63) * R + f.n[0] * j * 0.003, c[1] + Math.sin(j * 0.63) * R * 1.15, c[2] + f.u[2] * Math.cos(j * 0.63) * R + f.n[2] * j * 0.003]);
    k.tube('wire', pts, 0.012, 3, '#1f1d1a', { cap: false });
  }
  for (let i = 0; i < 3; i++) k.box('galv', f, -0.13 + (i % 2) * 0.02, 0.13, 1.35 + i * 0.42, 1.68 + i * 0.42, 0.16, 0.3, ['#c9c2b0', '#b7b0a0', '#d6cfbf'][i]!, 'b');
  if (trafo) k.tube('galv', [f.p(0.45, h - 2.9, 0), f.p(0.45, h - 1.9, 0)], 0.27, 12, '#a9a698');
  // Zettel und Farbe am Mast
  k.tube('paint', [[x, y + 0.02, z], [x, y + 0.75, z]], 0.196, 8, seed % 2 ? '#d8b03a' : '#c9c0ac', { cap: false });
  return [x, y + h - 0.35, z];
}

// --- Sonnensegel -----------------------------------------------------------------------------------------------------------------

/** Tuch zwischen vier Ecken (umlaufend), in der Mitte durchhängend. */
export function sail(k: Kit, c: readonly [P3, P3, P3, P3], sag: number, tint: Tint, stripe: Tint | null = null): void {
  const n = 8, P = (i: number, j: number): P3 => {
    const u = i / n, v = j / n, l = (q: number): number => c[0][q]! * (1 - u) * (1 - v) + c[1][q]! * u * (1 - v) + c[2][q]! * u * v + c[3][q]! * (1 - u) * v;
    const pull = 0.06 * (Math.sin(Math.PI * u) * (2 * v - 1) * -1);
    return [l(0), l(1) - sag * 4 * u * (1 - u) * v * (1 - v) * 4, l(2) + pull];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const t = stripe && i % 2 ? stripe : tint, q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)] as const;
    k.quad('cloth', q, t, [i, j]);
    k.quad('cloth', [q[3], q[2], q[1], q[0]].map((p): P3 => [p[0], p[1] - 0.03, p[2]]) as unknown as [P3, P3, P3, P3], scale(t, 0.66), [i, j], { shadow: false });
  }
}

// --- Hafen und Markt --------------------------------------------------------------------------------------------------------------

/** Seecontainer, Ursprung = Mitte der langen Vorderseite am Boden. */
export function container(k: Kit, f: Frame, tint: Tint, o: { len?: number; place?: Place; name?: string; open?: boolean } = {}): void {
  const L = (o.len ?? 6.06) / 2, W = 2.44, H = 2.59, dk = scale(tint, 0.72);
  const side = (g: Frame, l: number, door: boolean): void => {
    k.quad('corr', [g.p(-l, 0.14, -0.05), g.p(l, 0.14, -0.05), g.p(l, H - 0.12, -0.05), g.p(-l, H - 0.12, -0.05)], tint, [l, 0]);
    k.box('steel', g, -l, l, 0, 0.16, -0.08, 0, dk, 'b');
    k.box('steel', g, -l, l, H - 0.13, H, -0.08, 0, dk, 'b');
    for (const a of [-l + 0.06, l - 0.06]) k.box('steel', g, a - 0.07, a + 0.07, 0, H, -0.08, 0.005, dk, 'b');
    if (!door) return;
    k.box('steel', g, -0.03, 0.03, 0.14, H - 0.12, -0.05, 0, dk, 'b');
    for (const a of [-0.78, -0.3, 0.3, 0.78]) k.tube('galv', [g.p(a, 0.1, 0.03), g.p(a, H - 0.1, 0.03)], 0.022, 5, '#b9b4a6');
    for (const a of [-0.54, 0.54]) k.box('galv', g, a - 0.2, a + 0.2, 1.05, 1.1, 0.02, 0.06, '#c9c4b6', '');
  };
  side(f, L, false);
  side(new Frame(f.p(0, 0, -W), [-f.n[0], 0, -f.n[2]]), L, false);
  side(f.right(L, 0, -W / 2), W / 2, true);
  side(f.left(-L, 0, -W / 2), W / 2, false);
  k.quad('corr', [f.p(-L + 0.08, H, -0.08), f.p(L - 0.08, H, -0.08), f.p(L - 0.08, H, 0.08 - W), f.p(0.08 - L, H, 0.08 - W)], scale(tint, 0.94));
  if (o.place && o.name) {
    mural(k, o.place, f, 0, 0.75, Math.min(L * 1.5, 4.4), o.name, { d: -0.025 });
    mural(k, o.place, new Frame(f.p(0, 0, -W), [-f.n[0], 0, -f.n[2]]), 0, 0.75, Math.min(L * 1.5, 4.4), o.name, { d: -0.025 });
  }
  const r = rng(Math.round(Math.abs(f.o[0] * 7 + f.o[1] * 31 + f.o[2] * 13)));
  for (let i = 0; i < 3; i++) k.decal(f, -L + 0.5 + r() * (2 * L - 1), H - 1.7, 0.7, 'leak', '#c08a60', 1.6, -0.03);
}

export function pallet(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint = '#b8976a'): void {
  const f = at(x, y, z, yaw);
  for (const d of [-0.36, 0, 0.36]) k.box('planks', f, -0.6, 0.6, 0, 0.1, d - 0.05, d + 0.05, scale(tint, 0.8), 'u');
  for (let i = 0; i < 6; i++) k.box('planks', f, -0.6 + i * 0.21, -0.6 + i * 0.21 + 0.14, 0.1, 0.125, -0.4, 0.4, tint, 'u');
}

/** Ladung auf Paletten: Säcke, Kisten, Kokosnüsse, Kanister oder leere Paletten. */
export const cargo: typeof cargoBau = (...a) => a[0].requisit(() => cargoBau(...a));
function cargoBau(k: Kit, x: number, y: number, z: number, yaw: number, kind: 'saecke' | 'kisten' | 'nuesse' | 'kanister' | 'leer' | 'eis', seed: number): void {
  const r = rng(seed * 73 + 19), f = at(x, y, z, yaw);
  const n = kind === 'leer' ? 5 + Math.floor(r() * 4) : 1;
  for (let i = 0; i < n; i++) pallet(k, x + (r() - 0.5) * 0.05, y + i * 0.13, z + (r() - 0.5) * 0.05, yaw + (r() - 0.5) * 5, scale('#b8976a', 0.8 + r() * 0.35));
  if (kind === 'saecke') for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) {
    const a = l % 2 ? [-0.28, 0.28][i % 2]! : [-0.3, 0.3][i % 2]!, d = i < 2 ? -0.19 : 0.19, p = f.p(a, 0.2 + l * 0.15, d), u = f.u;
    k.tube('cloth', [[p[0] - u[0] * 0.3, p[1], p[2] - u[2] * 0.3], [p[0] - u[0] * 0.22, p[1], p[2] - u[2] * 0.22], [p[0] + u[0] * 0.22, p[1], p[2] + u[2] * 0.22], [p[0] + u[0] * 0.3, p[1], p[2] + u[2] * 0.3]], [0.05, 0.11, 0.11, 0.05], 7, scale('#d8c9a4', 0.85 + r() * 0.25));
  } else if (kind === 'kisten') for (let l = 0; l < 3; l++) for (const [a, d] of [[-0.29, -0.2], [0.29, -0.2], [-0.29, 0.2], [0.29, 0.2]] as const) {
    if (l === 2 && r() < 0.4) continue;
    const c = ['#2f6fae', '#c8382e', '#3f8f5a', '#e2b33a'][Math.floor(r() * 4)]!;
    for (const [q0, q1, e0, e1] of [[-0.27, 0.27, 0.16, 0.18], [-0.27, 0.27, -0.18, -0.16], [-0.27, -0.25, -0.18, 0.18], [0.25, 0.27, -0.18, 0.18]] as const) k.box('paint', f, a + q0, a + q1, 0.13 + l * 0.31, 0.41 + l * 0.31, d + e0, d + e1, c, 'u');
    k.quad('dark', [f.p(a - 0.25, 0.3 + l * 0.31, d + 0.16), f.p(a + 0.25, 0.3 + l * 0.31, d + 0.16), f.p(a + 0.25, 0.3 + l * 0.31, d - 0.16), f.p(a - 0.25, 0.3 + l * 0.31, d - 0.16)], '#4a4a44');
  } else if (kind === 'nuesse') for (let i = 0; i < 34; i++) {
    const l = i < 20 ? 0 : i < 31 ? 1 : 2, q = 0.5 - l * 0.16;
    ball(k, f.p((r() - 0.5) * 2 * q, 0.24 + l * 0.17, (r() - 0.5) * 1.4 * q), 0.12, r() < 0.7 ? scale('#7f9a3f', 0.8 + r() * 0.4) : '#a5763a', 'paint', 7, 1.1, true);
  } else if (kind === 'kanister') for (let i = 0; i < 10; i++) {
    const c = i % 3 ? '#3a6fa0' : '#e8e2d0', a = -0.44 + (i % 5) * 0.22, d = i < 5 ? -0.17 : 0.17;
    k.box('paint', f, a - 0.09, a + 0.09, 0.13, 0.55, d - 0.14, d + 0.14, c, 'u');
    k.tube('paint', [f.p(a, 0.55, d - 0.08), f.p(a, 0.62, d - 0.08)], 0.03, 6, '#c8382e');
  } else if (kind === 'eis') for (let l = 0; l < 2; l++) for (const a of [-0.3, 0.3]) k.box('paint', f, a - 0.28, a + 0.28, 0.13 + l * 0.38, 0.49 + l * 0.38, -0.3, 0.3, l ? '#e8ecec' : '#dfe6e6', 'u');
}

/** Tauwerk als flacher Ring. */
export function ropeCoil(k: Kit, x: number, y: number, z: number, r: number, tint: Tint = '#c9b78e'): void {
  for (let i = 0; i < 3; i++) {
    const pts: P3[] = Array.from({ length: 15 }, (_, j) => [x + Math.cos((j / 14) * 6.2832) * r * (1 - i * 0.12), y + 0.04 + i * 0.06, z + Math.sin((j / 14) * 6.2832) * r * (1 - i * 0.12)]);
    k.tube('cloth', pts, 0.035, 5, scale(tint, 1 - i * 0.07), { cap: false });
  }
}

/** Alter Reifen, stehend oder liegend als Fender. n = Achse, zeigt bei `wand` von der Wand weg: dann fehlt die verdeckte Rückseite. */
export function tyre(k: Kit, p: P3, axis: P3, r = 0.32, wand = false): void {
  const u: P3 = Math.abs(axis[1]) > 0.5 ? [1, 0, 0] : [-axis[2], 0, axis[0]], v: P3 = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]], m = r / 0.34, N = r > 0.5 ? 16 : wand ? 18 : 14;
  // Querschnitt aus Halbmesser und Lage auf der Achse: Wulst, bauchige Flanke, Schulter, Lauffläche
  const Q: readonly (readonly [number, number, Tint])[] = [[-0.095, 0.05, '#1f1d1c'], [-0.07, 0.082, '#3a3734'], [0.03, 0.1, '#33302e'], [0.085, 0.075, '#2a2826'], [0.1, 0.03, '#35322f'], [0.1, -0.03, '#35322f'], [0.085, -0.075, '#2a2826'], [0.03, -0.1, '#33302e'], [-0.095, -0.06, '#1f1d1c']];
  const punkt = (i: number, q: number): P3 => { const a = ((i % N) / N) * 6.2832, [dr, h] = Q[q]!, R = r + dr * m, c = Math.cos(a) * R, s = Math.sin(a) * R; return [p[0] + u[0] * c + v[0] * s + axis[0] * h * m, p[1] + u[1] * c + v[1] * s + axis[1] * h * m, p[2] + u[2] * c + v[2] * s + axis[2] * h * m]; };
  const normale = (i: number, q: number): P3 => { const a = ((i % N) / N) * 6.2832, [dr, h] = Q[q]!, l = Math.hypot(dr, h), c = (Math.cos(a) * dr) / l, s = (Math.sin(a) * dr) / l; return [u[0] * c + v[0] * s + (axis[0] * h) / l, u[1] * c + v[1] * s + (axis[1] * h) / l, u[2] * c + v[2] * s + (axis[2] * h) / l]; };
  for (let q = 0; q + 1 < (wand ? 5 : Q.length); q++) for (let i = 0; i < N; i++) {
    const e = [[i, q], [i, q + 1], [i + 1, q + 1], [i + 1, q]] as const;
    k.poly('dark', e.map(([a, b]) => punkt(a, b)), e.map(([a, b]) => [a * 0.12, b * 0.05] as const), Q[q]![2], { normals: e.map(([a, b]) => normale(a, b)), tints: e.map(([, b]) => Q[b]![2]) });
  }
}

/** Boje oder Netzball. */
export const buoy = (k: Kit, x: number, y: number, z: number, r: number, tint: Tint): void => {
  const A = Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI);
  k.tube('paint', A.map((a): P3 => [x, y + r * 0.95 - r * 1.05 * Math.cos(a), z]), A.map((a) => Math.max(0.004, r * Math.sin(a))), 16, tint, { cap: false });
  k.tube('steel', [[x, y + r * 1.95, z], [x, y + r * 2.25, z]], r * 0.16, 8, '#3a3936');
};

export interface StallSpec {
  readonly w?: number;
  readonly d?: number;
  readonly seed: number;
  readonly tarp: readonly [Tint, Tint];
  readonly goods: 'obst' | 'grill' | 'hemden' | 'suppe' | 'lampen' | 'saft';
  readonly place?: Place;
  readonly sign?: string;
}

/** Nachtmarktstand: Rohrgestell, Giebelplane, Glühbirnen, Auslage. Ursprung = Mitte der Vorderkante. */
export function nightStall(k: Kit, f: Frame, s: StallSpec): void {
  const w = s.w ?? 3, h = w / 2, D = s.d ?? 2.2, r = rng(s.seed * 67 + 3), H = 2.25, [c0, c1] = s.tarp;
  for (const a of [-h, h]) for (const d of [0, -D]) k.tube('galv', [f.p(a, 0, d), f.p(a, H, d)], 0.028, 6, '#b7b0a2');
  // Giebelplane mit First längs, leicht durchhängend
  const n = Math.round(w / 0.5), o = 0.3;
  for (let i = 0; i < n; i++) {
    const a = -h - 0.2 + ((w + 0.4) * i) / n, b = -h - 0.2 + ((w + 0.4) * (i + 1)) / n, t = i % 2 ? c1 : c0, m = -D / 2;
    for (const e of [1, -1]) {
      const y = (q: number): number => H + 0.75 * (1 - q) - 0.07 * Math.sin(Math.PI * q), d = (q: number): number => m + e * (D / 2 + o) * q;
      for (const [q0, q1] of [[0, 0.5], [0.5, 1]] as const) {
        const Q: [P3, P3, P3, P3] = [f.p(a, y(q1), d(q1)), f.p(b, y(q1), d(q1)), f.p(b, y(q0), d(q0)), f.p(a, y(q0), d(q0))];
        k.quad('cloth', e > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], t);
      }
      k.quad('cloth', [f.p(a, H - 0.2, d(1) + e * 0.01), f.p(b, H - 0.2, d(1) + e * 0.01), f.p(b, H, d(1)), f.p(a, H, d(1))], scale(t, 0.95));
    }
    // Durchscheinende Unterseite im Lampenlicht
    if (i % 2 === 0) k.quad('cloth', [f.p(b, H + 0.02, o), f.p(a, H + 0.02, o), f.p(a, H + 0.7, m), f.p(b, H + 0.7, m)], scale(t, 0.9), [0, 0], { shadow: false });
  }
  const lampsAt = w > 3.2 ? [-h * 0.5, h * 0.5] : [0];
  for (const a of lampsAt) bulb(k, f.p(a, H - 0.25, -0.55), 0.6, 3.2, r() < 0.8 ? WARM : '#ffe9c8');
  // Tisch mit Tuch
  const T = 0.82;
  if (s.goods !== 'hemden') {
    k.box('cloth', f, -h + 0.08, h - 0.08, 0.02, T, -0.95, -0.12, s.goods === 'suppe' ? '#d8cbb0' : scale(c0, 0.9), 'b');
    k.box('planks', f, -h + 0.04, h - 0.04, T, T + 0.04, -1.0, -0.06, '#b89468', '');
  }
  const y = T + 0.04;
  if (s.goods === 'obst') {
    const fr: Tint[] = ['#e6b93a', '#d9772a', '#b8322a', '#6f9a3a', '#c94a7a', '#f0d25a', '#7a3d6a'], cols = Math.floor(w / 0.6);
    for (let row = 0; row < 2; row++) for (let i = 0; i < cols; i++) {
      const a = -h + 0.12 + (w - 0.24) * ((i + 0.5) / cols), d = -0.32 - row * 0.4, c = fr[Math.floor(r() * 7)]!;
      k.box('weave', f, a - 0.25, a + 0.25, y, y + 0.1 + row * 0.12, d - 0.18, d + 0.18, '#c9a468', 'u');
      for (let j = 0; j < 9; j++) ball(k, f.p(a + ((j % 3) - 1) * 0.14, y + 0.14 + row * 0.12 + (j === 4 ? 0.06 : 0), d + (Math.floor(j / 3) - 1) * 0.11), 0.075, scale(c, 0.82 + r() * 0.35), 'paint', 6);
    }
  } else if (s.goods === 'grill') {
    k.box('steel', f, -h + 0.25, h - 0.25, y, y + 0.16, -0.75, -0.3, '#2f2c29', 'u');
    k.quad('glow', [f.p(-h + 0.3, y + 0.165, -0.33), f.p(h - 0.3, y + 0.165, -0.33), f.p(h - 0.3, y + 0.165, -0.72), f.p(-h + 0.3, y + 0.165, -0.72)], [0.85, 0.2, 0.05], [0, 0], { shadow: false });
    for (let a = -h + 0.35; a < h - 0.3; a += 0.085) {
      k.tube('teak', [f.p(a, y + 0.2, -0.86), f.p(a, y + 0.21, -0.16)], 0.007, 3, '#d8b88a', { shadow: false });
      k.tube('paint', [f.p(a, y + 0.2, -0.72), f.p(a, y + 0.21, -0.36)], 0.028, 5, ['#8a4a22', '#a5602c', '#6a3418', '#c98a4a'][Math.floor(r() * 4)]!, { shadow: false });
    }
    k.lamp(f.p(0, y + 0.4, -0.5), '#ff7a2a', 0.8);
  } else if (s.goods === 'suppe') {
    for (const [a, q] of [[-h * 0.55, 0.24], [-h * 0.1, 0.2]] as const) {
      k.tube('galv', [f.p(a, y, -0.5), f.p(a, y + 0.34, -0.5)], q, 12, '#cfcabd');
      k.tube('paint', [f.p(a, y + 0.32, -0.5), f.p(a, y + 0.345, -0.5)], q * 0.93, 12, '#b5642a');
    }
    for (let i = 0; i < 8; i++) jar(k, f.p(h * 0.2 + (i % 4) * 0.2, y + Math.floor(i / 4) * 0.02, -0.3 - Math.floor(i / 4) * 0.28), 0.09, 0.085, ['#f0e8d6', '#2f6fae'][i % 2]!);
  } else if (s.goods === 'saft') {
    for (let i = 0; i < Math.floor(w / 0.24); i++) jar(k, f.p(-h + 0.25 + i * 0.24, y, -0.32), 0.3, 0.075, ['#e6942a', '#c94a5a', '#7fae3a', '#f0d25a', '#8a3a7a'][i % 5]!);
    for (let i = 0; i < 6; i++) ball(k, f.p(-h + 0.4 + i * (w - 0.8) / 5, y + 0.13, -0.72), 0.13, scale('#7f9a3f', 0.8 + r() * 0.4), 'paint', 7, 1.1);
  } else if (s.goods === 'lampen') {
    const lc: Tint[] = ['#ff8a4a', '#ffc65a', '#ff5a6a', '#7ad0c0', '#c98aff'];
    for (let i = 0; i < Math.floor(w / 0.62); i++) lampion(k, f.p(-h + 0.4 + i * 0.62, 1.62 + (i % 2) * 0.28, -0.35), 0.17, lc[i % 5]!, 0.5);
    for (let i = 0; i < 5; i++) k.box('weave', f, -h + 0.3 + i * 0.5, -h + 0.62 + i * 0.5, y, y + 0.2 + r() * 0.2, -0.7, -0.35, '#c9a468', 'u');
  } else {
    // Kleiderstangen: Rückwand und Seiten voller Hemden
    const p = s.place ?? 'phangan', names = ['hemd1', 'hemd2', 'hemd3'];
    const shirt = (g: Frame, a: number, yy: number, d: number, i: number): void => {
      const druck = i % 2 === 0 && p === 'phangan', c: Tint = druck ? (['#2f7f86', '#b8324f', '#e8e2d0'] as const)[(i / 2) % 3]! : WARES[Math.floor(r() * 8)]!;
      if (druck) placeQuad(k, p, names[(i / 2) % 3]!, [g.p(a, yy - 0.62, d), g.p(a + 0.46, yy - 0.62, d), g.p(a + 0.46, yy, d), g.p(a, yy, d)]);
      else k.quad('cloth', [g.p(a, yy - 0.62, d), g.p(a + 0.46, yy - 0.62, d), g.p(a + 0.46, yy, d), g.p(a, yy, d)], c);
      for (const e of [0, 1]) k.quad('cloth', [g.p(a - 0.13 + e * 0.46, yy - 0.26, d), g.p(a + 0.13 + e * 0.46, yy - 0.26, d), g.p(a + e * 0.46 + 0.05 - e * 0.1, yy, d), g.p(a - 0.05 + e * 0.46, yy - 0.02, d)], c);
    };
    for (const yy of [2.05, 1.3]) for (let i = 0; i < Math.floor((w - 0.3) / 0.56); i++) shirt(f, -h + 0.22 + i * 0.56, yy, -D + 0.1, i + (yy > 2 ? 0 : 1));
    for (let i = 0; i < Math.floor((w - 0.4) / 0.13); i++) {
      const a = -h + 0.25 + i * 0.13;
      k.quad('cloth', [f.p(a, 0.65, -0.55), f.p(a + 0.03, 0.65, -0.15), f.p(a + 0.03, 1.3, -0.2), f.p(a, 1.3, -0.5)], WARES[Math.floor(r() * 8)]!);
    }
    k.tube('galv', [f.p(-h + 0.1, 1.34, -0.35), f.p(h - 0.1, 1.34, -0.35)], 0.016, 5, '#c9c4b6');
  }
  if (s.sign) placeSign(k, s.place ?? 'phangan', f, 0, H + 0.04, Math.min(w * 0.62, 1.9), s.sign, { d: o + 0.03, thick: 0.05 });
  // Kühlbox und Hocker dahinter
  const q = f.p(h - 0.5, 0, -D + 0.45);
  k.block('paint', q[0], f.o[1], q[2], 0.7, 0.42, 0.42, '#c8382e', r() * 20);
  k.block('paint', q[0], f.o[1] + 0.42, q[2], 0.73, 0.07, 0.45, '#f0ece0', r() * 5, '');
  stool(k, ...f.p(-h + 0.6, 0, -D + 0.5), '#2f6fae', 20);
}

/** Garküche auf Rädern mit Schirm. */
export const foodCart: typeof foodCartBau = (...a) => a[0].requisit(() => foodCartBau(...a));
function foodCartBau(k: Kit, f: Frame, tint: Tint, seed: number, umbrella: readonly [Tint, Tint]): void {
  const r = rng(seed * 29 + 1);
  k.box('galv', f, -0.8, 0.8, 0.45, 0.95, -0.7, 0, tint, '');
  k.box('galv', f, -0.86, 0.86, 0.95, 0.99, -0.76, 0.06, '#d8d4c8', '');
  for (const a of [-0.55, 0.55]) for (const d of [-0.04, -0.66]) k.tube('dark', [f.p(a, 0.24, d - 0.03), f.p(a, 0.24, d + 0.03)], 0.24, 12, '#26231f');
  for (const a of [-0.8, 0.12]) for (const d of [-0.7, -0.05]) k.tube('galv', [f.p(a, 0.99, d), f.p(a, 1.5, d)], 0.012, 4, '#c9c4b6');
  k.box('galv', f, -0.82, 0.14, 1.5, 1.53, -0.72, -0.03, '#d8d4c8', '');
  for (let i = 0; i < 8; i++) ball(k, f.p(-0.68 + (i % 4) * 0.22, 1.07, -0.5 + Math.floor(i / 4) * 0.24), 0.075, ['#d9772a', '#e6b93a', '#b8322a'][i % 3]!, 'paint', 6);
  k.tube('galv', [f.p(0.48, 0.99, -0.35), f.p(0.48, 1.1, -0.35)], [0.2, 0.3], 12, '#3a3733');
  const top = f.p(0.1, 2.45, -0.35), n = 8, R = 1.25;
  k.tube('galv', [f.p(0.1, 0.95, -0.35), top], 0.02, 5, '#b7b0a2');
  for (let i = 0; i < n; i++) {
    const P = (c: number): P3 => [top[0] + Math.cos(c) * R, top[1] - 0.42, top[2] + Math.sin(c) * R], a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, t = umbrella[i % 2]!;
    k.poly('cloth', [P(b), P(a), top], [[0, 0], [0.8, 0], [0.4, 1]], t);
    k.poly('cloth', [P(a), P(b), top].map((p): P3 => [p[0], p[1] - 0.015, p[2]]), [[0, 0], [0.8, 0], [0.4, 1]], scale(t, 0.7), { shadow: false });
  }
  bulb(k, f.p(0.1 + r() * 0.1, 1.85, -0.3), 0.2, 2.4);
}

/** Fähre: Rumpf, zwei Decks, Brücke, Schornstein. Bug zeigt nach n, Ursprung = Mitte an der Wasserlinie. */
export function ferry(k: Kit, f: Frame, s: { len?: number; place?: Place; hull?: Tint } = {}): void {
  const L = s.len ?? 34, W = L * 0.115, T = s.hull ?? '#24507a', n = 14, P = s.place ?? 'phangan';
  const half = (t: number): number => W * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.55) / 0.45), 2.2)), 0.7) * (t < 0.06 ? 0.86 : 1) + 0.05;
  const top = (t: number): number => L * 0.055 + L * 0.045 * Math.pow(Math.max(0, (t - 0.5) / 0.5), 2);
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, da = (a - 0.5) * L, db = (b - 0.5) * L;
    for (const e of [-1, 1]) {
      const V = (t: number, y: number, k2: number, d: number): P3 => f.p(e * half(t) * k2, y, d);
      const rows: readonly (readonly [number, number, Tint])[] = [[-0.6, 0.72, '#8a2f26'], [0.25, 0.86, T], [0.999, 1, '#f0ece0']];
      let y0 = -0.8, k0 = 0.66;
      for (const [q, w, t] of rows) {
        const ya = q < 0.99 ? q : top(a), yb = q < 0.99 ? q : top(b);
        const y0a = y0, y0b = y0;
        const Q: [P3, P3, P3, P3] = [V(a, y0a, k0, da), V(b, y0b, k0, db), V(b, yb, w, db), V(a, ya, w, da)];
        k.quad('steel', e > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], t === '#f0ece0' ? T : t);
        y0 = q;
        k0 = w;
      }
      const Q2: [P3, P3, P3, P3] = [V(a, top(a) - 0.35, 1.005, da), V(b, top(b) - 0.35, 1.005, db), V(b, top(b) + 0.02, 1.005, db), V(a, top(a) + 0.02, 1.005, da)];
      k.quad('steel', e > 0 ? Q2 : [Q2[1], Q2[0], Q2[3], Q2[2]], '#f0ece0');
    }
    k.quad('steel', [f.p(-half(a), top(a), da), f.p(-half(b), top(b), db), f.p(half(b), top(b), db), f.p(half(a), top(a), da)].reverse() as unknown as [P3, P3, P3, P3], '#9aa09a');
  }
  k.quad('steel', [f.p(half(0) * 0.7, -0.8, -L / 2), f.p(-half(0) * 0.7, -0.8, -L / 2), f.p(-half(0), top(0), -L / 2), f.p(half(0), top(0), -L / 2)], T);
  // Decks mit Fensterband
  const uv = placeUv(P, 'kabine'), H = L * 0.075;
  const deck = (d0: number, d1: number, w: number, y: number): void => {
    const c = (d0 + d1) / 2, l = (d1 - d0) / 2;
    for (const g of [f.right(w, y, c), f.left(-w, y, c)]) placeQuad(k, P, 'kabine', [g.p(-l, 0, 0), g.p(l, 0, 0), g.p(l, H, 0), g.p(-l, H, 0)], { uv: [uv[0], uv[1], uv[2], uv[3]] });
    k.quad('steel', [f.p(-w, y, d1), f.p(w, y, d1), f.p(w, y + H, d1), f.p(-w, y + H, d1)], '#e9e6dc');
    k.quad('steel', [f.p(w, y, d0), f.p(-w, y, d0), f.p(-w, y + H, d0), f.p(w, y + H, d0)], '#e9e6dc');
    k.quad('steel', [f.p(-w - 0.4, y + H, d1 + 0.6), f.p(w + 0.4, y + H, d1 + 0.6), f.p(w + 0.4, y + H, d0 - 0.6), f.p(-w - 0.4, y + H, d0 - 0.6)], '#d8d6cc');
    k.box('steel', f, -w - 0.4, w + 0.4, y + H - 0.12, y + H, d0 - 0.6, d1 + 0.6, '#f0ece0', 't');
  };
  const y1 = top(0.3);
  deck(-L * 0.42, L * 0.2, W * 0.82, y1);
  deck(-L * 0.36, L * 0.12, W * 0.74, y1 + H);
  deck(L * 0.0, L * 0.1, W * 0.5, y1 + H * 2);
  k.quad('glass', [f.p(-W * 0.44, y1 + H * 2.4, L * 0.101), f.p(W * 0.44, y1 + H * 2.4, L * 0.101), f.p(W * 0.44, y1 + H * 2.85, L * 0.101), f.p(-W * 0.44, y1 + H * 2.85, L * 0.101)], '#8f8a80');
  k.tube('steel', [f.p(0, y1 + H * 2, -L * 0.2), f.p(0, y1 + H * 3.1, -L * 0.21)], L * 0.032, 12, '#c9402f');
  k.tube('steel', [f.p(0, y1 + H * 3, L * 0.05), f.p(0, y1 + H * 4.4, L * 0.05)], 0.08, 6, '#e9e6dc');
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) tyre(k, f.p(e * (half(0.1 + i * 0.1) + 0.12), 0.9, (-0.4 + i * 0.1) * L), f.u, 0.42);
}

// --- Kleine Bauten --------------------------------------------------------------------------------------------------------------------

/** Ruhehütte: Podest auf vier Pfosten unter einem Grasdach. */
export function bale(k: Kit, f: Frame, w = 2.6, d = 2.2, cushion: Tint = '#c9502f'): void {
  const h = w / 2;
  k.box('lavaStone', f, -h - 0.1, h + 0.1, -0.1, 0.18, -d - 0.1, 0.1, '#ffffff');
  k.box('teak', f, -h, h, 0.55, 0.66, -d, 0, '#b58a5e', '');
  for (const a of [-h + 0.1, h - 0.1]) for (const q of [-0.1, -d + 0.1]) k.tube('bambooPole', [f.p(a, 0.1, q), f.p(a, 2.5, q)], 0.055, 7, '#cfae6e');
  k.box('cloth', f, -h + 0.1, h - 0.1, 0.66, 0.75, -d + 0.1, -0.1, '#e9dfc8');
  for (const [a, t] of [[-0.6, cushion], [0.1, '#2f7f8a'], [0.7, cushion]] as const) k.box('cloth', f, a - 0.22, a + 0.22, 0.75, 1.08, -d + 0.14, -d + 0.3, t, '');
  thatchHip(k, f, -h, h, -d, 0, 2.45, 1.35, 0.6);
  abendlaterne(k, f.p(0, 2.2, -d / 2), 60);
}

/** Einfaches Walmdach aus Gras mit dicker Traufe. */
export function thatchHip(k: Kit, f: Frame, a0: number, a1: number, d0: number, d1: number, y: number, rise: number, over: number, tint: Tint = '#927b58'): void {
  const A0 = a0 - over, A1 = a1 + over, D0 = d0 - over, D1 = d1 + over, m = (d0 + d1) / 2, c = (a0 + a1) / 2, hw = (A1 - A0) * 0.16, R = y + rise;
  const face = (p: readonly P3[], t: Tint): void => {
    const q = p.map((v) => f.p(...v)), l = Math.hypot(q[1]![0] - q[0]![0], q[1]![2] - q[0]![2]), s = Math.hypot(rise, (D1 - D0) / 2);
    const uv: [number, number][] = p.length === 3 ? [[0, 0], [l, 0], [l / 2, s]] : [[0, 0], [l, 0], [l * 0.66, s], [l * 0.34, s]];
    k.poly('thatch', q, uv, t);
    k.poly('thatch', [...q].reverse().map((v): P3 => [v[0], v[1] - 0.2, v[2]]), [...uv].reverse(), scale(t, 0.5), { shadow: false });
  };
  face([[A0, y, D1], [A1, y, D1], [c + hw, R, m], [c - hw, R, m]], tint);
  face([[A1, y, D0], [A0, y, D0], [c - hw, R, m], [c + hw, R, m]], scale(tint, 0.95));
  face([[A1, y, D1], [A1, y, D0], [c + hw, R, m]], scale(tint, 1.04));
  face([[A0, y, D0], [A0, y, D1], [c - hw, R, m]], scale(tint, 0.92));
  k.box('thatch', f, A0, A1, y - 0.2, y, D0, D1, scale(tint, 0.72), 'tu');
  k.tube('thatch', [f.p(c - hw - 0.12, R + 0.02, m), f.p(c + hw + 0.12, R + 0.02, m)], 0.14, 7, scale(tint, 0.8));
}

/** Bambusbogen über einem Weg: Fußpunkte a und b, lichte Höhe h, Schild in der Mitte beidseitig. */
export function bambooArch(k: Kit, place: Place, a: readonly [number, number], b: readonly [number, number], y: number, h: number, sign: string, signW: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P3 = [-(b[1] - a[1]) / len, 0, (b[0] - a[0]) / len], f = new Frame([(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], n), L = len / 2;
  for (const e of [-1, 1]) {
    for (const [o, d] of [[0, 0.16], [0, -0.16], [0.42, 0]] as const) k.tube('bambooPole', [f.p(e * (L + o), 0, d), f.p(e * (L + o * 0.5 - 0.1), h * 0.6, d * 0.8), f.p(e * (L - 0.35), h + 0.7, d * 0.5)], 0.07, 7, '#cfae6e');
    for (const q of [0.7, 1.9, 3.1, 4.3]) k.tube('cloth', [f.p(e * (L - 0.02), q, 0), f.p(e * (L - 0.02), q + 0.16, 0)], 0.3, 9, '#6a5238', { cap: false });
    k.block('lavaStone', ...f.p(e * (L + 0.12), 0, 0), 0.9, 0.4, 0.7, '#ffffff');
  }
  const N = 14, arc = (t: number, o: number): P3 => f.p((t - 0.5) * 2 * (L - 0.3), h + 0.05 + o + Math.sin(Math.PI * t) * 0.9, 0);
  for (const o of [0, 0.75]) k.tube('bambooPole', Array.from({ length: N + 1 }, (_, i) => arc(i / N, o)), 0.06, 7, '#d8b878', { cap: false });
  for (let i = 0; i < N; i++) k.tube('bambooPole', [arc(i / N, i % 2 ? 0.75 : 0), arc((i + 1) / N, i % 2 ? 0 : 0.75)], 0.032, 5, '#c4a468', { cap: false });
  const sh = signW / placeAspect(place, sign), y0 = h + 0.75 - sh * 0.1;
  k.box('teak', f, -signW / 2 - 0.06, signW / 2 + 0.06, y0 - 0.06, y0 + sh + 0.06, -0.08, 0.08, '#8f6c48', '');
  for (const g of [f, new Frame(f.o, [-n[0], 0, -n[2]])]) placeQuad(k, place, sign, [g.p(-signW / 2, y0, 0.085), g.p(signW / 2, y0, 0.085), g.p(signW / 2, y0 + sh, 0.085), g.p(-signW / 2, y0 + sh, 0.085)]);
}

/** Bemalter Fries: ein Bild in Bahnen nebeneinander, Ausschnitt v0..v1 der Bildhöhe. */
export function frieze(k: Kit, place: Place, f: Frame, a0: number, a1: number, y0: number, y1: number, name: string, v0 = 0.25, v1 = 0.75, tint: Tint = '#ffffff'): void {
  const uv = placeUv(place, name), asp = placeAspect(place, name) / (v1 - v0), n = Math.max(1, Math.round((a1 - a0) / ((y1 - y0) * asp))), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const [u0, u1] = i % 2 ? [uv[2], uv[0]] : [uv[0], uv[2]], a = a0 + i * w;
    placeQuad(k, place, name, [f.p(a, y0, 0.014), f.p(a + w, y0, 0.014), f.p(a + w, y1, 0.014), f.p(a, y1, 0.014)], { cut: true, tint, uv: [u0, uv[1] + (uv[3] - uv[1]) * v0, u1, uv[1] + (uv[3] - uv[1]) * v1] });
  }
}

/** Topfpflanze: Tontopf, darüber eine Blattkarte je nach Aufrufer. */
export function pot(k: Kit, x: number, y: number, z: number, r: number, tint: Tint = '#a5603c'): void {
  k.tube('paint', [[x, y, z], [x, y + r * 1.5, z], [x, y + r * 1.75, z]], [r * 0.72, r, r * 1.08], 10, tint, { cap: false });
  k.quad('dirt', [[x - r * 0.7, y + r * 1.6, z + r * 0.7], [x + r * 0.7, y + r * 1.6, z + r * 0.7], [x + r * 0.7, y + r * 1.6, z - r * 0.7], [x - r * 0.7, y + r * 1.6, z - r * 0.7]], '#8a7050', [0, 0], { shadow: false });
}

// --- Landschaft und Hafen --------------------------------------------------------------------------------------------------

/** Einzelner Berg mit Rinnen. steil > 1: Vulkankegel mit auslaufendem Fuß, steil < 1: runde Kuppe oder Felsinsel. */
export function berg(k: Kit, cx: number, cz: number, R: number, H: number, seed: number, steil = 1.55, y0 = -2, tint: Tint = '#ffffff', fein = 1): void {
  const n = Math.round(168 * fein), rows = Math.round(22 * Math.sqrt(fein)), r = rng(seed), ph = Array.from({ length: 5 }, () => r() * 6.283);
  const rippe = (a: number, t: number): number => {
    const w = a + 0.09 * Math.sin(t * 7 + ph[1]! + a * 3), e = 1 - Math.abs(Math.sin(w * 6.5 + ph[0]!)), f = 1 - Math.abs(Math.sin(w * 15 + ph[2]! + t * 2));
    return 0.62 * e + 0.38 * f;
  };
  const P = (i: number, j: number): P3 => {
    const a = -(i / n) * 6.2832, t = j / rows, g = Math.sin(a * 9 + ph[0]!) * 0.5 + Math.sin(a * 17 + ph[1]!) * 0.3 + Math.sin(a * 31 + ph[2]!) * 0.2;
    // Regen hat Rippen und tiefe Rinnen in die Flanken geschnitten, unten breit, zum Gipfel hin schmal
    const q = R * (1 + 0.15 * (rippe(a, t) - 0.55) * Math.min(1, (1 - t) * 2.4) * Math.min(1, 0.35 + t * 3)) * (0.055 + 0.945 * Math.pow(1 - t, steil)) * (1 + 0.07 * g * (1 - t * 0.6)) * (1 + 0.08 * Math.sin(a * 2 + ph[3]!));
    if (steil < 1) {
      // Inselberge: Gipfel aus der Mitte gerückt, zwei Schultern und eine unruhige Baumkrone statt einer glatten Kuppel
      const s = 1 + 0.3 * t * (1 - t) * 4 * (0.6 * Math.sin(a * 2 + ph[0]! + t * 2.6) + 0.4 * Math.sin(a * 5 + ph[2]! - t * 4)), v = 0.34 * R * t ** 1.4, w = 0.12 * R * Math.sin(t * 4.2 + ph[1]!) * t;
      const e = ((i % n) + n) % n, krone = 0.045 * H * Math.min(1, t * 6) * (Math.sin(e * 2.4 + j * 1.7) * 0.6 + Math.sin(e * 1.13 - j * 2.9 + ph[3]!) * 0.7);
      return [cx + Math.cos(a) * q * s + Math.cos(ph[3]!) * v - Math.sin(ph[3]!) * w, H * t * (1 + 0.1 * Math.sin(a * 3 + ph[4]!) * (1 - t)) + (j === rows ? -0.03 * H : krone) + y0, cz + Math.sin(a) * q * s + Math.sin(ph[3]!) * v + Math.cos(ph[3]!) * w];
    }
    return [cx + Math.cos(a) * q, H * t - (j === rows ? H * (0.025 + 0.025 * Math.sin(a + ph[4]!)) : 0) + y0, cz + Math.sin(a) * q];
  };
  const N = (i: number, j: number): P3 => {
    const a = P(i + 1, j), b = P(i - 1, j), c = P(i, Math.min(rows, j + 1)), d = P(i, Math.max(0, j - 1)), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]] as const, v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]] as const;
    const m: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1;
    return [m[0] / l, m[1] / l, m[2] / l];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) k.poly('hillGreen', [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [[0, 0], [1, 0], [1, 1], [0, 1]], tint, { tints: ([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([p, q]) => { const t = q / rows, e = rippe(-(p / n) * 6.2832, t); return scale(steil > 1 && t > 0.7 + 0.12 * e ? '#b9a894' : tint, 0.5 + 0.85 * e); }), normals: [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)] });
}

/** Langes Holzboot mit geradem Dollbord, hohem Bug (Richtung n), Motor mit langer Welle. Dollbord liegt 0,62 m über dem Rahmen. */
export function longtail(k: Kit, f: Frame, s: { len?: number; tint?: Tint; band?: Tint; canopy?: Tint | null; motor?: boolean } = {}): void {
  const L = s.len ?? 11, n = 18, T = s.tint ?? '#9a6a42', C = s.band ?? '#c8382e';
  const sec = (i: number): { d: number; w: number; top: number; bot: number } => {
    const t = i / n, bow = Math.pow(Math.max(0, t - 0.86) / 0.14, 1.7), q = Math.pow(Math.max(0, t - 0.5) / 0.5, 2.6), st = Math.pow(Math.max(0, 0.12 - t) / 0.12, 2);
    return { d: (t - 0.5) * L, w: 0.92 * Math.pow(Math.max(0, 1 - q), 0.75) * (1 - st * 0.3) + 0.03, top: 0.62 + bow * 1.75, bot: -0.12 + bow * 1.5 + q * 0.25 };
  };
  for (let i = 0; i < n; i++) {
    const a = sec(i), b = sec(i + 1);
    for (const e of [-1, 1]) {
      const ring = (c: ReturnType<typeof sec>): P3[] => [f.p(0, c.bot, c.d), f.p(e * c.w * 0.66, c.bot + (c.top - c.bot) * 0.28, c.d), f.p(e * c.w * 0.93, c.bot + (c.top - c.bot) * 0.72, c.d), f.p(e * c.w, c.top, c.d)];
      const p = ring(a), q = ring(b);
      for (let j = 0; j < 3; j++) {
        const Q: [P3, P3, P3, P3] = e > 0 ? [p[j]!, p[j + 1]!, q[j + 1]!, q[j]!] : [q[j]!, q[j + 1]!, p[j + 1]!, p[j]!];
        k.quad('planks', Q, j === 2 ? C : T);
        k.quad('planks', [Q[3], Q[2], Q[1], Q[0]], scale(T, 0.7), [0, 0], { shadow: false });
      }
      k.tube('teak', [f.p(e * a.w, a.top - 0.02, a.d), f.p(e * b.w, b.top - 0.02, b.d)], 0.034, 5, '#e2d4b4', { cap: false });
    }
  }
  k.quad('planks', [f.p(sec(0).w, -0.1, -L / 2), f.p(-sec(0).w, -0.1, -L / 2), f.p(-sec(0).w, 0.62, -L / 2), f.p(sec(0).w, 0.62, -L / 2)], T);
  k.quad('planks', [f.p(-0.6, 0.12, L * 0.3), f.p(0.6, 0.12, L * 0.3), f.p(0.6, 0.12, -L * 0.46), f.p(-0.6, 0.12, -L * 0.46)], '#b39468');
  for (let d = -0.36; d < 0.3; d += 0.11) k.box('teak', f, -0.84, 0.84, 0.36, 0.41, d * L - 0.12, d * L + 0.12, '#b08a60', '');
  if (s.canopy) {
    for (const d of [-0.3, -0.05, 0.18]) for (const e of [-1, 1]) k.tube('steel', [f.p(e * 0.82, 0.55, d * L), f.p(e * 0.82, 1.95, d * L)], 0.02, 5, '#8f8a7e');
    for (let i = 0; i < 6; i++) {
      const g = (j: number): readonly [number, number] => [-1.02 + (2.04 * j) / 6, 1.95 + 0.24 * Math.sin((Math.PI * j) / 6)], [u, y] = g(i), [v, z] = g(i + 1);
      k.quad('cloth', [f.p(u, y, 0.22 * L), f.p(v, z, 0.22 * L), f.p(v, z, -0.34 * L), f.p(u, y, -0.34 * L)], s.canopy);
    }
  }
  if (s.motor !== false) {
    k.box('steel', f, -0.22, 0.22, 0.62, 0.98, -L * 0.47, -L * 0.42, '#3f6f8a', 'b');
    k.tube('galv', [f.p(0, 0.8, -L * 0.47), f.p(0, 0.25, -L * 0.47 - 2.6)], 0.025, 5, '#b7b0a2');
    k.tube('steel', [f.p(0, 0.86, -L * 0.42), f.p(0.1, 1.0, -L * 0.42 + 0.9)], 0.018, 5, '#2b2a28');
  }
  const b = sec(n);
  for (const [i, t] of (['#d8362f', '#e2b33a', '#e06aa4', '#3f8f5a'] as const).entries()) k.tube('cloth', [f.p(0, b.top - 0.1 - i * 0.07, b.d + 0.03), f.p(0.07, b.top - 0.5 - i * 0.09, b.d - 0.03), f.p(0.02 + i * 0.035, b.top - 0.95 - i * 0.08, b.d - 0.12)], [0.07, 0.05, 0.02], 5, t);
}

/** Unterbau eines Holzstegs: Randbalken, Unterseite, Pfähle bis y1. Das Deck selbst kommt aus dem Level. */
export function pilings(k: Kit, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, seed = 1): void {
  const r = rng(seed * 41 + 5), f = new Frame([x0, y0, z1], [0, 0, 1]), W = x1 - x0, D = z1 - z0;
  k.quad('teak', [[x0, y0 - 0.12, z0], [x1, y0 - 0.12, z0], [x1, y0 - 0.12, z1], [x0, y0 - 0.12, z1]], '#6b5640', [x0, z0]);
  for (const [a0, a1, d0, d1] of [[0, W, -0.16, 0.02], [0, W, -D - 0.02, -D + 0.16], [-0.02, 0.16, -D, 0], [W - 0.16, W + 0.02, -D, 0]] as const) k.box('teak', f, a0, a1, -0.36, -0.012, d0, d1, '#8d7354', '');
  const nx = Math.max(1, Math.round(W / 3.4)), nz = Math.max(1, Math.round(D / 3.4));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const edge = i === 0 || j === 0 || i === nx || j === nz;
    if (!edge && (i + j) % 2) continue;
    const x = x0 + 0.3 + ((W - 0.6) * i) / nx, z = z0 + 0.3 + ((D - 0.6) * j) / nz, q = 0.13 + r() * 0.04, dx = (r() - 0.5) * 0.12;
    k.tube('palmTrunk', [[x + dx, y1, z], [x, y0 - 0.12, z]], q, 8, scale('#8b7a66', 0.85 + r() * 0.3));
    if (!edge) continue;
    // Bewuchs bis zur Fluthöhe: unten Algen, darüber ein heller Kranz aus Seepocken, der dünn ausläuft. Jeder Pfahl verschieden hoch
    const an = (t: number): P3 => [x + dx * (1 - t), y1 + (y0 - 0.12 - y1) * t, z], a = 0.2 + r() * 0.08, b = a + 0.07 + r() * 0.1;
    k.tube('mossWall', [an(0), an(a * 0.6), an(a)], [q * 1.2, q * 1.16, q * 1.06], 8, '#7d8a5c', { cap: false });
    k.tube('mossWall', [an(a - 0.03), an((a + b) / 2), an(b)], [q * 1.1, q * 1.08, q * 1.004], 8, '#e6dcc4', { cap: false });
  }
  for (let d = 3.4; d < D; d += 3.4) k.box('teak', f, 0.1, W - 0.1, -0.34, -0.12, -d - 0.08, -d + 0.08, '#7d6850', 'b');
}

/** Gabelstapler, Gabel Richtung n. */
export function forklift(k: Kit, f: Frame, tint: Tint = '#e0a020'): void {
  for (const [a, d, q] of [[-0.48, 0.42, 0.3], [0.48, 0.42, 0.3], [-0.45, -0.72, 0.24], [0.45, -0.72, 0.24]] as const) k.tube('dark', [f.p(a - 0.1, q, d), f.p(a + 0.1, q, d)], q, 12, '#201f1e');
  k.box('steel', f, -0.5, 0.5, 0.3, 0.72, -1.05, 0.5, tint, '');
  k.box('steel', f, -0.48, 0.48, 0.72, 1.08, -1.1, -0.35, tint, 'b');
  k.box('cloth', f, -0.26, 0.26, 0.72, 0.86, -0.32, 0.12, '#26231f', '');
  k.box('cloth', f, -0.26, 0.26, 0.86, 1.36, -0.4, -0.28, '#26231f', '');
  for (const a of [-0.46, 0.46]) k.tube('steel', [f.p(a, 1.05, -0.9), f.p(a, 2.1, -0.7), f.p(a, 2.1, 0.3), f.p(a, 0.72, 0.5)], 0.03, 6, '#2b2a28');
  k.box('steel', f, -0.5, 0.5, 2.08, 2.13, -0.74, 0.34, '#2b2a28', '');
  for (const a of [-0.32, 0.32]) k.box('steel', f, a - 0.05, a + 0.05, 0.1, 2.3, 0.6, 0.7, '#3a3936', '');
  for (const y of [0.35, 1.2, 2.2]) k.box('steel', f, -0.32, 0.32, y, y + 0.08, 0.62, 0.68, '#3a3936', '');
  for (const a of [-0.26, 0.26]) k.box('steel', f, a - 0.06, a + 0.06, 0.12, 0.17, 0.7, 1.7, '#4a4844', '');
  k.tube('steel', [f.p(0, 0.72, 0.36), f.p(0, 1.05, 0.22)], 0.02, 5, '#2b2a28');
}

/** Offene Halle auf Stahlstützen: Satteldach längs zu a, Maße w × d, Traufe h. */
export function openShed(k: Kit, f: Frame, w: number, d: number, h: number, mat: RoofMat, tint: Tint, post: Tint = '#7d8f8a'): void {
  const n = Math.max(1, Math.round(w / 4));
  for (let i = 0; i <= n; i++) for (const e of [-1, 1]) {
    const a = -w / 2 + (w * i) / n, q = f.p(a, 0, (e * d) / 2);
    k.tube('steel', [q, [q[0], q[1] + h, q[2]]], 0.06, 8, post);
    k.tube('steel', [f.p(a, h - 0.6, (e * d) / 2), f.p(a, h + 0.12, (e * d) / 2 - e * 0.9)], 0.03, 5, post);
    if (e > 0) k.tube('steel', [f.p(a, h, -d / 2), f.p(a, h, d / 2)], 0.045, 6, post);
  }
  const g = new Frame(f.p(0, 0, 0), f.n), b = new Frame(f.p(0, 0, 0), [-f.n[0], 0, -f.n[2]]);
  for (const q of [g, b]) leanTo(k, q, -w / 2 - 0.4, w / 2 + 0.4, 0, d / 2 + 0.6, h + d * 0.16, h - 0.1, mat, tint);
}
