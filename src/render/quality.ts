/**
 * src/render/quality.ts (render track): quality presets (REQ-REN-05). "auto" lives in regler.ts.
 * Low / Med / High / Ultra: pixel ratio cap PIXEL_RATIO_CAPS, shadow SHADOW_MAP_SIZES, AO off/on/on/on,
 * bloom off/on/on/on, SMAA on everywhere (it is the only anti-aliasing: canvas MSAA is off).
 *
 * The Options screen sets a preset by calling renderer.setQuality(q), post.setQuality(q),
 * lighting.setQuality(q) and fx.setQuality(q) with q = qualitySettings(id).
 */

import { PIXEL_RATIO_CAPS, SHADOW_MAP_SIZES } from '../core/tuning';
import type { QualityPresetId } from '../core/types';
import type { QualitySettings } from './types';

export const QUALITY_PRESET_IDS: readonly QualityPresetId[] = ['low', 'med', 'high', 'ultra'];

const PRESET_INDEX: Readonly<Record<QualityPresetId, 0 | 1 | 2 | 3>> = { low: 0, med: 1, high: 2, ultra: 3 };

export function qualitySettings(id: QualityPresetId): QualitySettings {
  const i = PRESET_INDEX[id];
  return {
    id,
    pixelRatioCap: PIXEL_RATIO_CAPS[i],
    shadowMapSize: SHADOW_MAP_SIZES[i],
    ao: i >= 1,
    bloom: i >= 1,
    smaa: true,
  };
}
