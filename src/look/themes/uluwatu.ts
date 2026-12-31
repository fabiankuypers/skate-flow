/** src/look/themes/uluwatu.ts: Uluwatu am späten Nachmittag. Heller Kalkstein über türkisem Meer, tiefe Sonne im Südwesten. */

import { lebenUluwatu } from '../weit/leben';
import { tropenTheme } from './tropen';
import { dressUluwatu, ULUWATU_CUTS } from './uluwatuDress';

export const ULUWATU_THEME = tropenTheme({
  id: 'uluwatu',
  zeit: 'nachmittag',
  sun: { azimuthDeg: 236, elevationDeg: 24, color: '#ffdcaa', intensity: 5.95 },
  nachtlicht: 0.72, nachthimmel: 0.758, eckenTag: 1.15, nachtmond: 0.62,
  nachtzonen: [[40, 138, 82, 172, 0.45]],
  sky: { foto: 'kap', hell: 0.4, zenith: '#3f7dbd', mid: '#95bfd6', horizon: '#f1e2c8', sunGlow: '#ffd08a', haze: 0.26, clouds: 0.5, cumulus: 0.45, light: 0.494, sea: { deep: '#0a6a84', shallow: '#4fc0b2', horizon: 0.76 } },
  fogDensity: 0.0017, bodenDunst: 0.6,
  bild: { tag: 1.1, rein: 1.6, satt: 1.04, fuss: 1.07, schatten: '#bfd3ff', licht: '#fffcf4' },
  heights: [-2.8, 22],
  schatten: [-126, -80, 152, 212, 54],
  surfaces: {
    paras: { tint: '#afa89b', nass: 0.42 },
    // Klippe: dunkle Schichten, senkrechte Risse, oben Bewuchs
    limestone: { tint: '#c9c1b2', sockel: [0, 0.8, 0.5, '#6d5c40'], farbe: /* glsl */ `
  a *= vColor.rgb;
  // Flach liegender Fels ist glatt gelaufen und versandet
  float glatt = smoothstep( 0.6, 0.94, abs( lkGn.y ) );
  vec3 oben = mix( a, diffuse * vColor.rgb * ( 0.84 + 0.4 * mB.r ), 0.34 );
  nxy *= 1.0 - 0.5 * glatt;
  if ( glatt < 0.99 ) {
    float q = vLookP.x + vLookP.z;
    a *= mix( vec3( 1.0 ), vec3( 0.56, 0.52, 0.45 ), 0.62 * smoothstep( 0.44, 0.66, texture2D( lookNoise, vec2( q / 71.0, vLookP.y / 9.0 ) ).g ) );
    a *= 1.0 - 0.4 * smoothstep( 0.5, 0.7, texture2D( lookNoise, vec2( q / 7.3, vLookP.y / 53.0 ) ).r );
    // Klüfte als dünne Linien und ockerfarbene Bänke: Im Schatten zeichnet nur die Farbe, das Relief braucht Sonne
    vec4 kl = texture2D( lookNoise, vec2( q / 23.0, vLookP.y / 41.0 ) ), kq = texture2D( lookNoise, vec2( q / 58.0 + 0.3, vLookP.y / 12.0 ) );
    float hoch = smoothstep( 2.5, 5.0, vLookP.y );
    a *= 1.0 - hoch * mix( 0.12, 1.0, smoothstep( 16.0, 60.0, distance( vLookP, cameraPosition ) ) ) * ( 0.45 + 0.55 * smoothstep( 0.35, 0.6, kl.b ) ) * max( 0.62 * ( 1.0 - smoothstep( 0.004, 0.03, abs( kl.g - 0.5 ) ) ), 0.5 * ( 1.0 - smoothstep( 0.003, 0.028, abs( kq.r - 0.52 ) ) ) );
    a *= mix( vec3( 1.0 ), vec3( 1.1, 0.95, 0.78 ), hoch * smoothstep( 0.42, 0.62, kq.b ) );
    a = mix( a, vec3( 0.075, 0.105, 0.04 ), 0.6 * smoothstep( 7.0, 17.0, vLookP.y ) * smoothstep( 0.48, 0.66, mB.g * 0.6 + mC.b * 0.4 + 0.12 * lkGn.y ) );
  }
  a = mix( a, oben, glatt );` },
    concFloor: { tint: '#c2bbad', adern: [0.7, '#5c5138', 0.94] },
    concSlope: { tint: '#c7c0b3', streaks: 0.9, adern: [0.7, '#5c5138', 0.94], sockel: [0, 0.9, 0.62, '#8f7a56'] },
    coralGround: { tint: '#cdb68c' },
    paver: { tint: '#b98f6c', farbe: /* glsl */ `
  // Der Wind trägt Sand vom Strand in die Fugen und lässt ihn an den Plattenrändern liegen
  if ( lkTint > 0.5 ) a *= vColor.rgb;
  else a *= mix( vec3( 1.0 ), vec3( 0.6, 0.54, 0.47 ), clamp( ( 1.0 - vColor.r ) * 1.5, 0.0, 1.0 ) * ( 0.6 + 0.8 * mC.g ) );
  if ( lkFloor ) {
    vec2 sf = ( 0.5 - abs( fract( vLookUv / lkJoint.xy ) - 0.5 ) ) * lkJoint.xy; float sn = mB.g * 0.55 + mC.r * 0.45;
    a = mix( a, vec3( 0.6, 0.49, 0.34 ) * ( 0.7 + 0.6 * mC.b ), 0.6 * smoothstep( 0.4, 0.62, sn ) * ( 1.0 - smoothstep( 0.012, 0.03 + 0.12 * smoothstep( 0.42, 0.7, sn ), min( sf.x, sf.y ) ) ) );
  }` },
    grass: { tint: '#9a9a58' },
    sand: { tint: '#dfcaa2', nass: 0.5 },
    teakDeck: { tint: '#a47c55' },
  },
  level: {
    plazaTile: { wall: 'limestone', surface: 'paras' },
    // Caféterrasse: Ziegelpflaster, Restaurantterrasse: heller Estrich
    brick: { wall: 'limestone', surface: 'paver' },
    concrete: { wall: 'limestone', surface: 'concFloor' },
    slopeConcrete: { wall: 'limestone', surface: 'concSlope' },
  },
  cuts: () => ULUWATU_CUTS,
  dress: dressUluwatu,
  leben: lebenUluwatu,
});
