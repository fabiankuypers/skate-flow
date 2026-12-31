/**
 * src/look/shared.ts: Werte und GLSL, die Himmel, Licht, Nebel und alle Look-Materialien teilen.
 * Die Werte setzt die Bildwelt der jeweiligen Map (theme.ts). Alles liegt hier einmal, damit Dunstfarbe und Himmel am Horizont immer dieselbe Farbe haben.
 *
 * Koordinaten: x Ost, y oben, z Süd (Norden = -z). Farben sind linear, sofern nicht als Hex genannt.
 */

import { Color, Matrix4, Vector2, Vector3, Vector4, type Texture } from 'three';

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
  /** Dunst dicht über dem Boden: 1 im Freien, 0 in Hallen. */
  lookBodenDunst: { value: 1 },
  lookNoise: { value: null as Texture | null },
  /** Körnung von Beton und Asphalt (noise.ts): Gefälle, Höhe, Ton. */
  lookKorn: { value: null as Texture | null },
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
  /** Zweites, gröberes Lichtfeld für das Außengebiet, in derselben Textur darüber: Anteil des ersten, halbe Randschicht unten und oben, an. */
  lookVolMin2: { value: new Vector3() },
  lookVolInv2: { value: new Vector3(1, 1, 1) },
  lookVolTeil: { value: new Vector4(1, 0, 0, 0) },
  lookVolOn: { value: 0 },
  lookBounceGain: { value: 1 },
  /** Bremst helle Lichtinseln der Nachtfassung, 0 = aus. */
  lookDeckel: { value: 0 },
  /** Schatten der Nachtlampen (laternen.ts), je Ebene Höhe und Helligkeit. Ecke x z und Maßstab, w = 0: aus. */
  lookLaterne: { value: null as Texture | null },
  lookLaterneM: { value: new Vector4() },
  lookRim: { value: new Color(0) },
  lookTime: { value: 0 },
  /** Das vorige Bild in halber Größe mit Mip-Stufen (kette.ts): rgb Farbe, a Tiefe in m. */
  lookVor: { value: null as Texture | null },
  /** Spiegelbild der Böden dazu (spiegel.ts), Farbe mal Deckung, mit Mip-Stufen. */
  lookSpiegelB: { value: null as Texture | null },
  lookVorM: { value: new Matrix4() },
  /** x = 1: vorhanden, y = Bildhöhe in Punkten, z = Kehrwert des halben Öffnungswinkels. */
  lookVorAn: { value: new Vector3() },
  /** Die fahrende Figur als weiche Kapsel vom Brett (xyz, w = 1: vorhanden) bis zum Kopf: Spiegelbild und Schatten im Umgebungslicht. */
  lookFigur: { value: new Vector4(0, -999, 0, 0) },
  lookFigurK: { value: new Vector3(0, -998, 0) },
  /** Erleuchtete Fenster ferner Häuser: Anteil und Helligkeit. */
  lookFenster: { value: new Vector2(0.06, 0.6) },
  /** Farbgebung: Kontrast, Sättigung, Überstrahlen, Fußpunkt der Kurve; dazu Ton der Schatten und der Lichter. */
  lookBild: { value: new Vector4(1, 1, 0.05, 1.33) },
  lookTonS: { value: new Color('#ffffff') },
  lookTonL: { value: new Color('#ffffff') },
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
uniform float lookBodenDunst;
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
vec3 lookSeaFar( vec3 dir ) {
  // Flach gesehen spiegelt das Meer den Himmel knapp über dem Horizont, steiler gesehen zeigt es seine eigene Farbe. Unter der Sonne liegt eine Lichtbahn.
  float t = clamp( - dir.y * 7.0, 0.0, 1.0 );
  vec3 glanz = mix( lookHaze( dir ), lookSkyMid, 0.45 + 0.3 * t ) * 0.74;
  vec3 c = mix( lookSea.rgb * 1.25, glanz, mix( 0.6, 0.24, t ) );
  float s = max( 0.0, dot( normalize( dir.xz + 1e-5 ), normalize( lookSunDir.xz + 1e-5 ) ) );
  c += lookSunGlow * ( 0.2 * pow( s, 90.0 ) + 0.07 * pow( s, 14.0 ) ) * ( 1.0 - 0.6 * t ) * smoothstep( 0.9, 0.3, lookSunDir.y );
  return mix( lookHaze( dir ), c, mix( lookSea.w * 0.6, 1.0, smoothstep( 0.0, 0.06, - dir.y ) ) );
}
`;

/** Lautstärke und Richtung des Umgebungslichts am Punkt p mit Normale n (Weltkoordinaten). */
export const VOLUME_GLSL = /* glsl */ `
uniform highp sampler3D lookVol;
uniform highp sampler3D lookBounceC;
uniform highp sampler3D lookBounceD;
uniform vec3 lookVolMin;
uniform vec3 lookVolInv;
uniform vec3 lookVolMin2;
uniform vec3 lookVolInv2;
uniform vec4 lookVolTeil;
uniform float lookVolOn;
uniform float lookBounceGain;
uniform float lookDeckel;
float lookRaus( vec3 q ) { vec3 o = abs( q - 0.5 ) - 0.5; return max( o.x, max( o.y, o.z ) ); }
vec3 lookUnten( vec3 q ) { return lookVolTeil.w < 0.5 ? clamp( q, 0.0, 1.0 ).xzy : vec3( clamp( q.xz, 0.0, 1.0 ), clamp( q.y, lookVolTeil.y, 1.0 - lookVolTeil.y ) * lookVolTeil.x ); }
vec3 lookOben( vec3 q ) { return vec3( clamp( q.xz, 0.0, 1.0 ), mix( lookVolTeil.x, 1.0, clamp( q.y, lookVolTeil.z, 1.0 - lookVolTeil.z ) ) ); }
float lookSkyVis( vec3 p, vec3 n ) {
  if ( lookVolOn < 0.5 ) return 1.0;
  vec3 q = ( p + n * 0.62 - lookVolMin ) * lookVolInv;
  float r = lookRaus( q ), outside = smoothstep( 0.0, 0.04, r );
  vec4 s;
  if ( lookVolTeil.w > 0.5 && r > -0.04 ) {
    vec3 q2 = ( p + n * 1.2 - lookVolMin2 ) * lookVolInv2;
    s = texture( lookVol, lookOben( q2 ) );
    if ( r < 0.0 ) s = mix( texture( lookVol, lookUnten( q ) ), s, smoothstep( -0.04, 0.0, r ) );
    outside = smoothstep( 0.0, 0.04, lookRaus( q2 ) );
  } else s = texture( lookVol, lookUnten( q ) );
  float e = 0.25 * s.w + 0.5 * dot( s.xyz, n );
  // Unverdeckter Halbraum ueber dem Punkt: S0 = 2 pi, S1 = pi nach oben.
  float full = 0.25 * 6.2832 + 0.5 * 3.1416 * n.y;
  return mix( clamp( e / max( full, 0.35 ), 0.0, 1.0 ), 1.0, outside );
}
vec3 lookBounce( vec3 p, vec3 n ) {
  if ( lookVolOn < 0.5 ) return vec3( 0.0 );
  vec3 q = ( p + n * 0.9 - lookVolMin ) * lookVolInv, u = lookUnten( q );
  float r = lookRaus( q ), w = lookVolTeil.w > 0.5 ? smoothstep( -0.04, 0.0, r ) : 0.0;
  // Am Übergang der beiden Felder werden beide gelesen, sonst nur eins
  vec3 q2 = lookOben( ( p + n * 1.5 - lookVolMin2 ) * lookVolInv2 );
  vec3 c = texture( lookBounceC, w < 1.0 ? u : q2 ).rgb;
  vec4 d = texture( lookBounceD, w < 1.0 ? u : q2 );
  if ( w > 0.0 && w < 1.0 ) { c = mix( c, texture( lookBounceC, q2 ).rgb, w ); d = mix( d, texture( lookBounceD, q2 ), w ); }
  float e = clamp( 0.25 + 0.5 * dot( d.xyz, n ) / max( d.w, 1e-4 ), 0.0, 1.0 );
  c *= e * lookBounceGain;
  // Schwaches Lampenlicht sieht das Auge fast ohne Farbe: Sonst liegt der Mondschatten als brauner Fleck am Boden. Nah an der Laterne bleibt es warm
  if ( lookDeckel > 0.0 ) { float l = dot( c, vec3( 0.3, 0.59, 0.11 ) ); c = mix( c, l * vec3( 0.93, 0.97, 1.22 ), 0.85 * ( 1.0 - smoothstep( 0.8, 3.6, l ) ) ); }
  // Nachts brennt keine Lichtinsel aus: Je heller, desto weniger kommt dazu
  return c / ( 1.0 + lookDeckel * max( c.r, max( c.g, c.b ) ) );
}
`;

/** Lage des Bretts unter lookFigur: Richtung zur Nose und nach oben. Für die Zwischenbilder (zwischenbild.ts). */
export const BRETT = { nose: new Vector3(0, 0, -1), oben: new Vector3(0, 1, 0) };
