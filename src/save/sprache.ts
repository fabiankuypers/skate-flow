/** src/save/sprache.ts: die gemerkte Sprache schon fürs Startbild lesen, ohne den ganzen Spielstand zu laden (src/main.ts bleibt klein). */
import { SPRACHEN, type Sprache } from '../core/sprache';
import { SAVE_KEY, type StorageLike } from './types';

/** null = noch nie gewählt: Dann fragt das Startbild einmal. Geschrieben wird über src/save/storage.ts. */
export function gemerkteSprache(storage?: StorageLike): Sprache | null {
  try {
    const s = (JSON.parse((storage ?? window.localStorage).getItem(SAVE_KEY) ?? 'null') as { options?: { sprache?: unknown } } | null)?.options?.sprache;
    return SPRACHEN.find((x) => x === s) ?? null;
  } catch {
    return null;
  }
}
