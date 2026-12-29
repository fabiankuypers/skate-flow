import { BoxGeometry, Group, TorusGeometry } from 'three';
import { Form, gelb, haut, leder, mint, rot, stulle, weiss } from '../modelle';
import { ente } from '../oper/figuren';
import { kreis } from '../oper/saalbild';
import { SPERRE } from './bad';
import type { Bild } from './bild';

function matratze() {
  const f = new Form();
  for (let j = 0; j < 7; j++) f.box(j % 2 ? weiss : rot, 0, 0.36, (j - 3) * 0.51, 5.6, 0.68, 0.56, 0.27);
  f.box(rot, -2.14, 0.86, 0, 1.3, 0.62, 3.54, 0.29);
  f.kugel('#11c2ca', -0.84, 1.23, 0, 1.1, 0.71, 0.83);
  f.kugel(haut, -1.69, 1.98, 0, 0.64, 0.67, 0.67);
  f.kugel(weiss, -1.81, 2.38, 0, 0.69, 0.38, 0.72);
  f.kugel(haut, -1.09, 1.95, 0, 0.17);
  f.box(leder, -1.13, 2.12, 0, 0.22, 0.21, 1.11, 0.1);
  for (const d of [-1, 1]) {
    f.kugel(leder, -1.11, 1.77, 0.18 * d, 0.12, 0.08, 0.28);
    f.stab('#f26c31', [-0.27, 1, d * 0.35], [0.6, 1.09, d * 0.46], 0.37);
    f.stab(haut, [0.54, 1.1, d * 0.46], [1.84, 0.93, d * 0.61], 0.25);
    f.kugel(haut, 1.9, 1.08, d * 0.61, 0.21, 0.38, 0.26);
    f.stab(haut, [-1.3, 1.46, d * 0.66], [-0.5, 1.18, d * 1.14], 0.21);
    f.kugel(haut, -0.35, 1.18, d * 1.14, 0.24);
    f.stab(gelb, [-0.32, 1.14, d * 1.18], [-0.29, 1.31, d * 1.18], 0.27, true);
  }
  f.stab(weiss, [-0.36, 1.4, -1.1], [-0.36, 2, -1.1], 0.31);
  f.teil(new TorusGeometry(0.22, 0.063, 6, 16), weiss, 0.01, 1.68, -1.1);
  f.kugel('#572313', -0.36, 2, -1.1, 0.28, 0.03, 0.28);
  return f.bau();
}
export function badBild(g: Group): Bild {
  const f = new Form(),
    s = new Form(),
    a = new Form();
  f.box('#0381ad', 40, 0.07, 26, 32, 0.08, 24);
  for (let i = 0; i < 8; i++) {
    const x = 26 + i * 4;
    f.box('#044984', x, 0.115, 26, 0.36, 0.01, 22);
    for (const d of [-1, 1]) f.box(weiss, x, 0.115, 26 + d * 10.4, 1.8, 0.01, 0.23);
  }
  g.add(f.bau());
  const rutsche = new Form();
  const w = Math.atan2(9.57, 13);
  rutsche.teil(new BoxGeometry(6.39, 0.12, 16.14).rotateX(w), '#00adcf', 40, 4.84, 14.5);
  for (const d of [-1, 1]) rutsche.stab(gelb, [40 + d * 3.1, 9.95, 8], [40 + d * 3.1, 0.39, 21], 0.28);
  for (let i = 0; i < 21; i++)
    rutsche.teil(new BoxGeometry(6, 0.03, 0.094).rotateX(w), i % 4 ? mint : weiss, 40, 9.76 - i * 0.475, 8 + i * 0.65, true);
  for (let i = 0; i < 118; i++)
    s.box(
      i % 3 ? '#3ceaf7' : weiss,
      15 * Math.sin(i * 12),
      0.144,
      10.6 * Math.cos(i * 23),
      0.24 + (i % 5) * 0.19,
      0.02,
      0.077,
      0,
      true,
    );
  for (let j = 0; j < 24; j++)
    a.kugel(weiss, Math.cos(j * 2.4) * 1.8, Math.sin(j) * 0.19, Math.sin(j * 2.4) * 1.8, 0.12 + (j % 4) * 0.06, 0.22, 0.15, true);
  const schaum = a.bau(),
    wasser = s.bau(),
    kaiser = matratze(),
    enteBad = ente(),
    brot = stulle();
  const rand = kreis(gelb, 3.31);
  const rampe = rutsche.bau();
  g.add(rampe, wasser, kaiser, enteBad, brot, schaum, rand);
  return (l, p, t, ende, alarm) => {
    const b = l.bad,
      u = t - b.stoss;
    // Nach dem Eintauchen rollt die Rutsche zum Turm zurück. Der Pool darunter bleibt frei.
    const zug = b.drin ? Math.min(1, Math.max(0, (t - b.seit - 0.42) * 2.1)) : 0;
    rampe.position.set(0, 9.7 * zug, -13 * zug);
    rampe.visible = zug < 1;
    wasser.position.z = 0.86 * Math.sin(t * 2);
    wasser.position.x = 0.6 * Math.sin(t);
    kaiser.position.set(b.x, 0.19 + 0.12 * Math.sin(t * 5), b.z);
    kaiser.rotation.set(0.13 * Math.sin(t * 4), 0.28 * t, Math.max(0, 0.5 - u) * 0.6);
    kaiser.scale.set(1, 1 - l.n * 0.045, 1);
    if (ende) {
      kaiser.position.y += Math.sin(Math.min(1, ende) * Math.PI) * 1.88;
      kaiser.rotation.z = Math.sin(ende * 6) * 0.33;
      kaiser.rotation.y += ende * 5;
    }
    rand.visible = !alarm && !ende && u > SPERRE;
    rand.position.set(b.x, 0.18, b.z);
    rand.scale.setScalar(1 + 0.052 * Math.sin(6 * t));
    schaum.position.set(p.x, p.y + 0.05, p.z);
    schaum.rotation.y = t;
    schaum.scale.set(1, Math.min(3, Math.max(0, 1 - u) * 3 + 0.4), 1);
    enteBad.visible = !!alarm;
    enteBad.position.set(b.x + 3, 0.17, b.z);
    enteBad.rotation.y = Math.PI;
    enteBad.scale.setScalar(1.48);
    brot.position.set(b.x + 1.5, 1 + 0.12 * Math.sin(7 * t), b.z);
    brot.scale.setScalar(0.6);
    brot.visible = !!alarm;
  };
}
