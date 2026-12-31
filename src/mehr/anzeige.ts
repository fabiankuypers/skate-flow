/**
 * src/mehr/anzeige.ts: alles, was zu zweit auf dem Bild steht: Link, Bereitschaft, Punktestand und Ergebnis. Den Pfeil zum
 * Freund und den Schein vor Feuer zeichnet sicht.ts. Geschrieben wird nur als Text (textContent). Vom Freund stammen hier höchstens Zahlen, nie Wörter.
 */
import './anzeige.css';
import { t } from '../core/sprache';
import type { Button, GlyphSet, NavInput } from '../core/types';
import { el, setClass, setText } from '../ui/dom';
import { glyphBadge } from '../ui/glyphs';
import type { Spiel } from './krone';
import type { Ausgang } from './runde';
import { FARBEN } from './feuerbild';
import { minuten, saeulen, Sicht, wert } from './sicht';

export interface TafelStand {
  /** link = noch allein, verbinde = er ist im Raum, bereit = beide da, weg = keine Tafel. */
  readonly was: 'link' | 'verbinde' | 'bereit' | 'weg';
  readonly ich: boolean;
  readonly er: boolean;
  readonly revanche: boolean;
  readonly spiel: Spiel;
}
const WORT: Readonly<Record<Ausgang, string>> = { sieg: 'Gewonnen!', niederlage: 'Verloren', gleich: 'Gleichstand', kampflos: 'Gewonnen! Dein Freund ist weg.', offen: 'Ohne Ergebnis: Die Verbindung war weg.' };
/** Die zwei Spiele zur Wahl, das gewählte hervorgehoben. */
export function spielWahl(an: Spiel, waehle: (s: Spiel) => void): HTMLElement {
  return el('div', 'zwei__spiele', ...(['punkte', 'krone'] as const).map((s) => {
    const b = el('button', `zwei__spiel${s === an ? ' is-an' : ''}`, el('b', '', s === 'krone' ? '♛' : '★'), t(s === 'krone' ? 'Kronenjagd' : 'Punkteturnier'));
    b.type = 'button';
    b.tabIndex = -1;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); waehle(s); });
    return b;
  }));
}
export const REGELN: Readonly<Record<Spiel, string>> = {
  punkte: 'Zwei Minuten, die meisten Punkte gewinnen.',
  krone: 'Zwei Minuten. Wer die Krone am längsten hat, gewinnt.',
};
export const KRONE_SO = 'Fahr den Träger an und du hast sie. Auch ein Feuerball schlägt sie ihm vom Kopf.';
export const taste = (text: string): HTMLElement => el('span', 'glyph glyph--wide', el('span', 'glyph__text', text));

export class Anzeige {
  readonly wurzel: HTMLElement;
  private readonly stand: HTMLElement;
  private readonly ich = el('span', 'zwei__zahl', '0');
  private readonly er = el('span', 'zwei__zahl', '0');
  private readonly seiteIch: HTMLElement;
  private readonly seiteEr: HTMLElement;
  private readonly uhr = el('div', 'zwei__uhr');
  private readonly tafel = el('div', 'zwei__tafel');
  private readonly ergebnis = el('div', 'zwei__ergebnis');
  readonly sicht = new Sicht([FARBEN[1]]);
  private frage: HTMLElement | null = null;
  private frageKnoepfe: { node: HTMLElement; los(): void }[] = [];
  private frageWahl = 0;
  private tafelSchluessel = '';
  private standSchluessel = '';
  private ergebnisWeg = 0;
  private readonly link: string;
  private readonly glyphen: () => GlyphSet;
  private readonly druck: () => void;
  private readonly spielWunsch: (s: Spiel) => void;
  private readonly kroneIch = el('span', 'zwei__traegt', '♛');
  private readonly kroneEr = el('span', 'zwei__traegt', '♛');

  /** druck = Eingabetaste oder Klick auf den Knopf der Tafel. */
  constructor(ui: HTMLElement, o: { link: string; glyphen: () => GlyphSet; druck: () => void; spiel: (s: Spiel) => void }) {
    this.link = o.link;
    this.glyphen = o.glyphen;
    this.druck = o.druck;
    this.spielWunsch = o.spiel;
    this.seiteIch = el('div', 'zwei__seite zwei__seite--ich', el('span', 'zwei__name', t('Du')), this.ich, this.kroneIch);
    this.seiteEr = el('div', 'zwei__seite zwei__seite--er', el('span', 'zwei__name', t('Freund')), this.er, this.kroneEr);
    this.stand = el('div', 'zwei__stand', this.seiteIch, this.uhr, this.seiteEr);
    this.wurzel = el('div', 'zwei', this.sicht.wurzel, this.stand, this.ergebnis, this.tafel);
    this.stand.hidden = this.tafel.hidden = this.ergebnis.hidden = true;
    ui.append(this.wurzel);
  }

  // --- Punktestand -----------------------------------------------------------------------------
  /** restS = Zeit der Runde, null = gerade kein Turnier. krone = wer sie hat, null = niemand. */
  punkte(ich: number, er: number, restS: number | null, spiel: Spiel = 'punkte', krone: 'ich' | 'er' | null = null): void {
    const s = restS === null ? '' : `${ich}|${er}|${Math.ceil(restS)}|${spiel}|${krone}`;
    if (s === this.standSchluessel) return;
    this.standSchluessel = s;
    this.stand.hidden = restS === null;
    if (restS === null) return;
    setText(this.ich, wert(ich, spiel));
    setText(this.er, wert(er, spiel));
    setClass(this.kroneIch, 'is-an', krone === 'ich');
    setClass(this.kroneEr, 'is-an', krone === 'er');
    setClass(this.seiteIch, 'is-vorn', ich > er);
    setClass(this.seiteEr, 'is-vorn', er > ich);
    setText(this.uhr, minuten(restS));
    setClass(this.uhr, 'is-knapp', restS <= 10);
  }

  // --- Tafel unten -----------------------------------------------------------------------------
  tafelStand(s: TafelStand): void {
    const g = this.glyphen(), k = `${s.was}|${s.ich}|${s.er}|${s.revanche}|${s.spiel}|${g}|${t('Bereit')}`;
    if (k === this.tafelSchluessel) return;
    this.tafelSchluessel = k;
    this.tafel.hidden = s.was === 'weg';
    if (s.was === 'weg') return;
    if (s.was === 'link') {
      this.tafel.replaceChildren(
        el('div', 'zwei__titel', t('Schick deinem Freund diesen Link')), el('span', 'zwei__link', this.link), this.knopf('Link kopieren'),
        el('div', ''), el('span', 'zwei__warten', t('Warte auf deinen Freund')),
        el('p', 'zwei__klein', t('Ihr verbindet euch direkt. Dabei kann jeder die IP-Adresse des anderen sehen.')));
      return;
    }
    if (s.was === 'verbinde') { this.tafel.replaceChildren(el('div', 'zwei__titel', t('Verbinde'))); return; }
    const feuer = (dir: string, name: string): HTMLElement => el('span', '', taste(dir), ' + ', glyphBadge(g, 'flip' as Button), ` ${t(name)}`);
    const knopf = this.knopf(s.ich ? 'Doch nicht bereit' : s.revanche ? 'Revanche' : 'Bereit');
    setClass(knopf, 'is-aus', s.ich);
    const lampe = (an: boolean, wer: string, farbe: string): HTMLElement => { const n = el('span', `zwei__lampe${an ? ' is-an' : ''}`, t(wer)); n.style.setProperty('--farbe', `var(--${farbe})`); return n; };
    this.tafel.replaceChildren(
      el('div', 'zwei__wahl', spielWahl(s.spiel, this.spielWunsch), ...(g === 'keyboard' ? [taste('Tab')] : [])),
      el('div', 'zwei__regel', t(REGELN[s.spiel])), ...(s.spiel === 'krone' ? [el('div', '', t(KRONE_SO))] : []), el('div', 'zwei__lampen', lampe(s.ich, 'Du', 'ich'), knopf, lampe(s.er, 'Freund', 'er')),
      el('div', 'zwei__feuer', feuer('↑', 'Feuer nach vorn'), feuer('↓', 'Feuer nach hinten'), el('span', '', '1 × 🔥  2 × 🔥🔥  3 × 🔥🔥🔥')));
  }
  private knopf(text: string): HTMLButtonElement {
    // Der Controller drückt hier über die Pause, dort stehen dieselben Einträge.
    const pad = this.glyphen() !== 'keyboard', b = el('button', 'zwei__knopf', t(text), pad ? glyphBadge(this.glyphen(), 'pause') : taste('Enter'));
    b.type = 'button';
    b.tabIndex = -1;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); this.druck(); });
    return b;
  }

  // --- Ergebnis --------------------------------------------------------------------------------
  zeigeErgebnis(wie: Ausgang, ich: number, er: number, spiel: Spiel): void {
    const wort = el('div', 'zwei__wort', t(WORT[wie]));
    setClass(wort, 'is-lang', wie === 'kampflos' || wie === 'offen');
    this.ergebnis.replaceChildren(wort, saeulen(spiel, [{ n: ich, farbe: FARBEN[0], krone: wie === 'sieg' || wie === 'kampflos', name: t('Du') }, { n: er, farbe: FARBEN[1], krone: wie === 'niederlage', name: t('Freund') }]));
    this.ergebnis.hidden = false;
    this.ergebnisWeg = performance.now() + 12_000;
  }
  ohneErgebnis(): void { this.ergebnis.hidden = true; this.ergebnisWeg = 0; }

  /** Je Bild. */
  bild(): void { if (this.ergebnisWeg && performance.now() > this.ergebnisWeg) this.ohneErgebnis(); }

  // --- Frage vor dem Beitritt und Meldungen -------------------------------------------------------
  frageOffen(): boolean { return this.frage !== null; }
  fragen(titel: string, saetze: readonly string[], knoepfe: readonly { text: string; los(): void }[]): void {
    this.schliesseFrage();
    this.frageKnoepfe = knoepfe.map(({ text, los }) => {
      const node = el('button', 'eintrag', el('span', 'eintrag__text', t(text)));
      node.type = 'button';
      node.addEventListener('click', () => { this.schliesseFrage(); los(); });
      return { node, los };
    });
    this.frage = el('section', 'zwei__frage', titel ? el('h2', 'ueberschrift', t(titel)) : null, ...saetze.map((s) => el('p', '', t(s))), el('nav', 'liste', ...this.frageKnoepfe.map((k) => k.node)));
    this.wurzel.append(this.frage);
    this.waehle(0);
  }
  private waehle(i: number): void { const n = this.frageKnoepfe.length; this.frageWahl = (i + n) % n; this.frageKnoepfe.forEach((k, j) => setClass(k.node, 'is-focused', j === this.frageWahl)); }
  private schliesseFrage(): void { this.frage?.remove(); this.frage = null; }
  nav(n: NavInput): boolean {
    if (!this.frage) return false;
    if (n.down || n.right) this.waehle(this.frageWahl + 1);
    else if (n.up || n.left) this.waehle(this.frageWahl - 1);
    else if (n.confirm || n.back) { const k = n.back ? this.frageKnoepfe.at(-1) : this.frageKnoepfe[this.frageWahl]; this.schliesseFrage(); k?.los(); }
    return true;
  }
  dispose(): void { this.wurzel.remove(); }
}
