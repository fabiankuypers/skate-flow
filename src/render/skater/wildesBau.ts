/**
 * src/render/skater/wildesBau.ts: Bausteine für die verrückten Bretter (wildeBretter.ts). Alles ist gerechnete Form mit Farbe im Vertex.
 * Je Teil kommen höchstens zwei Netze heraus: festes Material und Leuchtendes, das auch überstrahlt (bloomLayer.ts). Lichter hängen an Kanälen,
 * deren Farbe sich je Bild ändert: Kanal 0 leuchtet ruhig in der eigenen Farbe, 1 bis KANAL_N - 1 blinken.
 * Maße wie beim echten Brett: Oberseite y = 0, Nose = -z, Rollen berühren y = -DECK_STACK_HEIGHT.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Group, type IUniform, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, Vector2, Vector3,
} from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { markBloom } from '../lib/bloomLayer';

export const KANAL_N = 13;
/** Nach den Umrissen der Figur zeichnen (durchblick.ts), sonst schiene der Umriss durch das Brett. */
const NACH_DEM_UMRISS = 2;

/** Je Dreieck eine Farbe, damit Muster scharf bleiben. Auf rumpf(): u = einmal herum (0 = oben), v = z in der Mitte des Feldes. Auf schale(): v = Nummer des Rings. */
export type Farbe = string | ((p: Vector3, u: number, v: number) => string);
export interface Stoff { readonly rau?: number; readonly metall?: number; /** Leuchtkraft. */ readonly glut?: number; readonly kanal?: number; /** Bewegliches Teil, sonst fest am Brett. */ readonly teil?: string; /** Kanten ab diesem Winkel (rad) hart. */ readonly kante?: number }

export const T = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
export const RX = (a: number): Matrix4 => new Matrix4().makeRotationX(a);
export const RY = (a: number): Matrix4 => new Matrix4().makeRotationY(a);
export const RZ = (a: number): Matrix4 => new Matrix4().makeRotationZ(a);
export const S = (x: number, y = x, z = x): Matrix4 => new Matrix4().makeScale(x, y, z);
export const mal = (...m: readonly Matrix4[]): Matrix4 => m.reduce((a, b) => a.multiply(b), new Matrix4());

/** Farbkreis als lineares Licht, h in Umläufen. */
export function bunt(h: number, kraft: number, out: Vector3): Vector3 {
  const f = (o: number): number => Math.min(1, Math.max(0, Math.abs((((h + o) % 1) + 1) % 1 * 6 - 3) - 1));
  return out.set(f(0) ** 2, f(2 / 3) ** 2, f(1 / 3) ** 2).multiplyScalar(kraft);
}

export interface Lichter { readonly uKanal: IUniform<Vector3[]>; readonly uWild: IUniform<number>; readonly uZeit: IUniform<number> }
export const lichter = (): Lichter => ({ uKanal: { value: Array.from({ length: KANAL_N }, () => new Vector3()) }, uWild: { value: 0 }, uZeit: { value: 0 } });

/** Ein Programm für alle: Rauheit, Metall, Kanal und Leuchtkraft stehen im Vertex. uWild legt ab der zweiten Runde einen laufenden Regenbogen darüber. */
export function wildMaterial(l: Lichter): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ name: 'brett:wild', vertexColors: true, roughness: 1, metalness: 1, side: DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, l);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aStoff; varying vec2 vMR; varying vec3 vGlut; varying float vLang; uniform vec3 uKanal[${KANAL_N}];`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = aStoff.xy; vLang = position.z + position.x * 0.4; vGlut = aStoff.w * ( aStoff.z < 0.5 ? color.rgb : uKanal[ int( aStoff.z + 0.5 ) ] );');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMR; varying vec3 vGlut; varying float vLang; uniform float uWild; uniform float uZeit;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vGlut;
        vec3 wi = clamp( abs( fract( vLang * 1.1 - uZeit * 0.9 + vec3( 0.0, 0.6667, 0.3333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 );
        totalEmissiveRadiance += uWild * wi * wi;`);
  };
  return m;
}

/** Lichtschein in der Luft und auf dem Boden: addiert sich, verdeckt nichts. */
export const scheinMaterial = (): MeshBasicMaterial => new MeshBasicMaterial({ name: 'brett:schein', vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });

/** Waagerechte Platte aus einem Umriss (x, n), n zeigt zur Nose. */
export function platte(form: Shape | readonly (readonly [number, number])[], oben: number, dicke: number, rund = 0.006): BufferGeometry {
  const s = form instanceof Shape ? form : new Shape(form.map(([x, n]) => new Vector2(x, n)));
  const b = Math.min(rund, dicke / 2 - 1e-4), g = new ExtrudeGeometry(s, { depth: Math.max(1e-4, dicke - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 14 });
  return g.applyMatrix4(mal(T(0, oben - dicke + b, 0), RX(-Math.PI / 2)));
}
/** Umriss mit runden Enden, halbe Breite b von n0 (Tail) bis n1 (Nose). */
export function lang(b: number, n0: number, n1: number, rund = b): Shape {
  const s = new Shape(), r = Math.min(rund, b);
  s.moveTo(-b, n0 + r); s.lineTo(-b, n1 - r); s.quadraticCurveTo(-b, n1, -b + r, n1); s.lineTo(b - r, n1); s.quadraticCurveTo(b, n1, b, n1 - r);
  s.lineTo(b, n0 + r); s.quadraticCurveTo(b, n0, b - r, n0); s.lineTo(-b + r, n0); s.quadraticCurveTo(-b, n0, -b, n0 + r);
  return s;
}

/** Körper aus Querschnitten entlang der Fahrtrichtung: [z, Mitte y, halbe Breite, halbe Höhe]. Zwischen den Angaben wird weich gerundet. */
export function rumpf(st: readonly (readonly [number, number, number, number])[], nu = 24, fein = 5, eck = 2): BufferGeometry {
  const ringe: [number, number, number, number][] = [], n = st.length;
  const cr = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < fein + (i === n - 2 ? 1 : 0); j++) {
    const A = st[Math.max(0, i - 1)]!, B = st[i]!, C = st[i + 1]!, D = st[Math.min(n - 1, i + 2)]!, t = j / fein;
    ringe.push([B[0] + (C[0] - B[0]) * t, cr(A[1], B[1], C[1], D[1], t), Math.max(0.0005, cr(A[2], B[2], C[2], D[2], t)), Math.max(0.0005, cr(A[3], B[3], C[3], D[3], t))]);
  }
  const p: number[] = [], idx: number[] = [], hoch = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / eck);
  for (const [z, y, rx, ry] of ringe) for (let u = 0; u < nu; u++) { const a = (u / nu) * Math.PI * 2; p.push(rx * hoch(Math.sin(a)), y + ry * hoch(Math.cos(a)), z); }
  for (let r = 0; r < ringe.length - 1; r++) for (let u = 0; u < nu; u++) { const a = r * nu + u, b = r * nu + ((u + 1) % nu); idx.push(a, b, a + nu, b, b + nu, a + nu); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n2 = g.toNonIndexed(), feld = new Float32Array(idx.length * 2);
  g.dispose();
  for (let i = 0; i < idx.length; i++) { const vier = Math.floor(i / 6), u = ((vier % nu) + 0.5) / nu; const r = Math.floor(vier / nu); feld.set([u > 0.5 ? u - 1 : u, (ringe[r]![0] + ringe[r + 1]![0]) / 2], i * 2); }
  n2.setAttribute('feld', new BufferAttribute(feld, 2));
  return n2;
}
/** Schale aus waagerechten Ringen: [y, halbe Breite, halbe Länge]. eck > 2 macht sie kastiger. */
export function schale(ringe: readonly (readonly [number, number, number])[], nu = 40, eck = 2.6): BufferGeometry {
  const p: number[] = [], idx: number[] = [], hoch = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / eck);
  for (const [y, rx, rz] of ringe) for (let u = 0; u < nu; u++) { const a = (u / nu) * Math.PI * 2; p.push(rx * hoch(Math.sin(a)), y, rz * hoch(Math.cos(a))); }
  for (let r = 0; r < ringe.length - 1; r++) for (let u = 0; u < nu; u++) { const a = r * nu + u, b = r * nu + ((u + 1) % nu); idx.push(a, b, a + nu, b, b + nu, a + nu); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n2 = g.toNonIndexed(), feld = new Float32Array(idx.length * 2);
  g.dispose();
  for (let i = 0; i < idx.length; i++) { const vier = Math.floor(i / 6); feld.set([(vier % nu) / nu, Math.floor(vier / nu)], i * 2); }
  n2.setAttribute('feld', new BufferAttribute(feld, 2));
  return n2;
}
/** Muster aus einzelnen Feldern. breite(n) = halbe Breite an der Stelle n (0 Tail, 1 Nose), hoehe hebt die Ecken. */
export function gitter(nx: number, nz: number, n0: number, n1: number, breite: (t: number) => number, y: number, spalt = 0): BufferGeometry[] {
  const felder: BufferGeometry[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const e = (a: number, b: number): [number, number, number] => { const t = (j + b) / nz; return [(((i + a) / nx) * 2 - 1) * breite(t), y, -(n0 + (n1 - n0) * t)]; };
    const s = spalt, A = e(s, s), B = e(1 - s, s), C = e(1 - s, 1 - s), D = e(s, 1 - s), g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([...A, ...B, ...C, ...A, ...C, ...D]), 3));
    g.computeVertexNormals();
    felder.push(g);
  }
  return felder;
}

interface Stueck { readonly g: BufferGeometry; readonly glut: boolean; readonly teil: string }

export class Bau {
  readonly group = new Group();
  readonly teile = new Map<string, Group>();
  readonly weg: { dispose(): void }[] = [];
  private readonly stuecke: Stueck[] = [];

  private readonly material: MeshStandardMaterial;
  private readonly schein: MeshBasicMaterial;

  constructor(material: MeshStandardMaterial, schein: MeshBasicMaterial) {
    this.material = material;
    this.schein = schein;
  }

  dazu(g0: BufferGeometry, farbe: Farbe, s: Stoff = {}, m?: Matrix4): this {
    let g = g0.index ? g0.toNonIndexed() : g0;
    if (g !== g0) g0.dispose();
    if (m) { g.applyMatrix4(m); if (m.determinant() < 0) wende(g); }
    if (s.kante !== undefined) g = toCreasedNormals(g, s.kante);
    const p = g.getAttribute('position'), n = p.count, c = new Float32Array(n * 3), a = new Float32Array(n * 4), f = new Color(), v = new Vector3(), w = new Vector3(), uv = g.getAttribute('feld');
    if (typeof farbe === 'string') f.set(farbe);
    for (let i = 0; i < n; i++) {
      if (typeof farbe !== 'string' && i % 3 === 0) {
        v.set(0, 0, 0);
        for (let j = 0; j < 3; j++) v.add(w.fromBufferAttribute(p, i + j));
        // Ein Viereck besteht aus zwei Dreiecken: Beide fragen dieselbe Lage ab.
        f.set(farbe(v.multiplyScalar(1 / 3), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0));
      }
      c.set([f.r, f.g, f.b], i * 3);
      a.set([s.rau ?? 0.55, s.metall ?? 0, s.kanal ?? 0, s.glut ?? 0], i * 4);
    }
    const rein = new BufferGeometry();
    rein.setAttribute('position', p);
    rein.setAttribute('normal', g.getAttribute('normal'));
    rein.setAttribute('color', new BufferAttribute(c, 3));
    rein.setAttribute('aStoff', new BufferAttribute(a, 4));
    this.stuecke.push({ g: rein, glut: (s.glut ?? 0) > 0, teil: s.teil ?? '' });
    return this;
  }

  /** Schein ohne Körper: innen = Farbe am Anfang (v = 0), außen schwarz, also unsichtbar. staerke(p) = 0..1. */
  leuchte(g0: BufferGeometry, farbe: string, staerke: (p: Vector3) => number, teil: string, m?: Matrix4): Mesh {
    const g = g0, p = g.getAttribute('position'), c = new Float32Array(p.count * 3), f = new Color(farbe), v = new Vector3();
    for (let i = 0; i < p.count; i++) { const k = staerke(v.fromBufferAttribute(p, i)); c.set([f.r * k, f.g * k, f.b * k], i * 3); }
    g.setAttribute('color', new BufferAttribute(c, 3));
    if (m) g.applyMatrix4(m);
    const e = new Mesh(g, this.schein);
    e.name = 'brett:schein';
    e.renderOrder = NACH_DEM_UMRISS + 1;
    this.weg.push(g);
    this.gruppe(teil).add(e);
    return e;
  }

  gruppe(name: string): Group {
    if (!name) return this.group;
    let g = this.teile.get(name);
    if (!g) { g = new Group(); g.name = name; this.teile.set(name, g); this.group.add(g); }
    return g;
  }

  fertig(): this {
    const nach = new Map<string, Stueck[]>();
    for (const s of this.stuecke) { const k = `${s.teil}|${s.glut ? 1 : 0}`; const l = nach.get(k); if (l) l.push(s); else nach.set(k, [s]); }
    for (const l of nach.values()) {
      const g = mergeGeometries(l.map((s) => s.g), false), n = new Mesh(g, this.material);
      for (const s of l) s.g.dispose();
      n.name = l[0]!.glut ? 'brett:licht' : 'brett:teil';
      n.castShadow = n.receiveShadow = true;
      n.renderOrder = NACH_DEM_UMRISS;
      if (l[0]!.glut) markBloom(n);
      this.weg.push(g);
      this.gruppe(l[0]!.teil).add(n);
    }
    this.stuecke.length = 0;
    return this;
  }
}

/** Gespiegelte Formen hätten sonst ihre Rückseite außen. */
function wende(g: BufferGeometry): void {
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.getAttribute(name) as BufferAttribute | undefined;
    if (!a) continue;
    const n = a.itemSize, d = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const x = (i + 1) * n + k, y = (i + 2) * n + k, h = d[x]!; d[x] = d[y]!; d[y] = h; }
  }
}
