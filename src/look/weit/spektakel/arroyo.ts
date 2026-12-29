/**
 * src/look/weit/spektakel/arroyo.ts: die beiden Großereignisse von Arroyo. nr 0: Ein haushohes Filmmonster bricht aus dem Boden und
 * stapft im Takt um das Viertel. nr 1: Ein Mutterschiff schiebt sich vor den Fahrer, Untertassen flitzen, Lichtkegel heben alles Mögliche hoch.
 * Oben steht das Werkzeug, das auch canggu.ts benutzt: glatte Hüllen mit Knochen, Instanzen aus Bausatzteilen, Wolken, Lichtkegel.
 */
import {
  AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, Points, Quaternion, RepeatWrapping, ShaderMaterial, Skeleton, SkinnedMesh, SphereGeometry,
  SRGBColorSpace, Vector3, type Material,
} from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Kit, P3, Tint } from '../../kit';
import { rng } from '../../noise';
import { ball, loft } from '../../ortBau';
import { palm } from '../../parts';
import { LOOK } from '../../shared';
import { at } from '../../tropenBau';
import { wagen, type Buehne } from '../leben';
import { RUMMEL } from '../rummel';

// --- Werkzeug ----------------------------------------------------------------------------------------------------------------

export const TAU = Math.PI * 2;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const klemm = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const weich = (a: number, b: number, x: number): number => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const misch = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Glocke: 0 vor a, 1 zwischen b und c, 0 nach d. */
export const glocke = (a: number, b: number, c: number, d: number, x: number): number => weich(a, b, x) * (1 - weich(c, d, x));
/** Schießt über das Ziel hinaus und federt nach. */
export const feder = (x: number, hart = 6, schwung = 11): number => (x <= 0 ? 0 : 1 - Math.exp(-hart * x) * Math.cos(schwung * x));

/** Materialien und Bilder überleben den Neustart der Karte. */
const lager = new Map<string, unknown>();
export function einmal<T>(name: string, bau: () => T): T {
  if (!lager.has(name)) lager.set(name, bau());
  return lager.get(name) as T;
}

export type Ring = readonly [x: number, y: number, z: number, rx: number, ry: number, knochen?: number];
type Farbe = Tint | ((laengs: number, winkel: number) => Tint);
const farbe = new Color();
const rgb = (t: Tint): readonly [number, number, number] => { if (typeof t !== 'string') return t; farbe.set(t); return [farbe.r, farbe.g, farbe.b]; };

/** Stützringe zu n + 1 glatten Ringen verdichten. */
export function glatt(k: readonly Ring[], n: number): Ring[] {
  const m = k.length - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = (i / n) * m, j = Math.min(m - 1, Math.floor(q)), f = q - j, a = k[Math.max(0, j - 1)]!, b = k[j]!, c = k[j + 1]!, d = k[Math.min(m, j + 2)]!;
    const w = (s: number): number => { const A = a[s] ?? 0, B = b[s] ?? 0, C = c[s] ?? 0, D = d[s] ?? 0; return 0.5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); };
    return [w(0), w(1), w(2), Math.max(0.01, w(3)), Math.max(0.01, w(4)), misch(b[5] ?? 0, c[5] ?? 0, f)];
  });
}

/** Glatte Hüllen aus Ringen, alle in einem Netz. knochen = Kommazahl in der Reihe der Knochen, dazwischen wird überblendet. */
export class Huelle {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];
  private readonly si: number[] = [];
  private readonly sw: number[] = [];
  private readonly naht: [number, number][] = [];

  rohr(ringe: readonly Ring[], seg: number, f: Farbe, o: { reihe?: readonly number[]; kachel?: number; hoch?: number } = {}): void {
    const n = ringe.length, basis = this.pos.length / 3, t = new Vector3(), s = new Vector3(), u = new Vector3(), reihe = o.reihe ?? [0], kachel = o.kachel ?? 4;
    const um = Math.max(1, Math.round((TAU * Math.max(...ringe.map((r) => r[3]))) / kachel));
    let lang = 0;
    for (let j = 0; j < n; j++) {
      const a = ringe[Math.max(0, j - 1)]!, b = ringe[Math.min(n - 1, j + 1)]!, c = ringe[j]!;
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (t.lengthSq() < 1e-9) t.set(0, 0, 1);
      t.normalize();
      if (Math.abs(t.x) > 0.95) s.set(0, 0, 1); else s.set(1, 0, 0);
      s.addScaledVector(t, -s.dot(t)).normalize();
      u.crossVectors(t, s);
      if (j > 0) { const v = ringe[j - 1]!; lang += Math.hypot(c[0] - v[0], c[1] - v[1], c[2] - v[2], c[3] - v[3]); }
      const q = klemm(c[5] ?? 0, 0, reihe.length - 1), k0 = Math.min(reihe.length - 1, Math.floor(q)), k1 = Math.min(reihe.length - 1, k0 + 1), w = weich(0, 1, q - k0);
      for (let i = 0; i <= seg; i++) {
        const an = (i / seg) * TAU, cs = Math.cos(an) * c[3], sn = Math.sin(an) * c[4] + (o.hoch ?? 0);
        this.pos.push(c[0] + s.x * cs + u.x * sn, c[1] + s.y * cs + u.y * sn, c[2] + s.z * cs + u.z * sn);
        this.uv.push((i / seg) * um, lang / kachel);
        this.col.push(...rgb(typeof f === 'function' ? f(j / (n - 1), an) : f));
        this.si.push(reihe[k0]!, reihe[k1]!, 0, 0);
        this.sw.push(1 - w, w, 0, 0);
      }
      this.naht.push([basis + j * (seg + 1), basis + j * (seg + 1) + seg]);
    }
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i < seg; i++) { const q = basis + j * (seg + 1) + i; this.idx.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); }
  }

  kugel(c: P3, r: P3, f: Farbe, knochen = 0, seg = 14, ringe = 9): void {
    this.rohr(Array.from({ length: ringe + 1 }, (_, i): Ring => { const a = (i / ringe) * Math.PI; return [c[0], c[1], c[2] - Math.cos(a) * r[2], Math.max(0.001, Math.sin(a) * r[0]), Math.max(0.001, Math.sin(a) * r[1])]; }), seg, f, { reihe: [knochen] });
  }

  kegel(a: P3, b: P3, r: number, f: Farbe, knochen = 0, seg = 7): void {
    const m = (q: number, k: number): Ring => [misch(a[0], b[0], q), misch(a[1], b[1], q), misch(a[2], b[2], q), r * k, r * k];
    this.rohr([m(0, 0.6), m(0.15, 1), m(0.6, 0.5), m(1, 0.02)], seg, f, { reihe: [knochen] });
  }

  /** Beidseitige Fläche aus einem Randzug. */
  flaeche(p: readonly P3[], f: readonly Tint[] | Tint, knochen: number | readonly number[] = 0): void {
    const c = (i: number): Tint => (Array.isArray(f) && typeof f[0] !== 'number' ? (f as readonly Tint[])[i % f.length]! : (f as Tint));
    for (const e of [1, -1]) {
      const basis = this.pos.length / 3;
      p.forEach((v, i) => { this.pos.push(...v); this.uv.push(v[0] / 4, v[1] / 4); this.col.push(...rgb(c(i))); this.si.push(typeof knochen === 'number' ? knochen : knochen[i]!, 0, 0, 0); this.sw.push(1, 0, 0, 0); });
      for (let i = 1; i + 1 < p.length; i++) if (e > 0) this.idx.push(basis, basis + i, basis + i + 1); else this.idx.push(basis, basis + i + 1, basis + i);
    }
  }

  geometrie(b: Buehne, haut = false): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    if (haut) { g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.si), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.sw), 4)); }
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const n = g.getAttribute('normal'), v = new Vector3(), w = new Vector3();
    for (const [i, j] of this.naht) { v.fromBufferAttribute(n, i).add(w.fromBufferAttribute(n, j)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(j, v.x, v.y, v.z); }
    b['own'].geometries.push(g);
    return g;
  }
}

/** Knochen in Ruhelage (Weltmaße), jeder ohne eigene Drehung. */
export class Gerippe {
  readonly wurzel = new Group();
  readonly liste: Bone[] = [];
  private readonly nr = new Map<string, number>();
  private readonly ort = new Map<string, P3>();
  neu(name: string, eltern: string | null, p: P3): void {
    const k = new Bone(), e = eltern === null ? null : this.ort.get(eltern)!;
    k.position.set(p[0] - (e?.[0] ?? 0), p[1] - (e?.[1] ?? 0), p[2] - (e?.[2] ?? 0));
    (eltern === null ? this.wurzel : this.k(eltern)).add(k);
    this.nr.set(name, this.liste.length);
    this.ort.set(name, p);
    this.liste.push(k);
  }
  i(name: string): number { return this.nr.get(name)!; }
  k(name: string): Bone { return this.liste[this.i(name)]!; }
  netze(teile: readonly (readonly [BufferGeometry, Material])[]): void {
    this.wurzel.updateMatrixWorld(true);
    const s = new Skeleton(this.liste), e = new Matrix4();
    for (const [g, m] of teile) { const n = new SkinnedMesh(g, m); n.bind(s, e); n.frustumCulled = false; this.wurzel.add(n); }
  }
}

/** Viele gleiche Stücke aus einem Bausatz: ein Zeichenaufruf je Material, alle teilen eine Matrizenliste. */
export class Schar {
  readonly netze: InstancedMesh[];
  readonly m: InstancedBufferAttribute;
  readonly n: number;
  constructor(in_: Group, teile: readonly (readonly [BufferGeometry, Material])[], n: number) {
    this.n = n;
    this.m = new InstancedBufferAttribute(new Float32Array(n * 16), 16);
    this.m.setUsage(DynamicDrawUsage);
    this.netze = teile.map(([g, m]) => { const i = new InstancedMesh(g, m, n); i.instanceMatrix = this.m; i.frustumCulled = false; in_.add(i); return i; });
  }
  static ausBausatz(b: Buehne, in_: Group, n: number, bau: (k: Kit) => void): Schar {
    const g = b.stueck(bau), t = g.children.map((c) => [(c as Mesh).geometry, (c as Mesh).material as Material] as const);
    b.group.remove(g);
    return new Schar(in_, t, n);
  }
  setze(i: number, p: Vector3, q: Quaternion, s: number): void { M.compose(p, q, S.setScalar(Math.max(1e-4, s))).toArray(this.m.array as Float32Array, i * 16); }
  weg(i: number): void { (this.m.array as Float32Array).fill(0, i * 16, i * 16 + 16); }
  /** Farbe je Stück, nur auf dem Netz mit diesem Materialnamen (leer = alle). */
  faerbe(farben: readonly Tint[], name = ''): this {
    for (const n of this.netze) if ((n.material as Material).name.includes(name)) for (let i = 0; i < this.n; i++) n.setColorAt(i, farbe.setRGB(...rgb(farben[i % farben.length]!)));
    return this;
  }
  fertig(): void { this.m.needsUpdate = true; }
}
const M = new Matrix4(), S = new Vector3();

/** Weiche Ballen mit eigener Größe: Staub, Feuer, Gischt, Lichthöfe. Ein Zeichenaufruf. */
export class Wolke {
  readonly pos: Float32Array;
  readonly rgba: Float32Array;
  readonly gr: Float32Array;
  private readonly a: BufferAttribute[];
  constructor(b: Buehne, in_: Group, n: number, additiv: boolean) {
    this.pos = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4); this.gr = new Float32Array(n);
    const g = new BufferGeometry();
    this.a = [new BufferAttribute(this.pos, 3), new BufferAttribute(this.rgba, 4), new BufferAttribute(this.gr, 1)];
    for (const [i, k] of ['position', 'tint', 'gross'].entries()) g.setAttribute(k, this.a[i]!.setUsage(DynamicDrawUsage));
    b['own'].geometries.push(g);
    const m = einmal(`wolke${String(additiv)}`, () => new ShaderMaterial({
      name: 'wolke', transparent: true, depthWrite: false, blending: additiv ? AdditiveBlending : NormalBlending, uniforms: { lookView: LOOK.lookView },
      vertexShader: 'attribute vec4 tint; attribute float gross; uniform vec2 lookView; varying vec4 vT; void main() { vT = tint; vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_PointSize = tint.a <= 0.0 ? 0.0 : gross * projectionMatrix[ 1 ][ 1 ] * lookView.y * 0.5 / max( 0.5, - p.z ); vT.a *= smoothstep( 1.0, 9.0, - p.z ); }',
      fragmentShader: additiv
        ? 'varying vec4 vT; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0, a = max( 0.0, 1.0 - r ); gl_FragColor = vec4( vT.rgb * vT.a * ( 0.55 * a * a + 0.45 * pow( a, 6.0 ) ), 1.0 ); }'
        : 'varying vec4 vT; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length( q ) + 0.12 * sin( q.x * 7.0 + vT.r * 40.0 ) * sin( q.y * 6.0 + vT.g * 30.0 ); float a = smoothstep( 1.0, 0.25, r ); gl_FragColor = vec4( vT.rgb * ( 0.92 - 0.26 * q.y - 0.1 * q.x ), vT.a * a ); }',
    }));
    const p = new Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = 7;
    p.userData.noVolume = true;
    in_.add(p);
  }
  setze(i: number, x: number, y: number, z: number, groesse: number, r: number, g: number, b: number, a: number): void {
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.gr[i] = groesse;
    this.rgba[i * 4] = r; this.rgba[i * 4 + 1] = g; this.rgba[i * 4 + 2] = b; this.rgba[i * 4 + 3] = a;
  }
  weg(i: number): void { this.rgba[i * 4 + 3] = 0; }
  fertig(): void { for (const a of this.a) a.needsUpdate = true; }
}

/** Lichtkegel: Spitze im Nullpunkt, reicht bis y = -1 mit Radius 1, weich an den Rändern. Farbe je Kegel, Stärke steckt in der Farbe. */
export class Kegel {
  readonly schar: Schar;
  private readonly unten = new Vector3(0, -1, 0);
  private readonly q = new Quaternion();
  private readonly d = new Vector3();
  constructor(b: Buehne, in_: Group, n: number, oben = 0.12) {
    const g = new CylinderGeometry(oben, 1, 1, 28, 1, true).translate(0, -0.5, 0);
    b['own'].geometries.push(g);
    const m = einmal('kegel', () => new ShaderMaterial({
      name: 'kegel', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vC; varying float vL; void main() { vC = instanceColor; vL = uv.y; mat4 m = modelViewMatrix * instanceMatrix; vec4 p = m * vec4( position, 1.0 ); vP = p.xyz; vec3 a = m[ 0 ].xyz, c = m[ 2 ].xyz; vN = normalize( a * normal.x / dot( a, a ) + c * normal.z / dot( c, c ) ); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vC; varying float vL; void main() { float f = abs( dot( normalize( vN ), normalize( vP ) ) ); gl_FragColor = vec4( vC * f * f * ( 0.25 + 0.75 * vL * vL ) * smoothstep( 0.0, 0.12, vL ) * smoothstep( 2.0, 14.0, - vP.z ), 1.0 ); }',
    }));
    this.schar = new Schar(in_, [[g, m]], n);
    this.schar.faerbe(['#000000']);
    this.schar.netze[0]!.renderOrder = 6;
  }
  setze(i: number, von: Vector3, nach: Vector3, radius: number, r: number, g: number, b: number): void {
    this.d.subVectors(nach, von);
    const l = this.d.length() || 1;
    this.q.setFromUnitVectors(this.unten, this.d.divideScalar(l));
    M.compose(von, this.q, S.set(radius, l, radius)).toArray(this.schar.m.array as Float32Array, i * 16);
    (this.schar.netze[0]!.instanceColor!.array as Float32Array).set([r, g, b], i * 3);
  }
  weg(i: number): void { this.schar.weg(i); }
  fertig(): void { this.schar.fertig(); this.schar.netze[0]!.instanceColor!.needsUpdate = true; }
}

/** Kachelbild aus einer Malfunktion. */
export function bild(name: string, n: number, mal: (x: CanvasRenderingContext2D, n: number) => void): CanvasTexture {
  return einmal(`bild-${name}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    mal(c.getContext('2d')!, n);
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

/** Schuppen in versetzten Reihen, oben hell, zum Rand dunkel. */
export const schuppen = (): CanvasTexture => bild('schuppen', 256, (x, n) => {
  const r = rng(5), m = 4, w = n / m;
  x.fillStyle = '#8d8d8d';
  x.fillRect(0, 0, n, n);
  for (let j = m * 2; j >= -1; j--) for (let i = -1; i <= m; i++) {
    const px = (i + (j % 2 ? 0.5 : 0)) * w + w / 2, py = (j * w) / 2 + w * 0.3, g = x.createRadialGradient(px, py - w * 0.12, w * 0.05, px, py, w * 0.56), h = 235 + mod(i * 7 + j * 5, 3) * 9;
    g.addColorStop(0, `rgb(${h},${h},${h})`); g.addColorStop(0.72, '#c4c4c4'); g.addColorStop(0.93, '#8a8a8a'); g.addColorStop(1, '#5a5a5a');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, w * 0.54, 0, TAU); x.fill();
  }
  void r;
});

/** Ein Großereignis: eigene Gruppe, läuft nur, wenn es dran ist. anfang wird auch nach einem Sprung in der Uhr gerufen. */
export function ereignis(b: Buehne, nr: 0 | 1, anfang: (seit: number) => void, bild_: (seit: number, dt: number) => void): Group {
  const g = new Group();
  g.name = `spektakel${nr}`;
  g.visible = false;
  b.group.add(g);
  let vorher = -1;
  b.jeBild(() => {
    const an = RUMMEL.wahn > 0.001 && RUMMEL.nr === nr;
    g.visible = an;
    if (!an) { vorher = -1; return; }
    const s = RUMMEL.seit;
    if (vorher < 0 || s < vorher || s > vorher + 1) { anfang(s); vorher = s; }
    bild_(s, s - vorher);
    vorher = s;
  });
  return g;
}

const P = new Vector3(), Q = new Quaternion(), P2 = new Vector3(), ACHSE = new Vector3(), OBEN = new Vector3(0, 1, 0);
const drehwinkel = (von: number, nach: number): number => mod(nach - von + Math.PI, TAU) - Math.PI;

// --- Die Riesenechse -----------------------------------------------------------------------------------------------------------

const RUECKEN = '#1f6f68', FLANKE = '#2f9a80', BAUCH = '#e9c98a', STREIF = '#12433f', MAUL = '#b4303a', ZAHN = '#fff4d8', KRALLE = '#2a221d';

function echse(b: Buehne): Gerippe {
  const g = new Gerippe(), schwanz = (q: number): P3 => [0, 25 - 20 * Math.pow(q, 0.62) + 2.5 * q * q, -3 - 60 * q];
  g.neu('r', null, [0, 0, 0]);
  g.neu('huefte', 'r', [0, 25, 0]); g.neu('bauch', 'huefte', [0, 31, 1.5]); g.neu('brust', 'bauch', [0, 39, 2.5]); g.neu('hals', 'brust', [0, 46, 3.5]); g.neu('kopf', 'hals', [0, 51, 6]); g.neu('kiefer', 'kopf', [0, 50.4, 7.5]);
  for (let i = 0; i < 10; i++) g.neu(`s${i}`, i ? `s${i - 1}` : 'huefte', schwanz(i / 10));
  for (const [e, n] of [[1, 'L'], [-1, 'R']] as const) {
    g.neu(`os${n}`, 'r', [e * 6.4, 24, 0]); g.neu(`us${n}`, `os${n}`, [e * 7.6, 14, 5]); g.neu(`fu${n}`, `us${n}`, [e * 7.6, 4, -1]);
    g.neu(`oa${n}`, 'brust', [e * 7.4, 41.5, 4.5]); g.neu(`ua${n}`, `oa${n}`, [e * 11, 35, 6.5]); g.neu(`ha${n}`, `ua${n}`, [e * 9.6, 32.4, 13]);
  }
  const h = new Huelle(), z = new Huelle();
  // Rücken dunkel mit Querstreifen, Flanken hell, Bauch mit Querfalten
  const zeichnung = (streifen: number) => (l: number, w: number): Tint => {
    const o = Math.sin(w), q = Math.sin(l * streifen + Math.abs(Math.cos(w)) * 1.4);
    if (o < -0.45) return q > 0.2 ? BAUCH : '#d3a968';
    if (o < -0.2) return '#8fb486';
    return q > 0.55 ? STREIF : o > 0.55 ? RUECKEN : FLANKE;
  };
  const reihe = [...Array.from({ length: 10 }, (_, i) => g.i(`s${9 - i}`)), g.i('huefte'), g.i('bauch'), g.i('brust'), g.i('hals'), g.i('kopf')];
  const st: Ring[] = [[0, schwanz(1)[1], -64, 0.05, 0.05, 0]];
  for (let i = 9; i >= 1; i--) { const q = i / 10, p = schwanz(q), r = 0.55 + 7.2 * Math.pow(1 - q, 1.25); st.push([p[0], p[1], p[2], r, r * 1.02, 9 - i + 0.1]); }
  st.push([0, 24.6, -4.4, 8.3, 8.4, 9.4], [0, 27, 0.4, 9.7, 9, 10.2], [0, 31.5, 2.2, 10, 9.2, 11], [0, 36.5, 2.8, 9.4, 8.2, 11.7], [0, 41, 2.8, 8.4, 6.8, 12.2], [0, 45, 3, 6, 5.2, 12.8], [0, 48.4, 4.2, 4.8, 4.6, 13.4], [0, 51.4, 6.2, 4.3, 4.2, 14], [0, 52.6, 8.6, 3.4, 3.2, 14]);
  h.rohr(glatt(st, 92), 30, zeichnung(74), { reihe, kachel: 5.2 });
  for (const [e, n] of [[1, 'L'], [-1, 'R']] as const) {
    const bein = [g.i(`os${n}`), g.i(`us${n}`), g.i(`fu${n}`)], arm = [g.i(`oa${n}`), g.i(`ua${n}`), g.i(`ha${n}`)], fu = bein[2]!, ha = arm[2]!;
    const f = (l: number, w: number): Tint => (Math.sin(l * 26 + Math.sin(w)) > 0.55 ? STREIF : l > 0.7 ? RUECKEN : FLANKE);
    h.rohr(glatt([[e * 4.6, 28.5, -0.5, 2.5, 3, 0], [e * 6.4, 24, 0, 5.6, 7, 0], [e * 7.4, 18.5, 2.8, 4.9, 6, 0.25], [e * 7.6, 14, 4.8, 3.9, 4.3, 0.9], [e * 7.6, 9, 2, 3.1, 3.4, 1.1], [e * 7.6, 4.6, -1, 2.7, 2.7, 1.7], [e * 7.6, 1.6, 0, 3.4, 3.4, 2], [e * 7.6, 0.15, 0.4, 3.3, 3.2, 2]], 26), 18, f, { reihe: bein, kachel: 5.2 });
    for (const a of [-1, 0, 1]) { const x = e * 7.6 + a * 2.5; h.rohr(glatt([[x - a * 0.8, 2.6, 0, 1.9, 1.9], [x, 1.6, 4.4, 1.7, 1.5], [x + a * 0.7, 1.1, 7.6, 1.3, 1.1], [x + a * 0.9, 0.9, 9, 0.5, 0.5]], 9), 11, RUECKEN, { reihe: [fu], kachel: 5.2 }); h.kegel([x + a * 0.85, 1.2, 8.3], [x + a * 1.2, 0.2, 11.4], 0.75, KRALLE, fu); }
    h.rohr(glatt([[e * 5.2, 42.5, 3.4, 2.2, 2.4, 0], [e * 7.8, 41, 4.5, 3, 3, 0], [e * 9.8, 38, 5.6, 2.4, 2.5, 0.4], [e * 11, 35, 6.6, 1.9, 1.9, 0.95], [e * 10.6, 33.4, 9.8, 1.7, 1.7, 1.2], [e * 9.7, 32.4, 12.8, 1.45, 1.3, 1.9], [e * 9.5, 32.2, 14.4, 1.3, 1, 2]], 20), 14, f, { reihe: arm, kachel: 5.2 });
    for (const a of [-1, 0, 1]) h.kegel([e * 9.5 + a * 0.85, 32.2, 14.2], [e * 9.1 + a * 1.4, 30.6, 17.4], 0.55, KRALLE, ha);
    // Auge unter schwerer Braue
    const ko = g.i('kopf');
    z.kugel([e * 3.5, 55.1, 11.6], [1.35, 1.55, 1.7], '#ffd23f', ko, 14, 10);
    h.kugel([e * 4.2, 55.1, 12.55], [0.72, 1.2, 0.85], '#141010', ko, 8, 6);
    h.rohr(glatt([[e * 3.4, 55.6, 7.4, 0.5, 0.4], [e * 4.0, 56.9, 9.8, 0.9, 0.6], [e * 3.4, 57.0, 12.4, 0.95, 0.6], [e * 1.7, 55.6, 14.6, 0.4, 0.3]], 12), 10, RUECKEN, { reihe: [ko], kachel: 5.2 });
    h.kugel([e * 1.35, 54, 20.1], [0.45, 0.35, 0.5], '#101010', ko, 7, 5);
    for (let i = 0; i < 8; i++) { const q = i / 7, x = e * misch(3.75, 1.6, q * q), zz = misch(9.6, 20.4, q), l = i === 5 ? 2 : 1.1 + 0.45 * Math.sin(i * 2.4) ** 2; h.kegel([x, 51.4, zz], [x * 0.96, 51.4 - l, zz + 0.12], 0.44, ZAHN, ko, 6); h.kegel([x * 0.92, 50, zz - 0.5], [x * 0.9, 50 + l * 0.85, zz - 0.4], 0.38, ZAHN, g.i('kiefer'), 6); }
    // Hörnchen am Hinterkopf
    for (const [y, zz, l] of [[56, 6.4, 5], [54.2, 5, 4], [52, 4.4, 3.2]] as const) h.kegel([e * 2.9, y, zz], [e * (3.9 + l * 0.35), y + l * 0.5, zz - l], 0.85, BAUCH, ko);
  }
  const ko = g.i('kopf'), ki = g.i('kiefer');
  h.rohr(glatt([[0, 52.6, 3.2, 0.4, 0.4], [0, 53, 5, 3.6, 3.3], [0, 53.8, 8.6, 4.5, 3.5], [0, 53.5, 12.4, 4.0, 2.8], [0, 53, 16.4, 3.1, 2.0], [0, 52.8, 19.6, 2.6, 1.75], [0, 52.7, 21.3, 1.5, 1.1], [0, 52.6, 21.8, 0.1, 0.1]], 34), 24, (l, w) => (Math.sin(w) < -0.55 ? MAUL : Math.sin(l * 40) > 0.75 && Math.sin(w) > 0 ? STREIF : Math.sin(w) > 0.3 ? RUECKEN : FLANKE), { reihe: [ko], kachel: 5.2 });
  h.rohr(glatt([[0, 50, 3.6, 0.6, 0.4], [0, 49.7, 6.4, 3.7, 1.5], [0, 49.1, 11, 3.6, 1.5], [0, 49, 15.6, 2.9, 1.2], [0, 49.2, 19.4, 2.1, 1.0], [0, 49.4, 21, 0.1, 0.1]], 26), 20, (_, w) => (Math.sin(w) > 0.5 ? MAUL : Math.sin(w) > -0.1 ? FLANKE : BAUCH), { reihe: [ki], kachel: 5.2 });
  h.rohr(glatt([[0, 50.4, 7, 0.8, 0.5], [0, 50.9, 11, 1.7, 0.6], [0, 51, 15.4, 1.5, 0.45], [0, 51.2, 18, 0.2, 0.1]], 12), 10, '#e8707a', { reihe: [ki], kachel: 9 });
  // Rückenzacken: zwei versetzte Reihen gezackter Platten, vom Nacken bis zur Schwanzspitze
  const fein = glatt(st, 92), N = 30;
  for (let i = 0; i < N; i++) {
    const q = 0.06 + (i / N) * 0.86, j = Math.round(q * 92), r = fein[j]!, v = fein[Math.max(0, j - 1)]!, w = fein[Math.min(92, j + 1)]!;
    const l = Math.hypot(w[1] - v[1], w[2] - v[2]) || 1, ty = (w[1] - v[1]) / l, tz = (w[2] - v[2]) / l, ny = tz, nz = -ty, gross = 1.6 + 7.4 * Math.pow(Math.sin(Math.PI * klemm((q - 0.02) * 0.98)), 1.5), e = (i % 2 ? 1 : -1) * Math.min(1.3, r[3] * 0.24);
    const p = (a: number, hh: number, x = 0): P3 => [e + x + e * hh * 0.25, r[1] + ny * (r[4] * 0.93 + hh * gross) + ty * a * gross, r[2] + nz * (r[4] * 0.93 + hh * gross) + tz * a * gross];
    const kn = reihe[Math.round(klemm(r[5] ?? 0, 0, reihe.length - 1))]!, rand: readonly (readonly [number, number])[] = [[-0.4, -0.1], [0.4, -0.1], [0.52, 0.3], [0.3, 0.42], [0.36, 0.72], [0.1, 0.74], [-0.12, 1.12], [-0.22, 0.72], [-0.5, 0.62], [-0.4, 0.36], [-0.56, 0.18]];
    // Zwei gewölbte Hälften, in der Mitte dick
    const mitte = p(-0.04, 0.36, 0.14 * gross), hint = p(-0.04, 0.36, -0.14 * gross), glut = (hh: number): Tint => (hh > 0.65 ? '#fff0c0' : hh > 0.25 ? '#ff9a3c' : '#d8452a');
    rand.forEach(([a, hh], k) => { const [a2, h2] = rand[(k + 1) % rand.length]!; z.flaeche([mitte, p(a, hh), p(a2, h2)], ['#e8602c', glut(hh), glut(h2)], kn); z.flaeche([hint, p(a, hh), p(a2, h2)], ['#e8602c', glut(hh), glut(h2)], kn); });
  }
  const haut = einmal('echsenhaut', () => klar(new MeshStandardMaterial({ name: 'echsenhaut', vertexColors: true, map: schuppen(), bumpMap: schuppen(), bumpScale: 5, roughness: 0.62 })));
  g.netze([[h.geometrie(b, true), haut], [z.geometrie(b, true), ZACKEN()]]);
  return g;
}
/** Der Dunst schluckt Riesen nur halb: sie sollen auch über das ganze Viertel hinweg leuchten. */
export function klar<T extends MeshStandardMaterial>(m: T, anteil = 0.4): T {
  const innen = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { innen.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, ( 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth ) ) * ${anteil.toFixed(2)} );\n#endif`); };
  m.customProgramCacheKey = () => `klar-${m.name}`;
  return m;
}
const ZACKEN = (): MeshStandardMaterial => einmal('zacken', () => {
  const m = new MeshStandardMaterial({ name: 'zacken', vertexColors: true, roughness: 0.5, emissive: new Color('#ffffff') });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); };
  return klar(m);
});

/** Beinlängen in Ruhelage: Hüfte, Knie, Knöchel in der Ebene (z, y). */
const BEIN = { hy: 24, ky: 14, kz: 5, fy: 4, fz: -1 }, L1 = Math.hypot(BEIN.hy - BEIN.ky, BEIN.kz), L2 = Math.hypot(BEIN.ky - BEIN.fy, BEIN.kz - BEIN.fz);
const kipp = (y: number, z: number): number => Math.atan2(-z, -y);
const RUHE1 = kipp(BEIN.ky - BEIN.hy, BEIN.kz), RUHE2 = kipp(BEIN.fy - BEIN.ky, BEIN.fz - BEIN.kz);

function riesenechse(b: Buehne): void {
  const CX = 72, CZ = 46, RX = 166, RZ = 140, GROSS = 1.12, JE_SCHLAG = 7 * GROSS, A = 8.4;
  let w = 0, sinn = 1, gedreht = 0, phase = 0, takt = 0, gier = 0, blickG = 0, blickN = 0, unten = true;
  const TRITTE = 7, tritt = Array.from({ length: TRITTE }, () => ({ x: 0, z: 0, t: -99, kraft: 0 }));
  let letzter = 0, spurbis = -1;
  const SP = 64, maulspur = new Float32Array(SP * 6);
  const auftritt = (x: number, z: number, t: number, kraft: number): void => { letzter = (letzter + 1) % TRITTE; Object.assign(tritt[letzter]!, { x, z, t, kraft }); };
  const ort = (): void => { P.set(CX + Math.sin(w) * RX, 0, CZ + Math.cos(w) * RZ); };
  const geh = (d: number): void => { w += (sinn * d * JE_SCHLAG) / Math.hypot(Math.cos(w) * RX, Math.sin(w) * RZ); };
  /** Stelle auf der Runde, auf die der Fahrer gerade blickt. */
  const blickpunkt = (): number => {
    let x = RUMMEL.x, z = RUMMEL.z;
    for (let i = 0; i < 80 && ((x - CX) / RX) ** 2 + ((z - CZ) / RZ) ** 2 < 1; i++) { x += RUMMEL.dx * 5; z += RUMMEL.dz * 5; }
    return Math.atan2((x - CX) / RX, (z - CZ) / RZ);
  };
  const gang = (s: number): number => weich(2.3, 3.2, s) * (1 - weich(RUMMEL.dauer - 6.6, RUMMEL.dauer - 5.6, s));
  const brueller = (s: number): number => Math.max(glocke(0.9, 1.5, 2.9, 3.7, s), glocke(8.4, 9, 10.8, 11.6, s), glocke(14.6, 15.2, 17, 17.8, s), glocke(RUMMEL.dauer - 5.4, RUMMEL.dauer - 4.8, RUMMEL.dauer - 2.6, RUMMEL.dauer - 2.1, s));

  const ev = ereignis(b, 0, (s) => {
    // Beginnt dort, wo der Fahrer hinsieht, und stapft quer durch sein Bild
    w = blickpunkt() - 0.12;
    sinn = 1;
    gedreht = 0;
    takt = RUMMEL.takt;
    phase = mod(takt, 2);
    for (const q of tritt) q.t = -99;
    for (let q = 0; q < s; q += 0.25) { const d = 0.5 * gang(q); geh(d); phase += d; }
    phase = 2 * Math.floor(phase / 2) + mod(takt, 2);
    unten = s < 0.5;
    ort();
    if (s < 4) auftritt(P.x, P.z, RUMMEL.t - s, 2.6);
    else for (let i = 4; i >= 0; i--) { geh(-2 * i); ort(); auftritt(P.x, P.z, RUMMEL.t - i - mod(takt, 2) / 2, 1); geh(2 * i); }
    gier = NaN;
  }, (s, dt) => {
    // Gang: folgt der Musik, ein Tritt auf jeden zweiten Schlag
    let d = RUMMEL.takt - takt;
    if (d < 0 || d > 0.6) d = mod(RUMMEL.takt - phase, 2);
    takt = RUMMEL.takt;
    const ga = gang(s), alt = Math.floor(phase / 2), ende = RUMMEL.dauer - s;
    // Läuft es dem Fahrer aus dem Bild, macht es kehrt
    const abweg = drehwinkel(w, blickpunkt()) * sinn, finale = ende < 10.5;
    if (s > gedreht + (finale ? 0.7 : 2.2) && abweg < (finale ? -0.08 : -0.24)) { sinn = -sinn; gedreht = s; }
    // Fürs Finale stellt es sich mitten in den Blick: weit weg macht es größere Schritte, am Ziel tritt es auf der Stelle
    const eile = finale ? klemm(abweg * 9, 0.15, 2.4) : 1 + klemm(abweg * 1.2, 0, 0.9);
    if (ga > 0.02) { geh(d * ga * eile); phase += d; }
    ort();
    const tx = sinn * Math.cos(w) * RX, tz = -sinn * Math.sin(w) * RZ, zuF = Math.atan2(RUMMEL.x - P.x, RUMMEL.z - P.z), lauf = Math.atan2(tx, tz);
    const soll = lauf + drehwinkel(lauf, zuF) * Math.max(1 - weich(2.4, 3.6, s), 1 - weich(4.6, 5.8, ende));
    if (Number.isNaN(gier)) gier = soll; else gier += drehwinkel(gier, soll) * (1 - Math.exp(-dt * 2.6));
    const sg = Math.sin(gier), cg = Math.cos(gier);
    if (Math.floor(phase / 2) > alt && ga > 0.3) { const e = Math.floor(phase / 2) % 2 ? -7.6 : 7.6; auftritt(P.x + cg * e + sg * 8, P.z - sg * e + cg * 8, RUMMEL.t, 1); }
    if (unten && s > 0.5) unten = false;
    // Bricht aus dem Boden, verschwindet am Ende wieder darin
    const auf = feder((s - 0.15) * 0.75, 3.4, 5.2), ab = weich(0, 1, (1.9 - ende) / 1.7) ** 2, hoehe = -64 * (1 - auf) - 72 * ab;
    if (ende < 2 && !unten) { unten = true; auftritt(P.x, P.z, RUMMEL.t, 2.6); }
    e.wurzel.position.set(P.x, hoehe, P.z);
    e.wurzel.rotation.y = gier;
    e.wurzel.scale.setScalar(GROSS);
    // Seit dem letzten Tritt: der ganze Körper federt nach
    const u = mod(phase, 2) / 2, stoss = ga * Math.exp(-4.5 * u) * Math.cos(13 * u), bruell = brueller(s), sch = RUMMEL.schlag, wi = Math.sin((phase / 2) * Math.PI);
    const hy = BEIN.hy - 1.1 * ga - 1.3 * stoss + 0.4 * Math.sin(s * 1.7) * (1 - ga);
    const K = (n: string): Bone => e.k(n);
    K('huefte').position.set(ga * wi * 1.5, hy + 1, 0);
    K('huefte').rotation.set(0.1 * ga + 0.05 * stoss - 0.05 * bruell, ga * 0.13 * Math.cos((phase / 2) * Math.PI), -ga * wi * 0.07);
    for (const [k, n, seite] of [[0, 'L', 1], [1, 'R', -1]] as const) {
      const c = mod(phase / 4 + k * 0.5, 1), sw = (c - 0.6) / 0.4;
      const fz = (sw < 0 ? A * (1 - (2 * c) / 0.6) : -A + 2 * A * weich(0, 1, sw)) * ga + BEIN.fz, hub = sw < 0 ? 0 : Math.sin(Math.PI * Math.pow(sw, 0.8)) * 6 * ga, fy = BEIN.fy + hub;
      const dy = fy - hy, l = Math.min(L1 + L2 - 0.05, Math.hypot(dy, fz)), richt = kipp(dy, fz), knie = Math.acos(klemm((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), -1, 1));
      const o1 = richt - knie, ky = -Math.cos(o1) * L1, kz = -Math.sin(o1) * L1, o2 = kipp(dy - ky, fz - kz), os = K(`os${n}`), us = K(`us${n}`), fu = K(`fu${n}`);
      os.position.set(seite * 6.4 + ga * wi * 0.8, hy, 0);
      os.rotation.x = o1 - RUHE1; us.rotation.x = o2 - RUHE2 - (o1 - RUHE1); fu.rotation.x = -(o2 - RUHE2) + (sw > 0 ? 0.55 * Math.sin(Math.PI * sw) * ga : 0);
      // Arme rudern gegen die Beine, beim Brüllen reißt es sie auseinander
      const r = Math.cos((phase / 2) * Math.PI + k * Math.PI);
      K(`oa${n}`).rotation.set(-0.15 + 0.3 * r * ga - 0.75 * bruell, 0, seite * (0.1 + 0.75 * bruell + 0.12 * sch));
      K(`ua${n}`).rotation.set(-0.35 - 0.2 * r * ga + 0.3 * bruell + 0.12 * Math.sin(s * 9) * bruell, 0, 0);
      K(`ha${n}`).rotation.set(0.35 * Math.sin(s * 2.3 + k) + 0.4 * bruell, 0, 0);
    }
    // Kopf sucht den Fahrer, verteilt auf Brust, Hals und Kopf
    const zg = klemm(drehwinkel(gier, zuF), -1.5, 1.5) * (1 - 0.5 * bruell), zn = klemm(Math.atan2(hoehe + 52 - RUMMEL.y, Math.hypot(RUMMEL.x - P.x, RUMMEL.z - P.z)), -0.1, 0.75), nach = dt > 0 ? 1 - Math.exp(-dt * 3.2) : 1;
    blickG += (zg - blickG) * nach; blickN += (zn - blickN) * nach;
    K('bauch').rotation.set(0.07 * ga + 0.04 * stoss - 0.13 * bruell, blickG * 0.16, ga * wi * 0.05);
    K('brust').rotation.set(0.06 + 0.05 * stoss - 0.2 * bruell + 0.03 * Math.sin(s * 1.9), blickG * 0.28, ga * wi * 0.05);
    K('hals').rotation.set(blickN * 0.35 - 0.38 * bruell + 0.06 * sch, blickG * 0.3, 0);
    K('kopf').rotation.set(blickN * 0.55 - 0.32 * bruell - 0.07 * stoss, blickG * 0.28, 0.07 * Math.sin(s * 1.3) + 0.05 * Math.sin(s * 23) * bruell);
    K('kiefer').rotation.x = 0.05 + 0.72 * bruell + 0.06 * Math.sin(s * 31) * bruell + 0.13 * sch * (1 - bruell);
    for (let i = 0; i < 10; i++) { const v = i / 9; K(`s${i}`).rotation.set(0.02 * Math.sin(s * 2.1 - i * 0.7) - 0.035 * stoss * v - 0.03 * bruell, (0.05 + 0.13 * v) * Math.sin((phase / 2) * Math.PI - i * 0.55 + (1 - ga) * s * 2.2), 0); }
    // Glut läuft als Welle durch die Zacken: hell auf dem Schlag, beim Brüllen voll
    ZACKEN().emissiveIntensity = 0.16 + 0.75 * sch + 1.5 * bruell;
    e.wurzel.updateMatrixWorld(true);
    const maul = K('kopf').localToWorld(P2.set(0, -0.2, 14.5)), mx = maul.x, my = maul.y, mz = maul.z, vor = ACHSE.set(0, 0.06, 1).transformDirection(K('kopf').matrixWorld), vx = vor.x, vy = vor.y, vz = vor.z;

    // Feuerstrahl in den Himmel, daneben Rauch. Jeder Ballen fliegt dorthin weiter, wohin das Maul bei seiner Geburt zeigte.
    const jetzt = Math.floor(s / 0.05);
    if (jetzt - spurbis > SP || jetzt < spurbis) spurbis = jetzt - SP;
    while (spurbis < jetzt) maulspur.set([mx, my, mz, vx, vy, vz], mod(++spurbis, SP) * 6);
    for (let i = 0; i < NF; i++) {
      const z = F[i]!, dauer = i % 4 === 0 ? 2.2 : 0.95, alter = mod(s + z.p * dauer, dauer), q = alter / dauer, kraft = brueller(s - alter);
      if (kraft < 0.05) { feuer.weg(i); continue; }
      const m = (Math.max(0, Math.floor((s - alter) / 0.05)) % SP) * 6, weit = alter * 66 * (1 - 0.32 * q) * (0.75 + 0.35 * z.v), br = 0.5 + weit * 0.13, x = maulspur[m]! + maulspur[m + 3]! * weit + z.x * br, y = maulspur[m + 1]! + maulspur[m + 4]! * weit + z.y * br + q * q * 5, zz = maulspur[m + 2]! + maulspur[m + 5]! * weit + z.z * br;
      if (i % 4 === 0) { feuer.weg(i); continue; }
      const heiss = (1 - q) ** 1.4 * kraft;
      feuer.setze(i, x, y, zz, 3 + 15 * q, 0.5 + 2.6 * heiss, 0.12 + 1.5 * heiss * heiss, 0.05 + 0.7 * heiss ** 4, 0.8 * Math.min(1, kraft) * (1 - q ** 3));
    }
    feuer.fertig();
    // Staub: jeder Tritt wirft einen Ring auf; dazu Rauch aus dem Maul
    for (let j = 0; j < TRITTE; j++) {
      const tr = tritt[j]!, a = RUMMEL.t - tr.t, gr = tr.kraft, leb = 2.6 + gr;
      for (let i = 0; i < NS; i++) {
        const o = j * NS + i, z = F[i]!, q = a / leb;
        if (a < 0 || q > 1) { staub.weg(o); continue; }
        const r = (4 + (12 + 10 * z.v) * (1 - Math.exp(-a * 2.6))) * (gr > 1.5 ? 1.7 : 1), an = (i / NS) * TAU + z.p, hell = 0.74 + 0.2 * z.v;
        staub.setze(o, tr.x + Math.cos(an) * r, 1.5 + z.v * (gr > 1.5 ? 40 : 11) * (1 - Math.exp(-a * 2)) + a * 1.2, tr.z + Math.sin(an) * r, (7 + 13 * Math.sqrt(q)) * (0.8 + 0.3 * gr), 0.82 * hell, 0.7 * hell, 0.54 * hell, 0.62 * weich(0, 0.06, q) * (1 - q) ** 1.3);
      }
    }
    for (let i = 0; i < NR; i++) {
      const o = TRITTE * NS + i, z = F[i + 60]!, alter = mod(s + z.p * 3, 3), q = alter / 3, kraft = brueller(s - alter);
      if (kraft < 0.05) { staub.weg(o); continue; }
      const m = (Math.max(0, Math.floor((s - alter) / 0.05)) % SP) * 6, weit = 14 + 40 * (1 - Math.exp(-alter * 1.8)), hell = 0.32 + 0.5 * q;
      staub.setze(o, maulspur[m]! + maulspur[m + 3]! * weit + z.x * (3 + 9 * q), maulspur[m + 1]! + maulspur[m + 4]! * weit + z.y * 5 + alter * 7, maulspur[m + 2]! + maulspur[m + 5]! * weit + z.z * (3 + 9 * q), 6 + 17 * q, hell, hell * 0.92, hell * 0.88, 0.5 * weich(0, 0.2, q) * (1 - q));
    }
    staub.fertig();

    // Autos hüpfen bei jedem Tritt, je näher, desto höher
    const tr = tritt[letzter]!;
    AUTOS.forEach(([x, z, yaw], i) => {
      const f = F[i]!, d = Math.hypot(x - tr.x, z - tr.z), a = RUMMEL.t - tr.t - d / 190, v = (4 + 14 * Math.exp(-d / 110)) * (0.8 + 0.4 * f.v) * Math.min(1.5, tr.kraft), T = v / 11, y = a > 0 && a < T ? v * a - 11 * a * a : 0, dreh = y > 0 ? Math.sin((a / T) * Math.PI) : 0, nachf = a > T ? Math.exp(-7 * (a - T)) * Math.sin(22 * (a - T)) * 0.06 : 0;
      autos.setze(i, P.set(x, y, z), Q.setFromAxisAngle(OBEN, yaw + 0.25 * f.x * dreh).multiply(Q2.setFromAxisAngle(ACHSE.set(1, 0, 0), 0.42 * f.y * dreh + nachf)).multiply(Q2.setFromAxisAngle(ACHSE.set(0, 0, 1), 0.5 * f.z * dreh)), weich(0, 0.6, RUMMEL.wahn));
    });
    autos.fertig();

    // Hubschrauber umkreisen den Kopf und leuchten ihn an
    for (let i = 0; i < 2; i++) {
      const an = s * (i ? -0.62 : 0.5) + i * 2.4 + gier, r = 44 + 7 * Math.sin(s * 0.7 + i * 2), fern = 1 - weich(0, 3.4, s) + weich(2.6, 0, ende), kx = e.wurzel.position.x, kz = e.wurzel.position.z;
      P.set(kx + Math.sin(an) * (r + fern * 160), 60 + i * 9 + 4 * Math.sin(s * 0.9 + i) + fern * 30 + 7 * bruell, kz + Math.cos(an) * (r + fern * 160));
      const ri = Math.atan2(kx - P.x, kz - P.z);
      Q.setFromAxisAngle(OBEN, ri + (i ? 0.5 : -0.5)).multiply(Q2.setFromAxisAngle(ACHSE.set(1, 0, 0), 0.16)).multiply(Q2.setFromAxisAngle(ACHSE.set(0, 0, 1), (i ? -1 : 1) * 0.2 + 0.08 * Math.sin(s * 2 + i)));
      helis.setze(i, P, Q, 1.7);
      rotor.setze(i, P2.set(0, 1.8 * 1.7, 0).applyQuaternion(Q).add(P), Q.multiply(Q2.setFromAxisAngle(OBEN, s * 23 + i)), 1.7);
      const st = 0.5 * (1 - fern) * RUMMEL.wahn;
      licht.setze(i, P.addScaledVector(OBEN, -2.6), P2.set(misch(mx, kx, 0.3) + 5 * Math.sin(s * 1.6 + i), my - 6, misch(mz, kz, 0.3)), 8, 1.0 * st, 0.88 * st, 0.62 * st);
    }
    helis.fertig(); rotor.fertig(); licht.fertig();
  });

  const e = echse(b);
  ev.add(e.wurzel);
  const NF = 260, NS = 26, NR = 40, r = rng(77), F = Array.from({ length: NF }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 2 - 1, p: r(), v: r() }));
  const staub = new Wolke(b, ev, TRITTE * NS + NR, false), feuer = new Wolke(b, ev, NF, false), Q2 = new Quaternion();
  const AUTOS: (readonly [number, number, number])[] = [];
  for (let i = 0; i < 13; i++) { AUTOS.push([-40 + i * 17.5 + r() * 4, -5.2, Math.PI / 2], [-46 + i * 17.5 + r() * 4, 108.2, -Math.PI / 2]); if (i < 6) AUTOS.push([158, 6 + i * 16 + r() * 4, 0]); }
  const autos = Schar.ausBausatz(b, ev, AUTOS.length, (k) => wagen(k, '#ffffff', 'kombi')).faerbe(['#e0553a', '#f0c04a', '#5fb0a8', '#f2ead6', '#4a7fa8', '#d98aa0', '#7f9a5a'], 'paint');
  const helis = Schar.ausBausatz(b, ev, 2, (k) => {
    const o = at(0, 0, 0, 0);
    loft(k, o, [[0, 2.5, 0.3, 0.2], [0, 2.1, 0.85, 0.75], [0.1, 0.6, 1.15, 1.15], [0.15, -1.0, 1.0, 1.0], [0.5, -2.2, 0.4, 0.42], [0.8, -5.6, 0.18, 0.18]], '#2d3f4c', 'paint', 0, 14);
    loft(k, o, [[0.12, 0.3, 1.19, 1.19], [0.14, -0.2, 1.14, 1.14]], '#e8b23a', 'paint', 0, 14);
    loft(k, o, [[0.1, 2.56, 0.3, 0.2], [0.25, 2.1, 0.8, 0.65], [0.45, 0.9, 1.08, 0.9]], '#8fb0ba', 'glass', 0, 14);
    for (const q of [0, 1]) { const f: P3[] = [[0, 0.7, -5.2], [0, 2.2, -6.1], [0, 2.2, -5.5], [0, 0.95, -4.5]]; k.poly('paint', q ? f.reverse() : f, [[0, 0], [1, 0], [1, 1], [0, 1]], '#e8b23a'); }
    for (const q of [-1, 1]) { k.tube('paint', [[q * 0.95, -1.55, 1.9], [q * 0.95, -1.65, 1.4], [q * 0.95, -1.65, -1.5]], 0.06, 6, '#3a3936'); for (const d of [0.9, -0.8]) k.tube('paint', [[q * 0.6, -0.7, d], [q * 0.95, -1.62, d]], 0.045, 5, '#3a3936'); }
    k.tube('paint', [[0, 1.1, 0], [0, 1.75, 0]], 0.1, 7, '#3a3936'); ball(k, [0, -1.25, 1.9], 0.34, '#fff2c8', 'glow');
  });
  const rotor = Schar.ausBausatz(b, ev, 2, (k) => { for (const a of [0, 90]) k.box('dark', at(0, 0, 0, a), -4.8, 4.8, -0.02, 0.03, -0.13, 0.13, '#2b2a28', ''); });
  const licht = new Kegel(b, ev, 2);
}

// --- Sie sind gelandet -------------------------------------------------------------------------------------------------------

/** Blechplatten mit Fugen, Klappen und kleinen Fenstern. */
const blech = (): CanvasTexture => bild('blech', 512, (x, n) => {
  const r = rng(91);
  x.fillStyle = '#b4b4b4';
  x.fillRect(0, 0, n, n);
  const teile = (a: number, c: number, w: number, h: number, tief: number): void => {
    if (tief > 0 && (w > 150 || h > 150 || r() < 0.72)) { const q = 0.35 + r() * 0.3; if (w > h) { teile(a, c, w * q, h, tief - 1); teile(a + w * q, c, w * (1 - q), h, tief - 1); } else { teile(a, c, w, h * q, tief - 1); teile(a, c + h * q, w, h * (1 - q), tief - 1); } return; }
    const g = 150 + r() * 90;
    x.fillStyle = `rgb(${g},${g},${g + 5})`;
    x.fillRect(a + 1.5, c + 1.5, w - 3, h - 3);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(a + 1.5, c + 1.5, w - 3, 2);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(a + 1.5, c + h - 4, w - 3, 2.5);
    if (r() < 0.3) for (let i = 0; i < 4; i++) { x.fillStyle = '#4a4c55'; x.fillRect(a + w * 0.2 + i * w * 0.16, c + h * 0.4, w * 0.09, h * 0.2); }
  };
  teile(0, 0, n, n, 7);
});

/** Kuh, 2,4 m lang, Kopf bei +z. */
function kuh(h: Huelle): void {
  const fell = (sx: number) => (l: number, w: number): Tint => (Math.sin(l * 9 + sx) * Math.cos(w * 2 + sx) + 0.4 * Math.sin(w * 3 + l * 14) > 0.18 ? '#241d1a' : '#f6f0e4');
  h.rohr(glatt([[0, 1.15, -1.1, 0.05, 0.05], [0, 1.15, -1.02, 0.36, 0.38], [0, 1.1, -0.6, 0.47, 0.46], [0, 1.05, 0, 0.5, 0.5], [0, 1.12, 0.5, 0.43, 0.45], [0, 1.25, 0.85, 0.3, 0.34], [0, 1.45, 1.1, 0.2, 0.24], [0, 1.55, 1.2, 0.05, 0.05]], 22), 16, fell(0.4));
  h.rohr(glatt([[0, 1.62, 1.0, 0.05, 0.05], [0, 1.6, 1.08, 0.2, 0.2], [0, 1.5, 1.35, 0.17, 0.17], [0, 1.38, 1.58, 0.15, 0.13], [0, 1.36, 1.68, 0.04, 0.04]], 12), 12, (l) => (l > 0.62 ? '#e8a0a0' : '#f6f0e4'));
  h.kugel([0, 0.62, -0.5], [0.24, 0.17, 0.26], '#f0a8a8');
  for (const e of [-1, 1]) {
    for (const z of [-0.78, 0.62]) { h.rohr(glatt([[e * 0.27, 1.05, z, 0.15, 0.17], [e * 0.3, 0.6, z + 0.03, 0.09, 0.1], [e * 0.3, 0.2, z, 0.065, 0.07], [e * 0.3, 0.1, z, 0.08, 0.09]], 8), 8, '#f6f0e4'); h.rohr([[e * 0.3, 0.12, z, 0.085, 0.095], [e * 0.3, 0, z + 0.02, 0.1, 0.12], [e * 0.3, -0.01, z + 0.02, 0.01, 0.01]], 8, '#2a2320'); }
    h.kegel([e * 0.12, 1.75, 1.08], [e * 0.3, 1.98, 1.12], 0.055, '#e8dcc0'); h.kugel([e * 0.3, 1.64, 1.05], [0.16, 0.05, 0.08], '#241d1a', 0, 8, 5); h.kugel([e * 0.165, 1.62, 1.26], [0.045, 0.06, 0.05], '#ffffff', 0, 8, 5); h.kugel([e * 0.195, 1.62, 1.285], [0.024, 0.034, 0.028], '#0d0b0a', 0, 6, 4);
  }
  h.rohr(glatt([[0, 1.35, -1.08, 0.04, 0.04], [0.08, 1.3, -1.3, 0.03, 0.03], [0.02, 0.85, -1.42, 0.025, 0.025], [0, 0.7, -1.4, 0.07, 0.07], [0, 0.55, -1.38, 0.01, 0.01]], 12), 7, (l) => (l > 0.65 ? '#241d1a' : '#f6f0e4'));
}

function gelandet(b: Buehne): void {
  const R = 78, HOCH = 60, VORAUS = 140, r = rng(404), Q2 = new Quaternion(), blick = { x: 1, z: 0 }, mitte = new Vector3(), tempo = new Vector3(), fahrer = new Vector3(), schraeg = new Quaternion();
  const zielX = (): number => klemm(RUMMEL.x + RUMMEL.dx * VORAUS, -90, 195), zielZ = (): number => klemm(RUMMEL.z + RUMMEL.dz * VORAUS, -115, 190);
  const NU = 15, HOL = 13, AUTO = 5, PALME = 3, KUH = 3;
  const LICHT: readonly (readonly [n: number, r: number, y: number, gr: number, wellen: number])[] = [[60, R + 1.0, 0.6, 1.5, 4], [40, 51.5, -8, 1.2, 4], [20, 25.5, -10.2, 1.1, 2]];
  const NL = LICHT.reduce((s, l) => s + l[0], 0);

  /** Bahn einer Untertasse: Keil quer durchs Bild, Ring um den Fahrer, Achterschleife, wieder Keil und fort. */
  const bahn = (i: number, s: number, o: Vector3): void => {
    const e = (i % 2 ? 1 : -1) * Math.ceil(i / 2), tief = Math.ceil(i / 2), q = (s - 1.2) / 4, c = RUMMEL.dauer - s;
    // Keil: von hinten über den Kopf nach vorn und in weitem Bogen zurück
    const bg = q * 3.6 - 1.2, kx = blick.x, kz = blick.z, vorn = 88 * Math.sin(bg) - tief * 5.5, seite = 40 * Math.cos(bg * 0.8) - 30 + e * 7;
    const ax = fahrer.x + kx * vorn - kz * seite, az = fahrer.z + kz * vorn + kx * seite, ay = 19 + 14 * Math.abs(Math.cos(bg)) + tief * 1.1;
    // Ring: abwechselnd zwei Höhen, gegenläufig, atmet mit dem Schlag
    const lauf = i % 2 ? 1 : -1, w = (i / NU) * TAU * 1 + s * (0.85 + 0.12 * (i % 2)) * lauf, rr = 27 + (i % 2) * 9 + 2.5 * Math.sin(s * 1.3 + i), rx = fahrer.x + Math.sin(w) * rr, rz = fahrer.z + Math.cos(w) * rr, ry = 9 + (i % 2) * 6 + 2.2 * Math.abs(Math.sin(RUMMEL.takt * Math.PI * 0.5 + i * 0.4));
    // Achterschleife hintereinander her
    const v = s * 1.05 - i * 0.2, lx = fahrer.x + kx * 34 + Math.sin(v) * 46 * -kz + Math.sin(v * 2) * 16 * kx, lz = fahrer.z + kz * 34 + Math.sin(v) * 46 * kx + Math.sin(v * 2) * 16 * kz, ly = 17 + 9 * Math.cos(v * 2);
    const m1 = weich(6.2, 8.6, s), m2 = weich(14, 16.6, s), m3 = weich(3.4, 2, c), fort = weich(2.4, 0, c) ** 2;
    o.set(misch(misch(ax, rx, m1), lx, m2), misch(misch(ay, ry, m1), ly, m2), misch(misch(az, rz, m1), lz, m2));
    o.set(misch(o.x, mitte.x + e * 9, m3), misch(o.y, HOCH - 26 + tief * 2 - fahrer.y, m3), misch(o.z, mitte.z - tief * 6, m3));
    o.y += fahrer.y + fort * 150 + 120 * (1 - weich(0.4, 2.2, s));
    if (o.y < 7) o.y = 7 + (7 - o.y) * 0.1;
  };

  const ev = ereignis(b, 1, (s) => {
    blick.x = RUMMEL.dx; blick.z = RUMMEL.dz;
    fahrer.set(RUMMEL.x, RUMMEL.y, RUMMEL.z);
    mitte.set(zielX(), 0, zielZ());
    tempo.set(0, 0, 0);
    void s;
  }, (s, dt) => {
    const ende = RUMMEL.dauer - s, n2 = 1 - Math.exp(-dt * 2.4), sch = RUMMEL.schlag;
    fahrer.x += (RUMMEL.x - fahrer.x) * n2; fahrer.y += (RUMMEL.y - fahrer.y) * n2; fahrer.z += (RUMMEL.z - fahrer.z) * n2;
    // Das Schiff ist träge: es folgt dem Blick des Fahrers mit Masse und Dämpfung
    if (dt > 0) {
      const zx = zielX(), zz = zielZ(), k = Math.min(dt, 0.05);
      tempo.x += ((zx - mitte.x) * 0.5 - tempo.x * 1.35) * k; tempo.z += ((zz - mitte.z) * 0.5 - tempo.z * 1.35) * k;
      mitte.x += tempo.x * k; mitte.z += tempo.z * k;
      blick.x += (RUMMEL.dx - blick.x) * k * 0.7; blick.z += (RUMMEL.dz - blick.z) * k * 0.7;
    }
    const an = klemm(s / 3.4), heran = (1 - an) ** 3, brems = glocke(1.2, 2.6, 3.2, 5.6, s) * Math.cos((s - 2.6) * 1.5), fort = klemm((2.3 - ende) / 2.3) ** 3, zieh = glocke(3.4, 2.4, 2.3, 1.6, ende);
    const sx = mitte.x + blick.x * heran * 460 - blick.z * fort * 500, sz = mitte.z + blick.z * heran * 460 + blick.x * fort * 500, sy = HOCH + heran * 46 + fort * 260 - 5 * zieh + 1.6 * Math.sin(s * 0.8) + 0.8 * sch;
    ACHSE.set(blick.z, 0, -blick.x).normalize();
    schraeg.setFromAxisAngle(ACHSE, -0.2 * brems + 0.2 * weich(2, 5, s) + 0.02 * Math.sin(s * 0.9)).multiply(Q2.setFromAxisAngle(ACHSE.set(blick.x, 0, blick.z).normalize(), 0.035 * Math.sin(s * 0.67) + 0.5 * weich(0, 1, (2.4 - ende) / 1.4)));
    schiff.position.set(sx, sy, sz);
    schiff.quaternion.copy(schraeg).multiply(Q2.setFromAxisAngle(OBEN, s * 0.11));
    const da = weich(3.2, 4.6, s) * weich(2.4, 3.2, ende);

    // Lichterkranz: Wellen laufen im Takt um das Schiff, dazu weiche Höfe
    let j = 0;
    for (const [n, rad, y, gr, wellen] of LICHT) for (let i = 0; i < n; i++, j++) {
      const a = (i / n) * TAU, h = 0.25 + 1.0 * Math.pow(0.5 + 0.5 * Math.cos(a * wellen - RUMMEL.takt * Math.PI * 0.5), 3) + 0.35 * sch, c = FARBEN[(j % 3) + (rad > 70 ? 0 : 1)]!;
      P.set(Math.sin(a) * rad, y, Math.cos(a) * rad).applyQuaternion(schiff.quaternion).add(schiff.position);
      lampen.setze(j, P, Q.identity(), gr * (0.85 + 0.3 * h));
      (lampen.netze[0]!.instanceColor!.array as Float32Array).set([c.r * h * 2.2, c.g * h * 2.2, c.b * h * 2.2], j * 3);
      hof.setze(j, P.x, P.y, P.z, gr * 9, c.r, c.g, c.b, 0.75 * h * (1 - heran));
    }
    lampen.fertig(); lampen.netze[0]!.instanceColor!.needsUpdate = true;

    // Was die Kegel nach oben holen
    for (let i = 0; i < HOL; i++) {
      const [x, z, los] = ZIEL[i]!, D = 9, q0 = s - 3.6 - los, runde = Math.floor(Math.max(0, q0) / D), q = klemm((q0 - runde * D) / (D - 1.2)), fall = weich(2.6, 1.6, ende);
      const oben = P2.set(Math.sin(los * 5) * R * 0.32, -8.4, Math.cos(los * 5) * R * 0.32).applyQuaternion(schraeg).add(schiff.position), zug = q * q * (3 - 2 * q) * 0.55 + q * 0.45, sog = weich(0, 0.12, q);
      const f = F[i]!, sp = 3.4 * Math.sin(Math.PI * q), wi = q0 * 1.5 + i;
      P.set(misch(x, oben.x, zug) + Math.sin(wi) * sp, misch(0.2, oben.y, zug) + 0.7 * Math.sin(q0 * 2.3) * sog, misch(z, oben.z, zug) + Math.cos(wi) * sp);
      if (fall > 0) P.y *= 1 - fall * fall;
      const gr = q0 < 0 ? 0 : weich(7, 20, P.distanceTo(fahrer)) * weich(0, 0.05, q) * (1 - weich(0.9, 1, q)) * RUMMEL.wahn;
      Q.setFromAxisAngle(ACHSE.set(f.x, f.y * 0.6, f.z).normalize(), sog * q0 * (0.55 + 0.7 * f.v)).multiply(Q2.setFromAxisAngle(OBEN, q0 * 0.8 + i));
      if (i < AUTO) autos.setze(i, P, Q, gr * 1.35);
      else if (i < AUTO + PALME) palmen.setze(i - AUTO, P, Q, gr);
      else if (i < AUTO + PALME + KUH) kuehe.setze(i - AUTO - PALME, P, Q, gr * 4.4);
      else donuts.setze(i - AUTO - PALME - KUH, P, Q, gr * 1.6);
      const c = FARBEN[i % 3]!, st = (q0 < -0.7 ? 0 : 0.5) * da * (0.8 + 0.35 * sch);
      kegel.setze(i, oben, P2.set(x, -0.5, z), 7.5, misch(c.r, 1, 0.45) * st, misch(c.g, 1, 0.45) * st, misch(c.b, 1, 0.45) * st);
    }
    // Hauptstrahl aus dem Bauch
    P.set(0, -9, 0).applyQuaternion(schraeg).add(schiff.position);
    kegel.setze(HOL, P, P2.set(mitte.x, -1, mitte.z), 21, 0.3 * da, 0.5 * da, 0.42 * da);
    autos.fertig(); palmen.fertig(); kuehe.fertig(); donuts.fertig();

    // Untertassen: legen sich in die Kurve, Nase in Flugrichtung
    for (let i = 0; i < NU; i++) {
      bahn(i, s, P); bahn(i, s + 0.12, P2);
      const vx = (P2.x - P.x) / 0.12, vz = (P2.z - P.z) / 0.12, v = Math.hypot(vx, vz) || 1;
      bahn(i, s + 0.24, P2);
      const bx = (P2.x - P.x) / 0.24 - vx, bz = (P2.z - P.z) / 0.24 - vz, kurve = klemm((bx * vz - bz * vx) / v * 0.16, -0.8, 0.8);
      Q.setFromAxisAngle(OBEN, Math.atan2(vx, vz)).multiply(Q2.setFromAxisAngle(ACHSE.set(1, 0, 0), klemm(v * 0.009, 0, 0.42))).multiply(Q2.setFromAxisAngle(ACHSE.set(0, 0, 1), -kurve + 0.08 * Math.sin(s * 3 + i)));
      const gr = 1.15 * RUMMEL.wahn;
      tassen.setze(i, P, Q, gr);
      const c = FARBEN[i % 4]!;
      hof.setze(NL + i, P.x, P.y - 1, P.z, 9, c.r, c.g, c.b, 0.55 + 0.35 * sch);
      const st = 0.32 * glocke(7, 9, 14, 15.5, s);
      if (st > 0.01) { P2.set(P.x, Math.max(-0.5, P.y - 16), P.z); kegel.setze(HOL + 1 + i, P, P2, 3.6, c.r * st, c.g * st, c.b * st); } else kegel.weg(HOL + 1 + i);
    }
    tassen.fertig(); kegel.fertig();
    P.set(0, -9.5, 0).applyQuaternion(schraeg).add(schiff.position);
    hof.setze(NL + NU, P.x, P.y, P.z, 60, 0.6, 1, 0.85, 0.5 * (0.5 + 0.5 * da) + 0.15 * sch);
    hof.fertig();
  });

  const FARBEN = ['#ff9a4a', '#ff5f9a', '#5fe0ff', '#ffe08a'].map((c) => new Color(c));
  const F = Array.from({ length: HOL }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 2 - 1, v: r() }));
  const ZIEL: readonly (readonly [number, number, number])[] = [[18, -6, 0], [124, -6, 1.6], [154, 40, 3], [60, 105, 2.2], [-15, 56, 4.4], [100, 103, 0.8], [42, -4, 3.6], [153, 84, 5.2], [96, 24, 0.5], [32, 66, 2.8], [120, 80, 5.8], [66, -7, 2.4], [134, 104, 4.8]];

  // Schiff: gestufter Teller, Rippen und Düsen unten, Kuppel oben
  const h = new Huelle(), stufe = (pr: readonly (readonly [number, number])[], f: Farbe, seg = 96): void => { for (let i = 0; i + 1 < pr.length; i++) { const [r0, y0] = pr[i]!, [r1, y1] = pr[i + 1]!; h.rohr([[0, y0, 0, r0, r0], [0, misch(y0, y1, 0.5) + (Math.abs(y1 - y0) < 0.01 ? 0.001 : 0), 0, (r0 + r1) / 2, (r0 + r1) / 2], [0, y1 + 0.002, 0, r1, r1]], seg, f, { kachel: 34 }); } };
  // Reihenfolge von unten nach oben, damit die Flächen nach außen zeigen
  stufe([[0.1, -10], [9, -10], [12, -8.6], [23, -8.4], [24, -9.6], [27, -9.6], [28, -7.4]], '#6f7488');
  stufe([[28, -7.4], [48, -6.2], [49, -7.4], [54, -7.2], [55, -5.0]], '#8b90a6');
  stufe([[55, -5], [70, -2.6], [R - 1.5, -1.4], [R, -0.4]], '#a5a9bc');
  stufe([[R, -0.4], [R + 0.6, 0.6], [R, 1.7]], '#4a4e60');
  stufe([[R, 1.7], [62, 5], [44, 8.6], [30, 11.4], [29, 13], [26, 13.6]], '#c3c6d4');
  stufe([[26, 13.6], [25, 17], [21, 21.4], [14, 24.6], [6, 26.2], [0.1, 26.6]], '#59b7c9', 48);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, s = Math.sin(a), c = Math.cos(a), p = (rr: number, y: number, w: number, hh: number): Ring => [s * rr, y, c * rr, w, hh]; h.rohr([p(28, -7.6, 0.3, 0.3), p(30, -7.9, i % 2 ? 1.1 : 2.1, 0.9), p(62, -4.8, i % 2 ? 0.9 : 1.7, 0.9), p(74, -2.4, 0.5, 0.5)], 6, i % 2 ? '#5d6276' : '#747a92', { kachel: 13 }); }
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU, s = Math.sin(a) * 41, c = Math.cos(a) * 41; h.rohr([[s, -5.6, c, 3.2, 3.2], [s, -8.2, c, 2.7, 2.7], [s, -8.3, c, 2, 2], [s, -6.9, c, 1.8, 1.8], [s, -6.8, c, 0.05, 0.05]].reverse() as unknown as Ring[], 14, (l) => (l < 0.4 ? '#ffd9a0' : '#565b70'), { kachel: 13 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, s = Math.sin(a), c = Math.cos(a); h.rohr(glatt([[s * 10, -8.8, c * 10, 1.2, 1.2], [s * 15, -14, c * 15, 0.8, 0.8], [s * 13, -19, c * 13, 0.45, 0.45], [s * 8, -22, c * 8, 0.05, 0.05]], 14), 8, '#8b90a6', { kachel: 13 }); }
  const metall = einmal('raumschiff', () => klar(new MeshStandardMaterial({ name: 'raumschiff', vertexColors: true, map: blech(), bumpMap: blech(), bumpScale: 2.5, roughness: 0.42, metalness: 0.55, side: DoubleSide })));
  const schiff = new Group(), rumpf = new Mesh(h.geometrie(b), metall);
  rumpf.frustumCulled = false;
  schiff.add(rumpf);
  ev.add(schiff);
  const kg = new SphereGeometry(1, 10, 7);
  b['own'].geometries.push(kg);
  const lampen = new Schar(ev, [[kg, einmal('lampen', () => new MeshBasicMaterial({ name: 'lampen', color: '#ffffff', fog: false }))]], NL).faerbe(['#ffffff']);
  const hof = new Wolke(b, ev, NL + NU + 1, true), kegel = new Kegel(b, ev, HOL + 1 + NU, 0.16);

  // Untertasse mit grünem Piloten, der oben herausschaut
  const t = new Huelle();
  t.rohr(glatt([[0, -1.1, 0, 0.05, 0.05], [0, -1.05, 0, 1.3, 1.3], [0, -0.45, 0, 2.9, 2.9], [0, 0, 0, 3.7, 3.7], [0, 0.3, 0, 3.5, 3.5], [0, 0.75, 0, 2.0, 2.0], [0, 1.15, 0, 1.45, 1.45], [0, 1.1, 0, 1.15, 1.15], [0, 0.8, 0, 0.05, 0.05]], 24), 26, (l) => (l > 0.33 && l < 0.44 ? '#ff7a5c' : l > 0.72 ? '#ffe08a' : '#c9cede'));
  t.kugel([0, 1.95, 0], [0.92, 1.1, 0.85], '#7fd86a', 0, 14, 9); t.rohr([[0, 0.6, 0, 0.5, 0.5], [0, 1.3, 0, 0.35, 0.35]], 9, '#7fd86a');
  for (const e of [-1, 1]) { t.kugel([e * 0.4, 2.05, 0.68], [0.3, 0.42, 0.2], '#12151c', 0, 9, 6); t.kugel([e * 0.36, 2.2, 0.86], [0.08, 0.1, 0.05], '#ffffff', 0, 6, 4); t.rohr([[e * 0.3, 2.8, 0, 0.06, 0.06], [e * 0.62, 3.6, 0, 0.05, 0.05]], 5, '#7fd86a'); t.kugel([e * 0.62, 3.65, 0], [0.17, 0.17, 0.17], '#ffd23f', 0, 7, 5); t.rohr([[e * 0.7, 1.0, 0.5, 0.14, 0.14], [e * 1.5, 1.7, 0.9, 0.12, 0.12], [e * 1.7, 2.5, 0.9, 0.16, 0.16], [e * 1.7, 2.7, 0.9, 0.03, 0.03]], 7, '#7fd86a'); }
  const lack = einmal('lack', () => new MeshStandardMaterial({ name: 'lack', vertexColors: true, roughness: 0.32, metalness: 0.15 })), tassen = new Schar(ev, [[t.geometrie(b), lack]], NU);

  const autos = Schar.ausBausatz(b, ev, AUTO, (k) => wagen(k, '#ffffff', 'kombi')).faerbe(['#e0553a', '#f0c04a', '#5fb0a8', '#d98aa0', '#4a7fa8'], 'paint');
  const palmen = Schar.ausBausatz(b, ev, PALME, (k) => { palm(k, 0, -5, 0, 11, 'fan', 902); ball(k, [0, -5.2, 0], 1.1, '#6b4c34', 'dark'); });
  const ku = new Huelle(); kuh(ku);
  const kuehe = new Schar(ev, [[ku.geometrie(b), einmal('fell', () => new MeshStandardMaterial({ name: 'fell', vertexColors: true, roughness: 0.75 }))]], KUH);
  const d = new Huelle(), N = 40;
  d.rohr(Array.from({ length: N + 1 }, (_, i): Ring => { const a = (i / N) * TAU; return [0, Math.sin(a) * 4, Math.cos(a) * 4, 1.55, 1.55]; }), 18, (_, w) => (Math.cos(w) > 0.12 + 0.0 ? '#f084ac' : '#dfa05c'));
  for (let i = 0; i < 70; i++) { const a = r() * TAU, w = (r() - 0.5) * 2, x = Math.cos(w) * 1.6, rr = 4 + Math.sin(w) * 1.6, y = Math.sin(a) * rr, z = Math.cos(a) * rr, q = r() * TAU; d.rohr([[x, y, z, 0.09, 0.09], [x, y + Math.cos(q) * 0.5, z + Math.sin(q) * 0.5, 0.09, 0.09]], 5, ['#fff4dc', '#5fc4c0', '#ffd23f', '#e8502f'][i % 4]!); }
  const donuts = new Schar(ev, [[d.geometrie(b), lack]], HOL - AUTO - PALME - KUH);
}

export function spektakelArroyo(b: Buehne, built: BuiltLevel): void {
  void built;
  riesenechse(b);
  gelandet(b);
}
