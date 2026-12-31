// tests/look/flugringe.test.ts: Die Flugringe tragen ihre Farben schon beim Anlegen. Fehlen sie, übersetzt die Grafikkarte das Material ohne vColor und es bricht.
import { Group, InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { loadLevelDef } from '../../src/levels/registry';
import type { BuiltLevel } from '../../src/levels/types';
import { flugringe } from '../../src/look/weit/wahrzeichen/flugringe';

describe('Flugringe', () => {
  it('haben vor dem ersten Bild Farben', async () => {
    const def = await loadLevelDef('northside'), g = new Group();
    const buehne = { stueck: () => new Group(), jeBild: () => undefined };
    flugringe(buehne as never, g, {} as never, { def } as unknown as BuiltLevel, ['#ff0000', '#00ff00']);
    const netz = g.getObjectByName('flugringe') as InstancedMesh;
    expect(netz.count).toBeGreaterThan(0);
    expect(netz.instanceColor).not.toBeNull();
  });
});
