/**
 * src/look/loge.ts: Theaterloge als ein einziges Rechteck. Der Blick wird in einen 2,6 m tiefen Raum gerechnet: Damasttapete, zwei Wandlampen,
 * Vorhänge mit Raffung, Querbehang und Zuschauer. uv = Meter ab der linken unteren Ecke, Feld 6,04 x 5,34 m, Eckfarbe r = Kennung 0 bis 1.
 */
export const LOGE_PARS = /* glsl */ `
uniform float lookTime;
vec3 lkRoom = vec3( 0.0 );
float lkMetal = 0.0;
/** Büste eines Zuschauers: 1 im Umriss, w = halbe Weichheit. */
float logeGast( vec2 p, float dick, float w ) {
  float kopf = length( ( p - vec2( 0.0, 0.36 ) ) * vec2( 1.12, 0.92 ) ) - 0.115;
  float hals = max( abs( p.x ) - 0.05, abs( p.y - 0.2 ) - 0.1 );
  vec2 s = abs( p - vec2( 0.0, -0.32 ) ) - vec2( 0.13 * dick, 0.34 );
  float leib = length( max( s, 0.0 ) ) - 0.13;
  return 1.0 - smoothstep( - w, w, min( kopf, min( hals, leib ) ) );
}
`;

export const LOGE_FLAECHE = /* glsl */ `
{
  const vec2 W = vec2( 6.04, 5.34 );
  float art = vColor.r;
  vec3 N = normalize( vLookN ), T = normalize( cross( vec3( 0.0, 1.0, 0.0 ), N ) ), V = normalize( vLookP - cameraPosition );
  vec3 d = vec3( dot( V, T ), V.y, max( - dot( V, N ), 0.04 ) );
  vec2 p = vLookUv; float px = max( fwidth( p.x ), fwidth( p.y ) ) + 0.004;
  vec3 warm = vec3( 1.0, 0.7, 0.4 );
  // Raum
  vec3 R = vec3( W, 2.6 ), t3 = vec3( d.x > 0.0 ? ( R.x - p.x ) / d.x : - p.x / min( d.x, -1e-4 ), d.y > 0.0 ? ( R.y - p.y ) / d.y : - p.y / min( d.y, -1e-4 ), R.z / d.z );
  float t = min( t3.x, min( t3.y, t3.z ) );
  vec3 q = vec3( p, 0.0 ) + d * t;
  vec2 wand = t == t3.x ? q.zy : q.xy;
  // Damast: Rauten mit Blüte, zur Decke hin eine goldene Leiste
  vec2 m = vec2( wand.x / 0.46 + 0.5 * mod( floor( wand.y / 0.33 ), 2.0 ), wand.y / 0.33 ), mf = fract( m ) - 0.5;
  float bl = smoothstep( 0.32, 0.26, length( mf ) * ( 1.0 + 0.25 * cos( atan( mf.y, mf.x ) * 6.0 ) ) ) * ( 1.0 - smoothstep( 0.05, 0.2, px ) );
  vec3 stoff = mix( vec3( 0.26, 0.02, 0.035 ), vec3( 0.42, 0.075, 0.06 ), bl );
  if ( t == t3.y ) stoff = d.y > 0.0 ? vec3( 0.5, 0.42, 0.3 ) : vec3( 0.08, 0.03, 0.03 );
  else {
    float leiste = smoothstep( 0.07, 0.05, abs( q.y - 4.6 ) ) + smoothstep( 0.05, 0.03, abs( q.y - 1.75 ) );
    stoff = mix( stoff, vec3( 0.6, 0.4, 0.15 ), clamp( leiste, 0.0, 1.0 ) );
    // Tür in der Rückwand
    if ( t == t3.z ) { vec2 u = abs( q.xy - vec2( 3.0, 1.9 ) ) - vec2( 0.62, 1.75 ); float r = max( u.x, u.y ); stoff = mix( stoff, vec3( 0.55, 0.36, 0.14 ), smoothstep( 0.1, 0.08, r ) ); stoff = mix( stoff, vec3( 0.11, 0.05, 0.03 ), smoothstep( 0.0, -0.02, r ) ); }
  }
  // Zwei Lampen an der Rückwand
  float hell = 0.03;
  for ( int i = 0; i < 2; i ++ ) { vec3 l = q - vec3( i == 0 ? 1.25 : 4.79, 2.95, 2.42 ); hell += 0.34 / ( 0.22 + dot( l, l ) ); }
  vec3 raum = stoff * hell * warm * 1.5;
  if ( t == t3.z ) for ( int i = 0; i < 2; i ++ ) { float l = length( ( q.xy - vec2( i == 0 ? 1.25 : 4.79, 2.95 ) ) * vec2( 1.0, 0.72 ) ); raum += warm * ( 2.6 * smoothstep( 0.13, 0.08, l ) + 0.35 * exp( - l * 3.2 ) ); }
  // Zuschauer in zwei Reihen, gegen das Licht der Rückwand
  for ( int i = 0; i < 5; i ++ ) {
    float fi = float( i ), h = lkHash( vec2( art * 91.0 + fi, 3.0 ) ), z = i < 2 ? 1.5 : 0.75;
    if ( h < 0.08 ) continue;
    vec2 g = p + d.xy / d.z * z - vec2( ( i < 2 ? 2.1 + 1.8 * fi : 1.35 + 1.55 * ( fi - 2.0 ) ) + 0.3 * h, i < 2 ? 1.78 : 1.56 );
    g.x += 0.03 * sin( lookTime * ( 0.35 + 0.3 * h ) + fi * 2.0 + art * 40.0 ) * step( 0.0, g.y );
    float gast = logeGast( g, 0.85 + 0.5 * fract( h * 7.0 ), 0.012 + px * 0.7 ), oben = step( 0.17, g.y );
    vec3 kleid = fract( h * 13.0 ) < 0.6 ? vec3( 0.018, 0.018, 0.022 ) : mix( vec3( 0.2, 0.03, 0.07 ), vec3( 0.04, 0.13, 0.14 ), step( 0.8, fract( h * 13.0 ) ) );
    vec3 haut = mix( vec3( 0.42, 0.24, 0.16 ), vec3( 0.16, 0.085, 0.055 ), fract( h * 31.0 ) );
    if ( oben > 0.5 ) kleid = g.y > 0.38 + 0.05 * fract( h * 17.0 ) || abs( g.x ) > 0.088 ? vec3( 0.03, 0.018, 0.012 ) : haut;
    else if ( abs( g.x ) < 0.045 && g.y > -0.08 && fract( h * 13.0 ) < 0.6 ) kleid = vec3( 0.42, 0.39, 0.34 );
    float rand = smoothstep( 0.0, 0.16, abs( g.x ) );
    raum = mix( raum, kleid * ( 0.26 + 0.55 * rand ) * warm * 1.25, gast );
  }
  // Vorhänge: oben zu, in 2,1 m Höhe gerafft, darunter fallen sie frei
  vec2 c = p + d.xy / d.z * 0.22; float mi = abs( c.x - W.x * 0.5 ), seite = W.x * 0.5 - mi, zu = art < 0.3 ? 1.0 : 0.0;
  float raff = smoothstep( 0.0, 1.0, clamp( ( c.y - 2.1 ) / 2.7, 0.0, 1.0 ) ), breit = c.y > 2.1 ? mix( 0.5, 1.75 + zu * 0.9, raff * raff ) : 0.5 + 0.24 * smoothstep( 2.1, 1.5, c.y );
  float falt = c.x * 1.0 > W.x * 0.5 ? W.x - c.x : c.x, fq = falt / breit * 7.0, fw = sin( fq * 6.2832 ), fern = 1.0 - smoothstep( 0.05, 0.25, px );
  float vor = 1.0 - smoothstep( - px, px, seite - breit );
  vec3 samt = vec3( 0.36, 0.022, 0.045 ) * ( 0.32 + 0.68 * smoothstep( -1.0, 1.0, fw * fern ) );
  samt = mix( samt, vec3( 0.62, 0.42, 0.14 ), smoothstep( 0.07, 0.05, abs( c.y - 2.1 ) ) + smoothstep( 0.05, 0.03, breit - seite ) * 0.7 );
  // Querbehang in drei Bögen mit goldener Franse
  float bg = abs( sin( p.x / W.x * 9.4248 ) ), saum = W.y - 0.62 - 0.42 * bg, be = smoothstep( - px, px, p.y - saum );
  float bf = sin( ( p.y - W.y ) * 16.0 / ( 0.55 + 0.5 * bg ) );
  vec3 quer = mix( vec3( 0.46, 0.03, 0.055 ) * ( 0.4 + 0.6 * smoothstep( -1.0, 1.0, bf * fern ) ), vec3( 0.7, 0.48, 0.17 ), 1.0 - smoothstep( 0.07, 0.1, p.y - saum ) );
  float stoffda = max( vor, be );
  diffuseColor.rgb = mix( vec3( 0.012 ), mix( samt, quer, be ), stoffda );
  // Die Öffnung liegt hinter dem Rahmen: außen herum weicher Schatten
  vec2 ra = min( p, W - p ); float tiefe = smoothstep( 0.0, 0.35, min( ra.x, ra.y ) );
  diffuseColor.rgb *= 0.45 + 0.55 * tiefe;
  lkRoom = raum * ( 1.0 - stoffda ) * ( 0.6 + 0.4 * tiefe ) + mix( samt, quer, be ) * stoffda * warm * 0.07;
  if ( lookDebug.x > 0.5 ) { diffuseColor.rgb = vec3( 0.5 ); lkRoom = vec3( 0.0 ); }
  lkRough = 0.94;
  lkNxy = vec2( 0.0 );
}`;
