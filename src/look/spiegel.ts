/**
 * src/look/spiegel.ts: das Spiegelbild der Böden. Für jeden Punkt mit Boden läuft ein Strahl durch die Tiefe des gerade fertigen Bildes; Treffer und
 * freier Himmel landen in halber Größe in einem eigenen Bild mit Mip-Stufen. Die Böden lesen es im nächsten Bild an derselben Stelle der Welt (surfaces.ts)
 * und nehmen je nach Rauheit eine weichere Stufe. So gibt es an Umrissen weder Klötzchen noch Fetzen, und die Suche läuft einmal statt in jedem Stoff.
 */
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { ECKE, RAUM } from './ecken';
import { LOOK } from './shared';

const SUCHE = /* glsl */ `
varying vec2 vUv; uniform sampler2D vor; uniform mat4 vorM; uniform mat4 heim; uniform vec4 figur; uniform vec3 figurK;
${RAUM}
float vorTiefe( vec2 uv ) { return texelFetch( vor, ivec2( uv * vec2( textureSize( vor, 0 ) ) ), 0 ).a; }
// Nächster Abstand eines Punktes zur Achse der Figur
float figurNah( vec3 p ) {
  vec3 a = figurK - figur.xyz, b = p - figur.xyz;
  return distance( b, a * clamp( dot( b, a ) / max( dot( a, a ), 0.01 ), 0.0, 1.0 ) );
}
// Von der Figur kennt das Bild nur die Kameraseite; daraus würden Fetzen. Darum ein weicher Körper um ihre Achse, Farbe aus dem Bild an der gleichen Höhe.
vec4 figurBild( vec3 p, vec3 r ) {
  vec3 m = figur.xyz - p;
  if ( figur.w < 0.5 || dot( m, m ) > 60.0 ) return vec4( 0.0 );
  vec3 a = figurK - figur.xyz;
  float aa = max( dot( a, a ), 0.01 ), ar = dot( a, r ), n = max( aa - ar * ar, 1e-3 );
  float s = clamp( ( ar * dot( m, r ) - dot( m, a ) ) / n, 0.0, 1.0 );
  vec3 q = m + a * s;
  float t = max( dot( q, r ), 0.0 ), d = length( q - r * t );
  // Beine schmal, Rumpf breiter, Kopf wieder schmal
  float breit = mix( 0.1, 0.24, smoothstep( 0.05, 0.6, s ) ) * ( 1.0 - 0.35 * smoothstep( 0.82, 1.0, s ) ), weich = 0.05 + t * 0.05;
  float alpha = ( 1.0 - smoothstep( breit - weich * 0.6, breit + weich, d ) ) * breit / ( breit + weich * 0.4 );
  if ( alpha < 0.004 ) return vec4( 0.0 );
  vec4 c = vorM * vec4( figur.xyz + a * clamp( s, 0.1, 0.95 ), 1.0 );
  vec2 uv = c.xy / max( c.w, 0.2 ) * 0.5 + 0.5;
  return vec4( c.w > 0.2 && all( greaterThan( uv, vec2( 0.0 ) ) ) && all( lessThan( uv, vec2( 1.0 ) ) ) ? textureLod( vor, uv, 3.0 ).rgb * 0.75 : vec3( 0.06 ), alpha );
}
float rand( vec2 uv ) {
  vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.09, 0.05 ), uv ) * ( 1.0 - smoothstep( vec2( 0.88, 0.74 ), vec2( 1.0 ), uv ) );
  return e.x * e.y;
}
vec4 strahl( vec3 p, vec3 r ) {
  float korn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), alt = 0.0, t = 0.06 + 0.05 * korn;
  for ( int i = 0; i < 26; i ++ ) {
    vec4 q = vorM * vec4( p + r * t, 1.0 );
    if ( q.w < 0.2 ) return vec4( 0.0 );
    vec2 uv = q.xy / q.w * 0.5 + 0.5;
    if ( uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0 ) return vec4( 0.0 );
    float d = q.w - vorTiefe( uv );
    if ( d > 0.0 && d < max( 0.6, ( t - alt ) * 1.6 ) && ! ( figur.w > 0.5 && figurNah( p + r * t ) < 1.2 ) ) {
      float a = alt, b = t;
      for ( int k = 0; k < 7; k ++ ) {
        float m = 0.5 * ( a + b );
        q = vorM * vec4( p + r * m, 1.0 );
        uv = q.xy / q.w * 0.5 + 0.5;
        if ( q.w > vorTiefe( uv ) ) b = m; else a = m;
      }
      // Unsicherer Treffer (Umriss, dünnes Teil): Dort steht die verwaschene Umgebung der Stelle statt eines Fetzens
      float sicher = 1.0 - smoothstep( 0.15 + 0.03 * b, 0.6 + 0.09 * b, abs( q.w - textureLod( vor, uv, 1.0 ).a ) );
      return vec4( mix( textureLod( vor, uv, 5.0 ).rgb, textureLod( vor, uv, 0.5 ).rgb, sicher ), rand( uv ) );
    }
    alt = t;
    t = t * ( 1.2 + 0.06 * korn ) + 0.045;
  }
  // Nichts getroffen: Himmel oder ferner Hintergrund. Feuchter Boden zeigt ihn gedämpft, sonst stehen weiße Flecken im Bild.
  vec4 q = vorM * vec4( p + r * 400.0, 1.0 );
  if ( q.w < 0.2 ) return vec4( 0.0 );
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if ( uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0 ) return vec4( 0.0 );
  float frei = smoothstep( 0.5, 0.9, textureLod( vor, uv, 1.0 ).a / max( alt, 0.1 ) );
  return vec4( textureLod( vor, uv, mix( 5.0, 1.0, frei ) ).rgb * mix( 1.0, 0.55, frei ), rand( uv ) );
}
void main() {
  ivec2 g = textureSize( tiefe, 0 ), p = min( ivec2( vUv * vec2( g ) ), g - 1 );
  float d = texelFetch( tiefe, p, 0 ).r;
  // Was kein Boden ist, zeigt sich selbst: Beim Weichzeichnen läuft so am Fuß eines Dings seine eigene Farbe in den Boden, kein heller Saum
  vec4 selbst = vec4( textureLod( vor, vUv, 1.0 ).rgb, 1.0 );
  gl_FragColor = selbst;
  if ( d >= 1.0 ) return;
  vec2 e = 1.0 / vec2( g ), u = ( vec2( p ) + 0.5 ) * e;
  float fern = fernAus( d );
  vec3 o = ort( u, fern );
  float l = fernAus( texelFetch( tiefe, max( p - ivec2( 1, 0 ), ivec2( 0 ) ), 0 ).r ), r = fernAus( texelFetch( tiefe, min( p + ivec2( 1, 0 ), g - 1 ), 0 ).r );
  float b = fernAus( texelFetch( tiefe, max( p - ivec2( 0, 1 ), ivec2( 0 ) ), 0 ).r ), t = fernAus( texelFetch( tiefe, min( p + ivec2( 0, 1 ), g - 1 ), 0 ).r );
  vec3 dx = abs( l - fern ) < abs( r - fern ) ? o - ort( u - vec2( e.x, 0.0 ), l ) : ort( u + vec2( e.x, 0.0 ), r ) - o;
  vec3 dy = abs( b - fern ) < abs( t - fern ) ? o - ort( u - vec2( 0.0, e.y ), b ) : ort( u + vec2( 0.0, e.y ), t ) - o;
  vec3 n = normalize( mat3( heim ) * cross( dx, dy ) );
  if ( n.y < 0.7 ) return;
  if ( fern > 62.0 ) { gl_FragColor = vec4( 0.0 ); return; }
  // Ebener Boden ist genau eben: Das Rauschen der Tiefe darf das Spiegelbild nicht verbiegen
  n = normalize( mix( n, vec3( 0.0, 1.0, 0.0 ), smoothstep( 0.95, 0.985, n.y ) ) );
  vec3 w = ( heim * vec4( o, 1.0 ) ).xyz, v = reflect( normalize( w - heim[ 3 ].xyz ), n );
  if ( v.y < 0.02 ) v = normalize( vec3( v.x, 0.02, v.z ) );
  w += n * ( 0.02 + 0.0008 * fern );
  vec4 c = strahl( w, v ), f = figurBild( w, v );
  c.a *= 1.0 - smoothstep( 22.0, 60.0, fern );
  gl_FragColor = vec4( mix( c.rgb * c.a, f.rgb, f.a ), 1.0 - ( 1.0 - c.a ) * ( 1.0 - f.a ) );
}`;

export class Spiegel {
  readonly ziel: WebGLRenderTarget;
  private readonly szene = new Scene();
  private readonly blick = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stoff: ShaderMaterial;
  constructor(b: number, h: number) {
    this.ziel = new WebGLRenderTarget(b, h, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.ziel.texture.name = 'kette:spiegel';
    this.stoff = new ShaderMaterial({
      name: 'spiegel', depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: ECKE, fragmentShader: SUCHE,
      uniforms: { tiefe: { value: null }, nf: { value: new Vector2() }, blick: { value: new Vector2() }, vor: { value: null }, vorM: LOOK.lookVorM, heim: { value: new Matrix4() }, figur: LOOK.lookFigur, figurK: LOOK.lookFigurK },
    });
    const q = new Mesh(new PlaneGeometry(2, 2), this.stoff);
    q.frustumCulled = false;
    this.szene.add(q);
  }
  /** Direkt nach dem Vorbild: Beide gehören zum selben Blick, LOOK.lookVorM gilt für beide. */
  male(gl: WebGLRenderer, welt: WebGLRenderTarget, vor: WebGLRenderTarget, camera: PerspectiveCamera): void {
    const u = this.stoff.uniforms as Record<string, { value: unknown }>, m = camera.projectionMatrix.elements;
    u.tiefe!.value = welt.depthTexture;
    u.vor!.value = vor.texture;
    (u.nf!.value as Vector2).set(camera.near, camera.far);
    (u.blick!.value as Vector2).set(m[0]!, m[5]!);
    (u.heim!.value as Matrix4).copy(camera.matrixWorld);
    gl.setRenderTarget(this.ziel);
    gl.render(this.szene, this.blick);
    LOOK.lookSpiegelB.value = this.ziel.texture;
  }
  dispose(): void {
    if (LOOK.lookSpiegelB.value === this.ziel.texture) LOOK.lookSpiegelB.value = null;
    this.ziel.dispose();
    this.stoff.dispose();
  }
}
