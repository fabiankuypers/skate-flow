/**
 * src/render/skater/durchblick.ts: Steht etwas zwischen Kamera und Fahrer (Pfeiler, Palme, Vorhang, Zaun), bleibt der verdeckte Teil
 * der Figur als einfarbiger Umriss zu sehen. Gezeichnet wird er nach der Welt und vor der echten Figur, deshalb verdeckt er sie nie.
 */
import { GreaterDepth, Mesh, MeshBasicMaterial, type Object3D, SkinnedMesh } from 'three';
import { TUNING as T } from '../../core/tuning';

const NACH_DER_WELT = 1;

export function durchblick(figur: Object3D): void {
  const mat = new MeshBasicMaterial({ name: 'durchblick', color: '#ff9a2e', depthFunc: GreaterDepth, depthWrite: false, fog: false });
  // Erst was deutlich vor der Figur steht, zählt als verdeckt. Sonst leuchteten Rollen und Sohlen aus jedem Boden.
  // Nur die Tiefe rückt vor, der Ort im Bild bleibt. Sonst läge der Umriss an Kuppen versetzt unter der Figur.
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n  vec4 davor = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, ${T.F_CAM_DURCHBLICK_M.toFixed(2)}, 0.0 ) );\n  gl_Position.z = davor.z / davor.w * gl_Position.w;`);
  };
  const netze: Mesh[] = [];
  figur.traverse((o) => {
    if (o instanceof Mesh && o.visible) netze.push(o as Mesh);
  });
  for (const n of netze) {
    if (n.name === 'figur:haar') { n.renderOrder = NACH_DER_WELT + 1; continue; }
    let u: Mesh;
    if (n instanceof SkinnedMesh) {
      const s = new SkinnedMesh(n.geometry, mat);
      s.bindMode = n.bindMode;
      s.bind(n.skeleton, n.bindMatrix);
      u = s;
    } else u = new Mesh(n.geometry, mat);
    if (n.morphTargetInfluences) u.morphTargetInfluences = n.morphTargetInfluences;
    u.name = 'durchblick';
    u.frustumCulled = n.frustumCulled;
    u.renderOrder = NACH_DER_WELT;
    n.renderOrder = NACH_DER_WELT + 1;
    n.add(u);
  }
}
