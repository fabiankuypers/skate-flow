/**
 * src/mehr/heimanzeige.ts: Anzeige für zwei bis vier an einem Bildschirm: je Spieler ein Fenster mit eigener Kombo, Balance und
 * Pfeilen, in der Mitte die gemeinsame Uhr und das Ergebnis. Dazu die Wahl davor, wer mit welchem Gerät mitfährt.
 */
import './anzeige.css';
import './heim.css';
import type { Camera } from 'three';
import { t } from '../core/sprache';
import type { GlyphSet, Vec3 } from '../core/types';
import { el, setClass, setText } from '../ui/dom';
import { glyphBadge } from '../ui/glyphs';
import { createHud, type HudExt } from '../ui/hud';
import { REGELN, spielWahl, taste } from './anzeige';
import type { Spiel } from './krone';
import { FARBEN } from './feuerbild';
import type { Beitritt, Geraet } from './geraete';
import { SPIELER_MAX, type HeimPartie } from './heimpartie';
import { minuten, saeulen, Sicht, wert } from './sicht';

export interface Feld { readonly x: number; readonly y: number; readonly b: number; readonly h: number }
/** Zwei übereinander über die volle Breite, auf Wunsch nebeneinander (nie hochkant). Drei und vier in vier Feldern. y zählt von oben. */
export function teile(n: number, breite: number, hoehe: number, neben = false): Feld[] {
  const quer = neben && breite >= hoehe, sp = n > 2 || quer ? 2 : 1, z = n > 2 || !quer ? 2 : 1, b = Math.floor(breite / sp), h = Math.floor(hoehe / z);
  return Array.from({ length: n }, (_, i) => ({ x: (i % sp) * b, y: Math.floor(i / sp) * h, b, h }));
}
/** So groß ist die Schrift in einem Fenster gegenüber dem ganzen Bild. */
const klein = (n: number, f: Feld): number => (n > 2 || f.b > f.h * 1.5 ? 0.6 : 0.72);
const gegner = (i: number, n: number): number[] => Array.from({ length: n }, (_, k) => k).filter((k) => k !== i);

export class Fenster {
  readonly node: HTMLElement;
  readonly kasten = el('div', 'heim__kasten');
  readonly hud: HudExt;
  readonly sicht: Sicht;
  /** Größe des Kastens in seinen eigenen Einheiten. */
  b = 1;
  h = 1;
  private readonly krone = el('span', 'heim__krone', '♛');
  /** In der Kronenjagd steht hier statt der Punkte die Zeit mit Krone. */
  private readonly zeit = el('div', 'heim__zeit');

  constructor(i: number, n: number, glyphen: GlyphSet) {
    this.sicht = new Sicht(gegner(i, n).map((k) => FARBEN[k]!));
    this.node = el('div', 'heim__fenster', this.kasten);
    this.node.style.setProperty('--farbe', FARBEN[i]!);
    this.kasten.append(this.sicht.wurzel);
    this.hud = createHud(this.kasten);
    this.hud.setGlyphs(glyphen);
    this.hud.beschrifte();
    this.kasten.append(el('div', 'heim__nr', String(i + 1), this.krone), this.zeit);
  }
  setze(f: Feld, s: number): void {
    this.b = f.b / s; this.h = f.h / s;
    Object.assign(this.node.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.b}px`, height: `${f.h}px` });
    Object.assign(this.kasten.style, { width: `${this.b.toFixed(1)}px`, height: `${this.h.toFixed(1)}px`, transform: `scale(${s})` });
  }
  vorn(an: boolean): void { setClass(this.krone, 'is-an', an); }
  zeigeZeit(text: string): void { setText(this.zeit, text); }
  verlust(cam: Camera, n: number, wo: Vec3 | null, farbe: string): void { this.sicht.verlust(n, wo && this.sicht.ort(cam, wo, this.b, this.h), farbe); }
}

export class HeimAnzeige {
  readonly wurzel: HTMLElement;
  readonly fenster: readonly Fenster[];
  private readonly mitte: HTMLElement;
  private readonly uhr = el('div', 'zwei__uhr');
  private readonly knopf: HTMLButtonElement;
  private readonly stand: readonly { readonly zahl: HTMLElement; readonly balken: HTMLElement }[] | null;
  private readonly ergebnis = el('div', 'zwei__ergebnis heim__ergebnis');
  private ergebnisWeg = 0;
  /** Nur zu zweit: Fenster nebeneinander statt übereinander. */
  neben = false;
  private schluessel = '';

  private readonly startTaste: () => HTMLElement;

  constructor(ui: HTMLElement, glyphen: readonly GlyphSet[], tastatur: boolean, druck: () => void) {
    const n = glyphen.length;
    // Ohne Tastatur führt die Pausentaste zum selben Punkt.
    this.startTaste = () => (tastatur ? taste('Enter') : glyphBadge(glyphen[0] ?? 'xbox', 'pause'));
    this.fenster = glyphen.map((g, i) => new Fenster(i, n, g));
    this.knopf = el('button', 'zwei__knopf');
    this.knopf.type = 'button';
    this.knopf.tabIndex = -1;
    this.knopf.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.knopf.addEventListener('click', (e) => { e.stopPropagation(); this.knopf.blur(); druck(); });
    // Zu dritt bleibt ein Feld frei: Dort steht der Punktestand groß.
    this.stand = n === 3 ? glyphen.map(() => ({ zahl: el('span', ''), balken: el('div', 'heim__balken') })) : null;
    this.mitte = el('div', `heim__mitte heim__mitte--${n}`, this.uhr, ...(this.stand ?? []).map(({ zahl, balken }, i) => {
      const z = el('div', 'heim__zeile', el('span', 'heim__nr heim__nr--klein', String(i + 1)), balken, zahl);
      z.style.setProperty('--farbe', FARBEN[i]!);
      return z;
    }), this.knopf);
    this.ergebnis.hidden = true;
    this.wurzel = el('div', `zwei heim heim--${n}`, ...this.fenster.map((f) => f.node), el('div', 'heim__kreuz'), this.mitte, this.ergebnis);
    // Erst mit dem ersten Bild der Fahrt sichtbar: Bis dahin steht noch die alte da.
    this.wurzel.hidden = true;
    ui.prepend(this.wurzel);
  }
  teile(b: number, h: number): readonly Feld[] {
    const n = this.fenster.length, felder = teile(n, b, h, this.neben);
    felder.forEach((f, i) => this.fenster[i]!.setze(f, klein(n, f)));
    setClass(this.wurzel, 'is-hoch', n === 2 && felder[0]!.b === b);
    return felder;
  }
  /** Je Bild. */
  bild(p: HeimPartie): void {
    if (this.wurzel.hidden) this.wurzel.hidden = false;
    if (this.ergebnisWeg && performance.now() > this.ergebnisWeg) this.ohneErgebnis();
    const punkte = this.fenster.map((_, i) => p.punkte(i)), rest = p.restS, jagd = p.umKrone, k = `${punkte.join()}|${p.spiel}|${jagd ? p.krone.wer : ''}|${rest === null ? p.phase : Math.ceil(rest)}|${t('Revanche')}`;
    if (k === this.schluessel) return;
    this.schluessel = k;
    const hoch = Math.max(...punkte), allein = punkte.filter((n) => n === hoch).length === 1;
    setClass(this.wurzel, 'is-jagd', jagd);
    // Die kleine Krone steht sonst beim Besten, in der Jagd bei dem, der die große gerade hat.
    if (jagd) this.fenster.forEach((f, i) => { f.vorn(rest !== null && p.krone.wer === i); f.zeigeZeit(wert(punkte[i]!, 'krone')); });
    else this.fenster.forEach((f, i) => f.vorn(rest !== null && hoch > 0 && allein && punkte[i] === hoch));
    this.stand?.forEach(({ zahl, balken }, i) => { setText(zahl, wert(punkte[i]!, p.umKrone ? 'krone' : 'punkte')); balken.style.transform = `scaleX(${(punkte[i]! / Math.max(1, hoch)).toFixed(3)})`; });
    this.uhr.hidden = rest === null;
    this.knopf.hidden = rest !== null;
    if (rest !== null) { setText(this.uhr, minuten(rest)); setClass(this.uhr, 'is-knapp', rest <= 10); }
    else this.knopf.replaceChildren(t(p.phase === 'ergebnis' ? 'Revanche' : p.spiel === 'krone' ? 'Kronenjagd starten' : 'Turnier starten'), ' ', this.startTaste());
  }
  zeigeErgebnis(punkte: readonly number[], sieger: readonly number[], spiel: Spiel): void {
    const wort = el('div', 'zwei__wort', sieger.length > 1 ? t('Gleichstand') : t('Spieler {n} gewinnt!', { n: sieger[0]! + 1 }));
    if (sieger.length === 1) wort.style.color = FARBEN[sieger[0]!]!;
    this.ergebnis.replaceChildren(wort, saeulen(spiel, punkte.map((n, i) => ({ n, farbe: FARBEN[i]!, krone: sieger.includes(i), name: String(i + 1) }))));
    this.ergebnis.hidden = false;
    this.ergebnisWeg = performance.now() + 12_000;
  }
  ohneErgebnis(): void { this.ergebnis.hidden = true; this.ergebnisWeg = 0; }
  dispose(): void { this.wurzel.remove(); }
}

/** Vor der Fahrt: vier Plätze, jeder Spieler drückt auf seinem Gerät. */
export class Wahltafel {
  private readonly wurzel = el('section', 'heimwahl');
  private schluessel = '';
  private readonly waehle: (s: Spiel) => void;
  constructor(ui: HTMLElement, zu: () => void, waehle: (s: Spiel) => void) {
    this.waehle = waehle;
    this.wurzel.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.heimwahl__zu')) zu(); });
    ui.append(this.wurzel);
  }
  zeige(b: Beitritt<Geraet>, controller: number, laedt: boolean, spiel: Spiel, fremd = false): void {
    const los = b.los;
    const glyph = (g: Geraet): GlyphSet => (g.nr === null ? 'keyboard' : g.eingabe.activeDevice.glyphs);
    const k = `${b.plaetze.map((p) => `${p.geraet.name}${p.geraet.nr}${p.bereit}${glyph(p.geraet)}`).join()}|${controller}|${fremd}|${laedt}|${spiel}|${los}|${t('Bereit')}`;
    if (k === this.schluessel) return;
    this.schluessel = k;
    const tastatur = b.plaetze.some((p) => p.geraet.nr === null), karten = Array.from({ length: SPIELER_MAX }, (_, i) => {
      const p = b.plaetze[i], c = el('div', `heimwahl__karte${p ? ' is-da' : ''}${p?.bereit ? ' is-bereit' : ''}`, el('div', 'heimwahl__zahl', String(i + 1)));
      c.style.setProperty('--farbe', FARBEN[i]!);
      if (!p) {
        c.append(el('div', 'heimwahl__wort', t('Mitfahren')), el('div', 'heimwahl__tasten', ...(tastatur ? [] : [glyphBadge('keyboard', 'ollie')]), ...(controller ? [glyphBadge('xbox', 'ollie'), glyphBadge('playstation', 'ollie')] : [])));
      } else {
        c.append(el('div', 'heimwahl__wort', t(p.geraet.nr === null ? 'Tastatur' : 'Controller')), el('div', 'heimwahl__tasten', ...(p.bereit ? [t('Bereit'), ' ✓'] : [glyphBadge(glyph(p.geraet), 'ollie'), ` ${t('Bereit')}`])),
          el('div', 'heimwahl__feuer', el('span', '', taste('↑'), ' + ', glyphBadge(glyph(p.geraet), 'flip'), ` ${t('Feuer nach vorn')}`), el('span', '', taste('↓'), ' + ', glyphBadge(glyph(p.geraet), 'flip'), ` ${t('Feuer nach hinten')}`)));
      }
      return c;
    });
    const erster = b.plaetze[0]?.geraet;
    const zu = el('button', 'heimwahl__zu', erster && !tastatur ? glyphBadge(glyph(erster), 'grab') : taste('Esc'), t('Zurück'));
    zu.type = 'button';
    zu.tabIndex = -1;
    this.wurzel.replaceChildren(el('h2', 'ueberschrift', t('Wer fährt mit?')), el('div', 'heimwahl__spiel', taste('←'), spielWahl(spiel, this.waehle), taste('→')), el('div', 'heimwahl__karten', ...karten),
      el('p', '', t(laedt ? 'Die Karte lädt.' : los ? 'Gleich geht es los.' : !controller && fremd ? 'Dein Browser kennt die Tasten dieses Controllers nicht. Öffne das Spiel in Chrome oder Edge.' : !controller ? 'Es ist kein Controller zu sehen. Verbinde einen und drück darauf eine Taste.' : b.plaetze.length < 2 ? 'Ihr braucht mindestens zwei Spieler.' : REGELN[spiel])), ...(laedt ? [] : [zu]));
  }
  dispose(): void { this.wurzel.remove(); }
}
