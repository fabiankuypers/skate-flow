/** Nur gewertete Läufe aufbewahren. Gleiche Setzung und Eingaben ergeben beim Laden wieder denselben Baum. */
import { naechster, nachLauf, schalte, type TurnierStand } from '../app/turnierFluss';
import type { Serie } from '../save/types';
import { neuesTurnier, rundeFertig, mitFreilos } from '../turnier/baum';
import type { TurnierDef } from '../turnier/typen';

export function stand(def: TurnierDef, serie: Serie): TurnierStand {
  let s: TurnierStand = { t: neuesTurnier(def, serie.seed), lauf: null };
  if (serie.freilos) s = { t: mitFreilos(s.t), lauf: null };
  for (const [a, b] of serie.punkte) {
    const plan = naechster(s);
    if (!plan) break;
    s = nachLauf(s, plan, a, b);
    if (plan.runde.art === 'quali' && rundeFertig(s.t)) s = schalte(s);
  }
  return s;
}

export function werteLauf(def: TurnierDef, serie: Serie, a: number, b: number): { serie: Serie; weiter: boolean } {
  const vorher = stand(def, serie),
    plan = naechster(vorher);
  if (!plan || (plan.gegner && (a < b || (a === 0 && def.runden[0]?.laeufe === 1)))) return { serie, weiter: false };
  const neu: Serie = {
      ...serie,
      ...(def.runden[0]?.laeufe === 1 ? { einzellauf: true } : {}),
      punkte: [...serie.punkte, [a, b]],
    },
    danach = stand(def, neu).t;
  if (danach.raus) return { serie: { ...serie, punkte: [] }, weiter: false };
  return { serie: neu, weiter: danach.nr > vorher.t.nr || danach.sieger !== null };
}
