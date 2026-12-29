/**
 * src/look/sky.ts: Himmel einer Bildwelt. Hintergrund = Würfel mit Sonnenscheibe und dünnen Schleierwolken, Umgebungslicht =
 * derselbe Himmel ohne Scheibe über einem Boden (PMREM). Dunst und Horizont rechnen mit derselben Funktion (SKY_GLSL).
 */

import {
  BackSide, CubeCamera, FogExp2, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, WebGLCubeRenderTarget, Color, type Texture, type WebGLRenderer,
} from 'three';
import { TUNING } from '../core/tuning';
import { LOOK, SKY_GLSL } from './shared';
import { ensureNoise } from './surfaces';
import { applyTheme, type LookTheme } from './theme';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const FRAG = /* glsl */ `
varying vec3 vDir;
uniform sampler2D lookNoise;
uniform vec3 ground;
uniform float clouds;
uniform float cumulus;
uniform float gain;
uniform float disc;
uniform vec3 lookLand;
uniform float druck;
uniform float sterne;
${SKY_GLSL}
float fbm( vec2 p ) {
  return texture2D( lookNoise, p ).g * 0.5 + texture2D( lookNoise, p * 2.7 + 0.31 ).r * 0.27 + texture2D( lookNoise, p * vec2( 6.1, 7.3 ) + 0.7 ).a * 0.23;
}
void main() {
  vec3 d = normalize( vDir );
  vec3 c = lookSky( d );
  if ( d.y > 0.01 ) {
    // Schleierwolken auf einer gekruemmten Schicht, in Windrichtung gezogen.
    vec2 p = d.xz / ( d.y + 0.16 );
    vec2 q = vec2( dot( p, vec2( 0.93, 0.36 ) ) * 0.055, dot( p, vec2( -0.36, 0.93 ) ) * 0.17 );
    vec2 warp = vec2( fbm( q * 1.7 ), fbm( q * 1.3 + 0.5 ) ) - 0.5;
    float n = fbm( q + warp * 0.11 );
    float band = smoothstep( 0.35, 0.62, texture2D( lookNoise, q * 0.31 + 0.13 ).g );
    float a = smoothstep( 0.44, 0.78, n ) * band * smoothstep( 0.02, 0.2, d.y ) * clouds;
    float sd = max( dot( d, lookSunDir ), 0.0 );
    vec3 lit = mix( vec3( 0.86, 0.87, 0.9 ), lookSunGlow * 1.35, 0.3 + 0.6 * pow( sd, 4.0 ) );
    lit = mix( lit, lookSkyHorizon * 0.7 + lookSunGlow * 0.35 * pow( sd, 3.0 ), druck );
    c = mix( c, lit, a * 0.72 );
  }
  if ( cumulus > 0.0 && d.y > 0.0 ) {
    // Quellwolken: flache Unterseite, oben Blumenkohl, zur Sonne hin hell. Zwei Reihen, die hintere kleiner und blasser.
    float az = atan( d.z, d.x ) / 6.28318;
    for ( int i = 0; i < 2; i++ ) {
      float near = float( i );
      vec2 p = vec2( az * mix( 6.0, 3.0, near ) + near * 0.4, d.y * mix( 2.4, 1.25, near ) + near * 0.37 );
      float base = mix( 0.035, 0.1, near ), top = mix( 0.2, 0.5, near );
      float h = ( d.y - base ) / top;
      float big = texture2D( lookNoise, vec2( p.x, near * 0.5 + 0.2 ) * vec2( 1.0, 1.0 ) ).g;
      vec2 e = vec2( 0.006, 0.02 );
      float n0 = texture2D( lookNoise, p ).g * 0.5 + texture2D( lookNoise, p * 3.0 + 0.2 ).r * 0.36 + texture2D( lookNoise, p * 7.0 ).a * 0.12;
      float n1 = texture2D( lookNoise, p + e ).g * 0.5 + texture2D( lookNoise, ( p + e ) * 3.0 + 0.2 ).r * 0.36 + texture2D( lookNoise, ( p + e ) * 7.0 ).a * 0.12;
      float dens = n0 + ( big - 0.5 ) * 0.9 - 0.62 * h - mix( 0.16, 0.2, near ) + ( cumulus - 0.5 ) * 0.4;
      float a = smoothstep( 0.26, 0.34, dens ) * smoothstep( 0.0, 0.035, h );
      float s = max( dot( d, lookSunDir ), 0.0 );
      float lit = clamp( 0.42 + ( n0 - n1 ) * 5.0 + h * 0.8, 0.0, 1.0 );
      vec3 shade = mix( lookSkyMid * 0.82, vec3( 0.7, 0.72, 0.76 ), 0.55 );
      vec3 sunny = mix( vec3( 1.0 ), lookSunGlow, 0.35 ) * ( 1.02 + 0.5 * pow( s, 6.0 ) );
      // Über der Druckerei ist Nacht: dunkle Wolken, nur zur Sonne hin mit warmem Rand.
      shade = mix( shade, lookSkyMid * 0.45, druck ); sunny = mix( sunny, lookSkyHorizon * 0.75 + lookSunGlow * 0.9 * pow( s, 3.0 ), druck );
      vec3 cl = mix( shade, sunny, lit );
      cl = mix( cl, lookHaze( d ), mix( 0.55, 0.22, near ) * ( 1.0 - smoothstep( 0.0, 0.4, d.y ) ) );
      c = mix( c, cl, a * 0.94 );
    }
  }
  if ( druck > 0.0 && d.y > 0.0 ) {
    // Der Regenbogen von morgen: links fertig, nach rechts nur noch Rasterpunkte, dann nichts mehr. Darüber bunte Punkte statt Sterne.
    vec3 m = normalize( vec3( 0.12, 0.03, 1.0 ) );
    float w = acos( clamp( dot( d, m ), -1.0, 1.0 ) ), t = ( w - 0.58 ) / 0.2, wo = atan( d.x - m.x * d.z, d.y ) * 0.32 + 0.5;
    vec2 g = vec2( atan( d.x, d.z ), d.y ) * 46.0; g = mat2( 0.7071, 0.7071, -0.7071, 0.7071 ) * g;
    float voll = 1.12 - 1.05 * wo, punkt = 1.0 - smoothstep( voll * 0.8 - 0.06, voll * 0.8 + 0.06, length( fract( g ) - 0.5 ) );
    float i = floor( clamp( t, 0.0, 0.999 ) * 7.0 );
    vec3 f = 0.55 + 0.45 * cos( 6.28318 * ( vec3( 0.0, 0.33, 0.67 ) - ( 6.0 - i ) / 7.6 ) );
    float an = smoothstep( 0.0, 0.01, t ) * ( 1.0 - smoothstep( 0.99, 1.0, t ) ) * punkt * smoothstep( 0.02, 0.12, d.y ) * step( 0.0, d.z );
    c = mix( c, f * f * 0.62, an * 0.8 * druck );
    vec2 q = vec2( atan( d.z, d.x ) * 9.0, d.y * 22.0 ), z = floor( q );
    float h = fract( sin( dot( z, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
    float st = ( 1.0 - smoothstep( 0.05 + 0.12 * fract( h * 31.0 ), 0.08 + 0.12 * fract( h * 31.0 ), length( ( fract( q ) - 0.5 ) * vec2( max( 0.25, sqrt( 1.0 - d.y * d.y ) ), 0.42 ) * 1.6 - ( vec2( fract( h * 7.0 ), fract( h * 13.0 ) ) - 0.5 ) * 0.4 ) ) ) * step( h, 0.4 );
    c = mix( c, 0.6 + 0.4 * cos( 6.28318 * ( fract( h * 53.0 ) + vec3( 0.0, 0.33, 0.67 ) ) ), st * ( 1.0 - an ) * smoothstep( 0.3, 0.6, d.y ) * ( 1.0 - smoothstep( 0.93, 0.98, d.y ) ) * 0.7 * druck );
  }
  if ( sterne > 0.0 && d.y > 0.0 ) {
    vec3 w = floor( d * 170.0 );
    float h = fract( sin( dot( w, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ), p = 1.0 - smoothstep( 0.1, 0.42, length( fract( d * 170.0 ) - 0.5 ) );
    c += mix( vec3( 0.75, 0.85, 1.0 ), vec3( 1.0, 0.86, 0.7 ), fract( h * 91.0 ) ) * p * step( 0.988, h ) * ( 0.25 + 1.6 * fract( h * 377.0 ) ) * smoothstep( 0.02, 0.35, d.y ) * sterne;
  }
  float land = smoothstep( lookLand.z - 0.06, lookLand.z + 0.06, dot( normalize( d.xz + 1e-5 ), lookLand.xy ) );
  if ( d.y < 0.0 && lookSea.w > 0.0 ) c = mix( lookHaze( d ), mix( mix( lookSeaFar( d ), lookHaze( d ), land ), ground, ( 1.0 - disc ) * smoothstep( 0.02, 0.2, - d.y ) ), smoothstep( 0.0, 0.03, - d.y ) );
  else if ( d.y < 0.0 ) c = mix( lookHaze( d ), ground, smoothstep( 0.12 * disc, 0.12 + 0.5 * disc, - d.y ) );
  float s = dot( d, lookSunDir );
  if ( sterne > 0.0 ) c += disc * vec3( 0.8, 0.87, 1.0 ) * ( 2.6 * smoothstep( 0.99965, 0.99972, s ) + 0.12 * pow( max( s, 0.0 ), 400.0 ) );
  else c += disc * vec3( 1.0, 0.9, 0.72 ) * ( 14.0 * smoothstep( 0.99985, 0.99997, s ) + 0.9 * pow( max( s, 0.0 ), 900.0 ) );
  // Weicher Sonnenfleck nur fuer Spiegelungen.
  c += ( 1.0 - disc ) * mix( vec3( 1.0, 0.88, 0.68 ) * 2.4, vec3( 0.5, 0.6, 0.9 ), sterne ) * smoothstep( 0.985, 0.999, s );
  gl_FragColor = vec4( c * gain, 1.0 );
}`;

export interface LookEnvironment {
  readonly background: Texture;
  readonly environment: Texture;
  readonly fog: FogExp2;
  readonly horizon: Color;
  dispose(): void;
}

export function createLookEnvironment(gl: WebGLRenderer, theme: LookTheme): LookEnvironment {
  applyTheme(theme);
  ensureNoise();
  const own = { ground: { value: new Color(theme.sky.ground) }, clouds: { value: theme.sky.clouds }, cumulus: { value: theme.sky.cumulus ?? 0 }, gain: { value: 1 }, disc: { value: 1 }, druck: { value: theme.sky.druck ?? 0 }, sterne: { value: theme.sky.sterne ?? 0 } };
  const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: BackSide, depthWrite: false, uniforms: { ...LOOK, ...own } });
  // ShaderMaterial kopiert Uniforms nicht, die Objekte bleiben geteilt.
  const mesh = new Mesh(new SphereGeometry(100, 64, 32), mat);
  const scene = new Scene();
  scene.add(mesh);
  const cube = new WebGLCubeRenderTarget(1024, { depthBuffer: false, type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  new CubeCamera(0.1, 500, cube).update(gl, scene);

  own.disc.value = 0;
  // Die App setzt scene.environmentIntensity auf RSKY_ENV_INTENSITY: hier wieder herausgerechnet.
  own.gain.value = theme.sky.light / TUNING.RSKY_ENV_INTENSITY;
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(scene, 0.01, 0.1, 500);
  pmrem.dispose();
  mesh.geometry.dispose();
  mat.dispose();
  const horizon = new Color(theme.sky.horizon);
  return {
    background: cube.texture,
    environment: env.texture,
    fog: new FogExp2(horizon.clone(), theme.fogDensity),
    horizon,
    dispose() {
      cube.dispose();
      env.dispose();
    },
  };
}
