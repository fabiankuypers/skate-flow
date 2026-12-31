/** src/levels/registry.ts: Karten-Id zu Kartendaten, erst bei Bedarf geladen (jede Karte ein eigener Teil). */
import type { LevelId } from '../core/types';
import type { LevelDef } from './types';

const LOADERS: Partial<Record<LevelId, () => Promise<LevelDef>>> = {
  arroyo: async () => (await import('./arroyo')).ARROYO,
  canggu: async () => (await import('./canggu')).CANGGU,
  kohPhangan: async () => (await import('./kohPhangan')).KOH_PHANGAN,
  sriThanu: async () => (await import('./sriThanu')).SRI_THANU,
  ubud: async () => (await import('./ubud')).UBUD,
  uluwatu: async () => (await import('./uluwatu')).ULUWATU,
  regenbogen: async () => (await import('./regenbogen')).REGENBOGEN,
  oper: async () => (await import('./oper')).OPER,
  kronenturm: async () => (await import('./kronenturm')).KRONENTURM,
  westside: async () => (await import('./westside')).WESTSIDE,
  stahlwerk: async () => (await import('./stahlwerk')).STAHLWERK,
  galleria: async () => (await import('./galleria')).GALLERIA,
  northside: async () => (await import('./northside')).NORTHSIDE_POOL,
  laternenbucht: async () => (await import('./laternenbucht')).LATERNENBUCHT,
  training: async () => (await import('./training')).TRAINING,
  testBox: async () => (await import('./testBox')).TEST_BOX,
};

export const LEVEL_IDS = Object.keys(LOADERS) as readonly LevelId[];

export async function loadLevelDef(id: LevelId): Promise<LevelDef> {
  const load = LOADERS[id];
  if (!load) throw new Error(`Karte ${id} gibt es noch nicht`);
  const def = await load();
  // Himmelsfoto vorab: Himmel und Licht entstehen gleich danach in einem Zug.
  if (typeof document !== 'undefined') await (await import('../look/himmel')).ladeHimmelFuer(def.environment);
  return def;
}
