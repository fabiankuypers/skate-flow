/**
 * src/mehr/runde.ts: Ablauf eines Turniers zu zweit, ohne Netz und Bild. Beide Rechner führen dieselbe Runde. Jeder legt nur seine eigenen
 * Punkte fest; der Sieger folgt aus zwei Zahlen, die beide kennen. Eine Runde ohne beide Zahlen hat nur dann einen Sieger, wenn der
 * andere nachweislich weg ist (der Server sagt es, nicht das eigene Gefühl).
 */
import { M } from './werte';

export type Phase = 'frei' | 'anzaehlen' | 'laeuft' | 'schluss' | 'ergebnis';
export type Ausgang = 'sieg' | 'niederlage' | 'gleich' | 'kampflos' | 'offen';

/** Dieselbe Rechnung auf beiden Seiten, nur mit vertauschten Zahlen. */
export const ausgang = (meine: number, seine: number): Ausgang => (meine > seine ? 'sieg' : meine < seine ? 'niederlage' : 'gleich');

export class Runde {
  phase: Phase = 'frei';
  /** 1 bis 255, läuft um. 0 = noch keine. */
  nr = 0;
  ichBereit = false;
  erBereit = false;
  /** Startzeit auf meiner Uhr, ms. */
  um = 0;
  meinEnde: number | null = null;
  seinEnde: number | null = null;
  ergebnis: Ausgang | null = null;

  get naechste(): number { return (this.nr % 255) + 1; }
  get endeUm(): number { return this.um + M.RUNDE_S * 1000; }
  /** Zählt gerade, was ich fahre? */
  get aktiv(): boolean { return this.phase === 'laeuft' || this.phase === 'schluss'; }
  /** Sekunden: vor dem Start negativ, sonst Rest der Runde (0 = um). */
  rest(jetzt: number): number { return this.phase === 'anzaehlen' ? (jetzt - this.um) / 1000 : Math.max(0, (this.endeUm - jetzt) / 1000); }

  bereit(ich: boolean): void { if (this.phase === 'frei' || this.phase === 'ergebnis') this.ichBereit = ich; }
  /** Der andere ist bereit für die Runde nr. Eine alte Meldung gilt nicht. */
  bereitEr(nr: number, an: boolean): void { if (nr === this.naechste && (this.phase === 'frei' || this.phase === 'ergebnis')) this.erBereit = an; }
  get beideBereit(): boolean { return this.ichBereit && this.erBereit && (this.phase === 'frei' || this.phase === 'ergebnis'); }

  /** Beginnt die Runde nr zur Zeit um (meine Uhr). false = passt nicht zum Stand. */
  starte(nr: number, um: number, jetzt: number): boolean {
    if (this.phase !== 'frei' && this.phase !== 'ergebnis') return false;
    if (nr !== this.naechste || !(um > jetzt - 2000 && um < jetzt + 10_000)) return false;
    this.neu(nr, um);
    this.phase = 'anzaehlen';
    return true;
  }
  /** Nach dem Neuladen: Der andere sagt, welche Runde läuft und seit wann. */
  steigEin(nr: number, um: number, jetzt: number): boolean {
    if (nr < 1 || this.aktiv || this.phase === 'anzaehlen' || (this.phase === 'ergebnis' && nr === this.nr) || um > jetzt + 10_000 || um < jetzt - (M.RUNDE_S + 60) * 1000) return false;
    this.neu(nr, um);
    this.phase = jetzt < um ? 'anzaehlen' : jetzt < this.endeUm ? 'laeuft' : 'schluss';
    return true;
  }
  private neu(nr: number, um: number): void {
    this.nr = nr; this.um = um; this.ichBereit = this.erBereit = false; this.meinEnde = this.seinEnde = this.ergebnis = null;
  }

  /** Nach der Uhr weiterschalten. Liefert, was gerade begonnen hat. */
  takt(jetzt: number): 'los' | 'aus' | null {
    if (this.phase === 'anzaehlen' && jetzt >= this.um) { this.phase = 'laeuft'; return 'los'; }
    if (this.phase === 'laeuft' && jetzt >= this.endeUm) { this.phase = 'schluss'; return 'aus'; }
    return null;
  }
  /** Muss die eigene Kombo jetzt gewertet werden, egal wo man gerade ist? */
  mussWerten(jetzt: number): boolean { return this.phase === 'schluss' && this.meinEnde === null && jetzt >= this.endeUm + M.NACHSPIEL_S * 1000; }

  /** Mein Endstand steht fest. */
  werte(punkte: number): boolean {
    if (this.phase !== 'schluss' || this.meinEnde !== null) return false;
    this.meinEnde = punkte;
    this.schliesse();
    return true;
  }
  /** Sein Endstand ist da. Er zählt nur für die laufende Runde, nur einmal und nicht vor dem Ende. */
  werteEr(nr: number, punkte: number, jetzt: number): boolean {
    if (nr !== this.nr || this.seinEnde !== null || !this.aktiv || jetzt < this.endeUm - 1500) return false;
    this.seinEnde = punkte;
    this.schliesse();
    return true;
  }
  /** Der andere kommt nicht mehr: der Server hat ihn auch verloren (sicher), oder ich weiß es nicht (offen). */
  brichAb(sicher: boolean): void {
    if (this.phase === 'frei' || this.phase === 'ergebnis') return;
    this.phase = 'ergebnis';
    this.ergebnis = sicher ? 'kampflos' : 'offen';
  }
  /** Der andere hat die Runde ohne mich beendet, weil ich weg war. */
  verpasst(nr: number, seine: number): boolean {
    if (nr !== this.nr && !(this.phase === 'frei' && nr > 0)) return false;
    if (this.phase === 'ergebnis' && this.ergebnis !== 'offen') return false;
    this.nr = nr; this.seinEnde = seine; this.meinEnde ??= 0;
    this.phase = 'ergebnis'; this.ergebnis = 'niederlage';
    return true;
  }
  private schliesse(): void {
    if (this.meinEnde === null || this.seinEnde === null) return;
    this.phase = 'ergebnis';
    this.ergebnis = ausgang(this.meinEnde, this.seinEnde);
  }
}

/**
 * Grobe Grenze für fremde Punktestände: Mehr als das schafft auch eine Wahnsinnskombo nicht. Sie macht erfundene Zahlen nicht unmöglich,
 * nur unsinnige. Unter Freunden reicht das; für eine öffentliche Liste wäre es zu wenig.
 */
export const glaubhaft = (punkte: number, sekunden: number): boolean => punkte <= 100_000 + Math.max(0, sekunden) * 100_000;
