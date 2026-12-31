/**
 * src/film/besetzung.ts: lädt die Figuren der Geschichte (public/besetzung, gebaut mit dev/figur-werk/05_besetzung.py) und macht Puppen daraus.
 * Die Spielfigur „Sub“ kommt aus public/figur und bekommt hier Mienen, Zähne und bewegliche Augen dazu (06_submund.py).
 */
import { BufferAttribute, BufferGeometry, Box3, type Material, Matrix4, type MeshStandardMaterial, SkinnedMesh, Vector3 } from 'three';
import { anfang, type Lage } from '../render/skater/loeser';
import { SOHLE_Y } from '../render/skater/masse';
import { createModell, holeGltf, type Modell } from '../render/skater/modell';
import { Puppe, type Bau } from './puppe';
import { holePuffer } from '../render/holen';

export type Rolle = 'sub' | 'mika' | 'breaker' | 'pitt' | 'wanda' | 'kaiser' | 'val' | 'cass' | 'cass2' | 'anmeldung' | 'fliese1' | 'fliese2' | 'prime' | 'kunde1' | 'kunde2' | 'kunde3' | 'lio' | 'nino' | 'maestro';
const pfad = (n: string): string => `${import.meta.env?.BASE_URL ?? './'}besetzung/${n}`;
/** Zähne liegen im Schatten der Lippen, den die Lampen nicht rechnen: deshalb gedämpft. */
const ZAHN_WEISS = 0.62;
const FORMEN = ['auf', 'laecheln', 'spitz', 'breit', 'traurig', 'zu', 'braueauf', 'braueab', 'sorge'];

interface Datei { readonly netze: readonly SkinnedMesh[]; readonly lage: Lage; readonly sohle: number; readonly augen: { l: Vector3; r: Vector3 } }
const dateien = new Map<string, Promise<Datei>>();

/** Augen an eigene Knochen hängen: Index n = links, n + 1 = rechts. */
function augenGewichte(g: BufferGeometry, n: number, punkte: { l: ArrayLike<number>; r: ArrayLike<number> } | null): void {
  const z = g.getAttribute('position').count, alt = g.getAttribute('skinIndex'), altW = g.getAttribute('skinWeight'), si = new Uint16Array(z * 4), sw = new Float32Array(z * 4), p = g.getAttribute('position');
  for (let i = 0; i < z; i++) for (let j = 0; j < 4; j++) { si[i * 4 + j] = alt.getComponent(i, j); sw[i * 4 + j] = altW.getComponent(i, j); }
  const setz = (i: number, k: number): void => { si.set([k, 0, 0, 0], i * 4); sw.set([1, 0, 0, 0], i * 4); };
  if (punkte) { for (let i = 0; i < punkte.l.length; i++) setz(punkte.l[i]!, n); for (let i = 0; i < punkte.r.length; i++) setz(punkte.r[i]!, n + 1); }
  else for (let i = 0; i < z; i++) setz(i, p.getX(i) < 0 ? n : n + 1);
  g.setAttribute('skinIndex', new BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
}

async function lade(rolle: string): Promise<Datei> {
  const gltf = await holeGltf(pfad(`${rolle}.glb`)), netze: SkinnedMesh[] = [];
  gltf.scene.traverse((o) => { if (o instanceof SkinnedMesh) netze.push(o); });
  const sk = netze[0]!.skeleton, orte = new Map(sk.bones.map((b, i) => [b.name, new Vector3().setFromMatrixPosition(new Matrix4().copy(sk.boneInverses[i]!).invert())]));
  const lage: Lage = (k) => orte.get(k)?.clone() ?? anfang(k);
  let sohle = 0;
  const augen = { l: new Vector3(), r: new Vector3() };
  for (const n of netze) {
    const m = n.material as MeshStandardMaterial, art = m.name.split(':')[0];
    n.geometry.computeBoundingBox();
    if (/^stoff|^haut/.test(n.name)) sohle = Math.min(sohle, n.geometry.boundingBox!.min.y);
    if (art === 'auge') {
      const p = n.geometry.getAttribute('position'), b = { l: new Box3(), r: new Box3() }, v = new Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); b[v.x < 0 ? 'l' : 'r'].expandByPoint(v); }
      b.l.getCenter(augen.l); b.r.getCenter(augen.r);
      augenGewichte(n.geometry, sk.bones.length, null);
      m.roughness = 0.08;
    }
    // Borten liegen auf dem Stoff: ihre Tiefe rückt ein Stück nach vorn, damit nichts durchsticht
    if (/kragen|guertel|zipfel/.test(n.name)) {
      m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 hp = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.022, 0.0 ) ); gl_Position.z = hp.z / hp.w * gl_Position.w; }'); };
      m.customProgramCacheKey = () => 'film:borte';
    }
    if (art === 'zahn') m.color.setScalar(ZAHN_WEISS);
    if (art === 'haar' || art === 'braue' || art === 'wimper') { m.alphaTest = 0.4; m.transparent = false; m.depthWrite = true; m.alphaToCoverage = true; }
  }
  return { netze, lage, sohle, augen };
}

/** Die Namen der Formziele stehen am Netz, nicht an der Form: für jede Kopie mitnehmen. */
function formenVon(von: SkinnedMesh, nach: SkinnedMesh): void {
  if (!von.morphTargetDictionary) return;
  nach.morphTargetDictionary = von.morphTargetDictionary;
  nach.morphTargetInfluences = Object.keys(von.morphTargetDictionary).map(() => 0);
}

function bauVon(d: Datei, rolle: string): Bau {
  return {
    mass: { lage: d.lage, sohle: d.sohle }, augen: d.augen,
    binde(p) {
      const namen = d.netze[0]!.skeleton.bones.map((b) => b.name), sk = p.skelett(namen, d.lage);
      for (const e of ['l', 'r'] as const) { sk.bones.push(p.augeKnochen[e]); const a = d.augen[e]; sk.boneInverses.push(new Matrix4().makeTranslation(-a.x, -a.y, -a.z)); }
      sk.boneMatrices = new Float32Array(sk.bones.length * 16);
      for (const q of d.netze) {
        const n = new SkinnedMesh(q.geometry, q.material as Material);
        n.name = `${rolle}:${q.name}`;
        n.castShadow = /^stoff|^haut|^haar/.test(q.name);
        n.receiveShadow = true;
        n.frustumCulled = false;
        n.position.y = 0;
        p.gruppe.add(n);
        formenVon(q, n);
        n.bind(sk, new Matrix4());
        p.netze.push(n);
      }
    },
  };
}

interface SubDaten { readonly geo: BufferGeometry; readonly mund: readonly SkinnedMesh[]; readonly mitten: { l: Vector3; r: Vector3 }; readonly augen: { l: Uint32Array; r: Uint32Array } }
let subDaten: Promise<SubDaten> | null = null;
/** Schrittweite der Formziele in sub-miene.bin (MASS in 06_submund.py). */
const MASS = 2e-6;
async function ladeSub(haut: BufferGeometry, knochenZahl: number): Promise<SubDaten> {
  const [roh, gltf] = await Promise.all([holePuffer(pfad('sub-miene.bin')), holeGltf(pfad('sub-mund.glb'))]);
  const kopf = new Uint32Array(roh, 0, 2), n = kopf[0]!, formen = kopf[1]!, idx = new Uint32Array(roh, 8, n), dl = new Int16Array(roh, 8 + n * 4, n * formen * 3);
  let o = 8 + n * 4 + n * formen * 6; o += (4 - (o % 4)) % 4;
  const [zl, zr] = new Uint32Array(roh, o, 2) as unknown as [number, number], m = new Float32Array(roh, o + 8, 6), al = new Uint32Array(roh, o + 32, zl), ar = new Uint32Array(roh, o + 32 + zl * 4, zr);
  const geo = new BufferGeometry(), punkte = haut.getAttribute('position').count;
  for (const [k, a] of Object.entries(haut.attributes)) geo.setAttribute(k, a);
  geo.setIndex(haut.index);
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = Array.from({ length: formen }, (_, f) => {
    const a = new Float32Array(punkte * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) a[idx[i]! * 3 + c] = dl[(i * formen + f) * 3 + c]! * MASS;
    const b = new BufferAttribute(a, 3);
    b.name = FORMEN[f]!;
    return b;
  });
  augenGewichte(geo, knochenZahl, { l: al, r: ar });
  const mund: SkinnedMesh[] = [];
  gltf.scene.traverse((q) => { if (q instanceof SkinnedMesh) mund.push(q); });
  return { geo, mund, mitten: { l: new Vector3(m[0], m[1], m[2]), r: new Vector3(m[3], m[4], m[5]) }, augen: { l: al, r: ar } };
}

const SUB_AUGEN = { l: new Vector3(-0.030152, 1.680757, -0.134474), r: new Vector3(0.030152, 1.680757, -0.134474) };

export interface Darsteller { readonly puppe: Puppe; dispose(): void }

async function baueSub(name: string): Promise<Darsteller> {
  let modell: Modell | null = null;
  const puppe = new Puppe(name, { mass: { lage: anfang, sohle: SOHLE_Y }, augen: SUB_AUGEN, binde(p) { modell = createModell(p.gruppe, p.knochen); } });
  const mo = modell as unknown as Modell;
  await mo.bereit;
  const haut = puppe.gruppe.getObjectByName('figur:haut');
  if (haut instanceof SkinnedMesh) {
    // Im Film hat die Figur einen eigenen Kopf mit eigenem Haar
    puppe.gruppe.getObjectByName('figur:haar')?.removeFromParent();
    delete (haut.material as MeshStandardMaterial).defines?.HAARKAPPE;
    const sk = haut.skeleton, d = await (subDaten ??= ladeSub(haut.geometry, sk.bones.length)), eigen = sk.clone();
    for (const e of ['l', 'r'] as const) { eigen.bones.push(puppe.augeKnochen[e]); const a = SUB_AUGEN[e]; eigen.boneInverses.push(new Matrix4().makeTranslation(-a.x, -a.y, -a.z)); }
    eigen.boneMatrices = new Float32Array(eigen.bones.length * 16);
    haut.geometry = d.geo;
    haut.updateMorphTargets();
    haut.bind(eigen, new Matrix4());
    puppe.netze.push(haut);
    for (const q of d.mund) {
      const n = new SkinnedMesh(q.geometry, q.material as Material), namen = q.skeleton.bones.map((b) => b.name);
      n.frustumCulled = false;
      n.receiveShadow = true;
      if (/zahn|zaehne|teeth/i.test(`${q.name}${(q.material as Material).name}`)) (q.material as MeshStandardMaterial).color.setRGB(0.27, 0.255, 0.225);
      n.name = `sub:${q.name}`;
      formenVon(q, n);
      puppe.gruppe.add(n);
      n.bind(puppe.skelett(namen, anfang), new Matrix4());
      puppe.netze.push(n);
    }
  }
  return { puppe, dispose() { mo.dispose(); puppe.dispose(); } };
}

/** Eine Figur laden und hinstellen. Mehrere mit derselben Rolle teilen Netz und Bilder. */
export async function hole(rolle: Rolle, name: string = rolle): Promise<Darsteller> {
  if (rolle === 'sub') return baueSub(name);
  let d = dateien.get(rolle);
  if (!d) { d = lade(rolle); dateien.set(rolle, d); d.catch(() => dateien.delete(rolle)); }
  const datei = await d, puppe = new Puppe(name, bauVon(datei, rolle));
  return { puppe, dispose: () => puppe.dispose() };
}

/** Grafikspeicher der Figuren freigeben, sobald keine Szene sie mehr zeigt. */
export function raeumeBesetzung(): void {
  for (const d of dateien.values()) void d.then(({ netze }) => {
    for (const n of netze) { n.geometry.dispose(); const m = n.material as MeshStandardMaterial; m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
  }, () => undefined);
  dateien.clear();
  void subDaten?.then((d) => { d.geo.dispose(); for (const n of d.mund) n.geometry.dispose(); }, () => undefined);
  subDaten = null;
}
