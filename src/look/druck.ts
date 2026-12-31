/**
 * src/look/druck.ts: die Oberflächen der Regenbogendruckerei (themes/regenbogen.ts), Muster aus Weltkoordinaten gerechnet, auf echten Belägen (BELAG) oder frei (FLAECHE).
 * druck = lackierter Estrich mit Regenbogenbögen, rolle = lackierte Holzplatten in Farbstufen, bahn = laufendes Papier in den Rinnen,
 * rueck = dessen blasse Rückseite, blatt = Bühnenboden mit gemalten Kreisen, schnitt = Papierlagen, topf = Beckenlack, dose = Farbdose, wolke = Wolkenmeer.
 * Farbige Flächen und blasse Fahrspur: Vertexfarbe Rot minus Blau = 1 heißt matt (Fahrspur), Grautöne ändern nichts.
 */
import { Color, Vector4 } from 'three';
import { LOOK } from './shared';
import type { Spec } from './surfaces';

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
/** Schmutz und Verschattung des Bausatzes, dazu gedämpfte Druckfarbe: Lack auf einem Boden ist nie so satt wie Licht. */
const LACK = /* glsl */ `float schmutz = clamp( max( vColor.r, max( vColor.g, vColor.b ) ), 0.0, 1.0 );`;
/** Abrieb: Wo viel gefahren wird, kommt der helle Estrich durch den Lack. s = Stärke. */
const ABRIEB = /* glsl */ `
  float korn = texture2D( lookNoise, pl / 0.63 ).a, fleck = smoothstep( 0.5, 0.8, mB.r * 0.55 + mC.g * 0.45 );
  float ab = smoothstep( 0.62, 0.86, fleck * 0.55 + korn * 0.6 );`;
/** Schrauben am Plattenrand alle 30 cm (Raster m), zwei Zentimeter vom Stoß. */
const SCHRAUBEN = (b: string, h: string): string => /* glsl */ `
  {
    vec2 P = vec2( ${b}, ${h} ), g = ( fract( vLookUv / P ) ) * P, r = min( g, P - g );
    float px = length( fwidth( vLookUv ) );
    vec2 q = r.x < r.y ? vec2( r.x - 0.045, ( fract( g.y / 0.305 ) - 0.5 ) * 0.305 ) : vec2( r.y - 0.045, ( fract( g.x / 0.305 ) - 0.5 ) * 0.305 );
    float d = length( q ), an = 1.0 - smoothstep( 0.006, 0.02, px );
    a = mix( a, vec3( 0.32, 0.31, 0.3 ), ( 1.0 - smoothstep( 0.008, 0.011, d ) ) * an );
    a *= 1.0 - 0.45 * an * ( 1.0 - smoothstep( 0.0, 0.004, abs( d - 0.011 ) ) );
  }`;

/** Lackierte Beläge: Muster gerechnet, darunter echte Estrich-, Holz- und Blechbilder mit Fugen, Rollspuren und Spiegelung. */
const BELAG = {
  druck: {
    set: 'abgenutzt', tile: 3.2, tint: '#ffffff', contrast: 0.5, rough: 0.27, roughVar: 1, normal: 0.3, macro: 0.16, antiTile: true, joints: [4, 4, 0.01], cells: 0.07, wear: 1, nass: 0.95,
    farbe: /* glsl */ `{
  ${LACK}
  ${ABRIEB}
  float px = max( 0.004, length( fwidth( pl ) ) * 0.7 );
  vec2 v = lookDruck.xy * ( 0.25 + lookDruck.z );
  float licht = 0.9 * ( texture2D( lookNoise, pl / 190.0 + 0.37 ).g - 0.5 );
  vec3 A = lkBogen( pl + v, licht, px ), B = lkBogen( pl, licht, px ), C = lkBogen( pl - v.yx * vec2( 1.0, -1.0 ), licht, px );
  vec3 col = vec3( A.r, B.g, C.b );
  float matt = clamp( vColor.r - vColor.b, 0.0, 1.0 ), bahn = smoothstep( 0.35, 0.55, matt );
  // Fahrspur: zwei gelbe Randlinien auf dunklem Estrich, die Farbe daneben nur an den Rändern abgefahren
  float kante = ( 1.0 - smoothstep( 0.05, 0.1, abs( matt - 0.45 ) ) ) * ( 1.0 - smoothstep( 0.05, 0.25, px ) );
  col = mix( col, vec3( 0.108, 0.104, 0.114 ), bahn );
  col = mix( col, vec3( 0.62, 0.52, 0.3 ), kante * 0.75 );
  col = mix( vec3( dot( col, vec3( 0.3, 0.55, 0.15 ) ) ), col, 0.86 );
  col = mix( col, col * 0.55 + vec3( 0.045, 0.045, 0.055 ), ab * ( 0.3 + 0.35 * kante ) );
  a *= col * ( matt > 0.0 ? 1.0 : schmutz );
  rough += 0.3 * ab + 0.14 * bahn;
}`,
  },
  rolle: {
    set: 'dielen', tile: 2.4, tint: '#ffffff', contrast: 0.5, rough: 0.3, roughVar: 0.9, normal: 0.24, macro: 0.3, antiTile: true, joints: [2.44, 1.22, 0.009], cells: 0.16, wear: 0.9,
    farbe: /* glsl */ `{
  ${LACK}
  // Lackierte Birkenplatten: Je steiler die Wand, desto weiter ist die Farbe, Rot am Fuß, Violett an der Lippe.
  float w0 = acos( clamp( lkGn.y, -1.0, 1.0 ) ) / 1.5708, s = w0 * 7.0, w = fwidth( s ) + 0.02;
  vec3 col = lkWert( min( 6.0, floor( s ) ), 0.42 + 0.3 * mC.g );
  col = mix( col, vec3( 0.045, 0.045, 0.06 ), ( 1.0 - smoothstep( 0.03, 0.03 + w, min( fract( s ), 1.0 - fract( s ) ) ) ) * 0.45 * ( 1.0 - smoothstep( 0.35, 0.9, w ) ) );
  col = mix( vec3( 0.055, 0.05, 0.075 ), col, smoothstep( 0.012, 0.02, w0 ) );
  // Rollen haben helle Bahnen quer zur Rampe gezogen, an den Plattenstößen platzt der Lack.
  float zug = smoothstep( 0.55, 0.9, texture2D( lookNoise, vec2( ( vLookP.x + vLookP.z ) / 0.9, vLookP.y / 9.0 ) ).b );
  vec2 g = fract( vLookUv / vec2( 2.44, 1.22 ) ) * vec2( 2.44, 1.22 ), r2 = min( g, vec2( 2.44, 1.22 ) - g );
  float platz = ( 1.0 - smoothstep( 0.0, 0.07, min( r2.x, r2.y ) ) ) * smoothstep( 0.5, 0.75, mC.r );
  col = mix( vec3( dot( col, vec3( 0.3, 0.55, 0.15 ) ) ), col, 0.84 );
  col = mix( col, vec3( 0.33, 0.225, 0.13 ), platz * 0.8 );
  // Unten in der Biegung ist der Lack grau gefahren, oben klebt Staub
  float spur = smoothstep( 0.42, 0.7, mB.r * 0.5 + mC.g * 0.5 ) * smoothstep( 0.02, 0.16, w0 ) * ( 1.0 - smoothstep( 0.5, 0.95, w0 ) );
  col = mix( col, vec3( dot( col, vec3( 0.34, 0.5, 0.16 ) ) ) * 0.7 + 0.035, spur * 0.55 );
  a *= col * schmutz * ( 1.0 + 0.55 * zug ) * ( 0.8 + 0.4 * mB.a );
  rough += 0.1 * zug + 0.3 * platz + 0.22 * spur;
  ${SCHRAUBEN('2.44', '1.22')}
}`,
  },
  blatt: {
    set: 'dielen', tile: 2.4, tint: '#ffffff', contrast: 0.8, rough: 0.34, roughVar: 0.9, normal: 0.6, macro: 0.26, joints: [2.44, 1.22, 0.009], cells: 0.34, wear: 0.9, nass: 0.95,
    farbe: /* glsl */ `{
  ${LACK}
  ${ABRIEB}
  // Bühnenboden aus dunkel gestrichenen Platten, darauf gemalte Kreise, die quer über den Stapel wachsen.
  float px = max( 0.004, length( fwidth( pl ) ) * 0.7 );
  float g = texture2D( lookNoise, pl / 173.0 + 0.21 ).g * 1.5 - 0.12 + 0.3 * sin( ( pl.x + pl.y ) * 0.045 ), t = ( pl.x - 0.6 * pl.y ) / 27.0 + 70.0;
  // Mit der Rolle gemalt: Der Rand franst aus, Räder haben die Farbe in Fahrtrichtung bis aufs Holz abgezogen, an den Stößen platzt sie
  vec4 fein = texture2D( lookNoise, pl / vec2( 0.55, 0.16 ) ), mitte = texture2D( lookNoise, pl / 2.3 );
  vec2 pr = pl + ( vec2( fein.r, fein.b ) - 0.5 ) * 0.09 + ( vec2( mitte.r, mitte.b ) - 0.5 ) * 0.1;
  float gross = lkPunkt( pr, 5.2, 0.43 * clamp( g, 0.0, 1.0 ), px ), kern = lkPunkt( pr, 5.2, 0.3 * clamp( g, 0.0, 1.0 ), px );
  vec2 st = fract( vLookUv / vec2( 2.44, 1.22 ) ) * vec2( 2.44, 1.22 ), sr = min( st, vec2( 2.44, 1.22 ) - st );
  float kratz = texture2D( lookNoise, vec2( pl.x * 0.35 + pl.y * 0.1, pl.y * 6.0 ) ).a;
  float chip = smoothstep( 0.5, 0.62, 0.42 * fein.a + 0.36 * mitte.g + 0.24 * kratz + 0.2 * fleck + 0.12 * ( 1.0 - smoothstep( 0.0, 0.1, min( sr.x, sr.y ) ) ) - 0.02 );
  vec3 satt = lkFluss( t ), col = mix( vec3( 0.082, 0.08, 0.1 ), vec3( 0.135, 0.126, 0.146 ), mB.g );
  satt = mix( vec3( dot( satt, vec3( 0.3, 0.55, 0.15 ) ) ), satt, 0.82 );
  col = mix( col, satt * 0.55, gross ); col = mix( col, vec3( 0.55, 0.5, 0.42 ), ( gross - lkPunkt( pr, 5.2, 0.4 * clamp( g, 0.0, 1.0 ), px ) ) * 0.7 ); col = mix( col, satt * 0.8, kern );
  // Startplatz: Statt der Kreise führt ein breites, abgefahrenes Regenbogenband mit hellen Rändern in weitem Schwung nach vorn
  if ( vLookP.y > 40.0 ) {
    float q = ( pr.x - 70.0 - 7.5 * sin( ( pl.y + 104.0 ) / 13.5 ) ) / ( 0.95 * sqrt( 1.0 + 0.31 * pow( cos( ( pl.y + 104.0 ) / 13.5 ), 2.0 ) ) ) + 3.5, aa = px / 0.95 + 0.012;
    float drin = smoothstep( -aa, aa, q ) * smoothstep( -aa, aa, 7.0 - q ), rand = drin * ( 1.0 - smoothstep( 0.1 - aa, 0.1 + aa, min( min( abs( q ), abs( 7.0 - q ) ), 9.0 ) ) );
    vec3 bahn = lkTon( clamp( floor( q ), 0.0, 6.0 ) );
    bahn = mix( vec3( dot( bahn, vec3( 0.3, 0.55, 0.15 ) ) ), bahn, 0.8 ) * 0.62 + 0.02;
    float fuge = 1.0 - smoothstep( 0.03, 0.03 + 2.0 * aa, min( fract( q ), 1.0 - fract( q ) ) );
    bahn *= 1.0 - 0.4 * fuge;
    col = mix( mix( vec3( 0.088, 0.078, 0.088 ), vec3( 0.16, 0.135, 0.128 ), mB.g ), mix( bahn, vec3( 0.5, 0.46, 0.39 ), rand ), drin );
    gross = drin;
  }
  col *= 0.86 + 0.28 * mitte.b;
  // Abgefahren: erst ein grauer Schleier in Rollrichtung, dann blankes Birkenholz mit dunklem Rand
  float bloss = smoothstep( 0.35, 0.9, chip ), saum = chip * ( 1.0 - bloss );
  col = mix( col, mix( vec3( 0.17, 0.125, 0.085 ), vec3( 0.36, 0.265, 0.17 ), 0.55 * fein.g + 0.45 * kratz ), bloss * mix( 0.62, 0.85, gross ) );
  col *= 1.0 - 0.35 * saum;
  col = mix( col, vec3( dot( col, vec3( 0.34, 0.5, 0.16 ) ) ) + 0.05, 0.4 * smoothstep( 0.56, 0.72, kratz ) * smoothstep( 0.4, 0.62, mC.b * 0.5 + mB.a * 0.5 ) );
  col = mix( col, col * 0.6 + vec3( 0.04, 0.04, 0.05 ), ab * 0.45 );
  a *= col * schmutz;
  rough += 0.3 * ab + 0.3 * chip;
  // Konfetti vom letzten Abend: kleine Papierschnipsel, in Nestern zusammengeweht, in der Ferne nur noch ein Hauch
  {
    float nest = smoothstep( 0.5, 0.72, texture2D( lookNoise, pl / 11.0 + 0.6 ).g * 0.6 + mitte.r * 0.4 ), da = 1.0 - smoothstep( 0.012, 0.03, px );
    vec2 zz = pl / 0.115, zi = floor( zz ), zf = fract( zz ) - 0.5;
    vec4 hh = fract( sin( vec4( dot( zi, vec2( 127.1, 311.7 ) ), dot( zi, vec2( 269.5, 183.3 ) ), dot( zi, vec2( 419.2, 371.9 ) ), dot( zi, vec2( 71.7, 157.3 ) ) ) ) * 43758.5453 );
    float w = hh.x * 6.283, cw = cos( w ), sw = sin( w ); vec2 k2 = abs( mat2( cw, sw, -sw, cw ) * ( zf - ( hh.yz - 0.5 ) * 0.5 ) );
    float kon = step( hh.w, 0.5 * nest ) * step( k2.x, 0.17 ) * step( k2.y, 0.075 + 0.07 * hh.x ) * da;
    a = mix( a, lkTon( hh.y * 7.0 ) * 0.75 + 0.05, kon ); rough = mix( rough, 0.75, kon );
  }
  ${SCHRAUBEN('2.44', '1.22')}
}`,
  },
  schnitt: {
    set: 'conc_smooth', tile: 2.6, tint: '#ffffff', contrast: 1.2, rough: 0.82, roughVar: 0.4, normal: 0.5, macro: 0.24, streaks: 0.75,
    farbe: /* glsl */ `{
  // Gepresste Papier- und Pappstapel: Pakete von 34 cm mit Schattenfuge, darin einzelne Bogenlagen, manche durchgefärbt.
  float y = vLookP.y + 0.035 * ( mC.g - 0.5 ), px = fwidth( y ), P = 0.34, l = floor( y / P ), f = fract( y / P ), h = lkHash( vec2( l, 3.0 ) );
  float lage = lkHash( vec2( floor( y / 0.028 ), 7.0 ) ), nah = 1.0 - smoothstep( 0.008, 0.03, px );
  vec3 col = h < 0.5 ? mix( vec3( 0.2, 0.135, 0.08 ), vec3( 0.33, 0.24, 0.15 ), h * 2.0 ) : h < 0.76 ? vec3( 0.46, 0.43, 0.37 ) : vec3( 0.055, 0.055, 0.1 );
  vec3 bunt = lkWert( floor( h * 97.0 ), 0.55 );
  col = mix( col, mix( vec3( dot( bunt, vec3( 0.3, 0.55, 0.15 ) ) ), bunt, 0.8 ), step( fract( h * 13.0 ), 0.3 ) );
  col *= 1.0 + ( lage - 0.5 ) * 0.5 * nah;
  float fuge = ( 1.0 - smoothstep( 0.0, 0.07 + px * 3.0, f ) ) * ( 1.0 - smoothstep( 0.12, 0.4, px ) );
  col *= 1.0 - 0.72 * fuge; col *= 0.82 + 0.18 * smoothstep( 0.0, 0.4, f );
  a *= col * mix( 1.0, vColor.g, 0.6 );
  if ( ! lkFloor ) nxy.y += ( ( 1.0 - smoothstep( 0.04, 0.16, f ) ) * -0.9 + smoothstep( 0.84, 0.97, f ) * 0.9 ) * ( 1.0 - smoothstep( 0.02, 0.09, px ) );
}`,
  },
  topf: {
    set: 'stucco_old', tile: 2.2, tint: '#ffffff', contrast: 0.35, rough: 0.2, roughVar: 0.8, normal: 0.22, macro: 0.12, antiTile: true, wear: 0.7,
    farbe: /* glsl */ `{
  ${ABRIEB}
  // Welche Farbe hier steht: die beiden Töpfe im Tisch oder die Dose darunter. Dick aufgetragener Schwimmbadlack mit feinen Ringen.
  vec2 m; float n;
  if ( vLookP.y < 6.0 && vLookP.z > 20.0 ) { bool west = vLookP.x < 85.0; m = west ? vec2( 49.0, 72.0 ) : vec2( 111.0, 78.5 ); n = west ? 7.0 : 4.0; }
  else { m = vec2( ${DOSEN[0][0]}.0, ${DOSEN[0][1]}.0 ); n = ${DOSEN[0][3]}.0; ${DOSEN.slice(1).map(([x, z, , t]) => `{ vec2 q = vec2( ${x.toFixed(1)}, ${z.toFixed(1)} ); if ( distance( vLookP.xz, q ) < distance( vLookP.xz, m ) ) { m = q; n = ${t}.0; } }`).join(' ')} }
  vec3 ton = n > 6.5 ? ${vec('#b3256c')} : lkTon( n ), tief = n > 6.5 ? ${vec('#4a1238')} : lkTief( n );
  float r = length( ( vLookP.xz - m ) * vec2( 1.0, 0.82 ) ), px = fwidth( r ), ring = 1.0 - smoothstep( 0.05, 0.05 + px, abs( fract( r / 2.6 ) - 0.5 ) * 2.6 );
  vec3 col = mix( tief * 1.5, ton, 0.35 + 0.4 * smoothstep( 1.0, 12.0, r ) );
  col = mix( vec3( dot( col, vec3( 0.3, 0.55, 0.15 ) ) ), col, 0.84 );
  col = mix( col, vec3( 0.6, 0.56, 0.48 ), ring * 0.45 * smoothstep( 0.86, 0.97, lkGn.y ) );
  col = mix( col, vec3( 0.3, 0.28, 0.26 ), ab * 0.5 );
  a *= col;
  rough += 0.3 * ab;
}`,
  },
  dose: {
    set: 'paintmetal', tile: 3.4, tint: '#ffffff', contrast: 0.14, rough: 0.34, roughVar: 0.5, normal: 0.3, macro: 0.2, antiTile: true, streaks: 0.6, metal: 0.25,
    farbe: /* glsl */ `{
  // Blech mit Sicken und Etikett, darüber läuft oben die Farbe herunter.
  vec2 p = vLookP.xz, m = vec2( ${DOSEN[0][0]}.0, ${DOSEN[0][1]}.0 );
  float n = ${DOSEN[0][3]}.0, o = ${DOSEN[0][2]}.0;
  ${DOSEN.slice(1).map(([x, z, y, t]) => `{ vec2 q = vec2( ${x.toFixed(1)}, ${z.toFixed(1)} ); if ( distance( p, q ) < distance( p, m ) ) { m = q; n = ${t}.0; o = ${y}.0; } }`).join('\n  ')}
  float tief = o - vLookP.y, s = p.x + p.y, lauf = 1.0 + 5.2 * pow( texture2D( lookNoise, vec2( s / 17.0, 0.3 ) ).g, 1.6 ) + 1.6 * texture2D( lookNoise, vec2( s / 3.7, 0.7 ) ).r;
  float farbe = 1.0 - smoothstep( lauf - 0.05, lauf + 0.05, tief ), sicke = fract( tief / 0.9 );
  vec3 col = vec3( 0.36, 0.36, 0.38 );
  float eti = smoothstep( 4.7, 4.75, tief ) * ( 1.0 - smoothstep( 8.4, 8.45, tief ) );
  col = mix( col, vec3( 0.52, 0.47, 0.38 ), eti ); col = mix( col, lkTon( n ) * 0.8, eti * smoothstep( 6.2, 6.25, tief ) * ( 1.0 - smoothstep( 7.4, 7.45, tief ) ) );
  // Etikett: Rasterpunkte, Randlinien, Passerkreuze; die Farbe oben ist dick, ihr Rand wirft einen Schatten
  float pe = fwidth( s ), kr = 1.0 - smoothstep( 0.03, 0.03 + pe, min( abs( fract( s / 6.0 ) - 0.5 ) * 6.0, abs( tief - 5.5 ) ) ); kr *= step( abs( fract( s / 6.0 ) - 0.5 ) * 6.0, 0.4 ) * step( abs( tief - 5.5 ), 0.4 );
  col = mix( col, vec3( 0.07 ), eti * max( kr, 1.0 - smoothstep( 0.03, 0.03 + pe, min( abs( tief - 4.95 ), abs( tief - 8.2 ) ) ) ) * 0.8 );
  float ras = smoothstep( 0.18, 0.3, length( fract( vec2( s + tief, s - tief ) * 2.2 ) - 0.5 ) ); col *= 1.0 - eti * 0.16 * ( 1.0 - ras ) * ( 1.0 - smoothstep( 0.1, 0.4, pe * 2.2 ) );
  float dick = tief - lauf; col *= 1.0 - 0.45 * ( 1.0 - farbe ) * ( 1.0 - smoothstep( 0.0, 0.5, dick ) );
  vec3 nass = lkWert( n, 0.62 ) * ( 0.72 + 0.5 * smoothstep( -0.05, -0.5, dick ) ) * ( 0.86 + 0.28 * texture2D( lookNoise, vec2( s / 2.1, tief / 30.0 ) ).g );
  a *= mix( col, nass, farbe );
  rough = mix( rough + 0.3 * eti, 0.24, farbe );
  nxy.y -= farbe * 1.1 * smoothstep( -0.35, -0.02, dick );
  nxy.y += ( 1.0 - max( farbe, eti ) ) * 0.8 * sin( sicke * 6.2832 ) * ( 1.0 - smoothstep( 0.1, 0.4, fwidth( tief ) ) );
  nxy.x += farbe * 0.5 * ( texture2D( lookNoise, vec2( s / 3.7, 0.7 ) ).r - 0.5 );
}`,
  },
} as const satisfies Record<string, Omit<Spec, 'farbePars' | 'uniforms'>>;

const FLAECHE = {
  bahn: /* glsl */ `{
  // uv.x = Meter in Laufrichtung, uv.y = 0 bis 1 quer. Sieben Streifen, das Papier läuft mit Bandtempo.
  float s = vLookUv.x - lookTime * 21.0, q = vLookUv.y * 7.0, wq = fwidth( q ), ws = fwidth( vLookUv.x );
  vec3 col = lkWert( clamp( floor( q ), 0.0, 6.0 ), 0.46 + 0.32 * mix( abs( fract( q ) - 0.5 ) * 2.0, 0.5, smoothstep( 0.3, 0.9, wq ) ) );
  float rq = min( fract( q ), 1.0 - fract( q ) ), fuge = 1.0 - smoothstep( 0.022, 0.022 + wq, rq );
  // Heller Keder neben der dunklen Naht
  col = mix( col, LK_PAPIER * 0.8, 0.7 * smoothstep( 0.022, 0.026, rq ) * ( 1.0 - smoothstep( 0.036, 0.036 + wq, rq ) ) * ( 1.0 - smoothstep( 0.03, 0.14, wq ) ) );
  col = mix( col, LK_NACHT * 0.35, fuge * 0.85 * ( 1.0 - smoothstep( 0.4, 1.0, wq ) ) );
  // Pfeile in der Mitte und kurze Marken in den Nachbarstreifen: weit auseinander und nur wenig heller, damit das laufende Papier nicht flimmert
  float quer = abs( vLookUv.y - 0.5 ) * 7.0, k = fract( ( s + quer * 1.7 ) / 21.0 ) * 21.0;
  float nah = 1.0 - smoothstep( 0.5, 2.2, ws );
  float pfeil = step( quer, 1.42 ) * smoothstep( 0.0, ws + 0.02, k ) * ( 1.0 - smoothstep( 1.8, 1.8 + ws + 0.02, k ) );
  // Je drei Winkel hintereinander, in der helleren Farbe des Streifens aufgemalt und an den Rändern abgerieben
  float fq = abs( fract( q ) - 0.5 ), wl = fract( s / 10.5 ) * 10.5 + fq * 2.6, wf = fract( wl / 1.1 ) * 1.1;
  float strich = ( 1.0 - smoothstep( 0.27, 0.27 + wq, fq ) ) * step( 2.0, quer ) * step( wl, 3.3 ) * smoothstep( 0.0, ws + 0.03, wf ) * ( 1.0 - smoothstep( 0.46, 0.49 + ws, wf ) );
  strich *= 0.55 + 0.45 * smoothstep( 0.36, 0.52, texture2D( lookNoise, vec2( s, vLookUv.y * 16.0 ) / 1.9 ).g );
  col = mix( col, LK_PAPIER, pfeil * 0.3 * nah );
  col = mix( col, col * 1.7 + 0.05, strich * 0.62 * nah );
  // Planenstoff: feines Gewebe, alle 7 m eine geschweißte Naht quer, dazu leichte Falten, die mitlaufen
  float quer2 = vLookUv.y * 16.0, st = fract( s / 7.0 ), naht = ( 1.0 - smoothstep( 0.0, 0.012, min( st, 1.0 - st ) ) ) * nah;
  float falte = texture2D( lookNoise, vec2( s / 13.0, quer2 / 5.0 ) ).g, f2 = texture2D( lookNoise, vec2( s / 13.0 + 0.012, quer2 / 5.0 ) ).g, f3 = texture2D( lookNoise, vec2( s / 13.0, quer2 / 5.0 + 0.03 ) ).g;
  float web = texture2D( lookNoise, vec2( s, quer2 ) / 0.9 ).a, staub = smoothstep( 0.45, 0.8, texture2D( lookNoise, vec2( s / 9.0, quer2 / 1.3 ) ).b );
  col *= ( 0.97 + 0.06 * web + 0.3 * ( falte - 0.5 ) );
  col = mix( col, col * 0.45, naht ); col = mix( col, vec3( 0.3, 0.27, 0.25 ), staub * 0.07 );
  // Gebrauch: graue Rollspuren in Laufrichtung, abgeriebener Druck in Wolken, Flicken und Metallösen an den Schweißnähten
  float nah2 = 1.0 - smoothstep( 0.02, 0.12, max( ws, fwidth( quer2 ) ) );
  float roll = smoothstep( 0.66, 0.84, texture2D( lookNoise, vec2( s / 17.0, quer2 * 0.83 ) ).a * 0.6 + falte * 0.4 ) * nah;
  col = mix( col, vec3( dot( col, vec3( 0.34, 0.5, 0.16 ) ) ) * 0.55 + 0.03, roll * 0.26 );
  float blank = smoothstep( 0.6, 0.78, texture2D( lookNoise, vec2( s / 5.3, quer2 / 2.1 ) ).r * 0.65 + web * 0.4 );
  col = mix( col, col * 0.6 + vec3( 0.12, 0.115, 0.11 ), blank * 0.3 * nah );
  // Druckraster: Aus der Nähe besteht jede Farbfläche aus Punkten. Es liegt fest auf der Rinne, mitlaufend würde es flimmern
  vec2 rz = mat2( 0.7071, 0.7071, -0.7071, 0.7071 ) * vec2( vLookUv.x, quer2 ) / 0.052;
  col *= 1.0 + 0.09 * ( 0.55 - smoothstep( 0.3, 0.42, length( fract( rz ) - 0.5 ) ) ) * ( 1.0 - smoothstep( 0.2, 0.5, max( fwidth( rz.x ), fwidth( rz.y ) ) ) );
  float ms = min( st, 1.0 - st ) * 7.0, saum2 = smoothstep( 0.2, 0.19, ms ) * nah2;
  col *= 1.0 - 0.2 * saum2;
  vec2 oe = vec2( ms - 0.12, ( fract( quer2 / 0.57 ) - 0.5 ) * 0.57 ); float od = length( oe );
  float ring = ( 1.0 - smoothstep( 0.03, 0.034, od ) ) * nah2, loch = ( 1.0 - smoothstep( 0.015, 0.018, od ) ) * nah2;
  col = mix( mix( col, vec3( 0.42, 0.42, 0.4 ), ring ), vec3( 0.02 ), loch );
  // Straffer Stoff zieht an den Nähten kleine Fächerfalten
  float zieh = sin( quer2 / 0.57 * 6.283 ) * exp( - ms * 2.6 ) * nah;
  col *= 1.0 + 0.1 * zieh;
  diffuseColor.rgb = col;
  ${ENDE('0.36 + 0.3 * staub + 0.2 * max( roll, blank )')}
  lkNxy = vec2( 0.0, 0.22 * zieh ) + vec2( falte - f2, falte - f3 ) * 1.1 * nah + vec2( ( st < 0.5 ? 1.0 : -1.0 ) * naht * 0.4, 0.0 );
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
  vec3 col = mix( vec3( 0.06, 0.07, 0.12 ), vec3( 0.62, 0.58, 0.64 ), clamp( bausch * 1.15 + hoch * 0.75 - 0.42, 0.0, 1.0 ) );
  col = mix( col, col * ( 0.7 + 0.5 * lkFluss( length( p - vec2( 80.0, 60.0 ) ) / 74.0 ) ), 0.16 );
  diffuseColor.rgb = col * mix( 1.0, vColor.g, 0.8 );
  if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
  lkRough = 1.0;
  lkNxy = ( vec2( b, c ) - 0.5 ) * 0.5 * ( 1.0 - smoothstep( 60.0, 260.0, d ) );
}`,
} as const;

export type DruckId = keyof typeof FLAECHE | keyof typeof BELAG;
export const istDruck = (id: string): id is keyof typeof FLAECHE => id in FLAECHE;
export const istBelag = (id: string): id is keyof typeof BELAG => id in BELAG;
export const druckBelag = (id: keyof typeof BELAG): Spec => ({ ...BELAG[id], farbePars: PARS, uniforms: { ...DRUCK, lookTime: LOOK.lookTime } });
export const druckOpts = (id: keyof typeof FLAECHE): { rough: number; surface: string; pars: string; uniforms: Record<string, { value: unknown }> } => ({ rough: 0.6, surface: FLAECHE[id], pars: PARS, uniforms: DRUCK });
