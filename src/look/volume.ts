/**
 * src/look/volume.ts: indirektes Licht ohne Vorab-Bake. Beim ersten Bild rendert die GPU die stehende Map aus vielen
 * Himmelsrichtungen als Tiefenbild und summiert je Voxel, wie viel Himmel er sieht (Kugelfunktion erster Ordnung). Danach
 * gibt ein Bild aus Sicht der Sonne die besonnten Flächen als kleine Lichtquellen ab (ein Abprall). Beides sind 3D-Texturen
 * (x, z, y), die jedes Look-Material liest. Kostet beim Start einmal Rechenzeit, im Spiel zwei bis drei Texturzugriffe.
 */

import {
  ClampToEdgeWrapping,
  AddEquation, Color, CustomBlending, DataTexture, DepthTexture, DoubleSide, FloatType, FrontSide, GLSL3, HalfFloatType, LinearFilter, Mesh,
  MeshBasicMaterial, NearestFilter, NoBlending, OneFactor, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RGBAFormat, Scene,
  ShaderMaterial, Vector3, WebGL3DRenderTarget, WebGLRenderTarget, Matrix4, type Group, type Material, type WebGLRenderer,
} from 'three';
import { LOOK } from './shared';
import { roughAlbedo } from './surfaces';
import type { Kit } from './kit';
import type { LookTheme } from './theme';

const DIRS = 56;
const DEPTH = 1024;
const RSM = 72;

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
  vec4 w = modelMatrix * vec4( position, 1.0 );
  vP = w.xyz;
  vN = normalize( mat3( modelMatrix ) * normal );
  vC = color;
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
void main() {
  oP = vec4( vP, 1.0 );
  oN = vec4( normalize( vN ), 1.0 );
  oC = vec4( albedo * mix( vec3( 1.0 ), vC, tinted ), 1.0 );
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
uniform int lamps;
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
  dirSum *= area;
  w *= area;
  // Lampen: Punktlichter mit weichem Kern, ab 9 m aus.
  for ( int i = 0; i < lamps; i++ ) {
    vec3 r = texelFetch( lampP, ivec2( i, 0 ), 0 ).xyz - p;
    float d2 = dot( r, r ), k = max( 0.0, 1.0 - d2 / 81.0 );
    if ( k <= 0.0 ) continue;
    vec3 e = texelFetch( lampC, ivec2( i, 0 ), 0 ).rgb * k * k / ( d2 + 1.2 );
    float y1 = dot( e, vec3( 0.33 ) );
    sum += e;
    dirSum += r / sqrt( d2 + 0.2 ) * y1;
    w += y1;
  }
  oC = vec4( sum, 1.0 );
  oD = vec4( dirSum, w );
}`;

export interface VolumeBake {
  dispose(): void;
}

function vol(w: number, h: number, d: number, count = 1): WebGL3DRenderTarget {
  const rt = new WebGL3DRenderTarget(w, h, d, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, count });
  for (const t of rt.textures) {
    t.generateMipmaps = false;
    (t as { wrapR?: number }).wrapR = ClampToEdgeWrapping;
  }
  return rt;
}

/** Statische Gruppe backen und die gemeinsamen Uniforms setzen. min/max = Spielzone samt Rand. */
export function bakeVolume(gl: WebGLRenderer, root: Group, theme: LookTheme, sunDir: Vector3, min: Vector3, max: Vector3, lamps: Kit['lamps'] = []): VolumeBake {
  const size = max.clone().sub(min);
  const nx = Math.round(size.x / 1.05), nz = Math.round(size.z / 1.05), ny = Math.round(size.y / 0.95);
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
    // Funken und Tropfen (Points) schreiben nur eine Farbe und gehören nicht ins gebackene Licht.
    if (!m.isMesh && (o as { isPoints?: boolean; isLine?: boolean }).isPoints && m.visible) {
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
  const accMat = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader: ACC_FRAG, depthTest: false, depthWrite: false, transparent: true,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
    uniforms: { depthMap: { value: depth.depthTexture }, view: { value: view }, volMin: { value: min }, volSize: { value: size }, dir: { value: new Vector3() }, layer: { value: 0 }, weight: { value: (2 * Math.PI) / DIRS } },
  });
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
  }
  const fill = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader: FILL_FRAG, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { src: { value: null }, layer: { value: 0 } } });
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
    const id = ((m.material as Material).name || '').replace('look:', '');
    let sm = rsmMats.get(id);
    if (!sm) {
      const alb = roughAlbedo(id, theme.surfaces);
      sm = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: RSM_VERT, fragmentShader: RSM_FRAG, vertexColors: true, side: FrontSide, uniforms: { albedo: { value: alb.color }, tinted: { value: alb.tinted ? 1 : 0 } } });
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
  for (const s of swapped) s.mesh.material = s.mat;
  const flux = new Color(theme.sun.color).multiplyScalar(theme.sun.intensity / Math.PI);
  const bx = Math.round(nx / 2), bz = Math.round(nz / 2), by = Math.round(ny / 2);
  const bounce = vol(bx, bz, by, 2);
  const lampTex = (get: (l: Kit['lamps'][number]) => readonly number[]): DataTexture => {
    const n = Math.max(1, lamps.length), d = new Float32Array(n * 4);
    lamps.forEach((l, i) => d.set(get(l), i * 4));
    const t = new DataTexture(d, n, 1, RGBAFormat, FloatType);
    t.needsUpdate = true;
    return t;
  };
  const lampP = lampTex((l) => l.at), lampC = lampTex((l) => l.color);
  const bm = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader: BOUNCE_FRAG, depthTest: false, depthWrite: false, blending: NoBlending,
    uniforms: { gP: { value: g.textures[0] }, gN: { value: g.textures[1] }, gC: { value: g.textures[2] }, volMin: { value: min }, volSize: { value: size }, layer: { value: 0 }, flux: { value: new Vector3(flux.r, flux.g, flux.b) }, area: { value: (4 * w2 * h2) / (RSM * RSM) }, lampP: { value: lampP }, lampC: { value: lampC }, lamps: { value: lamps.length } },
  });
  quad.material = bm;
  gl.autoClear = false;
  for (let k = 0; k < by; k++) {
    (bm.uniforms.layer as { value: number }).value = (k + 0.5) / by;
    gl.setRenderTarget(bounce, k);
    gl.render(qs, qc);
  }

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
  for (const m of [flat, accMat, fill, bm, ...rsmMats.values()]) m.dispose();
  quad.geometry.dispose();

  LOOK.lookVol.value = a.texture;
  LOOK.lookBounceC.value = bounce.textures[0] ?? null;
  LOOK.lookBounceD.value = bounce.textures[1] ?? null;
  LOOK.lookVolMin.value.copy(min);
  LOOK.lookVolInv.value.set(1 / size.x, 1 / size.y, 1 / size.z);
  LOOK.lookVolOn.value = 1;
  const kept = a;
  return {
    dispose() {
      if (LOOK.lookVol.value === kept.texture) {
        LOOK.lookVolOn.value = 0;
        LOOK.lookVol.value = LOOK.lookBounceC.value = LOOK.lookBounceD.value = null;
      }
      kept.dispose();
      bounce.dispose();
    },
  };
}
