/**
 * src/look/weit/mengeKoerper.ts: zwölf echte Menschen für das Publikum (public/menge, gebaut von tools/menge). Jede Ecke kennt bis zu zwei Glieder
 * mit eigenem Ort, damit Schulter, Hüfte und Hals sauber mitgehen; die Haltung rechnet der Shader in mengeMensch.ts.
 */
import { BufferAttribute, BufferGeometry, DataArrayTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, SRGBColorSpace, type Camera, type Object3D } from 'three';
import { laedt } from '../fundus';
import { menschMaterial, menschTiefe, type MenschUniforms } from './mengeMensch';
import { holen, holePuffer } from '../../render/holen';

/** Reihenfolge wie in menge.json: Männer zuerst, dann Frauen. */
export const TYPEN = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6'] as const;
/** Kurze Hose, langer Ärmel und freier Oberkörper liegen in der Form: so findet mengeLeute.ts die passende Person. */
export const TYP = { polo: 0, shirt: 1, frei: 2, alt: 3, jeans: 4, jacke: 5, wShorts: 6, wWeit: 7, wTop: 8, wJeans: 9, wSport: 10, wCargo: 11 } as const;
export const STUFEN = 3;
interface Netzkopf { n: number; i: number; p: number; q: number; o: number; u: number; a: number; b: number; m: number; x: number }

const basis = (): string => `${import.meta.env?.BASE_URL ?? './'}menge/`;
export function auspacken(buf: ArrayBuffer, k: Netzkopf): BufferGeometry {
  const g = new BufferGeometry(), f = (name: string, a: BufferAttribute): void => { g.setAttribute(name, a); };
  f('position', new BufferAttribute(new Int16Array(buf, k.p, k.n * 4), 4, true));
  f('aOrtB', new BufferAttribute(new Int16Array(buf, k.q, k.n * 4), 4, true));
  f('normal', new BufferAttribute(new Int8Array(buf, k.o, k.n * 4), 4, true));
  f('uv', new BufferAttribute(new Uint16Array(buf, k.u, k.n * 2), 2, true));
  f('aTeil', new BufferAttribute(new Int8Array(buf, k.a, k.n * 4), 4));
  f('aTeilB', new BufferAttribute(new Int8Array(buf, k.b, k.n * 4), 4));
  f('aMund', new BufferAttribute(new Int8Array(buf, k.m, k.n * 4), 4, true));
  g.setIndex(new BufferAttribute(new Uint16Array(buf, k.x, k.i), 1));
  return g;
}

let netze: Promise<readonly (readonly BufferGeometry[])[]> | null = null;
/** Formen je Person und Feinheit (0 fein, 1 mittel, 2 fern). */
export function menschen(): Promise<readonly (readonly BufferGeometry[])[]> {
  if (typeof fetch === 'undefined' || typeof document === 'undefined') return new Promise(() => undefined);
  netze ??= laedt(Promise.all([holen(`${basis()}menge.json`).then((r) => r.json() as Promise<{ netze: Netzkopf[][] }>), holePuffer(`${basis()}menge.bin`)]).then(([kopf, buf]) => kopf.netze.map((l) => l.map((k) => auspacken(buf, k)))));
  netze.catch(() => { netze = null; });
  return netze;
}

const bildVon = async (name: string, g: number): Promise<Uint8ClampedArray> => {
  const b = await createImageBitmap(await (await holen(`${basis()}${name}.webp`)).blob(), { resizeWidth: g, resizeHeight: g, resizeQuality: 'high', premultiplyAlpha: 'none', imageOrientation: 'flipY' });
  const c = document.createElement('canvas');
  c.width = c.height = g;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(b, 0, 0);
  b.close();
  return x.getImageData(0, 0, g, g).data;
};

let bild: DataArrayTexture | null = null;
/** Hautfarbe und Kleidung aller zwölf als Bildstapel, für jede Karte derselbe: Neu auspacken und hochladen kostete bei jedem Start 0,4 s. Kleine Bildschirme bekommen halbe Auflösung. */
export const menschenBild = (): DataArrayTexture => (bild ??= ladeBild());
function ladeBild(): DataArrayTexture {
  const g = typeof window !== 'undefined' && window.innerWidth * window.devicePixelRatio >= 1500 ? 1024 : 512;
  const t = new DataArrayTexture(new Uint8Array(4 * TYPEN.length).fill(128), 1, 1, TYPEN.length);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return t;
  laedt(Promise.all(TYPEN.map((n) => bildVon(n, g))).then((l) => {
    const d = new Uint8Array(g * g * 4 * l.length);
    l.forEach((b, i) => d.set(b, i * g * g * 4));
    t.dispose();
    t.image = { data: d, width: g, height: g, depth: l.length };
    t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
    t.onUpdate = () => { t.image = { ...t.image, data: null as unknown as Uint8Array }; t.onUpdate = null; };
    t.needsUpdate = true;
  })).catch(() => { bild = null; });
  return t;
}

interface Fach { readonly m: Mesh; readonly g: InstancedBufferGeometry; readonly wer: Float32Array; readonly a: InstancedBufferAttribute; n: number }

/** Alle Körper einer Szene: je Person und Feinheit ein Aufruf. anfang(), dann dazu(i, stufe) für jeden sichtbaren Menschen, dann fertig(). */
export class Koerper {
  private readonly faecher: Fach[][] = [];
  /** Wird mit der Kamera jedes Bildes gerufen. */
  auge: ((c: Camera) => void) | null = null;
  private readonly typ: readonly number[];

  constructor(typ: readonly number[], u: MenschUniforms, own: { geometries: { dispose(): void }[] }, ziel: Object3D, name: string, schatten = true) {
    this.typ = typ;
    const voll = { ...u, tKoerper: { value: menschenBild() } }, stoff = menschMaterial(voll, false), zahl = TYPEN.map((_, t) => typ.filter((x) => x === t).length);
    const leer = (anz: number): Fach => {
      const g = new InstancedBufferGeometry(), wer = new Float32Array(Math.max(1, anz)), a = new InstancedBufferAttribute(wer, 1);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute('aWer', a);
      g.instanceCount = 0;
      own.geometries.push(g);
      const m = new Mesh(g, stoff);
      m.name = name; m.frustumCulled = false; m.receiveShadow = true; m.visible = false;
      m.onBeforeRender = (_r, _s, c) => this.auge?.(c);
      return { m, g, wer, a, n: 0 };
    };
    zahl.forEach((anz) => {
      const l = anz === 0 ? [] : Array.from({ length: STUFEN }, () => leer(anz));
      for (const f of l) ziel.add(f.m);
      this.faecher.push(l);
    });
    void menschen().then((netze) => {
      this.faecher.forEach((l, t) => l.forEach((f, s) => { for (const [k, v] of Object.entries(netze[t]![s]!.attributes)) f.g.setAttribute(k, v); f.g.setIndex(netze[t]![s]!.index); }));
      this.da = true;
      if (!schatten) return;
      // Stehende Schatten: einmal ins Sonnenbild gezeichnet (scene.ts), danach weg
      const tiefe = menschTiefe(u);
      zahl.forEach((anz, t) => {
        if (anz === 0) return;
        const f = leer(anz), q = netze[t]![1]!;
        for (const [k, v] of Object.entries(q.attributes)) f.g.setAttribute(k, v);
        f.g.setIndex(q.index);
        let n = 0;
        typ.forEach((x, i) => { if (x === t) f.wer[n++] = i; });
        f.g.instanceCount = n;
        f.m.customDepthMaterial = tiefe;
        f.m.userData.nurSchatten = true;
        ziel.add(f.m);
      });
    });
  }

  private da = false;
  anfang(): void { for (const l of this.faecher) for (const f of l) f.n = 0; }
  dazu(i: number, stufe: number): void { const f = this.faecher[this.typ[i]!]?.[stufe]; if (f) f.wer[f.n++] = i; }
  fertig(): void {
    for (const l of this.faecher) for (const f of l) {
      f.g.instanceCount = f.n;
      f.m.visible = this.da && f.n > 0;
      if (f.n > 0) f.a.needsUpdate = true;
    }
  }
  sichtbar(ja: boolean): void { if (!ja) for (const l of this.faecher) for (const f of l) f.m.visible = false; }
}
