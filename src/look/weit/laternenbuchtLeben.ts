/** src/look/weit/laternenbuchtLeben.ts: Was sich in der Laternenbucht von selbst bewegt: der Zug hinter den Häusern, Dschunken und Korbboote, Koi, Reiher, nachts Himmelslaternen. */
import { Color, Euler, Quaternion, Vector3 } from 'three';
import { at } from '../tropenBau';
import { ball } from '../ortBau';
import { dschunke, korbboot, SEIDE } from '../ortBauViet';
import { GLEIS_Z, MEER_Y, TEICH } from '../themes/laternenbuchtDress';
import type { Buehne } from './leben';
import { klang, TAU, Vielfach, weich, wuerfel, type Form } from './eigenheit/basis';

const P = new Vector3(), Q = new Quaternion(), E = new Euler();
const lege = (v: Vielfach, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1): void => v.setze(i, P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), s);

/** Wagenkasten 7,2 m lang, Fahrtrichtung -x. Die Lok trägt vorn Scheinwerfer und eine rote Nase. */
const wagen = (lok: boolean, nacht: boolean) => (f: Form): void => {
  f.sparsam = true;
  const A = lok ? '#b8402c' : '#2f6a8a', C = '#efe4c8', L = nacht ? 0.75 : 0.35;
  f.quader(0, 1.15, 0, 3.55, 0.5, 1.22, A, 0, 0.12).quader(0, 2.1, 0, 3.5, 0.52, 1.2, C, 0, 0.12).quader(0, 1.62, 0, 3.56, 0.05, 1.235, '#e8b23a', 0.1, 0.1).quader(0, 2.72, 0, 3.4, 0.14, 1.1, '#8f9a94', 0, 0.3).quader(0, 0.55, 0, 3.2, 0.14, 0.8, '#2c2a28', 0, 0.1);
  for (let i = 0; i < (lok ? 3 : 5); i++) for (const e of [-1, 1]) f.quader((lok ? 0.4 : -2.6) + i * 1.3, 2.1, e * 1.19, 0.42, 0.3, 0.03, '#ffd08a', L, 0.1);
  for (const x of [-2.5, -1.6, 1.6, 2.5]) for (const e of [-1, 1]) f.lage(x, 0.4, e * 0.74).reif(0, 0, 0, 0.24, 0.1, '#3a3632', 0, 14, 6).lage();
  if (lok) { f.quader(-3.54, 2.1, 0, 0.06, 0.34, 0.86, '#20303a', 0.05, 0.1).quader(-3.62, 0.72, 0, 0.12, 0.2, 1.1, '#2c2a28', 0, 0.2); for (const e of [-1, 0, 1]) f.kugel(-3.6, e ? 1.2 : 2.62, e * 0.8, 0.1, 0.17, 0.17, '#fff2c0', 1.1, 8, 10); f.rohr([[0.6, 2.8, 0, 0.12], [0.6, 3.15, 0, 0.12]], '#4a4642', 0, { n: 2, m: 8 }); }
};

/** Alle 40 Sekunden zwängt sich eine kleine Bahn durch die Gasse hinter dem Südrand. An beiden Enden verschwindet sie in einem Bahnschuppen. */
function zug(b: Buehne): void {
  const lok = new Vielfach(b.group, 1, wagen(true, b.nacht), 0.45), rest = new Vielfach(b.group, 4, wagen(false, b.nacht), 0.45), X0 = 162, X1 = -1.2, RUNDE = 40, V = 11.5;
  let gehupt = -1;
  b.jeBild((t) => {
    const u = t % RUNDE, n = Math.floor(t / RUNDE), kopf = X0 + 4 - u * V;
    if (kopf < 158 && kopf > 120 && gehupt !== n) { gehupt = n; klang('reiseHupe', { x: kopf, y: 2, z: GLEIS_Z }, 0.8); }
    for (let i = 0; i < 5; i++) {
      const x = kopf + i * 7.7, v = i ? rest : lok, j = i ? i - 1 : 0;
      if (x > X0 || x < X1) v.weg(j); else lege(v, j, x, 0.12 + 0.02 * Math.sin(t * 11 + i * 2), GLEIS_Z, 0.012 * Math.sin(t * 6 + i), 0, 0);
    }
    lok.fertig(); rest.fertig();
  });
}

export function lebenLaternenbucht(b: Buehne): void {
  zug(b);
  // Zwei Dschunken ziehen gemächlich ihre Kreise vor den Felsen, eine Bootsführerin dreht im Korbboot am Kai
  for (const [i, [cx, cz, rx, rz, w, L, c]] of ([[-132, 60, 16, 74, 0.032, 17, '#c8582e'], [-176, 92, 60, 30, -0.026, 22, '#e0a24a']] as const).entries()) {
    const g = b.stueck((k) => dschunke(k, at(0, 0, 0, 0), L, c, i + 5));
    b.jeBild((t) => { const a = t * w + i * 2.4; g.position.set(cx + Math.sin(a) * rx, MEER_Y + 0.05 + 0.08 * Math.sin(t * 0.8 + i), cz + Math.cos(a) * rz); g.rotation.set(0.012 * Math.sin(t * 0.7), Math.atan2(Math.cos(a) * rx * w, -Math.sin(a) * rz * w), 0.03 * Math.sin(t * 0.6 + i)); });
  }
  for (const [i, [x, z, hemd]] of ([[-34, 46, '#7a4a8a'], [-38, 112, '#2f7f8a']] as const).entries()) {
    const g = b.stueck((k) => {
      korbboot(k, 0, 0, 0, 0.95);
      k.tube('cloth', [[0, 0.3, 0], [0, 0.62, 0], [0, 0.98, 0.02], [0, 1.1, 0.02]], [0.2, 0.17, 0.2, 0.07], 10, hemd); ball(k, [0, 1.25, 0.03], 0.115, '#c08a62', 'paint', 11, 1.12);
      k.tube('weave', [[0, 1.3, 0.03], [0, 1.5, 0.03]], [0.3, 0.012], 14, '#e6cf96');
      for (const e of [-1, 1]) { k.tube('cloth', [[e * 0.18, 1.0, 0.02], [e * 0.3, 0.8, 0.2], [e * 0.1, 0.82, 0.44]], [0.06, 0.05, 0.042], 7, hemd); k.tube('cloth', [[e * 0.1, 0.34, 0], [e * 0.22, 0.42, 0.34], [e * 0.16, 0.16, 0.5]], [0.1, 0.085, 0.06], 7, '#2c2a30'); }
      k.tube('teak', [[0.1, 1.1, 0.42], [-0.06, 0.2, 0.98], [-0.1, -0.1, 1.12]], [0.018, 0.018, 0.06], 6, '#c9a064');
    });
    b.jeBild((t) => { const a = t * 0.07 + i * 2; g.position.set(x + Math.sin(a) * 6, MEER_Y + 0.12 + 0.05 * Math.sin(t * 1.1 + i), z + Math.cos(a * 0.8) * 9); g.rotation.set(0.05 * Math.sin(t * 0.9), Math.sin(t * 0.3 + i) * 1.2 + i, 0.05 * Math.cos(t * 0.8)); });
  }
  // Koi ziehen im Lotusteich ihre Runden
  const koi = new Vielfach(b.group, 9, (f) => { f.rohr([[0, 0, 0.42, 0.03], [0, 0, 0.26, 0.085, 0.05], [0, 0, 0, 0.1, 0.055], [0, 0, -0.26, 0.05, 0.03], [0, 0, -0.38, 0.03, 0.012], [0, 0, -0.56, 0.12, 0.008]], (u, v) => (Math.sin(u * 13 + Math.sin(v * TAU) * 1.4) > 0.1 ? '#ffffff' : '#f0602a'), 0.15, { n: 18, m: 10, bezug: [1, 0, 0] }); for (const e of [-1, 1]) f.rohr([[e * 0.07, 0, 0.14, 0.05, 0.01], [e * 0.24, 0, 0.04, 0.05, 0.006]], '#ffd9b0', 0.1, { n: 3, m: 6, bezug: [0, 0, 1] }); }, 0.25);
  ['#ffffff', '#ffd9a0', '#ffffff', '#ff9a5a'].forEach((c, i) => { for (let j = i; j < 9; j += 4) koi.farbe(j, new Color(c)); });
  b.jeBild((t) => { for (let i = 0; i < 9; i++) { const r = 1.5 + 2.5 * wuerfel(i), w = (i % 2 ? 1 : -1) * (0.22 + 0.16 * wuerfel(i, 2)), a = t * w + i * 1.9; lege(koi, i, TEICH.x + Math.cos(a) * r, 0.052, TEICH.z + Math.sin(a) * r * 0.85, 0, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w * 0.85) + 0.14 * Math.sin(t * 5 + i * 2), 0, 0.85 + 0.35 * wuerfel(i, 5)); } koi.fertig(); });
  // Himmelslaternen steigen über Stadt und Bucht auf; nachts viele, am Tag nur eine Handvoll
  const N = b.nacht ? 70 : 12, H = new Vielfach(b.group, N, (f) => { f.rohr([[0, 0, 0, 0.42], [0, 0.4, 0, 0.55], [0, 1.0, 0, 0.58], [0, 1.4, 0, 0.26]], '#ffffff', (u) => (b.nacht ? 1.05 : 0.6) * (1.1 - 0.5 * u), { n: 6, m: 9 }); }, 0.8);
  for (let i = 0; i < N; i++) H.farbe(i, new Color(SEIDE[[0, 1, 3, 5, 6][i % 5]!]!).lerp(new Color('#ffb060'), 0.5));
  b.jeBild((t) => { for (let i = 0; i < N; i++) { const h = (wuerfel(i, 3) * 74 + t * (0.8 + 0.4 * wuerfel(i, 4))) % 74, x = -70 + 200 * wuerfel(i) - h * 0.8, z = 6 + 124 * wuerfel(i, 1); lege(H, i, x + 1.3 * Math.sin(t * 0.2 + i), 8 + h, z + 1.8 * Math.cos(t * 0.17 + i), 0.06 * Math.sin(t * 0.9 + i), i, 0.06 * Math.cos(t * 0.8 + i), Math.max(0.001, Math.min(weich(0, 6, h), 1 - weich(60, 74, h)))); } H.fertig(); });
  // Weiße Reiher über den Reisfeldern, dunkle Punkte weit draußen über den Felsen
  b.schwarm(9, '#fbf6ea', 1.3, 3, (t, o) => { const q = t * 0.075; o.set(176 + Math.sin(q) * 44, 31 + Math.sin(q * 2.3) * 5, 4 + Math.cos(q) * 82); }, 51, 1.7);
  b.schwarm(7, '#3a342c', 1.5, 4, (t, o) => { const q = -t * 0.05; o.set(-140 + Math.sin(q) * 70, 56 + Math.sin(q * 2) * 6, 40 + Math.cos(q) * 90); }, 52, 1.1);
}
