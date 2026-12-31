/**
 * src/story/wegpfeil.ts: der große Pfeil am Boden vor dem Fahrer. Er zeigt die ganze Mission über zum nächsten Ziel, auch wenn man schon
 * genau darauf zufährt. Er wird nach der Welt und vor der Figur gezeichnet: Keine Rampe verdeckt ihn, und er verdeckt nie den Fahrer.
 */
import { BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Shape, Vector3 } from 'three';
import type { Vec3 } from '../core/types';
import { TUNING } from '../core/tuning';

const pfeil = (rand: number): Shape => {
  const s = new Shape();
  s.moveTo(1.25 + rand * 1.7, 0);
  s.lineTo(-0.05 - rand, 0.85 + rand * 1.6);
  s.lineTo(-0.05 - rand, 0.34 + rand);
  s.lineTo(-1.15 - rand, 0.34 + rand);
  s.lineTo(-1.15 - rand, -0.34 - rand);
  s.lineTo(-0.05 - rand, -0.34 - rand);
  s.lineTo(-0.05 - rand, -0.85 - rand * 1.6);
  s.closePath();
  return s;
};

/**
 * Pfeil als kleiner Körper: Flanken dunkel, oben ein Verlauf vom Schaft zur hellen Spitze. Ohne Tiefentest gewinnt, was zuletzt
 * gezeichnet wird, darum kommen erst die Flanken und dann die Oberseite.
 */
function koerper(rand: number, dicke: number, hinten: string, vorn: string, flanke: string): BufferGeometry {
  const e = new ExtrudeGeometry(pfeil(rand), { depth: dicke, bevelEnabled: false }).rotateX(-Math.PI / 2), roh = e.index ? e.toNonIndexed() : e;
  const p = roh.getAttribute('position'), n = roh.getAttribute('normal'), a = new Color(hinten), b = new Color(vorn), f = new Color(flanke), c = new Color(), seiten: number[] = [], oben: number[] = [];
  for (let i = 0; i < p.count; i++) (n.getY(i) > 0.5 ? oben : n.getY(i) > -0.5 ? seiten : []).push(i);
  const ort: number[] = [], farbe: number[] = [];
  for (const i of [...seiten, ...oben]) {
    ort.push(p.getX(i), p.getY(i), p.getZ(i));
    if (n.getY(i) > 0.5) c.copy(a).lerp(b, Math.min(1, Math.max(0, (p.getX(i) + 1.15) / 2.2))); else c.copy(f).multiplyScalar(0.8 + 0.35 * n.getX(i));
    farbe.push(c.r, c.g, c.b);
  }
  e.dispose();
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(ort, 3));
  g.setAttribute('color', new Float32BufferAttribute(farbe, 3));
  return g;
}

export class Wegpfeil {
  readonly group = new Group();
  private readonly dreh = new Vector3();
  private readonly soll = new Vector3();
  private readonly teile: Mesh<BufferGeometry, MeshBasicMaterial>[];
  private t = 0;
  private neu = true;

  constructor() {
    this.group.name = 'wegpfeil';
    this.group.visible = false;
    this.teile = ([[0.07, 0.1, '#241a10', '#241a10', '#14100c'], [0, 0.17, '#ff9d1c', '#ffe04a', '#a85a0a']] as const).map(([rand, dicke, hinten, vorn, flanke], i) => {
      const m = new Mesh(koerper(rand, dicke, hinten, vorn, flanke),
        new MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthTest: false, depthWrite: false, side: DoubleSide, fog: false }));
      // Zwischen Welt (0) und Figur (2), siehe render/skater/durchblick.ts.
      m.renderOrder = 1 + i * 0.1;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
  }

  /** ziel = null blendet ihn aus. */
  update(p: Vec3, ziel: Vec3 | null, dt: number): void {
    this.group.visible = ziel !== null;
    if (!ziel) { this.neu = true; return; }
    this.t += dt;
    const dx = ziel.x - p.x, dz = ziel.z - p.z, flach = Math.hypot(dx, dz), hoch = ziel.y - p.y;
    // Genau über oder unter dem Ziel bleibt die letzte Richtung stehen.
    if (flach > 0.8) this.soll.set(dx / flach, 0, dz / flach);
    if (this.neu) this.dreh.copy(this.soll);
    this.neu = false;
    this.dreh.lerp(this.soll, 1 - Math.exp(-dt * TUNING.WEGPFEIL_FOLGE)).setY(0);
    if (this.dreh.lengthSq() < 1e-4) this.dreh.copy(this.soll);
    this.dreh.normalize();
    const vor = TUNING.WEGPFEIL_VOR_M + 0.12 * Math.sin(this.t * 5);
    this.group.position.set(p.x + this.dreh.x * vor, p.y + 0.14, p.z + this.dreh.z * vor);
    // Liegt das Ziel deutlich höher oder tiefer, kippt er mit.
    this.group.rotation.set(0, -Math.atan2(this.dreh.z, this.dreh.x), Math.max(-0.7, Math.min(0.9, Math.atan2(hoch, Math.max(flach, 4)))), 'YXZ');
    // Kurz vor dem Ziel wird er kleiner, damit er den Ring nicht verdeckt.
    this.group.scale.setScalar(0.55 + 0.45 * Math.min(1, Math.max(0, (flach - 2) / 5)));
  }

  dispose(): void {
    for (const m of this.teile) { m.geometry.dispose(); m.material.dispose(); }
  }
}
