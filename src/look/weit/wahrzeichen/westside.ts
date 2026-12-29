/** Parkhaus: Taxi-Tornado in der Spirale. Gelbe Taxis, Hütchen und Reifen kreisen durch die Mitte nach oben über das Dach. */
import { flugringe } from './flugringe';
import { BufferGeometry, Color } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { schild } from '../../themes/northside';
import type { Buehne } from '../leben';
import { haut } from '../spektakel/kohPhangan';
import { Form, glied, laune, lichtshow, Netz, riesenhaut, schein, stelle, strahler, TAU, viele, wahrzeichen } from './werkzeug';

const GOLD = '#ffc215', PINK = '#ff4688', CYAN = '#2ff9fb', TINTE = '#172337', WEISS = '#fff0c4';
const MITTE = 84, UNTEN = 6, OBEN = 104;
/** Halbmesser des Trichters in GLSL und hier gleich: schmal durch die Spirale (innen frei bis 26 m), darüber weit offen. */
const TRICHTER = 'float trichter( float h ) { return 5.0 + 11.0 * smoothstep( 4.0, 40.0, h ) + 24.0 * pow( clamp( ( h - 36.0 ) / 68.0, 0.0, 1.0 ), 1.35 ); }';

function taxi(f: Form): void {
  f.quader(0, 0, 0, 1.08, 0.42, 2.5, GOLD, 0.3, 0.3);
  f.quader(0, 0.68, -0.2, 0.92, 0.42, 1.35, (u) => (u < 0.32 ? GOLD : '#27405e'), 0.24, 0.4);
  f.quader(0, 1.2, -0.2, 0.42, 0.17, 0.22, WEISS, 1.5, 0.3);
  for (const s of [-1, 1]) {
    f.kugel(s * 0.7, 0.08, 2.46, 0.24, 0.2, 0.12, WEISS, 1.8, 6, 8).kugel(s * 0.74, 0.08, -2.46, 0.24, 0.16, 0.1, '#ff2a3a', 1.6, 6, 8);
    for (let i = 0; i < 6; i++) f.quader(s * 1.08, 0.02 + (i % 2 ? 0.1 : -0.1), -1 + i * 0.4, 0.03, 0.1, 0.2, TINTE, 0, 0.2);
    for (const z of [-1.5, 1.5]) f.lage(s * 1, -0.4, z, 0, Math.PI / 2).reif(0, 0, 0, 0.32, 0.17, '#11151f', 0, 14, 7).lage();
  }
}
function huetchen(f: Form): void {
  f.rohr([[0, -0.9, 0, 0.75], [0, 0.2, 0, 0.45], [0, 1.2, 0, 0.14]], (u) => (Math.floor(u * 5) % 2 ? WEISS : '#ff6a1e'), 0.35, { n: 15, m: 12 }).quader(0, -0.95, 0, 0.95, 0.12, 0.95, '#ff6a1e', 0.25);
}

export function wahrzeichenWestside(b: Buehne, built: BuiltLevel): void {
  const l = laune(b), w = { value: 0 };
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, ['#ffc215', '#2ff9fb']);
    const auf = { value: 0 };
    let kreis = 0, steig = 0;
    /** Schar gleicher Stücke auf Spiralbahnen: Winkel und Höhe rechnet der Vertexshader. */
    const schar = (name: string, n: number, gross: number, bau: (f: Form) => void, streu: number): void => {
      const f = new Form();
      bau(f);
      const bahn = new Float32Array(n * 4), dreh = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const z = (k: number): number => { const s = Math.sin(i * 12.9898 + k * 78.233 + streu) * 43758.5453; return s - Math.floor(s); };
        bahn.set([z(1) * TAU, 0.75 + 0.5 * z(2), (i + 0.6 * z(3)) / n, (z(4) - 0.5) * 7], i * 4);
        dreh.set([(z(5) - 0.5) * 1.3, (z(6) - 0.5) * 2.2, 0.25 + z(7), gross * (0.8 + 0.5 * z(8))], i * 4);
      }
      const m = haut(b, name, {
        uniforms: { uW: w, uAuf: auf }, vpars: `attribute vec4 bahn; attribute vec4 dreh; uniform float uW; uniform float uAuf; ${TRICHTER}`, rauh: 0.32, dunst: 0.3,
        vertex: /* glsl */ `
          float u = fract( bahn.z + uAuf ), h = ${UNTEN.toFixed(1)} + ${(OBEN - UNTEN).toFixed(1)} * u, a = bahn.x + uW * bahn.y * ( 1.25 - 0.5 * u );
          float r = trichter( h ) + bahn.w, s = dreh.w * smoothstep( 0.0, 0.06, u ) * ( 1.0 - smoothstep( 0.92, 1.0, u ) ) * ( 0.62 + 0.5 * u );
          float p = dreh.x + 0.3 * sin( uW * dreh.z + bahn.x ), q = dreh.y + uW * 0.35 * ( dreh.z - 0.7 );
          mat3 M = mat3( cos( q ), sin( q ), 0.0, - sin( q ), cos( q ), 0.0, 0.0, 0.0, 1.0 );
          M = mat3( 1.0, 0.0, 0.0, 0.0, cos( p ), sin( p ), 0.0, - sin( p ), cos( p ) ) * M;
          M = mat3( cos( a ), 0.0, - sin( a ), 0.0, 1.0, 0.0, sin( a ), 0.0, cos( a ) ) * M;
          hp = M * hp * s + vec3( ${MITTE.toFixed(1)} - cos( a ) * r, h, ${MITTE.toFixed(1)} + sin( a ) * r );
          objectNormal = M * objectNormal;`,
        leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( vAkt.x + 0.08 );',
      });
      stelle(b, viele(f.netz, n, { bahn: [4, bahn], dreh: [4, dreh] }), m, g).name = 'wahrzeichen';
    };
    schar('taxis', 74, 1.55, taxi, 1);
    schar('huetchen', 60, 1.15, huetchen, 5);
    schar('reifen', 36, 1.5, (f) => f.reif(0, 0, 0, 0.8, 0.36, (_u, v) => (v > 0.42 && v < 0.58 ? WEISS : '#3a4668'), 0.12, 20, 9), 9);

    // --- Konvoi: Taxis jagen in zwei Spuren rund um den Platz, knapp über dem Horizont, mit Lichtspuren hinter sich
    const RING = 'vec3 ring( float a, float q ) { float c = cos( a ), s = sin( a ), k = pow( pow( abs( c ), 6.0 ) + pow( abs( s ), 6.0 ), - 0.16667 ); return vec3( 84.0 + ( 74.0 - 5.0 * q ) * c * k, 10.0 + 3.4 * q + 2.2 * sin( a * 3.0 + q * 2.0 ) + 1.2 * sin( a * 7.0 - q ), 84.0 + ( 74.0 - 5.0 * q ) * s * k ); }';
    const kn = 34, F = new Form(), spur = new Float32Array(kn * 4), jagd = { value: 0 };
    taxi(F);
    for (let i = 0; i < kn; i++) { const q = i % 2; spur.set([(Math.floor(i / 2) / (kn / 2)) * TAU + 0.1 * Math.sin(i * 5.3), q, 1.5 + 0.35 * Math.sin(i * 3.1), i * 1.7], i * 4); }
    stelle(b, viele(F.netz, kn, { spur: [4, spur] }), haut(b, 'konvoi', {
      uniforms: { uJagd: jagd }, vpars: `attribute vec4 spur; uniform float uJagd; ${RING}`, rauh: 0.32, dunst: 0.25,
      vertex: /* glsl */ `
        float d = spur.y > 0.5 ? - 1.0 : 1.0, a = spur.x + uJagd * d;
        vec3 o = ring( a, spur.y ), v = normalize( ring( a + 0.02 * d, spur.y ) - o ), r = normalize( cross( vec3( 0.0, 1.0, 0.0 ), v ) );
        float w = 0.35 * sin( uJagd * 6.0 + spur.w ); vec3 h2 = cross( v, r );
        vec3 q = r * cos( w ) + h2 * sin( w ), n2 = cross( v, q );
        mat3 M = mat3( q, n2, v );
        hp = M * hp * spur.z + o; objectNormal = M * objectNormal;`,
      leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( vAkt.x * 1.3 + 0.12 );',
    }), g).name = 'wahrzeichen';
    const band = new Netz();
    for (let q = 0; q < 2; q++) for (const s of [-1, 1]) band.gitter(260, 1, (u2, v, o) => { o.x = 84; o.y = 10; o.z = 84; o.a = u2; o.b = v; o.d = q; o.e = s; });
    const uB = { uJagd: jagd, uFreude: { value: 0 } };
    stelle(b, band.geo(new BufferGeometry()), schein('spuren', uB, `attribute vec4 akt; uniform float uJagd; varying vec3 vQ; ${RING} void main() { float a = akt.x * 6.28319; vec3 p = ring( a, akt.z ); vec3 t = normalize( ring( a + 0.01, akt.z ) - p ); p += normalize( cross( t, vec3( 0.0, 1.0, 0.0 ) ) ) * akt.w * 1.05; p.y += ( akt.y - 0.5 ) * 0.34 - 0.3; vQ = vec3( a, akt.y, akt.z ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      `uniform float uJagd, uFreude; varying vec3 vQ; void main() { float d = vQ.z > 0.5 ? - 1.0 : 1.0, f = fract( ( vQ.x - uJagd * d ) * d * ${(kn / 2).toFixed(1)} / 6.28319 ); float k = pow( f, 2.5 ) * ( 1.0 - abs( vQ.y - 0.5 ) * 2.0 ); gl_FragColor = vec4( ( vQ.z > 0.5 ? vec3( 1.0, 0.12, 0.3 ) : vec3( 1.0, 0.62, 0.12 ) ) * k * ( 0.9 + uFreude ), 0.0 ); }`), g, 2);
    b.jeBild(() => { jagd.value = (jagd.value + l.dt * (0.19 + 0.3 * l.freude)) % (TAU * 10); uB.uFreude.value = l.freude; });

    // --- Trichter aus Lichtstreifen
    const u = { uW: w, uFreude: { value: 0 }, uTakt: { value: 0 } }, stoff = schein('trichter', u, /* glsl */ `
      attribute vec4 akt; uniform float uW; varying vec3 vQ; varying vec3 vN; varying vec3 vV; ${TRICHTER}
      void main() {
        float h = 0.5 + 106.0 * akt.x, a = akt.y * 6.2832, r = ( trichter( h ) + akt.z ) * ( 1.0 + 0.06 * sin( a * 3.0 + uW * 1.3 + h * 0.12 ) );
        vec3 p = vec3( ${MITTE.toFixed(1)} + 1.8 * sin( h * 0.06 + uW * 0.4 ) + cos( a ) * r, h, ${MITTE.toFixed(1)} + 1.8 * cos( h * 0.05 + uW * 0.33 ) + sin( a ) * r );
        vQ = vec3( akt.xy, akt.w ); vN = vec3( cos( a ), 0.0, sin( a ) ); vV = cameraPosition - p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`, /* glsl */ `
      uniform sampler2D lookNoise; uniform float uW, uFreude, uTakt; varying vec3 vQ; varying vec3 vN; varying vec3 vV;
      void main() {
        float s = vQ.y + vQ.x * 2.6 + vQ.z * 0.37, n = texture2D( lookNoise, vec2( s * 1.0 + uW * ( 0.11 + 0.05 * vQ.z ), vQ.x * 0.6 - uW * 0.02 ) ).g, m = texture2D( lookNoise, vec2( s * 3.0 + uW * 0.23, vQ.x * 1.7 ) ).r;
        float streif = smoothstep( 0.5, 0.78, n * 0.62 + m * 0.44 ), k = pow( abs( dot( normalize( vN ), normalize( vV * vec3( 1.0, 0.0, 1.0 ) ) ) ), 0.7 );
        vec3 c = mix( vec3( 0.1, 0.75, 0.95 ), vec3( 1.0, 0.16, 0.46 ), smoothstep( 0.05, 0.5, vQ.x + 0.2 * ( n - 0.5 ) ) );
        c = mix( c, vec3( 1.0, 0.66, 0.1 ), smoothstep( 0.45, 0.95, vQ.x ) );
        float a = streif * k * smoothstep( 0.0, 0.06, vQ.x ) * ( 1.0 - smoothstep( 0.62, 1.0, vQ.x ) ) * smoothstep( 6.0, 22.0, length( vV ) );
        gl_FragColor = vec4( c * a * ( 0.3 + 0.08 * uTakt + 0.3 * uFreude ), a * 0.1 );
      }`);
    for (const [i, d] of [0, -3.2].entries()) stelle(b, new Netz().gitter(48, 40, (q, v, o) => { o.x = MITTE + Math.cos(v * TAU) * 40; o.y = q * 106; o.z = MITTE + Math.sin(v * TAU) * 40; o.a = q; o.b = v; o.d = d; o.e = i; }).geo(new BufferGeometry()), stoff, g, 2);
    b.jeBild(() => {
      kreis += l.dt * (0.85 + 1.5 * l.freude); steig += l.dt * (0.011 + 0.03 * l.freude);
      w.value = kreis; auf.value = steig % 1; u.uFreude.value = l.freude; u.uTakt.value = l.takt;
    });
    // --- Luftschiff der Taxizentrale kreist über den Hochhäusern
    const h = riesenhaut(b, 0.3), Z = glied(b, h, g, (f) => {
      f.puls = 0.4;
      f.rohr([[0, 0, 17, 0.6], [0, 0, 12, 4.4], [0, 0, 3, 6.4], [0, 0, -7, 5.2], [0, 0, -17, 0.9]], (u2, v) => (Math.abs(v - 0.5) < 0.05 || Math.abs(v) < 0.05 || v > 0.95 ? PINK : u2 > 0.42 && u2 < 0.5 ? TINTE : GOLD), 0.24, { n: 56, m: 36, bezug: [1, 0, 0] });
      for (const a of [0, 1, 2, 3]) f.lage(0, 0, -14, 0, 0, (a * TAU) / 4 + TAU / 8).quader(0, 4.2, 0, 0.3, 3, 2.6, a % 2 ? CYAN : PINK, 0.4, 0.4);
      f.lage().quader(0, -6.9, 3, 1.5, 1.1, 4, TINTE, 0.1).quader(0, -6.7, 3, 1.56, 0.4, 3.7, WEISS, 1.2, 0.2);
    });
    for (const s of [-1, 1]) { const t = schild(['CAB 44'], 13, 3.4, { grund: null, farbe: '#172337', leuchtet: true, px: 48 }); t.position.set(s * 6.55, 0, 2); t.rotation.y = (s * Math.PI) / 2; Z.add(t); }
    b.jeBild((t) => { const a = t * 0.045 + 0.6; h.puls.value = l.takt * 0.6 + l.freude; Z.position.set(MITTE + 92 * Math.cos(a), 62 + 2 * Math.sin(t * 0.4), MITTE + 92 * Math.sin(a)); Z.rotation.set(0, -a, 0.05 * Math.sin(t * 0.5)); });
    strahler(b, l, g, [{ x: 8, y: 4, z: 8, farbe: PINK }, { x: 160, y: 4, z: 8, farbe: CYAN }, { x: 160, y: 4, z: 160, farbe: GOLD }, { x: 8, y: 4, z: 160, farbe: CYAN }], 0.2);
  });
  // Der Wirbel zieht Lichtbahnen über den Asphalt
  const gold = new Color(GOLD), pink = new Color(PINK);
  lichtshow(b, built, l, 'wirbel', /* glsl */ `
    vec2 q = vP.xz - vec2( 84.0 );
    float r = length( q ), a = atan( q.y, q.x ), n = texture2D( lookNoise, vec2( r * 0.02, a * 0.16 ) ).g;
    float s = pow( 0.5 + 0.5 * sin( a * 3.0 + r * 0.16 - uW * 0.9 + n * 2.0 ), 9.0 ), eben = smoothstep( 0.7, 0.95, vN.y );
    c += mix( uPink, uGold, 0.5 + 0.5 * sin( r * 0.08 - uW * 0.4 ) ) * s * eben * ( 0.12 + 0.38 * uFreude ) * ( 1.0 - smoothstep( 60.0, 95.0, r ) );
    c += vec3( 0.1, 0.7, 0.9 ) * exp( - r * 0.09 ) * eben * 0.35;`, 'uniform float uW; uniform vec3 uGold; uniform vec3 uPink;', { uW: w, uGold: { value: gold }, uPink: { value: pink } });
}
