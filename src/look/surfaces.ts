/**
 * src/look/surfaces.ts: die Look-Materialien. Jedes ist ein MeshStandardMaterial, dessen Textur-,
 * Normalen-, Umgebungslicht- und Nebelteil ersetzt wird. Texturen kommen aus public/tex (ambientCG,
 * CC0): <satz>_c.jpg Farbe (sRGB), <satz>_n.jpg = Normale x, Normale y, Rauheit (linear).
 *
 * Regeln: uv sind Meter. tint ist die Zielalbedo (die Textur wird durch ihre mittlere Farbe geteilt,
 * so bleibt die Helligkeit planbar). Makrovariation läuft in Weltkoordinaten über 11 bis 43 m.
 */

import {
  AdditiveBlending, Color, CustomBlending, DataTexture, OneFactor, ZeroFactor, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace,
  RepeatWrapping, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, type Side, type WebGLProgramParametersWithUniforms,
} from 'three';
import { createNoiseTexture } from './noise';
import { LOOK, SKY_GLSL, VOLUME_GLSL } from './shared';
import { TEX, type TexInfo, type TexSet } from './texData';
import { createArtAtlas, createFoliageAtlas, createInteriorTexture, createTropicAtlas } from './art';
import { createPlaceAtlas } from './ortKunst';
import { createBaliAtlas } from './ortKunstBali';
import { druckOpts, istDruck, type DruckId } from './druck';
import { createDunst, createFall, createWelle, createWoge } from './wasser';

export type LookId =
  | 'concFloor' | 'concSlope' | 'concWall' | 'concRaw' | 'sidewalk' | 'asphalt' | 'lot'
  | 'stucco' | 'brick' | 'brickPaint' | 'tileWall' | 'corr' | 'corrRust' | 'shutter' | 'planks' | 'steel' | 'galv' | 'paint'
  | 'roofTar' | 'paver' | 'deck' | 'roofTile' | 'dirt' | 'bark' | 'cloth' | 'glass' | 'dark' | 'rail' | 'coping' | 'wear' | 'wire'
  | 'nosing' | 'lip' | 'lipPipe' | 'sign' | 'decal' | 'leaf' | 'facA' | 'facB' | 'facC' | 'facD' | 'hill' | 'edge' | 'coat'
  // Tropen
  | 'sand' | 'paras' | 'cobble' | 'limestone' | 'lavaStone' | 'grass' | 'mossWall' | 'teak' | 'teakDeck' | 'bambooPole' | 'weave' | 'bamboo' | 'thatch' | 'coralConc' | 'coralGround' | 'palmTrunk'
  | 'leafT' | 'hillGreen' | 'paddy' | 'sea'
  // Orte: Selbstleuchtendes, Lichthof, Schilder (deckend) und Malerei (ausgestanzt) je Ort (ortKunst.ts)
  | 'glow' | 'halo' | 'schildC' | 'maleC' | 'schildP' | 'maleP'
  // Ubud und Uluwatu: Schilder und Malerei (ortKunstBali.ts), fallendes Wasser und Dunst (wasser.ts)
  | 'schildB' | 'maleB' | 'fall' | 'dunst' | 'welle'
  // Befahrbare Riesenwelle (wasser.ts)
  | 'woge'
  // Regenbogendruckerei (druck.ts)
  | DruckId;

export interface Spec {
  readonly set: TexSet;
  /** Kachelgröße in Metern (Breite); die Höhe folgt aus dem Seitenverhältnis. */
  readonly tile: number;
  readonly tint: string;
  readonly contrast?: number;
  readonly rough?: number;
  readonly roughVar?: number;
  readonly normal?: number;
  readonly metal?: number;
  readonly macro?: number;
  readonly antiTile?: boolean;
  /** Fugenraster: Breite, Höhe, Fugenbreite in m. */
  readonly joints?: readonly [number, number, number];
  readonly streaks?: number;
  /** Fahrspuren und Flecken auf Böden. */
  readonly wear?: number;
  readonly crack?: TexSet;
  /** Helligkeitsunterschied von Platte zu Platte (Vorgabe 0,17). */
  readonly cells?: number;
  /** Vertexfarbe ist Anstrich (Bausatz) statt vorgetäuschter Verschattung (Level). */
  readonly tinted?: boolean;
  readonly env?: number;
  readonly side?: Side;
}

export type SurfacePatch = Partial<Record<LookId, Partial<Spec>>>;

const SPECS: Partial<Record<LookId, Spec>> = {
  concFloor: { set: 'conc_smooth', tile: 4.6, tint: '#c6bcaa', contrast: 0.9, rough: 0.76, roughVar: 0.6, normal: 0.45, macro: 0.26, antiTile: true, joints: [4, 3, 0.011], wear: 0.85 },
  paver: { set: 'conc_warm', tile: 2.1, tint: '#a98672', contrast: 0.85, rough: 0.8, roughVar: 0.5, normal: 0.7, macro: 0.2, antiTile: true, joints: [0.6, 0.6, 0.009], wear: 0.6 },
  deck: { set: 'planks', tile: 1.7, tint: '#a18a6e', contrast: 1.0, rough: 0.74, roughVar: 0.5, normal: 0.9, macro: 0.2, wear: 0.4 },
  concSlope: { set: 'conc_smooth', tile: 5, tint: '#d2c9b8', contrast: 0.9, rough: 0.78, roughVar: 0.5, normal: 0.9, macro: 0.22, antiTile: true, joints: [4, 3, 0.012], streaks: 0.55, wear: 0.35 },
  concWall: { set: 'conc_smooth', tile: 3.8, tint: '#c0b5a2', contrast: 0.95, rough: 0.84, roughVar: 0.4, normal: 0.9, macro: 0.2, joints: [2.5, 1.5, 0.01], streaks: 0.75 },
  concRaw: { set: 'conc_smooth', tile: 3.8, tint: '#c4b9a6', contrast: 0.95, rough: 0.84, roughVar: 0.4, normal: 1, macro: 0.18, streaks: 0.7, tinted: true },
  sidewalk: { set: 'conc_warm', tile: 2.4, tint: '#cfc3ae', contrast: 0.75, rough: 0.82, roughVar: 0.4, normal: 0.6, macro: 0.16, antiTile: true, joints: [1.8, 1.2, 0.01], wear: 0.55 },
  asphalt: { set: 'asphalt', tile: 2.2, tint: '#706a5e', contrast: 1.0, rough: 0.86, roughVar: 0.5, normal: 0.9, macro: 0.24, antiTile: true, crack: 'asphalt_crack', wear: 0.6 },
  lot: { set: 'asphalt', tile: 2.2, tint: '#7d776d', contrast: 1.0, rough: 0.88, roughVar: 0.4, normal: 0.9, macro: 0.3, antiTile: true, crack: 'asphalt_crack', wear: 0.4 },
  stucco: { set: 'stucco', tile: 1.6, tint: '#ffffff', contrast: 1.0, rough: 0.86, roughVar: 0.4, normal: 1.1, macro: 0.17, antiTile: true, streaks: 0.7, tinted: true },
  brick: { set: 'brick', tile: 2.6, tint: '#a5684d', contrast: 0.95, rough: 0.86, roughVar: 0.4, normal: 1.0, macro: 0.16, streaks: 0.25, tinted: true },
  brickPaint: { set: 'brick_paint', tile: 1.5, tint: '#ffffff', contrast: 1.0, rough: 0.72, roughVar: 0.5, normal: 1.0, macro: 0.12, streaks: 0.4, tinted: true },
  tileWall: { set: 'tile', tile: 1.2, tint: '#ffffff', contrast: 0.32, rough: 0.28, roughVar: 0.8, normal: 0.7, macro: 0.08, tinted: true },
  corr: { set: 'corr', tile: 2.2, tint: '#ffffff', contrast: 0.7, rough: 0.55, roughVar: 0.7, normal: 1.2, macro: 0.12, streaks: 0.35, tinted: true },
  corrRust: { set: 'corr', tile: 2.4, tint: '#a08a76', contrast: 0.9, rough: 0.72, roughVar: 0.5, normal: 1.1, macro: 0.1, tinted: true },
  shutter: { set: 'shutter', tile: 1.9, tint: '#ffffff', contrast: 0.55, rough: 0.52, roughVar: 0.6, normal: 1.0, macro: 0.1, streaks: 0.3, tinted: true },
  planks: { set: 'planks', tile: 1.5, tint: '#ffffff', contrast: 0.9, rough: 0.76, roughVar: 0.5, normal: 1.0, macro: 0.14, tinted: true },
  steel: { set: 'paintmetal', tile: 1.8, tint: '#ffffff', contrast: 0.35, rough: 0.5, roughVar: 0.4, normal: 0.35, macro: 0.08, streaks: 0.2, tinted: true },
  paint: { set: 'stucco_old', tile: 2.2, tint: '#ffffff', contrast: 0.7, rough: 0.6, roughVar: 0.4, normal: 0.5, macro: 0.08, tinted: true },
  galv: { set: 'galv', tile: 1.4, tint: '#a9a69e', contrast: 0.55, rough: 0.44, roughVar: 0.6, normal: 0.4, metal: 0.75, macro: 0.08, tinted: true },
  roofTar: { set: 'asphalt', tile: 1.7, tint: '#90877a', contrast: 0.75, rough: 0.88, roughVar: 0.4, normal: 0.6, macro: 0.3, antiTile: true, joints: [9, 1.02, 0.014], wear: 0.7, cells: 0.3 },
  roofTile: { set: 'rooftile', tile: 1.7, tint: '#b2694a', contrast: 0.8, rough: 0.8, roughVar: 0.4, normal: 1.2, macro: 0.2, tinted: true },
  dirt: { set: 'dirt', tile: 3.4, tint: '#a98f6d', contrast: 0.9, rough: 0.95, roughVar: 0.2, normal: 1.1, macro: 0.3, antiTile: true },
  bark: { set: 'bark', tile: 0.8, tint: '#92806a', contrast: 0.9, rough: 0.92, roughVar: 0.2, normal: 1.2, macro: 0.2, tinted: true },
  cloth: { set: 'stucco', tile: 0.35, tint: '#ffffff', contrast: 0.6, rough: 0.88, roughVar: 0.2, normal: 0.5, macro: 0.16, tinted: true, side: DoubleSide },
  // Tropen. sand: heller Strand oder schwarzer Vulkansand, je nach tint der Bildwelt. paras: gesägter Naturstein (Mauern, Platten).
  sand: { set: 'sand', tile: 3.2, tint: '#dcc9a4', contrast: 1.5, rough: 0.92, roughVar: 0.3, normal: 0.9, macro: 0.3, antiTile: true, tinted: true },
  paras: { set: 'paras', tile: 3.4, tint: '#a0978a', contrast: 0.5, rough: 0.84, roughVar: 0.4, normal: 0.9, macro: 0.3, streaks: 0.6, wear: 0.7, tinted: true },
  cobble: { set: 'cobble', tile: 1.9, tint: '#8f887b', contrast: 0.85, rough: 0.82, roughVar: 0.5, normal: 0.7, macro: 0.24, wear: 0.5, tinted: true },
  limestone: { set: 'rock', tile: 4.6, tint: '#c8bda6', contrast: 1.0, rough: 0.92, roughVar: 0.3, normal: 1.5, macro: 0.34, antiTile: true, streaks: 0.9, tinted: true },
  lavaStone: { set: 'volcanic', tile: 1.8, tint: '#5d544c', contrast: 0.9, rough: 0.92, roughVar: 0.3, normal: 1.1, macro: 0.2, streaks: 0.3, tinted: true },
  grass: { set: 'grass', tile: 2.2, tint: '#626b3a', contrast: 0.8, rough: 0.9, roughVar: 0.3, normal: 1.0, macro: 0.42, antiTile: true, tinted: true },
  mossWall: { set: 'mossrock', tile: 2.2, tint: '#8a8368', contrast: 1.0, rough: 0.86, roughVar: 0.4, normal: 1.3, macro: 0.2, tinted: true },
  teak: { set: 'teak', tile: 1.7, tint: '#ffffff', contrast: 0.75, rough: 0.7, roughVar: 0.5, normal: 0.9, macro: 0.16, wear: 0.4, tinted: true },
  teakDeck: { set: 'teak', tile: 1.7, tint: '#a98660', contrast: 0.7, rough: 0.74, roughVar: 0.5, normal: 0.9, macro: 0.24, wear: 0.6, tinted: true },
  weave: { set: 'weave', tile: 1.1, tint: '#ffffff', contrast: 0.95, rough: 0.8, roughVar: 0.4, normal: 1.0, macro: 0.14, streaks: 0.3, tinted: true },
  bamboo: { set: 'bamboo', tile: 1.2, tint: '#ffffff', contrast: 0.9, rough: 0.6, roughVar: 0.5, normal: 1.0, macro: 0.12, tinted: true },
  thatch: { set: 'thatch', tile: 1.9, tint: '#ffffff', contrast: 1.0, rough: 0.96, roughVar: 0.2, normal: 1.5, macro: 0.3, antiTile: false, tinted: true },
  coralConc: { set: 'coral', tile: 2.6, tint: '#cdc4b0', contrast: 0.7, rough: 0.9, roughVar: 0.4, normal: 0.9, macro: 0.2, antiTile: true, streaks: 0.7, tinted: true },
  coralGround: { set: 'coralground', tile: 3, tint: '#a58a69', contrast: 0.8, rough: 0.92, roughVar: 0.3, normal: 0.9, macro: 0.26, antiTile: true, tinted: true },
  palmTrunk: { set: 'palmbark', tile: 0.9, tint: '#ffffff', contrast: 0.8, rough: 0.9, roughVar: 0.3, normal: 1.1, macro: 0.14, tinted: true },
  facA: { set: 'fac_a', tile: 14, tint: '#b39d86', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facB: { set: 'fac_b', tile: 14, tint: '#a9a49c', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facC: { set: 'fac_c', tile: 16, tint: '#c4b699', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facD: { set: 'fac_d', tile: 18, tint: '#7f97a4', contrast: 0.8, rough: 0.25, roughVar: 0.9, normal: 0.3, macro: 0.1, tinted: true },
};

const base = (): string => {
  const b = import.meta.env?.BASE_URL ?? './';
  return `${b}tex/`;
};

const texCache = new Map<string, Texture>();
/** Alle geladenen Bilddateien, für das Aufräumen beim Kartenwechsel (scene.ts). */
export const lookBilddateien = (): Iterable<Texture> => texCache.values();
/** Eigene Uniforms je Material: Daraus liest bilder(), was eine Welt auf dem Grafikchip braucht. */
const eigene = new WeakMap<MeshStandardMaterial, Readonly<Record<string, { value: unknown }>>>();
let pending = 0;
const waiters: (() => void)[] = [];
const waiting = new Map<string, { value: Texture }[]>();
const settle = (): void => {
  pending -= 1;
  if (pending === 0) for (const w of waiters.splice(0)) w();
};

/** Löst auf, sobald alle angeforderten Bilddateien da sind (Fehler zählen als da). */
export function lookTexturesReady(): Promise<void> {
  return pending === 0 ? Promise.resolve() : new Promise((r) => waiters.push(r));
}

const blanks = new Map<string, DataTexture>();
/** Ein Pixel in der mittleren Farbe des Satzes, bis die Bilddatei da ist. */
function blank(set: TexSet, srgb: boolean): DataTexture {
  const key = `${set}${srgb ? 'c' : 'n'}`;
  let t = blanks.get(key);
  if (!t) {
    const info = TEX[set];
    const enc = (v: number): number => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    t = new DataTexture(new Uint8Array(srgb ? [enc(info.mean[0]), enc(info.mean[1]), enc(info.mean[2]), 255] : [128, 128, Math.round(info.rough * 255), 255]), 1, 1);
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.needsUpdate = true;
    blanks.set(key, t);
  }
  return t;
}

/** Uniform mit Platzhalter; die echte Textur springt ein, sobald sie geladen ist. */
function texUniform(set: TexSet, srgb: boolean): { value: Texture } {
  const name = `${set}_${srgb ? 'c' : 'n'}`;
  const u: { value: Texture } = { value: texCache.get(name) ?? blank(set, srgb) };
  if (texCache.has(name) || typeof Image === 'undefined') return u;
  const users = waiting.get(name);
  if (users) {
    users.push(u);
    return u;
  }
  waiting.set(name, [u]);
  pending += 1;
  const img = new Image();
  img.onload = () => {
    const t = new Texture(img);
    t.name = `look:${name}`;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 12;
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.needsUpdate = true;
    texCache.set(name, t);
    for (const w of waiting.get(name) ?? []) w.value = t;
    waiting.delete(name);
    settle();
  };
  img.onerror = () => {
    console.warn(`look: Textur fehlt: ${name}`);
    settle();
  };
  img.src = `${base()}${name}.jpg`;
  return u;
}

let noise: DataTexture | null = null;
export function ensureNoise(): void {
  noise ??= createNoiseTexture();
  LOOK.lookNoise.value = noise;
}

const VERT_PARS = /* glsl */ `
varying vec2 vLookUv;
varying vec3 vLookP;
varying vec3 vLookN;
`;
const VERT_MAIN = /* glsl */ `
{
  vec4 lkp = vec4( transformed, 1.0 );
  vec3 lkn = objectNormal;
  #ifdef USE_INSTANCING
    lkp = instanceMatrix * lkp;
    lkn = mat3( instanceMatrix ) * lkn;
  #endif
  vLookP = ( modelMatrix * lkp ).xyz;
  vLookN = mat3( modelMatrix ) * lkn;
  vLookUv = uv;
}
`;

const FRAG_PARS = /* glsl */ `
varying vec2 vLookUv;
varying vec3 vLookP;
varying vec3 vLookN;
uniform sampler2D lookNoise;
uniform vec4 lookDebug;
uniform vec4 lookWelle;
uniform vec4 lookPuls;
uniform vec3 lookWelleC;
// Ring aus Licht um w.xy, w.z Sekunden alt: scharfe Front, weiche Schleppe, zwei feine Nachläufer.
float lookRing( vec4 w, float tempo ) {
  float r = w.z * tempo - distance( vLookP.xz, w.xy );
  if ( w.w < 0.001 || r < -0.5 || r > 16.0 ) return 0.0;
  float front = smoothstep( -0.5, 0.0, r ) * ( exp( - r * 1.6 ) + 0.28 * exp( - r * 0.28 ) );
  front += 0.4 * exp( - pow( ( r - 3.2 ) * 3.0, 2.0 ) ) + 0.2 * exp( - pow( ( r - 5.6 ) * 3.0, 2.0 ) );
  return front * w.w * exp( - w.z * 0.75 );
}
#ifdef LK_TEX
uniform sampler2D lkMap;
uniform sampler2D lkNra;
#endif
uniform vec3 lkMean;
uniform vec2 lkTile;
uniform vec4 lkA; // Kontrast, Rauheit, Rauheitsspiel, Normalenstaerke
uniform vec4 lkB; // Makro, Schlieren, Abnutzung, mittlere Rauheit
uniform vec4 lkJoint;
#ifdef LK_CRACK
uniform sampler2D lkMap2;
uniform sampler2D lkNra2;
uniform vec3 lkMean2;
#endif
float lkRough;
vec2 lkNxy;
mat3 lkFrame( vec3 e, vec3 N, vec2 uv ) {
  vec3 q0 = dFdx( e ), q1 = dFdy( e );
  vec2 s0 = dFdx( uv ), s1 = dFdy( uv );
  vec3 q1p = cross( q1, N ), q0p = cross( N, q0 );
  vec3 T = q1p * s0.x + q0p * s1.x;
  vec3 B = q1p * s0.y + q0p * s1.y;
  float det = max( dot( T, T ), dot( B, B ) );
  float k = det == 0.0 ? 0.0 : inversesqrt( det );
  return mat3( T * k, B * k, N );
}
float lkHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
`;

const FRAG_SURFACE = /* glsl */ `
vec3 lkGn = normalize( vLookN );
{
  bool lkFloor = abs( lkGn.y ) > 0.75;
  vec2 pl = lkFloor ? vLookP.xz : vec2( vLookP.x + vLookP.z, vLookP.y );
  vec4 mA = texture2D( lookNoise, pl / 43.0 );
  vec4 mB = texture2D( lookNoise, pl / 11.0 + 0.37 );
  vec4 mC = texture2D( lookNoise, pl / 2.7 + 0.11 );
  vec2 uv1 = vLookUv / lkTile;
  vec3 c = texture2D( lkMap, uv1 ).rgb;
  vec3 n = texture2D( lkNra, uv1 ).rgb;
  vec2 nxy = n.xy * 2.0 - 1.0;
  #ifdef LK_ANTITILE
  {
    mat2 R = mat2( 0.8, 0.6, -0.6, 0.8 );
    vec2 uv2 = R * uv1 * 0.87 + vec2( 0.37, 0.71 );
    vec3 c2 = texture2D( lkMap, uv2 ).rgb;
    vec3 n2 = texture2D( lkNra, uv2 ).rgb;
    float k = smoothstep( 0.44, 0.56, mB.r );
    c = mix( c, c2, k );
    n.z = mix( n.z, n2.z, k );
    nxy = mix( nxy, ( n2.xy * 2.0 - 1.0 ) * R, k );
  }
  #endif
  vec3 a = pow( max( c / lkMean, vec3( 0.001 ) ), vec3( lkA.x ) );
  float rough = lkA.y + ( n.z - lkB.w ) * lkA.z;
  #ifdef LK_CRACK
  {
    // Alte, rissige Flaechen und grosse Flickstellen nach einer Makromaske.
    vec2 uv3 = vLookUv / 3.6;
    vec3 c3 = texture2D( lkMap2, uv3 ).rgb / lkMean2;
    vec3 n3 = texture2D( lkNra2, uv3 ).rgb;
    float k = smoothstep( 0.46, 0.62, mA.g * 0.6 + mB.r * 0.4 );
    a = mix( a, pow( c3, vec3( 1.15 ) ), k );
    nxy = mix( nxy, n3.xy * 2.0 - 1.0, k );
    vec2 cell = floor( vLookUv / vec2( 7.0, 5.0 ) );
    vec2 f = ( fract( vLookUv / vec2( 7.0, 5.0 ) ) - 0.5 ) * vec2( 7.0, 5.0 );
    float h = lkHash( cell );
    vec2 hs = vec2( 0.8 + 1.6 * fract( h * 7.0 ), 0.5 + 1.1 * fract( h * 13.0 ) );
    vec2 off = vec2( fract( h * 23.0 ) - 0.5, fract( h * 31.0 ) - 0.5 ) * 1.6;
    vec2 q = abs( f - off ) - hs + ( mC.g - 0.5 ) * 0.07;
    float d = max( q.x, q.y );
    float on = step( h, 0.17 );
    float inside = ( 1.0 - smoothstep( -0.02, 0.02, d ) ) * on;
    float seam = ( 1.0 - smoothstep( 0.015, 0.05, abs( d ) ) ) * on;
    a = mix( a, a * vec3( 0.76, 0.76, 0.78 ), inside * 0.7 );
    a = mix( a, a * 0.42, seam );
    rough = mix( rough, rough - 0.12, seam );
    // Vergossene Risse: dunkle Bitumenschlangen, 3 bis 5 cm breit.
    for ( int i = 0; i < 2; i++ ) {
      float sc = i == 0 ? 27.0 : 17.0;
      vec2 sp = pl / sc + float( i ) * 0.43;
      float e = 0.004;
      float v0 = texture2D( lookNoise, sp ).r, vx = texture2D( lookNoise, sp + vec2( e, 0.0 ) ).r, vy = texture2D( lookNoise, sp + vec2( 0.0, e ) ).r;
      float dist = abs( v0 - 0.5 ) / max( length( vec2( vx - v0, vy - v0 ) ) / ( e * sc ), 0.004 );
      dist += ( mC.a - 0.5 ) * 0.02;
      float aaS = length( fwidth( pl ) ) * 0.7;
      float sn = ( 1.0 - smoothstep( 0.006, 0.012 + aaS, dist ) ) * min( 1.0, 0.02 / max( aaS, 0.01 ) ) * smoothstep( 0.5, 0.57, i == 0 ? mB.r : mA.r );
      a = mix( a, vec3( 0.16, 0.155, 0.16 ) / max( diffuse, vec3( 0.05 ) ) * 0.24, sn * 0.6 );
      rough = mix( rough, 0.5, sn );
      nxy *= 1.0 - 0.7 * sn;
    }
  }
  #endif
  a *= diffuse;
  // Makro: Helligkeit und ein Hauch warm gegen kalt.
  float macro = mA.r * 0.55 + mB.g * 0.45 - 0.5;
  a *= 1.0 + macro * 2.0 * lkB.x;
  a *= mix( vec3( 1.03, 1.0, 0.95 ), vec3( 0.97, 1.0, 1.04 ), smoothstep( 0.3, 0.7, mA.a * 0.3 + mA.g * 0.7 ) );
  #ifdef LK_JOINTS
  {
    vec2 g = vLookUv / lkJoint.xy;
    vec2 cell = floor( g );
    vec2 f = ( 0.5 - abs( fract( g ) - 0.5 ) ) * lkJoint.xy;
    vec2 aa = max( fwidth( vLookUv ), vec2( 1e-4 ) );
    vec2 w = vec2( lkJoint.z * 0.5 );
    vec2 ln = ( 1.0 - smoothstep( w - aa * 0.5, w + aa * 0.9, f ) ) * min( vec2( 1.0 ), w * 2.6 / aa );
    float joint = max( ln.x, ln.y );
    float h = lkHash( cell ), h2 = lkHash( cell + 17.3 );
    a *= 1.0 + ( h - 0.5 ) * lkJoint.w;
    a *= mix( vec3( 1.02, 1.0, 0.96 ), vec3( 0.98, 1.0, 1.03 ), h2 );
    float m = min( f.x, f.y );
    a *= 1.0 - 0.2 * ( 1.0 - smoothstep( 0.0, 0.16, m ) ) * smoothstep( 0.25, 0.7, mC.g );
    a = mix( a, a * vec3( 0.3, 0.27, 0.24 ), joint * 0.92 );
    rough = mix( rough, 0.95, joint );
    vec2 s = sign( fract( g ) - 0.5 );
    vec2 bev = ( 1.0 - smoothstep( w, w + 0.016, f ) ) * step( aa, vec2( 0.02 ) );
    nxy += bev * s * 0.45 * ( 1.0 - ln );
  }
  #endif
  if ( lkB.z > 0.0 && lkFloor ) {
    // Boden: Oelflecken, ausgetretene Bahnen, feine Rollspuren, Kaugummi.
    float blot = smoothstep( 0.62, 0.8, mB.g ) * smoothstep( 0.4, 0.7, mC.r );
    a *= 1.0 - 0.34 * lkB.z * blot;
    rough -= 0.16 * blot * lkB.z;
    vec2 sp = vec2( dot( vLookP.xz, vec2( 0.985, 0.17 ) ) / 9.0, dot( vLookP.xz, vec2( -0.17, 0.985 ) ) / 0.55 );
    float roll = smoothstep( 0.83, 0.93, texture2D( lookNoise, sp ).b ) * smoothstep( 0.45, 0.65, mB.a * 0.3 + mA.b * 0.7 );
    a *= 1.0 - 0.22 * lkB.z * roll;
    vec2 gc = floor( vLookP.xz / 0.62 );
    vec2 gf = fract( vLookP.xz / 0.62 ) - 0.5;
    float gh = lkHash( gc );
    float gum = ( 1.0 - smoothstep( 0.022, 0.034, length( gf - ( vec2( fract( gh * 11.0 ), fract( gh * 29.0 ) ) - 0.5 ) * 0.7 ) ) ) * step( gh, 0.16 * lkB.z );
    a *= 1.0 - 0.4 * gum;
  }
  if ( lkB.y > 0.0 && ! lkFloor ) {
    // Wasserfahnen an Waenden: senkrecht gezogenes Rauschen, unten Staubsaum.
    float hc = vLookP.x + vLookP.z;
    float s1 = texture2D( lookNoise, vec2( hc / 5.3, vLookP.y / 46.0 ) ).g;
    float s2 = texture2D( lookNoise, vec2( hc / 1.7, vLookP.y / 21.0 + 0.4 ) ).r;
    float st = smoothstep( 0.52, 0.86, s1 * 0.6 + s2 * 0.45 );
    a *= mix( vec3( 1.0 ), vec3( 0.66, 0.61, 0.55 ), st * lkB.y );
    float lt = smoothstep( 0.6, 0.9, s2 * 0.55 + mC.b * 0.45 );
    a *= 1.0 + 0.12 * lt * lkB.y;
  }
  #ifdef LK_TINTED
    a *= vColor.rgb;
  #else
  {
    // Der Baukasten liefert vorgetaeuschte Verschattung: hier wird sie zu Schmutz an Sockeln und Kehlen.
    float gr = clamp( ( 1.0 - vColor.r ) * 1.5, 0.0, 1.0 ) * ( 0.6 + 0.8 * mC.g );
    a *= mix( vec3( 1.0 ), vec3( 0.6, 0.54, 0.47 ), clamp( gr, 0.0, 1.0 ) );
  }
  #endif
  if ( lookDebug.x > 0.5 ) a = vec3( 0.5 );
  diffuseColor.rgb = clamp( a, 0.0, 0.92 );
  lkRough = clamp( rough, 0.12, 1.0 );
  lkNxy = nxy * lkA.w;
}
`;

const FRAG_NORMAL = /* glsl */ `
{
  mat3 f = lkFrame( - vViewPosition, normal, vLookUv );
  vec3 mn = vec3( lkNxy, 1.0 );
  normal = normalize( f * normalize( mn ) );
}
`;

const FRAG_INDIRECT = /* glsl */ `
#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse ) && defined( STANDARD )
{
  vec3 lkWn = normalize( vLookN ) * faceDirection;
  float lkVis = lookSkyVis( vLookP, lkWn );
  iblIrradiance *= lkVis;
  radiance *= mix( lkVis, 1.0, 0.12 );
  irradiance += lookBounce( vLookP, lkWn );
}
#endif
`;

/**
 * Dunst: Dichte wie FogExp2, Farbe aus der Himmelsfunktion in Blickrichtung. Davor die Lichtwellen des Crazy-Modus: Ringe aus Licht, die
 * über Boden und Wände laufen. Sie färben nur, was da ist. Verschoben wird nichts: Horizont und Landschaft stehen immer still.
 */
const FRAG_FOG = /* glsl */ `
if ( lookWelle.w + lookPuls.w > 0.001 ) {
  float lkS = 1.0 - smoothstep( 90.0, 170.0, distance( vLookP, cameraPosition ) );
  float lkG = ( lookRing( lookWelle, 42.0 ) + lookRing( lookPuls, 26.0 ) ) * lkS;
  gl_FragColor.rgb += lookWelleC * lkG * ( 0.10 + 1.1 * dot( diffuseColor.rgb, vec3( 0.33 ) ) );
}
{
  vec3 lkV = vLookP - cameraPosition;
  float lkD = length( lkV );
  float lkF = 1.0 - exp( - lookFogDensity * lookFogDensity * lkD * lkD );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, lookHaze( lkV / max( lkD, 1e-3 ) ), lkF );
}
`;

function patchCommon(shader: WebGLProgramParametersWithUniforms, fragSurface: string, fragPars = ''): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_MAIN}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAG_PARS}\n${SKY_GLSL}\n${VOLUME_GLSL}\n${fragPars}`)
    .replace('#include <map_fragment>', fragSurface)
    .replace('#include <color_fragment>', '')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lkRough;')
    .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
    .replace('#include <lights_fragment_maps>', FRAG_INDIRECT)
    .replace('#include <fog_fragment>', FRAG_FOG);
}

export interface LookMaterialSet {
  get(id: LookId): MeshStandardMaterial;
  setEnvironment(env: Texture | null, intensity: number): void;
  /** Alle Bilder, die die bisher gebauten Materialien benutzen. */
  bilder(): Set<Texture>;
  readonly all: ReadonlyMap<LookId, MeshStandardMaterial>;
  dispose(): void;
}

/** Schienen samt Hülsen, Füßen und Schellen: Auf der Linie einer Mission machen sie Platz (bahnfrei.ts). */
const BAHNFREI: ReadonlySet<LookId> = new Set<LookId>(['rail', 'lipPipe', 'galv', 'steel']);
const BAHN_PARS = '\nuniform sampler2D lookBahn;\nuniform vec3 lookBahnMass;\n';
const BAHN_WEG = '\nif ( lookBahnMass.z > 0.5 && vLookP.y < 1.45 && texture2D( lookBahn, vLookP.xz * lookBahnMass.xy ).r > 0.5 ) discard;\n';

function surfaceMaterial(id: LookId, s: Spec): MeshStandardMaterial {
  const info: TexInfo = TEX[s.set];
  const m = new MeshStandardMaterial({ name: `look:${id}`, color: new Color(s.tint), vertexColors: true, metalness: s.metal ?? 0, roughness: 1, side: s.side ?? FrontSide });
  const defs = ['LK_TEX'], frei = BAHNFREI.has(id);
  if (frei) defs.push('LK_BAHNFREI');
  if (s.antiTile) defs.push('LK_ANTITILE');
  if (s.joints) defs.push('LK_JOINTS');
  if (s.crack) defs.push('LK_CRACK');
  if (s.tinted) defs.push('LK_TINTED');
  const own: Record<string, { value: unknown }> = {
    lkMap: texUniform(s.set, true),
    lkNra: texUniform(s.set, false),
    lkMean: { value: new Vector3(...info.mean) },
    lkTile: { value: new Vector2(s.tile, s.tile / info.aspect) },
    lkA: { value: new Vector4(s.contrast ?? 1, s.rough ?? 0.8, s.roughVar ?? 0.5, s.normal ?? 1) },
    lkB: { value: new Vector4(s.macro ?? 0.15, s.streaks ?? 0, s.wear ?? 0, info.rough) },
    lkJoint: { value: new Vector4(...(s.joints ?? [1, 1, 0]), s.cells ?? 0.17) },
  };
  if (s.crack) {
    own.lkMap2 = texUniform(s.crack, true);
    own.lkNra2 = texUniform(s.crack, false);
    own.lkMean2 = { value: new Vector3(...TEX[s.crack].mean) };
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LOOK, own);
    patchCommon(shader, frei ? BAHN_WEG + FRAG_SURFACE : FRAG_SURFACE, frei ? BAHN_PARS : '');
    shader.fragmentShader = `${defs.map((d) => `#define ${d}`).join('\n')}\n${shader.fragmentShader}`;
  };
  m.customProgramCacheKey = () => `look:${defs.join(',')}`;
  eigene.set(m, own);
  m.userData.look = true;
  return m;
}

/** Schlichte Fläche ohne Textur: Farbe aus dem Vertex, feste Rauheit; extra überschreibt den Oberflächenteil. */
function flatMaterial(id: LookId, opts: { rough: number; metal?: number; surface?: string; pars?: string; uniforms?: Record<string, { value: unknown }>; side?: Side; alpha?: number }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ name: `look:${id}`, vertexColors: true, roughness: 1, metalness: opts.metal ?? 0, side: opts.side ?? FrontSide });
  if (opts.alpha !== undefined) {
    m.alphaTest = opts.alpha;
    m.alphaToCoverage = true;
    // Deckung steuert MSAA; im Puffer bleibt Alpha 1, sonst hellen Nachbearbeitungspässe die Blattränder auf.
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = ZeroFactor;
    m.blendSrcAlpha = ZeroFactor;
    m.blendDstAlpha = OneFactor;
  }
  const surface = opts.surface ?? /* glsl */ `
    diffuseColor.rgb *= vColor.rgb;
    { float mm = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 3.1 ).g; diffuseColor.rgb *= 0.86 + 0.28 * mm; }
    if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
    lkRough = ${opts.rough.toFixed(3)};
    lkNxy = vec2( 0.0 );`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LOOK, opts.uniforms ?? {});
    patchCommon(shader, BAHNFREI.has(id) ? BAHN_WEG + surface : surface, (opts.pars ?? '') + (BAHNFREI.has(id) ? BAHN_PARS : ''));
  };
  m.customProgramCacheKey = () => `look:flat:${id}`;
  if (opts.uniforms) eigene.set(m, opts.uniforms);
  m.userData.look = true;
  return m;
}

/** Schaufenster: dunkle Scheibe, dahinter ein vorgetäuschter Raum (Rückwand, Seiten, Boden, Deckenlicht). */
const GLASS_SURFACE = /* glsl */ `
vec3 lkRoom = vec3( 0.0 );
{
  vec3 N = normalize( vLookN );
  vec3 T = normalize( cross( vec3( 0.0, 1.0, 0.0 ), N ) );
  vec3 V = normalize( vLookP - cameraPosition );
  vec3 d = vec3( dot( V, T ), V.y, max( - dot( V, N ), 0.02 ) );
  vec3 room = vec3( 3.6, 3.1, 4.6 );
  vec2 cell = floor( vLookUv / room.xy );
  vec3 p = vec3( vLookUv - cell * room.xy, 0.0 );
  float h = lkHash( cell + floor( vLookP.xz / 31.0 ) );
  vec3 t3 = vec3( d.x > 0.0 ? ( room.x - p.x ) / d.x : - p.x / min( d.x, -1e-4 ), d.y > 0.0 ? ( room.y - p.y ) / d.y : - p.y / min( d.y, -1e-4 ), room.z / d.z );
  float t = min( t3.x, min( t3.y, t3.z ) );
  vec3 q = p + d * t;
  float dep = q.z / room.z;
  vec3 wall = mix( vec3( 0.62, 0.52, 0.4 ), vec3( 0.42, 0.5, 0.5 ), step( 0.5, fract( h * 5.0 ) ) );
  vec3 col;
  float lightRow = 0.0;
  if ( t == t3.z ) {
    vec2 iuv = vec2( ( q.x / room.x + floor( fract( h * 9.0 ) * 4.0 ) ) * 0.25, q.y / room.y );
    col = texture2D( lkInterior, iuv ).rgb;
  } else if ( t == t3.x ) {
    vec2 iuv = vec2( ( dep + floor( fract( h * 17.0 ) * 4.0 ) ) * 0.25, q.y / room.y );
    col = texture2D( lkInterior, iuv ).rgb * 0.8;
  } else if ( d.y > 0.0 ) {
    float strip = step( abs( fract( q.x / 1.2 ) - 0.5 ), 0.09 ) * step( 0.15, fract( q.z / 1.5 ) );
    col = wall * 0.55;
    lightRow = strip * step( 0.35, fract( h * 3.0 ) );
  } else {
    float chk = step( 0.5, fract( ( floor( q.x / 0.4 ) + floor( q.z / 0.4 ) ) * 0.5 ) );
    col = mix( vec3( 0.36, 0.3, 0.24 ), vec3( 0.5, 0.45, 0.38 ), chk );
  }
  float sunIn = exp( - dep * 2.3 );
  float lamp = 0.18 + 0.25 * step( 0.35, fract( h * 3.0 ) );
  lkRoom = col * ( lamp + 0.55 * sunIn ) * vec3( 1.0, 0.93, 0.82 ) + lightRow * vec3( 1.3, 1.15, 0.9 );
  // Staub und Wischspuren auf der Scheibe.
  float dust = texture2D( lookNoise, vLookUv / 2.3 ).g * 0.6 + texture2D( lookNoise, vLookUv * vec2( 2.0, 0.3 ) ).r * 0.4;
  float low = 1.0 - smoothstep( 0.0, 0.7, fract( vLookUv.y / room.y ) * room.y );
  diffuseColor.rgb = vec3( 0.05 ) + vec3( 0.22, 0.2, 0.17 ) * smoothstep( 0.5, 0.95, dust ) * ( 0.25 + 0.6 * low );
  lkRoom *= vColor.rgb * ( 1.0 - 0.35 * smoothstep( 0.5, 0.95, dust ) );
  lkRough = 0.09 + 0.22 * smoothstep( 0.45, 0.9, dust );
  lkNxy = ( texture2D( lookNoise, vLookUv / 5.0 ).rg - 0.5 ) * 0.035;
}
`;

function buildMaterial(id: LookId, patch: SurfacePatch): MeshStandardMaterial {
  const spec = SPECS[id];
  if (spec) return surfaceMaterial(id, { ...spec, ...patch[id] });
  switch (id) {
    case 'glass': {
      const m = flatMaterial(id, { rough: 0.1, surface: GLASS_SURFACE, pars: 'uniform sampler2D lkInterior;', uniforms: { lkInterior: { value: createInteriorTexture() } } });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lkRoom;');
      };
      return m;
    }
    case 'dark':
      return flatMaterial(id, { rough: 0.95 });
    case 'wire': {
      const m = flatMaterial(id, { rough: 0.6 });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        // Ferne Kabel bleiben gut ein Pixel breit, sonst flimmern sie in Fahrt.
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          {
            vec4 rm = modelViewMatrix * vec4( transformed, 1.0 );
            float px = 2.0 * max( 0.0, - rm.z ) / ( projectionMatrix[ 1 ][ 1 ] * lookView.y );
            transformed += normalize( objectNormal ) * clamp( 0.5 * px - 0.012, 0.0, 0.09 );
            vThin = clamp( 0.03 / max( 0.5 * px, 0.001 ), 0.3, 1.0 );
          }`).replace('#include <common>', '#include <common>\nuniform vec2 lookView;\nvarying float vThin;');
        // Was dicker gezeichnet wird, als es ist, wird im selben Maß blasser.
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;')
          .replace('exp( - lookFogDensity * lookFogDensity * lkD * lkD );', 'vThin * exp( - lookFogDensity * lookFogDensity * lkD * lkD );');
      };
      return m;
    }
    case 'coat': {
      // Anstrich oder Bitumenflicken auf einem Boden: Rand franst aus, innen stellenweise abgewetzt, die Fugen darunter bleiben zu ahnen.
      // uv läuft 0 bis 1 über die Fläche.
      const m = flatMaterial(id, {
        rough: 0.7,
        surface: /* glsl */ `
          {
            vec2 q = min( vLookUv, 1.0 - vLookUv );
            float n1 = texture2D( lookNoise, vLookP.xz / 6.1 ).g;
            float n2 = texture2D( lookNoise, vLookP.xz / 1.3 + 0.21 ).r;
            float n3 = texture2D( lookNoise, vLookP.zx / 0.37 ).a;
            float roll = texture2D( lookNoise, vec2( vLookP.x / 0.5, vLookP.z / 7.0 ) ).b;
            float d = min( q.x, q.y ) + ( n2 - 0.5 ) * 0.035 + ( n3 - 0.5 ) * 0.012;
            float body = smoothstep( 0.012, 0.03, d );
            float worn = smoothstep( 0.44, 0.66, n1 * 0.5 + n2 * 0.32 + n3 * 0.18 );
            diffuseColor.rgb = vColor.rgb * ( 0.84 + 0.2 * roll + 0.14 * n3 );
            // Bitumen bleibt geschlossen, Anstrich wetzt sich ab.
            float light = smoothstep( 0.05, 0.16, vColor.g );
            diffuseColor.a = body * mix( mix( 0.62, 0.86, light ), mix( 0.5, 0.22, light ), worn );
            lkRough = 0.72;
            lkNxy = vec2( 0.0 );
          }`,
      });
      m.transparent = true;
      m.depthWrite = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -2;
      return m;
    }
    case 'edge': {
      // Kantenabrieb als dünner Streifen auf Ledges: hell, unregelmäßig, mit Wachs in der Mitte.
      const m = flatMaterial(id, {
        rough: 0.4,
        surface: /* glsl */ `
          {
            float across = vLookUv.y; // 0 aussen (Kante) bis 1 innen
            float n1 = texture2D( lookNoise, vec2( vLookUv.x / 1.7, across * 0.3 ) ).g;
            float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.23, across * 0.7 ) ).a;
            // Gestrichener Randstreifen mit sauberer Kante, zur Kante hin blank gerutscht, stellenweise abgeplatzt.
            float aw = fwidth( across );
            float a = 1.0 - smoothstep( 0.94 - aw, 0.97 + aw, across + ( n2 - 0.5 ) * 0.03 );
            float chip = smoothstep( 0.6, 0.74, n1 * 0.55 + n2 * 0.45 ) * smoothstep( 0.1, 0.4, across );
            diffuseColor.rgb = vColor.rgb * ( 0.8 + 0.3 * n1 + 0.1 * n2 ) * mix( 1.0, 0.82, across );
            diffuseColor.a = a * ( 0.93 - 0.55 * chip );
            lkRough = mix( 0.62, 0.34, a );
            lkNxy = vec2( 0.0 );
          }`,
      });
      m.transparent = true;
      m.depthWrite = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      m.polygonOffsetUnits = -4;
      return m;
    }
    case 'nosing': {
      // Stahlwinkel: uv.y 0 bis 0,075 Flanke (Lack, abgeplatzt), darüber blank gefahrene Oberseite.
      const m = flatMaterial(id, {
        rough: 0.4,
        pars: 'float lkMetal;',
        surface: /* glsl */ `
          {
            float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.3, vLookUv.y * 2.0 ) ).g;
            float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.27, vLookUv.y * 6.0 ) ).a;
            float worn = smoothstep( 0.058, 0.078, vLookUv.y + ( n1 - 0.5 ) * 0.012 + ( n2 - 0.5 ) * 0.022 );
            vec3 paint = vec3( 0.62, 0.33, 0.05 ) * ( 0.8 + 0.4 * n1 );
            paint = mix( paint, vec3( 0.22, 0.1, 0.055 ), smoothstep( 0.62, 0.72, n2 * 0.75 + n1 * 0.25 ) * 0.8 );
            diffuseColor.rgb = mix( paint, vec3( 0.84, 0.76, 0.63 ), worn );
            lkMetal = 0.6 * worn;
            lkRough = mix( 0.52, 0.33 + 0.14 * n2, worn );
            lkNxy = vec2( 0.0 );
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;');
      };
      return m;
    }
    case 'lip':
    case 'lipPipe': {
      // Anschlussprofil (rails.ts): was nach oben zeigt, ist warm blank gerieben, alles andere fast schwarz.
      const m = flatMaterial(id, {
        rough: 0.4,
        pars: 'float lkMetal;',
        surface: /* glsl */ `
          {
            float up = normalize( vLookN ).y;
            float n1 = texture2D( lookNoise, vec2( vLookUv.x / 1.9, vLookUv.y * 1.7 ) ).g;
            float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.24, vLookUv.y * 5.0 ) ).a;
            // uv.y ab 2: blank gefahrene Oberkante an Flanke und Stirn.
            float hell = max( smoothstep( 0.12, 0.42, up + ( n1 - 0.5 ) * 0.1 ), step( 1.99, vLookUv.y ) );
            diffuseColor.rgb = mix( vec3( 0.062, 0.041, 0.029 ) * ( 0.7 + 0.6 * n1 ), vec3( 0.93, 0.74, 0.46 ) * ( 0.86 + 0.16 * n1 + 0.1 * n2 ), hell ) * vColor.rgb;
            lkMetal = 0.12 * hell;
            lkRough = mix( 0.72, 0.36 + 0.14 * n2, hell );
            lkNxy = vec2( 0.0 );
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;');
        // Fern wächst die Hülse wie das Rohr darunter mit, sonst käme es durch.
        if (id === 'lipPipe') shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          {
            vec4 rm = modelViewMatrix * vec4( transformed, 1.0 );
            float px = 2.0 * max( 0.0, - rm.z ) / ( projectionMatrix[ 1 ][ 1 ] * lookView.y );
            transformed += normalize( objectNormal ) * max( 0.0, 1.5 * px - 0.04 );
          }`).replace('#include <common>', '#include <common>\nuniform vec2 lookView;');
      };
      return m;
    }
    case 'rail':
    case 'coping': {
      // Lack mit blank gefahrenem Scheitel; uv.x läuft längs, die Weltnormale zeigt den Scheitel.
      const lack = id === 'rail' ? 'vec3( 0.66, 0.31, 0.035 )' : 'vec3( 0.36, 0.33, 0.28 )';
      const m = flatMaterial(id, {
        rough: 0.45,
        pars: 'float lkMetal;',
        surface: /* glsl */ `
          {
            float up = normalize( vLookN ).y;
            float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.9, vLookUv.y * 1.3 ) ).g;
            float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.31, vLookUv.y * 5.0 ) ).a;
            float worn = smoothstep( 0.62, 0.9, up + ( n1 - 0.5 ) * 0.42 + ( n2 - 0.5 ) * 0.2 );
            float chip = smoothstep( 0.72, 0.8, n2 * 0.55 + n1 * 0.45 ) * ( 1.0 - worn );
            vec3 paint = ${lack} * ( 0.82 + 0.36 * n1 );
            diffuseColor.rgb = mix( paint, vec3( 0.86, 0.79, 0.68 ), worn );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.09, 0.05 ), chip * 0.8 );
            lkMetal = 0.72 * worn;
            lkRough = mix( 0.46 + 0.2 * chip, 0.3 + 0.14 * n2, worn );
            lkNxy = vec2( 0.0, ( n2 - 0.5 ) * 0.12 );
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;');
        // Mindestbreite am Bildschirm: ein Rohr fällt nie unter 2,6 Pixel.
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          {
            vec4 rm = modelViewMatrix * vec4( transformed, 1.0 );
            float px = 2.0 * max( 0.0, - rm.z ) / ( projectionMatrix[ 1 ][ 1 ] * lookView.y );
            transformed += normalize( objectNormal ) * max( 0.0, 1.3 * px - 0.04 );
          }`).replace('#include <common>', '#include <common>\nuniform vec2 lookView;');
      };
      return m;
    }
    case 'glow': {
      // Birne, Lampion, Leuchtschrift: Vertexfarbe ist die Leuchtdichte.
      const m = flatMaterial(id, { rough: 0.6 });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * ( 0.75 + 0.35 * abs( normalize( vLookN ).y ) );\ndiffuseColor.rgb *= 0.4;');
      };
      return m;
    }
    case 'halo': {
      // Lichthof: alle vier Ecken liegen im Mittelpunkt, der Shader zieht sie zur Kamera hin auf. normal.x = Radius in m.
      const m = new ShaderMaterial({
        name: 'look:halo', vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, uniforms: { lookFogDensity: LOOK.lookFogDensity },
        vertexShader: /* glsl */ `
          varying vec2 vQ;
          varying vec3 vC;
          varying float vD;
          void main() {
            vQ = uv;
            vC = color;
            vec4 p = modelViewMatrix * vec4( position, 1.0 );
            vD = - p.z;
            p.xy += uv * normal.x;
            p.z += 0.12;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vQ;
          varying vec3 vC;
          varying float vD;
          uniform float lookFogDensity;
          void main() {
            float r = length( vQ );
            float a = max( 0.0, 1.0 - r );
            float f = exp( - lookFogDensity * lookFogDensity * vD * vD ) * smoothstep( 1.0, 4.0, vD );
            gl_FragColor = vec4( vC * ( 0.5 * a * a * a + 0.5 * pow( a, 9.0 ) ) * f, 0.0 );
          }`,
      });
      m.userData.look = true;
      return m as unknown as MeshStandardMaterial;
    }
    case 'schildC':
    case 'schildP':
    case 'maleC':
    case 'maleP':
    case 'schildB':
    case 'maleB':
    case 'sign':
    case 'wear':
    case 'decal': {
      const cut = id !== 'sign' && !id.startsWith('schild');
      const m = flatMaterial(id, {
        rough: 0.55,
        pars: 'uniform sampler2D lkAtlas;',
        uniforms: { lkAtlas: { value: id.endsWith('C') ? createPlaceAtlas('canggu') : id.endsWith('P') ? createPlaceAtlas('phangan') : id.endsWith('B') ? createBaliAtlas() : createArtAtlas(id === 'sign' ? 'sign' : 'decal') } },
        surface: /* glsl */ `
          {
            vec4 s = texture2D( lkAtlas, vLookUv );
            float n1 = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 1.9 ).g;
            float n2 = texture2D( lookNoise, vec2( vLookP.x + vLookP.z, vLookP.y * 0.2 ) / 2.2 ).r;
            diffuseColor.rgb = s.rgb * vColor.rgb * ( 0.82 + 0.3 * n1 ) * mix( 1.0, 0.8, smoothstep( 0.55, 0.85, n2 ) );
            ${cut ? 'diffuseColor.a = s.a * ( 0.72 + 0.28 * smoothstep( 0.2, 0.42, n1 ) );' : ''}
            lkRough = ${cut ? '0.8' : '0.5'};
            lkNxy = vec2( 0.0 );
          }`,
      });
      if (cut) {
        m.transparent = true;
        m.depthWrite = false;
        m.polygonOffset = true;
        m.polygonOffsetFactor = -3;
        m.polygonOffsetUnits = -6;
      }
      return m;
    }
    case 'leaf':
    case 'leafT': {
      const m = flatMaterial(id, {
        rough: 0.62,
        side: DoubleSide,
        alpha: 0.42,
        pars: 'uniform sampler2D lkAtlas;',
        uniforms: { lkAtlas: { value: id === 'leaf' ? createFoliageAtlas() : createTropicAtlas() } },
        surface: /* glsl */ `
          {
            vec4 s = texture2D( lkAtlas, vLookUv );
            diffuseColor = vec4( s.rgb * vColor.rgb, s.a );
            lkRough = 0.6;
            lkNxy = vec2( 0.0 );
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        // Leichter Wind: hohe Kronen mehr, Gras weniger.
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          {
            float amp = clamp( position.y * 0.0045, 0.006, 0.075 );
            float ph = dot( position.xz, vec2( 0.9, 0.7 ) );
            transformed.xz += amp * vec2( sin( lookTime * 1.7 + ph ) + 0.4 * sin( lookTime * 4.1 + ph * 3.0 ), 0.6 * sin( lookTime * 1.3 + ph * 1.4 ) );
            transformed.y += amp * 0.35 * sin( lookTime * 2.3 + ph * 2.0 );
          }`).replace('#include <common>', '#include <common>\nuniform float lookTime;');
        // Durchscheinen: Gegenlicht färbt die Blätter gelbgrün.
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
          .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          {
            float back = max( 0.0, - dot( normal, directionalLights[ 0 ].direction ) );
            float vis = 1.0;
            #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
              vis = mix( 0.35, 1.0, lookSunVis );
            #endif
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.05, 1.15, 0.45 ) * directionalLights[ 0 ].color * back * 0.24 * vis;
          }
          #endif`);
      };
      return m;
    }
    case 'hill':
    case 'hillGreen':
      return flatMaterial(id, {
        rough: 0.95,
        surface: /* glsl */ `
          {
            vec2 hp = vLookP.xz;
            float n1 = texture2D( lookNoise, hp / 160.0 ).g;
            float n2 = texture2D( lookNoise, ( hp + vLookP.y * 1.7 ) / 38.0 ).r;
            float n3 = texture2D( lookNoise, ( hp + vLookP.y * 1.3 ) / 13.0 ).a;
            float shrub = smoothstep( 0.46, 0.6, n2 * 0.5 + n3 * 0.4 + n1 * 0.15 );
            diffuseColor.rgb = mix( ${id === 'hill' ? 'vec3( 0.5, 0.39, 0.24 ), vec3( 0.13, 0.15, 0.07 )' : 'vec3( 0.17, 0.23, 0.07 ), vec3( 0.045, 0.085, 0.028 )'}, shrub * 0.86 ) * vColor.rgb * ( 0.8 + 0.4 * n3 );
            lkRough = 0.96;
            lkNxy = ( vec2( n3, n2 ) - 0.5 ) * 0.9;
          }`,
      });
    case 'bambooPole':
      // Einzelnes Rohr: uv.x läuft längs, alle 34 cm ein Knoten.
      return flatMaterial(id, {
        rough: 0.5,
        surface: /* glsl */ `
          {
            float s = fract( vLookUv.x / 0.34 );
            float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.1, vLookUv.y * 1.4 ) ).g, n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.9, vLookUv.y * 9.0 ) ).a;
            float aw = fwidth( vLookUv.x / 0.34 );
            float node = ( 1.0 - smoothstep( 0.03, 0.05 + aw, abs( s - 0.5 ) ) ) * ( 1.0 - smoothstep( 0.3, 0.9, aw ) );
            diffuseColor.rgb = vColor.rgb * ( 0.72 + 0.4 * n1 + 0.16 * n2 ) * mix( vec3( 1.0 ), vec3( 0.42, 0.36, 0.3 ), node );
            lkRough = 0.42 + 0.3 * n1;
            lkNxy = vec2( 0.0 );
          }`,
      });
    case 'paddy':
      // Geflutetes Reisfeld: Schlamm unter einem ruhigen Wasserspiegel.
      return flatMaterial(id, {
        rough: 0.07,
        surface: /* glsl */ `
          {
            vec2 p = vLookP.xz;
            float n1 = texture2D( lookNoise, p / 5.3 ).g, n2 = texture2D( lookNoise, p / 0.9 ).r;
            diffuseColor.rgb = vec3( 0.075, 0.062, 0.038 ) * ( 0.7 + 0.6 * n1 ) * vColor.rgb;
            lkRough = 0.05 + 0.1 * smoothstep( 0.55, 0.8, n1 );
            lkNxy = ( texture2D( lookNoise, p / 1.9 + lookTime * 0.013 ).rg - 0.5 ) * 0.05 + ( n2 - 0.5 ) * 0.01;
          }`,
        pars: 'uniform float lookTime;',
      });
    case 'sea': {
      // Meer: vColor.r = Tiefe in m, vColor.g = Abstand zur Wasserlinie in m, vColor.b = 1 im ruhigen Hafen, uv = Meter.
      const m = flatMaterial(id, {
        rough: 0.1,
        pars: 'uniform float lookTime;\nuniform vec3 lookSeaShallow;',
        surface: /* glsl */ `
          {
            vec2 p = vLookP.xz;
            float t = lookTime, depth = vColor.r, shore = vColor.g;
            float dist = length( vLookP - cameraPosition );
            vec4 a = texture2D( lookNoise, p / 23.0 + vec2( 0.011, 0.017 ) * t );
            vec4 b = texture2D( lookNoise, p.yx / 6.7 + vec2( - 0.02, 0.013 ) * t );
            vec4 c = texture2D( lookNoise, p / 1.7 + vec2( 0.05, - 0.03 ) * t );
            float sand = 1.0 - smoothstep( 0.0, 0.55, depth );
            vec3 col = mix( lookSeaShallow, lookSea.rgb, 1.0 - exp( - depth * 0.42 ) );
            col = mix( col, col * vec3( 1.5, 1.3, 1.0 ) + vec3( 0.05, 0.04, 0.02 ), sand * 0.7 );
            col *= 0.82 + 0.36 * a.g;
            // Riff- und Seegrasflecken im flachen Wasser.
            col *= 1.0 - 0.45 * smoothstep( 0.52, 0.7, texture2D( lookNoise, p / 41.0 + 0.3 ).r ) * smoothstep( 0.4, 1.4, depth ) * ( 1.0 - smoothstep( 4.0, 9.0, depth ) );
            // Brandung: Schaumkämme laufen auf die Wasserlinie zu und zerfallen dahinter.
            float ph = shore / 11.0 + t * 0.11 + ( a.r - 0.5 ) * 1.6;
            float w = fract( ph );
            float crest = smoothstep( 0.0, 0.05, w ) * ( 1.0 - smoothstep( 0.07, 0.42, w ) );
            float lace = smoothstep( 0.42, 0.62, b.g * 0.55 + c.a * 0.45 + crest * 0.24 );
            float surf = ( 1.0 - 0.92 * vColor.b ) * crest * lace * ( 1.0 - smoothstep( 10.0, 26.0, shore + ( a.b - 0.5 ) * 16.0 ) );
            float swash = - 1.1 * vColor.b + 1.6 + 1.1 * sin( t * 0.7 + a.b * 9.0 ) + ( b.r - 0.5 ) * 2.0;
            float edge = ( 1.0 - smoothstep( swash - 0.5, swash + 0.25, shore ) ) * smoothstep( 0.3, 0.55, c.r * 0.5 + b.g * 0.5 + 0.12 );
            float cap = smoothstep( 0.74, 0.8, a.g * 0.45 + b.r * 0.55 ) * smoothstep( 40.0, 90.0, shore ) * ( 1.0 - smoothstep( 90.0, 220.0, dist ) ) * 0.4;
            float foam = clamp( surf + edge * 0.9 + cap, 0.0, 1.0 );
            diffuseColor.rgb = mix( col, vec3( 0.86, 0.89, 0.88 ), foam );
            float far = smoothstep( 20.0, 220.0, dist );
            lkRough = mix( mix( 0.07 + 0.1 * vColor.b, 0.3, far ), 0.8, foam );
            lkNxy = ( ( a.rg - 0.5 ) * 0.34 + ( b.rg - 0.5 ) * 0.3 * ( 1.0 - far ) + ( c.rg - 0.5 ) * 0.2 * ( 1.0 - smoothstep( 5.0, 45.0, dist ) ) ) * mix( 1.0, 0.55, far ) * ( 1.0 - 0.72 * vColor.b );
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        // In der Ferne geht die Fläche in dieselbe Meerfarbe über, die der Himmel unter dem Horizont zeigt.
        shader.fragmentShader = shader.fragmentShader.replace('lookHaze( lkV / max( lkD, 1e-3 ) ), lkF );', 'lookSeaFar( lkV / max( lkD, 1e-3 ) ), lkF );');
      };
      return m;
    }
    case 'fall':
      return createFall();
    case 'dunst':
      return createDunst();
    case 'welle':
      return createWelle();
    case 'woge':
      return createWoge();
    default:
      if (istDruck(id)) return flatMaterial(id, druckOpts(id));
      throw new Error(`look: kein Material für ${id}`);
  }
}

/** Grobe Albedo je Material für den Abprall-Bake; tinted = mit Vertexfarbe malnehmen. */
export function roughAlbedo(id: string, patch: SurfacePatch = {}): { color: Color; tinted: boolean } {
  const spec = SPECS[id as LookId];
  if (spec) return { color: new Color(patch[id as LookId]?.tint ?? spec.tint), tinted: spec.tinted ?? false };
  if (id === 'sea' || id === 'paddy') return { color: new Color(0.03, 0.08, 0.08), tinted: false };
  if (id === 'glass' || id === 'dark') return { color: new Color(0.03, 0.03, 0.03), tinted: false };
  return { color: new Color(0.7, 0.7, 0.7), tinted: true };
}

export function createLookMaterials(patch: SurfacePatch = {}): LookMaterialSet {
  ensureNoise();
  const cache = new Map<LookId, MeshStandardMaterial>();
  let env: Texture | null = null;
  let envI = 1;
  const apply = (m: MeshStandardMaterial): void => {
    if (!m.isMeshStandardMaterial) return;
    m.envMap = env;
    m.envMapIntensity = envI;
  };
  return {
    all: cache,
    get(id) {
      let m = cache.get(id);
      if (!m) {
        m = buildMaterial(id, patch);
        apply(m);
        cache.set(id, m);
      }
      return m;
    },
    setEnvironment(e, i) {
      if (e === env && i === envI) return;
      env = e;
      envI = i;
      for (const m of cache.values()) apply(m);
    },
    bilder() {
      const alle = new Set<Texture>();
      for (const m of cache.values()) for (const u of Object.values(eigene.get(m) ?? {})) if ((u.value as Texture | null)?.isTexture) alle.add(u.value as Texture);
      return alle;
    },
    dispose() {
      for (const m of cache.values()) m.dispose();
      cache.clear();
    },
  };
}
