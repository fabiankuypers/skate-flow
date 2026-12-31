import { CylinderGeometry, Group, Mesh, TorusGeometry, type PerspectiveCamera } from 'three';
import { DEFAULT_BOARD, type SimSnapshot, type Vec3 } from '../../../core/types';
import { restSnapshot } from '../../../core/mock';
import { basisQuat, UP } from '../../../sim/physics/vec';
import { createSkaterView } from '../../../render/skater/skaterView';
import { Form, weiss, leder, gelb, haut, mint, muetze } from '../modelle';
import { GAST, Gaenger } from '../gaenger';
import { Fahrkunst, STILE, type Fahrt } from '../mitfahrer';
export const wein = '#a21846',
  messing = '#dd9136';
export function ente(mutter = false) {
  const f = new Form(),
    c = mutter ? weiss : '#ffcf1a';
  f.kugel(c, 0, 0.54, 0, 0.67, 0.47, 0.45);
  f.kugel(c, 0.35, 1, 0, 0.46, 0.47, 0.46);
  f.kugel('#ff6e0a', 0.78, 0.93, 0, 0.34, 0.105, 0.28);
  f.kugel('#d74e00', 0.78, 0.903, 0, 0.36, 0.025, 0.27);
  f.kugel(c, -0.52, 0.68, 0, 0.32, 0.21, 0.23);
  for (const d of [-1, 1]) {
    f.kugel(mutter ? wein : '#f89b11', -0.12, 0.6, 0.4 * d, 0.37, 0.24, 0.14);
    f.kugel(leder, 0.61, 1.14, 0.33 * d, 0.083);
    f.kugel(weiss, 0.66, 1.17, 0.366 * d, 0.029);
    f.kugel('#ff6800', 0.13, 0.098, 0.24 * d, 0.24, 0.094, 0.17);
  }
  if (mutter) {
    f.stab(wein, [0.33, 1.39, 0], [0.33, 1.66, 0], 0.32);
    f.kugel(leder, 0.58, 1.42, 0, 0.39, 0.04, 0.32);
    f.kugel(gelb, 0.64, 1.54, 0, 0.08);
  }
  return f.bau();
}
/** Derselbe Gast mit Gelenken. */
export const gastLaeufer = (hut: boolean, ph?: number) => new Gaenger(gastBild(hut, false), GAST(wein), undefined, ph);
export function gastBild(hut: boolean, starr = true) {
  const f = new Form();
  f.kugel(hut ? wein : leder, 0, 1.2, 0, 0.39, 0.6, 0.46);
  f.kugel(haut, 0, 1.99, 0, 0.345, 0.39, 0.36);
  f.kugel(leder, 0.09, 2.18, 0, 0.34, 0.29, 0.39);
  f.kugel(haut, -0.35, 1.95, 0, 0.069);
  for (const d of [-1, 1]) {
    f.stab(leder, [-0.32, 2.03, d * 0.075], [-0.28, 2.02, d * 0.23], 0.024);
    if (!starr) continue;
    f.stab(leder, [0, 0.86, d * 0.23], [0.08, 0.14, d * 0.31], 0.16);
    f.kugel(leder, 0, 0.1, d * 0.31, 0.26, 0.12, 0.17);
    f.stab(wein, [0, 1.45, d * 0.38], [-0.33, 1.01, d * 0.55], 0.13);
    f.kugel(haut, -0.34, 1, d * 0.55, 0.16);
  }
  if (hut) {
    f.kugel(wein, 0, 2.29, 0, 0.81, 0.083, 0.9);
    f.stab(wein, [0, 2.27, 0], [0, 2.63, 0], 0.42);
    f.stab(gelb, [0, 2.35, 0], [0, 2.45, 0], 0.43);
    f.kugel(weiss, 0, 2.68, 0.46, 0.13, 0.43, 0.14);
  } else {
    f.stab(messing, [-0.32, 1, 0], [-0.32, 1.25, 0], 0.62);
    f.kugel(weiss, -0.32, 1.25, 0, 0.51, 0.33, 0.51);
  }
  return f.bau();
}
export function leuchter() {
  const f = new Form();
  for (let j = 0; j < 3; j++) {
    const y = -0.2 - j * 0.76,
      r = 3.45 - j * 0.94;
    f.teil(new TorusGeometry(r, 0.114, 8, 42).rotateX(Math.PI / 2), messing, 0, y, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      f.stab(gelb, [x, y, z], [0, y + 0.06, 0], 0.041);
      f.stab(weiss, [x, y, z], [x, y + 0.46, z], 0.085);
      f.kugel('#ffe498', x, y + 0.59, z, 0.129, 0.25, 0.129, true);
      f.teil(new CylinderGeometry(0.145, 0.013, 0.78, 5), i % 2 ? weiss : '#85fff2', x, y - 0.45, z, true);
    }
  }
  f.stab(messing, [0, -2.5, 0], [0, -0.16, 0], 0.21);
  f.kugel(weiss, 0, -2.6, 0, 0.38, 0.72, 0.38, true);
  return f.bau();
}
export function torte() {
  return Array.from({ length: 6 }, (_, i) => {
    const f = new Form(),
      r = 1.05 - 0.115 * i;
    f.stab(i % 2 ? '#ff8b93' : '#ffc885', [0, 0, 0], [0, 0.46, 0], r);
    f.stab(weiss, [0, 0.38, 0], [0, 0.5, 0], r + 0.025);
    for (let j = 0; j < 14; j++) {
      const a = (j * Math.PI) / 7,
        x = r * Math.sin(a),
        z = r * Math.cos(a);
      f.kugel(weiss, x, 0.38, z, 0.074, 0.11 + (j % 2) * 0.09, 0.074);
      if (!(j % 2)) f.kugel(wein, x * 0.86, 0.52, z * 0.86, 0.1);
    }
    return f.bau();
  });
}
export function akteur(rolle: 'cass' | 'maestro' | 'sub' | 'ferro') {
  const m = rolle === 'maestro',
    c = rolle === 'cass',
    z = rolle === 'ferro',
    f = new Form(),
    g = new Form(),
    basis = restSnapshot('oper');
  const fahrer = createSkaterView({ ...DEFAULT_BOARD, deckGraphic: z ? 3 : c ? 4 : 2 }, false, z ? '#ffb300' : m ? wein : c ? '#fff5df' : '#0c9485');
  if (m) {
    for (const d of [-1, 1]) {
      for (let j = 0; j < 4; j++) f.kugel(weiss, 0.128 * d, 0.13 + j * 0.044, 0.045 - j * 0.032, 0.083, 0.066, 0.094);
      f.stab(leder, [d * 0.016, 0.116, 0.137], [d * 0.091, 0.137, 0.122], 0.012);
    }
    f.kugel(weiss, 0, 0.238, -0.04, 0.151, 0.093, 0.135);
    g.stab(messing, [0, -0.08, 0], [0, 0.11, 0], 0.032);
    g.stab(weiss, [0, 0.11, 0], [0, 0.99, 0], 0.022, true);
    g.kugel(mint, 0, 1, 0, 0.052, 0.052, 0.052, true);
  } else if (c) {
    f.kugel(leder, 0, 0.215, -0.04, 0.154, 0.104, 0.158);
    f.box(leder, 0, 0.098, 0.128, 0.296, 0.065, 0.044, 0.019);
    f.box(messing, 0, 0.137, 0.15, 0.3, 0.012, 0.012);
  }
  const hut = f.bau(),
    stock = g.bau();
  if (z) hut.add(muetze(0));
  fahrer.loeser.knochen.head.add(hut);
  fahrer.loeser.knochen.hand_r.add(stock);
  const kunst = new Fahrkunst(STILE[rolle]);
  function zeig(bild: SimSnapshot, dt: number, schlag: number) {
    fahrer.group.visible = fahrer.fertig;
    fahrer.update(bild, dt);
    stock.rotation.set(0.45 + schlag * 0.64, 0, 1.14 + schlag * 0.69);
  }
  return {
    group: fahrer.group,
    rahmen: fahrer.rahmen,
    /** Fährt wirklich: schiebt an, springt, macht Tricks (mitfahrer.ts). */
    fahre(f: Fahrt, dt: number, schlag = 0) {
      zeig(kunst.schritt(f, dt), dt, schlag);
    },
    /** Steht oder dirigiert an seinem Platz. flug 0 bis 1: Flip auf der Stelle. */
    update(pos: Vec3, dir: Vec3, t: number, dt: number, schlag = 0, flug = 0, flip: 'kickflip' | 'heelflip' = 'kickflip') {
      const luft = flug > 0 && flug < 1,
        dreht = Math.min(1, Math.max(0, (flug - 0.12) / 0.66));
      zeig(
        {
          ...basis,
          tick: Math.floor(t * 120),
          simTime: t,
          skater: {
            ...basis.skater,
            pos,
            forward: dir,
            rot: basisQuat(dir, UP),
            contactPoint: luft ? null : pos,
            ...(luft ? { state: 'Air' as const, pose: dreht > 0 && dreht < 1 ? ('flip' as const) : ('air' as const), poseVariant: flip, posePhase: dreht, flipId: flip, flipPhase: dreht } : {}),
          },
        },
        dt,
        schlag,
      );
      if (m && schlag > 2)
        for (const d of ['l', 'r'] as const) {
          fahrer.loeser.knochen[d === 'l' ? 'upperarm_l' : 'upperarm_r'].rotation.z += (d === 'l' ? -1 : 1) * 1.22;
          fahrer.loeser.knochen[d === 'l' ? 'lowerarm_l' : 'lowerarm_r'].rotation.x -= 1.4;
        }
    },
    dispose() {
      fahrer.group.removeFromParent();
      hut.removeFromParent();
      stock.removeFromParent();
      aufraeumen(hut);
      aufraeumen(stock);
      fahrer.dispose();
    },
  };
}
export function aufraeumen(g: Group) {
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  g.clear();
}
export function tafelOper(id: string, cam: PerspectiveCamera) {
  const group = new Group(),
    anfang = id === 'K6_S01',
    ende = id === 'K6_S03',
    x = anfang ? 103 : 112,
    y = anfang ? 5.08 : 0,
    z = anfang ? 44 : 221;
  const a = akteur(ende ? 'cass' : 'maestro'),
    b = akteur('sub');
  group.add(a.group, b.group);
  const haelften = [-1, 1].map((d) => {
    const f = new Form();
    f.box('#dfab65', d * 0.55, 0, 0, 1.11, 0.12, 0.6, 0.053);
    f.box(leder, d * 0.55, 0.07, 0, 1.08, 0.04, 0.57);
    f.stab(leder, [d * 0.76, -0.105, -0.31], [d * 0.76, -0.105, 0.31], 0.05);
    for (const v of [-1, 1]) f.stab(weiss, [d * 0.76, -0.13, v * 0.22], [d * 0.76, -0.13, v * 0.33], 0.112);
    for (const [i, c] of ['#14c5bc', '#ff3187', '#ff6a13', gelb, wein].entries())
      if (Math.sign(i - 2.5) === d) f.box(c, (i - 2.5) * 0.24, 0.099, 0, 0.19, 0.016, 0.56);
    const h = f.bau();
    group.add(h);
    return h;
  });
  if (ende) {
    const f = new Form();
    for (let i = -12; i <= 12; i++) f.box(leder, i * 0.51, 2.1, -2, 0.116, 4.2, 0.19);
    for (const h of [0.4, 2.2, 4]) f.box(messing, 0, h, -2, 13, 0.16, 0.28);
    f.teil(new TorusGeometry(0.51, 0.095, 9, 24), gelb, 0, 2.59, -1.69);
    f.box(wein, 0, 2, -1.58, 1.37, 1.1, 0.33, 0.12);
    f.kugel(gelb, 0, 2, -1.41, 0.148, 0.23, 0.02);
    const o = f.bau();
    o.position.set(x, y, z);
    group.add(o);
  }
  let t = 0;
  function update(dt: number) {
    t += dt;
    a.update({ x: x - 1.3, y, z }, { x: 1, y: 0, z: 0 }, t, dt, Math.sin(t * 5));
    b.update({ x: x + 1.25, y, z }, { x: anfang ? -1 : 1, y: 0, z: 0 }, t, dt);
    haelften.forEach((h, i) => {
      h.visible = !anfang;
      const d = i ? 1 : -1;
      h.position.set(x + (ende ? d * 0.36 : 0), y + 0.51, z + 1.23);
      h.rotation.set(0.98, 0, ende ? d * 0.29 : 0);
    });
    cam.position.set(x + Math.sin(t * 0.38) * 0.7, y + 1.74, z + 5.25);
    cam.lookAt(x, y + 0.66, z);
    cam.fov = 39;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  update(0);
  return {
    group,
    update,
    dispose() {
      a.dispose();
      b.dispose();
      aufraeumen(group);
      group.removeFromParent();
    },
  };
}
