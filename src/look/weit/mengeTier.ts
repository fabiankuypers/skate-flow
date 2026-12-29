/**
 * src/look/weit/mengeTier.ts: Tiere und Fluggeräte mit Gelenken, je Art ein InstancedMesh. Flügel schlagen, Schwänze pendeln; alles rechnet der
 * Vertex-Shader aus der Gangphase, die der Aufrufer fortschreibt. Hund und Affe setzen ihre Füße wirklich auf: Im Stand bleibt der Fuß am Boden,
 * das Bein folgt mit zwei Knochen (VS_VIER). Dafür muss der Weg je Zyklus zur Schrittlänge passen, siehe gangart() in mengeRudel.ts.
 * Blick nach +z, Nullpunkt am Boden (Flieger: Körpermitte).
 */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial } from 'three';
import { Netz, lin, type V3 } from './mengeNetz';
import { RUMMEL } from './rummel';

export type Art = 'hund' | 'huhn' | 'affe' | 'fisch' | 'drohne' | 'moewe' | 'manta' | 'flieger';
/** Teile: 0 Körper, 1 Kopf, 2 Bein (Phase, Kniehöhe), 3 Schwanz, 4 Flügel (Phase = Seite), 5 Rotor, 6 Zunge, 7 Arm (wie Bein, hangelt über dem Kopf) */
const T = { koerper: 0, kopf: 1, bein: 2, schwanz: 3, fluegel: 4, rotor: 5, zunge: 6, arm: 7 } as const;
const PI = Math.PI;

function bau(art: Art): Netz {
  const n = new Netz();
  const teil = (t: number, g: V3 = [0, 0, 0], phase = 0, knie = 0): void => { n.jetzt = { ...n.jetzt, aTeil: [t, phase, knie], aGelenk: g }; };
  const f = (hex: string, eigen = 0, glut = 0): void => { n.jetzt = { ...n.jetzt, aFarbe: [...lin(hex), glut], aEigen: [eigen] }; };
  const ball = (x: number, y: number, z: number, a: number, b = a, c = a, s = 8, r = 5): void => n.kugel(s, r, ([u, v, w]) => ({ p: [x + u * a, y + v * b, z + w * c] }));
  teil(T.koerper); f('#ffffff', 1);
  if (art === 'hund') {
    n.schlauch([[0, 0.44, -0.33], [0, 0.46, -0.28], [0, 0.455, -0.14], [0, 0.435, 0.03], [0, 0.44, 0.2], [0, 0.49, 0.3], [0, 0.56, 0.37], [0, 0.63, 0.42]], [0.03, 0.085, 0.1, 0.112, 0.125, 0.105, 0.078, 0.062], 9);
    f('#efe6d6'); ball(0, 0.4, 0.24, 0.085, 0.1, 0.1, 7, 4);
    const K: V3 = [0, 0.62, 0.42];
    teil(T.kopf, K); f('#ffffff', 1); ball(0, 0.675, 0.475, 0.08, 0.08, 0.095, 9, 6);
    n.schlauch([[0, 0.665, 0.53], [0, 0.652, 0.585], [0, 0.648, 0.635], [0, 0.648, 0.652]], [0.052, 0.042, 0.034, 0.018], 7);
    f('#1c1614'); ball(0, 0.667, 0.655, 0.018, 0.015, 0.014, 6, 4);
    for (const e of [-1, 1]) { ball(e * 0.047, 0.7, 0.545, 0.013, 0.014, 0.01, 6, 4); }
    f('#ffffff', 1); for (const e of [-1, 1]) n.schlauch([[e * 0.055, 0.73, 0.455], [e * 0.085, 0.79, 0.44], [e * 0.1, 0.8, 0.475], [e * 0.105, 0.765, 0.5]], [0.032, 0.028, 0.019, 0.006], 5);
    f('#e0546a'); teil(T.zunge, K); n.schlauch([[0, 0.63, 0.585], [0.01, 0.618, 0.632], [0.024, 0.59, 0.648], [0.03, 0.555, 0.645]], [0.013, 0.018, 0.018, 0.01], 5);
    for (const [e, z, p] of [[-1, 0.23, 0], [1, 0.23, 0.55], [-1, -0.24, PI + 0.3], [1, -0.24, PI + 0.85]] as const) {
      const g: V3 = [e * 0.072, 0.43, z]; teil(T.bein, g, p, 0.24); f('#ffffff', 1);
      n.schlauch([[e * 0.06, 0.47, z], [e * 0.076, 0.36, z + (z < 0 ? 0.02 : 0)], [e * 0.076, 0.24, z + (z < 0 ? -0.03 : 0.01)], [e * 0.076, 0.1, z], [e * 0.076, 0.045, z]], [0.06, z < 0 ? 0.058 : 0.045, 0.03, 0.022, 0.024], 6);
      f('#efe6d6'); ball(e * 0.076, 0.026, z + 0.022, 0.03, 0.026, 0.045, 6, 4);
    }
    teil(T.schwanz, [0, 0.48, -0.31]); f('#ffffff', 1); n.schlauch([[0, 0.47, -0.3], [0, 0.54, -0.38], [0, 0.64, -0.41], [0, 0.72, -0.37], [0, 0.75, -0.31]], [0.035, 0.036, 0.034, 0.026, 0.008], 6);
  } else if (art === 'affe') {
    n.schlauch([[0, 0.36, -0.22], [0, 0.4, -0.18], [0, 0.42, -0.05], [0, 0.44, 0.08], [0, 0.49, 0.17], [0, 0.55, 0.22]], [0.04, 0.095, 0.1, 0.112, 0.095, 0.05], 9);
    f('#d9c8ae'); ball(0, 0.4, 0.1, 0.075, 0.08, 0.09, 7, 4);
    const K: V3 = [0, 0.54, 0.2];
    teil(T.kopf, K); f('#ffffff', 1); ball(0, 0.62, 0.23, 0.092, 0.092, 0.09, 10, 7); n.schlauch([[0, 0.7, 0.21], [0, 0.728, 0.192], [0, 0.742, 0.17]], [0.05, 0.03, 0.006], 6);
    f('#e8c9ad'); ball(0, 0.605, 0.278, 0.066, 0.062, 0.05, 9, 6); ball(0, 0.578, 0.315, 0.036, 0.028, 0.03, 7, 5);
    f('#17100c'); for (const e of [-1, 1]) ball(e * 0.026, 0.625, 0.322, 0.0105, 0.012, 0.008, 6, 4); ball(0, 0.566, 0.341, 0.017, 0.006, 0.006, 6, 3);
    f('#d9ab8c'); for (const e of [-1, 1]) ball(e * 0.096, 0.62, 0.225, 0.016, 0.034, 0.026, 6, 4);
    for (const [e, z, p, t] of [[-1, 0.15, 0, T.arm], [1, 0.15, 0.5, T.arm], [-1, -0.16, PI, T.bein], [1, -0.16, PI + 0.5, T.bein]] as const) {
      // Gestreckt gebaut und länger als der Stand hoch ist: im Bild sind Ellbogen und Knie immer etwas gebeugt
      const g: V3 = [e * 0.085, 0.43, z], h = z < 0; teil(t, g, p, 0.2); f('#ffffff', 1);
      n.schlauch([[e * 0.064, h ? 0.455 : 0.475, z], [e * 0.084, 0.38, z], [e * 0.09, 0.28, z], [e * 0.092, 0.2, z], [e * 0.091, 0.12, z], [e * 0.09, -0.02, z]], h ? [0.058, 0.07, 0.052, 0.036, 0.031, 0.022] : [0.05, 0.05, 0.038, 0.033, 0.03, 0.021], 7);
      f('#5a4334'); ball(e * 0.09, -0.033, z + (h ? 0.04 : 0.028), 0.026, 0.019, h ? 0.062 : 0.046, 6, 4);
    }
    teil(T.schwanz, [0, 0.38, -0.21]); f('#ffffff', 1); n.schlauch([[0, 0.38, -0.2], [0, 0.415, -0.265], [0, 0.465, -0.325], [0, 0.535, -0.377], [0, 0.62, -0.41], [0, 0.71, -0.425], [0, 0.795, -0.415], [0, 0.865, -0.38], [0, 0.9, -0.325], [0, 0.89, -0.265]], [0.027, 0.024, 0.022, 0.021, 0.02, 0.019, 0.018, 0.017, 0.014, 0.005], 6);
  } else if (art === 'huhn') {
    n.schlauch([[0, 0.3, -0.16], [0, 0.25, -0.1], [0, 0.22, 0], [0, 0.25, 0.09], [0, 0.34, 0.13], [0, 0.41, 0.14]], [0.03, 0.085, 0.108, 0.088, 0.048, 0.036], 9);
    teil(T.schwanz, [0, 0.27, -0.13]); for (const x of [-0.035, 0, 0.035]) n.schlauch([[x * 0.5, 0.27, -0.12], [x, 0.38, -0.2], [x * 1.4, 0.42, -0.27], [x * 1.5, 0.37, -0.31]], [0.03, 0.028, 0.018, 0.004], 5);
    const K: V3 = [0, 0.38, 0.13];
    teil(T.kopf, K); f('#ffffff', 1); ball(0, 0.44, 0.15, 0.042, 0.045, 0.046, 8, 5);
    f('#d8202a'); for (const z of [0.125, 0.15, 0.175]) ball(0, 0.49, z, 0.008, 0.02, 0.014, 5, 3); ball(0, 0.4, 0.185, 0.009, 0.022, 0.012, 5, 3);
    f('#f0a52a'); n.schlauch([[0, 0.442, 0.185], [0, 0.432, 0.225]], [0.014, 0.002], 5);
    f('#14100e'); for (const e of [-1, 1]) ball(e * 0.036, 0.45, 0.168, 0.007, 0.008, 0.007, 5, 3);
    for (const e of [-1, 1]) { teil(T.fluegel, [e * 0.075, 0.28, 0.02], e, 0.5); f('#ffffff', 1); ball(e * 0.12, 0.27, -0.02, 0.055, 0.03, 0.1, 7, 4); }
    for (const e of [-1, 1]) { teil(T.bein, [e * 0.045, 0.17, 0], e > 0 ? 0 : PI, 0.1); f('#f0a52a'); n.schlauch([[e * 0.045, 0.19, 0], [e * 0.045, 0.1, -0.01], [e * 0.045, 0.012, 0]], [0.026, 0.011, 0.01], 5); for (const x of [-0.03, 0, 0.03]) n.schlauch([[e * 0.045, 0.012, 0], [e * 0.045 + x, 0.008, 0.055]], [0.009, 0.004], 4); }
  } else if (art === 'fisch') {
    // Laternenfisch aus Papier: leuchtender Bauch mit Rippen, Flossen aus Seide
    for (let i = 0; i < 1; i++) { f('#ffffff', 1, 1); n.schlauch([[0, 0, 0.34], [0, 0, 0.3], [0, 0.005, 0.2], [0, 0.01, 0.06], [0, 0.005, -0.08], [0, 0, -0.2], [0, 0, -0.27]], [0.02, 0.07, 0.125, 0.15, 0.125, 0.065, 0.03], 9); }
    f('#fff2d0', 0, 0.9); for (const e of [-1, 1]) ball(e * 0.1, 0.045, 0.22, 0.034, 0.036, 0.022, 7, 4);
    f('#1a1014'); for (const e of [-1, 1]) ball(e * 0.122, 0.047, 0.228, 0.016, 0.018, 0.012, 6, 3);
    f('#7a3a18'); for (const z of [0.2, 0.06, -0.08]) { const r = z === 0.06 ? 0.153 : 0.128; n.schlauch(Array.from({ length: 11 }, (_, i): V3 => [Math.sin((i / 10) * 2 * PI) * r, 0.007 + Math.cos((i / 10) * 2 * PI) * r, z]), 0.0045, 3); }
    teil(T.schwanz, [0, 0, -0.24]); f('#ffffff', 1, 0.75); n.flaeche([[0, 0, -0.24], [0, 0.16, -0.46], [0, 0.05, -0.42], [0, -0.05, -0.42], [0, -0.16, -0.46]]);
    teil(T.koerper); n.flaeche([[0, 0.14, 0.12], [0, 0.26, -0.02], [0, 0.2, -0.12], [0, 0.11, -0.1]]);
    for (const e of [-1, 1]) { teil(T.fluegel, [e * 0.12, -0.02, 0.08], e, 0.4); n.flaeche([[e * 0.12, -0.02, 0.12], [e * 0.3, -0.05, 0.02], [e * 0.26, -0.05, -0.08], [e * 0.12, -0.02, 0]]); }
  } else if (art === 'drohne') {
    f('#23262b'); ball(0, 0, 0, 0.13, 0.055, 0.17, 10, 5); f('#3a3e45'); ball(0, 0.03, -0.02, 0.085, 0.045, 0.11, 8, 4);
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
      teil(T.koerper); f('#2f3238'); n.schlauch([[x * 0.06, 0.01, z * 0.08], [x * 0.24, 0.03, z * 0.24]], [0.022, 0.015], 6); n.schlauch([[x * 0.24, 0.0, z * 0.24], [x * 0.24, 0.07, z * 0.24]], 0.028, 7);
      f(z > 0 ? '#ff2a20' : '#ff5a30', 0, 2.4); ball(x * 0.24, -0.012, z * 0.24, 0.018, 0.014, 0.018, 6, 4);
      teil(T.rotor, [x * 0.24, 0.08, z * 0.24], x * z); f('#8d939b'); for (const s of [-1, 1]) n.flaeche([[x * 0.24, 0.08, z * 0.24 - 0.012], [x * 0.24 + s * 0.15, 0.086, z * 0.24 - 0.014], [x * 0.24 + s * 0.15, 0.08, z * 0.24 + 0.014], [x * 0.24, 0.08, z * 0.24 + 0.012]]);
    }
    teil(T.kopf, [0, -0.06, 0.1]); f('#17181b'); ball(0, -0.085, 0.12, 0.055, 0.052, 0.055, 8, 5); f('#3b4a66'); n.schlauch([[0, -0.085, 0.16], [0, -0.085, 0.2]], 0.032, 9); f('#ff1f16', 0, 3); ball(0.045, -0.05, 0.158, 0.013, 0.013, 0.013, 6, 4);
  } else if (art === 'moewe') {
    f('#f4f2ec'); n.schlauch([[0, 0.01, -0.3], [0, 0.0, -0.2], [0, -0.01, -0.04], [0, 0, 0.12], [0, 0.03, 0.21], [0, 0.045, 0.27], [0, 0.04, 0.31]], [0.02, 0.055, 0.085, 0.078, 0.05, 0.052, 0.024], 9);
    f('#f0a52a'); n.schlauch([[0, 0.038, 0.3], [0, 0.03, 0.37], [0, 0.016, 0.385]], [0.016, 0.01, 0.003], 5); f('#15110e'); for (const e of [-1, 1]) ball(e * 0.042, 0.058, 0.275, 0.009, 0.01, 0.009, 5, 3);
    f('#e9e7e0'); n.flaeche([[0, 0.015, -0.24], [-0.09, 0.015, -0.42], [0, 0.015, -0.44], [0.09, 0.015, -0.42]]);
    for (const e of [-1, 1]) {
      teil(T.fluegel, [e * 0.06, 0.03, 0.05], e, 1);
      const S: readonly (readonly [number, number, number])[] = [[0.05, 0.14, -0.1], [0.28, 0.17, -0.08], [0.5, 0.14, -0.06], [0.72, 0.05, -0.08], [0.9, -0.06, -0.12]];
      for (let i = 0; i + 1 < S.length; i++) { const [a, v, h] = S[i]!, [b, v2, h2] = S[i + 1]!; f(i === 3 ? '#26282b' : '#aeb6bd'); const p: V3[] = [[e * a, 0.035, v], [e * b, 0.035, v2], [e * b, 0.035, h2], [e * a, 0.035, h]]; n.flaeche(e > 0 ? p : [...p].reverse(), false); f(i === 3 ? '#4a4c50' : '#f4f2ec'); const q = p.map((o): V3 => [o[0], o[1] - 0.014, o[2]]); n.flaeche(e > 0 ? [...q].reverse() : q, false); }
    }
  } else if (art === 'flieger') {
    // Papierflieger: zwei Flügel und der gefaltete Kiel
    for (const e of [-1, 1]) {
      teil(T.fluegel, [e * 0.04, 0.02, 0], e, 0.32); f('#ffffff', 1); const p: V3[] = [[0, 0.02, 0.62], [e * 0.46, 0.07, -0.42], [e * 0.05, 0.03, -0.42]]; n.flaeche(e > 0 ? p : [...p].reverse());
      teil(T.koerper); f('#e9e4f6', 1); n.flaeche([[0, 0.02, 0.62], [e * 0.05, 0.03, -0.42], [0, -0.16, -0.42]]);
    }
  } else {
    // Kleiner Manta: Körper und Schwingen aus einem Guss
    for (const e of [-1, 1]) {
      const R = 8, S = 5; teil(T.fluegel, [0, 0, 0], e, 1.4);
      for (const u of [1, -1]) {
        n.anfang(); f(u > 0 ? '#2c4a5e' : '#e6eef0', u > 0 ? 1 : 0);
        const g = Array.from({ length: R + 1 }, (_, i) => Array.from({ length: S + 1 }, (__, k) => { const a = i / R, l = 0.42 - 0.3 * a - 0.12 * a * a, z0 = 0.34 - 0.5 * a * a, z = z0 - (k / S) * (l + 0.36 * (1 - a)), d = 0.085 * (1 - a) ** 1.3 * Math.sin((k / S) * PI) ** 0.7; return n.ecke(e * a * 0.82, u * d, z); }));
        for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = g[i]![k]!, b = g[i + 1]![k]!, c = g[i + 1]![k + 1]!, d = g[i]![k + 1]!; if (e * u > 0) n.idx.push(a, b, c, a, c, d); else n.idx.push(a, c, b, a, d, c); }
        n.ende();
      }
      teil(T.koerper); f('#2c4a5e', 1); n.schlauch([[e * 0.09, 0, 0.3], [e * 0.13, -0.01, 0.42], [e * 0.1, -0.03, 0.5]], [0.032, 0.026, 0.008], 5); f('#0f1417'); ball(e * 0.145, 0.015, 0.31, 0.014, 0.014, 0.014, 5, 3);
    }
    teil(T.schwanz, [0, 0, -0.4]); f('#22394a'); n.schlauch([[0, 0, -0.36], [0, 0.01, -0.6], [0, 0.02, -0.95]], [0.03, 0.012, 0.003], 5);
  }
  return n;
}

const VS = /* glsl */ `
attribute vec3 aTeil;
attribute vec3 aGelenk;
attribute vec4 aFarbe;
attribute float aEigen;
attribute vec4 iOrt;
attribute vec4 iDreh;
attribute vec4 iGang;
attribute vec3 iFarbe;
uniform float uT;
varying vec4 vTier;
vec3 tX( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( v.x, c * v.y - s * v.z, s * v.y + c * v.z ); }
vec3 tY( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( c * v.x + s * v.z, v.y, c * v.z - s * v.x ); }
vec3 tZ( vec3 v, float a ) { float c = cos( a ), s = sin( a ); return vec3( c * v.x - s * v.y, s * v.x + c * v.y, v.z ); }
`;
const VS_ENDE = /* glsl */ `  vec3 m = vec3( 0.0, MITTE, 0.0 );
  mP = m + tX( tZ( mP - m, iDreh.z ), iDreh.y ); objectNormal = tX( tZ( objectNormal, iDreh.z ), iDreh.y );
  mP = iOrt.xyz + tY( mP * iOrt.w, iDreh.x ); objectNormal = tY( objectNormal, iDreh.x );
  vTier = vec4( aFarbe.rgb * mix( vec3( 1.0 ), iFarbe, aEigen ), aFarbe.a );
}`;
/** iOrt x y z Größe, iDreh Gieren Nicken Rollen Kopf, iGang Phase Ausschlag Hangeln Strecken, iFarbe Fell */
const VS_POSE = /* glsl */ `
vec3 mP = position, objectNormal = normal;
{
  float ph = iGang.x, amp = iGang.y, streck = iGang.w, t = aTeil.x;
  vec3 g = aGelenk;
  if ( t == 2.0 ) {
    // Hüfte und Knie: beim Vorschwingen beugt das Bein
    float s = sin( ph + aTeil.y ), c = cos( ph + aTeil.y ), a = -s * amp * 0.95 + streck * 1.15, k = amp * max( 0.0, c ) * 1.25;
    float u = smoothstep( aTeil.z + 0.03, aTeil.z - 0.03, position.y );
    vec3 kn = vec3( g.x, aTeil.z, g.z );
    mP = kn + tX( mP - kn, -0.6 * k * u ); objectNormal = tX( objectNormal, -0.6 * k * u );
    mP = g + tX( mP - g, a ); objectNormal = tX( objectNormal, a );
  } else if ( t == 3.0 ) {
    float w = clamp( length( position - g ) * 2.6, 0.0, 1.0 ), a = ( 0.55 * sin( uT * 9.0 + ph * 0.5 + iOrt.x ) * ( 0.5 + amp ) ) * w;
    mP = g + tX( tY( mP - g, a ), 0.35 * amp * w * sin( ph + 1.0 ) ); objectNormal = tY( objectNormal, a );
  } else if ( t == 4.0 ) {
    float l = abs( position.x - g.x ), a = aTeil.y * amp * aTeil.z * ( 0.75 * sin( ph ) + 0.1 ) , b = aTeil.y * amp * aTeil.z * 0.7 * sin( ph - 1.1 ) * smoothstep( 0.25, 0.75, l );
    mP = g + tZ( mP - g, a + b * 0.6 ); objectNormal = tZ( objectNormal, a + b );
  } else if ( t == 5.0 ) { mP = g + tY( mP - g, uT * 61.0 * aTeil.y ); }
  if ( t == 1.0 ) {
    float n = -iDreh.y * 0.6 + 0.12 * amp * sin( ph + 0.8 );
    mP = g + tY( tX( mP - g, n ), iDreh.w ); objectNormal = tY( tX( objectNormal, n ), iDreh.w );
  }
  #ifdef SCHWIMMER
    float sw = 0.09 * ( 0.4 + amp ) * sin( ph - position.z * 7.0 ) * ( 0.35 - position.z );
    mP.x += sw;
  #endif
${VS_ENDE}`;

/** Nur Vierbeiner: iSchritt Schrittlänge (Modellmaß) Lauf Sitzen Ducken, iArt Eigenzahl Geste Stärke Kopfnicken. iGang.z über 1 = klettert an der Liane. */
const VS_VIER_KOPF = /* glsl */ `
attribute vec4 iSchritt;
attribute vec4 iArt;
vec3 qHuefte;
float qNick, qBeuge, qGier, qRoll;
/** Punkt des Rumpfs aus der Ruhelage in die Haltung: Rücken krümmen, kippen, an die Hüfte setzen. */
vec3 rumpf( vec3 q ) {
  vec3 v = q - HUEFTE;
  float s = clamp( v.z / RUECKEN, -0.3, 1.06 );
  v.y += qBeuge * 0.3 * s * ( 1.0 - s );
  v.z *= 1.0 - 0.16 * qBeuge;
  return qHuefte + tY( tX( tZ( v, qRoll ), qNick ), qGier );
}
vec3 rumpfN( vec3 n, float z ) {
  float s = clamp( ( z - HUEFTE.z ) / RUECKEN, -0.3, 1.06 );
  return tY( tX( tZ( n, qRoll ), qNick - qBeuge * 0.3 * ( 1.0 - 2.0 * s ) / RUECKEN ), qGier );
}
`;
const VS_VIER = /* glsl */ `
vec3 mP = position, objectNormal = normal;
{
  float c = iGang.x / 6.2831853, hang = min( iGang.z, 1.0 ), liane = max( 0.0, iGang.z - 1.0 ), streck = iGang.w, t = aTeil.x;
  float lam = max( iSchritt.x, 1e-3 ), lauf = iSchritt.y, sitz = iSchritt.z, duck = iSchritt.w, eig = iArt.x, kraft = iArt.z;
  vec3 g = aGelenk;
  // Standanteil: im Gehen länger als der Schwung, im Lauf so kurz, wie das Bein reicht. Der Rest ist Flug.
  float geh = min( 1.0, lam / 0.35 ), beta = min( mix( 0.64, 0.36, lauf ), mix( 0.44, 0.56, lauf ) / lam ), sw = beta * lam;
  // Hüfte und Schulter sind tief, wenn ihre Beine tragen: Daraus folgen Federn und Nicken
  float mH = 0.5 * beta + 0.035, mV = 0.48 + 0.5 * beta, A = lauf * mix( 0.022, 0.06, smoothstep( 1.0, 4.0, lam ) );
  float sprung = lauf * 0.05 * smoothstep( 1.5, 5.0, lam ) * ( 1.0 - cos( 12.566371 * ( c - mH ) ) ) - TIEF * ( 0.6 + 0.4 * lauf ) - 0.12 * duck;
  float wipp = ( 1.0 - lauf ) * geh * 0.008;
  float hh = A * ( 1.0 - cos( 6.2831853 * ( c - mH ) ) ) + wipp * cos( 12.566371 * ( c - 0.3 ) ), hs = A * ( 1.0 - cos( 6.2831853 * ( c - mV ) ) ) + wipp * cos( 12.566371 * ( c - 0.42 ) );
  qNick = clamp( ( hh - hs ) / RUECKEN, -0.5, 0.5 );
  qBeuge = 0.1 + lauf * ( 0.15 + 0.65 * cos( 6.2831853 * ( c - 0.8 ) ) );
  qGier = 0.0; qRoll = ( 1.0 - lauf ) * geh * 0.05 * sin( 6.2831853 * ( c - 0.1 ) );
  qHuefte = HUEFTE + vec3( ( 1.0 - lauf ) * geh * 0.012 * sin( 6.2831853 * ( c - 0.1 ) ), hh + sprung, 0.08 * RUECKEN * qBeuge );
  qNick = mix( qNick, -0.1, streck ); qBeuge = mix( qBeuge, -0.4, streck ); qHuefte = mix( qHuefte, HUEFTE, streck );
  float atem = 0.006 * sin( uT * 1.9 + eig * 40.0 );
  #ifdef AFFE
  // Sitzen: Becken am Boden, Rücken rund, Knie vor dem Bauch
  qNick = mix( qNick, -1.0 - 0.1 * eig, sitz ); qBeuge = mix( qBeuge, 0.75 + 2.0 * atem, sitz ); qHuefte = mix( qHuefte, vec3( 0.0, 0.115 - 0.02 * duck, -0.08 ), sitz ); qRoll *= 1.0 - sitz;
  // Hangeln: je halber Zyklus trägt eine Hand, der Körper pendelt unter ihr durch, am Umkehrpunkt wird gewechselt
  float hk = fract( c ) * 2.0, hs1 = hk < 1.0 ? -1.0 : 1.0, hu = clamp( ( fract( hk ) - 0.08 ) / 0.84, 0.0, 1.0 ), th = -0.62 * cos( 3.1415927 * hu ), hz = 0.523 * ( 0.5 - hu ), nach = sin( 6.2831853 * ( fract( hk ) - 0.18 ) );
  if ( hang > 0.0 ) {
    float hn = -1.38 + 0.3 * nach, gi = -hs1 * 0.5 * cos( 3.1415927 * hu ), bh = -0.1;
    vec3 an = vec3( 0.0, SEIL - 0.45 * cos( th ), hz + 0.45 * sin( th ) );
    qNick = mix( qNick, hn, hang ); qBeuge = mix( qBeuge, bh, hang ); qGier = gi * hang; qRoll *= 1.0 - hang;
    qHuefte = mix( qHuefte, an - tY( tX( vec3( 0.0, 0.01, RUECKEN * ( 1.0 - 0.16 * bh ) ), hn ), gi ), hang );
  }
  if ( liane > 0.0 ) { qNick = mix( qNick, -1.32 + atem, liane ); qBeuge = mix( qBeuge, 0.35, liane ); qGier = mix( qGier, 0.12 * sin( 6.2831853 * c ), liane ); qHuefte = mix( qHuefte, vec3( 0.0, 0.44 + 0.012 * cos( 12.566371 * c ), -0.215 ), liane ); }
  #endif
  // So viel federt der Kopf weniger als die Schulter, der Hals gleicht es aus
  float kopfab = 0.3 * ( rumpf( vec3( 0.0, HUEFTE.y, HUEFTE.z + RUECKEN ) ).y - HUEFTE.y - sprung ) * lauf * ( 1.0 - streck ) * ( 1.0 - max( sitz, hang ) );
  if ( t == 2.0 || t == 7.0 ) {
    float seit = g.x < 0.0 ? -1.0 : 1.0, vorn = step( 0.0, g.z ), phi = 0.0, stand = 0.0, frei = 0.0;
    // Gehen im Kreuzgang (Hinterfuß, dann Hand der Gegenseite), Galopp: Hinterbeine fast zusammen, dann die Vorderbeine
    float p = fract( c - ( vorn > 0.5 ? ( seit < 0.0 ? mix( 0.62, 0.44, lauf ) : mix( 0.12, 0.52, lauf ) ) : ( seit < 0.0 ? 0.0 : mix( 0.5, 0.07, lauf ) ) ) );
    vec3 S = rumpf( g ), F = vec3( g.x, KNOECHEL, g.z + ( vorn > 0.5 ? 0.01 : 0.02 ) ), pol = vorn > 0.5 ? vec3( seit * 0.25, 0.0, POL ) : vec3( seit * 0.28, 0.0, -POL );
    if ( p < beta ) { float q = p / beta; F.z += sw * ( 0.5 - q ); phi = 0.5 * geh * smoothstep( 0.65, 1.0, q ); stand = sin( 3.1415927 * q ); F.y += 0.05 * phi; }
    else {
      float u = ( p - beta ) / ( 1.0 - beta ), u2 = u * u, u3 = u2 * u, he = sin( 3.1415927 * u );
      F.z += sw * ( 3.0 * u2 - 2.0 * u3 - 0.5 ) - min( lam * ( 1.0 - beta ), mix( 0.3, 0.6, lauf ) ) * ( 2.0 * u3 - 3.0 * u2 + u );
      F.y += geh * mix( 0.06, 0.1, lauf ) * he + max( 0.0, S.y - g.y ) * sqrt( he ) + 0.025 * geh * ( 1.0 - u );
      phi = geh * mix( 0.5, 1.15, smoothstep( 0.0, 0.25, u ) ) * ( 1.0 - smoothstep( 0.35, 0.95, u ) );
    }
    S.y += 0.014 * stand * ( 1.0 - lauf ); S.z += 0.1 * ( F.z - g.z );
    float L1 = g.y - aTeil.z, L2 = aTeil.z - ENDE;
    // Sprung: vorn lang nach vorn, hinten lang nach hinten
    F = mix( F, S + ( L1 + L2 ) * ( vorn > 0.5 ? vec3( 0.0, -0.32, 0.82 ) : vec3( 0.0, -0.38, -0.84 ) ), streck ); phi = mix( phi, 0.9, streck );
    #ifdef AFFE
    float links = eig < 0.5 ? -1.0 : 1.0;
    if ( sitz > 0.0 ) {
      vec3 Z, P;
      if ( vorn < 0.5 ) { Z = vec3( seit * 0.115, KNOECHEL, 0.12 + 0.03 * seit * ( eig - 0.5 ) ); P = vec3( seit * 0.45, 1.0, 0.5 ); }
      else {
        // Eine Hand liegt auf dem Knie, die andere stützt sich vorn auf
        P = vec3( seit * 0.9, -0.5, -0.6 );
        if ( seit == links ) {
          Z = vec3( seit * 0.12, 0.27 + atem, 0.13 );
          if ( iArt.y == 1.0 ) { float k = uT * 21.0 + eig * 50.0, b = smoothstep( -0.35, 0.1, sin( uT * 1.7 + eig * 30.0 ) ); Z = mix( Z, vec3( seit * 0.135, 0.25 + 0.02 * b * sin( k ), 0.0 + 0.02 * b * cos( k ) ), kraft ); P.z = -1.2; }
        } else {
          Z = vec3( seit * 0.05, 0.045, 0.19 );
          if ( iArt.y == 2.0 ) { float m = smoothstep( -0.2, 0.55, sin( uT * 2.1 + eig * 40.0 ) ); Z = mix( Z, mix( vec3( seit * 0.03, 0.2, 0.2 ), rumpf( vec3( 0.0, 0.54, 0.2 ) ) + vec3( 0.0, 0.015, 0.155 ), m ), kraft ); P = mix( P, vec3( seit * 0.4, -1.0, -0.1 ), kraft * m ); }
        }
        frei = sitz;
      }
      F = mix( F, Z, sitz ); pol = mix( pol, P, sitz ); phi *= 1.0 - sitz;
    }
    if ( hang > 0.0 ) {
      vec3 Z, P;
      if ( vorn > 0.5 ) {
        // Freie Hand: löst sich hinten, fällt an die Seite und greift vorn wieder zu
        if ( seit == hs1 ) Z = vec3( 0.0, SEIL, hz );
        else { float f = smoothstep( 0.0, 1.0, hu ), he = sin( 3.1415927 * hu ), ab = sin( 3.1415927 * pow( hu, 0.72 ) ); Z = vec3( seit * 0.18 * he, SEIL - 0.74 * ab, 0.523 * ( f - 0.5 ) + 0.06 * he ); }
        P = vec3( seit * 0.8, -0.2, 0.7 ); frei = hang;
      } else { float n2 = sin( 6.2831853 * ( fract( hk ) - 0.3 - 0.05 * seit ) ); Z = S + tX( vec3( seit * 0.02, -0.27 - 0.03 * seit * hs1, 0.15 ), 0.42 * n2 ); P = vec3( seit * 0.35, 0.35, 1.0 ); phi = mix( phi, 0.75, hang ); }
      F = mix( F, Z, hang ); pol = mix( pol, P, hang );
    }
    if ( liane > 0.0 ) {
      // Klettern: Hand und Gegenfuß greifen zusammen nach, der Rest hält das Seil fest
      float q = fract( c + ( vorn * seit > 0.0 || ( vorn < 0.5 && seit < 0.0 ) ? 0.5 : 0.0 ) ), v = q < 0.68 ? 0.5 - q / 0.68 : smoothstep( 0.68, 1.0, q ) - 0.5, los = q < 0.68 ? 0.0 : sin( 3.1415927 * ( q - 0.68 ) / 0.32 );
      vec3 Z = vec3( seit * ( 0.012 + 0.03 * los ), ( vorn > 0.5 ? 0.93 : 0.36 ) + 0.68 * lam * v, -0.012 - 0.06 * los );
      if ( vorn > 0.5 && seit == links && iArt.y == 4.0 ) Z = mix( Z, S + vec3( seit * 0.13, -0.36, 0.03 + 0.03 * sin( uT * 1.6 + eig * 9.0 ) ), kraft );
      F = mix( F, Z, liane ); pol = mix( pol, vorn > 0.5 ? vec3( seit, -0.7, 0.1 ) : vec3( seit, 0.4, 0.5 ), liane ); frei = max( frei * ( 1.0 - liane ), vorn * liane ); phi = mix( phi, -0.7, liane * ( 1.0 - vorn ) );
    }
    #endif
    // Zwei Knochen von S nach F, das Gelenk zeigt nach pol. Reicht das Bein knapp nicht, wird es unmerklich länger statt zu rutschen.
    vec3 d = F - S;
    float l = max( length( d ), 0.06 ), dehn = clamp( l / ( ( L1 + L2 ) * 0.99 ), 1.0, 1.12 );
    d /= l; L1 *= dehn; L2 *= dehn; l = min( l, ( L1 + L2 ) * 0.99 ); F = S + d * l;
    float h = clamp( ( L1 * L1 + l * l - L2 * L2 ) / ( 2.0 * L1 * l ), -1.0, 1.0 );
    vec3 pp = normalize( pol - d * dot( pol, d ) ), K = S + ( d * h + pp * sqrt( 1.0 - h * h ) ) * L1;
    vec3 X = cross( pp, d ) * ( ( vorn > 0.5 ? POL : -POL ) < 0.0 ? -1.0 : 1.0 ), Yo = normalize( S - K ), Yu = normalize( K - F );
    mat3 O = mat3( X, Yo, cross( X, Yo ) ), U = mat3( X, Yu, cross( X, Yu ) );
    float u = smoothstep( aTeil.z + 0.05, aTeil.z - 0.05, position.y ), fuss = step( position.y, ENDE + 0.021 ) * step( aEigen, 0.5 );
    vec3 a = position - g, b = position - vec3( g.x, aTeil.z, g.z ), e = position - vec3( g.x, ENDE, g.z );
    a.y *= dehn; b.y *= dehn;
    mP = mix( S + O * a, K + U * b, u ); objectNormal = normalize( mix( O * normal, U * normal, u ) );
    // Der Fuß steht flach und rollt über die Zehen ab, Hände folgen dem Unterarm
    vec3 eb = F + tX( e, phi );
    mP = mix( mP, mix( eb, F + U * e, frei ), fuss ); if ( fuss > 0.5 && frei < 0.5 ) objectNormal = tX( normal, phi );
  } else if ( t == 3.0 ) {
    // Schwanz: hängt träge nach, die Welle läuft langsam zur Spitze
    vec3 v = position - g;
    float w = clamp( length( v ) * SCHWANZ, 0.0, 1.0 ), ruhe = ( 1.0 - geh ) * ( 1.0 - hang );
    float hebt = mix( 0.0, SCHWANZLAUF, max( lauf, streck ) ) + ( 0.05 * geh + 0.24 * lauf ) * w * sin( 6.2831853 * c - 2.4 * w ), schwenk = w * ( 0.16 * geh * ( 1.0 - 0.7 * lauf ) * sin( 6.2831853 * c - 1.8 * w ) + 0.2 * sin( uT * 0.75 + eig * 40.0 - 1.4 * w ) );
    #ifdef AFFE
      schwenk += sitz * w * 1.6 * ( eig - 0.5 ); hebt = mix( mix( hebt, -0.36 - 0.92 * w, sitz ), -2.3 + 0.35 * sin( 12.566371 * c - 2.4 - 1.6 * w ) * ( 1.0 - liane ) + 0.1 * w * sin( uT * 0.9 + eig * 9.0 ), hang );
    #else
      schwenk += ruhe * w * 0.55 * sin( uT * 8.0 + eig * 40.0 );
    #endif
    mP = rumpf( g ) + tY( tX( v, hebt + 0.35 * qNick * ( 1.0 - sitz ) * ( 1.0 - hang ) ), schwenk ); objectNormal = tY( tX( normal, hebt ), schwenk );
  } else if ( t == 1.0 || t == 6.0 ) {
    // Kopf: sitzt am Hals, bleibt aber waagerecht und federt nur halb mit
    vec3 v = position - g, k = rumpf( g );
    float n = -iDreh.y * 0.6 + 0.12 * qNick * ( 1.0 - max( sitz, hang ) ) + iArt.w;
    if ( t == 6.0 ) { float w = clamp( ( 0.63 - position.y ) * 9.0, 0.0, 1.0 ); v.x += w * 0.03 * sin( iGang.x + 0.6 ); v.z -= w * lauf * 0.05; v.y += w * lauf * 0.03 * cos( iGang.x ); }
    k.y -= kopfab;
    mP = k + tY( tX( v, n ), iDreh.w ); objectNormal = tY( tX( normal, n ), iDreh.w );
  } else { mP = rumpf( position ); mP.y -= kopfab * smoothstep( HUEFTE.z + 0.8 * RUECKEN, HUEFTE.z + 1.25 * RUECKEN, position.z ); objectNormal = rumpfN( normal, position.z ); }
${VS_ENDE}`;
/** Maße der Vierbeiner für den Shader: Hüftpunkt, Rückenlänge, Knöchel im Netz und über dem Boden, Knierichtung vorn, Schwanz. */
const MASSE = {
  affe: { AFFE: '', HUEFTE: 'vec3( 0.0, 0.42, -0.16 )', RUECKEN: '0.31', ENDE: '( -0.03 )', KNOECHEL: '0.022', POL: '( -1.0 )', TIEF: '0.015', SCHWANZ: '1.7', SCHWANZLAUF: '( -0.7 )', SEIL: '1.02' },
  hund: { HUEFTE: 'vec3( 0.0, 0.45, -0.24 )', RUECKEN: '0.47', ENDE: '0.045', KNOECHEL: '0.045', POL: '1.0', TIEF: '0.035', SCHWANZ: '2.6', SCHWANZLAUF: '( -0.55 )' },
} as const;

export interface TierNetz {
  readonly mesh: Mesh;
  readonly max: number;
  /** Werte eines Tiers setzen; groesse 0 blendet aus. */
  setze(i: number, x: number, y: number, z: number, groesse: number, yaw: number, nick: number, roll: number, kopf: number, phase: number, ausschlag: number, hang: number, streck: number): void;
  /** Nur Hund und Affe, nach setze: Schrittlänge in m, 0 gehen bis 1 galoppieren, sitzen, ducken, feste Eigenzahl 0..1, Geste (1 kratzen, 2 fressen, 4 Arm baumelt) mit Stärke, Kopfnicken. */
  gang(i: number, schritt: number, lauf: number, sitz: number, duck: number, eigen: number, geste: number, kraft: number, kopfnick: number): void;
  /** Nach allen setze-Aufrufen: n Tiere zeichnen. */
  fertig(n: number, t: number): void;
}

export function tierNetz(art: Art, max: number, farben: readonly string[], own: { geometries: { dispose(): void }[] }): TierNetz {
  const g = bau(art).fertig(new InstancedBufferGeometry()) as InstancedBufferGeometry, ort = new Float32Array(max * 4), drehung = new Float32Array(max * 4), gang = new Float32Array(max * 4), schritt4 = new Float32Array(max * 4), art4 = new Float32Array(max * 4), vier = art === 'hund' || art === 'affe', farbe = new Float32Array(max * 3);
  for (let i = 0; i < max; i++) farbe.set(lin(farben[i % farben.length]!), i * 3);
  const A: (readonly [string, Float32Array])[] = [['iOrt', ort], ['iDreh', drehung], ['iGang', gang]];
  if (vier) A.push(['iSchritt', schritt4], ['iArt', art4]);
  const attr = A.map(([name, d]) => { const a = new InstancedBufferAttribute(d, 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
  g.setAttribute('iFarbe', new InstancedBufferAttribute(farbe, 3));
  g.instanceCount = 0;
  own.geometries.push(g);
  const uT = { value: 0 }, m = new MeshStandardMaterial({ name: `menge:${art}`, color: new Color('#ffffff'), roughness: art === 'manta' ? 0.35 : art === 'drohne' ? 0.45 : 0.85 });
  m.defines = { ...m.defines, MITTE: vier ? '0.42' : art === 'huhn' ? '0.24' : '0.0', ...(art === 'hund' || art === 'affe' ? MASSE[art] : {}), ...(art === 'fisch' ? { SCHWIMMER: '' } : {}) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VS}${vier ? VS_VIER_KOPF : ''}`).replace('#include <beginnormal_vertex>', vier ? VS_VIER : VS_POSE).replace('#include <begin_vertex>', 'vec3 transformed = mP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTier;').replace('#include <color_fragment>', 'diffuseColor.rgb = vTier.rgb * ( 1.0 - 0.6 * min( 1.0, vTier.a ) );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTier.rgb * vTier.a;');
  };
  m.customProgramCacheKey = () => `menge-tier-${art}`;
  const mesh = new Mesh(g, m);
  mesh.name = `menge:${art}`;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  return {
    mesh, max,
    setze(i, x, y, z, groesse, yaw, nick, roll, kopf, phase, ausschlag, hang, streck) {
      const q = i * 4;
      ort[q] = x; ort[q + 1] = y; ort[q + 2] = z; ort[q + 3] = groesse;
      drehung[q] = yaw; drehung[q + 1] = nick; drehung[q + 2] = roll; drehung[q + 3] = kopf;
      gang[q] = phase; gang[q + 1] = ausschlag; gang[q + 2] = hang; gang[q + 3] = streck;
    },
    gang(i, schritt, lauf, sitz, duck, eigen, geste, kraft, kopfnick) {
      const q = i * 4;
      schritt4[q] = schritt / Math.max(0.01, ort[q + 3]!); schritt4[q + 1] = lauf; schritt4[q + 2] = sitz; schritt4[q + 3] = duck;
      art4[q] = eigen; art4[q + 1] = geste; art4[q + 2] = kraft; art4[q + 3] = kopfnick;
    },
    fertig(zahl, t) { const n = RUMMEL.probe ? Math.max(1, zahl) : zahl; uT.value = t % 1000; g.instanceCount = n; mesh.visible = n > 0; if (n > 0) for (const a of attr) a.needsUpdate = true; },
  };
}
