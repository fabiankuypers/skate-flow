/** Stahlwerk: Ein Stahlriese schaut über die Ostwand, hat einen Hochofen in der Brust und leuchtet den Fahrer mit seinen Augen an. */
import { flugringe } from './flugringe';
import { Color, BufferGeometry, Group, Vector3 } from 'three';
import { rgb, scale, type Kit, type P3, type Tint } from '../../kit';
import { drehkoerper } from '../zierde';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { blickZu, glied, laune, lichtshow, Netz, riesenhaut, schein, stelle, TAU, wahrzeichen, weich, type Form, umzug } from './werkzeug';

const STAHL = '#646b70', DUNKEL = '#363d42', ROST = '#8a4c30', SAFRAN = '#d9992a', GLUT = '#ff6a1e', HEISS = '#ffd873', MESSING = '#a98544', SCHWARZ = '#15181b';
/** Der Riese steht hinter der Wand (x = 152) und schaut nach Westen in die Halle. */
export const RIESE = { x: 179.3, y: -7.4, z: 60, gross: 1.3 } as const;

const nieten = (f: Form, p: readonly (readonly [number, number, number])[], r = 0.42): void => { for (const [x, y, z] of p) f.kugel(x, y, z, r, r, r, MESSING, 0.12, 6, 8); };

function rumpf(f: Form): void {
  f.puls = 0;
  f.quader(0, 27, 0, 16.5, 12.5, 9.5, STAHL, 0.1, 0.3);
  f.quader(0, 38.4, 0, 18, 2.2, 8.4, DUNKEL, 0.08, 0.35);
  // Warnstreifen über der Brust
  for (let i = 0; i < 11; i++) f.lage(-13.5 + i * 2.7, 36.9, 8.9, 0, 0, 0.5).quader(0, 0, 0, 0.62, 1.5, 0.3, i % 2 ? SCHWARZ : SAFRAN, i % 2 ? 0 : 0.35);
  f.lage();
  // Ofenloch mit Kranz und Gitter
  f.lage(0, 28.4, 9.2).reif(0, 0, 0, 6.6, 1.1, ROST, 0.16, 56, 14);
  f.puls = 1.1;
  f.kugel(0, 0, -0.9, 6.3, 6.3, 1.4, (u, v) => (Math.sin(u * 19 + Math.sin(v * TAU * 3) * 2) > 0.2 ? HEISS : GLUT), 1.25, 26, 40);
  f.puls = 0;
  for (let i = -2; i <= 2; i++) { const h = Math.sqrt(41 - (i * 2.3) ** 2); f.rohr([[i * 2.3, -h, 0.9, 0.42], [i * 2.3, h, 0.9, 0.42]], SCHWARZ, 0, { n: 2, m: 8 }); }
  f.lage();
  nieten(f, Array.from({ length: 16 }, (_, i) => [6.6 * Math.cos((i * TAU) / 16), 28.4 + 6.6 * Math.sin((i * TAU) / 16), 10.4] as const));
  for (const s of [-1, 1]) nieten(f, Array.from({ length: 7 }, (_, i) => [s * 13.6, 19 + i * 2.6, 9.3] as const));
  // Hals aus Faltenrohr
  for (let i = 0; i < 4; i++) f.lage(0, 41 + i * 1.1, 0, Math.PI / 2).reif(0, 0, 0, 3.4, 0.75, i % 2 ? DUNKEL : MESSING, 0.08, 32, 10);
  f.lage();
  // Schultern und Schornsteine
  for (const s of [-1, 1]) {
    f.kugel(s * 20, 35.5, 0, 7, 6.6, 7, ROST, 0.14, 20, 28);
    f.lage(s * 20, 35.5, 0, 0, 0, s * 0.35).reif(0, 0, 0, 7.05, 0.7, DUNKEL, 0.05, 48, 8);
    f.lage();
    nieten(f, Array.from({ length: 9 }, (_, i) => [s * 20 + 5.2 * Math.cos((i * TAU) / 9), 35.5 + 5.2 * Math.sin((i * TAU) / 9), 5.4] as const), 0.5);
    f.rohr([[s * 11.5, 38, -4.5, 2.1], [s * 11.5, 53, -4.5, 1.8], [s * 11.5, 55, -4.5, 2.5]], (u) => (u > 0.86 ? ROST : Math.floor(u * 8) % 2 ? DUNKEL : STAHL), 0.1, { n: 30, m: 20 });
    f.puls = 1.2;
    f.kugel(s * 11.5, 56.9, -4.5, 2, 0.5, 2, HEISS, 1.3);
    f.puls = 0;
  }
}

function schaedel(f: Form): void {
  f.quader(0, 5.4, 0, 8.6, 6, 7, STAHL, 0.13, 0.36);
  f.quader(0, 10.9, -0.2, 7.2, 1.5, 6, ROST, 0.16, 0.4);
  f.rohr([[0, 11.6, 0, 0.8], [0, 15, 0, 0.45]], MESSING, 0.15).kugel(0, 16.2, 0, 1.3, 1.3, 1.3, GLUT, 1.2);
  // Augenbrauenblech
  f.quader(0, 9, 6.7, 8, 0.8, 1.1, DUNKEL, 0.08, 0.3);
  for (const s of [-1, 1]) {
    f.lage(s * 3.7, 6.3, 6.7).reif(0, 0, 0.3, 2.75, 0.62, MESSING, 0.2, 40, 12);
    // Ohren: Zahnräder
    f.lage(s * 9, 5.4, 0, 0, Math.PI / 2).reif(0, 0, 0, 2.6, 0.9, ROST, 0.14, 32, 10).kugel(0, 0, 0, 1.5, 1.5, 1.3, MESSING, 0.14);
    for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; f.quader(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 0, 0.55, 0.55, 0.7, ROST, 0.14); }
    f.lage();
  }
  // Nase: Kessel mit Manometer
  f.kugel(0, 4.1, 7.6, 1.15, 1, 1, ROST, 0.2);
  nieten(f, [-7.4, 7.4].flatMap((x) => [0.6, 3, 5.4, 7.6].map((y) => [x, y, 5.6] as const)), 0.4);
}
function auge(f: Form): void {
  f.puls = 0.4;
  f.kugel(0, 0, 0, 2.5, 2.5, 1.2, HEISS, 1.5, 18, 28);
  f.puls = 0;
  f.kugel(0, 0, 0.75, 1.05, 1.05, 0.62, SCHWARZ, 0).kugel(-0.38, 0.45, 1.25, 0.3, 0.34, 0.16, '#ffffff', 1.6);
}
/** Blechlid, klappt von oben über das Auge. */
function lid(f: Form): void {
  f.netz.gitter(12, 26, (u, v, o) => { const a = u * Math.PI * 0.5, w = v * TAU; o.x = Math.sin(a) * Math.sin(w) * 2.9; o.y = Math.cos(a) * 2.9; o.z = Math.sin(a) * Math.cos(w) * 1.75; o.c.set(ROST); o.a = 0.16; }, true);
}
function kiefer(f: Form): void {
  f.quader(0, -1.6, 0.6, 7.4, 1.9, 6.6, DUNKEL, 0.12, 0.36);
  for (let i = 0; i < 8; i++) f.quader(-5.6 + i * 1.6, 0.35, 6.3, 0.66, 0.8, 0.5, i % 3 === 1 ? MESSING : '#cfd8d6', 0.28, 0.3);
  f.puls = 1;
  f.quader(0, 0.2, 0.4, 6.4, 0.5, 5.4, GLUT, 1.3);
  f.puls = 0;
}
function arm(f: Form, s: 1 | -1): void {
  f.rohr([[s * 21, 33, 1, 4], [s * 28, 29.5, 6, 3.6], [s * 29, 27, 10, 3.3], [s * 26, 25.4, 15, 3]], (u) => (Math.abs(((u * 7) % 1) - 0.5) > 0.36 ? DUNKEL : STAHL), 0.12, { n: 50, m: 22 });
  f.quader(s * 25.6, 25, 18.4, 4.6, 1.9, 3.6, ROST, 0.16, 0.35);
  nieten(f, [-2.6, 0, 2.6].map((x) => [s * 25.6 + x, 26.7, 18.6] as const), 0.45);
}
function finger(f: Form): void {
  // Vom Handrücken über die Mauerkrone in die Halle
  f.rohr([[0, 0, 0, 0.98], [0, 0.3, 2.2, 0.98], [0, -1, 3.8, 0.94]], STAHL, 0.13, { n: 14, m: 14 }).rohr([[0, -1.4, 3.8, 0.9], [0, -4.8, 3.6, 0.82]], ROST, 0.16, { n: 8, m: 14 }).kugel(0, -1.1, 3.8, 1.15, 1.15, 1.15, MESSING, 0.14);
}

/** Gießpfanne am Kranhaken, 6 m weit. Nullpunkt in der Mitte des Bauchs, Schnauze nach +z. */
function pfanne(k: Kit, nacht: boolean): void {
  // Nachts strahlen Schmelze und Lachen den Kessel an, oben und unten mehr als in der Mitte
  const an = (c: string, s: number): Tint => (nacht ? rgb(c).map((v, i) => v * s * 1.9 * [1.25, 0.86, 0.62][i]!) as unknown as Tint : c);
  const eisen = an('#77716b', 2.6), band = an('#565b5f', 2.4), rost = an('#a05c3a', 2.2), TA = TAU;
  for (const [ring, s] of [[[[0.01, -3.5], [2.3, -3.45], [2.75, -3.2]], 5], [[[2.75, -3.2], [2.86, -2.5]], 3.8], [[[2.86, -2.5], [3.05, -1.2]], 2.9], [[[3.05, -1.2], [3.23, 0.2]], 2.6], [[[3.23, 0.2], [3.42, 1.6]], 3.2], [[[3.42, 1.6], [3.72, 1.64], [3.72, 2.02], [3.4, 2.04]], 5]] as const) drehkoerper(k, 'guss', 0, 0, ring, an('#77716b', s), 36);
  drehkoerper(k, 'dirt', 0, 0, [[3.4, 2.04], [3.05, 1.95], [2.95, 1.2]], '#8a4a2a', 36);
  // Die Schmelze glüht den Kragen und die Schnauze von innen an
  drehkoerper(k, 'glow', 0, 0, [[3.06, 1.96], [2.98, 1.5]], scale('#c23c10', 0.55), 36, false);
  k.tube('glow', [[0, 1.66, 3.2], [0, 1.68, 4.1], [0, 1.6, 4.8]], [0.5, 0.36, 0.25], 10, scale('#ffa040', 1.9), { shadow: false });
  // Schmelze mit dunkler Schlackenhaut am Rand
  for (const [r0, r1, c, s] of [[0, 1.5, '#fff0c4', 3.4], [1.5, 2.4, '#ffc668', 2.6], [2.4, 2.8, '#ff7c28', 1.7], [2.8, 3.1, '#7a2408', 0.9]] as const)
    for (let i = 0; i < 28; i++) { const P = (r: number, w: number): P3 => [Math.sin(w) * r, 1.52, Math.cos(w) * r], a = (i / 28) * TA, c2 = ((i + 1) / 28) * TA; k.poly('glow', [P(r0, a), P(r1, a), P(r1, c2), P(r0, c2)], [[0, 0], [1, 0], [1, 1], [0, 1]], scale(c, s * (0.85 + 0.3 * ((i * 0.618) % 1))), { normal: [0, 1, 0], shadow: false }); }
  // Hitzerand, Bandagen, Nieten
  drehkoerper(k, 'guss', 0, 0, [[3.4, 0.7], [3.46, 0.72], [3.55, 1.56], [3.46, 1.6]], '#b4532a', 36, false);
  for (const y of [-2.5, -0.9, 0.7]) {
    const r = 2.86 + (y + 2.5) * 0.135;
    drehkoerper(k, 'guss', 0, 0, [[r, y - 0.2], [r + 0.09, y - 0.18], [r + 0.13, y + 0.2], [r + 0.02, y + 0.22]], y < -1 ? rost : band, 36);
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TA; k.block('guss', Math.sin(a) * (r + 0.13), y - 0.05, Math.cos(a) * (r + 0.13), 0.13, 0.13, 0.08, '#75706a', (a * 180) / Math.PI, ''); }
  }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TA, R = (y: number): number => 3.1 + (y + 1.2) * 0.135; k.tube('guss', [[Math.sin(a) * R(-3.2), -3.2, Math.cos(a) * R(-3.2)], [Math.sin(a) * R(1.5), 1.5, Math.cos(a) * R(1.5)]], 0.1, 6, band); }
  // Schnauze
  for (const s of [-1, 1]) k.tube('guss', [[s * 0.85, 1.75, 3.35], [s * 0.62, 1.78, 4.1], [s * 0.42, 1.7, 4.75]], [0.2, 0.17, 0.13], 8, eisen);
  k.tube('guss', [[0, 1.42, 3.3], [0, 1.48, 4.1], [0, 1.42, 4.75]], [0.6, 0.45, 0.32], 10, eisen);
  // Zapfen, Traghaken und Balken
  for (const s of [-1, 1]) {
    k.tube('guss', [[s * 3.2, 0.75, 0], [s * 4.35, 0.75, 0]], 0.36, 14, band);
    k.tube('guss', [[s * 4.05, 0.75, 0], [s * 4.17, 0.75, 0]], 0.62, 16, '#5b5f61');
    k.block('guss', s * 3.98, 0.9, 0, 0.2, 5.6, 0.62, '#8d8478', 0, '');
    k.tube('guss', [[s * 3.98, 0.95, 0.42], [s * 3.98, 0.42, 0.55], [s * 3.98, 0.1, 0.1], [s * 3.98, 0.35, -0.45], [s * 3.98, 0.8, -0.5]], 0.17, 9, '#54504a');
    for (const y of [2, 3.4, 4.8]) for (const z of [-0.2, 0.2]) k.block('guss', s * 4.1, y, z, 0.08, 0.13, 0.13, '#8a8580', 0, '');
    for (let j = 0; j < 9; j++) k.block('guss', s * 1.1, 7.35 + j * 0.42, 0, j % 2 ? 0.1 : 0.3, 0.52, j % 2 ? 0.3 : 0.1, '#3a3d40', 0, '');
  }
  k.block('guss', 0, 6.3, 0, 9, 0.95, 0.7, '#6d5a34', 0, '');
  for (const y of [6.24, 7.2]) k.block('guss', 0, y, 0, 9.2, 0.1, 1, band, 0, '');
  for (let i = -4; i <= 4; i++) k.block('lack', i * 0.96, 6.45, 0, 0.42, 0.62, 0.72, i % 2 ? '#22262a' : '#b98a2c', 0, '');
  k.block('guss', 0, 11.1, 0, 3.4, 0.5, 1.3, band, 0, '');
}

export function wahrzeichenStahlwerk(b: Buehne, built: BuiltLevel): void {
  const l = laune(b);
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, ['#ff6a1e', '#ffd873']);
    const h = riesenhaut(b, 0.46, 0.1, 0.55), R = new Group(), O = new Group();
    R.position.set(RIESE.x, RIESE.y, RIESE.z);
    R.scale.setScalar(RIESE.gross);
    R.rotation.y = -Math.PI / 2;
    g.add(R);
    R.add(O);
    glied(b, h, O, rumpf);
    const K = glied(b, h, O, schaedel, 0, 44.6, 1.5), J = glied(b, h, K, kiefer), augen = [-1, 1].map((s) => glied(b, h, K, auge, s * 3.7, 6.3, 6.6)), lider = [-1, 1].map((s) => glied(b, h, K, lid, s * 3.7, 6.3, 6.6));
    K.rotation.order = 'YXZ';
    const haende = ([-1, 1] as const).map((s) => { glied(b, h, R, (f) => arm(f, s)); return [-3, -1, 1, 3].map((x) => glied(b, h, R, finger, s * 25.6 + x * 1.12, 24.6, 20.4)); });
    b.stueck((k) => { k.halo([0, 28.4, 13], 23, GLUT, 0.5); k.halo([-11.5, 57, -4], 9, GLUT, 0.4); k.halo([11.5, 57, -4], 9, GLUT, 0.4); }, O);
    b.stueck((k) => { for (const s of [-1, 1]) k.halo([s * 3.7, 6.3, 9], 8, HEISS, 0.42); }, K);
    // Rauch und Funken aus den Schornsteinen
    const n = 180, p = b.punkte(n, 4.6);
    let stampf = 0, zwinkern = 0;
    b.jeBild((t) => {
      h.puls.value = 0.45 * l.takt + 0.9 * l.freude + 0.12 * Math.sin(t * 2.1);
      stampf += l.dt * (1.2 + 3 * l.freude);
      O.position.y = 0.5 * Math.sin(t * 0.8) + 0.35 * l.takt + 1.8 * l.freude * Math.abs(Math.sin(stampf * 1.6));
      O.rotation.z = 0.02 * Math.sin(t * 0.5) + 0.035 * l.freude * Math.sin(stampf * 1.6);
      blickZu(K, l, RIESE.x, 58, RIESE.z, -Math.PI / 2, 0.75, 0.42);
      K.rotation.z = 0.05 * Math.sin(t * 0.6) + 0.26 * l.mitleid;
      J.position.y = -1.7 * Math.max(0.12 * l.takt, weich(0.15, 0.8, l.freude)) - 0.5 * l.mitleid;
      zwinkern = Math.max(0, 1 - Math.abs(((t + 1) % 5.3) - 0.14) / 0.14);
      const zu = Math.max(zwinkern, 0.35 * (1 - l.freude) - 0.1, 0.62 * l.mitleid);
      lider.forEach((L) => { L.rotation.x = -1.15 + 1.6 * zu; });
      augen.forEach((A) => { const s = 1 + 0.16 * l.freude; A.scale.set(s, s, 1); });
      // Finger trommeln nacheinander im Takt auf die Mauerkrone
      haende.forEach((H, i) => H.forEach((F, j) => { F.rotation.x = -0.32 * Math.max(0, Math.sin(RUMMEL.takt * Math.PI + (i ? j : 3 - j) * 0.55)) * (0.5 + 0.5 * l.freude); }));
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? 1 : -1, z = Math.sin(i * 53.7) * 43758.5, r = z - Math.floor(z), u = (t * (0.24 + 0.1 * r) + i * 0.0731) % 1, w = i * 2.4, a = u * (3 + 5 * r), hoch = 14 + 16 * l.freude, k = (1 - u) ** 1.4 * Math.min(1, u * 9) * (0.5 + 0.8 * l.freude);
        // Ort in der Welt: x = Riese - z lokal, z = Riese + x lokal
        p.pos[i * 3] = RIESE.x + 5.9 + Math.cos(w) * a * 0.6; p.pos[i * 3 + 1] = RIESE.y + (57 + O.position.y) * RIESE.gross + u * hoch; p.pos[i * 3 + 2] = RIESE.z + s * 15 + Math.sin(w) * a * 0.6 + 2 * u * Math.sin(t * 0.7 + s);
        p.col[i * 3] = 1.1 * k; p.col[i * 3 + 1] = (0.5 - 0.32 * u) * k; p.col[i * 3 + 2] = 0.1 * k * (1 - u);
      }
      p.fertig();
    });
    // Gießpfannen: genietetes Gusseisen am Traghaken, innen flüssiger Stahl, aus der Schnauze ein weißglühender Strahl
    const pfannen = Array.from({ length: 8 }, () => new Group());
    for (const P of pfannen) {
      b.stueck((k) => pfanne(k, b.nacht), P);
      glied(b, h, P, (f) => {
        // Schnauzenseite des Bauchs: Der Strahl glüht sie an. Die Ränder liegen unter Rippen und Bandagen.
        const eisen = new Color('#4c4844'), warm = new Color('#d8783c');
        f.netz.gitter(26, 56, (u, v, o) => {
          const y = -3.22 + 3.9 * u, w = (0.5 - v) * 2 * 1.9635, r = 0.015 + (y < -1.2 ? 2.75 + (y + 3.2) * 0.15 : 3.05 + (y + 1.2) * 0.132);
          o.x = Math.sin(w) * r; o.y = y; o.z = Math.cos(w) * r;
          const d = Math.hypot(o.x, y - 0.9, o.z - 4.4), hitze = Math.exp(-Math.max(0, d - 1.4) / 1.7), z = Math.sin(o.x * 3.1 + Math.sin(y * 4.3)) * Math.sin(y * 5.7 + o.x * 1.7);
          o.c.copy(eisen).multiplyScalar(0.86 + 0.2 * z).lerp(warm, Math.min(1, 0.85 * hitze + 0.08 * Math.max(0, z))); o.a = 0.42 * hitze; o.b = 0;
        });
        f.puls = 0.3;
        f.rohr([[0, 1.75, 3.9, 0.52, 0.2], [0, 1.72, 4.5, 0.44, 0.2], [0, 1.3, 5.05, 0.34, 0.22], [0, 0.2, 5.42, 0.27, 0.22], [0.02, -2.2, 5.66, 0.2], [-0.03, -5.4, 5.8, 0.16], [0.02, -8.6, 5.88, 0.12], [0, -11, 5.92, 0.05]], (u) => (u < 0.42 ? '#fff3cf' : u < 0.62 ? '#ffd98a' : u < 0.82 ? '#ffa03c' : '#ff6a1a'), 7, { n: 46, m: 12 });
      });
    }
    umzug(g, b, l, pfannen, { x: 76, z: 61, hx: 62, hz: 41, y: 11, tempo: 5, wippt: 0.3 });
    for (const p2 of pfannen) b.stueck((k) => { k.halo([0, 2.6, 0], 5, GLUT, 0.35); k.halo([0, 0.6, 5.4], 1.8, '#ffb45a', 0.5); }, p2);
    // Wo der Strahl aufkommt, glüht eine Lache nach und wirft Licht auf den Boden
    const lachen = Array.from({ length: 8 }, () => new Group());
    for (const P2 of lachen) { g.add(P2); b.stueck((k) => { k.halo([0, 0.5, 0], 6.5, GLUT, 0.5); k.halo([0, 0.25, 0], 2.2, '#ffc070', 0.7); }, P2); }
    const lache = new Netz().gitter(8, 28, (q, v, o) => { const a = v * TAU, r = q * (1.05 + 0.2 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7)); o.x = Math.sin(a) * r; o.z = Math.cos(a) * r; o.y = 0; o.a = q; }, true);
    const uZeit = { value: 0 }, lachenHaut = schein('lache', { uZeit }, 'attribute vec4 akt; varying float vU; varying vec3 vP; void main() { vU = akt.x; vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= 0.0002 * gl_Position.w; }',
      'uniform sampler2D lookNoise; uniform float uZeit; varying float vU; varying vec3 vP; void main() { float n = texture2D( lookNoise, vP.xz / 2.6 + uZeit * 0.01 ).g, k = smoothstep( 1.0, 0.72, vU + ( n - 0.5 ) * 0.5 ), heiss = smoothstep( 0.75, 0.0, vU + ( n - 0.5 ) * 0.7 ); vec3 c = mix( vec3( 0.34, 0.03, 0.005 ), vec3( 2.4, 1.15, 0.32 ), heiss ); gl_FragColor = vec4( c * k, k * 0.96 ); }');
    for (const P2 of lachen) stelle(b, lache.geo(new BufferGeometry()), lachenHaut, P2, 2);
    b.jeBild((t) => {
      uZeit.value = t;
      pfannen.forEach((Q, i) => { const s = Math.sin(Q.rotation.y), c = Math.cos(Q.rotation.y); lachen[i]!.position.set(Q.position.x + s * 5.92, 0.03, Q.position.z + c * 5.92); });
    });
    const fn = 160, fp = b.punkte(fn, 0.5);
    b.jeBild((t) => {
      for (let i = 0; i < fn; i++) {
        const Q = pfannen[i % 8]!, sy = Math.sin(Q.rotation.y) * 5.9, cy = Math.cos(Q.rotation.y) * 5.9, P = Q.position, z = Math.sin(i * 91.7) * 43758.5, r = z - Math.floor(z), u = (t * (0.5 + 0.25 * r) + r * 7) % 1, w = i * 2.4, k = (1 - u) * (1 - u) * (1 + l.freude);
        fp.pos[i * 3] = P.x + sy + Math.cos(w) * u * 2.4; fp.pos[i * 3 + 1] = P.y - 10.6 + 5.4 * u * (1 - u) * (0.4 + r); fp.pos[i * 3 + 2] = P.z + cy + Math.sin(w) * u * 2.4;
        fp.col[i * 3] = 1.1 * k; fp.col[i * 3 + 1] = 0.55 * k * (1 - 0.5 * u); fp.col[i * 3 + 2] = 0.12 * k;
      }
      fp.fertig();
    });
    // Augenlicht: ein weicher Kegel folgt dem Fahrer
    const u = { uKraft: { value: 0 } }, kegel = new Netz().gitter(10, 24, (q, v, o) => { const r = 1.6 + 4 * q; o.x = Math.cos(v * TAU) * r; o.y = Math.sin(v * TAU) * r; o.z = q; o.a = q; }, true);
    const L = new Group(), auf = new Vector3(), ziel = new Vector3(60, 0, 60);
    stelle(b, kegel.geo(new BufferGeometry()), schein('augenlicht', u, 'attribute vec4 akt; varying float vU; varying vec3 vN; varying vec3 vV; void main() { vU = akt.x; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vV = - p.xyz; vN = normalMatrix * vec3( normal.xy, 0.0 ); gl_Position = projectionMatrix * p; }',
      'uniform float uKraft; varying float vU; varying vec3 vN; varying vec3 vV; void main() { float k = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.0 ); gl_FragColor = vec4( vec3( 1.0, 0.72, 0.32 ) * k * uKraft * smoothstep( 0.0, 0.1, vU ) * ( 1.0 - smoothstep( 0.55, 1.0, vU ) ), 0.0 ); }'), L, 3);
    g.add(L);
    b.jeBild(() => {
      ziel.lerp(auf.set(RUMMEL.x, RUMMEL.y, RUMMEL.z), 1 - Math.exp(-l.dt * 3));
      L.position.set(RIESE.x - 13, 59 + O.position.y, RIESE.z + 3 * Math.sin(K.rotation.y));
      L.lookAt(ziel);
      L.scale.set(1, 1, L.position.distanceTo(ziel));
      u.uKraft.value = 0.05 + 0.07 * l.freude;
    });
  });
  // Glut in den Bodenfugen: Wellen laufen vom Riesen durch die Halle, der Lichtkreis der Augen begleitet den Fahrer
  lichtshow(b, built, l, 'glut', /* glsl */ `
    vec2 q = abs( fract( vP.xz / 5.0 + 0.5 ) - 0.5 ) * 5.0;
    float eben = smoothstep( 0.9, 0.98, vN.y ), d = distance( vP.xz, vec2( 152.0, 60.0 ) );
    float fuge = max( smoothstep( 0.17, 0.06, q.x ), smoothstep( 0.17, 0.06, q.y ) ) + 0.42 * max( smoothstep( 1.1, 0.0, q.x ), smoothstep( 1.1, 0.0, q.y ) );
    float n = texture2D( lookNoise, vP.xz / 61.0 + uT * 0.004 ).g, welle = pow( 0.5 + 0.5 * sin( d * 0.115 + uT * 1.25 + n * 5.0 ), 3.0 );
    vec3 glut = mix( vec3( 0.9, 0.12, 0.02 ), vec3( 1.0, 0.62, 0.16 ), welle );
    c += glut * fuge * eben * ( 0.16 + 1.0 * welle ) * ( 0.95 + 0.9 * uFreude ) * smoothstep( 0.32, 0.52, n );
    c += vec3( 1.0, 0.3, 0.06 ) * 0.3 * ( 0.8 + 0.3 * uTakt + 0.8 * uFreude ) * exp( - d * 0.034 );
    float a = distance( vP, uFahrer );
    c += vec3( 1.0, 0.75, 0.4 ) * ( 0.1 + 0.16 * uFreude ) * ( 1.0 - smoothstep( 3.6, 5.4, a ) ) * eben;`);
}
