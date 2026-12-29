/**
 * src/render/regler.ts: die Grafikstufe „Automatisch“. Misst laufend die Bildrate und stellt die Schärfe so ein, dass das Spiel
 * den Takt des Bildschirms hält. Früher entschied eine einzige Messung von zwei Sekunden im Menü für immer, und wer dort 55 Bilder
 * schaffte, bekam die teuerste Stufe.
 *
 * Regeln:
 * - Ziel ist der Takt des Bildschirms (über 150 Hz die Hälfte). Er ist der schnellste Takt, der je eine halbe Sekunde lang gehalten hat.
 * - Zwei schlechte Sekunden hintereinander: eine Stufe runter, reicht das absehbar nicht, zwei.
 * - Unter die Grenzschärfe geht es nur, wenn sonst nicht einmal 55 Bilder bleiben: 80 scharfe Bilder sind besser als 120 matschige.
 * - Bringt weniger Schärfe nichts, bremst etwas anderes (Prozessor, Sparmodus): zurück, und das Erreichte ist erst einmal das neue Ziel.
 * - Hinauf geht es am Anfang schnell, danach nur selten, und nach jedem Fehlversuch dreimal so spät: jeder Wechsel ist kurz zu sehen.
 * Reine Rechnung ohne Browser, siehe tests/regler.test.ts.
 */
import type { QualityPresetId } from '../core/types';

export interface Stufe {
  readonly preset: QualityPresetId;
  /** Bildpunkte je CSS-Punkt. */
  readonly schaerfe: number;
}

const HOECHSTENS = 2, AUSSETZER_MS = 100, FENSTER_MS = 1000, TAKT_BILDER = 60;
const GUT = 0.94, SCHLECHT = 0.9, ERTRAEGLICH = 55, HILFT = 1.05;
const SUCHE_MS = 1500, ERSTER_VERSUCH_MS = 20000, PROBEZEIT_MS = 5000, NEUES_ZIEL_MS = 60000;

/** Alle Stufen für diesen Bildschirm, von der schönsten zur schnellsten. */
export function stufenFuer(dpr: number): readonly Stufe[] {
  const voll = Math.min(HOECHSTENS, Number.isFinite(dpr) && dpr > 0 ? dpr : 1);
  const s = [voll, ...[1.75, 1.5, 1.25, 1, 0.85, 0.72].filter((r) => r < voll - 0.05)];
  return [...s.map((schaerfe) => ({ preset: 'ultra' as const, schaerfe })), ...[0.85, 0.72, 0.6].filter((r) => r <= voll).map((schaerfe) => ({ preset: 'low' as const, schaerfe }))];
}

/** Womit ein unbekannter Rechner anfängt: Retina erst einmal mit 1,5. Von dort sucht der Regler. */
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
  /** Bildrate vor dem ersten Schritt nach unten und die Stufe dort. */
  private vorher: { nr: number; fps: number; schritte: number } | null = null;
  private vergebens = 0;
  private deckel: { fps: number; rest: number } | null = null;

  constructor(stufen: readonly Stufe[], start: number, bekannt: boolean, hz = 60) {
    this.hz = hz;
    this.stufen = stufen;
    this.nr = Math.min(stufen.length - 1, Math.max(0, start));
    this.suche = !bekannt;
    this.grenze = (stufen[0]?.schaerfe ?? 1) * 0.62;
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
    this.bilder = this.schlecht = this.gutSeit = 0;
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

  private runter(fps: number): Stufe | null {
    this.suche = false;
    if (this.versuch) {
      this.versuch = false;
      this.warte = Math.min(this.warte * 3, 1800000);
      if (this.nr < this.stufen.length - 1) return this.auf(this.nr + 1);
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
    this.schlecht = this.gutSeit = this.seitWechsel = 0;
    // Das Umstellen selbst kostet ein paar Bilder.
    this.zeit = -300;
    this.bilder = 0;
    return this.stufe;
  }
}
