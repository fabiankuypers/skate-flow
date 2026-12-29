/**
 * Regenbogen: Ausschneiden. Das Brett schneidet mit gezackter Kante durch den Papiertisch, der Rand rollt sich auf. Kreuzt der Fahrer
 * seine eigene Spur, ist die Form fertig: Genau dieses krumme Stück Papier klappt vor ihm hoch, bekommt Augen, Arme und Turnschuhe,
 * rennt ein Stück mit und springt dann auf einen Zuschauerplatz. Dort bleibt es stehen und winkt. So bevölkert sich der Tisch mit
 * lauter Kartoffeln aus der eigenen Fahrspur. Sprünge zählen als gerade Verbindung.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Matrix4, Mesh, MeshStandardMaterial, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, klang, RUMMEL, TAU, Vielfach, weich, wuerfel } from './basis';

const FARBEN = ['#ff4f7b', '#ffb81f', '#19b7b0', '#7a5cff', '#ff7a2f', '#3f9bff', '#8fcf2c', '#e85ad0'] as const;
/** Zuschauerplätze rund um die drei Runden, abseits der Geländer. */
const PLAETZE: readonly (readonly [number, number])[] = [[66.6, 57], [95.4, 78.4], [66, 100], [94.6, 101], [97, 48.5], [64.6, 42], [100, 63], [47, 57], [98, 86], [60, 88.5], [126, 72], [31.6, 74], [90, 121], [66, 121], [104, 40]];
const N = 72, NF = PLAETZE.length, SPUR = 420;
/** Ecken je Form: Vorderseite, Rückseite, weißer Rand (2 Ringe), Schnittkante (2 Ringe). */
const ECKEN = N * 6;

export interface Punkt2 { x: number; y: number }

/** Fahrspur in Punkten; meldet die geschlossene Form, sobald sie sich selbst kreuzt. */
export class Schnittspur {
  private readonly p: { x: number; y: number; z: number }[] = [];

  leeren(): void { this.p.length = 0; }

  /** Neuer Punkt (alle 0,5 m). Liefert den Umriss (x, z), wenn der letzte Abschnitt einen älteren auf gleicher Höhe kreuzt. */
  weiter(x: number, y: number, z: number): Punkt2[] | null {
    const P = this.p, n = P.length;
    P.push({ x, y, z });
    if (P.length > 460) P.shift();
    if (n < 8) return null;
    const m = P.length, c = P[m - 2]!, d = P[m - 1]!;
    for (let i = m - 7; i >= 1; i--) {
      const a = P[i - 1]!, b = P[i]!, ux = b.x - a.x, uz = b.z - a.z, vx = d.x - c.x, vz = d.z - c.z, q = ux * vz - uz * vx;
      if (Math.abs(q) < 1e-6 || Math.abs((a.y + b.y - c.y - d.y) / 2) > 1.2) continue;
      const s = ((c.x - a.x) * vz - (c.z - a.z) * vx) / q, t = ((c.x - a.x) * uz - (c.z - a.z) * ux) / q;
      if (s < 0 || s > 1 || t < 0 || t > 1) continue;
      const form: Punkt2[] = [{ x: a.x + ux * s, y: a.z + uz * s }, ...P.slice(i, m - 1).map((o) => ({ x: o.x, y: o.z }))];
      const flaeche = Math.abs(form.reduce((f, o, k) => { const e = form[(k + 1) % form.length]!; return f + o.x * e.y - e.x * o.y; }, 0) / 2);
      if (flaeche < 5) { P.splice(i, m - 1 - i); return null; }
      P.length = 0; P.push(d);
      return form;
    }
    return null;
  }
}

/** Gleichmäßig N Punkte auf dem Umriss, leicht geglättet, auf Größe gebracht: Fahrtrichtung zeigt nach oben. */
export function umriss(form: readonly Punkt2[], dx: number, dz: number): Punkt2[] {
  const l = [0];
  for (let i = 0; i < form.length; i++) { const a = form[i]!, b = form[(i + 1) % form.length]!; l.push(l[i]! + Math.hypot(b.x - a.x, b.y - a.y)); }
  let R: Punkt2[] = [], j = 0;
  for (let i = 0; i < N; i++) { const s = (i / N) * l[form.length]!; while (l[j + 1]! < s) j++; const a = form[j]!, b = form[(j + 1) % form.length]!, t = (s - l[j]!) / Math.max(1e-6, l[j + 1]! - l[j]!), x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t; R.push({ x: -x * dz + z * dx, y: x * dx + z * dz }); }
  for (let k = 0; k < 2; k++) R = R.map((o, i) => { const a = R[(i + N - 1) % N]!, b = R[(i + 1) % N]!; return { x: o.x * 0.5 + (a.x + b.x) * 0.25, y: o.y * 0.5 + (a.y + b.y) * 0.25 }; });
  const x0 = Math.min(...R.map((o) => o.x)), x1 = Math.max(...R.map((o) => o.x)), y0 = Math.min(...R.map((o) => o.y)), y1 = Math.max(...R.map((o) => o.y)), g = Math.min(3.4 / Math.max(0.1, y1 - y0), 4.2 / Math.max(0.1, x1 - x0));
  // Sehr schmale Streifen werden etwas breiter, damit ein Gesicht hineinpasst
  const sx = Math.max(g, 1.5 / Math.max(0.1, x1 - x0)), sy = Math.max(g, 1.5 / Math.max(0.1, y1 - y0));
  R = R.map((o) => ({ x: (o.x - (x0 + x1) / 2) * sx, y: (o.y - y0) * sy }));
  return ShapeUtils.area(R as Vector2[]) < 0 ? R.reverse() : R;
}

const innen = (R: readonly Punkt2[], x: number, y: number): boolean => { let d = false; for (let i = 0, j = N - 1; i < N; j = i++) { const a = R[i]!, b = R[j]!; if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) d = !d; } return d; };
/** Wo ist am meisten Platz für das Gesicht? Oben zählt mehr. */
export function gesicht(R: readonly Punkt2[]): { x: number; y: number; r: number } {
  const h = Math.max(...R.map((o) => o.y)), b = Math.max(...R.map((o) => Math.abs(o.x)));
  let g = { x: 0, y: h * 0.6, r: 0.25 }, best = -1;
  for (let i = 0; i <= 16; i++) for (let k = 0; k <= 16; k++) {
    const x = (i / 8 - 1) * b, y = (k / 16) * h;
    if (!innen(R, x, y)) continue;
    let r = 9;
    for (const o of R) r = Math.min(r, Math.hypot(o.x - x, o.y - y));
    const w = r * (0.75 + 0.5 * (y / h));
    if (w > best) { best = w; g = { x, y, r }; }
  }
  return g;
}

interface Kerl { mesh: Mesh; stand: 0 | 1 | 2 | 3; t: number; x: number; y: number; z: number; yaw: number; ax: number; ay: number; az: number; platz: number; g: { x: number; y: number; r: number }; bein: [number, number][]; arm: [number, number][]; lauf: number; froh: number; duck: number; alt: number; farbe: Color; seite: number }

export function eigenheitRegenbogen(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const papier = new MeshStandardMaterial({ name: 'spektakel:papier', vertexColors: true, roughness: 0.75, side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 });
    papier.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.22;'); };
    papier.customProgramCacheKey = () => 'eigen:papier';
    const kerle: Kerl[] = PLAETZE.map((_, i) => {
      const geo = new BufferGeometry();
      for (const k of ['position', 'normal', 'color']) geo.setAttribute(k, new BufferAttribute(new Float32Array(ECKEN * 3), 3));
      geo.setIndex(new BufferAttribute(new Uint16Array(N * 18), 1));
      geo.setDrawRange(0, 0);
      const mesh = new Mesh(geo, papier);
      mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = false; mesh.name = 'eigenheit:ausschnitt';
      w.g.add(mesh);
      return { mesh, stand: 0, t: 0, x: 0, y: 0, z: 0, yaw: 0, ax: 0, ay: 0, az: 0, platz: -1, g: { x: 0, y: 1, r: 0.5 }, bein: [[-0.4, 0], [0.4, 0]], arm: [[-1, 1], [1, 1]], lauf: 0, froh: 0, duck: 0, alt: 0, farbe: new Color(FARBEN[i % 8]!), seite: 1 };
    });
    /** Baut die Form als dickes Stück Papier: bunte Fläche, weißer Rand, Schnittkante. */
    const forme = (k: Kerl, R: readonly Punkt2[]): void => {
      const G = k.mesh.geometry, P = G.getAttribute('position') as BufferAttribute, Q = G.getAttribute('normal') as BufferAttribute, C = G.getAttribute('color') as BufferAttribute, I = G.getIndex()!, dick = 0.07;
      const quer = R.map((_, i) => { const a = R[(i + N - 1) % N]!, c = R[(i + 1) % N]!, l = Math.hypot(c.x - a.x, c.y - a.y) || 1; return [(c.y - a.y) / l, -(c.x - a.x) / l] as const; });
      R.forEach((o, i) => {
        const [nx, ny] = quer[i]!, r = 0.13, d = 0.86 + 0.14 * (Math.floor((o.x + o.y + 20) * 1.6) % 2);
        const setze = (n: number, x: number, y: number, z: number, a: number, c: number, e: number, cr: number, cg: number, cb: number): void => { P.setXYZ(n, x, y, z); Q.setXYZ(n, a, c, e); C.setXYZ(n, cr, cg, cb); };
        setze(i, o.x, o.y, dick + 0.012, 0, 0, 1, k.farbe.r, k.farbe.g, k.farbe.b);
        setze(N + i, o.x, o.y, -dick, 0, 0, -1, 0.95 * d, 0.93 * d, 0.88 * d);
        setze(2 * N + i, o.x, o.y, dick, 0, 0, 1, 1, 0.98, 0.94); setze(3 * N + i, o.x + nx * r, o.y + ny * r, dick, 0, 0, 1, 1, 0.98, 0.94);
        setze(4 * N + i, o.x + nx * r, o.y + ny * r, dick, nx, ny, 0, 0.92, 0.9, 0.84); setze(5 * N + i, o.x + nx * r, o.y + ny * r, -dick, nx, ny, 0, 0.92, 0.9, 0.84);
      });
      let n = 0;
      const tri = (a: number, c: number, d: number): void => { I.setX(n++, a); I.setX(n++, c); I.setX(n++, d); };
      for (const [a, c, d] of ShapeUtils.triangulateShape(R.map((o) => new Vector2(o.x, o.y)), []) as [number, number, number][]) { tri(a, c, d); tri(N + a, N + d, N + c); }
      for (const [u, v] of [[2, 3], [4, 5]] as const) for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(u * N + i, v * N + i, u * N + j); tri(v * N + i, v * N + j, u * N + j); }
      G.setDrawRange(0, n);
      P.needsUpdate = Q.needsUpdate = C.needsUpdate = I.needsUpdate = true;
      k.g = gesicht(R);
      // Beine unter dem Rand, Arme auf Gesichtshöhe
      const rand = (x: number): number => { let y = 99; for (const o of R) if (Math.abs(o.x - x) < 0.2) y = Math.min(y, o.y); return y === 99 ? 0.4 : y; }, m = R.reduce((a, o) => (o.y < a.y ? o : a), R[0]!);
      k.bein = [-0.32, 0.32].map((s): [number, number] => [m.x + s, Math.min(0.9, rand(m.x + s))]);
      k.arm = [-1, 1].map((s): [number, number] => { let g: Punkt2 | null = null; for (const o of R) if (Math.abs(o.y - k.g.y + 0.25) < 0.3 && (!g || (o.x - g.x) * s > 0)) g = o; return [(g ?? { x: s * 0.8 }).x, k.g.y - 0.25]; });
    };

    const weiss = new Vielfach(w.g, NF * 2, (f) => f.kugel(0, 0, 0, 0.5, 0.58, 0.22, '#ffffff', 0.4, 12, 18), 0.25), pupille = new Vielfach(w.g, NF * 2, (f) => f.kugel(0, 0, 0, 0.22, 0.27, 0.1, '#17131f', 0, 10, 14).kugel(0.07, 0.1, 0.08, 0.07, 0.08, 0.04, '#ffffff', 0.8, 6, 8), 0.25);
    const mund = new Vielfach(w.g, NF, (f) => {
      // Lachender Mund: oben gerade, unten rund, mit Zunge
      f.netz.gitter(6, 18, (u, v, o) => { const a = Math.PI * (1 + v); o.x = Math.cos(a) * 0.36 * u; o.y = 0.08 + Math.sin(a) * 0.3 * u; o.z = 0.02; const z = Math.hypot(o.x, o.y + 0.24) < 0.14; o.c.set(z ? '#ff5f7e' : u > 0.9 ? '#17131f' : '#5a1230'); o.a = z ? 0.3 : 0.05; o.b = 0; });
    }, 0.5);
    const bein = new Vielfach(w.g, NF * 2, (f) => f.rohr([[0, 0.05, 0, 0.065], [0, -0.35, 0.02, 0.06], [0, -0.72, 0, 0.06]], '#241b33', 0.05, { m: 8 }).rohr([[0, -0.68, -0.02, 0.095], [0, -0.78, 0, 0.1]], '#ffffff', 0.2, { n: 2, m: 10 }).kugel(0, -0.88, 0.1, 0.16, 0.12, 0.29, '#ff3b4f', 0.16, 10, 14).quader(0, -0.97, 0.1, 0.17, 0.035, 0.3, '#ffffff', 0.3), 0.6);
    const arm = new Vielfach(w.g, NF * 2, (f) => { f.rohr([[0, 0, 0, 0.06], [0, -0.4, 0.04, 0.055], [0, -0.74, 0, 0.055]], '#241b33', 0.05, { m: 8 }).kugel(0, -0.9, 0, 0.17, 0.18, 0.1, '#ffffff', 0.35, 10, 14); for (let i = 0; i < 3; i++) f.kugel(-0.1 + i * 0.1, -1.08, 0, 0.055, 0.12, 0.06, '#ffffff', 0.35, 8, 8); f.kugel(0.17, -0.92, 0.02, 0.09, 0.05, 0.05, '#ffffff', 0.35, 8, 8); }, 0.6);
    for (const v of [bein, arm]) v.netz.castShadow = true;

    // Schnittlinie: dunkler Zickzackspalt, beide Ränder rollen sich hoch
    const J = 6, sg = new BufferGeometry(), sp = new BufferAttribute(new Float32Array(SPUR * J * 3), 3), sc = new BufferAttribute(new Float32Array(SPUR * J * 3), 3), sn = new BufferAttribute(new Float32Array(SPUR * J * 3), 3), si: number[] = [];
    for (const a of [sp, sc, sn]) a.setUsage(DynamicDrawUsage);
    for (let i = 0; i < SPUR; i++) for (let j = 0; j < J; j += 2) { const a = i * J + j, c = ((i + 1) % SPUR) * J + j; si.push(a, c, a + 1, a + 1, c, c + 1); }
    sg.setAttribute('position', sp); sg.setAttribute('color', sc); sg.setAttribute('normal', sn); sg.setIndex(si);
    const linie = new Mesh(sg, papier);
    linie.frustumCulled = false; linie.name = 'eigenheit:schnitt';
    w.g.add(linie);
    for (let i = 0; i < SPUR; i++) for (let j = 0; j < J; j++) { const c = j === 2 || j === 3 ? 0.02 : 1; sc.setXYZ(i * J + j, c, c * 0.97, c * 0.9); sn.setXYZ(i * J + j, 0, 1, 0); }
    const S = Array.from({ length: SPUR }, () => ({ x: 0, y: -50, z: 0, sx: 1, sz: 0, alter: 99, breit: 0, zick: 0 })), B = [-0.21, -0.09, -0.09, 0.09, 0.09, 0.21], H = [0.09, 0.02, 0.012, 0.012, 0.02, 0.09];
    let sN = 0, lx = 1e9, lz = 0, px = 1e9, pz = 0, py = 0, zack = 0, letzte = false, schnitte = 0, schnippT = -9;

    const spur = new Schnittspur(), M = new Matrix4(), T = new Matrix4(), K = new Matrix4(), p = new Vector3(), q = new Quaternion(), e = new Euler(), ein = new Vector3(1, 1, 1), r3 = new Vector3();
    const kind = (v: Vielfach, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1, sy = s): void => { v.netz.setMatrixAt(i, T.multiplyMatrices(M, K.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), r3.set(s, sy, s)))); };
    const winkel = (a: number): number => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    const freierPlatz = (): number => { let g = -1, best = 1e9; for (let i = 0; i < NF; i++) { if (kerle.some((k) => k.platz === i && k.stand > 0)) continue; const o = PLAETZE[i]!, d = Math.hypot(o[0] - RUMMEL.x, o[1] - RUMMEL.z) + 12 * wuerfel(i + zack, 6); if (d < best) { best = d; g = i; } } return g; };
    const stelleAuf = (k: Kerl, i: number): void => { const o = PLAETZE[i]!; k.platz = i; k.x = o[0]; k.z = o[1]; k.y = w.boden(o[0], 3.5, o[1], 8) ?? 0; k.stand = 3; k.t = 9; };
    let nr = 0;
    // Zwei Muster stehen von Anfang an da: eine Kartoffel und eine Banane
    const muster = (f: (a: number) => number, platz: number): void => { const k = kerle[nr]!; k.farbe.set(FARBEN[nr % 8]!); nr++; forme(k, umriss(Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * TAU, r = f(a); return { x: Math.cos(a) * r, y: Math.sin(a) * r }; }), 0, 1)); stelleAuf(k, platz); };
    muster((a) => 3 + 0.5 * Math.sin(2 * a + 1) + 0.35 * Math.sin(3 * a), 0); muster((a) => 3 + 1.1 * Math.sin(a) ** 2 + 0.7 * Math.sin(5 * a), 4);

    const fertig = (form: readonly Punkt2[]): void => {
      const ort = w.voraus(11, nr % 2 ? 3.6 : -3.6, 6) ?? { x: RUMMEL.x + RUMMEL.dx * 8, y: RUMMEL.y, z: RUMMEL.z + RUMMEL.dz * 8 };
      let k = kerle.find((o) => o.stand === 0);
      if (!k) { k = kerle.reduce((a, o) => (o.alt < a.alt ? o : a), kerle[0]!); }
      k.farbe.set(FARBEN[nr % 8]!); k.seite = nr % 2 ? 1 : -1; k.alt = ++nr;
      forme(k, umriss(form, RUMMEL.dx, RUMMEL.dz));
      k.stand = 1; k.t = 0; k.platz = -1; k.x = ort.x; k.y = ort.y; k.z = ort.z; k.yaw = Math.atan2(-RUMMEL.dx, -RUMMEL.dz); k.lauf = 0; k.froh = 0; k.duck = 0;
      klang('regenRatsch', ort, 1); klang('regenPlopp', ort, 1, nr % 5);
    };

    let nK = RUMMEL.abzug.n;
    w.beiTat((a) => { if (a.art === 'sturz') for (const k of kerle) k.duck = Math.max(k.duck, 1); });
    w.jeBild((t) => {
      const dt = w.dt, F = RUMMEL.fahrt, unten = !RUMMEL.luft && F.schiene === null;
      if (RUMMEL.abzug.n !== nK) { nK = RUMMEL.abzug.n; for (const k of kerle) if (Math.hypot(k.x - RUMMEL.x, k.z - RUMMEL.z) < 45) k.froh = 1.6; }
      // Sprung an einen anderen Ort (neuer Lauf, Schleuder): Spur beginnt neu
      const weg = Math.hypot(RUMMEL.x - px, RUMMEL.z - pz);
      if (weg > 30) { spur.leeren(); px = RUMMEL.x; pz = RUMMEL.z; letzte = false; }
      if (Math.hypot(RUMMEL.x - px, RUMMEL.z - pz) > 0.5 && unten) {
        // Lange Lücken (Flug) werden in Schritte geteilt, damit eine Kreuzung mitten im Sprung auch zählt
        const n = Math.max(1, Math.ceil(weg / 2)), x0 = px, y0 = py, z0 = pz;
        let form: Punkt2[] | null = null;
        for (let i = 1; i <= n && !form; i++) form = spur.weiter(x0 + ((RUMMEL.x - x0) * i) / n, y0 + ((RUMMEL.y - y0) * i) / n, z0 + ((RUMMEL.z - z0) * i) / n);
        px = RUMMEL.x; pz = RUMMEL.z; py = RUMMEL.y;
        if (form) fertig(form);
      }
      // Schnittlinie nachlegen
      if (unten && Math.hypot(RUMMEL.x - lx, RUMMEL.z - lz) > 0.22) {
        const y = w.boden(RUMMEL.x, RUMMEL.y + 0.8, RUMMEL.z, 1.6), l = Math.hypot(RUMMEL.x - lx, RUMMEL.z - lz), fest = letzte && l < 3;
        const tx = fest ? (RUMMEL.x - lx) / l : RUMMEL.dx, tz = fest ? (RUMMEL.z - lz) / l : RUMMEL.dz;
        const lege = (x: number, h: number, z: number, breit: number): void => { Object.assign(S[sN]!, { x, y: h, z, sx: -tz, sz: tx, alter: 0, breit, zick: zack % 2 ? 0.055 : -0.055 }); sN = (sN + 1) % SPUR; };
        // Neuer Schnitt nach einem Flug: zwei Punkte ohne Breite trennen ihn vom alten
        if (!fest) { const v = S[(sN + SPUR - 1) % SPUR]!; lege(v.x, v.y, v.z, 0); lege(RUMMEL.x, (y ?? RUMMEL.y) + 0.02, RUMMEL.z, 0); }
        zack++;
        lege(RUMMEL.x, (y ?? RUMMEL.y) + 0.02, RUMMEL.z, y === null ? 0 : 1);
        lx = RUMMEL.x; lz = RUMMEL.z; letzte = true;
        // Erst zwei klare Schnitte, danach nur noch leise und höchstens dreimal je Sekunde
        if (!fest) schnitte = 0;
        if (t - schnippT > (schnitte < 2 ? 0.22 : 0.36)) { schnippT = t; klang('regenSchnipp', RUMMEL, Math.min(1, 0.4 + RUMMEL.tempo * 0.04) * (schnitte < 2 ? 1 : Math.max(0.35, 0.8 - schnitte * 0.05)), schnitte % 2); schnitte++; }
      }
      if (!unten) letzte = false;
      for (let i = 0; i < SPUR; i++) {
        // Am Ende des Rings liegt ein Punkt ohne Breite auf dem jüngsten, der nächste ist der älteste
        const naht = i === sN, o = S[naht ? (sN + SPUR - 1) % SPUR : i]!;
        if (!naht) o.alter += dt;
        // Der Rand rollt sich auf; nach zwölf Sekunden heilt das Papier
        const auf = naht || i === (sN + 1) % SPUR ? 0 : o.breit * weich(0, 0.35, o.alter) * (1 - weich(9, 12, o.alter));
        for (let j = 0; j < J; j++) { const br = (B[j]! + (j > 0 && j < 5 ? o.zick : 0)) * auf; sp.setXYZ(i * J + j, o.x + o.sx * br, o.y + H[j]! * auf, o.z + o.sz * br); }
      }
      sp.needsUpdate = true;

      for (const [i, k] of kerle.entries()) {
        k.mesh.visible = k.stand > 0;
        if (k.stand === 0) { for (const v of [weiss, pupille, bein, arm]) { v.weg(i * 2); v.weg(i * 2 + 1); } mund.weg(i); continue; }
        k.t += dt; k.froh = Math.max(0, k.froh - dt); k.duck = Math.max(0, k.duck - dt * 0.8);
        let hopp: number, kipp = 0, rennt = 0, dreh = 0;
        if (k.stand === 1) {
          // Klappt hoch, dann rennt es rückwärts vor dem Fahrer her
          kipp = -1.5 * (1 - weich(0, 0.42, k.t)) + 0.22 * Math.sin(k.t * 16) * weich(0.3, 0.45, k.t) * (1 - weich(0.45, 1.1, k.t));
          const ziel = w.voraus(10.5, k.seite * (3.4 + 0.5 * Math.sin(k.t * 2)), 7);
          if (ziel && Math.abs(ziel.y - k.y) < 1.6) { const z = 1 - Math.exp(-dt * 5); rennt = Math.min(1, Math.hypot(ziel.x - k.x, ziel.z - k.z) * 2 + RUMMEL.tempo * 0.1); k.x += (ziel.x - k.x) * z; k.z += (ziel.z - k.z) * z; k.y += (ziel.y - k.y) * (1 - Math.exp(-dt * 12)); }
          k.lauf += dt * (9 + RUMMEL.tempo); hopp = 0.16 * Math.abs(Math.sin(k.lauf)) * rennt;
          if (k.t > 3.4 || (k.t > 1.2 && !ziel) || (k.t > 1 && RUMMEL.fahrt.zustand === 'Bail')) { const f = freierPlatz(); if (f < 0) { k.stand = 0; continue; } k.platz = f; k.ax = k.x; k.ay = k.y; k.az = k.z; k.stand = 2; k.t = 0; klang('regenHui', k, 0.8, i % 4); }
        } else if (k.stand === 2) {
          const o = PLAETZE[k.platz]!, d = 1.35, a = Math.min(1, k.t / d), y1 = w.boden(o[0], 3.5, o[1], 8) ?? 0;
          k.x = k.ax + (o[0] - k.ax) * a; k.z = k.az + (o[1] - k.az) * a; k.y = k.ay + (y1 - k.ay) * a; hopp = 4 * a * (1 - a) * (3 + 0.12 * Math.hypot(o[0] - k.ax, o[1] - k.az)); dreh = a * TAU; rennt = 0.4; k.lauf += dt * 16;
          if (a >= 1) { k.stand = 3; k.t = 0; k.y = y1; }
        } else {
          hopp = k.froh > 0 ? 0.75 * Math.abs(Math.sin(t * 7 + i)) * Math.min(1, k.froh) : 0;
          kipp = -0.16 * Math.sin(k.t * 11) * Math.exp(-k.t * 3);
        }
        // Zu nah vor der Kamera: flach hinlegen statt die Sicht versperren
        if (Math.hypot(k.x - RUMMEL.x, k.z - RUMMEL.z) < (k.stand === 1 ? 4.2 : 5.5) && k.stand !== 2 && Math.abs(k.y - RUMMEL.y) < 3 && k.t > 0.9) k.duck = 1;
        k.yaw += winkel(Math.atan2(RUMMEL.x - k.x, RUMMEL.z - k.z) - k.yaw) * (1 - Math.exp(-dt * 6));
        // Erschrickt: legt sich flach nach hinten und schnellt wieder hoch
        const schreck = weich(0.25, 0.8, k.duck);
        kipp -= 1.48 * schreck;
        const wackel = 0.05 * Math.sin(t * 2.2 + i) + (k.froh > 0 ? 0.16 * Math.sin(t * 7 + i) : 0) + 0.1 * rennt * Math.sin(k.lauf), hoch = 0.92 - Math.min(...k.bein.map((o) => o[1]));
        M.compose(p.set(k.x, k.y + hopp + 0.02, k.z), q.setFromEuler(e.set(kipp, k.yaw + dreh, wackel, 'YXZ')), ein.set(1, 1, 1));
        k.mesh.matrixAutoUpdate = false; k.mesh.matrix.multiplyMatrices(M, K.makeTranslation(0, hoch, 0)); k.mesh.matrixWorldNeedsUpdate = true;
        const auf = k.stand === 1 ? weich(0.3, 0.55, k.t) : 1, a = Math.max(0.4, Math.min(0.62, k.g.r * 0.62)), blinz = Math.sin(t * 0.9 + i * 2.3) > 0.985 ? 0.12 : 1, bx = 0.1 * winkel(Math.atan2(RUMMEL.x - k.x, RUMMEL.z - k.z) - k.yaw), by = -0.02 - 0.05 * weich(2, 12, 14 - Math.hypot(k.x - RUMMEL.x, k.z - RUMMEL.z));
        for (const s of [0, 1] as const) {
          const v = s ? 1 : -1, gr = a * (1 + 0.35 * schreck) * auf;
          kind(weiss, i * 2 + s, k.g.x + v * a * 0.52, hoch + k.g.y + a * 0.25, 0.1, 0, 0, 0, gr + 0.001, (gr + 0.001) * blinz);
          kind(pupille, i * 2 + s, k.g.x + v * a * 0.52 + (bx - v * 0.06) * a, hoch + k.g.y + a * (0.25 + by * 2), 0.1 + 0.2 * a, 0, 0, 0, gr + 0.001, (gr + 0.001) * blinz);
          const g = rennt * Math.sin(k.lauf + (s ? Math.PI : 0)) * 0.95, B = k.bein[s]!, A = k.arm[s]!, wink = k.stand === 3 && k.froh <= 0 ? (s === i % 2 ? 1 : 0) : 1;
          kind(bein, i * 2 + s, B[0], hoch + B[1], 0, -g, v * 0.18, 0, auf + 0.001);
          kind(arm, i * 2 + s, A[0] - v * 0.05, hoch + A[1], 0.02, -g * 0.5, 0, v * (0.35 + wink * (1.9 + 0.35 * Math.sin(t * 8 + i + s))), auf + 0.001);
        }
        kind(mund, i, k.g.x, hoch + k.g.y - a * 0.62, 0.1, 0, 0, 0, a * (0.9 + 0.3 * schreck) * auf + 0.001, a * (k.froh > 0 || k.stand === 1 || schreck > 0.2 ? 1.3 : 0.75 + 0.08 * Math.sin(t * 2 + i)) * auf + 0.001);
      }
      for (const v of [weiss, pupille, mund, bein, arm]) v.fertig();
    });
  });
}
