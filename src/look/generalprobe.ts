/**
 * src/look/generalprobe.ts: Vor dem ersten Bild einer Karte wird alles einmal wirklich gezeichnet. Erst beim Zeichnen baut der Grafikchip eine
 * Pipeline, und das dauert nach jedem Update 0,1 bis 0,2 s je Stoff: Was hier fehlt, hält das Spiel an, sobald es zum ersten Mal ins Bild kommt.
 *
 * Vieles stellt seine Sichtbarkeit und Stückzahl in jedem Bild selbst ein (Streu und Halme in der Nähe, Figuren, Kulissen der Ereignisse).
 * Darum greift die Probe direkt vor jedem Zeichnen ein, nach allen diesen Entscheidungen. Kacheln siehe kacheln.ts (RUMMEL.probe).
 */
import type { InstancedBufferGeometry, InstancedMesh, Mesh, Object3D, Scene } from 'three';

/** Ab jetzt ist alles in der Szene sichtbar. Liefert, was den alten Zustand wiederherstellt. */
export function generalprobe(scene: Scene): () => void {
  const alt = new Map<Object3D, readonly [sichtbar: boolean, beschnitten: boolean, zahl: number | null, formZahl: number | null]>(), vorher = scene.onBeforeRender;
  scene.onBeforeRender = () => scene.traverse((o) => {
    const viele = o as InstancedMesh, form = (o as Mesh).geometry as InstancedBufferGeometry | undefined;
    const zahl = viele.isInstancedMesh ? viele.count : null, formZahl = form?.isInstancedBufferGeometry ? form.instanceCount : null;
    if (!alt.has(o)) alt.set(o, [o.visible, o.frustumCulled, zahl, formZahl]);
    o.visible = true;
    o.frustumCulled = false;
    if (zahl === 0 && viele.instanceMatrix.count > 0) viele.count = 1;
    if (formZahl === 0) form!.instanceCount = 1;
  });
  return () => {
    scene.onBeforeRender = vorher;
    for (const [o, [sichtbar, beschnitten, zahl, formZahl]] of alt) {
      o.visible = sichtbar;
      o.frustumCulled = beschnitten;
      if (zahl === 0) (o as InstancedMesh).count = 0;
      if (formZahl === 0) ((o as Mesh).geometry as InstancedBufferGeometry).instanceCount = 0;
    }
  };
}
