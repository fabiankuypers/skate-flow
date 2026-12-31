/**
 * src/ui/gespraech.ts: das kurze Gespräch vor einer Station (Texte in story/gespraeche.ts). Zwei Porträts, eine Sprechblase, dazu die
 * Stimme. Der nächste Satz kommt von allein, die Leertaste springt vor. Wer es zeigt, ruft je Bild update auf und hält die Welt so lange an.
 */
import LIPPEN from '../film/lippen.json';
import { sprache, t } from '../core/sprache';
import { TUNING } from '../core/tuning';
import type { Sprechprobe } from '../audio/filmTon';
import { GESPRAECHE, KAPITEL, kapitelVon, type Redner, type Satz } from '../story/gespraeche';
import { el, setClass, setText } from './dom';

export type Sprich = (id: string, funk: boolean) => Promise<Sprechprobe | null> | undefined;

const BILD: Readonly<Record<Redner, readonly [name: string, bild: string, farbe: string]>> = {
  SUB: ['Sub', 'sub', '#38b57c'], RUDI: ['Rudi', 'rudi', '#ee5a44'], MIKA: ['Mika', 'mika', '#b9df3f'], KAISER: ['Kaiser', 'kaiser', '#17c6bd'],
  VAL: ['Val', 'val', '#ff4f9b'], BREAKER: ['Breaker', 'breaker', '#ff7a22'], CASS: ['Cass', 'cass', '#f2f1ea'], PITT: ['Pitt', 'pitt', '#ffd92e'],
  WANDA: ['Wanda', 'wanda', '#f0404a'], MAESTRO: ['Maestro', 'maestro', '#d8506f'], LIO: ['Lio', 'ferro', '#ffce12'], NINO: ['Nino', 'ferro', '#ffce12'],
};
const dauer = (s: Satz): number => (LIPPEN as Readonly<Record<string, { readonly dauer: number } | undefined>>)[s.id]?.dauer ?? 0;
const bildPfad = (name: string): string => `${import.meta.env.BASE_URL}turnier/${name}.webp`;

/** Schon gehört, seit die Seite geladen ist: Ein neuer Versuch fängt nicht wieder mit dem Gespräch an. */
const gehoert = new Set<string>();

export class Gespraech {
  private readonly saetze: readonly Satz[];
  private readonly sprich: Sprich;
  private readonly fertig: () => void;
  private readonly box: HTMLElement;
  private readonly links = el('img', 'gespraech__bild');
  private readonly rechts = el('img', 'gespraech__bild gespraech__bild--sub');
  private readonly name = el('strong', 'gespraech__name');
  private readonly text = el('p', 'gespraech__text');
  private readonly punkte = el('span', 'gespraech__punkte');
  private nr = -1;
  private rest = 0;
  private stimme: Sprechprobe | null = null;
  private zu = false;

  /** null, wenn es zu dieser Station nichts zu sagen gibt oder das Gespräch schon lief. */
  static zu(station: string | undefined, sprich: Sprich, fertig: () => void, immer = false): Gespraech | null {
    if (!station || (!immer && gehoert.has(station)) || !GESPRAECHE[station]) return null;
    gehoert.add(station);
    return new Gespraech(station, sprich, fertig);
  }

  /** Ein Film hat das Gespräch dieser Station schon erzählt. */
  /** Aus der Missionsauswahl läuft jedes Gespräch wieder. */
  static vonNeuem(): void { gehoert.clear(); }
  static erzaehlt(station: string): void { gehoert.add(station); }

  private constructor(station: string, sprich: Sprich, fertig: () => void) {
    this.saetze = GESPRAECHE[station]!;
    this.sprich = sprich;
    this.fertig = fertig;
    const n = kapitelVon(station);
    this.box = el('div', 'gespraech',
      el('div', 'gespraech__kapitel', t('Kapitel {n}: {ziel}', { n, ziel: t(KAPITEL[n - 1]!.ziel) })),
      this.links, this.rechts,
      el('div', 'gespraech__blase', this.name, this.text, el('div', 'gespraech__fuss', this.punkte, el('small', '', t('Weiter mit der Leertaste')))));
    const andere = this.saetze.find((s) => s.sprecher !== 'SUB');
    this.links.hidden = !andere;
    if (andere) this.links.src = bildPfad(BILD[andere.sprecher][1]);
    this.rechts.hidden = !this.saetze.some((s) => s.sprecher === 'SUB');
    this.rechts.src = bildPfad(BILD.SUB[1]);
    this.box.addEventListener('click', () => this.weiter());
    (document.querySelector('.ui') ?? document.body).append(this.box);
    document.body.classList.add('im-gespraech');
    this.weiter();
  }

  update(dt: number): void {
    if (!this.zu && (this.rest -= dt) <= 0) this.weiter();
  }

  weiter(): void {
    if (this.zu) return;
    this.stimme?.stopp();
    this.stimme = null;
    const s = this.saetze[++this.nr];
    if (!s) {
      this.schliesse();
      this.fertig();
      return;
    }
    const [name, bild, farbe] = BILD[s.sprecher], sub = s.sprecher === 'SUB', text = sprache() === 'de' ? s.de : s.text;
    if (!sub) this.links.src = bildPfad(bild);
    setClass(this.links, 'is-dran', !sub);
    setClass(this.rechts, 'is-dran', sub);
    setClass(this.box, 'is-sub', sub);
    this.box.style.setProperty('--wer', farbe);
    setText(this.name, name);
    setText(this.text, text);
    setText(this.punkte, this.saetze.map((_, i) => (i <= this.nr ? '●' : '○')).join(' '));
    this.rest = Math.max(dauer(s) + TUNING.GESPRAECH_PAUSE_S, TUNING.GESPRAECH_LESE_S + text.length * TUNING.GESPRAECH_ZEICHEN_S);
    const nr = this.nr;
    void this.sprich(s.id, false)?.then((p) => {
      if (this.zu || nr !== this.nr) p?.stopp();
      else this.stimme = p;
    });
  }

  schliesse(): void {
    if (this.zu) return;
    this.zu = true;
    this.stimme?.stopp();
    this.box.remove();
    document.body.classList.remove('im-gespraech');
  }
}
