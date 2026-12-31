/**
 * src/look/laternen.ts: Schatten der Nachtlampen. Das Lichtfeld (volume.ts) ist mit 2 m je Feld zu grob dafür. Beim Kartenstart schaut deshalb
 * jede Lampe einmal nach unten (ein kleines Tiefenbild), und eine Karte von oben sammelt, wie viel ihres Lichts den Boden erreicht: für die oberste Fläche und
 * für die nächste darunter (unter Schirmen, Dächern, Brücken).
 * Im Spiel liest nur der Eckendurchgang (ecken.ts) diese Karte: ein Texturzugriff je Punkt in halber Auflösung.
 */
import {
  AddEquation, Color, CustomBlending, DepthTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, NearestFilter, NoBlending, OneFactor,
  OrthographicCamera, PerspectiveCamera, PlaneGeometry, RawShaderMaterial, Scene, Vector2, Vector3, Vector4, WebGLRenderTarget, type Group, type Material, type Object3D, type WebGLRenderer,
} from 'three';
import { TUNING } from '../core/tuning';
import type { Kit } from './kit';
import { LOOK } from './shared';

/** Punkte je Meter und höchste Kantenlänge der Karte, Kantenlänge des Tiefenbilds je Lampe, halber Blickwinkel, Nahgrenze (das Gehäuse zählt nicht). */
const JE_M = 9, GROESSTE = 2048, BILD = 256, WINKEL = 70, NAH = 0.55, HOECHSTENS = 420;
const TAN = Math.tan((WINKEL * Math.PI) / 180);

const ECKE = 'in vec3 position; void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const KOPF = 'precision highp float; precision highp sampler2D;\nout vec4 aus;\n';

/** Eine Lampe auf die Karte, je Ebene: was ankommt und was ohne Verdeckung ankäme. Halbschatten wachsen mit dem Abstand zum Hindernis. */
const LAMPE = `${KOPF}
uniform sampler2D hoch, zwei, tief; uniform vec4 lage, feld; uniform vec2 nf; uniform float kraft, oben, hoehe;
float fern( vec2 uv ) { float d = texture( tief, uv ).r; return nf.x * nf.y / ( nf.y - d * ( nf.y - nf.x ) ); }
vec2 licht( float tiefe ) {
  vec2 p = feld.xy + gl_FragCoord.xy * feld.zw;
  vec3 r = vec3( p.x, oben - tiefe * hoehe, p.y ) - lage.xyz;
  float d2 = dot( r, r ), k = max( 0.0, 1.0 - d2 / ( lage.w * lage.w ) ), t = - r.y;
  if ( tiefe >= 1.0 || k <= 0.0 || t < 0.3 ) return vec2( 0.0 );
  float e = kraft * k * k / ( d2 + 1.2 ) * ( 0.3 + 0.7 * t / sqrt( d2 ) ), offen = 1.0;
  vec2 q = r.xz / t / ${TAN.toFixed(4)}, uv = vec2( - q.x, q.y ) * 0.5 + 0.5;
  float rand = max( abs( q.x ), abs( q.y ) );
  if ( rand < 0.99 ) {
    // Erst schauen, wie weit weg das Hindernis steht, dann so weich lesen, wie eine Leuchte von 30 cm es zeigt
    float w0 = 6.2831853 * fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), zahl = 0.0, summe = 0.0, eng = 0.16 / ( t * ${TAN.toFixed(4)} ), nahe = t - 0.09 - 0.03 * length( q ) * t;
    for ( int i = 0; i < 12; i ++ ) {
      float a = sqrt( ( float( i ) + 0.5 ) / 12.0 ) * eng * 2.0, w = w0 + 2.3999632 * float( i ), z = fern( uv + a * vec2( cos( w ), sin( w ) ) );
      if ( z < nahe ) { summe += z; zahl += 1.0; }
    }
    if ( zahl > 0.0 ) {
      float z = summe / zahl, breit = clamp( 0.15 * ( t - z ) / z, 0.05, 0.6 ) / ( t * ${TAN.toFixed(4)} ) * 0.5;
      zahl = 0.0;
      for ( int i = 0; i < 20; i ++ ) {
        float a = sqrt( ( float( i ) + 0.5 ) / 20.0 ) * breit, w = w0 + 2.3999632 * float( i );
        zahl += step( fern( uv + a * vec2( cos( w ), sin( w ) ) ), nahe );
      }
      offen = 1.0 - zahl / 20.0 * ( 1.0 - smoothstep( 0.8, 0.98, rand ) );
    }
  }
  return vec2( e * offen, e );
}
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy );
  aus = vec4( licht( texelFetch( hoch, p, 0 ).r ), licht( texelFetch( zwei, p, 0 ).r ) );
}`;

/** Fertige Karte, je Ebene Höhe und Helligkeit gegenüber dem Boden ohne Schatten. Mond und Himmel (grund) füllen auf, helle Stellen sind schon gebremst. */
const FERTIG = `${KOPF}
uniform sampler2D hoch, zwei, summe; uniform float oben, hoehe, grund, deckel;
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy );
  vec4 s = texelFetch( summe, p, 0 );
  s /= 1.0 + deckel * s;
  vec2 h = oben - vec2( texelFetch( hoch, p, 0 ).r, texelFetch( zwei, p, 0 ).r ) * hoehe;
  aus = vec4( h.x, ( grund + s.r ) / ( grund + s.g ), h.y, ( grund + s.b ) / ( grund + s.a ) );
}`;

const roh = (fragmentShader: string, namen: readonly string[], dazu = false): RawShaderMaterial => new RawShaderMaterial({
  glslVersion: GLSL3, vertexShader: ECKE, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(namen.map((n) => [n, { value: null }])),
  ...(dazu ? { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor } : { blending: NoBlending }),
});
let stoffe: { readonly lampe: RawShaderMaterial; readonly fertig: RawShaderMaterial; readonly flach: MeshBasicMaterial; readonly unten: MeshBasicMaterial; readonly oberes: { value: DepthTexture | null } } | null = null;

/** Was unter der obersten Fläche liegt: alles, was höchstens so tief ist wie das erste Bild, fällt weg. Von Dächern zählt nur die Oberseite. */
function darunter(oberes: { value: DepthTexture | null }): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ name: 'laternen:unten', colorWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.oberes = oberes;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2D oberes;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( gl_FragCoord.z < texelFetch( oberes, ivec2( gl_FragCoord.xy ), 0 ).r + 0.008 ) discard;');
  };
  m.customProgramCacheKey = () => 'laternen-unten';
  return m;
}

export interface Laternen { readonly ziel: WebGLRenderTarget; readonly mass: Vector4 }

/** Diese Karte gilt ab jetzt, null = keine Lampenschatten. */
export function laternenZeigen(l: Laternen | null): void {
  LOOK.lookLaterne.value = l?.ziel.texture ?? null;
  if (l) LOOK.lookLaterneM.value.copy(l.mass); else LOOK.lookLaterneM.value.set(0, 0, 0, 0);
}

/** werfer = alles, was in der Sonne Schatten wirft; Laub und Zuschauer nur vor den Lampen, nicht als Boden. */
export function laternenBacken(gl: WebGLRenderer, root: Group, werfer: ReadonlySet<Object3D>, lampen: Kit['lamps'], min: Vector3, max: Vector3): Laternen | null {
  const gut = lampen.map((l) => ({ l, k: Math.max(...l.color), w: l.weit ?? 9 })).filter((q) => q.k > 6 && q.l.at[0] > min.x - 6 && q.l.at[2] > min.z - 6 && q.l.at[0] < max.x + 6 && q.l.at[2] < max.z + 6)
    .sort((p, q) => q.k * q.w - p.k * p.w).slice(0, HOECHSTENS);
  if (gut.length === 0) return null;
  const oberes = { value: null as DepthTexture | null }, w = stoffe ??= {
    oberes, unten: darunter(oberes), lampe: roh(LAMPE, ['hoch', 'zwei', 'tief', 'lage', 'feld', 'nf', 'kraft', 'oben', 'hoehe'], true), fertig: roh(FERTIG, ['hoch', 'zwei', 'summe', 'oben', 'hoehe', 'grund', 'deckel']),
    flach: new MeshBasicMaterial({ side: DoubleSide, colorWrite: false }),
  };
  const sx = max.x - min.x, sz = max.z - min.z, hoehe = max.y + 6 - (min.y - 2), oben = max.y + 6, b = Math.min(GROESSTE, Math.ceil(sx * JE_M)), h = Math.min(GROESSTE, Math.ceil(sz * JE_M));
  const vorher = gl.getRenderTarget(), auto = gl.autoClear, schatten = gl.shadowMap.enabled, farbe = gl.getClearColor(new Color()), deckend = gl.getClearAlpha();
  gl.shadowMap.enabled = false;
  gl.setClearColor(0x000000, 0);
  const weg: Object3D[] = [], getauscht: { m: Mesh; s: Material | Material[] }[] = [], laub: Mesh[] = [];
  root.traverse((o) => {
    const m = o as Mesh, zeichenbar = m.isMesh || (o as { isPoints?: boolean }).isPoints || (o as { isSprite?: boolean }).isSprite || (o as { isLine?: boolean }).isLine;
    if (!zeichenbar || !m.visible) return;
    if (!m.isMesh || !werfer.has(m)) { m.visible = false; weg.push(m); return; }
    getauscht.push({ m, s: m.material });
    if (m.customDepthMaterial) laub.push(m);
    m.material = m.customDepthMaterial ?? w.flach;
  });
  const welt = new Scene();
  welt.children = [root];
  welt.matrixWorldAutoUpdate = false;
  const tiefbild = (x: number, y: number): WebGLRenderTarget => new WebGLRenderTarget(x, y, { depthBuffer: true, depthTexture: new DepthTexture(x, y, FloatType), minFilter: NearestFilter, magFilter: NearestFilter });
  const hoch = tiefbild(b, h), zwei = tiefbild(b, h), tief = tiefbild(BILD, BILD), summe = new WebGLRenderTarget(b, h, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  const ziel = new WebGLRenderTarget(b, h, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  ziel.texture.name = 'laternen';
  // Der Boden von oben: x nach rechts, z in der Karte nach oben
  const von = new OrthographicCamera(-sx / 2, sx / 2, sz / 2, -sz / 2, 0, hoehe);
  von.position.set(min.x + sx / 2, oben, min.z + sz / 2);
  von.up.set(0, 0, 1);
  von.lookAt(von.position.x, oben - 1, von.position.z);
  von.updateMatrixWorld();
  for (const m of laub) m.visible = false;
  gl.autoClear = true;
  gl.setRenderTarget(hoch);
  gl.render(welt, von);
  w.oberes.value = hoch.depthTexture;
  for (const { m } of getauscht) if (!m.customDepthMaterial) m.material = w.unten;
  gl.setRenderTarget(zwei);
  gl.render(welt, von);
  for (const { m } of getauscht) if (!m.customDepthMaterial) m.material = w.flach;
  for (const m of laub) m.visible = true;
  const quad = new Mesh(new PlaneGeometry(2, 2), w.lampe), qs = new Scene(), qc = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  qs.add(quad);
  const u = w.lampe.uniforms, auge = new PerspectiveCamera(WINKEL * 2, 1, NAH, 20), nf = new Vector2(), lage = new Vector4();
  // Von oben gesehen läuft x in der Karte von rechts nach links (up = +z), das Feld rechnet mit umgekehrtem Vorzeichen
  u.hoch!.value = hoch.depthTexture; u.zwei!.value = zwei.depthTexture; u.tief!.value = tief.depthTexture; u.oben!.value = oben; u.hoehe!.value = hoehe; u.nf!.value = nf; u.lage!.value = lage;
  u.feld!.value = new Vector4(max.x, min.z, -sx / b, sz / h);
  gl.setRenderTarget(summe);
  gl.clear(true, false, false);
  summe.scissorTest = true;
  auge.up.set(0, 0, 1);
  for (const { l, k, w: weit } of gut) {
    const [x, y, z] = l.at, r = Math.min(weit, 4.5 * TAN + 2), x0 = Math.max(0, Math.floor(((max.x - x - r) / sx) * b)), x1 = Math.min(b, Math.ceil(((max.x - x + r) / sx) * b)), z0 = Math.max(0, Math.floor(((z - r - min.z) / sz) * h)), z1 = Math.min(h, Math.ceil(((z + r - min.z) / sz) * h));
    if (x1 <= x0 || z1 <= z0) continue;
    auge.far = weit + 1;
    auge.updateProjectionMatrix();
    auge.position.set(x, y, z);
    auge.lookAt(x, y - 1, z);
    auge.updateMatrixWorld();
    nf.set(NAH, auge.far); lage.set(x, y, z, weit); u.kraft!.value = k;
    gl.autoClear = true;
    gl.setRenderTarget(tief);
    gl.render(welt, auge);
    gl.autoClear = false;
    summe.scissor.set(x0, z0, x1 - x0, z1 - z0);
    gl.setRenderTarget(summe);
    gl.render(qs, qc);
    gl.getContext().flush();
  }
  const f = w.fertig.uniforms;
  f.hoch!.value = hoch.depthTexture; f.zwei!.value = zwei.depthTexture; f.summe!.value = summe.texture; f.oben!.value = oben; f.hoehe!.value = hoehe; f.grund!.value = TUNING.LATERNEN_GRUND; f.deckel!.value = TUNING.NACHT_DECKEL;
  quad.material = w.fertig;
  gl.setRenderTarget(ziel);
  gl.render(qs, qc);

  for (const { m, s } of getauscht) m.material = s;
  for (const m of weg) m.visible = true;
  welt.children = [];
  for (const m of [w.lampe, w.fertig]) for (const n in m.uniforms) m.uniforms[n]!.value = null;
  w.oberes.value = null;
  quad.geometry.dispose();
  for (const t of [hoch, zwei, tief]) { t.depthTexture?.dispose(); t.dispose(); }
  summe.dispose();
  gl.setRenderTarget(vorher);
  gl.autoClear = auto;
  gl.setClearColor(farbe, deckend);
  gl.shadowMap.enabled = schatten;
  return { ziel, mass: new Vector4(max.x, min.z, -1 / sx, 1 / sz) };
}
