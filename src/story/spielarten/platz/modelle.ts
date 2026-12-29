import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry } from 'three';
import { Form, gelb, leder, mint, rot, weiss } from '../modelle';
export const cyan = '#08deff',
  rosa = '#ff3594',
  orange = '#ff7012',
  blau = '#153883';
export function kreis(f: Form, r: number, d: number, c: string, y = 0) {
  f.teil(new TorusGeometry(r, d, 8, 56).rotateX(-Math.PI / 2), c, 0, y, 0, true);
}
export function schein(r: number) {
  const f = new Form();
  kreis(f, r, 0.065, gelb);
  kreis(f, r - 0.13, 0.035, weiss);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    f.kugel(i % 3 ? weiss : gelb, r * Math.sin(a), 0.16, r * Math.cos(a), 0.065, i % 3 ? 0.1 : 0.27, 0.065, true);
  }
  return f.bau();
}
export function ring() {
  const f = new Form();
  for (let i = 0; i < 8; i++)
    f.teil(
      new TorusGeometry(1.13, 0.34, 12, 10, Math.PI / 4 + 0.01).rotateZ((i * Math.PI) / 4),
      i % 2 ? weiss : '#ff3b0a',
      0,
      0,
      0,
      true,
    );
  return f.bau();
}
export function fontaene() {
  const f = new Form();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      x = Math.cos(a),
      z = Math.sin(a);
    for (let j = 0; j < 5; j++) {
      const h = j * 0.55;
      f.kugel(j === 4 ? weiss : cyan, x * (0.5 + h * 0.48), h, z * (0.5 + h * 0.48), 0.09, 0.5 - j * 0.06, 0.09, true);
    }
  }
  return f.bau();
}
export function insel(i: number) {
  const f = new Form(),
    c = [rosa, mint, gelb, cyan][i % 4];
  f.stab(c, [0, -0.8, 0], [0, -0.09, 0], 4.35);
  f.teil(new TorusGeometry(4.24, 0.57, 10, 48).rotateX(Math.PI / 2), c, 0, -0.54, 0);
  kreis(f, 3.8, 0.07, weiss, -0.05);
  f.kugel(c, 0, 0.62, 4, 1.08, 1.21, 0.96);
  for (const d of [-1, 1]) {
    f.kugel(weiss, d * 0.5, 1.05, 3.26, 0.34);
    f.kugel(leder, d * 0.5, 1.07, 3, 0.18);
    f.kugel(weiss, d * 0.46, 1.16, 2.85, 0.055);
    f.kugel(c, d * 4.44, -0.38, 0, 1.17, 0.41, 1.88);
    if (i % 2) f.kugel(c, d * 0.8, 1.6, 4, 0.34, 0.52, 0.34);
  }
  f.kugel(i % 2 ? rosa : orange, 0, 0.62, 3, 0.66, 0.23, 0.5);
  return f.bau();
}
export function kamera() {
  const f = new Form();
  f.box(leder, 0, 0, 0, 1.42, 0.97, 0.56, 0.14);
  f.box(rosa, 0, 0, 0.24, 1.4, 0.85, 0.18, 0.09);
  f.box(leder, 0, 0.5, 0, 0.59, 0.22, 0.38, 0.07);
  f.box(weiss, 0.44, 0.28, 0.36, 0.25, 0.1, 0.06, 0.02, true);
  for (const [z, r, c] of [
    [0.33, 0.44, leder],
    [0.44, 0.38, weiss],
    [0.47, 0.32, blau],
    [0.49, 0.18, cyan],
  ] as const)
    f.stab(c, [0, 0, z], [0, 0, z + 0.1], r, c === cyan);
  return f.bau();
}
export function rahmen() {
  const f = new Form();
  for (const d of [-1, 1]) {
    f.box(rosa, 3 * d, 0, 0, 0.23, 4.35, 0.2, 0.08, true);
    f.box(rosa, 0, 2.11 * d, 0, 6.12, 0.19, 0.2, 0.08, true);
    for (const k of [-1, 1]) {
      f.box(weiss, 2.65 * d, k * 1.41, 0.2, 0.14, 0.77, 0.1, 0, true);
      f.box(weiss, 2.29 * d, k * 1.74, 0.2, 0.82, 0.14, 0.1, 0, true);
    }
  }
  const o = f.bau(),
    cam = kamera();
  cam.position.y = 2.2;
  o.add(cam);
  return o;
}
export function puppeBild(i: number) {
  const f = new Form(),
    c = [rosa, blau, '#b341ff', orange][i % 4],
    haut = '#ffe8d9';
  f.kugel(haut, 0, 1.46, 0, 0.22, 0.28, 0.2);
  f.stab(haut, [0, 1.1, 0], [0, 1.3, 0], 0.1);
  f.kugel(c, 0, 0.99, 0, 0.255, 0.33, 0.173);
  f.box(leder, 0, 1.53, 0.174, 0.37, 0.09, 0.07);
  f.box(gelb, 0, 0.77, 0, 0.39, 0.07, 0.29);
  for (const d of [-1, 1]) {
    f.stab(haut, [d * 0.115, 0.73, 0], [d * 0.14, 0.12, 0.05 * d], 0.087);
    f.kugel(leder, d * 0.14, 0.08, 0.08, 0.1, 0.09, 0.18);
    f.stab(c, [d * 0.21, 1.14, 0], [d * 0.35, 0.96, 0], 0.085);
    f.stab(haut, [d * 0.35, 0.96, 0], [d * 0.47, d > 0 ? 1.32 : 0.65, 0.15], 0.067);
  }
  if (i % 2) f.kugel(c, 0, 1.7, 0, 0.32, 0.09, 0.33);
  else f.teil(new CylinderGeometry(0.18, 0.36, 0.28, 12), c, 0, 0.69, 0);
  // Das weiße Kunststoffgesicht und die Kleidung bleiben im Schatten der Galerie erkennbar.
  const bild = f.bau();
  bild.traverse((obj) => {
    if (obj instanceof Mesh && obj.material instanceof MeshStandardMaterial) {
      obj.material.emissive.setHex(0x482536);
    }
  });
  return bild;
}
export function blitz() {
  const f = new Form();
  for (const [a, b, x, y] of [
    [0.6, 1.4, -0.54, 0],
    [-0.54, 0, 0.54, 0],
    [0.54, 0, -0.6, -1.4],
  ])
    f.stab(gelb, [a, b, 0], [x, y, 0], 0.21, true);
  return f.bau();
}
export function bolzen() {
  const f = new Form();
  f.teil(new CylinderGeometry(0.78, 0.78, 0.56, 6), gelb, 0, 1.06, 0, true);
  f.box(leder, 0, 1.345, 0, 1.2, 0.03, 0.17);
  f.stab(orange, [0, -1.4, 0], [0, 0.84, 0], 0.4, true);
  for (let i = 0; i < 9; i++)
    f.teil(new TorusGeometry(0.424, 0.082, 6, 16).rotateX(1.42), weiss, 0, 0.65 - i * 0.24, 0, true);
  return f.bau();
}
export function roboter() {
  const f = new Form(),
    blech = '#afc9df';
  f.box(orange, -0.2, 0.8, 0, 1.37, 0.77, 0.8, 0.25);
  f.box(blech, 0.58, 1.24, 0, 0.83, 0.85, 1.11, 0.22);
  f.box(leder, 0.985, 1.27, 0, 0.11, 0.52, 0.99, 0.05);
  f.box(leder, 1.11, 1, 0, 0.44, 0.29, 0.49, 0.09);
  f.box(rosa, 1.28, 0.88, 0, 0.28, 0.12, 0.23, 0.05);
  for (const d of [-1, 1]) {
    f.box(mint, 1.05, 1.31, d * 0.224, 0.04, 0.22, 0.12, 0.02, true);
    f.stab(leder, [0.5, 1.35, d * 0.52], [0.08, 1.77, d * 0.69], 0.143);
    f.kugel(orange, 0.08, 1.77, d * 0.69, 0.144);
    for (const x of [-0.64, 0.35]) {
      f.stab(blech, [x, 0.79, d * 0.4], [x, 0.25, d * 0.48], 0.12);
      f.stab(leder, [x, 0.24, d * 0.35], [x, 0.24, d * 0.56], 0.26);
      f.kugel(cyan, x, 0.24, d * 0.56, 0.13, 0.13, 0.04, true);
    }
  }
  const o = f.bau(),
    t = new Form();
  t.stab(leder, [0, 0, 0], [-0.66, 0.47, 0], 0.055);
  t.kugel(mint, -0.66, 0.47, 0, 0.13, 0.13, 0.13, true);
  const schwanz = t.bau();
  schwanz.position.set(-0.83, 1, 0);
  o.add(schwanz);
  return { o, schwanz };
}
export function auto(c: string) {
  const f = new Form();
  f.box(c, 0, 0.89, 0, 2.28, 1.1, 4.7, 0.32);
  f.box('#1d2c54', 0, 1.49, 0, 2.03, 0.82, 2.7, 0.27);
  f.box(c, 0, 1.9, 0, 2.02, 0.16, 2.38, 0.08);
  for (const d of [-1, 1]) {
    f.box(weiss, 0.77 * d, 0.95, 2.33, 0.36, 0.28, 0.13, 0.06, true);
    for (const z of [-1.4, 1.4]) {
      f.stab(leder, [0.88 * d, 0.46, z], [1.21 * d, 0.46, z], 0.49);
      f.stab(weiss, [1.21 * d, 0.46, z], [1.24 * d, 0.46, z], 0.26);
    }
  }
  return f.bau();
}
export function schrott(i: number, c: string) {
  const f = new Form();
  if (i < 4) {
    f.stab(leder, [-0.19, 0, 0], [0.19, 0, 0], 0.49);
    for (const d of [-1, 1]) f.stab(weiss, [d * 0.18, 0, 0], [d * 0.21, 0, 0], 0.28);
  } else if (i < 6) {
    f.box(c, 0, 0, 0, 0.15, 0.99, 1.41, 0.06);
    f.box('#264970', 0, 0.76, 0, 0.12, 0.65, 1.38, 0.05);
    f.box(c, 0, 1.11, 0, 0.16, 0.08, 1.44);
    f.box(weiss, 0, 0.26, 0.4, 0.21, 0.08, 0.28);
  } else {
    f.box(c, 0, 0, 0, 2.25, 0.17, 1.43, 0.07);
    f.box(weiss, 0, 0.09, 0, 0.4, 0.02, 1.42);
  }
  return f.bau();
}
export function haken() {
  const f = new Form();
  f.teil(new TorusGeometry(1.42, 0.46, 12, 32, Math.PI), rot, 0, 0, 0, true);
  for (const d of [-1, 1]) {
    f.stab(rot, [1.42 * d, 0, 0], [1.42 * d, -1, 0], 0.46, true);
    f.stab(weiss, [1.42 * d, -1, 0], [1.42 * d, -1.63, 0], 0.46, true);
  }
  f.box(gelb, 0, 2.1, 0, 1.2, 0.74, 0.98, 0.14);
  return f.bau();
}
export function staffel(g: Group, zahl: number, f: (i: number) => Group) {
  return Array.from({ length: zahl }, (_, i) => {
    const o = f(i);
    g.add(o);
    return o;
  });
}
