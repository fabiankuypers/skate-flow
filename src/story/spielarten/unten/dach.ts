import {
  AmbientLight,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  TorusGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import { Form, gelb, leder, mint, rot, weiss } from '../modelle';
import { akteur, aufraeumen, gastLaeufer } from '../oper/figuren';
import { takt } from '../gaenger';
import { kreis } from '../oper/saalbild';
import { antennen, sender, posten } from './funk';
import { tuer } from './markt';
import type { Bild } from './bild';

function radio() {
  const f = new Form();
  f.box('#2d2448', 0, 0, 0, 4.78, 2.9, 1.58, 0.26);
  for (const d of [-1, 1]) {
    f.teil(new TorusGeometry(0.82, 0.08, 6, 26), mint, 1.26 * d, -0.22, 0.81, true);
    f.kugel(leder, 1.26 * d, -0.22, 0.79, 0.69, 0.69, 0.19);
    f.kugel(gelb, 1.26 * d, -0.22, 0.92, 0.28, 0.28, 0.18, true);
    f.stab(weiss, [d, 1.41, 0], [d * 2.35, 3.8, 0], 0.06);
    f.kugel(rot, d * 2.35, 3.8, 0, 0.115);
  }
  for (let i = 0; i < 20; i++) f.box(i % 3 ? weiss : rot, -1.9 + i * 0.2, 1.03, 0.82, 0.08, 0.28, 0.1, 0, true);
  return f.bau();
}
function mast() {
  const f = new Form();
  for (const d of [-1, 1]) {
    f.stab('#acc7e0', [d, 0, 0], [0, 6, 0], 0.12);
    for (let i = 0; i < 5; i++) f.stab(weiss, [d * (1 - i * 0.16), i, 0], [-d * (0.84 - i * 0.16), i + 1, 0], 0.065);
  }
  f.stab(leder, [0, 0, 0], [0, 7, 0], 0.16);
  f.kugel(gelb, 0, 6.51, 0, 0.47, 0.47, 0.47, true);
  for (const d of [-1, 1])
    for (const r of [1.32, 2.16, 3])
      f.teil(new TorusGeometry(r, 0.114, 8, 24, 1.24).rotateZ(d < 0 ? 2.52 : -0.62), mint, 0, 6.5, 0, true);
  return f.bau();
}
export function tape(g: Group, x: number, y: number, z: number, angle = 0) {
  const f = new Form();
  for (const d of [-1, 1]) {
    f.stab(leder, [d * 6, 0, 0], [d * 6, 2.28, 0], 0.15);
    f.stab(gelb, [d * 6, 2.21, 0], [d * 6, 2.34, 0], 0.17, true);
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 20; j++) {
      const u = j * 0.6 - 5.7;
      f.teil(
        new BoxGeometry(0.65, 0.41, 0.068).rotateZ(i ? 0.09 : -0.09),
        j % 2 ? weiss : '#ba1448',
        u,
        1.38 + u * (i ? 0.09 : -0.09),
        0,
      );
    }
  f.box(leder, 0, 1.38, 0, 2.16, 1.9, 0.13);
  for (let i = 0; i < 3; i++) f.box(gelb, i * 0.48 - 0.48, 1.38, 0, 0.34, i === 1 ? 1.18 : 0.82, 0.19, 0, true);
  const o = f.bau();
  o.position.set(x, y, z);
  o.rotation.y = angle;
  g.add(o);
}
export function dach(g: Group): Bild {
  const r = radio(),
    kabel = new Form(),
    lichter = new Form();
  kabel.stab(gelb, [113, 6.53, 80], [114, 8, 49], 0.094, true);
  kabel.stab(gelb, [114, 8, 49], [114, 6.53, 20], 0.094, true);
  for (let i = 0; i < 35; i++)
    for (const j of [0, 1, 2]) lichter.box(j % 2 ? gelb : weiss, 144.91, 7 + j * 2.1, 29 + 1.21 * i, 0.11, 1.21, 0.86, 0, true);
  for (let i = 0; i < 32; i++) {
    const x = 113 + i,
      y = 11.6 + 0.94 * Math.cos(i * 0.5);
    lichter.stab(leder, [x, y, 89], [x + 1, 11.6 + 0.94 * Math.cos((i + 1) * 0.5), 89], 0.04);
    lichter.kugel(i % 2 ? gelb : mint, x, y - 0.16, 89, 0.16, 0.29, 0.16, true);
  }
  const licht = lichter.bau();
  g.add(kabel.bau(), r, licht);
  const senderMasten = antennen.map((p) => {
    const o = mast(),
      kreisA = kreis(mint, 6.8),
      an = kreis(gelb, 3.5);
    o.position.copy(p);
    kreisA.position.set(p.x, 6.06, p.z);
    an.position.copy(kreisA.position);
    g.add(o, kreisA, an);
    return { o, kreisA, an };
  });
  const waechter = [0, 1].map(() => {
    const o = gastLaeufer(false),
      k = kreis(rot, 2.1);
    o.o.add(k);
    k.position.y = 0.044;
    g.add(o.o);
    return o;
  });
  const draht = new Mesh(
    new PlaneGeometry(1, 1, 1, 1024),
    new MeshBasicMaterial({ color: 0x5cffff, side: 2, toneMapped: false }),
  );
  draht.frustumCulled = false;
  g.add(draht);
  const knoten = new Form();
  for (let i = 0; i < 5; i++)
    knoten.teil(new TorusGeometry(1.02, 0.051, 6, 24).rotateX(i * 0.58).rotateY(i * 0.72), i % 2 ? mint : gelb, 0, 0, 0, true);
  const knaeuel = knoten.bau(),
    uhr = takt();
  g.add(knaeuel);
  return (l, p, t, ende, alarm) => {
    const a = l.funk;
    knaeuel.visible = !!alarm;
    knaeuel.position.set(p.x, p.y + 1.32, p.z);
    knaeuel.rotation.y = t * 4;
    licht.visible = !!ende;
    r.visible = l.n >= 3;
    r.position.set(sender.x, 8 + 0.27 * Math.sin(t * 5), sender.z);
    if (ende) {
      r.position.set(136, 9.3, 87);
      r.rotation.y = -2.54;
    } else r.rotation.y = Math.atan2(p.x - sender.x, p.z - sender.z);
    r.scale.setScalar(1 + Math.min(0.33, ende));
    senderMasten.forEach(({ o, kreisA, an }, i) => {
      o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z);
      const aktiv = a.offen.includes(i);
      kreisA.visible = !aktiv;
      an.visible = aktiv || a.nah === i;
      an.scale.setScalar(aktiv ? 1.2 : 0.67 + Math.abs(a.kreis) * 0.36);
    });
    const dt = uhr(t);
    waechter.forEach((v, i) => {
      v.o.visible = i < l.n;
      v.zu(posten(i, t), dt);
    });
    const pos = draht.geometry.getAttribute('position'),
      n = Math.min(1024, a.linie.length);
    for (let i = 0; i <= n; i++) {
      const v = a.linie[a.linie.length - n + i] ?? p;
      const h = i < n ? v.y + 0.21 : p.y + 1;
      pos.setXYZ(2 * i, v.x - 0.082, h - 0.075, v.z);
      pos.setXYZ(2 * i + 1, v.x + 0.082, h + 0.075, v.z);
    }
    pos.needsUpdate = true;
    draht.geometry.setDrawRange(0, n * 6);
  };
}
export function tafelUnten(id: string, cam: PerspectiveCamera) {
  const g = new Group(),
    schluss = id === 'K7_S02',
    a = akteur('sub'),
    b = schluss ? akteur('maestro') : null;
  g.add(a.group, new AmbientLight(0xffddbe, 1.45));
  const pos = schluss ? new Vector3(43, 0, 87) : new Vector3(133, 6, 47);
  if (b) {
    g.add(b.group);
    const tor = tuer();
    tor.position.set(46, 0, 87);
    g.add(tor);
    const f = new Form();
    f.box('#ef9f3c', 0, 0, 0, 0.6, 0.11, 2.25, 0.05);
    for (const v of [-1, 1]) f.stab(leder, [-0.32, 0.12, v * 0.73], [0.32, 0.12, v * 0.73], 0.099);
    for (const v of [-1, 0, 1]) f.box(weiss, 0, 0, v * 0.145, 0.64, 0.142, 0.089);
    const brett = f.bau();
    brett.position.set(42.4, 0.42, 87);
    brett.rotation.z = 0.95;
    g.add(brett);
  } else {
    const deck = radio();
    deck.position.set(133, 6.79, 48.42);
    deck.scale.setScalar(0.54);
    deck.rotation.y = -Math.PI * 0.5;
    const o = mast();
    o.position.set(135, 6, 50);
    g.add(o, deck);
    tape(g, 138, 6, 46, Math.PI * 0.5);
  }
  let t = 0;
  function update(dt: number) {
    t += dt;
    a.update({ x: pos.x, y: pos.y, z: pos.z - 1.11 }, { x: 0, y: 0, z: 1 }, t, dt);
    b?.update({ x: pos.x, y: pos.y, z: pos.z + 1.11 }, { x: 0, y: 0, z: -1 }, t, dt);
    cam.position.set(pos.x - 5.5, pos.y + 2.03, pos.z + Math.sin(0.36 * t) * 0.95);
    cam.lookAt(pos.x, pos.y + 0.61, pos.z);
    cam.fov = 43;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  update(0);
  return {
    group: g,
    update,
    dispose() {
      a.dispose();
      b?.dispose();
      aufraeumen(g);
      g.removeFromParent();
    },
  };
}
