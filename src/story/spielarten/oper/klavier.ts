import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';

// Nach dem Vorspiel darf man die Klaviatur frei überqueren. Nur ein
// angeschlagener Kern zählt. Die schwarzen Tasten bleiben Durchgänge.
export const melodie = [1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 5];
export const tonhoehen = [0, 2, 4, 5, 7, 9, 11];
export const tasteX = (i: number) => 70 + 14 * i;
export const piano = () => ({ ab: 0, beginn: 0, unten: -1, ton: -1, seit: -1, lang: 0, rollt: false, vor: -1, falsch: 0, /** Zeitpunkt des letzten falschen Tons. */ fehl: -1 });
export function vorgabe(l: Stand) {
  const a = l.piano,
    bis = a.beginn === 0 ? 3 : a.beginn === 3 ? 8 : 15;
  const j = Math.floor((l.zeit - a.ab - 0.13) / T.OP_TASTE);
  return j < 0 ? -2 : a.beginn + j < bis ? melodie[a.beginn + j] : -1;
}
/** 0 in der Totalen, 1 nah an der Figur. Folgt dem Wechsel zwischen Vorspiel und Nachspiel. */
export function klavierNah(l: Stand) {
  const a = l.piano,
    toene = a.beginn === 0 ? 3 : a.beginn === 3 ? 5 : 7,
    u = (l.zeit - a.ab - 0.13 - toene * T.OP_TASTE) / 0.6,
    zurueck = l.n > 0 ? 1 - (l.zeit - a.ab) / 0.4 : 0,
    x = Math.min(1, Math.max(0, u, zurueck));
  return x * x * (3 - 2 * x);
}
/** Wer neben die Tasten rollt, sieht den Weg zurück. Auf der Klaviatur zeigt nichts auf die richtige Taste. */
export function zurKlaviatur(l: Stand) {
  const { x, y, z } = l.pos;
  if (vorgabe(l) !== -1 || (x > 62 && x < 162 && z > 156 && z < 214)) return undefined;
  return { x: Math.min(154, Math.max(70, x)), y, z: 185 };
}
export function klavier(l: Stand, t: Takt): Ergebnis {
  const a = l.piano,
    p = l.pos,
    k = t.bild.skater,
    luft = k.state === 'Air';
  const vor = vorgabe(l);
  if (vor >= 0 && vor !== a.vor) {
    a.ton = vor;
    a.seit = t.zeit;
  }
  a.vor = vor;
  const i = Math.round((p.x - 70) / 14);
  const aktiv = i >= 0 && i < 7 && Math.abs(tasteX(i) - p.x) < 4.4 && p.z >= 160 && p.z < 210 && !luft;
  if (vor !== -1) {
    // Wer beim Zuhören auf einer Taste steht, hat sie damit noch nicht gespielt.
    a.unten = aktiv ? i : -1;
    return 'weiter';
  }

  if (k.state === 'Grind' && l.n >= 11 && p.z >= 160 && p.z <= 210) {
    const davor = Math.floor(a.lang / 3.75);
    a.lang += k.speed * t.dt;
    if (Math.floor(a.lang / 3.75) > davor) {
      a.ton = melodie[11 + davor];
      a.seit = l.treffer = t.zeit;
    }
    if (a.lang >= 15) {
      l.n = 15;
      l.weg = true;
      l.treffer = t.zeit;
      return 'ziel';
    }
    return 'weiter';
  }
  if (!aktiv || i === a.unten) return 'weiter';
  a.unten = a.ton = i;
  a.seit = l.zeit;
  if (i !== melodie[l.n]) {
    // Zwei falsche Töne verzeiht der Maestro in jedem Abschnitt.
    a.fehl = a.seit;
    if (++a.falsch >= T.OP_FALSCH) return weil('Falsche Taste! Richtig ist die ' + (melodie[l.n] + 1) + '.');
    return 'weiter';
  }
  l.n++;
  l.treffer = t.zeit;
  if (l.n === 15) return 'ziel';
  if (l.n === 3 || l.n === 8) {
    a.unten = -1;
    a.beginn = l.n;
    a.ab = t.zeit;
    a.vor = -2;
    a.rollt = false;
    a.falsch = 0;
  }
  return 'weiter';
}
