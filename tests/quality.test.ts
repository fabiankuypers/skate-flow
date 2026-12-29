// tests/quality.test.ts (render track): quality presets (REQ-REN-05).
import { describe, expect, it } from 'vitest';
import { PIXEL_RATIO_CAPS, SHADOW_MAP_SIZES } from '../src/core/tuning';
import { QUALITY_PRESET_IDS, qualitySettings } from '../src/render/quality';

describe('REQ-REN-05 presets', () => {
  it('Low / Med / High / Ultra: shadow 1024/2048/2048/4096, AO off/on/on/on, ratio cap 1.0/1.25/1.5/2.0, bloom off/on/on/on', () => {
    expect(QUALITY_PRESET_IDS).toEqual(['low', 'med', 'high', 'ultra']);
    const rows = QUALITY_PRESET_IDS.map(qualitySettings);
    expect(rows.map((r) => r.shadowMapSize)).toEqual([1024, 2048, 2048, 4096]);
    expect(rows.map((r) => r.shadowMapSize)).toEqual([...SHADOW_MAP_SIZES]);
    expect(rows.map((r) => r.ao)).toEqual([false, true, true, true]);
    expect(rows.map((r) => r.pixelRatioCap)).toEqual([1.0, 1.25, 1.5, 2.0]);
    expect(rows.map((r) => r.pixelRatioCap)).toEqual([...PIXEL_RATIO_CAPS]);
    expect(rows.map((r) => r.bloom)).toEqual([false, true, true, true]);
    expect(rows.map((r) => r.id)).toEqual(QUALITY_PRESET_IDS);
    for (const r of rows) expect(r.smaa).toBe(true);
  });
});
