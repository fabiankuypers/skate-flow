/**
 * src/core/uhr.ts: die Stoppuhr, solange der Fahrer mit dem Brett in der Hand läuft und die Kombo noch lebt. Sie tickt gegen Ende dichter.
 * Bild (hud.ts) und Ton (engine.ts) lesen denselben Schlag, darum springt der Zeiger genau mit dem Ticken.
 */

/** Ab so vielen Sekunden Rest gilt dieser Abstand zwischen zwei Schlägen, von oben nach unten. */
const TAKT: readonly (readonly [restS: number, abstandS: number])[] = [[2, 0.5], [1, 0.25], [0, 0.125]];
/** Ab hier wird es eng: Die Uhr wird rot und tickt höher. */
export const UHR_ENG_S = 2;

/** Nummer des Schlags bei so viel Rest. Ändert sie sich, tickt die Uhr. */
export function uhrSchlag(restS: number, ganzS: number): number {
  let n = 0, oben = ganzS;
  for (const [ab, abstand] of TAKT) {
    if (oben <= ab) continue;
    // Ein winziger Vorhalt, damit Rundung keinen Schlag verschluckt.
    n += Math.floor((oben - Math.max(ab, Math.min(oben, restS))) / abstand + 1e-6);
    oben = ab;
    if (restS >= ab) break;
  }
  return n;
}
