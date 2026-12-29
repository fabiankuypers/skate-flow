/** src/levels/training.ts: Übungsplatz für den Fahrkern: Straße, Rails, Spine, Hip, Wand, Quarters. */
import { xzy } from '../core/math';
import type { LevelDef } from './types';

const CX = 30;

export const TRAINING: LevelDef = {
  id: 'training',
  name: 'Übungsplatz',
  size: { x: 80, z: 150 },
  environment: 'testGrid',
  spawn: { pos: xzy(CX, 128, 0), facing: 'north' },
  spawnArea: { x0: 26, z0: 124, x1: 34, z1: 132 },
  primitives: [
    { kind: 'ground', id: 'T-FLOOR', rect: { x0: 0, z0: 0, x1: 80, z1: 150 }, y: 0, material: 'concrete' },
    { kind: 'quarterPipe', id: 'T-NORTH', facing: 'south', footLine: 7, copingLine: 4, span: [14, 50], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'T-NORTH-C', material: 'concrete' },
    { kind: 'quarterPipe', id: 'T-SOUTH', facing: 'north', footLine: 143, copingLine: 146, span: [14, 50], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'T-SOUTH-C', material: 'concrete' },
    { kind: 'spine', id: 'T-SPINE', axis: 'x', centre: 45, span: [20, 40], copingHeight: 3, radius: 3, gapWidth: 0.6, copingRailIds: ['T-SPINE-N', 'T-SPINE-S'], material: 'concrete' },
    { kind: 'building', id: 'T-WALL', rect: { x0: 44, z0: 60, x1: 48, z1: 110 }, height: 6, style: 'block' },
    { kind: 'box', id: 'T-PAD', rect: { x0: 8, z0: 70, x1: 12, z1: 90 }, y0: 0, height: 0.2 },
    { kind: 'bank', id: 'T-BANK', rect: { x0: 4, z0: 20, x1: 8, z1: 60 }, yHigh: 2, yLow: 0, downhill: 'east' },
    { kind: 'ledge', id: 'T-LEDGE', rect: { x0: 20, z0: 85, x1: 20.6, z1: 105 }, topY: 0.5, material: 'granite' },
    // Kurze Rampe, die über eine Kante in ein Quarter fällt (Acid Drop).
    { kind: 'box', id: 'T-HIGH', rect: { x0: 60, z0: 70, x1: 72, z1: 100 }, y0: 0, height: 3 },
    { kind: 'bank', id: 'T-HIGHUP', rect: { x0: 60, z0: 100, x1: 72, z1: 108 }, yHigh: 3, yLow: 0, downhill: 'south' },
    { kind: 'quarterPipe', id: 'T-DROP', facing: 'north', footLine: 60, copingLine: 63, span: [60, 72], copingHeight: 3, radius: 3, copingRailId: 'T-DROP-C', deckDepth: 1, material: 'concrete' },
  ],
  rails: [
    { id: 'T-R1', kind: 'rail', points: [xzy(CX, 112, 0.6), xzy(CX, 100, 0.6)], name: 'Rail 1' },
    { id: 'T-R2', kind: 'rail', points: [xzy(CX, 92, 0.6), xzy(CX, 78, 0.6)], name: 'Rail 2' },
    { id: 'T-R3', kind: 'rail', points: [xzy(36, 112, 0.6), xzy(36, 100, 0.6), xzy(38, 94, 0.9), xzy(42, 90, 1.2)], name: 'Knick' },
    { id: 'T-LEDGE', kind: 'ledge', points: [xzy(20.3, 105, 0.5), xzy(20.3, 85, 0.5)], name: 'Ledge' },
    { id: 'T-NORTH-C', kind: 'coping', points: [xzy(14, 4, 3), xzy(50, 4, 3)] },
    { id: 'T-SOUTH-C', kind: 'coping', points: [xzy(14, 146, 3), xzy(50, 146, 3)] },
    { id: 'T-SPINE-N', kind: 'coping', points: [xzy(20, 44.7, 3), xzy(40, 44.7, 3)], tags: ['transfer'], transferPlane: { axis: 'z', at: 45 } },
    { id: 'T-SPINE-S', kind: 'coping', points: [xzy(20, 45.3, 3), xzy(40, 45.3, 3)], tags: ['transfer'], transferPlane: { axis: 'z', at: 45 } },
    { id: 'T-DROP-C', kind: 'coping', points: [xzy(60, 63, 3), xzy(72, 63, 3)] },
  ],
  gaps: [
    { id: 'T-G1', name: 'RAIL TO RAIL', base: 500, rule: { kind: 'grindSequence', steps: [['T-R1'], ['T-R2']], noGroundContact: true } },
    { id: 'T-G2', name: 'ÜBER DEN RÜCKEN', base: 500, rule: { kind: 'transferOn', rails: ['T-SPINE-N', 'T-SPINE-S'] } },
  ],
  letters: [], macguffin: null, npcs: [], goals: [], decals: [], feeds: [],
};
