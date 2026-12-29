import { AmbientLight, Group, MathUtils, type Object3D, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../../../core/types';
import { Form, gelb, leder, mint, weiss, rot } from '../modelle';
import { aufraeumen } from '../oper/figuren';
import { schauer } from '../oper/saalbild';
import { markt, blitzBild } from './markt';
import type { Stand, Unten } from './regel';
import type { Spiel } from './daten';
import { jagdBild, regenBild } from './fluss';
import { badBild } from './becken';
import { dach, tape } from './dach';
import { halle } from './halle';
export type Bild = (l: Stand, p: Vec3, t: number, ende: number, alarm: number) => void;
const bau: Record<Spiel, (g: Group) => Bild> = {
  teig: markt,
  blitz: blitzBild,
  brett: regenBild,
  jagd: jagdBild,
  bad: badBild,
  funk: dach,
  stapel: halle,
};
function fahrzeug(art: Spiel) {
  const f = new Form();
  if (art === 'brett') {
    f.box('#ca8338', -0.14, 0, 0, 0.61, 0.05, 0.29, 0.024);
    f.box(leder, -0.14, 0.033, 0, 0.6, 0.015, 0.29);
    for (const d of [-1, 1]) f.stab(weiss, [-0.27, -0.054, d * 0.076], [-0.27, -0.054, d * 0.15], 0.064);
  } else if (art === 'bad') {
    f.box('#cce8f8', 0, 0, 0, 1.66, 0.08, 0.91, 0.039);
    for (const d of [-1, 1]) {
      f.box('#ff6e2e', 0, 0.049, d * 0.44, 1.62, 0.12, 0.064, 0.03);
      f.box('#ff6e2e', d * 0.794, 0.049, 0, 0.064, 0.12, 0.86, 0.03);
    }
    f.kugel(weiss, 0.4, 0.037, 0.14, 0.24, 0.055, 0.21);
    f.kugel(gelb, 0.4, 0.09, 0.14, 0.118, 0.074, 0.102);
  } else {
    f.box(rot, 0, 0.09, 0, 1.08, 0.32, 0.78, 0.15);
    f.box(weiss, 0, 0.14, 0, 1.11, 0.082, 0.81, 0.04);
  }
  return f.bau();
}
export class UntenBild {
  readonly group = new Group();
  private art?: Spiel;
  private ersatz?: Group;
  private tasche?: Group;
  private bild?: Bild;
  private funken?: Bild;
  private ende = 0;
  private alarm = 0;
  private sub: Object3D;
  constructor(sub: Object3D) {
    this.sub = sub;
  }
  update(w: Unten, p: Vec3, dt: number, fertig: boolean) {
    const l = w.unfall ?? w.l;
    if (l.art !== this.art) {
      this.dispose();
      this.art = l.art;
      this.group.add(new AmbientLight(l.art === 'brett' ? 0x93ccff : 0xffe6cc, 1.18));
      this.bild = bau[l.art](this.group);
      const [x, y, z, phi] = {
        brett: [116, 6, 11, 0],
        teig: [62, 0, 76, 0],
        jagd: [37, 0, 10, 0],
        bad: [32, 0, 12, 0],
        stapel: [69, 0, 45, 0],
        funk: [142, 6, 54, 1.57],
        blitz: [38, 0, 28, 0],
      }[l.art];
      tape(this.group, x, y, z, phi);
      if (l.art === 'bad' || l.art === 'brett') {
        this.ersatz = fahrzeug(l.art);
        this.tasche = fahrzeug('teig');
        this.group.add(this.ersatz, this.tasche);
      }
      this.funken = schauer(this.group, [gelb, mint, weiss]);
    }
    this.ende = fertig ? this.ende + dt : 0;
    this.alarm = w.unfall ? this.alarm + dt : 0;
    const t = l.zeit + this.ende + this.alarm;
    this.bild?.(l, p, t, this.ende, this.alarm);
    this.funken?.(l, p, t, this.ende, this.alarm);
    const figur = this.sub.getObjectByName('rahmen');
    const board = this.sub.getObjectByName('brett');
    if (board && this.ersatz && this.tasche) {
      board.visible = false;
      const sack = l.art === 'brett' && l.n >= 5;
      this.ersatz.visible = !sack;
      this.tasche.visible = sack;
      const o = sack ? this.tasche : this.ersatz;
      board.getWorldPosition(o.position);
      board.getWorldQuaternion(o.quaternion);
      if (l.art === 'bad') o.rotation.y += Math.PI / 2;
    }
    if (figur && this.alarm && l.art === 'funk') {
      figur.rotateZ(Math.PI);
      figur.position.y += 2.4;
    }
    if (figur && this.alarm && l.art === 'brett') {
      figur.rotateZ(-0.91);
      figur.position.y += 0.36;
    }
    if (figur && this.alarm && l.art === 'teig') {
      figur.rotation.z += this.alarm * 5;
      figur.position.y += this.alarm * 2;
    }
  }
  dispose() {
    const b = this.sub.getObjectByName('brett');
    if (b) b.visible = true;
    this.ersatz = this.tasche = undefined;
    aufraeumen(this.group);
    this.art = undefined;
    this.ende = this.alarm = 0;
  }
}
/** Fahrtrichtung, leicht geglättet, damit das Bild beim Lenken nicht ruckt. */
function folge(cam: PerspectiveCamera, d: { x: number; z: number }) {
  const g = cam.userData as { fx?: number; fz?: number };
  const x = (g.fx ?? d.x) * 0.86 + d.x * 0.14, z = (g.fz ?? d.z) * 0.86 + d.z * 0.14, l = Math.hypot(x, z);
  [g.fx, g.fz] = l < 0.2 ? [d.x, d.z] : [x / l, z / l];
  return { x: g.fx, z: g.fz };
}
export function blickUnten(cam: PerspectiveCamera, w: Unten, p: Vec3, fertig: boolean) {
  const l = w.unfall ?? w.l,
    d = l.blick;
  const teig = l.art === 'teig',
    ab = teig ? 7.3 : 7,
    y = teig ? 5.8 : 4,
    seite = teig ? 5 : 1.3;
  cam.up.set(0, 1, 0);
  cam.position.set(p.x - d.x * ab - d.z * seite, p.y + y, p.z - d.z * ab + d.x * seite);
  cam.lookAt(p.x + d.x * 3, p.y + (fertig ? 1.15 : 1.25), p.z + d.z * 3);
  if (l.art === 'bad') {
    const a = l.bad;
    if (w.unfall || fertig) {
      cam.position.set(a.x + 2, a.y + 4, a.z + 9);
      cam.lookAt(a.x + 1, 1.65, a.z);
    } else {
      // Immer hinter der Figur, sonst sind links und rechts vertauscht.
      const v = folge(cam, d);
      // Auf der Rutsche über die Kante schauen, im Becken nicht unter den Turm geraten.
      const hang = MathUtils.clamp(a.drin ? (1.5 - (l.zeit - a.seit)) / 0.5 : (p.z - 5) / 5, 0, 1);
      const ab = a.drin && !hang && v.z > 0.2 ? MathUtils.clamp((p.z - 9.8) / v.z, 3.5, 8.5) : 8.5 - 2.5 * hang;
      cam.position.set(p.x - v.x * ab, p.y + 5 + 4 * hang, p.z - v.z * ab);
      cam.lookAt(p.x + v.x * 4, p.y + 0.4 - 2 * hang, p.z + v.z * 4);
    }
  }
  if (l.art === 'jagd') {
    cam.position.set(p.x - d.x * 6 - d.z * 2, p.y + 3, p.z - d.z * 6 + d.x * 2);
    cam.lookAt(p.x + d.x * 3, p.y + 1.91, p.z + d.z * 3);
  }
  if (l.art === 'stapel') {
    const v = folge(cam, d);
    cam.position.set(p.x - v.x * 7.5, p.y + 4.2, p.z - v.z * 7.5);
    cam.lookAt(p.x + v.x * 4, p.y + 1.7, p.z + v.z * 4);
  }
  if (l.art === 'funk') {
    cam.position.set(p.x - d.x * 7.5 - d.z * 2, p.y + 5.3, p.z - d.z * 7.5 + d.x * 2);
    cam.lookAt(p.x + d.x * 3, p.y + 2.35, p.z + d.z * 3);
  }
  if (l.art === 'blitz' && l.n >= 7) {
    cam.position.set(36, 4, 91);
    cam.lookAt(46, 2.8, 87);
  }
  if (teig && (fertig || w.unfall)) {
    cam.position.set(p.x - 2 * d.x - 8 * d.z, p.y + 5.3, p.z - 2 * d.z + 8 * d.x);
    cam.lookAt(p.x + 1.6 * d.x, p.y + 1.65, p.z + 1.6 * d.z);
  }
  if (l.art === 'funk' && fertig) {
    cam.position.set(128, 11.4, 78);
    cam.lookAt(134, 8.5, 85);
  }
  if (l.art === 'blitz') cam.rotateZ(Math.sin(l.zeit * 3) * 0.012 * l.n);
  cam.updateMatrixWorld();
}
