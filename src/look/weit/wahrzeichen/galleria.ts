/** Galleria: Achterbahn unter dem Dach, die durch einen Riesendonut rast, Glasdach mit wandernden Farben, Riesenwaren auf den Läden. */
import { flugringe } from './flugringe';
import { BufferGeometry, CatmullRomCurve3, Matrix4, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { Form, glied, konfetti, laune, lichtshow, Netz, riesenhaut, schein, stelle, TAU, wahrzeichen, type Glied } from './werkzeug';

const ROSA = '#ff4d9d', MINT = '#4fe3c1', GELB = '#ffd04a', SAHNE = '#fff0d6', BLAU = '#3fa2ff', TEIG = '#e0a258', SCHOKO = '#5a2c22', TINTE = '#1b2140', LILA = '#8f5bff';
/** Der Donut hängt schräg, damit man vom Eingang aus durch das Loch sieht; die Bahn fährt etwas unter seiner Mitte hindurch. */
export const DONUT = { x: 64, y: 15.4, z: 50 } as const;

/** Bahn dicht vor den Fassaden, damit die Fahrkamera immer einen Zug sieht: Süden, Osten, zwei Loopings im Norden, Westen, durch den Donut, oben zurück. */
const BAHN: readonly (readonly [number, number, number])[] = [
  [20, 9.8, 90], [40, 11.6, 91], [58, 9.2, 91], [76, 11.8, 91], [96, 9.4, 90.5], [111, 10.4, 86], [118.5, 10, 72], [119, 9.2, 50], [118.5, 10.6, 30], [112, 9.8, 16], [100, 9.4, 12.4],
  [90, 9.3, 11.8], [84, 9.5, 11.6], [79.6, 13.4, 11.1], [84, 17.3, 10.4], [88.4, 13.4, 9.7], [84, 9.5, 9.2], [74, 9.3, 9], [62, 11, 9.4], [50, 9.4, 10.4],
  [44, 9.5, 10.6], [39.6, 13.4, 10.1], [44, 17.3, 9.4], [48.4, 13.4, 8.7], [44, 9.5, 8.2], [32, 9.7, 8.8], [17, 11, 12.6], [10, 12, 26], [12, 13.4, 41], [24, 14.6, 49], [DONUT.x, 14.5, DONUT.z], [86, 15.6, 50],
  [98, 17.6, 53.5], [96, 19.6, 59.6], [82, 20.2, 61.4], [60, 19.4, 60.4], [38, 18.6, 60.6], [20, 15.6, 63], [10.5, 12, 72], [12, 10.2, 84],
];
const N = 960, TEMPO = 17;

interface Gleis { readonly p: Vector3[]; readonly hoch: Vector3[]; readonly vor: Vector3[]; readonly lang: number }
function gleis(): Gleis {
  const B = new CatmullRomCurve3(BAHN.map((q) => new Vector3(...q)), true, 'centripetal'), p = B.getSpacedPoints(N).slice(0, N), lang = B.getLength(), ds = lang / N;
  const roh = p.map((q, i) => { const a = p[(i + N - 4) % N]!, c = p[(i + 4) % N]!; return new Vector3(a.x + c.x - 2 * q.x, a.y + c.y - 2 * q.y, a.z + c.z - 2 * q.z).multiplyScalar(170 / (16 * ds * ds)).add(new Vector3(0, 9.8, 0)); });
  const vor = p.map((q, i) => p[(i + 1) % N]!.clone().sub(p[(i + N - 1) % N]!).normalize()), hoch = roh.map((_, i) => {
    const s = new Vector3();
    for (let k = -9; k <= 9; k++) s.add(roh[(i + k + N) % N]!);
    return s.addScaledVector(vor[i]!, -s.dot(vor[i]!)).normalize();
  });
  return { p, hoch, vor, lang };
}

function wagen(f: Form, i: number): void {
  const c = [ROSA, GELB, MINT, BLAU, LILA, '#ff7a45', ROSA][i % 7]!;
  f.puls = 0.4;
  f.quader(0, 0.75, 0, 1, 0.55, 1.35, c, 0.4, 0.3);
  f.quader(0, 0.35, 0, 1.08, 0.14, 1.42, SAHNE, 0.7, 0.3);
  if (i === 0) { f.kugel(0, 0.85, 1.35, 0.85, 0.5, 0.9, c, 0.45); for (const s of [-1, 1]) f.kugel(s * 0.5, 0.95, 2, 0.24, 0.24, 0.2, SAHNE, 1.4); }
  f.puls = 0;
  for (const s of [-1, 1]) {
    const haut = ['#c68d63', '#7a4c32', '#f0c8a8', '#9a6644'][(i * 2 + (s > 0 ? 1 : 0)) % 4]!, hemd = ['#ffd04a', '#2f6fd0', '#e8503a', '#4fe3c1', '#ffffff'][(i * 3 + (s > 0 ? 2 : 0)) % 5]!;
    f.kugel(s * 0.48, 1.5, 0, 0.36, 0.5, 0.3, hemd, 0.16).kugel(s * 0.48, 2.22, 0, 0.32, 0.36, 0.32, haut, 0.12).kugel(s * 0.48, 2.42, -0.06, 0.34, 0.24, 0.34, ['#2a1c14', '#d8b06a', '#8c3f1e'][i % 3]!, 0.06);
    // Arme hoch
    for (const a of [-1, 1]) f.rohr([[s * 0.48 + a * 0.32, 1.75, 0, 0.11], [s * 0.48 + a * 0.44, 2.4, 0.1, 0.1], [s * 0.48 + a * 0.36, 3, 0.05, 0.1]], haut, 0.12, { n: 6, m: 7 });
  }
}

/** Riesenwaren stehen auf den Dächern der Ladenzeile und drehen sich. */
function burger(f: Form): void {
  f.puls = 0.4;
  f.kugel(0, 0.9, 0, 4.4, 1, 4.4, '#d98a3a', 0.22).kugel(0, 2.1, 0, 4.7, 0.75, 4.7, '#6a3322', 0.16).kugel(0, 3.5, 0, 4.5, 0.55, 4.5, '#ff4d42', 0.3);
  f.lage(0, 2.85, 0, 0, 0.4, 0).quader(0, 0, 0, 4.1, 0.2, 4.1, GELB, 0.4, 0.3).lage();
  f.rohr(Array.from({ length: 49 }, (_, i): Glied => { const a = (i / 48) * TAU, r = 4.6 + 0.5 * Math.sin(a * 9); return [Math.cos(a) * r, 4.1 + 0.25 * Math.sin(a * 9), Math.sin(a) * r, 0.38]; }), '#6fd04a', 0.3, { n: 144, m: 8 });
  f.netz.gitter(16, 40, (u, v, o) => { const a = u * Math.PI * 0.5, b = v * TAU; o.x = Math.sin(a) * Math.sin(b) * 4.7; o.y = 4.3 + Math.cos(a) * 3.1; o.z = Math.sin(a) * Math.cos(b) * 4.7; o.c.set('#e59a45'); o.a = 0.24; o.b = 0.4; }, true);
  for (let i = 0; i < 26; i++) { const a = 0.25 + ((i * 0.618) % 1) * 0.85, b = i * 2.4; f.kugel(Math.sin(a) * Math.sin(b) * 4.74, 4.35 + Math.cos(a) * 3.12, Math.sin(a) * Math.cos(b) * 4.74, 0.2, 0.13, 0.2, SAHNE, 0.6, 5, 6); }
}
function eis(f: Form): void {
  f.puls = 0.4;
  f.rohr([[0, 0, 0, 0.25], [0, 5.5, 0, 2.9]], (u, v) => ((Math.floor(u * 9) + Math.floor(v * 12)) % 2 ? '#e8b060' : '#c98a3c'), 0.24, { n: 36, m: 24, offen: true });
  f.kugel(0, 6.4, 0, 3.3, 2.6, 3.3, ROSA, 0.3).kugel(-0.4, 9.2, 0.2, 2.8, 2.4, 2.8, MINT, 0.3).kugel(0.2, 11.7, 0, 2.2, 2, 2.2, SAHNE, 0.4).kugel(0.2, 14, 0, 0.8, 0.8, 0.8, '#ff2b3a', 0.6);
  f.rohr([[0.2, 14.6, 0, 0.09], [0.7, 15.6, 0, 0.08], [1.5, 16.1, 0, 0.06]], '#57a03a', 0.3);
  f.rohr([[1.4, 10, 0, 0.3], [3.4, 15.6, 0, 0.3]], (u) => (Math.floor(u * 9) % 2 ? '#ff2b3a' : SAHNE), 0.4, { n: 18, m: 10 });
}
function turnschuh(f: Form): void {
  f.puls = 0.4;
  f.rohr([[0, 0.6, -5.4, 0.6, 1.8], [0, 0.6, -2, 0.62, 2.1], [0, 0.6, 2.4, 0.62, 2.5], [0, 0.7, 5.6, 0.6, 1.9]], (_u, v) => (v > 0.4 && v < 0.6 ? ROSA : SAHNE), 0.45, { n: 30, m: 20, bezug: [0, 1, 0] });
  f.rohr([[0, 2, -4.7, 1.5, 1.7], [0, 2.4, -2, 1.9, 1.85], [0, 2.1, 2, 1.45, 2.05], [0, 1.6, 5, 0.75, 1.6]], (u) => (u > 0.78 ? SAHNE : BLAU), 0.28, { n: 34, m: 24, bezug: [0, 1, 0] });
  f.rohr([[0, 3, -3.3, 1.75], [0, 5.4, -3.5, 1.7], [0, 6.7, -3.6, 1.8]], (u) => (u > 0.82 ? SAHNE : BLAU), 0.28, { n: 14, m: 24 });
  for (let i = 0; i < 5; i++) f.rohr([[-1.5, 3.4 + i * 0.12 - i * 0.24, 0.1 + i * 0.95, 0.17], [0, 4 - i * 0.3, 0.4 + i * 0.95, 0.17], [1.5, 3.4 + i * 0.12 - i * 0.24, 0.1 + i * 0.95, 0.17]], SAHNE, 0.8, { n: 10, m: 8 });
  for (const s of [-1, 1]) f.rohr([[s * 1.9, 1.7, -2.8, 0.26], [s * 2.1, 3, -0.6, 0.26], [s * 2.1, 1.7, 2.2, 0.26]], ROSA, 0.7, { n: 14, m: 8 });
}
function radio(f: Form): void {
  f.puls = 1.4;
  f.quader(0, 4, 0, 7.4, 3.6, 1.7, '#e8433f', 0.22, 0.12);
  for (const s of [-1, 1]) f.lage(s * 4.2, 3.5, 1.7).reif(0, 0, 0, 2.2, 0.3, SAHNE, 0.8, 40, 8).kugel(0, 0, 0, 2.1, 2.1, 0.3, TINTE, 0.02).reif(0, 0, 0.25, 1.35, 0.16, MINT, 0.9, 32, 8).kugel(0, 0, 0.2, 0.7, 0.7, 0.42, GELB, 0.8);
  f.lage().quader(0, 5.4, 1.65, 1.7, 0.85, 0.2, TINTE, 0.05).quader(0, 2.9, 1.65, 1.6, 0.9, 0.2, SAHNE, 0.4);
  for (let i = 0; i < 5; i++) f.quader(-1.2 + i * 0.6, 5.1 + ((i * 7) % 4) * 0.12, 1.85, 0.2, 0.3 + ((i * 7) % 4) * 0.13, 0.08, [ROSA, GELB, MINT, BLAU, LILA][i]!, 1.1);
  f.rohr([[-5.6, 7.4, 0, 0.34], [-5.2, 9.3, 0, 0.34], [5.2, 9.3, 0, 0.34], [5.6, 7.4, 0, 0.34]], SAHNE, 0.5, { n: 30, m: 10 });
}

export function wahrzeichenGalleria(b: Buehne, built: BuiltLevel): void {
  const l = laune(b), G = gleis();
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, ['#ff4d9d', '#4fe3c1']);
    const h = riesenhaut(b, 0.46);
    // --- Strecke
    glied(b, h, g, (f) => {
      const quer = G.p.map((_, i) => new Vector3().crossVectors(G.hoch[i]!, G.vor[i]!).normalize()), an = (i: number, s: number, y: number): Vector3 => G.p[i % N]!.clone().addScaledVector(quer[i % N]!, s).addScaledVector(G.hoch[i % N]!, y);
      f.puls = 0.8;
      for (const s of [-0.62, 0.62]) f.rohr(Array.from({ length: N / 2 + 1 }, (_, i): Glied => { const p = an(i * 2, s, 0); return [p.x, p.y, p.z, 0.13]; }), (u) => (Math.floor(u * 36) % 2 ? ROSA : MINT), 1.15, { n: N, m: 6 });
      f.puls = 0;
      f.rohr(Array.from({ length: N / 4 + 1 }, (_, i): Glied => { const p = an(i * 4, 0, -0.62); return [p.x, p.y, p.z, 0.24]; }), TINTE, 0.12, { n: N / 2, m: 7 });
      for (let i = 0; i < N; i += 6) { const a = an(i, -0.62, 0), c = an(i, 0, -0.62), d = an(i, 0.62, 0); f.rohr([[a.x, a.y, a.z, 0.07], [c.x, c.y, c.z, 0.09], [d.x, d.y, d.z, 0.07]], GELB, 0.25, { n: 4, m: 5 }); }
      // Aufhängung an den Dachbindern
      for (let i = 0; i < N; i += 30) { const p = an(i, 0, -0.62), y = 14.4 + 13 * Math.sin((p.z * Math.PI) / 100); if (G.hoch[i]!.y > 0.55) for (const s of [-1.6, 1.6]) { const q = an(i, Math.sign(s) * 0.7, -0.1); f.rohr([[q.x, q.y, q.z, 0.045], [q.x + quer[i]!.x * s * 0.6, y, q.z + quer[i]!.z * s * 0.6, 0.045]], TINTE, 0.2, { n: 2, m: 4 }); } }
    });
    // --- Zug
    const zug = Array.from({ length: 14 }, (_, i) => glied(b, h, g, (f) => wagen(f, i % 7))), M = new Matrix4(), v = new Vector3(), a = new Vector3(), q = new Vector3();
    let weg = 0, tempo = TEMPO;
    b.jeBild(() => {
      h.puls.value = 0.55 * l.takt + 0.8 * l.freude;
      // Bergab schneller, bergauf langsamer, bei Freude Vollgas
      const y = G.p[Math.floor((weg / G.lang) * N) % N]!.y;
      tempo += (TEMPO + (14.5 - y) * 1.1 + 15 * l.freude - tempo) * (1 - Math.exp(-l.dt * 1.8));
      weg = (weg + tempo * l.dt) % G.lang;
      zug.forEach((z, i) => {
        const s = (((weg - (i % 7) * 3.9 - (i > 6 ? G.lang / 2 : 0)) / G.lang) * N + 2 * N) % N, j = Math.floor(s), k = s - j, e = (j + 1) % N;
        z.position.lerpVectors(G.p[j]!, G.p[e]!, k);
        v.lerpVectors(G.vor[j]!, G.vor[e]!, k).normalize(); a.lerpVectors(G.hoch[j]!, G.hoch[e]!, k).normalize(); q.crossVectors(a, v).normalize(); a.crossVectors(v, q);
        z.scale.setScalar(1.25);
        z.quaternion.setFromRotationMatrix(M.makeBasis(q, a, v));
      });
    });
    // --- Riesendonut über dem Brunnen: Zuckerguss mit Nasen, bunte Streusel
    const D = glied(b, h, g, (f) => {
      f.puls = 0.35;
      f.reif(0, 0, 0, 5.7, 2.35, TEIG, 0.24, 96, 30);
      f.netz.gitter(120, 22, (u, v, o) => {
        const w = u * TAU, rand = 1.32 + 0.22 * Math.sin(w * 9) + 0.12 * Math.sin(w * 17 + 1), c = (v - 0.5) * 2 * rand, r = 5.7 + 2.55 * Math.cos(c);
        o.x = r * Math.sin(w); o.y = r * Math.cos(w); o.z = 2.55 * Math.sin(c); o.c.set(ROSA); o.a = 0.42; o.b = 0.5;
      });
      for (let i = 0; i < 110; i++) {
        const w = i * 2.39996, c = (((i * 0.7548) % 1) - 0.5) * 2.2, r = 5.7 + 2.62 * Math.cos(c);
        f.lage(r * Math.sin(w), r * Math.cos(w), 2.62 * Math.sin(c), i * 1.3, i * 0.7, i).rohr([[-0.36, 0, 0, 0.12], [0.36, 0, 0, 0.12]], [GELB, MINT, BLAU, SAHNE, SCHOKO][i % 5]!, 0.6, { n: 2, m: 6 });
      }
      f.lage();
    }, DONUT.x, DONUT.y, DONUT.z);
    // Das Loch zeigt genau in die Flugbahn der Donutkanone (levels/schleudern.ts).
    b.stueck((k) => k.halo([DONUT.x, DONUT.y, DONUT.z], 16, ROSA, 0.24), g);
    // Vier Tragseile: Schlaufen um den Teig, darin dreht er sich, oben am Binder
    b.stueck((k) => {
      for (const w of [-0.95, -0.42, 0.42, 0.95]) {
        const P = (r: number, z: number): [number, number, number] => [DONUT.x + r * Math.sin(w), DONUT.y + r * Math.cos(w), DONUT.z + z];
        k.tube('guss', Array.from({ length: 25 }, (_, i) => P(5.7 + 2.78 * Math.cos((i * TAU) / 24), 2.78 * Math.sin((i * TAU) / 24))), 0.14, 8, '#2a2d33', { cap: false });
        const o = P(8.5, 0);
        k.tube('guss', [o, [DONUT.x + 9.5 * Math.sin(w), 27.5, DONUT.z]], 0.11, 8, '#a9b0b6');
        k.tube('guss', [P(8.35, 0), P(8.95, 0)], 0.3, 10, '#3a3d40');
      }
    }, g);
    b.jeBild((t) => { D.rotation.z = t * 0.24; const s = 1 + 0.02 * l.takt + 0.08 * l.freude; D.scale.set(s, s, s); });

    // --- Riesenwaren auf den Dächern
    ([[burger, 22, 15, -1, 0], [eis, 106, 15, -1, 1], [radio, 22, 15, 101, 2], [turnschuh, 106, 15, 101, 3], [eis, 129.5, 15, 24, 4], [burger, 129.5, 15, 76, 5], [turnschuh, -1.5, 15, 24, 6], [radio, -1.5, 15, 76, 7]] as const).forEach(([bau, x, y, z, i]) => {
      const S = glied(b, h, g, bau, x, y, z);
      glied(b, h, g, (f) => { f.puls = 0.9; f.kugel(0, -0.25, 0, 5, 0.3, 5, TINTE, 0.1, 8, 40).lage(0, -0.2, 0, Math.PI / 2).reif(0, 0, 0, 5.2, 0.16, i % 2 ? MINT : ROSA, 1.4, 48, 6); }, x, y, z);
      const grund = Math.atan2(64 - x, 50 - z);
      b.jeBild((t) => {
        S.rotation.y = bau === radio ? grund + 0.35 * Math.sin(t * 0.4) : t * 0.35 + i;
        const p = bau === radio ? 0.05 * l.takt : 0;
        S.scale.set(1 + p, 1 + 0.03 * Math.sin(t * 2 + i) * l.freude + p, 1 + p);
        S.position.y = y + 0.4 + 0.25 * Math.sin(t * 0.9 + i) + 1.6 * l.freude * Math.abs(Math.sin(t * 5 + i));
      });
    });

    // --- Glasdach: Kacheln zwischen den Bindern, Farben wandern darüber
    const u = { uT: { value: 0 }, uFreude: { value: 0 }, uTakt: { value: 0 } };
    const dach = new Netz().gitter(1, 48, (x, w, o) => { const z = 1 + 98 * w; o.x = 128 * x; o.y = 15.95 + 13 * Math.sin((z * Math.PI) / 100); o.z = z; o.a = o.x; o.b = w; });
    stelle(b, dach.geo(new BufferGeometry()), schein('glasdach', u, 'attribute vec4 akt; varying vec2 vQ; varying vec3 vP; void main() { vQ = akt.xy; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
      uniform float uT, uFreude, uTakt; varying vec2 vQ; varying vec3 vP;
      float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
      void main() {
        vec2 q = vec2( vQ.x / 4.0, vQ.y * 24.0 ), i = floor( q ), f = fract( q );
        float ecke = step( f.x, mod( i.x + i.y, 2.0 ) < 1.0 ? f.y : 1.0 - f.y ), z = h( i + ecke * 7.0 );
        float w = 0.5 + 0.5 * sin( length( vP.xz - vec2( 64.0, 50.0 ) ) * 0.11 - uT * 1.1 + z * 1.6 );
        vec3 c = mix( vec3( 1.0, 0.16, 0.5 ), vec3( 0.12, 0.55, 1.0 ), smoothstep( 0.2, 0.55, w ) );
        c = mix( c, vec3( 1.0, 0.68, 0.16 ), smoothstep( 0.72, 1.0, w ) );
        float d = mod( i.x + i.y, 2.0 ) < 1.0 ? abs( f.x - f.y ) * 0.7 : abs( f.x + f.y - 1.0 ) * 0.7;
        float rand = min( d, min( min( f.x, 1.0 - f.x ), min( f.y, 1.0 - f.y ) ) );
        float a = 0.1 + 0.2 * z + 0.12 * uFreude;
        gl_FragColor = vec4( c * ( a * smoothstep( 0.02, 0.05, rand ) + 0.22 * ( 1.0 - smoothstep( 0.0, 0.05, rand ) ) ), 0.16 * smoothstep( 0.02, 0.05, rand ) );
      }`), g, 1);
    b.jeBild((t) => { u.uT.value = t % 3600; u.uFreude.value = l.freude; u.uTakt.value = l.takt; });
    konfetti(b, l, [[64, 9, 50], [30, 2, 14], [98, 2, 14]], [ROSA, MINT, GELB, BLAU, SAHNE], 330, 9, 15);
  });
  // Spiegelkugellicht: Punkte wandern über Boden, Rampen und Wände
  lichtshow(b, built, l, 'spiegel', /* glsl */ `
    vec3 q = vP - vec3( 64.0, 24.0, 50.0 );
    vec2 w = vec2( atan( q.x, q.z ) + uT * 0.11, atan( q.y, length( q.xz ) ) ) * vec2( 13.0, 17.0 );
    w.x += 0.5 * floor( w.y );
    vec2 i = floor( w ), f = fract( w ) - 0.5;
    float z = fract( sin( dot( mod( i, vec2( 81.6814, 99.0 ) ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float punkt = smoothstep( 0.3, 0.12, length( f ) ) * step( 0.35, z );
    vec3 bunt = z < 0.55 ? vec3( 1.0, 0.2, 0.55 ) : z < 0.75 ? vec3( 0.15, 0.85, 0.75 ) : z < 0.9 ? vec3( 0.25, 0.5, 1.0 ) : vec3( 1.0, 0.72, 0.25 );
    c += bunt * punkt * ( 0.16 + 0.05 * uTakt + 0.3 * uFreude );
    c += vec3( 1.0, 0.22, 0.52 ) * 0.1 * exp( - distance( vP, vec3( 64.0, 6.0, 50.0 ) ) * 0.07 );`);
}
