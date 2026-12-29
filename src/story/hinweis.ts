/**
 * src/story/hinweis.ts: was der Spieler lesen soll. Auf den Strecken gilt ein einziger Satz vom Start bis ins Ziel (hinweis). Alles, was
 * unterwegs passiert, erklärt vorher die Vorführung Schritt für Schritt (lehre).
 */
import type { Button } from '../core/types';
import type { SimEvent } from '../core/events';
import type { AuftragStand } from './auftrag';

export interface Rat { readonly tipp: string; readonly tasten: readonly Button[] }

// \b hielte das M in Möwe und das B in Bürste für Tasten: Umlaute zählen dort nicht als Buchstaben.
const nennt = (tipp: string, k: string): boolean => new RegExp(`(?<!\\p{L})${k}(?!\\p{L})`, 'u').test(tipp);
/** Die Tasten, die ein Satz nennt, in der Reihenfolge der Erwähnung. */
export function tastenIn(tipp: string): Button[] {
  const orte: [number, Button][] = [];
  for (const [k, b] of [['Leertaste|[Ss]pring', 'ollie'], ['V', 'grind'], ['B', 'grab'], ['C', 'flip'], ['M', 'walk']] as const) {
    const i = tipp.search(new RegExp(k.length > 1 ? k : `(?<!\\p{L})${k}(?!\\p{L})`, 'u'));
    if (i >= 0) orte.push([i, b]);
  }
  return orte.sort((x, y) => x[0] - y[0]).map(([, b]) => b);
}

/** Steht die ganze Mission über unverändert da. Bei den Spielarten kommen die Tasten aus dem Satz selbst. */
export function hinweis(s: AuftragStand): Rat {
  const { tipp, tasten } = s.auftrag;
  return { tipp, tasten: s.platz ?? s.turm ?? s.unten ?? s.oper ?? s.spiel ? tastenIn(tipp) : tasten };
}

/** Der gerade fällige Schritt einer Spielart. Nur Vorführung und Signal benutzen ihn, der Satz oben wechselt nie. */
function schritt(s: AuftragStand): Rat {
  const tipp = (s.platz ?? s.turm ?? s.unten ?? s.oper ?? s.spiel)?.tipp || s.auftrag.tipp;
  return { tipp, tasten: signal(tipp)?.tasten ?? [] };
}
export interface Signal { readonly wort: string; readonly tasten: readonly Button[] }
/** Großes Zeichen für den nächsten Handgriff: Taste und ein Wort, in einem Blick zu erfassen. */
export function signal(tipp: string): Signal | null {
  const mit = (wort: string, ...tasten: Button[]): Signal => ({ wort, tasten });
  if (/^Daneben! Dreh um/.test(tipp)) return mit('Daneben! Dreh um!');
  if (/geduckt|[Dd]uck dich/.test(tipp)) return mit('Ducken!', 'ollie');
  if (/oben an jeder Rampe/.test(tipp)) return mit('Oben zusammen mit ←!', 'flip');
  if (/← und C|Flip/.test(tipp)) return mit('Flip!', 'ollie', 'flip');
  if (nennt(tipp, 'B')) return mit(/Halte B/.test(tipp) ? 'Halten!' : 'Jetzt!', 'grab');
  if (/Lass V/.test(tipp)) return mit('Loslassen!', 'grind');
  if (nennt(tipp, 'V')) return mit('Festhalten!', 'grind');
  if (nennt(tipp, 'M')) return mit('Absteigen!', 'walk');
  if (/[Ss]pring|Leertaste/.test(tipp)) return mit('Springen!', 'ollie');
  return null;
}
/** Das Signal zum Stand, auf Strecken keins: Dort zeigt der Strich am Boden, wann es so weit ist. */
export function signalVon(s: AuftragStand): Signal | null {
  const spiel = s.platz ?? s.turm ?? s.unten ?? s.oper ?? s.spiel;
  // In der Luft ist der Sprung schon getan, das Zeichen kommt erst nach der Landung wieder.
  if (s.platz?.l.luft && (s.platz.art === 'ente' || s.platz.art === 'foto')) return null;
  const z = (s.unten ?? s.oper ?? s.spiel)?.zeichen;
  if (z !== undefined) return s.fertig ? null : z;
  return spiel && !s.fertig ? signal(spiel.tipp || s.auftrag.tipp) : null;
}

/** Der Satz zur nächsten Stelle der Strecke, für die Vorführung. */
export function lehre(s: AuftragStand): Rat {
  const { auftrag: a, weg: { teile }, halt: i } = s;
  const teil = teile[i], vor = teile[i - 1], nach = teile[i + 1];
  if (!teil?.aktion) return schritt(s);
  const mit = (tipp: string, ...tasten: Button[]): Rat => ({ tipp, tasten });
  switch (teil.aktion) {
    case 'boden':
      return mit('Lenk mit ← und → zum Rand und roll ohne Sprung hinunter.');
    case 'deck':
    case 'flug':
      return mit('Flieg! Die Schleuder trägt dich von allein ans Ziel.');
    case 'bonus':
      return mit('Lenk mit ← und → zum Tor. Jede Zutat bringt eine Sekunde.');
    case 'abholen':
      return mit('Lenk mit ← und → zu den Brötchen.');
    case 'landung':
      return vor?.aktion === 'grind' ? mit('Lass V los und lande auf beiden Achsen.') : mit('');
    case 'grind':
      return teil.strich ? mit('Lass die Leertaste am Strich los und halte V.', 'ollie', 'grind') : mit('Halte V und balanciere mit ← und →.', 'grind');
    case 'manual':
      if (teil.kombo) return mit('Tipp vor der Landung ↑ und dann ↓ für den Manual.');
      return mit(vor?.aktion === 'manual' ? 'Halte mit kurzen Tipps auf ↑ oder ↓ die Balance.' : 'Tipp vor der Zutat kurz ↑ und dann ↓ an.');
    case 'sprung':
      return vor?.aktion === 'manual' ? mit('Spring am Strich aus dem Manual.', 'ollie') : mit('Halte die Leertaste und lass sie am Strich los.', 'ollie');
    case 'flip':
      return mit('Lass die Leertaste am Strich los und drück dann ← und C.', 'ollie', 'flip');
    case 'rampe':
      return mit('Lenk mit ← und → auf die Rampe mit dem Pfeil.');
    default:
      if (teil.wechsel || vor?.wechsel) return mit('Breaker hebt die Faust. Lenk mit ← zur linken Rampe.');
      if (nach?.aktion === 'rampe') return mit('Lenk mit ← und → auf die Rampe mit dem Pfeil.');
      if (teil.abwurf || nach?.abwurf) return mit('Roll auf die Schleuder. Sie wirft dich hoch zum Haken.');
      if (a.id === 'K3_M05' && !nach) return mit('Lenk mit ← und → zum Kiosk.');
      if (s.licht) return mit('Folge dem Licht mit ← und →. Nur dort zählen deine Tricks.');
      if (a.flut) return mit('Lenk mit ← und → am trockenen Rand entlang.');
      return mit('Lenk mit ← und → durch die goldenen Ringe.');
  }
}

/** Warum der Versuch an dieser Stelle vorbei ist. */
export function panne(s: AuftragStand): string {
  switch (s.auftrag.ist.art) {
    case 'boden': return 'Daneben! Roll gerade über den Rand, ohne zu springen.';
    case 'ort': return 'Vorbeigefahren! Lenk früher mit ← und →.';
    case 'sprung': return s.auftrag.ist.trick === 'flip' ? 'Daneben! Spring am Strich ab und drück ← und C.' : 'Daneben! Lass die Leertaste am Strich los.';
    case 'gap': return 'Daneben! Spring an der gelben Linie ab und lande oben.';
    case 'wand': return 'Von der Wand gefallen! Halte V.';
    case 'manual': return 'Manual verloren! Tipp ↑ und gleich danach ↓.';
  }
  switch (s.weg.teile[s.halt]?.aktion) {
    case 'grind': return 'Schiene verpasst! Spring am Strich ab und halte V.';
    case 'flip': return 'Flip verpasst! Spring am Strich ab und drück ← und C.';
    case 'sprung': return 'Sprung verpasst! Lass die Leertaste am Strich los.';
    case 'manual': return 'Manual verpasst! Tipp ↑ und dann ↓.';
    case 'boden': return 'Daneben! Roll gerade über den Rand, ohne zu springen.';
    case 'abholen': return 'Brötchen verpasst! Roll mitten hindurch.';
    case undefined: if (s.auftrag.ist.art === 'schiene') return 'Schiene verpasst! Spring am Strich ab und halte V.';
  }
  if (s.licht) return 'Ring verpasst! Folge dem Licht durch jeden Ring.';
  return 'Ring verpasst! Folge der orangen Linie.';
}

/** Woran ein Sturz lag und was dagegen hilft. */
export function sturz(events: readonly SimEvent[]): string {
  if (events.some((e) => e.type === 'platsch')) return 'Ins Wasser gefallen! Bleib auf dem Trockenen.';
  if (events.some((e) => e.type === 'draussen')) return 'Von der Karte gefallen! Folge dem Weg.';
  const b = events.find((e) => e.type === 'bail');
  if (b?.type !== 'bail') return 'Gestürzt!';
  switch (b.reason) {
    case 'balance':
      return events.some((e) => e.type === 'grindEnd')
        ? 'Von der Schiene gekippt! Balanciere mit kurzen Tipps auf ← und →.'
        : 'Umgekippt! Balanciere mit kurzen Tipps auf ↑ und ↓.';
    case 'midTrick':
      return 'Mitten im Trick gelandet! Drück die Tricktaste gleich nach dem Absprung.';
    case 'landing':
      return 'Schief gelandet! Lass ← und → vor der Landung los.';
    case 'tilt':
      return 'Schief gelandet! Lass die Pfeiltasten vor der Landung los.';
    default:
      return 'Gestürzt!';
  }
}
