import { ort, orte } from './daten';
import type { Stand } from './regel';
import { weil, type Takt, type Ergebnis } from '../baukasten';
import type { Button } from '../../../core/types';
import { TUNING as T } from '../../../core/tuning';
import { abstand } from '../oper/raum';
export const schnitte = [
  [orte.blitz, 39, 36, 'Spring!', 'Lass die Leertaste vor dem Reifen los.'],
  [ort(131, 6, 16, 0, 1), 131, 43, 'Duck dich!', 'Halte die Leertaste unter der Bürste.'],
  [ort(15, 0, 77), 40, 76, 'Halt!', 'Bremse mit ↓ direkt am Stoppschild.'],
  [ort(60, 1.5, 19, -1), 37, 18, 'Kling!', 'Läute die Glocke mit V.'],
  // Beide Starts schauen genau zum Ziel: Hier zählt nur der Sprung, nicht das Lenken.
  [ort(20, 0, 19, -0.287, 0.958), 14, 39, 'Schnapp zu!', 'Fang die Tomate im Sprung.'],
  [ort(134, 6, 81, 0, -1), 134, 59, 'Dreh dich!', 'Spring und drück dann ← und C.'],
  [ort(132, 6, 47, 0.212, -0.977), 137, 24, 'Spring und klingel!', 'Drück im Sprung an der Glocke V.'],
  [ort(33, 0, 87), 46, 87, 'Klopf!', 'Drück jetzt V an der Tür.'],
] as const;
/** Das große Zeichen zu jeder der acht Aufgaben. */
export const zeichen: readonly { wort: string; tasten: readonly Button[] }[] = [
  { wort: 'Springen!', tasten: ['ollie'] },
  { wort: 'Ducken!', tasten: ['ollie'] },
  { wort: 'Bremsen mit ↓!', tasten: [] },
  { wort: 'Klingeln!', tasten: ['grind'] },
  { wort: 'Spring zur Tomate!', tasten: ['ollie'] },
  { wort: 'Springen, dann ← und C!', tasten: ['ollie', 'flip'] },
  { wort: 'Springen und klingeln!', tasten: ['ollie', 'grind'] },
  { wort: 'Klopfen!', tasten: ['grind'] },
];
/** Was am Ziel gefehlt hat. Steht dort, sobald man daran vorbei ist. */
export const verpasst = [
  'Nicht gesprungen!',
  'Nicht geduckt!',
  'Nicht gebremst!',
  'Nicht geklingelt!',
  'Tomate verpasst!',
  'Kein Flip!',
  'Nicht geklingelt!',
  'Nicht geklopft!',
] as const;
// Wer beim Zeichen sofort bremst, steht noch gut zehn Meter vor dem Schild. Auch das zählt.
const RADIUS = [2.1, 2.1, 11, 5, 2.3, 4, 2.3, 5];
/** Weiter als der Radius hinter dem Ziel, gemessen vom Start der Aufgabe aus. */
function vorbei(l: Stand, radius: number) {
  const o = schnitte[l.n][0].pos,
    z = zielBlitz(l),
    x = z.x - o.x,
    q = z.z - o.z;
  return ((l.pos.x - z.x) * x + (l.pos.z - z.z) * q) / Math.hypot(x, q) > radius + 0.6;
}
export const blitz = () => ({
  ab: 0,
  patzer: 0,
  joker: 2,
  gut: false,
  stempel: 0,
  ersatz: false,
  bremsen: false,
  vorbei: false,
  /** Schon ein Fehler in diesem Lauf. Dann gibt es keine Krone, auch nicht nach dem Speicherpunkt. */
  makel: false,
});
export function zeit(l: Stand) {
  return (l.n === 7 ? T.UNTEN_KLOPF_S : T.UNTEN_RUNDE - 0.27 * l.n) * l.hilfe;
}
export function zielBlitz(l: Stand) {
  const [o, x, z] = schnitte[Math.min(7, l.n)];
  return { x, y: l.n === 3 ? 0 : o.pos.y, z };
}
/** Vor der Tür der Waschanlage bleibt er stehen, statt hindurchzufahren. */
export const vorTuer = (l: Stand) => Math.max(0, (schnitte[7][1] - 1.2 - l.pos.x) * 4);
export function schnell(l: Stand, t: Takt): Ergebnis {
  const a = l.blitz,
    k = t.bild.skater,
    d = abstand(l.pos, zielBlitz(l)),
    u = l.zeit - a.ab,
    rest = zeit(l) - u;
  const sprung = l.luft && l.zeit - l.pop < 0.8;
  if (!a.gut) {
    if (l.bremse) a.bremsen = true;
    const aktion = [
      sprung && l.pos.y > 0.68,
      k.state === 'Crouch',
      a.bremsen && k.speed < 3.6,
      l.griff,
      sprung && l.pos.y > 0.95,
      sprung && l.flip,
      sprung && l.griff,
      l.griff && u > 0.15,
    ][l.n];
    const radius = RADIUS[l.n] * t.fang;
    if (aktion && !a.vorbei && d < radius) {
      a.gut = true;
      l.treffer = l.zeit;
    } else if (l.joker && a.joker > 0 && l.n < 7 && u > 0.2) {
      a.joker--;
      a.ersatz = l.weg = a.gut = true;
      l.treffer = l.zeit;
    }
    if (!a.gut && !a.vorbei && l.n < 7 && vorbei(l, radius)) {
      // Vorbei ist vorbei: sofort sagen, was fehlte, statt die Uhr auslaufen zu lassen.
      a.vorbei = true;
      a.stempel = l.ton = l.zeit;
      a.ab -= Math.max(0, rest - T.UNTEN_VORBEI);
      return 'weiter';
    }
    if (!a.gut && rest < 0.34 && !a.stempel) {
      a.stempel = l.ton = l.zeit;
    }
  }
  if (rest > 1e-6) return 'weiter';
  if (!a.gut) a.makel = true;
  if (!a.gut && (++a.patzer >= 3 || l.n === 7))
    return weil(l.n === 7 ? 'Zu spät geklopft! Drück an der Tür sofort V.' : 'Zu viele Fehler! Achte auf das große Zeichen.');
  if (++l.n === 8) return 'ziel';
  l.blitz = { ...blitz(), ab: t.zeit, patzer: a.patzer, joker: a.joker, makel: a.makel };
  Object.assign(l, structuredClone(schnitte[l.n][0]));
  l.blick = l.dir;
  l.pop = -10;
  l.flip = false;
  return 'wechsel';
}
