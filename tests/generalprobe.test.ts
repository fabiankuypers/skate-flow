import { BoxGeometry, Camera, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { generalprobe } from '../src/look/generalprobe';
import { Kachelnetz, vereine } from '../src/look/kacheln';
import { RUMMEL } from '../src/look/weit/rummel';

const zeichne = (s: Scene): void => s.onBeforeRender(null as never, s, new Camera(), null as never, null as never, null as never);

it('zeigt in der Generalprobe alles, auch was sich im selben Bild selbst ausblendet, und stellt danach alles zurück', () => {
  const s = new Scene(), g = new Group(), viele = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 4);
  viele.setMatrixAt(0, new Matrix4());
  viele.count = 0;
  g.visible = false;
  g.add(viele);
  s.add(g);
  const ruhe = generalprobe(s);
  for (let i = 0; i < 2; i++) {
    viele.count = 0;
    g.visible = false;
    zeichne(s);
    expect([g.visible, viele.frustumCulled, viele.count]).toEqual([true, false, 1]);
  }
  ruhe();
  zeichne(s);
  expect([g.visible, viele.frustumCulled, viele.count]).toEqual([false, true, 0]);
});

it('zeichnet in der Generalprobe auch von Flächen außerhalb des Blicks eine Kachel', () => {
  const teil = { pos: [0, 0, 500, 1, 0, 500, 0, 1, 500], nrm: [0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 0, 1], col: [1, 1, 1, 1, 1, 1, 1, 1, 1], idx: [0, 1, 2] };
  const g = new BoxGeometry(), n = new Kachelnetz(g, new MeshBasicMaterial(), vereine(g, [teil, teil])), cam = new PerspectiveCamera(60, 1, 0.1, 100);
  const gl = { getContext: () => ({ drawElements: () => undefined, getExtension: () => null }), info: { render: { triangles: 0 } } } as unknown as WebGLRenderer;
  cam.updateMatrixWorld();
  n.waehle(gl, cam, true);
  expect(n.gewaehlt).toEqual([]);
  RUMMEL.probe = true;
  try { n.waehle(gl, cam, true); } finally { RUMMEL.probe = false; }
  expect(n.gewaehlt).toEqual([0]);
});
