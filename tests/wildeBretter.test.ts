// @vitest-environment happy-dom
import { Group, type Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { restSnapshot } from '../src/core/mock';
import { DEFAULT_BOARD, type SkaterSnapshot } from '../src/core/types';
import { BRETTER, brettRunde, wildesBrett } from '../src/data/bretter';
import { createSkaterView } from '../src/render/skater/skaterView';
import { baueWildesBrett } from '../src/render/skater/wildeBretter';

// happy-dom hat keine 2D-Zeichenfläche.
const fake: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'width' || k === 'height' ? 64 : k === 'data' ? new Uint8ClampedArray(256 * 256 * 4) : fake),
  apply: () => fake,
  set: () => true,
});
(HTMLCanvasElement.prototype as unknown as { getContext: () => unknown }).getContext = () => fake;

describe('Verrückte Bretter', () => {
  it('0 ist das eigene, danach kommt jedes einmal, dann geht es schillernd von vorn los', () => {
    expect(wildesBrett(0)).toBeNull();
    expect(BRETTER.map((_, i) => wildesBrett(i + 1)!.id)).toEqual(BRETTER.map((b) => b.id));
    expect(wildesBrett(BRETTER.length + 1)!.id).toBe(BRETTER[0].id);
    expect([brettRunde(1), brettRunde(BRETTER.length), brettRunde(BRETTER.length + 1)]).toEqual([0, 0, 1]);
  });

  it.each(BRETTER.map((b) => b.id))('%s: gültige Form, sparsam, unter den Füßen flach, nichts im Boden', (id) => {
    const m = baueWildesBrett(id), v = new Vector3();
    expect(m.triangles).toBeLessThan(30000);
    for (const t of [0.1, 0.7, 1.9]) m.takt(t, 1 / 60, 0);
    m.group.updateMatrixWorld(true);
    const fest: Mesh[] = [];
    m.group.traverse((o) => {
      const n = o as Mesh;
      if (!n.isMesh || n.name === 'brett:schein' || n.name === 'brett:boden') return;
      fest.push(n);
      const p = n.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld);
        if (!Number.isFinite(v.x + v.y + v.z)) throw new Error(`${id}: ungültiger Punkt`);
        if (v.y < -0.125) throw new Error(`${id}: ${n.parent!.name} steckt ${(-v.y).toFixed(3)} m tief`);
      }
    });
    // Unter beiden Füßen liegt eine Fläche ungefähr auf Höhe der Sohlen.
    for (const [x, z] of [[0, -0.18], [0.05, -0.18], [0, 0.24], [0.05, 0.24]] as const) {
      const h = new Raycaster(new Vector3(x, 0.12, z), new Vector3(0, -1, 0)).intersectObjects(fest, false)[0]?.point.y ?? -9;
      expect(h, `${id} ${x} ${z}`).toBeGreaterThan(-0.03);
      expect(h, `${id} ${x} ${z}`).toBeLessThan(0.05);
    }
    m.dispose();
  });

  it('das alte fliegt weg, das neue kommt an, am Ende liegt genau eins in der Hand', () => {
    const view = createSkaterView(DEFAULT_BOARD), r = restSnapshot('arroyo'), haengt = (): string[] => view.brett.children.filter((c) => c.visible && c instanceof Group && /^(board|brett:)/.test(c.name)).map((c) => c.name);
    let tick = 0;
    const zeige = (k: Partial<SkaterSnapshot>): void => { tick += 2; view.update({ ...r, tick, skater: { ...r.skater, pose: 'walk', state: 'Walk', ...k } }, 1 / 60); };
    zeige({});
    expect(haengt()).toEqual(['board']);
    for (let nr = 1; nr <= BRETTER.length + 2; nr++) {
      for (let p = 0; p < 1; p += 0.02) {
        zeige({ wurf: p, brettNr: nr });
        if (p > 0.3 && p < 0.7) expect(haengt()).toEqual([]);
      }
      zeige({ brettNr: nr });
      expect(haengt()).toEqual([`brett:${wildesBrett(nr)!.id}`]);
    }
    // Ein neuer Lauf beginnt wieder mit dem eigenen Brett.
    zeige({});
    expect(haengt()).toEqual(['board']);
    view.dispose();
  });
});
