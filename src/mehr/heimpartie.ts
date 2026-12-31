/**
 * src/mehr/heimpartie.ts: Turnier für zwei bis vier an einem Bildschirm, ohne Netz und Bild. Dieselben Feuerbälle und Werte wie online
 * (feuer.ts), aber eine einzige Uhr: Sie zählt die Schritte des Fahrkerns. Steht die Welt in der Pause, steht auch die Runde.
 */
import type { SimEvent } from '../core/events';
import { TUNING } from '../core/tuning';
import type { SimSnapshot, Vec3 } from '../core/types';
import type { LevelRaycaster } from '../levels/lib/bvh';
import { neben } from './aufstellung';
import { Abzug, beruehrt, fliege, leererBall, lenkbar, richte, schaden, wirftUm, type Ball } from './feuer';
import { Krone, kronenplatz, liegt, NIEMAND, reicht, steht, zehntel, type Spiel } from './krone';
import type { Phase } from './runde';
import { M } from './werte';

export const SPIELER_MAX = 4;
/** Vier Spieler mit je drei Bällen in zwei Sprüngen hintereinander. */
export const HEIM_BAELLE = 24;
const HZ = TUNING.SIM_HZ, DT = 1 / HZ;
const kopie = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });

export interface HeimFahrt {
  stand(): SimSnapshot;
  punkte(n: number): void;
  umwerfen(): void;
  /** Anteil am Höchsttempo. */
  tempo(f: number): void;
  neueRunde(): void;
  stelle(pos: Vec3, dir: Vec3): void;
}
export interface HeimBall extends Ball { von: number }
export type HeimMeldung =
  | { readonly art: 'schuss' | 'verpufft'; readonly ort: Vec3; readonly kraft: number; readonly von: number }
  | { readonly art: 'treffer'; readonly wen: number; readonly von: number; readonly ort: Vec3; readonly verlust: number; readonly sturz: boolean; readonly kraft: number }
  | { readonly art: 'zaehlt'; readonly n: number }
  | { readonly art: 'aus' }
  /** wer hat sie jetzt, von wem kommt sie. NIEMAND = frei. */
  | { readonly art: 'krone'; readonly wer: number; readonly von: number; readonly ort: Vec3 }
  | { readonly art: 'ergebnis'; readonly punkte: readonly number[]; readonly sieger: readonly number[] };

/** Alle mit der höchsten Zahl. Mehr als einer = Gleichstand. */
export const sieger = (punkte: readonly number[]): number[] => { const h = Math.max(...punkte); return punkte.flatMap((p, i) => (p === h ? [i] : [])); };

export class HeimPartie {
  readonly n: number;
  phase: Phase = 'frei';
  /** Worum es in der laufenden oder letzten Runde geht. */
  spiel: Spiel = 'punkte';
  readonly krone: Krone;
  /** Je Spieler die letzte Stelle mit festem Boden: Dort bleibt die Krone nach einem Sturz. */
  private readonly boden: Vec3[];
  private schwer = NIEMAND;
  readonly baelle: readonly HeimBall[] = Array.from({ length: HEIM_BAELLE }, () => ({ ...leererBall(), von: 0 }));
  readonly meldungen: HeimMeldung[] = [];
  /** Endstand je Spieler, sobald seine letzte Kombo vorbei ist. */
  readonly ende: (number | null)[];
  private readonly f: readonly HeimFahrt[];
  private readonly ray: LevelRaycaster;
  private readonly start: { readonly pos: Vec3; readonly dir: Vec3 };
  private readonly abzug: readonly Abzug[];
  /** Schritt, bis zu dem ein Spieler nach einem Treffer geschützt ist. */
  private readonly schutz: number[];
  private tick = 0;
  /** Schritte seit dem Start der Runde. */
  private seit = 0;
  private vorlauf = 0;
  private gezaehlt = -1;
  private nr = 0;

  constructor(fahrten: readonly HeimFahrt[], ray: LevelRaycaster, start: { readonly pos: Vec3; readonly dir: Vec3 }) {
    this.f = fahrten; this.ray = ray; this.start = start;
    this.n = fahrten.length;
    this.krone = new Krone(this.n);
    this.boden = fahrten.map(() => start.pos);
    this.ende = fahrten.map(() => null);
    this.abzug = fahrten.map(() => new Abzug());
    this.schutz = fahrten.map(() => 0);
  }
  get steht(): boolean { return this.phase === 'anzaehlen'; }
  get laeuft(): boolean { return this.phase === 'laeuft' || this.phase === 'schluss'; }
  /** Rest der Runde in Sekunden, null = gerade kein Turnier. */
  get restS(): number | null { return this.steht ? M.RUNDE_S : this.laeuft ? Math.max(0, M.RUNDE_S - this.seit / HZ) : null; }
  get umKrone(): boolean { return this.spiel === 'krone' && this.phase !== 'frei'; }
  /** Uhr der Runde in ms: Sie zählt die Schritte und steht in der Pause. */
  private get uhr(): number { return (this.seit * 1000) / HZ; }
  /** Punkte, in der Kronenjagd Zehntelsekunden mit Krone. */
  punkte(i: number): number { return this.steht ? 0 : this.ende[i] ?? (this.umKrone ? zehntel(this.krone.zeit(i, this.uhr)) : Math.max(0, Math.round(this.f[i]!.stand().run.score))); }
  /** Eben geholt: Einen Augenblick lang nimmt sie einem niemand. */
  kroneSicher(i: number): boolean { return this.umKrone && this.phase === 'laeuft' && this.krone.sicher(i, this.uhr); }
  /** Vor dem Start und nach dem Ende fliegt und trifft nichts. */
  get darfBrennen(): boolean { return this.phase !== 'anzaehlen' && this.phase !== 'schluss'; }
  geschuetzt(i: number): boolean {
    const s = this.f[i]!.stand(), z = s.skater.state;
    return this.tick < this.schutz[i]! || this.kroneSicher(i) || !this.darfBrennen || z === 'Bail' || z === 'GetUp' || s.reise !== undefined;
  }

  /** Alle nebeneinander an den Start der Karte. */
  stelleAuf(): void {
    for (const b of this.baelle) b.nr = -1;
    this.f.forEach((f, i) => {
      this.schutz[i] = 0;
      f.stelle(neben(this.ray, this.start, (i - (this.n - 1) / 2) * M.HEIM_ABSTAND_M), this.start.dir);
    });
  }
  starte(spiel: Spiel = this.spiel): boolean {
    if (this.phase !== 'frei' && this.phase !== 'ergebnis') return false;
    this.phase = 'anzaehlen';
    this.spiel = spiel;
    this.boden.fill(this.start.pos);
    if (spiel === 'krone') this.krone.beginne(kronenplatz(this.ray, this.start), 0, M.RUNDE_S * 1000);
    this.belaste(NIEMAND);
    this.vorlauf = M.VORLAUF_S;
    this.gezaehlt = -1;
    this.seit = 0;
    this.ende.fill(null);
    for (const f of this.f) f.neueRunde();
    this.stelleAuf();
    return true;
  }
  /** Zurück zum freien Fahren, ohne Sieger. */
  brichAb(): void {
    this.phase = 'frei';
    this.belaste(NIEMAND);
    this.ende.fill(null);
  }

  /** Je Bild, solange nicht Pause ist: nur der Countdown, denn dabei steht der Fahrkern. */
  bild(dt: number): void {
    if (!this.steht) return;
    this.vorlauf -= dt;
    const n = Math.max(0, Math.min(3, Math.ceil(this.vorlauf)));
    if (n !== this.gezaehlt) { this.gezaehlt = n; this.meldungen.push({ art: 'zaehlt', n }); }
    if (this.vorlauf <= 0) this.phase = 'laeuft';
  }

  /** Nach einem Schritt aller Fahrkerne: events[i] gehört zu Spieler i. */
  nachTick(events: readonly (readonly SimEvent[])[]): void {
    this.tick++;
    for (let i = 0; i < this.n; i++) {
      const s = this.f[i]!.stand(), k = s.skater, n = this.abzug[i]!.takt(k.state === 'Air', k.flipId, k.flipPhase);
      if (n !== 0 && this.darfBrennen) this.feuere(i, n, s);
    }
    if (this.laeuft) this.seit++;
    if (this.umKrone && this.phase === 'laeuft') this.kroneTakt();
    // Vor den Bällen: Ein Treffer in diesem Schritt stünde erst nach dem nächsten im Punktestand.
    if (this.phase === 'laeuft' && this.seit >= M.RUNDE_S * HZ) { this.phase = 'schluss'; this.belaste(NIEMAND); this.meldungen.push({ art: 'aus' }); for (const b of this.baelle) b.nr = -1; }
    this.baelleWeiter();
    if (this.phase !== 'schluss') return;
    const muss = this.seit >= (M.RUNDE_S + M.NACHSPIEL_S) * HZ;
    for (let i = 0; i < this.n; i++) {
      if (this.ende[i] !== null) continue;
      const s = this.f[i]!.stand();
      if (this.spiel === 'krone') this.ende[i] = zehntel(this.krone.zeit(i, this.uhr));
      else if (!s.combo || events[i]!.some((e) => e.type === 'comboBanked' || e.type === 'comboLost')) this.ende[i] = Math.max(0, Math.round(s.run.score));
      // Wer nach zehn Sekunden noch in der Kombo steckt, bekommt sie so, wie sie gerade steht.
      else if (muss) this.ende[i] = Math.max(0, Math.round(s.run.score + s.combo.final));
    }
    if (this.ende.some((e) => e === null)) return;
    this.phase = 'ergebnis';
    const punkte = this.ende.map((e) => e ?? 0);
    this.meldungen.push({ art: 'ergebnis', punkte, sieger: sieger(punkte) });
  }

  /** Nur wer die Krone hat, fährt langsamer: So holen die anderen ihn ein. */
  private belaste(wer: number): void {
    if (wer === this.schwer) return;
    if (this.schwer !== NIEMAND) this.f[this.schwer]!.tempo(1);
    if (wer !== NIEMAND) this.f[wer]!.tempo(M.KRONE_TEMPO);
    this.schwer = wer;
  }
  private kroneWird(tu: () => void): void {
    const k = this.krone, von = k.wer;
    tu();
    if (von === k.wer) return;
    this.belaste(k.wer);
    this.meldungen.push({ art: 'krone', wer: k.wer, von, ort: kopie(k.wer === NIEMAND ? k.ort : this.f[k.wer]!.stand().skater.pos) });
  }
  private kroneTakt(): void {
    const k = this.krone, jetzt = this.uhr;
    this.f.forEach((f, i) => { const s = f.stand(); if (steht(s)) this.boden[i] = s.skater.pos; });
    if (k.wer !== NIEMAND && liegt(this.f[k.wer]!.stand())) this.kroneWird(() => k.falle(this.boden[k.wer]!, jetzt));
    k.heimkehr(jetzt);
    const frei = k.wer === NIEMAND, auf = frei ? k.ort : this.f[k.wer]!.stand().skater.pos;
    // Greifen zwei im selben Schritt zu, bekommt sie der nähere.
    let wer = NIEMAND, weit = Infinity;
    for (let i = 0; i < this.n; i++) {
      const s = this.f[i]!.stand(), { pos } = s.skater;
      if (liegt(s) || !k.darf(i, jetzt) || !reicht(pos, auf, frei)) continue;
      const d = Math.hypot(pos.x - auf.x, pos.z - auf.z);
      if (d < weit) { weit = d; wer = i; }
    }
    if (wer !== NIEMAND) this.kroneWird(() => k.nimm(wer, jetzt));
  }

  private feuere(von: number, n: number, s: SimSnapshot): void {
    let b = this.baelle[0]!;
    for (const e of this.baelle) { if (e.nr < 0) { b = e; break; } if (e.alter > b.alter) b = e; }
    const k = s.skater;
    richte(b, k.pos, k.vel, k.forward, n > 0, Math.abs(n), Math.round(s.combo?.final ?? 0));
    b.nr = this.nr = (this.nr + 1) & 0xffff;
    b.von = von;
    this.meldungen.push({ art: 'schuss', ort: kopie(b), kraft: b.kraft, von });
  }
  private baelleWeiter(): void {
    for (const b of this.baelle) {
      if (b.nr < 0) continue;
      // Gelenkt wird nur auf den nächsten Gegner im Lenkkegel, treffen kann er jeden außer dem Schützen.
      let ziel: Vec3 | null = null, weit = Infinity, wen = -1;
      for (let i = 0; i < this.n; i++) {
        if (i === b.von || this.geschuetzt(i)) continue;
        const p = this.f[i]!.stand().skater.pos, d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < weit && lenkbar(b, p)) { weit = d; ziel = p; }
      }
      const w = fliege(b, DT, this.ray, ziel, (x, y, z, q) => {
        for (let i = 0; i < this.n; i++) {
          if (i === b.von || this.geschuetzt(i)) continue;
          const { pos, up } = this.f[i]!.stand().skater;
          if (beruehrt(x, y, z, q, pos, up)) { wen = i; return true; }
        }
        return false;
      });
      if (w === 'fliegt') continue;
      b.nr = -1;
      if (w === 'treffer') this.getroffen(wen, b);
      else if (w === 'wand') this.meldungen.push({ art: 'verpufft', ort: kopie(b), kraft: b.kraft, von: b.von });
    }
  }
  private getroffen(wen: number, b: HeimBall): void {
    const f = this.f[wen]!, s = f.stand(), jagd = this.umKrone && this.phase === 'laeuft', verlust = jagd || this.phase === 'ergebnis' ? 0 : schaden(b.kombo, Math.max(0, Math.round(s.run.score))), sturz = jagd || wirftUm(b.kraft);
    this.schutz[wen] = this.tick + Math.round((sturz ? M.SCHUTZ_STURZ_S : M.SCHUTZ_S) * HZ);
    if (verlust > 0) f.punkte(-verlust);
    if (sturz) f.umwerfen();
    // In der Kronenjagd geht es nicht um Punkte: Jeder Ball wirft um und schlägt die Krone vom Kopf.
    if (jagd && this.krone.wer === wen) this.kroneWird(() => this.krone.falle(this.boden[wen]!, this.uhr));
    this.meldungen.push({ art: 'treffer', wen, von: b.von, ort: kopie(s.skater.pos), verlust, sturz, kraft: b.kraft });
  }
}
