/**
 * src/look/boden.ts: Kleinigkeiten auf Böden und Wänden, direkt im Stoff gerechnet: Gullydeckel, Flicken, Schlaglöcher, Laub, Blüten, Gummispuren,
 * Zettel, Öl, Farbkleckse und Wasserfahnen. Die Welt ist in Zellen geteilt, jede trägt höchstens ein Bild aus dem Atlas (tools/boden/atlas.py).
 * Das kostet keinen Zeichenaufruf und nur dort Bildzugriffe, wo wirklich etwas liegt.
 */
import { Vector4 } from 'three';

/** Bild im Atlas: Feld, Kantenlänge in m, mittlere Helligkeit (0 = eigene Farbe, sonst nimmt das Bild den Ton des Belags an), Ton (1 Öl, 2 bunte Farbe, 3 Kreide). */
type Bild = readonly [feld: number, m: number, hell: number, ton: number];
const DECKEL: Bild = [0, 0.86, 0, 0], ROST: Bild = [1, 0.84, 0, 0], SCHACHT: Bild = [2, 1, 0, 0], PLATTE: Bild = [3, 1.5, 0, 0], LOCH: Bild = [4, 0.6, 0.17, 0], LOCH2: Bild = [5, 0.8, 0.17, 0], RISS: Bild = [6, 3, 0.24, 0], FLICKEN: Bild = [7, 3.2, 0.2, 0];
const LAUB: Bild = [8, 1.7, 0, 0], HAUFEN: Bild = [9, 2.6, 0, 0], BLUETEN: Bild = [10, 1.05, 0, 0], SPUR: Bild = [13, 2.6, 0, 0], ZETTEL: Bild = [14, 1.35, 0, 0], OEL: Bild = [15, 1.7, 0, 1], FARBE: Bild = [15, 1.2, 0, 2], KREIDE: Bild = [15, 0.8, 0, 3], NICHTS: Bild = [-1, 1, 0, 0];

/** klein: selten, seltener, oft, oft (Raster 2,8 m). gross: gleich häufig (Raster 7,5 m). dichte: Anteil belegter Zellen. */
export interface Boden { readonly klein: readonly [Bild, Bild, Bild, Bild]; readonly gross: readonly [Bild, Bild, Bild, Bild]; readonly dichte: readonly [number, number] }
export const BODEN = {
  strasse: { klein: [DECKEL, ROST, ZETTEL, LOCH], gross: [FLICKEN, RISS, OEL, SPUR], dichte: [0.32, 0.62] },
  gehweg: { klein: [SCHACHT, PLATTE, ZETTEL, LAUB], gross: [RISS, SPUR, HAUFEN, OEL], dichte: [0.32, 0.5] },
  dach: { klein: [PLATTE, LOCH2, ZETTEL, LAUB], gross: [RISS, OEL, HAUFEN, RISS], dichte: [0.26, 0.5] },
  halle: { klein: [SCHACHT, PLATTE, ZETTEL, LOCH2], gross: [OEL, SPUR, OEL, FLICKEN], dichte: [0.3, 0.66] },
  garten: { klein: [BLUETEN, LAUB, LAUB, BLUETEN], gross: [HAUFEN, NICHTS, HAUFEN, SPUR], dichte: [0.3, 0.42] },
  stadtgarten: { klein: [PLATTE, LAUB, LAUB, ZETTEL], gross: [HAUFEN, SPUR, NICHTS, SPUR], dichte: [0.26, 0.44] },
  strand: { klein: [NICHTS, BLUETEN, LAUB, NICHTS], gross: [HAUFEN, NICHTS, NICHTS, NICHTS], dichte: [0.24, 0.3] },
  saal: { klein: [NICHTS, NICHTS, NICHTS, NICHTS], gross: [SPUR, NICHTS, SPUR, NICHTS], dichte: [0.2, 0.44] },
  farbe: { klein: [ZETTEL, FARBE, FARBE, ZETTEL], gross: [SPUR, FARBE, SPUR, NICHTS], dichte: [0.3, 0.5] },
  schulhof: { klein: [SCHACHT, KREIDE, LAUB, ZETTEL], gross: [RISS, HAUFEN, SPUR, RISS], dichte: [0.34, 0.6] },
} as const satisfies Readonly<Record<string, Boden>>;

export const bodenWerte = (b: Boden): Vector4[] => [...b.klein, ...b.gross].map((w) => new Vector4(...w));

export const BODEN_PARS = /* glsl */ `
uniform sampler2D lkBodC, lkBodN;
uniform vec4 lkBod[ 8 ];
uniform vec2 lkBodP;
// Legt höchstens ein Bild in die Zelle dieses Punkts. r = Raster in m, s = erster Platz in lkBod
void lkBodenLage( inout vec3 a, inout float rough, inout vec2 nxy, vec2 P, vec2 dx, vec2 dy, float r, float p, int s ) {
  vec2 g = P / r + float( s ) * 3.31, c = floor( g ) + floor( vLookP.y / 2.6 + 0.37 ) * 7.0;
  if ( lkHash( c + 3.7 ) > p ) return;
  float w = lkHash( c + 11.3 ), t = lkHash( c + 5.9 ) * 6.2832;
  int i = s + ( s == 0 ? ( w < 0.09 ? 0 : w < 0.24 ? 1 : w < 0.62 ? 2 : 3 ) : int( w * 3.999 ) );
  vec4 b = lkBod[ i ];
  if ( b.x < 0.0 ) return;
  // Schächte, Platten und Flicken liegen in der Richtung der Fugen; Laub und Kleckse sind verschieden groß
  bool eckig = b.x == 2.0 || b.x == 3.0 || b.x == 7.0;
  if ( eckig ) t = floor( t / 1.5708 ) * 1.5708; else if ( b.x > 7.5 ) b.y *= 0.72 + 0.5 * lkHash( c + 51.3 );
  vec2 q = ( fract( g ) - 0.5 ) * r - ( vec2( lkHash( c + 23.1 ), lkHash( c + 31.7 ) ) - 0.5 ) * max( r - b.y * 1.42, 0.0 );
  mat2 R = mat2( cos( t ), - sin( t ), sin( t ), cos( t ) ) / b.y;
  q = R * q;
  if ( max( abs( q.x ), abs( q.y ) ) > 0.49 ) return;
  vec2 uv = vec2( mod( b.x, 4.0 ) + q.x + 0.5, 3.0 - floor( b.x / 4.0 ) + q.y + 0.5 ) * 0.25, gx = R * dx * 0.25, gy = R * dy * 0.25;
  vec4 f = textureGrad( lkBodC, uv, gx, gy );
  vec3 n = textureGrad( lkBodN, uv, gx, gy ).xyz;
  float d = f.a;
  if ( eckig && b.z == 0.0 ) f.rgb = mix( f.rgb, a * dot( f.rgb, vec3( 0.333 ) ) / max( dot( a, vec3( 0.333 ) ), 0.05 ), 0.6 );
  // Laub, Blüten und Kleckse liegen locker: Die Mitte dicht, der Rand ausgedünnt, jedes Mal ein anderer Teil
  if ( b.x > 7.5 && b.x < 10.5 ) d *= smoothstep( 0.4, 0.5, texture2D( lookNoise, P / 3.1 ).g + 0.24 - 0.5 * dot( q, q ) * 2.0 );
  if ( b.z > 0.0 ) { f.rgb = a * mix( vec3( 1.0 ), f.rgb / b.z, 0.85 ); d *= 0.9; }
  else if ( b.w > 2.5 ) { f.rgb = vec3( 0.7 ); d *= 0.5 * smoothstep( 0.35, 0.6, texture2D( lookNoise, P / 0.23 ).g ); n.z = 0.95; }
  else if ( b.w > 1.5 ) { f.rgb = 0.035 + 0.3 * clamp( abs( fract( lkHash( c + 41.0 ) + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); n.z = 0.3; d *= 0.8; }
  else if ( b.w > 0.5 ) { f.rgb = a * 0.3; d *= 0.72; n.z = min( rough, 0.34 ); }
  else f.rgb *= 0.86;
  a = mix( a, f.rgb, d );
  rough = mix( rough, n.z, d );
  nxy = mix( nxy, ( ( n.xy * 2.0 - 1.0 ) * R ) * b.y * 1.5, d );
}
`;
export const BODEN_FLAECHE = /* glsl */ `
  #ifdef LK_BODEN
  {
    vec2 bP = vec2( vLookP.x, - vLookP.z ), bx = dFdx( bP ), by = dFdy( bP );
    if ( lkGn.y > 0.985 && dot( bx, bx ) + dot( by, by ) < 0.12 ) {
      lkBodenLage( a, rough, nxy, bP, bx, by, 7.5, lkBodP.y, 4 );
      lkBodenLage( a, rough, nxy, bP, bx, by, 2.8, lkBodP.x, 0 );
    }
  }
  #endif
  if ( lkLeck > 0.0 ) {
    // Wasserfahnen vom Scan: Zellen 3,4 m breit, je Spalte anders hoch angesetzt
    vec2 wP = vec2( vLookP.x + vLookP.z, vLookP.y ), wx = dFdx( wP ), wy = dFdy( wP );
    if ( ! lkFloor && abs( lkGn.y ) < 0.5 ) {
      float sp = floor( wP.x / 3.4 ), ho = 3.1 + 2.2 * lkHash( vec2( sp, 7.7 ) );
      vec2 g = vec2( wP.x / 3.4, wP.y / ho + lkHash( vec2( sp, 1.3 ) ) ), c = floor( g ), q = fract( g );
      if ( lkHash( c + 2.9 ) < 0.72 ) {
        vec2 k = vec2( 0.242, 0.236 ), uv = lkHash( c + 9.1 ) < 0.5 ? vec2( 0.754, 0.254 ) : vec2( 0.004, 0.004 );
        if ( lkHash( c + 6.1 ) < 0.5 ) { q.x = 1.0 - q.x; wx.x = - wx.x; wy.x = - wy.x; }
        vec4 f = textureGrad( lkBodC, uv + q * k, wx / vec2( 3.4, ho ) * k, wy / vec2( 3.4, ho ) * k );
        float d = f.a * lkLeck * ( 0.5 + 0.5 * lkHash( c + 13.7 ) );
        a = mix( a, min( a, f.rgb * 1.15 ), d );
        rough = mix( rough, 0.88, d );
      }
    }
  }
`;
