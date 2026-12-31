/** src/look/weit/spektakel/uluwatu.ts: die beiden Großereignisse dieser Karte: der Himmel ist ein Meer, und die Insel schwimmt weg. */
import { BufferGeometry, Color, Group, InstancedMesh, Matrix4, Points, BufferAttribute, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Kit, P3 } from '../../kit';
import { rng } from '../../noise';
import { lightChain } from '../../ortBau';
import { jukung, strauch } from '../../ortBauBali';
import { SKY_GLSL } from '../../shared';
import { at, bungalow, parasol, warung } from '../../tropenBau';
import { coconut, farCoconut } from '../../tropenFlora';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { abgang, buckel, ereignis, feder, gischt, haut, kugel, kurve, LICHTHAUT_VS, lichthaut, misch, mod, Netz, schaum, schein, stelle, TAU, viele, weich, type Ecke } from './kohPhangan';

const MEER = -0.95;
const C = (h: string): Color => new Color(h);

/** Flosse: flacher, vorn runder Querschnitt entlang einer Mittellinie. P = [x, y, z, halbe Tiefe, Dicke] je Stützstelle. */
function flosse(n: Netz, P: readonly (readonly [number, number, number, number, number])[], schritte: number, faerbe: (u: number, oben: number, o: Ecke) => void): void {
  const T = P.map((p, i) => [i, ...p]);
  n.gitter(schritte, 12, (u, v, o) => {
    const x = u * (P.length - 1), w = v * TAU, zu = u === 0 || u === 1 ? 0.02 : 1, t = Math.max(0, kurve(T, x, 5)) * zu, tief = Math.max(0, kurve(T, x, 4)) * zu;
    o.x = kurve(T, x, 1); o.y = kurve(T, x, 2) + Math.sin(w) * t; o.z = kurve(T, x, 3) + Math.cos(w) * tief;
    faerbe(u, Math.sin(w), o);
  }, true);
}

/** Schuppen und Schilde: Zellmuster, Fuge dunkel. Liefert Fuge (x) und Zufall je Zelle (y). */
const ZELLEN = /* glsl */ `
  vec2 zellen( vec2 p ) {
    vec2 g = floor( p ), f = fract( p ), id = g;
    float a = 9.0, b = 9.0;
    for ( int i = -1; i <= 1; i++ ) for ( int j = -1; j <= 1; j++ ) {
      vec2 z = vec2( float( i ), float( j ) ), h = 0.5 + 0.32 * sin( 6.2832 * vec2( lkHash( g + z ), lkHash( g + z + 5.3 ) ) );
      float d = length( z + h - f );
      if ( d < a ) { b = a; a = d; id = g + z; } else b = min( b, d );
    }
    return vec2( b - a, lkHash( id + 2.7 ) );
  }
`;

// --- Der Himmel ist ein Meer ------------------------------------------------------------------------------------------------------

/** Netz aus Licht, wie auf dem Grund eines Schwimmbeckens. */
const LICHTNETZ = /* glsl */ `
  float lichtnetz( vec2 p, float t ) {
    vec2 w = texture2D( lookNoise, p * 0.011 + t * 0.006 ).rg * 5.0;
    float a = texture2D( lookNoise, ( p + w ) * 0.034 + vec2( t * 0.011, - t * 0.008 ) ).g, b = texture2D( lookNoise, ( p.yx - w ) * 0.031 + vec2( - t * 0.009, t * 0.012 ) ).g;
    float l = 1.0 - smoothstep( 0.0, 0.085, abs( a - b ) );
    return l * l + 0.25 * ( 1.0 - smoothstep( 0.0, 0.25, abs( a - b ) ) );
  }
`;

function himmelsmeer(b: Buehne, built: BuiltLevel): () => void {
  const U = { uT: { value: 0 }, uAn: { value: 0 }, uHoehe: { value: 120 }, uPuls: { value: 0 }, uFahrer: { value: new Vector3() }, uOrt: { value: new Vector3() }, uSchwarm: { value: new Vector3() } }, OBEN = 112;

  // Wasserdecke mit Lichtnetz, darunter blaues Wasser als Kuppel vor dem Himmel
  const decke = new Netz().gitter(20, 48, (u, v, o) => { const w = v * TAU, r = 760 * u * u; o.x = Math.sin(w) * r; o.y = 0; o.z = Math.cos(w) * r; o.a = u; }, true);
  stelle(b, decke.geo(new BufferGeometry()), schein('decke', U, `uniform vec3 uFahrer; uniform float uHoehe, uT; varying vec3 vP; attribute vec4 akt; varying float vU;
    void main() { vU = akt.x; vP = position + vec3( uFahrer.x, uHoehe, uFahrer.z ); vP.y += 0.9 * sin( vP.x * 0.05 + uT * 0.5 ) + 0.8 * sin( vP.z * 0.062 - uT * 0.4 ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); gl_Position.z = min( gl_Position.z, 0.99995 * gl_Position.w ); }`, /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uAn;
    varying vec3 vP;
    varying float vU;
    ${SKY_GLSL}
    ${LICHTNETZ}
    void main() {
      vec3 v = normalize( vP - cameraPosition );
      float l = lichtnetz( vP.xz * 0.5, uT * 0.8 ), n = texture2D( lookNoise, vP.xz / 170.0 + uT * 0.006 ).g, so = pow( max( 0.0, dot( v, lookSunDir ) ), 9.0 );
      vec3 c = mix( vec3( 0.02, 0.3, 0.42 ), vec3( 0.12, 0.62, 0.68 ), smoothstep( 0.3, 0.7, n ) ) + vec3( 0.55, 0.95, 0.9 ) * l * ( 0.4 + 1.1 * so ) + vec3( 1.0, 0.9, 0.65 ) * so * 0.45;
      float a = uAn * 0.86 * ( 1.0 - smoothstep( 0.55, 1.0, vU ) );
      gl_FragColor = vec4( c * a, a );
    }`), undefined, 1);
  const kuppel = new Netz().gitter(16, 40, (u, v, o) => { const w = v * TAU, h = misch(-0.35, 1.45, u); o.x = Math.sin(w) * Math.cos(h) * 620; o.y = Math.sin(h) * 620; o.z = Math.cos(w) * Math.cos(h) * 620; }, true);
  stelle(b, kuppel.geo(new BufferGeometry()), schein('kuppel', U, 'uniform vec3 uFahrer; varying vec3 vD; void main() { vD = normalize( position ); gl_Position = projectionMatrix * viewMatrix * vec4( position + uFahrer, 1.0 ); gl_Position.z = min( gl_Position.z, 0.99995 * gl_Position.w ); }', /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uAn;
    varying vec3 vD;
    void main() {
      float s = texture2D( lookNoise, vec2( atan( vD.x, vD.z ) * 0.7, uT * 0.01 ) ).g;
      vec3 c = mix( vec3( 0.03, 0.27, 0.4 ), vec3( 0.1, 0.55, 0.62 ), smoothstep( - 0.1, 0.7, vD.y ) ) + vec3( 0.1, 0.28, 0.26 ) * smoothstep( 0.45, 0.75, s ) * smoothstep( 0.0, 0.5, vD.y );
      float a = uAn * 0.72 * smoothstep( - 0.3, 0.02, vD.y );
      gl_FragColor = vec4( c * a, a );
    }`), undefined, -1);
  // Lichtnetze auf allen Fahrflächen
  stelle(b, lichthaut(built), schein('lichtnetz', U, LICHTHAUT_VS, /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uAn;
    varying vec3 vP;
    varying vec3 vN;
    ${LICHTNETZ}
    void main() {
      float l = lichtnetz( vP.xz * 2.1 + vP.y * vec2( 1.1, 0.7 ), uT * 1.1 ), d = distance( vP, cameraPosition );
      gl_FragColor = vec4( vec3( 0.5, 0.95, 0.85 ) * l * uAn * 0.17 * ( 0.35 + 0.65 * max( 0.0, normalize( vN ).y ) ) * ( 1.0 - smoothstep( 28.0, 85.0, d ) ), 0.0 );
    }`), undefined, 2);
  // Schräge Lichtbahnen von der Wasserdecke
  const sr = rng(55), sn = new Netz();
  for (let i = 0; i < 22; i++) { const x = (sr() - 0.5) * 230, z = (sr() - 0.5) * 230, br = 3 + sr() * 8, ph = sr() * TAU; sn.gitter(1, 1, (u, v, o) => { o.x = x; o.y = u; o.z = z; o.a = v * 2 - 1; o.b = br; o.d = ph; o.e = 0; }); }
  stelle(b, sn.geo(new BufferGeometry()), schein('bahnen', U, /* glsl */ `
    attribute vec4 akt;
    uniform vec3 uFahrer;
    uniform float uHoehe, uT;
    varying vec3 vQ;
    void main() {
      // Jede Bahn steht fest in der Welt. Erst 115 m vom Fahrer entfernt, wenn sie längst verblasst ist, wechselt sie auf die andere Seite.
      vec3 d = normalize( vec3( 0.42, 1.0, 0.24 ) );
      vec2 m = mod( position.xz - uFahrer.xz + 115.0, 230.0 ) - 115.0;
      float rand = 1.0 - smoothstep( 70.0, 108.0, max( abs( m.x ), abs( m.y ) ) );
      m += uFahrer.xz;
      vec3 p = vec3( m.x + 3.0 * sin( uT * 0.12 + akt.z ), - 5.0, m.y ) + d * position.y * ( uHoehe + 5.0 );
      p += normalize( cross( d, p - cameraPosition ) ) * akt.x * akt.y * ( 1.25 - 0.5 * position.y );
      vQ = vec3( akt.x, position.y, ( 0.5 + 0.5 * sin( uT * 0.7 + akt.z * 3.0 ) ) * smoothstep( 6.0, 26.0, distance( p.xz, cameraPosition.xz ) ) * rand );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`, /* glsl */ `
    uniform float uAn;
    varying vec3 vQ;
    void main() { float r = 1.0 - vQ.x * vQ.x; gl_FragColor = vec4( vec3( 0.5, 0.95, 0.88 ) * r * r * vQ.z * smoothstep( 0.0, 0.25, vQ.y ) * uAn * 0.17, 0.0 ); }`), undefined, 7);

  // Tiere. akt: a = Wellengang zum Schwanz, b = Flügelschlag mit Vorzeichen, d = Art (0 Wal, 1 Manta, 2 Schildkröte), e = Muster
  const tier = haut(b, 'tiere', {
    rauh: 0.42, korn: 4, uniforms: U, pars: 'uniform float uT;\nuniform float uPuls;\nvarying float vPh;', vpars: 'attribute vec2 sa;', dunst: 0.35, fpars: `${ZELLEN}\n${LICHTNETZ}`,
    vertex: /* glsl */ `
      vPh = sa.x;
      float t = uT * sa.y + sa.x, f = abs( akt.y ), k = sign( akt.y );
      if ( akt.z < 0.5 ) {
        hp.y += akt.x * akt.x * 2.3 * sin( t - akt.x * 2.6 ) + 0.25 * sin( t + 1.2 ) + f * f * 1.5 * sin( t - 1.0 - f );
        objectNormal.z += akt.x * 0.5 * cos( t - akt.x * 2.6 ) * objectNormal.y;
      } else if ( akt.z < 1.5 ) {
        float s = sin( t - f * 1.25 ), c = cos( t - f * 1.25 );
        hp.y += 0.52 * f * f * s + 0.05 * sin( t + 2.0 ) + akt.x * 0.1 * sin( t - akt.x * 3.0 );
        hp.x *= 1.0 - 0.1 * f * s * s;
        objectNormal.x -= k * objectNormal.y * f * s * 0.9;
      } else {
        float s = sin( t ), w = f * ( 0.62 * s + 0.1 );
        hp.y += w * 1.25; hp.z -= f * 0.5 * cos( t ); objectNormal.x -= k * objectNormal.y * 0.5 * s * f;
      }`,
    farbe: /* glsl */ `
      if ( vAkt.z < 0.5 ) {
        // Kehlfurchen, helle Flecken und Seepocken
        float furche = smoothstep( 0.35, 0.95, abs( sin( vRuhe.x * 7.5 ) ) );
        diffuseColor.rgb *= mix( 1.0, 0.45 + 0.55 * furche, clamp( vAkt.w, 0.0, 1.0 ) );
        float fl = texture2D( lookNoise, vRuhe.zy * 0.09 + vPh ).g;
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.62, 0.62 ), 0.45 * smoothstep( 0.58, 0.66, fl ) * ( 1.0 - clamp( vAkt.w, 0.0, 1.0 ) ) );
      } else if ( vAkt.z < 1.5 ) {
        float fl = texture2D( lookNoise, vRuhe.xz * 0.9 + vPh ).g;
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.02, 0.03, 0.05 ), step( 0.5, vAkt.w ) * smoothstep( 0.6, 0.64, fl ) );
      } else {
        vec2 z = zellen( vRuhe.xz * ( vAkt.w > 0.5 ? 3.1 : 9.0 ) );
        float s = smoothstep( 0.03, 0.12, z.x );
        diffuseColor.rgb *= ( 0.6 + 0.75 * z.y ) * mix( vAkt.w > 0.5 ? 0.22 : 1.9, 1.0, s );
      }`,
    leuchten: /* glsl */ `{
      // Lichtnetz läuft über die Rücken
      vec3 wn = normalize( vLookN );
      totalEmissiveRadiance += diffuseColor.rgb * 0.16 + vec3( 0.35, 0.75, 0.7 ) * lichtnetz( vLookP.xz * 0.9 + vLookP.y * 0.4, uT * 2.0 ) * max( 0.0, wn.y ) * 0.3;
    }`,
  });

  // Buckelwal, 14 m
  const wal = new Netz(), RUECKEN = C('#1d3a4e'), BAUCH = C('#dfe8e4');
  const WP = [[0, 7.0, 0.25, 0.2, 0], [0.05, 6.6, 0.8, 0.55, 0], [0.16, 5.4, 1.35, 1.05, -0.05], [0.32, 3.2, 1.75, 1.6, -0.1], [0.48, 0.6, 1.72, 1.6, 0], [0.64, -2, 1.2, 1.2, 0.1], [0.8, -4.4, 0.62, 0.72, 0.2], [0.92, -6, 0.28, 0.42, 0.28], [1, -6.9, 0.12, 0.22, 0.3]];
  wal.gitter(32, 24, (u, v, o) => {
    const w = v * TAU, s = Math.sin(w), c = Math.cos(w), zu = u === 0 || u === 1 ? 0.05 : 1, unten = weich(0.15, -0.35, c + 0.12 * Math.sin(u * 30));
    o.z = kurve(WP, u, 1); o.x = Math.sign(s) * Math.abs(s) ** 0.88 * kurve(WP, u, 2) * zu; o.y = kurve(WP, u, 4) + c * kurve(WP, u, 3) * zu + (c > 0 ? 0.24 * Math.exp(-(((u - 0.63) / 0.045) ** 2)) * weich(0.7, 1, c) * 2.2 : 0);
    o.c.copy(RUECKEN).lerp(BAUCH, unten * weich(0.95, 0.6, u)); o.a = u; o.b = 0; o.d = 0; o.e = unten * weich(0.62, 0.5, u);
  }, true);
  for (const e of [-1, 1]) {
    flosse(wal, [[e * 1.3, -0.7, 2.9, 0.75, 0.24], [e * 2.6, -1.0, 2.3, 0.78, 0.17], [e * 4.0, -1.2, 1.2, 0.6, 0.12], [e * 5.2, -1.25, 0.1, 0.34, 0.07], [e * 5.8, -1.2, -0.6, 0.06, 0.02]], 14, (u, h, o) => { o.c.copy(h > 0 ? RUECKEN : BAUCH).lerp(BAUCH, 0.25); o.z += 0.1 * Math.sin(u * 40) * (o.z > 0 ? 1 : 0); o.a = 0.25; o.b = e * u; o.d = 0; o.e = 0; });
    flosse(wal, [[0, 0.3, -6.5, 0.5, 0.16], [e * 1.2, 0.34, -7.0, 0.72, 0.13], [e * 2.4, 0.4, -7.8, 0.5, 0.08], [e * 3.3, 0.45, -8.7, 0.05, 0.02]], 10, (u, h, o) => { o.c.copy(h > 0 ? RUECKEN : BAUCH); o.a = 1.02; o.b = 0; o.d = 0; o.e = 0; });
    wal.ort = new Matrix4().makeTranslation(e * 1.38, -0.05, 4.9);
    wal.gitter(6, 10, kugel((x, _y, z, o) => { o.c.set(Math.hypot(x - e * 0.8, z) < 0.6 ? '#0a0d10' : '#7f9298'); o.a = 0.15; o.b = 0; o.d = 0; o.e = 0; return 0.15; }), true);
    wal.ort = null;
  }
  // Manta, Halbspannweite 1
  const manta = new Netz();
  manta.gitter(26, 12, (u, v, o) => {
    const x = u * 2 - 1, f = Math.abs(x), w = v * TAU, tief = 0.52 * Math.pow(Math.max(0, 1 - Math.pow(f, 1.25)), 0.8) + 0.004, d = (0.14 * Math.pow(Math.max(0, 1 - f), 1.35) + 0.006) * (u === 0 || u === 1 ? 0.1 : 1), c = Math.cos(w), s = Math.sin(w);
    o.x = x; o.z = -0.34 * Math.pow(f, 1.6) + c * tief + (c > 0 ? 0.06 * Math.exp(-((f / 0.2) ** 2)) : -0.05 * Math.exp(-((f / 0.12) ** 2))); o.y = s * d * (0.75 + 0.35 * c);
    const oben = s > 0.02, fleck = Math.exp(-(((f - 0.24) / 0.12) ** 2) - (((c - 0.45) / 0.3) ** 2));
    o.c.set(oben ? '#14283c' : '#eef3f0'); if (oben && fleck > 0.45) o.c.lerp(C('#e8eeea'), 0.85); if (!oben && f > 0.72) o.c.lerp(C('#3a4c58'), 0.7);
    o.a = 0; o.b = x; o.d = 1; o.e = oben ? 0 : 1;
  }, true);
  for (const e of [-1, 1]) flosse(manta, [[e * 0.15, 0, 0.5, 0.05, 0.05], [e * 0.17, -0.01, 0.62, 0.06, 0.03], [e * 0.13, -0.05, 0.74, 0.03, 0.012]], 6, (_u, _h, o) => { o.c.set('#14283c'); o.a = o.b = o.e = 0; o.d = 1; });
  manta.gitter(12, 6, (u, v, o) => { const w = v * TAU, r = 0.018 * (1 - u) + 0.003; o.x = Math.sin(w) * r; o.y = 0.02 + Math.cos(w) * r; o.z = -0.5 - u * 1.1; o.c.set('#14283c'); o.a = u; o.b = 0; o.d = 1; o.e = 0; }, true);
  // Meeresschildkröte, Panzer 2 lang
  const kroete = new Netz();
  kroete.gitter(12, 20, kugel((x, y, z, o) => { o.a = 0; o.b = 0; o.d = 2; o.e = y > -0.1 ? 1 : 0; o.c.set(y > -0.1 ? '#8a5a22' : '#e8d9a0').lerp(C('#3f5a2a'), y > -0.1 ? 0.35 * Math.abs(x) : 0); return 1 - 0.06 * Math.max(0, -z) * Math.abs(x); }, 0.82, 0.36, 1.0), true);
  kroete.ort = new Matrix4().makeTranslation(0, 0.02, 1.2);
  kroete.gitter(7, 10, kugel((_x, y, _z, o) => { o.a = o.b = 0; o.d = 2; o.e = 0; o.c.set('#5d6f3c').lerp(C('#d8cf92'), weich(0, -0.6, y)); return 0.26; }, 0.85, 0.8, 1.2), true);
  for (const e of [-1, 1]) { kroete.ort = new Matrix4().makeTranslation(e * 0.2, 0.08, 1.33); kroete.gitter(5, 8, kugel((_x, _y, _z, o) => { o.a = o.b = 0; o.d = 2; o.e = 0; o.c.set('#07090a'); return 0.05; }), true); }
  kroete.ort = null;
  for (const e of [-1, 1]) {
    flosse(kroete, [[e * 0.55, -0.02, 0.72, 0.2, 0.08], [e * 1.05, -0.02, 0.78, 0.21, 0.05], [e * 1.6, -0.02, 0.45, 0.17, 0.035], [e * 1.95, -0.02, 0.05, 0.03, 0.01]], 10, (u, h, o) => { o.c.set(h > 0 ? '#5d6f3c' : '#d8cf92'); o.a = 0; o.b = e * u; o.d = 2; o.e = 0; });
    flosse(kroete, [[e * 0.4, -0.04, -0.78, 0.13, 0.05], [e * 0.72, -0.05, -1.05, 0.15, 0.035], [e * 0.95, -0.05, -1.35, 0.03, 0.01]], 6, (u, h, o) => { o.c.set(h > 0 ? '#5d6f3c' : '#d8cf92'); o.a = 0; o.b = e * u * 0.3; o.d = 2; o.e = 0; });
  }
  const herde = (n: Netz, zahl: number, sa: number[]): InstancedMesh => { const m = new InstancedMesh(viele(n, zahl, { sa: [2, new Float32Array(sa)] }), tier, zahl); m.frustumCulled = false; b.group.add(m); return m; };
  const WAL = [[2.1, 5.2, 0, 70, 58, 0.13], [2.9, 3.9, 2.3, 74, 84, -0.062], [1.45, 2.0, 0.42, 92, 58, 0.075]] as const, MA = 9, KR = 8;
  const wale = herde(wal, 3, WAL.flatMap((w, i) => [w[2] * 2, [1.3, 1.2, 1.75][i]!])), mantas = herde(manta, MA, Array.from({ length: MA }, (_, i) => [i * 1.9, 1.5 + (i % 3) * 0.25]).flat()), kroeten = herde(kroete, KR, Array.from({ length: KR }, (_, i) => [i * 2.3, 1.7 + (i % 3) * 0.3]).flat());

  // Fischschwärme: fünf lange Züge kreisen hoch über der Klippe, jeder in einer Farbe, darüber ein dichter Ball. Der Platz um den Fahrer bleibt frei.
  const FI = 720, fr = rng(66), fi = new Netz(), fa = new Float32Array(FI * 4);
  fi.gitter(5, 4, (u, v, o) => { const w = v * TAU, r = Math.sin(Math.min(1, u * 1.02 + 0.02) * Math.PI) ** 0.7; o.x = Math.sin(w) * r * 0.09; o.y = Math.cos(w) * r * 0.2; o.z = 0.5 - u; o.a = u; o.b = Math.cos(w); o.d = 0; o.e = 0; }, true);
  fi.gitter(1, 2, (u, v, o) => { o.x = 0; o.y = (v * 2 - 1) * misch(0.03, 0.24, u); o.z = -0.46 - u * (0.14 + 0.14 * Math.abs(v * 2 - 1)); o.a = 1 + u * 0.3; o.b = 0; o.d = 1; o.e = 0; });
  fi.gitter(1, 1, (u, v, o) => { o.x = 0; o.y = 0.15 + v * 0.13 * Math.sin(u * 2.6 + 0.3); o.z = 0.18 - u * 0.4 - v * 0.08; o.a = 0.5; o.b = 1; o.d = 1; o.e = 0; });
  for (let i = 0; i < FI; i++) fa.set([fr(), fr(), fr(), i < 460 ? 0 : 1], i * 4);
  const fisch = haut(b, 'fische', {
    rauh: 0.25, korn: 0.6, uniforms: U, dunst: 0.35, pars: 'uniform float uT;\nuniform float uAn;\nuniform float uPuls;\nvarying float vS;', vpars: `attribute vec4 fa;\nuniform vec3 uSchwarm;\nuniform vec3 uOrt;\nvec3 bahn( float d ) {
      if ( fa.w > 0.5 ) { float w = fa.x * 6.2832 + ( uT + d ) * 0.42 * ( 1.15 - 0.4 * fa.y ), r = ( 6.0 + 10.0 * fa.y ) * ( 1.0 + 0.14 * sin( w * 3.0 + uT * 0.4 ) ); return uSchwarm + vec3( cos( w ) * r, ( fa.z - 0.5 ) * 15.0 + 3.0 * sin( w * 2.0 + uT * 0.5 ), sin( w ) * r ); }
      float k = floor( fa.x * 5.0 ), j = fract( fa.x * 5.0 ), e = mod( k, 2.0 ) < 0.5 ? 1.0 : -1.0, l = fa.y * 2.0 - 1.0, dick = sqrt( max( 0.0, 1.0 - l * l ) );
      float w = k * 1.2566 + e * ( ( uT + d ) * 0.115 + l * 0.42 ), r = 34.0 + 7.0 * k + dick * 7.0 * ( fa.z - 0.5 ) + 2.5 * sin( w * 4.0 + k ), h = 17.0 + 5.5 * k + dick * 4.5 * ( j - 0.5 ) + 2.6 * sin( w * 3.0 + k * 2.0 );
      return uOrt + vec3( cos( w ) * r, h, sin( w ) * r );
    }`,
    vertex: /* glsl */ `
      float art = fa.w > 0.5 ? 2.0 : mod( floor( fa.x * 5.0 ), 3.0 );
      vS = art;
      vec3 p = bahn( 0.0 ), q = bahn( 0.15 );
      vec3 Z = normalize( q - p ), X = normalize( cross( vec3( 0.0, 1.0, 0.0 ), Z ) ), Y = cross( Z, X );
      float gr = 1.55 * ( 0.75 + 0.5 * fract( fa.y * 17.0 ) ) * smoothstep( fa.z * 0.6, fa.z * 0.6 + 0.4, uAn ) * smoothstep( 4.0, 9.0, distance( p, cameraPosition ) );
      float bieg = akt.x * akt.x * 0.17 * sin( uT * 7.0 + fa.x * 60.0 - akt.x * 3.0 );
      hp.x += bieg;
      hp = p + ( X * hp.x + Y * hp.y + Z * hp.z ) * gr;
      objectNormal = X * normal.x + Y * normal.y + Z * normal.z;`,
    farbe: /* glsl */ `
      float h = vAkt.y, l = vAkt.x;
      vec3 a = vS < 0.5 ? mix( vec3( 1.0, 0.72, 0.02 ), vec3( 0.02, 0.18, 0.75 ), smoothstep( 0.1, 0.2, h ) * step( l, 0.9 ) ) : vS < 1.5 ? mix( vec3( 1.0, 0.28, 0.02 ), vec3( 0.95 ), smoothstep( 0.05, 0.03, abs( abs( l - 0.45 ) - 0.17 ) ) ) : mix( vec3( 0.65, 0.85, 0.9 ), vec3( 0.03, 0.35, 0.6 ), smoothstep( - 0.1, 0.5, h ) );
      float au = distance( vec2( ( 0.5 - vRuhe.z ) * 1.0, vRuhe.y ), vec2( 0.17, 0.035 ) );
      a = vAkt.z < 0.5 ? mix( mix( vec3( 0.01 ), vec3( 1.0 ), smoothstep( 0.022, 0.028, au ) ), a, smoothstep( 0.04, 0.046, au ) ) : a;
      diffuseColor.rgb = a;`,
    leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * 0.3;',
  });
  stelle(b, viele(fi, FI, { fa: [4, fa] }), fisch);

  // Luftblasen: Ring mit Glanzpunkt
  const BL = 420, bp = new Float32Array(BL * 3), bz = new Float32Array(BL), bg = new BufferGeometry();
  for (let i = 0; i < BL; i++) { bp.set([fr() * 90, fr() * 60, fr() * 90], i * 3); bz[i] = fr(); }
  bg.setAttribute('position', new BufferAttribute(bp, 3)); bg.setAttribute('zufall', new BufferAttribute(bz, 1));
  const blasen = new Points(bg, schein('blasen', U, /* glsl */ `
    attribute float zufall;
    uniform vec3 uFahrer;
    uniform vec2 lookView;
    uniform float uT, uAn;
    varying float vA;
    void main() {
      vec3 m = uFahrer - vec3( 45.0, 8.0, 45.0 ), k = vec3( 90.0, 60.0, 90.0 ), p = position + vec3( 1.4 * sin( uT * 1.3 + zufall * 50.0 ), uT * ( 2.6 + 3.0 * zufall ), 1.4 * cos( uT * 1.1 + zufall * 80.0 ) );
      p = mod( p - m, k ) + m;
      vec4 q = viewMatrix * vec4( p, 1.0 );
      float h = ( p.y - m.y ) / 60.0;
      vA = uAn * ( 1.0 - smoothstep( 30.0, 44.0, max( abs( p.x - uFahrer.x ), abs( p.z - uFahrer.z ) ) ) ) * smoothstep( 0.0, 0.08, h ) * smoothstep( 1.0, 0.85, h ) * smoothstep( 3.0, 8.0, - q.z );
      gl_Position = projectionMatrix * q;
      gl_PointSize = ( 0.12 + 0.75 * zufall * zufall * zufall ) * projectionMatrix[ 1 ][ 1 ] * lookView.y / max( 0.1, - q.z );
    }`, /* glsl */ `
    varying float vA;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float r = length( q );
      if ( r > 1.0 ) discard;
      float l = 0.75 * smoothstep( 0.62, 0.95, r ) * smoothstep( 1.0, 0.93, r ) + smoothstep( 0.24, 0.1, length( q - vec2( - 0.36, - 0.4 ) ) ) + 0.35 * smoothstep( 0.2, 0.05, length( q - vec2( 0.42, 0.4 ) ) ) + 0.07;
      gl_FragColor = vec4( vec3( 0.75, 1.0, 0.98 ) * l * vA, l * vA * 0.25 );
    }`));
  blasen.frustumCulled = false; blasen.renderOrder = 8;
  b.group.add(blasen);

  // Oben fährt ein Fischerboot; an seinem Haken hängt ein Skateboard als Köder
  const boot = b.stueck((k) => { jukung(k, at(0, 0, 0, 0), '#efe6d2', '#c9502f', 3, 7, null); });
  boot.scale.setScalar(4.2);
  const koeder = b.stueck((k) => {
    k.wire([0, 62, 0], [0, 4.2, 0], 0, 0.07, '#e8f4f0');
    k.tube('galv', Array.from({ length: 13 }, (_, i): P3 => { const a = -0.4 + (i / 12) * 4.1; return i === 0 ? [0, 4.4, 0] : [Math.cos(a) * 1.05 - 1.05, 1.6 - Math.sin(a) * 1.05, 0]; }), 0.13, 8, '#dfe6e8');
    // Brett: hochgebogene Enden, Achsen, Rollen
    const Q = (t: number, e: number): P3 => [e * 0.62 * (Math.abs(t) > 0.86 ? 0.72 : 1), Math.max(0, Math.abs(t) - 0.68) ** 1.4 * 1.9, t * 2.6];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 - 1, c = ((i + 1) / 14) * 2 - 1; k.quad('cloth', [Q(a, -1), Q(c, -1), Q(c, 1), Q(a, 1)], '#26242b'); const d = (p: P3): P3 => [p[0], p[1] - 0.09, p[2]]; k.quad('paint', [d(Q(a, 1)), d(Q(c, 1)), d(Q(c, -1)), d(Q(a, -1))], i % 4 < 2 ? '#ff5a24' : '#ffd23f'); }
    for (const z of [-1.45, 1.45]) { k.tube('galv', [[-0.62, -0.36, z], [0.62, -0.36, z]], 0.09, 7, '#cfd6d8'); for (const e of [-1, 1]) k.tube('paint', [[e * 0.46, -0.42, z], [e * 0.76, -0.42, z]], 0.24, 14, '#f4efe2'); }
  });
  const ort = new Vector3(), v0 = new Vector3(), v1 = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), M = new Matrix4(), ziel = new Vector3(), los = new Vector3(), kurs = new Vector3(0, 0, 1);
  /** Kreisbahn mit Auf und Ab, Blick entlang der Bahn. gross = Maßstab, neigung = Schräglage in der Kurve. */
  const setze = (m: InstancedMesh, i: number, t: number, bahn: (t: number, o: Vector3) => Vector3, gross: number, neigung: number): void => {
    bahn(t, v0); bahn(t + 0.4, v1);
    Z.subVectors(v1, v0).normalize(); X.set(Z.z, 0, -Z.x).normalize(); Y.crossVectors(Z, X);
    v1.copy(X).multiplyScalar(Math.cos(neigung)).addScaledVector(Y, Math.sin(neigung)); Y.multiplyScalar(Math.cos(neigung)).addScaledVector(X, -Math.sin(neigung));
    const g = Math.max(0.001, gross);
    m.setMatrixAt(i, M.makeBasis(v1.multiplyScalar(g), Y.multiplyScalar(g), Z.multiplyScalar(g)).setPosition(v0));
  };
  b.jeBild((t) => {
    const s = RUMMEL.seit, ab = abgang(3.8), flut = weich(0, 1.3, s) * ab;
    U.uT.value = t; U.uAn.value = flut; U.uPuls.value = RUMMEL.schlag;
    // Die Wasserdecke sinkt herab und schwappt nach
    U.uHoehe.value = OBEN + (1 - Math.min(1.12, feder(s, 2, 3.2))) * 170 + (1 - ab) * 150;
    U.uFahrer.value.set(RUMMEL.x, RUMMEL.y + 0.9, RUMMEL.z); U.uOrt.value.copy(ort);
    U.uSchwarm.value.set(ort.x + Math.sin(t * 0.13) * 46, ort.y + 24 + Math.sin(t * 0.3) * 5, ort.z + Math.cos(t * 0.17) * 40);
    WAL.forEach(([, gross, ph, rad, hoch, tempo], i) => {
      // Der erste Wal zieht gleich zu Beginn über den Fahrer hinweg nach vorn, die beiden anderen kreisen
      if (i === 0) { setze(wale, 0, s, (q, o) => { const w = q * tempo - 0.12; return o.set(los.x + kurs.x * Math.sin(w) * rad - kurs.z * (1 - Math.cos(w)) * rad, los.y + 19 + 6 * weich(3, 12, q) + 1.5 * Math.sin(q * 0.5) + (1 - ab) * 60, los.z + kurs.z * Math.sin(w) * rad + kurs.x * (1 - Math.cos(w)) * rad); }, gross * weich(-0.2, 0.7, s), -0.22); return; }
      const st = ph + s * tempo;
      setze(wale, i, s, (q, o) => { const w = st + (q - s) * tempo; return o.set(ort.x + Math.sin(w) * rad, ort.y + hoch - 34 + 5 * Math.sin(q * 0.35 + ph) + (1 - flut) * 45, ort.z + Math.cos(w) * rad * 0.8); }, gross, tempo > 0 ? 0.2 : -0.2);
    });
    for (let i = 0; i < MA; i++) { const tp = (i % 2 ? -1 : 1) * (0.12 + (i % 3) * 0.02), r = 30 + (i % 4) * 14; setze(mantas, i, t, (q, o) => { const w = q * tp + i * 0.7; return o.set(ort.x + Math.sin(w) * r, ort.y + 13 + (i % 5) * 5 + 3 * Math.sin(q * 0.5 + i) + (1 - flut) * 50, ort.z + Math.cos(w) * r); }, (5.5 + (i % 3) * 2.2) * weich(0.2, 1.8, s - i * 0.12), 0.42 * Math.sign(tp)); }
    for (let i = 0; i < KR; i++) { const tp = (i % 2 ? 1 : -1) * 0.085, r = 20 + (i % 4) * 13; setze(kroeten, i, t, (q, o) => { const w = q * tp + i * 0.9; return o.set(ort.x + Math.sin(w) * r, ort.y + 9 + (i % 4) * 5 + 2 * Math.sin(q * 0.6 + i * 2) + (1 - flut) * 50, ort.z + Math.cos(w) * r); }, (1.9 + (i % 3) * 0.7) * weich(0.4, 2, s - i * 0.12), 0.2 * Math.sign(tp)); }
    wale.instanceMatrix.needsUpdate = mantas.instanceMatrix.needsUpdate = kroeten.instanceMatrix.needsUpdate = true;
    // Köder wippt vor der Nase und haut mit einem Ruck ab, wenn die Zeit um ist
    const zieh = weich(3.5, 0, RUMMEL.dauer - s) * 90, da = weich(2, 4.5, s), wipp = 2.2 * Math.sin(t * 0.8) + 0.8 * RUMMEL.schlag;
    koeder.position.set(ziel.x, ziel.y + (1 - da) * 70 + wipp + zieh, ziel.z);
    koeder.rotation.set(0.12 * Math.sin(t * 0.9), t * 0.5, 0.16 * Math.sin(t * 1.1));
    boot.position.set(ziel.x, U.uHoehe.value - 1.5 + Math.sin(t * 0.9), ziel.z + 4);
    boot.rotation.set(0.05 * Math.sin(t * 0.7), 0.6 + 0.1 * Math.sin(t * 0.2), 0.08 * Math.sin(t));
    boot.visible = koeder.visible = da > 0.01 && ab > 0.01;
  });
  return () => {
    los.set(RUMMEL.x, RUMMEL.y, RUMMEL.z); kurs.set(RUMMEL.dx, 0, RUMMEL.dz);
    // Die Herde kreist dort, wohin der Fahrer schaut
    ort.set(RUMMEL.x + RUMMEL.dx * 55, Math.max(14, RUMMEL.y), RUMMEL.z + RUMMEL.dz * 55);
    ziel.set(RUMMEL.x + RUMMEL.dx * 34 - RUMMEL.dz * 11, Math.max(3, RUMMEL.y) + 9, RUMMEL.z + RUMMEL.dz * 34 + RUMMEL.dx * 11);
  };
}

// --- Die Insel schwimmt weg --------------------------------------------------------------------------------------------------------

/** Schwimmbahnen: Anfang, Kurs. Hinter dem Felsentor nach Süden, oder draußen vor der Riesenwelle nach Westen. */
const KURS: readonly { readonly x: number; readonly z: number; readonly kurs: number; readonly g: number; readonly tief: number }[] = [{ x: -282, z: -196, kurs: 0, g: 1.7, tief: 0.19 }, { x: 165, z: 342, kurs: -Math.PI / 2, g: 1.12, tief: 0 }];

/** Höhe des Panzers über dem Wasser, m. x quer, z längs (Kopf bei +z). */
function panzer(x: number, z: number): number {
  const r = Math.hypot(x / 46, z / 60);
  if (r >= 1) return 2;
  const platt = weich(0.42, 0.2, r);
  return 3 + 33 * misch(Math.pow(1 - Math.pow(r, 2.3), 0.72), 0.905, platt);
}

function inselkroete(b: Buehne): () => void {
  const U = { uT: { value: 0 }, uNass: { value: 1 }, uAn: { value: 1 } }, insel = new Group(), hals = new Group(), kopf = new Group();
  b.group.add(insel);
  insel.add(hals);
  hals.add(kopf);
  const leder = haut(b, 'leder', {
    rauh: 0.5, korn: 9, uniforms: U, pars: 'uniform float uT;\nuniform float uNass;', fpars: ZELLEN, dunst: 0.26,
    // akt: a = 0 Leder, 1 Panzer, 2 Auge; b = Grün, d = Sand, e = Maßstab der Schuppen
    farbe: /* glsl */ `
      float n = texture2D( lookNoise, vRuhe.xz / 31.0 + vRuhe.y / 40.0 ).g, f = texture2D( lookNoise, vRuhe.xz / 5.3 + vRuhe.y / 7.0 ).r;
      if ( vAkt.x < 0.5 ) {
        vec2 z = zellen( vec2( vRuhe.x + vRuhe.y * 0.55, vRuhe.z - vRuhe.y * 0.45 ) * vAkt.w );
        float s = smoothstep( 0.02, 0.14, z.x );
        diffuseColor.rgb *= ( 0.68 + 0.5 * z.y ) * mix( 1.75, 1.0, s ) * ( 0.8 + 0.4 * f );
      } else if ( vAkt.x < 1.5 ) {
        // Hornschilde mit Wachstumsringen, Algen in den Fugen, oben Wiese und Sand
        vec2 z = zellen( vRuhe.xz / vec2( 15.0, 16.5 ) + 0.31 );
        float s = smoothstep( 0.02, 0.1, z.x ), ring = 0.5 + 0.5 * sin( z.x * 46.0 + f * 2.0 );
        vec3 horn = mix( vec3( 0.2, 0.075, 0.02 ), vec3( 0.62, 0.3, 0.07 ), 0.25 + 0.4 * z.y + 0.3 * smoothstep( 0.1, 0.6, z.x ) ) * ( 0.74 + 0.3 * ring ) * ( 0.7 + 0.6 * f );
        horn = mix( vec3( 0.05, 0.1, 0.03 ), horn, s );
        horn = mix( horn, vec3( 0.12, 0.24, 0.07 ), smoothstep( 0.5, 0.66, n ) * 0.7 );
        vec3 sand = vec3( 0.82, 0.66, 0.42 ) * ( 0.86 + 0.28 * f ), gras = mix( vec3( 0.13, 0.24, 0.04 ), vec3( 0.33, 0.4, 0.09 ), f ) * ( 0.7 + 0.6 * n );
        float k = ( n - 0.5 ) * 0.7;
        diffuseColor.rgb = mix( mix( horn, sand, smoothstep( 0.4, 0.5, vAkt.z + k ) ), gras, smoothstep( 0.45, 0.6, vAkt.y + k ) );
        lkRough = 0.85;
      } else if ( vAkt.x < 2.5 ) {
        float w = acos( clamp( normalize( vRuhe ).z, - 1.0, 1.0 ) ), st = 0.5 + 0.5 * sin( atan( vRuhe.y, vRuhe.x ) * 40.0 + f * 3.0 );
        vec3 iris = mix( vec3( 0.95, 0.62, 0.1 ), vec3( 0.5, 0.2, 0.02 ), smoothstep( 0.5, 0.95, w ) * 0.7 + 0.3 * st );
        diffuseColor.rgb = mix( mix( mix( vec3( 0.004 ), iris, smoothstep( 0.5, 0.52, w ) ), vec3( 0.06, 0.02, 0.0 ), smoothstep( 0.92, 0.95, w ) ), vec3( 0.86, 0.82, 0.7 ), smoothstep( 1.02, 1.06, w ) );
        lkRough = 0.05;
      }
      diffuseColor.rgb *= 1.0 - 0.35 * uNass * step( vAkt.x, 1.5 );
      lkRough = mix( lkRough, 0.18, uNass * 0.8 );`,
    leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( vAkt.x > 1.5 ? 0.35 : 0.07 );',
  });
  const LED = C('#4f6b46'), HEL = C('#cbbd84');
  // Panzer mit wulstigem Rand
  const pn = new Netz();
  pn.gitter(54, 80, (u, v, o) => {
    const w = v * TAU, s = Math.sin(w), c = Math.cos(w), rand = 1 + 0.028 * Math.cos(w * 24) * weich(0.75, 1, u);
    if (u <= 0.86) { const r = u / 0.86; o.x = s * r * 46 * rand; o.z = c * r * 60 * rand; o.y = panzer(o.x / rand, o.z / rand) + 1.1 * Math.sin(o.x * 0.21 + 1) * Math.sin(o.z * 0.18) * weich(0.4, 0.6, r); o.b = weich(0.62, 0.36, r); o.d = weich(0.8, 0.6, r); }
    else { const q = (u - 0.86) / 0.14, a = q * 2.7; o.x = s * (46 + Math.sin(a) * 4.5) * rand; o.z = c * (60 + Math.sin(a) * 4.5) * rand; o.y = 3 - 2.6 * (1 - Math.cos(a)) - q * 3; o.b = 0; o.d = 0; }
    o.a = 1; o.e = 1; o.c.set('#ffffff');
  }, true);
  stelle(b, pn.geo(new BufferGeometry()), leder, insel);

  // Hals und Kopf: Schnabel, Brauen, freundlicher Mundwinkel
  hals.position.set(0, 3, 50);
  const hn = new Netz(), HP = [[0, 0, -8, 15], [1, 2.5, 4, 14], [2, 8, 14, 11.5], [3, 15, 21, 10.2], [4, 20, 27, 9.6]];
  hn.gitter(24, 32, (u, v, o) => { const x = u * 4, w = v * TAU, r = kurve(HP, x, 3) * (1 + 0.035 * Math.sin(u * 46)), y = kurve(HP, x, 1), z = kurve(HP, x, 2), q = weich(0, 3, x) * 0.75; o.x = Math.sin(w) * r * 1.05; o.y = y + Math.cos(w) * r * Math.cos(q) * 0.92; o.z = z - Math.cos(w) * r * Math.sin(q); o.a = 0; o.b = o.d = 0; o.e = 0.42; o.c.copy(LED).lerp(HEL, weich(0.1, -0.7, Math.cos(w))); }, true);
  stelle(b, hn.geo(new BufferGeometry()), leder, hals);
  kopf.position.set(0, 23, 29);
  const kn = new Netz().gitter(44, 56, kugel((x, y, z, o) => {
    const B = (a: number, h: number, c: number, w: number): number => buckel(x, y, z, a, h, c, w);
    let r = 11.5 + 1.8 * B(0, 1, -0.1, 0.7) + 3.4 * B(0, -0.12, 1, 0.42) + 1.3 * (B(0.62, 0.42, 0.65, 0.26) + B(-0.62, 0.42, 0.65, 0.26));
    r -= 1.5 * (B(0.72, 0.13, 0.7, 0.2) + B(-0.72, 0.13, 0.7, 0.2));
    // Maul: Furche, die hinten nach oben läuft
    const mund = Math.exp(-(((y + 0.36 - 0.5 * x * x) / 0.035) ** 2)) * weich(0.1, 0.45, z);
    r -= 1.0 * mund + 0.5 * (B(0.09, 0.08, 1, 0.045) + B(-0.09, 0.08, 1, 0.045));
    o.a = 0; o.b = o.d = 0; o.e = 0.34;
    o.c.copy(LED).lerp(HEL, 0.9 * weich(-0.25, -0.6, y) + 0.55 * B(0, -0.12, 1, 0.45)).multiplyScalar(1 - 0.7 * mund - 0.6 * (B(0.09, 0.08, 1, 0.05) + B(-0.09, 0.08, 1, 0.05)));
    return r;
  }, 0.92, 0.86, 1.22), true);
  stelle(b, kn.geo(new BufferGeometry()), leder, kopf);
  const an = new Netz().gitter(20, 26, kugel((_x, _y, _z, o) => { o.a = 2; o.b = o.d = o.e = 0; o.c.set('#ffffff'); return 2.7; }), true);
  an.ort = new Matrix4().makeTranslation(-0.8, 0.95, 2.3);
  an.gitter(6, 10, kugel((_x, _y, _z, o) => { o.a = 3; o.b = o.d = o.e = 0; o.c.set('#ffffff'); return 0.42; }), true);
  const ag = an.geo(new BufferGeometry());
  const ln = new Netz().gitter(10, 24, (u, v, o) => { const a = u * 1.75, w = v * TAU; o.x = Math.sin(a) * Math.sin(w) * 3; o.y = Math.cos(a) * 3; o.z = Math.sin(a) * Math.cos(w) * 3; o.a = 0; o.b = o.d = 0; o.e = 1.1; o.c.copy(LED).lerp(HEL, 0.25); }, true).geo(new BufferGeometry());
  const augen = [-1, 1].map((e) => { const g = new Group(), i = new Group(); g.position.set(e * 7.4, 1.7, 9.2); g.rotation.y = e * 0.72; kopf.add(g); g.add(i); stelle(b, ag, leder, i); return { i, l: stelle(b, ln, leder, g) }; });

  // Paddel
  const vf = new Netz(), hf = new Netz();
  flosse(vf, [[-6, 0, 0, 9, 4.2], [8, 0, 3, 10.5, 3.2], [24, 0, 0, 10, 2.2], [40, 0, -10, 6.5, 1.3], [50, 0, -20, 0.6, 0.3]], 26, (_u, h, o) => { o.a = 0; o.b = o.d = 0; o.e = 0.3; o.c.copy(LED).lerp(HEL, h < 0 ? 0.8 : 0.1); });
  flosse(hf, [[-4, 0, 0, 6, 3], [8, 0, -5, 7.5, 2], [20, 0, -13, 5, 1.2], [27, 0, -20, 0.6, 0.3]], 14, (_u, h, o) => { o.a = 0; o.b = o.d = 0; o.e = 0.34; o.c.copy(LED).lerp(HEL, h < 0 ? 0.8 : 0.1); });
  const vg = vf.geo(new BufferGeometry()), hg = hf.geo(new BufferGeometry());
  const paddel = ([[-1, 1], [1, 1], [-1, 0], [1, 0]] as const).map(([e, vorn]) => { const g = new Group(), m = stelle(b, vorn ? vg : hg, leder, g); m.scale.x = 1; g.position.set(e * (vorn ? 36 : 32), 0, vorn ? 36 : -44); insel.add(g); return { g, e, vorn }; });

  // Auf dem Rücken: Palmen, Strandbar, Hütten, Schirme, Lichterketten
  b.stueck((k: Kit) => {
    const r = rng(31);
    for (let i = 0; i < 40; i++) {
      const a = r() * TAU, d = 0.22 + r() * 0.42, x = Math.sin(a) * d * 46, z = Math.cos(a) * d * 60;
      if (x > -4 && Math.abs(z) < 12 && d < 0.34) continue;
      if (i < 9) coconut(k, x, panzer(x, z) - 0.4, z, 11 + r() * 4, i, undefined, 0.22); else farCoconut(k, x, panzer(x, z) - 0.4, z, 10 + r() * 7, i);
    }
    for (let i = 0; i < 60; i++) { const a = r() * TAU, d = 0.2 + r() * 0.42, x = Math.sin(a) * d * 46, z = Math.cos(a) * d * 60; strauch(k, x, panzer(x, z) - 0.2, z, 2 + r() * 2.4, i, 'broad'); }
    const y = panzer(0, 0);
    warung(k, at(2, y, 4, 90), { w: 9, d: 5, roof: 'thatch', seed: 5 });
    bungalow(k, at(-3, y, -9, 70), { seed: 2, roof: 'thatch' }); bungalow(k, at(-2, y - 0.1, 14, 110), { seed: 4, roof: 'thatch' });
    for (const [x, z] of [[24, -12], [25.5, 2], [24, 16], [-25, 10], [-25, -8]] as const) parasol(k, x, panzer(x, z) - 0.1, z, 2.6, ['#efe6d2', x > 0 ? '#d9743f' : '#2f8f94'], x + z);
    const P: P3[] = [[9, y + 6, -9], [10.5, y + 6.4, 2], [9, y + 6, 14], [-7, y + 6.4, 15], [-9, y + 6.2, 2], [-7, y + 6, -13]];
    for (const p of P) k.tube('bambooPole', [[p[0], y - 1, p[2]], p], 0.12, 6, '#cfae6e');
    P.forEach((p, i) => { lightChain(k, p, P[(i + 1) % P.length]!, 1.2, { gap: 1, every: 3, power: 0.5, halo: 0 }); });
  }, insel);

  // Wasser stürzt vom Rand: erst ein geschlossener Vorhang, dann einzelne Fäden
  const wn = new Netz().gitter(12, 120, (u, v, o) => { const w = v * TAU, r = 1 + 0.028 * Math.cos(w * 24), d = 4.6 + 5 * Math.sqrt(u); o.x = Math.sin(w) * (46 + d) * r; o.z = Math.cos(w) * (60 + d) * r; o.y = 2.6 - u * 9; o.a = u; o.b = v; o.c.set('#ffffff'); }, true);
  wn.gitter(10, 120, (u, v, o) => { const w = v * TAU, r = misch(0.72, 1.06, u); o.x = Math.sin(w) * 46 * r; o.z = Math.cos(w) * 60 * r; o.y = panzer(o.x, o.z) + 0.7 - (r > 0.99 ? 0.2 : 0); o.a = -1 + u; o.b = v; o.c.set('#ffffff'); }, true);
  stelle(b, wn.geo(new BufferGeometry()), schein('vorhang', U, 'attribute vec4 akt; varying vec2 vQ; varying vec3 vP; void main() { vQ = akt.xy; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }', /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uNass, uAn;
    varying vec2 vQ;
    varying vec3 vP;
    ${SKY_GLSL}
    void main() {
      float a = texture2D( lookNoise, vec2( vQ.y * 34.0, vQ.x * 0.9 - uT * 0.55 ) ).g, b = texture2D( lookNoise, vec2( vQ.y * 90.0, vQ.x * 1.7 - uT * 0.9 ) ).r, faden = texture2D( lookNoise, vec2( vQ.y * 5.0, 0.37 ) ).g;
      float menge = mix( smoothstep( 0.5, 0.62, faden ) * 0.62, 1.0, uNass );
      float d = smoothstep( 0.36, 0.66, a * 0.55 + b * 0.3 + menge * 0.34 - 0.1 ) * menge * uAn * ( vQ.x < 0.0 ? 0.62 * smoothstep( - 1.0, - 0.4, vQ.x ) : 1.0 );
      vec3 v = vP - cameraPosition;
      float e = length( v ), f = exp( - ( lookFogDensity * lookFogDensity * e * e * 0.4 + 0.00045 * max( e - 120.0, 0.0 ) ) );
      vec3 c = mix( vec3( 0.5, 0.75, 0.78 ), vec3( 1.0 ), smoothstep( 0.4, 0.62, a ) ) * ( lookSkyHorizon * 0.6 + lookSunGlow * 0.35 );
      gl_FragColor = vec4( mix( lookHaze( v / max( e, 1e-3 ) ), c, f ) * d, d );
    }`), insel, 4);
  const S = schaum(b, 48, 104, 0, insel), G = gischt(b, 11, 700, '#ffffff', 93);
  S.mesh.scale.z = 1.22;

  const p = new Vector3(), QUELLE: readonly (readonly [number, number])[] = [[-58, 30], [58, 30], [-60, -20], [60, -20], [-44, -66], [44, -66]], blick = new Vector3();
  let kurs = KURS[0]!;
  b.jeBild((t) => {
    const s = RUMMEL.seit, k = RUMMEL.takt, ab = abgang(5), hoch = Math.min(1.08, feder(s, 2.5, 3.3)), weg = s * 3.2 + weich(18, 26, s) * 8, sinK = Math.sin(kurs.kurs), cosK = Math.cos(kurs.kurs);
    U.uT.value = t; U.uNass.value = Math.max(weich(9, 3, s), 1 - ab); U.uAn.value = weich(0.1, 0.8, s);
    const zug = Math.sin(k * Math.PI * 0.25), wz = Math.sqrt(kurs.g);
    insel.position.set(kurs.x + sinK * weg, MEER - ((1 - hoch) * 70 + (1 - ab) * 95) * kurs.g + 1.1 * Math.sin(t * 0.7) + 0.5 * RUMMEL.schlag, kurs.z + cosK * weg);
    insel.rotation.set(-0.03 * Math.sin(t * 0.55) + (1 - ab) * 0.22 - (1 - hoch) * 0.1, kurs.kurs, 0.03 * Math.sin(t * 0.43), 'YXZ');
    insel.scale.setScalar(kurs.g);
    insel.updateMatrixWorld(true);
    // Der Kopf kommt zuerst hoch, sucht den Fahrer und nickt im Takt
    blick.lerp(p.set(RUMMEL.x, RUMMEL.y + 1, RUMMEL.z), 0.08);
    insel.worldToLocal(p.copy(blick));
    const w = Math.max(-1.75, Math.min(1.75, Math.atan2(p.x, p.z - 60))), zu = weich(1.6, 4.5, s) * ab, heb = feder(s, 1.7, 3.6);
    hals.rotation.set(0.3 + kurs.tief - 0.36 * heb + 0.05 * Math.sin(t * 0.6) + 0.6 * (1 - ab), w * 0.42 * zu, 0, 'YXZ');
    kopf.rotation.set(-0.1 - kurs.tief + 0.1 * Math.sin(k * Math.PI) * zu - 0.12 * (1 - zu), w * 0.5 * zu, 0.1 * Math.sin(k * Math.PI * 0.5) * zu, 'YXZ');
    const bz = mod(s, 5.2), auf = weich(2, 2.8, s) * (1 - (bz > 4.6 ? Math.sin(((bz - 4.6) / 0.6) * Math.PI) : 0));
    for (const a of augen) { a.l.rotation.x = misch(1.05, -0.62, auf); a.i.rotation.set(-0.05, Math.max(-0.4, Math.min(0.4, w * 0.15)), 0); }
    // Paddelschlag: zieht unter Wasser nach hinten, schwingt über Wasser vor
    for (const { g, e, vorn } of paddel) { const x = k * Math.PI * 0.25 + (vorn ? 0 : Math.PI) + (e > 0 ? 0.5 : 0), hub = Math.sin(x), schub = Math.cos(x); g.rotation.set(0, (e > 0 ? 0 : Math.PI) + e * (0.15 + 0.42 * schub), (vorn ? 0.1 + 0.34 * hub : 0.05 + 0.2 * hub), 'YXZ'); g.scale.z = e > 0 ? 1 : -1; }
    S.kraft.value = weich(0.1, 1.5, s) * misch(0.4, 1, ab) * (0.85 + 0.15 * zug); S.zeit.value = t;
    // Fontänen im Takt, immer zwei gegenüber, jeder vierte Schlag alle
    QUELLE.forEach(([x, z], i) => {
      insel.localToWorld(p.set(x, 0, z)); p.y = MEER;
      const f = mod(k + (i >> 1) * 2, 6) * 0.64, an = s > 4 && ab > 0.9;
      G.ort[i]!.set(p.x, p.y, p.z, an ? f : -1); G.art[i]!.set(33 * wz, 6 * kurs.g, 1.25 * kurs.g, 0.95);
    });
    // Nasenlöcher prusten alle 16 Schläge
    kopf.localToWorld(p.set(0, 6, 17)); G.ort[6]!.set(p.x, p.y, p.z, s > 4 && ab > 0.9 ? mod(k + 6, 16) * 0.64 : -1); G.art[6]!.set(17 * wz, 9 * kurs.g, 1.2 * kurs.g, 0.9);
    // Auftauchen und Abtauchen reißen das Meer auf
    for (let i = 7; i < 11; i++) { const a = (i - 7) * 1.571; insel.localToWorld(p.set(Math.sin(a) * 56, 0, i === 7 ? 88 : Math.cos(a) * 72)); G.ort[i]!.set(p.x, MEER, p.z, ab < 1 ? (1 - ab) * 4.5 : s - 0.1 - (i - 7) * 0.25); G.art[i]!.set(42 * wz, 15 * kurs.g, 1.9 * kurs.g, 1); }
  });
  return () => {
    const n = KURS.map((e) => { const x = e.x + Math.sin(e.kurs) * 45 - RUMMEL.x, z = e.z + Math.cos(e.kurs) * 45 - RUMMEL.z; return (x * RUMMEL.dx + z * RUMMEL.dz) / Math.hypot(x, z); });
    kurs = KURS[n[1]! > n[0]! ? 1 : 0]!;
    blick.set(kurs.x + Math.sin(kurs.kurs) * 300, 0, kurs.z + Math.cos(kurs.kurs) * 300);
  };
}

export function spektakelUluwatu(b: Buehne, built: BuiltLevel): void {
  ereignis(b, 0, () => himmelsmeer(b, built));
  ereignis(b, 1, () => inselkroete(b));
}
