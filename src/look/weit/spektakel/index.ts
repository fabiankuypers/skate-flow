/** Großereignisse, Publikum und Begleiter einer Karte auf die Bühne stellen. */
import type { BuiltLevel } from '../../../levels/types';
import { begleiter } from '../begleiter';
import { eigenheitAuf } from '../eigenheit';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { publikum } from '../publikum';
import { wahrzeichenAuf } from '../wahrzeichen';
import { reisenBild } from '../reisenBild';
import { wohnzimmer } from '../wohnzimmer';
import { spektakelArroyo } from './arroyo';
import { spektakelCanggu } from './canggu';
import { spektakelKohPhangan } from './kohPhangan';
import { spektakelLaternenbucht } from './laternenbucht';
import { spektakelRegenbogen } from './regenbogen';
import { spektakelUbud } from './ubud';
import { spektakelUluwatu } from './uluwatu';
import { spektakelGalleria, spektakelKronenturm, spektakelNorthside, spektakelOper, spektakelStahlwerk, spektakelWestside } from './neu';

const SPEKTAKEL: Readonly<Record<string, (b: Buehne, built: BuiltLevel) => void>> = {
  arroyo: spektakelArroyo, kohPhangan: spektakelKohPhangan, canggu: spektakelCanggu, laternenbucht: spektakelLaternenbucht, ubud: spektakelUbud, uluwatu: spektakelUluwatu, regenbogen: spektakelRegenbogen,
  kronenturm: spektakelKronenturm, oper: spektakelOper, westside: spektakelWestside, stahlwerk: spektakelStahlwerk, galleria: spektakelGalleria, northside: spektakelNorthside,
};

export function rummelAuf(b: Buehne, built: BuiltLevel): void {
  if (!RUMMEL.ruhig || built.def.id === 'ubud') SPEKTAKEL[built.def.id]?.(b, built);
  wahrzeichenAuf(b, built);
  eigenheitAuf(b, built);
  publikum(b, built);
  if (built.def.id === 'canggu') wohnzimmer(b);
  reisenBild(b, built);
  begleiter(b, built);
}
