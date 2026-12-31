import { BoxGeometry, Group, TorusGeometry, Vector3 } from 'three';
import { Form, gelb, leder, mint, rot, stulle, weiss } from '../modelle';
import { kreis } from '../oper/saalbild';
import { gastBild } from '../oper/figuren';
import { gullys, heimweg } from './regen';
import { tuer } from './markt';
import type { Bild } from './bild';

export function vogel(grau = false, krone = false) {
  const f = new Form(),
    c = grau ? '#839cb4' : weiss;
  f.kugel(c, 0, 0, 0, 0.98, 0.69, 0.66);
  f.kugel(grau ? '#477996' : weiss, 0.67, 0.61, 0, 0.54, 0.56, 0.52);
  f.kugel('#ff8517', 1.21, 0.51, 0, 0.54, 0.14, 0.24);
  f.kugel('#ba4120', 1.26, 0.46, 0, 0.47, 0.03, 0.24);
  f.kugel('#9998a3', -0.85, 0.14, 0, 0.71, 0.13, 0.48);
  for (const d of [-1, 1]) {
    f.kugel(leder, 0.99, 0.73, 0.35 * d, 0.119);
    f.kugel(weiss, 1.05, 0.78, 0.39 * d, 0.045);
    f.kugel('#fc691e', 0.02, -0.64, 0.26 * d, 0.31, 0.095, 0.16);
    f.stab(leder, [0.81, 1, d * 0.33], [1.16, 0.89, d * 0.34], 0.052);
  }
  if (krone) {
    f.stab(gelb, [0.7, 1, 0], [0.7, 1.38, 0], 0.52);
    for (let i = 0; i < 6; i++) f.kugel(gelb, 0.7 + 0.4 * Math.cos(i), 1.46, 0.4 * Math.sin(i), 0.13, 0.37, 0.13, true);
  }
  const o = f.bau();
  const fluegel = [-1, 1].map((d) => {
    const form = new Form();
    form.kugel('#91adc3', 0, 0, d * 0.83, 0.59, 0.19, 0.98);
    for (let j = 0; j < 5; j++) form.kugel(j < 2 ? leder : c, 0.21 - j * 0.21, 0.025, d * (1.72 - 0.11 * j), 0.18, 0.105, 0.75);
    const arm = form.bau();
    o.add(arm);
    arm.position.set(-0.15, 0.21, d * 0.25);
    return arm;
  });
  return {
    o,
    schlag: (t: number) => fluegel.forEach((v, i) => (v.rotation.x = (i ? 1 : -1) * (0.15 + 0.65 * Math.sin(10 * t)))),
  };
}
export function regenBild(g: Group): Bild {
  const f = new Form(),
    tropfen = new Form(),
    a = new Form();
  for (let i = 0; i < 520; i++) {
    const x = 17 * Math.sin(i * 45),
      z = 18 * Math.cos(i * 13);
    tropfen.teil(new BoxGeometry(0.012, 0.43, 0.014).rotateZ(-0.24), '#8fbad8', x, i % 19, z, true);
  }
  const regen = tropfen.bau();
  g.add(regen);
  for (const { x, y, z } of gullys) {
    f.kugel('#257299', x, y + 0.016, z, 2.38, 0.021, 1.92);
    f.stab(leder, [x, y + 0.04, z], [x, y + 0.081, z], 1.04);
    f.teil(new TorusGeometry(1.05, 0.056, 6, 26).rotateX(Math.PI / 2), rot, x, y + 0.095, z, true);
    for (let i = -3; i <= 3; i++) f.box('#667482', x + i * 0.24, y + 0.093, z, 0.094, 0.035, 1.9 - 0.18 * Math.abs(i));
  }
  for (const v of [-1, 1]) {
    a.box('#ffb801', 0, 0.38, v * 0.48, 1.88, 0.75, 0.73, 0.33);
    a.box(weiss, 0, 0.1, v * 0.48, 2, 0.22, 0.79, 0.09, true);
    a.box('#ffb801', -0.45, 0.79, v * 0.48, 0.86, 0.54, 0.69, 0.19);
    for (let j = 0; j < 3; j++) a.box(weiss, 0.43 - j * 0.25, 0.73, v * 0.48, 0.105, 0.09, 0.63, 0.03);
  }
  const schuhe = a.bau(),
    t = tuer(),
    box = new Form();
  box.stab(leder, [0, 0, 0], [0, 2, 0], 0.18);
  box.box('#006faf', 0, 2, 0, 1.54, 1.62, 2.32, 0.48);
  box.box(mint, 0, 2.27, 0, 1.6, 0.24, 1.74, 0, true);
  const post = box.bau(),
    rad = new Form();
  rad.stab('#ffd443', [0, 0, -0.55], [0, 0, 0.55], 1.14);
  rad.stab(leder, [0, 0, -0.62], [0, 0, 0.62], 0.56);
  rad.stab(mint, [0, 0, -0.67], [0, 0, 0.67], 0.27, true);
  const rolle = rad.bau(),
    taube = vogel(true);
  const leuchten = heimweg.slice(0, 2).map((p) => {
    const q = new Form();
    q.stab(leder, [0, 0, 0], [0, 4, 0], 0.1);
    q.stab(leder, [0, 4, 0], [0, 4, 2.2], 0.1);
    q.kugel('#ffea8b', 0, 3.83, 2.2, 0.37, 0.22, 0.56, true);
    const o = q.bau();
    o.position.set(p.x, p.y, p.z - 3);
    g.add(o);
    return o;
  });
  schuhe.position.copy(heimweg[2]);
  post.position.copy(heimweg[4]);
  t.position.copy(heimweg[5]);
  g.add(f.bau(), schuhe, t, post, rolle, taube.o);
  return (l, p, zeit, ende, alarm) => {
    regen.position.set(p.x, p.y - 4 - ((zeit * 13) % 2), p.z);
    schuhe.visible = l.n <= 2;
    schuhe.position.y = 1 + 0.25 * Math.sin(zeit * 3);
    schuhe.rotation.y = zeit;
    rolle.visible = l.n === 3;
    rolle.position.set(46, 1.69, 59);
    rolle.rotation.y = zeit;
    post.visible = l.n <= 4;
    taube.o.visible = !!(alarm || ende);
    taube.o.position.set(p.x + 1, p.y + (alarm ? 0.54 : 2.6), p.z);
    taube.schlag(zeit);
    taube.o.scale.setScalar(alarm ? 0.73 : 1);
    taube.o.rotation.y = zeit * 2;
    leuchten.forEach((o, j) => (o.visible = j >= l.n));
    if (ende) t.position.y = ende * 3;
    else t.position.y = 0;
  };
}
export function jagdBild(g: Group): Bild {
  const rudi = gastBild(false);
  g.add(rudi);
  const schar = Array.from({ length: 5 }, (_, i) => {
    const v = vogel(false, i === 4),
      brot = stulle(),
      s = kreis('#ffea7e', 1.74);
    g.add(v.o, brot, s);
    return { ...v, brot, s };
  });
  return (l, p, t, ende, alarm) => {
    const a = l.jagd;
    rudi.position.set(a.frei[3].x, 0, a.frei[3].z);
    rudi.rotation.y = -0.7;
    rudi.visible = !a.fertig.includes(3);
    schar.forEach(({ o, brot, s, schlag }, i) => {
      const v = a.frei[i],
        frisst = !!alarm && i === (a.dran >= 0 ? a.dran : a.fertig.length);
      o.visible = brot.visible = frisst || (!alarm && (!a.fertig.includes(i) || !!ende) && (i !== 4 || l.n >= 4));
      s.visible = o.visible && !alarm && !ende;
      if (!o.visible) return;
      o.position.copy(v);
      o.scale.setScalar(i === 4 ? 1.87 : 1.04);
      o.rotation.y = -Math.atan2(p.z - v.z, p.x - v.x);
      schlag(t + i);
      if (i === 4 && l.zeit - a.flug < 1.6) o.position.set(p.x + l.blick.x * 2, p.y + 3, p.z + l.blick.z * 2);
      if (ende) {
        const v = l.blick,
          d = (i - 2) * 2.65;
        o.position.set(p.x + v.x * 4 - v.z * d, p.y + (i === 4 ? 4 : 2) + 0.54 * Math.sin(t * 5 + i), p.z + v.z * 4 + v.x * d);
        o.rotation.y = Math.atan2(v.z, -v.x);
      }
      if (frisst) {
        o.position.set(p.x + l.blick.x * 3, p.y + 1.85, p.z + l.blick.z * 3);
        o.rotation.y = -Math.atan2(-l.blick.z, -l.blick.x);
        o.rotation.z = 0.24 * Math.sin(alarm * 15);
      }
      brot.position.copy(o.position).add(new Vector3(0, i === 4 ? -1.85 : -1, 0));
      brot.scale.setScalar(0.68);
      if (a.dran === i && !frisst) brot.position.copy(a.fall);
      if (frisst) {
        brot.position.set(o.position.x - l.blick.x * 1.35, o.position.y + 0.21, o.position.z - l.blick.z * 1.35);
        brot.scale.setScalar(Math.max(0.1, 1 - alarm));
        brot.rotation.y = o.rotation.y;
      }
      if (ende) {
        brot.visible = i === 4;
        brot.position.set(p.x, p.y + 2, p.z);
        brot.scale.setScalar(1.35);
      }
      const pos = a.dran === i ? a.fall : v;
      s.position.set(pos.x, pos.x > 42 && pos.z < 24 ? 1.55 : 0.06, pos.z);
    });
  };
}
