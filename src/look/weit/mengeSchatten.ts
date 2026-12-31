/** src/look/weit/mengeSchatten.ts: weiche Kontaktschatten, ein Zeichenaufruf für alle. iOrt = x y z Durchmesser, iLage = Gieren und Neigung des Bodens. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { RUMMEL } from './rummel';

export interface Schatten { readonly mesh: Mesh; setze(i: number, x: number, y: number, z: number, gross: number, yaw: number, nick: number): void; fertig(n: number): void }

export function schatten(max: number, own: { geometries: { dispose(): void }[] }): Schatten {
  const g = new InstancedBufferGeometry(), pl = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ort = new Float32Array(max * 4), lage = new Float32Array(max * 2), a = new InstancedBufferAttribute(ort, 4), l = new InstancedBufferAttribute(lage, 2);
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pl.getAttribute(k));
  g.setIndex(pl.index);
  a.setUsage(DynamicDrawUsage); l.setUsage(DynamicDrawUsage);
  g.setAttribute('iOrt', a); g.setAttribute('iLage', l);
  g.instanceCount = 0;
  own.geometries.push(g);
  const m = new MeshBasicMaterial({ name: 'menge:schatten', color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iOrt;\nattribute vec2 iLage;\nvarying vec2 vQ;').replace('#include <begin_vertex>', /* glsl */ `vQ = uv * 2.0 - 1.0;
vec3 transformed = position * iOrt.w;
{ float c = cos( iLage.y ), n = sin( iLage.y ), a = cos( iLage.x ), b = sin( iLage.x ); transformed = vec3( transformed.x, -n * transformed.z, c * transformed.z ); transformed = iOrt.xyz + vec3( a * transformed.x + b * transformed.z, transformed.y, a * transformed.z - b * transformed.x ); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <color_fragment>', 'float r = length( vQ );\ndiffuseColor.a = 0.42 * pow( max( 0.0, 1.0 - r ), 1.3 ) + 0.38 * ( 1.0 - smoothstep( 0.24, 0.74, r ) );');
  };
  m.customProgramCacheKey = () => 'menge-schatten3';
  const mesh = new Mesh(g, m);
  mesh.name = 'menge:schatten'; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false;
  return {
    mesh,
    setze(i, x, y, z, gross, yaw, nick) { ort[i * 4] = x; ort[i * 4 + 1] = y; ort[i * 4 + 2] = z; ort[i * 4 + 3] = gross; lage[i * 2] = yaw; lage[i * 2 + 1] = nick; },
    fertig(zahl) { const n = RUMMEL.probe ? Math.max(1, zahl) : zahl; g.instanceCount = n; mesh.visible = n > 0; if (n > 0) { a.needsUpdate = true; l.needsUpdate = true; } },
  };
}
