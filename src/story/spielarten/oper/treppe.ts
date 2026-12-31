import { schild } from '../../../look/themes/northside';
import { Group, CylinderGeometry } from 'three';
import { lichtkegel } from '../nass';
import { TUNING as T } from '../../../core/tuning';
import { Form, gelb, weiss, leder, mint, rot } from '../modelle';
import { takt } from '../gaenger';
import { messing, wein, gastBild, gastLaeufer } from './figuren';
import { note, becken } from './requisiten';
import { kreis, type Zeichnen } from './saalbild';
import { tasteX, melodie } from './klavier';
import { beckenOrt, schlaefer, wache, teppich } from './ruhe';

function taube() {
  const f = new Form();
  f.kugel('#c9cde0', 0, 0, 0, 0.61, 0.32, 0.32);
  f.kugel('#465374', 0.34, 0.26, 0, 0.26, 0.34, 0.24);
  f.kugel('#8993b9', 0.44, 0.52, 0, 0.29);
  f.teil(new CylinderGeometry(0.02, 0.13, 0.36, 7).rotateZ(-Math.PI / 2), gelb, 0.82, 0.48, 0);
  for (const d of [-1, 1]) {
    f.kugel(leder, 0.56, 0.58, d * 0.22, 0.06);
    f.kugel(weiss, -0.56, 0.04, d * 0.1, 0.46, 0.085, 0.12);
  }
  const o = f.bau();
  const fluegel = [-1, 1].map((d) => {
    const arm = new Form();
    for (let j = 0; j < 6; j++) {
      arm.kugel(
        j < 2 ? '#535e83' : weiss,
        0.22 - j * 0.136,
        0.13 - j * 0.025,
        d * (0.86 - j * 0.07),
        0.19,
        0.084,
        0.78 - j * 0.052,
      );
    }
    const a = arm.bau();
    o.add(a);
    return a;
  });
  return { o, fluegel };
}
export function klangBild(g: Group): Zeichnen {
  const marker = kreis('#e00950', 2.55),
    innen = kreis('#461242', 2.12);
  marker.add(innen);
  g.add(marker);
  // Von oben sieht man der kleinen Figur nicht an, wohin sie rollt.
  const richtung = new Form();
  richtung.teil(new CylinderGeometry(0, 0.95, 3.1, 3).rotateX(Math.PI / 2).scale(1, 0.12, 1), '#e00950', 0, 0, 0);
  const pfeil = richtung.bau();
  g.add(pfeil);
  const vorne = new Form();
  for (const i of [1, 2, 4, 5, 6]) {
    vorne.box(leder, tasteX(i) - 7, 0.02, -11, 6, 0.6, 26, 0.12);
    vorne.box(messing, tasteX(i) - 7, 0.33, -1, 5.9, 0.03, 0.22);
  }
  const klavier = new Group();
  klavier.position.set(0, 2.52, 185);
  klavier.rotation.x = Math.atan(0.1);
  klavier.add(vorne.bau());
  g.add(klavier);
  const tasten = Array.from({ length: 7 }, (_, i) => {
    const f = new Form(),
      aktiv = new Form();
    f.box(leder, 0, -0.17, 0, 14, 0.5, 50);
    f.box('#e9dfc8', 0, 0.12, 0, 13.6, 0.25, 49.9, 0.12);
    // Schmale helle Kante vorn, damit jede Taste als eigener Körper lesbar ist
    f.box('#f6eedc', 0, 0.2, 24.4, 13.3, 0.1, 0.5, 0.04);
    aktiv.box(i % 2 ? mint : gelb, 0, 0.205, 0, 13.54, 0.24, 49.84, 0.09, true);
    const rotForm = new Form();
    rotForm.box(rot, 0, 0.205, 0, 13.54, 0.24, 49.84, 0.09, true);
    const o = f.bau(),
      an = aktiv.bau(),
      nein = rotForm.bau(),
      n = note();
    n.rotation.y = Math.PI / 2;
    n.scale.setScalar(3);
    o.position.x = tasteX(i);
    // Große Zahl auf jeder Taste. Die Kamera blickt immer nach -z, nur so steht sie aufrecht.
    const zahl = schild([String(i + 1)], 9, 9, { grund: null, farbe: '#2a1026', kontur: '#c9a24a' });
    zahl.rotation.set(-Math.PI / 2, 0, 0);
    zahl.position.set(0, 0.36, 2);
    o.add(an, nein, n, zahl);
    klavier.add(o);
    return { o, an, nein, n };
  });
  const voegel = Array.from({ length: 16 }, (_, i) => {
    const { o, fluegel } = taube();
    g.add(o);
    o.rotation.y = i * 2.4;
    return { o, fluegel };
  });
  return (l, p, t, ende, alarm) => {
    const a = l.piano;
    marker.visible = !alarm && !ende;
    marker.position.set(p.x, p.y + 1.37, p.z);
    marker.scale.setScalar(1 + 0.077 * Math.sin(6 * t));
    pfeil.visible = marker.visible;
    pfeil.position.set(p.x + l.blick.x * 4.5, p.y + 1.4, p.z + l.blick.z * 4.5);
    pfeil.rotation.y = Math.atan2(l.blick.x, l.blick.z);
    tasten.forEach(({ o, n, an, nein }, i) => {
      const jetzt = a.ton === i && t - a.seit < 0.43;
      // Ein falscher Ton leuchtet rot, damit man ihn nicht für einen Treffer hält.
      const daneben = a.fehl >= 0 && a.fehl === a.seit;
      nein.visible = !ende && daneben && (jetzt || (!!alarm && a.ton === i));
      an.visible = !nein.visible && (!!ende || jetzt || (!!alarm && a.ton === i));
      n.visible = an.visible || (l.hilfe > 1 && i === melodie[l.n] && a.vor === -1);
      n.position.set(0, 1.4 + Math.abs(Math.sin(t * 5)) * 2, 5);
      o.position.y = an.visible || nein.visible ? -0.19 : 0;
      o.rotation.x = alarm && a.ton === i ? Math.min(0.4, alarm) : 0;
    });
    voegel.forEach(({ o, fluegel }, i) => {
      const u = Math.max(0, ende - i * 0.019);
      o.position.set(
        (ende ? p.x : 112) + ((i % 8) - 3.5) * (2.2 + u),
        5.58 + u * (4 + (i % 6)),
        163 + Math.floor(i / 8) * 2 + u * 5,
      );
      fluegel.forEach((v, j) => (v.rotation.x = (j ? 1 : -1) * (u ? 0.25 + 0.96 * Math.sin(t * 20 + i) : 0.18)));
    });
  };
}
export function nachtBild(g: Group): Zeichnen {
  const f = new Form();
  for (let z = 57; z <= 158; z++) {
    const x = teppich(z);
    const versatz = teppich(z + 1) - x;
    f.box(wein, x + versatz * 0.5, 5.025, z + 0.5, 8.4 + Math.abs(versatz), 0.035, 1.03);
    for (const v of [-1, 1]) f.box(messing, x + v * 3.86, 5.048, z, 0.24, 0.018, 1.01);
  }
  const leute = schlaefer.map((s, i) => {
    const o = gastBild(i % 2 === 0),
      z = new Form();
    z.stab(weiss, [-0.5, 0, 0], [0.5, 0, 0], 0.085, true);
    z.stab(weiss, [0.5, 0, 0], [-0.5, -1, 0], 0.085, true);
    z.stab(weiss, [-0.5, -1, 0], [0.5, -1, 0], 0.085, true);
    const schnarch = z.bau();
    o.position.copy(s);
    g.add(o, schnarch);
    return { o, schnarch };
  });
  const posten = [0, 1].map(() => {
    const o = gastLaeufer(true),
      kegel = lichtkegel(3.48, 12, '#ffd27a');
    g.add(o.o, kegel);
    return { o, kegel };
  });
  const rand = kreis(rot, 1),
    flach = kreis(mint, 1);
  const ziel = becken(),
    paar = becken(),
    schuh = new Form();
  schuh.box(wein, 0, 0, 0, 1.6, 0.64, 0.78, 0.28);
  schuh.stab(leder, [0.5, -0.3, 0], [0.5, -0.91, 0], 0.13);
  const o = schuh.bau();
  g.add(f.bau(), rand, flach, ziel, paar, o);
  const uhr = takt();
  return (l, p, t, ende, alarm) => {
    const a = l.ruhe,
      dt = uhr(t);
    for (const k of [rand, flach]) {
      k.visible = (k === rand) === l.laut > 0.41;
      k.position.set(p.x, p.y + 0.13, p.z);
      k.scale.setScalar(14 * l.laut);
    }
    leute.forEach(({ o, schnarch }, i) => {
      const wach = a.wach.includes(i) || !!ende || !!alarm;
      o.rotation.set(
        0,
        Math.atan2(p.z - o.position.z, o.position.x - p.x),
        wach ? 0 : a.husten ? 0.3 + 0.24 * Math.sin(t * 20) : 0.34 + 0.06 * Math.sin(t * 3 + i),
        'YXZ',
      );
      o.position.y = 5 + (wach ? Math.abs(Math.sin(t * 6 + i)) : 0);
      schnarch.visible = !wach && !a.husten;
      schnarch.position.copy(o.position);
      schnarch.position.y += 4 + Math.sin(t * 3 + i) * 0.37;
    });
    posten.forEach(({ o, kegel }, i) => {
      const w = wache(i, t);
      o.zu({ x: w.x, y: 5, z: w.z }, dt, { blick: { x: w.x + w.dx, y: 5, z: w.z + w.dz } });
      kegel.position.set(w.x, 6.63, w.z);
      kegel.lookAt(w.x + w.dx, 6.55, w.z + w.dz);
      kegel.visible = !a.husten;
    });
    const phase = (t - a.einsatz) % (4 * T.OP_TAKT);
    const d = ende
      ? 0.15
      : 1.84 - 1.42 * Math.pow(Math.max(0, Math.cos(((phase - 2 * T.OP_TAKT) * Math.PI) / (2 * T.OP_TAKT))), 6);
    for (const [i, v] of [ziel, paar].entries()) {
      v.position.copy(beckenOrt);
      v.position.x += i ? -d : d;
      v.rotation.y = i ? 0 : Math.PI;
      v.rotation.z = ende * Math.sin(16 * t);
      v.scale.setScalar(ende ? 1.6 : 1);
    }
    o.visible = !!alarm;
    o.position.set(p.x + 5 - alarm * 10, p.y + 2 + Math.sin(alarm * 7) * 2, p.z);
    o.rotation.z = alarm * 12;
  };
}
