/** src/ui/turnier.ts: die beiden Seiten des Turniers: Auswahl für eine Nacht und die besprühte Wand zwischen den Läufen. */
import { t } from '../core/sprache';
import type { MapId } from '../core/types';
import { mapInfo, MAPS } from '../data/maps';
import { naechster, type NachtWahl, type TurnierStand } from '../app/turnierFluss';
import { rundeFertig } from '../turnier/baum';
import { fahrer, REGEL_NAMEN, REGEL_TEXT, RUNDEN_NAMEN, SPIELER } from '../turnier/fahrer';
import { REGELN, STUFEN, type RegelArt, type Stufe } from '../turnier/typen';
import { WASSER } from '../turnier/werte';
import { ladeBilder, maleWand } from '../turnier/wand';
import { el, setText } from './dom';
import { formatScore } from './format';
import { button, kopf, list, page, row, type Screen, type ScreenContext } from './screens';
import type { FocusItem } from './types';
import { adresse } from '../render/holen';

const STUFEN_NAMEN: Readonly<Record<Stufe, string>> = { leicht: 'Leicht', normal: 'Normal', schwer: 'Schwer' };
const kann = (karte: MapId, r: RegelArt): boolean => r !== 'wasser' || WASSER[karte] !== undefined;

export function turnierWahl(ctx: ScreenContext): Screen {
  let w: NachtWahl = { karte: 'arroyo', regel: 'wasser', zahl: 16, stufe: 'normal' };
  return page(ctx, 'turnier', (box) => {
    const text = el('p', 'absatz'), zeige = (): void => setText(text, t(REGEL_TEXT[w.regel]));
    const dreh = <A>(l: readonly A[], jetzt: A, d: number): A => l[(l.indexOf(jetzt) + d + l.length) % l.length]!;
    const setze = (n: Partial<NachtWahl>): void => { w = { ...w, ...n }; ctx.sound('move'); zeige(); };
    const karten = MAPS.filter((m) => m.ready).map((m) => m.id);
    const regel = row('Hausregel', () => t(REGEL_NAMEN[w.regel]), (d) => setze({ regel: dreh(REGELN.filter((r) => kann(w.karte, r)), w.regel, d) }));
    const items: FocusItem[] = [
      button('Los geht’s', () => ctx.actions.turnier.beginne(w)),
      row('Karte', () => t(mapInfo(w.karte).name), (d) => {
        const karte = dreh(karten, w.karte, d);
        setze({ karte, regel: kann(karte, w.regel) ? w.regel : 'licht' });
        setText(regel.el.querySelector('.wahl__wert') as HTMLElement, t(REGEL_NAMEN[w.regel]));
      }),
      regel,
      row('Teilnehmer', () => String(w.zahl), () => setze({ zahl: w.zahl === 16 ? 8 : 16 })),
      row('Schwierigkeit', () => t(STUFEN_NAMEN[w.stufe]), (d) => setze({ stufe: dreh(STUFEN, w.stufe, d) })),
    ];
    zeige();
    box.append(kopf('One Night'), el('p', 'absatz', t('Eine Nacht, ein Turnier. Erst der Vorlauf, dann eins gegen eins bis ins Finale. Wer verliert, ist raus.')), list(items), text);
    return { items, back: ctx.back, hints: [['adjust', 'Ändern'], ['confirm', 'Weiter'], ['back', 'Zurück']] };
  });
}

/** Was über den Knöpfen steht: das letzte Ergebnis und was als Nächstes kommt. */
function meldung(s: TurnierStand): string[] {
  const { t: T, lauf } = s, aus: string[] = [], next = naechster(s);
  if (T.sieger === SPIELER) return [t('Du hast die Nacht gewonnen!'), t('Wie es mit Sub weitergeht, siehst du im Hauptmenü unter „Geschichte“.')];
  if (T.sieger) return [t('{name} gewinnt die Nacht.', { name: fahrer(T.sieger).name })];
  if (lauf) {
    if (lauf.plan.gegner) aus.push(t('Du: {a}, {name}: {b}.', { a: formatScore(lauf.punkte), b: formatScore(lauf.gegner), name: fahrer(lauf.plan.gegner.id).name }));
    else if (T.nr === 0) aus.push(t('Dein Lauf: {n} Punkte.', { n: formatScore(lauf.punkte) }));
  }
  if (T.raus) aus.push(t('Du bist raus. Die anderen fahren weiter.'));
  else if (next?.gegner) {
    const name = fahrer(next.gegner.id).name, r = t(RUNDEN_NAMEN[next.runde.id]);
    aus.push(next.runde.siege > 1 ? t('{runde} gegen {name}, Runde {n}. Es steht {a} zu {b}.', { runde: r, name, n: next.durchgang + 1, a: next.siege[0], b: next.siege[1] }) : t('{runde} gegen {name}. Wer mehr Punkte holt, kommt weiter.', { runde: r, name }));
  } else if (next && next.runde.laeufe===1) aus.push(t('Du hast einen Lauf.'));
  else if (next) aus.push(t('Lauf {a} von {b}. Der bessere zählt, die besten {n} kommen weiter.', { a: next.durchgang + 1, b: next.runde.laeufe, n: next.runde.weiter }));
  return aus;
}

export function wand(ctx: ScreenContext): Screen {
  const leinwand = el('canvas', 'wand__farbe');
  return page(ctx, 'wand', (box) => {
    const s = ctx.state().turnier;
    if (!s) { const items = [button('Zum Hauptmenü', () => ctx.actions.quitToMenu())]; box.append(list(items)); return { items, hints: [] }; }
    box.style.setProperty('--wand', `url("${adresse(new URL('turnier/wand.webp', document.baseURI).href)}")`);
    void ladeBilder().then((b) => { if (ctx.state().turnier === s) maleWand(leinwand, s.t, ctx.state().save.story.status, b); });
    const A = ctx.actions.turnier, items: FocusItem[] = [];
    if (s.t.sieger) items.push(button('Neues Turnier', () => A.neu()));
    else if (s.t.raus) items.push(button('Nächste Runde ansehen', () => A.weiter()), button('Zum Ergebnis springen', () => A.ende()));
    else if (naechster(s)) items.push(button('Lauf starten', () => A.lauf()));
    else if (rundeFertig(s.t)) items.push(button('Weiter', () => A.weiter()));
    items.push(button('Zum Hauptmenü', () => ctx.actions.quitToMenu()));
    box.append(leinwand, el('div', 'wand__unten', ...meldung(s).map((z) => el('p', 'wand__satz', z)), list(items)));
    return { items, columns: items.length, hints: [['move', 'Auswählen'], ['confirm', 'Weiter']] };
  });
}
