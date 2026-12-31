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
  RepeatWrapping, ShaderMaterial, type MeshDepthMaterial, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, type Side, type WebGLProgramParametersWithUniforms,
} from 'three';
import { createGrainTexture, createNoiseTexture } from './noise';
import { LOOK, SKY_GLSL, VOLUME_GLSL } from './shared';
import { TEX, type TexInfo, type TexSet } from './texData';
import { createArtAtlas, createFoliageAtlas, createInteriorTexture, createTropicAtlas } from './art';
import { createPlaceAtlas } from './ortKunst';
import { createBaliAtlas } from './ortKunstBali';
import { LOGE_FLAECHE, LOGE_PARS } from './loge';
import { FASSADE_FLAECHE, FASSADE_PARS, fassadenArt, istFassadenStoff } from './fassade';
import { laubSchatten } from './fundus';
import { druckBelag, druckOpts, istBelag, istDruck, type DruckId } from './druck';
import { KARST, KARST_LAUB } from './karst';
import { createDunst, createFall, createWelle, createWoge } from './wasser';
import { abgehakt, fehltNoch, gebraucht, gibtEs, holeBild, spaeter } from '../render/holen';
import { BODEN, BODEN_FLAECHE, BODEN_PARS, bodenWerte, type Boden } from './boden';

export type LookId =
  | 'concFloor' | 'concSlope' | 'concWall' | 'concRaw' | 'sidewalk' | 'asphalt' | 'lot'
  | 'stucco' | 'brick' | 'brickPaint' | 'tileWall' | 'corr' | 'corrRust' | 'shutter' | 'planks' | 'steel' | 'galv' | 'paint'
  | 'roofTar' | 'paver' | 'deck' | 'roofTile' | 'dirt' | 'bark' | 'cloth' | 'glass' | 'dark' | 'rail' | 'coping' | 'wear' | 'wire'
  | 'nosing' | 'lip' | 'lipPipe' | 'sign' | 'decal' | 'leaf' | 'facA' | 'facB' | 'facC' | 'facD' | 'facE' | 'loge' | 'hill' | 'edge' | 'coat'
  // Tropen
  | 'sand' | 'sandsaum' | 'paras' | 'cobble' | 'limestone' | 'lavaStone' | 'grass' | 'mossWall' | 'teak' | 'teakDeck' | 'bambooPole' | 'weave' | 'bamboo' | 'thatch' | 'coralConc' | 'coralGround' | 'palmTrunk'
  | 'leafT' | 'hillGreen' | 'paddy' | 'sea'
  // Orte: Selbstleuchtendes, Lichthof, Schilder (deckend) und Malerei (ausgestanzt) je Ort (ortKunst.ts)
  | 'glow' | 'mondball' | 'halo' | 'schildC' | 'maleC' | 'schildP' | 'maleP'
  // Ubud und Uluwatu: Schilder und Malerei (ortKunstBali.ts), fallendes Wasser und Dunst (wasser.ts)
  | 'schildB' | 'maleB' | 'fall' | 'dunst' | 'welle'
  // Befahrbare Riesenwelle (wasser.ts)
  | 'woge'
  // Gescannte Böden, Stoffe, Metalle (tools/fundus/boeden.py)
  | 'marmor' | 'marmorWand' | 'mosaik' | 'granit' | 'parkett' | 'dielen' | 'samt' | 'teppich' | 'schiefer' | 'ziegel' | 'putz' | 'teer' | 'estrich' | 'halle' | 'becken' | 'garage' | 'riffel' | 'tartan' | 'gehplatten' | 'gummi' | 'rasen'
  | 'strich' | 'anstrich' | 'messing' | 'chrom' | 'guss' | 'lack' | 'fiber' | 'dunkelglas' | 'wasser'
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
  /** Schmutz, Ruß oder Moos am Fuß von Wänden: Höhe des Bodens, Höhe des Saums, Stärke, Farbe. */
  readonly sockel?: readonly [number, number, number, string];
  /** Haarrisse in Böden und Rampen, in denen Moos, Teer oder Schmutz sitzt: Stärke, Farbe, Rauheit. */
  readonly adern?: readonly [number, string, number];
  /** Stehendes Wasser: laufende Wellen statt der Reliefs aus dem Bild. */
  readonly wasser?: boolean;
  /** Nässe nach einem Schauer auf Böden, 0 bis 1: feuchte Bahnen und flache Pfützen, in denen sich die Lichter spiegeln. */
  readonly nass?: number;
  /** Kleinigkeiten auf ebenen Böden (boden.ts); false = keine. */
  readonly boden?: Boden | false;
  /** Wasserfahnen vom Scan an Wänden, 0 bis 1. */
  readonly leck?: number;
  /** Gerechneter Anstrich auf dem Belag: ändert a (Farbe), rough und nxy. */
  readonly farbe?: string;
  readonly farbePars?: string;
  readonly uniforms?: Record<string, { value: unknown }>;
  readonly side?: Side;
  /** Echte Tiefe des Reliefs in m (Höhenbild <satz>_h.jpg): Fugen liegen tiefer, verdecken sich und werfen Schatten. */
  readonly tiefe?: number;
  /** Bretter: Streckung in Faserrichtung und Reihen je Kachel. Jede Bohle bekommt ihren eigenen Ton, eine offene Fuge und graue Wetterseite. */
  readonly bohlen?: readonly [number, number];
  /** Mauerwerk: zieht und staucht das Bild langsam in der Länge (Kacheln), damit kein Stein genau wiederkehrt. */
  readonly zieh?: number;
}

export type SurfacePatch = Partial<Record<LookId, Partial<Spec>>>;

/** Gealterter Putz: nachgestrichene Flächen, Haarrisse, an wenigen Stellen ist er bis auf den Ziegel abgeplatzt. */
const ALTPUTZ = /* glsl */ `{
  a *= vColor.rgb;
  if ( ! lkFloor && abs( lkGn.y ) < 0.5 ) {
    float px = length( fwidth( pl ) ), nah = 1.0 - smoothstep( 0.02, 0.09, px );
    vec2 ze = floor( pl / vec2( 5.3, 3.1 ) ), zf = ( fract( pl / vec2( 5.3, 3.1 ) ) - 0.5 ) * vec2( 5.3, 3.1 );
    float h = lkHash( ze ), d = max( abs( zf.x - h * 2.0 + 1.0 ) - 0.6 - h * 1.3, abs( zf.y ) - 0.5 - 0.7 * fract( h * 7.0 ) ) + ( mC.g - 0.5 ) * 0.1;
    a *= 1.0 + ( fract( h * 13.0 ) - 0.42 ) * 0.26 * step( 0.55, fract( h * 29.0 ) ) * ( 1.0 - smoothstep( 0.0, 0.03 + px, d ) );
    float e = 0.006, v0 = mB.r, vx = texture2D( lookNoise, pl / 11.0 + 0.37 + vec2( e, 0.0 ) ).r, vy = texture2D( lookNoise, pl / 11.0 + 0.37 + vec2( 0.0, e ) ).r;
    float ri = abs( v0 - 0.5 ) / max( length( vec2( vx - v0, vy - v0 ) ) / ( e * 11.0 ), 0.004 ) + ( mC.a - 0.5 ) * 0.03;
    float riss = ( 1.0 - smoothstep( 0.002, 0.007 + px * 0.8, abs( ri ) ) ) * min( 1.0, 0.012 / max( px, 0.004 ) ) * smoothstep( 0.44, 0.56, mA.g );
    a *= 1.0 - 0.5 * riss;
    // Abgeplatzt: Ziegel mit Fugen, hell gebrochene Kante oben, Schatten unter der Putzkante
    float pm = mA.b * 0.5 + mB.g * 0.34 + mC.b * 0.16, pk = pm - 0.7 - 0.035 * smoothstep( 1.2, 4.5, vLookP.y ), ab = smoothstep( 0.0, 0.006 + 0.1 * px, pk );
    if ( pk > - 0.02 ) {
      vec2 zg = pl / vec2( 0.25, 0.075 ); zg.x += 0.5 * mod( floor( zg.y ), 2.0 );
      vec2 zq = min( fract( zg ), 1.0 - fract( zg ) ) * vec2( 0.25, 0.075 );
      float fu = mix( 1.0 - smoothstep( 0.004, 0.009 + px * 0.5, min( zq.x, zq.y ) ), 0.25, 1.0 - nah ), zh = lkHash( floor( zg ) + 5.0 );
      vec3 zi = mix( mix( vec3( 0.21, 0.085, 0.05 ), vec3( 0.3, 0.14, 0.085 ), zh ), vec3( 0.27, 0.24, 0.2 ), fu ) * ( 0.75 + 0.5 * mC.r );
      float kante = 1.0 - smoothstep( 0.0, 0.03, abs( pk ) );
      a = mix( a * ( 1.0 + 0.16 * kante * ( 1.0 - ab ) ), mix( zi, a * 0.62, 0.42 ) * ( 1.0 - 0.4 * kante ), ab );
      rough = mix( rough, 0.95, ab );
      nxy = mix( nxy, ( vec2( zh, fract( zh * 9.0 ) ) - 0.5 ) * 0.3, ab );
    }
  }
}`;

/** Grasdach: Lagen übereinander, jede wirft Schatten auf die untere, dazu Halme, verwitterte Bahnen und Moos auf der Oberseite. */
const GRASDACH = /* glsl */ `{
  a *= vColor.rgb;
  float px = length( fwidth( vLookUv ) ), nah = 1.0 - smoothstep( 0.04, 0.2, px );
  float auf = dFdx( vLookUv.y ) * dFdx( vLookP.y ) + dFdy( vLookUv.y ) * dFdy( vLookP.y ) < 0.0 ? - 1.0 : 1.0;
  vec4 halm = texture2D( lookNoise, vLookUv * vec2( 3.1, 0.23 ) ), fein = texture2D( lookNoise, vLookUv * vec2( 11.0, 0.7 ) + 0.4 );
  float fr = fract( auf * vLookUv.y / 0.46 + ( halm.r - 0.5 ) * 0.7 + ( mB.g - 0.5 ) * 0.5 );
  float lage = 0.34 * smoothstep( 0.55, 0.97, fr ) * ( 1.0 - smoothstep( 0.97, 1.0, fr ) ), lippe = ( 1.0 - smoothstep( 0.0, 0.22, fr ) ) * 0.24;
  a *= 1.0 + ( lippe - lage * 1.7 ) * ( 0.35 + 0.65 * nah );
  a *= 1.0 + ( ( halm.g - 0.5 ) * 0.7 + ( fein.r - 0.5 ) * 0.8 * nah ) * 0.9;
  a = mix( a, vec3( dot( a, vec3( 0.36, 0.46, 0.18 ) ) ) * vec3( 1.0, 0.97, 0.9 ), 0.55 * smoothstep( 0.42, 0.62, mA.g ) );
  float moos = smoothstep( 0.54, 0.68, mB.b * 0.6 + mA.r * 0.4 + ( fein.g - 0.5 ) * 0.12 ) * smoothstep( 0.35, 0.7, lkGn.y );
  a = mix( a, a * vec3( 0.62, 0.78, 0.36 ), moos * 0.8 );
  nxy += vec2( ( halm.b - 0.5 ) * 0.9, auf * ( lippe * 2.0 - lage ) ) * nah;
}`;

/**
 * Chrome hält auf dem Mac nur rund 96 Kombinationen aus Shader und Zustand vor. Braucht ein Bild mehr, legt der Grafikprozess fast alle in JEDEM
 * Bild neu an (gemessen: 40 bis 55 % seiner Rechenzeit). Deshalb teilen sich ähnliche Stoffe einen Shader: Zahlen und Schalter sind Uniforms,
 * nur teure Zusätze (Fugen, Risse, Relief, Nässe, Bodendetails) bleiben eigene Fassungen. Zählen: tools/zustaende.mjs.
 */
const ART_PARS = '\nuniform int lkArt;\n';
/** Vier dünne Schichten über einem Untergrund, lkArt wählt: 0 betretene Farbe, 1 Lack im Freien, 2 gerollter Anstrich, 3 Fahrbahnmarkierung. */
const ANSTRICHE = /* glsl */ `{
  if ( lkArt == 0 ) { // paint
  a *= vColor.rgb;
    if ( lkFloor ) {
      // Feine Körner nur aus der Nähe: Von weitem sähe man, dass sie sich wiederholen
      float nah = exp( - distance( vLookP, cameraPosition ) / 7.0 );
      float korn = mix( 0.5, texture2D( lookNoise, pl / 0.43 ).a, nah ) * 0.32 + mix( mC.g, texture2D( lookNoise, pl / 1.7 ).g, 0.35 + 0.65 * nah ) * 0.34 + mB.r * 0.48;
      float fk = mix( 0.5, texture2D( lookNoise, pl / 0.13 ).r, nah ), hw = smoothstep( 0.4, 0.6, min( vColor.r, min( vColor.g, vColor.b ) ) );
      float ab = max( 0.8 * smoothstep( 0.56, 0.78, korn * 0.8 + fk * 0.2 ), hw * max( smoothstep( 0.52, 0.64, korn * 0.66 + fk * 0.34 ), 0.6 * smoothstep( 0.42, 0.62, fk * 0.6 + mC.b * 0.4 ) ) );
      a = mix( a * ( 0.84 + 0.26 * mC.a - 0.12 * hw ), mix( a * 0.5, vec3( 0.25, 0.23, 0.2 ), 0.45 + 0.35 * hw ) * ( 0.75 + 0.5 * mC.r ), ab * mix( 0.62, 0.72, hw ) );
      rough += 0.12 + 0.14 * ab;
    }
  } else if ( lkArt == 1 ) { // lack
    float ob = smoothstep( 0.35, 0.95, lkGn.y ), korn = texture2D( lookNoise, vLookP.xz / 0.9 + vLookP.y * 0.13 ).g, q = vLookP.x + vLookP.z;
    float staub = ob * smoothstep( 0.36, 0.66, korn * 0.55 + mC.r * 0.45 );
    a *= vColor.rgb;
    float hell = dot( a, vec3( 0.3, 0.55, 0.15 ) );
    a = mix( a, mix( vec3( hell ), vec3( 0.34, 0.32, 0.28 ), 0.35 ), 0.24 * staub );
    float lauf = ( 1.0 - ob ) * smoothstep( 0.54, 0.76, texture2D( lookNoise, vec2( q / 0.83, vLookP.y / 9.0 ) ).r * 0.7 + mC.g * 0.3 );
    a *= 1.0 - 0.2 * lauf;
    rough += 0.26 * staub + 0.12 * lauf;
  } else if ( lkArt == 2 ) { // anstrich
    float korn = texture2D( lookNoise, pl / 0.43 ).a * 0.3 + texture2D( lookNoise, pl / 1.7 ).g * 0.34 + mB.r * 0.5;
    float ab = smoothstep( 0.56, 0.66, korn ), matt = smoothstep( 0.42, 0.6, korn );
    vec3 f = mix( vColor.rgb, vec3( dot( vColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ), 0.2 + 0.16 * matt );
    vec3 grund = vec3( 0.4, 0.365, 0.31 ) * ( 0.8 + 0.4 * mC.r );
    a *= mix( f * ( 0.56 + 0.26 * mC.a ), grund, ab * 0.8 );
    rough += 0.1 * ab - 0.08 * ( 1.0 - matt );
  } else { // strich
    float korn = texture2D( lookNoise, pl / 0.41 ).a * 0.5 + texture2D( lookNoise, pl / 1.9 ).g * 0.32 + mB.r * 0.36;
    float ab = smoothstep( 0.53, 0.78, korn ), grau = smoothstep( 0.3, 0.6, mB.a );
    vec3 f = mix( vColor.rgb, vec3( dot( vColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ), 0.16 );
    a *= mix( f * ( 0.72 + 0.2 * grau ), mix( f * 0.4, vec3( 0.12, 0.118, 0.115 ), 0.6 ), ab * 0.86 );
    rough += 0.2 * ab;
  }
  // Lackierte Dinge aus der Nähe: wolkiger Glanz, feine Kratzer, Schmutz an der Unterseite, wenige Abplatzer mit Rand. Fern wie bisher
  float da = distance( vLookP, cameraPosition );
  if ( da < 30.0 && ( lkArt == 1 || ( lkArt == 0 && ! lkFloor ) ) ) {
    float nahe = 1.0 - smoothstep( 13.0, 30.0, da ), fein = 1.0 - smoothstep( 5.0, 15.0, da );
    vec4 w1 = texture2D( lookNoise, pl / 0.93 ), w2 = texture2D( lookNoise, pl.yx * vec2( 0.55, 5.3 ) );
    float kratz = smoothstep( 0.62, 0.7, w2.r ) * fein, rand = texture2D( lookNoise, pl / 0.27 ).a * 0.46 + w1.a * 0.29 + mB.g * 0.25, ab = smoothstep( 0.64, 0.655, rand ) * fein, dick = dot( a, vec3( 0.3, 0.6, 0.1 ) );
    a *= 1.0 + nahe * ( 0.24 * ( w1.r - 0.5 ) + 0.16 * ( mC.b - 0.5 ) - 0.2 * smoothstep( 0.1, 0.9, - lkGn.y ) );
    a = mix( a, mix( a + 0.05, a * 0.55, smoothstep( 0.12, 0.4, dick ) ), 0.26 * kratz );
    a = mix( a * ( 1.0 + 0.16 * fein * smoothstep( 0.62, 0.64, rand ) ), mix( a * 0.6, vec3( 0.15, 0.125, 0.105 ) * ( 0.7 + 0.6 * w1.g ), smoothstep( 0.02, 0.14, dick ) ), 0.68 * ab );
    rough = clamp( rough + nahe * ( 0.34 * ( w1.b - 0.5 ) + 0.14 * kratz + 0.3 * ab ), 0.05, 1.0 );
  }
}`;

const SPECS: Partial<Record<LookId, Spec>> = {
  concFloor: { set: 'conc_smooth', tile: 4.6, tint: '#c6bcaa', contrast: 0.9, rough: 0.76, roughVar: 0.6, normal: 0.45, macro: 0.26, antiTile: true, joints: [4, 3, 0.011], wear: 0.85 },
  paver: { set: 'conc_warm', tile: 2.1, tint: '#a98672', contrast: 0.85, rough: 0.8, roughVar: 0.5, normal: 0.7, macro: 0.2, antiTile: true, joints: [0.6, 0.6, 0.009], wear: 0.6 },
  deck: { set: 'planks', tile: 2, bohlen: [1.5, 12], tiefe: 0.012, tint: '#a18a6e', contrast: 1.0, rough: 0.74, roughVar: 0.5, normal: 0.9, macro: 0.2, wear: 0.4 },
  concSlope: { set: 'conc_smooth', tile: 5, tint: '#d2c9b8', contrast: 0.9, rough: 0.78, roughVar: 0.5, normal: 0.9, macro: 0.22, antiTile: true, joints: [4, 3, 0.012], streaks: 0.55, wear: 0.35 },
  concWall: { set: 'conc_smooth', tile: 3.8, tint: '#c0b5a2', contrast: 0.95, rough: 0.84, roughVar: 0.4, normal: 0.9, macro: 0.2, joints: [2.5, 1.5, 0.01], streaks: 0.75 },
  concRaw: { set: 'conc_smooth', tile: 3.8, tint: '#c4b9a6', contrast: 0.95, rough: 0.84, roughVar: 0.4, normal: 1, macro: 0.18, streaks: 0.7, tinted: true },
  sidewalk: { set: 'conc_warm', tile: 2.4, tint: '#cfc3ae', contrast: 0.75, rough: 0.82, roughVar: 0.4, normal: 0.6, macro: 0.16, antiTile: true, joints: [1.8, 1.2, 0.01], wear: 0.55 },
  asphalt: { set: 'asphalt', tile: 2.2, tint: '#6c6a66', contrast: 1.0, rough: 0.86, roughVar: 0.5, normal: 0.9, macro: 0.24, antiTile: true, crack: 'asphalt_crack', wear: 0.6 },
  lot: { set: 'asphalt', tile: 2.2, tint: '#7a7772', contrast: 1.0, rough: 0.88, roughVar: 0.4, normal: 0.9, macro: 0.3, antiTile: true, crack: 'asphalt_crack', wear: 0.4 },
  stucco: { set: 'stucco', tile: 1.6, tint: '#ffffff', contrast: 1.0, rough: 0.86, roughVar: 0.4, normal: 1.1, macro: 0.17, antiTile: true, streaks: 0.7, farbe: ALTPUTZ },
  brick: { set: 'brick', tile: 2.6, tiefe: 0.014, tint: '#a5684d', contrast: 0.95, rough: 0.86, roughVar: 0.4, normal: 1.0, macro: 0.16, streaks: 0.25, tinted: true },
  brickPaint: { set: 'brick_paint', tile: 1.5, tint: '#ffffff', contrast: 1.0, rough: 0.72, roughVar: 0.5, normal: 1.0, macro: 0.12, streaks: 0.4, tinted: true },
  tileWall: { set: 'tile', tile: 1.2, tint: '#ffffff', contrast: 0.32, rough: 0.28, roughVar: 0.8, normal: 0.7, macro: 0.08, tinted: true },
  corr: { set: 'corr', tile: 2.2, tint: '#ffffff', contrast: 0.7, rough: 0.55, roughVar: 0.7, normal: 1.2, macro: 0.12, streaks: 0.35, tinted: true },
  corrRust: { set: 'corr', tile: 2.4, tint: '#a08a76', contrast: 0.9, rough: 0.72, roughVar: 0.5, normal: 1.1, macro: 0.1, tinted: true },
  shutter: { set: 'shutter', tile: 1.9, tint: '#ffffff', contrast: 0.55, rough: 0.52, roughVar: 0.6, normal: 1.0, macro: 0.1, streaks: 0.3, tinted: true },
  planks: { set: 'planks', tile: 1.5, tiefe: 0.012, tint: '#ffffff', contrast: 0.9, rough: 0.76, roughVar: 0.5, normal: 1.0, macro: 0.14, tinted: true },
  steel: { set: 'paintmetal', tile: 1.8, tint: '#ffffff', contrast: 0.35, rough: 0.5, roughVar: 0.4, normal: 0.35, macro: 0.08, streaks: 0.2, tinted: true },
  paint: { set: 'stucco_old', tile: 2.2, tint: '#ffffff', contrast: 0.7, rough: 0.5, roughVar: 0.4, normal: 0.5, macro: 0.08, tinted: true,
    // Liegende Farbe ist betreten: matter, fleckig, an Stellen durchgescheuert,
    farbe: ANSTRICHE, farbePars: ART_PARS, uniforms: { lkArt: { value: 0 } } },
  galv: { set: 'galv', tile: 1.4, tint: '#a9a69e', contrast: 0.55, rough: 0.44, roughVar: 0.6, normal: 0.4, metal: 0.75, macro: 0.08, tinted: true },
  roofTar: { set: 'asphalt', tile: 1.7, tint: '#90877a', contrast: 0.75, rough: 0.88, roughVar: 0.4, normal: 0.6, macro: 0.3, antiTile: true, joints: [9, 1.02, 0.014], wear: 0.7, cells: 0.3 },
  roofTile: { set: 'rooftile', tile: 1.7, tiefe: 0.03, tint: '#b2694a', contrast: 0.8, rough: 0.8, roughVar: 0.4, normal: 1.2, macro: 0.2, tinted: true },
  dirt: { set: 'dirt', tile: 3.4, tint: '#a98f6d', contrast: 0.9, rough: 0.95, roughVar: 0.2, normal: 1.1, macro: 0.3, antiTile: true },
  bark: { set: 'bark', tile: 0.8, tint: '#92806a', contrast: 0.9, rough: 0.92, roughVar: 0.2, normal: 1.2, macro: 0.2, tinted: true },
  cloth: { set: 'samt', tile: 0.8, tint: '#ffffff', contrast: 0.45, rough: 0.88, roughVar: 0.2, normal: 0.6, macro: 0.14, tinted: true, side: DoubleSide },
  // Tropen. sand: heller Strand oder schwarzer Vulkansand, je nach tint der Bildwelt. paras: gesägter Naturstein (Mauern, Platten).
  sand: { set: 'sand', tile: 3.2, tint: '#dcc9a4', contrast: 1.5, rough: 0.92, roughVar: 0.3, normal: 0.9, macro: 0.3, antiTile: true, tinted: true,
    // Trittspuren: je Zelle eine flache, gedrehte Mulde mit dunklem Grund; in der Ferne laufen sie aus
    farbe: /* glsl */ `{
  a *= vColor.rgb;
  if ( lkFloor ) {
    vec2 g = vLookP.xz / 0.46, c = floor( g ), f = fract( g ) - 0.5;
    float h = lkHash( c ), w = h * 6.28, nah = exp( - distance( vLookP, cameraPosition ) / 16.0 );
    f -= ( vec2( fract( h * 17.0 ), fract( h * 41.0 ) ) - 0.5 ) * 0.36;
    f = mat2( cos( w ), - sin( w ), sin( w ), cos( w ) ) * f * vec2( 1.0, 2.1 );
    float d = length( f ), da = step( fract( h * 91.0 ), 0.3 + 0.55 * smoothstep( 0.4, 0.6, mB.g ) );
    a *= 1.0 - 0.3 * da * nah * ( 1.0 - smoothstep( 0.1, 0.3, d ) );
    nxy += f * da * nah * 5.0 * smoothstep( 0.05, 0.2, d ) * ( 1.0 - smoothstep( 0.24, 0.33, d ) );
  }
}` },
  paras: { set: 'paras', tile: 3.4, tiefe: 0.014, tint: '#a0978a', contrast: 0.5, rough: 0.84, roughVar: 0.4, normal: 0.9, macro: 0.3, streaks: 0.6, wear: 0.7, tinted: true },
  cobble: { set: 'cobble', tile: 1.9, tiefe: 0.02, tint: '#8f887b', contrast: 0.85, rough: 0.82, roughVar: 0.5, normal: 0.6, macro: 0.24, wear: 0.5, tinted: true },
  limestone: { set: 'rock', tile: 4.6, tint: '#c8bda6', contrast: 1.15, rough: 0.92, roughVar: 0.3, normal: 1.5, macro: 0.34, antiTile: true, streaks: 0.9, tinted: true,
    // Felswand: gebänderte Schichten mit tiefen Lagerfugen, senkrechte Klüfte, auf den Absätzen Staub und Bewuchs
    farbe: /* glsl */ `{
  a *= vColor.rgb;
  float w = 1.0 - smoothstep( 0.55, 0.9, abs( lkGn.y ) );
  float g = vLookP.y + ( mB.g - 0.5 ) * 2.6 + ( mC.r - 0.5 ) * 0.5, q = vLookP.x + vLookP.z + ( mB.b - 0.5 ) * 3.0, sch = g / 1.15 + 0.35 * sin( g * 1.7 );
  float l = floor( sch ), u = fract( sch ), px = fwidth( vLookP.y ) + 0.02, h = lkHash( vec2( l, 3.0 ) );
  float fuge = 1.0 - smoothstep( 0.02, 0.1 + px, u ), kante = smoothstep( 0.72, 1.0, u );
  float k = q / ( 1.6 + 2.2 * h ) + h * 9.0, kl = ( 1.0 - smoothstep( 0.0, 0.05 + px * 0.5, min( fract( k ), 1.0 - fract( k ) ) ) ) * step( 0.35, lkHash( vec2( floor( k + 0.5 ), l ) ) );
  a *= mix( vec3( 1.0 ), mix( vec3( 0.74, 0.7, 0.66 ), vec3( 1.18, 1.1, 0.96 ), h ) * ( 1.0 - 0.62 * max( fuge, 0.8 * kl ) ) * ( 1.0 + 0.16 * kante ), w );
  nxy.y += w * ( 1.3 * kante - 1.6 * fuge );
  // Wo gefahren wird, ist der Fels glatt gelaufen: feine Poren statt fingertiefer Rinnen
  float glatt = smoothstep( 0.78, 0.985, abs( lkGn.y ) );
  nxy *= 1.0 - 0.5 * glatt; a = mix( a, diffuse * vColor.rgb * ( 0.84 + 0.34 * mB.r ), 0.3 * glatt );
  float moos = smoothstep( 0.52, 0.7, mB.a * 0.5 + mC.g * 0.5 ) * smoothstep( 0.55, 0.95, u ) * w;
  a = mix( a, vec3( 0.13, 0.15, 0.06 ) * ( 0.6 + 0.8 * mC.b ), 0.6 * moos );
  // Karsttürme draußen: Das feine Relief klingt ab, sonst funkelt es gegen die Sonne; dafür breite Regenläufer
  float weit = smoothstep( 45.0, 110.0, distance( vLookP, cameraPosition ) );
  nxy *= 1.0 - 0.85 * weit;
  a *= mix( 1.0, mix( 0.62, 1.32, smoothstep( 0.36, 0.62, texture2D( lookNoise, vec2( ( vLookP.x + vLookP.z ) / 13.0, vLookP.y / 80.0 ) ).g ) ), weit * w );
${KARST}}` },
  lavaStone: { set: 'volcanic', tile: 1.8, tiefe: 0.03, tint: '#5d544c', contrast: 0.9, rough: 0.92, roughVar: 0.3, normal: 1.1, macro: 0.2, streaks: 0.3, tinted: true },
  grass: { set: 'grass', tile: 2.2, tint: '#626b3a', contrast: 0.55, rough: 0.9, roughVar: 0.3, normal: 1.0, macro: 0.42, antiTile: true, tinted: true },
  mossWall: { set: 'mossrock', tile: 2.2, tiefe: 0.05, zieh: 0.16, tint: '#8a8368', contrast: 1.0, rough: 0.86, roughVar: 0.4, normal: 1.3, macro: 0.36, tinted: true,
    // Alte Mauer: Steine aus verschiedenen Brüchen, feuchte Stellen mit Moospelz, trockene mit hellen Flechten. Die Flecken laufen gegen die Kachel und verdecken sie
    farbe: /* glsl */ `{
  a *= vColor.rgb;
  float w = 1.0 - smoothstep( 0.5, 0.85, abs( lkGn.y ) ), l = dot( a, vec3( 0.3, 0.55, 0.15 ) );
  vec2 q = vec2( vLookP.x + vLookP.z, vLookP.y );
  vec4 n1 = texture2D( lookNoise, q / vec2( 7.3, 5.1 ) ), n2 = texture2D( lookNoise, q / vec2( 1.9, 1.3 ) + 0.37 );
  a *= mix( vec3( 1.0 ), mix( vec3( 0.66, 0.68, 0.72 ), vec3( 1.34, 1.22, 1.04 ), smoothstep( 0.34, 0.66, n1.r * 0.65 + n2.b * 0.35 ) ), w );
  float moos = smoothstep( 0.55, 0.68, n1.g * 0.6 + n2.r * 0.4 ) * w, trocken = smoothstep( 0.56, 0.7, n1.b * 0.6 + n2.g * 0.4 ) * w * ( 1.0 - moos );
  a = mix( a, vec3( 0.07, 0.095, 0.022 ) * ( 0.45 + 5.0 * l + 0.5 * n2.a ), 0.72 * moos );
  a = mix( a, vec3( l ) * vec3( 1.42, 1.38, 1.2 ), 0.6 * trocken );
  rough = mix( rough, 0.96, moos );
}` },
  teak: { set: 'teak', tile: 1.7, tiefe: 0.012, tint: '#ffffff', contrast: 0.75, rough: 0.7, roughVar: 0.5, normal: 0.9, macro: 0.16, wear: 0.4, tinted: true },
  teakDeck: { set: 'teak', tile: 2.5, bohlen: [1.9, 16], tiefe: 0.012, tint: '#a98660', contrast: 0.7, rough: 0.74, roughVar: 0.5, normal: 0.9, macro: 0.24, wear: 0.6, tinted: true },
  weave: { set: 'weave', tile: 1.1, tint: '#ffffff', contrast: 0.95, rough: 0.8, roughVar: 0.4, normal: 1.0, macro: 0.14, streaks: 0.3, tinted: true },
  bamboo: { set: 'bamboo', tile: 1.2, tint: '#ffffff', contrast: 0.9, rough: 0.6, roughVar: 0.5, normal: 1.0, macro: 0.12, tinted: true },
  thatch: { set: 'thatch', farbe: GRASDACH, tile: 1.9, tiefe: 0.05, tint: '#ffffff', contrast: 1.0, rough: 0.96, roughVar: 0.2, normal: 1.5, macro: 0.3, antiTile: false, tinted: true },
  coralConc: { set: 'coral', tile: 2.6, tint: '#cdc4b0', contrast: 0.7, rough: 0.9, roughVar: 0.4, normal: 0.9, macro: 0.2, antiTile: true, streaks: 0.7, tinted: true },
  coralGround: { set: 'coralground', tile: 3, tint: '#a58a69', contrast: 0.8, rough: 0.92, roughVar: 0.3, normal: 0.9, macro: 0.26, antiTile: true, tinted: true },
  palmTrunk: { set: 'palmbark', tile: 0.9, tint: '#ffffff', contrast: 0.8, rough: 0.9, roughVar: 0.3, normal: 1.1, macro: 0.14, tinted: true },
  // Innenböden: glatt, mit weitem Spiel in der Rauheit, damit sich Fenster und Lampen darin brechen.
  marmor: { set: 'marmor', tile: 3.2, tint: '#ffffff', contrast: 0.7, rough: 0.2, roughVar: 0.35, normal: 0.45, macro: 0.1, wear: 0.35, tinted: true },
  marmorWand: { set: 'marmor', tile: 2.6, tint: '#ffffff', contrast: 0.7, rough: 0.42, roughVar: 0.4, normal: 0.6, macro: 0.12, streaks: 0.35, tinted: true },
  mosaik: { set: 'terrazzo', tile: 2, tint: '#ffffff', contrast: 0.5, rough: 0.24, roughVar: 0.5, normal: 0.5, macro: 0.1, wear: 0.4, tinted: true },
  granit: { set: 'granit', tile: 2.4, tint: '#ffffff', contrast: 0.8, rough: 0.2, roughVar: 0.5, normal: 0.5, macro: 0.12, wear: 0.35, tinted: true },
  parkett: { set: 'parkett', tile: 2, tint: '#ffffff', contrast: 0.95, rough: 0.33, roughVar: 0.8, normal: 0.7, macro: 0.16, wear: 0.4, tinted: true },
  dielen: { set: 'dielen', tile: 2.2, tiefe: 0.008, tint: '#ffffff', contrast: 0.95, rough: 0.42, roughVar: 0.7, normal: 0.8, macro: 0.16, wear: 0.4, tinted: true },
  samt: { set: 'samt', tile: 0.9, tint: '#ffffff', contrast: 0.9, rough: 0.92, roughVar: 0.2, normal: 0.9, macro: 0.22, tinted: true, side: DoubleSide },
  teppich: { set: 'teppich', tile: 1.6, tint: '#ffffff', contrast: 0.5, rough: 0.95, roughVar: 0.1, normal: 1.2, macro: 0.26, wear: 0.5, antiTile: true, tinted: true },
  schiefer: { set: 'schiefer', tile: 2.4, tint: '#ffffff', contrast: 0.9, rough: 0.7, roughVar: 0.5, normal: 1.2, macro: 0.2, tinted: true },
  ziegel: { set: 'ziegel', tile: 1.7, tiefe: 0.016, tint: '#ffffff', contrast: 1, rough: 0.86, roughVar: 0.4, normal: 1.2, macro: 0.24, streaks: 0.6, tinted: true },
  putz: { set: 'putz', tile: 2.8, tint: '#ffffff', contrast: 0.8, rough: 0.86, roughVar: 0.4, normal: 1, macro: 0.18, streaks: 0.6, antiTile: true, farbe: ALTPUTZ },
  teer: { set: 'asphalt_fein', tile: 2.4, tint: '#ffffff', contrast: 1, rough: 0.62, roughVar: 0.9, normal: 1, macro: 0.34, antiTile: true, wear: 0.9, tinted: true },
  estrich: { set: 'abgenutzt', tile: 3, tint: '#ffffff', contrast: 1, rough: 0.36, roughVar: 0.9, normal: 0.6, macro: 0.3, antiTile: true, wear: 0.9, tinted: true },
  halle: { set: 'halle', tile: 4.2, tint: '#ffffff', contrast: 0.85, rough: 0.42, roughVar: 1.1, normal: 0.8, macro: 0.4, antiTile: true, wear: 1, tinted: true },
  becken: { set: 'tile', tile: 1.5, tint: '#8cc4ca', contrast: 0.6, rough: 0.4, roughVar: 0.9, normal: 0.7, macro: 0.3, streaks: 0.6, wear: 0.7 },
  garage: { set: 'garage', tile: 3.6, tint: '#ffffff', contrast: 0.9, rough: 0.42, roughVar: 1, normal: 0.7, macro: 0.34, antiTile: true, joints: [6, 4.5, 0.014], wear: 1, tinted: true },
  riffel: { set: 'riffel', tile: 1.1, tint: '#ffffff', contrast: 0.7, rough: 0.42, roughVar: 0.7, normal: 1.1, metal: 0.8, macro: 0.2, tinted: true },
  tartan: { set: 'asphalt_fein', tile: 0.55, tint: '#ffffff', contrast: 0.55, rough: 0.88, roughVar: 0.3, normal: 0.45, macro: 0.2, antiTile: true, joints: [6, 1.4, 0.006], wear: 0.7, cells: 0.08, tinted: true },
  gehplatten: { set: 'gehplatten', tile: 3, tiefe: 0.016, tint: '#ffffff', contrast: 0.9, rough: 0.66, roughVar: 0.7, normal: 0.9, macro: 0.24, wear: 0.6, tinted: true },
  gummi: { set: 'gummi', tile: 2, tint: '#ffffff', contrast: 0.7, rough: 0.7, roughVar: 0.5, normal: 1, macro: 0.14, wear: 0.6, tinted: true },
  rasen: { set: 'grass', tile: 1.5, tint: '#ffffff', contrast: 0.52, rough: 0.86, roughVar: 0.3, normal: 1.2, macro: 0.4, antiTile: true, tinted: true },
  // Fahrbahnmarkierung: Farbe, die in Fahrspuren und an den Rändern bis auf den Belag abgefahren ist
  strich: { set: 'asphalt_fein', tile: 1.6, tint: '#ffffff', contrast: 0.45, rough: 0.6, roughVar: 0.6, normal: 0.6, macro: 0.2, tinted: true,
    farbe: ANSTRICHE, farbePars: ART_PARS, uniforms: { lkArt: { value: 3 } } },
  // Farbige Bahn auf Beton: deckend gerollt, in den Fahrspuren, an Fugen und auf den Graten bis auf den hellen Beton abgetreten
  anstrich: { set: 'conc_worn', tile: 2.6, tint: '#ffffff', contrast: 0.7, rough: 0.74, roughVar: 0.5, normal: 0.8, macro: 0.24, tinted: true,
    farbe: ANSTRICHE, farbePars: ART_PARS, uniforms: { lkArt: { value: 2 } } },
  // Metalle und Lacke
  messing: { set: 'conc_smooth', tile: 1.3, tint: '#ffffff', contrast: 0.3, rough: 0.27, roughVar: 0.5, normal: 0.12, metal: 1, macro: 0.12, tinted: true },
  chrom: { set: 'conc_smooth', tile: 1.3, tint: '#ffffff', contrast: 0.25, rough: 0.16, roughVar: 0.4, normal: 0.15, metal: 1, macro: 0.06, tinted: true },
  guss: { set: 'conc_worn', tile: 1.6, tint: '#ffffff', contrast: 0.5, rough: 0.55, roughVar: 0.8, normal: 0.7, metal: 0.72, macro: 0.3, streaks: 0.6, tinted: true },
  lack: { set: 'stucco_old', tile: 2.4, tint: '#ffffff', contrast: 0.2, rough: 0.2, roughVar: 0.3, normal: 0.08, metal: 0.1, macro: 0.05, tinted: true,
    // Draußen gealtert: obenauf Staub und Sonnenbleiche, an den Flanken feine Schmutzläufer, der Glanz bricht fleckig,
    farbe: ANSTRICHE, farbePars: ART_PARS, uniforms: { lkArt: { value: 1 } } },
  fiber: { set: 'stucco_old', tile: 1.4, tint: '#ffffff', contrast: 0.45, rough: 0.36, roughVar: 0.5, normal: 0.3, macro: 0.14, streaks: 0.4, tinted: true },
  dunkelglas: { set: 'paintmetal', tile: 3, tint: '#ffffff', contrast: 0.1, rough: 0.07, roughVar: 0.12, normal: 0.05, macro: 0.04, joints: [2.4, 1.6, 0.03], cells: 0.3, tinted: true },
  wasser: { set: 'paintmetal', tile: 5, tint: '#ffffff', contrast: 0.08, rough: 0.03, roughVar: 0.05, normal: 0.4, macro: 0.1, wasser: true, tinted: true },
  facA: { set: 'fac_a', tile: 14, tint: '#b39d86', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facB: { set: 'fac_b', tile: 14, tint: '#a9a49c', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facC: { set: 'fac_c', tile: 16, tint: '#c4b699', contrast: 0.75, rough: 0.7, roughVar: 0.9, normal: 0.5, macro: 0.1, tinted: true },
  facE: { set: 'fac_a', tile: 14, tint: '#b39d86', tinted: true },
  facD: { set: 'fac_d', tile: 18, tint: '#7f97a4', contrast: 0.8, rough: 0.25, roughVar: 0.9, normal: 0.3, macro: 0.1, tinted: true },
};

/** Was ohne Angabe der Bildwelt auf den Böden liegt und wie stark Wände Wasserfahnen tragen. */
const BODEN_VORGABE: Partial<Record<LookId, Boden>> = {
  asphalt: BODEN.strasse, lot: BODEN.strasse, teer: BODEN.strasse, garage: BODEN.halle, estrich: BODEN.halle, halle: BODEN.halle, concFloor: BODEN.gehweg, sidewalk: BODEN.gehweg, gehplatten: BODEN.gehweg, paver: BODEN.gehweg,
  roofTar: BODEN.dach, paras: BODEN.garten, cobble: BODEN.garten, grass: BODEN.garten, rasen: BODEN.garten, dirt: BODEN.garten, sand: BODEN.strand, coralGround: BODEN.strand, teakDeck: BODEN.garten, tartan: BODEN.schulhof,
  marmor: BODEN.saal, granit: BODEN.saal, mosaik: BODEN.saal, parkett: BODEN.saal, dielen: BODEN.stadtgarten, deck: BODEN.stadtgarten, teppich: BODEN.saal, gummi: BODEN.saal,
};
/** Wie stark ein feuchter oder polierter Boden sein Umfeld zeigt: Asphalt, Beton und Holz schlucken mehr als Stein. */
const SPIEGELKRAFT: Partial<Record<LookId, number>> = {
  asphalt: 0.7, lot: 0.7, teer: 0.7, roofTar: 0.7, garage: 0.6, estrich: 0.6, halle: 0.6, concFloor: 0.55, sidewalk: 0.55, gehplatten: 0.6, paver: 0.6,
  parkett: 0.62, dielen: 0.6, deck: 0.6, teakDeck: 0.6, marmor: 0.78, granit: 0.78, mosaik: 0.85,
};
const LECK_VORGABE: Partial<Record<LookId, number>> = { concWall: 0.6, concRaw: 0.55, concFloor: 0.5, stucco: 0.4, putz: 0.4, coralConc: 0.6, paras: 0.5, brick: 0.35, ziegel: 0.4, brickPaint: 0.35 };

const base = (): string => {
  const b = import.meta.env?.BASE_URL ?? './';
  return `${b}tex/`;
};

const texCache = new Map<string, Texture>();
/** Alle geladenen Bilddateien, für das Aufräumen beim Kartenwechsel (scene.ts). */
export const lookBilddateien = (): Iterable<Texture> => texCache.values();
/** Eigene Uniforms je Material: Daraus liest bilder(), was eine Welt auf dem Grafikchip braucht. */
const eigene = new WeakMap<MeshStandardMaterial, Readonly<Record<string, { value: unknown }>>>();
const waiting = new Map<string, { value: Texture }[]>();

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
/** Mineralische Fotos ohne eigenes Muster: Sie dürfen in der Nähe noch einmal feiner aufliegen. */
/** Relief der Körnung je Bildsatz: Stärke, Kachel in m (46 Körner je Kachel). */
const KORN: Partial<Record<TexSet, readonly [number, number]>> = {
  asphalt: [1.2, 0.5], asphalt_fein: [1.1, 0.4], conc_smooth: [1.05, 0.34], conc_worn: [0.98, 0.36], conc_warm: [0.92, 0.34], coral: [1, 0.42], halle: [0.85, 0.34], garage: [0.8, 0.34], abgenutzt: [0.7, 0.34],
  paras: [0.95, 0.34], cobble: [0.7, 0.3], gehplatten: [0.95, 0.34], stucco: [0.55, 0.34], putz: [0.5, 0.34],
};
const FEIN: ReadonlySet<TexSet> = new Set<TexSet>(['conc_smooth', 'conc_worn', 'conc_warm', 'asphalt', 'asphalt_fein', 'garage', 'halle', 'abgenutzt', 'schliff', 'coral', 'stucco', 'stucco_old', 'putz', 'volcanic']);

function texUniform(set: TexSet, art: boolean | 'h'): { value: Texture } {
  const srgb = art === true, name = `${set}_${art === 'h' ? 'h' : srgb ? 'c' : 'n'}`;
  const u: { value: Texture } = { value: texCache.get(name) ?? blank(set, srgb) };
  if (texCache.has(name) || typeof Image === 'undefined') return u;
  lade(name, `${base()}${name}.jpg`, srgb, true, u);
  return u;
}

const fundusAdresse = (bild: string, srgb: boolean): string => `${base().replace(/tex\/$/, '')}fundus/${bild}_${srgb ? 'c' : 'n'}.webp`;
/** Bilder eines gescannten Gegenstands (fundus.ts): Farbe oder Normale, Rauheit und Metall. */
function fundusUniform(bild: string, srgb: boolean): { value: Texture } {
  const name = `fundus/${bild}_${srgb ? 'c' : 'n'}`, u: { value: Texture } = { value: texCache.get(name) ?? blank('conc_smooth', srgb) };
  if (!texCache.has(name) && typeof Image !== 'undefined') lade(name, fundusAdresse(bild, srgb), srgb, false, u);
  return u;
}

const klar = new DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); klar.needsUpdate = true;
/** Atlas der Bodendetails (boden.ts); bis er da ist, liegt nichts herum. */
function bodenUniform(name: string, srgb: boolean): { value: Texture } {
  const u: { value: Texture } = { value: texCache.get(name) ?? klar };
  if (!texCache.has(name) && typeof Image !== 'undefined') lade(name, `${base()}${name}.webp`, srgb, true, u);
  return u;
}

/** Kleine Fassungen (tools/tex-klein.py), solange die große noch unterwegs ist, und große, die erst mitten im Lauf ankommen (nachziehen.ts). */
const kleine = new Map<string, Texture | null>();
export interface Nachzug { readonly t: Texture; readonly fertig: () => void }
export const nachzuege: Nachzug[] = [];

function lade(name: string, adresse: string, srgb: boolean, flipY: boolean, u: { value: Texture }): void {
  const users = waiting.get(name), k = kleine.get(name);
  gebraucht(adresse);
  if (k) u.value = k;
  if (users) {
    users.push(u);
    return;
  }
  waiting.set(name, [u]);
  holeBild(adresse).then((img) => {
    const t = bildTextur(name, img, srgb, flipY), fertig = (): void => {
      texCache.set(name, t);
      for (const w of waiting.get(name) ?? []) w.value = t;
      waiting.delete(name);
      kleine.get(name)?.dispose();
      kleine.delete(name);
      abgehakt(adresse);
    };
    if (kleine.has(name)) nachzuege.push({ t, fertig }); else fertig();
  }, () => {
    console.warn(`look: Textur fehlt: ${name}`);
    waiting.delete(name);
    abgehakt(adresse);
  });
}

function bildTextur(name: string, img: HTMLImageElement, srgb: boolean, flipY: boolean): Texture {
  const t = new Texture(img);
  t.name = `look:${name}`;
  t.flipY = flipY;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 12;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Langsame Leitung: Was dieser Welt an großen Bildern noch fehlt, kommt erst halb so groß (ein Viertel der Daten), das große hat Zeit bis nach dem Start. */
export function nimmKleine(welt: string): void {
  for (const [name, users] of waiting) {
    const gross = `${base()}${name}.jpg`, klein = `${base()}klein/${name}.jpg`;
    if (kleine.has(name) || !fehltNoch(gross, welt) || !gibtEs(klein)) continue;
    kleine.set(name, null);
    spaeter(gross);
    gebraucht(klein);
    holeBild(klein).then((img) => {
      if (!kleine.has(name)) return;
      const t = bildTextur(name, img, name.endsWith('_c'), true);
      kleine.set(name, t);
      for (const w of users) w.value = t;
    }, () => undefined).finally(() => abgehakt(klein));
  }
}

let noise: DataTexture | null = null, koernung: DataTexture | null = null;
export function ensureNoise(): void {
  noise ??= createNoiseTexture();
  LOOK.lookNoise.value = noise;
  koernung ??= createGrainTexture();
  LOOK.lookKorn.value = koernung;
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
// Wie viel Dunst auf den Stoff kommt; Felsen im Meer bekommen weniger, denn das Wasser daneben verblasst auch kaum
float lkDunst = 1.0;
varying vec2 vLookUv;
varying vec3 vLookP;
varying vec3 vLookN;
uniform sampler2D lookNoise;
#ifdef LK_WASSER
uniform float lookTime;
#endif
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
uniform sampler2D lookKorn;
// Schalter, 0 = aus: Körnung (Stärke, Kachel), Vertexfarbe als Anstrich, feine zweite Lage, Bohlenreihen, Wasserfahnen, Sockel, Adern
uniform vec2 lkKorn;
uniform float lkSpiegel;
uniform float lkTint, lkFein, lkBohlen, lkZieh, lkLeck, lkFels;
uniform vec3 lkSockel, lkSockelC;
uniform vec2 lkAdern;
uniform vec3 lkAdernC;
#ifndef LK_BODEN
uniform sampler2D lkBodC;
#endif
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
float lkRough, lkSelbst = 1.0;
vec2 lkNxy;
#ifdef LK_TIEFE
uniform sampler2D lkHoe;
uniform float lkTief;
#endif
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
  // Fels hat keine klare Grenze zwischen Wand und Boden: dort laufen die Flecken schräg durch und reißen an keiner Kante ab
  vec2 pl = lkFels > 0.5 ? vLookP.xz + vLookP.y * vec2( 0.63, 0.77 ) : lkFloor ? vLookP.xz : vec2( vLookP.x + vLookP.z, vLookP.y );
  vec4 mA = texture2D( lookNoise, pl / 43.0 );
  vec4 mB = texture2D( lookNoise, pl / 11.0 + 0.37 );
  vec4 mC = texture2D( lookNoise, pl / 2.7 + 0.11 );
  vec2 uv1 = vLookUv / lkTile;
  uv1.x += lkZieh * ( sin( uv1.x * 0.83 + 0.9 * sin( uv1.y * 0.45 ) ) + 0.6 * sin( uv1.x * 2.07 + 0.4 ) );
  #ifdef LK_TIEFE
  // Relief: Der Blick läuft in acht Schritten durch das Höhenbild, dann drei Schritte zur Sonne für den Schatten in den Fugen.
  vec2 g0 = dFdx( uv1 ), g1 = dFdy( uv1 );
  float ht = 0.5, fern = distance( vLookP, cameraPosition ), nah = lkTief * ( 1.0 - smoothstep( 12.0, 24.0, fern ) );
  if ( nah > 0.0 && lookVorAn.x > 0.5 ) { // nur mit voller Bildkette, auf kleinen Stufen bleibt die Fläche glatt
    mat3 fr = lkFrame( vLookP - cameraPosition, lkGn, vLookUv );
    vec3 vt = normalize( cameraPosition - vLookP ) * fr, st = lookSunDir * fr;
    float lod = log2( max( length( g0 ), length( g1 ) ) * 512.0 ) - 1.0, h = 1.0, v = 1.0, hv = 1.0;
    vec2 dir = - vt.xy / max( vt.z, 0.22 ) * nah / lkTile, uvS = uv1;
    for ( int i = 1; i <= 8; i++ ) {
      v = h; hv = ht; h = 1.0 - float( i ) / 8.0;
      ht = textureLod( lkHoe, uvS + dir * ( 1.0 - h ), lod ).r;
      if ( ht >= h ) break;
    }
    float zu = max( ht - h, 0.0 ), vor = max( v - hv, 0.0 ), hoch = v == h ? h : mix( h, v, zu / max( zu + vor, 1e-3 ) );
    uv1 = uvS + dir * ( 1.0 - hoch );
    ht = min( ht, hoch );
    if ( st.z > 0.05 ) {
      vec2 sd = st.xy / max( st.z, 0.25 ) * nah / lkTile;
      float zz = 0.0;
      for ( int i = 1; i <= 3; i++ ) { float w = float( i ) / 3.0 * 0.6; zz = max( zz, textureLod( lkHoe, uv1 + sd * w, lod ).r - hoch - w ); }
      lkSelbst = 1.0 - smoothstep( 0.03, 0.2, zz ) * nah / lkTief;
    }
  }
  vec3 c = textureGrad( lkMap, uv1, g0, g1 ).rgb, n = textureGrad( lkNra, uv1, g0, g1 ).rgb;
  #else
  vec3 c = texture2D( lkMap, uv1 ).rgb;
  vec3 n = texture2D( lkNra, uv1 ).rgb;
  #endif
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
      // Von Hand vergossen: mal breit verlaufen, mal nur ein Strich, der Rand franst, ganze Stücke fehlen
      vec4 vg = texture2D( lookNoise, pl / 1.7 + float( i ) * 0.31 ), vf = texture2D( lookNoise, pl / 0.31 );
      dist += ( vf.r - 0.5 ) * 0.03 + ( mC.a - 0.5 ) * 0.02;
      float aaS = length( fwidth( pl ) ) * 0.7, br = 0.002 + 0.026 * smoothstep( 0.35, 0.7, vg.g );
      float sn = ( 1.0 - smoothstep( br, br + 0.007 + aaS, dist ) ) * min( 1.0, 0.02 / max( aaS, 0.01 ) ) * smoothstep( 0.5, 0.57, i == 0 ? mB.r : mA.r ) * smoothstep( 0.4, 0.5, vg.b ) * ( 0.55 + 0.75 * vf.g );
      sn = min( sn, 1.0 );
      a = mix( a, vec3( 0.16, 0.155, 0.16 ) / max( diffuse, vec3( 0.05 ) ) * 0.24, sn * 0.5 );
      rough = mix( rough, 0.5, sn );
      nxy *= 1.0 - 0.7 * sn;
    }
  }
  #endif
  a *= diffuse;
  #ifdef LK_TIEFE
  a *= mix( 1.0, 0.45 + 0.65 * smoothstep( 0.0, 0.6, ht ), nah / lkTief );
  #endif
  if ( lkBohlen > 0.0 ) {
    // Reihe für Reihe andere Bohlen: Ton, Vergrauung und Glanz wechseln, dazwischen eine offene dunkle Fuge
    float by = uv1.y * lkBohlen, rei = floor( by ), bf = abs( fract( by ) - 0.5 ) * lkTile.y / lkBohlen, px = fwidth( by ) * lkTile.y / lkBohlen;
    float bh = lkHash( vec2( rei, 3.0 ) ), stk = floor( uv1.x * 0.8 + bh * 5.0 ), b1 = lkHash( vec2( rei, stk ) ), b2 = fract( b1 * 17.0 ), weit = 1.0 - smoothstep( 0.05, 0.3, px );
    a *= 1.0 + ( b1 - 0.5 ) * 0.46 * weit;
    float gr = smoothstep( 0.25, 0.85, 0.55 * b2 + 0.45 * mB.r ) * 0.62;
    a = mix( a, vec3( dot( a, vec3( 0.36, 0.46, 0.18 ) ) ) * vec3( 1.04, 1.0, 0.95 ), gr );
    a *= 1.0 - 0.72 * smoothstep( 0.5 * lkTile.y / lkBohlen - 0.007 - px, 0.5 * lkTile.y / lkBohlen - 0.002, bf ) * min( 1.0, 0.012 / max( px, 0.004 ) );
    rough += ( b2 - 0.5 ) * 0.16 * weit;
    nxy += ( vec2( b1, b2 ) - 0.5 ) * 0.07 * weit;
  }
  // Makro: Helligkeit und ein Hauch warm gegen kalt.
  float macro = mA.r * 0.55 + mB.g * 0.45 - 0.5;
  a *= 1.0 + macro * 2.0 * lkB.x;
  a *= mix( vec3( 1.03, 1.0, 0.95 ), vec3( 0.97, 1.0, 1.04 ), smoothstep( 0.3, 0.7, mA.a * 0.3 + mA.g * 0.7 ) );
  #ifdef LK_RASEN
  {
    // Rasen: saftige und trockene Stellen, dazwischen kahle Erde und dichtere Büschel
    float tr = smoothstep( 0.4, 0.66, mA.r * 0.45 + mB.g * 0.55 ), kahl = smoothstep( 0.6, 0.72, mB.a * 0.6 + mC.r * 0.4 );
    a *= mix( vec3( 0.72, 0.93, 0.7 ), vec3( 1.3, 1.16, 0.74 ), tr ) * ( 0.84 + 0.32 * texture2D( lookNoise, pl / 0.73 ).g );
    a = mix( a, vec3( 0.16, 0.115, 0.07 ) * ( 0.7 + 0.6 * mC.g ), 0.6 * kahl );
  }
  #endif
  #ifdef LK_JOINTS
  {
    vec2 g = vLookUv / lkJoint.xy;
    vec2 cell = floor( g );
    vec2 f = ( 0.5 - abs( fract( g ) - 0.5 ) ) * lkJoint.xy;
    vec2 aa = max( fwidth( vLookUv ), vec2( 1e-4 ) );
    // Kanten brechen aus: die Fuge ist stellenweise breiter, an Ecken fehlt ein Stück
    vec4 kb = texture2D( lookNoise, pl / 0.37 );
    float alt = lkFloor ? min( 1.0, lkB.z + 0.25 ) * mix( 0.3, 1.0, smoothstep( 0.2, 0.6, lkA.y ) ) : 0.35;
    vec2 w = vec2( lkJoint.z * ( 0.5 + 1.2 * alt * smoothstep( 0.45, 0.9, kb.g * 0.6 + kb.a * 0.4 ) ) );
    vec2 ln = ( 1.0 - smoothstep( w - aa * 0.5, w + aa * 0.9, f ) ) * min( vec2( 1.0 ), w * 2.6 / aa );
    float joint = max( ln.x, ln.y );
    float h = lkHash( cell ), h2 = lkHash( cell + 17.3 ), h3 = lkHash( cell + 41.9 );
    if ( lkFloor ) {
      float ecke = 1.0 - smoothstep( 0.0, 0.012 + aa.x + aa.y, f.x + f.y - 0.1 * alt * smoothstep( 0.4, 0.8, kb.b ) * step( 0.55, h3 ) );
      // Jede zwölfte Platte ist gerissen, jede fünfzehnte wurde getauscht; alle liegen eine Spur schief
      vec2 m2 = ( fract( g ) - 0.5 ) * lkJoint.xy; float wi = h2 * 3.14;
      float riss = 1.0 - smoothstep( 0.002, 0.005 + 0.7 * max( aa.x, aa.y ), abs( dot( m2, vec2( cos( wi ), sin( wi ) ) ) + ( mC.r - 0.5 ) * 0.5 + ( kb.r - 0.5 ) * 0.1 ) );
      joint = max( joint, max( 0.8 * ecke, riss * 0.75 * alt * step( h3, 0.09 ) * min( 1.0, 0.012 / max( aa.x, aa.y ) ) ) );
      a *= 1.0 - 0.2 * alt * step( 0.935, h3 );
      nxy += ( vec2( h, h2 ) - 0.5 ) * 0.05 / max( lkA.w, 0.2 );
    }
    a *= 1.0 + ( h - 0.5 ) * lkJoint.w;
    a *= mix( vec3( 1.02, 1.0, 0.96 ), vec3( 0.98, 1.0, 1.03 ), h2 );
    float m = min( f.x, f.y );
    a *= 1.0 - 0.2 * ( 1.0 - smoothstep( 0.0, 0.16, m ) ) * smoothstep( 0.25, 0.7, mC.g );
    a = mix( a, a * ( lkFloor ? vec3( 0.44, 0.41, 0.37 ) : vec3( 0.3, 0.27, 0.24 ) ), joint * 0.92 );
    rough = rough * ( 1.0 + ( h2 - 0.5 ) * lkJoint.w * 2.4 );
    rough = mix( rough, 0.95, joint );
    vec2 s = sign( fract( g ) - 0.5 );
    vec2 bev = ( 1.0 - smoothstep( w, w + 0.016, f ) ) * step( aa, vec2( 0.02 ) );
    nxy += bev * s * 0.45 * ( 1.0 - ln );
  }
  #endif
  float feinL = 1.0;
  if ( lkFloor && lkB.z > 0.0 ) {
    // Körnung in Griffweite: Sand, Poren, feine Kratzer. Läuft nach acht Metern aus.
    float kn = exp( - distance( vLookP, cameraPosition ) / 6.0 );
    if ( lkFein > 0.5 ) {
    // Aus der Nähe trägt dasselbe Foto noch einmal, viermal feiner und verdreht: echte Poren und Kiesel statt Rauschflecken
    const mat2 fr4 = mat2( 0.788, 0.616, -0.616, 0.788 );
    vec2 uvF = fr4 * uv1 * 3.83 + 0.29;
    feinL = clamp( dot( texture2D( lkMap, uvF ).rgb, vec3( 0.333 ) ) / dot( lkMean, vec3( 0.333 ) ), 0.35, 1.7 );
    a *= mix( 1.0, feinL, 0.62 * kn );
    nxy += kn * 0.55 * ( ( texture2D( lkNra, uvF ).xy * 2.0 - 1.0 ) * fr4 );
    } else {
    vec4 ko = texture2D( lookNoise, mat2( 0.921, 0.391, -0.391, 0.921 ) * pl / 0.37 );
    a *= 1.0 + kn * smoothstep( 0.2, 0.6, lkA.y ) * 0.26 * ( ko.a - 0.5 );
    nxy += kn * ( ko.rg - 0.5 ) * 0.2 * smoothstep( 0.25, 0.6, lkA.y );
    }
  }
  float nahKorn = lkKorn.x > 0.0 ? min( 0.95, 1.12 - distance( vLookP, cameraPosition ) / 19.0 ) : 0.0;
  if ( nahKorn > 0.02 ) {
    // Echte Körnung: Jedes Korn hat eine Sonnen- und eine Schattenseite. In der Ferne mitteln die Mip-Stufen sie weg.
    vec4 kk = texture2D( lookKorn, mat2( 0.927, 0.375, -0.375, 0.927 ) * vLookUv / lkKorn.y );
    float abrieb = nahKorn * lkKorn.x * ( 0.45 + 1.1 * smoothstep( 0.35, 0.65, mC.a * 0.4 + mB.r * 0.6 ) );
    nxy += abrieb * ( ( kk.rg * 2.0 - 1.0 ) * mat2( 0.927, 0.375, -0.375, 0.927 ) );
    // Einzelne Quarzkörner sind glatt und blitzen im Gegenlicht
    rough -= 0.52 * nahKorn * smoothstep( 0.78, 0.95, kk.a );
    a *= 1.0 + abrieb * ( 0.55 * ( kk.b - 0.55 ) + 0.42 * ( kk.a - 0.47 ) );
  }
  if ( lkB.z > 0.0 && lkFloor ) {
    // Boden: Oelflecken, ausgetretene Bahnen, feine Rollspuren, Kaugummi.
    float blot = smoothstep( 0.62, 0.8, mB.g ) * smoothstep( 0.4, 0.7, mC.r );
    a *= 1.0 - 0.34 * lkB.z * blot;
    rough -= 0.16 * blot * lkB.z;
    vec2 sp = vec2( dot( vLookP.xz, vec2( 0.985, 0.17 ) ) / 9.0, dot( vLookP.xz, vec2( -0.17, 0.985 ) ) / 0.55 );
    float roll = smoothstep( 0.83, 0.93, texture2D( lookNoise, sp ).b ) * smoothstep( 0.45, 0.65, mB.a * 0.3 + mA.b * 0.7 );
    a *= 1.0 - 0.22 * lkB.z * roll;
    // Gebrauch: Schmutzwolken, die auch den Glanz brechen, Ränder getrockneter Pfützen, quer dazu eine zweite Schar Rollspuren.
    float wolke = smoothstep( 0.42, 0.72, mA.b * 0.5 + mB.r * 0.32 + mC.b * 0.18 );
    a *= mix( vec3( 1.0 ), vec3( 0.76, 0.73, 0.68 ), wolke * min( lkB.z, 0.8 ) );
    rough += 0.16 * lkB.z * ( wolke - 0.3 );
    // Der Rand ist nur stellenweise dunkel und läuft nach innen weich aus, sonst liest er sich als gezeichnete Linie
    float korn = texture2D( lookNoise, pl / 0.53 ).a, rand = mB.a * 0.62 + mC.r * 0.24 + korn * 0.14 - 0.56, stelle = smoothstep( 0.46, 0.64, mC.b * 0.6 + korn * 0.4 );
    a *= 1.0 - lkB.z * ( 0.16 * stelle * smoothstep( -0.012, 0.004, rand ) * ( 1.0 - smoothstep( 0.004, 0.07, rand ) ) + 0.07 * smoothstep( -0.02, 0.05, rand ) );
    float quer = smoothstep( 0.8, 0.92, texture2D( lookNoise, vec2( dot( vLookP.xz, vec2( 0.42, 0.907 ) ) / 7.0, dot( vLookP.xz, vec2( -0.907, 0.42 ) ) / 0.38 ) ).a ) * smoothstep( 0.42, 0.6, mB.b );
    a *= 1.0 - 0.3 * lkB.z * quer;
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
    // Zur Oberseite hin laufen sie aus, sonst steht an runden Körpern eine harte Kante
    float steilheit = 1.0 - smoothstep( 0.45, 0.75, abs( lkGn.y ) ), st = smoothstep( 0.52, 0.86, s1 * 0.6 + s2 * 0.45 ) * steilheit;
    a *= mix( vec3( 1.0 ), vec3( 0.66, 0.61, 0.55 ), st * lkB.y );
    float lt = smoothstep( 0.6, 0.9, s2 * 0.55 + mC.b * 0.45 );
    a *= 1.0 + 0.12 * lt * lkB.y * steilheit;
  }
  if ( lkAdern.x > 0.0 && lkGn.y > 0.2 ) {
    // Bewuchs und Schmutz sitzen in Poren und flachen Senken, nie als gezeichnete Linie
    float wo = smoothstep( 0.5, 0.66, mA.b * 0.55 + mB.a * 0.45 ) * lkAdern.x;
    float fein;
    if ( lkFein > 0.5 ) fein = clamp( 0.5 + ( 1.0 - feinL ) * 0.9, 0.0, 1.0 );
    else fein = 0.5 + 0.8 * ( texture2D( lookNoise, mat2( 0.839, 0.545, -0.545, 0.839 ) * pl / 0.71 ).a + texture2D( lookNoise, mat2( 0.31, -0.951, 0.951, 0.31 ) * pl / 1.13 ).b - 1.0 );
    // Das Relief des Fotos entscheidet mit, wo sich Schmutz hält: So folgt er den echten Poren statt dem Rauschen
    float poren = wo * smoothstep( 0.5, 0.78, fein * 0.36 + mC.b * 0.3 + 0.34 * clamp( 0.5 + ( 0.5 - dot( c, vec3( 0.333 ) ) / max( dot( lkMean, vec3( 0.333 ) ), 0.01 ) * 0.5 ) * 2.2, 0.0, 1.0 ) );
    a = mix( a, lkAdernC * ( 0.7 + 0.8 * mC.g ), 0.62 * poren );
    rough = mix( rough, lkAdern.y, poren );
  }
  if ( lkSockel.z > 0.0 ) {
    float so = 1.0 - smoothstep( 0.0, 1.0, ( vLookP.y - lkSockel.x ) / lkSockel.y + ( mC.g * 0.6 + mB.r * 0.4 - 0.5 ) * 1.3 );
    so *= lkSockel.z * smoothstep( 0.004, 0.06, 1.0 - abs( lkGn.y ) ) * step( lkSockel.x - 0.4, vLookP.y );
    a = mix( a, lkSockelC * ( 0.55 + 0.9 * mC.r ), so );
    rough = mix( rough, 0.9, so );
  }
  #ifdef LK_FARBE
  /*FARBE*/
  #else
  if ( lkTint > 0.5 ) a *= vColor.rgb;
  else {
    // Der Baukasten liefert vorgetaeuschte Verschattung: hier wird sie zu Schmutz an Sockeln und Kehlen.
    float gr = clamp( ( 1.0 - vColor.r ) * 1.5, 0.0, 1.0 ) * ( 0.6 + 0.8 * mC.g );
    a *= mix( vec3( 1.0 ), vec3( 0.6, 0.54, 0.47 ), clamp( gr, 0.0, 1.0 ) );
  }
  #endif
${BODEN_FLAECHE}
  #ifdef LK_WASSER
  {
    // Kleine Wellen aus drei gegenläufigen Lagen, unten am Grund ein Netz aus Sonnenlicht. Flach hinein sieht man den Grund, schräg den Himmel.
    vec2 w1 = texture2D( lookNoise, pl / 2.1 + lookTime * vec2( 0.021, 0.013 ) ).rg - 0.5, w2 = texture2D( lookNoise, pl / 0.83 - lookTime * vec2( 0.034, -0.027 ) ).gb - 0.5, w3 = texture2D( lookNoise, pl / 6.3 + lookTime * vec2( -0.009, 0.011 ) ).rb - 0.5;
    nxy = ( w1 * 0.9 + w2 * 0.55 + w3 * 0.8 ) * exp( - distance( vLookP, cameraPosition ) / 60.0 );
    vec2 kp = pl / 3.4 + w1 * 0.24;
    float k1 = texture2D( lookNoise, kp + lookTime * 0.012 ).g, k2 = texture2D( lookNoise, kp.yx * 1.13 - lookTime * 0.010 ).r;
    float netz = pow( 1.0 - smoothstep( 0.0, 0.11, abs( k1 - k2 ) ), 2.0 );
    float steil = abs( normalize( vLookP - cameraPosition ).y );
    a *= mix( 0.38, 1.0, smoothstep( 0.05, 0.7, steil ) ) * ( 0.86 + 0.6 * netz * smoothstep( 0.1, 0.5, steil ) );
    rough = 0.03;
  }
  #endif
  #ifdef LK_NASS
  if ( abs( lkGn.y ) > 0.985 ) {
    // Feuchte Bahnen in den Senken, darin flache Pfützen: dunkler, glatter, ohne Relief. Der Rand folgt der Körnung des Belags.
    float senke = mB.b * 0.5 + mA.b * 0.38 + mC.r * 0.12 + ( n.z - lkB.w ) * 0.05;
    float feucht = smoothstep( 0.60 - 0.2 * lkNass, 0.70 - 0.16 * lkNass, senke ), pf = smoothstep( 0.664 - 0.17 * lkNass, 0.752 - 0.17 * lkNass, senke );
    // Pfützen nur dort, wo der Platz als Ganzes tiefer liegt: höchstens ein Fünftel der Fläche, dazwischen trockener Belag
    float mulde = smoothstep( 0.47, 0.62, texture2D( lookNoise, pl / 61.0 + 0.23 ).g * 0.62 + mA.r * 0.38 );
    pf *= mulde; feucht *= 0.3 + 0.7 * mulde;
    a *= mix( vec3( 1.0 ), vec3( 0.6, 0.6, 0.62 ), feucht );
    a *= 1.0 - 0.28 * pf;
    rough = mix( mix( rough, min( rough * 0.72, 0.5 ), feucht ), 0.13, pf * pf * ( 3.0 - 2.0 * pf ) );
    nxy *= ( 1.0 - 0.35 * feucht ) * ( 1.0 - 0.94 * pf );
  }
  #endif
  if ( lookDebug.x > 0.5 ) a = vec3( 0.5 );
  diffuseColor.rgb = clamp( a, 0.0, 0.92 );
  #ifdef LK_WASSER
  lkRough = 0.05;
  #else
  lkRough = clamp( rough, 0.12, 1.0 );
  #endif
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
  #ifdef LK_LAUB
  radiance *= 0.45;
  #endif
  #ifdef LK_TEX
  // Fugen in poliertem Boden sind rau und bekämen den hellen Himmel statt des Spiegelbilds: Sie leuchteten als weiße Striche
  if ( lkWn.y > 0.7 ) radiance *= 1.0 - 0.8 * step( lkA.y, 0.5 ) * smoothstep( 0.5, 0.7, lkRough );
  #endif
  #if defined( LK_TEX ) || defined( LK_SPIEGEL )
  vec3 lkSn = normalize( mix( lkWn, inverseTransformDirection( normal, viewMatrix ), 0.18 ) );
  float lkSg = 1.0 - smoothstep( 0.45, 0.62, lkRough );
  #ifdef LK_NASS
  // Ein nasser Belag ist nie ganz glatt: Eine ortsfeste, feine Unruhe bricht die waagerechten Kanten im Spiegelbild. Pfützen bleiben ruhiger.
  if ( lkSg > 0.01 && lkWn.y > 0.7 ) {
    vec2 lkU = texture2D( lookNoise, vLookP.xz / 0.37 ).rg + texture2D( lookNoise, vLookP.zx / 1.9 ).ba - 1.0;
    lkSn = normalize( lkSn + vec3( lkU.x, 0.0, lkU.y ) * mix( 0.022, 0.085, smoothstep( 0.13, 0.42, lkRough ) ) * ( 1.0 - 0.65 * smoothstep( 6.0, 26.0, distance( vLookP, cameraPosition ) ) ) );
  }
  #endif
  if ( lookVorAn.x > 0.5 && lkRough < 0.6 && lkWn.y > 0.7 && distance( vLookP, cameraPosition ) < 60.0 ) {
    vec4 lkS = lookSpiegel( vLookP, lkSn - lkWn, lkRough );
    lkS.rgb *= 1.0 - 0.5 * smoothstep( 0.32, 0.55, lkRough );
    #ifdef LK_TEX
    lkS.rgb *= lkSpiegel;
    #endif
    radiance = radiance * ( 1.0 - lkS.a * lkSg ) + lkS.rgb * lkSg;
  }
  #ifdef LK_NASS
  // Pfützen sind trüb: Der helle Himmel darin bleibt unter dem Himmel selbst, sonst stehen weiße Löcher im Boden
  if ( lkWn.y > 0.7 ) radiance *= 1.0 - 0.32 * ( 1.0 - smoothstep( 0.13, 0.3, lkRough ) );
  #endif
  #endif
  irradiance += lookBounce( vLookP, lkWn );
  #ifdef LK_TIEFE
  reflectedLight.directDiffuse *= lkSelbst;
  reflectedLight.directSpecular *= lkSelbst;
  #endif
  float lkFv = lookFigurSchatten( vLookP, lkWn );
  iblIrradiance *= lkFv;
  irradiance *= lkFv;
  // Glanzlichter weich begrenzen: Die Sonne im polierten Boden bleibt hell, frisst aber keine Fugen und Farben auf.
  if ( lkWn.y > 0.7 ) {
    vec3 lkD = reflectedLight.directSpecular;
    // Die Maserung bleibt auch im Glanz stehen: dunkle Adern und Fugen spiegeln schwächer als blanke Stellen
    reflectedLight.directSpecular = lkD * ( 0.5 + 1.15 * sqrt( max( 0.0, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) ) ) / ( 1.0 + max( lkD.r, max( lkD.g, lkD.b ) ) * 1.35 );
    #ifdef LK_SPIEGEL
    radiance /= 1.0 + max( radiance.r, max( radiance.g, radiance.b ) ) * 0.5;
    #else
    radiance /= 1.0 + max( radiance.r, max( radiance.g, radiance.b ) ) * 0.12;
    #endif
  }
}
#endif
`;

/**
 * Dunst: Dichte wie FogExp2, Farbe aus der Himmelsfunktion in Blickrichtung. Davor die Lichtwellen des Crazy-Modus: Ringe aus Licht, die
 * über Boden und Wände laufen. Sie färben nur, was da ist. Verschoben wird nichts: Horizont und Landschaft stehen immer still.
 */
/** Zielfarbe des Dunstes. Das Meer tauscht sie gegen seine eigene Ferne aus; als Konstante, damit der Austausch nicht noch einmal still ins Leere läuft. */
const DUNST_ZIEL = 'lookHaze( lkW ) + lookSunGlow * ( 0.13 * lkMie + 0.26 * pow( lkSo, 24.0 ) ), lkF );';
const FRAG_FOG = /* glsl */ `
if ( lookWelle.w + lookPuls.w > 0.001 ) {
  float lkS = 1.0 - smoothstep( 90.0, 170.0, distance( vLookP, cameraPosition ) );
  float lkG = ( lookRing( lookWelle, 42.0 ) + lookRing( lookPuls, 26.0 ) ) * lkS;
  gl_FragColor.rgb += lookWelleC * lkG * ( 0.10 + 1.1 * dot( diffuseColor.rgb, vec3( 0.33 ) ) );
}
{
  vec3 lkV = vLookP - cameraPosition;
  float lkD = length( lkV );
  vec3 lkW = lkV / max( lkD, 1e-3 );
  // Dunst liegt am Boden und wird nach oben dünn: So trennen sich Mitte und Hintergrund, Dächer stehen klar. Gegen die Sonne streut er vorwärts und leuchtet.
  float lkY = lkV.y / 11.0, lkHoch = abs( lkY ) < 1e-3 ? 1.0 : ( 1.0 - exp( - lkY ) ) / lkY, lkSo = max( dot( lkW, lookSunDir ), 0.0 ), lkMie = pow( lkSo, 5.0 );
  // Von hoch oben schaut man durch weniger Dunst. In der Ferne streut die Luft zur Sonne hin stärker und trennt Häuserreihen voneinander.
  float lkTau = lookFogDensity * lookFogDensity * lkD * lkD * ( 1.0 - 0.2 * smoothstep( 14.0, 40.0, cameraPosition.y ) ) + 0.0011 * min( lookBodenDunst * 4.0, 1.0 ) * clamp( lkD - 90.0, 0.0, 160.0 ) * ( 0.35 + 0.65 * lkMie ) + 0.00045 * min( lookBodenDunst * 4.0, 1.0 ) * max( lkD - 120.0, 0.0 ) + 0.0011 * lookBodenDunst * max( lkD - 14.0, 0.0 ) * exp( - max( cameraPosition.y, 0.0 ) / 11.0 ) * min( lkHoch, 3.0 );
  lkTau *= lkDunst;
  // Luft streut Blau früher als Rot: Schatten in der Ferne werden kühl, helle Flächen bleiben warm
  vec3 lkF = 1.0 - exp( - lkTau * ( 1.0 + 0.6 * lkMie ) * mix( vec3( 0.8, 1.0, 1.36 ), vec3( 1.0 ), lkMie ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, ${DUNST_ZIEL}
}
`;

/** Spiegelbild der Böden aus dem vorigen Bild (spiegel.ts): fertig gesucht und in Stufen geglättet, hier nur noch je nach Rauheit und Unruhe gelesen. */
const SPIEGEL_GLSL = /* glsl */ `
uniform vec4 lookFigur;
uniform vec3 lookFigurK;
// Die Figur verdeckt Himmelslicht: vier Kugeln vom Brett bis zum Kopf, wie auf großen Bühnen üblich. Nur in ihrer Nähe.
float lookFigurSchatten( vec3 p, vec3 n ) {
  vec3 m = lookFigur.xyz - p;
  if ( lookFigur.w < 0.5 || dot( m, m ) > 9.0 ) return 1.0;
  float f = 1.0;
  for ( int i = 0; i < 4; i++ ) {
    vec3 l = mix( lookFigur.xyz, lookFigurK, 0.08 + 0.28 * float( i ) ) - p;
    float d2 = max( dot( l, l ), 0.02 ), r = i == 0 ? 0.2 : 0.24;
    f *= 1.0 - clamp( dot( n, l ) / sqrt( d2 ) * 0.5 + 0.5, 0.0, 1.0 ) * min( 0.7, r * r / d2 );
  }
  return f;
}
#if defined( LK_TEX ) || defined( LK_SPIEGEL )
uniform sampler2D lookSpiegelB;
uniform mat4 lookVorM;
uniform vec3 lookVorAn;
// Farbe ist schon mit der Deckung malgenommen. schief = Abweichung der Normalen vom glatten Boden: Sie verschiebt das Bild, als läge der Treffer rund 2 m weiter.
vec4 lookSpiegel( vec3 p, vec3 schief, float rauh ) {
  vec4 q = lookVorM * vec4( p + vec3( schief.x, 0.0, schief.z ) * 2.0, 1.0 );
  if ( q.w < 0.2 ) return vec4( 0.0 );
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if ( uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0 ) return vec4( 0.0 );
  // Vier Punkte auf einem gedrehten Quadrat: So bleibt auch eine grobe Stufe weich statt kariert
  float lod = 0.1 + 7.4 * clamp( rauh - 0.09, 0.0, 0.26 );
  // Offenes Wasser: Die Wellen zerlegen das Bild ohnehin, das Suchraster der ersten Stufen bliebe sonst als Karomuster stehen
  #ifndef LK_TEX
    lod += 1.4;
  #endif
  vec2 e = exp2( lod ) * 0.5 / vec2( textureSize( lookSpiegelB, 0 ) );
  vec4 c = 0.25 * ( textureLod( lookSpiegelB, uv + e * vec2( 0.4, 0.9 ), lod ) + textureLod( lookSpiegelB, uv + e * vec2( - 0.9, 0.4 ), lod ) + textureLod( lookSpiegelB, uv + e * vec2( - 0.4, - 0.9 ), lod ) + textureLod( lookSpiegelB, uv + e * vec2( 0.9, - 0.4 ), lod ) );
  // Leuchtröhren und Schilder sollen im Boden schimmern, nicht ihn einfärben
  c.rgb /= 1.0 + max( c.r, max( c.g, c.b ) ) * 0.35 * smoothstep( 0.1, 0.4, rauh );
  return c;
}
#endif
`;

function patchCommon(shader: WebGLProgramParametersWithUniforms, fragSurface: string, fragPars = ''): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_MAIN}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAG_PARS}\n${SKY_GLSL}\n${VOLUME_GLSL}\n${SPIEGEL_GLSL}\n${fragPars}`)
    .replace('#include <map_fragment>', fragSurface)
    .replace('#include <color_fragment>', '')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lkRough;')
    .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
    .replace('#include <lights_fragment_maps>', FRAG_INDIRECT)
    .replace('#include <fog_fragment>', FRAG_FOG);
}

/** Umgebungslicht der laufenden Karte, für Stoffe außerhalb des Satzes. */
export const UMGEBUNG = { env: null as Texture | null, kraft: 1 };
/** Anstrich der Bildwelt für kleine bewegte Teile (eigenheit/basis.ts): Himmelslicht, gebackenes Licht, Dunst. flaeche schreibt diffuseColor und lkRough, narbe ändert normal. */
export function kleinteil(name: string, vertex: readonly [string, string], fpars: string, flaeche: string, narbe: string, leuchten: string, werte: Record<string, { value: unknown }> = {}): MeshStandardMaterial {
  ensureNoise();
  const m = new MeshStandardMaterial({ name: `klein:${name}`, vertexColors: true, roughness: 1, envMap: UMGEBUNG.env, envMapIntensity: UMGEBUNG.kraft });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LOOK, werte);
    patchCommon(s, `diffuseColor.rgb *= vColor.rgb;\n${flaeche}\nif ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );\nlkNxy = vec2( 0.0 );`, fpars);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vertex[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex[1]}`);
    s.fragmentShader = s.fragmentShader.replace(FRAG_NORMAL, narbe).replace('#include <emissivemap_fragment>', leuchten);
  };
  m.customProgramCacheKey = () => `klein:${name}`;
  m.userData.look = true;
  return m;
}

export interface LookMaterialSet {
  get(id: LookId): MeshStandardMaterial;
  /** Stoff eines gescannten Gegenstands: 0 deckend, 1 mit Deckung (Laub), 2 Fensterglas mit Raum dahinter. */
  fundus(bild: string, art: number): MeshStandardMaterial;
  fundusSchatten(bild: string): MeshDepthMaterial;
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
  if (s.wasser) defs.push('LK_WASSER');
  if (s.farbe) defs.push('LK_FARBE');
  if (s.nass) defs.push('LK_NASS');
  const korn = KORN[s.set];
  if (s.set === 'grass') defs.push('LK_RASEN');
  if (s.tiefe && !s.antiTile) defs.push('LK_TIEFE');
  const boden = s.boden ?? BODEN_VORGABE[id] ?? (istBelag(id) ? BODEN.farbe : undefined), leck = s.leck ?? LECK_VORGABE[id];
  if (boden) defs.push('LK_BODEN');
  const own: Record<string, { value: unknown }> = {
    lkMap: texUniform(s.set, true),
    lkNra: texUniform(s.set, false),
    lkMean: { value: new Vector3(...info.mean) },
    lkTile: { value: new Vector2(s.tile * (s.bohlen?.[0] ?? 1), s.tile / info.aspect) },
    lkA: { value: new Vector4(s.contrast ?? 1, s.rough ?? 0.8, s.roughVar ?? 0.5, s.normal ?? 1) },
    lkB: { value: new Vector4(s.macro ?? 0.15, s.streaks ?? 0, s.wear ?? 0, info.rough) },
    lkJoint: { value: new Vector4(...(s.joints ?? [1, 1, 0]), s.cells ?? 0.17) },
    ...(s.tiefe && !s.antiTile ? { lkHoe: texUniform(s.set, 'h'), lkTief: { value: s.tiefe } } : {}),
    lkKorn: { value: new Vector2(...(korn ?? [0, 1])) },
    lkSpiegel: { value: SPIEGELKRAFT[id] ?? 1 },
    lkTint: { value: s.tinted ? 1 : 0 },
    lkFein: { value: FEIN.has(s.set) ? 1 : 0 },
    lkFels: { value: s.set === 'rock' ? 1 : 0 },
    lkBohlen: { value: s.bohlen?.[1] ?? 0 },
    lkZieh: { value: s.zieh ?? 0 },
    ...(s.nass ? { lkNass: { value: s.nass } } : {}),
    lkSockel: { value: new Vector3(...(s.sockel ? [s.sockel[0], s.sockel[1], s.sockel[2]] as const : [0, 1, 0] as const)) },
    lkSockelC: { value: new Color(s.sockel?.[3] ?? '#000000') },
    lkAdern: { value: new Vector2(s.adern?.[0] ?? 0, s.adern?.[2] ?? 0) },
    lkAdernC: { value: new Color(s.adern?.[1] ?? '#000000') },
    lkBodC: bodenUniform('boden_c', true),
    ...(boden ? { lkBodN: bodenUniform('boden_n', false), lkBod: { value: bodenWerte(boden) }, lkBodP: { value: new Vector2(...boden.dichte) } } : {}),
    lkLeck: { value: leck ?? 0 },
    ...s.uniforms,
  };
  if (s.crack) {
    own.lkMap2 = texUniform(s.crack, true);
    own.lkNra2 = texUniform(s.crack, false);
    own.lkMean2 = { value: new Vector3(...TEX[s.crack].mean) };
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LOOK, own);
    const flaeche = s.farbe ? FRAG_SURFACE.replace('/*FARBE*/', s.farbe) : FRAG_SURFACE;
    patchCommon(shader, frei ? BAHN_WEG + flaeche : flaeche, (boden ? BODEN_PARS : '') + (s.farbePars ?? '') + (s.nass ? '\nuniform float lkNass;\n' : '') + (frei ? BAHN_PARS : ''));
    shader.fragmentShader = `${defs.map((d) => `#define ${d}`).join('\n')}\n${shader.fragmentShader}`;
  };
  const eigen = s.farbe ? [...s.farbe, ...(s.farbePars ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) : '';
  m.customProgramCacheKey = () => `look:${defs.join(',')}|${eigen}`;
  eigene.set(m, own);
  m.userData.look = true;
  if (s.env) m.userData.env = s.env;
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

/**
 * Kurze Flächen ohne eigenes Foto teilen sich einen Shader (siehe ART_PARS), lkArt wählt: 0 Vertexfarbe, 1 geflutetes Reisfeld, 2 Bambusrohr,
 * 3 Stahlwinkel, 4 Anschlussprofil, 5 Schild, 6 Stange und Beckenkante, 7 Leuchtendes. Rohre und Kabel wachsen in der Ferne mit (lkWuchs).
 * 'dark' gehört nicht dazu: Aus seinem Shadertext baut haut() (weit/spektakel/kohPhangan.ts) die Riesen.
 */
const FLACH_ART = { schlicht: 0, reisfeld: 1, bambus: 2, winkel: 3, profil: 4, schild: 5, rohr: 6, licht: 7 } as const;
const FLACH_FLAECHE = /* glsl */ `
if ( lkArt == 0 || lkArt == 7 ) {
  float mm = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 3.1 ).g;
  diffuseColor.rgb *= vColor.rgb;
  diffuseColor.rgb *= 0.86 + 0.28 * mm;
  if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
  lkRough = lkGlatt;
  lkNxy = vec2( 0.0 );
} else if ( lkArt == 1 ) {
  // Geflutetes Reisfeld: Schlamm unter einem ruhigen Wasserspiegel.
    vec2 p = vLookP.xz;
    float n1 = texture2D( lookNoise, p / 5.3 ).g, n2 = texture2D( lookNoise, p / 0.9 ).r;
    diffuseColor.rgb = vec3( 0.075, 0.062, 0.038 ) * ( 0.7 + 0.6 * n1 ) * vColor.rgb;
    lkRough = 0.05 + 0.1 * smoothstep( 0.55, 0.8, n1 );
    lkNxy = ( texture2D( lookNoise, p / 1.9 + lookTime * 0.013 ).rg - 0.5 ) * 0.05 + ( n2 - 0.5 ) * 0.01;
} else if ( lkArt == 2 ) {
  // Einzelnes Rohr: uv.x läuft längs, alle 34 cm ein Knoten.
    float s = fract( vLookUv.x / 0.34 );
    float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.1, vLookUv.y * 1.4 ) ).g, n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.9, vLookUv.y * 9.0 ) ).a;
    float aw = fwidth( vLookUv.x / 0.34 );
    float node = ( 1.0 - smoothstep( 0.03, 0.05 + aw, abs( s - 0.5 ) ) ) * ( 1.0 - smoothstep( 0.3, 0.9, aw ) );
    diffuseColor.rgb = vColor.rgb * ( 0.66 + 0.5 * n1 + 0.2 * n2 ) * mix( vec3( 1.0 ), vec3( 0.74, 0.69, 0.62 ), node );
    // Altes Rohr: graue und bräunliche Bahnen statt gleichmäßigem Gelb
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 1.06, 1.0, 0.88 ), 0.22 + 0.3 * smoothstep( 0.35, 0.75, n1 ) );
    lkRough = 0.42 + 0.3 * n1;
    lkNxy = vec2( 0.0 );
} else if ( lkArt == 3 ) {
  // Stahlwinkel: uv.y 0 bis 0,075 Flanke (Lack, abgeplatzt), darüber blank gefahrene Oberseite.
    float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.3, vLookUv.y * 2.0 ) ).g;
    float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.27, vLookUv.y * 6.0 ) ).a;
    float worn = smoothstep( 0.058, 0.078, vLookUv.y + ( n1 - 0.5 ) * 0.012 + ( n2 - 0.5 ) * 0.022 );
    vec3 paint = vec3( 0.62, 0.33, 0.05 ) * ( 0.8 + 0.4 * n1 );
    paint = mix( paint, vec3( 0.22, 0.1, 0.055 ), smoothstep( 0.62, 0.72, n2 * 0.75 + n1 * 0.25 ) * 0.8 );
    diffuseColor.rgb = mix( paint, vec3( 0.84, 0.76, 0.63 ), worn );
    lkMetal = 0.6 * worn;
    lkRough = mix( 0.52, 0.33 + 0.14 * n2, worn );
    lkNxy = vec2( 0.0 );
} else if ( lkArt == 4 ) {
  // Anschlussprofil (rails.ts): was nach oben zeigt, ist warm blank gerieben, alles andere fast schwarz.
    float up = normalize( vLookN ).y;
    float n1 = texture2D( lookNoise, vec2( vLookUv.x / 1.9, vLookUv.y * 1.7 ) ).g;
    float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.24, vLookUv.y * 5.0 ) ).a;
    // uv.y ab 2: blank gefahrene Oberkante an Flanke und Stirn.
    float hell = max( smoothstep( 0.12, 0.42, up + ( n1 - 0.5 ) * 0.1 ), step( 1.99, vLookUv.y ) );
    diffuseColor.rgb = mix( vec3( 0.062, 0.041, 0.029 ) * ( 0.7 + 0.6 * n1 ), vec3( 0.93, 0.74, 0.46 ) * ( 0.86 + 0.16 * n1 + 0.1 * n2 ), hell ) * vColor.rgb;
    lkMetal = 0.12 * hell;
    lkRough = mix( 0.72, 0.36 + 0.14 * n2, hell );
    lkNxy = vec2( 0.0 );
} else if ( lkArt == 5 ) {
    vec4 s = texture2D( lkAtlas, vLookUv );
    float n1 = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 1.9 ).g;
    float n2 = texture2D( lookNoise, vec2( vLookP.x + vLookP.z, vLookP.y * 0.2 ) / 2.2 ).r;
    diffuseColor.rgb = s.rgb * vColor.rgb * ( 0.82 + 0.3 * n1 ) * mix( 1.0, 0.8, smoothstep( 0.55, 0.85, n2 ) );
      lkRough = 0.5;
    lkNxy = vec2( 0.0 );
} else {
  // Lack mit blank gefahrenem Scheitel; uv.x läuft längs, die Weltnormale zeigt den Scheitel. lkLack.w: So weit reicht der blanke Stahl tiefer.
    float up = normalize( vLookN ).y;
    float n1 = texture2D( lookNoise, vec2( vLookUv.x / 2.9, vLookUv.y * 1.3 ) ).g;
    float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.31, vLookUv.y * 5.0 ) ).a;
    // Riefen laufen längs, Abplatzer sitzen an der Grenze zwischen Lack und Stahl
    float n3 = texture2D( lookNoise, vec2( vLookUv.x / 3.7 + 0.3, vLookUv.y * 23.0 ) ).a;
    float n4 = texture2D( lookNoise, vec2( vLookUv.x / 0.083, vLookUv.y * 11.0 ) ).r;
    float nah = exp( - distance( vLookP, cameraPosition ) / 14.0 );
    float g = up + ( n1 - 0.5 ) * 0.5 + ( n2 - 0.5 ) * 0.42 + ( n4 - 0.5 ) * 0.26;
    // Pfosten (uv.y ab 4) sind dunkel lackiert und treten zurück: Nur die Fahrlinie selbst leuchtet
    float pfosten = step( 3.5, vLookUv.y );
    // In der Ferne bleibt der Lack breit stehen, er trägt die Farbe der Linie
    float ab = mix( 0.8, 0.5, smoothstep( 0.1, 0.6, nah ) ) - lkLack.w, worn = smoothstep( ab, ab + 0.1, g ) * ( 1.0 - pfosten );
    float saum = smoothstep( ab - 0.14, ab - 0.02, g ) * ( 1.0 - worn ) * ( 1.0 - pfosten );
    float chip = smoothstep( 0.66, 0.72, n2 * 0.5 + n4 * 0.3 + n1 * 0.2 ) * ( 1.0 - worn );
    vec3 paint = lkLack.rgb * ( 0.74 + 0.5 * n1 ) * mix( 1.0, 0.8 + 0.4 * n4, 0.6 * nah ) * mix( 0.22, 1.0, smoothstep( - 0.55, 0.3, up ) );
    paint = mix( paint, vec3( 0.086, 0.09, 0.094 ) * ( lookDeckel > 0.0 ? 1.7 : 1.0 ) * ( 0.7 + 0.6 * n1 ), pfosten );
    // Fern ist der Scheitel ein schmaler heller Strich über dunkler Unterseite: So liest man die Linie auf jedem Grund
    vec3 stahl = mix( mix( vec3( 0.94, 0.94, 0.92 ), vec3( 0.7, 0.705, 0.7 ), smoothstep( 0.2, 0.7, nah ) ), vec3( 0.33, 0.31, 0.28 ), 0.7 * nah * smoothstep( 0.5, 0.66, n3 ) );
    stahl = mix( stahl, vec3( 0.56, 0.47, 0.37 ), 0.22 * smoothstep( 0.5, 0.66, n1 ) );
    // Nachts fängt der blank gefahrene Scheitel das Mondlicht: ein schmaler kühler Strich, der die Linie auch neben den Laternen zeigt
    float grat = lookDeckel > 0.0 ? smoothstep( 0.72, 0.97, up ) * worn : 0.0;
    stahl = mix( stahl, vec3( 0.84, 0.87, 0.91 ), 0.6 * grat );
    totalEmissiveRadiance += vec3( 0.62, 0.7, 0.82 ) * 0.075 * grat;
    diffuseColor.rgb = mix( paint, stahl, worn );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.09, 0.05 ), max( chip * 0.85, saum * 0.5 ) * ( 1.0 - 0.75 * pfosten ) );
    lkMetal = mix( 0.25, 0.6, smoothstep( 0.2, 0.7, nah ) ) * worn;
    lkRough = mix( 0.46 + 0.24 * max( chip, saum ), 0.2 + 0.3 * n3, worn ) + 0.16 * ( 1.0 - nah );
    lkNxy = vec2( 0.0, ( n2 - 0.5 ) * 0.12 );
}`;
const FLACH_PARS = /* glsl */ `
uniform int lkArt;
uniform float lkGlatt, lookTime;
uniform vec4 lkLack;
uniform sampler2D lkAtlas;
varying float vThin;
float lkMetal = 0.0;
`;
interface Flach { readonly art: keyof typeof FLACH_ART; readonly rough?: number; readonly atlas?: Texture; readonly lack?: readonly [number, number, number, number]; /** Mindestbreite in Bildpunkten: oben, Pfosten; dazu 1 = Kabel */ readonly wuchs?: readonly [number, number, number] }
function flach(id: LookId, o: Flach): MeshStandardMaterial {
  const uniforms = { lkArt: { value: FLACH_ART[o.art] }, lkGlatt: { value: o.rough ?? 0.5 }, lkLack: { value: new Vector4(...(o.lack ?? [0, 0, 0, 0])) }, lkWuchs: { value: new Vector3(...(o.wuchs ?? [0, 0, 0])) }, lkAtlas: o.atlas ? { value: o.atlas } : LOOK.lookNoise };
  const m = flatMaterial(id, { rough: 0.5, surface: FLACH_FLAECHE, pars: FLACH_PARS, uniforms }), inner = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    inner.call(m, shader, r);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 lookView;\nuniform vec3 lkWuchs;\nvarying float vThin;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vThin = 1.0;
      if ( lkWuchs.x > 0.0 ) {
        vec4 rm = modelViewMatrix * vec4( transformed, 1.0 );
        float px = 2.0 * max( 0.0, - rm.z ) / ( projectionMatrix[ 1 ][ 1 ] * lookView.y );
        if ( lkWuchs.z > 0.5 ) {
          // Ferne Kabel bleiben gut ein Pixel breit, sonst flimmern sie in Fahrt.
          transformed += normalize( objectNormal ) * clamp( 0.5 * px - 0.012, 0.0, 0.09 );
          vThin = clamp( 0.03 / max( 0.5 * px, 0.001 ), 0.3, 1.0 );
        } else {
          // Ein Rohr fällt nie unter gut drei Pixel, die Hülse darüber wächst mit, sonst käme es durch.
          transformed += normalize( objectNormal ) * max( 0.0, ( uv.y > 3.5 ? lkWuchs.y : lkWuchs.x ) * px - 0.04 );
        }
      }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
if ( lkArt == 7 ) {
    // Runde Leuchten sind in der Mitte am hellsten und am Rand satter: So sieht man Birne und Papier statt einer gelben Scheibe
    float lkM = abs( dot( normal, normalize( vViewPosition ) ) );
    totalEmissiveRadiance += mix( vColor.rgb * vColor.rgb / max( max( vColor.r, max( vColor.g, vColor.b ) ), 0.01 ), vColor.rgb, 0.35 + 0.65 * lkM ) * ( 0.5 + 0.62 * lkM * lkM );
  diffuseColor.rgb *= 0.4;
}`)
      // Stangen: auch im Schatten auf den ersten Blick lesbar, mehr Himmelslicht als die Umgebung
      .replace('#include <opaque_fragment>', 'if ( lkArt == 6 ) outgoingLight += reflectedLight.indirectDiffuse * 1.25 + reflectedLight.indirectSpecular * 0.35;\n#include <opaque_fragment>')
      // Was dicker gezeichnet wird, als es ist, wird im selben Maß blasser.
      .replace('1.0 - exp( - lkTau', '1.0 - vThin * exp( - lkTau');
  };
  m.customProgramCacheKey = () => `look:flach${BAHNFREI.has(id) ? ':bahn' : ''}`;
  return m;
}

/** Dünne durchsichtige Auflagen, ebenso ein Shader für alle: 0 Anstrich oder Bitumenflicken, 1 Kantenabrieb, 2 ausgestanzte Malerei aus dem Atlas. */
const AUFLAGE_FLAECHE = /* glsl */ `
if ( lkArt == 0 ) {
    vec2 q = min( vLookUv, 1.0 - vLookUv );
    float n1 = texture2D( lookNoise, vLookP.xz / 6.1 ).g;
    float n2 = texture2D( lookNoise, vLookP.xz / 1.3 + 0.21 ).r;
    float n3 = texture2D( lookNoise, vLookP.zx / 0.37 ).a;
    float roll = texture2D( lookNoise, vec2( vLookP.x / 0.8, vLookP.z / 2.3 ) ).b;
    float korn = 0.5 * texture2D( lookNoise, mat2( 0.8, 0.6, -0.6, 0.8 ) * vLookP.xz / 0.43 ).r + 0.5 * texture2D( lookNoise, mat2( 0.28, -0.96, 0.96, 0.28 ) * vLookP.xz / 0.71 ).a, splitter = texture2D( lookNoise, vLookP.xz / 0.83 + 0.4 ).a;
    float d = min( q.x, q.y ) + ( n2 - 0.5 ) * 0.035 + ( n3 - 0.5 ) * 0.012;
    float body = smoothstep( 0.012, 0.03, d );
    float worn = smoothstep( 0.44, 0.66, n1 * 0.5 + n2 * 0.32 + n3 * 0.18 );
    diffuseColor.rgb = vColor.rgb * ( 0.86 + 0.08 * roll + 0.12 * n3 ) * ( 0.76 + 0.44 * korn );
    // Kleine scharfe Abplatzer: Der Boden darunter schaut durch
    float ab = smoothstep( 0.6, 0.64, splitter * 0.55 + n2 * 0.25 + korn * 0.2 + ( n1 - 0.5 ) * 0.35 );
    // Bitumen bleibt geschlossen, Anstrich wetzt sich ab.
    float light = smoothstep( 0.05, 0.16, vColor.g );
    diffuseColor.a = body * mix( mix( 0.62, 0.86, light ), mix( 0.5, 0.22, light ), worn ) * ( 1.0 - 0.8 * ab * light );
    lkRough = 0.72;
    lkNxy = vec2( 0.0 );
} else if ( lkArt == 1 && vLookUv.y > 1.5 ) {
    // Rampenkante (uv.y ab 2): erst die dunkle Fuge am Rohr, dann Wachs und Metallabrieb, längs verschmiert und stellenweise fast weg
    float q = vLookUv.y - 2.0;
    float n1 = texture2D( lookNoise, vec2( vLookUv.x / 7.3, 0.37 ) ).g;
    float n2 = texture2D( lookNoise, vec2( vLookUv.x / 0.9, q * 0.24 ) ).a;
    float n3 = texture2D( lookNoise, vec2( vLookUv.x / 0.31, q * 0.09 + 0.5 ) ).r;
    float fuge = 1.0 - smoothstep( 0.2, 0.26, q );
    float w = ( 1.0 - smoothstep( 0.24, 0.62 + 0.38 * n3, q ) ) * smoothstep( 0.2, 0.52, n1 * 0.55 + n2 * 0.45 );
    diffuseColor.rgb = vColor.rgb * mix( 0.8 + 0.5 * n2, 0.35, fuge );
    diffuseColor.a = max( 0.86 * fuge, 0.82 * w );
    lkRough = mix( 0.4, 0.85, fuge );
    lkNxy = vec2( 0.0 );
} else if ( lkArt == 1 ) {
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
} else {
    vec4 s = texture2D( lkAtlas, vLookUv );
    float n1 = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 1.9 ).g;
    float n2 = texture2D( lookNoise, vec2( vLookP.x + vLookP.z, vLookP.y * 0.2 ) / 2.2 ).r;
    diffuseColor.rgb = s.rgb * vColor.rgb * ( 0.82 + 0.3 * n1 ) * mix( 1.0, 0.8, smoothstep( 0.55, 0.85, n2 ) );
    diffuseColor.a = s.a * ( 0.72 + 0.28 * smoothstep( 0.2, 0.42, n1 ) );
    lkRough = 0.8;
    lkNxy = vec2( 0.0 );
}`;
function auflage(id: LookId, art: number, vor: number, atlas?: Texture): MeshStandardMaterial {
  const m = flatMaterial(id, { rough: 0.5, surface: AUFLAGE_FLAECHE, pars: ART_PARS + 'uniform sampler2D lkAtlas;\n', uniforms: { lkArt: { value: art }, lkAtlas: atlas ? { value: atlas } : LOOK.lookNoise } });
  m.customProgramCacheKey = () => 'look:auflage';
  m.transparent = true;
  m.depthWrite = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -vor;
  m.polygonOffsetUnits = -2 * vor;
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

/** Gescannter Gegenstand: Farbe, Normale, Rauheit und Metall aus seinen Bildern (tools/fundus/bilder.py), v läuft nach unten. */
/** Echtes Laub ist gebrochen und olivgrün, nie reines Grün; über einige Meter wechselt es zwischen warm und kühl. Blüten bleiben unberührt. */
const LAUB_TON = /* glsl */ `{
  vec3 c = diffuseColor.rgb;
  float l = dot( c, vec3( 0.3, 0.59, 0.11 ) ), satt = ( c.g - max( c.r, c.b ) ) / max( c.g, 0.001 );
  float w = smoothstep( 0.08, 0.6, satt ), wo = 0.5 + 0.5 * sin( dot( vLookP.xz, vec2( 0.37, 0.29 ) ) + 2.0 * sin( vLookP.z * 0.17 + vLookP.y * 0.21 ) );
  diffuseColor.rgb = mix( c, l * mix( vec3( 1.12, 1.06, 0.4 ), vec3( 0.84, 1.1, 0.62 ), wo ), 0.52 * w );
}
#include <lights_physical_fragment>`;
/** Durchscheinen: Gegenlicht färbt die Blätter gelbgrün. */
const LAUB_GEGENLICHT = /* glsl */ `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{
  float back = max( 0.0, - dot( normal, directionalLights[ 0 ].direction ) );
  float vis = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
    vis = mix( 0.35, 1.0, lookSunVis );
  #endif
  // Blick gegen die Sonne: Das Licht kommt durch das Blatt nach vorn heraus, je Blatt verschieden stark
  float durch = max( 0.0, - dot( normalize( vViewPosition ), directionalLights[ 0 ].direction ) );
  durch *= durch * durch;
  float blatt = 0.55 + 0.9 * smoothstep( 0.05, 0.3, diffuseColor.g );
  // Nur grünes Laub leuchtet gelbgrün durch; trockene Wedel und Halme bleiben strohgrau
  float saft = smoothstep( 0.86, 1.08, diffuseColor.g / max( diffuseColor.r, 0.01 ) );
  reflectedLight.directDiffuse += diffuseColor.rgb * mix( vec3( 0.62, 0.58, 0.44 ), mix( vec3( 0.84, 1.08, 0.6 ), vec3( 0.88, 1.16, 0.62 ), durch ), saft ) * directionalLights[ 0 ].color * ( back * 0.32 + durch * 0.2 * blatt ) * vis;
}
#endif
// Die Normalen zeigen aus der Krone heraus, nicht vom einzelnen Blatt weg: Am Rand spiegelten sonst ganze Zweige weiß
reflectedLight.directSpecular *= 0.22; reflectedLight.indirectSpecular *= 0.3;
// Licht springt zwischen den Blättern weiter: Schattenseiten bleiben grün und fallen nicht ins Schwarze
// Von Lampen beschienene Blätter sind schon hell genug
float laubHell = dot( reflectedLight.indirectDiffuse, vec3( 0.3, 0.6, 0.1 ) );
reflectedLight.indirectDiffuse *= ( 1.0 + vec3( 1.15, 1.3, 0.85 ) / ( 1.0 + 45.0 * laubHell ) ) / ( 1.0 + 1.5 * laubHell );`;

/** Gescannte Stauden mit großen Blättern (Flamingoblume, Korbmarante, Farn): Das Blatt ist dünn, Sonne von hinten macht es hellgrün statt schwarz, und es glänzt matt statt wie Blech. */
const STAUDE = /^(anthurium|calathea|fern|pachira|potted_plant|shrub)/;
const STAUDE_LICHT = /* glsl */ `#include <lights_fragment_end>
if ( lkBlatt > 0.5 ) {
  float gruen = smoothstep( -0.02, 0.15, ( diffuseColor.g - max( diffuseColor.r * 0.92, diffuseColor.b ) ) / max( diffuseColor.g, 0.001 ) );
  #if NUM_DIR_LIGHTS > 0
    float vis = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
      vis = mix( 0.12, 1.0, lookSunVis );
    #endif
    float back = max( 0.0, - dot( normal, directionalLights[ 0 ].direction ) );
    reflectedLight.directDiffuse += ( diffuseColor.rgb + vec3( 0.012, 0.02, 0.004 ) ) * vec3( 1.0, 1.12, 0.52 ) * directionalLights[ 0 ].color * back * 0.34 * vis * gruen;
  #endif
  reflectedLight.directSpecular *= 1.0 - 0.72 * gruen; reflectedLight.indirectSpecular *= 1.0 - 0.72 * gruen;
  float hell = dot( reflectedLight.indirectDiffuse, vec3( 0.3, 0.6, 0.1 ) );
  reflectedLight.indirectDiffuse *= 1.0 + gruen * vec3( 0.95, 1.15, 0.6 ) / ( 1.0 + 40.0 * hell );
}`;

const FUNDUS_SURFACE = /* glsl */ `
{
  vec4 s = texture2D( lkMap, vLookUv );
  vec3 n = texture2D( lkNra, vLookUv ).rgb;
  float met = step( 0.508, n.z );
  float mm = texture2D( lookNoise, ( vLookP.xz + vLookP.yy ) / 2.3 ).g;
  // Auch dunkles Metall wirft etwas Umgebung zurück, sonst stehen Tonnen und Gitter als schwarze Löcher im Bild
  s.rgb = mix( s.rgb, s.rgb * 0.8 + 0.09, met );
  diffuseColor = vec4( s.rgb * vColor.rgb * ( 0.9 + 0.2 * mm ), 1.0 );
  if ( lookDebug.x > 0.5 ) diffuseColor.rgb = vec3( 0.5 );
  #ifdef LK_LAUB
    // Ferne Bildstufen mitteln Lücken und Blätter: Deckung anheben, sonst werden Kronen in der Ferne kahl.
    // Von der Kante gesehene Karten lösen sich auf, sonst stehen Zweige als Striche in der Krone.
    { vec3 q = cross( dFdx( vLookP ), dFdy( vLookP ) ); s.a *= smoothstep( 0.06, 0.34, abs( dot( normalize( q + 1e-9 ), normalize( cameraPosition - vLookP ) ) ) ); }
    {
      vec2 g = fwidth( vLookUv ) * vec2( textureSize( lkMap, 0 ) ); float l = clamp( log2( max( g.x, g.y ) ), 0.0, 5.0 );
      // Aus der Ferne bleibt der Umriss gezackt und durchbrochen: grobe Lücken aus dem Rauschen statt gemittelter Deckung
      diffuseColor.a = clamp( s.a * ( 1.0 + 0.12 * l ) - 0.2 * l * smoothstep( 0.42, 0.7, texture2D( lookNoise, ( vLookP.xy + vLookP.zx * 0.7 ) / 3.1 ).a ), 0.0, 1.0 );
    }
  #endif
  lkMetal = met;
  lkRough = clamp( ( n.z - 0.5 * met - 0.02 ) / 0.46, 0.08, 1.0 );
  #ifdef LK_LAUB
    {
      // Kein Busch wie der andere: Büschel satt, gelblich oder leicht trocken, Blätter glänzen nur matt
      vec4 lb = texture2D( lookNoise, vLookP.xz / 9.0 + 0.17 ), lc = texture2D( lookNoise, ( vLookP.xy + vLookP.zz ) / 1.3 );
      diffuseColor.rgb *= mix( vec3( 0.8, 0.95, 0.82 ), vec3( 1.32, 1.12, 0.72 ), smoothstep( 0.35, 0.65, lb.g * 0.6 + lc.r * 0.4 ) ) * ( 0.78 + 0.44 * lc.b );
      lkRough = max( lkRough, 0.58 );
    }
  #endif
  lkNxy = ( n.xy * 2.0 - 1.0 ) * vec2( 1.0, -1.0 );
}`;

function fundusMaterial(bild: string, art: number): MeshStandardMaterial {
  const id = `fundus:${bild}:${art}` as LookId, glas = art === 2, laub = art === 1;
  const uniforms = { lkMap: fundusUniform(bild, true), lkNra: fundusUniform(bild, false), ...(glas ? { lkInterior: { value: createInteriorTexture() } } : laub ? {} : { lkBlatt: { value: STAUDE.test(bild) ? 1 : 0 } }) };
  const m = flatMaterial(id, {
    rough: 0.5, uniforms, ...(laub ? { side: DoubleSide, alpha: 0.4 } : {}),
    pars: `uniform sampler2D lkMap;\nuniform sampler2D lkNra;\nfloat lkMetal;\n${laub ? '#define LK_LAUB\n' : ''}${glas ? 'uniform sampler2D lkInterior;\n' : laub ? '' : '#define LK_STAUDE\nuniform float lkBlatt;\n'}`,
    surface: glas ? `${GLASS_SURFACE.replace('vec3( 3.6, 3.1, 4.6 )', 'vec3( 3.0, 3.0, 4.6 )').replace(' + floor( vLookP.xz / 31.0 )', '')}\nlkMetal = 0.0;` : FUNDUS_SURFACE,
  });
  const inner = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    inner.call(m, shader, r);
    shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;');
    if (laub) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float lookTime;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        {
          float ph = 0.0;
          #ifdef USE_INSTANCING
            ph = dot( instanceMatrix[ 3 ].xz, vec2( 0.37, 0.21 ) );
          #endif
          ph += dot( position.xz, vec2( 0.9, 0.7 ) );
          float amp = clamp( position.y * 0.009, 0.002, 0.07 );
          transformed.xz += amp * vec2( sin( lookTime * 1.7 + ph ) + 0.4 * sin( lookTime * 3.7 + ph * 3.0 ), 0.6 * sin( lookTime * 1.3 + ph * 1.4 ) );
        }`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_physical_fragment>', LAUB_TON).replace('#include <lights_fragment_end>', LAUB_GEGENLICHT);
    }
    if (!laub && !glas) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', STAUDE_LICHT);
    if (glas) {
      shader.vertexShader = shader.vertexShader.replace('vLookUv = uv;', 'vLookUv = position.xy + vec2( 3.0, 0.0 );\n#ifdef USE_INSTANCING\nvLookUv += 3.0 * floor( vec2( instanceMatrix[ 3 ].x + instanceMatrix[ 3 ].z * 1.7, instanceMatrix[ 3 ].y ) / 3.0 + 0.5 );\n#endif');
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lkRoom;');
    }
  };
  m.customProgramCacheKey = () => `look:fundus:${art}`;
  return m;
}

function buildMaterial(id: LookId, patch: SurfacePatch): MeshStandardMaterial {
  if (istFassadenStoff(id)) {
    const m = flatMaterial(id, { rough: 0.8, surface: FASSADE_FLAECHE, pars: FASSADE_PARS, uniforms: { lkArt: { value: fassadenArt(id) }, lkInterior: { value: createInteriorTexture() } } }), inner = m.onBeforeCompile;
    m.onBeforeCompile = (shader, r) => {
      inner.call(m, shader, r);
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lkRoom;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lkMetal;');
    };
    m.customProgramCacheKey = () => 'look:fassade';
    return m;
  }
  if (id === 'loge') {
    const m = flatMaterial(id, { rough: 0.94, surface: LOGE_FLAECHE, pars: LOGE_PARS }), inner = m.onBeforeCompile;
    m.onBeforeCompile = (shader, r) => { inner.call(m, shader, r); shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lkRoom;'); };
    return m;
  }
  if (id === 'sandsaum') {
    // Verwehter Sand am Rand: dieselbe Fläche, in Zungen und Körnern auslaufend. Die Deckung steckt in der Helligkeit der Eckfarbe.
    const s = { ...SPECS.sand!, ...patch.sand }, m = surfaceMaterial(id, { ...s, farbe: `float lkSaum = max( vColor.r, max( vColor.g, vColor.b ) ); a *= vColor.rgb / max( lkSaum, 0.001 );
  { float k = lkSaum - ( mC.r * 0.42 + texture2D( lookNoise, pl / 1.13 ).a * 0.36 + texture2D( lookNoise, pl.yx / 0.77 ).r * 0.36 - 0.24 ); diffuseColor.a = smoothstep( 0.0, 0.14, k ); }` });
    m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
    return m;
  }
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
    case 'mondball': {
      // Der Vollmond als Ballon: uv = Länge und Breite im Bogenmaß. Meere, Krater mit Rand und Strahlen werden je Bildpunkt gerechnet. Vertexfarbe rot = Tag.
      const m = flatMaterial(id, { rough: 0.9, pars: /* glsl */ `
float moH( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float moN( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); vec2 e = vec2( 0.0, 1.0 );
  return mix( mix( mix( moH( i ), moH( i + e.yxx ), f.x ), mix( moH( i + e.xyx ), moH( i + e.yyx ), f.x ), f.y ), mix( mix( moH( i + e.xxy ), moH( i + e.yxy ), f.x ), mix( moH( i + e.xyy ), moH( i + e.yyy ), f.x ), f.y ), f.z ); }
float moK( vec3 d, float s, float sel, float rand ) { vec3 q = d * s, i = floor( q ); float v = 0.0;
  for ( int a = 0; a < 8; a ++ ) { vec3 c = i + vec3( a & 1, ( a >> 1 ) & 1, ( a >> 2 ) & 1 ) - step( fract( q ), vec3( 0.5 ) ); float h = moH( c + 7.0 ); if ( h > sel ) continue;
    vec3 m = normalize( ( c + 0.5 + 0.6 * ( vec3( moH( c + 1.0 ), moH( c + 2.0 ), moH( c + 3.0 ) ) - 0.5 ) ) / s ); float r = ( 0.16 + 0.26 * fract( h * 91.0 ) ) / s, e = length( d - m ) / r;
    v += -0.55 * ( 1.0 - smoothstep( 0.62, 0.86, e ) ) + rand * ( 1.0 - smoothstep( 0.0, 0.24, abs( e - 0.98 ) ) ) * ( 0.45 + 0.55 * fract( h * 37.0 ) ) + 0.22 * exp( - e * 0.9 ) * step( 1.0, e ) + 0.25 * ( 1.0 - smoothstep( 0.0, 0.16, e ) ); }
  return v; }`, surface: /* glsl */ `
    diffuseColor.rgb = vec3( 0.02 ); lkRough = 0.95; lkNxy = vec2( 0.0 );` });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
          {
            vec3 d = vec3( sin( vLookUv.y ) * cos( vLookUv.x ), cos( vLookUv.y ), sin( vLookUv.y ) * sin( vLookUv.x ) );
            vec3 w = d + 0.22 * ( vec3( moN( d * 3.1 ), moN( d * 3.1 + 9.0 ), moN( d * 3.1 + 17.0 ) ) - 0.5 );
            float n = moN( w * 1.7 + 4.0 ) * 0.6 + moN( w * 3.6 ) * 0.27 + moN( w * 8.0 ) * 0.13, fein = moN( d * 19.0 ) * 0.6 + moN( d * 43.0 ) * 0.4 - 0.5;
            float meer = smoothstep( 0.47, 0.6, n ), kr = 0.11 * moK( w, 3.0, 0.3, 0.42 ) + 0.08 * moK( normalize( d + 0.05 * ( w - d ) ), 7.0, 0.3, 0.24 ) * ( 1.0 - 0.5 * meer ) + 0.05 * moK( d, 15.0, 0.4, 0.1 ) * ( 1.0 - 0.6 * meer );
            float h = clamp( 1.0 - 0.36 * meer * ( 0.85 + 0.5 * fein ) + kr + 0.1 * fein, 0.4, 1.16 );
            float lkM = abs( dot( normal, normalize( vViewPosition ) ) );
            // Am Abendhimmel nehmen die dunklen Meere die Farbe der Luft davor an, der Rest bleibt warm
            float lu = clamp( ( 1.02 - h ) / 0.6, 0.0, 1.0 ) * 0.5;
            vec3 tag = mix( vec3( 0.55, 0.455, 0.32 ) * h, vec3( 0.16, 0.135, 0.2 ), lu ), nacht = vec3( 1.0, 0.79, 0.435 ) * h * h * 0.92;
            totalEmissiveRadiance += mix( nacht, tag, step( 0.5, vColor.r ) ) * ( 0.62 + 0.46 * lkM );
          }`);
      };
      return m;
    }
    case 'wire':
      return flach(id, { art: 'schlicht', rough: 0.6, wuchs: [1, 1, 1] });
    case 'glow':
      // Birne, Lampion, Leuchtschrift: Vertexfarbe ist die Leuchtdichte.
      return flach(id, { art: 'licht', rough: 0.6 });
    case 'paddy':
      return flach(id, { art: 'reisfeld' });
    case 'bambooPole':
      return flach(id, { art: 'bambus' });
    case 'nosing':
      return flach(id, { art: 'winkel' });
    case 'lip':
      return flach(id, { art: 'profil' });
    case 'lipPipe':
      return flach(id, { art: 'profil', wuchs: [1.8, 1.8, 0] });
    case 'rail':
      return flach(id, { art: 'rohr', lack: [0.95, 0.5, 0.05, 0], wuchs: [1.7, 0.7, 0] });
    case 'coping':
      // Beckenkanten sind reiner Stahl: Der blanke Scheitel reicht tiefer herunter als bei lackierten Rohren
      return flach(id, { art: 'rohr', lack: [0.5, 0.51, 0.52, 0.5], wuchs: [1.7, 0.7, 0] });
    case 'sign':
      return flach(id, { art: 'schild', atlas: createArtAtlas('sign') });
    case 'schildC':
    case 'schildP':
      return flach(id, { art: 'schild', atlas: createPlaceAtlas(id === 'schildC' ? 'canggu' : 'phangan') });
    case 'schildB':
      return flach(id, { art: 'schild', atlas: createBaliAtlas() });
    case 'coat':
      return auflage(id, 0, 1);
    case 'edge':
      return auflage(id, 1, 2);
    case 'wear':
    case 'decal':
      return auflage(id, 2, 3, createArtAtlas('decal'));
    case 'maleC':
    case 'maleP':
      return auflage(id, 2, 3, createPlaceAtlas(id === 'maleC' ? 'canggu' : 'phangan'));
    case 'maleB':
      return auflage(id, 2, 3, createBaliAtlas());
    case 'halo': {
      // Lichthof: alle vier Ecken liegen im Mittelpunkt, der Shader zieht sie zur Kamera hin auf. normal.x = Radius in m.
      const m = new ShaderMaterial({
        name: 'look:halo', vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, uniforms: { lookFogDensity: LOOK.lookFogDensity, lookFenster: LOOK.lookFenster },
        vertexShader: /* glsl */ `
          uniform vec2 lookFenster;
          varying vec2 vQ;
          varying vec3 vC;
          varying float vD;
          void main() {
            vQ = uv;
            // Feuchte Nachtluft: Große Lichthöfe wachsen, kleine (Lichterketten) bleiben einzelne Punkte
            float gross = smoothstep( 0.6, 1.5, normal.x ), dunkel = smoothstep( 1.0, 1.15, lookFenster.y ), nacht = dunkel * mix( 0.1, 1.0, gross );
            // Am Tag bleibt vom großen Lichthof nur ein Hauch, sonst liegen milchige Flecken vor den Häusern
            vC = color * ( 1.0 + 0.6 * nacht ) * mix( 1.0, 0.3, gross * ( 1.0 - dunkel ) );
            vec4 p = modelViewMatrix * vec4( position, 1.0 );
            vD = - p.z;
            // Dicht unter einer Laterne blendet der Hof nicht das halbe Bild
            float nah = nacht * ( 1.0 - smoothstep( 5.0, 28.0, vD ) );
            vC *= 1.0 - 0.5 * nah;
            p.xy += uv * normal.x * ( 1.0 + 0.75 * nacht - 0.7 * nah );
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
            float f = exp( - ( lookFogDensity * lookFogDensity * vD * vD + 0.00045 * max( vD - 120.0, 0.0 ) ) ) * smoothstep( 1.0, 4.0, vD );
            gl_FragColor = vec4( vC * ( 0.5 * a * a * a + 0.5 * pow( a, 9.0 ) ) * f, 0.0 );
          }`,
      });
      m.userData.look = true;
      return m as unknown as MeshStandardMaterial;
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
            diffuseColor = vec4( s.rgb * vColor.rgb, s.a );${KARST_LAUB}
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
          .replace('#include <lights_physical_fragment>', LAUB_TON).replace('#include <lights_fragment_end>', LAUB_GEGENLICHT);
      };
      m.customProgramCacheKey = () => 'look:laubkarten';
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
            ${id === 'hill' ? `// Trockener Hang: einzelne Büsche mit Schatten daneben, in Rinnen dichter, dazu helle Erdwege quer zum Hang
            {
              vec2 q = ( hp + vLookP.y * vec2( 0.9, 0.7 ) + vec2( n2, n3 ) * 7.0 ) / 5.2, zelle = floor( q );
              float nah = 9.0, zahl = 0.0;
              for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
                vec2 c = zelle + vec2( float( i ), float( j ) ), h = fract( sin( vec2( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ) ) ) * 43758.5 );
                vec2 d = q - c - 0.15 - 0.7 * h; float l = dot( d, d ) * ( 0.7 + 3.0 * h.x * h.x );
                if ( l < nah ) { nah = l; zahl = h.y; }
              }
              float nahe = 1.0 - smoothstep( 0.12, 0.6, max( fwidth( q.x ), fwidth( q.y ) ) ), rinne = smoothstep( 0.6, 0.4, n1 );
              float busch = ( 1.0 - smoothstep( 0.05, 0.16 + 0.22 * rinne, nah ) ) * nahe + ( 1.0 - nahe ) * ( 0.2 + 0.3 * rinne );
              diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.06, 0.075, 0.03 ), vec3( 0.15, 0.15, 0.065 ), zahl ) * vColor.rgb, busch * 0.85 );
              float hang = vLookP.y + 5.0 * ( n1 - 0.5 ) + 2.0 * ( n2 - 0.5 ), weg = abs( fract( hang / 11.0 ) - 0.5 ) * 11.0;
              diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.6, 0.5, 0.36 ) * vColor.rgb, 0.6 * ( 1.0 - smoothstep( 0.35, 0.8, weg ) ) * smoothstep( 0.5, 0.56, n1 ) * step( vLookP.y, 46.0 ) );
              // Rinnen, die der Regen hangab gegraben hat
              vec3 hn = normalize( vLookN ); float az = atan( hn.z, hn.x ) * 0.15915494;
              float g1 = abs( texture2D( lookNoise, vec2( az * 6.0 + ( n1 - 0.5 ) * 0.1, vLookP.y / 420.0 ) ).r - 0.5 ) * 2.0;
              diffuseColor.rgb *= 0.62 + 0.55 * smoothstep( 0.02, 0.5, g1 );
            }` : `// Kronendach: runde Baumkronen mit Schattenspalten dazwischen, in Rinnen dunkler und dichter
            {
              vec2 q = ( hp + vLookP.y * vec2( 0.9, 0.7 ) + vec2( n2, n3 ) * 9.0 ) / 4.6, zelle = floor( q );
              float nah = 9.0, zahl = 0.0; vec2 weg = vec2( 0.0 );
              for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
                vec2 c = zelle + vec2( float( i ), float( j ) ), h = fract( sin( vec2( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ) ) ) * 43758.5 );
                vec2 d = q - c - 0.15 - 0.7 * h; float l = dot( d, d ) * ( 0.6 + 1.5 * h.x * h.x );
                if ( l < nah ) { nah = l; zahl = h.y; weg = d; }
              }
              float nahe = 1.0 - smoothstep( 0.1, 0.55, max( fwidth( q.x ), fwidth( q.y ) ) );
              float krone = 1.0 - smoothstep( 0.04, 0.6, nah ), rinne = smoothstep( 0.62, 0.36, n1 );
              vec3 laub = mix( vec3( 0.035, 0.075, 0.018 ), vec3( 0.13, 0.19, 0.045 ), 0.25 + 0.75 * zahl * ( 1.0 - 0.5 * rinne ) );
              diffuseColor.rgb = laub * vColor.rgb * mix( 0.72, 0.36 + 0.75 * krone, nahe ) * ( 0.5 + 0.55 * n3 + 0.5 * n2 ) * mix( vec3( 0.42, 0.5, 0.5 ), vec3( 1.5, 1.42, 1.1 ), smoothstep( 0.38, 0.62, n1 * 0.6 + n2 * 0.4 ) );
              lkNxy = mix( lkNxy, weg * 0.8 + ( vec2( n3, n2 ) - 0.5 ) * 0.5, nahe );
              // Hohe Berge: Regen hat Rinnen hangab gegraben, dazwischen stehen helle Grate. Oben wird der Wald dünner
              float hoch = smoothstep( 22.0, 70.0, vLookP.y );
              if ( hoch > 0.0 ) {
                vec3 hn = normalize( vLookN );
                float az = atan( hn.z, hn.x ) * 0.15915494, w = ( n1 - 0.5 ) * 0.09;
                float g1 = abs( texture2D( lookNoise, vec2( az * 5.0 + w, vLookP.y / 420.0 ) ).r - 0.5 ) * 2.0, g2 = abs( texture2D( lookNoise, vec2( az * 14.0 + w * 2.0, vLookP.y / 210.0 + 0.3 ) ).a - 0.5 ) * 2.0;
                float grat = smoothstep( 0.02, 0.5, g1 ) * 0.62 + smoothstep( 0.02, 0.45, g2 ) * 0.38;
                diffuseColor.rgb *= mix( 1.0, 0.38 + 0.95 * grat, hoch );
                diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.17, 0.12 ) * ( 0.5 + 0.8 * grat ), 0.55 * smoothstep( 95.0, 150.0, vLookP.y + 40.0 * ( n2 - 0.5 ) ) );
              }
            }`}
          }`,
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
            // Schaum ist ein Netz aus Stegen und Löchern, das beim Zerfallen aufreißt; geschlossen ist er nur am frischen Kamm und direkt am Ufer
            vec4 e = texture2D( lookNoise, p / 3.4 + ( b.rg - 0.5 ) * 0.22 + vec2( - 0.012, 0.02 ) * t );
            float netz = max( 1.0 - smoothstep( 0.02, 0.1, abs( e.g * 0.7 + b.g * 0.3 - 0.5 ) ), 0.7 * ( 1.0 - smoothstep( 0.02, 0.09, abs( c.g * 0.65 + e.r * 0.35 - 0.5 ) ) ) ) * ( 0.55 + 0.6 * c.a );
            surf *= mix( netz, 1.0, smoothstep( 0.12, 0.02, w ) * 0.6 );
            edge *= mix( netz * 0.8, 1.0, 1.0 - smoothstep( 0.05, 0.4, shore ) );
            float foam = clamp( surf + edge * ( 0.9 - 0.72 * vColor.b ) + cap, 0.0, 1.0 );
            diffuseColor.rgb = mix( col, vec3( 0.80, 0.84, 0.84 ), foam );
            float far = smoothstep( 20.0, 220.0, dist );
            // Von oben gesehen rauer: Sonst spiegelt jede Beule Himmel und Horizont hart nebeneinander, das Meer sähe gefleckt aus
            float steil = smoothstep( 0.12, 0.5, ( cameraPosition.y - vLookP.y ) / max( dist, 0.1 ) );
            lkRough = mix( mix( 0.09 + 0.08 * vColor.b + 0.2 * steil, 0.34, far ), 0.8, foam );
            lkNxy = ( ( a.rg - 0.5 ) * mix( 0.24, 0.1, steil ) + ( b.rg - 0.5 ) * 0.24 * ( 1.0 - far ) + ( c.rg - 0.5 ) * 0.26 * ( 1.0 - smoothstep( 8.0, 90.0, dist ) ) ) * mix( 1.0, 0.55, far ) * ( 1.0 - 0.72 * vColor.b );
            // Im Hafen keine Dünung, aber feine Kräusel: Ohne sie sieht das Wasser aus wie Milchglas. Eine Bö lässt sie stellenweise stärker werden
            float kr = vColor.b * ( 1.0 - smoothstep( 14.0, 70.0, dist ) ) * ( 0.45 + 1.1 * smoothstep( 0.35, 0.65, a.b ) );
            vec4 f = texture2D( lookNoise, vec2( p.x * 0.8 + p.y * 0.6, ( p.y * 0.8 - p.x * 0.6 ) * 2.2 ) / 1.15 + ( c.rg - 0.5 ) * 0.12 + vec2( 0.03, 0.09 ) * t );
            lkNxy += ( ( f.rg - 0.5 ) * 0.15 + ( c.gb - 0.5 ) * 0.1 ) * kr * ( 0.45 + 0.75 * steil );
            diffuseColor.rgb *= 1.0 + ( f.g - 0.5 ) * 0.7 * kr;
          }`,
      });
      const inner = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        inner.call(m, shader, r);
        // Boote, Pfähle und Felsen spiegeln sich im Wasser
        shader.fragmentShader = `#define LK_SPIEGEL\n${shader.fragmentShader}`;
        // In der Ferne geht die Fläche in dieselbe Meerfarbe über, die der Himmel unter dem Horizont zeigt.
        // Zum Rand der Fläche hin ganz, sonst liegt dort eine zweite Kante unter dem Horizont.
        shader.fragmentShader = shader.fragmentShader.replace(DUNST_ZIEL, /* glsl */ `lookSeaFar( lkW ), mix( lkF, vec3( 1.0 ), smoothstep( 220.0, 660.0, lkD ) ) );
  // Dünung und Windstreifen, quer zum Blick gezogen, dazu Glitzern in der Lichtbahn. Alles zieht langsam, nichts blinkt.
  // Fest in der Welt verankert (am Blick verankert lägen die Wellen als Kreise um die Kamera und zögen mit ihr mit); in der Ferne drückt die Perspektive sie von selbst zu Streifen
  vec2 lkR = normalize( lkV.xz ), lkP = vec2( dot( vLookP.xz, vec2( 0.94, 0.34 ) ), dot( vLookP.xz, vec2( - 0.34, 0.94 ) ) );
  float lkD1 = texture2D( lookNoise, lkP / vec2( 610.0, 270.0 ) + lookTime * vec2( 0.0006, 0.001 ) ).g * 0.35 + texture2D( lookNoise, lkP / vec2( 190.0, 71.0 ) + lookTime * vec2( 0.001, 0.004 ) ).r * 0.35 + texture2D( lookNoise, lkP / vec2( 57.0, 19.0 ) - lookTime * vec2( 0.002, 0.012 ) ).g * 0.3;
  float lkM = smoothstep( 30.0, 110.0, lkD );
  // Zum Horizont hin verschmelzen die Streifen, sonst liegen sie wie Linien auf dem Wasser
  gl_FragColor.rgb *= 1.0 + ( lkD1 - 0.5 ) * mix( 0.9, 0.5, smoothstep( 140.0, 620.0, lkD ) ) * lkM;
  float lkS = max( 0.0, dot( lkR, normalize( lookSunDir.xz + 1e-5 ) ) );
  gl_FragColor.rgb += lookSunGlow * smoothstep( 0.46, 0.86, lkD1 ) * ( 0.44 * pow( lkS, 90.0 ) + 0.13 * pow( lkS, 14.0 ) ) * lkM * smoothstep( 0.9, 0.3, lookSunDir.y );`);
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
      if (istBelag(id)) return surfaceMaterial(id, { ...druckBelag(id), ...patch[id] });
      if (istDruck(id)) return flatMaterial(id, druckOpts(id));
      throw new Error(`look: kein Material für ${id}`);
  }
}

/** Grobe Albedo je Material für den Abprall-Bake; tinted = mit Vertexfarbe malnehmen. */
export function roughAlbedo(id: string, patch: SurfacePatch = {}): { color: Color; tinted: boolean } {
  const spec = SPECS[id as LookId];
  if (spec) return { color: new Color(patch[id as LookId]?.tint ?? spec.tint), tinted: spec.tinted ?? false };
  if (id.startsWith('fundus:')) return { color: new Color(0.32, 0.3, 0.27), tinted: false };
  if (id === 'sea' || id === 'paddy') return { color: new Color(0.03, 0.08, 0.08), tinted: false };
  if (id === 'glass' || id === 'dark') return { color: new Color(0.03, 0.03, 0.03), tinted: false };
  return { color: new Color(0.7, 0.7, 0.7), tinted: true };
}

export function createLookMaterials(patch: SurfacePatch = {}): LookMaterialSet {
  ensureNoise();
  const cache = new Map<LookId, MeshStandardMaterial>();
  const schatten = new Map<string, MeshDepthMaterial>();
  let env: Texture | null = null;
  let envI = 1;
  const apply = (m: MeshStandardMaterial): void => {
    UMGEBUNG.env = env; UMGEBUNG.kraft = envI;
    if (!m.isMeshStandardMaterial) return;
    m.envMap = env;
    m.envMapIntensity = envI * ((m.userData.env as number | undefined) ?? 1);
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
    fundus(bild, art) {
      const id = `fundus:${bild}:${art}` as LookId;
      let m = cache.get(id);
      if (!m) {
        m = fundusMaterial(bild, art);
        apply(m);
        cache.set(id, m);
      }
      return m;
    },
    fundusSchatten(bild) {
      let d = schatten.get(bild);
      if (!d) {
        // Das Bild kommt nach, der Schattenstoff liest es erst beim Backen
        d = laubSchatten(fundusUniform(bild, true));
        schatten.set(bild, d);
      }
      return d;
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
