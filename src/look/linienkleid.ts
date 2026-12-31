/**
 * src/look/linienkleid.ts: Aussehen der Verbindungsstücke (RailDef.kleid, levels/weit/linien.ts). Jedes Stück ist ein Gegenstand des
 * Ortes und trägt die Fahrlinie auf seinem Scheitel. Nichts davon hat Kollision, alles bleibt unter der Linie oder dicht daneben.
 */
import type { BuiltLevel, RailDef } from '../levels/types';
import type { Kit, P3, Tint } from './kit';
import type { LookId } from './surfaces';
import { cutPath } from './rails';

interface Stelle { readonly p: P3; readonly t: P3; readonly q: P3; readonly s: number; readonly boden: number }

/** Oberste ebene Fläche unter der Linie. Eine Brücke darüber zählt nicht. */
function bodenUnter(built: BuiltLevel, [x, y, z]: P3): number {
  let top = 0;
  for (const p of built.def.primitives) {
    if (p.kind !== 'box' && p.kind !== 'building') continue;
    const r = p.rect, h = (p.y0 ?? 0) + p.height;
    if (h <= y + 0.02 && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) top = Math.max(top, h);
  }
  return top;
}

/** Alle `schritt` Meter eine Stelle: Punkt, Fahrtrichtung, Querrichtung, Bodenhöhe. */
function stellen(built: BuiltLevel, r: RailDef, schritt: number): Stelle[] {
  const pts = r.points.map((p): P3 => [p.x, p.y, p.z]), lang = pts.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1], p[2] - pts[i - 1]![2]) : 0), 0);
  const n = Math.max(2, Math.round(lang / schritt)), an = (s: number): P3 => { const c = cutPath(pts, Math.max(0, Math.min(lang - 0.01, s)), lang); return c[0] ?? pts[pts.length - 1]!; };
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (lang * i) / n, p = i === n ? pts[pts.length - 1]! : an(s), a = an(s - 0.3), b = s + 0.3 >= lang ? pts[pts.length - 1]! : an(s + 0.3), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, t: P3 = [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l];
    return { p, t, q: [t[2], 0, -t[0]], s, boden: bodenUnter(built, p) };
  });
}

/** Zieht ein Profil [quer, Höhe über Boden als Anteil 0..1 oder absolut unter der Linie] die Strecke entlang. */
function zug(k: Kit, mat: LookId, st: readonly Stelle[], profil: readonly (readonly [quer: number, unter: number | 'boden'])[], tint: Tint | ((i: number) => Tint)): void {
  const at = (s: Stelle, [q, u]: readonly [number, number | 'boden']): P3 => [s.p[0] + s.q[0] * q, u === 'boden' ? s.boden - 0.03 : s.p[1] - u, s.p[2] + s.q[2] * q];
  for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j + 1 < profil.length; j++) {
    const a = st[i]!, b = st[i + 1]!, f = typeof tint === 'function' ? tint(i) : tint, v = Math.abs(profil[j]![0]) + (profil[j]![1] === 'boden' ? 0 : 0.5);
    const A = at(a, profil[j]!), B = at(b, profil[j]!), C = at(b, profil[j + 1]!), D = at(a, profil[j + 1]!), h = Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]);
    k.poly(mat, [A, B, C, D], [[a.s, v], [b.s, v], [b.s, v + h], [a.s, v + h]], f);
  }
}

/** Uluwatu: niedrige Tempelmauer aus Kalkstein mit überstehendem Deckstein und Stufenpfeilern an den Enden. */
function mauer(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.8);
  zug(k, 'limestone', st, [[-0.17, 'boden'], [-0.15, 0.1]], '#c9bb9c');
  zug(k, 'limestone', st, [[0.15, 0.1], [0.17, 'boden']], '#c9bb9c');
  zug(k, 'limestone', st, [[-0.15, 0.1], [-0.22, 0.09], [-0.22, 0.025], [-0.05, 0.012], [0.05, 0.012], [0.22, 0.025], [0.22, 0.09], [0.15, 0.1]], (i) => (i < 2 || i > st.length - 4 ? '#d9683f' : '#e6dac0'));
  // Das letzte Stück Deckstein ist ziegelrot: Hier springt man ab. Rote Ziegelbänder, wie an den Tempeln der Insel.
  for (const s of [-1, 1]) zug(k, 'brick', st, s < 0 ? [[-0.185, 0.3], [-0.18, 0.2]] : [[0.18, 0.2], [0.185, 0.3]], '#c97a55');
  for (const e of [st[0]!, st[st.length - 1]!]) {
    const yaw = (Math.atan2(e.t[0], e.t[2]) * 180) / Math.PI, h = e.p[1] - e.boden;
    k.block('limestone', e.p[0], e.boden, e.p[2], 0.56, h * 0.42, 0.5, '#d2c5a8', yaw, '');
    k.block('brick', e.p[0], e.boden + h * 0.42, e.p[2], 0.46, h * 0.24, 0.4, '#c97a55', yaw, '');
  }
}

/** Ubud: halbierte Bambusrohre, in denen Wasser läuft, auf gekreuzten Stöcken. */
function rinne(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.7);
  // Die Fahrlinie ist der fahrerseitige Rand; das Rohr hängt darunter.
  const bogen = Array.from({ length: 7 }, (_, i): [number, number] => { const a = (i / 6) * Math.PI; return [-Math.cos(a) * 0.13, 0.02 + Math.sin(a) * 0.13]; });
  zug(k, 'bambooPole', st, bogen, '#d9bd6a');
  zug(k, 'bambooPole', st, [...bogen].reverse().map(([q, u]): [number, number] => [q * 0.8, u * 0.8 + 0.01]), '#a98a45');
  zug(k, 'glow', st, [[0.1, 0.055], [-0.1, 0.055]], (i) => (i % 3 === 0 ? [0.32, 0.62, 0.66] : [0.2, 0.46, 0.52]));
  st.forEach((s, i) => {
    if (i % 3 !== 1) return;
    // Wo die Rinne fast auf dem Boden liegt, braucht sie keine Stöcke
    if (s.p[1] - s.boden > 0.26)    for (const d of [-1, 1]) k.tube('bambooPole', [[s.p[0] + s.q[0] * 0.24 * d, s.boden, s.p[2] + s.q[2] * 0.24 * d], [s.p[0] - s.q[0] * 0.12 * d, s.p[1] - 0.06, s.p[2] - s.q[2] * 0.12 * d]], 0.028, 6, '#b99645');
    k.tube('bambooPole', cutPath(st.map((e): P3 => [e.p[0], e.p[1] - 0.075, e.p[2]]), s.s - 0.05, s.s + 0.05), 0.145, 10, '#8a6a30');
  });
}

const BRETT: readonly string[] = ['#f4efe2', '#f2a33c', '#2fa7a0', '#e8563f', '#f7d654', '#3f7fc4', '#ef8fb0'];
/** Canggu: Bambusgeländer, dahinter stecken Surfbretter im Sand. */
function bambus(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.62), oben = st.map((s): P3 => [s.p[0], s.p[1] - 0.045, s.p[2]]);
  k.tube('bambooPole', oben, 0.05, 8, '#c4a86c');
  k.tube('bambooPole', st.map((s): P3 => [s.p[0], Math.max(s.boden + 0.12, s.p[1] - 0.34), s.p[2]]), 0.032, 6, '#ad9158');
  st.forEach((s, i) => {
    const h = s.p[1] - 0.1 - s.boden;
    if (i % 4 === 0) { k.tube('bambooPole', [[s.p[0], s.boden, s.p[2]], [s.p[0], s.p[1] - 0.05, s.p[2]]], 0.045, 7, '#9f8348'); return; }
    if (h < 0.5 || h > 0.75) return; // unter niedrigen Stangen sähe ein Brett wie eine Scheibe aus
    // Brett: spitze Nase knapp unter der Stange, flach nach außen gelehnt.
    const f = BRETT[(i * 5 + r.id.length) % BRETT.length]!, g = BRETT[(i * 3 + 2) % BRETT.length]!;
    // Schlank bleiben: Unter einer niedrigen Stange würde ein breites Brett zur Scheibe
    const breit = Math.min(1, h / 0.68), umriss = [[0.09, 0], [0.13, 0.05], [0.165, 0.18], [0.185, 0.36], [0.18, 0.54], [0.155, 0.7], [0.115, 0.84], [0.06, 0.95], [0, 1]] as const;
    for (const seite of [-1, 1]) {
      const P = (a: number, y: number): P3 => [s.p[0] + s.t[0] * a + s.q[0] * seite * 0.045, s.boden + y * h, s.p[2] + s.t[2] * a + s.q[2] * seite * 0.045];
      const rand: P3[] = [...umriss.map(([a, y]) => P(a * breit, y)), ...[...umriss].reverse().slice(1).map(([a, y]) => P(-a * breit, y))], uv = rand.map((_, n): [number, number] => [n * 0.1, 0]);
      k.poly('paint', seite > 0 ? rand : [...rand].reverse(), uv, f);
      const Q = (a: number, y: number): P3 => { const p = P(a, y); return [p[0] + s.q[0] * seite * 0.004, p[1], p[2] + s.q[2] * seite * 0.004]; };
      const streif: P3[] = [Q(-0.03, 0.02), Q(0.03, 0.02), Q(0.025, 0.93), Q(-0.025, 0.93)];
      k.poly('paint', seite > 0 ? streif : [...streif].reverse(), [[0, 0], [0.1, 0], [0.1, 1], [0, 1]], g, { shadow: false });
    }
  });
}

const LATERNE: readonly (readonly [number, number, number])[] = [[1, 0.42, 0.16], [1, 0.72, 0.22], [0.95, 0.26, 0.3], [0.35, 0.85, 0.72]];
/** Koh Phangan: Tau zwischen Pollern, daran leuchtende Papierlaternen und Netzkugeln. */
function laternen(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.66);
  k.tube('cloth', st.map((s): P3 => [s.p[0], s.p[1] - 0.05, s.p[2]]), 0.055, 8, '#d8c39a');
  st.forEach((s, i) => {
    if (i % 5 === 0) {
      k.tube('teak', [[s.p[0], s.boden, s.p[2]], [s.p[0], s.p[1] - 0.06, s.p[2]]], [0.1, 0.08], 9, '#7a5534');
      k.tube('cloth', [[s.p[0], s.p[1] - 0.2, s.p[2]], [s.p[0], s.p[1] - 0.12, s.p[2]]], 0.105, 9, '#e4d3ae');
      return;
    }
    const f = LATERNE[(i * 3 + r.id.length) % LATERNE.length]!, y = s.p[1] - 0.25, h = 0.1;
    k.tube('glow', [[s.p[0], y - h, s.p[2]], [s.p[0], y - h * 0.55, s.p[2]], [s.p[0], y, s.p[2]], [s.p[0], y + h * 0.55, s.p[2]], [s.p[0], y + h, s.p[2]]], [0.045, 0.1, 0.12, 0.1, 0.045], 9, [f[0] * 0.8, f[1] * 0.8, f[2] * 0.8]);
    k.tube('teak', [[s.p[0], y + h, s.p[2]], [s.p[0], y + h + 0.03, s.p[2]]], 0.05, 7, '#3a281a');
    if (i % 5 === 2) k.halo([s.p[0], y, s.p[2]], 0.55, f, 0.22);
  });
}

/** Sri Thanu: angeschwemmte Stämme, halb im Sand, mit Aststümpfen. */
function treibholz(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.8), n = st.length - 1;
  const dick = st.map((_, i) => 0.13 + 0.035 * Math.sin(i * 1.9) + 0.03 * (1 - i / n) - (i === 0 || i === n ? 0.045 : 0));
  k.tube('bark', st.map((s, i): P3 => [s.p[0] + s.q[0] * 0.03 * Math.sin(i * 2.3), s.p[1] - dick[i]! + 0.002, s.p[2] + s.q[2] * 0.03 * Math.sin(i * 2.3)]), dick, 11, '#d9c8ab');
  st.forEach((s, i) => {
    if (i % 4 === 2 && s.p[1] - s.boden > 0.3) k.tube('bark', [[s.p[0], s.p[1] - 0.12, s.p[2]], [s.p[0] + s.q[0] * 0.2, s.boden - 0.02, s.p[2] + s.q[2] * 0.2]], [0.07, 0.045], 7, '#b9a587');
    if (i % 5 === 3) { const d = i % 2 ? 1 : -1; k.tube('bark', [[s.p[0], s.p[1] - 0.12, s.p[2]], [s.p[0] + s.q[0] * 0.36 * d + s.t[0] * 0.2, s.p[1] - 0.05, s.p[2] + s.q[2] * 0.36 * d + s.t[2] * 0.2]], [0.05, 0.022], 6, '#c9b698'); }
  });
}

/** Regenbogen: scharf gefalzte Papierkante, deren Farbe die Länge entlang durch den Regenbogen läuft. */
function falz(k: Kit, built: BuiltLevel, r: RailDef): void {
  const st = stellen(built, r, 0.5), n = st.length - 1;
  const farbe = (i: number): Tint => { const h = ((i / n) * 0.8 + r.id.charCodeAt(r.id.length - 1) * 0.17) % 1, c = (o: number): number => Math.max(0, Math.min(1, Math.abs(((h * 6 + o) % 6) - 3) - 1)); return [0.12 + c(0) * 0.72, 0.1 + c(4) * 0.62, 0.14 + c(2) * 0.72]; };
  // Die fahrbaren Enden liegen auf einem dunklen Schatten und leuchten, damit sie nicht wie Bodenstriche aussehen.
  for (const [e, r2] of [[st[0]!, -1], [st[n]!, 1]] as const) {
    const P = (a: number, q: number, y: number): P3 => [e.p[0] + e.t[0] * a * r2 + e.q[0] * q, e.boden + y, e.p[2] + e.t[2] * a * r2 + e.q[2] * q], E = (pts: P3[], c: Tint): void => { k.poly('paint', r2 > 0 ? pts : [...pts].reverse(), pts.map((_, i): [number, number] => [i * 0.2, 0]), c, { shadow: false }); };
    E([P(-1.1, -0.46, 0.006), P(-1.1, 0.46, 0.006), P(0.35, 0.3, 0.006), P(0.35, -0.3, 0.006)], '#140a26');
    E([P(0, -0.24, 0.01), P(0, 0.24, 0.01), P(0, 0, e.p[1] - e.boden - 0.004)], '#ffd83a');
  }
  const kante = (i: number): Tint => (i < 2 || i > n - 3 ? '#ffd83a' : farbe(i));
  // Der Handlauf liegt obenauf: Reichte die Kante bis zur Linie, schnitte sie in Kurven durch ihn hindurch
  zug(k, 'paint', st, [[-0.24, 'boden'], [0, 0.055]], kante);
  zug(k, 'paint', st, [[0, 0.055], [0.24, 'boden']], (i) => { const f = farbe(i) as readonly [number, number, number]; return [f[0] * 0.6, f[1] * 0.6, f[2] * 0.6]; });
}

const KLEIDER = { mauer, rinne, bambus, laternen, treibholz, falz } as const;
export function dressLinien(k: Kit, built: BuiltLevel): void {
  for (const r of built.def.rails) if (r.kleid) KLEIDER[r.kleid](k, built, r);
}
