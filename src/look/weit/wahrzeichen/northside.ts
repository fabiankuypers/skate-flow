/** Freibad: Riesenflamingo hinter dem Sprungturm, zwei leuchtende Rutschentürme, schwebende Wassertiere und Wasserlicht im leeren Becken. */
import { flugringe } from './flugringe';
import { CatmullRomCurve3, Group, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { BADWELLEN } from '../eigenheit/badwellen';
import { blickZu, glied, konfetti, laune, lichtshow, riesenhaut, TAU, wahrzeichen, weich, type Form, type Glied } from './werkzeug';

const ROSA = '#ff4f93', HELL = '#ff9cc0', TIEF = '#e02a74', WEISS = '#fff1e4', SCHWARZ = '#1d1a2c', GELB = '#ffc93c', TUERKIS = '#35d6d0', ORANGE = '#ff8330';
export const FLAMINGO = { x: 40, z: -16 } as const;

function schwimmreif(f: Form): void {
  f.puls = 0.5;
  // Reifen mit Nähten: helle Bahnen wie bei aufblasbaren Tieren
  f.lage(0, 3.6, 0, Math.PI / 2).reif(0, 0, 0, 10.4, 4, (u, v) => (Math.abs(((u * 12) % 1) - 0.5) > 0.47 || Math.abs(v - 0.25) < 0.016 ? HELL : ROSA), 0.2, 96, 28, 0.88);
  f.lage();
  // Flügel aus drei Lagen
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    f.lage(s * (11.6 + i * 0.9), 6 - i * 0.4, -1.5 - i * 2.4, 0.1 - i * 0.1, s * 0.16, s * (-0.5 + i * 0.13));
    f.kugel(0, 1.5 - i * 0.2, 0, 1.25, 3.7 - i * 0.5, 6.2 - i * 0.8, i === 1 ? HELL : i === 2 ? TIEF : ROSA, 0.22, 18, 22);
  }
  // Schwanz
  for (let i = -2; i <= 2; i++) { f.lage(i * 1.7, 7.4 + (2 - Math.abs(i)) * 0.8, -11.5, 0.75, i * 0.22, i * -0.12); f.kugel(0, 1.7, 0, 1.3, 3.8, 1.5, i % 2 ? HELL : ROSA, 0.24); }
  f.lage();
}

function hals(f: Form): void {
  f.puls = 0.5;
  const P: Glied[] = [[0, 0, 0, 3.6], [0, 4, 2.4, 3.1], [0, 8.6, 2.6, 2.55], [0, 13, -0.4, 2.25], [0, 17.4, -2.2, 2.05], [0, 21.4, -0.6, 2], [0, 23.6, 2.6, 2.05]];
  f.rohr(P, (u, v) => (Math.abs(v - 0.5) < 0.018 || Math.abs(((u * 9) % 1) - 0.5) > 0.475 ? HELL : ROSA), (u) => 0.2 + 0.08 * u, { n: 60, m: 26, bezug: [1, 0, 0] });
}

function kopf(f: Form): void {
  f.puls = 0.45;
  f.kugel(0, 0.4, 1, 3.3, 3.15, 3.9, ROSA, 0.26, 24, 32);
  // Schnabel: erst nach vorn, dann der Knick nach unten, schwarze Spitze
  f.rohr([[0, 0.3, 3.6, 1.7, 2.1], [0, 0, 6, 1.45, 1.75], [0, -1.6, 8.4, 1.15, 1.35], [0, -4.1, 9.3, 0.7, 0.8], [0, -5.6, 8.9, 0.22, 0.24]], (u) => (u < 0.14 ? HELL : u < 0.55 ? WEISS : SCHWARZ), (u) => (u < 0.55 ? 0.28 : 0.02), { n: 40, m: 22, bezug: [0, 1, 0] });
  f.puls = 0;
  for (const s of [-1, 1]) {
    f.kugel(s * 2.55, 1.2, 2.5, 0.85, 1.35, 1.3, WEISS, 0.75);
    f.lage(s * 2.95, 1.2, 3.35, 0, s * 0.62, 0).kugel(0, 0, 0, 0.62, 0.92, 0.34, SCHWARZ, 0).kugel(-0.16, 0.32, 0.26, 0.2, 0.26, 0.12, WEISS, 1.2);
    f.lage();
    // Wimpern
    for (let i = 0; i < 3; i++) f.rohr([[s * 3.1, 2.3, 2.2 + i * 0.5, 0.13], [s * 3.7, 2.95 + i * 0.1, 2.1 + i * 0.7, 0.05]], SCHWARZ, 0, { n: 6, m: 6 });
  }
  // Schopf
  for (let i = -1; i <= 1; i++) f.rohr([[0, 3.2, 0.6 + i * 0.6, 0.62], [i * 0.5, 5.2, -0.4 + i * 1.1, 0.45], [i * 1.1, 6.3, -1.6 + i * 1.6, 0.14]], i ? HELL : GELB, 0.4);
}

const TURM: readonly (readonly [number, number, 1 | -1, string, string])[] = [[-14, 24, 1, TUERKIS, ORANGE], [94, 20, -1, GELB, ROSA]];
const HOCH = 25;
/** Mittellinie einer Rutsche: zweieinhalb Windungen um den Turm, dann ein langer Auslauf. */
function rutsche(x: number, z: number, d: 1 | -1, phase: number): CatmullRomCurve3 {
  const P: Vector3[] = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, a = phase + d * u * 2.5 * TAU, r = 5.2 + 1.8 * u; P.push(new Vector3(x + Math.cos(a) * r, HOCH - 1.5 - u * (HOCH - 4.5), z + Math.sin(a) * r)); }
  return new CatmullRomCurve3(P);
}

export function wahrzeichenNorthside(b: Buehne, built: BuiltLevel): void {
  const l = laune(b);
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, ['#ff4f93', '#35d6d0']);
    const h = riesenhaut(b, 0.3);
    // --- Flamingo
    const tier = new Group();
    tier.position.set(FLAMINGO.x, 0, FLAMINGO.z);
    g.add(tier);
    glied(b, h, tier, schwimmreif);
    const H = glied(b, h, tier, hals, 0, 6.2, 8), K = glied(b, h, H, kopf, 0, 24.2, 3.4);
    b.stueck((k) => { k.halo([0, 24, 4], 21, ROSA, 0.24); k.halo([0, 6, 6], 27, ROSA, 0.2); }, tier);
    let hopp = 0, tanz = 0;
    b.jeBild((t) => {
      h.puls.value = 0.5 * l.takt + 1.1 * l.freude;
      tanz += l.dt * (1.1 + 2.6 * l.freude);
      hopp += l.dt * 7;
      tier.position.y = Math.abs(Math.sin(hopp)) * 2.2 * weich(0.25, 0.8, l.freude) + 0.35 * Math.sin(t * 0.8);
      tier.rotation.z = 0.03 * Math.sin(t * 0.7) + 0.07 * l.freude * Math.sin(tanz * 2);
      const s = 1 + 0.02 * Math.sin(t * 1.6) + 0.03 * l.takt * l.freude;
      tier.scale.set(s, 2 - s, s);
      H.rotation.z = 0.07 * Math.sin(tanz) + 0.1 * l.freude * Math.sin(tanz * 2);
      H.rotation.x = 0.05 * Math.sin(t * 0.9) + 0.05 * l.takt * (0.4 + l.freude) + 0.22 * l.mitleid;
      blickZu(K, l, FLAMINGO.x, 30, FLAMINGO.z + 11, 0, 0.85, 0.5);
      K.rotation.z = 0.14 * Math.sin(tanz * 0.8 + 1) + 0.3 * l.mitleid;
    });

    // --- Rutschentürme mit Fahrgästen auf Schwimmreifen
    TURM.forEach(([x, z, d, c1, c2], i) => {
      const bahnen = [rutsche(x, z, d, 0), rutsche(x, z, d, Math.PI)];
      glied(b, h, g, (f) => {
        bahnen.forEach((B, j) => {
          const P = B.getSpacedPoints(80).map((p): Glied => [p.x, p.y, p.z, 1.15]), c = j ? c2 : c1;
          f.puls = 0.9;
          f.rohr(P, (u, v) => (Math.floor(u * 40) % 5 === 0 ? WEISS : v > 0.42 && v < 0.58 ? WEISS : c), (u) => (Math.floor(u * 40) % 5 === 0 ? 0.6 : 0.22), { n: 200, m: 12 });
        });
        f.puls = 0;
        f.rohr([[x, -0.1, z, 1.1], [x, HOCH, z, 1.1]], '#28506b', 0.03, { n: 6, m: 14 });
        for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, y = 4 + (q % 4) * 5.2; f.rohr([[x, y, z, 0.2], [x + Math.cos(a) * 5.6, y - 0.6, z + Math.sin(a) * 5.6, 0.2]], '#3d6f86', 0.02, { n: 4, m: 6 }); }
        // Dach wie ein Sonnenschirm
        f.puls = 0.4;
        f.kugel(x, HOCH + 1.6, z, 7.6, 3.2, 7.6, (_u, v) => (Math.floor(v * 16) % 2 ? c1 : WEISS), 0.3, 14, 64);
        f.kugel(x, HOCH + 5.2, z, 1, 1, 1, GELB, 0.9);
      });
      b.stueck((k) => k.halo([x, HOCH - 2, z], 17, c1, 0.18), g);
      const gaeste = Array.from({ length: 6 }, (_, j) => glied(b, h, g, (f) => {
        const c = [ROSA, GELB, TUERKIS, ORANGE, WEISS, '#7a5cff'][(j + i) % 6]!;
        f.lage(0, 0, 0, Math.PI / 2).reif(0, 0, 0, 1.15, 0.5, (u) => (Math.floor(u * 8) % 2 ? c : WEISS), 0.35, 24, 10);
        f.lage().kugel(0, 0.75, 0, 0.52, 0.75, 0.45, ['#e8503a', '#2f6fd0', '#7ad05a'][j % 3]!, 0.12).kugel(0, 1.85, 0, 0.46, 0.5, 0.46, ['#c68d63', '#7a4c32', '#f0c8a8'][j % 3]!, 0.1);
        for (const s of [-1, 1]) f.rohr([[s * 0.5, 1.2, 0, 0.17], [s * 1, 1.9, 0.1, 0.15], [s * 1.15, 2.8, 0.1, 0.13]], ['#c68d63', '#7a4c32', '#f0c8a8'][j % 3]!, 0.1, { n: 6, m: 8 });
      }));
      const p = new Vector3(), q = new Vector3();
      let weg = 0;
      b.jeBild(() => {
        weg += l.dt * (0.085 + 0.1 * l.freude);
        gaeste.forEach((G, j) => {
          const u = (weg * (0.9 + 0.05 * (j % 3)) + j / 6) % 1, B = bahnen[j % 2]!, v = 0.02 + 0.93 * u ** 1.25;
          B.getPointAt(v, p); B.getPointAt(Math.min(1, v + 0.01), q);
          G.position.set(p.x, p.y + 1.25, p.z);
          G.rotation.set(0.25, Math.atan2(q.x - p.x, q.z - p.z), 0);
          G.scale.setScalar(Math.max(0.001, weich(0, 0.05, u) * (1 - weich(0.93, 1, u))));
        });
      });
    });

    // --- Schwebende Wassertiere an langen Leinen
    const ballon = (x: number, y: number, z: number, bau: (f: Form) => void, n: number): void => {
      const G = glied(b, h, g, bau, x, y, z);
      b.jeBild((t) => {
        G.position.y = y + 1.1 * Math.sin(t * 0.55 + n * 1.9) + 1.6 * l.freude * Math.abs(Math.sin(t * 3 + n));
        G.rotation.set(0.1 * Math.sin(t * 0.5 + n), 0.5 * Math.sin(t * 0.21 + n * 2), 0.12 * Math.sin(t * 0.63 + n));
      });
    };
    // Wasserball
    ballon(3, 12.5, -15, (f) => { f.puls = 0.6; f.kugel(0, 0, 0, 5, 5, 5, (u, v) => (u < 0.06 || u > 0.94 ? WEISS : ['#ff4f5e', WEISS, '#2b8cff', GELB, WEISS, TUERKIS][Math.floor(v * 5.999)]!), 0.28, 26, 48); f.rohr([[0, -5, 0, 0.09], [0.6, -14, 0.4, 0.06], [0, -27, 0, 0.06]], WEISS, 0.2, { m: 5 }); }, 1);
    // Riesendonut zum Schwimmen, angebissen
    ballon(78, 12.5, -15, (f) => { f.puls = 0.6; f.lage(0, 0, 0, 0.25, -0.4, 0.2).reif(0, 0, 0, 4.4, 2, (u, v) => (v < 0.5 + 0.06 * Math.sin(u * 40) ? (Math.sin(Math.floor(u * 48) * 91.7 + Math.floor(v * 18) * 37.3) > 0.72 ? [GELB, TUERKIS, WEISS][Math.floor(u * 48) % 3]! : '#ff6fb0') : '#e8a860'), 0.26, 96, 24); f.lage().rohr([[0, -5.6, 0, 0.09], [-0.6, -14, 0.4, 0.06], [0, -28, 0, 0.06]], WEISS, 0.2, { m: 5 }); }, 2);
    // Wal
    ballon(95, 11, 50, (f) => {
      f.puls = 0.5;
      f.rohr([[0, 0.4, 7, 1.4, 1.6], [0, 0, 4.5, 3.3, 3.7], [0, 0, 0, 3.7, 4.1], [0, 0.4, -5, 2.1, 2.3], [0, 1.8, -8.4, 0.9, 0.8]], (_u, v) => (v > 0.33 && v < 0.67 ? WEISS : '#3f8cff'), 0.24, { n: 44, m: 28, bezug: [0, 1, 0] });
      for (const s of [-1, 1]) { f.lage(s * 1.9, 3.4, -9.6, 0.5, s * 0.7, 0).kugel(0, 0, 0, 2, 0.4, 1.1, '#3f8cff', 0.24); f.lage(s * 4.2, -1.4, 1.6, 0, s * 0.3, s * -0.5).kugel(0, 0, 0, 2, 0.4, 1.1, '#2f72e0', 0.24); f.lage().kugel(s * 3.35, 1, 4.6, 0.5, 0.62, 0.5, SCHWARZ).kugel(s * 3.65, 1.25, 4.85, 0.2, 0.22, 0.2, WEISS, 1); }
      f.rohr([[0, -4, 0, 0.09], [0.6, -14, 0.4, 0.06], [0, -26, 0, 0.06]], WEISS, 0.2, { m: 5 });
    }, 3);
    // Krabbe
    ballon(-15, 11, 53, (f) => {
      f.puls = 0.5;
      f.kugel(0, 0, 0, 5, 3, 3.6, '#ff5338', 0.26, 20, 32);
      for (const s of [-1, 1]) {
        f.rohr([[s * 1.4, 2.4, 1.6, 0.3], [s * 1.7, 4.4, 2, 0.26]], '#ff5338', 0.2).kugel(s * 1.75, 5, 2.1, 0.95, 0.95, 0.95, WEISS, 0.7).kugel(s * 1.75 + 0.6, 5.1, 2.6, 0.4, 0.5, 0.4, SCHWARZ);
        f.rohr([[s * 4.4, 0.6, 1, 0.8], [s * 7, 2.4, 1.6, 0.7], [s * 7.6, 4.6, 1.8, 0.8]], '#ff6d4a', 0.24).kugel(s * 7.2, 6.4, 1.8, 1, 1.9, 0.9, '#ff5338', 0.26).kugel(s * 8.7, 6, 1.8, 0.7, 1.4, 0.7, '#ff5338', 0.26);
        for (let i = 0; i < 3; i++) f.rohr([[s * 3.8, -1.2, -1.4 + i * 1.3, 0.5], [s * 6.2, -1.8, -1.8 + i * 1.7, 0.4], [s * 6.9, -3.8, -2 + i * 1.8, 0.16]], '#ff6d4a', 0.22);
      }
      f.rohr([[0, -3, 0, 0.09], [0.6, -12, 0.4, 0.06], [0, -25, 0, 0.06]], WEISS, 0.2, { m: 5 });
    }, 4);
    // Badeente mit Sonnenbrille
    ballon(14, 10.5, 88, (f) => {
      f.puls = 0.5;
      f.kugel(0, 0, 0, 4.6, 3.6, 6, GELB, 0.3, 20, 30).kugel(0, 4.9, 3, 3.3, 3.2, 3.3, GELB, 0.32, 18, 26).rohr([[0, 1.4, -4.6, 1.7], [0, 3.4, -6.6, 1], [0, 4.6, -7.2, 0.25]], GELB, 0.3);
      f.rohr([[0, 4.4, 5.6, 1.5, 0.8], [0, 4.3, 7.2, 1.3, 0.5]], ORANGE, 0.45, { n: 8, m: 16, bezug: [1, 0, 0] });
      f.quader(0, 5.8, 5.9, 2.5, 0.2, 0.3, SCHWARZ, 0.05);
      for (const s of [-1, 1]) f.quader(s * 1.3, 5.5, 6, 1.05, 0.75, 0.32, SCHWARZ, 0.06).quader(s * 1.3 - 0.35, 5.8, 6.3, 0.3, 0.16, 0.06, WEISS, 1).kugel(s * 4.3, 0.6, -0.4, 0.9, 1.9, 3.6, '#ffb21f', 0.28);
    }, 5);
    // Krake mit wedelnden Armen
    ballon(66, 11, 88, (f) => {
      f.puls = 0.6;
      f.kugel(0, 2.2, 0, 4.2, 4.4, 4, '#9a5cff', 0.3, 22, 30);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), q = Math.sin(a); f.rohr([[c * 2.4, -0.8, q * 2.4, 1.05], [c * 5, -2.4, q * 5, 0.85], [c * 7, -1, q * 7, 0.6], [c * 7.6, 1.2 + (i % 2), q * 7.6, 0.28]], (u) => (Math.floor(u * 7) % 2 ? '#b98bff' : '#9a5cff'), 0.28, { n: 22, m: 12 }); }
      for (const s of [-1, 1]) f.kugel(s * 1.6, 3, -3.5, 1.05, 1.3, 0.7, WEISS, 0.8).kugel(s * 1.5, 2.9, -4.1, 0.5, 0.7, 0.3, SCHWARZ);
      f.rohr([[-1.3, 1, -3.9, 0.22], [0, 0.4, -4.1, 0.26], [1.3, 1, -3.9, 0.22]], ROSA, 0.8, { n: 12, m: 8 });
    }, 6);
    konfetti(b, l, [[20, 1, -2], [60, 1, -2], [40, 12, -4]], [ROSA, HELL, GELB, TUERKIS, WEISS], 330, 21, 13);
  });
  // Wasserlicht: Im leeren Becken schwimmt nur noch das Licht. Jede Landung wirft Ringwellen auf die trockenen Fliesen (eigenheit/northside.ts).
  lichtshow(b, built, l, 'bad', /* glsl */ `
    for ( int i = 0; i < 6; i++ ) {
      vec4 w = uWellen[ i ];
      float a = uT - w.z, r = distance( vP.xz, w.xy );
      if ( w.w <= 0.0 || a < 0.0 || a > 2.6 ) continue;
      float v = r - a * 10.5, berg = exp( - v * v * 1.1 ) + 0.6 * exp( - ( v + 2.6 ) * ( v + 2.6 ) * 1.6 ) + 0.35 * exp( - ( v + 4.8 ) * ( v + 4.8 ) * 2.0 );
      float nass = ( 1.0 - smoothstep( 0.0, 1.5, v ) ) * exp( - a * 1.3 );
      c += ( vec3( 0.35, 1.0, 1.1 ) * berg * 0.75 + vec3( 0.02, 0.32, 0.42 ) * nass * ( 0.4 + netz( vP.xz * 2.4, uT * 3.0 ) ) ) * w.w * exp( - a * 0.9 ) * smoothstep( 24.0, 6.0, r );
    }
    vec2 q = abs( vP.xz - vec2( 40.0, 26.0 ) ) - vec2( 14.0, 10.0 );
    float d = length( max( q, 0.0 ) ), tief = 1.0 - smoothstep( 3.0, 12.0, d );
    float l = netz( vP.xz * 1.9 + vP.y * 0.9, uT * 1.5 );
    float ring = pow( 0.5 + 0.5 * cos( length( vP.xz - vec2( 40.0, 26.0 ) ) * 0.42 - uT * 2.1 ), 10.0 );
    c += vec3( 0.1, 0.75, 0.85 ) * l * ( 0.03 + 0.26 * tief ) * ( 0.8 + 0.4 * uFreude );
    c += mix( vec3( 0.95, 0.12, 0.42 ), vec3( 0.1, 0.7, 0.9 ), 0.5 + 0.5 * sin( uT * 0.5 ) ) * ring * tief * ( 0.1 + 0.4 * uFreude );
    // Rosa Schein des Flamingos an der Turmwand und auf dem Deck davor
    c += vec3( 0.95, 0.16, 0.42 ) * 0.15 * ( 0.75 + 0.25 * uTakt + 0.7 * uFreude ) * exp( - distance( vP, vec3( 40.0, 13.0, 0.0 ) ) * 0.052 );`, 'uniform vec4 uWellen[ 6 ];', { uWellen: { value: BADWELLEN } });
}
