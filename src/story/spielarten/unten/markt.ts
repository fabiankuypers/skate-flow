import { BoxGeometry, CylinderGeometry, Group, TorusGeometry, Vector3 } from 'three';
import { Form, gelb, leder, mint, rot, weiss, haut, rad } from '../modelle';
import { kreis } from '../oper/saalbild';
import { gastBild } from '../oper/figuren';
import { stern } from '../oper/requisiten';
import { dinge, essbar, saeulen, radius } from './teig';
import { zielBlitz } from './blitz';
import type { Bild } from './bild';

export function tomate() {
  const f = new Form();
  f.kugel('#ff3919', 0, 0, 0, 0.91, 0.76, 0.89);
  f.kugel('#fff1aa', 0.47, 0.38, 0.56, 0.14, 0.12, 0.12, true);
  for (let i = 0; i < 6; i++) f.stab('#60ce46', [0, 0.83, 0], [0.57 * Math.cos(i), 0.58, 0.57 * Math.sin(i)], 0.102);
  f.stab('#348043', [0, 0.7, 0], [0.07, 1.05, 0], 0.082);
  return f.bau();
}
/** Betonsäule der Galleria mit violettem Prallpolster. Die leuchtenden Ringe warnen: hier bleibt der Teig kleben. */
function klebesaeule(f: Form, x: number, y: number, z: number, hoch: number) {
  const rund = (c: string, u: number, o: number, r: number, licht = false) => f.teil(new CylinderGeometry(r, r, o - u, 28), c, x, y + (u + o) / 2, z, licht);
  rund('#8b8783', 0, hoch, 0.62);
  rund('#5d5a58', 0, 0.16, 0.8);
  rund('#5d5a58', hoch - 0.3, hoch, 0.78);
  // Polster aus einzelnen Wülsten
  for (let i = 0; i < 5; i++) f.teil(new TorusGeometry(0.6, 0.2, 12, 28).rotateX(Math.PI / 2), '#6b4785', x, y + 0.46 + i * 0.37, z);
  for (const h of [0.2, 2.18, 4.6]) rund(rot, h, h + 0.1, 0.74, true);
}
function artikel(art: number, i: number) {
  if (!art) return tomate();
  const f = new Form();
  if (art === 1) {
    f.box(i % 2 ? rot : '#5543da', 0, 0, 0, 1.49, 1.55, 0.72, 0.07);
    f.box(gelb, 0, -0.52, 0, 1.51, 0.2, 0.74, 0, true);
    for (const d of [-1, 1]) f.teil(new TorusGeometry(0.37, 0.067, 7, 18), weiss, 0, 0.79, d * 0.18);
    f.kugel(weiss, 0, 0.1, 0, 0.32, 0.32, 0.4, true);
  } else if (art === 2) {
    if (i % 3 === 0) return gastBild(true);
    if (i % 3 === 1) {
      for (const d of [-1, 1]) f.stab(leder, [d, 0, 0], [d, 1.5, 0], 0.13);
      for (let j = 0; j < 4; j++)
        f.box(
          j === 2 ? gelb : '#ad5a27',
          0,
          j < 2 ? 0.53 : 0.84 + 0.42 * (j - 2),
          j < 2 ? j * 0.46 : -0.24,
          3.8,
          0.22,
          0.41,
          0.045,
        );
    } else {
      f.box(mint, 0, 0.84, 0, 2.4, 1.68, 1.48, 0.21);
      for (const d of [-1, 1]) f.stab(leder, [d, 1, 0], [d, 3, 0], 0.07);
      for (let j = 0; j < 7; j++) f.box(j % 2 ? weiss : rot, j * 0.43 - 1.29, 3, 0, 0.43, 0.42, 2, 0.13);
    }
  } else {
    f.box('#6019ac', 0, 0, 0, 0.26, 7, 5, 0.1);
    for (const d of [-1, 1]) f.box(gelb, 0, 0, 2.5 * d, 0.38, 7, 0.21, 0, true);
    f.kugel('#ffba00', 0, 0, 0, 0.21, 2.35, 2.35, true);
    f.kugel('#0ec2aa', 0, -2.3, 0, 0.33, 1.12, 2.04);
    f.kugel(haut, 0, 0.1, 0, 0.62, 1.55, 1.29);
    f.kugel(leder, 0, 1.32, 0, 0.64, 0.76, 1.41);
    f.box(leder, 0, 0.27, 0, 1.34, 0.64, 2.94, 0.26);
    for (const d of [-1, 1]) f.box(mint, 0, 0.43, d * 0.66, 1.37, 0.11, 0.61, 0, true);
    f.kugel(weiss, 0, -0.64, 0, 0.61, 0.18, 0.6);
  }
  return f.bau();
}
export function markt(g: Group): Bild {
  const ball = new Group(),
    f = new Form(),
    s = new Form();
  f.kugel('#ffbd61', 0, 0, 0, 1);
  for (let i = 0; i < 42; i++) {
    const y = 1 - (i + 0.5) / 21,
      r = Math.sqrt(1 - y * y);
    f.kugel(i % 3 === 0 ? '#ab531d' : '#fff4c2', Math.sin(i * 2.4) * r, y, Math.cos(i * 2.4) * r, 0.043, 0.066, 0.044);
  }
  ball.add(f.bau());
  const brezel = new Form();
  for (const d of [-1, 1]) {
    brezel.teil(new TorusGeometry(0.6, 0.21, 8, 24).rotateZ(0.8 * d), '#cb6418', d * 0.51, 0, 0);
    brezel.stab('#f99529', [d * 0.92, -0.42, 0], [-d * 0.2, 0.87, 0.13], 0.17);
    for (let i = 0; i < 5; i++) brezel.kugel(weiss, d * (0.51 + 0.58 * Math.cos(i)), 0.58 * Math.sin(i), 0.2, 0.06);
  }
  const bonus = brezel.bau();
  g.add(bonus);
  for (const { x, z } of saeulen) {
    klebesaeule(s, x, 0, z, 9);
  }
  for (let i = 0; i < 14; i++) s.box(i % 2 ? weiss : rot, 24 + i * 0.62, 3.61, 18, 0.62, 0.48, 1, 0.1);
  g.add(s.bau());
  const kleber = new Form();
  klebesaeule(kleber, 0, -2, 0, 8);
  const pfahl = kleber.bau();
  g.add(pfahl);
  const teile = dinge.map(({ art, i }) => {
    const o = artikel(art, i),
      rand = kreis(art === 1 ? gelb : mint, art === 3 ? 3 : 1.55);
    g.add(o, rand);
    return { o, rand };
  });
  const rolle = new Group();
  g.add(rolle);
  rolle.add(ball);
  const schatten = kreis('#6a3721', 1);
  g.add(schatten);
  return (l, p, t, ende, alarm) => {
    const a = l.teig,
      r = radius(l.n),
      v = l.blick;
    if (l.weg) {
      if (bonus.parent !== ball) ball.add(bonus);
      bonus.position.set(0.13, -0.32, 0.93);
      bonus.scale.setScalar(0.52);
      bonus.rotation.set(0, 0, 0.4);
    } else {
      if (bonus.parent !== g) g.add(bonus);
      bonus.position.set(26, 5.25, 18);
      bonus.rotation.y = t;
      bonus.scale.setScalar(1.42);
    }
    rolle.position.set(a.x, a.y + r, a.z);
    if (alarm) rolle.position.set(p.x + v.x * (r + 0.76), p.y + r + 1.23, p.z + v.z * (r + 0.76));
    rolle.rotation.y = -Math.atan2(v.z, v.x);
    ball.rotation.z = -a.winkel - ende - alarm * 3;
    ball.scale.setScalar(r + Math.min(alarm, 0.4));
    pfahl.visible = !!alarm;
    pfahl.position.set(p.x + v.x * (2 * r + 1), p.y, p.z + v.z * (2 * r + 1));
    schatten.position.set(a.x, 0.046, a.z);
    schatten.scale.setScalar(r);
    teile.forEach(({ o, rand }, j) => {
      const d = dinge[j],
        index = a.beute.indexOf(j),
        frei = essbar(l, j);
      rand.visible = frei;
      rand.position.set(d.x, 0.06, d.z);
      o.visible = frei || index >= 0;
      // Große Schaufenster bleiben hinter der Kamera frei, wenn Sub wendet.
      if (frei && d.art === 2) {
        const x = d.x - p.x,
          z = d.z - p.z,
          vor = x * v.x + z * v.z,
          quer = z * v.x - x * v.z;
        if (vor < -0.4 && vor > -8.8 && Math.abs(quer + vor * 0.685) < 2.66) o.visible = false;
      }
      if (index >= 0 && d.art !== 3) {
        if (o.parent !== ball) ball.add(o);
        const x = index * 2.4,
          b = 0.8 * Math.sin(index * 4.3);
        o.position
          .set(0.9 * Math.cos(x), Math.sin(x), b)
          .normalize()
          .multiplyScalar(0.96);
        o.rotation.set(0, index, -x + Math.PI / 2);
        o.scale.setScalar(d.art === 2 ? 0.37 : 0.43);
      } else {
        if (o.parent !== g) g.add(o);
        o.position.set(
          d.x,
          d.art === 3 ? 3.84 : d.art === 2 ? 0.22 : d.y + (d.art === 0 ? 1 : 0) + 0.16 * Math.sin(4 * t + j),
          d.z,
        );
        o.rotation.set(0, d.art === 3 ? 0 : t * 0.8 + j, 0);
        o.scale.setScalar(d.art === 3 ? 1 : 1.18);
        if (ende && d.art === 3) {
          o.position.copy(rolle.position).add(new Vector3(v.x * 1.7, 1.25, v.z * 1.7));
          o.rotation.set(0, -Math.atan2(v.z, v.x) - 1, 0.16 * Math.sin(ende * 7));
          o.scale.setScalar(0.67);
        }
      }
    });
  };
}
export function tuer() {
  const f = new Form();
  f.box('#1a3148', 0, 2.8, 0, 0.54, 5.6, 8, 0.2);
  for (let i = 0; i < 13; i++) f.box('#526888', -0.3, 0.2 + i * 0.34, 0, 0.22, 0.3, 7.44);
  for (const d of [-1, 1]) {
    f.box(mint, -0.28, 2.72, d * 4, 0.43, 5.6, 0.24, 0.1, true);
    for (let j = 0; j < 12; j++)
      f.stab(j % 2 ? mint : '#0e7bb2', [-1, 0.33 * j, 3.27 * d], [-1, 0.33 * j + 0.28, 3.27 * d], 0.78);
  }
  f.teil(new TorusGeometry(0.97, 0.12, 8, 32).rotateY(Math.PI / 2), gelb, -0.59, 2.4, 0, true);
  f.stab(gelb, [-0.59, 2.4, 0], [-0.94, 2.4, 0], 0.54);
  for (let i = 0; i < 14; i++) f.kugel(weiss, -0.3, 4.87 + 0.34 * Math.sin(i * 2.4), i * 0.54 - 3.5, 0.12 + (i % 3) * 0.1);
  return f.bau();
}
function gong() {
  const f = new Form();
  f.teil(new CylinderGeometry(0.63, 1.5, 1.88, 24), gelb, 0, 0, 0);
  f.kugel(gelb, 0, 0.88, 0, 0.65, 0.56, 0.65);
  f.kugel(leder, 0, -0.95, 0, 0.44);
  f.stab(weiss, [0, -0.91, 0], [0, -0.77, 0], 1.61, true);
  f.teil(new TorusGeometry(0.37, 0.12, 8, 18), gelb, 0, 1.61, 0);
  return f.bau();
}
export function blitzBild(g: Group): Bild {
  const stop = new Form(),
    b = new Form();
  stop.stab(leder, [0, 0, 0], [0, 3, 0], 0.083);
  for (const [r, c] of [
    [1.63, weiss],
    [1.44, rot],
  ] as const)
    stop.teil(new CylinderGeometry(r, r, r === 1.63 ? 0.2 : 0.26, 8).rotateZ(Math.PI / 2), c, 0, 2.9, 0, true);
  stop.box(weiss, 0, 2.9, 0, 0.33, 0.41, 1.96, 0, true);
  for (let j = 0; j < 15; j++) b.stab(j % 2 ? '#ca33c5' : mint, [j * 0.4 - 3, 0, 0], [j * 0.4 - 2.6, 0, 0], 0.77);
  const bogen = new Form();
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10;
    bogen.teil(
      new BoxGeometry(0.1, 0.45, 0.16).rotateX(a),
      j % 2 ? weiss : gelb,
      0,
      Math.cos(a) * 3.25,
      Math.sin(a) * 3.25,
      true,
    );
  }
  const uhr = bogen.bau();
  g.add(uhr);
  const liste = [rad(), b.bau(), stop.bau(), gong(), tomate(), stern(), gong(), tuer()];
  const stempel = new Form();
  for (const d of [-1, 1]) stempel.teil(new BoxGeometry(0.38, 3, 0.32).rotateZ(0.78 * d), rot, 0, 0, 0, true);
  const fast = stempel.bau();
  g.add(fast, ...liste);
  return (l, p, t, ende, alarm) => {
    const n = Math.min(7, l.n),
      z = zielBlitz(l),
      a = l.blitz;
    const d = Math.min(1, (t - l.treffer) * 2);
    uhr.position.set(z.x, z.y + 1.86, z.z);
    uhr.rotation.y = -Math.atan2(l.blick.z, l.blick.x);
    uhr.rotation.x = t * (0.5 + n * 0.13);
    uhr.visible = !a.gut && !alarm && n !== 7;
    liste.forEach((o, i) => {
      // Das nächste Ding kommt erst mit seinem Zeichen. Vorher gezeigt, drückt man zu früh.
      o.visible = i === n;
      if (!o.visible) return;
      o.position.set(z.x, z.y + [0.5, 2.1, 0, 2, 2.9, 2.6, 3, 0][n], z.z);
      o.rotation.set(i === 1 ? 4 * t : 0, i === 0 ? 1.2 : i === 5 ? t : 0, 0);
      if (a.gut) {
        if (i === 7) {
          o.scale.setScalar(1);
          o.position.y += Math.min(1, d) * 1.75;
          o.rotation.y = -0.12 * d;
        } else {
          o.rotation.z = 3 * d;
          o.position.y += d * 3;
          o.scale.setScalar(1 - 0.96 * d);
        }
      } else o.scale.setScalar(i === 4 ? 1.65 : 1);
    });
    fast.visible = !!((a.stempel && !a.gut) || alarm);
    fast.position.set(p.x + l.blick.x * 2, p.y + 2.35, p.z + l.blick.z * 2);
    fast.rotation.y = -Math.atan2(l.blick.z, l.blick.x) + Math.PI / 2;
  };
}
