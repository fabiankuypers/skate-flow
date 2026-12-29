/** Kartenwechsel gibt den Grafikspeicher frei: nur Bilder, die keine gehaltene Bildwelt mehr braucht (src/look/scene.ts). */
import { DataTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { eigeneBilderWeg, lookMaterials, raeumeLook } from '../../src/look/scene';
import { lookThemeFor, type LookTheme } from '../../src/look/theme';
import { loadLevelDef } from '../../src/levels/registry';

const welt = async (id: 'arroyo' | 'ubud'): Promise<LookTheme> => lookThemeFor((await loadLevelDef(id)).environment) as LookTheme;
const zaehler = (t: Texture): { n: number } => { const z = { n: 0 }; t.addEventListener('dispose', () => { z.n++; }); return z; };

describe('Aufräumen beim Kartenwechsel', () => {
  it('gibt nur die Bilder der verlassenen Welt frei', async () => {
    const a = await welt('arroyo'), u = await welt('ubud'), ma = lookMaterials(a), mu = lookMaterials(u);
    ma.get('leaf');
    mu.get('leafT');
    const [trocken] = [...ma.bilder()], [tropen] = [...mu.bilder()];
    expect(trocken).toBeDefined();
    expect(tropen).toBeDefined();
    expect(trocken).not.toBe(tropen);
    const zt = zaehler(trocken as Texture), zu = zaehler(tropen as Texture);
    raeumeLook(new Set([a.id, u.id]));
    expect([zt.n, zu.n]).toEqual([0, 0]);
    raeumeLook(new Set([u.id]));
    expect([zt.n, zu.n]).toEqual([1, 0]);
    // Die Materialien bleiben dieselben, sonst müssten beim Zurückkehren alle Shader neu übersetzt werden.
    expect(lookMaterials(a)).toBe(ma);
    expect(ma.bilder().has(trocken as Texture)).toBe(true);
  });

  it('gibt eigene Bilder einer Karte frei, gemeinsame nicht', async () => {
    const m = lookMaterials(await welt('arroyo'));
    m.get('leaf');
    const gemeinsam = [...m.bilder()][0] as Texture, eigen = new DataTexture(new Uint8Array(4), 1, 1), g = new Group();
    for (const map of [gemeinsam, eigen]) g.add(new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map })));
    const zg = zaehler(gemeinsam), ze = zaehler(eigen);
    eigeneBilderWeg(g);
    expect([zg.n, ze.n]).toEqual([0, 1]);
  });
});
