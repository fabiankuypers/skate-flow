import { BoxGeometry, Group, TorusGeometry } from 'three';
import { Form, gelb, leder, mint, rot, weiss } from '../modelle';
import { kreis } from '../oper/saalbild';
import { bandware, bandZ, bestellung, magnet, richtung, schrott } from './stapel';
import { tomate } from './markt';
import type { Bild } from './bild';

function schuh() {
  const f = new Form();
  f.box('#572b1c', 0, 0, 0, 1.98, 0.78, 1, 0.26);
  f.box(leder, 0, -0.34, 0, 2.1, 0.24, 1.1, 0.1);
  f.box('#572b1c', -0.51, 0.54, 0, 0.96, 1.13, 1.03, 0.22);
  f.box(gelb, -0.51, 1.02, 0, 1, 0.22, 1.09, 0.08);
  for (let i = 0; i < 4; i++) f.box(weiss, 0, 0.31 + 0.15 * i, 0, 0.14, 0.065, 0.72);
  return f.bau();
}
function zutat(art: number) {
  if (art === 1) return tomate();
  const f = new Form();
  if (art === 0) {
    f.box('#ff9f20', 0, 0, 0, 2.62, 1.18, 1.56, 0.52);
    for (let i = 0; i < 13; i++) f.kugel(weiss, 0.92 * Math.sin(i), 0.59, 0.48 * Math.cos(i * 13.4), 0.088, 0.041, 0.045, true);
  } else {
    f.box('#ffdb00', 0, 0, 0, 2.28, 0.78, 1.65, 0.16, true);
    for (let j = 0; j < 7; j++) f.kugel('#ff9f15', 0.87 * Math.cos(j), 0.4, 0.53 * Math.sin(j), 0.17, 0.03, 0.17);
  }
  return f.bau();
}
function lage() {
  const f = new Form();
  for (let j = 0; j < 4; j++) {
    const x = ((j % 2) - 0.5) * 0.81,
      z = (Math.floor(j / 2) - 0.5) * 0.48;
    f.box('#ffac50', x, 0, z, 0.79, 0.25, 0.46, 0.075);
    f.box('#97da18', x, 0.019, z, 0.824, 0.088, 0.49);
    f.box(rot, x, -0.036, z, 0.81, 0.04, 0.48);
  }
  return f.bau();
}
export function halle(g: Group): Bild {
  const band = new Form(),
    kran = new Form();
  for (const z of bandZ) {
    band.box('#263646', 70, 0.012, z, 60, 0.023, 7.2);
    for (const d of [-1, 1]) {
      band.box('#ffad00', 70, 0.043, z + 3.46 * d, 60, 0.052, 0.25);
      for (let j = 0; j < 42; j++)
        band.teil(new BoxGeometry(0.53, 0.04, 0.33).rotateY(-0.46), leder, 41 + 1.4 * j, 0.07, z + 3.46 * d);
    }
  }
  kran.teil(new TorusGeometry(1.48, 0.46, 10, 26, Math.PI), rot, 0, 0, 0);
  for (const d of [-1, 1]) {
    kran.box(rot, 1.45 * d, -0.61, 0, 0.97, 1.32, 0.93, 0.12);
    kran.box(weiss, 1.45 * d, -1.34, 0, 0.99, 0.31, 0.94, 0, true);
  }
  kran.stab(leder, [0, 1.7, 0], [0, 16, 0], 0.115);
  const haken = kran.bau();
  haken.position.copy(magnet);
  haken.position.y += 1.38;
  g.add(band.bau(), haken);
  const bahnen = bandZ.map((z) => {
    const f = new Form();
    for (let j = 0; j < 24; j++) {
      const x = 42.2 + 2.42 * j;
      f.box('#7697a8', x, 0.041, 0, 0.093, 0.027, 6.42);
      for (const d of [-1, 1]) f.teil(new BoxGeometry(0.14, 0.02, 1.46).rotateY(-0.55 * d), '#63798a', x + 1, 0.05, d * 0.64);
    }
    const o = f.bau();
    o.position.z = z;
    g.add(o);
    return o;
  });
  const ware = Array.from({ length: 6 }, (_, i) => {
    const o = zutat(bandware(i, 0).art),
      rand = kreis(mint, 1.94);
    g.add(o, rand);
    return { o, rand };
  });
  const hindernis = bandZ.map((_, j) => {
    const f = new Form();
    f.stab('#576575', [-1, 0, 0], [1, 0, 0], 0.32);
    for (let i = 0; i < 8; i++) f.stab('#98adbf', [-1 + i * 0.19, 0, 0], [-0.91 + i * 0.19, 0, 0], 0.42);
    f.stab(leder, [0.6, 0, 0], [1.1, 0, 0], 0.73);
    const o = j === 1 ? f.bau() : schuh(),
      r = kreis(rot, 1.4);
    g.add(o, r);
    return { o, r };
  });
  const stapel = new Group(),
    vorlage = lage(),
    reihen = Array.from({ length: 15 }, () => vorlage.clone());
  stapel.add(...reihen);
  const traeger = new Form();
  traeger.box(leder, -1.16, 0.94, -0.51, 1.96, 0.14, 1.32, 0.06);
  for (const x of [-1.6, -0.41]) traeger.stab(gelb, [0, 0.77, 0], [x, 0.94, -0.44], 0.069);
  const haltebrett = traeger.bau();
  g.add(stapel, haltebrett);
  const regen = Array.from({ length: 24 }, () => vorlage.clone());
  g.add(...regen);
  const helm = new Form();
  helm.kugel('#de7432', 0, 1.34, 0, 0.81, 0.94, 0.62);
  helm.kugel('#7c4728', 0, 2.4, 0, 0.63, 0.64, 0.65);
  helm.kugel(gelb, 0, 2.79, 0, 0.72, 0.44, 0.74);
  helm.kugel(gelb, 0, 2.75, 0.13, 0.8, 0.1, 0.9);
  helm.kugel(leder, 0, 2.33, 0.49, 0.59, 0.22, 0.21);
  for (const d of [-1, 1]) {
    helm.stab(leder, [0.39 * d, 0.87, 0], [0.5 * d, 0.1, 0], 0.28);
    helm.stab('#7c4728', [0.61 * d, 1.82, 0], [0.98 * d, 1.27, 0.55], 0.22);
    helm.kugel(weiss, d * 0.21, 2.34, 0.68, 0.122, 0.042, 0.024, true);
  }
  helm.stab(leder, [1, 0, 0.68], [1, 0.68, 0.68], 0.54);
  helm.stab(rot, [1, 0.68, 0.68], [1, 0.89, 0.68], 0.42, true);
  const breaker = helm.bau(),
    stiefel = schuh();
  g.add(stiefel, breaker);
  return (l, p, t, ende, alarm) => {
    const b = l.stapel;
    haltebrett.visible = l.n > 0 && !b.kran && !alarm;
    haltebrett.position.copy(p);
    breaker.visible = !!(alarm || ende);
    breaker.position.set(p.x + 2.75, p.y, p.z - 0.73);
    breaker.rotation.x = 0.18 * Math.sin(t * 9);
    bahnen.forEach((v, i) => {
      const d = richtung(i, t);
      v.rotation.y = d === 1 ? 0 : Math.PI;
      v.position.x = (d === 1 ? 0 : 140) + d * ((t * 3.1) % 2.42);
    });
    ware.forEach(({ o, rand }, j) => {
      const d = bandware(j, t);
      const richtig = bestellung(l) === d.art;
      rand.position.set(d.x, 0.082, d.z);
      rand.visible = richtig;
      o.position.copy(d);
      o.position.y +=
        Math.min(1, Math.max(0, (Math.hypot(d.x - p.x, d.z - p.z) - 4) * 0.3)) * Math.max(0, 4 - ((t * 4 + j) % 10)) * 0.68;
      o.scale.setScalar(richtig ? Math.min(1.38, 0.54 + Math.hypot(d.x - p.x, d.z - p.z) * 0.18) : 0.72);
      o.rotation.y = t * 1.67;
      o.visible =
        !ende &&
        !alarm &&
        !(d.z > p.z + 1.6 && d.z < p.z + 8 && Math.abs(d.x - p.x - (d.z - p.z) * 0.33) < 1.9) &&
        (richtig || Math.hypot(d.x - p.x, d.z - p.z) > 3.6);
    });
    hindernis.forEach(({ o, r }, i) => {
      const d = schrott(i, t);
      o.position.copy(d);
      o.rotation.y = t * 1.8;
      r.position.set(d.x, 0.09, d.z);
    });
    haken.rotation.y = t;
    haken.visible = !b.kran;
    if (!b.kran) haken.position.set(magnet.x, magnet.y + 1.38, magnet.z);
    if (b.kran) {
      haken.visible = true;
      haken.position.set(p.x + 2, p.y + 6.6, p.z);
    }
    const u = brueche(alarm);
    stapel.position.set(p.x + (b.kran ? 2 : -1.16), p.y + (b.kran ? 1.44 : 1.13), p.z - 0.51);
    stapel.rotation.set(b.kran ? 0 : b.kipp, -Math.atan2(l.blick.z, l.blick.x), 0.06 * Math.sin(t * 7));
    reihen.forEach((r, i) => {
      r.visible = i < l.n / 4;
      r.position.set(u * Math.sin(i) * 3, i * (0.28 + u * 0.44), u * Math.cos(i) * 2);
      r.rotation.y = 0.065 * i + u * i;
    });
    stiefel.visible = !!alarm;
    stiefel.position.set(p.x + 2.75, p.y + 2.3, p.z + 0.22);
    stiefel.rotation.z = alarm * 4;
    regen.forEach((o, j) => {
      o.visible = !!ende;
      if (ende) {
        o.position.set(p.x + Math.sin(j) * 4, p.y + ((10 + j - ende * 16) % 10), p.z + Math.cos(j * 2.7) * 5);
        o.rotation.z = j + ende * 2;
      }
    });
  };
}
function brueche(t: number) {
  return Math.min(1, t * 2);
}
