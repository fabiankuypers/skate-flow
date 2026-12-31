import { DoubleSide, MeshStandardMaterial } from 'three';
import { LOOK } from '../../../look/shared';

/**
 * Boden der vier Bühnenbilder: Sand mit Windrippen, Meer mit Schaum auf den Kämmen, Mondstaub, Eis mit Rissen. Alles entsteht je
 * Bildpunkt aus der Höhe. Vorher trugen die groben Eckpunkte die Streifen, das sah verschmiert aus. `akt` 4 ist das Schlussbild.
 */
export function buehnenstoff(): MeshStandardMaterial & { readonly akt: { value: number } } {
  const akt = { value: 0 };
  const m = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.lookTime = LOOK.lookTime;
    s.uniforms.bAkt = akt;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBuehne;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBuehne = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vBuehne;
uniform float bAkt, lookTime;
float bWurf( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.y ); }
float bKorn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( bWurf( i ), bWurf( i + vec2( 1, 0 ) ), f.x ), mix( bWurf( i + vec2( 0, 1 ) ), bWurf( i + 1.0 ), f.x ), f.y ); }
float bRelief( vec2 p ) {
  if ( bAkt < 0.5 || bAkt > 3.5 ) {
    float w = bKorn( p * 0.55 ) * 3.2 + bKorn( p * 1.7 ) * 0.8;
    float r = 0.5 + 0.5 * sin( p.y * 9.5 + p.x * 1.4 + w * 3.0 );
    return 0.026 * ( 1.0 - r * r ) + 0.012 * bKorn( p * 3.1 );
  }
  if ( bAkt < 1.5 ) return 0.075 * bKorn( p * 1.3 + vec2( lookTime * 0.5, lookTime * 0.9 ) ) + 0.035 * bKorn( p * 3.4 - vec2( lookTime * 0.8, lookTime * 0.3 ) );
  if ( bAkt < 2.5 ) {
    float h = 0.05 * bKorn( p * 1.1 ) + 0.02 * bKorn( p * 5.0 );
    vec2 c = floor( p * 0.45 ), f = fract( p * 0.45 ) - 0.3 - 0.4 * vec2( bWurf( c ), bWurf( c + 7.0 ) );
    float d = length( f ) / ( 0.1 + 0.14 * bWurf( c + 3.0 ) );
    return h + 0.09 * ( smoothstep( 0.55, 1.0, d ) - 1.0 ) + 0.035 * exp( - 18.0 * ( d - 1.05 ) * ( d - 1.05 ) );
  }
  return 0.02 * bKorn( p * 0.9 );
}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  vec2 bP = vBuehne.xz;
  float bNah = 1.0 - smoothstep( 0.02, 0.09, length( fwidth( bP ) ) ), bRauh = 0.86;
  float bStufe = clamp( vBuehne.y / ( bAkt < 0.5 ? 1.24 : 1.75 ), 0.0, 1.0 );
  float bH = bRelief( bP ), bFein = mix( 0.5, bKorn( bP * 38.0 ), bNah );
  vec3 bTon;
  if ( bAkt < 0.5 || bAkt > 3.5 ) {
    bTon = mix( vec3( 0.34, 0.115, 0.024 ), vec3( 0.86, 0.47, 0.13 ), smoothstep( 0.0, 0.95, bStufe ) );
    bTon *= 0.78 + 13.0 * bH; bTon *= 0.8 + 0.4 * bFein;
  } else if ( bAkt < 1.5 ) {
    float schaum = bKorn( bP * vec2( 1.6, 2.6 ) + lookTime * 0.4 ) * 0.6 + bKorn( bP * 6.0 - lookTime * 0.5 ) * 0.4;
    float krone = smoothstep( 0.5, 0.68, schaum + ( bStufe - 0.84 ) * 1.5 ) * smoothstep( 0.5, 0.85, bStufe );
    float adern = smoothstep( 0.035, 0.0, abs( bKorn( bP * 1.5 + lookTime * 0.12 ) - 0.5 ) ) * 0.35;
    bTon = mix( vec3( 0.006, 0.04, 0.16 ), vec3( 0.03, 0.3, 0.5 ), bStufe );
    bTon = mix( bTon, vec3( 0.8, 0.92, 0.96 ), max( krone, adern * smoothstep( 0.2, 0.7, bStufe ) ) );
    bRauh = mix( 0.13, 0.75, krone );
  } else if ( bAkt < 2.5 ) {
    bTon = vec3( 0.36, 0.31, 0.47 ) * ( 0.62 + 0.5 * bKorn( bP * 0.6 ) ) * ( 0.75 + 0.5 * bFein );
    bRauh = 0.95;
  } else {
    float riss = min( abs( bKorn( bP * 0.7 ) - 0.5 ), abs( bKorn( bP * 1.9 + 9.0 ) - 0.5 ) * 1.6 );
    float frost = smoothstep( 0.4, 0.75, bKorn( bP * 0.45 ) * 0.7 + bKorn( bP * 3.0 ) * 0.3 );
    bTon = mix( vec3( 0.1, 0.36, 0.46 ), vec3( 0.62, 0.82, 0.88 ), frost );
    bTon = mix( bTon, vec3( 0.9, 0.98, 1.0 ), 0.75 * smoothstep( 0.02, 0.0, riss ) );
    bRauh = 0.12 + 0.5 * frost;
  }
  diffuseColor.rgb *= bTon;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = bRauh;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  {
    float e = 0.04;
    vec2 g = vec2( bRelief( bP + vec2( e, 0.0 ) ) - bH, bRelief( bP + vec2( 0.0, e ) ) - bH ) / e;
    normal = normalize( normal + mat3( viewMatrix ) * vec3( - g.x, 0.0, - g.y ) * ( 0.3 + 0.7 * bNah ) );
  }`);
  };
  m.customProgramCacheKey = () => 'auftrag:buehne';
  return Object.assign(m, { akt });
}
