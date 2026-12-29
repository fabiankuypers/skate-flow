import { BoxGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { Form, gelb, mint, weiss } from '../modelle';
import { messing } from './figuren';
const blau = '#34ccff';
export function stern(c = gelb) {
  const f = new Form();
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    f.teil(new CylinderGeometry(0.025, 0.43, 1.08, 5).rotateX(a), c, 0, 0.49 * Math.cos(a), 0.49 * Math.sin(a), true);
  }
  f.kugel(c, 0, 0, 0, 0.36, 0.51, 0.51, true);
  return f.bau();
}
export function note() {
  const f = new Form();
  f.kugel(mint, 0, 0.34, -0.16, 0.22, 0.33, 0.46, true);
  f.stab(mint, [0, 0.36, 0.2], [0, 1.93, 0.2], 0.067, true);
  f.stab(mint, [0, 1.88, 0.21], [0, 1.64, 0.77], 0.143, true);
  return f.bau();
}
export function becken() {
  const f = new Form();
  f.teil(new CylinderGeometry(0.31, 2, 0.26, 40).rotateZ(Math.PI / 2), messing, 0, 0, 0);
  for (const a of [0.48, 1.2, 1.92]) f.teil(new TorusGeometry(a, 0.031, 6, 40).rotateY(Math.PI / 2), gelb, 0.08, 0, 0, true);
  f.kugel(gelb, 0, 0, 0, 0.36, 0.49, 0.49);
  return f.bau();
}
export const farben = [gelb, blau, '#bb8dea', '#89f1ee'];
export function kulisse(i: number) {
  const f = new Form(),
    c = farben[i];
  if (!i) {
    f.kugel('#ffab19', 0, 4, 0, 0.39, 3.8, 3.8, true);
    for (let j = 0; j < 16; j++)
      f.teil(
        new BoxGeometry(0.24, 1.3, 0.24).rotateX((j * Math.PI) / 8),
        gelb,
        0,
        4 + 4.8 * Math.cos((j * Math.PI) / 8),
        4.8 * Math.sin((j * Math.PI) / 8),
        true,
      );
    for (let j = 0; j < 5; j++) f.kugel('#ed9e47', 0, -0.8, j * 4 - 8, 3, 2 + (j % 2), 5);
  } else if (i === 1) {
    for (let j = 0; j < 12; j++) {
      const h = Math.sin(j * 0.52) * 2;
      f.kugel('#177fc5', 0, h + 1, j - 6, 1, 3, 2);
      f.kugel(weiss, -0.2, h + 3.6, j - 6, 1, 0.69, 1.3, true);
    }
  } else if (i === 2) {
    f.kugel('#c9b9fd', 0, 4, 0, 4.2);
    for (let j = 0; j < 9; j++) f.kugel('#7059aa', -3.54, 4 + Math.sin(j * 4) * 1.84, Math.cos(j * 2.7) * 1.87, 0.52, 0.73, 0.73);
    f.teil(new TorusGeometry(5.8, 0.14, 7, 48).rotateX(1.34), c, 0, 4, 0, true);
  } else
    for (let j = 0; j < 12; j++) {
      const h = 4 + 3 * Math.sin(j * 33);
      f.teil(new CylinderGeometry(0.03, 0.94, h, 5).rotateX(Math.cos(j) * 0.25), j % 2 ? weiss : c, 0, h * 0.5, j - 6, true);
    }
  return f.bau();
}
