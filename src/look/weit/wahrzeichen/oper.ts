/** Opernplatz: Die Kuppel ist der Reifrock einer Riesendiva. Sie singt goldene Schallringe über die Stadt, ihr Orchester spielt fliegend von allein. */
import { flugringe } from './flugringe';
import { BufferGeometry, Color, Group } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { haut } from '../spektakel/kohPhangan';
import { blickZu, Form, glied, konfetti, laune, lichtshow, Netz, riesenhaut, schein, stelle, strahler, TAU, viele, wahrzeichen, weich, type Glied } from './werkzeug';

const HAUT = '#f0b58c', WANGE = '#f0857a', GOLD = '#ffc24d', WEIN = '#c21f4e', SAMT = '#6d1238', CREME = '#fff0d2', HAAR = '#c9402a', HAAR2 = '#e8663a', LIPPE = '#e01e3c', TUERKIS = '#3fc4bd', HOLZ = '#c2602a', DUNKEL = '#2a1220';
/** Mitte der Kuppel (themes/oper.ts): Scheitel bei y = 49. */
export const DIVA = { x: 108, y: 46.5, z: 11 } as const;

function kleid(f: Form): void {
  f.puls = 0.25;
  // Rüschen über der Kuppel, dann Mieder mit Goldbahnen
  for (let i = 0; i < 3; i++) f.rohr(Array.from({ length: 73 }, (_, j): Glied => { const a = (j / 72) * TAU, r = 10.6 - i * 2.3 + 0.55 * Math.sin(a * 14 + i); return [Math.sin(a) * r, 0.2 + i * 1.5 + 0.35 * Math.cos(a * 14 + i), Math.cos(a) * r, 1.15]; }), i === 1 ? GOLD : WEIN, i === 1 ? 0.42 : 0.22, { n: 220, m: 10 });
  f.rohr([[0, 2, 0, 6.2, 5.6], [0, 5.5, 0, 4.1, 3.7], [0, 9.5, 0.4, 5.3, 4.8], [0, 13, 0.6, 6.6, 5.4], [0, 15.4, 0.2, 6.3, 4.4]], (_u, v) => (Math.abs(((v * 10) % 1) - 0.5) > 0.42 ? GOLD : WEIN), (_u, v) => (Math.abs(((v * 10) % 1) - 0.5) > 0.42 ? 0.45 : 0.2), { n: 40, m: 60, bezug: [1, 0, 0] });
  // Dekolleté, Schultern, Hals
  f.puls = 0;
  for (const s of [-1, 1]) f.kugel(s * 2.7, 13.7, 3.1, 3.3, 3, 3, WEIN, 0.22, 18, 24);
  f.rohr([[-6.6, 16.4, -0.2, 1.9, 2.2], [-3.4, 17.2, 0, 2.3, 2.8], [0, 17.4, 0, 2.6, 3], [3.4, 17.2, 0, 2.3, 2.8], [6.6, 16.4, -0.2, 1.9, 2.2]], HAUT, 0.2, { n: 30, m: 22, bezug: [0, 1, 0] });
  f.rohr([[0, 17.5, 0, 2.5], [0, 20, 0.2, 1.75], [0, 22.6, 0.4, 1.9]], HAUT, 0.2, { n: 14, m: 22 });
  // Perlenkette
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; f.kugel(Math.sin(a) * 3.1, 18.6 - 0.9 * Math.max(0, Math.cos(a)), Math.cos(a) * 3 + 0.3, 0.5, 0.5, 0.5, CREME, 0.75, 8, 10); }
  f.kugel(0, 16.9, 4, 0.95, 1.25, 0.6, TUERKIS, 0.9, 10, 12);
  // Puffärmel
  for (const s of [-1, 1]) f.kugel(s * 7.8, 15.6, 0, 3.1, 2.9, 3, (_u, v) => (Math.floor(v * 14) % 2 ? WEIN : SAMT), 0.22, 18, 42);
}
function armOben(f: Form, s: 1 | -1): void {
  f.rohr([[0, 0, 0, 1.5], [s * 4, -1.7, 1.4, 1.35], [s * 8, -2.4, 3, 1.15]], HAUT, 0.2, { n: 18, m: 18 });
}
function armUnten(f: Form, s: 1 | -1): void {
  f.rohr([[0, 0, 0, 1.18], [s * 3, 2.8, 1, 1.12], [s * 5.6, 6, 1.6, 0.8]], (u) => (u > 0.22 ? CREME : HAUT), (u) => (u > 0.22 ? 0.42 : 0.2), { n: 20, m: 18 });
  // Hand im Handschuh, Finger offen
  f.kugel(s * 6.3, 7.1, 1.8, 1.05, 1.3, 0.75, CREME, 0.42);
  for (let i = 0; i < 4; i++) { const w = (i - 1.5) * 0.32; f.rohr([[s * (6.4 + w * 1.2), 7.9, 1.8, 0.34], [s * (6.9 + w * 3), 9.6 - Math.abs(w), 2, 0.3], [s * (7.3 + w * 4.4), 10.9 - Math.abs(w) * 1.6, 2.7, 0.24]], CREME, 0.42, { n: 10, m: 10 }); }
  f.rohr([[s * 5.5, 7, 2.2, 0.36], [s * 4.7, 8.1, 3, 0.3], [s * 4.7, 9, 3.3, 0.24]], CREME, 0.42, { n: 8, m: 10 });
}
function gesicht(f: Form): void {
  f.kugel(0, 4.6, 0, 4.4, 5.1, 4.4, HAUT, 0.22, 30, 40);
  f.kugel(0, 1.1, 1.3, 2.5, 1.9, 2.6, HAUT, 0.22);
  for (const s of [-1, 1]) {
    f.kugel(s * 2.55, 3.4, 3.15, 1.15, 0.85, 0.62, WANGE, 0.3, 10, 14);
    // Halb geschlossene Lider mit langen Wimpern, Braue
    f.kugel(s * 1.75, 5.4, 3.75, 1.05, 0.85, 0.62, CREME, 0.55, 14, 18).kugel(s * 1.62, 5.2, 4.12, 0.45, 0.55, 0.32, DUNKEL, 0, 10, 12).kugel(s * 1.5, 5.42, 4.4, 0.14, 0.16, 0.1, '#ffffff', 1.4, 6, 8);
    f.lage(s * 1.75, 5.62, 3.78, 0.25).kugel(0, 0.18, 0, 1.16, 0.62, 0.72, TUERKIS, 0.35, 12, 18).lage();
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; f.rohr([[s * 1.75 + a * 1.05, 5.5, 4.35 - Math.abs(a) * 0.35, 0.1], [s * 1.75 + a * 1.7, 5.95, 4.95 - Math.abs(a) * 0.4, 0.05]], DUNKEL, 0, { n: 5, m: 6 }); }
    f.rohr([[s * 0.7, 7.05, 3.75, 0.16], [s * 1.8, 7.75, 3.45, 0.24], [s * 3.1, 7.2, 2.7, 0.1]], HAAR, 0.12, { n: 12, m: 8 });
    // Ohrringe
    f.kugel(s * 4.45, 3.7, 0.2, 0.6, 0.9, 0.6, HAUT, 0.2).kugel(s * 4.75, 2.2, 0.3, 0.55, 0.55, 0.55, GOLD, 0.7).kugel(s * 4.75, 0.7, 0.3, 0.72, 1, 0.72, TUERKIS, 0.8);
  }
  f.rohr([[0, 5.1, 4.1, 0.36], [0, 3.9, 4.75, 0.52], [0, 3.55, 4.5, 0.62]], HAUT, 0.23, { n: 10, m: 12 }).kugel(1.35, 2.1, 3.6, 0.17, 0.17, 0.12, DUNKEL, 0, 6, 8);
  // Hochfrisur in Lagen, Diadem
  for (let i = 0; i < 6; i++) { const q = i / 5, r = 4.9 - 1.1 * q - 1.5 * q * q; f.lage(0, 7.6 + i * 2, -1.3 - q * 0.6, Math.PI / 2 - 0.14, i * 0.5).reif(0, 0, 0, r * 0.62, r * 0.5, i % 2 ? HAAR2 : HAAR, 0.2, 40, 14, 0.8); }
  f.lage().kugel(0, 19, -2, 1.5, 1.3, 1.5, HAAR2, 0.24).kugel(0, 5, -1.6, 4.75, 5.3, 4, HAAR, 0.16, 20, 30);
  for (const s of [-1, 1]) f.rohr([[s * 4.1, 7, 1, 0.85], [s * 5, 4.6, 0.4, 0.75], [s * 4.8, 1.6, -0.6, 0.7], [s * 5.4, -1.2, -0.8, 0.5], [s * 4.7, -3, 0, 0.2]], HAAR2, 0.22, { n: 30, m: 12 });
  f.puls = 0.6;
  for (let i = -4; i <= 4; i++) { const a = i * 0.26, y = 8.7 + (4 - Math.abs(i)) * 0.16, h = 1.1 + (4 - Math.abs(i)) * 0.42; f.rohr([[Math.sin(a) * 4.1, y, Math.cos(a) * 4.1 - 0.4, 0.42], [Math.sin(a) * 4.3, y + h, Math.cos(a) * 4.3 - 0.3, 0.14]], GOLD, 0.6, { n: 5, m: 8 }).kugel(Math.sin(a) * 4.35, y + h + 0.3, Math.cos(a) * 4.35 - 0.3, 0.36, 0.36, 0.36, i % 2 ? TUERKIS : CREME, 1.1, 8, 10); }
}
function mund(f: Form): void {
  f.reif(0, 0, 0, 0.86, 0.34, LIPPE, 0.45, 32, 12).kugel(0, 0, -0.25, 0.86, 0.86, 0.35, '#4a0a18', 0, 12, 18).kugel(0, 0.52, 0, 0.55, 0.18, 0.16, CREME, 0.5, 8, 12).kugel(0, -0.5, 0, 0.5, 0.26, 0.2, '#ff6f7a', 0.3, 8, 12);
}

function geige(f: Form): void {
  f.puls = 0.3;
  f.rohr([[0, -6.4, 0, 0.9, 1.5], [0, -4.4, 0, 0.95, 3.5], [0, -1.6, 0, 0.9, 2.1], [0, 1, 0, 0.9, 2.8], [0, 2.7, 0, 0.8, 1.1]], (_u, v) => (Math.abs(v - 0.25) < 0.1 || Math.abs(v - 0.75) < 0.1 ? '#8c3a18' : HOLZ), 0.24, { n: 44, m: 36, bezug: [0, 0, 1] });
  f.quader(0, 5, 0.6, 0.42, 5, 0.32, DUNKEL, 0.03).kugel(0, 10.3, 0.4, 0.75, 0.95, 0.75, HOLZ, 0.24).quader(0, -2.6, 1.1, 0.95, 0.16, 0.45, CREME, 0.5).quader(0, -4.9, 1, 0.42, 1.2, 0.2, DUNKEL, 0.03);
  for (const s of [-0.24, -0.08, 0.08, 0.24]) f.rohr([[s, -5, 1.32, 0.045], [s, 10, 1, 0.045]], CREME, 1, { n: 2, m: 4 });
  for (const s of [-1, 1]) { f.rohr([[s * 1.35, -1.6, 0.95, 0.13], [s * 1.15, -2.7, 1, 0.13], [s * 1.55, -3.8, 0.95, 0.13]], DUNKEL, 0, { n: 10, m: 6 }); for (const y of [9.2, 9.9]) f.rohr([[s * 0.3, y, 0.4, 0.13], [s * 1.35, y + 0.15, 0.4, 0.22]], DUNKEL, 0.03, { n: 3, m: 6 }); }
}
function bogen(f: Form): void {
  f.rohr([[-8.5, 0.7, 0, 0.2], [0, 1.25, 0, 0.2], [8.5, 0.35, 0, 0.2]], HOLZ, 0.24, { n: 24, m: 8 }).rohr([[-8.3, 0, 0, 0.12], [8.4, 0, 0, 0.12]], CREME, 0.8, { n: 3, m: 6 }).quader(-7.6, 0.35, 0, 0.7, 0.36, 0.28, DUNKEL, 0.05);
}
function trompete(f: Form): void {
  f.puls = 0.5;
  f.lage(0, 0, 0, 0, Math.PI / 2).rohr([[0, 1.3, -7.6, 0.55], [0, 1.3, -7, 0.3], [0, 1.3, 3, 0.36], [0, 1.3, 5.6, 0.75], [0, 1.3, 7.4, 1.7], [0, 1.3, 8.3, 3.1]], GOLD, 0.34, { n: 60, m: 28, offen: true });
  f.rohr([[0, 1.3, -3.4, 0.34], [0, 0.6, -4.6, 0.34], [0, -1.5, -4.6, 0.34], [0, -2.1, -3.4, 0.34], [0, -2.1, 2.2, 0.34], [0, -1.4, 3.4, 0.34], [0, 0.5, 3.4, 0.34], [0, 1.3, 2.2, 0.34]], GOLD, 0.34, { n: 60, m: 12 });
  for (let i = 0; i < 3; i++) f.rohr([[0, -2.6, -1.2 + i * 1.15, 0.5], [0, 2.4, -1.2 + i * 1.15, 0.5]], '#f0a838', 0.3, { n: 4, m: 14 }).kugel(0, 3.5, -1.2 + i * 1.15, 0.48, 0.2, 0.48, CREME, 0.8, 8, 12);
  f.lage();
}
function pauke(f: Form): void {
  f.puls = 0.4;
  f.netz.gitter(16, 44, (u, v, o) => { const a = (0.5 + 0.5 * u) * Math.PI, w = v * TAU; o.x = Math.sin(a) * Math.sin(w) * 5; o.y = Math.cos(a) * 4.6; o.z = Math.sin(a) * Math.cos(w) * 5; o.c.set('#d9743a'); o.a = 0.26; o.b = 0.4; }, true);
  f.kugel(0, 0.1, 0, 4.9, 0.3, 4.9, CREME, 0.5, 8, 44).lage(0, 0.1, 0, Math.PI / 2).reif(0, 0, 0, 5.05, 0.36, GOLD, 0.5, 60, 10).lage();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; f.rohr([[Math.sin(a) * 5.2, 0.5, Math.cos(a) * 5.2, 0.2], [Math.sin(a) * 5, -2.2, Math.cos(a) * 5, 0.2]], GOLD, 0.4, { n: 3, m: 7 }); }
}
function schlegel(f: Form): void { f.rohr([[0, 0, 0, 0.2], [0, 0, 6.4, 0.17]], HOLZ, 0.24, { n: 3, m: 8 }).kugel(0, 0, 6.8, 0.95, 0.95, 0.95, CREME, 0.5, 12, 16); }
function harfe(f: Form): void {
  f.puls = 0.4;
  f.rohr([[-4.6, -7, 0, 0.75], [-4.6, 6.6, 0, 0.7], [-4.6, 8, 0, 1]], (u) => (Math.floor(u * 12) % 3 === 0 ? CREME : GOLD), 0.36, { n: 36, m: 16 });
  f.rohr([[-4.6, 7.4, 0, 0.7], [-2, 5.4, 0, 0.6], [1.2, 5.6, 0, 0.6], [4.3, 6.4, 0, 0.7]], GOLD, 0.36, { n: 24, m: 14 }).rohr([[4.4, 6.4, 0, 0.6], [0.6, -1, 0, 0.95], [-3.8, -7, 0, 1.35]], '#e0912f', 0.32, { n: 24, m: 16 }).kugel(-4, -7.6, 0, 2.6, 0.8, 1.8, GOLD, 0.34);
  for (let i = 0; i < 11; i++) { const q = (i + 0.5) / 11, x = -3.9 + 7.4 * q, y = -6 + 11.4 * q ** 0.92; f.rohr([[x, y, 0, 0.055], [x, 5.6 + 0.5 * q, 0, 0.055]], i % 4 === 0 ? '#ff5a6e' : CREME, 1.1, { n: 2, m: 4 }); }
}
/** Orchester: Ort, Drehung, Größe. Über den Seitenwänden, damit die Bühne und die Fahrwege frei bleiben. */
const PLATZ = { geige: [36, 40, 74, 0.75], trompete: [186, 40, 70, -0.8], pauke: [184, 38, 122, -1.1], harfe: [37, 40, 126, 1.1] } as const;

export function wahrzeichenOper(b: Buehne, built: BuiltLevel): void {
  const l = laune(b);
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, ['#ffc24d', '#ff3f7d']);
    const h = riesenhaut(b, 0.46), D = new Group();
    D.position.set(DIVA.x, DIVA.y, DIVA.z);
    g.add(D);
    glied(b, h, D, kleid);
    const arme = ([-1, 1] as const).map((s) => { const O = glied(b, h, D, (f) => armOben(f, s), s * 8.8, 15.4, 0.4), U = glied(b, h, O, (f) => armUnten(f, s), s * 8, -2.4, 3); return { O, U, s }; });
    const K = glied(b, h, D, gesicht, 0, 22.4, 0.6), M = glied(b, h, K, mund, 0, 1.75, 4.15);
    K.rotation.order = 'YXZ';
    b.stueck((k) => { k.halo([0, 26, -4], 30, GOLD, 0.3); k.halo([0, 8, 6], 22, WEIN, 0.24); }, D);
    let ton = 0, sing = 0;
    b.jeBild((t) => {
      h.puls.value = 0.5 * l.takt + 0.9 * l.freude;
      // Sie singt in Bögen: anschwellen, halten, Luft holen
      const bogen_ = weich(0, 0.18, (t * 0.16) % 1) * (1 - weich(0.72, 0.86, (t * 0.16) % 1));
      ton += (Math.max(0.12, 0.62 * bogen_, 1.15 * l.freude) * (1 - 0.8 * l.mitleid) - ton) * (1 - Math.exp(-l.dt * 6));
      sing += l.dt * (0.8 + 1.6 * l.freude);
      const v = 0.06 * Math.sin(t * 34) * Math.min(1, ton);
      M.scale.set(0.8 + 0.55 * ton, 0.3 + 1.35 * ton + v, 1);
      M.position.y = 1.85 - 0.5 * ton;
      D.rotation.z = 0.035 * Math.sin(sing);
      D.rotation.x = -0.05 * ton;
      blickZu(K, l, DIVA.x, DIVA.y + 26, DIVA.z, 0, 0.7, 0.42);
      K.rotation.x -= 0.004 * ton;
      K.rotation.z = 0.09 * Math.sin(sing * 0.9) + 0.24 * l.mitleid;
      for (const { O, U, s } of arme) {
        O.rotation.z = s * (0.12 + 0.5 * ton + 0.08 * Math.sin(sing * 1.4 + s));
        O.rotation.y = s * -0.2 * Math.sin(sing * 0.8 + s);
        U.rotation.z = s * (0.15 - 0.5 * ton + 0.16 * Math.sin(sing * 1.7 + s * 2));
      }
    });
    // --- Schallringe aus dem Mund
    const u = { uT: { value: 0 }, uTon: { value: 0 } };
    const ringe = new Netz();
    for (let i = 0; i < 6; i++) ringe.gitter(2, 72, (q, v, o) => { o.x = Math.sin(v * TAU); o.y = Math.cos(v * TAU); o.z = 0; o.a = q; o.b = i / 6; });
    const S = new Group();
    S.position.set(DIVA.x, DIVA.y + 25, DIVA.z + 6);
    g.add(S);
    stelle(b, ringe.geo(new BufferGeometry()), schein('schall', u, 'attribute vec4 akt; uniform float uT; varying float vU; varying float vA; void main() { float u = fract( uT * 0.13 + akt.y ); vU = u; vA = akt.x; float r = 2.0 + 44.0 * pow( u, 0.85 ) + ( akt.x - 0.5 ) * ( 0.8 + 2.4 * u ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x * r, position.y * r * 0.8 + 6.0 * u, 58.0 * u, 1.0 ); }',
      'uniform float uTon; varying float vU; varying float vA; void main() { float k = 1.0 - abs( vA - 0.5 ) * 2.0; vec3 c = mix( vec3( 1.0, 0.72, 0.26 ), vec3( 1.0, 0.22, 0.42 ), vU ); gl_FragColor = vec4( c * k * uTon * smoothstep( 0.0, 0.08, vU ) * pow( max( 0.0, 1.0 - vU ), 1.4 ), 0.0 ); }'), S, 3);
    b.jeBild((t) => { u.uT.value = t % 3600; u.uTon.value = Math.min(1, 0.04 + 0.6 * l.freude); });

    // --- Fliegendes Orchester
    const spieler = (bau: (f: Form) => void, p: readonly [number, number, number, number], n: number): Group => {
      const G = glied(b, h, g, bau, p[0], p[1], p[2]);
      G.scale.setScalar(1.35);
      b.stueck((k) => k.halo([p[0], p[1], p[2]], 17, n % 2 ? GOLD : '#ff7a8c', 0.2), g);
      b.jeBild((t) => { G.position.y = p[1] + 1.3 * Math.sin(t * 0.7 + n * 1.7) + 1.4 * l.freude * Math.abs(Math.sin(t * 4 + n)); G.rotation.set(0.08 * Math.sin(t * 0.6 + n), p[3] + 0.16 * Math.sin(t * 0.33 + n), 0.09 * Math.sin(t * 0.8 + n) + (n === 0 ? 0.3 : 0)); });
      return G;
    };
    const G1 = spieler(geige, PLATZ.geige, 0), B1 = glied(b, h, G1, bogen, 0, -1.2, 1.9);
    spieler(trompete, PLATZ.trompete, 1);
    const P1 = spieler(pauke, PLATZ.pauke, 2), Q = [-1, 1].map((s) => glied(b, h, P1, schlegel, s * 3.4, 4.6, -5.6));
    spieler(harfe, PLATZ.harfe, 3);
    let strich = 0;
    b.jeBild((t) => {
      strich += l.dt * (2.4 + 5 * l.freude);
      B1.position.x = 5.4 * Math.sin(strich); B1.rotation.z = 0.16 * Math.sin(strich * 0.5);
      Q.forEach((S1, i) => { const a = Math.max(0, Math.sin(t * (3.1 + 4 * l.freude) + i * Math.PI)); S1.rotation.x = 0.62 - 0.75 * a; });
    });
    // --- Noten steigen aus den Instrumenten zur Diva auf
    const N = 40, note = new Form(), bahn = new Float32Array(N * 4), ziel = new Float32Array(N * 4), W = { uT: { value: 0 }, uTon: { value: 0 } };
    note.lage(0, 0, 0, 0, 0, 0.35).kugel(0, 0, 0, 0.95, 0.68, 0.4, CREME, 0, 10, 16).lage().rohr([[0.82, 0.2, 0, 0.14], [0.82, 3.7, 0, 0.14]], CREME, 0, { n: 3, m: 7 }).rohr([[0.82, 3.6, 0, 0.24], [1.8, 2.9, 0, 0.3], [2, 1.7, 0, 0.1]], CREME, 0, { n: 10, m: 8 });
    Object.values(PLATZ).forEach((p, j) => { for (let i = 0; i < N / 4; i++) { const k = j * (N / 4) + i; bahn.set([p[0], p[1] + 5, p[2], (i + j * 0.23) / (N / 4)], k * 4); ziel.set([Math.sin(k * 5.1) * 11, Math.cos(k * 3.7) * 6, (k * 0.618) % 1, 0.9 + ((k * 0.37) % 1) * 0.8], k * 4); } });
    const farben = ['#c08a34', '#6e2a1c', '#7d7a72', '#d8b878'].map((c) => { const f = new Color(c); return `vec3( ${f.r.toFixed(3)}, ${f.g.toFixed(3)}, ${f.b.toFixed(3)} )`; });
    stelle(b, viele(note.netz, N, { bahn: [4, bahn], ziel: [4, ziel] }), haut(b, 'noten', {
      uniforms: W, pars: 'uniform float uT; uniform float uTon; varying float vZ;', vpars: 'attribute vec4 bahn; attribute vec4 ziel;', dunst: 0.2,
      vertex: `float u = fract( uT * 0.055 + bahn.w ), a = 0.5 * sin( uT * 1.3 + ziel.z * 20.0 ), s = ziel.w * smoothstep( 0.0, 0.08, u ) * ( 1.0 - smoothstep( 0.8, 1.0, u ) ) * ( 1.0 + 0.4 * uTon ); vZ = ziel.z;
        hp = vec3( cos( a ) * hp.x - sin( a ) * hp.y, sin( a ) * hp.x + cos( a ) * hp.y, hp.z ) * s;
        hp += mix( bahn.xyz, vec3( 108.0, 84.0, 20.0 ), u * u * ( 3.0 - 2.0 * u ) ) + vec3( ziel.xy, 0.0 ) * sin( u * 3.1416 ) + vec3( 2.0 * sin( uT + ziel.z * 9.0 ), 0.0, 0.0 );`,
      leuchten: `totalEmissiveRadiance += ( vZ < 0.35 ? ${farben[0]} : vZ < 0.6 ? ${farben[1]} : vZ < 0.85 ? ${farben[2]} : ${farben[3]} ) * ( 0.01 + 0.4 * uTon );`, rauh: 0.32, metall: 0.6,
      farbe: `diffuseColor.rgb = vZ < 0.35 ? ${farben[0]} : vZ < 0.6 ? ${farben[1]} : vZ < 0.85 ? ${farben[2]} : ${farben[3]};`,
    }), g).name = 'wahrzeichen';
    b.jeBild((t) => { W.uT.value = t % 3600; W.uTon.value = l.freude; });
    // --- Notenband: fünf leuchtende Notenlinien schweben rund um Saal und Platz, große Noten reiten darauf
    const BAND = 'vec3 band( float a, float q, float t ) { float c = cos( a ), s = sin( a ), k = pow( pow( abs( c ), 4.0 ) + pow( abs( s ), 4.0 ), - 0.25 ), h = 98.0 * s * k, r = smoothstep( -84.0, -62.0, h ) * smoothstep( 26.0, 2.0, h ) * step( 0.5, abs( c * k ) ); return vec3( 112.0 + ( 80.0 - 14.0 * r ) * c * k, 17.0 + 7.5 * r + q + 3.0 * sin( a * 3.0 + t * 0.35 ) + 1.6 * sin( a * 8.0 - t * 0.8 ), 124.0 + 98.0 * s * k ); }';
    const linien = new Netz(), L2 = { uT: { value: 0 }, uFreude: { value: 0 } }, bn = 44, reiter = new Float32Array(bn * 4);
    for (let q = 0; q < 5; q++) linien.gitter(320, 1, (u2, v, o) => { o.x = 112; o.y = 17; o.z = 124; o.a = u2; o.b = v; o.d = q; });
    stelle(b, linien.geo(new BufferGeometry()), schein('notenband', L2, `attribute vec4 akt; uniform float uT; varying vec3 vQ; ${BAND} void main() { float a = akt.x * 6.28319; vec3 p = band( a, akt.z * 1.5, uT ); vec4 m = viewMatrix * vec4( p, 1.0 ); m.y += ( akt.y - 0.5 ) * ( 0.3 + 0.004 * - m.z ); vQ = vec3( a, akt.yz ); gl_Position = projectionMatrix * m; }`,
      'uniform float uT, uFreude, lookDeckel; varying vec3 vQ; void main() { float k = pow( max( 0.0, 1.0 - abs( vQ.y - 0.5 ) * 2.0 ), 0.7 ), w = pow( 0.5 + 0.5 * sin( vQ.x * 4.0 - uT * 1.4 + vQ.z * 0.35 ), 4.0 ); vec3 gold = mix( vec3( 0.74, 0.47, 0.19 ), vec3( 0.95, 0.3, 0.34 ), w * 0.5 ) * mix( 0.62, 0.3, step( 0.001, lookDeckel ) ); gl_FragColor = vec4( gold * k * 0.6 + mix( vec3( 1.0, 0.6, 0.2 ), vec3( 1.0, 0.24, 0.45 ), w ) * k * ( 0.07 + 0.16 * w + 0.7 * uFreude ), 0.6 * k ); }'), g, 2);
    for (let i = 0; i < bn; i++) reiter.set([(i / bn) * TAU, ((i * 5) % 7) * 0.95 - 0.4, (i * 0.618) % 1, 1.5 + 0.5 * ((i * 0.37) % 1)], i * 4);
    stelle(b, viele(note.netz, bn, { reiter: [4, reiter] }), haut(b, 'notenreiter', {
      uniforms: L2, pars: 'uniform float uT; uniform float uFreude; varying float vZ;', vpars: `attribute vec4 reiter; ${BAND}`, dunst: 0.2,
      vertex: `float a = reiter.x + uT * 0.05; vZ = reiter.z; vec3 o = band( a, reiter.y, uT ); o.y += uFreude * 2.0 * abs( sin( uT * 4.0 + reiter.x * 9.0 ) );
        vec3 v = normalize( band( a + 0.02, 0.0, uT ) - band( a, 0.0, uT ) ); v.y = 0.0; v = normalize( v ); float w = 0.22 * sin( uT * 1.7 + reiter.x * 5.0 );
        vec3 p = vec3( cos( w ) * hp.x - sin( w ) * hp.y, sin( w ) * hp.x + cos( w ) * hp.y, hp.z ) * reiter.w;
        hp = o + v * p.x + vec3( 0.0, p.y, 0.0 ) + vec3( - v.z, 0.0, v.x ) * p.z; objectNormal = v * objectNormal.x + vec3( 0.0, objectNormal.y, 0.0 ) + vec3( - v.z, 0.0, v.x ) * objectNormal.z;`,
      leuchten: `totalEmissiveRadiance += ( vZ < 0.35 ? ${farben[0]} : vZ < 0.6 ? ${farben[1]} : vZ < 0.85 ? ${farben[2]} : ${farben[3]} ) * ( 0.01 + 0.4 * uFreude );`, rauh: 0.32, metall: 0.6,
      farbe: `diffuseColor.rgb = vZ < 0.35 ? ${farben[0]} : vZ < 0.6 ? ${farben[1]} : vZ < 0.85 ? ${farben[2]} : ${farben[3]};`,
    }), g).name = 'wahrzeichen';
    b.jeBild((t) => { L2.uT.value = t % 3600; L2.uFreude.value = l.freude; });
    strahler(b, l, g, [{ x: 28, y: 28, z: 4, farbe: '#ff6a8a' }, { x: 196, y: 28, z: 4, farbe: '#ffc86a' }, { x: 26, y: 1, z: 252, farbe: '#ffc86a' }, { x: 198, y: 1, z: 252, farbe: '#ff6a8a' }], 0.05);
    // Rosen und Gold regnen bei Applaus
    konfetti(b, l, [[72, 6, 40], [152, 6, 40], [112, 2, 232]], [WEIN, '#ff6f8f', GOLD, CREME], 330, 19, 16);
  });
  // Scheinwerferkreise mit Rosette wandern über Saal, Foyer und Platz
  lichtshow(b, built, l, 'rampe', /* glsl */ `
    float eben = smoothstep( 0.6, 0.95, vN.y );
    for ( int i = 0; i < 9; i++ ) {
      float f = float( i );
      vec2 m = vec2( 112.0 + 62.0 * sin( uT * ( 0.13 + 0.017 * f ) + f * 2.1 ), 40.0 + 25.0 * f + 20.0 * sin( uT * ( 0.19 - 0.013 * f ) + f * 1.3 ) ), q = vP.xz - m;
      float r = length( q ), a = atan( q.y, q.x ) + uT * 0.12, blatt = 7.0 + 1.7 * cos( a * 8.0 );
      float s = 1.0 - smoothstep( blatt - 0.5, blatt + 0.3, r ), kern = 1.0 - smoothstep( 2.4, 2.7, r ), ring = smoothstep( 0.35, 0.1, abs( r - 10.4 ) );
      vec3 farbe = mod( f, 3.0 ) < 0.5 ? vec3( 1.0, 0.62, 0.22 ) : mod( f, 3.0 ) < 1.5 ? vec3( 1.0, 0.22, 0.4 ) : vec3( 0.25, 0.8, 0.8 );
      c += farbe * ( 0.55 * s + 0.35 * kern + 0.5 * ring ) * eben * ( 0.42 + 0.06 * uTakt + 0.3 * uFreude );
    }`);
}
