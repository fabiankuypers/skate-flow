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
    for (const k of ['lookVol', 'lookBounceC', 'lookBounceD', 'lookVolMin', 'lookVolInv', 'lookVolMin2', 'lookVolInv2', 'lookVolTeil', 'lookVolOn', 'lookBounceGain', 'lookDeckel', 'lookRim'] as const) shader.uniforms[k] = LOOK[k];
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
  // Das Licht der anderen Seite schärft den Unterschied zwischen Licht- und Schattenseite, das Umgebungsfeld allein ist dafür zu weich
  vec3 mvB = lookBounce( vMoverP, mvN );
  mvB = max( mvB * 0.3, mvB + ( lookDeckel > 0.0 ? 0.75 : 0.35 ) * ( mvB - lookBounce( vMoverP, - mvN ) ) );
  // Nachts liegt das Lampenlicht auf der hellen Kleidung sonst viel wärmer und stärker als auf dem Boden daneben
  if ( lookDeckel > 0.0 ) mvB = 0.72 * mix( mvB, dot( mvB, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 0.95, 1.0, 1.12 ), 0.25 );
  if ( lookDeckel > 0.0 ) mvB /= 1.0 + 0.45 * max( mvB.r, max( mvB.g, mvB.b ) );
  irradiance += mvB;
  // Streiflicht an den Silhouetten, auch unter dem Kran.
  float rim = 1.0 - saturate( dot( normal, geometryViewDir ) );
  // Je dunkler die Umgebung, desto deutlicher fasst es Schultern und Kopf von oben: Der Fahrer darf nie mit dem Boden verschmelzen
  float mvD = 1.0 - smoothstep( 0.03, 0.24, dot( irradiance + iblIrradiance, vec3( 0.3, 0.59, 0.11 ) ) );
  totalEmissiveRadiance += lookRim * rim * rim * ( rim + mvD * ( 0.9 + 1.7 * max( mvN.y, 0.0 ) ) );
  // Licht von hinter der Figur fasst ihre Kante in seiner eigenen Farbe
  if ( rim > 0.4 ) totalEmissiveRadiance += diffuseColor.rgb * lookBounce( vMoverP, inverseTransformDirection( - geometryViewDir, viewMatrix ) ) * rim * rim * rim * 0.22;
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
