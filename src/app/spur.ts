/**
 * src/app/spur.ts: zeichnet einen Lauf auf, damit sich später nachsehen und Tick für Tick nachspielen lässt, was wo passiert ist
 * (dev/spur-lesen.ts). Der Fahrkern ist deterministisch: Startzahl, Karte und Eingaben genügen. Dazu kommen der Weg in groben Punkten,
 * die Ereignisse und die Bildrate. Keine persönlichen Daten: nur eine Zufallsnummer je Browser. Gesendet wird häppchenweise an
 * public/spur.php, und nur von der echten Seite aus.
 */
import type { SimEvent } from '../core/events';
import { BUTTONS, type Button, type DirOrNeutral, type SimSnapshot } from '../core/types';
import type { RawTickInput } from '../input/types';
import type { LaufPlan } from '../turnier/typen';

export interface SpurKopf {
  readonly v: 1;
  readonly lauf: string;
  readonly geraet: string;
  /** Baustand: Nachspielen klappt nur mit demselben. */
  readonly stand: string;
  readonly start: string;
  readonly karte: string;
  readonly art: string;
  readonly crazy: boolean;
  readonly krone: boolean;
  /** Trophäen dieser Karte vor dem Lauf, fehlt in alten Aufzeichnungen. */
  readonly trophaeen?: number;
  readonly seed: number;
  /** Turnierlauf: Nachspielen braucht dafür auch die Hausregel, das kann spurNach.ts noch nicht. */
  readonly turnier?: { readonly plan: LaufPlan; readonly status: number };
}
/** Tick, gehaltene Tasten als Bitmaske, Steuerkreuz, Stick x und y, gedrückte und losgelassene Tasten als Nummern. */
export type SpurEingabe = readonly [tick: number, held: number, dpad: DirOrNeutral, x: number, y: number, pressed: readonly number[], released: readonly number[]];
export type Ruck = readonly [tick: number, ms: number, rechnen: number, x: number, y: number, z: number, shader: number, bilder: number, formen: number];
/** Was die Grafik gerade hält (WebGLRenderer.info): Wächst es in einem langen Bild, kam dort etwas zum ersten Mal vor. */
export interface GrafikStand {
  readonly programs: { readonly length: number } | null;
  readonly memory: { readonly textures: number; readonly geometries: number };
}
/** Von der Bildschleife (boot.ts) gesetzt: ungekürzter Abstand zum Bild davor und wie lange dieses Bild davor gerechnet hat. */
export const BILDUHR = { echtMs: 0, rechenMs: 0 };

export interface SpurStueck {
  readonly lauf: string;
  readonly nr: number;
  readonly kopf?: SpurKopf;
  /** Bis zu diesem Tick ist alles enthalten. */
  readonly bis: number;
  readonly eingaben: readonly SpurEingabe[];
  /** Weg, zweimal je Sekunde: Tick, x, y, z in cm, Zustand. */
  readonly weg: readonly (readonly [number, number, number, number, string])[];
  readonly ereignisse: readonly (readonly [number, string, unknown?])[];
  /** Bilder je Sekunde: Mittel und langsamstes Bild in ms (vor dem 31.12.2026 bei 100 abgeschnitten), dazu zuletzt Schärfe (Bildpunkte je CSS-Punkt) und Bildhöhe in echten Punkten; fehlt in alten Aufzeichnungen. */
  readonly bild: readonly [fps: number, schlimmstesMs: number, schaerfe?: number, hoehe?: number];
  /** Je Sekunde: gezeigte Bilder, mittlere eigene Rechenzeit je Bild in Zehntel-ms, und falls Zwischenbilder liefen, in wie viel % der Sekunde (render/takter.ts). */
  readonly takt?: readonly (readonly [bilder: number, rechnen: number, zwischen?: number])[];
  /** Jedes Bild ab RUCK_MS: Tick, Dauer, eigenes Rechnen davon (ms), Ort in cm, seit dem Bild davor neue Shader, Bilder und Formen. Der Rest der Dauer ist Warten auf Grafikchip, Browser oder andere Programme. */
  readonly ruck?: readonly Ruck[];
  readonly punkte: number;
}

/** Ab hier fällt ein einzelnes Bild auf; länger als LUECKE_MS war es ein verdeckter Tab. Mehr als RUCK_MAX je Häppchen sagen nichts Neues. */
const RUCK_MS = 25, LUECKE_MS = 3000, RUCK_MAX = 120;
const WEG_TICKS = 60, STUECK_TICKS = 120 * 30;
/** Was für das Verbessern der Karten zählt, mit dem Wert, der dazugehört. */
const WAS: { readonly [K in SimEvent['type']]?: (e: Extract<SimEvent, { type: K }>) => unknown } = {
  bail: (e) => e.reason, comboBanked: (e) => [e.final, e.elementCount], comboLost: (e) => [e.base, e.elementCount, e.reason], gap: (e) => e.gapId, grindStart: (e) => [e.railId, e.grindType], grindEnd: () => null,
  letter: (e) => e.letter, skateComplete: () => null, schleuder: (e) => e.id, schub: (e) => e.richtung, flugring: (e) => e.nr, draussen: () => null, platsch: () => null, kiste: (e) => e.effekt, wahnStart: (e) => e.nr, koenig: (e) => e.stand, aufgabe: (e) => [e.nr, e.stand], station: (e) => e.index,
  runde: (e) => [e.nr, e.amStueck], goalCompleted: (e) => e.goalId, specialUsed: (e) => e.specialId, runEnd: (e) => [e.score, e.bestCombo], pause: (e) => [e.paused, e.reason],
};

/** Der Stick wird schon für das Spiel auf Tausendstel gerundet, damit die Aufzeichnung genau dasselbe ergibt. */
export function gerundet(raw: RawTickInput): RawTickInput {
  const { x, y } = raw.stick;
  if (x === 0 && y === 0) return raw;
  return { ...raw, stick: { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 } };
}

export class Spur {
  private readonly kopf: SpurKopf;
  private readonly sende: (s: SpurStueck, schluss: boolean) => void;
  private nr = 0;
  private maske = -1;
  private dpad: DirOrNeutral | null = null;
  private x = 0;
  private y = 0;
  private eingaben: SpurEingabe[] = [];
  private weg: [number, number, number, number, string][] = [];
  private ereignisse: [number, string, unknown?][] = [];
  private bilder = 0;
  private sekunden = 0;
  private schlimm = 0;
  private schaerfe = 0;
  private hoehe = 0;
  private takt: [number, number, number?][] = [];
  private ruck: Ruck[] = [];
  private sek: [bilder: number, ms: number, rechnen: number, zwischen: number] = [0, 0, 0, 0];
  private grafik: [number, number, number] | null = null;
  private ort: [number, number, number] = [0, 0, 0];
  private bis = -1;
  private ab = 0;
  private punkte = 0;

  constructor(kopf: SpurKopf, sende: (s: SpurStueck, schluss: boolean) => void) {
    this.kopf = kopf;
    this.sende = sende;
  }

  /** Vor dem Schritt: was in diesem Tick anliegt. */
  eingabe(tick: number, raw: RawTickInput): void {
    const maske = BUTTONS.reduce((m, b, i) => (raw.held[b] ? m | (1 << i) : m), 0), zahl = (l: readonly Button[] | undefined): number[] => (l ?? []).map((b) => BUTTONS.indexOf(b));
    const { x, y } = raw.stick;
    if (maske !== this.maske || raw.dpad !== this.dpad || x !== this.x || y !== this.y || raw.pressed?.length || raw.released?.length) {
      this.eingaben.push([tick, maske, raw.dpad, x, y, zahl(raw.pressed), zahl(raw.released)]);
      [this.maske, this.dpad, this.x, this.y] = [maske, raw.dpad, x, y];
    }
  }

  /** Nach dem Schritt. */
  danach(tick: number, s: SimSnapshot): void {
    this.bis = tick;
    this.punkte = s.run.score;
    const o = s.skater.pos;
    this.ort = [Math.round(o.x * 100), Math.round(o.y * 100), Math.round(o.z * 100)];
    if (tick % WEG_TICKS === 0) {
      this.weg.push([tick, ...this.ort, s.onFoot ? 'Fuss' : s.skater.state]);
    }
    if (tick - this.ab >= STUECK_TICKS) this.raus();
  }

  ereignis(e: SimEvent): void {
    const f = WAS[e.type] as ((q: SimEvent) => unknown) | undefined;
    if (!f) return;
    const wert = f(e);
    this.ereignisse.push(wert === null ? [e.tick, e.type] : [e.tick, e.type, wert]);
  }

  /** Je Bild des laufenden Spiels, nicht in Pausen. ms: wirklicher Abstand zum Bild davor, rechnen: eigene Rechenzeit darin. */
  bild(ms: number, rechnen: number, schaerfe = 0, hoehe = 0, grafik: GrafikStand | null = null, zwischen = false): void {
    this.schaerfe = schaerfe;
    this.hoehe = hoehe;
    const g: [number, number, number] = [grafik?.programs?.length ?? 0, grafik?.memory.textures ?? 0, grafik?.memory.geometries ?? 0], vor = this.grafik ?? g;
    this.grafik = g;
    if (ms <= 0 || ms > LUECKE_MS) return;
    this.bilder++;
    this.sekunden += ms / 1000;
    this.schlimm = Math.max(this.schlimm, ms);
    if (ms >= RUCK_MS && this.ruck.length < RUCK_MAX) this.ruck.push([Math.max(0, this.bis), Math.round(ms), Math.round(rechnen), ...this.ort, g[0] - vor[0], g[1] - vor[1], g[2] - vor[2]]);
    const k = this.sek;
    k[0]++;
    k[1] += ms;
    k[2] += rechnen;
    if (zwischen) k[3]++;
    if (k[1] >= 1000) this.sekundeZu();
  }

  private sekundeZu(): void {
    const [n, ms, r, z] = this.sek;
    if (n > 0) {
      const fps = Math.round((n * 1000) / ms), cpu = Math.round((r * 10) / n);
      this.takt.push(z > 0 ? [fps, cpu, Math.round((z * 100) / n)] : [fps, cpu]);
    }
    this.sek = [0, 0, 0, 0];
  }

  /** Was noch nicht unterwegs ist, abschicken. schluss: Die Seite geht vielleicht gerade zu. */
  raus(schluss = false): void {
    if (this.bis < this.ab || (this.eingaben.length === 0 && this.weg.length === 0)) return;
    this.sekundeZu();
    const s: SpurStueck = {
      lauf: this.kopf.lauf, nr: this.nr, ...(this.nr === 0 ? { kopf: this.kopf } : {}), bis: this.bis, eingaben: this.eingaben, weg: this.weg, ereignisse: this.ereignisse,
      bild: [this.sekunden > 0 ? Math.round(this.bilder / this.sekunden) : 0, Math.round(this.schlimm), this.schaerfe, this.hoehe], takt: this.takt, ruck: this.ruck, punkte: this.punkte,
    };
    this.nr++;
    this.ab = this.bis + 1;
    [this.eingaben, this.weg, this.ereignisse, this.takt, this.ruck] = [[], [], [], [], []];
    this.bilder = this.sekunden = this.schlimm = 0;
    this.sende(s, schluss);
  }
}

declare const __STAND__: string | undefined;
const ORT = 'skate.fabiankuypers.com', GERAET = 'skateFlow.geraet';
const zufall = (n: number): string => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

/**
 * Seit die Seite öffentlich zu finden ist, zeichnen nur Geräte auf, die schon eine Nummer haben. Fremde Besucher bekommen keine.
 * Ein eigenes neues Gerät meldet sich einmal mit skate.fabiankuypers.com/?aufnahme an.
 */
function geraet(): string | null {
  try {
    const da = window.localStorage.getItem(GERAET);
    if (da) return da;
    if (!new URLSearchParams(window.location.search).has('aufnahme')) return null;
    const neu = zufall(8);
    window.localStorage.setItem(GERAET, neu);
    return neu;
  } catch {
    return null;
  }
}

/** Aufzeichnung für einen neuen Lauf, oder null außerhalb der echten Seite. */
export function neueSpur(lauf: Pick<SpurKopf, 'karte' | 'art' | 'crazy' | 'krone' | 'trophaeen' | 'seed' | 'turnier'>): Spur | null {
  if (window.location.hostname !== ORT) return null;
  const nummer = geraet();
  if (nummer === null) return null;
  const start = new Date().toISOString(), id = `${start.slice(0, 19).replace(/\D/g, '')}-${zufall(6)}`;
  let zu = false;
  const sende = (s: SpurStueck, schluss: boolean): void => {
    if (zu) return;
    const url = `spur.php?lauf=${id}`, text = JSON.stringify(s);
    if (schluss && navigator.sendBeacon(url, text)) return;
    // Klappt es einmal nicht, bleibt der Lauf ohne weitere Aufzeichnung. Das Spiel merkt davon nichts.
    fetch(url, { method: 'POST', body: text }).then((r) => { zu = !r.ok; }, () => { zu = true; });
  };
  return new Spur({ v: 1, lauf: id, geraet: nummer, stand: typeof __STAND__ === 'string' ? __STAND__ : 'dev', start, ...lauf }, sende);
}
