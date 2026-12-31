/**
 * src/look/sky.ts: Himmel einer Bildwelt. Hintergrund = Würfel mit Sonnenscheibe und dünnen Schleierwolken, Umgebungslicht =
 * derselbe Himmel ohne Scheibe über einem Boden (PMREM). Dunst und Horizont rechnen mit derselben Funktion (SKY_GLSL).
 */

import {
  BackSide, CubeCamera, FogExp2, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, Vector2, Vector4, WebGLCubeRenderTarget, Color, type Texture, type WebGLRenderer,
} from 'three';
import { TUNING } from '../core/tuning';
import { himmelBild } from './himmel';
import { HIMMEL, HIMMEL_HORIZONT, HIMMEL_L, HIMMEL_S } from './himmelData';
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
uniform float stadt;
uniform vec2 nachtW; // Foto bei Nacht: Rot zu Blau des freien Himmels, mittlere Helligkeit
uniform sampler2D foto;
uniform vec4 fotoA; // Helligkeit (0 = kein Foto), Sonnenrichtung, Sonnenhöhe im Bild, Sonnenhöhe der Karte
uniform vec3 fotoTon;
uniform float scheibe;
${SKY_GLSL}
// Foto so gedreht und in der Höhe gerückt, dass seine Sonne genau dort steht, wo das Licht der Karte herkommt.
vec3 himmelFoto( vec3 d ) {
  float u = 0.5 + ( atan( d.x, - d.z ) - fotoA.y ) / 6.28318, e = asin( clamp( d.y, -1.0, 1.0 ) );
  float g = e <= 0.0 ? e : e < fotoA.w ? e * fotoA.z / fotoA.w : fotoA.z + ( e - fotoA.w ) * ( 1.5708 - fotoA.z ) / ( 1.5708 - fotoA.w );
  float v = 1.0 - ( 1.0 - g / 1.5708 ) * ${HIMMEL_HORIZONT};
  vec3 k = textureLod( foto, vec2( u, max( v, 0.004 ) ), 0.0 ).rgb;
  return ( exp2( k * ${HIMMEL_L.toFixed(1)} ) - 1.0 ) / ${HIMMEL_S.toFixed(1)} * fotoA.x * fotoTon;
}
float fbm( vec2 p ) {
  return texture2D( lookNoise, p ).g * 0.5 + texture2D( lookNoise, p * 2.7 + 0.31 ).r * 0.27 + texture2D( lookNoise, p * vec2( 6.1, 7.3 ) + 0.7 ).a * 0.23;
}
// Fernes Meer: Dünung in Bändern, die zum Horizont hin enger werden, Windflecken und Glitzern unter der Sonne. Steht still wie der gemalte Himmel.
vec3 meer( vec3 d ) {
  vec3 c = lookSeaFar( d );
  float w = 14.0 / max( 0.004, - d.y );
  vec2 r = normalize( d.xz + 1e-5 ), q = vec2( atan( r.x, r.y ), log( w ) );
  float a = textureLod( lookNoise, vec2( q.x * 2.2282, q.y * 3.1 ), 1.0 ).g, b = textureLod( lookNoise, vec2( q.x * 7.0028, q.y * 11.0 ), 1.0 ).r, e = textureLod( lookNoise, vec2( q.x * 21.0085, q.y * 27.0 ), 1.0 ).a;
  float nah = smoothstep( 0.002, 0.03, - d.y ), m = a * 0.45 + b * 0.35 + e * 0.2;
  // Dort, wo die echte Wasserfläche aufhört (flacher Blick), so ruhig wie sie: sonst liegt eine zweite Kante im Meer
  float tief = smoothstep( 0.09, 0.22, - d.y );
  c *= 1.0 + ( m - 0.5 ) * mix( 0.3, 1.5, tief ) * nah;
  c = mix( c, c * 0.72 + lookSkyMid * 0.1, smoothstep( 0.5, 0.62, a ) * 0.5 * nah * tief );
  float s = max( 0.0, dot( r, normalize( lookSunDir.xz + 1e-5 ) ) );
  c += lookSunGlow * smoothstep( 0.52, 0.72, b * 0.5 + e * 0.5 ) * ( 0.6 * pow( s, 120.0 ) + 0.14 * pow( s, 18.0 ) ) * smoothstep( 0.9, 0.3, lookSunDir.y ) * smoothstep( 0.012, 0.05, - d.y ); // näher am Horizont lägen die Glanzpunkte unter Pixelgröße und zerfielen zu Klötzchen
  return c;
}
void main() {
  vec3 d = normalize( vDir );
  vec3 c = lookSky( d );
  if ( fotoA.x > 0.0 && sterne <= 0.0 && d.y > -0.06 ) {
    vec3 f = himmelFoto( d );
    // Sichtbarer Himmel: Wolken plastischer, helle Ränder heller, Unterseiten tiefer. Das Umgebungslicht bleibt beim Foto.
    f *= mix( 1.0, clamp( pow( max( dot( f, vec3( 0.3, 0.55, 0.15 ) ) / ( fotoA.x * 0.75 ), 0.05 ), 0.3 ), 0.6, 1.35 ), disc );
    f = mix( min( f, vec3( 5.0 ) ), f, disc );
    // Helle Wolkenränder rollen weich aus, statt als weiße Fläche auszubrennen
    float spitze = max( f.r, max( f.g, f.b ) ), ueber = max( 0.0, spitze - 0.8 );
    f *= mix( 1.0, ( spitze - ueber + ueber / ( 1.0 + 0.9 * ueber ) ) / max( spitze, 1e-3 ), disc );
    c = mix( lookHaze( d ), f, smoothstep( -0.005, 0.045, d.y ) );
  }
  if ( fotoA.x <= 0.0 && d.y > 0.01 ) {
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
  if ( cumulus > 0.0 && fotoA.x <= 0.0 && d.y > 0.0 ) {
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
    float hoch = smoothstep( 0.03, 0.4, d.y ), mond = max( dot( d, lookSunDir ), 0.0 );
    // Milchstraße: ein blasses, fleckiges Band quer über den Himmel, in dem auch mehr Sterne stehen
    float quer = dot( d, normalize( vec3( 0.55, 0.42, -0.72 ) ) ), flecken = fbm( vec2( atan( d.x, d.z ) * 0.31, quer * 1.4 ) );
    float bahn = exp( - quer * quer * 26.0 ) * smoothstep( 0.3, 0.72, flecken ) * hoch * ( 1.0 - 0.8 * pow( mond, 3.0 ) );
    c += vec3( 0.030, 0.034, 0.052 ) * bahn;
    // Sterne: viele schwache, wenige helle. Nur die hellsten sind größer als ein Punkt
    for ( int i = 0; i < 2; i ++ ) {
      float m = i == 0 ? 300.0 : 190.0;
      vec3 w = floor( d * m ), f = fract( d * m ) - 0.5;
      float h = fract( sin( dot( w, vec3( 127.1, 311.7, 74.7 ) ) + float( i ) * 9.1 ) * 43758.5453 ), g = fract( h * 377.0 );
      float hell = i == 0 ? 0.10 + 0.34 * g * g : 0.5 + 2.6 * pow( g, 5.0 );
      float p = 1.0 - smoothstep( 0.12, i == 0 ? 0.5 : 0.24 + 0.14 * g, length( f ) );
      c += mix( vec3( 0.72, 0.84, 1.0 ), vec3( 1.0, 0.84, 0.66 ), smoothstep( 0.45, 1.0, fract( h * 91.0 ) ) ) * p * step( i == 0 ? 0.985 - 0.02 * bahn : 0.9972, h ) * hell * hoch * sterne;
    }
    // Wolken im Mondlicht: das Himmelsfoto vom Tag, als Nacht entwickelt. Der Mond steht, wo tags die Sonne steht. Blau heißt frei, Grau heißt Wolke
    if ( fotoA.x > 0.0 ) {
      vec3 f = himmelFoto( d ) / ( fotoA.x * fotoTon ), weich = f, sx = normalize( cross( d, vec3( 0.0, 1.0, 0.01 ) ) ), sy = cross( sx, d );
      // Die Farbe über einige Punkte gemittelt: Sonst stünden die Farbklötzchen des JPEG als Kanten am Nachthimmel
      for ( int i = 1; i < 24; i ++ ) { float r = 0.03 * sqrt( float( i ) / 24.0 ), w = 2.39996 * float( i ); weich += himmelFoto( normalize( d + ( sx * cos( w ) + sy * sin( w ) ) * r ) ) / ( fotoA.x * fotoTon ); }
      float l = dot( f, vec3( 0.3, 0.55, 0.15 ) ) / nachtW.y, wolke = smoothstep( nachtW.x - 0.02, nachtW.x + 0.55, weich.r / max( weich.b, 0.01 ) ) * smoothstep( 0.0, 0.1, d.y );
      // Wo das Foto in der Sonne ausgebrannt ist, gibt es keine Wolke zu entwickeln, nur einen glatten Fleck: dort bleibt freier Himmel
      wolke *= 1.0 - 0.92 * smoothstep( 1.8, 3.6, dot( weich, vec3( 0.0125, 0.0229, 0.00625 ) ) / nachtW.y );
      float licht = smoothstep( 0.25, 2.2, l );
      vec3 w = mix( vec3( 0.006, 0.010, 0.023 ), vec3( 0.062, 0.086, 0.158 ), licht ) + lookSunGlow * ( 0.09 * pow( mond, 4.0 ) + 0.3 * pow( mond, 40.0 ) ) * licht;
      w += vec3( 0.036, 0.019, 0.010 ) * stadt * exp( - d.y * 4.0 ) * ( 1.0 - 0.6 * licht );
      c = mix( c * mix( 0.8, 1.25, licht ), w, wolke * 0.9 );
    }
    if ( stadt > 0.0 ) {
      // Tiefe Wolkendecke über der Stadt: Ihre Unterseiten fangen das Licht der Straßen, am Horizont warm, nach oben kühl und dünner
      vec2 p = d.xz / ( d.y + 0.22 ), q = vec2( dot( p, vec2( 0.87, 0.49 ) ) * 0.034, dot( p, vec2( -0.49, 0.87 ) ) * 0.062 );
      q += ( textureLod( lookNoise, q * 1.7 + 0.17, 1.0 ).rg - 0.5 ) * 0.05;
      #define TIEF( u ) ( textureLod( lookNoise, u, 1.0 ).g * 0.62 + textureLod( lookNoise, ( u ) * 2.3 + 0.31, 2.0 ).r * 0.27 + textureLod( lookNoise, ( u ) * 5.1 + 0.7, 2.0 ).a * 0.11 )
      float n = TIEF( q ), relief = clamp( 0.5 + ( n - TIEF( q + vec2( 0.016, 0.024 ) ) ) * 3.2, 0.0, 1.0 );
      float a = smoothstep( 0.4, 0.68, n ) * smoothstep( 0.0, 0.14, d.y ) * ( 1.0 - 0.8 * smoothstep( 0.3, 0.9, d.y ) );
      vec3 unten = mix( vec3( 0.082, 0.049, 0.058 ), vec3( 0.022, 0.026, 0.052 ), smoothstep( 0.03, 0.42, d.y ) );
      c = mix( c, unten * ( 0.5 + 1.1 * relief ), a * 0.8 * min( stadt, 1.0 ) );
    }
    c += vec3( 0.070, 0.036, 0.018 ) * stadt * exp( - d.y * 9.0 ) * ( 0.35 + 0.65 * disc );
  }
  float land = smoothstep( lookLand.z - 0.06, lookLand.z + 0.06, dot( normalize( d.xz + 1e-5 ), lookLand.xy ) );
  if ( d.y < 0.0 && lookSea.w > 0.0 ) c = mix( lookHaze( d ), mix( mix( meer( d ), lookHaze( d ), land ), ground, ( 1.0 - disc ) * smoothstep( 0.02, 0.2, - d.y ) ), smoothstep( 0.0, 0.002, - d.y ) );
  else if ( d.y < 0.0 ) c = mix( lookHaze( d ), ground, smoothstep( 0.12 * disc, 0.12 + 0.5 * disc, - d.y ) );
  // Der Widerschein der Stadt hört nicht am Horizont auf, sondern liegt auch auf dem Dunst darunter
  if ( d.y < 0.0 && sterne > 0.0 && lookSea.w <= 0.0 ) c += vec3( 0.070, 0.036, 0.018 ) * stadt * exp( d.y * 5.0 ) * ( 0.35 + 0.65 * disc );
  float s = dot( d, lookSunDir );
  if ( sterne > 0.0 ) c += disc * vec3( 0.8, 0.87, 1.0 ) * ( 2.6 * smoothstep( 0.99965, 0.99972, s ) + 0.12 * pow( max( s, 0.0 ), 400.0 ) );
  else if ( fotoA.x > 0.0 ) c += disc * scheibe * mix( vec3( 1.0, 0.9, 0.72 ), lookSunGlow, 0.3 ) * 9.0 * smoothstep( 0.99985, 0.99997, s );
  else c += disc * vec3( 1.0, 0.9, 0.72 ) * ( 14.0 * smoothstep( 0.99985, 0.99997, s ) + 0.9 * pow( max( s, 0.0 ), 900.0 ) );
  // Weicher Sonnenfleck nur fuer Spiegelungen.
  if ( fotoA.x <= 0.0 || sterne > 0.0 ) c += ( 1.0 - disc ) * mix( vec3( 1.0, 0.88, 0.68 ) * 2.4, vec3( 0.5, 0.6, 0.9 ), sterne ) * smoothstep( 0.985, 0.999, s );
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
  const bild = himmelBild(theme.sky.foto), az = (theme.sun.azimuthDeg * Math.PI) / 180, grad = Math.PI / 180;
  // Steht die Sonne im Foto viel tiefer als das Licht der Karte, bleibt das Foto ungestreckt und bekommt keine zweite Sonnenscheibe.
  const hoch = theme.sky.foto ? HIMMEL[theme.sky.foto].hoehe : 90, passt = Math.abs(Math.log(hoch / theme.sun.elevationDeg)) < 0.45;
  const foto = { foto: { value: bild }, fotoA: { value: new Vector4(bild ? theme.sky.hell ?? 0.6 : 0, az, (passt ? hoch : 20) * grad, (passt ? theme.sun.elevationDeg : 20) * grad) }, fotoTon: { value: new Color(theme.sky.ton ?? '#ffffff') } };
  const h = theme.sky.foto ? HIMMEL[theme.sky.foto] : null, frei = h ? Math.min(h.zenith[0] / h.zenith[2], h.mid[0] / h.mid[2]) : 0.5, mitte = h ? 0.3 * h.mid[0] + 0.55 * h.mid[1] + 0.15 * h.mid[2] : 1;
  const own = { ...foto, nachtW: { value: new Vector2(frei, mitte) }, ground: { value: new Color(theme.sky.ground) }, clouds: { value: theme.sky.clouds }, cumulus: { value: theme.sky.cumulus ?? 0 }, gain: { value: 1 }, disc: { value: 1 }, scheibe: { value: passt ? 1 : 0 }, druck: { value: theme.sky.druck ?? 0 }, sterne: { value: theme.sky.sterne ?? 0 }, stadt: { value: theme.sky.stadt ?? 0.35 } };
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
  bild?.dispose();
  const horizon = LOOK.lookSkyHorizon.value.clone();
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
