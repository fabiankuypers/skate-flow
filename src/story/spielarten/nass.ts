/** Wasser der Aufträge: bewegte Fläche mit Wellen, Lichtnetz und Schaumfäden, dazu durchsichtige Strahlen für Fontänen. */
import { AdditiveBlending, BufferGeometry, CatmullRomCurve3, ConeGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK } from '../../look/shared';

export function wasserflaeche(farbe = '#1590ad', deckung = 0.88): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: farbe, roughness: 0.14, metalness: 0, transparent: true, opacity: deckung, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.lookTime = LOOK.lookTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNass;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNass = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vNass;
uniform float lookTime;
float nassNetz( vec2 p, float t ) {
  float c = 1.0; vec2 i = p;
  for ( int n = 0; n < 3; n++ ) { float q = t * ( 1.0 - 0.32 * float( n ) ); i = p + vec2( cos( q - i.x ) + sin( q + i.y ), sin( q - i.y ) + cos( q + i.x ) ); c += 1.0 / length( vec2( p.x / ( sin( i.x + q ) / 0.006 ), p.y / ( cos( i.y + q ) / 0.006 ) ) ); }
  return pow( abs( 1.17 - pow( c / 3.0, 1.4 ) ), 8.0 );
}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  float nassNah = 1.0 - smoothstep( 25.0, 60.0, length( vViewPosition ) );
  float nassL = min( nassNetz( mod( vNass.xz * 1.25, 6.2832 ) - 250.0, lookTime * 0.55 ), 1.0 ) * nassNah;
  diffuseColor.rgb *= 0.82 + 0.3 * sin( vNass.x * 0.31 + sin( vNass.z * 0.27 ) * 1.6 ) * sin( vNass.z * 0.23 );
  diffuseColor.rgb += vec3( 0.32, 0.5, 0.48 ) * nassL;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  {
    vec2 q = vNass.xz; float t = lookTime;
    vec2 g = 0.05 * vec2( cos( q.x * 2.1 + q.y * 0.7 + t * 1.6 ), cos( q.y * 1.9 - q.x * 0.6 + t * 1.3 ) ) + 0.03 * vec2( cos( q.x * 5.3 - q.y * 3.1 + t * 2.7 ), cos( q.y * 4.7 + q.x * 3.4 - t * 2.3 ) );
    normal = normalize( normal + mat3( viewMatrix ) * vec3( - g.x, 0.0, - g.y ) * ( 0.35 + 0.65 * nassNah ) );
  }`);
  };
  m.customProgramCacheKey = () => 'auftrag:wasser';
  return m;
}

/** Fontäne von rund 1 m Fuß und 2,5 m Höhe: Strahlen im Bogen nach außen, Tropfen darüber, helle Mitte. */
export function springbrunnen(): Group {
  const teile: BufferGeometry[] = [], g = new Group();
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9, w = i % 2 ? 1.55 : 0.95, h = i % 2 ? 2.1 : 2.7, c = Math.cos(a), s = Math.sin(a);
    const bahn = new CatmullRomCurve3([0, 0.3, 0.6, 0.85, 1].map((u) => new Vector3(c * (0.25 + w * u), h * (1 - (2 * u - 1) ** 2) + 0.05, s * (0.25 + w * u))));
    teile.push(new TubeGeometry(bahn, 14, 0.045, 5).toNonIndexed());
    for (let j = 0; j < 5; j++) { const u = 0.35 + j * 0.15 + (i % 3) * 0.03, p = bahn.getPoint(Math.min(1, u)), r = 0.035 + ((i * 3 + j) % 4) * 0.014; teile.push(new SphereGeometry(r, 6, 4).translate(p.x + 0.09 * Math.sin(i * 7 + j), p.y + 0.1 * Math.cos(j * 5 + i), p.z + 0.09 * Math.cos(i * 3 + j)).toNonIndexed()); }
  }
  for (let i = 0; i < 5; i++) teile.push(new SphereGeometry(1, 10, 7).scale(0.24 - i * 0.03, 0.6, 0.24 - i * 0.03).translate(0.05 * Math.sin(i * 4), 0.4 + i * 0.55, 0.05 * Math.cos(i * 4)).toNonIndexed());
  g.add(new Mesh(mergeGeometries(teile)!, new MeshStandardMaterial({ color: '#d9f3fb', emissive: '#2f8fae', emissiveIntensity: 0.7, roughness: 0.12, transparent: true, opacity: 0.68, depthWrite: false })));
  return g;
}

/** Schaumkranz um etwas, das im Wasser liegt: 6 m breit, flockig und nach außen offen. `kraft` 0 bis 1. */
export function gischt(): Mesh & { material: ShaderMaterial } {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { lookTime: LOOK.lookTime, kraft: { value: 0.5 } },
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */ `varying vec2 v;uniform float lookTime,kraft;
float w(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(w(i),w(i+vec2(1,0)),f.x),mix(w(i+vec2(0,1)),w(i+1.),f.x),f.y);}
void main(){float r=length(v),t=lookTime;vec2 q=v*9.+vec2(sin(t*.7),cos(t*.6))*.6;
float f=n(q)*.5+n(q*2.3+t*.4)*.3+n(q*5.1-t*.3)*.2,k=smoothstep(.16,.42,r)*(1.-smoothstep(.5,1.,r));
gl_FragColor=vec4(vec3(.86,.95,1.)*.8,smoothstep(.62-.34*k*kraft,.72,f+.12*k)*k*(.35+.65*kraft));}`,
  });
  return new Mesh(new PlaneGeometry(6, 6).rotateX(-Math.PI / 2), m);
}

/** Lichtkegel einer Taschenlampe: Spitze im Ursprung, öffnet sich nach +Z, verblasst zum Rand, in die Weite und vor der Kamera. */
export function lichtkegel(radius: number, weit: number, farbe: string): Mesh {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(farbe.slice(i, i + 2), 16) / 255).toFixed(3));
  return new Mesh(new ConeGeometry(radius, weit, 40, 1, true).rotateX(-Math.PI / 2).translate(0, 0, weit / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;varying vec3 n,q;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);q=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec2 v;varying vec3 n,q;void main(){float a=pow(abs(dot(normalize(n),normalize(q))),1.4);gl_FragColor=vec4(${r},${g},${b},(.1+.42*a)*pow(v.y,.8)*smoothstep(1.5,6.,-q.z));}`,
  }));
}
