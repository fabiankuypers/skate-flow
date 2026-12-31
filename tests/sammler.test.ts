import { describe, expect, it } from 'vitest';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, type BufferGeometry } from 'three';
import { RUMMEL } from '../src/look/weit/rummel';
import { Sammler, type Feinheit } from '../src/look/sammler';

const nah: Feinheit = { stufe: (d) => (d > 40 ? 1 : 0), bereich: (q) => (q ? [0, 6] : [0, 36]) };
function welt(): { gruppe: Group; own: { geometries: BufferGeometry[] }; s: Sammler; cam: PerspectiveCamera; netze: () => InstancedMesh[] } {
  const g = new BoxGeometry(), stoff = new MeshBasicMaterial(), gruppe = new Group(), own = { geometries: [] as BufferGeometry[] };
  // Drei Felder: 10 m und 100 m voraus, eines hinter der Kamera
  const gut = [-10, -100, 50].map((z, i) => {
    const netz = new InstancedMesh(g, stoff, i + 1);
    for (let j = 0; j <= i; j++) { netz.setMatrixAt(j, new Matrix4().makeTranslation(j, 0, z)); netz.setColorAt(j, new Color(i, j, 0)); }
    netz.computeBoundingSphere();
    gruppe.add(netz);
    return { schluessel: 'a', netz, feinheit: nah };
  });
  const s = new Sammler(gut, gruppe, own, () => undefined);
  return { gruppe, own, s, cam: new PerspectiveCamera(60, 1, 0.1, 500), netze: () => (gruppe.children as InstancedMesh[]).filter((n) => n.visible) };
}

describe('Sammler', () => {
  it('zeichnet nur, was im Blick liegt, je Feinheit ein Auftrag', () => {
    const { s, cam, netze } = welt();
    s.zeige(cam);
    expect(netze().map((n) => [n.count, n.geometry.drawRange.count, n.instanceMatrix.array[14]])).toEqual([[1, 36, -10], [2, 6, -100]]);
    cam.rotation.y = Math.PI;
    s.zeige(cam);
    expect(netze().map((n) => [n.count, n.instanceMatrix.array[14], n.instanceColor!.array[3 * 2 + 1]])).toEqual([[3, 50, 2]]);
  });
  it('füllt den Puffer nur neu, wenn sich etwas ändert', () => {
    const { s, cam, netze } = welt();
    s.zeige(cam);
    const v = netze().map((n) => n.instanceMatrix.version);
    cam.position.x = 0.5;
    s.zeige(cam);
    expect(netze().map((n) => n.instanceMatrix.version)).toEqual(v);
    s.zeige(cam, false);
    expect(netze()).toEqual([]);
  });
  it('füllt auch bei vier Fenstern nichts doppelt', () => {
    const { s, cam, netze } = welt(), runde = (): number[] => [1, 3, 5, 9].map((maske, i) => { cam.layers.mask = maske; cam.rotation.y = i * Math.PI; s.zeige(cam); return netze().reduce((v, n) => v + n.instanceMatrix.version, 0); });
    const erste = runde();
    expect(runde()).toEqual(erste);
  });
  it('hält zwei Fenster auseinander und zeigt in der Generalprobe alles', () => {
    const { s, cam, netze } = welt();
    s.zeige(cam);
    const a = netze();
    cam.layers.mask = 5; cam.rotation.y = Math.PI;
    s.zeige(cam);
    expect(netze().some((n) => a.includes(n))).toBe(false);
    cam.layers.mask = 1; cam.rotation.y = 0;
    s.zeige(cam);
    expect(netze()).toEqual(a);
    RUMMEL.probe = true;
    try { s.zeige(cam); } finally { RUMMEL.probe = false; }
    expect(netze().reduce((n, q) => n + q.count, 0)).toBe(6);
  });
});
