/**
 * src/look/shared.ts: Werte und GLSL, die Himmel, Licht, Nebel und alle Look-Materialien teilen.
 * Die Werte setzt die Bildwelt der jeweiligen Map (theme.ts). Alles liegt hier einmal, damit Dunstfarbe und Himmel am Horizont immer dieselbe Farbe haben.
 *
 * Koordinaten: x Ost, y oben, z Süd (Norden = -z). Farben sind linear, sofern nicht als Hex genannt.
 */

import { Color, Vector2, Vector3, Vector4, type Texture } from 'three';

/** Ein Uniform-Satz für alle Look-Shader (Objekte werden geteilt, nie kopiert). */
export const LOOK = {
  lookSunDir: { value: new Vector3(0, 1, 0) },
  lookSkyZenith: { value: new Color('#ffffff') },
  lookSkyMid: { value: new Color('#ffffff') },
  lookSkyHorizon: { value: new Color('#ffffff') },
  lookSunGlow: { value: new Color('#ffffff') },
  /** Höhe des Dunstbandes am Horizont (Sinus des Winkels). */
  lookHazeBand: { value: 0.26 },
  /** Tiefes Meer (rgb) und wie stark es am Horizont durchkommt (w, 0 = kein Meer). */
  lookSea: { value: new Vector4() },
  lookSeaShallow: { value: new Color('#ffffff') },
  /** Richtung zum Land (x, z) und Cosinus der halben Breite: dort zeigt der Himmel unter dem Horizont Dunst statt Meer. 2 = nirgends. */
  lookLand: { value: new Vector3(0, 0, 2) },
  lookFogDensity: { value: 0.005 },
  lookNoise: { value: null as Texture | null },
  /** Freie Fahrlinie einer Mission (bahnfrei.ts) und ihr Maßstab; z = 0: aus. */
  lookBahn: { value: null as Texture | null },
  lookBahnMass: { value: new Vector3() },
  /** Gebackenes Himmelslicht: Sichtbarkeit als Kugelfunktion erster Ordnung (xyz Richtung, w Summe). */
  lookVol: { value: null as Texture | null },
  /** Gebackener Sonnenabprall: Farbe und Hauptrichtung. */
  lookBounceC: { value: null as Texture | null },
  lookBounceD: { value: null as Texture | null },
  lookVolMin: { value: new Vector3() },
  lookVolInv: { value: new Vector3(1, 1, 1) },
  lookVolOn: { value: 0 },
  lookBounceGain: { value: 1 },
  lookRim: { value: new Color(0) },
  lookTime: { value: 0 },
  /** Lichtwellen (app/rummelLeiter.ts): Mitte x, z, Alter in s, Kraft. Welle = große Tat, Puls = alle vier Schläge im Großereignis. */
  lookWelle: { value: new Vector4(0, 0, 9, 0) },
  lookPuls: { value: new Vector4(0, 0, 9, 0) },
  lookWelleC: { value: new Color('#ffffff') },
  lookView: { value: new Vector2(1920, 1080) },
  /** Nur für die Prüfansicht: x = 1 graue Flächen, y = nur Umgebungslicht. */
  lookDebug: { value: new Vector4() },
};

export type LookUniforms = typeof LOOK;

/** Himmel und Dunst als GLSL. lookSky(dir) ist die Leuchtdichte des Himmels ohne Sonnenscheibe. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 lookSunDir;
uniform vec3 lookSkyZenith;
uniform vec3 lookSkyMid;
uniform vec3 lookSkyHorizon;
uniform vec3 lookSunGlow;
uniform float lookFogDensity;
uniform float lookHazeBand;
uniform vec4 lookSea;
vec3 lookHaze( vec3 dir ) {
  float s = max( 0.0, dot( normalize( vec3( dir.x, 0.0, dir.z ) + 1e-5 ), normalize( vec3( lookSunDir.x, 0.0, lookSunDir.z ) ) ) );
  vec3 cool = mix( lookSkyHorizon, lookSkyMid, 0.42 );
  return mix( cool, mix( lookSkyHorizon, lookSunGlow, 0.45 ) * 1.12, s * s * 0.85 + 0.15 );
}
vec3 lookSky( vec3 dir ) {
  float y = max( dir.y, 0.0 );
  vec3 c = mix( lookHaze( dir ), lookSkyMid, smoothstep( 0.0, lookHazeBand, y ) );
  c = mix( c, lookSkyZenith, smoothstep( 0.12, 0.85, y ) );
  float sd = max( dot( dir, lookSunDir ), 0.0 );
  c += lookSunGlow * ( 0.16 * pow( sd, 5.0 ) + 0.4 * pow( sd, 60.0 ) );
  return c;
}
/** Meer am Horizont: die Meerfläche läuft hierhin aus, der Himmel zeigt unter dem Horizont dasselbe. */
vec3 lookSeaFar( vec3 dir ) { return mix( lookHaze( dir ), lookSea.rgb * 1.6, lookSea.w ); }
`;

/** Lautstärke und Richtung des Umgebungslichts am Punkt p mit Normale n (Weltkoordinaten). */
export const VOLUME_GLSL = /* glsl */ `
uniform highp sampler3D lookVol;
uniform highp sampler3D lookBounceC;
uniform highp sampler3D lookBounceD;
uniform vec3 lookVolMin;
uniform vec3 lookVolInv;
uniform float lookVolOn;
uniform float lookBounceGain;
float lookSkyVis( vec3 p, vec3 n ) {
  if ( lookVolOn < 0.5 ) return 1.0;
  vec3 q = ( p + n * 0.62 - lookVolMin ) * lookVolInv;
  vec3 o = abs( q - 0.5 ) - 0.5;
  float outside = smoothstep( 0.0, 0.04, max( o.x, max( o.y, o.z ) ) );
  vec4 s = texture( lookVol, clamp( q, 0.0, 1.0 ).xzy );
  float e = 0.25 * s.w + 0.5 * dot( s.xyz, n );
  // Unverdeckter Halbraum ueber dem Punkt: S0 = 2 pi, S1 = pi nach oben.
  float full = 0.25 * 6.2832 + 0.5 * 3.1416 * n.y;
  return mix( clamp( e / max( full, 0.35 ), 0.0, 1.0 ), 1.0, outside );
}
vec3 lookBounce( vec3 p, vec3 n ) {
  if ( lookVolOn < 0.5 ) return vec3( 0.0 );
  vec3 q = clamp( ( p + n * 0.9 - lookVolMin ) * lookVolInv, 0.0, 1.0 ).xzy;
  vec3 c = texture( lookBounceC, q ).rgb;
  vec4 d = texture( lookBounceD, q );
  float e = clamp( 0.25 + 0.5 * dot( d.xyz, n ) / max( d.w, 1e-4 ), 0.0, 1.0 );
  return c * e * lookBounceGain;
}
`;
