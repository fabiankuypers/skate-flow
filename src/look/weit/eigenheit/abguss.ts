/**
 * src/look/weit/eigenheit/abguss.ts: Abguss der Spielfigur. nimmPose() merkt sich billig die Knochen des Augenblicks, giesse() rechnet
 * daraus erst bei Bedarf ein festes Netz: Schaufensterpuppe, Standbild, Daumenkino. Nullpunkt = Füße des Fahrers, Blick nach -z.
 */
import { Color, Quaternion, BufferAttribute, BufferGeometry, Matrix3, Matrix4, SkinnedMesh, Vector3, type Mesh, type Object3D } from 'three';
import { Vielfach, type Werkbank } from './basis';

interface Haut { readonly netz: SkinnedMesh; readonly m: Float32Array }
interface Fest { readonly netz: Mesh; readonly m: Matrix4 }
export interface Pose { readonly haeute: readonly Haut[]; readonly fest: readonly Fest[] }

let quelle: Object3D | null = null, brettQuelle: Object3D | undefined;
/** Die Sitzung meldet den Rahmen der Spielfigur an (skaterView.rahmen), am Ende null. */
export function abgussVon(rahmen: Object3D | null): void {
  quelle = rahmen; brettQuelle = rahmen?.getObjectByName('brett');
  knoten.length = 0; letzterRahmen = null;
}

const sichtbar = (o: Object3D, bis: Object3D): boolean => { for (let p: Object3D | null = o; p && p !== bis; p = p.parent) if (!p.visible) return false; return true; };

/** Haltung von Körper und Brett im letzten gezeichneten Bild. null, solange es keine Figur gibt. */
export function nimmPose(): Pose | null {
  if (!quelle) return null;
  const q = quelle, inv = new Matrix4().copy(q.matrixWorld).invert(), haeute: Haut[] = [], fest: Fest[] = [], M = new Matrix4();
  q.traverse((o) => {
    const n = o as Mesh;
    if (!n.isMesh || !n.geometry.getAttribute('position') || !sichtbar(n, q)) return;
    if (n instanceof SkinnedMesh) {
      const b = n.skeleton.bones, m = new Float32Array(b.length * 16);
      b.forEach((k, i) => M.multiplyMatrices(inv, k.matrixWorld).multiply(n.skeleton.boneInverses[i]!).multiply(n.bindMatrix).toArray(m, i * 16));
      haeute.push({ netz: n, m });
    } else fest.push({ netz: n, m: new Matrix4().multiplyMatrices(inv, n.matrixWorld) });
  });
  return haeute.length ? { haeute, fest } : null;
}

/** Festes Netz aus einer Pose: position und normal. mitBrett = false lässt das Brett weg. */
export function giesse(p: Pose, mitBrett = true): BufferGeometry {
  const teile = [...p.haeute.map((h) => h.netz.geometry), ...(mitBrett ? p.fest.map((f) => f.netz.geometry) : [])];
  const V = teile.reduce((s, g) => s + g.getAttribute('position').count, 0), I = teile.reduce((s, g) => s + (g.index?.count ?? g.getAttribute('position').count), 0);
  const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), idx = new Uint32Array(I), v = new Vector3(), w = new Vector3();
  let k = 0, j = 0;
  const reihe = (g: BufferGeometry): void => { const n = g.getAttribute('position').count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[j++] = k + g.index.getX(i); else for (let i = 0; i < n; i++) idx[j++] = k + i; };
  for (const { netz, m } of p.haeute) {
    const g = netz.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), S = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight');
    reihe(g);
    for (let i = 0; i < P.count; i++, k++) {
      v.fromBufferAttribute(P, i); w.fromBufferAttribute(N, i);
      let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, s = 0;
      for (let q = 0; q < 4; q++) {
        const e = W.getComponent(i, q);
        if (e === 0) continue;
        const o = S.getComponent(i, q) * 16;
        s += e;
        x += e * (m[o]! * v.x + m[o + 4]! * v.y + m[o + 8]! * v.z + m[o + 12]!); y += e * (m[o + 1]! * v.x + m[o + 5]! * v.y + m[o + 9]! * v.z + m[o + 13]!); z += e * (m[o + 2]! * v.x + m[o + 6]! * v.y + m[o + 10]! * v.z + m[o + 14]!);
        a += e * (m[o]! * w.x + m[o + 4]! * w.y + m[o + 8]! * w.z); b += e * (m[o + 1]! * w.x + m[o + 5]! * w.y + m[o + 9]! * w.z); c += e * (m[o + 2]! * w.x + m[o + 6]! * w.y + m[o + 10]! * w.z);
      }
      const t = 1 / (s || 1), l = 1 / (Math.hypot(a, b, c) || 1);
      pos[k * 3] = x * t; pos[k * 3 + 1] = y * t; pos[k * 3 + 2] = z * t;
      nor[k * 3] = a * l; nor[k * 3 + 1] = b * l; nor[k * 3 + 2] = c * l;
    }
  }
  if (mitBrett) for (const { netz, m } of p.fest) {
    const g = netz.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), Q = new Matrix3().getNormalMatrix(m);
    reihe(g);
    for (let i = 0; i < P.count; i++, k++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, k * 3);
      if (N) w.fromBufferAttribute(N, i).applyMatrix3(Q).normalize().toArray(nor, k * 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Für ganze Ladenzeilen reichen die echten Gelenke und das Brett. Jedes Glied ist eine Instanz. */
const PUNKTE = ['pelvis', 'spine_02', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'middle_02_l',
  'upperarm_r', 'lowerarm_r', 'hand_r', 'middle_02_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r', 'brett'];
const TEILE = [
  [0, 1, 0.165], [1, 2, 0.19], [4, 8, 0.105], [2, 3, 0.076], [12, 16, 0.127],
  [4, 5, 0.086], [5, 6, 0.061], [6, 7, 0.055], [8, 9, 0.086], [9, 10, 0.061], [10, 11, 0.055],
  [12, 13, 0.112], [13, 14, 0.088], [14, 15, 0.081], [16, 17, 0.112], [17, 18, 0.088], [18, 19, 0.081],
] as const;
const achse = new Vector3(0, 1, 0), inv = new Matrix4(), a = new Vector3(), v = new Vector3(), s = new Vector3(), q = new Quaternion();
const punkte = PUNKTE.map(() => new Vector3());
const knoten: (Object3D | undefined)[] = [];
let letzterRahmen: Object3D | null = null;

export class Gelenkpose {
  readonly teile = TEILE.map(() => new Matrix4());
  readonly kopf = new Matrix4();
  readonly brett = new Matrix4();
  bereit = false;
  nimm(): boolean {
    if (!quelle) return false;
    if (letzterRahmen !== quelle) {
      letzterRahmen = quelle;
      for (let i = 0; i < PUNKTE.length; i++) knoten[i] = quelle.getObjectByName(PUNKTE[i]!);
    }
    inv.copy(quelle.matrixWorld).invert();
    for (let i = 0; i < knoten.length; i++) {
      const o = knoten[i];
      if (!o) return false;
      punkte[i]!.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
    }
    // Vor dem ersten gezeichneten Fahrer liegen alle Gelenke im Ursprung.
    if (punkte[0]!.distanceToSquared(punkte[3]!) < 0.04) return false;
    for (let i = 0; i < TEILE.length; i++) {
      const [von, bis, r] = TEILE[i]!;
      a.lerpVectors(punkte[von]!, punkte[bis]!, 0.5);
      v.subVectors(punkte[bis]!, punkte[von]!);
      const h = v.length() * 0.5;
      q.setFromUnitVectors(achse, v.normalize());
      this.teile[i]!.compose(a, q, s.set(r, h + r * 0.72, r));
    }
    this.kopf.multiplyMatrices(inv, knoten[3]!.matrixWorld);
    this.brett.multiplyMatrices(inv, knoten[20]!.matrixWorld);
    return this.bereit = true;
  }
  kopiere(p: Gelenkpose): void {
    this.bereit = p.bereit;
    for (let i = 0; i < TEILE.length; i++) this.teile[i]!.copy(p.teile[i]!);
    this.kopf.copy(p.kopf); this.brett.copy(p.brett);
  }
}

/** Drei Zeichenaufrufe für alle Figuren, der Kopf darf sich selbständig machen. */
export function figuren(w: Werkbank, n: number, metall: boolean) {
  const milch = '#fff5df', gold = metall ? '#ffb733' : '#ffc54c', dunkel = metall ? '#7c2418' : '#231832';
  const leib = new Vielfach(w.g, n * TEILE.length, (f) => f.kugel(0, 0, 0, 1, 1, 1, '#ffffff', metall ? 0.82 : 0.36, 7, 10, 0.78), 0.29);
  const kopf = new Vielfach(w.g, n, (f) => {
    f.kugel(0, 0.079, 0, 0.145, 0.18, 0.16, metall ? '#ff8b38' : milch, 0.48, 10, 14);
    f.kugel(0, 0.192, 0, 0.156, 0.097, 0.167, gold, 0.36, 8, 12).kugel(0, 0.17, -0.14, 0.14, 0.019, 0.105, gold, 0.5, 6, 12);
    if (!metall) f.kugel(0, 0.094, -0.12, 0.151, 0.056, 0.062, dunkel, 0.1, 6, 12, 0.5);
  });
  const brett = new Vielfach(w.g, n, (f) => {
    f.kugel(0, 0, 0, 0.155, 0.034, 0.49, metall ? '#c13920' : '#2adacf', 0.5, 8, 16, 0.4);
    for (const z of [-0.29, 0.29]) {
      f.kugel(0, -0.06, z, 0.15, 0.03, 0.03, gold, 0.9, 6, 8);
      for (const x of [-0.12, 0.12]) f.kugel(x, -0.084, z, 0.04, 0.055, 0.055, metall ? '#ff4611' : dunkel, metall ? 1.15 : 0.1, 6, 8);
    }
  });
  const m = new Matrix4(), c = new Color();
  const farben: Color[] = [], blank = new Color('#ffe1bc'), angezogen = new Uint8Array(n).fill(1);
  for (let i = 0; i < n * TEILE.length; i++) {
    const j = i % TEILE.length, hemd = j <= 2 || j === 5 || j === 8;
    const hose = j === 4 || j === 11 || j === 12 || j === 14 || j === 15;
    leib.farbe(i, c.set(metall ? (hemd ? '#ffae30' : hose ? '#c8240c' : '#ff6632') : hemd ? '#ff3876' : hose ? '#303268' : milch));
    if (i < TEILE.length) farben.push(c.clone());
  }
  return {
    setze(i: number, p: Gelenkpose, ort: Matrix4, lose?: Matrix4, kleid = true) {
      if (angezogen[i] !== +kleid) {
        angezogen[i] = +kleid;
        for (let j = 0; j < TEILE.length; j++) leib.farbe(i * TEILE.length + j, kleid ? farben[j]! : blank);
      }
      for (let j = 0; j < TEILE.length; j++) leib.netz.setMatrixAt(i * TEILE.length + j, m.multiplyMatrices(ort, p.teile[j]!));
      kopf.netz.setMatrixAt(i, lose ?? m.multiplyMatrices(ort, p.kopf));
      brett.netz.setMatrixAt(i, m.multiplyMatrices(ort, p.brett));
    },
    fertig(zahl: number) {
      leib.netz.count = zahl * TEILE.length; kopf.netz.count = brett.netz.count = zahl;
      leib.fertig(); kopf.fertig(); brett.fertig();
    },
  };
}

let kopfQuelle: Object3D | undefined, kopfRahmen: Object3D | null = null;
/** Kopf der Spielfigur aus dem letzten gezeichneten Bild (Welt, y nach oben). */
export function kopfLage(m: Matrix4): boolean {
  if (kopfRahmen !== quelle) { kopfRahmen = quelle; kopfQuelle = quelle?.getObjectByName('head'); }
  if (!kopfQuelle) return false;
  m.copy(kopfQuelle.matrixWorld);
  return true;
}

/** Brettlage aus dem letzten gezeichneten Bild, auch mitten im Flip. */
export function brettLage(m: Matrix4): boolean {
  if (!brettQuelle) return false;
  m.copy(brettQuelle.matrixWorld);
  return true;
}
