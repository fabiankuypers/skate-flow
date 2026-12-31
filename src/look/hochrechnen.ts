/**
 * src/look/hochrechnen.ts: das fertige Bild kantengeführt auf die volle Bildschirmgröße bringen. Die Welt wird mit weniger Punkten
 * gerechnet (Anteil `innen`), hier entsteht daraus das große Bild: Zwölf Nachbarn, entlang der Kante gestreckt, quer dazu scharf.
 * Verfahren nach AMD FidelityFX Super Resolution 1 (EASU), MIT-Lizenz, siehe public/CREDITS.md. Kostet einen einzigen Durchgang.
 */
import { LinearFilter, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, Uniform, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three';
import { Effect } from 'postprocessing';

/** Letzter Schritt vor dem Hochrechnen: von linearem Licht in Bildschirmwerte, damit acht Bit reichen und Kanten so gewichtet werden, wie man sie sieht. */
export class Bildschirmwerte extends Effect {
  constructor() {
    super('Bildschirmwerte', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { vec3 c = clamp(inputColor.rgb, 0.0, 1.0); outputColor = vec4(mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))), 1.0); }', { uniforms: new Map<string, Uniform>() });
  }
}

export class Hochrechnen {
  readonly klein: WebGLRenderTarget;
  private readonly szene = new Scene();
  private readonly blick = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stoff: ShaderMaterial;
  /** gleich: Das Bild ist schon so groß wie der Bildschirm, es wird nur übertragen. */
  constructor(b: number, h: number, gleich = false) {
    this.klein = new WebGLRenderTarget(b, h, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: LinearFilter, depthBuffer: false });
    this.klein.texture.name = 'kette:klein';
    this.stoff = new ShaderMaterial({
      name: 'kette:hochrechnen', depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false, uniforms: { bild: { value: this.klein.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: gleich ? 'uniform sampler2D bild; void main() { gl_FragColor = vec4( texelFetch( bild, ivec2( gl_FragCoord.xy ), 0 ).rgb, 1.0 ); }' : /* glsl */ `
        varying vec2 vUv; uniform sampler2D bild;
        float hell( vec3 c ) { return c.g + 0.5 * ( c.r + c.b ); }
        void seite( inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e ) {
          vec2 vor = vec2( d - b, e - a ), breit = max( abs( vec2( d - c, e - c ) ), abs( vec2( c - b, c - a ) ) );
          vec2 l = clamp( abs( vor ) / max( breit, vec2( 1e-4 ) ), 0.0, 1.0 );
          dir += vor * w; len += dot( l * l, vec2( w ) );
        }
        void tupfer( inout vec4 s, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c ) {
          vec2 v = vec2( dot( off, dir ), dot( off, vec2( - dir.y, dir.x ) ) ) * len;
          float d2 = min( dot( v, v ), clp ), wB = 0.4 * d2 - 1.0, wA = lob * d2 - 1.0;
          wB = 1.5625 * wB * wB - 0.5625; wA *= wA;
          s += vec4( c, 1.0 ) * ( wB * wA );
        }
        #define T( x, y ) texelFetch( bild, clamp( p + ivec2( x, y ), ivec2( 0 ), g ), 0 ).rgb
        void main() {
          vec2 gr = vec2( textureSize( bild, 0 ) ), q = vUv * gr - 0.5, f = fract( q );
          ivec2 p = ivec2( floor( q ) ), g = ivec2( gr ) - 1;
          vec3 F = T( 0, 0 ), G = T( 1, 0 ), J = T( 0, 1 ), K = T( 1, 1 ), B = T( 0, -1 ), C = T( 1, -1 ), E = T( -1, 0 ), H = T( 2, 0 ), I = T( -1, 1 ), L = T( 2, 1 ), N = T( 0, 2 ), O = T( 1, 2 );
          float lf = hell( F ), lg = hell( G ), lj = hell( J ), lk = hell( K ), len = 0.0;
          vec2 dir = vec2( 0.0 );
          seite( dir, len, ( 1.0 - f.x ) * ( 1.0 - f.y ), hell( B ), hell( E ), lf, lg, lj );
          seite( dir, len, f.x * ( 1.0 - f.y ), hell( C ), lf, lg, hell( H ), lk );
          seite( dir, len, ( 1.0 - f.x ) * f.y, lf, hell( I ), lj, lk, hell( N ) );
          seite( dir, len, f.x * f.y, lg, lj, lk, hell( L ), hell( O ) );
          float r = dot( dir, dir );
          dir = r < 3.05e-5 ? vec2( 1.0, 0.0 ) : dir * inversesqrt( r );
          len *= 0.5; len *= len;
          float streck = 1.0 / max( abs( dir.x ), abs( dir.y ) );
          vec2 len2 = vec2( 1.0 + ( streck - 1.0 ) * len, 1.0 - 0.5 * len );
          float lob = 0.5 - 0.29 * len, clp = 1.0 / lob;
          vec4 s = vec4( 0.0 );
          tupfer( s, vec2( 0.0, -1.0 ) - f, dir, len2, lob, clp, B ); tupfer( s, vec2( 1.0, -1.0 ) - f, dir, len2, lob, clp, C );
          tupfer( s, vec2( -1.0, 1.0 ) - f, dir, len2, lob, clp, I ); tupfer( s, vec2( 0.0, 1.0 ) - f, dir, len2, lob, clp, J );
          tupfer( s, - f, dir, len2, lob, clp, F ); tupfer( s, vec2( -1.0, 0.0 ) - f, dir, len2, lob, clp, E );
          tupfer( s, vec2( 1.0 ) - f, dir, len2, lob, clp, K ); tupfer( s, vec2( 2.0, 1.0 ) - f, dir, len2, lob, clp, L );
          tupfer( s, vec2( 2.0, 0.0 ) - f, dir, len2, lob, clp, H ); tupfer( s, vec2( 1.0, 0.0 ) - f, dir, len2, lob, clp, G );
          tupfer( s, vec2( 1.0, 2.0 ) - f, dir, len2, lob, clp, O ); tupfer( s, vec2( 0.0, 2.0 ) - f, dir, len2, lob, clp, N );
          gl_FragColor = vec4( clamp( s.rgb / s.a, min( min( F, G ), min( J, K ) ), max( max( F, G ), max( J, K ) ) ), 1.0 );
        }`,
    });
    const m = new Mesh(new PlaneGeometry(2, 2), this.stoff);
    m.frustumCulled = false;
    this.szene.add(m);
  }
  /** In das gerade gesetzte Ziel, also auf den Bildschirm. */
  male(gl: WebGLRenderer, quelle: Texture = this.klein.texture): void {
    this.stoff.uniforms.bild!.value = quelle;
    gl.setRenderTarget(null);
    gl.render(this.szene, this.blick);
  }
  dispose(): void {
    this.klein.dispose();
    this.stoff.dispose();
  }
}
