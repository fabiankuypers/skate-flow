/**
 * src/core/sprache.ts: Sprache des Spiels, Englisch (Standard) oder Deutsch. Die deutschen Texte im Quelltext sind die Schlüssel,
 * beide Fassungen stehen in src/core/woerterbuch.ts. Übersetzt wird nur dort, wo etwas angezeigt wird: t('Neu starten') oder mit Werten
 * t('Runde {nr}!', { nr: 3 }). Fahrkern und Karten liefern weiter deutsche Namen, auch die gehen an der Anzeige durch t().
 */
import { GLEICHE_WOERTER, WOERTERBUCH, type Eintrag } from './woerterbuch';

export type Sprache = 'en' | 'de';
export const SPRACHEN: readonly Sprache[] = ['en', 'de'];
export const STANDARD_SPRACHE: Sprache = 'en';
/** So heißt jede Sprache bei sich selbst, wird also nie übersetzt. */
export const SPRACH_NAMEN: Readonly<Record<Sprache, string>> = { en: 'English', de: 'Deutsch' };

const ZAHLFORMAT: Readonly<Record<Sprache, Intl.NumberFormat>> = { en: new Intl.NumberFormat('en-US'), de: new Intl.NumberFormat('de-DE') };
/** Zahlen in deutschen Texten: 12 oder 150.000. Im Wörterbuch steht dafür #. */
const ZAHL = /\d{1,3}(?:\.\d{3})+|\d+/g;
/** Vor Tricknamen: Drehung und Stand, "360 Switch Raketenstart". */
const VORSATZ = /^((?:\d+ )?(?:(?:Switch|Nollie|Fakie) )*)(.+)$/;

/** Kurze Tastennamen: A, LB, R2. */
const TASTE = /^[A-Z][A-Z\d]?$/;

let jetzt: Sprache = STANDARD_SPRACHE;
const hoerer = new Set<() => void>();
const fertig = new Map<string, string>();
const fehlt = new Set<string>();

export const sprache = (): Sprache => jetzt;
/** Ganze Zahl mit Tausendertrennung der Sprache: 46,600 oder 46.600. */
export const zahl = (n: number): string => ZAHLFORMAT[jetzt].format(n);

export function setSprache(s: Sprache): void {
  if (typeof document !== 'undefined') document.documentElement.lang = s;
  if (s === jetzt) return;
  jetzt = s;
  fertig.clear();
  for (const f of [...hoerer]) f();
}

/** Bei jedem Wechsel aufrufen (für fest gemalte Texte). Gibt das Abmelden zurück. */
export function onSprache(f: () => void): () => void {
  hoerer.add(f);
  return () => void hoerer.delete(f);
}

/** Texte, für die bisher eine englische Fassung gesucht und nicht gefunden wurde. */
export const fehlendeTexte = (): readonly string[] => [...fehlt];

let dazu: Readonly<Record<string, Eintrag>> = {};
/** Texte eines nachgeladenen Teils (src/mehr/woerter.ts). */
export function mehrWoerter(w: Readonly<Record<string, Eintrag>>): void { dazu = w; fertig.clear(); }

function wort(key: string): string | undefined {
  const e = Object.hasOwn(WOERTERBUCH, key) ? WOERTERBUCH[key] : Object.hasOwn(dazu, key) ? dazu[key] : undefined;
  return e && (jetzt === 'en' ? e.en : e.de ?? key);
}

function suche(text: string): string | undefined {
  const genau = wort(text);
  if (genau !== undefined || !/\p{L}/u.test(text)) return genau ?? text;
  const zahlen = (text.match(ZAHL) ?? []).map((z) => zahl(Number(z.replaceAll('.', ''))));
  const muster = zahlen.length > 0 ? wort(text.replace(ZAHL, '#')) : undefined;
  if (muster !== undefined) return muster.replace(/#/g, () => zahlen.shift() ?? '');
  const [, vor = '', rest = ''] = VORSATZ.exec(text) ?? [];
  const name = vor ? wort(rest) : undefined;
  if (name !== undefined) return vor + name;
  // Namen ganz aus englischen Skate- und Tastenwörtern bleiben, wie sie sind.
  return text.split(/[\s+-]+/).every((w) => GLEICHE_WOERTER.has(w) || !/\p{L}/u.test(w) || TASTE.test(w)) ? text : undefined;
}

export function t(text: string, werte?: Readonly<Record<string, string | number>>): string {
  let s = fertig.get(text);
  if (s === undefined) {
    const neu = suche(text);
    if (neu === undefined && jetzt === 'en') {
      fehlt.add(text);
      if (import.meta.env?.DEV) console.warn(`Englisch fehlt in src/core/woerterbuch.ts: ${text}`);
    }
    fertig.set(text, (s = neu ?? text));
  }
  return werte ? s.replace(/\{(\w+)\}/g, (ganz, k: string) => String(werte[k] ?? ganz)) : s;
}
