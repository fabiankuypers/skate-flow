/** src/ui/film.ts: Rahmen der Filmszenen: Balken oben und unten, wer spricht, Untertitel, Tastenhinweis und Schwarzblende. */
import type { FilmAnzeige } from '../film/regie';
import type { Sprecher } from '../story/drehbuch';
import { untertitel } from '../story/zeilen';
import { el, setClass, setStyle, setText } from './dom';

/** Namen stehen nur bei Leuten, die man kennt; die Frau an der Anmeldung bleibt namenlos. */
const NAMEN: Readonly<Record<Sprecher, string>> = { SUB: 'SUB', RUDI: 'RUDI', MIKA: 'MIKA', KAISER: 'KAISER', BREAKER: 'BREAKER', VAL: 'VAL', CASS: 'CASS', PITT: 'PITT', WANDA: 'WANDA', LIO: 'LIO', NINO: 'NINO', MAESTRO: 'MAESTRO', ANMELDUNG: '' };

export function createFilmRahmen(layer: HTMLElement): FilmAnzeige & { bild(element: HTMLElement | null): void; hinweis(leiste: HTMLElement): void } {
  const wer = el('strong', 'kino__wer'), text = el('span', 'kino__text'), satz = el('p', 'kino__satz', wer, text), hinweis = el('div', 'kino__hinweis'), schwarz = el('div', 'kino__schwarz');
  const bild=el('div','kino__bild');
  layer.append(el('div', 'kino',bild, el('div', 'kino__balken'), el('div', 'kino__balken kino__balken--unten'), schwarz, satz, hinweis));
  return {
    bild(element) { bild.replaceChildren(...(element ? [element] : [])); },
    zeile(z) {
      setClass(satz, 'is-on', z !== null);
      if (!z) return;
      setText(wer, NAMEN[z.sprecher]);
      setText(text, untertitel(z));
    },
    blende(s) { setStyle(schwarz, 'opacity', s.toFixed(3)); },
    hinweis(leiste) { hinweis.replaceChildren(leiste); },
  };
}
