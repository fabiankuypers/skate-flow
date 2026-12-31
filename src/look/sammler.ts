/**
 * src/look/sammler.ts: viele kleine Felder derselben Form in einem Zeichenauftrag. Pflanzen, Fundstücke, Streu und Halme liegen in Feldern von
 * 14 bis 128 m, damit nur gezeichnet wird, was im Blick liegt, und in der Ferne weniger. Einzeln waren das von oben gesehen 780 Aufträge je Bild
 * (uluwatu, 31.12.2026), und allein deren Vorbereitung brauchte die halbe Rechenzeit. Hier wandern die Exemplare aller sichtbaren Felder einer Form
 * hintereinander in einen gemeinsamen Puffer, je Feinheitsstufe einer. Neu gefüllt wird nur, wenn ein Feld dazukommt, wegfällt oder die Stufe wechselt.
 */
import { BufferGeometry, DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, type Camera, type Material, type Object3D, type Sphere } from 'three';
import { RUMMEL } from './weit/rummel';

/** Wie eine Form in der Ferne einfacher wird: je Abstand eine Nummer, je Nummer ein Stück der Eckenliste. */
export interface Feinheit {
  stufe(abstand: number, form: BufferGeometry): number;
  bereich(stufe: number, form: BufferGeometry): readonly [start: number, zahl: number];
}
export interface Sammelgut {
  /** Felder mit demselben Schlüssel teilen sich Form und Stoff. */
  readonly schluessel: string;
  readonly netz: InstancedMesh;
  readonly feinheit?: Feinheit;
  /** Weiter weg als so viele Meter (waagrecht) oder so viel höher oder tiefer: nicht zeichnen. */
  readonly weite?: readonly [flach: number, hoch: number];
}
interface Feld { readonly netz: InstancedMesh; readonly kugel: Sphere; readonly weite: Sammelgut['weite']; jetzt: number; d: number }

const F = new Frustum(), M = new Matrix4(), O = new Vector3();

/** Alle Felder einer Form und die Netze, in denen ihre Exemplare gerade stehen. */
class Topf {
  readonly netze = new Map<number, InstancedMesh>();
  private readonly felder: Feld[];
  private readonly feinheit: Feinheit | undefined;
  private readonly platz: number;
  private form: BufferGeometry;

  constructor(gut: readonly Sammelgut[]) {
    this.feinheit = gut[0]!.feinheit;
    this.felder = gut.map((g) => ({ netz: g.netz, kugel: g.netz.boundingSphere!, weite: g.weite, jetzt: -1, d: 0 }));
    this.platz = gut.reduce((n, g) => n + g.netz.count, 0);
    this.form = gut[0]!.netz.geometry;
  }

  private netz(stufe: number, dazu: (n: InstancedMesh) => void): InstancedMesh {
    let n = this.netze.get(stufe);
    if (n) return n;
    // Eigene Hülle um dieselben Ecken: Jede Stufe zeichnet ein anderes Stück der Liste
    const v = this.felder[0]!.netz, form = v.geometry, g = new BufferGeometry();
    for (const [name, a] of Object.entries(form.attributes)) g.setAttribute(name, a);
    g.setIndex(form.index);
    if (this.feinheit) g.setDrawRange(...this.feinheit.bereich(stufe, form));
    g.boundingSphere = form.boundingSphere;
    n = new InstancedMesh(g, v.material as Material, this.platz);
    n.instanceMatrix.setUsage(DynamicDrawUsage);
    n.instanceColor = new InstancedBufferAttribute(new Float32Array(this.platz * 3), 3).setUsage(DynamicDrawUsage);
    n.count = 0;
    n.name = `sammler:${v.name}:${stufe}`;
    n.frustumCulled = n.matrixAutoUpdate = false;
    n.receiveShadow = v.receiveShadow;
    n.renderOrder = v.renderOrder;
    // Streu holt sich hier das Umgebungslicht ihrer Welt. Die Feinheit der Felder steckt schon in der Stufe.
    if (!this.feinheit) n.onBeforeRender = v.onBeforeRender;
    this.netze.set(stufe, n);
    dazu(n);
    return n;
  }

  zeige(an: boolean, dazu: (n: InstancedMesh) => void): void {
    // Kam die Form erst nach dem Start an, stehen noch leere Hüllen in der Szene
    const form = this.felder[0]!.netz.geometry;
    if (form !== this.form) {
      this.form = form;
      for (const n of this.netze.values()) { n.removeFromParent(); n.geometry.dispose(); }
      this.netze.clear();
      for (const f of this.felder) f.jetzt = -1;
    }
    const neu = new Set<number>();
    for (const f of this.felder) {
      const c = f.kugel.center, r = f.kugel.radius;
      let s = -1;
      // Die Generalprobe (generalprobe.ts) braucht jede Form einmal, egal wo die Kamera steht
      if (RUMMEL.probe || (an && (!f.weite || (Math.hypot(c.x - O.x, c.z - O.z) < f.weite[0] + r && Math.abs(c.y - O.y) < f.weite[1])) && F.intersectsSphere(f.kugel))) {
        f.d = c.distanceTo(O) - r;
        s = this.feinheit?.stufe(f.d, form) ?? 0;
      }
      if (s === f.jetzt) continue;
      if (f.jetzt >= 0) neu.add(f.jetzt);
      if (s >= 0) neu.add(s);
      f.jetzt = s;
    }
    for (const s of neu) {
      const n = this.netz(s, dazu), m = n.instanceMatrix, k = n.instanceColor!;
      let i = 0;
      // Von vorn nach hinten: Verdecktes fällt schon am Tiefenbild heraus
      for (const { netz } of this.felder.filter((f) => f.jetzt === s).sort((a, b) => a.d - b.d)) {
        m.array.set(netz.instanceMatrix.array, i * 16);
        if (netz.instanceColor) k.array.set(netz.instanceColor.array, i * 3);
        else k.array.fill(1, i * 3, (i + netz.count) * 3);
        i += netz.count;
      }
      n.count = i;
      if (i > 0) for (const [a, je] of [[m, 16], [k, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, i * je); a.needsUpdate = true; }
    }
    for (const n of this.netze.values()) n.visible = n.count > 0;
  }
}

/** An einem geteilten Bildschirm hat jedes der bis zu vier Fenster eigene Töpfe, sonst füllten sie sich in jedem Bild gegenseitig um. Kenntlich an den Ebenen der Kamera (mehr/heim.ts). */
interface Blick { ebenen: number; readonly toepfe: readonly Topf[]; zuletzt: number }

export class Sammler {
  private readonly formen = new Map<string, Sammelgut[]>();
  private readonly blicke: Blick[] = [];
  private readonly dazu: (n: InstancedMesh) => void;
  private zeit = 0;

  /** Nimmt die Felder aus der Szene. Sie müssen in Weltkoordinaten stehen und ihren Schatten schon geworfen haben. */
  constructor(gut: readonly Sammelgut[], eltern: Object3D, own: { geometries: BufferGeometry[] }, neu: (n: InstancedMesh) => void) {
    this.dazu = (n) => {
      n.geometry.addEventListener('dispose', () => n.dispose());
      own.geometries.push(n.geometry);
      neu(n);
      eltern.add(n);
    };
    for (const g of gut) {
      const l = this.formen.get(g.schluessel);
      if (l) l.push(g);
      else this.formen.set(g.schluessel, [g]);
      g.netz.removeFromParent();
      // Nur den Puffer auf dem Grafikchip freigeben, die Zahlen werden hier weiter gebraucht
      g.netz.dispose();
    }
  }

  private blick(ebenen: number): Blick {
    let b = this.blicke.find((q) => q.ebenen === ebenen);
    if (!b && this.blicke.length < 4) this.blicke.push((b = { ebenen, zuletzt: 0, toepfe: [...this.formen.values()].map((l) => new Topf(l)) }));
    b ??= this.blicke.reduce((x, y) => (y.zuletzt < x.zuletzt ? y : x));
    b.ebenen = ebenen;
    b.zuletzt = ++this.zeit;
    return b;
  }

  /** Einmal je Bild vor dem Zeichnen. */
  zeige(kamera: Camera, an = true): void {
    kamera.updateMatrixWorld();
    O.setFromMatrixPosition(kamera.matrixWorld);
    F.setFromProjectionMatrix(M.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse), kamera.coordinateSystem, kamera.reversedDepth);
    const b = this.blick(kamera.layers.mask);
    for (const q of this.blicke) if (q !== b) for (const t of q.toepfe) for (const n of t.netze.values()) n.visible = false;
    for (const t of b.toepfe) t.zeige(an, this.dazu);
  }
}
