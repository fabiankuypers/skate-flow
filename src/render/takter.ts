/**
 * src/render/takter.ts: schaltet die Zwischenbilder (look/zwischenbild.ts) ein und aus. Schafft der Rechner den Takt des Bildschirms mit vollen
 * Bildern, bleibt alles, wie es ist. Schafft er ihn nicht, wird nur noch jedes zweite Bild voll gerechnet. Gilt für jede Grafikstufe, auch von Hand gewählt.
 *
 * - Ein: eine Sekunde lang unter 85 % des Ziels (Takt des Bildschirms, über 150 Hz die Hälfte).
 * - Aus: Nach einer Weile wird eine halbe Sekunde ohne probiert. Reicht es nicht, geht es gleich zurück und die nächste Probe kommt doppelt so spät.
 * - Bringen sie nichts, bremst nicht die Grafikkarte: wieder aus.
 * Reine Rechnung ohne Browser, siehe tests/takter.test.ts.
 */
const AUSSETZER_MS = 100, FENSTER_MS = 1000, PROBE_MS = 500, ANLAUF_MS = 250;
const SCHLECHT = 0.85, HAELT = 0.94, HILFT = 1.12;
const ERSTE_PROBE_MS = 12000, LETZTE_PROBE_MS = 200000, SINNLOS_MS = 60000;

export class Takter {
  private hz: number;
  private an = false;
  private probe = false;
  private zeit = -FENSTER_MS;
  private bilder = 0;
  /** Seit dem letzten Umschalten, und wie lange bis zur nächsten Probe. */
  private seit = 0;
  private warte = ERSTE_PROBE_MS;
  private pause = 0;
  private vorher = 0;
  private folge: number[] = [];

  constructor(hz = 60) {
    this.hz = hz;
  }

  /** 1: jedes Bild voll, 2: jedes zweite. */
  get takt(): 1 | 2 {
    return this.an && !this.probe ? 2 : 1;
  }
  get ziel(): number {
    return this.hz > 150 ? this.hz / 2 : this.hz;
  }
  /** Läuft gerade der kurze Versuch ohne? Dann zählt die Bildrate für den Regler nicht. */
  get probiert(): boolean {
    return this.probe;
  }

  /** Neue Szene: Die ersten Bilder zählen nicht. */
  neueSzene(): void {
    this.fenster(FENSTER_MS);
    this.probe = false;
  }

  /** Ein gezeichnetes Bild. darf: Zwischenbilder sind hier überhaupt möglich. true: gerade umgeschaltet. */
  bild(dtMs: number, darf: boolean): boolean {
    if (dtMs <= 0 || dtMs > AUSSETZER_MS) return false;
    this.lerne(dtMs);
    if (!darf) { this.fenster(ANLAUF_MS); return false; }
    this.seit += dtMs;
    this.pause = Math.max(0, this.pause - dtMs);
    this.zeit += dtMs;
    if (this.zeit <= 0) return false;
    this.bilder += 1;
    if (this.zeit < (this.probe ? PROBE_MS : FENSTER_MS)) return false;
    const fps = (this.bilder * 1000) / this.zeit;
    this.zeit = this.bilder = 0;
    if (!this.an) {
      if (this.pause > 0 || fps >= this.ziel * SCHLECHT) return false;
      this.vorher = fps;
      return this.schalte(true, false);
    }
    if (this.probe) {
      if (fps >= this.ziel * HAELT) { this.warte = ERSTE_PROBE_MS; return this.schalte(false, false); }
      this.warte = Math.min(LETZTE_PROBE_MS, this.warte * 2);
      return this.schalte(true, false);
    }
    if (this.vorher > 0 && this.seit > FENSTER_MS) {
      const besser = fps >= this.vorher * HILFT;
      this.vorher = 0;
      if (!besser) { this.pause = SINNLOS_MS; return this.schalte(false, false); }
    }
    return this.seit >= this.warte && fps >= this.ziel * HAELT ? this.schalte(true, true) : false;
  }

  private schalte(an: boolean, probe: boolean): boolean {
    this.an = an;
    this.probe = probe;
    this.seit = 0;
    this.fenster(ANLAUF_MS);
    return true;
  }
  private fenster(anlauf: number): void {
    this.zeit = -anlauf;
    this.bilder = 0;
  }
  /** Schnellster Takt, der je eine halbe Sekunde gehalten hat. */
  private lerne(dtMs: number): void {
    this.folge.push(dtMs);
    if (this.folge.length < 60) return;
    const m = [...this.folge].sort((a, b) => a - b)[30]!;
    this.folge = [];
    this.hz = Math.max(this.hz, Math.min(360, 1000 / m));
  }
}
