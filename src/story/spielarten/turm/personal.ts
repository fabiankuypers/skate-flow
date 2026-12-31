import { Form, gelb, haut, leder, rot, weiss, mint } from "../modelle";
import { Gaenger, PERSON } from "../gaenger";
export const blau = "#154087",
  rosa = "#ff4999",
  orange = "#ff701c",
  wein = "#971d53";
function koerper(c: string, hut = 0, sitz = false, starr = true) {
  const f = new Form();
  f.kugel(c, 0, 1.04, 0, 0.29, 0.45, 0.34);
  f.stab(weiss, [0, 1.31, 0], [0, 1.39, 0], 0.22);
  f.kugel(haut, 0, 1.66, 0, 0.31, 0.36, 0.33);
  f.kugel(leder, -0.055, 1.84, 0, 0.31, 0.24, 0.355);
  f.kugel(haut, 0.3, 1.59, 0, 0.075);
  for (const d of [-1, 1]) {
    f.kugel(leder, 0.275, 1.69, 0.13 * d, 0.03, 0.044, 0.035);
    f.kugel(haut, 0, 1.63, d * 0.328, 0.055, 0.085, 0.061);
    if (!starr) continue;
    const x = sitz ? 0.42 : 0.09 * d;
    f.stab(leder, [0, 0.77, d * 0.16], [x, 0.54, d * 0.2], 0.143);
    f.stab(blau, [x, 0.54, d * 0.2], [x, 0.15, d * 0.2], 0.129);
    f.kugel(weiss, x + 0.065, 0.1, d * 0.2, 0.21, 0.115, 0.14);
    f.stab(c, [0, 1.24, d * 0.26], [0.07, 1.04, d * 0.49], 0.117);
    f.stab(haut, [0.07, 1.04, d * 0.49], [0.42, 1.36, d * 0.49], 0.084);
    f.kugel(haut, 0.42, 1.36, d * 0.49, 0.123);
  }
  if (hut === 8) {
    // Pitt bewahrt den alten Bon in der Brusttasche seiner Latzhose auf.
    f.box(blau, 0.235, 1, 0, 0.13, 0.52, 0.48, 0.04);
    f.box(weiss, 0.312, 1.12, 0.02, 0.014, 0.21, 0.22);
    for (const d of [-1, 1]) {
      f.stab(blau, [0.22, 1.14, 0.18 * d], [0.05, 1.43, 0.2 * d], 0.055);
      f.kugel(gelb, 0.26, 1.23, 0.18 * d, 0.04);
    }
  }
  if (hut === 9) {
    for (const d of [-1, 1]) {
      f.kugel(leder, 0.3, 1.66, d * 0.145, 0.047, 0.09, 0.133);
      f.kugel("#abd5e8", 0.325, 1.66, d * 0.145, 0.033, 0.077, 0.105);
    }
    f.kugel("#cbcae4", -0.1, 1.88, 0, 0.298, 0.225, 0.369);
  }
  f.kugel(leder, 0.282, 1.5, 0, 0.016, 0.026, 0.072);
  if (hut === 1) {
    f.stab(mint, [0, 1.87, 0], [0, 2.1, 0], 0.38);
    f.kugel(gelb, 0.31, 1.92, 0, 0.32, 0.05, 0.38);
  }
  if (hut === 2) {
    for (const d of [-1, 1]) f.kugel(rosa, 0, 1.99, 0.29 * d, 0.19);
    f.box(leder, 0.295, 1.7, 0, 0.084, 0.145, 0.58, 0.04);
  }
  if (hut === 3) {
    f.kugel(orange, 0, 1.97, 0, 0.4, 0.24, 0.41);
    f.kugel(gelb, 0.19, 1.93, 0, 0.39, 0.042, 0.41);
  }
  if (hut === 4) {
    for (const d of [-1, 1])
      for (let i = 0; i < 4; i++)
        f.kugel(weiss, -0.15 + i * 0.08, 1.7 + 0.09 * i, 0.315 * d, 0.16);
    if (starr) f.stab(weiss, [0.42, 1.3, 0.49], [0.78, 2.36, 0.5], 0.034, true);
  }
  if (hut === 5) {
    f.kugel(gelb, 0, 1.96, 0, 0.34, 0.18, 0.365);
    f.kugel(leder, 0.24, 1.91, 0, 0.32, 0.04, 0.37);
  }
  if (hut === 6) f.box(leder, 0.292, 1.7, 0, 0.08, 0.14, 0.59, 0.036);
  if (hut === 7) {
    f.kugel(rot, 0, 1.96, 0, 0.34, 0.15, 0.37);
    f.kugel(leder, 0.28, 1.92, 0, 0.27, 0.03, 0.38);
  }
  if (sitz) moebel(f, c);
  else if (starr) deck(f, c);
  const figur = f.bau();
  figur.scale.setScalar(0.78);
  return figur;
}
function moebel(f: Form, c: string) {
  f.box(c, -0.15, 0.62, 0, 0.76, 0.14, 0.78, 0.06);
  f.box(c, -0.44, 1, 0, 0.16, 0.89, 0.83, 0.078);
  f.stab(leder, [0, 0.12, 0], [0, 0.6, 0], 0.082);
  for (let j = 0; j < 5; j++) {
    const x = 0.44 * Math.cos(j * 1.257),
      z = 0.44 * Math.sin(j * 1.257);
    f.stab(leder, [0, 0.21, 0], [x, 0.12, z], 0.05);
    f.kugel(leder, x, 0.09, z, 0.106);
  }
}
function deck(f: Form, c: string) {
  f.box(c, 0, 0, 0, 1.34, 0.09, 0.43, 0.042);
  for (const d of [-1, 1])
    for (const v of [-1, 1]) f.kugel(leder, d * 0.44, -0.06, v * 0.18, 0.094);
}
export const person = (c: string, hut = 0, sitz = false) => koerper(c, hut, sitz);
/** Dieselbe Figur mit Gelenken: läuft zu Fuß oder fährt auf ihrem Brett. */
export function laeufer(c: string, hut = 0, brett = false, ph?: number) {
  const f = new Form();
  if (brett) deck(f, c);
  return new Gaenger(koerper(c, hut, false, false), PERSON(c, blau), brett ? f.bau() : undefined, ph);
}
export function stuhl(c: string) {
  const f = new Form();
  moebel(f, c);
  const o = f.bau();
  o.scale.setScalar(0.78);
  return o;
}
export function hund() {
  const f = new Form();
  f.kugel("#c47a3e", 0, 0.52, 0, 0.61, 0.35, 0.3);
  f.kugel("#d9985e", 0.42, 0.97, 0, 0.37, 0.38, 0.35);
  for (const d of [-1, 1]) {
    f.kugel(leder, 0.67, 1.03, d * 0.162, 0.065);
    f.kugel("#71361e", 0.36, 0.91, 0.325 * d, 0.19, 0.32, 0.095);
    for (const a of [-1, 1])
      f.stab(
        "#cc834b",
        [a * 0.34, 0.52, d * 0.18],
        [a * 0.34, 0.085, d * 0.18],
        0.099,
      );
  }
  f.kugel(weiss, 0.78, 0.87, 0, 0.26, 0.17, 0.22);
  f.kugel(leder, 0.97, 0.94, 0, 0.1);
  f.stab("#c47a3e", [-0.46, 0.53, 0], [-0.92, 0.98, 0], 0.069);
  return f.bau();
}
