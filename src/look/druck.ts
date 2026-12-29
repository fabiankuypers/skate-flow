/**
 * src/look/druck.ts: die Oberflächen der Regenbogendruckerei (themes/regenbogen.ts), alle ohne Bilddateien aus Weltkoordinaten gerechnet.
 * druck = Regenbogenbögen mit Rasterpunkten auf dem Tisch, rolle = Farbstufen im hochgerollten Papier, bahn = laufendes Papier in den Rinnen,
 * rueck = dessen blasse Rückseite, blatt = nachtblaues Papier mit wachsenden Punkten, schnitt = Papierlagen, topf = Druckfarbe, dose = Farbdose, wolke = Wolkenmeer.
 * Farbige Flächen und blasse Fahrspur: Vertexfarbe Rot minus Blau = 1 heißt matt (Fahrspur), Grautöne ändern nichts.
 */
import { Color, Vector4 } from 'three';

/** Rot, Orange, Gelb, Grün, Petrol, Blau, Violett. Bewusst verschieden hell: Gelb trägt das Licht, Blau und Violett die Tiefe. */
export const TON = ['#e0213f', '#f0691c', '#ffc22e', '#3fa84a', '#129aa0', '#2450d8', '#7a2bd0'] as const;
/** Dieselben Farben im Schatten: Große Flächen liegen hier, der volle Ton bleibt für Kanten, Punkte und Licht. */
const TIEF = ['#5c0f2e', '#7a2c16', '#8a5814', '#14503a', '#0c4f60', '#1a2674', '#3a1a68'] as const;
/** NACHT = dunkles Tonpapier der Stapel, KARTON = Walzen und Hülsen. */
export const PAPIER = '#fff3d9', TINTE = '#191631', NACHT = '#353070', KARTON = '#5b4f86';
/** Dosen: Mitte x, z, Oberkante, Nummer in TON. Reihenfolge wie in levels/weit/regenbogen.ts. */
export const DOSEN = [[139, -94, 38, 2], [178, -93, 31, 1], [165, -49, 23, 5], [147, -8.5, 12, 3]] as const;
/** x, y = Versatz der Farbabzüge in m (Schluckauf), z = Kraft des Ereignisses, w frei. */
export const DRUCK = { lookDruck: { value: new Vector4(0.12, 0.05, 0, 0) } };

const C = new Color();
const vec = (hex: string): string => { C.set(hex); return `vec3( ${C.r.toFixed(4)}, ${C.g.toFixed(4)}, ${C.b.toFixed(4)} )`; };
const PARS = /* glsl */ `
uniform float lookTime;
uniform vec4 lookDruck;
vec3 lkTon( float i ) {
  i = mod( floor( i + 0.01 ), 7.0 );
  return i < 0.5 ? ${vec(TON[0])} : i < 1.5 ? ${vec(TON[1])} : i < 2.5 ? ${vec(TON[2])} : i < 3.5 ? ${vec(TON[3])} : i < 4.5 ? ${vec(TON[4])} : i < 5.5 ? ${vec(TON[5])} : ${vec(TON[6])};
}
vec3 lkTief( float i ) {
  i = mod( floor( i + 0.01 ), 7.0 );
  return i < 0.5 ? ${vec(TIEF[0])} : i < 1.5 ? ${vec(TIEF[1])} : i < 2.5 ? ${vec(TIEF[2])} : i < 3.5 ? ${vec(TIEF[3])} : i < 4.5 ? ${vec(TIEF[4])} : i < 5.5 ? ${vec(TIEF[5])} : ${vec(TIEF[6])};
}
// v = 0 Schatten, 1 voller Ton
vec3 lkWert( float i, float v ) { return mix( lkTief( i ), lkTon( i ), clamp( v, 0.0, 1.0 ) ); }
vec3 lkFluss( float t ) { float i = floor( t ), f = fract( t ); return mix( lkTon( i ), lkTon( i + 1.0 ), f * f * ( 3.0 - 2.0 * f ) ); }
const vec3 LK_PAPIER = ${vec(PAPIER)};
const vec3 LK_NACHT = ${vec(NACHT)};
// Rasterpunkt mit Halbmesser r (in Zellen) im gedrehten Raster; in der Ferne bleibt der Flächenanteil.
float lkPunkt( vec2 p, float zelle, float r, float px ) {
  vec2 q = mat2( 0.7071, 0.7071, -0.7071, 0.7071 ) * p / zelle;
  float aa = px / zelle;
  float d = 1.0 - smoothstep( r - aa, r + aa, length( fract( q ) - 0.5 ) );
  return mix( d, min( 1.0, 3.1416 * r * r ), smoothstep( 0.3, 0.8, aa ) );
}
// Bögen um einen Punkt weit im Norden, 12 m breit: Jeder beginnt tief im Schatten und wird zum Rand hin satt. Nach 84 m beginnt das Spektrum von vorn.
// Breite Bögen sind auch Schutz vor Flimmern: Bei voller Fahrt wechselt die Helligkeit unter dem Brett seltener als zweimal je Sekunde.
vec3 lkBogen( vec2 p, float licht, float px ) {
  float r = distance( p, vec2( 80.0, -52.0 ) ) / 12.0, i = floor( r ), f = fract( r );
  float d = lkPunkt( p, 1.24, 0.74 * smoothstep( 0.74, 1.0, f ), px );
  return mix( lkWert( i, 0.18 + 0.52 * f + licht ), lkWert( i + 1.0, 0.18 + licht ), d );
}
`;
const ENDE = (rau: string): string => /* glsl */ `
  if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
  lkRough = ${rau};
  lkNxy = vec2( 0.0 );`;
/** Faser und leichte Wolkigkeit des Papiers. */
const FASER = /* glsl */ `float fas = 0.94 + 0.1 * texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 1.3 ).a + 0.06 * ( texture2D( lookNoise, vLookP.xz / 23.0 ).g - 0.5 );
  float schmutz = clamp( max( vColor.r, max( vColor.g, vColor.b ) ), 0.0, 1.0 );`;

const FLAECHE = {
  druck: /* glsl */ `{
  ${FASER}
  float px = max( 0.004, length( fwidth( vLookP.xz ) ) * 0.7 );
  // Drei Abzüge, leicht gegeneinander versetzt: farbige Säume wie bei einem echten Druck.
  vec2 v = lookDruck.xy;
  // Große Wolken aus Licht und Schatten über den ganzen Tisch, unabhängig von den Bögen
  float licht = 1.1 * ( texture2D( lookNoise, vLookP.xz / 190.0 + 0.37 ).g - 0.5 );
  vec3 a = lkBogen( vLookP.xz + v, licht, px ), b = lkBogen( vLookP.xz, licht, px ), c = lkBogen( vLookP.xz - v.yx * vec2( 1.0, -1.0 ), licht, px );
  vec3 col = vec3( a.r, b.g, c.b );
  float matt = clamp( vColor.r - vColor.b, 0.0, 1.0 );
  // Fahrspur: abgefahrene dunkle Farbe mit einer feinen hellen Kante
  float kante = ( 1.0 - smoothstep( 0.05, 0.1, abs( matt - 0.45 ) ) ) * ( 1.0 - smoothstep( 0.05, 0.25, px ) );
  col = mix( col, col * 0.3 + LK_NACHT * 0.45, smoothstep( 0.4, 0.5, matt ) );
  col = mix( col, LK_PAPIER, kante * 0.5 );
  diffuseColor.rgb = col * fas * ( matt > 0.0 ? 1.0 : schmutz );
  ${ENDE('0.9')}
}`,
  rolle: /* glsl */ `{
  ${FASER}
  // Je steiler das Papier steht, desto weiter ist die Farbe: Rot am Fuß, Violett an der Lippe.
  float a = acos( clamp( normalize( vLookN ).y, -1.0, 1.0 ) ) / 1.5708, s = a * 7.0, w = fwidth( s ) + 0.02;
  float fuge = 1.0 - smoothstep( 0.04, 0.04 + w, min( fract( s ), 1.0 - fract( s ) ) );
  vec3 col = lkWert( min( 6.0, floor( s ) ), 0.2 + 0.66 * mix( fract( s ), 0.5, smoothstep( 0.35, 0.9, w ) ) );
  col = mix( col, LK_NACHT * 0.4, fuge * 0.8 * ( 1.0 - smoothstep( 0.35, 0.9, w ) ) );
  col = mix( LK_NACHT, col, smoothstep( 0.012, 0.02, a ) );
  diffuseColor.rgb = col * fas * schmutz;
  ${ENDE('0.78')}
}`,
  blatt: /* glsl */ `{
  ${FASER}
  vec2 p = vLookP.xz;
  float px = max( 0.004, length( fwidth( p ) ) * 0.7 );
  // Nachtblaues Tonpapier, darauf große Punkte, die quer über den Stapel wachsen und dabei die Farbe wechseln.
  float g = texture2D( lookNoise, p / 173.0 + 0.21 ).g * 1.5 - 0.12 + 0.3 * sin( ( p.x + p.y ) * 0.045 );
  float t = ( p.x - 0.6 * p.y ) / 27.0 + 70.0, gross = lkPunkt( p, 5.2, 0.43 * clamp( g, 0.0, 1.0 ), px ), kern = lkPunkt( p, 5.2, 0.27 * clamp( g, 0.0, 1.0 ), px );
  vec3 satt = lkFluss( t );
  vec3 col = LK_NACHT * ( 0.7 + 1.1 * texture2D( lookNoise, p / 87.0 ).g );
  col = mix( col, satt * 0.34, gross ); col = mix( col, satt * 0.8, kern );
  diffuseColor.rgb = col * fas * schmutz;
  ${ENDE('0.92')}
}`,
  schnitt: /* glsl */ `{
  // Tausende Blätter übereinander, dazwischen einzelne farbige Lagen.
  float y = vLookP.y + 0.05 * texture2D( lookNoise, vec2( vLookP.x + vLookP.z, vLookP.y * 0.3 ) / 19.0 ).g, px = fwidth( y );
  float l = floor( y / 0.34 ), h = lkHash( vec2( l, 3.0 ) ), f = fract( y / 0.34 );
  float fein = 0.86 + 0.14 * lkHash( vec2( floor( y / 0.045 ), 7.0 ) );
  fein = mix( fein, 0.93, smoothstep( 0.02, 0.06, px ) );
  vec3 col = mix( LK_NACHT * 0.55, vec3( 0.36, 0.3, 0.46 ), h * h );
  col = mix( col, lkWert( floor( h * 97.0 ), 0.25 + 2.6 * h ), step( h, 0.24 ) );
  col *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0, 0.1 + px * 3.0, f ) ) * ( 1.0 - smoothstep( 0.1, 0.4, px ) );
  diffuseColor.rgb = col * fein * mix( 1.0, vColor.g, 0.6 );
  ${ENDE('0.86')}
}`,
  topf: /* glsl */ `{
  // Welche Farbe hier steht: die beiden Töpfe im Tisch oder die Dose darunter.
  vec2 p = vLookP.xz, m;
  float n;
  if ( vLookP.y < 6.0 && p.y > 20.0 ) { bool west = p.x < 85.0; m = west ? vec2( 49.0, 72.0 ) : vec2( 111.0, 78.5 ); n = west ? 7.0 : 4.0; }
  else { m = vec2( ${DOSEN[0][0]}.0, ${DOSEN[0][1]}.0 ); n = ${DOSEN[0][3]}.0; ${DOSEN.slice(1).map(([x, z, , t]) => `{ vec2 q = vec2( ${x.toFixed(1)}, ${z.toFixed(1)} ); if ( distance( p, q ) < distance( p, m ) ) { m = q; n = ${t}.0; } }`).join(' ')} }
  vec3 ton = n > 6.5 ? ${vec('#c4176e')} : lkTon( n ), tief = n > 6.5 ? ${vec('#3d0a34')} : lkTief( n );
  // Fingerabdruck: Rillen um die Mitte, leicht verbogen.
  vec2 d = p - m;
  float rr = length( d * vec2( 1.0, 0.82 ) ) + 2.6 * ( texture2D( lookNoise, p / 31.0 ).g - 0.5 ) + 0.4 * sin( atan( d.y, d.x ) * 2.0 );
  float px = fwidth( rr ) / 2.1, rille = smoothstep( 0.32 - px, 0.32 + px, abs( fract( rr / 2.1 ) - 0.5 ) * 2.0 * 0.62 );
  rille = mix( rille, 0.5, smoothstep( 0.25, 0.7, px ) );
  float flach = smoothstep( 0.9, 0.98, normalize( vLookN ).y );
  // In der Mitte tief, zum Rand hin satt: Der Topf sieht so tief aus, wie er ist.
  float satt = smoothstep( 1.0, 17.0, length( d ) );
  vec3 col = mix( mix( tief, ton, 0.1 + 0.6 * satt ), ton, 0.2 * rille * flach );
  col *= 0.62 + 0.38 * smoothstep( 0.0, 0.7, normalize( vLookN ).y );
  diffuseColor.rgb = col;
  ${ENDE('0.24 + 0.2 * rille * flach')}
}`,
  dose: /* glsl */ `{
  // Blech mit Rillen, darüber läuft oben die Farbe herunter.
  vec2 p = vLookP.xz, m = vec2( ${DOSEN[0][0]}.0, ${DOSEN[0][1]}.0 );
  float n = ${DOSEN[0][3]}.0, o = ${DOSEN[0][2]}.0;
  ${DOSEN.slice(1).map(([x, z, y, t]) => `{ vec2 q = vec2( ${x.toFixed(1)}, ${z.toFixed(1)} ); if ( distance( p, q ) < distance( p, m ) ) { m = q; n = ${t}.0; o = ${y}.0; } }`).join('\n  ')}
  float tief = o - vLookP.y, s = p.x + p.y, lauf = 1.0 + 5.2 * pow( texture2D( lookNoise, vec2( s / 17.0, 0.3 ) ).g, 1.6 ) + 1.6 * texture2D( lookNoise, vec2( s / 3.7, 0.7 ) ).r;
  float farbe = 1.0 - smoothstep( lauf - 0.05, lauf + 0.05, tief );
  float rand = 1.0 - smoothstep( 0.0, 0.3, abs( tief - 9.5 ) );
  vec3 blech = vec3( 0.17, 0.16, 0.26 ) * ( 0.8 + 0.2 * smoothstep( 0.2, 0.8, abs( fract( tief / 0.9 ) - 0.5 ) * 2.0 ) );
  // Etikett: breites Papierband mit der Farbe der Dose.
  float eti = smoothstep( 4.7, 4.75, tief ) * ( 1.0 - smoothstep( 8.4, 8.45, tief ) );
  blech = mix( blech, LK_PAPIER * 0.62, eti ); blech = mix( blech, lkTon( n ), eti * smoothstep( 6.2, 6.25, tief ) * ( 1.0 - smoothstep( 7.4, 7.45, tief ) ) );
  diffuseColor.rgb = mix( blech * ( 1.0 - 0.3 * rand ), lkWert( n, 1.0 - 0.09 * tief ), farbe );
  ${ENDE('mix( 0.42, 0.2, farbe )')}
}`,
  bahn: /* glsl */ `{
  // uv.x = Meter in Laufrichtung, uv.y = 0 bis 1 quer. Sieben Streifen, das Papier läuft mit Bandtempo.
  float s = vLookUv.x - lookTime * 21.0, q = vLookUv.y * 7.0, wq = fwidth( q ), ws = fwidth( vLookUv.x );
  vec3 col = lkWert( clamp( floor( q ), 0.0, 6.0 ), 0.26 + 0.6 * mix( abs( fract( q ) - 0.5 ) * 2.0, 0.5, smoothstep( 0.3, 0.9, wq ) ) );
  float fuge = 1.0 - smoothstep( 0.035, 0.035 + wq, min( fract( q ), 1.0 - fract( q ) ) );
  col = mix( col, LK_NACHT * 0.35, fuge * 0.85 * ( 1.0 - smoothstep( 0.4, 1.0, wq ) ) );
  // Pfeile in der Mitte und kurze Marken in den Nachbarstreifen: weit auseinander und nur wenig heller, damit das laufende Papier nicht flimmert
  float quer = abs( vLookUv.y - 0.5 ) * 7.0, k = fract( ( s + quer * 1.7 ) / 21.0 ) * 21.0;
  float nah = 1.0 - smoothstep( 0.5, 2.2, ws );
  float pfeil = step( quer, 1.42 ) * smoothstep( 0.0, ws + 0.02, k ) * ( 1.0 - smoothstep( 1.8, 1.8 + ws + 0.02, k ) );
  float strich = step( abs( fract( q ) - 0.5 ), 0.07 ) * step( 2.0, quer ) * step( fract( s / 10.5 ), 0.16 );
  col = mix( col, LK_PAPIER, max( pfeil * 0.3, strich * 0.3 ) * nah );
  diffuseColor.rgb = col * ( 0.95 + 0.05 * texture2D( lookNoise, vec2( s, vLookUv.y * 16.0 ) / 1.7 ).a );
  ${ENDE('0.5')}
}`,
  rueck: /* glsl */ `{
  // Von unten: dunkles Papier, die Farben scheinen nur durch.
  float s = vLookUv.x - lookTime * 21.0, q = vLookUv.y * 7.0;
  vec3 col = mix( LK_NACHT, lkTon( clamp( floor( q ), 0.0, 6.0 ) ), 0.3 );
  col *= 1.0 - 0.12 * step( fract( s / 7.0 ), 0.07 ) * ( 1.0 - smoothstep( 0.4, 1.6, fwidth( vLookUv.x ) ) );
  diffuseColor.rgb = col;
  ${ENDE('0.8')}
}`,
  wolke: /* glsl */ `{
  vec2 p = vLookP.xz;
  float d = length( vLookP - cameraPosition );
  float a = texture2D( lookNoise, p / 61.0 + lookTime * 0.0004 ).g, b = texture2D( lookNoise, p / 17.0 - lookTime * 0.0009 ).r, c = texture2D( lookNoise, p / 5.1 ).a;
  float bausch = a * 0.55 + b * 0.3 + c * 0.15, hoch = smoothstep( -19.0, -8.0, vLookP.y );
  // Nachtwolken: unten fast schwarz, die Kuppen im letzten Licht, dazu ein Hauch der Farben von oben.
  vec3 col = mix( vec3( 0.016, 0.022, 0.095 ), vec3( 0.23, 0.19, 0.4 ), clamp( bausch * 0.95 + hoch * 0.6 - 0.15, 0.0, 1.0 ) );
  col = mix( col, col * ( 0.55 + 0.75 * lkFluss( length( p - vec2( 80.0, 60.0 ) ) / 74.0 ) ), 0.42 );
  diffuseColor.rgb = col * mix( 1.0, vColor.g, 0.8 );
  if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
  lkRough = 1.0;
  lkNxy = ( vec2( b, c ) - 0.5 ) * 0.5 * ( 1.0 - smoothstep( 60.0, 260.0, d ) );
}`,
} as const;

export type DruckId = keyof typeof FLAECHE;
export const istDruck = (id: string): id is DruckId => id in FLAECHE;
export const druckOpts = (id: DruckId): { rough: number; surface: string; pars: string; uniforms: Record<string, { value: unknown }> } => ({ rough: 0.6, surface: FLAECHE[id], pars: PARS, uniforms: DRUCK });
