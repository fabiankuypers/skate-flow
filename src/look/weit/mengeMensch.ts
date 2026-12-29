/**
 * src/look/weit/mengeMensch.ts: Körper und Bewegung der Zuschauer. Ein Körper für alle; Ort, Kleidung und Haltung stehen in einer Textur (FEST),
 * Blick, Reaktion und Aufregung schreibt mengeLeben.ts je Bild in eine zweite (WANDEL). Der Vertex-Shader rechnet daraus Gelenke und Sprünge.
 * Maße in Metern bei 1,75 m Körpergröße, Blick nach +z, rechte Hand bei -x.
 */
import { Color, DataTexture, FloatType, MeshStandardMaterial, NearestFilter, RGBAFormat, type BufferGeometry, type Texture } from 'three';
import { Netz, type Ring } from './mengeNetz';

/** Texel je Person in FEST: [x y z Blick] [Zufall Größe Breite Merkmale] [Hemd Hose Haut Haar] [Haltung Tanz Muster Schuh] */
export const FEST_T = 4;
/** Texel je Person in WANDEL: [Blick Kopfblick Kopfneigung wild] [Alter Kraft rennt sitzt] [dx dz Aufmerksamkeit dy] [Drehung Kippen Laune verborgen]; Laune: 2 = rudert mit den Armen, 1 = schimpft */
export const WANDEL_T = 4;
export const MERKMAL = { lang: 1, kurz: 2, barfuss: 4, langhaar: 8, rock: 16, obenohne: 32, hut: 64, leucht: 128 } as const;
export const HALT = { haengt: 0, verschraenkt: 1, huefte: 2, filmt: 3, redet: 4, haelt: 5, schild: 6, staebe: 7, brett: 8, schirm: 9, tippt: 10 } as const;
/** Glieder: 0 Rumpf, 1 Kopf, 2 Arm, 3 Bein, 4 Fuß; Dinge: 10 Kopf, 11 Hand, 13 Fuß, 14 Brust, 15 Becken, 16 beide Hände aufrecht */
export const GLIED = { rumpf: 0, kopf: 1, arm: 2, bein: 3, fuss: 4, dKopf: 10, dHand: 11, dHandAufrecht: 12, dFuss: 13, dBrust: 14, dBecken: 15 } as const;
/** Zonen: 0 Haut, 1 Hemd, 2 Ärmel unten, 3 Hose, 4 Hosenbein, 5 Schuh, 6 Haar, 7 langes Haar, 8 Rock, 9 Gesicht */
const Z = { haut: 0, hemd: 1, aermel: 2, hose: 3, wade: 4, schuh: 5, haar: 6, mähne: 7, rock: 8, gesicht: 9 } as const;

const RUMPF: readonly Ring[] = [
  [-0.075, 0.06, 0.055, 0, Z.hose], [-0.03, 0.142, 0.1, -0.012, Z.hose], [0.035, 0.158, 0.112, -0.008, Z.hose], [0.035, 0.164, 0.119, -0.006, Z.hemd],
  [0.13, 0.139, 0.1, 0.006, Z.hemd], [0.27, 0.153, 0.108, 0.008, Z.hemd], [0.38, 0.17, 0.11, 0.002, Z.hemd], [0.45, 0.152, 0.092, -0.004, Z.hemd], [0.505, 0.082, 0.066, -0.006, Z.hemd],
  [0.505, 0.058, 0.056, -0.002, Z.haut], [0.6, 0.05, 0.052, 0.01, Z.haut],
];
const ARM: readonly Ring[] = [
  [0.052, 0.018, 0.02, 0, Z.hemd], [0.03, 0.044, 0.05, 0, Z.hemd], [-0.045, 0.054, 0.058, 0, Z.hemd], [-0.18, 0.052, 0.054, 0, Z.hemd], [-0.18, 0.041, 0.043, 0, Z.aermel],
  [-0.28, 0.036, 0.038, 0, Z.aermel], [-0.35, 0.037, 0.04, 0, Z.aermel], [-0.5, 0.023, 0.025, 0, Z.aermel], [-0.5, 0.021, 0.024, 0, Z.haut], [-0.555, 0.019, 0.036, 0.003, Z.haut], [-0.61, 0.016, 0.034, 0.004, Z.haut], [-0.668, 0.01, 0.018, 0.006, Z.haut],
];
const BEIN: readonly Ring[] = [
  [0.05, 0.06, 0.07, -0.01, Z.hose], [-0.04, 0.083, 0.095, -0.008, Z.hose], [-0.2, 0.074, 0.083, 0, Z.hose], [-0.33, 0.071, 0.075, 0.002, Z.hose], [-0.33, 0.054, 0.058, 0.002, Z.wade],
  [-0.44, 0.047, 0.051, 0.006, Z.wade], [-0.56, 0.047, 0.055, -0.012, Z.wade], [-0.72, 0.036, 0.039, -0.004, Z.wade], [-0.845, 0.033, 0.036, 0, Z.wade],
];
const KOPF = 0.7;

/** Körper aus runden Querschnitten. fern = grobe Fassung ab etwa 30 m. */
export function koerper(fern: boolean): BufferGeometry {
  const n = new Netz(), nimm = (r: readonly Ring[], weit: readonly number[], nah: readonly number[]): Ring[] => (fern ? weit : nah).map((k) => r[k]!);
  n.jetzt = { aTeil: [GLIED.rumpf, 0], aZone: [0] };
  n.rohr(nimm(RUMPF, [0, 2, 3, 4, 6, 8, 9, 10], [0, 2, 3, 4, 6, 7, 8, 9, 10]), fern ? 6 : 8, 0, false, false);
  if (!fern) n.rohr([[-0.46, 0.255, 0.225, 0, Z.rock], [-0.2, 0.205, 0.17, 0, Z.rock], [0.06, 0.163, 0.119, -0.006, Z.rock]], 8);
  // Schädel mit Kinn, Nase und Haaransatz
  n.jetzt = { aTeil: [GLIED.kopf, 0], aZone: [Z.gesicht] };
  n.kugel(fern ? 7 : 9, fern ? 5 : 6, ([x, y, z]) => {
    const kinn = 1 - 0.3 * Math.max(0, -y) ** 1.5, nase = z > 0.85 && y < 0.2 && y > -0.35 && Math.abs(x) < 0.12 ? 0.02 : 0;
    return { p: [x * 0.079 * kinn, y * 0.118 - (y < 0 ? 0.006 : 0), z * 0.098 * (z > 0 ? 1 - 0.1 * Math.max(0, -y) : 1) + nase], f: fern ? { aZone: [y > 0.45 || (z < 0 && y > -0.6) ? Z.haar : Z.gesicht] } : { aZone: [Z.gesicht] } };
  });
  if (!fern) {
    n.jetzt = { aTeil: [GLIED.kopf, 0], aZone: [Z.haar] };
    // Haarschale: innerhalb des Ansatzes liegt sie knapp unter der Haut, außerhalb steht sie als Schopf über
    n.kugel(9, 4, ([x, y, z]) => {
      const yy = y * 0.86 + 0.14, an = yy > 0.44 - 0.14 * Math.abs(x) || (z < 0.18 && yy > 0.1) || z < -0.25, r = an ? 1.13 : 0.86, l = 1 / Math.hypot(x, yy, z);
      return { p: [x * l * 0.079 * r, Math.max(-0.075, yy * l * 0.118 * r), z * l * 0.098 * r - (an ? 0.004 : 0)] };
    });
    for (const e of [-1, 1]) { n.jetzt = { aTeil: [GLIED.kopf, 0], aZone: [Z.haut] }; n.kugel(3, 2, ([x, y, z]) => ({ p: [e * 0.079 + x * 0.009, y * 0.026 - 0.004, z * 0.017 - 0.006] })); }
    n.jetzt = { aTeil: [GLIED.kopf, 0], aZone: [Z.mähne] };
    n.kugel(5, 4, ([x, y, z]) => ({ p: [x * (0.088 - 0.012 * y), y * 0.18 - 0.13, z * 0.05 - 0.066] }));
  }
  for (const e of [-1, 1]) {
    n.jetzt = { aTeil: [GLIED.arm, e], aZone: [0] };
    n.rohr(nimm(ARM, [0, 2, 3, 5, 7, 9, 11], [0, 1, 3, 4, 6, 7, 8, 9, 11]), fern ? 4 : 5, 0, false);
    n.jetzt = { aTeil: [GLIED.bein, e], aZone: [0] };
    n.rohr(nimm(BEIN, [0, 1, 3, 5, 6, 8], [0, 1, 3, 4, 6, 8]), fern ? 5 : 6, 0, false, false);
    n.jetzt = { aTeil: [GLIED.fuss, e], aZone: [Z.schuh] };
    n.kugel(fern ? 4 : 6, 3, ([x, y, z]) => ({ p: [x * (0.036 + 0.01 * z), Math.max(-0.058, y * 0.052 * (1 - 0.35 * z) - 0.022), z * 0.128 + 0.055] }));
  }
  return n.fertig();
}

/** Gemeinsame Gelenkrechnung. pose() liefert Ort und Normale in Weltkoordinaten. */
export const POSE_GLSL = /* glsl */ `
uniform highp sampler2D tFest;
uniform highp sampler2D tWandel;
uniform float uT;
uniform float uTakt;
uniform float uSchlag;
attribute vec2 aTeil;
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
struct Pose { vec3 becken; float neig; float roll; float dreh; float kopfN; float kopfR; vec3 bU[2]; vec3 bF[2]; vec3 aU[2]; vec3 aF[2]; float zehen; float jubel; float schreck; float wild; };
void mArm( out vec3 U, out vec3 F, float sd, float b, float w, float je, float se, float ph ) {
  bool re = sd < 0.0;
  float h = mF3.x, z1 = sin( uT * 1.3 + ph * 7.0 ), z2 = sin( uT * 2.1 + ph * 11.0 );
  U = vec3( 0.14, -1.0, 0.03 + 0.03 * z1 ); F = vec3( 0.03, -1.0, 0.22 );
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
  float ph = mF1.x, w = mW0.w, sitz = mW1.w, a = mW1.x, kr = mW1.y, rn = mW1.z, b = uTakt + ( ph - 0.5 ) * 0.14, f = fract( b ), t = uT;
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
  float tief = -1e3;
  for ( int i = 0; i < 2; i ++ ) {
    float sd = i == 0 ? -1.0 : 1.0, bein = 1.0;
    // Tanzschritt: abwechselnd ein Fuß in die Luft
    float heb = dw * ( 1.0 - max( je, se ) ) * max( 0.0, sin( b * 3.14159 ) * sd ) * ( 0.25 + 0.6 * smoothstep( 0.55, 1.0, w ) ) * ( mF3.y == 1.0 ? 0.35 : 1.0 );
    float hu = knie + heb, un = knie + heb * 0.9;
    float lp = t * 10.5 + ph * 6.0 + ( i == 0 ? 0.0 : 3.14159 );
    float lh = 0.78 * sin( lp ) + 0.2, lu = 0.35 + 0.95 * max( 0.0, cos( lp ) );
    hu = mix( hu, lh, rn ); un = mix( un, lu - lh, rn );
    float breit = 0.09 + 0.05 * dw + 0.16 * clamp( sprung * 3.0, 0.0, 1.0 ) * step( 0.5, ph );
    vec3 U = normalize( vec3( breit, -cos( hu ), sin( hu ) ) ), F = normalize( vec3( breit * 0.6 - 0.09 * rn, -cos( un ), -sin( un ) ) );
    U = normalize( mix( U, vec3( 0.78, 0.02, 0.62 ), sitz ) ); F = normalize( mix( F, vec3( -0.92, -0.16, 0.3 + 0.12 * sd ), sitz ) );
    U.x *= sd; F.x *= sd;
    q.bU[i] = U; q.bF[i] = F;
    tief = max( tief, -( U.y * 0.44 + F.y * 0.42 ) );
    vec3 aU, aF;
    mArm( aU, aF, sd, b, w, je, se, ph );
    q.aU[i] = aU; q.aF[i] = aF;
  }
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
void mStelle( Pose q, inout vec3 p, inout vec3 n ) {
  float sd = aTeil.y;
  int i = sd < 0.0 ? 0 : 1;
  vec3 schulter = vec3( sd * 0.158, 0.424 + 0.03 * max( q.jubel, q.schreck ), 0.0 ), hN = vec3( 0.0, 1.0, 0.0 );
  if ( aTeil.x == 0.0 ) { p.x *= 1.0; mRumpf( q, smoothstep( 0.02, 0.3, p.y ), p, n ); }
  else if ( aTeil.x == 1.0 || aTeil.x == 10.0 ) mKopf( q, p, n );
  else if ( aTeil.x == 2.0 ) { mGlied( schulter, q.aU[i], q.aF[i], 0.28, p, n ); mRumpf( q, 1.0, p, n ); }
  else if ( aTeil.x == 3.0 ) mGlied( vec3( sd * 0.083, 0.0, 0.0 ), q.bU[i], q.bF[i], 0.44, p, n );
  else if ( aTeil.x == 4.0 || aTeil.x == 13.0 ) {
    float g = q.zehen + mW1.z * max( 0.0, atan( -q.bF[i].z, -q.bF[i].y ) );
    p = mY( mX( p, g ), sd * ( 0.22 + 0.5 * mW1.w ) ) + vec3( sd * 0.083, 0.0, 0.0 ) + q.bU[i] * 0.44 + q.bF[i] * 0.42;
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

export interface MenschUniforms { tFest: { value: Texture | null }; tWandel: { value: Texture | null }; uT: { value: number }; uTakt: { value: number }; uSchlag: { value: number }; tSchrift: { value: Texture | null } }

export const textur = (daten: Float32Array, breite: number, n: number): DataTexture => {
  const t = new DataTexture(daten, breite, n, RGBAFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};

/** Gesicht und Stoffmuster je Pixel; Farben kommen aus der Textur der Person. */
const HAUT_FS = /* glsl */ `
{
  vec3 q = vRuh;
  float art = floor( vArt.x + 0.5 );
  if ( art == 9.0 && vRuh.z > 0.02 ) {
    float px = max( fwidth( q.x ), fwidth( q.y ) ) + 1e-5, nah = 1.0 - smoothstep( 0.004, 0.012, px ), weiss = 1.0 - smoothstep( 0.0016, 0.0038, px );
    float ax = abs( q.x ), lid = vArt.y;
    vec2 e = vec2( ( ax - 0.033 ) / 0.0165, ( q.y - 0.006 ) / ( 0.0078 * lid + 0.0008 ) );
    float auge = 1.0 - smoothstep( 1.0 - px * 70.0, 1.0 + px * 70.0, length( e ) );
    float iris = 1.0 - smoothstep( 0.0076 - px, 0.0076 + px, length( vec2( ax - 0.033, q.y - 0.006 ) ) );
    float braue = ( 1.0 - smoothstep( 0.0032, 0.0032 + px * 1.5 + 0.0015, abs( q.y - 0.031 - 0.008 * vArt.z * ( 1.0 - vArt.w ) - vArt.w * ( ( ax - 0.034 ) * 0.5 - 0.004 ) + ( ax - 0.033 ) * ( ax - 0.033 ) * 9.0 ) ) ) * ( 1.0 - smoothstep( 0.019, 0.023, abs( ax - 0.034 ) ) );
    float auf = 0.0022 + 0.019 * vArt.z, mb = 0.024 - 0.006 * vArt.z;
    float my = q.y + 0.054 - ( 1.0 - vArt.z ) * ax * ax * 9.0;
    float mund = 1.0 - smoothstep( 1.0 - px * 60.0, 1.0 + px * 60.0, length( vec2( ax / mb, my / auf ) ) );
    float zahn = mund * smoothstep( auf * 0.25, auf * 0.45, my ) * step( 0.3, vArt.z );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.12, 0.78, 0.74 ), 0.35 * exp( -dot( vec2( ax - 0.045, q.y + 0.026 ), vec2( ax - 0.045, q.y + 0.026 ) ) * 2600.0 ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.12, 0.74, 0.7 ), vArt.w * 0.7 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vHaar * 0.7, braue * 0.85 * nah );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.52, 0.48 ), auge * weiss );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.028, 0.018, 0.012 ), mix( lid, auge, weiss ) * iris * nah );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * vec3( 0.62, 0.3, 0.28 ), vec3( 0.09, 0.012, 0.014 ), smoothstep( 0.1, 0.5, vArt.z ) ), mund * max( nah, 0.35 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8 ), zahn * nah );
  } else if ( vMuster.w > 0.5 && ( art == 1.0 || art == 8.0 ) ) {
    float m = 0.0;
    float w = vMuster.w, px = fwidth( q.y ) + 1e-5;
    if ( w < 1.5 ) m = smoothstep( -0.25, 0.25, sin( q.y * 88.0 ) );
    else if ( w < 2.5 ) { vec2 g = vec2( atan( q.x, q.z ) * 2.6, q.y * 16.0 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); g = fract( g ) - 0.5; m = 1.0 - smoothstep( 0.22, 0.32, length( g ) ); }
    else if ( w < 3.5 ) { vec2 g = vec2( atan( q.x, q.z ) * 1.9, q.y * 9.0 ); m = smoothstep( 0.35, 0.6, sin( g.x * 6.3 + 2.0 * sin( g.y * 5.0 ) ) * sin( g.y * 6.3 + 1.7 * sin( g.x * 4.0 ) ) ); }
    else m = smoothstep( 0.13, 0.14, q.y ) * ( 1.0 - smoothstep( 0.27, 0.28, q.y ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vMuster.rgb, m * ( 1.0 - smoothstep( 0.02, 0.05, px ) * 0.5 ) );
  }
}`;

/** Material für Körper (dinge = false) und Mitgebrachtes (dinge = true). */
export function menschMaterial(u: MenschUniforms, dinge: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ name: dinge ? 'menge:dinge' : 'menge:mensch', color: new Color('#ffffff'), roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE_GLSL}
${dinge ? 'attribute vec4 aFarbe;\nattribute vec3 aMehr;\nvarying vec4 vDing;\nvarying vec2 vSchrift;' : 'attribute float aZone;\nvarying vec3 vFarbe;\nvarying vec3 vHaar;\nvarying vec3 vRuh;\nvarying vec4 vArt;\nvarying vec4 vMuster;\nvarying float vGlut;'}`)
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
mStelle( mQ, mP, objectNormal );
vDing = aFarbe; vSchrift = aMehr.xy;
` : /* glsl */ `
vRuh = position;
float mZo = aZone;
if ( mZo == 7.0 && ! mHat( 8.0 ) ) mP = vec3( 0.0 );
if ( mZo == 8.0 && ! mHat( 16.0 ) ) mP = vec3( 0.0, 0.1, 0.0 );
if ( mZo == 6.0 && mHat( 64.0 ) && mP.y > 0.02 ) mP *= 0.94;
if ( mZo == 8.0 ) { float g = clamp( ( 0.06 - mP.y ) * 2.0, 0.0, 1.0 ); mP.xz *= 1.0 + g * vec2( 0.22, 0.6 ) * mQ.wild; mP.x += g * 0.06 * sin( uTakt * 3.14159 - 0.6 ) * mQ.wild; }
if ( mZo == 7.0 ) mP.x += 0.05 * clamp( -mP.y * 5.0, 0.0, 1.0 ) * sin( uTakt * 3.14159 - 0.9 ) * mQ.wild;
if ( mZo == 4.0 && ! mHat( 2.0 ) ) mP.xz *= 1.32;
if ( mZo == 2.0 && mHat( 1.0 ) ) mP.xz *= 1.22;
mStelle( mQ, mP, objectNormal );
vec3 mHemd = mFarbe( mF2.x ), mHose = mFarbe( mF2.y ), mHaut = mFarbe( mF2.z );
vHaar = mFarbe( mF2.w );
bool mOhne = mHat( 32.0 );
vFarbe = mHaut;
if ( mZo == 1.0 ) vFarbe = mOhne ? mHaut : mHemd;
else if ( mZo == 2.0 && mHat( 1.0 ) ) vFarbe = mHemd;
else if ( mZo == 3.0 ) vFarbe = mHose;
else if ( mZo == 4.0 && ! mHat( 2.0 ) ) vFarbe = mHose;
else if ( mZo == 5.0 && ! mHat( 4.0 ) ) vFarbe = mFarbe( mF3.w );
else if ( mZo == 6.0 || mZo == 7.0 ) vFarbe = vHaar;
else if ( mZo == 8.0 ) vFarbe = mHose;
// Verdeckung an Schritt, Achseln und Hals, die das gebackene Licht nicht kennt
float mAo = 1.0;
if ( aTeil.x == 3.0 ) mAo = mix( 0.62, 1.0, smoothstep( 0.0, 0.3, -position.y ) );
if ( aTeil.x == 2.0 ) mAo = mix( 0.8, 1.0, smoothstep( 0.0, 0.2, -position.y ) );
if ( aTeil.x == 0.0 && position.y > 0.5 ) mAo = 0.72;
if ( aTeil.x == 1.0 ) mAo = mix( 0.78, 1.0, smoothstep( -0.12, -0.04, position.y ) );
vFarbe *= mAo;
float mLid = fract( uT * 0.23 + mF1.x * 13.0 ) < 0.025 ? 0.0 : 1.0;
vArt = vec4( mZo, mLid * ( 1.0 + 0.25 * mQ.schreck ), clamp( max( max( mQ.jubel, 0.7 * mQ.schreck ), smoothstep( 0.35, 0.9, mQ.wild ) * ( 0.5 + 0.5 * uSchlag ) ) + ( mF3.x == 4.0 ? 0.25 * max( 0.0, sin( uT * 7.0 + mF1.x * 9.0 ) ) : 0.0 ) + ( mW3.z > 0.0 ? 0.3 + 0.5 * max( 0.0, sin( uT * 21.0 ) ) : 0.0 ), 0.0, 1.0 ), clamp( mW3.z, 0.0, 1.0 ) );
vMuster = vec4( mix( vec3( 0.75, 0.72, 0.66 ), mHose, step( 0.5, fract( mF1.x * 3.7 ) ) ), mOhne ? 0.0 : mF3.z );
vGlut = mHat( 128.0 ) ? 1.0 : 0.0;
`}
mP = mWelt( mP );
if ( mW3.w > 0.5 ) mP = mFest( 0 ).xyz;
objectNormal = mY( objectNormal, mW0.x + mW3.x );
${dinge ? 'mP.y += mFlug;' : ''}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${dinge ? 'uniform sampler2D tSchrift;\nvarying vec4 vDing;\nvarying vec2 vSchrift;' : 'varying vec3 vFarbe;\nvarying vec3 vHaar;\nvarying vec3 vRuh;\nvarying vec4 vArt;\nvarying vec4 vMuster;\nvarying float vGlut;'}`)
      .replace('#include <color_fragment>', dinge ? 'diffuseColor.rgb = vDing.rgb;\nif ( vSchrift.x >= 0.0 ) diffuseColor.rgb = texture2D( tSchrift, vSchrift ).rgb;' : `diffuseColor.rgb = vFarbe;${HAUT_FS}`)
      .replace('#include <emissivemap_fragment>', dinge ? 'totalEmissiveRadiance += vDing.rgb * vDing.a;' : /* glsl */ `
if ( vGlut > 0.5 ) {
  // Leuchtfarbe: Ringe um Arme, Waden und Bauch, Tupfen im Gesicht
  float z = floor( vArt.x + 0.5 ), g = 0.0, y = vRuh.y;
  if ( z == 2.0 || z == 4.0 ) g = smoothstep( 0.55, 0.8, sin( y * 95.0 + 1.5 * sin( atan( vRuh.x, vRuh.z ) * 2.0 ) ) );
  else if ( z == 1.0 ) g = smoothstep( 0.6, 0.85, sin( y * 60.0 + 3.0 * sin( atan( vRuh.x, vRuh.z ) * 3.0 ) ) ) * 0.8;
  else if ( z == 9.0 && vRuh.z > 0.03 ) g = ( 1.0 - smoothstep( 0.0035, 0.0065, abs( vRuh.y + 0.034 - 0.006 * floor( ( abs( vRuh.x ) - 0.03 ) * 90.0 ) ) ) ) * step( 0.03, abs( vRuh.x ) ) * step( abs( vRuh.x ), 0.062 );
  vec3 c = 0.5 + 0.5 * cos( 6.28318 * ( vMuster.r * 3.7 + vHaar.g * 9.0 + y * 0.9 + vec3( 0.0, 0.33, 0.67 ) ) );
  totalEmissiveRadiance += g * ( c * 1.5 + 0.12 );
}`);
  };
  m.customProgramCacheKey = () => `menge-${dinge ? 'dinge' : 'mensch'}`;
  return m;
}
