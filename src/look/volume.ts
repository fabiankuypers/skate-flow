/**
 * src/look/volume.ts: indirektes Licht ohne Vorab-Bake. Beim ersten Bild rendert die GPU die stehende Map aus vielen
 * Himmelsrichtungen als Tiefenbild und summiert je Voxel, wie viel Himmel er sieht (Kugelfunktion erster Ordnung). Danach
 * gibt ein Bild aus Sicht der Sonne die besonnten Flächen als kleine Lichtquellen ab, und sechs Ansichten tragen Himmels- und Sonnenlicht
 * mit der Farbe der Flächen noch zweimal weiter. Beides sind 3D-Texturen
 * (x, z, y), die jedes Look-Material liest. Kostet beim Start einmal Rechenzeit, im Spiel zwei bis drei Texturzugriffe.
 */

import {
  ClampToEdgeWrapping,
  AddEquation, Color, CustomBlending, DataTexture, DepthTexture, DoubleSide, FloatType, FrontSide, GLSL3, HalfFloatType, InstancedMesh, LinearFilter, Mesh,
  MeshBasicMaterial, NearestFilter, NoBlending, OneFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RGBAFormat, Scene,
  ShaderMaterial, Vector2, Vector3, Vector4, WebGL3DRenderTarget, WebGLRenderTarget, Matrix4, type Group, type Material, type WebGLRenderer,
} from 'three';
import { TUNING } from '../core/tuning';
import { LOOK } from './shared';
import { roughAlbedo } from './surfaces';
import type { Kit } from './kit';
import type { LookTheme } from './theme';

const DIRS = 56;
const DEPTH = 1024;
const RSM = 72;
/** Ansichten für den weiteren Weg des Lichts: von oben, viermal schräg, einmal von unten (Decken). Kantenlänge je Ansicht in Punkten. */
const WEG: readonly (readonly [number, number, number])[] = [[0, 1, 0], [0.77, 0.55, 0.32], [-0.32, 0.55, 0.77], [-0.77, 0.55, -0.32], [0.32, 0.55, -0.77], [0.05, -1, 0.05]];
const WEG_N = 44;

const QUAD_VERT = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

const ACC_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D depthMap;
uniform mat4 view;
uniform vec3 volMin;
uniform vec3 volSize;
uniform vec3 dir;
uniform float layer;
uniform float weight;
layout(location = 0) out vec4 o;
void main() {
  vec3 p = volMin + volSize * vec3( vUv.x, layer, vUv.y );
  vec3 q = ( view * vec4( p, 1.0 ) ).xyz * 0.5 + 0.5;
  float v = 0.0;
  vec2 t = 0.9 / vec2( textureSize( depthMap, 0 ) );
  v += step( q.z - 0.0009, texture( depthMap, q.xy + vec2( t.x, t.y ) ).r );
  v += step( q.z - 0.0009, texture( depthMap, q.xy + vec2( - t.x, t.y ) ).r );
  v += step( q.z - 0.0009, texture( depthMap, q.xy + vec2( t.x, - t.y ) ).r );
  v += step( q.z - 0.0009, texture( depthMap, q.xy - t ).r );
  v *= 0.25 * weight;
  o = vec4( dir * v, v );
}`;

/** Voxel im Inneren von Körpern sehen keinen Himmel: sie übernehmen den Wert ihrer Nachbarn, sonst dunkeln Wände nach. */
const FILL_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
uniform sampler3D src;
uniform float layer;
layout(location = 0) out vec4 o;
void main() {
  ivec3 s = textureSize( src, 0 );
  ivec3 c = ivec3( gl_FragCoord.xy, int( layer ) );
  vec4 v = texelFetch( src, c, 0 );
  if ( v.w < 0.02 ) {
    vec4 sum = vec4( 0.0 );
    float n = 0.0;
    for ( int x = -1; x <= 1; x++ ) for ( int y = -1; y <= 1; y++ ) for ( int z = -1; z <= 1; z++ ) {
      ivec3 k = c + ivec3( x, y, z );
      if ( any( lessThan( k, ivec3( 0 ) ) ) || any( greaterThanEqual( k, s ) ) ) continue;
      vec4 w = texelFetch( src, k, 0 );
      if ( w.w < 0.02 ) continue;
      float g = 1.0 / float( 1 + abs( x ) + abs( y ) + abs( z ) );
      sum += w * g;
      n += g;
    }
    if ( n > 0.0 ) v = sum / n;
  }
  o = v;
}`;

const RSM_VERT = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec3 vC;
void main() {
  vec4 w = vec4( position, 1.0 );
  vec3 n = normal;
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
    n = mat3( instanceMatrix ) * n;
  #endif
  w = modelMatrix * w;
  vP = w.xyz;
  vN = normalize( mat3( modelMatrix ) * n );
  vC = color.rgb;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const RSM_FRAG = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec3 vC;
uniform vec3 albedo;
uniform float tinted;
layout(location = 0) out vec4 oP;
layout(location = 1) out vec4 oN;
layout(location = 2) out vec4 oC;
uniform vec4 blick;
void main() {
  oP = vec4( vP, 1.0 );
  oN = vec4( normalize( vN ), blick.w );
  oC = vec4( albedo * mix( vec3( 1.0 ), vC, tinted ), 1.0 );
}`;

/** Helligkeit der gesehenen Flächen: Himmel mal Sicht plus was schon abgeprallt ist, mal Farbe. a = Fläche des Punkts, auf die Ansichten verteilt. */
const WEG_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
precision highp sampler3D;
uniform sampler2D gP, gN, gC;
uniform sampler3D sky, bC, bD;
uniform vec3 volMin, volInv, himmel;
uniform vec3 richtung[ ${WEG.length} ];
uniform float flaeche[ ${WEG.length} ];
layout(location = 0) out vec4 o;
void main() {
  ivec2 t = ivec2( gl_FragCoord.xy );
  vec4 P = texelFetch( gP, t, 0 );
  o = vec4( 0.0 );
  if ( P.w < 0.5 ) return;
  vec3 n = texelFetch( gN, t, 0 ).xyz;
  int k = t.x / ${WEG_N};
  float w = 0.0;
  for ( int i = 0; i < ${WEG.length}; i++ ) { float c = max( 0.0, dot( n, richtung[ i ] ) ); w += c * c; }
  vec3 q = clamp( ( P.xyz + n * 0.8 - volMin ) * volInv, 0.0, 1.0 ).xzy;
  vec4 s = texture( sky, q ), d = texture( bD, q );
  float v = clamp( ( 0.25 * s.w + 0.5 * dot( s.xyz, n ) ) / 3.1416, 0.0, 1.0 );
  vec3 e = texture( bC, q ).rgb * clamp( 0.25 + 0.5 * dot( d.xyz, n ) / max( d.w, 1e-4 ), 0.0, 1.0 ) / 3.1416;
  o = vec4( min( texelFetch( gC, t, 0 ).rgb, vec3( 0.8 ) ) * ( himmel * v + e ) * 1.7, flaeche[ k ] * max( 0.0, dot( n, richtung[ k ] ) ) / max( w, 0.05 ) );
}`;

const BOUNCE_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D gP;
uniform sampler2D gN;
uniform sampler2D gC;
uniform vec3 volMin;
uniform vec3 volSize;
uniform float layer;
uniform vec3 flux;
uniform float area;
uniform sampler2D lampP;
uniform sampler2D lampC;
uniform ivec2 lamps;
uniform float lampH;
uniform sampler2D wP, wN, wC;
uniform int weg;
layout(location = 0) out vec4 oC;
layout(location = 1) out vec4 oD;
void main() {
  vec3 p = volMin + volSize * vec3( vUv.x, layer, vUv.y );
  vec3 sum = vec3( 0.0 ), dirSum = vec3( 0.0 );
  float w = 0.0;
  for ( int y = 0; y < ${RSM}; y++ ) for ( int x = 0; x < ${RSM}; x++ ) {
    vec4 P = texelFetch( gP, ivec2( x, y ), 0 );
    if ( P.w < 0.5 ) continue;
    vec3 n = texelFetch( gN, ivec2( x, y ), 0 ).xyz;
    vec3 r = P.xyz - p;
    float d2 = dot( r, r );
    vec3 l = r / sqrt( d2 + 1e-4 );
    float ce = max( 0.0, - dot( n, l ) );
    float k = ce / ( d2 + area * 0.35 );
    vec3 e = texelFetch( gC, ivec2( x, y ), 0 ).rgb * k;
    float y1 = dot( e, vec3( 0.33 ) );
    sum += e;
    dirSum += l * y1;
    w += y1;
  }
  sum *= flux * area;
  dirSum *= area * dot( flux, vec3( 0.33 ) );
  w *= area * dot( flux, vec3( 0.33 ) );
  // Himmelslicht und schon einmal abgepralltes Licht, das von allen Flächen weiterläuft
  for ( int y = 0; y < weg; y++ ) for ( int x = 0; x < ${WEG_N * WEG.length}; x++ ) {
    vec4 C = texelFetch( wC, ivec2( x, y ), 0 );
    if ( C.a <= 0.0 ) continue;
    vec3 r = texelFetch( wP, ivec2( x, y ), 0 ).xyz - p;
    float d2 = dot( r, r );
    vec3 l = r / sqrt( d2 + 1e-4 );
    vec3 e = C.rgb * ( max( 0.0, - dot( texelFetch( wN, ivec2( x, y ), 0 ).xyz, l ) ) * C.a / ( d2 + C.a * 0.35 + 0.4 ) );
    float y1 = dot( e, vec3( 0.33 ) );
    sum += e;
    dirSum += l * y1;
    w += y1;
  }
  // Lampen: Punktlichter mit weichem Kern, jede mit eigener Reichweite.
  for ( int i = lamps.x; i < lamps.y; i++ ) {
    vec4 L = texelFetch( lampP, ivec2( i, 0 ), 0 );
    vec3 r = L.xyz - p;
    float d2 = dot( r, r ), k = max( 0.0, 1.0 - d2 / ( L.w * L.w ) );
    if ( k <= 0.0 ) continue;
    vec4 f = texelFetch( lampC, ivec2( i, 0 ), 0 );
    vec3 e = f.rgb * k * k / ( d2 + 1.2 );
    // Lampen auf einer oberen Ebene scheinen nicht durch deren Boden, erst an seinem Rand vorbei
    if ( f.a > 0.0 && r.y > lampH + 0.3 ) e *= smoothstep( f.a - 1.0, f.a + 1.5, length( r.xz ) * lampH / r.y );
    float y1 = dot( e, vec3( 0.33 ) );
    sum += e;
    dirSum += r / sqrt( d2 + 0.2 ) * y1;
    w += y1;
  }
  oC = vec4( sum, 1.0 );
  oD = vec4( dirSum, w );
}`;

/** Das Außengebiet einer weiten Karte: größerer Kasten, gröberes Raster, eigene Lampenliste. */
export interface Aussen { readonly min: Vector3; readonly max: Vector3; readonly lamps: Kit['lamps'] }

export interface VolumeBake {
  /** Vor jedem Bild: Dieses Feld gilt. Beim Szenenwechsel räumt die alte Szene manchmal erst nach der neuen auf, dann fehlte das Licht. */
  zeigen(): void;
  dispose(): void;
}

/**
 * Fertige Lichtfelder. Menü, Gespräch, Vorführung, Spiel und jeder neue Versuch bauen dieselbe Karte neu auf; das Licht darin bleibt
 * gleich und kostete jedes Mal ein bis zwei Sekunden. Die letzten bleiben deshalb liegen.
 */
interface Feld { readonly gl: WebGLRenderer; readonly schluessel: string; readonly himmel: WebGL3DRenderTarget; readonly abprall: WebGL3DRenderTarget; readonly min: Vector3; readonly size: Vector3; readonly teil: { readonly min: Vector3; readonly size: Vector3; readonly mass: Vector4 } | null; benutzt: number }
const FELDER: Feld[] = [];

function einsetzen(f: Feld): VolumeBake {
  f.benutzt++;
  let weg = false;
  const zeigen = (): void => {
    if (weg || (LOOK.lookVol.value === f.himmel.texture && LOOK.lookVolOn.value === 1)) return;
    LOOK.lookVol.value = f.himmel.texture;
    LOOK.lookBounceC.value = f.abprall.textures[0] ?? null;
    LOOK.lookBounceD.value = f.abprall.textures[1] ?? null;
    LOOK.lookVolMin.value.copy(f.min);
    LOOK.lookVolInv.value.set(1 / f.size.x, 1 / f.size.y, 1 / f.size.z);
    LOOK.lookVolOn.value = 1;
    LOOK.lookVolTeil.value.set(1, 0, 0, 0);
    if (f.teil) {
      LOOK.lookVolTeil.value.copy(f.teil.mass);
      LOOK.lookVolMin2.value.copy(f.teil.min);
      LOOK.lookVolInv2.value.set(1 / f.teil.size.x, 1 / f.teil.size.y, 1 / f.teil.size.z);
    }
  };
  zeigen();
  return {
    zeigen,
    dispose() {
      if (weg) return;
      weg = true;
      f.benutzt--;
      if (f.benutzt === 0 && LOOK.lookVol.value === f.himmel.texture) {
        LOOK.lookVolOn.value = 0;
        LOOK.lookVol.value = LOOK.lookBounceC.value = LOOK.lookBounceD.value = null;
      }
      aufraeumen(f.gl);
    },
  };
}

/** Behält die drei jüngsten Felder, gibt ältere und solche fremder Renderer frei, sobald sie niemand mehr zeigt. */
function aufraeumen(gl: WebGLRenderer): void {
  for (let i = FELDER.length - 1; i >= 0; i--) {
    const f = FELDER[i]!;
    if (f.benutzt > 0 || (f.gl === gl && i >= FELDER.length - 3)) continue;
    f.himmel.dispose(); f.abprall.dispose();
    FELDER.splice(i, 1);
  }
}

function vol(w: number, h: number, d: number, count = 1): WebGL3DRenderTarget {
  const rt = new WebGL3DRenderTarget(w, h, d, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, count });
  for (const t of rt.textures) {
    t.generateMipmaps = false;
    (t as { wrapR?: number }).wrapR = ClampToEdgeWrapping;
  }
  return rt;
}

/**
 * Die Rechenstoffe bleiben für immer: Nach jeder Karte weggeworfen, mussten ihre Programme beim nächsten Backen auf dem Hauptfaden neu
 * übersetzt werden (0,3 s je Karte). warmBacken stößt das Übersetzen schon an, während noch Bilder laden.
 */
const roh = (fragmentShader: string, namen: readonly string[], add = false): RawShaderMaterial => new RawShaderMaterial({
  glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(namen.map((n) => [n, { value: null }])),
  ...(add ? { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor } : { blending: NoBlending }),
});
const STAPEL = (n: number): string => `precision highp float;\nprecision highp sampler3D;\nuniform sampler3D t0, t1;\nuniform int z;\nlayout(location = 0) out vec4 a;\n${n > 1 ? 'layout(location = 1) out vec4 b;\n' : ''}void main() { ivec3 p = ivec3( ivec2( gl_FragCoord.xy ), z ); a = texelFetch( t0, p, 0 ); ${n > 1 ? 'b = texelFetch( t1, p, 0 );' : ''} }`;
let stoffe: { readonly acc: RawShaderMaterial; readonly fill: RawShaderMaterial; readonly bounce: RawShaderMaterial; readonly weg: RawShaderMaterial; readonly stapel: readonly RawShaderMaterial[]; readonly rsm: Map<string, ShaderMaterial> } | null = null;
const rechenstoffe = (): NonNullable<typeof stoffe> => stoffe ??= {
  acc: roh(ACC_FRAG, ['depthMap', 'view', 'volMin', 'volSize', 'dir', 'layer', 'weight'], true), fill: roh(FILL_FRAG, ['src', 'layer']),
  bounce: roh(BOUNCE_FRAG, ['gP', 'gN', 'gC', 'volMin', 'volSize', 'layer', 'flux', 'area', 'lampP', 'lampC', 'lamps', 'lampH', 'wP', 'wN', 'wC', 'weg']),
  weg: roh(WEG_FRAG, ['gP', 'gN', 'gC', 'sky', 'bC', 'bD', 'volMin', 'volInv', 'himmel', 'richtung', 'flaeche']), stapel: [1, 2].map((n) => roh(STAPEL(n), ['t0', 't1', 'z'])), rsm: new Map(),
};
const rsmStoff = (id: string): ShaderMaterial => {
  const m = rechenstoffe().rsm, da = m.get(id) ?? new ShaderMaterial({ glslVersion: GLSL3, vertexShader: RSM_VERT, fragmentShader: RSM_FRAG, vertexColors: true, side: FrontSide, uniforms: { albedo: { value: null }, tinted: { value: 0 }, blick: { value: new Vector4(0, 0, 0, 1) } } });
  m.set(id, da);
  return da;
};
const setze = (m: ShaderMaterial, werte: Readonly<Record<string, unknown>>): void => { for (const k in werte) m.uniforms[k]!.value = werte[k]; };

/** Programme fürs Backen im Hintergrund übersetzen lassen. */
export function warmBacken(gl: WebGLRenderer): void {
  if (stoffe || !gl.getContext().getSupportedExtensions()?.includes('KHR_parallel_shader_compile')) return;
  const w = rechenstoffe(), s = new Scene(), form = new PlaneGeometry(1, 1), ziel = new WebGLRenderTarget(1, 1), vorher = gl.getRenderTarget();
  for (const m of [w.acc, w.fill, w.bounce, w.weg, ...w.stapel, rsmStoff('')]) s.add(new Mesh(form, m));
  s.add(new InstancedMesh(form, rsmStoff('|viele'), 1));
  gl.setRenderTarget(ziel);
  void gl.compileAsync(s, new OrthographicCamera()).catch(() => undefined).then(() => { form.dispose(); ziel.dispose(); });
  gl.setRenderTarget(vorher);
}

/** Statische Gruppe backen und die gemeinsamen Uniforms setzen. min/max = Spielzone samt Rand. */
export function bakeVolume(gl: WebGLRenderer, root: Group, theme: LookTheme, sunDir: Vector3, min: Vector3, max: Vector3, lamps: Kit['lamps'] = [], weit: Aussen | null = null): VolumeBake {
  const size = max.clone().sub(min), fein = theme.lichtraum?.[4] ?? 1.05, gerade = (v: number): number => Math.max(2, 2 * Math.round(v / 2));
  const nx = Math.round(size.x / fein), nz = Math.round(size.z / fein), ny = gerade(size.y / Math.max(0.95, fein * 0.8));
  let netze = 0, punkte = 0, streu = 0;
  root.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.visible) { netze++; punkte += m.geometry.getAttribute('position')?.count ?? 0; } });
  for (const l of [...lamps, ...(weit?.lamps ?? [])]) streu = (streu * 31 + l.at[0] * 7 + l.at[1] * 13 + l.at[2] * 17 + l.color[0] * 3 + l.color[2] * 5 + (l.dach ?? 0) * 11) % 1e9;
  const schluessel = JSON.stringify([theme.id, theme.sun, theme.sky, theme.bounce, theme.surfaces === undefined ? 0 : Object.keys(theme.surfaces).length, min.toArray(), max.toArray(), sunDir.toArray(), lamps.length, streu, netze, punkte, weit?.min.toArray(), weit?.max.toArray()]);
  const liegt = FELDER.findIndex((f) => f.gl === gl && f.schluessel === schluessel);
  if (liegt >= 0) { const f = FELDER.splice(liegt, 1)[0]!; FELDER.push(f); return einsetzen(f); }
  let { himmel, abprall } = rechne(gl, root, theme, sunDir, min, max, lamps, nx, nz, ny, DIRS), teil: Feld['teil'] = null;
  if (weit) {
    const s = weit.max.clone().sub(weit.min), wy = gerade(s.y / 2), q = rechne(gl, root, theme, sunDir, weit.min, weit.max, weit.lamps, nx, nz, wy, 32);
    himmel = stapeln(gl, himmel, q.himmel); abprall = stapeln(gl, abprall, q.abprall);
    teil = { min: weit.min.clone(), size: s, mass: new Vector4(ny / (ny + wy), 1 / ny, 1 / wy, 1) };
  }
  const feld: Feld = { gl, schluessel, himmel, abprall, min: min.clone(), size, teil, benutzt: 0 };
  FELDER.push(feld);
  const aus = einsetzen(feld);
  aufraeumen(gl);
  return aus;
}

/** Zwei Lichtfelder gleicher Breite und Tiefe übereinander in eine Textur legen: unten der Platz, darüber das Außengebiet. */
function stapeln(gl: WebGLRenderer, a: WebGL3DRenderTarget, b: WebGL3DRenderTarget): WebGL3DRenderTarget {
  const n = a.textures.length, ziel = vol(a.width, a.height, a.depth + b.depth, n), vorher = gl.getRenderTarget(), auto = gl.autoClear;
  const m = rechenstoffe().stapel[n - 1]!;
  const quad = new Mesh(new PlaneGeometry(2, 2), m), s = new Scene(), c = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  s.add(quad);
  gl.autoClear = false;
  for (let k = 0; k < ziel.depth; k++) {
    const q = k < a.depth ? a : b;
    m.uniforms.t0!.value = q.textures[0]; m.uniforms.t1!.value = q.textures[n - 1]; m.uniforms.z!.value = k < a.depth ? k : k - a.depth;
    gl.setRenderTarget(ziel, k);
    gl.render(s, c);
  }
  m.uniforms.t0!.value = m.uniforms.t1!.value = null;
  gl.setRenderTarget(vorher);
  gl.autoClear = auto;
  quad.geometry.dispose(); a.dispose(); b.dispose();
  return ziel;
}

/** Ein Lichtfeld rechnen: erst die Himmelssicht je Voxel, dann Sonne, Lampen und ihr weiterer Weg. */
function rechne(gl: WebGLRenderer, root: Group, theme: LookTheme, sunDir: Vector3, min: Vector3, max: Vector3, lamps: Kit['lamps'], nx: number, nz: number, ny: number, DIRS: number): { himmel: WebGL3DRenderTarget; abprall: WebGL3DRenderTarget } {
  const size = max.clone().sub(min);
  // Nach der Höhe sortiert: Jede Schicht rechnet nur die Lampen, die bis zu ihr reichen
  lamps = [...lamps].sort((p, q) => p.at[1] - q.at[1]);
  // Ein einziger langer Auftrag wird von macOS verworfen, wenn die Grafikkarte beschäftigt ist: Dann fehlte das Lampenlicht ganz
  const abschicken = (): void => gl.getContext().flush();
  const prevTarget = gl.getRenderTarget();
  const prevAuto = gl.autoClear;
  const prevColor = gl.getClearColor(new Color());
  const prevAlpha = gl.getClearAlpha();
  const prevShadow = gl.shadowMap.enabled;
  gl.shadowMap.enabled = false;
  gl.setClearColor(0x000000, 0);

  const hidden: Mesh[] = [];
  const meshes: Mesh[] = [];
  root.traverse((o) => {
    const m = o as Mesh;
    // Funken (Points), Schilder (Sprite) und Linien schreiben nur eine Farbe und gehören nicht ins gebackene Licht.
    const art = o as { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
    if ((art.isPoints || art.isSprite || art.isLine) && m.visible) {
      m.visible = false;
      hidden.push(m);
    }
    if (!m.isMesh || !m.visible) return;
    if (m.userData.noVolume === true || (m.material as Material).transparent) {
      m.visible = false;
      hidden.push(m);
    } else meshes.push(m);
  });

  const world = new Scene();
  world.children = [root];
  world.matrixWorldAutoUpdate = false;
  root.updateWorldMatrix(true, true);

  // --- Himmelssicht ---------------------------------------------------------------------------------
  const depth = new WebGLRenderTarget(DEPTH, DEPTH, { depthBuffer: true, depthTexture: new DepthTexture(DEPTH, DEPTH, FloatType), minFilter: NearestFilter, magFilter: NearestFilter });
  const flat = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false });
  world.overrideMaterial = flat;
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qs = new Scene();
  qs.add(quad);
  const qc = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const view = new Matrix4();
  const accMat = rechenstoffe().acc;
  setze(accMat, { depthMap: depth.depthTexture, view, volMin: min, volSize: size, dir: new Vector3(), layer: 0, weight: (2 * Math.PI) / DIRS });
  const u = accMat.uniforms as Record<string, { value: unknown }>;
  let a = vol(nx, nz, ny), b = vol(nx, nz, ny);
  for (let k = 0; k < ny; k++) {
    gl.setRenderTarget(a, k);
    gl.clear(true, false, false);
  }
  const centre = min.clone().add(max).multiplyScalar(0.5);
  const R = size.length() / 2;
  const cam = new OrthographicCamera(-R, R, R, -R, 0, 2 * R + 60);
  for (let i = 0; i < DIRS; i++) {
    // Gleichverteilt über den oberen Halbraum.
    const y = (i + 0.5) / DIRS, r = Math.sqrt(1 - y * y), t = i * 2.399963;
    const d = new Vector3(Math.cos(t) * r, y, Math.sin(t) * r);
    cam.position.copy(centre).addScaledVector(d, R + 30);
    cam.up.set(0, y > 0.95 ? 0 : 1, y > 0.95 ? 1 : 0);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    gl.autoClear = true;
    gl.setRenderTarget(depth);
    gl.render(world, cam);
    gl.autoClear = false;
    quad.material = accMat;
    (u.dir as { value: Vector3 }).value.copy(d);
    for (let k = 0; k < ny; k++) {
      (u.layer as { value: number }).value = (k + 0.5) / ny;
      gl.setRenderTarget(a, k);
      gl.render(qs, qc);
    }
    abschicken();
  }
  const fill = rechenstoffe().fill;
  for (let pass = 0; pass < 2; pass++) {
    quad.material = fill;
    (fill.uniforms.src as { value: unknown }).value = a.texture;
    for (let k = 0; k < ny; k++) {
      (fill.uniforms.layer as { value: number }).value = k;
      gl.setRenderTarget(b, k);
      gl.render(qs, qc);
    }
    [a, b] = [b, a];
  }

  // --- Sonnenabprall ----------------------------------------------------------------------------------
  world.overrideMaterial = null;
  const g = new WebGLRenderTarget(RSM, RSM, { count: 3, type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
  const swapped: { mesh: Mesh; mat: Material | Material[] }[] = [];
  const rsmMats = new Map<string, ShaderMaterial>();
  for (const m of meshes) {
    const id0 = ((m.material as Material).name || '').replace('look:', '');
    // Netze mit vielen Exemplaren brauchen einen eigenen Shader.
    const id = id0 + ((m as { isInstancedMesh?: boolean }).isInstancedMesh ? '|viele' : '');
    let sm = rsmMats.get(id);
    if (!sm) {
      const alb = roughAlbedo(id0, theme.surfaces);
      sm = rsmStoff(id);
      setze(sm, { albedo: alb.color, tinted: alb.tinted ? 1 : 0 });
      rsmMats.set(id, sm);
    }
    swapped.push({ mesh: m, mat: m.material });
    m.material = sm;
  }
  const right = new Vector3(0, 1, 0).cross(sunDir).normalize(), up = sunDir.clone().cross(right).normalize();
  let w2 = 0, h2 = 0;
  for (let i = 0; i < 8; i++) {
    const p = new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).sub(centre);
    w2 = Math.max(w2, Math.abs(p.dot(right)));
    h2 = Math.max(h2, Math.abs(p.dot(up)));
  }
  const sc = new OrthographicCamera(-w2, w2, h2, -h2, 0, 2 * R + 60);
  sc.position.copy(centre).addScaledVector(sunDir, R + 30);
  sc.up.set(0, 1, 0);
  sc.lookAt(centre);
  sc.updateMatrixWorld();
  gl.autoClear = true;
  gl.setRenderTarget(g);
  gl.render(world, sc);
  const weg = new WebGLRenderTarget(WEG_N * WEG.length, WEG_N, { count: 3, type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
  const blicke = WEG.map((d) => new Vector3(...d).normalize()), flaechen: number[] = [];
  gl.setRenderTarget(weg);
  gl.clear();
  gl.autoClear = false;
  blicke.forEach((d, i) => {
    const r = new Vector3(d.z, 0, -d.x).lengthSq() < 0.01 ? new Vector3(1, 0, 0) : new Vector3(d.z, 0, -d.x).normalize(), o = d.clone().cross(r).normalize();
    const breit = (a: Vector3): number => (Math.abs(a.x) * size.x + Math.abs(a.y) * size.y + Math.abs(a.z) * size.z) / 2, w = breit(r), h = breit(o);
    const c = new OrthographicCamera(-w, w, h, -h, 0, 2 * R + 60);
    c.position.copy(centre).addScaledVector(d, R + 30);
    c.up.copy(o);
    c.lookAt(centre);
    c.updateMatrixWorld();
    flaechen.push((4 * w * h) / (WEG_N * WEG_N));
    weg.viewport.set(i * WEG_N, 0, WEG_N, WEG_N);
    weg.scissor.set(i * WEG_N, 0, WEG_N, WEG_N);
    weg.scissorTest = true;
    gl.setRenderTarget(weg);
    gl.render(world, c);
  });
  for (const s of swapped) s.mesh.material = s.mat;
  const flux = new Color(theme.sun.color).multiplyScalar(theme.sun.intensity / Math.PI);
  const bx = Math.round(nx / 2), bz = Math.round(nz / 2), by = Math.round(ny / 2);
  let bounce = vol(bx, bz, by, 2), bounce1 = vol(bx, bz, by, 2);
  const lampTex = (get: (l: Kit['lamps'][number]) => readonly number[]): DataTexture => {
    const n = Math.max(1, lamps.length), d = new Float32Array(n * 4);
    lamps.forEach((l, i) => d.set(get(l), i * 4));
    const t = new DataTexture(d, n, 1, RGBAFormat, FloatType);
    t.needsUpdate = true;
    return t;
  };
  const lampP = lampTex((l) => [...l.at, l.weit ?? 9]), lampC = lampTex((l) => [...l.color, l.dach ?? 0]);
  const bm = rechenstoffe().bounce;
  setze(bm, { gP: g.textures[0], gN: g.textures[1], gC: g.textures[2], volMin: min, volSize: size, layer: 0, flux: new Vector3(flux.r, flux.g, flux.b), area: (4 * w2 * h2) / (RSM * RSM), lampP, lampC, lamps: new Vector2(0, lamps.length), lampH: TUNING.NACHT_LAMPEN_HOEHE_M, wP: weg.textures[0], wN: weg.textures[1], wC: null, weg: 0 });
  gl.autoClear = false;
  const him = LOOK.lookSkyZenith.value.clone().multiplyScalar(0.35).add(LOOK.lookSkyMid.value.clone().multiplyScalar(0.4)).add(LOOK.lookSkyHorizon.value.clone().multiplyScalar(0.25)).multiplyScalar(theme.sky.light);
  const hell = new WebGLRenderTarget(WEG_N * WEG.length, WEG_N, { type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  const wm = rechenstoffe().weg;
  setze(wm, { gP: weg.textures[0], gN: weg.textures[1], gC: weg.textures[2], sky: a.texture, bC: null, bD: null, volMin: min, volInv: new Vector3(1 / size.x, 1 / size.y, 1 / size.z), himmel: new Vector3(him.r, him.g, him.b), richtung: blicke, flaeche: flaechen });
  // Erst nur Sonne und Lampen, dann zweimal der Weg über alle Flächen: drei Abpraller der Sonne, zwei des Himmels
  for (let gang = 0; gang < 3; gang++) {
    if (gang > 0) {
      [bounce, bounce1] = [bounce1, bounce];
      quad.material = wm;
      const wu = wm.uniforms as Record<string, { value: unknown }>;
      wu.bC!.value = bounce1.textures[0]; wu.bD!.value = bounce1.textures[1];
      gl.setRenderTarget(hell);
      gl.render(qs, qc);
      const bu = bm.uniforms as Record<string, { value: unknown }>;
      bu.wC!.value = hell.texture; bu.weg!.value = WEG_N;
    }
    quad.material = bm;
    for (let k = 0; k < by; k++) {
      const h = min.y + (size.y * (k + 0.5)) / by, reicht = (l: Kit['lamps'][number]): boolean => Math.abs(l.at[1] - h) < (l.weit ?? 9);
      (bm.uniforms.layer as { value: number }).value = (k + 0.5) / by;
      const von = lamps.findIndex(reicht);
      let bis = lamps.length;
      while (bis > von + 1 && !reicht(lamps[bis - 1]!)) bis--;
      (bm.uniforms.lamps as { value: Vector2 }).value.set(Math.max(0, von), von < 0 ? 0 : bis);
      gl.setRenderTarget(bounce, k);
      gl.render(qs, qc);
      abschicken();
    }
  }
  const fertig = bounce;
  bounce1.dispose(); weg.dispose(); hell.dispose();

  for (const m of hidden) m.visible = true;
  world.children = [];
  gl.setRenderTarget(prevTarget);
  gl.autoClear = prevAuto;
  gl.setClearColor(prevColor, prevAlpha);
  gl.shadowMap.enabled = prevShadow;
  b.dispose();
  g.dispose();
  lampP.dispose();
  lampC.dispose();
  depth.depthTexture?.dispose();
  depth.dispose();
  flat.dispose();
  // Nichts von dieser Karte festhalten
  for (const m of [accMat, fill, bm, wm]) for (const k in m.uniforms) m.uniforms[k]!.value = null;
  quad.geometry.dispose();

  return { himmel: a, abprall: fertig };
}
