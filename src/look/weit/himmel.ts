/**
 * src/look/weit/himmel.ts: der Himmel im Rummel. Eine Kuppel vor dem gemalten Himmel, die mit der Aufregung aufblüht: wehende Lichtvorhänge,
 * die langsam stehen und atmen, darüber zarte Strahlen. Direkt am Horizont bleibt es klar, damit die Ferne ruhig steht. Je Karte eigene Farben.
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { RUMMEL } from './rummel';

export const HIMMEL_FARBEN: Readonly<Record<string, readonly [string, string, string]>> = {
  arroyo: ['#ff3d7a', '#ff9a2e', '#7a3dff'], kohPhangan: ['#ff2ec8', '#2ee6ff', '#8a4dff'], canggu: ['#ff6a3d', '#ffe03d', '#2ed0c0'],
  laternenbucht: ['#ffb03a', '#ff5a4a', '#ffd98a'],
  sriThanu: ['#ffb765', '#ff9ab0', '#8fd8c8'], ubud: ['#9dff3d', '#ff5fb8', '#ffd23f'], uluwatu: ['#2ec8ff', '#6a5dff', '#ff8a5c'],
  regenbogen: ['#8a1f78', '#c4641c', '#1562a8'],
  kronenturm: ['#ffc84a', '#7fe8ff', '#a96bff'], oper: ['#ff4268', '#ffd25a', '#6b2a8c'], westside: ['#ff3d8e', '#2ff9fb', '#ffc215'],
  stahlwerk: ['#ff6723', '#ffd23f', '#2ec8d8'], galleria: ['#ff4d9d', '#4fe3c1', '#ffd04a'], northside: ['#ff4f93', '#35d6d0', '#ffc93c'],
};

export interface Himmel { readonly mesh: Mesh; update(): void; dispose(): void }

export function rummelHimmel(karte: string): Himmel {
  const f = HIMMEL_FARBEN[karte] ?? HIMMEL_FARBEN.arroyo!, u = {
    a: { value: new Color(f[0]) }, b: { value: new Color(f[1]) }, c: { value: new Color(f[2]) }, zeit: { value: 0 }, puls: { value: 0 }, kraft: { value: 0 },
  };
  const mat = new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: u,
    vertexShader: /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
  gl_Position = p.xyww;
}`,
    fragmentShader: /* glsl */ `
varying vec3 vD;
uniform vec3 a; uniform vec3 b; uniform vec3 c;
uniform float zeit; uniform float puls; uniform float kraft;
float h1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float w1( float x ) { float i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( h1( i ), h1( i + 1.0 ), f ); }
void main() {
  vec3 d = normalize( vD );
  float az = atan( d.z, d.x ), y = max( d.y, 0.0 );
  // Vorhaenge: zwei Lagen, die gegeneinander wehen. Ganze Umlaufzahlen, damit keine Naht entsteht.
  float v = 0.0; vec3 col = vec3( 0.0 );
  for ( int i = 0; i < 2; i ++ ) {
    float k = float( i ), s = az * 3.0 + k * 2.0 + 0.8 * sin( az * 2.0 + zeit * ( 0.09 + k * 0.05 ) ) + zeit * ( 0.05 - k * 0.09 );
    float falte = 0.5 + 0.5 * sin( s * ( 3.0 + k * 2.0 ) + 2.0 * sin( az * 5.0 - zeit * 0.2 ) );
    float unten = 0.2 + 0.07 * sin( az * 3.0 + zeit * 0.12 + k * 2.0 ) + k * 0.16;
    float band = smoothstep( unten - 0.05, unten + 0.03, y ) * exp( - ( y - unten ) * ( 4.2 - k ) );
    float g = band * ( 0.35 + 0.65 * falte );
    v += g;
    col += g * mix( mix( a, b, 0.5 + 0.5 * sin( az * 2.0 + zeit * 0.4 + k * 1.7 ) ), c, smoothstep( 0.0, 0.55, y - unten ) );
  }
  // Strahlen um den Scheitel
  float st = 0.5 + 0.5 * sin( az * 14.0 + zeit * 0.22 );
  float strahl = smoothstep( 0.62, 1.0, st ) * smoothstep( 0.25, 0.9, y ) * 0.55;
  v += strahl; col += strahl * mix( b, a, 0.5 + 0.5 * sin( az * 4.0 ) );
  col /= max( v, 1e-3 );
  float al = clamp( v * ( 0.68 + 0.1 * puls ), 0.0, 0.78 ) * kraft * smoothstep( 0.03, 0.2, d.y );
  gl_FragColor = vec4( col * ( 1.05 + 0.12 * puls ), al );
}`,
  });
  const mesh = new Mesh(new SphereGeometry(1, 64, 32), mat);
  mesh.name = 'rummelHimmel';
  mesh.frustumCulled = false;
  mesh.renderOrder = -50;
  mesh.visible = false;
  return {
    mesh,
    update() {
      const k = RUMMEL.ruhig ? 0 : Math.max(RUMMEL.wahn, Math.max(0, RUMMEL.wild - 0.35) * 0.75);
      mesh.visible = k > 0.01;
      u.kraft.value = k;
      u.zeit.value = RUMMEL.t % 1000;
      u.puls.value = RUMMEL.schlag;
    },
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
