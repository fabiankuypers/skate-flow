/** Kronenturm: Bildwelt des Finales. Licht, Himmel und Beläge; die drei Etagen stehen in kronenturmDress.ts. */
import { BODEN } from '../boden';
import { lichtkegel, type Kegel } from '../weit/lichtbahnen';
import type { LookTheme } from '../theme';
import { glasbruestung, strassen } from '../weit/wahrzeichen/kronenturmStadt';
import { schild } from './northside';
import { istGold } from '../weit/stoffe';
import { himmelLeben } from './kronenhimmelDress';
import { BUERO, DACH, dress, weit } from './kronenturmDress';

export const TURM_THEME: LookTheme = {
  id: 'kronenturm',
  msaaRetina: true,
  sun: { azimuthDeg: 134, elevationDeg: 24, color: '#ffca90', intensity: 4.4 },
  nachtzonen: [[40, 42, 58, 58, 0.26], [34, 36, 74, 64, 0.45]],
  sky: { foto: 'gold', hell: 0.55, zenith: '#28265f', mid: '#a06fb4', horizon: '#ffab78', sunGlow: '#ffeec3', ground: '#6a5a72', clouds: 0.34, cumulus: 0.35, light: 0.645 },
  fogDensity: 0.0024, bodenDunst: 0.5, eckenTag: 1.36, nachthimmel: 1.085,
  bounce: 1.2,
  lampen: 1,
  exposure: 1,
  bild: { tag: 1.15, kontrast: 1.06, satt: 1.09, glanz: 0.07, fuss: 1.17, schatten: '#cddcff', licht: '#fff7ea' },
  fenster: [0.34, 0.95], fensterNacht: [0.52, 1.6],
  surfaces: {
    teakDeck: { boden: BODEN.stadtgarten }, grass: { boden: BODEN.stadtgarten },
    // Glashang: jede Scheibe leicht verkippt, dahinter Decken und Träger in der Tiefe
    dunkelglas: { rough: 0.03, normal: 0.02, metal: 0.45, roughVar: 0.3, env: 1.35, farbe: /* glsl */ `
  a *= vColor.rgb * vec3( 1.0, 1.16, 1.06 );
  if ( abs( lkGn.y ) > 0.3 ) {
    vec2 z = floor( vLookP.xz / vec2( 6.0, 8.0 ) );
    nxy = ( vec2( lkHash( z ), lkHash( z + 7.3 ) ) - 0.5 ) * 1.5;
    vec3 v = normalize( vLookP - cameraPosition );
    vec2 q = vLookP.xz + v.xz / max( 0.25, abs( v.y ) + 0.2 ) * 1.6;
    vec2 g = abs( fract( q / vec2( 3.0, 4.0 ) ) - 0.5 ) * vec2( 3.0, 4.0 );
    float t = max( 1.0 - smoothstep( 0.16, 0.24, g.x ), 1.0 - smoothstep( 0.3, 0.4, g.y ) );
    a *= mix( 0.8 + 0.7 * lkHash( floor( q / vec2( 3.0, 4.0 ) + 0.5 ) ), 0.22, t );
    // Büros darunter: Pendelleuchten, tief darunter Schreibtische mit Bildschirm und Stuhl im Lichtkreis, einzelne Räume schon dunkel. Auf dem Glas liegt Staub, der Regen hat Bahnen gezogen.
    vec2 vz = v.xz / max( 0.25, abs( v.y ) + 0.2 ), q2 = vLookP.xz + vz * 2.4, r2 = floor( q2 / vec2( 18.0, 8.0 ) ), l = ( fract( q2 / vec2( 3.0, 4.0 ) ) - 0.5 ) * vec2( 3.0, 4.0 );
    vec2 q3 = vLookP.xz + vz * 5.4, id = floor( q3 / vec2( 3.0, 4.0 ) ), d = ( fract( q3 / vec2( 3.0, 4.0 ) ) - 0.5 ) * vec2( 3.0, 4.0 );
    float h = lkHash( r2 + 3.1 ), an = step( 0.64, h ), fern = 0.03 + fwidth( q2.x ) + fwidth( q2.y );
    float band = ( 1.0 - smoothstep( 0.75, 0.75 + fern, abs( l.x ) ) ) * ( 1.0 - smoothstep( 0.07, 0.07 + fern, abs( l.y ) ) );
    d += ( vec2( lkHash( id ), lkHash( id + 5.0 ) ) - 0.5 ) * vec2( 0.8, 1.1 );
    float da = step( 0.22, lkHash( id + 9.0 ) ), kreis = exp( - dot( d / vec2( 1.3, 1.1 ), d / vec2( 1.3, 1.1 ) ) );
    float tisch = da * ( 1.0 - smoothstep( 0.8, 0.8 + fern, abs( d.x ) ) ) * ( 1.0 - smoothstep( 0.4, 0.4 + fern, abs( d.y ) ) );
    float stuhl = da * ( 1.0 - smoothstep( 0.22, 0.22 + fern, length( d - vec2( 0.1, 0.78 ) ) ) ), schirm = da * ( 1.0 - smoothstep( 0.28, 0.28 + fern, abs( d.x + 0.1 ) ) ) * ( 1.0 - smoothstep( 0.05, 0.05 + fern, abs( d.y + 0.2 ) ) );
    vec3 raum = mix( vec3( 1.0, 0.5, 0.17 ), vec3( 0.6, 0.72, 0.8 ), step( 0.94, h ) );
    totalEmissiveRadiance += ( 1.0 - t ) * an * ( raum * ( 0.5 * band + ( 0.035 + 0.12 * kreis ) * mix( 1.0, 2.1, tisch ) * ( 1.0 - 0.75 * stuhl ) ) + vec3( 0.2, 0.3, 0.42 ) * schirm );
    float staub = smoothstep( 0.45, 0.75, mB.g * 0.5 + texture2D( lookNoise, vec2( vLookP.z / 0.9, vLookP.x / 11.0 ) ).r * 0.5 );
    a = mix( a * 0.6, vec3( 0.2, 0.2, 0.2 ), 0.12 * staub );
    rough += 0.22 * staub;
  }` },
    concFloor: { tint: '#b9b2a6', nass: 0.3, rough: 0.6, roughVar: 0.5, joints: [2.4, 2.4, 0.012], antiTile: false, macro: 0.32, wear: 1 },
    marmor: { rough: 0.2, joints: [1.5, 1.5, 0.014], cells: 0.3, macro: 0.2, wear: 0.6 }, marmorWand: { contrast: 0.25, tint: '#d8cfbf', joints: [2.4, 1.2, 0.006] }, teppich: { tile: 1.1, contrast: 0.9, farbe: /* glsl */ `
  a *= vColor.rgb;
  // Samtiger Schimmer bei flachem Blick, in der Mitte läuft sich der Flor platt
  float fl = pow( 1.0 - abs( dot( normalize( cameraPosition - vLookP ), lkGn ) ), 3.0 ), sp = 0.0;
  if ( vLookP.z < 247.0 ) fl = 0.13;
  else sp = 1.0 - smoothstep( 0.4, 2.6, abs( vLookP.x - 84.0 ) + ( mC.r - 0.5 ) * 0.5 );
  a = mix( a * ( 0.8 + 1.5 * fl ), vec3( dot( a, vec3( 0.45, 0.4, 0.15 ) ) ) * vec3( 1.5, 1.0, 0.9 ) + a * 0.75, sp * 0.4 );
  a *= 0.82 + 0.36 * mC.b;
  // Eingewebtes Rautenmuster mit Blüte, wo der Flor abgelaufen ist, verschwindet es
  vec2 o = abs( fract( vLookP.xz / vec2( 1.5, 2.1 ) ) - 0.5 );
  float ra = abs( o.x + o.y - 0.5 ), bl = length( o ) * ( 1.0 + 0.22 * cos( 8.0 * atan( o.y, o.x + 1e-4 ) ) ), px = fwidth( vLookP.z ) * 0.5 + 0.01;
  float mu = max( 1.0 - smoothstep( 0.012, 0.018 + px, ra ), max( 1.0 - smoothstep( 0.07, 0.075 + px, abs( bl - 0.12 ) * 2.4 ), 1.0 - smoothstep( 0.03, 0.035 + px, bl ) ) ) * ( 1.0 - 0.7 * sp ) * smoothstep( 0.5, 0.05, px );
  a = mix( a, a * 0.55 + vec3( 0.15, 0.085, 0.03 ), 0.85 * mu );` },
    concWall: { contrast: 0.45, macro: 0.3 },
  },
  stoffe: (mat, tint, oben) => mat === 'tileWall' ? (oben ? 'marmor' : 'marmorWand') : mat === 'cloth' ? (oben ? 'teppich' : 'samt') : mat === 'steel' ? (istGold(tint) ? 'messing' : 'guss')
    : mat === 'paint' ? (istGold(tint) ? 'messing' : 'lack') : mat === 'planks' ? (oben ? 'parkett' : 'dielen') : mat === 'stucco' ? 'marmorWand' : mat === 'concRaw' && oben ? 'gehplatten' : mat === 'grass' ? 'rasen' : mat,
  level: { asphalt: { wall: 'marmorWand', surface: 'concFloor' }, slopeConcrete: { wall: 'marmorWand', surface: 'concSlope' } },
  fallback: 'marmorWand',
  // Die drei Etagenböden legt dress() selbst aus
  cuts: () => ([[DACH, 0, 64], [BUERO, 144, 208], [0, 248, 320]] as const).map(([at, a, b]) => ({ facing: 'up' as const, at, a: [0, 168] as const, b: [a, b] as const })),
  dress,
  weit,
  heights: [0, 78],
  schatten: [0, 0, 168, 320, 65],
  leben(b) {
    himmelLeben(b);
    // Staub im Schein der Hängelampen über den Teppichen (Lampen siehe kronenturmDress.ts)
    const lampen: Kegel[] = [];
    [22, 38, 54, 70, 98, 114, 130, 146].forEach((x, i) => { for (let j = 0; j < 7; j++) { const h = BUERO + 7.6 + ((i + j) % 3) * 0.5; lampen.push([[x, h + 0.1, 155 + j * 7], [x, BUERO, 155 + j * 7], 3.6]); } });
    lichtkegel(b, lampen, [0.5, 0.33, 0.16], 0.55);
    glasbruestung(b);
    strassen(b);
    for (const [x, y, z, text, w, h] of [[84, DACH + 13.05, -4.2, 'ROTH', 30, 4.6]] as const) {
      const s = schild([text], w, h, { grund: null, farbe: '#fff3c9', kontur: '#a3172b', leuchtet: true, px: 60 });
      s.position.set(x, y, z);
      b.group.add(s);
    }
  },
};
