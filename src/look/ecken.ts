/**
 * src/look/ecken.ts: Schatten in Ecken und unter Dingen, aus dem Tiefenbild gerechnet. Ein Durchgang in halber Auflösung sucht Verdeckung
 * und die letzten Zentimeter Sonnenschatten, zwei schmale glätten sein 4×4-Muster, gemischt wird im Tonwert-Durchgang der Kette.
 * Ersetzt N8AO: gleiche Schätzung und gleicher Eindruck, aber vier statt sechs Durchgänge und kein eigenes Vollbild.
 */
import { HalfFloatType, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Uniform, Vector2, Vector3, Vector4, WebGLRenderTarget, type DepthTexture, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { Effect } from 'postprocessing';
import { LOOK } from './shared';

/** Suchweite in Metern, Tiefe, ab der ein Ding im Vordergrund nicht mehr zählt, und wie kräftig Ecken abdunkeln. */
/** Wie stark Ecken abdunkeln. Nachts mehr: Dort trennt kein Sonnenschatten die Dinge vom Boden. theme.ts stellt es je Karte. */
export const ECKEN_KRAFT = new Uniform(3.9);
export const eckenKraft = (nacht: boolean, tag = 1): number => (nacht ? 1.4 : tag) * KRAFT;
const WEITE = 1.7, HOF = 0.204, KRAFT = 3.9, SONNE = 0.62;

export const ECKE = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
export const RAUM = /* glsl */ `
uniform highp sampler2D tiefe; uniform vec2 nf; uniform vec2 blick;
float fernAus( float d ) { return nf.x * nf.y / ( nf.y - d * ( nf.y - nf.x ) ); }
vec3 ort( vec2 uv, float fern ) { return vec3( ( uv * 2.0 - 1.0 ) / blick * fern, - fern ); }`;

function suche(proben: number): string {
  return /* glsl */ `
varying vec2 vUv; uniform vec4 sonne; uniform highp sampler2D laterne; uniform vec4 laterneM; uniform mat4 heim;
${RAUM}
void main() {
  ivec2 g = ivec2( textureSize( tiefe, 0 ) ), p = min( ivec2( vUv * vec2( g ) ), g - 1 );
  float d = texelFetch( tiefe, p, 0 ).r;
  if ( d >= 1.0 || sonne.w < 0.0 ) { gl_FragColor = vec4( 1.0, 1.0, 60000.0, 1.0 ); return; }
  vec2 e = 1.0 / vec2( g ), u = ( vec2( p ) + 0.5 ) * e;
  float fern = fernAus( d );
  vec3 o = ort( u, fern );
  // Normale aus den Nachbarn, je Achse die Seite ohne Kante
  float l = fernAus( texelFetch( tiefe, max( p - ivec2( 1, 0 ), ivec2( 0 ) ), 0 ).r ), r = fernAus( texelFetch( tiefe, min( p + ivec2( 1, 0 ), g - 1 ), 0 ).r );
  float b = fernAus( texelFetch( tiefe, max( p - ivec2( 0, 1 ), ivec2( 0 ) ), 0 ).r ), t = fernAus( texelFetch( tiefe, min( p + ivec2( 0, 1 ), g - 1 ), 0 ).r );
  vec3 dx = abs( l - fern ) < abs( r - fern ) ? o - ort( u - vec2( e.x, 0.0 ), l ) : ort( u + vec2( e.x, 0.0 ), r ) - o;
  vec3 dy = abs( b - fern ) < abs( t - fern ) ? o - ort( u - vec2( 0.0, e.y ), b ) : ort( u + vec2( 0.0, e.y ), t ) - o;
  vec3 n = normalize( cross( dx, dy ) );
  // 16 feste Drehungen in einem 4×4-Feld, das die Glättung genau herausmittelt
  ivec2 q = ivec2( gl_FragCoord.xy ) & 3;
  float feld = ( float( ( q.x * 5 + q.y * 11 + ( q.x ^ q.y ) * 7 ) & 15 ) + 0.5 ) / 16.0, feld2 = ( float( ( q.x * 13 + q.y * 6 + ( q.x & q.y ) * 9 ) & 15 ) + 0.5 ) / 16.0;
  vec3 h = abs( n.y ) > 0.99 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ), s1 = normalize( cross( h, n ) ), s2 = cross( n, s1 );
  // Ganz nah enger suchen und am Bildrand nie auf wenige Proben vertrauen: beides ergäbe Flecken
  float zu = 0.0, zahl = 0.0, boden = 0.0006 * fern, weite = min( ${WEITE.toFixed(2)}, 0.8 * fern );
  for ( int i = 0; i < ${proben}; i ++ ) {
    float k = ( float( i ) + 0.5 ) / ${proben}.0, w = 2.3999632 * float( i ) + 6.2831853 * feld, a = sqrt( k );
    vec3 s = o + weite * fract( feld2 + float( i ) * 0.618034 ) * ( ( s1 * cos( w ) + s2 * sin( w ) ) * a + n * sqrt( 1.0 - k ) );
    vec2 v = blick * s.xy / - s.z * 0.5 + 0.5;
    if ( s.z > - nf.x || v.x <= 0.0 || v.y <= 0.0 || v.x >= 1.0 || v.y >= 1.0 ) continue;
    float da = - s.z - fernAus( textureLod( tiefe, v, 0.0 ).r );
    zu += da > boden ? smoothstep( 0.0, 1.0, ${HOF.toFixed(3)} / da ) : 0.0;
    zahl += 1.0;
  }
  float ecke = 1.0 - zu / max( zahl, ${(proben * 0.6).toFixed(1)} ), nl = dot( n, sonne.xyz ), kontakt = 1.0;
  // Die letzten Zentimeter unter Rollen, Schuhen, Pfosten und Bordsteinen, für die eine Schattenkarte zu grob ist
  if ( fern < 24.0 && nl > 0.06 && sonne.w > 0.0 ) {
    vec3 f = o + n * ( 0.004 + 0.0011 * fern );
    float weit = 0.16 + 0.012 * fern, treffer = 0.0;
    for ( int i = 1; i <= 7; i ++ ) {
      float k = float( i ) / 7.0;
      vec3 s = f + sonne.xyz * weit * k * ( 0.4 + 0.6 * k );
      vec2 v = blick * s.xy / - s.z * 0.5 + 0.5;
      float da = - s.z - fernAus( textureLod( tiefe, v, 0.0 ).r );
      treffer = max( treffer, smoothstep( 0.003 + 0.0006 * fern, 0.012 + 0.0012 * fern, da ) * ( 1.0 - smoothstep( 0.09, 0.16, da ) ) * ( 1.0 - k * k * 0.75 ) );
    }
    // Boden braucht ihn auch bei tiefer Sonne. An Ärmeln, Gesichtern und Falten zeichnet streifendes Licht sonst die Dreiecke des Netzes nach
    float auf = smoothstep( 0.5, 0.85, dot( n, vec3( heim[ 0 ].y, heim[ 1 ].y, heim[ 2 ].y ) ) ), nah = 1.0 - smoothstep( 2.0, 7.0, fern );
    kontakt = 1.0 - sonne.w * treffer * smoothstep( mix( 0.06, 0.34, nah * ( 1.0 - auf ) ), mix( 0.2, 0.7, nah * ( 1.0 - auf ) ), nl ) * ( 1.0 - smoothstep( 14.0, 24.0, fern ) );
  }
  // Schatten der Nachtlampen: einmal beim Kartenstart gebacken, gilt auf der obersten Fläche und der nächsten darunter
  if ( laterneM.w > 0.0 ) {
    vec3 wo = ( heim * vec4( o, 1.0 ) ).xyz;
    vec2 lu = ( wo.xz - laterneM.xy ) * laterneM.zw;
    if ( min( lu.x, lu.y ) > 0.0 && max( lu.x, lu.y ) < 1.0 ) {
      vec4 lt = textureLod( laterne, lu, max( 0.0, log2( fern * 40.0 / ( blick.y * float( g.y ) ) ) ) );
      vec2 da = ( 1.0 - smoothstep( 0.14, 0.36, abs( wo.y - lt.rb ) ) ) * smoothstep( 0.35, 0.75, dot( n, vec3( heim[ 0 ].y, heim[ 1 ].y, heim[ 2 ].y ) ) );
      kontakt *= mix( 1.0, lt.g, da.x ) * mix( 1.0, lt.a, da.y );
    }
  }
  gl_FragColor = vec4( ecke, kontakt, fern, 1.0 );
}`;
}

/** Je Achse sieben Punkte mit den Gewichten 1 2 3 4 3 2 1: löscht das 4er-Muster genau und läuft weich aus. Nur über Punkte derselben Fläche. */
const GLATT = /* glsl */ `
uniform sampler2D roh; uniform vec2 achse;
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy ), rand = textureSize( roh, 0 ) - 1, schritt = ivec2( achse );
  vec4 m = texelFetch( roh, p, 0 );
  float summe = m.r * 4.0;
  float gewicht = 4.0, eng = 14.0 / m.b;
  for ( int i = - 3; i <= 3; i ++ ) {
    if ( i == 0 ) continue;
    vec3 a = texelFetch( roh, clamp( p + i * schritt, ivec2( 0 ), rand ), 0 ).rgb;
    float w = max( 1.0 - abs( a.b - m.b ) * eng, 0.0 ) * ( 4.0 - abs( float( i ) ) );
    summe += a.r * w; gewicht += w;
  }
  gl_FragColor = vec4( summe / gewicht, m.gb, 1.0 );
}`;

/** Mischt die Ecken ins volle Bild: vier Nachbarn aus der halben Auflösung, gewichtet nach Abstand und Tiefe. */
export class Eckenmischer extends Effect {
  constructor(ecken: Ecken) {
    super('Ecken', /* glsl */ `
      uniform sampler2D ecken; uniform highp sampler2D welttiefe; uniform vec2 eckenNf; uniform float eckenKraft;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        float d = texelFetch( welttiefe, ivec2( gl_FragCoord.xy ), 0 ).r;
        if ( d >= 1.0 ) { outputColor = inputColor; return; }
        float fern = eckenNf.x * eckenNf.y / ( eckenNf.y - d * ( eckenNf.y - eckenNf.x ) );
        ivec2 rand = textureSize( ecken, 0 ) - 1;
        vec2 p = uv * vec2( rand + 1 ) - 0.5, f = fract( p );
        ivec2 q = ivec2( floor( p ) );
        vec3 summe = vec3( 0.0 );
        for ( int i = 0; i < 4; i ++ ) {
          ivec2 k = ivec2( i & 1, i >> 1 );
          vec3 a = texelFetch( ecken, clamp( q + k, ivec2( 0 ), rand ), 0 ).rgb;
          vec2 w = mix( 1.0 - f, f, vec2( k ) );
          summe += vec3( a.rg, 1.0 ) * ( w.x * w.y + 0.002 ) * ( 0.0005 + max( 1.0 - abs( a.b - fern ) * 22.0 / fern, 0.0 ) );
        }
        summe.rg /= summe.b;
        float zu = max( pow( summe.r, eckenKraft ) * summe.g, 1e-4 );
        // Farbiger Rückwurf: Ecken dunkeln in ihrer eigenen Farbe ab statt grau (Jimenez u. a. 2016, genähert)
        vec3 c = inputColor.rgb;
        outputColor = vec4( c * pow( vec3( zu ), 1.12 - 0.5 * c / max( max( c.r, c.g ), max( c.b, 1e-4 ) ) ), inputColor.a );
      }`, { uniforms: new Map<string, Uniform>([['ecken', new Uniform(ecken.bild)], ['welttiefe', new Uniform(ecken.tiefe)], ['eckenNf', new Uniform(ecken.nf)], ['eckenKraft', ECKEN_KRAFT as Uniform]]) });
  }
}

export class Ecken {
  readonly nf = new Vector2();
  readonly tiefe: DepthTexture;
  /** Zum Messen und Vergleichen abschaltbar. */
  enabled = true;
  private readonly roh: WebGLRenderTarget;
  private readonly halb: WebGLRenderTarget;
  private readonly glatt: WebGLRenderTarget;
  private readonly szene = new Scene();
  private readonly auge = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly flaeche: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly sucher: ShaderMaterial;
  private readonly glaetter: ShaderMaterial;
  private readonly blick = new Vector2();
  private readonly sonne = new Vector4();
  private readonly richtung = new Vector3();
  private readonly heim = new Matrix4();

  constructor(tiefe: DepthTexture, b: number, h: number, proben: number) {
    this.tiefe = tiefe;
    const ziel = (name: string): WebGLRenderTarget => {
      const t = new WebGLRenderTarget(b >> 1, h >> 1, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
      t.texture.name = name;
      return t;
    };
    this.roh = ziel('kette:ecken-roh');
    this.halb = ziel('kette:ecken-halb');
    this.glatt = ziel('kette:ecken');
    const fest = { depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: ECKE };
    this.sucher = new ShaderMaterial({ ...fest, name: 'ecken:suche', fragmentShader: suche(proben), uniforms: { tiefe: { value: tiefe }, nf: { value: this.nf }, blick: { value: this.blick }, sonne: { value: this.sonne }, laterne: LOOK.lookLaterne, laterneM: LOOK.lookLaterneM, heim: { value: this.heim } } });
    this.glaetter = new ShaderMaterial({ ...fest, name: 'ecken:glatt', fragmentShader: GLATT, uniforms: { roh: { value: null }, achse: { value: new Vector2() } } });
    this.flaeche = new Mesh(new PlaneGeometry(2, 2), this.sucher);
    this.flaeche.frustumCulled = false;
    this.szene.add(this.flaeche);
  }

  get bild(): WebGLRenderTarget['texture'] {
    return this.glatt.texture;
  }

  render(gl: WebGLRenderer, camera: PerspectiveCamera): void {
    const e = camera.projectionMatrix.elements;
    this.nf.set(camera.near, camera.far);
    this.blick.set(e[0]!, e[5]!);
    this.heim.copy(camera.matrixWorld);
    const s = this.richtung.copy(LOOK.lookSunDir.value).transformDirection(camera.matrixWorldInverse);
    this.sonne.set(s.x, s.y, s.z, this.enabled ? SONNE : -1);
    this.male(gl, this.sucher, this.roh);
    const u = this.glaetter.uniforms;
    u.roh!.value = this.roh.texture;
    (u.achse!.value as Vector2).set(1, 0);
    this.male(gl, this.glaetter, this.halb);
    u.roh!.value = this.halb.texture;
    (u.achse!.value as Vector2).set(0, 1);
    this.male(gl, this.glaetter, this.glatt);
  }

  private male(gl: WebGLRenderer, stoff: ShaderMaterial, ziel: WebGLRenderTarget): void {
    this.flaeche.material = stoff;
    gl.setRenderTarget(ziel);
    gl.render(this.szene, this.auge);
  }

  setSize(b: number, h: number): void {
    this.roh.setSize(b >> 1, h >> 1);
    this.halb.setSize(b >> 1, h >> 1);
    this.glatt.setSize(b >> 1, h >> 1);
  }

  dispose(): void {
    this.roh.dispose();
    this.halb.dispose();
    this.glatt.dispose();
    this.sucher.dispose();
    this.glaetter.dispose();
    this.flaeche.geometry.dispose();
  }
}
