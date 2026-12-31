import { BufferGeometry, MeshBasicMaterial, PerspectiveCamera, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { vereinfacht } from '../../src/look/fundus';
import { Kachelnetz, vereine } from '../../src/look/kacheln';

const flaeche = (x: number, z: number): { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[] } => ({ pos: [x, 0, z, x + 1, 0, z, x, 1, z], nrm: [0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 0, 1], col: [1, 1, 1, 1, 1, 1, 1, 1, 1], idx: [0, 1, 2] });
const gerufen: unknown[][] = [];
const kontext = { drawElements: (...a: unknown[]) => { gerufen.push(a); }, getExtension: () => null };
const gl = { getContext: () => kontext, info: { render: { triangles: 0 } } } as unknown as WebGLRenderer;
const kamera = (): PerspectiveCamera => { const c = new PerspectiveCamera(60, 1, 0.1, 100); c.updateMatrixWorld(); return c; };

describe('Kachelnetz', () => {
  const g = new BufferGeometry(), k = vereine(g, [flaeche(0, -20), flaeche(0, 20), flaeche(0, -5)]), netz = new Kachelnetz(g, new MeshBasicMaterial(), k);

  it('zeichnet nur Kacheln im Blick, die nahe zuerst', () => {
    netz.updateMatrixWorld();
    netz.waehle(gl, kamera(), true);
    expect(netz.gewaehlt).toEqual([2, 0]);
    kontext.drawElements(4, 9, 5123, 0);
    netz.onAfterRender(gl, null!, null!, null!, null!, null!);
    expect(gerufen).toEqual([[4, 3, 5123, 12], [4, 3, 5123, 0]]);
    kontext.drawElements(4, 9, 5123, 0);
    expect(gerufen[2]).toEqual([4, 9, 5123, 0]);
  });

  it('rechnet die Lage bewegter Gruppen mit', () => {
    netz.position.set(0, 0, -30);
    netz.updateMatrixWorld();
    netz.waehle(gl, kamera(), true);
    expect(netz.gewaehlt).toEqual([1, 2, 0]);
    netz.onAfterRender(gl, null!, null!, null!, null!, null!);
  });

  it('vereinfacht ohne neue Ecken und ohne zusammengefallene Dreiecke', () => {
    const n = 20, pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { pos.push(i / n, 0, j / n); uv.push(i / n, j / n); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const l = vereinfacht(new Uint16Array(ix), pos, uv, 0.2);
    expect(l.length).toBeGreaterThan(0);
    expect(l.length).toBeLessThan(ix.length / 3);
    for (let i = 0; i < l.length; i += 3) expect(new Set(l.slice(i, i + 3)).size).toBe(3);
  });
});
