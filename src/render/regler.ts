/**
 * src/render/regler.ts: die Grafikstufe „Automatisch“. Misst laufend die Bildrate und stellt die Schärfe so ein, dass das Spiel
 * den Takt des Bildschirms hält. Früher entschied eine einzige Messung von zwei Sekunden im Menü für immer, und wer dort 55 Bilder
 * schaffte, bekam die teuerste Stufe.
 *
 * Regeln:
 * - Ziel ist der Takt des Bildschirms (über 150 Hz die Hälfte). Er ist der schnellste Takt, der je eine halbe Sekunde lang gehalten hat.
 * - Zwei schlechte Sekunden hintereinander: eine Stufe runter, reicht das absehbar nicht, zwei.
 * - Unter die Grenzschärfe geht es nur, wenn sonst nicht einmal 55 Bilder bleiben: 80 scharfe Bilder sind besser als 120 matschige.
 * - Unter der Grenzschärfe zählt der Takt nicht: Sobald der nächste Schritt hinauf 60 Bilder verspricht, geht es hinauf. Sonst bleibt nach einer
 *   kurzen Last von außen (30.12.2026: Prüfläufe auf demselben Rechner) das Bild bei 0,6 stehen, obwohl das Spiel längst wieder 100 Bilder schafft.
 * - Bringt weniger Schärfe nichts, bremst etwas anderes (Prozessor, Sparmodus): zurück, und das Erreichte ist erst einmal das neue Ziel.
 * - Hinauf geht es am Anfang schnell, danach nur selten, und nach jedem Fehlversuch dreimal so spät: jeder Wechsel ist kurz zu sehen.
 * Reine Rechnung ohne Browser, siehe tests/regler.test.ts.
 */
import type { QualityPresetId } from '../core/types';

export interface Stufe {
  readonly preset: QualityPresetId;
  /** Gerechnete Bildpunkte je CSS-Punkt. Auf den Bildschirm kommt immer das volle Bild (look/hochrechnen.ts). */
  readonly schaerfe: number;
}

/** Mehr als 1,5 rechnet nichts mehr sichtbar schärfer: Kantengeführt auf Retina hochgerechnet ist kein Unterschied zu 2 zu sehen (29.12.2026, 1:1 verglichen). */
const HOECHSTENS = 1.5, AUSSETZER_MS = 100, FENSTER_MS = 1000, TAKT_BILDER = 60;
const GUT = 0.94, SCHLECHT = 0.9, ERTRAEGLICH = 55, HILFT = 1.05;
/** Grenzschärfe als Anteil der vollen: auf Retina 1,2. Und so viele Bilder muss ein Schritt hinauf von unterhalb versprechen. */
const GRENZE = 0.8, VERSPRICHT = 60;
const SUCHE_MS = 1500, ERSTER_VERSUCH_MS = 20000, PROBEZEIT_MS = 5000, NEUES_ZIEL_MS = 60000;

/** Alle Stufen für diesen Bildschirm, von der schönsten zur schnellsten. */
export function stufenFuer(dpr: number): readonly Stufe[] {
  const voll = Math.min(HOECHSTENS, Number.isFinite(dpr) && dpr > 0 ? dpr : 1);
  const s = [voll, ...[1.35, 1.2, 1.1, 1, 0.85, 0.72].filter((r) => r < voll - 0.05)];
  return [...s.map((schaerfe) => ({ preset: 'ultra' as const, schaerfe })), ...[0.85, 0.72, 0.6].filter((r) => r <= voll).map((schaerfe) => ({ preset: 'low' as const, schaerfe }))];
}

/** Womit ein unbekannter Rechner anfängt: mit der schönsten Stufe bis 1,5. Von dort sucht der Regler. */
export function ersteStufe(stufen: readonly Stufe[]): number {
  return Math.max(0, stufen.findIndex((s) => s.schaerfe <= 1.5));
}

export class Regler {
  private readonly stufen: readonly Stufe[];
  private readonly grenze: number;
  private nr: number;
  private hz: number;
  private takt: number[] = [];
  private bilder = 0;
  private zeit = 0;
  private schlecht = 0;
  private gutSeit = 0;
  private seitWechsel = 0;
  /** Suche: noch nie an eine Grenze gestoßen, also zügig hinauf. */
  private suche: boolean;
  private warte = ERSTER_VERSUCH_MS;
  private versuch = false;
  /** Unter der Grenzschärfe: so lange warten bis zum nächsten Schritt hinauf, und wie lange es schon reichen würde. */
  private tiefWarte = SUCHE_MS;
  private tiefSeit = 0;
  /** Bildrate vor dem ersten Schritt nach unten und die Stufe dort. */
  private vorher: { nr: number; fps: number; schritte: number } | null = null;
  private vergebens = 0;
  private deckel: { fps: number; rest: number } | null = null;

  constructor(stufen: readonly Stufe[], start: number, bekannt: boolean, hz = 60) {
    this.hz = hz;
    this.stufen = stufen;
    this.nr = Math.min(stufen.length - 1, Math.max(0, start));
    this.suche = !bekannt;
    this.grenze = (stufen[0]?.schaerfe ?? 1) * GRENZE - 1e-6;
  }

  get stufe(): Stufe {
    return this.stufen[this.nr]!;
  }
  get nummer(): number {
    return this.nr;
  }
  /** Schnellster bisher gesehener Takt des Bildschirms. */
  get bildschirm(): number {
    return this.hz;
  }
  get ziel(): number {
    const h = this.hz > 150 ? this.hz / 2 : this.hz;
    return this.deckel ? Math.min(h, this.deckel.fps) : h;
  }

  /** Nur den Takt des Bildschirms lernen, solange noch nichts gezeichnet wird. */
  lerneTakt(dtMs: number): void {
    if (dtMs <= 0 || dtMs > AUSSETZER_MS) return;
    this.takt.push(dtMs);
    if (this.takt.length < TAKT_BILDER) return;
    const m = [...this.takt].sort((a, b) => a - b)[TAKT_BILDER >> 1]!;
    this.takt = [];
    this.hz = Math.max(this.hz, Math.min(360, 1000 / m));
  }

  /** Neue Szene: Angefangenes vergessen, die ersten Bilder zählen nicht. */
  neueSzene(): void {
    this.bilder = this.schlecht = this.gutSeit = this.tiefSeit = 0;
    this.zeit = -FENSTER_MS;
    this.takt = [];
  }

  /** Ein gezeichnetes Bild. Liefert die neue Stufe, wenn gewechselt werden soll. */
  bild(dtMs: number): Stufe | null {
    if (dtMs <= 0 || dtMs > AUSSETZER_MS) return null;
    this.lerneTakt(dtMs);
    this.zeit += dtMs;
    if (this.zeit <= 0) return null;
    this.bilder += 1;
    if (this.zeit < FENSTER_MS) return null;
    const fps = (this.bilder * 1000) / this.zeit, dauer = this.zeit;
    this.bilder = this.zeit = 0;
    this.seitWechsel += dauer;
    if (this.deckel && (this.deckel.rest -= dauer) <= 0) this.deckel = null;
    return this.sekunde(fps, dauer);
  }

  private sekunde(fps: number, dauer: number): Stufe | null {
    const ziel = this.ziel;
    if (this.stufe.schaerfe < this.grenze) {
      const n = this.hinaufAusDerTiefe(fps);
      this.tiefSeit = n < this.nr ? this.tiefSeit + dauer : 0;
      if (this.tiefSeit >= this.tiefWarte) {
        this.versuch = true;
        this.vorher = null;
        return this.auf(n);
      }
    } else if (this.seitWechsel > PROBEZEIT_MS) this.tiefWarte = SUCHE_MS;
    if (fps < ziel * SCHLECHT) {
      this.gutSeit = 0;
      this.schlecht += 1;
      return this.schlecht < 2 ? null : this.runter(fps);
    }
    this.schlecht = 0;
    if (fps < ziel * GUT) {
      this.gutSeit = 0;
      return null;
    }
    this.gutSeit += dauer;
    this.vorher = null;
    // Ein Versuch hat gehalten: beim nächsten wieder normal warten.
    if (this.versuch && this.seitWechsel > PROBEZEIT_MS) {
      this.versuch = false;
      this.warte = ERSTER_VERSUCH_MS;
    }
    if (this.nr === 0 || this.gutSeit < (this.suche ? SUCHE_MS : this.warte)) return null;
    this.versuch = true;
    return this.auf(this.nr - 1);
  }

  /** Schönste Stufe, die bei der jetzigen Grafikzeit noch flüssig bliebe. Die schönen Stufen rechnen je Punkt rund ein Drittel mehr. */
  private hinaufAusDerTiefe(fps: number): number {
    let n = this.nr;
    while (n > 0) {
      const s = this.stufen[n - 1]!, mehr = (s.schaerfe / this.stufe.schaerfe) ** 2 * (s.preset === this.stufe.preset ? 1 : 1.35);
      if (fps / Math.max(1, mehr) < VERSPRICHT || this.stufen[n]!.schaerfe >= this.grenze) break;
      n -= 1;
    }
    return n;
  }

  private runter(fps: number): Stufe | null {
    this.suche = false;
    const tiefer = this.stufen[this.nr + 1];
    if (this.versuch) {
      this.versuch = false;
      if (tiefer && (fps < ERTRAEGLICH || tiefer.schaerfe >= this.grenze)) {
        if (tiefer.schaerfe < this.grenze) this.tiefWarte = Math.min(this.tiefWarte * 3, 1800000);
        else this.warte = Math.min(this.warte * 3, 1800000);
        return this.auf(this.nr + 1);
      }
    }
    const v = this.vorher;
    if (v && v.schritte >= 2 && fps < v.fps * HILFT) {
      this.vorher = null;
      this.deckel = { fps, rest: NEUES_ZIEL_MS * 3 ** Math.min(4, this.vergebens++) };
      return v.nr === this.nr ? null : this.auf(v.nr);
    }
    let n = Math.min(this.stufen.length - 1, this.nr + 1);
    // Die Grafikzeit wächst etwa mit der Zahl der Bildpunkte: Reicht der nächste Schritt absehbar nicht, gleich zwei.
    if (n < this.stufen.length - 1 && fps * (this.stufe.schaerfe / this.stufen[n]!.schaerfe) ** 2 < ERTRAEGLICH) n += 1;
    if (fps >= ERTRAEGLICH) while (n > this.nr && this.stufen[n]!.schaerfe < this.grenze) n -= 1;
    if (n === this.nr) return null;
    this.vorher = v ? { ...v, schritte: v.schritte + 1 } : { nr: this.nr, fps, schritte: 1 };
    return this.auf(n);
  }

  private auf(n: number): Stufe {
    this.nr = n;
    this.schlecht = this.gutSeit = this.tiefSeit = this.seitWechsel = 0;
    // Das Umstellen selbst kostet ein paar Bilder.
    this.zeit = -300;
    this.bilder = 0;
    return this.stufe;
  }
}
