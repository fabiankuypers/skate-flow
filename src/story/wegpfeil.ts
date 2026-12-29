/**
 * src/story/wegpfeil.ts: der große Pfeil am Boden vor dem Fahrer. Er zeigt die ganze Mission über zum nächsten Ziel, auch wenn man schon
 * genau darauf zufährt. Er wird nach der Welt und vor der Figur gezeichnet: Keine Rampe verdeckt ihn, und er verdeckt nie den Fahrer.
 */
import { DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, Shape, Vector3 } from 'three';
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

export class Wegpfeil {
  readonly group = new Group();
  private readonly dreh = new Vector3();
  private readonly soll = new Vector3();
  private readonly teile: Mesh<ExtrudeGeometry, MeshBasicMaterial>[];
  private t = 0;
  private neu = true;

  constructor() {
    this.group.name = 'wegpfeil';
    this.group.visible = false;
    this.teile = ([[0.13, '#14121c', 0.05], [0, '#ffe23c', 0.09]] as const).map(([rand, color, depth], i) => {
      const m = new Mesh(new ExtrudeGeometry(pfeil(rand), { depth, bevelEnabled: false }).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color, toneMapped: false, depthTest: false, depthWrite: false, side: DoubleSide, fog: false }));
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
