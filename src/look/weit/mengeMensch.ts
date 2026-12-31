/**
 * src/look/weit/mengeMensch.ts: Körper und Bewegung der Zuschauer. Ein Körper für alle; Ort, Kleidung und Haltung stehen in einer Textur (FEST),
 * Blick, Reaktion und Aufregung schreibt mengeLeben.ts je Bild in eine zweite (WANDEL). Der Vertex-Shader rechnet daraus Gelenke und Sprünge.
 * Maße in Metern bei 1,75 m Körpergröße, Blick nach +z, rechte Hand bei -x.
 */
import { Color, DataTexture, DoubleSide, FloatType, FrontSide, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, RGBAFormat, type Texture } from 'three';

/** Texel je Person in FEST: [x y z Blick] [Zufall Größe Breite Merkmale] [Hemd Hose Haut Haar] [Haltung Tanz Muster Schuh] */
export const FEST_T = 4;
/** Texel je Person in WANDEL: [Blick Kopfblick Kopfneigung wild] [Alter Kraft rennt sitzt (1 Schneidersitz, 2 Stuhl)] [dx dz Aufmerksamkeit dy] [Drehung Kippen Laune verborgen]; Laune: 2 = rudert mit den Armen, 1 = schimpft */
export const WANDEL_T = 4;
export const MERKMAL = { lang: 1, kurz: 2, barfuss: 4, langhaar: 8, rock: 16, obenohne: 32, hut: 64, leucht: 128 } as const;
export const HALT = { haengt: 0, verschraenkt: 1, huefte: 2, filmt: 3, redet: 4, haelt: 5, schild: 6, staebe: 7, brett: 8, schirm: 9, tippt: 10 } as const;
/** Glieder: 0 Rumpf, 1 Kopf, 2 Arm, 3 Bein, 4 Fuß; Dinge: 10 Kopf, 11 Hand, 13 Fuß, 14 Brust, 15 Becken, 16 beide Hände aufrecht */
export const GLIED = { rumpf: 0, kopf: 1, arm: 2, bein: 3, fuss: 4, dKopf: 10, dHand: 11, dHandAufrecht: 12, dFuss: 13, dBrust: 14, dBecken: 15 } as const;
const KOPF = 0.7;

/** Gemeinsame Gelenkrechnung. pose() liefert Ort und Normale in Weltkoordinaten. */
export const POSE_GLSL = /* glsl */ `
uniform highp sampler2D tFest;
uniform highp sampler2D tWandel;
uniform float uT;
uniform float uTakt;
uniform float uSchlag;
attribute float aWer;
vec4 mF1, mF2, mF3, mW0, mW1, mW2, mW3;
vec4 mFest( int k ) { return texelFetch( tFest, ivec2( k, int( aWer + 0.5 ) ), 0 ); }
vec4 mWandel( int k ) { return texelFetch( tWandel, ivec2( k, int( aWer + 0.5 ) ), 0 ); }
bool mHat( float bit ) { return mod( floor( mF1.w / bit + 0.001 ), 2.0 ) > 0.5; }
vec3 mFarbe( float c ) { vec3 v = vec3( floor( c / 65536.0 ), floor( mod( c, 65536.0 ) / 256.0 ), mod( c, 256.0 ) ) / 255.0; return pow( v, vec3( 2.2 ) ); }
vec3 mRicht( vec3 v, vec3 d ) { vec3 c = cross( vec3( 0.0, -1.0, 0.0 ), d ); return v * -d.y + cross( c, v ) + c * ( dot( c, v ) / max( 1.0 - d.y, 0.02 ) ); }
vec3 mX( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( v.x, c * v.y - s * v.z, s * v.y + c * v.z ); }
vec3 mY( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( c * v.x + s * v.z, v.y, c * v.z - s * v.x ); }
vec3 mZ( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( c * v.x - s * v.y, s * v.x + c * v.y, v.z ); }
float mHuegel( float a, float von, float bis ) { float t = clamp( ( a - von ) / ( bis - von ), 0.0, 1.0 ); return 4.0 * t * ( 1.0 - t ); }
// Die Köpfe der sechs Männer liegen weiter vorn als die der Frauen (dev/kopfmass.py), Hüte und Brillen rücken mit
struct Pose { vec3 becken; float neig; float roll; float dreh; float kopfN; float kopfR; vec3 bU[2]; vec3 bF[2]; vec3 aU[2]; vec3 aF[2]; float zehen; float jubel; float schreck; float wild; };
void mArm( out vec3 U, out vec3 F, float sd, float b, float w, float je, float se, float ph ) {
  bool re = sd < 0.0;
  float h = mF3.x, z1 = sin( uT * 1.3 + ph * 7.0 ), z2 = sin( uT * 2.1 + ph * 11.0 );
  U = vec3( 0.14, -1.0, 0.03 + 0.03 * z1 ); F = vec3( 0.03, -1.0, re ? 0.3 : 0.14 );
  if ( h == 0.0 ) {
    // Hände in den Taschen, eine Tasche, hinter dem Rücken oder einfach hängend
    float v = fract( ph * 13.7 );
    if ( v < 0.34 || ( v < 0.6 && re ) ) { U = vec3( 0.3, -0.95, -0.2 + 0.02 * z1 ); F = vec3( -0.2, -0.93, 0.36 ); }
    else if ( v > 0.84 ) { U = vec3( 0.16, -0.92, -0.36 ); F = vec3( -0.7, -0.62, -0.22 ); }
  }
  if ( h == 1.0 ) { U = vec3( 0.12, -0.9, 0.36 ); F = vec3( -0.95, re ? 0.22 : 0.02, 0.4 ); }
  else if ( h == 2.0 && ( re || ph > 0.5 ) ) { U = vec3( 0.72, -0.75, -0.2 ); F = vec3( -0.85, -0.42, 0.3 ); }
  else if ( h == 3.0 ) { U = vec3( 0.1, -0.42, 0.75 ); F = vec3( -0.36, 0.55, 0.75 ); if ( ! re ) { U = vec3( 0.12, -0.75, 0.55 ); F = vec3( -0.55, 0.6, 0.6 ); } }
  else if ( h == 4.0 ) { float g = smoothstep( 0.0, 0.6, sin( uT * 0.7 + ph * 9.0 ) ); U = vec3( 0.2, -0.95, 0.2 + 0.15 * g ); F = mix( vec3( 0.0, -0.9, 0.4 ), vec3( 0.15 + 0.3 * z2, 0.25 + 0.25 * z1, 0.9 ), g * ( re ? 1.0 : 0.7 ) ); }
  else if ( h == 5.0 && re ) { U = vec3( 0.16, -0.95, 0.25 ); F = vec3( -0.25, 0.42 + 0.1 * z1, 0.85 ); }
  else if ( h == 6.0 ) { U = vec3( 0.22, 0.25, 0.75 ); F = vec3( -0.5, 0.95, 0.12 ); }
  else if ( h == 7.0 ) { U = vec3( 0.3, -0.6, 0.55 ); F = vec3( 0.2 + 0.3 * z1, 0.5 + 0.3 * z2, 0.8 ); }
  else if ( h == 8.0 && re ) { U = vec3( 0.42, -0.95, 0.05 ); F = vec3( 0.1, -0.9, 0.25 ); }
  else if ( h == 9.0 && re ) { U = vec3( 0.12, -0.85, 0.42 ); F = vec3( 0.12, 0.55, 0.7 ); }
  else if ( h == 10.0 ) { U = vec3( 0.12, -0.9, 0.4 ); F = vec3( -0.25, -0.12 + 0.04 * sin( uT * 9.0 + sd ), 0.9 ); }
  // Tanz
  float p2 = sin( b * 3.14159 ), up = 0.5 + 0.5 * cos( b * 6.28318 ), st = mF3.y;
  vec3 dU, dF;
  if ( st == 0.0 ) { dU = vec3( 0.55 + 0.3 * p2 * sd, 0.75, 0.2 ); dF = vec3( 0.05 + 0.75 * p2 * sd, 1.0, 0.1 ); }
  else if ( st == 1.0 ) { if ( re ) { dU = vec3( 0.4, mix( -0.25, 0.95, up ), 0.45 ); dF = vec3( -0.1, 1.0, 0.35 ); } else { dU = vec3( 0.5, -0.65, 0.3 ); dF = vec3( -0.2, 0.35 + 0.3 * up, 0.8 ); } }
  else if ( st == 2.0 ) { float al = sin( b * 3.14159 + ( re ? 3.14159 : 0.0 ) ); dU = vec3( 0.5, -0.4 + 0.35 * al, 0.4 + 0.4 * al ); dF = vec3( -0.2, 0.75 + 0.3 * al, 0.6 ); }
  else { dU = vec3( 0.75 - 0.35 * up, 0.7, 0.32 ); dF = vec3( 0.12 - 0.75 * up, 0.8, 0.15 ); }
  dU.y += 0.45 * smoothstep( 0.6, 1.0, w ); dF.y += 0.3 * smoothstep( 0.6, 1.0, w );
  float dw = smoothstep( 0.12, 0.55, w );
  if ( re && ( h == 5.0 || h == 9.0 ) ) dw *= 0.35;
  if ( h == 3.0 ) dw *= re ? 0.15 : 1.0;
  if ( h == 6.0 ) { dw *= 0.1; U.y += 0.55 * w * up; }
  if ( h == 8.0 && re ) { dU = vec3( 0.3, 0.9, 0.2 ); dF = vec3( 0.0, 1.0, 0.1 + 0.2 * p2 ); }
  U = mix( normalize( U ), normalize( dU ), dw ); F = mix( normalize( F ), normalize( dF ), dw );
  // Jubel: ausholen, hochreißen, oben schütteln
  if ( je > 0.0 || mW1.y > 0.0 ) {
    float a = mW1.x, hol = mHuegel( a, 0.0, 0.3 ) * min( 1.0, mW1.y * 1.5 ), sch = 0.18 * sin( a * 17.0 + ph * 6.0 );
    U = mix( U, normalize( vec3( 0.35, -0.8, -0.55 ) ), hol ); F = mix( F, normalize( vec3( 0.1, -0.7, 0.2 ) ), hol );
    float f = je * ( h == 3.0 && re ? 0.3 : 1.0 );
    U = mix( U, normalize( vec3( 0.42 + sch * sd, 0.95, 0.12 ) ), f ); F = mix( F, normalize( vec3( 0.12 + 1.3 * sch * sd, 1.0, 0.05 + 0.5 * sch ) ), f );
  }
  // Geschubst: erst rudern beide Arme, dann stemmt er links die Hand in die Hüfte und schüttelt rechts die Faust
  if ( mW3.z > 0.0 ) {
    float ru = clamp( mW3.z - 1.0, 0.0, 1.0 ), sa = clamp( mW3.z, 0.0, 1.0 ) * ( 1.0 - ru ), kreis = uT * 19.0 + ( re ? 0.0 : 2.2 ) + ph * 6.0, fs = sin( uT * 17.0 + ph * 5.0 );
    U = mix( U, normalize( vec3( 0.95, 0.35 + 0.75 * sin( kreis ), 0.75 * cos( kreis ) ) ), ru ); F = mix( F, normalize( vec3( 0.7, 0.4 + 0.8 * sin( kreis - 0.7 ), 0.8 * cos( kreis - 0.7 ) ) ), ru );
    U = mix( U, normalize( re ? vec3( 0.42, 0.18, 0.85 ) : vec3( 0.72, -0.75, -0.2 ) ), sa ); F = mix( F, normalize( re ? vec3( -0.12, 0.95, 0.12 + 0.5 * fs ) : vec3( -0.85, -0.42, 0.3 ) ), sa );
  }
  // Schreck: beide Hände an den Kopf
  U = mix( U, normalize( vec3( 0.86, 0.42, 0.34 ) ), se ); F = mix( F, normalize( vec3( -0.9, 0.62, -0.18 ) ), se );
  U = normalize( U ); F = normalize( F );
  U.x *= sd; F.x *= sd;
}
Pose mPose() {
  Pose q;
  float ph = mF1.x, w = mW0.w, sitz = min( mW1.w, 1.0 ), stuhl = clamp( mW1.w - 1.0, 0.0, 1.0 ), a = mW1.x, kr = mW1.y, rn = mW1.z, b = uTakt + ( ph - 0.5 ) * 0.14, f = fract( b ), t = uT;
  float dw = smoothstep( 0.1, 0.5, w ), k = max( kr, 0.0 ), s = max( -kr, 0.0 );
  float je = smoothstep( 0.2, 0.36, a ) * ( 1.0 - smoothstep( 1.7 + ph * 0.8, 2.5 + ph * 0.9, a ) ) * smoothstep( 0.02, 0.45, k );
  float se = smoothstep( 0.04, 0.2, a ) * ( 1.0 - smoothstep( 1.9 + ph, 2.7 + ph, a ) ) * smoothstep( 0.02, 0.35, s );
  q.jubel = je; q.schreck = se; q.wild = w;
  // Knie: Alltag weich, im Takt federn, vor dem Sprung in die Hocke, nach der Landung nachgeben
  float knie = 0.05 + 0.03 * sin( t * 0.9 + ph * 20.0 ) + dw * ( 0.16 + 0.2 * ( 0.5 + 0.5 * cos( b * 6.28318 ) ) );
  knie += k * ( 0.75 * mHuegel( a, 0.0, 0.3 ) + 0.5 * mHuegel( a, 0.78, 1.02 ) + 0.35 * mHuegel( a, 1.42, 1.62 ) ) + s * ( 0.35 * mHuegel( a, 0.02, 0.5 ) + 0.18 * se );
  // Höhe: Hüpfen im Takt und die Freudensprünge
  float hoch = smoothstep( 0.4, 1.0, w ) * ( 0.1 + 0.2 * ph ) * mHuegel( f, 0.12, 0.88 ) * ( mod( floor( b ) + floor( ph * 7.0 ), 2.0 ) < 1.0 || w > 0.8 ? 1.0 : 0.25 );
  float sprung = k * ( 0.42 + 0.2 * ph ) * mHuegel( a, 0.24, 0.84 ) + k * 0.26 * mHuegel( a, 0.96, 1.46 );
  hoch = max( hoch * ( 1.0 - 0.8 * max( je, se ) ), sprung ) * ( 1.0 - sitz );
  knie *= 1.0 - 0.6 * clamp( hoch * 5.0, 0.0, 1.0 );
  q.zehen = clamp( hoch * 4.0, 0.0, 0.75 );
  float wieg = sin( b * 3.14159 );
  q.becken = vec3( ( 0.028 * sin( t * 0.55 + ph * 30.0 ) * ( 1.0 - dw ) + 0.075 * dw * wieg ) * ( 1.0 - sitz ), 0.0, -0.09 * knie - 0.07 * se );
  q.dreh = 0.05 * sin( t * 0.4 + ph * 14.0 ) + dw * 0.24 * wieg * ( mF3.y == 2.0 ? 1.6 : 0.6 ) + 0.16 * je * sin( a * 9.0 );
  q.neig = 0.03 + 0.012 * sin( t * 1.7 + ph * 9.0 ) + 0.22 * knie + 0.1 * dw - 0.2 * je - 0.3 * s * mHuegel( a, 0.0, 0.45 ) + 0.16 * se + 0.14 * rn - 0.12 * sitz;
  q.roll = 0.03 * sin( t * 0.55 + ph * 30.0 + 0.7 ) - dw * 0.1 * wieg;
  q.roll += mW3.y; q.neig += 0.12 * clamp( mW3.z, 0.0, 1.0 );
  q.kopfN = mW0.z - 0.5 * q.neig + dw * 0.14 * cos( b * 6.28318 ) - 0.2 * je + 0.12 * se;
  q.kopfR = -0.7 * q.roll + 0.06 * sin( t * 0.8 + ph * 17.0 ) + se * 0.1 * sin( a * 8.0 );
  // Ruhig stehend trägt ein Bein die Last: Becken darüber, Schultern gegengeneigt, das andere Knie locker und der Fuß ausgestellt
  float ruhe = ( 1.0 - dw ) * ( 1.0 - sitz ) * ( 1.0 - rn ) * ( 1.0 - max( je, se ) ) * ( 1.0 - clamp( mW3.z, 0.0, 1.0 ) ), stand = fract( ph * 5.3 ) < 0.5 ? -1.0 : 1.0, lass = 0.6 + 0.4 * fract( ph * 17.1 );
  q.becken.x += ruhe * stand * 0.066 * lass; q.roll += ruhe * stand * 0.105 * lass; q.dreh += ruhe * ( fract( ph * 29.3 ) - 0.5 ) * 0.85; q.neig += ruhe * 0.13 * ( fract( ph * 41.7 ) - 0.35 );
  q.kopfR += ruhe * ( ( fract( ph * 23.9 ) - 0.5 ) * 0.26 - stand * 0.05 );
  float tief = -1e3;
  for ( int i = 0; i < 2; i ++ ) {
    float sd = i == 0 ? -1.0 : 1.0, bein = 1.0;
    // Tanzschritt: abwechselnd ein Fuß in die Luft
    float heb = dw * ( 1.0 - max( je, se ) ) * max( 0.0, sin( b * 3.14159 ) * sd ) * ( 0.25 + 0.6 * smoothstep( 0.55, 1.0, w ) ) * ( mF3.y == 1.0 ? 0.35 : 1.0 );
    float hu = knie + heb, un = knie + heb * 0.9;
    float lp = t * 10.5 + ph * 6.0 + ( i == 0 ? 0.0 : 3.14159 );
    float lh = 0.78 * sin( lp ) + 0.2, lu = 0.35 + 0.95 * max( 0.0, cos( lp ) );
    hu = mix( hu, lh, rn ); un = mix( un, lu - lh, rn );
    float frei = sd == stand ? 0.0 : ruhe * lass;
    // Das freie Bein steht bei manchen vor, bei anderen leicht zurück
    float vor = fract( ph * 37.7 ) < 0.62 ? 1.0 : -0.55;
    hu += frei * 0.4 * vor; un += frei * ( vor > 0.0 ? 0.16 : 0.62 );
    float breit = 0.09 - ( sd == stand ? 0.1 * ruhe * lass : -0.13 * frei ) + 0.05 * dw + 0.16 * clamp( sprung * 3.0, 0.0, 1.0 ) * step( 0.5, ph );
    vec3 U = normalize( vec3( breit, -cos( hu ), sin( hu ) ) ), F = normalize( vec3( breit * 0.6 - 0.09 * rn, -cos( un ), -sin( un ) ) );
    U = normalize( mix( U, vec3( 0.78, 0.02, 0.62 ), sitz ) ); F = normalize( mix( F, vec3( -0.92, -0.16, 0.3 + 0.12 * sd ), sitz ) );
    if ( stuhl > 0.0 ) {
      // Auf dem Stuhl: Oberschenkel waagerecht, Füße am Boden, manche mit ausgestrecktem oder untergeschlagenem Bein
      float lage = fract( ph * 19.7 + 0.37 * float( i ) ) - 0.5;
      U = normalize( mix( U, vec3( 0.16 + 0.16 * fract( ph * 7.1 ), 0.02, 0.98 ), stuhl ) ); F = normalize( mix( F, vec3( -0.06, -1.0, 0.7 * lage ), stuhl ) );
    }
    U.x *= sd; F.x *= sd;
    q.bU[i] = U; q.bF[i] = F;
    tief = max( tief, -( U.y * 0.44 + F.y * 0.42 ) );
    vec3 aU, aF;
    mArm( aU, aF, sd, b, w, je, se, ph );
    q.aU[i] = aU; q.aF[i] = aF;
  }
  // Das lockere Bein erreicht den Boden: bis 9 % länger statt eines schwebenden Fußes
  if ( ruhe > 0.0 ) for ( int i = 0; i < 2; i ++ ) { float k = mix( 1.0, min( 1.09, tief / max( 0.1, -( q.bU[i].y * 0.44 + q.bF[i].y * 0.42 ) ) ), ruhe ); q.bU[i] *= k; q.bF[i] *= k; }
  q.becken.y = tief + 0.06 + hoch;
  return q;
}
void mRumpf( Pose q, float g, inout vec3 p, inout vec3 n ) {
  p.y -= 0.08;
  p = mY( mZ( mX( p, q.neig * g ), q.roll * g ), q.dreh * g ); n = mY( mZ( mX( n, q.neig * g ), q.roll * g ), q.dreh * g );
  p.y += 0.08;
}
void mGlied( vec3 g, vec3 U, vec3 F, float L, inout vec3 p, inout vec3 n ) {
  float s = -p.y;
  vec3 D = normalize( mix( U, F, smoothstep( L - 0.075, L + 0.075, s ) ) );
  p = g + U * min( s, L ) + F * max( s - L, 0.0 ) + mRicht( vec3( p.x, 0.0, p.z ), D );
  n = mRicht( n, D );
}
void mKopf( Pose q, inout vec3 p, inout vec3 n ) {
  float ky = clamp( mW0.y, -1.25, 1.25 );
  p *= 1.1; p.y += 0.12;
  p = mY( mX( mZ( p, q.kopfR ), q.kopfN ), ky ); n = mY( mX( mZ( n, q.kopfR ), q.kopfN ), ky );
  p += vec3( 0.0, ${(KOPF - 0.12).toFixed(3)}, 0.012 );
  mRumpf( q, 1.0, p, n );
}
vec3 mWelt( vec3 p ) {
  p.xz *= mF1.z; p *= mF1.y;
  return mFest( 0 ).xyz + vec3( mW2.x, mW2.w, mW2.y ) + mY( p, mW0.x + mW3.x );
}
void mLesen() { mF1 = mFest( 1 ); mF2 = mFest( 2 ); mF3 = mFest( 3 ); mW0 = mWandel( 0 ); mW1 = mWandel( 1 ); mW2 = mWandel( 2 ); mW3 = mWandel( 3 ); }
void mStelle( vec2 aTeil, Pose q, inout vec3 p, inout vec3 n ) {
  float sd = aTeil.y;
  int i = sd < 0.0 ? 0 : 1;
  vec3 schulter = vec3( sd * 0.172, 0.47 + 0.03 * max( q.jubel, q.schreck ), 0.0 ), hN = vec3( 0.0, 1.0, 0.0 );
  if ( aTeil.x == 0.0 ) { p.x *= 1.0; mRumpf( q, smoothstep( 0.02, 0.3, p.y ), p, n ); }
  else if ( aTeil.x == 1.0 ) mKopf( q, p, n );
  else if ( aTeil.x == 10.0 ) { p = p * 1.04 + vec3( 0.0, 0.004, mF1.w < 1536.0 ? 0.044 : 0.008 ); mKopf( q, p, n ); }
  else if ( aTeil.x == 2.0 ) { mGlied( schulter, q.aU[i], q.aF[i], 0.28, p, n ); mRumpf( q, 1.0, p, n ); }
  else if ( aTeil.x == 3.0 ) mGlied( vec3( sd * 0.1, 0.0, 0.0 ), q.bU[i], q.bF[i], 0.44, p, n );
  else if ( aTeil.x == 4.0 || aTeil.x == 13.0 ) {
    float g = q.zehen + mW1.z * max( 0.0, atan( -q.bF[i].z, -q.bF[i].y ) );
    p = mY( mX( p, g ), sd * ( 0.22 + 0.5 * ( mW1.w > 1.0 ? 2.0 - mW1.w : mW1.w ) ) ) + vec3( sd * 0.1, 0.0, 0.0 ) + q.bU[i] * 0.44 + q.bF[i] * 0.42;
    n = mY( mX( n, g ), sd * 0.22 );
  } else if ( aTeil.x == 11.0 ) {
    // Ding folgt dem Unterarm: seine Hochachse zeigt aus der Faust nach oben (Daumenseite)
    vec3 c = schulter + q.aU[i] * 0.28 + q.aF[i] * 0.3, F = q.aF[i], z = F, ref = vec3( 0.0, 0.98, -0.2 ), y = normalize( ref - z * dot( ref, z ) + vec3( 0.0, 1e-4, 0.0 ) ), x = cross( y, z );
    p = c + x * p.x + y * p.y + z * p.z; n = x * n.x + y * n.y + z * n.z;
    mRumpf( q, 1.0, p, n );
  } else if ( aTeil.x == 12.0 ) {
    vec3 c = schulter + q.aU[i] * 0.28 + q.aF[i] * 0.3;
    mRumpf( q, 1.0, c, hN );
    float k = 0.12 * sin( uT * 1.4 + mF1.x * 9.0 ) + 0.22 * q.wild * sin( uTakt * 3.14159 );
    p = c + mZ( p, k ); n = mZ( n, k );
  } else if ( aTeil.x == 14.0 ) mRumpf( q, 1.0, p, n );
  p += q.becken;
}
`;

export interface MenschUniforms { tFest: { value: Texture | null }; tWandel: { value: Texture | null }; uT: { value: number }; uTakt: { value: number }; uSchlag: { value: number }; tSchrift: { value: Texture | null }; tKoerper?: { value: Texture | null } }

export const textur = (daten: Float32Array, breite: number, n: number): DataTexture => {
  const t = new DataTexture(daten, breite, n, RGBAFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};

const ANSATZ_GLSL = /* glsl */ `
// Haarlinie: Höhe, über der Haar wächst, von hinten (z < 0) um das Ohr, mit kurzer Kotelette, bis zur Stirn mit Geheimratsecken (volle Frisuren: tiefer und ohne Ecken)
float mAnsatz( float z, float ax, float frau, float stil ) {
  float voll = min( stil, 1.0 ), li = mix( -0.05, 0.036, smoothstep( 0.0, 0.03, z ) );
  li = mix( li, mix( 0.016, 0.02, frau ), smoothstep( 0.04, 0.05, z ) * ( 1.0 - smoothstep( mix( 0.064, 0.064, frau ), mix( 0.071, 0.074, frau ), z ) ) );
  li = mix( li, 0.07 - 0.005 * voll, smoothstep( mix( 0.064, 0.068, frau ), mix( 0.083, 0.098, frau ), z ) ) + 0.013 * ( 1.0 - frau ) * ( 1.0 - 0.7 * voll ) * exp( - pow( ( ax - 0.044 ) / 0.014, 2.0 ) ) * smoothstep( 0.08, 0.1, z );
  return li;
}
`;

/** Form des Haars, in Bild und Schattenbild gleich: sonst liegt der Schatten der alten Franse als Balken über den Augen. */
const HAAR_GLSL = /* glsl */ `${ANSATZ_GLSL}
// Frisur der Männer: 0 Kurzschnitt, 1 Tolle, 2 Seitenscheitel, 3 Locken
float mStil( float mTyp ) { return mTyp < 5.5 ? floor( fract( mF1.x * 5.7 ) * 4.0 ) : 0.0; }
// Kurzgeschoren: Das Haar liegt als feiner Flaum auf der Kopfhaut statt als Haube darüber. Bei allen Männern, denn ihre Frisuren stehen im Modell wie eine Schüssel ab
float mKurz( float mTyp ) { return mTyp < 5.5 ? 1.0 : 0.0; }
vec3 mHaarform( vec3 mP, float mZo, float mTyp ) {
  if ( mKurz( mTyp ) > 0.5 ) {
    if ( mZo == 6.0 ) return vec3( 0.0, 0.0165, 0.04 );
    if ( mZo == 9.0 && ! mHat( 64.0 ) ) {
      // Volumen: an der Haarlinie null, an den Seiten knapp, oben je nach Frisur bis drei Zentimeter
      float st = mStil( mTyp ), vorn = smoothstep( 0.03, 0.115, mP.z ), auf = smoothstep( 0.0, 0.026 + 0.014 * vorn, mP.y - mAnsatz( mP.z, abs( mP.x ), 0.0, st ) ), oben = smoothstep( 0.05, 0.112, mP.y + 0.012 * vorn ), d = 0.006 + 0.004 * oben;
      vec3 ri = normalize( mP - vec3( 0.0, 0.0165, 0.04 ) );
      if ( st == 1.0 ) { d += oben * ( 0.006 + 0.016 * vorn * ( 1.0 - 0.6 * smoothstep( 0.025, 0.065, abs( mP.x ) ) ) ); ri = normalize( ri + vec3( 0.0, 0.5, - 0.25 ) * vorn ); }
      else if ( st == 2.0 ) d += oben * ( 0.015 * smoothstep( -0.05, -0.02, mP.x ) + 0.004 * vorn );
      else if ( st == 3.0 ) d += 0.007 + 0.011 * oben + 0.005 * sin( mP.x * 190.0 + 1.3 * sin( mP.y * 140.0 ) ) * sin( mP.z * 170.0 + mP.y * 120.0 );
      return mP + ri * d * auf;
    }
  }
  // Unter dem Hut liegen Haar und Kopfhaut an: Schädelmitte bei Männern 4 cm weiter vorn (wie dKopf)
  if ( mHat( 64.0 ) && mP.y > ( mZo == 6.0 ? -0.01 : 0.035 ) ) { vec3 m = vec3( 0.0, 0.0165, mTyp < 5.5 ? 0.04 : 0.004 ), e = mP - m; float l = length( e / vec3( 0.084, 0.095, 0.103 ) ); if ( l > 1.0 ) mP = m + e / l; }
  return mP;
}`;

/** Bild der Person mal Farbe der Person: Haut, Stoff und Haar sind im Bild auf ihr Mittel bezogen (0,45 = unverändert, Haar 0,4). */
const HAUT_FS = /* glsl */ `
float mArt = floor( vArt.x + 0.5 ), mHaarDa = 0.0;
{
  vec3 q = vRuh;
  vec4 bild = texture( tKoerper, vec3( vKoerperUv, floor( vArt.z + 0.5 ) ) );
  if ( mArt == 6.0 ) {
    // Unter der Kappe steckt der Pony, er hängt nicht als schwarzer Lappen vor den Augen
    if ( vGlut > 3.5 && q.z + ( vArt.z > 5.5 ? 0.036 : 0.0 ) > 0.052 && abs( q.x ) < 0.066 ) discard;
    // An der Schläfe endet die Frisur an der Haarlinie, ausgefranst über einen Zentimeter: Sonst hing dort eine spitze Strähne vor dem Ohr
    if ( vArt.z < 5.5 && vGlut < 3.5 && q.z > 0.02 && q.y < mAnsatz( q.z, abs( q.x ), 0.0, 0.0 ) + 0.012 * ( mFn( vec2( atan( q.x, q.z - 0.04 ) * 70.0, q.y * 30.0 ) ) - 0.75 ) ) discard;
    // Ganz nah enden die Strähnen verschieden lang, sonst sitzt das Haar wie ein Helm
    float nah = 1.0 - smoothstep( 3.0, 7.0, length( vViewPosition ) );
    if ( bild.a < 0.42 + ( nah > 0.0 ? nah * 0.34 * ( mFn( vec2( atan( q.x, q.z ) * 46.0, q.y * 14.0 ) ) - 0.35 ) : 0.0 ) ) discard;
  }
  vec3 farbe = vFarbe;
  if ( vMuster.w > 0.5 && mArt == 1.0 && vArt.y < 0.5 ) {
    float m = 0.0, w = vMuster.w, px = fwidth( q.y ) + 1e-5;
    if ( w < 1.5 ) m = smoothstep( -0.25, 0.25, sin( q.y * 88.0 ) );
    else if ( w < 2.5 ) m = 0.6 * smoothstep( 0.0, 0.3, sin( q.y * 210.0 ) );
    else if ( w < 3.5 ) { vec2 g = vec2( atan( q.x, q.z ) * 1.9, q.y * 9.0 ); m = 0.75 * smoothstep( 0.35, 0.6, sin( g.x * 6.3 + 2.0 * sin( g.y * 5.0 ) ) * sin( g.y * 6.3 + 1.7 * sin( g.x * 4.0 ) ) ); }
    else m = smoothstep( 0.13, 0.14, q.y ) * ( 1.0 - smoothstep( 0.27, 0.28, q.y ) );
    farbe = mix( farbe, vMuster.rgb, m * ( 1.0 - smoothstep( 0.02, 0.05, px ) * 0.5 ) );
  }
  // Getragener Stoff ist nie so bunt wie Lack: Farbe etwas ausgewaschen und gedeckelt
  if ( mArt == 1.0 || mArt == 3.0 || mArt == 5.0 ) { float hoch = max( farbe.r, max( farbe.g, farbe.b ) ), satt = 1.0 - min( farbe.r, min( farbe.g, farbe.b ) ) / max( hoch, 1e-4 ); farbe = mix( farbe, vec3( dot( farbe, vec3( 0.3, 0.55, 0.15 ) ) ), 0.2 + 0.26 * smoothstep( 0.55, 0.85, satt ) ); farbe /= 1.0 + 0.7 * max( 0.0, max( farbe.r, max( farbe.g, farbe.b ) ) - 0.35 ); }
  // Haar fällt vom Wirbel in Strähnen: hell und dunkel längs, an der Kopfhaut am dunkelsten
  if ( mArt == 6.0 ) {
    float naehe = 1.0 - smoothstep( 9.0, 22.0, length( vViewPosition ) );
    // Blond ist nie zitronengelb; im Nacken und an den Schläfen liegt das Haar im eigenen Schatten
    farbe = mix( farbe, vec3( dot( farbe, vec3( 0.34, 0.5, 0.16 ) ) ) * vec3( 1.1, 0.96, 0.78 ), 0.4 );
    // Helles Haar bleibt im Sonnenlicht Haar und wird keine weiße Fläche
    farbe /= 1.0 + 0.75 * max( 0.0, max( farbe.r, farbe.g ) - 0.22 );
    farbe *= mix( 0.6, 1.0, smoothstep( -0.075, 0.05, q.y ) );
    if ( naehe > 0.0 ) { float w = atan( q.x, q.z - ( vArt.z < 5.5 ? 0.04 : 0.01 ) ); farbe *= mix( 1.0, 0.5 + 0.62 * mFn( vec2( w * 17.0 + 1.4 * sin( q.y * 21.0 ), q.y * 9.0 ) ) + 0.42 * mFn( vec2( w * 52.0 + 2.0 * sin( q.y * 17.0 ), q.y * 16.0 ) ), naehe * 0.8 ); }
  }
  float k = mArt == 6.0 ? 2.5 : mArt > 9.5 ? 1.0 : 2.22;
  diffuseColor.rgb = bild.rgb * k * farbe;
  // Augenweiß bleibt auch im Schatten der Brauen hell, die Iris bekommt etwas Tiefe: sonst sind die Augen aus fünf Metern schwarze Mandeln
  if ( mArt == 10.0 ) { float hell = dot( bild.rgb, vec3( 0.3, 0.55, 0.15 ) ); diffuseColor.rgb = bild.rgb * mix( 1.5, 2.1, smoothstep( 0.12, 0.45, hell ) ); diffuseColor.rgb = min( diffuseColor.rgb, vec3( 0.86, 0.84, 0.81 ) ); }
  if ( mArt == 3.0 ) {
    // Hose: im Schritt und innen dunkler, Seitennaht, umgenähter Saum
    float teil = floor( vArt.y + 0.5 ), s = teil > 2.5 ? - q.y : 0.0;
    diffuseColor.rgb *= teil > 2.5 ? mix( 0.62, 1.0, smoothstep( -0.02, 0.2, s ) ) : mix( 0.62, 1.0, smoothstep( 0.0, 0.1, q.y ) );
    if ( teil > 2.5 ) diffuseColor.rgb *= ( 1.0 - 0.35 * smoothstep( 0.008, 0.003, abs( q.z ) ) ) * ( 1.0 - 0.3 * smoothstep( 0.006, 0.002, abs( s - 0.80 ) ) );
  }
  // Abschattung am Kopf: Augenhöhlen, unter Nase und Lippe, zum Kinn hin
  if ( mArt == 9.0 ) { vec2 e = vec2( abs( q.x ) - 0.031, q.y - 0.012 ) / vec2( 0.021, 0.014 ); float vorn = step( 0.03, q.z ); diffuseColor.rgb *= 1.0 - vorn * ( 0.34 * exp( - dot( e, e ) ) + 0.2 * exp( - pow( length( vec2( q.x * 1.3, q.y + 0.043 ) ) / 0.013, 2.0 ) ) ) - 0.42 * smoothstep( -0.066, -0.118, q.y ); }
  if ( mArt == 9.0 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.12, 0.74, 0.7 ), vArt.w * 0.7 );
  if ( mArt == 9.0 ) {
    // Unter dem Haar ist die Kopfhaut im Bild flach dunkel mit hartem Rand; wo die Frisur sie nicht deckt, sah man einen braunen Fleck an der Schläfe.
    // Dort liegt jetzt helle Haut und darauf der Haaransatz in der Farbe des Haars: über der Stirn mit Geheimratsecken, um das Ohr herum, Kotelette, im Nacken auslaufend
    float kurz = step( 1.5, mod( vGlut, 4.0 ) ), frau = step( 5.5, vArt.z ), z = q.z + 0.036 * frau, ax = abs( q.x );
    float stil = floor( fract( vGlut + 0.02 ) * 10.0 ), voll = min( stil, 1.0 ), li = mAnsatz( z, ax, frau, stil );
    float px = length( fwidth( q ) ), fein = 1.0 - smoothstep( 0.0006, 0.002, px ), w = atan( q.x, z - 0.04 ), n = mFn( vec2( w * 60.0, q.y * 260.0 ) ), g = mFn( vec2( w * 9.0, q.y * 45.0 ) );
    // Kurzes Haar wird zum Rand hin dünner: einzelne Härchen statt einer gemalten Kante
    float dicht = smoothstep( -0.009, mix( 0.009, 0.024 - 0.012 * voll, kurz ), q.y - li + ( g - 0.5 ) * 0.011 ), haar = 0.55 * mFn( vec2( w * 95.0 + 3.0 * g, q.y * 150.0 ) ) + 0.45 * n;
    float da = mix( dicht, smoothstep( 1.0 - dicht - 0.16, 1.0 - dicht + 0.16, haar + 0.5 * dicht * dicht ), max( fein, 0.45 * kurz * ( 1.0 - smoothstep( 0.003, 0.006, px ) ) ) );
    mHaarDa = da;
    float flach = ( 1.0 - smoothstep( 0.36, 0.56, dot( bild.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) ) * max( max( smoothstep( 0.058, 0.064, q.y ), smoothstep( 0.108, 0.096, z ) ), smoothstep( 0.049, 0.055, ax ) ) * smoothstep( -0.07, -0.04, q.y ) * ( 1.0 - 0.8 * step( 0.068, ax ) );
    // Bei der Jacke (Statur 5) ist auf die Stirn ein ganzer Pony samt Schatten gemalt, den die Frisur nicht deckt: dort überall Haut
    float pony = ( 1.0 - step( 0.5, abs( vArt.z - 5.0 ) ) ) * smoothstep( 0.035, 0.0405, q.y ) * smoothstep( 0.075, 0.09, z );
    diffuseColor.rgb = mix( mix( diffuseColor.rgb, farbe * 1.32, flach ), farbe * 1.2, pony );
    // Auch bei den anderen Männern liegt auf der Stirn ein gemalter Schatten mit harter Kante
    diffuseColor.rgb = mix( diffuseColor.rgb, max( diffuseColor.rgb, farbe * 1.12 ), ( 1.0 - step( 4.5, vArt.z ) ) * smoothstep( 0.04, 0.047, q.y ) * smoothstep( 0.066, 0.085, z ) );
    vec3 hf = mix( vHaar, vec3( dot( vHaar, vec3( 0.34, 0.5, 0.16 ) ) ) * vec3( 1.1, 0.96, 0.78 ), 0.4 ); hf /= 1.0 + 0.75 * max( 0.0, max( hf.r, hf.g ) - 0.22 );
    hf *= mix( 0.6, ( 0.5 + 0.36 * g + 0.5 * haar * mix( 0.6, 1.0, fein ) ) * mix( 1.0, 0.72 + 0.38 * smoothstep( 0.0, 0.05, q.y - li ), voll ), kurz );
    diffuseColor.rgb = mix( diffuseColor.rgb, hf, da * mix( 0.93, 0.8, kurz * smoothstep( 0.095, 0.115, q.y ) ) );
  }
  float hautnah = mArt == 9.0 ? 1.0 - smoothstep( 7.0, 13.0, length( vViewPosition ) ) : 0.0;
  if ( hautnah > 0.0 ) {
    // Durchblutete Haut: Wangen, Nasenspitze und Ohren wärmer, Stirn heller, dazu feine Flecken; im Auge ein Glanzpunkt
    float ax = abs( q.x ), vorn = step( 0.02, q.z );
    vec2 wa = vec2( ax - 0.044, q.y + 0.024 ) / vec2( 0.022, 0.02 ), na = vec2( q.x, q.y + 0.022 ) / vec2( 0.011, 0.012 );
    float rot = vorn * ( 0.75 * exp( - dot( wa, wa ) ) + 0.8 * exp( - dot( na, na ) ) ) + 0.9 * smoothstep( 0.069, 0.078, ax ) * smoothstep( 0.05, 0.02, abs( q.y - 0.002 ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.1, 0.86, 0.82 ), rot * hautnah );
    diffuseColor.rgb *= 1.0 + hautnah * ( 0.14 * ( mFn( q.xy * 95.0 + q.z * 60.0 ) - 0.5 ) + 0.1 * ( mFn( vec2( q.x + q.z, q.y ) * 420.0 ) - 0.5 ) );
  }
}`;

/** Stoff aus der Nähe: Stauchfalten an Knie, Schritt und Saum, schräge Zugfalten im Hemd, Naht und Saumkante. Höhe in m. */
const FALTEN_PARS = /* glsl */ `
float mFh( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float mFn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mFh( i ), mFh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( mFh( i + vec2( 0.0, 1.0 ) ), mFh( i + 1.0 ), f.x ), f.y ); }
float mFalten( vec3 q, float zone, float teil, float ph ) {
  float w = atan( q.x, q.z );
  if ( zone > 2.5 ) {
    float s = teil > 2.5 ? - q.y : 0.0, quer = max( smoothstep( 0.15, 0.03, abs( s - 0.44 ) ), max( smoothstep( 0.62, 0.84, s ), smoothstep( 0.2, 0.02, s ) ) );
    float a = 2.0 * mFn( vec2( w * 0.9 + ph * 9.0, q.y * 15.0 + 1.6 * sin( w * 1.0 + ph * 5.0 ) ) ) - 1.0, b = 2.0 * mFn( vec2( w * 1.9 + ph * 5.0, q.y * 2.6 ) ) - 1.0;
    a = 1.0 - a * a; b = 1.0 - b * b;
    return 0.0052 * mix( 0.5 * b * b * b, a * a * a, 0.2 + 0.8 * quer );
  }
  float a = 2.0 * mFn( vec2( w * 1.2 + q.y * 5.0 * sin( w ) + ph * 7.0, q.y * 6.5 ) ) - 1.0; a = 1.0 - a * a;
  return 0.0042 * a * a * a * ( 0.5 + 0.5 * smoothstep( 0.3, 0.05, abs( q.y ) ) );
}`;
const FALTEN = /* glsl */ `#include <normal_fragment_maps>
if ( mArt == 1.0 || mArt == 3.0 ) {
  float teil = floor( vArt.y + 0.5 ), ph = vHaar.r + vFarbe.g * 3.0, naehe = 1.0 - smoothstep( 14.0, 30.0, length( vViewPosition ) );
  if ( naehe > 0.0 ) {
    vec3 px = dFdx( vRuh ), py = dFdy( vRuh ), sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
    float h0 = mFalten( vRuh, mArt, teil, ph ), hx = mFalten( vRuh + px, mArt, teil, ph ) - h0, hy = mFalten( vRuh + py, mArt, teil, ph ) - h0;
    vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 );
    normal = normalize( abs( det ) * normal - sign( det ) * ( hx * r1 + hy * r2 ) * naehe );
    // Ganz nah zeigt sich das Gewebe: Köper an der Hose, Leinwand am Hemd, 2,5 mm je Faden
    float faden = length( vec2( length( px ), length( py ) ) ), web = 1.0 - smoothstep( 0.0006, 0.0016, faden );
    if ( web > 0.0 ) {
      float u = atan( vRuh.x, vRuh.z ) * ( mArt == 3.0 ? 0.075 : 0.15 ), v = vRuh.y, f = 2513.0, g = mArt == 3.0 ? sin( ( u + v ) * f ) : sin( u * f ) * sin( v * f );
      diffuseColor.rgb *= 1.0 + 0.16 * web * g;
    }
  }
}
if ( mArt == 6.0 || mHaarDa > 0.3 ) {
  // Strähnen kippen die Fläche quer zum Haar: Der Glanz bricht in einzelne Linien
  float nah = 1.0 - smoothstep( 6.0, 16.0, length( vViewPosition ) );
  if ( nah > 0.0 ) { float mann = step( mArt, 9.5 ) * step( 8.5, mArt ), w = atan( vRuh.x, vRuh.z - 0.04 * mann ), n1 = mFn( vec2( w * mix( 31.0, 47.0, mann ) + 1.6 * sin( vRuh.y * 19.0 ), vRuh.y * mix( 7.0, 24.0, mann ) ) ) - 0.5, n2 = mFn( vec2( w * 88.0, vRuh.y * 11.0 ) ) - 0.5;
    n1 *= 1.0 - 0.5 * mann; n2 *= 1.0 - 0.3 * mann; normal = normalize( normal + normalize( cross( normal, vec3( 0.0, 1.0, 0.0 ) ) + vec3( 1e-4 ) ) * ( 0.75 * n1 + 0.5 * n2 ) * nah ); }
}`;

/** Haut und Haar im Schatten: Licht dringt ein und kommt weich zurück, das Gesicht säuft nicht ab. Im grellen Licht wird helle Haut keine weiße Fläche. */
const LICHT = /* glsl */ `#include <lights_fragment_end>
{
  float hautLicht = mArt == 9.0 || mArt == 0.0 ? 1.0 : mArt == 6.0 ? 0.55 : 0.3, hell = dot( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse, vec3( 0.3, 0.6, 0.1 ) );
  reflectedLight.indirectDiffuse *= 1.0 + hautLicht * vec3( 2.3, 1.85, 1.6 ) / ( 1.0 + 34.0 * hell );
  float deckel = 1.0 / ( 1.0 + 0.55 * max( 0.6, hautLicht ) * max( 0.0, hell - 0.42 ) );
  reflectedLight.indirectDiffuse *= deckel; reflectedLight.directDiffuse *= deckel;
  // Unter orangen Lampen wird Haut warm, aber nie so satt wie eine Apfelsine
  if ( hautLicht > 0.9 ) {
    vec3 h = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float g = dot( h, vec3( 0.3, 0.6, 0.1 ) ), satt = 0.17 * smoothstep( 0.72, 0.96, ( h.r - h.b ) / max( h.r, 1e-4 ) );
    reflectedLight.directDiffuse += ( vec3( 1.02, 1.0, 0.94 ) * g - h ) * satt;
    // Helle Haut in der prallen Sonne wird rosig, nicht zitronengelb
    float prall = smoothstep( 0.1, 0.42, g ); reflectedLight.directDiffuse *= mix( vec3( 1.0 ), vec3( 0.93, 0.8, 0.84 ), prall );
  }
}`;

/** Material für Körper (dinge = false) und Mitgebrachtes (dinge = true). */
export function menschMaterial(u: MenschUniforms, dinge: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ name: dinge ? 'menge:dinge' : 'menge:mensch', color: new Color('#ffffff'), roughness: 0.82, metalness: 0, side: dinge ? FrontSide : DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE_GLSL}${HAAR_GLSL}
${dinge ? 'attribute vec2 aTeil;\nattribute vec4 aFarbe;\nattribute vec3 aMehr;\nvarying vec4 vDing;\nvarying vec2 vSchrift;' : 'attribute vec3 aOrtB;\nattribute vec4 aTeil;\nattribute vec4 aTeilB;\nattribute vec3 aMund;\nvarying vec2 vKoerperUv;\nvarying vec3 vFarbe;\nvarying vec3 vHaar;\nvarying vec3 vRuh;\nvarying vec4 vArt;\nvarying vec4 vMuster;\nvarying float vGlut;'}`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
mLesen();
Pose mQ = mPose();
vec3 mP = position, objectNormal = normal;
${dinge ? /* glsl */ `
float mFlug = 0.0;
if ( aMehr.z > 0.5 && ( mW1.y > 0.4 || mW3.z > 0.0 ) ) {
  // Wurf nach dem Hochreißen: ein bis drei volle Drehungen, dann liegt das Ding wieder in Hand oder Haar
  float T = 1.05 + 0.4 * mF1.x, ta = mW1.x - ( mW3.z > 0.0 ? 0.02 : 0.42 + 0.2 * fract( mF1.x * 7.3 ) );
  if ( ta > 0.0 && ta < T ) { mFlug = 4.9 * ta * ( T - ta ); float dg = 6.28318 * floor( 1.0 + 2.5 * fract( mF1.x * 5.1 ) ) * ta / T; mP = mX( mP, dg ); objectNormal = mX( objectNormal, dg ); }
}
mStelle( aTeil, mQ, mP, objectNormal );
vDing = aFarbe; vSchrift = aMehr.xy;
` : /* glsl */ `
vRuh = position.xyz;
float mZo = aTeil.z, mTyp = floor( mF1.w / 256.0 + 0.001 );
float mAuf = clamp( max( max( mQ.jubel, 0.7 * mQ.schreck ), smoothstep( 0.35, 0.9, mQ.wild ) * ( 0.5 + 0.5 * uSchlag ) ) + ( mF3.x == 4.0 ? 0.25 * max( 0.0, sin( uT * 7.0 + mF1.x * 9.0 ) ) : 0.0 ) + ( mW3.z > 0.0 ? 0.3 + 0.5 * max( 0.0, sin( uT * 21.0 ) ) : 0.0 ), 0.0, 1.0 );
if ( aTeil.x == 1.0 ) {
  mP += aMund * ( mAuf / 20.0 );
  mP = mHaarform( mP, mZo, mTyp );
  // Jedes Gesicht bekommt eigene Maße: Kiefer, Kinn, Nase und Wangen. Die inneren Brauen sitzen höher und die Mundwinkel nicht so tief wie im Modell, sonst schauen alle grimmig
  float gz = mP.z + ( mTyp > 5.5 ? 0.036 : 0.0 ), gv = smoothstep( 0.035, 0.075, gz ), gx = abs( mP.x );
  vec4 gr = fract( mF1.x * vec4( 13.7, 23.1, 31.9, 47.3 ) ) - 0.5;
  mP.x *= 1.0 + 0.2 * gr.x * smoothstep( 0.0, -0.06, mP.y ) * smoothstep( -0.125, -0.1, mP.y );
  mP.y += gv * ( 0.016 * gr.y * smoothstep( -0.05, -0.095, mP.y )
    + ( 0.0055 + 0.003 * gr.z ) * exp( - pow( ( gx - 0.012 ) / 0.013, 2.0 ) - pow( ( mP.y - 0.031 ) / 0.013, 2.0 ) )
    + ( 0.004 + 0.005 * gr.w ) * exp( - pow( ( gx - 0.025 ) / 0.01, 2.0 ) - pow( ( mP.y + 0.05 ) / 0.012, 2.0 ) ) );
  mP.z += gv * 0.014 * gr.w * exp( - pow( gx / 0.013, 2.0 ) - pow( ( mP.y + 0.018 ) / 0.02, 2.0 ) );
}
// Haut unter dem Hemd liegt tiefer, sonst scheint sie durch den Stoff; an Schulter und Hüfte für beide Glieder, zwischen denen die Ecke mitgeht
vec3 mPB = aOrtB, mNB = objectNormal;
if ( mZo == 0.0 && aTeil.x == 0.0 && mTyp != 2.0 ) {
  // Die gröberen Formen in der Ferne treffen den Stoff ungenauer: dort liegt sie noch tiefer und bis zum Kragen
  float weg = smoothstep( 5.0, 9.0, distance( mFest( 0 ).xyz, cameraPosition ) );
  vec3 ein = objectNormal * mix( 0.014, 0.034, weg ) * max( smoothstep( mix( 0.46, 0.52, weg ), mix( 0.36, 0.45, weg ), mP.y ), smoothstep( 0.085, 0.125, abs( mP.x ) ) );
  mP -= ein; mPB -= ein;
}
mStelle( aTeil.xy, mQ, mP, objectNormal );
if ( aTeilB.z > 1.0 ) { float g = aTeilB.z / 127.0; mStelle( aTeilB.xy, mQ, mPB, mNB ); mP = mix( mP, mPB, g ); objectNormal = normalize( mix( objectNormal, mNB, g ) ); }
vec3 mHemd = mFarbe( mF2.x ), mHose = mFarbe( mF2.y ), mHaut = mFarbe( mF2.z );
vHaar = mFarbe( mF2.w );
vFarbe = mHaut;
if ( mZo == 1.0 ) vFarbe = mHemd;
else if ( mZo == 3.0 ) vFarbe = mHose;
else if ( mZo == 5.0 ) vFarbe = mFarbe( mF3.w );
else if ( mZo == 6.0 ) vFarbe = vHaar;
else if ( mZo == 11.0 ) vFarbe = mix( vec3( 1.0 ), 0.35 + mHemd * 1.3, 0.45 );
else if ( mZo == 10.0 ) vFarbe = vec3( 1.0 );
vArt = vec4( mZo, aTeil.x, mTyp, clamp( mW3.z, 0.0, 1.0 ) );
vKoerperUv = uv;
vMuster = vec4( mix( vec3( 0.75, 0.72, 0.66 ), mHose, step( 0.5, fract( mF1.x * 3.7 ) ) ), mF3.z );
vGlut = 0.1 * mStil( mTyp ) + ( mHat( 128.0 ) ? 1.0 : 0.0 ) + 2.0 * mKurz( mTyp ) + ( mHat( 64.0 ) ? 4.0 : 0.0 );
`}
mP = mWelt( mP );
if ( mW3.w > 0.5 ) mP = mFest( 0 ).xyz;
objectNormal = mY( objectNormal, mW0.x + mW3.x );
${dinge ? 'mP.y += mFlug;' : ''}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${dinge ? 'uniform sampler2D tSchrift;\nvarying vec4 vDing;\nvarying vec2 vSchrift;' : '' + FALTEN_PARS + ANSATZ_GLSL + '\nuniform highp sampler2DArray tKoerper;\nvarying vec2 vKoerperUv;\nvarying vec3 vFarbe;\nvarying vec3 vHaar;\nvarying vec3 vRuh;\nvarying vec4 vArt;\nvarying vec4 vMuster;\nvarying float vGlut;'}`)
      .replace('#include <color_fragment>', dinge ? 'diffuseColor.rgb = vDing.rgb;\nif ( vSchrift.x >= 0.0 ) diffuseColor.rgb = texture2D( tSchrift, vSchrift ).rgb;' : `diffuseColor.rgb = vFarbe;${HAUT_FS}`)
      .replace('#include <normal_fragment_maps>', dinge ? '#include <normal_fragment_maps>' : FALTEN)
      .replace('#include <lights_fragment_end>', dinge ? '#include <lights_fragment_end>' : LICHT)
      .replace('#include <roughnessmap_fragment>', dinge ? '#include <roughnessmap_fragment>' : 'float roughnessFactor = mArt == 9.0 || mArt == 0.0 ? 0.56 : mArt == 10.0 ? 0.18 : mArt == 5.0 || mArt == 6.0 ? 0.6 : 0.88;')
      .replace('#include <emissivemap_fragment>', dinge ? 'totalEmissiveRadiance += vDing.rgb * vDing.a;' : /* glsl */ `
if ( mod( floor( vGlut + 0.5 ), 2.0 ) > 0.5 ) {
  // Leuchtfarbe: Ringe um Arme, Waden und Bauch, Tupfen im Gesicht
  float g = 0.0, y = vRuh.y, teil = floor( vArt.y + 0.5 );
  if ( mArt == 0.0 && teil == 2.0 ) g = smoothstep( 0.93, 0.98, sin( y * 60.0 + 0.8 * sin( atan( vRuh.x, vRuh.z ) ) ) ) * step( y, -0.2 );
  else if ( mArt == 9.0 && vRuh.z > 0.03 ) g = ( 1.0 - smoothstep( 0.002, 0.004, abs( vRuh.y + 0.03 - 0.4 * ( abs( vRuh.x ) - 0.045 ) ) ) ) * step( 0.035, abs( vRuh.x ) ) * step( abs( vRuh.x ), 0.06 );
  vec3 c = 0.5 + 0.5 * cos( 6.28318 * ( vMuster.r * 3.7 + vHaar.g * 9.0 + y * 0.9 + vec3( 0.0, 0.33, 0.67 ) ) );
  totalEmissiveRadiance += g * ( c * 1.5 + 0.12 );
}`);
  };
  m.customProgramCacheKey = () => `menge-${dinge ? 'dinge' : 'mensch'}`;
  return m;
}

/** Tiefe für das Schattenbild: dieselbe Haltung wie im Bild. */
export function menschTiefe(u: MenschUniforms): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ name: 'menge:tiefe', side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE_GLSL}${HAAR_GLSL}\nattribute vec3 aOrtB;\nattribute vec4 aTeil;\nattribute vec4 aTeilB;`).replace('#include <begin_vertex>', /* glsl */ `
mLesen();
Pose mQ = mPose();
vec3 mP = position, mPB = aOrtB, mN = normal, mNB = normal;
if ( aTeil.x == 1.0 ) mP = mHaarform( mP, aTeil.z, floor( mF1.w / 256.0 + 0.001 ) );
mStelle( aTeil.xy, mQ, mP, mN );
if ( aTeilB.z > 1.0 ) { mStelle( aTeilB.xy, mQ, mPB, mNB ); mP = mix( mP, mPB, aTeilB.z / 127.0 ); }
// Dünne Beine gehen im groben Sonnenbild verloren, dann löst sich der Schatten von den Schuhen: der Schattenkörper ist unten etwas kräftiger
vec3 transformed = mWelt( mP + mN * 0.04 * ( 1.0 - smoothstep( -0.12, 0.08, mP.y ) ) );`);
  };
  m.customProgramCacheKey = () => 'menge-tiefe';
  return m;
}
