/**
 * src/audio/puls.ts: der Taktgeber für das Bild. Zwei AnalyserNodes am Musikweg liefern Bass- und Höhenenergie, daraus entstehen
 * Anschläge über einer mitlaufenden Schwelle. Das Tempo kommt aus der Selbstähnlichkeit der letzten Sekunden, die Phase aus einem
 * Kamm über die letzten Schläge. Beides zieht die laufende Uhr nur sanft nach: Der Takt springt nie und läuft in ruhigen Stellen
 * weiter. Ohne Musik gelten 110 Schläge je Minute.
 */

import { TUNING } from '../core/tuning';
import { filter, finite } from './synth';

export interface Puls {
  /** Fortlaufende Schläge, der Nachkommateil ist die Phase. */
  readonly takt: number;
  /** Springt zum Schlag weich auf 1 und fällt bis zum nächsten auf 0. */
  readonly schlag: number;
}

/** Raster der Anschläge (Hz). */
const RASTER = 60;
/** Gesuchte Tempi: so viele, jedes um diesen Faktor schneller als das vorige. */
const VON = 74;
const FEIN = 1.006;
const TEMPI = 125;
/** Bevorzugte Mitte und Breite in Oktaven. */
const BPM_MITTE = 100;
const BPM_BREITE = 0.55;
/** Vielfache des Schlags, die Tempo und Phase tragen, und ihr Gewicht. */
const VIELFACH = [1, 2, 4] as const;
/** Gedächtnis in Sekunden. */
const MERKE_S = 9;
const STUFEN = 64;
/** So weit (in Stufen) wird ohne Weiteres nachgezogen; für eine andere Zählzeit gelten Vorsprung und Dauer (in Zehntelsekunden). */
const NAH = 8;
const TREUE = 0.15;
const TREUE_N = 40;
const JUNG_S = 20;
/** Ein ganz anderes Tempo mitten im Stück: so viel besser, so viele Viertelsekunden lang. Neue Titel fangen ohnehin frisch an. */
const WECHSEL = 1.3;
const WECHSEL_N = 24;
/** Nachziehen der Phase in Sekunden und höchste Abweichung vom Grundtempo dabei. */
const ZIEH_S = 0.8;
const ZIEH_MAX = 0.3;
/** Leiser als das ist keine Musik. */
const STUMM = 1e-6;
const STUMM_S = 2;
/** Anstieg des Schlags: dieser Teil des Takts vor dem Schlag. */
const ANSTIEG = 0.06;

/** Wucht aus der Phase: Spitze genau auf dem Schlag. */
export function schlagVon(phase: number): number {
  const f = phase - Math.floor(phase);
  if (f > 1 - ANSTIEG) {
    const a = (f - 1 + ANSTIEG) / ANSTIEG;
    return a * a * (3 - 2 * a);
  }
  return Math.pow(1 - f / (1 - ANSTIEG), 1.6);
}

export class Taktgeber implements Puls {
  takt = 0;
  schlag = 1;
  /** Sekunden je Schlag. */
  dauer = 60 / 110;
  /** Unverzögerte Uhr des Tonwegs: danach planen die Trommeln. */
  innen = 0;
  private uhr = -1;
  private bassMittel = 0;
  private hellMittel = 0;
  private bassVor = 0;
  private hellVor = 0;
  private schwelle = 0;
  /** Lauteste Strecke der letzten Zeit: Daran gemessen ist eine Stelle ruhig. */
  private laut = 0;
  private sammel = 0;
  private naechster = 0;
  /** Je Tempo und Vielfachem ein Zeiger: Summe aller Anschläge, gedreht um ihr Alter in Schlägen. */
  private readonly re = new Float64Array(TEMPI * 3);
  private readonly im = new Float64Array(TEMPI * 3);
  /** Dasselbe für das laufende Tempo der eigenen Uhr. */
  private readonly uhrRe = new Float64Array(3);
  private readonly uhrIm = new Float64Array(3);
  private readonly werte = new Float64Array(TEMPI);
  private menge = 0;
  private gefuellt = 0;
  private wechsel = 0;
  private anders = 0;
  private stummS = 0;
  /** Noch nachzuziehender Phasenfehler in Schlägen. */
  private fehler = 0;
  private verzug = 0;

  /** Neues Stück: altes Tempo vergessen, die Uhr läuft weiter. */
  neu(): void {
    for (const f of [this.re, this.im, this.uhrRe, this.uhrIm]) f.fill(0);
    this.menge = this.wechsel = this.anders = 0;
    this.gefuellt = 0;
    this.fehler = 0;
    this.schwelle = 0;
    this.laut = 0;
  }

  /** In der Pause steht der Takt. */
  halt(jetzt: number): void {
    this.uhr = jetzt;
  }

  /** Einmal je Bild: Effektivwerte von Bass und Höhen, Uhr des Tons, Verzug bis zum Lautsprecher. */
  messe(bass: number, hell: number, jetzt: number, verzugS = 0): void {
    if (this.uhr < 0 || jetzt < this.uhr) this.uhr = this.naechster = jetzt;
    const dt = Math.min(0.25, jetzt - this.uhr);
    this.uhr = jetzt;
    if (dt <= 0) return;
    const b = Math.max(0, finite(bass, 0)), h = Math.max(0, finite(hell, 0));
    this.stummS = b + h < STUMM ? this.stummS + dt : 0;
    if (this.stummS > STUMM_S) {
      if (this.gefuellt > 0) this.neu();
      this.dauer += (60 / TUNING.AUDIO_PULS_BPM - this.dauer) * Math.min(1, dt / 0.8);
    }
    this.hoere(b, h, dt);
    const zug = Math.max((-ZIEH_MAX * dt) / this.dauer, Math.min((ZIEH_MAX * dt) / this.dauer, (this.fehler * dt) / ZIEH_S));
    this.fehler -= zug;
    this.innen += dt / this.dauer + zug;
    if (jetzt - this.naechster > 1) this.naechster = jetzt;
    while (this.naechster <= jetzt) {
      this.naechster += 1 / RASTER;
      this.raster(this.sammel);
      this.sammel *= 0.25;
    }
    this.verzug += (Math.min(0.3, Math.max(0, finite(verzugS, 0))) - this.verzug) * Math.min(1, dt * 2);
    // Der Verzug ändert sich höchstens langsam; der sichtbare Takt läuft trotzdem nie rückwärts.
    this.takt = Math.max(this.takt, this.innen - this.verzug / this.dauer);
    this.schlag = schlagVon(this.takt);
  }

  /** Anschlagstärke: Zuwachs der Energie gegen ihr laufendes Mittel, abzüglich der mitlaufenden Schwelle. */
  private hoere(b: number, h: number, dt: number): void {
    const a = Math.min(1, dt / 1.5);
    this.bassMittel += (b - this.bassMittel) * a;
    this.hellMittel += (h - this.hellMittel) * a;
    const lb = Math.log(1 + (6 * b) / (this.bassMittel + STUMM)), lh = Math.log(1 + (6 * h) / (this.hellMittel + STUMM));
    // In ruhigen Stellen zählen Anschläge kaum: Tempo und Phase bleiben stehen, die Uhr läuft frei weiter.
    const mittel = this.bassMittel + this.hellMittel;
    this.laut = Math.max(mittel, this.laut * Math.exp(-dt / 20));
    const gewicht = Math.min(1, mittel / (0.15 * this.laut + STUMM)) ** 2;
    const neu = gewicht * (Math.max(0, lb - this.bassVor) + 0.6 * Math.max(0, lh - this.hellVor));
    this.bassVor = lb;
    this.hellVor = lh;
    this.schwelle += (neu - this.schwelle) * Math.min(1, dt / 1.2);
    this.sammel = Math.max(this.sammel, Math.min(2.5, Math.max(0, neu - 1.1 * this.schwelle)));
  }

  private raster(v: number): void {
    const { re, im, uhrRe, uhrIm } = this;
    for (let i = 0; i < re.length; i++) {
      const x = re[i] as number, y = im[i] as number, c = DREH_RE[i] as number, d = DREH_IM[i] as number;
      re[i] = x * c - y * d + v;
      im[i] = x * d + y * c;
    }
    for (let k = 0; k < 3; k++) {
      const w = (2 * Math.PI * (VIELFACH[k] as number)) / (this.dauer * RASTER), c = SCHWUND * Math.cos(w), d = SCHWUND * Math.sin(w);
      const x = uhrRe[k] as number, y = uhrIm[k] as number;
      uhrRe[k] = x * c - y * d + v;
      uhrIm[k] = x * d + y * c;
    }
    this.menge = this.menge * SCHWUND + v;
    this.gefuellt++;
    if (this.gefuellt < 2.5 * RASTER || this.menge < 1e-3) return;
    if (this.gefuellt % 15 === 0) this.tempo();
    if (this.gefuellt % 6 === 0) this.phase();
  }

  /** Wie gut passen die Anschläge auf dieses Tempo? */
  private wert(i: number): number {
    let s = 0;
    for (let k = 0; k < 3; k++) s += (GEWICHT[k] as number) * Math.hypot(this.re[3 * i + k] as number, this.im[3 * i + k] as number);
    return s * (VORLIEBE[i] as number);
  }

  private tempo(): void {
    const w = this.werte, alt = Math.log(60 / this.dauer / VON) / Math.log(FEIN);
    let best = 0, nah = -1;
    for (let i = 0; i < TEMPI; i++) {
      w[i] = this.wert(i);
      if ((w[i] as number) > (w[best] as number)) best = i;
      if (Math.abs(i - alt) < 3.5 && (nah < 0 || (w[i] as number) > (w[nah] as number))) nah = i;
    }
    // Ein anderes Tempo muss eine Weile deutlich besser passen, sonst wird nur nachgeführt.
    const jung = this.gefuellt < 6 * RASTER;
    this.wechsel = nah < 0 || (w[best] as number) > (jung ? 1.15 : WECHSEL) * (w[nah] as number) ? this.wechsel + 1 : 0;
    const weit = Math.abs(best - alt) >= 3.5 && this.wechsel > (jung ? 0 : WECHSEL_N);
    if (!weit && nah < 0) return;
    const i = weit ? best : nah, l = w[i - 1] ?? 0, r = w[i + 1] ?? 0, n = l - 2 * (w[i] as number) + r;
    const ziel = 60 / (VON * FEIN ** (i + (n < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / n)) : 0)));
    if (!weit) {
      this.dauer += (ziel - this.dauer) * 0.15;
      return;
    }
    this.dauer = ziel;
    this.wechsel = 0;
    for (let k = 0; k < 3; k++) {
      this.uhrRe[k] = this.re[3 * i + k] as number;
      this.uhrIm[k] = this.im[3 * i + k] as number;
    }
  }

  private phase(): void {
    // Wie alt ist der letzte Schlag, in Schlägen? Der Messweg selbst hinkt etwas nach.
    const eigen = this.innen - TUNING.AUDIO_PULS_VORLAUF_S / this.dauer;
    const wert = (s: number): number => {
      let x = 0;
      for (let k = 0; k < 3; k++) {
        const a = 2 * Math.PI * (VIELFACH[k] as number) * (eigen + s / STUFEN);
        x += (GEWICHT_PHASE[k] as number) * ((this.uhrRe[k] as number) * Math.cos(a) + (this.uhrIm[k] as number) * Math.sin(a));
      }
      return x;
    };
    let best = 0, w = -1, nah = 0, wNah = -Infinity;
    for (let s = -STUFEN / 2; s < STUFEN / 2; s++) {
      const x = wert(s);
      if (x > w) [w, best] = [x, s];
      if (Math.abs(s) <= NAH && x > wNah) [wNah, nah] = [x, s];
    }
    // Wer schon sitzt, bleibt sitzen: Eine andere Zählzeit muss eine Weile klar stärker sein.
    const jung = this.gefuellt < JUNG_S * RASTER, besser = w - wNah > (jung ? 0.05 : TREUE) * this.menge;
    this.anders = best !== nah && besser ? this.anders + 1 : 0;
    if (this.anders <= (jung ? 5 : TREUE_N)) [best, w] = [nah, wNah];
    if (w < 0.2 * this.menge) {
      this.fehler = 0;
      return;
    }
    const l = wert(best - 1), r = wert(best + 1), n = l - 2 * w + r;
    this.fehler = (best + (n < 0 ? (0.5 * (l - r)) / n : 0)) / STUFEN;
  }
}

const SCHWUND = Math.exp(-1 / (MERKE_S * RASTER));
const GEWICHT = [1, 1, 1] as const;
/** Die Phase entscheidet sich an Schlag und Achtel; das Sechzehntel schärft nur nach. */
const GEWICHT_PHASE = [0.8, 1.5, 0.8] as const;
const VORLIEBE = Float64Array.from({ length: TEMPI }, (_, i) => Math.exp(-0.5 * (Math.log2((VON * FEIN ** i) / BPM_MITTE) / BPM_BREITE) ** 2));
const winkel = (i: number): number => (2 * Math.PI * (VIELFACH[i % 3] as number) * VON * FEIN ** Math.floor(i / 3)) / (60 * RASTER);
const DREH_RE = Float64Array.from({ length: TEMPI * 3 }, (_, i) => SCHWUND * Math.cos(winkel(i)));
const DREH_IM = Float64Array.from({ length: TEMPI * 3 }, (_, i) => SCHWUND * Math.sin(winkel(i)));

/** Hängt am Musikweg und liefert je Bild die Energie in Bass und Höhen. Ohne AnalyserNode (Tests) bleibt es still. */
export class Musikohr {
  private readonly bass: AnalyserNode;
  private readonly hell: AnalyserNode;
  private readonly puffer: Float32Array<ArrayBuffer>;

  private constructor(ctx: BaseAudioContext, quelle: AudioNode) {
    const an = (art: BiquadFilterType, hz: number): AnalyserNode => {
      const a = ctx.createAnalyser();
      a.fftSize = 1024;
      quelle.connect(filter(ctx, art, hz)).connect(a);
      return a;
    };
    this.bass = an('lowpass', 130);
    this.hell = an('highpass', 1800);
    this.puffer = new Float32Array(new ArrayBuffer(1024 * 4));
  }

  static an(ctx: BaseAudioContext, quelle: AudioNode): Musikohr | null {
    return typeof ctx.createAnalyser === 'function' ? new Musikohr(ctx, quelle) : null;
  }

  private effektiv(a: AnalyserNode): number {
    a.getFloatTimeDomainData(this.puffer);
    let s = 0;
    for (let i = 0; i < 1024; i++) s += (this.puffer[i] as number) ** 2;
    return Math.sqrt(s / 1024);
  }

  /** Bass und Höhen dieses Augenblicks (Nachweis in tools/). */
  pegel(): [number, number] {
    return [this.effektiv(this.bass), this.effektiv(this.hell)];
  }

  hoere(t: Taktgeber, jetzt: number, verzugS: number): void {
    t.messe(this.effektiv(this.bass), this.effektiv(this.hell), jetzt, verzugS);
  }
}
