/**
 * src/look/zwischenbild.ts: Zwischenbilder. Jedes zweite Bild wird nicht neu gerechnet, sondern aus dem letzten vollen Bild verschoben: Für jeden
 * Punkt steht im Tiefenbild, wo er in der Welt liegt, also lässt sich ausrechnen, wo ihn die neue Kamera sieht. Kostet unter einer Millisekunde
 * statt eines ganzen Bildes, und die Kamera folgt der Taste genauso schnell wie sonst (nichts wird zurückgehalten).
 *
 * Gesucht wird rückwärts: Zu jedem neuen Punkt der alte, der dorthin wandert, in wenigen Schritten angenähert. Der Fahrer bewegt sich mit der Kamera,
 * die Welt nicht: Was im Umkreis seiner Achse über dem Boden liegt, wandert um seinen eigenen Weg mit.
 */
import { HalfFloatType, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial, UnsignedByteType, Vector3, Vector4, WebGLRenderTarget, type DepthTexture, type PerspectiveCamera, type Texture, type WebGLRenderer } from 'three';
import { DECK_STACK_HEIGHT } from '../render/skater/deckGeometry';
import { BRETT, LOOK } from './shared';

/**
 * takt: So viele Bilder kommen aus einem vollen (1 = jedes voll, 2 = jedes zweite verschoben), gestellt von render/takter.ts.
 * fest: zum Messen von Hand gestellt, 0 = nicht.
 * darf: In dieser Ansicht erlaubt. Das sagt die Fahrt vor jedem Bild neu, sonst gilt nein (Menü, Filme, geteilter Bildschirm).
 */
export const TEMPO = { takt: 1, fest: 0, darf: false };

/** Springt die Kamera weiter oder dreht sie stärker als so in einem Bild, war es ein Schnitt: dann wird voll gerechnet. */
/** So viele Bilder lang wird voll gerechnet, wenn etwas zu nah vorbeizog. Danach fragt das nächste Zwischenbild neu. */
const NAH_BILDER = 6;
const SPRUNG_M = 1.5, SPRUNG_RAD = 0.07;

/** Feinheit der Vorsuche: je so viele Punkte ein Eintrag. */
const GROB = 8;

const WOHIN = /* glsl */ `
#define BODEN ${(0.012 - DECK_STACK_HEIGHT).toFixed(3)}
varying vec2 vUv; uniform sampler2D bild; uniform highp sampler2D tiefe; uniform mat4 altHeim; uniform mat4 neu; uniform mat4 direkt; uniform vec4 kasten;
uniform vec4 figur; uniform vec3 kopf; uniform vec3 weg; uniform vec3 auge; uniform vec3 nose; uniform vec3 oben;
// Wohin ein alter Punkt wandert, dazu sein neuer Abstand zur Kamera
vec3 wohin( vec2 uv ) {
  ivec2 ort = ivec2( clamp( uv, 0.0, 0.99999 ) * vec2( textureSize( tiefe, 0 ) ) );
  vec4 n = vec4( vec3( uv, texelFetch( tiefe, ort, 0 ).r ) * 2.0 - 1.0, 1.0 ), q;
  // Die Welt: eine Matrix. Nur wo im Bild der Fahrer sein kann, genauer hinsehen.
  if ( any( lessThan( uv, kasten.xy ) ) || any( greaterThan( uv, kasten.zw ) ) ) q = direkt * n;
  else {
    vec4 w = altHeim * n;
    vec3 p = w.xyz / w.w, a = kopf - figur.xyz, b = p - figur.xyz;
    float l = dot( a, a ), s = dot( b, a ) / max( l, 0.01 ), h = dot( b, oben ), v = dot( b, nose );
    // Nah an der Achse und über dem Boden: der Fahrer. Dazu das Brett, das sich im Manual mit einem Ende bis auf den Boden neigt.
    if ( s * sqrt( l ) > 0.03 && s < 1.35 && length( b - a * clamp( s, 0.0, 1.0 ) ) < 0.95 || h > BODEN && h < 0.2 && abs( v ) < 0.55 && length( b - oben * h - nose * v ) < 0.2 ) p += weg;
    else {
      // Verdeckt etwas den Fahrer, leuchtet sein Umriss durch (render/skater/durchblick.ts). Er steht nicht im Tiefenbild, wandert aber mit dem Fahrer.
      vec3 r = p - auge, m = figur.xyz + a * 0.5;
      float t = dot( m - auge, r ) / dot( r, r );
      if ( t > 1.0 && length( auge + r * t - m ) < 1.3 ) {
        vec3 c = texelFetch( bild, ort, 0 ).rgb;
        if ( c.r > 0.6 && c.b < 0.2 * c.r && abs( c.g / c.r - 0.62 ) < 0.14 ) p = auge + r * t + weg;
      }
    }
    q = neu * vec4( p, 1.0 );
    return vec3( q.xy / max( q.w, 0.05 ) * 0.5 + 0.5, q.w );
  }
  // direkt lässt den alten Abstand als gemeinsamen Teiler stehen
  float tief = 1.0 / ( altHeim[ 2 ].w * n.z + altHeim[ 3 ].w );
  return vec3( q.xy / max( q.w, 0.05 / tief ) * 0.5 + 0.5, q.w * tief );
}
// Zwölf Griffe ringsum in einer Schnecke
vec2 ringsum( int i, vec2 uv, vec2 g ) {
  float w = float( i ) * 2.39996;
  return clamp( uv + vec2( cos( w ) * g.y / g.x, sin( w ) ) * ( 0.006 + 0.0045 * float( i ) ), 0.5 / g, 1.0 - 0.5 / g );
}
`;

/** Vorsuche, grob: der Weg des Nächstgelegenen ringsum und sein Abstand. */
const VORSUCHE = /* glsl */ `${WOHIN}
void main() {
  vec2 g = vec2( textureSize( tiefe, 0 ) );
  vec3 nah = vec3( 0.0, 0.0, 6e4 );
  for ( int i = 0; i < 12; i ++ ) { vec2 p = ringsum( i, vUv, g ); vec3 e = wohin( p ); if ( e.z < nah.z ) nah = vec3( p - e.xy, e.z ); }
  gl_FragColor = vec4( nah, 1.0 );
}`;

/** Zieht etwas dicht vor der Kamera vorbei? Bleibt auch nur ein Punkt stehen, taugt das Verschieben hier nicht. */
const NAHPROBE = /* glsl */ `${WOHIN}
void main() { if ( distance( wohin( vUv ).xy, vUv ) < 0.1 ) discard; gl_FragColor = vec4( 1.0 ); }`;

const SUCHE = /* glsl */ `${WOHIN}
uniform sampler2D vorab;
// Von einem Anfang aus annähern. z: Abstand, w: wie weit daneben (in Bildpunkten)
vec4 naeher( vec2 q, vec2 rand, vec2 g ) {
  vec3 e = wohin( q );
  float f = length( ( e.xy - vUv ) * g );
  for ( int i = 0; i < 3 && f > 0.25; i ++ ) { q = clamp( q + ( vUv - e.xy ), rand, 1.0 - rand ); e = wohin( q ); f = length( ( e.xy - vUv ) * g ); }
  return vec4( q, e.z, f );
}
// Scharf statt weichgezeichnet: Catmull-Rom mit fünf Griffen, die Ecken tragen fast nichts bei
vec3 scharf( vec2 uv, vec2 g ) {
  vec2 p = uv * g, m = floor( p - 0.5 ) + 0.5, f = p - m;
  vec2 w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( -0.5 + 0.5 * f ), w12 = w1 + w2;
  vec2 a = ( m - 1.0 ) / g, b = ( m + w2 / w12 ) / g, c = ( m + 2.0 ) / g;
  vec4 s = vec4( texture2D( bild, b ).rgb, 1.0 ) * w12.x * w12.y;
  s += vec4( texture2D( bild, vec2( b.x, a.y ) ).rgb, 1.0 ) * w12.x * w0.y + vec4( texture2D( bild, vec2( b.x, c.y ) ).rgb, 1.0 ) * w12.x * w3.y;
  s += vec4( texture2D( bild, vec2( a.x, b.y ) ).rgb, 1.0 ) * w0.x * w12.y + vec4( texture2D( bild, vec2( c.x, b.y ) ).rgb, 1.0 ) * w3.x * w12.y;
  return clamp( s.rgb / s.a, 0.0, 1.0 );
}
void main() {
  vec2 g = vec2( textureSize( bild, 0 ) ), rand = 0.5 / g;
  vec4 a = naeher( vUv, rand, g );
  // Zweiter Anfang: der Weg des Nächstgelegenen ringsum. Sonst bleiben Seile, Pfosten und Äste vorn am alten Platz stehen.
  vec3 nah = texture2D( vorab, vUv ).xyz;
  vec4 b = nah.z < a.z * 0.9 ? naeher( clamp( vUv + nah.xy, rand, 1.0 - rand ), rand, g ) : a;
  bool gutA = a.w < 1.5, gutB = b.w < 1.5;
  vec4 q = gutB && ( ! gutA || b.z < a.z ) ? b : a;
  // Keins passt: Hier wird etwas frei. Dahinter liegt das Fernere, also dessen Weg. War dort noch der Fahrer oder ein Ast, dann die Farbe von nebenan.
  if ( ! gutA && ! gutB ) {
    vec4 fern = vec4( 0.0 ); float z = 0.0;
    for ( int i = 0; i < 12; i ++ ) { vec2 p = ringsum( i, vUv, g ); vec3 e = wohin( p ); if ( e.z > z ) { z = e.z; fern = vec4( p - e.xy, p ); } }
    vec2 s = clamp( vUv + fern.xy, rand, 1.0 - rand );
    q.xy = wohin( s ).z > z * 0.6 ? s : fern.zw;
  }
  gl_FragColor = vec4( scharf( q.xy, g ), 1.0 );
}`;

const P = new Vector3();

export class Zwischenbild {
  readonly ziel: WebGLRenderTarget;
  private readonly vorab: WebGLRenderTarget;
  private readonly grob: ShaderMaterial;
  private readonly nahprobe: ShaderMaterial;
  private readonly klein: WebGLRenderTarget;
  private readonly netz: Mesh;
  /** Laufende Abfrage der Nahprobe und ihr letztes Ergebnis. */
  private frage: WebGLQuery | null = null;
  private fragt = false;
  private zuNah = 0;
  private gl: WebGL2RenderingContext | null = null;
  private readonly szene = new Scene();
  private readonly blick = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stoff: ShaderMaterial;
  private readonly ort = new Vector3();
  private readonly dreh = new Quaternion();
  private readonly fuss = new Vector3();
  /** Gibt es ein volles Bild, von dem aus verschoben werden kann? */
  private da = false;

  constructor(b: number, h: number) {
    this.ziel = new WebGLRenderTarget(b, h, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: LinearFilter, depthBuffer: false });
    this.ziel.texture.name = 'kette:zwischenbild';
    this.vorab = new WebGLRenderTarget(Math.ceil(b / GROB), Math.ceil(h / GROB), { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    this.vorab.texture.name = 'kette:vorsuche';
    const gemeinsam = { depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      uniforms: { bild: { value: null }, tiefe: { value: null }, altHeim: { value: new Matrix4() }, neu: { value: new Matrix4() }, direkt: { value: new Matrix4() }, kasten: { value: new Vector4() }, vorab: { value: this.vorab.texture }, figur: { value: LOOK.lookFigur.value.clone() }, kopf: { value: new Vector3() }, weg: { value: new Vector3() }, auge: { value: this.ort }, nose: { value: BRETT.nose.clone() }, oben: { value: BRETT.oben.clone() } },
    };
    this.stoff = new ShaderMaterial({ ...gemeinsam, name: 'kette:zwischenbild', fragmentShader: SUCHE });
    this.grob = new ShaderMaterial({ ...gemeinsam, name: 'kette:vorsuche', fragmentShader: VORSUCHE });
    this.nahprobe = new ShaderMaterial({ ...gemeinsam, name: 'kette:nahprobe', fragmentShader: NAHPROBE });
    this.klein = new WebGLRenderTarget(108, 63, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    this.netz = new Mesh(new PlaneGeometry(2, 2), this.stoff);
    this.netz.frustumCulled = false;
    this.szene.add(this.netz);
  }

  /** Nach einem vollen Bild: Blick und Ort des Fahrers merken. */
  merke(camera: PerspectiveCamera): void {
    const u = this.stoff.uniforms as Record<string, { value: unknown }>;
    camera.matrixWorld.decompose(this.ort, this.dreh, new Vector3());
    (u.altHeim!.value as Matrix4).multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    (u.figur!.value as Vector4).copy(LOOK.lookFigur.value);
    (u.kopf!.value as Vector3).copy(LOOK.lookFigurK.value);
    (u.nose!.value as Vector3).copy(BRETT.nose);
    (u.oben!.value as Vector3).copy(BRETT.oben);
    this.fuss.set(LOOK.lookFigur.value.x, LOOK.lookFigur.value.y, LOOK.lookFigur.value.z);
    // Ausschnitt des alten Bildes, in dem Fahrer und Brett liegen können
    const f = LOOK.lookFigur.value, k = LOOK.lookFigurK.value, mitte = P.set((f.x + k.x) / 2, (f.y + k.y) / 2, (f.z + k.z) / 2).applyMatrix4(camera.matrixWorldInverse), t = -mitte.z, kasten = u.kasten!.value as Vector4;
    if (f.w < 0.5) kasten.set(2, 2, 2, 2);
    else if (t < 2.4) kasten.set(0, 0, 1, 1);
    else {
      const e = camera.projectionMatrix.elements, r = 1.9 / (t - 1.9) / 2, x = (mitte.x / t) * e[0]! * 0.5 + 0.5, y = (mitte.y / t) * e[5]! * 0.5 + 0.5;
      kasten.set(x - r * e[0]!, y - r * e[5]!, x + r * e[0]!, y + r * e[5]!);
    }
    this.da = true;
  }

  /** Passt die neue Kamera zum gemerkten Bild?  */
  geht(camera: PerspectiveCamera): boolean {
    if (!this.da) return false;
    const c = this.gl;
    if (c && this.frage && this.fragt && c.getQueryParameter(this.frage, c.QUERY_RESULT_AVAILABLE)) {
      this.fragt = false;
      this.zuNah = c.getQueryParameter(this.frage, c.QUERY_RESULT) ? NAH_BILDER : 0;
    }
    if (this.zuNah > 0) { this.zuNah -= 1; return false; }
    camera.updateMatrixWorld();
    const p = new Vector3(), q = new Quaternion();
    camera.matrixWorld.decompose(p, q, new Vector3());
    return p.distanceTo(this.ort) < SPRUNG_M && q.angleTo(this.dreh) < SPRUNG_RAD;
  }

  male(gl: WebGLRenderer, bild: Texture, tiefe: DepthTexture, camera: PerspectiveCamera, fuss: Vector3): void {
    const u = this.stoff.uniforms as Record<string, { value: unknown }>;
    u.bild!.value = bild;
    u.tiefe!.value = tiefe;
    (u.neu!.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    (u.weg!.value as Vector3).subVectors(fuss, this.fuss);
    (u.direkt!.value as Matrix4).multiplyMatrices(u.neu!.value as Matrix4, u.altHeim!.value as Matrix4);
    const c = (this.gl ??= gl.getContext() as WebGL2RenderingContext);
    if (!this.fragt && (this.frage ??= c.createQuery())) {
      this.netz.material = this.nahprobe;
      gl.setRenderTarget(this.klein);
      c.beginQuery(c.ANY_SAMPLES_PASSED_CONSERVATIVE, this.frage);
      gl.render(this.szene, this.blick);
      c.endQuery(c.ANY_SAMPLES_PASSED_CONSERVATIVE);
      this.fragt = true;
    }
    for (const [stoff, ziel] of [[this.grob, this.vorab], [this.stoff, this.ziel]] as const) {
      this.netz.material = stoff;
      gl.setRenderTarget(ziel);
      gl.render(this.szene, this.blick);
    }
  }
  setSize(b: number, h: number): void {
    this.ziel.setSize(b, h);
    this.vorab.setSize(Math.ceil(b / GROB), Math.ceil(h / GROB));
    this.da = false;
  }
  dispose(): void {
    this.ziel.dispose();
    this.vorab.dispose();
    this.stoff.dispose();
    this.grob.dispose();
    this.nahprobe.dispose();
    this.klein.dispose();
    if (this.frage) this.gl?.deleteQuery(this.frage);
    this.netz.geometry.dispose();
  }
}
