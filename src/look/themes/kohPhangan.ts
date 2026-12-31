/** src/look/themes/kohPhangan.ts: Hafen von Thong Sala am goldenen Abend. Meer im Westen, tiefe Sonne über dem Pier, Nachtmarkt mit Lampions. */

import { KARST } from '../karst';
import { tropenTheme } from './tropen';
import { PHANGAN_CUTS, dressKohPhangan } from './kohPhanganDress';
import { dressKohPhanganWeit } from '../weit/kohPhangan';
import { lebenKohPhangan } from '../weit/leben';

export const KOH_PHANGAN_THEME = tropenTheme({
  id: 'kohPhangan',
  zeit: 'abend', nachtzonen: [[80, 84, 96, 102, 0.42]],
  // Vollmondabend kurz nach Sonnenuntergang: tiefblauer Himmel, glühender Horizont, Laternen und Feuerwerk tragen das Licht.
  sun: { azimuthDeg: 256, elevationDeg: 13, color: '#ffb070', intensity: 5.62 },
  sky: { foto: 'lila', hell: 0.62, ton: '#fff1e2', sea: { deep: '#0b2c4a', shallow: '#2f8f94', horizon: 0.62 }, land: [90, 40], zenith: '#16255c', mid: '#5a4a90', horizon: '#ee8f6a', sunGlow: '#ff9a5a', clouds: 0.55, cumulus: 0.34, light: 0.646 },
  heights: [-3, 21],
  fogDensity: 0.0023, bodenDunst: 0.5, eckenTag: 1.15, nachthimmel: 1.053,
  lampen: 6.6,
  fensterLicht: 0.3,
  bild: { tag: 1.15, rein: 0.55, kontrast: 1.15, satt: 1.16, glanz: 0.09, fuss: 1.04, schatten: '#b4ccff', licht: '#fff0da' },
  surfaces: {
    sand: { tint: '#d6bf96', nass: 0.3 },
    // Klippe: Schichten, Risse, und auf Absätzen wie an der Oberkante Bewuchs
    limestone: { tint: '#b4b3ac', contrast: 0.8, sockel: [-3, 2.2, 0.8, '#2b2f28'], farbe: /* glsl */ `
  a *= vColor.rgb;
  float wand = 1.0 - smoothstep( 0.6, 0.94, abs( lkGn.y ) );
  if ( wand > 0.01 ) {
    vec3 oben = a;
    float q = vLookP.x + vLookP.z;
    a *= 1.0 - 0.22 * smoothstep( 0.46, 0.72, texture2D( lookNoise, vec2( q / 67.0, vLookP.y / 8.0 ) ).g );
    a *= 1.0 - 0.24 * smoothstep( 0.52, 0.76, texture2D( lookNoise, vec2( q / 6.7, vLookP.y / 47.0 ) ).r );
    float gr = smoothstep( 0.46, 0.6, mB.g * 0.55 + mC.b * 0.35 + 0.16 * smoothstep( 6.0, 24.0, vLookP.y ) + 0.22 * lkGn.y );
    a = mix( a, vec3( 0.07, 0.1, 0.038 ) * ( 0.6 + 0.8 * mC.r ), 0.78 * gr * smoothstep( 1.5, 5.0, vLookP.y ) );
    a = mix( oben, a, wand );
  }
${KARST}` },
    corr: { streaks: 0.9, macro: 0.26, roughVar: 0.9, sockel: [0, 0.42, 0.66, '#5a3020'] },
    // Wo gelaufen und getanzt wird, ist die Lasur bis aufs helle Holz herunter, die Maserung bleibt
    teakDeck: { tint: '#9a8064', contrast: 0.9, farbe: /* glsl */ `
  a *= vColor.rgb;
  if ( lkFloor ) {
    float ab = smoothstep( 0.42, 0.62, mB.g * 0.5 + mA.r * 0.3 + mC.a * 0.2 );
    a *= mix( vec3( 0.86, 0.88, 0.92 ), vec3( 1.95, 1.78, 1.56 ), ab );
    rough = mix( rough, 0.86, 0.7 * ab );
  }` },
    paver: { tint: '#9a8778', macro: 0.35, nass: 0.55 },
    asphalt: { tint: '#5c5a58', nass: 0.75, contrast: 1.3, normal: 1.5 },
    cloth: { tint: '#dcd6cc', contrast: 1, rough: 0.94, normal: 0.9, macro: 0.3 },
    concFloor: { tint: '#aea596', rough: 0.92, adern: [0.5, '#2e2a27', 0.9] },
    paras: { nass: 0.45 },
    // In den tiefen Fugen steht Moos, wo niemand fährt, dazwischen angewehter Sand
    cobble: { nass: 0.6, farbe: /* glsl */ `
  a *= vColor.rgb;
  if ( lkFloor ) {
    float he = dot( a, vec3( 0.3, 0.59, 0.11 ) ), fuge = 1.0 - smoothstep( 0.05, 0.16, he ), wo = smoothstep( 0.44, 0.66, mB.g * 0.6 + mC.r * 0.4 );
    a = mix( a, vec3( 0.13, 0.2, 0.045 ) * ( 0.5 + 1.0 * mC.b ), 0.8 * fuge * wo );
    a = mix( a, a * vec3( 0.86, 1.0, 0.72 ), 0.5 * wo );
    a = mix( a, vec3( 0.36, 0.28, 0.18 ), 0.35 * fuge * ( 1.0 - wo ) * smoothstep( 0.5, 0.7, mA.g ) );
    rough = mix( rough, 0.95, fuge * wo );
  }` },
    sidewalk: { nass: 0.5 },
    // Bordwand der Fähre: geschweißte Plattengänge, zwischen den Spanten leicht eingedellt, Rost unter Speigatten und Fenstern, Bewuchs an der Wasserlinie
    steel: { streaks: 1, contrast: 0.2, normal: 0.2, macro: 0.3, farbe: /* glsl */ `
  a *= vColor.rgb;
  if ( ! lkFloor && vLookP.x < -11.0 && vLookP.x > -43.0 && vLookP.y < 6.0 && vLookP.z < 114.0 ) {
    float q = abs( lkGn.x ) > 0.5 ? vLookP.z : vLookP.x, y = vLookP.y + 3.0, reihe = floor( y / 1.45 ), px = fwidth( q ) + fwidth( y ) + 0.012;
    float u = q / 5.8 + 0.5 * mod( reihe, 2.0 ), us = abs( fract( u ) - 0.5 ) * 5.8, ys = abs( fract( y / 1.45 ) - 0.5 ) * 1.45;
    float naht = max( 1.0 - smoothstep( 0.012, 0.03 + px, 2.9 - us ), 1.0 - smoothstep( 0.012, 0.03 + px, 0.725 - ys ) );
    a *= ( 0.9 + 0.16 * lkHash( vec2( floor( u ), reihe ) ) ) * ( 1.0 - 0.34 * naht );
    nxy += vec2( sin( q * 9.4 ) * 0.09, 0.06 * sin( y * 4.33 ) ) * ( 0.5 + mB.g );
    float l = texture2D( lookNoise, vec2( q / 0.9, vLookP.y / 21.0 ) ).r, d = abs( mod( q - 2.0, 4.5 ) - 2.25 ), n = texture2D( lookNoise, vec2( q, vLookP.y ) / 1.7 ).g;
    float rost = ( 1.0 - smoothstep( 0.08, 0.42, d + 0.3 * ( l - 0.5 ) ) ) * smoothstep( -1.4, 5.2, vLookP.y ) * smoothstep( 5.75, 5.3, vLookP.y ) * smoothstep( 0.36, 0.6, l );
    rost = max( rost, 0.9 * naht * smoothstep( 0.55, 0.7, n ) );
    a = mix( a, vec3( 0.2, 0.075, 0.026 ) * ( 0.6 + 0.9 * n ), 0.82 * rost );
    float kratz = smoothstep( 0.6, 0.68, texture2D( lookNoise, vec2( q / 5.3, vLookP.y * 1.9 ) ).b ) * smoothstep( 1.1, 0.2, abs( vLookP.y - 0.9 ) );
    a = mix( a, vec3( 0.3, 0.29, 0.27 ), 0.6 * kratz );
    float algen = smoothstep( 0.35, -0.5, vLookP.y + 1.3 * ( mB.g - 0.5 ) );
    a = mix( a, vec3( 0.03, 0.045, 0.022 ) * ( 0.6 + n ), 0.88 * algen );
    rough = mix( rough, 0.9, max( rost, algen * 0.6 ) );
  }` },
    coralConc: { set: 'conc_smooth', tile: 4.2, tint: '#b6b3ab', contrast: 0.95, normal: 0.8, streaks: 0.95, sockel: [-1.2, 2.3, 0.92, '#1c2416'] },
  },
  level: {
    plazaTile: { wall: 'coralConc', surface: 'concFloor' },
    metalPanel: { wall: 'corr', surface: 'corrRust' },
    roofTar: { wall: 'coralConc', surface: 'concFloor' },
  },
  cuts: () => PHANGAN_CUTS,
  dress: dressKohPhangan,
  weit: dressKohPhanganWeit,
  leben: lebenKohPhangan,
  schatten: [-152, -46, 210, 174, 45],
});
