/**
 * src/look/weit/eigenheit/index.ts: Je Karte (außer Oper, dort abgewählt) eine eigene Spielregel, die der Fahrer dauernd auslöst und an die man sich erinnert
 *. Nur Bild und Ton, kein Weg zurück in den Fahrkern.
 */
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheitNorthside } from './northside';
import { eigenheitKohPhangan } from './kohPhangan';
import { eigenheitStahlwerk } from './stahlwerk';
import { eigenheitArroyo } from './arroyo';
import { eigenheitUluwatu } from './uluwatu';
import { eigenheitGalleria } from './galleria';
import { eigenheitCanggu } from './canggu';
import { eigenheitRegenbogen } from './regenbogen';
import { eigenheitSriThanu } from './sriThanu';
import { eigenheitLaternenbucht } from './laternenbucht';
import { eigenheitUbud } from './ubud';
import { eigenheitWestside } from './westside';
import { eigenheitKronenturm } from './kronenturm';
import { eigenheitOper } from './oper';

const EIGENHEIT: Readonly<Record<string, (b: Buehne, built: BuiltLevel) => void>> = {
  northside: eigenheitNorthside,
  kohPhangan: eigenheitKohPhangan,
  stahlwerk: eigenheitStahlwerk,
  arroyo: eigenheitArroyo,
  uluwatu: eigenheitUluwatu,
  galleria: eigenheitGalleria,
  canggu: eigenheitCanggu,
  regenbogen: eigenheitRegenbogen,
  sriThanu: eigenheitSriThanu,
  laternenbucht: eigenheitLaternenbucht,
  ubud: eigenheitUbud,
  westside: eigenheitWestside,
  kronenturm: eigenheitKronenturm,
  oper: eigenheitOper,
};

export function eigenheitAuf(b: Buehne, built: BuiltLevel): void {
  EIGENHEIT[built.def.id]?.(b, built);
}
