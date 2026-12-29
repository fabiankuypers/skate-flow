import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  TorusGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import type { Vec3 } from '../../../core/types';
import { Form, gelb, leder, mint, rot, weiss } from '../modelle';
import { ente, gastBild, leuchter, messing, wein } from './figuren';
import { brunnen, buffet, folger } from './enten';
import { haken, kron, loge, winden } from './pendel';
import type { Stand } from './regel';

export type Zeichnen = (l: Stand, p: Vec3, t: number, ende: number, alarm: number) => void;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
export function kreis(farbe: string, r: number) {
  const m = new Mesh(
    new RingGeometry(r * 0.87, r, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  return m;
}
// Ein Netz je Farbe für den ganzen Schauer. Der Ursprung bleibt am Treffer,
// auch wenn der Fahrer schon die nächste Kurve nimmt.
export function schauer(g: Group, farben: string[]) {
  const teile = farben.map((farbe, j) => {
    const f = new Form();
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + j * 0.7,
        r = 1.5 + (i % 5) * 0.8;
      f.teil(
        new BoxGeometry(0.1, 0.4, 0.065).rotateX(i).rotateZ(j + i),
        farbe,
        r * Math.sin(a),
        1 + (i % 6) * 0.56,
        r * Math.cos(a),
        true,
      );
    }
    const o = f.bau();
    g.add(o);
    return o;
  });
  const ort = new Vector3();
  let zuletzt = -100;
  return (l: Pick<Stand,"zeit"|"treffer">, p: Vec3, t: number, ende: number, alarm: number) => {
    const marke = ende ? l.zeit : l.treffer;
    if (marke !== zuletzt) {
      zuletzt = marke;
      ort.copy(p);
    }
    const u = t - marke;
    teile.forEach((o, j) => {
      o.visible = !alarm && u >= 0 && u < 1;
      if (!o.visible) return;
      const r = (ende ? 2 : 1) * u;
      o.position.copy(ort);
      o.position.y += 1 + u * (8 + j - 14 * u);
      o.scale.set(r, Math.sin(Math.PI * u), r);
      o.rotation.y = u * (j % 2 ? 1.5 : -1.5);
    });
  };
}
export function entenBild(g: Group): Zeichnen {
  const funken = schauer(g, [gelb, '#37d5ec', weiss]);
  const mama = ente(true);
  mama.scale.setScalar(2.5);
  mama.position.set(112, 1.58, 240);
  g.add(mama);
  const kinder = Array.from({ length: 7 }, () => {
    const o = ente(),
      rand = kreis('#ffad04', 2.4);
    g.add(o, rand);
    return { o, rand };
  });
  const leute = Array.from({ length: 6 }, (_, i) => {
    const o = gastBild(i % 2 === 0);
    g.add(o);
    return o;
  });
  const f = new Form();
  f.box(wein, 0, 1.67, 0, 4.5, 0.34, 11, 0.16);
  f.box(weiss, 0, 1.86, 0, 4.65, 0.11, 11.16, 0.05);
  for (const d of [-1, 1]) {
    for (const v of [-1, 1]) f.stab(messing, [1.9 * d, 0, v * 5], [1.9 * d, 1.7, v * 5], 0.17);
    f.stab(mint, [2.23 * d, 1.57, -4.7], [2.23 * d, 1.57, 4.7], 0.07, true);
    for (let i = -2; i <= 2; i++) {
      f.kugel(messing, d, 1.97, i * 2, 0.76, 0.11, 0.76);
      f.teil(new CylinderGeometry(0.19, 0.62, 0.56, 22), weiss, d, 2.27, i * 2);
      f.kugel(gelb, d, 2.63, i * 2, 0.12);
    }
  }
  const tisch = f.bau();
  tisch.position.set(buffet.x, 5, buffet.z);
  g.add(tisch);
  const ziel = kreis(mint, 5.23);
  ziel.position.set(brunnen.x, 0.7, brunnen.z);
  g.add(ziel);
  const tropfen = new Form();
  for (let i = 0; i < 48; i++) {
    const a = 2.4 * i,
      r = 1.5 + (i % 7) * 0.67;
    tropfen.kugel(i % 3 ? '#3ae4ff' : weiss, Math.sin(a) * r, 2 + (i % 8), Math.cos(a) * r, 0.14, 0.4, 0.14, true);
  }
  const fontaene = tropfen.bau();
  g.add(fontaene);
  return (l, p, t, ende, alarm) => {
    funken(l, p, t, ende, alarm);
    const b = l.brut;
    mama.rotation.y = -Math.atan2(p.z - 240, p.x - 112);
    mama.rotation.z = ende ? Math.sin(ende * 9) * 0.32 : 0.06 * Math.sin(t * 4);
    ziel.visible = l.n >= 7;
    ziel.scale.setScalar(1 + 0.04 * Math.sin(t * 6));
    fontaene.visible = !!ende;
    fontaene.position.set(112, 0.7, 240);
    fontaene.scale.set(0.4 + ende, Math.max(0.01, Math.sin(ende * 2.08)), 0.4 + ende);
    kinder.forEach(({ o, rand }, i) => {
      const j = b.reihe.indexOf(i),
        frei = j < 0;
      const a = frei ? b.frei[i] : folger(b, j);
      const vor = frei ? p : j === 0 ? p : folger(b, j - 1);
      const u = clamp(ende * 1.56 - 0.17 * j);
      o.position.copy(a);
      o.rotation.set(0.16 * Math.sin(t * 11 + i), -Math.atan2(vor.z - a.z, vor.x - a.x), 0, 'YXZ');
      o.scale.setScalar(frei ? 1.88 : 1.13);
      if (ende) o.position.lerp(new Vector3(112 + Math.cos(j) * 3, 0.72, 240 + Math.sin(j) * 3), u);
      if (alarm) {
        o.position.lerp(new Vector3(p.x + Math.cos(i) * 1.3, p.y, p.z + Math.sin(i) * 1.3), clamp(alarm * 2.3));
        o.rotation.z = alarm * 11;
      }
      o.position.y += Math.sin(u * Math.PI) * 4 + Math.abs(Math.sin(t * (frei ? 4 : 9) + i)) * (frei ? 0.94 : 0.17);
      rand.position.set(a.x, a.y + 0.06, a.z);
      rand.rotation.x = a.z > 160 && a.z < 210 ? Math.atan(0.1) : 0;
      rand.visible = frei && !alarm;
      rand.scale.setScalar(1 + 0.12 * Math.sin(t * 4 + i));
    });
    leute.forEach((o, i) => {
      const a = b.gaeste[i];
      o.visible = !!a;
      if (a) {
        o.position.copy(a);
        o.rotation.y = Math.cos(t * 0.68 + i) > 0 ? Math.PI : 0;
        o.rotation.x = 0.1 * Math.sin(t * 7);
      }
    });
  };
}
function rad(i: number) {
  const f = new Form(),
    farbe = [gelb, '#ff709a', mint, '#77caff'][i];
  for (const z of [-0.32, 0.32]) {
    f.teil(new TorusGeometry(1.48, 0.16, 8, 36), farbe, 0, 0, z, true);
    for (let j = 0; j < 8; j++) {
      const a = (Math.PI * j) / 4;
      f.stab(messing, [0, 0, z], [1.47 * Math.cos(a), 1.47 * Math.sin(a), z], 0.09);
      f.kugel(weiss, 1.49 * Math.cos(a), 1.49 * Math.sin(a), z, 0.115);
    }
  }
  f.stab(wein, [0, 0, -0.51], [0, 0, 0.51], 0.51);
  f.stab(leder, [0, 1.45, -0.58], [0, 1.45, 0.58], 0.16);
  f.stab(farbe, [0, 1.45, 0.5], [0, 1.45, 1.14], 0.22, true);
  return f.bau();
}
export function lichtBild(g: Group): Zeichnen {
  const funken = schauer(g, [gelb, wein, mint]);
  const lampe = leuchter(),
    f = new Form();
  f.teil(new CylinderGeometry(3.43, 3.38, 0.13, 48), wein, 0, -0.077, 0);
  for (const r of [2.77, 3.23]) f.teil(new TorusGeometry(r, 0.052, 6, 40).rotateX(Math.PI / 2), gelb, 0, 0.03, 0, true);
  lampe.add(f.bau());
  g.add(lampe);
  const faden = new Form();
  faden.stab(messing, [0, 0, 0], [0, 0, 1], 0.066);
  const seil = faden.bau(),
    auf = new Vector3();
  // Die mittlere Kette liegt hinter dem Fahrer.
  const anschlag = new Vector3();
  g.add(seil);
  const raeder = winden.map((w, i) => {
    const o = rad(i),
      s = seil.clone();
    o.position.copy(w);
    g.add(o, s);
    return { o, s };
  });
  const mast = new Form();
  mast.stab(messing, [0, 0, 0], [0, 7, 0], 0.13);
  mast.kugel(gelb, 0, 7, 0, 0.27);
  const fahne = new Form();
  for (let j = 0; j < 12; j++) {
    const z = 0.42 * j + 0.19,
      h = Math.sin(j * 0.52) * 0.3;
    fahne.box(gelb, z, h, 0, 0.45, 3, 0.12, 0, true);
    if (j % 3 === 1) fahne.kugel('#ce6427', z, h + 0.75 * Math.cos(j * 2), 0, 0.19, 0.19, 0.09);
  }
  const stange = mast.bau(),
    tuch = fahne.bau();
  stange.position.copy(loge);
  stange.add(tuch);
  g.add(stange);
  // Markiere an der Schiene den tatsächlichen Bereich zum Einrasten.
  const metall = new Form();
  for (const z of [-1, 1]) metall.stab(mint, [66, 5.55, 81 + z * 0.088], [102, 5.55, 81 + z * 0.088], 0.045, true);
  const gleis = metall.bau();
  g.add(gleis);
  const schub = new Form();
  for (const v of [-1, 1]) schub.stab(mint, [-1, v * 0.82, 0], [0.58, 0, 0], 0.19, true);
  const einsatz = schub.bau(),
    rand = kreis(mint, 3.75),
    rotlicht = kreis(rot, 3.65);
  g.add(einsatz, rand, rotlicht);
  const ziel = new Vector3();
  return (l, p, t, ende, alarm) => {
    funken(l, p, t, ende, alarm);
    const a = l.pendel;
    gleis.visible = !a.offen.includes(2);
    lampe.position.copy(kron(l));
    if (alarm) lampe.position.lerp(ziel.set(126, 4, 70), clamp(alarm * 1.7));
    lampe.rotation.z =
      l.n < 4 ? l.n * (0.074 + 0.028 * Math.sin(2 * t)) : l.n === 4 ? 0.22 * clamp(1 - (l.zeit - a.ein) * 0.72) : 0;
    lampe.rotation.y = t * 0.27;
    anschlag.copy(lampe.position);
    anschlag.z -= 1.7;
    seil.position.copy(haken);
    seil.lookAt(anschlag);
    seil.scale.z = seil.position.distanceTo(anschlag);
    raeder.forEach(({ o, s }, i) => {
      const j = a.offen.indexOf(i);
      const u = j < 0 ? 0 : j === a.offen.length - 1 ? clamp((t - l.treffer) * 2) : 1;
      o.visible = u < 1;
      s.visible = u < 1;
      if (!o.visible) return;
      o.position.y = winden[i].y + u * 5 + 0.21 * Math.sin(t * 3 + i);
      o.rotation.set(
        0,
        i === 1 ? Math.PI / 2 : Math.atan2(p.x - o.position.x, p.z - o.position.z),
        t * (1 + i * 0.1) + u * 9,
        'YXZ',
      );
      s.position.copy(o.position);
      auf.copy(lampe.position);
      auf.y += 0.04;
      s.lookAt(auf);
      s.scale.z = s.position.distanceTo(auf) * (1 - u);
    });
    tuch.position.y = ende ? 4.95 : 4.7 + 0.22 * Math.sin(t * 3);
    tuch.rotation.y = 0.27 * Math.sin(t * 4);
    tuch.scale.setScalar(ende ? 1.42 : 1);
    rand.visible = l.n === 4 || (l.n === 5 && Math.abs(a.winkel) < 0.19);
    rotlicht.visible = l.n === 5 && t - a.fehler < 0.46;
    rand.position.copy(lampe.position);
    rand.position.y += 0.08;
    rotlicht.position.copy(rand.position);
    einsatz.visible = l.n === 5;
    einsatz.position.set(lampe.position.x + Math.sign(a.omega) * 4.8, lampe.position.y + 2.7, lampe.position.z);
    einsatz.rotation.z = a.winkel > 1.13 ? Math.PI * 0.5 : a.omega > 0 ? 0 : Math.PI;
    einsatz.scale.setScalar(rand.visible ? 1.72 : 1.04);
  };
}
export function saalKamera(cam: PerspectiveCamera, l: Stand, p: Vec3, fertig: boolean, alarm: boolean) {
  cam.up.set(0, 1, 0);
  const enten = l.rolle === 'enten',
    d = l.blick;
  if (enten && fertig) {
    cam.position.set(99, 8.6, 249);
    cam.lookAt(112, 2.1, 240);
  } else if (!enten && l.n >= 5) {
    const x = 148 + (p.x - 148) * 0.67;
    if (fertig) {
      cam.position.set(162, 23, 118);
      cam.lookAt(172, 22, 111);
    } else {
      cam.position.set(x, 16, 132);
      cam.lookAt(x, 13, 111);
    }
  } else {
    const ab = alarm ? 6 : enten ? 10 + Math.min(6, l.n) : 10;
    const h = alarm ? 4 : enten ? 10 + Math.min(6, l.n) : 5.6;
    const unterRang = !enten && (p.x < 60 || p.x > 164) && p.z < 129 && p.z > 54;
    const x = p.x - ab * d.x;
    const y = unterRang ? Math.min(9.26, p.y + 3.36) : p.y + h;
    cam.position.set(unterRang && p.x >= 37 && p.x < 60 ? Math.max(37.5, x) : x, y, p.z - ab * d.z);
    cam.lookAt(p.x + d.x * (enten ? 1 : 6), p.y + 1.04, p.z + d.z * (enten ? 1 : 6));
  }
  cam.updateMatrixWorld();
}
