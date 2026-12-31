/**
 * src/look/weit/spektakel/kohPhangan.ts: die beiden Großereignisse dieser Karte: der Krake erwacht, der Mond legt auf.
 * Vorn steht das Werkzeug, das auch ubud.ts und uluwatu.ts benutzen: ereignis() schaltet ein Stück nur zu seiner Zeit an, Netz baut glatte
 * Körper aus Formeln, haut() ist der Anstrich der Bildwelt mit eigener Bewegung im Vertexshader, schein() reines Licht, gischt() Spritzer.
 * Bewegung läuft auf der Grafikkarte: je Bild werden nur wenige Zahlen gesetzt.
 */
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix3, Matrix4, Mesh, MeshStandardMaterial,
  OneFactor, OneMinusSrcAlphaFactor, Points, Quaternion, ShaderMaterial, Vector3, Vector4, type IUniform,
} from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { MOND } from '../../../levels/weit/kohPhangan';
import { rng } from '../../noise';
import { ball } from '../../ortBau';
import { LOOK, SKY_GLSL } from '../../shared';
import { at, longboat } from '../../tropenBau';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';

// --- Werkzeug ----------------------------------------------------------------------------------------------------------------

export const TAU = Math.PI * 2;
export const weich = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const misch = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
/** Hochschießen mit Überschwingen und Nachfedern: 0 vor dem Start, dann um 1 pendelnd. */
export const feder = (s: number, d = 1, w = 5): number => (s <= 0 ? 0 : 1 - Math.exp((-3.2 * s) / d) * Math.cos((w * s) / d));
/** Abgang: 1 bis d Sekunden vor Schluss, dann weich auf 0. */
export const abgang = (d: number, spaet = 0.4): number => 1 - weich(RUMMEL.dauer - d, RUMMEL.dauer - spaet, RUMMEL.seit);
export type Uni = Record<string, IUniform>;

/**
 * Alles, was bau() auf die Bühne stellt, gehört zu Großereignis nr: sonst unsichtbar und ohne Rechenzeit. bau darf eine Funktion
 * zurückgeben, die bei jedem Beginn einmal läuft (etwa um den Platz nach der Blickrichtung des Fahrers zu wählen).
 */
export function ereignis(b: Buehne, nr: 0 | 1, bau: () => (() => void) | undefined): void {
  const n = b.group.children.length, s = b.schritte.length, beginn = bau(), g = new Group();
  for (const c of b.group.children.slice(n)) g.add(c);
  // Beim Kartenwechsel mit aufräumen: Netze gehen in die Liste der Karte, eigene Materialien hängen sich an ihr Netz
  const own = (b as unknown as { own: { geometries: BufferGeometry[] } }).own.geometries, da = new Set(own);
  g.traverse((o) => {
    const { geometry: e, material: m } = o as Mesh;
    if (!e || da.has(e)) return;
    da.add(e);
    own.push(e);
    if (m instanceof ShaderMaterial || (!Array.isArray(m) && m.name.startsWith('spektakel:'))) e.addEventListener('dispose', () => m.dispose());
  });
  const schritte = b.schritte.splice(s);
  g.visible = false;
  b.group.add(g);
  let vorher = -1;
  b.jeBild((t) => {
    g.visible = RUMMEL.wahn > 0.001 && RUMMEL.nr === nr;
    if (!g.visible) { vorher = -1; return; }
    if (vorher < 0 || RUMMEL.seit < vorher - 0.5) beginn?.();
    vorher = RUMMEL.seit;
    for (const e of schritte) e(t);
  });
}

/** Ein Punkt einer Form: Ort, Farbe und vier freie Werte für den Vertexshader. */
export interface Ecke { x: number; y: number; z: number; c: Color; a: number; b: number; d: number; e: number }

/** Netz aus Gittern: Formeln liefern Punkte, Normalen und Umlaufsinn entstehen daraus. */
export class Netz {
  readonly pos: number[] = [];
  readonly nrm: number[] = [];
  readonly col: number[] = [];
  readonly akt: number[] = [];
  readonly idx: number[] = [];
  /** Lage der nächsten Formen. */
  ort: Matrix4 | null = null;
  private readonly p = new Vector3();

  /** n Schritte längs (u), m quer (v). rund = v läuft im Kreis (geschlossener Körper, Normalen nach außen). */
  gitter(n: number, m: number, form: (u: number, v: number, o: Ecke) => void, rund = false): this {
    const o: Ecke = { x: 0, y: 0, z: 0, c: new Color(), a: 0, b: 0, d: 0, e: 0 }, w = m + 1, base = this.pos.length / 3, P = this.pos, p = this.p;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      form(i / n, j / m, o);
      p.set(o.x, o.y, o.z);
      if (this.ort) p.applyMatrix4(this.ort);
      P.push(p.x, p.y, p.z);
      this.col.push(o.c.r, o.c.g, o.c.b);
      this.akt.push(o.a, o.b, o.d, o.e);
    }
    const I = (i: number, j: number): number => (base + i * w + j) * 3, N = new Float32Array((n + 1) * w * 3), mitte: [number, number, number][] = [];
    for (let i = 0; i <= n; i++) { const c: [number, number, number] = [0, 0, 0]; for (let j = 0; j < m; j++) for (let k = 0; k < 3; k++) c[k]! += P[I(i, j) + k]! / m; mitte.push(c); }
    let aus = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const a = I(Math.min(n, i + 1), j), b = I(Math.max(0, i - 1), j), c = I(i, rund && j === m ? 1 : Math.min(m, j + 1)), d = I(i, rund && j === 0 ? m - 1 : Math.max(0, j - 1));
      const ux = P[a]! - P[b]!, uy = P[a + 1]! - P[b + 1]!, uz = P[a + 2]! - P[b + 2]!, vx = P[c]! - P[d]!, vy = P[c + 1]! - P[d + 1]!, vz = P[c + 2]! - P[d + 2]!;
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const l = Math.hypot(x, y, z);
      if (l > 1e-9) { x /= l; y /= l; z /= l; }
      N.set([x, y, z], (i * w + j) * 3);
      const q = I(i, j), t = mitte[i]!;
      if (rund) aus += x * (P[q]! - t[0]) + y * (P[q + 1]! - t[1]) + z * (P[q + 2]! - t[2]);
    }
    const s = rund && aus < 0 ? -1 : 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const q = (i * w + j) * 3;
      let x = N[q]! * s, y = N[q + 1]! * s, z = N[q + 2]! * s;
      if (x === 0 && y === 0 && z === 0 && rund) {
        // Pol: zeigt vom Inneren weg
        const a = mitte[i]!, b = mitte[i === 0 ? 1 : n - 1]!, l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
        x = (a[0] - b[0]) / l; y = (a[1] - b[1]) / l; z = (a[2] - b[2]) / l;
      }
      this.nrm.push(x, y, z);
    }
    // Umlaufsinn wie die Normalen
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const q = base + i * w + j;
      if (s > 0) this.idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1);
      else this.idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
    }
    return this;
  }

  /** Gefaster Kasten um (x, y, z) mit halben Maßen h: 44 Dreiecke. Flächen bleiben eben, nur die Fase rundet (r = Fase je Achse). */
  kasten(m: readonly [number, number, number], h: readonly [number, number, number], r: readonly [number, number, number], c: Color, a: number, b: number): this {
    const B = this.pos.length / 3, p = this.p, dreh = this.ort ? new Matrix3().getNormalMatrix(this.ort) : null, V = (e: number, k: number): number => B + e * 3 + k;
    for (let e = 0; e < 8; e++) for (let k = 0; k < 3; k++) {
      const s = [e & 1 ? 1 : -1, e & 2 ? 1 : -1, e & 4 ? 1 : -1] as const, q = [0, 1, 2].map((i) => m[i]! + s[i]! * (h[i]! - (i === k ? 0 : r[i]!)));
      p.set(q[0]!, q[1]!, q[2]!); if (this.ort) p.applyMatrix4(this.ort); this.pos.push(p.x, p.y, p.z);
      p.set(k === 0 ? s[0] : 0, k === 1 ? s[1] : 0, k === 2 ? s[2] : 0); if (dreh) p.applyMatrix3(dreh).normalize(); this.nrm.push(p.x, p.y, p.z);
      this.col.push(c.r, c.g, c.b); this.akt.push(a, b, 0, 0);
    }
    // Umlaufsinn: Das Dreieck zeigt dorthin, wohin seine Normalen zeigen
    const dreieck = (i: number, j: number, k: number): void => {
      const P = this.pos, N = this.nrm, d = (u: number, v: number, o: number): number => P[u * 3 + o]! - P[v * 3 + o]!;
      const ax = d(j, i, 0), ay = d(j, i, 1), az = d(j, i, 2), bx = d(k, i, 0), by = d(k, i, 1), bz = d(k, i, 2), n = (o: number): number => N[i * 3 + o]! + N[j * 3 + o]! + N[k * 3 + o]!;
      if ((ay * bz - az * by) * n(0) + (az * bx - ax * bz) * n(1) + (ax * by - ay * bx) * n(2) >= 0) this.idx.push(i, j, k); else this.idx.push(i, k, j);
    };
    const viereck = (i: number, j: number, k: number, l: number): void => { dreieck(i, j, k); dreieck(i, k, l); };
    for (let k = 0; k < 3; k++) {
      const u = 1 << ((k + 1) % 3), v = 1 << ((k + 2) % 3), w = 1 << k, a1 = (k + 1) % 3, a2 = (k + 2) % 3;
      for (const s of [0, w]) viereck(V(s, k), V(s | u, k), V(s | u | v, k), V(s | v, k));
      // Kante entlang der Achse k zwischen den Flächen a1 und a2
      for (const s of [0, u, v, u | v]) viereck(V(s, a1), V(s | w, a1), V(s | w, a2), V(s, a2));
    }
    for (let e = 0; e < 8; e++) dreieck(V(e, 0), V(e, 1), V(e, 2));
    return this;
  }

  /** Fell: spitze Büschel auf den Ecken ab `von`, deren Wert e > 0 ist (e = Länge). fall = wie stark sie nach unten hängen. */
  fell(von: number, n: number, seed: number, fall = 0.8, breit = 0.3): this {
    const r = rng(seed), E: number[] = [];
    for (let i = von; i < this.pos.length / 3; i++) if (this.akt[i * 4 + 3]! > 0) E.push(i);
    if (E.length === 0) return this;
    for (let i = 0; i < n; i++) {
      const q = E[Math.floor(r() * E.length)]!, q2 = E[Math.min(E.length - 1, Math.floor(r() * E.length))]!, nah = Math.hypot(this.pos[q * 3]! - this.pos[q2 * 3]!, this.pos[q * 3 + 1]! - this.pos[q2 * 3 + 1]!) < 0.2 ? 0.5 : 0;
      const L = this.akt[q * 4 + 3]! * (0.6 + r() * 0.8), P = [0, 1, 2].map((k) => misch(this.pos[q * 3 + k]!, this.pos[q2 * 3 + k]!, nah)), nx = this.nrm[q * 3]!, ny = this.nrm[q * 3 + 1]!, nz = this.nrm[q * 3 + 2]!;
      const a = r() * TAU, sx = Math.cos(a) * L * breit, sz = Math.sin(a) * L * breit, h = 0.78 + r() * 0.5, B = this.pos.length / 3;
      const T = [P[0]! + (nx * 0.6 + (r() - 0.5) * 0.4) * L, P[1]! + (ny * 0.6 - fall + (r() - 0.5) * 0.3) * L, P[2]! + (nz * 0.6 + (r() - 0.5) * 0.4) * L];
      for (const [x, y, z, k] of [[P[0]! - sx, P[1]!, P[2]! - sz, 0.9], [P[0]! + sx, P[1]!, P[2]! + sz, 0.9], [T[0]!, T[1]!, T[2]!, 1.25]] as const) {
        this.pos.push(x, y, z); this.nrm.push(nx, ny, nz);
        this.col.push(this.col[q * 3]! * h * k, this.col[q * 3 + 1]! * h * k, this.col[q * 3 + 2]! * h * k);
        this.akt.push(this.akt[q * 4]!, this.akt[q * 4 + 1]!, this.akt[q * 4 + 2]!, 0);
      }
      // Beide Seiten einzeln (Stoff mit einseitig: true), sonst kippt die Normale auf der Rückseite und das Büschel wird schwarz
      this.idx.push(B, B + 1, B + 2, B, B + 2, B + 1);
    }
    return this;
  }

  get ecken(): number { return this.pos.length / 3; }

  geo<T extends BufferGeometry>(g: T): T {
    const a = (n: string, v: number[], k: number): void => { g.setAttribute(n, new BufferAttribute(new Float32Array(v), k)); };
    a('position', this.pos, 3); a('normal', this.nrm, 3); a('color', this.col, 3); a('akt', this.akt, 4);
    g.setIndex(new BufferAttribute(this.ecken > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return g;
  }
}

/** Kugelige Form: Punkt aus Höhe u (0 oben) und Umlauf v, f liefert den Halbmesser je Richtung und darf färben. */
export const kugel = (f: (x: number, y: number, z: number, o: Ecke) => number, sx = 1, sy = 1, sz = 1) => (u: number, v: number, o: Ecke): void => {
  const a = u * Math.PI, b = v * TAU, x = Math.sin(a) * Math.sin(b), y = Math.cos(a), z = Math.sin(a) * Math.cos(b), r = f(x, y, z, o);
  o.x = x * r * sx; o.y = y * r * sy; o.z = z * r * sz;
};
/** Weicher Buckel um die Richtung (a, b, c). */
export const buckel = (x: number, y: number, z: number, a: number, b: number, c: number, breit: number): number => { const l = Math.hypot(a, b, c); return Math.exp(-((x - a / l) ** 2 + (y - b / l) ** 2 + (z - c / l) ** 2) / (breit * breit)); };
/** Glatte Kurve durch Zeilen [Stelle, Werte…]; schreibt Spalte k. */
export function kurve(T: readonly (readonly number[])[], x: number, k = 1): number {
  let i = 0;
  while (i < T.length - 2 && x > T[i + 1]![0]!) i++;
  const a = T[Math.max(0, i - 1)]!, b = T[i]!, c = T[i + 1]!, d = T[Math.min(T.length - 1, i + 2)]!, h = c[0]! - b[0]!, t = Math.min(1, Math.max(0, (x - b[0]!) / h));
  const m0 = ((c[k]! - a[k]!) / (c[0]! - a[0]! || 1)) * h, m1 = ((d[k]! - b[k]!) / (d[0]! - b[0]! || 1)) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[k]! + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k]! + (t3 - t2) * m1;
}

export interface HautWerte {
  /** Metallanteil, 0 = Lack oder Kunststoff. */
  readonly metall?: number;
  /** Uniforms und Varyings beider Stufen. */
  pars?: string;
  vpars?: string;
  fpars?: string;
  /** Darf hp (Ort) und objectNormal ändern; akt sind die vier freien Werte der Ecke. */
  vertex?: string;
  /** Nach dem Anstrich: diffuseColor, lkRough. */
  farbe?: string;
  /** Eigenlicht: totalEmissiveRadiance; normal und vViewPosition sind da. */
  leuchten?: string;
  rauh?: number;
  /** Körnung des feinen Farbspiels in m. */
  korn?: number;
  uniforms?: Uni;
  einseitig?: boolean;
  /** Anteil des Dunstes: Riesen in der Ferne bleiben kräftiger als die Hügel hinter ihnen. */
  dunst?: number;
}

/** Anstrich der Bildwelt (Sonne, gebackenes Licht, Dunst) auf eigenen Netzen, mit Bewegung im Vertexshader. */
export function haut(b: Buehne, name: string, w: HautWerte): MeshStandardMaterial {
  const g = b.stueck((k) => k.box('dark', at(0, 0, 0, 0), 0, 1, 0, 1, 0, 1, '#ffffff'), new Group()), grund = (g.children[0] as Mesh).material as MeshStandardMaterial;
  const m = new MeshStandardMaterial({ name: `spektakel:${name}`, vertexColors: true, roughness: 1, side: w.einseitig ? FrontSide : DoubleSide });
  m.onBeforeCompile = (s, r) => {
    grund.onBeforeCompile(s, r);
    Object.assign(s.uniforms, w.uniforms);
    const v = `varying vec4 vAkt;\nvarying vec3 vRuhe;\n${w.pars ?? ''}\n`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 akt;\n${v}${w.vpars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3( normal );\nvec3 hp = position;\nvAkt = akt;\nvRuhe = position;\n{\n${w.vertex ?? ''}\n}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = hp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${v}`)
      .replace('void main() {', `${w.fpars ?? ''}\nvoid main() {`)
      .replace('( vLookP.xz + vLookP.yy ) / 3.1', `( vRuhe.xz + vRuhe.yy ) / ${(w.korn ?? 3).toFixed(2)}`)
      .replace(/lkRough = [\d.]+;/, `lkRough = ${(w.rauh ?? 0.6).toFixed(3)};\n${w.farbe ?? ''}`)
      .replace('#include <metalnessmap_fragment>', w.metall ? `float metalnessFactor = ${w.metall.toFixed(2)};` : '#include <metalnessmap_fragment>')
      .replace('#include <emissivemap_fragment>', w.leuchten ?? '')
      .replace('1e-3 ) ), lkF );', `1e-3 ) ), lkF * ${(w.dunst ?? 0.45).toFixed(3)} );`);
  };
  m.customProgramCacheKey = () => `spektakel:${name}${w.metall ? `:m${w.metall}` : ''}`;
  m.userData.look = true;
  // Umgebungslicht folgt dem Anstrich der Karte
  b.jeBild(() => { if (m.envMap !== grund.envMap) { m.envMap = grund.envMap; m.needsUpdate = true; } m.envMapIntensity = grund.envMapIntensity; });
  return m;
}

/** Reines Licht oder Schleier ohne Beleuchtung. Farbe ist schon mit Alpha malgenommen: Alpha 0 = nur heller, 1 = deckend. */
export function schein(name: string, uniforms: Uni, vertexShader: string, fragmentShader: string): ShaderMaterial {
  const m = new ShaderMaterial({
    name: `spektakel:${name}`, uniforms: { ...LOOK, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  m.userData.look = true;
  return m;
}

/** Netz auf die Bühne, ohne Schatten und ohne Sichtprüfung (die Bewegung kennt nur der Shader). */
export function stelle(b: Buehne, g: BufferGeometry, m: MeshStandardMaterial | ShaderMaterial, in_: Group = b.group, ordnung = 0): Mesh {
  const e = new Mesh(g, m);
  e.frustumCulled = false;
  e.renderOrder = ordnung;
  in_.add(e);
  return e;
}

/** Vervielfältigen: je Stück eigene Werte (Name, Zahl der Komponenten, Werte). */
export function viele(n: Netz, zahl: number, werte: Readonly<Record<string, readonly [number, Float32Array]>>): InstancedBufferGeometry {
  const g = n.geo(new InstancedBufferGeometry());
  g.instanceCount = zahl;
  for (const [k, [w, v]] of Object.entries(werte)) g.setAttribute(k, new InstancedBufferAttribute(v, w));
  return g;
}

/** Spritzer: mehrere Quellen, jede mit eigener Uhr. ort = x, y, z, Alter in s (unter 0 oder über 8 = still); art = Wurf m/s, Breite m/s, Tropfen m, Deckkraft. nah = Abstand zur Kamera, ab dem sie auftauchen. */
export function gischt(b: Buehne, quellen: number, je: number, farbe: string, seed: number, schwere = 9.8, nah: readonly [number, number] = [3, 12]): { ort: Vector4[]; art: Vector4[] } {
  const n = quellen * je, r = rng(seed), pos = new Float32Array(n * 3), z = new Float32Array(n * 4), ort = Array.from({ length: quellen }, () => new Vector4(0, 0, 0, -1)), art = Array.from({ length: quellen }, () => new Vector4(20, 5, 2, 1));
  for (let i = 0; i < n; i++) z.set([r(), r(), r(), Math.floor(i / je)], i * 4);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('zufall', new BufferAttribute(z, 4));
  const m = schein('gischt', { qOrt: { value: ort }, qArt: { value: art }, qFarbe: { value: new Color(farbe) }, qSchwere: { value: schwere } }, /* glsl */ `
    attribute vec4 zufall;
    uniform vec4 qOrt[ ${quellen} ];
    uniform vec4 qArt[ ${quellen} ];
    uniform float qSchwere;
    uniform vec2 lookView;
    varying float vA;
    varying float vR;
    varying vec3 vP;
    void main() {
      vec4 o = qOrt[ int( zufall.w ) ], f = qArt[ int( zufall.w ) ];
      float a = o.w - zufall.z * 0.28, v = f.x * ( 0.3 + 0.7 * pow( zufall.x, 1.6 ) ), w = zufall.y * 6.2832;
      float h = v * a - 0.5 * qSchwere * a * a, d = f.y * ( 0.12 + a * ( 0.35 + 0.65 * fract( zufall.x * 7.0 ) ) ) / ( 1.0 + a * 0.22 );
      vP = o.xyz + vec3( cos( w ) * d, h, sin( w ) * d );
      float leb = 2.0 * v / qSchwere;
      vA = o.w < 0.0 || a < 0.0 || a > leb ? 0.0 : f.w * smoothstep( 0.0, 0.12, a ) * ( 1.0 - smoothstep( 0.45, 1.0, a / leb ) );
      vR = zufall.x * 9.0 + zufall.y;
      vec4 p = viewMatrix * vec4( vP, 1.0 );
      vA *= smoothstep( ${nah[0].toFixed(1)}, ${nah[1].toFixed(1)}, - p.z );
      gl_Position = vA <= 0.0 ? vec4( 0.0, 0.0, 2.0, 1.0 ) : projectionMatrix * p;
      gl_PointSize = min( 420.0, f.z * ( 0.25 + 1.1 * pow( fract( zufall.y * 13.0 ), 3.0 ) + a * 0.3 ) * projectionMatrix[ 1 ][ 1 ] * 0.5 * lookView.y / max( 0.1, - p.z ) );
    }`, /* glsl */ `
    uniform sampler2D lookNoise;
    uniform vec3 qFarbe;
    varying float vA;
    varying float vR;
    varying vec3 vP;
    ${SKY_GLSL}
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float r = 1.0 - dot( q, q );
      if ( r <= 0.0 ) discard;
      float n = texture2D( lookNoise, gl_PointCoord * 0.23 + vec2( fract( vR * 0.37 ), fract( vR * 0.71 ) ) ).g;
      // Jeder Fleck ist ein Büschel Tropfen, in Flugrichtung gezogen
      float k = texture2D( lookNoise, gl_PointCoord * vec2( 1.5, 0.8 ) + vec2( fract( vR * 0.53 ), fract( vR * 0.29 ) ) ).r;
      float a = vA * smoothstep( 0.5, 0.78, r * 0.42 + n * 0.2 + k * 0.52 ) * smoothstep( 0.0, 0.35, r ) * 0.9;
      vec3 v = vP - cameraPosition;
      float d = length( v ), f = exp( - ( lookFogDensity * lookFogDensity * d * d + 0.00045 * max( d - 120.0, 0.0 ) ) );
      vec3 c = qFarbe * ( lookSkyMid * 0.3 + lookSkyHorizon * 0.35 + vec3( dot( lookSunGlow, vec3( 0.4 ) ) ) ) * ( 0.72 + 0.4 * n - 0.2 * q.y );
      gl_FragColor = vec4( mix( lookHaze( v / max( d, 1e-3 ) ), c, f ) * a, a );
    }`);
  const p = new Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  b.group.add(p);
  return { ort, art };
}

/** Schaumteppich auf dem Wasser: runde Scheibe, Ringe laufen nach außen. kraft über das Uniform zurückgegeben. */
export function schaum(b: Buehne, innen: number, aussen: number, y: number, in_?: Group): { mesh: Mesh; kraft: IUniform; zeit: IUniform } {
  const kraft = { value: 1 }, zeit = { value: 0 }, n = new Netz().gitter(6, 48, (u, v, o) => { const r = misch(innen, aussen, u); o.x = Math.sin(v * TAU) * r; o.z = Math.cos(v * TAU) * r; o.y = y; o.a = u; o.c.set('#ffffff'); }, true);
  const m = schein('schaum', { kraft, zeit }, 'attribute vec4 akt; varying float vU; varying vec3 vP; void main() { vU = akt.x; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }', /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float kraft;
    uniform float zeit;
    varying float vU;
    varying vec3 vP;
    ${SKY_GLSL}
    void main() {
      float a = texture2D( lookNoise, vP.xz / 23.0 + zeit * 0.02 ).g, b = texture2D( lookNoise, vP.xz / 6.1 - zeit * 0.03 ).r;
      float ring = 0.5 + 0.5 * sin( vU * 26.0 - zeit * 2.2 + a * 7.0 );
      float s = smoothstep( 0.5, 0.78, a * 0.45 + b * 0.4 + ring * 0.22 + 0.34 * ( 1.0 - vU ) - 0.12 ) * smoothstep( 0.0, 0.08, vU ) * ( 1.0 - smoothstep( 0.35, 1.0, vU ) ) * kraft;
      vec3 v = vP - cameraPosition;
      float d = length( v ), f = exp( - ( lookFogDensity * lookFogDensity * d * d + 0.00045 * max( d - 120.0, 0.0 ) ) );
      gl_FragColor = vec4( mix( lookHaze( v / max( d, 1e-3 ) ), lookSkyHorizon * 0.55 + lookSkyMid * 0.35 + lookSunGlow * 0.2, f ) * s, s );
    }`);
  return { mesh: stelle(b, n.geo(new BufferGeometry()), m, in_, 3), kraft, zeit };
}

/** Die Fahrflächen und Wände des Parks noch einmal als eine Lichthaut, einen Fingerbreit davor. */
export function lichthaut(built: BuiltLevel, abstand = 0.045): BufferGeometry {
  const pos: number[] = [], nrm: number[] = [];
  for (const p of built.parts) {
    if (p.material === 'boundary' || (p.role !== 'surface' && p.role !== 'wall')) continue;
    const P = p.geometry.getAttribute('position'), N = p.geometry.getAttribute('normal'), I = p.geometry.index, n = I ? I.count : P.count;
    for (let i = 0; i < n; i++) { const q = I ? I.getX(i) : i, x = N.getX(q), y = N.getY(q), z = N.getZ(q); pos.push(P.getX(q) + x * abstand, P.getY(q) + y * abstand, P.getZ(q) + z * abstand); nrm.push(x, y, z); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  return g;
}
export const LICHTHAUT_VS = 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); gl_Position.z -= 0.00002 * gl_Position.w; }';

// --- Der Krake erwacht ----------------------------------------------------------------------------------------------------------

const MEER = -2.1, ARME = 8, KN = 20;
type Armart = 'schlag' | 'boot' | 'reif' | 'fern';
interface Arm { readonly x: number; readonly z: number; readonly az: number; readonly L: number; readonly R: number; readonly art: Armart; readonly p: number; readonly los: number }
const KX = -70, KZ = 22;
/** Vier Arme schlagen aufs Wasser, einer hält das Boot, einer schwingt den Leuchtreif, der Rest hat sich unter der Insel durchgewühlt. */
const ARM: readonly Arm[] = [
  { x: KX - 12, z: KZ - 1, az: -1.6, L: 58, R: 4.2, art: 'schlag', p: 0, los: 1.1 },
  { x: KX - 9, z: KZ + 9, az: -0.72, L: 56, R: 4.2, art: 'schlag', p: 4, los: 1.3 },
  { x: KX + 1, z: KZ + 13, az: 0.02, L: 58, R: 4.2, art: 'schlag', p: 2, los: 0.9 },
  { x: KX + 11, z: KZ + 11, az: 0.6, L: 92, R: 3.9, art: 'boot', p: 0, los: 1.0 },
  { x: KX + 2, z: KZ - 15, az: 2.9, L: 72, R: 3.8, art: 'reif', p: 0, los: 1.2 },
  { x: 74, z: -62, az: 0.15, L: 104, R: 5.6, art: 'fern', p: 1, los: 0.2 },
  { x: 222, z: 66, az: -1.6, L: 112, R: 6, art: 'fern', p: 3, los: 0.35 },
  { x: 122, z: 190, az: 3.3, L: 104, R: 5.6, art: 'fern', p: 5, los: 0.5 },
];

const KRAKENHAUT = /* glsl */ `
  uniform vec3 hautP[ 6 ];
  uniform float uFront;
  uniform float uT;
  uniform float uPuls;
`;

function krake(b: Buehne): () => void {
  const knoten = Array.from({ length: ARME * KN }, () => new Vector4()), quer = Array.from({ length: ARME }, () => new Vector3());
  const hautP = Array.from({ length: 6 }, () => new Color()), U = { hautP: { value: hautP }, uFront: { value: 0 }, uT: { value: 0 }, uPuls: { value: 0 }, knoten: { value: knoten }, quer: { value: quer } };
  // akt: a = Stelle am Arm 0..1, b = Nummer des Arms (-1 = Kopf), d = Saugnapf, e = Bauchseite
  const m = haut(b, 'krake', {
    pars: KRAKENHAUT, uniforms: U, rauh: 0.34, korn: 5,
    vpars: `uniform vec4 knoten[ ${ARME * KN} ];\nuniform vec3 quer[ ${ARME} ];`,
    vertex: /* glsl */ `
      if ( akt.y > -0.5 ) {
        float s = akt.x * ${(KN - 1).toFixed(1)};
        int i = int( min( floor( s ), ${(KN - 2).toFixed(1)} ) ), o = int( akt.y + 0.5 ) * ${KN};
        float f = s - float( i );
        vec4 p1 = knoten[ o + i ], p2 = knoten[ o + i + 1 ], p0 = i > 0 ? knoten[ o + i - 1 ] : p1 * 2.0 - p2, p3 = i < ${KN - 2} ? knoten[ o + i + 2 ] : p2 * 2.0 - p1;
        vec4 a = 2.0 * p1, bb = p2 - p0, c = 2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3, d = 3.0 * p1 - p0 - 3.0 * p2 + p3;
        vec4 q = 0.5 * ( a + f * ( bb + f * ( c + f * d ) ) );
        vec3 T = normalize( ( bb + f * ( 2.0 * c + 3.0 * f * d ) ).xyz ), B = quer[ int( akt.y + 0.5 ) ];
        B = normalize( B - T * dot( B, T ) );
        vec3 N = cross( T, B );
        hp = q.xyz + q.w * ( B * position.x + N * position.y + T * position.z );
        objectNormal = B * normal.x + N * normal.y + T * normal.z;
      } else {
        hp *= 1.0 + 0.028 * sin( uT * 1.7 - position.y * 0.16 ) * smoothstep( 4.0, 20.0, position.y );
      }`,
    farbe: /* glsl */ `
      bool arm = vAkt.y > -0.5;
      vec2 fl = arm ? vec2( vAkt.x * 26.0, atan( vRuhe.x, vRuhe.y ) * 1.15 ) : vec2( vAkt.x * 17.0, vRuhe.y * 0.42 );
      float grob = texture2D( lookNoise, fl * 0.045 + vec2( 0.13 * vAkt.y, uT * 0.008 ) ).g, fein = texture2D( lookNoise, fl * 0.31 ).r;
      float welle = 0.5 + 0.5 * sin( fl.x * 0.35 + fl.y * 0.5 - uT * 1.3 + grob * 5.0 );
      // Neue Farbe läuft als Welle über den Körper, vom Scheitel in die Armspitzen
      float fr = smoothstep( 0.0, 0.22, uFront * 1.6 - ( arm ? 0.35 + vAkt.x * 0.8 : 0.5 - vRuhe.y * 0.012 ) - fein * 0.16 );
      vec3 hautA = mix( hautP[ 0 ], hautP[ 3 ], fr ), hautB = mix( hautP[ 1 ], hautP[ 4 ], fr ), hautL = mix( hautP[ 2 ], hautP[ 5 ], fr );
      vec3 kh = mix( hautA, hautB, smoothstep( 0.2, 0.8, welle * 0.62 + grob * 0.4 - 0.05 ) );
      // Leuchtringe wie beim Blauringkraken: Flecken in versetzten Zellen, dunkler Hof, helle Linie
      float ring = 0.0, hof = 0.0;
      for ( int i = -1; i <= 1; i++ ) for ( int j = -1; j <= 1; j++ ) {
        vec2 z = floor( fl ) + vec2( float( i ), float( j ) ), h = vec2( lkHash( z ), lkHash( z + 7.7 ) );
        float gr = 0.16 + 0.3 * h.x, d = length( ( fl - z - 0.2 - 0.6 * h ) * vec2( 1.0, 0.9 ) ) + ( fein - 0.5 ) * 0.14;
        ring = max( ring, smoothstep( 0.075, 0.02, abs( d - gr ) ) * step( 0.3, h.y ) );
        hof = max( hof, smoothstep( gr + 0.16, gr - 0.02, d ) * step( 0.3, h.y ) );
      }
      ring *= 1.0 - vAkt.w; hof *= 1.0 - vAkt.w;
      kh = mix( kh, kh * 0.38, hof );
      kh = mix( kh, mix( hautB, vec3( 0.96, 0.8, 0.74 ), 0.55 ), vAkt.w * 0.8 );
      diffuseColor.rgb = kh * ( 0.72 + 0.56 * fein );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.95, 0.72, 0.72 ), vAkt.z );
      lkRough = mix( 0.3, 0.5, fein );`,
    leuchten: /* glsl */ `{
      float rand = pow( max( 0.0, 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ) ), 2.6 );
      totalEmissiveRadiance += hautL * ( vAkt.z * ( 0.5 + 0.75 * uPuls ) + ring * ( 0.25 + 0.75 * welle ) ) + mix( hautB, hautL, 0.5 ) * rand * 0.5 + kh * 0.07;
    }`,
  });

  // Acht Arme in einem Netz: Rohr mit abgeflachtem Bauch, zwei Reihen Saugnäpfe
  const n = new Netz();
  ARM.forEach((_, j) => {
    const z0 = n.pos.length;
    n.gitter(76, 16, (u, v, o) => { const w = v * TAU, s = Math.sin(w), c = Math.cos(w); o.x = s; o.y = c < 0 ? c * 0.72 : c; o.z = u * 20; o.a = u; o.b = j; o.d = 0; o.e = weich(0.1, -0.5, c); }, true);
    for (let i = z0 + 2; i < n.pos.length; i += 3) n.pos[i] = 0;
    for (let i = 0; i < 34; i++) for (const e of [-1, 1]) {
      const u = 0.1 + 0.86 * Math.pow(i / 34, 0.85), g = 0.33 - 0.06 * (i / 34);
      n.gitter(3, 9, (p, v, o) => {
        // Napf: wulstiger Ring mit Mulde
        const w = v * TAU, r = [0.95, 1.1, 0.75, 0.05][Math.round(p * 3)]! * g, h = [0.55, 0.92, 1.0, 0.8][Math.round(p * 3)]!;
        o.x = e * 0.43 + Math.sin(w) * r; o.z = Math.cos(w) * r * 1.05; o.y = -0.34 - h * 0.42; o.a = u; o.b = j; o.d = p > 0.5 ? 1 : 0.25; o.e = 1;
      }, true);
    }
  });
  stelle(b, n.geo(new BufferGeometry()), m);

  // Kopf: Mantel lehnt nach hinten, Augenwülste, Schürze zwischen den Armen
  const PROFIL = [[-6, 23, 1], [-1, 17.5, 1], [3, 12.6, 1], [7, 10, 1], [12, 9.6, 0.6], [17, 11, -1.4], [23, 13.4, -4], [30, 13.6, -7], [36, 10.4, -9.4], [40, 6, -10.6], [42.4, 0.01, -11.2]];
  const kopf = new Group();
  b.group.add(kopf);
  const k = new Netz().gitter(64, 64, (u, v, o) => {
    const y = misch(42.4, -6, u), a = v * TAU + Math.PI, sx = Math.sin(a), cz = Math.cos(a), unten = weich(9, -2, y);
    let r = kurve(PROFIL, y, 1) * (1 + 0.13 * Math.cos(a * 8) * unten);
    for (const e of [-1, 1]) { const d = Math.atan2(Math.sin(a - e * 0.86), Math.cos(a - e * 0.86)); r += 4.4 * Math.exp(-((d / 0.42) ** 2) - ((y - 15.2) / 4.4) ** 2); }
    // Warzen und Falten
    r += 0.3 * Math.sin(a * 11 + y * 0.7) * Math.sin(y * 1.1 + a * 3) * weich(4, 14, y) + 0.5 * Math.max(0, Math.sin(a * 5 + 1.2) * Math.sin(y * 0.42)) * weich(18, 26, y);
    o.x = sx * r * 1.06; o.z = cz * r + kurve(PROFIL, y, 2); o.y = y; o.a = v; o.b = -1; o.d = 0; o.e = 0;
  }, true);
  stelle(b, k.geo(new BufferGeometry()), m, kopf);

  // Augen: bernsteinfarbene Iris mit liegendem Schlitz, Lid klappt zu
  const augenhaut = haut(b, 'auge', { rauh: 0.06, korn: 9, farbe: /* glsl */ `
      vec3 ar = normalize( vRuhe );
      float aw = acos( min( 1.0, ar.z ) ), as = length( vec2( max( 0.0, abs( ar.x ) - 0.34 ), ar.y * 1.45 + 0.1 * cos( ar.x * 5.0 ) - 0.06 ) ), af = fwidth( as ) + 0.004;
      float strahl = 0.5 + 0.5 * sin( atan( ar.y, ar.x ) * 34.0 + 3.0 * sin( aw * 9.0 ) );
      vec3 iris = mix( vec3( 1.0, 0.62, 0.05 ), vec3( 0.95, 0.2, 0.02 ), strahl * smoothstep( 0.25, 0.95, aw ) * 0.8 );
      iris = mix( iris, vec3( 1.0, 0.9, 0.35 ), smoothstep( 0.3, 0.05, as - 0.2 ) * 0.7 );
      iris = mix( iris, vec3( 0.3, 0.03, 0.02 ), smoothstep( 0.86, 0.98, aw ) );
      float pup = smoothstep( 0.2 - af, 0.2 + af, as );
      diffuseColor.rgb = mix( vec3( 0.004 ), iris, pup );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.02, 0.06 ), smoothstep( 0.97, 1.01, aw ) );`,
    leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * 0.75;\ntotalEmissiveRadiance += vec3( 1.0, 0.95, 0.85 ) * 1.6 * smoothstep( 0.17, 0.12, distance( normalize( vRuhe ), normalize( vec3( -0.42, 0.42, 0.8 ) ) ) );' });
  const auge = new Netz().gitter(24, 32, kugel((_x, _y, _z, o) => { o.a = 0; return 3.5; }), true).geo(new BufferGeometry());
  const lid = new Netz().gitter(12, 26, (u, v, o) => { const a = u * 1.62, w = v * TAU; o.x = Math.sin(a) * Math.sin(w) * 3.86; o.y = Math.cos(a) * 3.86; o.z = Math.sin(a) * Math.cos(w) * 3.86; o.a = v; o.b = -1; o.d = 0; o.e = 0.75; }, true).geo(new BufferGeometry());
  const A = [-1, 1].map((e) => {
    const g = new Group(), i = new Group();
    g.position.set(e * 10.4, 15.6, 8.6);
    g.rotation.y = e * 0.6;
    kopf.add(g);
    g.add(i);
    stelle(b, auge, augenhaut, i);
    const l = stelle(b, lid, m, g), l2 = stelle(b, lid, m, g);
    return { g, i, l, l2 };
  });

  // Boot im Griff, Leuchtreif, Gischt, Schaum
  const boot = b.stueck((q) => {
    longboat(q, at(0, 0, 0, 0), { len: 9, tint: '#c9502f', band: '#ffd23f' });
    for (const [z, c] of [[-2.6, '#e8c547'], [-0.4, '#3fb0a8'], [1.6, '#e0558a']] as const) { q.tube('cloth', [[0, 0.5, z], [0, 1.1, z]], [0.2, 0.15], 7, c); ball(q, [0, 1.32, z], 0.15, '#9a6a48'); for (const e of [-1, 1]) q.tube('paint', [[e * 0.16, 1.05, z], [e * 0.34, 1.5, z], [e * 0.3, 1.95, z]], 0.05, 5, '#9a6a48'); }
    q.halo([0, 2.4, 3], 2.4, '#ffd08a', 0.9); ball(q, [0, 2.4, 3], 0.16, '#ffd08a', 'glow');
  });
  boot.scale.setScalar(2.2);
  const reif = b.stueck((q) => {
    const p = Array.from({ length: 41 }, (_, i): [number, number, number] => [Math.cos((i / 40) * TAU) * 5.4, Math.sin((i / 40) * TAU) * 5.4, 0]);
    q.tube('glow', p.slice(0, 21), 0.34, 8, [0.3, 1.5, 1.5], { cap: false }); q.tube('glow', p.slice(20), 0.34, 8, [1.6, 0.35, 1.1], { cap: false });
    for (let i = 0; i < 40; i += 4) q.halo(p[i]!, 3.6, i < 20 ? '#4fe8ff' : '#ff5fc0', 0.7);
  });
  const G = gischt(b, 9, 300, '#ffffff', 91), S = schaum(b, 9, 46, MEER + 0.12);
  S.mesh.position.set(KX, 0, KZ);

  const PAL = [['#8a1f4f', '#ff6a3c', '#ffb14a'], ['#3a1f8a', '#e04fae', '#5fe8ff'], ['#0f5a78', '#3fd0a8', '#ff8fe0'], ['#a02818', '#ffb03c', '#6ff0ff']].map((p) => p.map((c) => new Color(c)));
  const p = new Vector3(), T = new Vector3(), B = new Vector3(), Nn = new Vector3(), q = new Quaternion(), M = new Matrix4();
  // Takt eines schlagenden Arms (8 Schläge): liegt, hebt sich, winkt, holt aus, klatscht genau auf den Schlag
  const liegt = (f: number): number => { const x = mod(f, 8); return x < 0.9 ? 1 - 0.16 * Math.sin(x * 7) * Math.exp(-x * 4) : x < 3 ? 1 - weich(0.9, 3, x) : x > 7.45 ? ((x - 7.45) / 0.55) ** 2.2 : 0; };
  const holt = (f: number): number => { const x = mod(f, 8); return weich(5.6, 7.3, x) * (1 - weich(7.45, 7.9, x)); };

  b.jeBild((t) => {
    const s = RUMMEL.seit, ab = abgang(4.2), beben = RUMMEL.schlag;
    U.uT.value = t;
    U.uPuls.value = beben;
    // Hautfarbe: alle 5 s in eine andere Stimmung
    const w = s / 5, i0 = Math.floor(w) % 4, i1 = (i0 + 1) % 4, f = weich(0.5, 1, w - Math.floor(w));
for (let i = 0; i < 3; i++) { hautP[i]!.copy(PAL[i0]![i]!); hautP[i + 3]!.copy(PAL[i1]![i]!); }
    U.uFront.value = f;

    ARM.forEach((a, j) => {
      const da = Math.min(1.06, feder(s - a.los, 1.7, 3.4)) * ab, sinA = Math.sin(a.az), cosA = Math.cos(a.az), ds = a.L / (KN - 1), takt = RUMMEL.takt + a.p;
      B.set(cosA, 0, -sinA);
      quer[j]!.copy(B);
      p.set(a.x, (a.art === 'fern' ? -2 : MEER - 3) - (1 - da) * a.L * 1.02, a.z);
      for (let i = 0; i < KN; i++) {
        const u = i / (KN - 1), R = a.R * (0.1 + 0.9 * Math.pow(1 - u, 0.82)) * (1 + 0.35 * Math.exp(-u * 14));
        let th: number;
        if (a.art === 'schlag') {
          // Die Spitze kommt nach: Peitsche
          const l = liegt(takt - u * 0.45), h = holt(takt - u * 0.35), wink = 0.1 + 0.6 * Math.sin(t * 1.1 + j * 1.7 - u * 4) * (0.25 + u) + 2.4 * u ** 4;
          th = misch(misch(wink, -0.35 - 1.1 * u * u, h), u < 0.05 ? 0.5 : 1.98 - 0.4 * weich(0.75, 1, u), l);
        } else if (a.art === 'boot') th = 0.26 + 0.2 * Math.sin(t * 0.8 - u * 2) * u + 0.12 * beben * u + (u > 0.6 ? ((u - 0.6) / 0.4) * TAU * 1.35 : 0);
        else if (a.art === 'reif') th = 0.25 * Math.sin(t * 1.3 - u * 2.4) + 0.5 * u * Math.sin(t * 0.7);
        else th = 0.04 + 0.34 * Math.sin(t * 0.8 + j * 2 - u * 2.6) * (0.3 + u) + (0.85 + 0.5 * Math.sin(t * 1.1 + j)) * weich(0.25, 0.8, u) + 1.7 * weich(0.7, 1, u) + 0.14 * beben * u;
        const seit = Math.sin(t * 0.75 + j * 1.9 - u * 3.4) * u * (a.art === 'boot' ? 0.05 : 0.32) + (a.art === 'boot' && u > 0.6 ? 0.42 : 0);
        if (i > 0) { const c = Math.sin(th) * ds, h = Math.cos(th) * ds, e = seit * ds; p.x += sinA * c + B.x * e; p.z += cosA * c + B.z * e; p.y += h; }
        const y = a.art === 'schlag' && da > 0.8 && i > 3 ? Math.max(p.y, MEER + R * 0.3) : p.y;
        if (a.art === 'schlag' && y !== p.y) p.y = y;
        knoten[j * KN + i]!.set(p.x, y, p.z, R);
      }
      // Gischt: drei Schlagarme, Auftauchen aller Arme
      const x = mod(takt, 8), g = G.ort[j]!, ga = G.art[j]!, auf = s - a.los;
      if (a.art === 'schlag' && s > 3.4 && ab > 0.5) {
        const e = knoten[j * KN + 11]!;
        g.set(e.x, MEER, e.z, x * 0.62); ga.set(23, 13, 1.7, 1);
      } else { g.set(a.x, a.art === 'fern' ? 0 : MEER, a.z, ab < 1 ? (1 - ab) * 3 : auf); ga.set(a.art === 'fern' ? 30 : 26, 12, 2.2, 0.9); }
    });
    // Zweiter Spritzer je Schlag weiter außen, und die große Säule beim Auftauchen
    G.ort[8]!.set(KX, MEER, KZ, s < 6 ? s - 0.7 : ab < 1 ? (1 - ab) * 4 : -1); G.art[8]!.set(34, 22, 2.8, 1);

    // Kopf
    const da = Math.min(1.1, feder(s - 0.7, 2.1, 3.6)) * ab, yaw = Math.atan2(RUMMEL.x - KX, RUMMEL.z - KZ);
    kopf.position.set(KX, MEER - 2.5 - (1 - da) * 62 + Math.sin(t * 0.9) * 0.9 + beben * 0.7, KZ);
    kopf.rotation.set(0.05 * Math.sin(t * 0.7) + 0.05 * beben, yaw + 0.12 * Math.sin(t * 0.45), 0.06 * Math.sin(RUMMEL.takt * Math.PI), 'YXZ');
    kopf.scale.setScalar(1.3 + 0.012 * beben);
    kopf.updateMatrixWorld(true);
    const blinz = mod(t, 4.7), zu = blinz < 0.5 ? Math.sin((blinz / 0.5) * Math.PI) : 0;
    for (const { g, i, l, l2 } of A) {
      p.set(RUMMEL.x, RUMMEL.y + 1.2, RUMMEL.z);
      g.worldToLocal(p).normalize();
      const y = Math.max(-0.62, Math.min(0.62, Math.atan2(p.x, Math.max(0.05, p.z)))), h = Math.max(-0.5, Math.min(0.45, Math.asin(Math.max(-1, Math.min(1, p.y)))));
      i.rotation.set(-h, y, 0, 'YXZ');
      l.rotation.x = misch(-0.72, 0.62, zu) - 0.1 * RUMMEL.wild;
      l2.rotation.x = Math.PI + misch(0.62, -0.55, zu);
    }

    // Boot sitzt in der Schlinge am Armende, Reif kreist um die Spitze
    const b0 = knoten[3 * KN + 13]!, b1 = knoten[3 * KN + 17]!;
    p.set((b0.x + b1.x) / 2, (b0.y + b1.y) / 2, (b0.z + b1.z) / 2);
    B.copy(quer[3]!);
    boot.position.copy(p);
    boot.position.y -= 1.2;
    boot.rotation.set(0.1 * Math.sin(t * 1.3), Math.atan2(B.x, B.z), 0.14 * Math.sin(t * 0.9) + 0.12 * beben, 'YXZ');
    const r0 = knoten[4 * KN + 14]!, r1 = knoten[4 * KN + 15]!;
    T.set(r1.x - r0.x, r1.y - r0.y, r1.z - r0.z).normalize();
    B.copy(quer[4]!).addScaledVector(T, -B.dot(T)).normalize();
    Nn.crossVectors(T, B);
    const dreh = RUMMEL.takt * Math.PI, ex = Math.cos(dreh) * 4.3, ey = Math.sin(dreh) * 4.3;
    q.setFromRotationMatrix(M.makeBasis(B, Nn, T));
    reif.quaternion.copy(q);
    reif.position.set(r0.x + B.x * ex + Nn.x * ey, r0.y + B.y * ex + Nn.y * ey, r0.z + B.z * ex + Nn.z * ey);
    boot.visible = reif.visible = ab > 0.02 && s > 0.6;
    S.zeit.value = t;
    S.kraft.value = weich(0.4, 2, s) * misch(0.2, 1, ab);
  });
  return () => undefined;
}

// --- Der Mond legt auf ----------------------------------------------------------------------------------------------------------

const KACHEL = /* glsl */ `
  /** Spiegelkachel in Richtung d: Mitte der Kachel (xyz) und Abstand zur Fuge (w). */
  vec4 kachel( vec3 d, float n ) {
    float b = acos( clamp( d.y, -1.0, 1.0 ) ) / 3.14159 * n, r = floor( b ), m = ( r + 0.5 ) / n * 3.14159;
    float k = max( 3.0, floor( sin( m ) * n * 2.0 ) ), a = ( atan( d.x, d.z ) / 6.28318 + 0.5 ) * k, s = floor( a ), w = ( ( s + 0.5 ) / k - 0.5 ) * 6.28318;
    vec2 f = abs( fract( vec2( a, b ) ) - 0.5 );
    return vec4( sin( m ) * sin( w ), cos( m ), sin( m ) * cos( w ), 0.5 - max( f.x, f.y ) );
  }
  float wurf( vec3 p ) { return fract( sin( dot( floor( p * 91.0 ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
  vec3 drehe( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( c * v.x + s * v.z, v.y, c * v.z - s * v.x ); }
  vec3 bunt( float h ) { return h < 0.2 ? vec3( 1.0, 0.25, 0.6 ) : h < 0.4 ? vec3( 0.2, 0.8, 1.0 ) : h < 0.6 ? vec3( 1.0, 0.7, 0.2 ) : h < 0.8 ? vec3( 0.55, 0.35, 1.0 ) : vec3( 0.95, 0.95, 0.85 ); }
`;

function mondDJ(b: Buehne, built: BuiltLevel): () => void {
  const M0 = new Vector3(), mp = new Vector3(), U = { uMond: { value: mp }, uDreh: { value: 0 }, uKlapp: { value: 0 }, uAn: { value: 0 }, uPuls: { value: 0 }, uT: { value: 0 }, uFahrer: { value: new Vector3() } };
  const R = 24;
  // Kugel: oben beginnend klappt die Mondhaut zu Spiegelkacheln um
  const kg = new Netz().gitter(32, 52, kugel((_x, _y, _z, o) => { o.c.set('#ffffff'); return 1; }), true).geo(new BufferGeometry());
  const mk = schein('spiegelmond', U, 'varying vec3 vD; varying vec3 vP; void main() { vD = position; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }', /* glsl */ `
    uniform float uDreh, uKlapp, uPuls, uT;
    uniform sampler2D lookNoise;
    varying vec3 vD;
    varying vec3 vP;
    ${SKY_GLSL}
    ${KACHEL}
    void main() {
      vec3 n = normalize( vD ), d = drehe( n, - uDreh ), v = normalize( vP - cameraPosition );
      vec4 k = kachel( d, 24.0 );
      float h = wurf( k.xyz ), um = smoothstep( 0.0, 0.16, uKlapp * 1.35 - ( 0.5 - 0.5 * k.y ) - h * 0.12 );
      // Mond
      vec3 g = d * d * d * d;
      g /= g.x + g.y + g.z;
      float g1 = dot( g, vec3( texture2D( lookNoise, d.yz * 0.21 ).g, texture2D( lookNoise, d.xz * 0.21 + 0.3 ).g, texture2D( lookNoise, d.xy * 0.21 + 0.6 ).g ) ), g2 = dot( g, vec3( texture2D( lookNoise, d.yz * 0.8 ).r, texture2D( lookNoise, d.xz * 0.8 ).r, texture2D( lookNoise, d.xy * 0.8 ).r ) );
      vec3 mond = vec3( 1.0, 0.88, 0.62 ) * ( 0.62 + 0.45 * smoothstep( 0.3, 0.62, g1 ) + 0.22 * ( g2 - 0.5 ) ) * ( 0.75 + 0.25 * abs( dot( n, v ) ) );
      // Spiegel: jede Kachel ist eben und leicht verkippt
      vec3 kn = normalize( drehe( k.xyz, uDreh ) + ( vec3( h, fract( h * 7.0 ), fract( h * 13.0 ) ) - 0.5 ) * 0.09 );
      vec3 r = reflect( v, kn );
      vec3 sp = r.y > 0.0 ? lookSky( r ) : mix( lookHaze( r ), vec3( 0.05, 0.04, 0.12 ), smoothstep( 0.0, -0.5, r.y ) );
      vec3 q = drehe( r, uT * 0.35 );
      float st = pow( max( 0.0, sin( atan( q.x, q.z ) * 3.0 ) * sin( q.y * 5.0 + 1.0 ) ), 5.0 );
      sp = sp * 0.75 + bunt( fract( floor( atan( q.x, q.z ) * 0.955 + 3.0 ) * 0.37 + 0.1 ) ) * st * ( 1.5 + 1.1 * uPuls ) + bunt( fract( h * 5.0 ) ) * 0.1;
      sp += vec3( 1.0, 0.92, 0.75 ) * pow( max( 0.0, dot( r, lookSunDir ) ), 40.0 ) * 3.0;
      sp *= smoothstep( 0.02, 0.07, k.w ) * 0.92 + 0.08;
      sp += vec3( 0.7, 0.5, 1.0 ) * 0.22 * pow( max( 0.0, 1.0 - abs( dot( n, v ) ) ), 3.0 );
      gl_FragColor = vec4( mix( mond, sp, um ), 1.0 );
    }`);
  mk.transparent = false;
  mk.depthWrite = true;
  const gross = stelle(b, kg, mk), klein = stelle(b, kg, mk);
  klein.position.set(MOND.x, MOND.y, MOND.z);
  klein.scale.setScalar(MOND.r * 1.022);

  // Kopfhörer, Plattenteller mit Tonarm: der Mond ist der DJ
  const hoerer = b.stueck((k) => {
    const bogen = Array.from({ length: 25 }, (_, i): [number, number, number] => { const a = (i / 24 - 0.5) * 3.3; return [Math.sin(a) * R * 1.1, Math.cos(a) * R * 1.13, 0]; });
    k.tube('paint', bogen, 1.5, 12, '#2a1c4a'); k.tube('glow', bogen.map((p): [number, number, number] => [p[0] * 1.055, p[1] * 1.055, 0]), 0.36, 6, [0.25, 1.2, 1.5], { cap: false });
    for (const e of [-1, 1]) {
      k.tube('cloth', [[e * R * 0.93, -1, 0], [e * R * 1.05, -1, 0]], 8.2, 26, '#ff4f8a');
      k.tube('paint', [[e * R * 1.05, -1, 0], [e * R * 1.2, -1, 0], [e * R * 1.24, -1, 0]], [8, 7, 5.4], 26, '#2a1c4a');
      const ring = Array.from({ length: 33 }, (_, i): [number, number, number] => [e * R * 1.2, -1 + Math.cos((i / 32) * TAU) * 7.1, Math.sin((i / 32) * TAU) * 7.1]);
      k.tube('glow', ring, 0.42, 6, [1.5, 0.4, 1.1], { cap: false });
      k.halo([e * R * 1.24, -1, 0], 15, '#ff5fb0', 0.35);
    }
  });
  const teller = [-1, 1].map((e) => {
    const g = new Group(), dreh = b.stueck((k) => {
      k.tube('paint', [[0, -0.35, 0], [0, 0.35, 0]], 11, 44, '#15121c');
      for (const r of [9.8, 8.6, 7.4, 6.2]) k.tube('paint', Array.from({ length: 45 }, (_, i): [number, number, number] => [Math.cos((i / 44) * TAU) * r, 0.36, Math.sin((i / 44) * TAU) * r]), 0.13, 4, '#4a4260', { cap: false });
      k.tube('glow', [[0, 0.3, 0], [0, 0.6, 0]], 3.9, 28, e < 0 ? [1.2, 0.35, 0.7] : [0.25, 0.9, 1.1]);
      k.box('paint', at(0, 0, 0, 0), -0.5, 0.5, 0.6, 0.7, 0.9, 3.4, '#fff4dc'); ball(k, [0, 0.7, 0], 0.5, '#fff4dc');
      k.tube('glow', Array.from({ length: 45 }, (_, i): [number, number, number] => [Math.cos((i / 44) * TAU) * 11, 0, Math.sin((i / 44) * TAU) * 11]), 0.24, 5, e < 0 ? [1.5, 0.4, 1.1] : [0.25, 1.2, 1.5], { cap: false });
    }, g), arm = b.stueck((k) => { k.tube('galv', [[0, 1, 0], [-2, 1.6, 6], [-5.2, 1, 9.4]], 0.24, 7, '#e8e4f0'); k.block('paint', -5.4, 0.7, 9.8, 1.2, 0.6, 2, '#ff4f8a', -30); k.tube('paint', [[0, -0.5, 0], [0, 1.3, 0]], 1.2, 12, '#2a1c4a'); }, g);
    arm.position.set(9.6, 0, -8.6);
    b.group.add(g);
    return { g, dreh, arm, e };
  });

  // Lichtflecken: jede Kachel wirft ihren Fleck, gerechnet auf Park, Dächer und Meer
  const flecken = /* glsl */ `
    uniform vec3 uMond;
    uniform float uDreh, uAn, uPuls;
    varying vec3 vP;
    varying vec3 vN;
    ${KACHEL}
    void main() {
      vec3 l = vP - uMond;
      float e = length( l );
      vec3 w = l / e, d = drehe( w, - uDreh );
      vec4 k = kachel( d, 24.0 );
      float h = wurf( k.xyz + 0.4 ), a = smoothstep( 0.4, 0.2, distance( d, k.xyz ) * 24.0 / 3.6 ) * step( 0.34, h );
      a *= sqrt( max( 0.0, - dot( normalize( vN ), w ) ) ) * ( 1.0 - smoothstep( 120.0, 300.0, e ) );
      gl_FragColor = vec4( bunt( fract( h * 9.0 ) ) * a * uAn * ( 0.4 + 0.16 * uPuls ), 0.0 );
    }`;
  stelle(b, lichthaut(built), schein('flecken', U, LICHTHAUT_VS, flecken), undefined, 2);
  const see = new BufferGeometry();
  see.setAttribute('position', new BufferAttribute(new Float32Array([-330, MEER + 0.12, -260, 24, MEER + 0.12, -260, 24, MEER + 0.12, 330, -330, MEER + 0.12, 330]), 3));
  see.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  see.setIndex([0, 2, 1, 0, 3, 2]);
  stelle(b, see, schein('flecken', U, LICHTHAUT_VS, flecken), undefined, 2);

  // Weiche Strahlen: Bänder, die sich zur Kamera drehen
  const STR = 26, sr = rng(17), sn = new Netz();
  for (let i = 0; i < STR; i++) { const a = (i / STR) * TAU * 3.09, h = -0.12 - sr() * 0.8, c = new Color(['#ff5fb0', '#4fd8ff', '#ffc04a', '#a47aff', '#fff0cc'][i % 5]); sn.gitter(1, 1, (u, v, o) => { o.x = u; o.y = v * 2 - 1; o.z = 0; o.c.copy(c); o.a = a; o.b = h; o.d = 0.6 + sr() * 0; o.e = 3.2 + (i % 3) * 1.2; }); }
  stelle(b, sn.geo(new BufferGeometry()), schein('strahlen', U, /* glsl */ `
    attribute vec4 akt;
    attribute vec3 color;
    uniform vec3 uMond;
    uniform float uDreh;
    varying vec2 vQ;
    varying vec3 vC;
    varying float vK;
    void main() {
      float a = akt.x + uDreh * 0.8, h = akt.y + 0.1 * sin( uDreh * 1.3 + akt.x * 3.0 ), c = sqrt( max( 0.0, 1.0 - h * h ) );
      vec3 d = vec3( sin( a ) * c, h, cos( a ) * c ), p = uMond + d * ( 22.0 + position.x * 210.0 );
      vec3 q = normalize( cross( d, p - cameraPosition ) );
      p += q * position.y * ( 1.2 + position.x * akt.w * 3.4 );
      vQ = position.xy;
      vC = color;
      vec3 zu = normalize( cameraPosition - uMond );
      vK = 1.0 - smoothstep( 0.9, 0.985, abs( dot( d, zu ) ) );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`, /* glsl */ `
    uniform float uAn, uPuls;
    varying vec2 vQ;
    varying vec3 vC;
    varying float vK;
    void main() {
      float r = 1.0 - vQ.y * vQ.y;
      gl_FragColor = vec4( vC * r * r * smoothstep( 0.0, 0.05, vQ.x ) * pow( max( 0.0, 1.0 - vQ.x ), 1.5 ) * vK * uAn * ( 0.2 + 0.16 * uPuls ), 0.0 );
    }`), undefined, 7);

  // Quallen: Glocke, Saum, Fäden, Mundarme; steigen aus dem Meer und schweben pumpend zwischen den Dächern
  const Q = 58, qr = rng(77), qn = new Netz();
  qn.gitter(8, 16, (u, v, o) => { const a = u * 1.75, w = v * TAU, r = Math.sin(a) * (1 + 0.05 * Math.cos(w * 8) * u * u); o.x = Math.sin(w) * r; o.z = Math.cos(w) * r; o.y = Math.cos(a) * 0.82; o.a = u; o.b = 0; o.d = 0.5 + 0.5 * Math.cos(w * 8); o.e = 0; o.c.set('#ffffff'); }, true);
  qn.gitter(4, 8, (u, v, o) => { const a = u * 2.6, w = v * TAU, r = Math.sin(a) * 0.42 * (1 + 0.25 * Math.cos(w * 4)); o.x = Math.sin(w) * r; o.z = Math.cos(w) * r; o.y = 0.18 + Math.cos(a) * 0.36; o.a = 0.25; o.b = 1; o.d = 1; o.e = 0; }, true);
  for (let i = 0; i < 14; i++) { const w = (i / 14) * TAU, innen = i % 3 === 0, r = innen ? 0.24 : 0.94, l = innen ? 2.2 : 3 + (i % 4) * 0.7, br = innen ? 0.17 : 0.035; qn.gitter(10, 1, (u, v, o) => { const q = (v * 2 - 1) * br * (1 - u * 0.8) * (innen ? 1 + 0.5 * Math.sin(u * 30) : 1); o.x = Math.sin(w) * r + Math.cos(w) * q; o.z = Math.cos(w) * r - Math.sin(w) * q; o.y = -0.12 - u * l; o.a = 1; o.b = innen ? 3 : 2; o.d = v; o.e = u; }); }
  const qa = new Float32Array(Q * 4), qb = new Float32Array(Q * 4), D: readonly (readonly [number, number])[] = [[70, 20], [100, 60], [150, -4], [120, 5], [170, 44], [172, 92], [120, 128], [70, 118], [30, 30], [30, 100], [60, 70], [150, 130], [0, 40], [-10, 80], [20, 0]];
  for (let i = 0; i < Q; i++) {
    const land = i % 3 !== 0, [dx, dz] = D[i % D.length]!, x = land ? dx + (qr() - 0.5) * 44 : -165 + qr() * 175, z = land ? dz + (qr() - 0.5) * 40 : -50 + qr() * 210;
    qa.set([x, (land ? 17 : 8) + qr() * 34, z, 1.5 + qr() ** 2 * 3.6], i * 4);
    qb.set([0.2 + qr() * 4.5, qr(), qr() * TAU, land ? 0 : 1], i * 4);
  }
  stelle(b, viele(qn, Q, { qa: [4, qa], qb: [4, qb] }), schein('quallen', { ...U, uSeit: { value: 0 }, uTakt: { value: 0 } }, /* glsl */ `
    attribute vec4 akt;
    attribute vec4 qa;
    attribute vec4 qb;
    uniform float uT, uAn, uTakt, uSeit;
    uniform vec3 uFahrer;
    varying vec4 vA;
    varying vec3 vN;
    varying vec3 vV;
    varying float vH;
    varying float vAus;
    varying float vPu;
    void main() {
      float ph = fract( uTakt * 0.5 + qb.z * 0.08 ), zieh = ph < 0.3 ? sin( ph / 0.3 * 1.5708 ) : exp( - ( ph - 0.3 ) * 4.0 );
      float s = uSeit - qb.x, auf = 1.0 - exp( - max( 0.0, s ) * 0.75 );
      vec3 p = position;
      float rand = akt.x;
      if ( akt.y < 1.5 ) { p.xz *= 1.0 - 0.3 * zieh * rand * rand; p.y += 0.2 * zieh * ( 1.0 - rand ) - 0.16 * zieh * rand; }
      else {
        float u = akt.w;
        p.xz *= ( 1.0 - 0.28 * zieh * exp( - u * 2.0 ) ) * ( akt.y < 2.5 ? 1.0 - 0.3 * u : 1.0 );
        p.x += sin( u * 5.0 - uT * 1.5 + qb.z + p.z * 2.0 ) * 0.36 * u;
        p.z += cos( u * 4.2 - uT * 1.2 + qb.z * 2.0 ) * 0.36 * u;
      }
      float kipp = 0.22 * sin( uT * 0.4 + qb.z ), c = cos( kipp ), si = sin( kipp );
      p.xy = mat2( c, si, -si, c ) * p.xy;
      vec3 n = normal;
      vec3 o = vec3( qa.x + 7.0 * sin( uT * 0.13 + qb.z ), mix( qb.w > 0.5 ? -9.0 : qa.y - 9.0, qa.y, auf ) + 1.6 * zieh + 2.5 * sin( uT * 0.23 + qb.z * 3.0 ) + ( 1.0 - uAn ) * 40.0 * step( 5.0, uSeit ), qa.z + 7.0 * cos( uT * 0.11 + qb.z ) );
      float gr = qa.w * smoothstep( 0.0, 1.4, s ) * smoothstep( 0.0, 0.25, uAn );
      // Dem Fahrer und der Kamera macht jede Qualle Platz
      gr *= smoothstep( 5.0, 13.0, distance( o, uFahrer ) ) * smoothstep( 5.0, 13.0, distance( o, cameraPosition ) );
      vec3 w = o + p * gr;
      vA = akt; vN = n; vV = cameraPosition - w; vH = qb.y; vAus = 1.0; vPu = zieh;
      gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
    }`, /* glsl */ `
    varying vec4 vA;
    varying vec3 vN;
    varying vec3 vV;
    varying float vH;
    varying float vPu;
    void main() {
      vec3 a = vH < 0.3 ? vec3( 0.1, 0.75, 1.0 ) : vH < 0.55 ? vec3( 1.0, 0.25, 0.7 ) : vH < 0.8 ? vec3( 0.5, 0.3, 1.0 ) : vec3( 1.0, 0.6, 0.2 );
      vec3 c = mix( a, a.brg, 0.35 );
      float f = pow( max( 0.0, 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ) ), 1.8 ), l;
      if ( vA.y < 0.5 ) { l = 0.13 + 0.75 * f + 0.45 * smoothstep( 0.8, 1.0, vA.x ) + 0.22 * smoothstep( 0.75, 1.0, vA.z ) * vA.x; c = mix( c, a, vA.x ); }
      else if ( vA.y < 1.5 ) { l = 0.75; c = mix( a, vec3( 1.0 ), 0.45 ); }
      else l = ( vA.y > 2.5 ? 0.34 : 0.6 ) * ( 1.0 - vA.w ) ;
      gl_FragColor = vec4( c * l * ( 0.62 + 0.6 * vPu ), 0.0 );
    }`), undefined, 8);
  const qm = (b.group.children.at(-1) as Mesh).material as ShaderMaterial, G = gischt(b, 10, 90, '#ffffff', 92);

  b.jeBild((t) => {
    const s = RUMMEL.seit, ab = abgang(4), auf = 1 - feder(s, 2.6, 3.1), nick = Math.sin(RUMMEL.takt * Math.PI);
    // Kommt aus dem Zenit gestürzt, federt nach, zieht dann langsam über den Hafen
    mp.set(M0.x + Math.sin(s * 0.09) * 26, 64 + auf * 150 + 2 * Math.sin(t * 0.8) + (1 - ab) * 260, M0.z + (1 - Math.cos(s * 0.09)) * 26);
    U.uDreh.value = s * 0.42; U.uT.value = t; U.uPuls.value = RUMMEL.schlag; U.uKlapp.value = weich(1.4, 4, s); U.uAn.value = weich(2.4, 4.6, s) * ab;
    U.uFahrer.value.set(RUMMEL.x, RUMMEL.y + 1, RUMMEL.z);
    qm.uniforms.uSeit!.value = s; qm.uniforms.uTakt!.value = RUMMEL.takt;
    gross.position.copy(mp);
    gross.scale.setScalar(R * (1 + 0.018 * RUMMEL.schlag));
    const zu = Math.atan2(RUMMEL.x - mp.x, RUMMEL.z - mp.z);
    hoerer.position.copy(mp);
    hoerer.rotation.set(0.12 * nick, zu, 0.09 * nick, 'YXZ');
    hoerer.scale.setScalar(Math.max(0.001, feder(s - 1.6, 0.9, 6)));
    for (const { g, dreh, arm, e } of teller) {
      const da = Math.max(0.001, feder(s - 2.2 - (e > 0 ? 0.35 : 0), 1, 5));
      g.position.set(mp.x + Math.cos(zu) * e * 31 + Math.sin(zu) * 13, mp.y - 21 + 1.4 * Math.sin(t * 1.1 + e), mp.z - Math.sin(zu) * e * 31 + Math.cos(zu) * 13);
      g.rotation.set(0.62 + 0.05 * nick, zu, -e * 0.12, 'YXZ');
      g.scale.setScalar(da);
      // Scratchen: jeder achte Schlag ruckt die Platte zurück
      const x = mod(RUMMEL.takt + (e > 0 ? 4 : 0), 8), kratz = x > 6 ? Math.sin((x - 6) * Math.PI * 2) * 0.7 * (1 - weich(7.5, 8, x)) : 0;
      dreh.rotation.y = -t * 2.4 + kratz;
      arm.rotation.y = 0.12 + 0.02 * Math.sin(t * 3);
    }
    for (let i = 0; i < 10; i++) { const j = i * 3, z = s - qb[j * 4]! - 0.4; G.ort[i]!.set(qa[j * 4]!, MEER, qa[j * 4 + 2]!, z); G.art[i]!.set(12, 5, 1.9, 0.85); }
  });
  // Platz: dort, wohin der Fahrer gerade schaut, aber über dem Hafen
  return () => { M0.set(Math.max(-90, Math.min(190, RUMMEL.x + RUMMEL.dx * 125)), 0, Math.max(-60, Math.min(190, RUMMEL.z + RUMMEL.dz * 125))); };
}

export function spektakelKohPhangan(b: Buehne, built: BuiltLevel): void {
  ereignis(b, 0, () => krake(b));
  ereignis(b, 1, () => mondDJ(b, built));
}
