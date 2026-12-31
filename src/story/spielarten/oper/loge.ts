import { Group, TorusGeometry, Vector3 } from 'three';
import { Form, gelb, leder, weiss, mint, rot } from '../modelle';
import { takt } from '../gaenger';
import { messing, wein, gastBild } from './figuren';
import { rutsche, tore } from './cass';
import { stern } from './requisiten';
import type { Zeichnen } from './saalbild';

export function boegen(g: Group): Zeichnen {
  const rahmen = [...tore, rutsche].map((v, i) => {
    const farbe = v === rutsche ? gelb : wein;
    const f = new Form();
    for (const d of [-1, 1]) {
      f.stab(farbe, [d * 9, 0, 0], [d * 9, 4, 0], 0.49);
      f.stab(messing, [d * 9, 0, 0], [d * 9, 1, 0], 0.72);
    }
    f.teil(new TorusGeometry(9, 0.51, 8, 36, Math.PI), farbe, 0, 4, 0);
    f.teil(new TorusGeometry(8.63, 0.085, 6, 36, Math.PI), gelb, 0, 4, 0.34, true);
    for (let j = 0; j < 20; j++) {
      const a = (j * Math.PI) / 19;
      f.kugel(j % 2 ? weiss : gelb, 9 * Math.cos(a), 4 + 9 * Math.sin(a), 0.52, 0.23, 0.23, 0.23, true);
    }
    for (let j = 0; j < 16; j++) for (let k = 0; k < 2; k++) f.box((j + k) % 2 ? weiss : leder, j - 7.5, 9 + k, 0, 1, 1, 0.1);
    const o = f.bau(),
      b = v === rutsche ? tore[3] : tore[i - 1] ?? { x: 37, z: 35 };
    o.position.copy(v);
    o.rotation.y = Math.atan2(b.x - v.x, b.z - v.z);
    g.add(o);
    return o;
  });
  return (l, _p, t) => {
    rahmen.forEach((v, i) => {
      v.visible = i === tore.length ? l.n === 3 || l.n === 4 : i >= l.n && i <= l.n + 2;
      v.scale.y = i === l.n ? 1 + 0.04 * Math.sin(t * 5) : 1;
    });
  };
}
export function buch(g: Group): Zeichnen {
  const f = new Form();
  for (const d of [-1, 1]) {
    f.box(wein, d * 1.07, 0, 0, 2.18, 3.2, 0.23, 0.1);
    f.box(weiss, d * 1.04, 0, 0.17, 2, 3, 0.12, 0.06);
    f.box(messing, d * 1.04, 1.08, 0.25, 1.72, 0.23, 0.07);
    for (let i = 0; i < 4; i++) {
      f.box(leder, d * 1.04, 0.63 - i * 0.55, 0.26, 1.29, 0.061, 0.05);
      f.kugel(leder, d * 1.04 - 0.73, 0.63 - i * 0.55, 0.26, 0.09);
    }
  }
  const o = f.bau(),
    krone = stern();
  krone.rotation.y = Math.PI / 2;
  krone.position.set(0, 1.57, 0.3);
  krone.scale.setScalar(0.68);
  o.add(krone);
  const striche = Array.from({ length: 8 }, (_, i) => {
    const a = new Form(),
      x = i < 4 ? -1 : 1,
      y = 0.63 - (i % 4) * 0.55;
    a.stab(rot, [x - 0.75, y - 0.14, 0.32], [x + 0.75, y + 0.14, 0.32], 0.065, true);
    const s = a.bau();
    o.add(s);
    return s;
  });
  g.add(o);
  const uhr = takt(),
    d = { x: 0, z: 0 };
  return (l, p, t, ende, alarm) => {
    if (!d.x && !d.z) Object.assign(d, { x: l.blick.x, z: l.blick.z });
    const u = 1 - Math.exp(-uhr(t) * 2.6);
    d.x += (l.blick.x - d.x) * u;
    d.z += (l.blick.z - d.z) * u;
    o.position.set(p.x + d.x * 6 - d.z * 3.8, p.y + 3.45 + 0.35 * Math.sin(3 * t), p.z + d.z * 6 + d.x * 3.8);
    o.rotation.set(0, Math.atan2(-d.x, -d.z), alarm * 7 + 0.09 * Math.sin(t * 2), 'YXZ');
    striche.forEach((v, i) => (v.visible = i < l.heft.length));
    o.scale.setScalar(ende ? 1.45 : 0.73);
    krone.rotation.x = t;
  };
}
export function orchester(g: Group): Zeichnen {
  const leute = Array.from({ length: 12 }, (_, i) => {
    const o = gastBild(i % 2 === 0);
    o.position.set(96 + i * 3, 5, 55);
    o.rotation.y = Math.PI / 2;
    const f = new Form();
    f.kugel(messing, 0, 1.36, 0.57, 0.45, 0.48, 0.32);
    f.stab(leder, [0, 1.4, 0.57], [0.21, 2.67, 0.57], 0.088);
    o.add(f.bau());
    g.add(o);
    return o;
  });
  const f = new Form();
  f.box(mint, 0, 0, 0, 2.7, 0.32, 0.16, 0.08, true);
  for (const d of [-1, 1]) f.stab(mint, [1.34, 0, 0], [0.38, d * 0.83, 0], 0.2, true);
  const zeiger = f.bau(),
    deck = new Form();
  deck.box(wein, 0, 0, 0, 3.1, 0.23, 1, 0.11);
  for (const d of [-1, 1]) for (const v of [-1, 1]) deck.kugel(gelb, d * 0.91, -0.26, v * 0.45, 0.18);
  const brett = deck.bau();
  g.add(zeiger, brett);
  const echo = new Vector3();
  return (l, _p, t, ende) => {
    const a = l.dirigent,
      u = Math.min(1, (t - l.treffer) * 1.5);
    echo.set(112, 8, 68 + a.seite * 10);
    zeiger.position.copy(echo);
    zeiger.position.y += 2;
    zeiger.rotation.set(0, Math.PI / 2, Math.PI, 'YXZ');
    zeiger.visible = l.n < 3;
    zeiger.scale.setScalar(1.38 + 0.12 * Math.sin(t * 8));
    brett.position.copy(echo);
    brett.rotation.set(0, Math.PI / 2, -t * 5, 'YXZ');
    const links = a.echo === 'heelflip' ? 1 : -1;
    if (l.n >= 3) brett.rotation.x = links * u * Math.PI * 2;
    leute.forEach((o, i) => {
      const v = l.n >= 3 ? Math.max(0, Math.min(1, u - i * 0.013)) : 0;
      o.position.y = 5 + (ende ? 4 : 2.32) * Math.sin(v * Math.PI) + 0.23 * Math.sin(t * 8 + i);
      o.rotation.z = links * v * Math.PI * 2;
    });
  };
}
