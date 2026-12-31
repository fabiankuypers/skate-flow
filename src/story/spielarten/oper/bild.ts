import { Group, MathUtils, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../../../core/types';
import { gelb, mint, weiss } from '../modelle';
import { akteur, aufraeumen } from './figuren';
import { entenBild, lichtBild, saalKamera, schauer, type Zeichnen } from './saalbild';
import { klangBild, nachtBild } from './treppe';
import { szeneBild, torteBild } from './theater';
import { boegen, buch, orchester } from './loge';
import { cassBahn, cassOrt } from './cass';
import { Begleiter, bodenKarte } from '../mitfahrer';
import { bodenOper, OPER } from '../../../levels/oper';
import { klavierNah } from './klavier';
import { maestro } from './konditorei';
import type { Rolle } from './partitur';
import type { Oper } from './regel';

const bilder: Record<Rolle, (g: Group) => Zeichnen> = {
  enten: entenBild,
  licht: lichtBild,
  piano: klangBild,
  leise: nachtBild,
  probe: buch,
  finale: buch,
  takt: orchester,
  cass: boegen,
  szene: szeneBild,
  torte: torteBild,
};
const flur = bodenKarte(bodenOper, OPER.primitives, 12);
/** Der Brunnen steht im Weg: Er ist für den Maestro eine Wand. */
const boden = (x: number, z: number) => (Math.hypot(x - 112, z - 240) < 6.4 ? 4 : flur(x, z));
export class OperBild {
  readonly group = new Group();
  private rolle?: Rolle;
  private zeichnen?: Zeichnen;
  private jubel?: Zeichnen;
  private figur?: ReturnType<typeof akteur>;
  private ende = 0;
  private alarm = 0;
  private weg = new Begleiter(boden, 0, 224, 264);
  constructor(_sub: Object3D) {}
  private bau(r: Rolle) {
    this.dispose();
    this.rolle = r;
    this.weg = new Begleiter(boden, 0, 224, 264);
    this.zeichnen = bilder[r](this.group);
    if (r !== 'enten' && r !== 'licht') this.jubel = schauer(this.group, [gelb, mint, weiss]);
    if (['cass', 'piano', 'torte', 'takt', 'probe', 'finale'].includes(r)) {
      this.figur = akteur(r === 'cass' ? 'cass' : 'maestro');
      this.group.add(this.figur.group);
    }
  }
  update(w: Oper, p: Vec3, dt: number, fertig: boolean) {
    const l = w.unfall ?? w.l,
      r = l.rolle;
    if (r !== this.rolle) this.bau(r);
    this.ende = fertig ? this.ende + dt : 0;
    this.alarm = w.unfall ? this.alarm + dt : 0;
    const t = l.zeit + this.ende + this.alarm;
    this.zeichnen!(l, p, t, this.ende, this.alarm);
    this.jubel?.(l, p, t, this.ende, this.alarm);
    const a = this.figur;
    if (!a) return;
    const schlag = this.alarm ? 3 : Math.sin(7 * t);
    if (r === 'probe' || r === 'finale') {
      // Der Maestro fährt seine eigene Linie vor Sub her und dirigiert dabei.
      const w = this.weg;
      w.schritt(p, l.blick, dt);
      a.fahre({ ort: { ...w.pos, y: w.pos.y + 0.03 }, dir: w.dir, absprung: w.absprung, ruhig: !!this.ende || !!this.alarm }, dt, Math.sin(7 * t));
      a.group.visible &&= Math.abs(p.y - w.pos.y) < 9;
      a.rahmen.scale.multiplyScalar(1.3);
      return;
    }
    if (r === 'cass') {
      const pos = cassOrt(l.cass + this.ende),
        x = p.x - pos.x,
        z = p.z - pos.z,
        weit = Math.hypot(x, z) || 1;
      a.fahre({ ort: pos, dir: { x: x / weit, y: 0, z: z / weit }, bahn: cassBahn(l.cass + this.ende), ruhig: l.cass > 25 }, dt);
      a.rahmen.scale.multiplyScalar(1.25);
      return;
    }
    const pos = r === 'piano' ? { x: 112, y: 5, z: 156 } : r === 'torte' ? maestro : { x: 112, y: 5, z: 68 + 12 * l.dirigent.seite };
    const d = new Vector3(p.x - pos.x, 0, p.z - pos.z);
    if (d.lengthSq() < 0.001) d.z = 1;
    // Nach jedem gelungenen Einsatz macht er den Flip auf seinem Podest nach.
    const echo = r === 'takt' && l.n >= 3 ? Math.min(1, (t - l.treffer) * 1.5) : 0;
    a.update({ ...pos, y: pos.y + 2 * Math.sin(Math.PI * echo) }, d.normalize(), t, dt, schlag, echo, l.dirigent.echo === 'heelflip' ? 'heelflip' : 'kickflip');
    a.rahmen.scale.multiplyScalar(r === 'piano' ? 3.4 : 1.55);
  }
  dispose() {
    this.figur?.dispose();
    this.figur = undefined;
    aufraeumen(this.group);
    this.rolle = undefined;
    this.zeichnen = this.jubel = undefined;
    this.ende = this.alarm = 0;
  }
}
export function blickOper(cam: PerspectiveCamera, w: Oper, p: Vec3, fertig: boolean) {
  const l = w.unfall ?? w.l,
    r = l.rolle,
    d = l.blick;
  if (r === 'licht' || r === 'enten') return saalKamera(cam, l, p, fertig, !!w.unfall);
  cam.up.set(0, 1, 0);
  if (r === 'piano') {
    if (w.unfall) {
      cam.position.set(119, 9, 167);
      cam.lookAt(112, 8, 156);
    } else if (fertig) {
      cam.position.set(p.x - 8, 8, 177);
      cam.lookAt(p.x, 7, 164);
    } else if (l.n >= 15) {
      cam.position.set(p.x, 21, p.z + 21);
      cam.lookAt(p.x, 4, p.z - 3);
    } else {
      // Der Maestro spielt in der Totalen vor. Beim Nachspielen rückt die Kamera nah an die Figur.
      const nah = klavierNah(l);
      cam.position.set(
        MathUtils.lerp(112 + (p.x - 112) * 0.15, p.x, nah),
        MathUtils.lerp(47, p.y + 17, nah),
        MathUtils.lerp(218, p.z + 19, nah),
      );
      cam.lookAt(MathUtils.lerp(112, p.x, nah), MathUtils.lerp(2, p.y, nah), MathUtils.lerp(182, p.z - 5, nah));
    }
  } else if (r === 'takt') {
    // Nah genug, um das Brett zu sehen. Die Kamera pendelt weich mit über den Graben.
    const z = 68 + (p.z - 68) * 0.55;
    cam.position.set(p.x + 12, 8.5, z);
    cam.lookAt(p.x, 5, z);
  } else if (r === 'szene') {
    if (w.unfall) {
      cam.position.set(p.x + 5, p.y + 5, p.z + 10);
      cam.lookAt(p.x, p.y + 2, p.z);
    } else if (fertig) {
      cam.position.set(112, 25, 55);
      cam.lookAt(112, 7, 34);
    } else {
      // Bleib vor dem Portal bei z=58 und unter der Kuppel.
      const x = 112 + (p.x - 112) * 0.8;
      cam.position.set(x, 15.5, Math.min(55, p.z + 15));
      cam.lookAt(x, 6, Math.min(p.z - 1, 34 + (p.z - 34) * 0.85));
    }
  } else if (r === 'torte' && fertig) {
    cam.position.set(39, 13, 75);
    cam.lookAt(43, 12.25, 69);
  } else if (r === 'cass' && fertig) {
    const v = cassOrt(l.cass);
    cam.position.set(v.x + 6, v.y + 3, v.z - 5);
    cam.lookAt(v.x, v.y + 1, v.z + 2);
  } else if (r === 'leise' || r === 'torte' || r === 'cass' || fertig || w.unfall) {
    const saal = r === 'leise',
      kuchen = r === 'torte',
      ab = w.unfall ? 6 : saal ? 12 : kuchen ? 8 : 9;
    const rang = p.z > 53 && p.z < 129 && (p.x < 58 || p.x > 165) && p.y < 19;
    const h = rang ? 3.5 : saal ? 10 : kuchen ? 5.3 : 4.7;
    cam.position.set(p.x - d.x * ab + (kuchen ? 2 : 0), p.y + h, p.z - d.z * ab);
    cam.lookAt(p.x + d.x * 3, p.y + (kuchen ? 2.36 : 1.4), p.z + d.z * 3);
  } else return;
  cam.updateMatrixWorld();
}
