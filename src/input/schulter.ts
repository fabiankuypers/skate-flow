/**
 * src/input/schulter.ts: R1 (RB) nimmt am Boden das Brett in die Hand und setzt es wieder ab. In der Luft, auf Schienen und solange
 * man zum Sprung ansetzt, bleibt es das schnelle Drehen. Beide Schultertasten zusammen gelten weiterhin (devices.ts).
 * Sitzt vor der Aufzeichnung: Sie enthält schon das Ergebnis, eine Wiederholung braucht diese Regel nicht.
 */
import type { SkaterStateName } from '../core/types';
import type { RawTickInput } from './types';

const ROLLT: readonly SkaterStateName[] = ['Grounded', 'Crouch', 'Manual', 'RevertWindow'];
const ZU_FUSS: readonly SkaterStateName[] = ['Walk', 'WalkAir'];

export function createSchulter(): (raw: RawTickInput, state: SkaterStateName) => RawTickInput {
  /** R1 hat schon umgeschaltet und ist noch unten: Es dreht nicht, und eine zweite Schultertaste schaltet nicht zurück. */
  let verbraucht = false;
  return (raw, state) => {
    if (raw.source !== 'gamepad') { verbraucht = false; return raw; }
    const pressed = raw.pressed ?? [];
    if (pressed.includes('spinR')) {
      verbraucht = ZU_FUSS.includes(state) || (ROLLT.includes(state) && !raw.held.ollie);
      if (verbraucht) return { ...raw, pressed: pressed.includes('walk') ? pressed : [...pressed, 'walk'], held: { ...raw.held, spinR: false } };
    }
    if (!raw.held.spinR) verbraucht = false;
    if (!verbraucht) return raw;
    return { ...raw, pressed: pressed.filter((b) => b !== 'walk'), held: { ...raw.held, spinR: false } };
  };
}
