/**
 * src/app/turnierFluss.ts: Ablauf eines Turniers zwischen den Läufen: auslosen, Lauf ansetzen, Ergebnis eintragen, Rest ausfahren.
 * Kennt weder Menüs noch Grafik; boot.ts startet damit die Läufe, die Wand (ui/turnier.ts) zeigt den Stand.
 */
import type { MapId } from '../core/types';
import { meinDuell, melde, naechsterLauf, neuesTurnier, oneNight, runde, rundeFertig, simuliere, weiter, type Turnier } from '../turnier/baum';
import { SPIELER } from '../turnier/fahrer';
import type { LaufPlan, RegelArt, Stufe } from '../turnier/typen';

export interface NachtWahl { readonly karte: MapId; readonly regel: RegelArt; readonly zahl: 8 | 16; readonly stufe: Stufe }
export interface LaufErgebnis {
  readonly plan: LaufPlan;
  readonly punkte: number;
  readonly gegner: number;
  /** Ausgang des Duells, null = noch offen oder Vorlauf. */
  readonly gewonnen: boolean | null;
}
export interface TurnierStand { readonly t: Turnier; readonly lauf: LaufErgebnis | null }

export const beginne = (w: NachtWahl, seed: number): TurnierStand => ({ t: neuesTurnier(oneNight({ ...w, seed }), seed), lauf: null });
export const naechster = (s: TurnierStand): LaufPlan | null => naechsterLauf(s.t);

export function nachLauf(s: TurnierStand, plan: LaufPlan, punkte: number, gegner: number): TurnierStand {
  let t = melde(s.t, punkte, gegner);
  const d = meinDuell(t), gewonnen = d?.sieger ? d.sieger === SPIELER : null;
  // Ist das eigene Duell entschieden, sind auch die anderen gefahren, und die Wand zeigt gleich die nächste Runde.
  if (runde(t).art === 'duell' && gewonnen !== null) t = weiter(simuliere(t));
  return { t, lauf: { plan, punkte, gegner, gewonnen } };
}

/** Runde ohne den Spieler weiterschalten: nach dem Vorlauf auslosen, nach dem Ausscheiden zusehen. */
export function schalte(s: TurnierStand): TurnierStand {
  const t = simuliere(s.t);
  return rundeFertig(t) ? { t: weiter(t), lauf: s.t.raus ? null : s.lauf } : s;
}
export function bisZumEnde(s: TurnierStand): TurnierStand {
  let n = s;
  while (n.t.raus && !n.t.sieger) n = schalte(n);
  return n;
}
