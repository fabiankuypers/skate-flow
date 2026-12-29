/**
 * src/look/movers.ts: Fahrer, Brett und Sammelstücke bekommen dasselbe gebackene Himmels- und Abpralllicht wie die Map. Ihre
 * Materialien gehören anderen Dateien; hier wird nur der Umgebungslichtteil ergänzt, ihr eigenes onBeforeCompile läuft weiter.
 */

import { MeshStandardMaterial, type Material, type Mesh, type Object3D } from 'three';
import { LOOK, VOLUME_GLSL } from './shared';

const done = new WeakSet<Material>();

function adopt(m: MeshStandardMaterial): void {
  const inner = m.onBeforeCompile;
  const key = m.customProgramCacheKey;
  m.onBeforeCompile = (shader, renderer) => {
    inner.call(m, shader, renderer);
    if (!shader.fragmentShader.includes('#include <lights_fragment_maps>') || !shader.vertexShader.includes('#include <project_vertex>')) return;
    for (const k of ['lookVol', 'lookBounceC', 'lookBounceD', 'lookVolMin', 'lookVolInv', 'lookVolOn', 'lookBounceGain', 'lookRim'] as const) shader.uniforms[k] = LOOK[k];
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMoverP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMoverP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMoverP;\nuniform vec3 lookRim;\n${VOLUME_GLSL}`)
      .replace('#include <lights_fragment_maps>', /* glsl */ `#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
{
  vec3 mvN = inverseTransformDirection( normal, viewMatrix );
  float mvV = lookSkyVis( vMoverP, mvN );
  iblIrradiance *= mvV;
  radiance *= mix( mvV, 1.0, 0.15 );
  irradiance += lookBounce( vMoverP, mvN );
  // Streiflicht an den Silhouetten, auch unter dem Kran.
  float rim = 1.0 - saturate( dot( normal, geometryViewDir ) );
  totalEmissiveRadiance += lookRim * rim * rim * rim;
}
#endif`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|mover`;
  m.needsUpdate = true;
}

/** Alle noch nicht erfassten Materialien außerhalb der stehenden Map. Billig genug, um es ab und zu zu wiederholen. */
export function adoptMovers(scene: Object3D, statics: ReadonlySet<Object3D>): void {
  scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || statics.has(o)) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (done.has(m)) continue;
      done.add(m);
      if (m instanceof MeshStandardMaterial && m.userData.look !== true) adopt(m);
    }
  });
}
