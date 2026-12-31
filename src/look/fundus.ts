/**
 * src/look/fundus.ts: gescannte Gegenstände (public/fundus, tools/fundus) in eine Karte stellen. Der Baukasten merkt sich nur Ort,
 * Drehung und Farbe (Kit.fundus). Hier entstehen daraus Netze mit vielen Exemplaren in einem Aufruf. Die Form kommt nach: Bis die Datei
 * da ist, steht ein leeres Netz in der Szene, warmLook wartet vor Schattenbild und gebackenem Licht darauf.
 */
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, MeshDepthMaterial, Quaternion, Vector3, Color, type Camera, type Group, type Sphere } from 'three';
import { FUNDUS, type FundusInfo } from './fundusData';
import { PFLANZEN } from './pflanzenData';
import type { LookMaterialSet } from './surfaces';
import { abgehakt, gebraucht, holePuffer } from '../render/holen';
import type { Feinheit, Sammelgut } from './sammler';

const ALLE = { ...FUNDUS, ...PFLANZEN };
export type FundusId = keyof typeof ALLE;

export interface Stueck {
  readonly id: FundusId;
  readonly at: readonly [number, number, number];
  /** Drehung um die Hochachse in Grad, dann Neigung um die eigene x- und z-Achse. */
  readonly dreh: number;
  readonly kipp: readonly [number, number];
  readonly mass: readonly [number, number, number];
  readonly farbe: readonly [number, number, number];
}

export const fundusInfo = (id: FundusId): FundusInfo => ALLE[id];
export const istPflanze = (id: FundusId): boolean => fundusInfo(id).teile.some((t) => t[3] === 1);
/** Fassadenstücke stehen in großer Zahl weit weg: größere Felder. */
const istFassade = (id: string): boolean => id.startsWith('ap_') || id.startsWith('fa_');

const Q = new Quaternion(), QX = new Quaternion(), QZ = new Quaternion(), P = new Vector3(), S = new Vector3(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export function stueckMatrix(s: Stueck, ziel = new Matrix4()): Matrix4 {
  Q.setFromAxisAngle(Y, (s.dreh * Math.PI) / 180).multiply(QX.setFromAxisAngle(X, (s.kipp[0] * Math.PI) / 180)).multiply(QZ.setFromAxisAngle(Z, (s.kipp[1] * Math.PI) / 180));
  return ziel.compose(P.set(...s.at), Q, S.set(...s.mass));
}

/** Prüfpunkte im Quader des Stücks, für freie Fahrspuren und Grindlinien. */
export function stueckPunkte(s: Stueck, n = 3): [number, number, number][] {
  const { min, max } = fundusInfo(s.id), m = stueckMatrix(s), aus: [number, number, number][] = [];
  const schritte = (a: number): number => Math.max(n, Math.ceil(((max[a]! - min[a]!) * s.mass[a]!) / 0.5) + 1);
  const [nx, ny, nz] = [schritte(0), schritte(1), schritte(2)];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    P.set(min[0] + ((max[0] - min[0]) * i) / (nx - 1), min[1] + ((max[1] - min[1]) * j) / (ny - 1), min[2] + ((max[2] - min[2]) * k) / (nz - 1)).applyMatrix4(m);
    aus.push([P.x, P.y, P.z]);
  }
  return aus;
}

/**
 * Blätter so ordnen, dass jeder Anfang der Liste eine gleichmäßig ausgedünnte Pflanze ergibt: zusammenhängende Stücke bleiben zusammen,
 * Stamm und Äste (große Stücke) kommen zuerst, die einzelnen Blätter in fester Mischung. So lässt sich Laub in der Ferne kürzen.
 */
export function laubOrdnung(ix: Uint16Array | Uint32Array, ecken: number): Uint16Array | Uint32Array {
  const kopf = new Int32Array(ecken).map((_, i) => i), von = (i: number): number => { while (kopf[i] !== i) i = kopf[i] = kopf[kopf[i]!]!; return i; };
  for (let i = 0; i < ix.length; i += 3) { const a = von(ix[i]!); kopf[von(ix[i + 1]!)] = a; kopf[von(ix[i + 2]!)] = von(a); }
  const stuecke = new Map<number, number[]>();
  for (let i = 0; i < ix.length; i += 3) { const k = von(ix[i]!), l = stuecke.get(k); if (l) l.push(i); else stuecke.set(k, [i]); }
  const rang = (k: number, l: number[]): number => l.length > 40 ? -l.length : ((Math.imul(k + 1, 2654435761) >>> 0) % 65521) + 1;
  const aus = ix.slice();
  let z = 0;
  for (const [, l] of [...stuecke].sort((a, b) => rang(a[0], a[1]) - rang(b[0], b[1]) || a[0] - b[0])) for (const i of l) { aus[z++] = ix[i]!; aus[z++] = ix[i + 1]!; aus[z++] = ix[i + 2]!; }
  return aus;
}

/**
 * Einfachere Fassung für die Ferne: Ecken in einem Würfelraster (Kante in m) fallen zusammen, zusammengefallene Dreiecke entfallen. Die Eckpunkte
 * bleiben dieselben, nur die Liste wird kürzer. Ecken aus verschiedenen Gegenden des Bildes bleiben getrennt, sonst verschmierte die Textur.
 */
export function vereinfacht(ix: Uint16Array | Uint32Array, pos: ArrayLike<number>, uv: ArrayLike<number>, kante: number): number[] {
  const vertreter = new Map<string, number>(), fuer = new Map<number, number>(), aus: number[] = [], schon = new Set<string>();
  const v = (i: number): number => {
    let q = fuer.get(i);
    if (q === undefined) {
      const k = `${Math.floor(pos[i * 3]! / kante)},${Math.floor(pos[i * 3 + 1]! / kante)},${Math.floor(pos[i * 3 + 2]! / kante)},${Math.floor(uv[i * 2]! * 10)},${Math.floor(uv[i * 2 + 1]! * 10)}`;
      q = vertreter.get(k) ?? i;
      vertreter.set(k, q);
      fuer.set(i, q);
    }
    return q;
  };
  for (let i = 0; i < ix.length; i += 3) {
    const a = v(ix[i]!), b = v(ix[i + 1]!), c = v(ix[i + 2]!);
    if (a === b || b === c || a === c) continue;
    const k = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (!schon.has(k)) { schon.add(k); aus.push(a, b, c); }
  }
  return aus;
}
/** Eine Fassung der Form: Platz in der Eckenliste und Kante des Rasters in m (0 = voll). */
interface Stufe { readonly ab: number; readonly zahl: number; readonly kante: number }
const FEIN = [30, 12] as const;
/** Ab diesem Abstand ist das Raster kleiner als gut ein Bildpunkt bei voller Schärfe. */
const FERN_JE_KANTE = 1250;

/** Anteil der Blätter nach Abstand in m: bis 30 m alle, dann in kleinen Schritten weniger, nie unter 40 %. Je Schritt ein Zeichenauftrag (sammler.ts). */
export const laubAnteil = (d: number): number => 1 - laubStufe(d) * 0.12;
const laubStufe = (d: number): number => Math.max(0, Math.min(5, Math.floor((d - 30) / 10.8)));
const LAUB: Feinheit = { stufe: laubStufe, bereich: (q, g) => [0, Math.round(((g.index?.count ?? 0) * (1 - q * 0.12)) / 3) * 3] };
/** Einfachere Fassungen der Form (fundusForm), je nachdem wie groß das größte Stück des Felds ist. */
const stufenOf = (g: BufferGeometry): readonly Stufe[] => (g.userData.stufen as readonly Stufe[] | undefined) ?? [{ ab: 0, zahl: g.index?.count ?? 0, kante: 0 }];
const fest = (mass: number): Feinheit => ({
  stufe: (d, g) => { let q = 0; stufenOf(g).forEach((s, i) => { if (d > s.kante * mass * FERN_JE_KANTE) q = i; }); return q; },
  bereich: (q, g) => { const s = stufenOf(g)[q]!; return [s.ab, s.zahl]; },
});

const formen = new Map<FundusId, Promise<readonly BufferGeometry[]>>(), fertig = new Set<FundusId>();
let nr = 0;
/** Etwas anderes, auf das warmLook ebenso warten soll. Fehler melden sich in der Konsole und zählen als da. */
export function laedt<T>(p: Promise<T>): Promise<T> {
  const name = `laedt:${nr++}`;
  gebraucht(name, true);
  p.catch((e: unknown) => console.warn('look: Datei fehlt', e)).finally(() => abgehakt(name));
  return p;
}

/** Datei auspacken (tools/fundus/netze.mjs): alle Teile teilen sich die Eckpunkte. */
export function fundusForm(buf: ArrayBuffer, info: FundusInfo): BufferGeometry[] {
  const [v, n] = new Uint32Array(buf, 0, 3) as unknown as [number, number], { min, max } = info;
  const p = new Uint16Array(buf, 12, v * 4), q = new Int8Array(buf, 12 + v * 8, v * 4), uv = new Float32Array(buf, 12 + v * 12, v * 2), breit = v > 65535;
  const ix = breit ? new Uint32Array(buf, 12 + v * 20, n) : new Uint16Array(buf, 12 + v * 20, n), pos = new Float32Array(v * 3), nor = new Int8Array(v * 4), weiss = new Uint8Array(v * 4).fill(255);
  for (let i = 0; i < v; i++) for (let j = 0; j < 3; j++) { pos[i * 3 + j] = min[j]! + (p[i * 4 + j]! / 65535) * (max[j]! - min[j]!); nor[i * 4 + j] = q[i * 4 + j]!; }
  // Pflanzen bringen ihre eigene Verschattung mit (tools/fundus/baeume.py): viertes Byte der Normale.
  for (let i = 0; i < v; i++) { const ao = q[i * 4 + 3]!; if (ao > 0) weiss[i * 4] = weiss[i * 4 + 1] = weiss[i * 4 + 2] = Math.min(255, ao * 2); }
  const a = { position: new BufferAttribute(pos, 3), normal: new BufferAttribute(nor, 4, true), uv: new BufferAttribute(uv.slice(), 2), color: new BufferAttribute(weiss, 4, true) };
  return info.teile.map(([start, anzahl, , art]) => {
    const g = new BufferGeometry();
    for (const [name, att] of Object.entries(a)) g.setAttribute(name, att);
    const teil = ix.slice(start, start + anzahl);
    if (art === 1) g.setIndex(new BufferAttribute(laubOrdnung(teil, v), 1));
    else {
      const gross = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]), stufen: Stufe[] = [{ ab: 0, zahl: anzahl, kante: 0 }], liste: number[][] = [];
      let ab = anzahl;
      if (anzahl > 600) for (const n of FEIN) {
        const l = vereinfacht(teil, pos, uv, gross / n);
        if (l.length > stufen[stufen.length - 1]!.zahl * 0.75 || l.length === 0) continue;
        stufen.push({ ab, zahl: l.length, kante: gross / n });
        liste.push(l);
        ab += l.length;
      }
      const alle = breit ? new Uint32Array(ab) : new Uint16Array(ab);
      alle.set(teil);
      stufen.slice(1).forEach((q, i) => alle.set(liste[i]!, q.ab));
      g.setIndex(new BufferAttribute(alle, 1));
      g.setDrawRange(0, anzahl);
      g.userData.stufen = stufen;
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  });
}

function form(id: FundusId): Promise<readonly BufferGeometry[]> {
  const url = `${import.meta.env?.BASE_URL ?? './'}fundus/${id}.bin`;
  let f = formen.get(id);
  // Auch wenn die Form schon für eine andere Karte unterwegs ist: Diese wartet mit darauf.
  if (!f || !fertig.has(id)) gebraucht(url);
  if (!f) {
    f = holePuffer(url).then((b) => fundusForm(b, fundusInfo(id)) as readonly BufferGeometry[]).catch((e: unknown) => {
      console.warn(`look: Gegenstand fehlt: ${id}`, e);
      formen.delete(id);
      return [];
    }).finally(() => { fertig.add(id); abgehakt(url); });
    formen.set(id, f);
  }
  return f;
}

/** Leere Form, bis die richtige da ist. */
function platzhalter(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(12), 4, true));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
  g.setAttribute('color', new BufferAttribute(new Uint8Array(12), 4, true));
  g.setIndex([0, 1, 2]);
  g.computeBoundingSphere();
  return g;
}

/** Von der Kamera bis zum Rand des Netzes, auch wenn es in einer bewegten Gruppe hängt. */
const abstand = (n: InstancedMesh, kugel: Sphere, cam: Camera): number => P.copy(kugel.center).applyMatrix4(n.matrixWorld).distanceTo(S.setFromMatrixPosition(cam.matrixWorld)) - kugel.radius;

/** Alle Stücke einer Karte als Netze in die Gruppe legen. */
export function baueFundus(stuecke: readonly Stueck[], group: Group, mats: LookMaterialSet, own: { geometries: BufferGeometry[] }): void {
  const felder = new Map<string, Stueck[]>();
  for (const s of stuecke) {
    const z = istFassade(s.id) ? 128 : istPflanze(s.id) ? 40 : 64, key = `${s.id}|${Math.floor(s.at[0] / z)},${Math.floor(s.at[2] / z)}`, l = felder.get(key);
    if (l) l.push(s);
    else felder.set(key, [s]);
  }
  const m = new Matrix4(), c = new Color();
  for (const [key, liste] of felder) {
    // Zwei Scans sind halb so hell aufgenommen wie die übrigen Pflanzen und standen als schwarze Flecken im Gras
    const id = liste[0]!.id, info = fundusInfo(id), hell = /^anthurium|^pachira/.test(id) ? 1.75 : 1;
    const netze = info.teile.map(([, anzahl, bild, art], i) => {
      if (anzahl === 0) return null;
      const n = new InstancedMesh(platzhalter(), mats.fundus(bild, art), liste.length);
      liste.forEach((s, j) => { n.setMatrixAt(j, stueckMatrix(s, m)); n.setColorAt(j, c.setRGB(...s.farbe).multiplyScalar(hell)); });
      n.name = `fundus:${key}:${i}`;
      n.castShadow = art !== 2;
      n.receiveShadow = true;
      if (art === 1) {
        n.customDepthMaterial = mats.fundusSchatten(bild);
        n.userData.noVolume = true;
      }
      // In der Ferne reicht ein Teil der Blätter und eine einfachere Form; Blätter verschwinden einzeln, also ohne sichtbaren Sprung. Schatten bleiben voll.
      const feinheit = art === 1 ? LAUB : fest(Math.max(...liste.map((s) => Math.max(...s.mass))));
      n.onBeforeRender = (_r, _s, cam) => { if (n.boundingSphere) n.geometry.setDrawRange(...feinheit.bereich(feinheit.stufe(abstand(n, n.boundingSphere, cam), n.geometry), n.geometry)); };
      n.onBeforeShadow = () => { n.geometry.setDrawRange(...feinheit.bereich(0, n.geometry)); };
      n.userData.sammelgut = { schluessel: `${id}:${i}`, netz: n, feinheit } satisfies Sammelgut;
      n.computeBoundingSphere();
      group.add(n);
      return n;
    });
    if (typeof fetch === 'undefined' || typeof document === 'undefined') continue;
    void form(id).then((teile) => netze.forEach((n, i) => {
      const g = teile[i];
      if (!n || !g) return;
      n.geometry.dispose();
      // Eigene Hülle je Netz: Beim Abbau der Karte gehen nur ihre Puffer, die Ecken bleiben im Speicher für das nächste Mal.
      n.geometry = new BufferGeometry();
      for (const [name, att] of Object.entries(g.attributes)) n.geometry.setAttribute(name, att);
      n.geometry.setIndex(g.index);
      n.geometry.userData.stufen = g.userData.stufen as unknown;
      n.geometry.setDrawRange(g.drawRange.start, g.drawRange.count);
      n.geometry.boundingSphere = g.boundingSphere;
      n.geometry.boundingBox = g.boundingBox;
      n.geometry.addEventListener('dispose', () => n.dispose());
      own.geometries.push(n.geometry);
      n.computeBoundingSphere();
    }));
  }
}

/**
 * Schattenstoff für Laub. three setzt beim Schattenzeichnen `map` auf das Bild des sichtbaren Stoffs, und der hat keins (eigener Shader): Laub warf
 * dadurch Schatten wie massive Platten. Darum reist das Bild als eigener Wert mit. Die Schattenkarte sieht das Blatt stark verkleinert, dort laufen die
 * Lücken zwischen den Fiedern zu: etwas schärfer abtasten, die weiche Schattenkante mittelt es wieder.
 */
export function laubSchatten(bild: { value: unknown }): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ alphaTest: 0.5, side: 2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.laubBild = bild;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLaubUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvLaubUv = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D laubBild;\nvarying vec2 vLaubUv;').replace('#include <map_fragment>', 'diffuseColor.a *= texture2D( laubBild, vLaubUv, -2.0 ).a;');
  };
  m.customProgramCacheKey = () => 'look:laubschatten';
  return m;
}
