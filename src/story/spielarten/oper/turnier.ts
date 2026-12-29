import { TUNING as T } from '../../../core/tuning';
import { getTrick, parseVariantId } from '../../../data/tricks';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
export function programm(l: Stand, t: Takt): Ergebnis {
  const finale = l.rolle === 'finale';
  for (const e of t.events) {
    if (e.type !== 'trickLand') continue;
    const tr = getTrick(parseVariantId(e.trickId).baseId);
    if (l.heft.includes(tr.name)) continue;
    l.heft.push(tr.name);
    const risiko = tr.category === 'grab' || l.pos.y > 9 || (l.pos.y < 4 && l.pos.z < 80) || l.grind;
    if (risiko) l.weg = true;
    l.punkte += tr.base * (t.fang > 1 ? 2 : 1) + (risiko ? 60 : 0);
    l.n = Math.min(6, l.heft.length);
    l.treffer = t.zeit;
  }
  if (t.zeit < (finale ? T.OP_SOLO : T.OP_RUNDE)) return 'weiter';
  if (l.punkte <= (finale ? T.OP_MAESTRO : T.OP_PROBE)) return weil('Zu wenige Punkte! Lande mehr verschiedene Tricks.');
  l.n = 7;
  return finale ? 'wechsel' : 'ziel';
}
export const dirigent = () => ({ seite: -1, oben: false, dran: false, beginn: 0, fehler: 0, echo: '', takt: 0 });
export function taktstock(l: Stand, t: Takt): Ergebnis {
  const a = l.dirigent,
    k = t.bild.skater,
    p = l.pos;
  if (p.x < 86 || p.x > 138 || p.z < 56 || p.z > 80) return weil('Aus der Bahn geflogen! Roll ohne Leertaste von Rampe zu Rampe.');
  const oben = Math.abs(p.z - 68) > 7.1 && p.y > 4.5;
  if (oben && !a.oben) {
    a.beginn = t.zeit;
    a.oben = true;
    a.seite = Math.sign(p.z - 68);
    a.dran = false;
    l.schlag++;
    a.takt = t.zeit;
  }
  if (
    oben &&
    t.zeit - a.beginn < T.OP_FENSTER * t.fang &&
    k.state === 'Air' &&
    l.aktion >= a.beginn - 0.18
  ) {
    a.dran = true;
  }
  if (a.oben && Math.abs(p.z - 68) < 6) {
    a.oben = false;
    // Jede Rampe zählt. Der Maestro zeigt immer auf die, auf die du zurollst.
    a.seite *= -1;
    if (a.dran) {
      a.echo = l.flip;
      l.n++;
      l.treffer = t.zeit;
      a.fehler = 0;
      if (l.n === 6) return 'ziel';
    } else if (++a.fehler >= 3 * t.fang) return weil('Dreimal ohne Flip! Drück oben an jeder Rampe ← und C.');
  }
  return 'weiter';
}
