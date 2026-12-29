/** src/story/zeilen.ts: Zugriff auf die Zeilen des Drehbuchs (drehbuch.ts) für Anzeige und Turnier. */
import { sprache, t } from '../core/sprache';
import { ZEILEN, type Sprecher, type Zeile } from './drehbuch';

export { ZEILEN, type Sprecher, type Zeile };
/** Mikas Satz nach der ersten guten Kombo eines Laufs, je Bekanntheit 0 bis 4. */
export const STATUS_ZEILEN: readonly Zeile[] = [0, 1, 2, 3, 4].map((i) => ZEILEN[`STATUS${i}_MIKA_01`]!);
export const untertitel = (z: Zeile): string => z.id.startsWith('K') ? t(z.de) : (sprache() === 'de' ? z.de : z.text);
