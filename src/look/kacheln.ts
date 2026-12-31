/**
 * src/look/kacheln.ts: viele Kacheln eines Stoffs in einem Netz. Gezeichnet werden nur die Kacheln im Blick, alle mit einem einzigen Auftrag
 * (WEBGL_multi_draw). Einzeln waren es über tausend Zeichenaufrufe je Bild, und deren Vorbereitung kostete mehr als das Zeichnen selbst.
 * three kennt das nur für BatchedMesh, das eine Matrix je Teil im Shader liest. Die Kacheln stehen aber schon in Weltkoordinaten: Deshalb
 * tauscht das Netz nur den einen drawElements-Aufruf aus, den three zwischen onBeforeRender und onAfterRender macht.
 */
import { RUMMEL } from './weit/rummel';
import { BufferAttribute, Frustum, Matrix4, Mesh, Sphere, Vector3, type BufferGeometry, type Camera, type Material, type WebGLRenderer } from 'three';

export interface Kachel { readonly start: number; readonly anzahl: number; readonly kugel: Sphere }
interface MultiDraw { multiDrawElementsWEBGL(mode: number, counts: Int32Array, co: number, type: number, offsets: Int32Array, oo: number, n: number): void }
type Kontext = WebGL2RenderingContext;

/** Der Auftrag des Netzes, das gerade gezeichnet wird. */
const auftrag = { an: false, n: 0, zahl: new Int32Array(256), ab: new Int32Array(256) };
const umgestellt = new WeakSet<object>();

function umstellen(c: Kontext): void {
  if (umgestellt.has(c)) return;
  umgestellt.add(c);
  const einzeln = c.drawElements.bind(c), multi = c.getExtension('WEBGL_multi_draw') as MultiDraw | null;
  c.drawElements = (mode, count, type, offset) => {
    if (!auftrag.an) { einzeln(mode, count, type, offset); return; }
    if (auftrag.n === 0) return;
    if (multi) multi.multiDrawElementsWEBGL(mode, auftrag.zahl, 0, type, auftrag.ab, 0, auftrag.n);
    else for (let i = 0; i < auftrag.n; i++) einzeln(mode, auftrag.zahl[i]!, type, auftrag.ab[i]!);
  };
}

const M = new Matrix4(), F = new Frustum(), P = new Vector3();

export class Kachelnetz extends Mesh {
  private readonly weit: Float32Array;
  private readonly folge: number[] = [];
  private readonly kacheln: readonly Kachel[];

  constructor(g: BufferGeometry, stoff: Material, kacheln: readonly Kachel[]) {
    super(g, stoff);
    this.kacheln = kacheln;
    this.weit = new Float32Array(kacheln.length);
    this.onBeforeRender = (gl, _s, cam, _g, m) => this.waehle(gl, cam, !m.transparent);
    this.onAfterRender = () => { auftrag.an = false; };
    this.onBeforeShadow = (gl, _o, _c, cam) => this.waehle(gl, cam, false);
    this.onAfterShadow = () => { auftrag.an = false; };
  }

  /** Die zuletzt gewählten Kacheln, in Zeichenfolge. */
  get gewaehlt(): readonly number[] { return this.folge; }

  /** Kacheln im Blick, undurchsichtige von vorn nach hinten: Was verdeckt ist, wird gar nicht erst gerechnet. */
  waehle(gl: WebGLRenderer, cam: Camera, vorn: boolean): void {
    const k = this.kacheln, f = this.folge, w = this.weit;
    umstellen(gl.getContext() as Kontext);
    // Gerechnet wird im Raum des Netzes: Manches hängt in bewegten Gruppen (Gießpfannen, Käfige, Ringe)
    F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(this.matrixWorld), cam.coordinateSystem, cam.reversedDepth);
    P.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(M.copy(this.matrixWorld).invert());
    f.length = 0;
    let alle = 0, da = 0;
    for (let i = 0; i < k.length; i++) {
      alle += k[i]!.anzahl;
      // Generalprobe: Eine Kachel wird immer gezeichnet. Sonst baut der Mac die Pipeline erst, wenn man die Fläche zum ersten Mal sieht, und das Bild steht 0,1 bis 0,2 s.
      if (!(RUMMEL.probe && i === 0) && !F.intersectsSphere(k[i]!.kugel)) continue;
      w[i] = P.distanceTo(k[i]!.kugel.center) - k[i]!.kugel.radius;
      da += k[i]!.anzahl;
      f.push(i);
    }
    if (vorn) f.sort((a, b) => w[a]! - w[b]!);
    if (auftrag.zahl.length < f.length) { auftrag.zahl = new Int32Array(f.length * 2); auftrag.ab = new Int32Array(f.length * 2); }
    const breite = this.geometry.index!.array.BYTES_PER_ELEMENT;
    f.forEach((i, n) => { auftrag.zahl[n] = k[i]!.anzahl; auftrag.ab[n] = k[i]!.start * breite; });
    auftrag.n = f.length;
    auftrag.an = true;
    // three zählt gleich das ganze Netz
    gl.info.render.triangles -= (alle - da) / 3;
  }
}

/** Teilstücke (Ecken und Nummern je Kachel) hintereinander in eine Form legen. */
export function vereine(g: BufferGeometry, teile: readonly { readonly pos: readonly number[]; readonly nrm: readonly number[]; readonly uv: readonly number[]; readonly col: readonly number[]; readonly idx: readonly number[] }[]): Kachel[] {
  const ecken = teile.reduce((s, t) => s + t.pos.length / 3, 0), ix = teile.reduce((s, t) => s + t.idx.length, 0);
  const feld = (art: 'pos' | 'nrm' | 'uv' | 'col', n: number): BufferAttribute => { const a = new Float32Array(ecken * n); let o = 0; for (const t of teile) { a.set(t[art], o); o += t[art].length; } return new BufferAttribute(a, n); };
  const pos = feld('pos', 3), index = ecken > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), aus: Kachel[] = [], p = new Vector3();
  let e = 0, o = 0;
  for (const t of teile) {
    for (let i = 0; i < t.idx.length; i++) index[o + i] = t.idx[i]! + e;
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity), n = t.pos.length / 3;
    for (let i = e; i < e + n; i++) { p.fromBufferAttribute(pos, i); lo.min(p); hi.max(p); }
    const kugel = new Sphere(lo.add(hi).multiplyScalar(0.5), 0);
    for (let i = e; i < e + n; i++) kugel.radius = Math.max(kugel.radius, kugel.center.distanceTo(p.fromBufferAttribute(pos, i)));
    aus.push({ start: o, anzahl: t.idx.length, kugel });
    e += n; o += t.idx.length;
  }
  g.setAttribute('position', pos); g.setAttribute('normal', feld('nrm', 3)); g.setAttribute('uv', feld('uv', 2)); g.setAttribute('color', feld('col', 3));
  g.setIndex(new BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return aus;
}
