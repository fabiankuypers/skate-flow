/**
 * src/mehr/partie.ts: zwei Spieler, eine Runde. Hält Leitung, Uhr, Puffer, Punkte und Feuerbälle zusammen und kennt weder Bild noch
 * Seite. Jeder Rechner fährt nur die eigene Figur; vom anderen kommen Lage, Schüsse und Treffer, alles geprüft (protokoll.ts).
 */
import type { SimEvent } from '../core/events';
import type { LevelId, SimSnapshot, Vec3 } from '../core/types';
import type { LevelRaycaster } from '../levels/lib/bvh';
import { MAP_IDS } from '../data/maps';
import { neben } from './aufstellung';
import { Abzug, BAELLE_MAX, beruehrt, fliege, kraft, leererBall, richte, schaden, SchussWaechter, wirftUm, type Ball } from './feuer';
import type { Weg } from './funk';
import { Krone, kronenplatz, liegt, NIEMAND, reicht, steht, zehntel, type Spiel } from './krone';
import { ausStand } from './lage';
import { Art, FASSUNG, leereLage, lies, SCHUTZ, schreib, schreibLage, type Lage, type Nachricht } from './protokoll';
import { Puffer } from './puffer';
import { glaubhaft, Runde, type Ausgang } from './runde';
import { Uhr } from './uhr';
import { M } from './werte';

/** Was die Partie von der Leitung braucht (funk.ts, in Tests eine nachgebaute). */
export interface Leitung {
  readonly weg: Weg;
  readonly still: number;
  readonly gehoert: number;
  sendeLage(b: Uint8Array<ArrayBuffer>): void;
  sende(b: Uint8Array<ArrayBuffer>): void;
  takt(jetzt: number): void;
  verloren(): void;
}
/** Was sie von der eigenen Fahrt braucht (session.ts). */
export interface Fahrt {
  readonly karte: LevelId;
  readonly ray: LevelRaycaster;
  readonly start: { readonly pos: Vec3; readonly dir: Vec3 };
  stand(): SimSnapshot;
  /** Punkte dazu oder weg. */
  punkte(n: number): void;
  umwerfen(): void;
  /** Anteil am Höchsttempo. */
  tempo(f: number): void;
  neueRunde(): void;
  stelle(pos: Vec3, dir: Vec3): void;
}
export type Meldung =
  | { readonly art: 'schuss' | 'verpufft'; readonly ort: Vec3; readonly kraft: number; readonly mein: boolean }
  /** ich = Ich wurde getroffen, sonst er. */
  | { readonly art: 'treffer'; readonly ich: boolean; readonly ort: Vec3; readonly verlust: number; readonly sturz: boolean; readonly kraft: number }
  | { readonly art: 'zaehlt'; readonly n: number }
  | { readonly art: 'aus' | 'da' | 'weg' | 'gegangen' | 'fassung' | 'zu' }
  | { readonly art: 'ergebnis'; readonly wie: Ausgang; readonly ich: number; readonly er: number }
  | { readonly art: 'karte'; readonly karte: LevelId }
  /** Die Krone hat gewechselt: ich oder er hat sie, oder sie ist frei. meins = Ich habe sie eben verloren. */
  | { readonly art: 'krone'; readonly wer: 'ich' | 'er' | 'frei'; readonly meins: boolean; readonly ort: Vec3 };

const kopie = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });
/** So weit darf ein fremder Schuss von der zuletzt gemeldeten Lage des Schützen beginnen. */
const SCHUSS_WEIT_M = 25;
/** So viel weiter als erlaubt darf ein Griff aus Sicht von Platz 0 sein: Jeder greift nach dem, was er sieht, und das ist etwas älter. */
const GRIFF_SPIEL_M = { direkt: 8, server: 25 } as const;
/** So weit zurück wird ein Griff höchstens gutgeschrieben. */
const GRIFF_ALT_MS = 1500;

export class Partie {
  readonly uhr = new Uhr();
  readonly puffer = new Puffer();
  readonly runde = new Runde();
  /** Was als Nächstes gespielt wird. Platz 0 führt die Wahl, beide dürfen sie ändern. */
  wahl: Spiel = 'punkte';
  /** Was in der laufenden oder letzten Runde gespielt wird. */
  spiel: Spiel = 'punkte';
  readonly krone = new Krone(2);
  readonly baelle: readonly Ball[] = Array.from({ length: BAELLE_MAX }, leererBall);
  readonly platz: 0 | 1;
  readonly meldungen: Meldung[] = [];
  /** Er ist verbunden und seine Uhr ist vermessen. */
  da = false;
  /** Seine Figur ist auf derselben Karte und darf gezeigt werden. */
  zuSehen = false;
  schutzBis = 0;
  /** Seit wann diese Seite Pause macht. Der Schutz kommt erst nach einem Augenblick: Ein Ball, der schon anfliegt, trifft trotz Pause. */
  private pauseSeit = Infinity;
  get pause(): boolean { return this.pauseSeit < Infinity; }
  set pause(an: boolean) { this.pauseSeit = an ? Math.min(this.pauseSeit, performance.now()) : Infinity; }
  fassungAlt = false;
  private readonly l: Leitung;
  private readonly sitzung: number;
  private fahrt: Fahrt | null = null;
  private seineSitzung = -1;
  private seineKarte = -1;
  private gehoert = -Infinity;
  private verlorenSeit = -Infinity;
  private pingUm = 0;
  private lageUm = 0;
  private wiederUm = 0;
  private readonly eigen: Lage = leereLage();
  private lageNr = 0;
  private readonly abzug = new Abzug();
  private schussNr = 0;
  /** Punkte, die ein Treffer seit dem letzten Schritt gekostet hat: Im Stand der Fahrt stehen sie erst nach dem nächsten. */
  private abzugOffen = 0;
  /** Diese Seite ist nach dem Neuladen auf ihren alten Platz zurückgekehrt. Nur dann kann sie eine Runde verpasst haben, die sie nicht mehr kennt. */
  zurueck = false;
  /** Bis wann der andere mich in eine Runde holen darf: solange ich bereit bin, und kurz danach, falls sein Start schon unterwegs war. */
  private willBis = -Infinity;
  private readonly gefeuert = new Map<number, number>();
  private readonly waechter = new SchussWaechter();
  private gezaehlt = -1;
  private offenesStand: { runde: number; um: number; deine: number; meine: number; krone: boolean } | null = null;
  private offenerStart: { runde: number; um: number; krone: boolean } | null = null;
  /** Bleibt stehen, wenn er wegfällt: Damit steigt er nach dem Neuladen wieder ein. */
  private seineLetzten = 0;
  private endeBis = Infinity;
  /** Letzte Stelle mit festem Boden: Dort bleibt die Krone, wenn ich sie verliere. */
  private boden: Vec3 = { x: 0, y: 0, z: 0 };
  /** Platz 1: wann die nächste Bitte an Platz 0 geht, und welchen Stand der Krone ich schon verloren habe. */
  private bitteUm = 0;
  private verlorenNr = -1;
  private tempo = 1;
  /** Platz 0 nach dem Neuladen: Der andere gibt den Stand der Krone zurück. */
  private kroneHolen = false;
  private holenBis = 0;
  private offeneKrone: Extract<Nachricht, { art: typeof Art.Krone }> | null = null;
  private readonly oben = { x: 0, y: 1, z: 0 };

  constructor(platz: 0 | 1, leitung: Leitung, sitzung = crypto.getRandomValues(new Uint32Array(1))[0]!) { this.platz = platz; this.l = leitung; this.sitzung = sitzung; }

  // --- Anschluss an die Fahrt ------------------------------------------------------------------
  setze(f: Fahrt | null): void {
    this.fahrt = f;
    this.tempo = 1;
    for (const b of this.baelle) b.nr = -1;
    if (f) { if (this.runde.phase === 'anzaehlen' || this.runde.aktiv) this.stelleAuf(); this.hallo(); }
  }
  get steht(): boolean { return this.runde.phase === 'anzaehlen'; }
  /** Seine Punkte in dieser Runde. */
  get seine(): number { return this.runde.seinEnde ?? (this.umKrone ? this.traegt(1 - this.platz) : this.seineLetzten); }
  /** Zählt gerade die Krone? Nach dem Ergebnis bleibt es dabei, bis wieder etwas anderes gespielt wird. */
  get umKrone(): boolean { return this.spiel === 'krone' && this.runde.phase !== 'frei'; }
  private traegt(i: number): number { return zehntel(this.krone.zeit(i, performance.now())); }
  get meine(): number { return this.runde.meinEnde ?? (this.umKrone ? this.traegt(this.platz) : this.runde.phase === 'anzaehlen' ? 0 : Math.max(0, Math.round(this.fahrt?.stand().run.score ?? 0))); }
  /** Wie lange nichts von ihm kam, ms. */
  stumm(jetzt: number): number { return jetzt - this.gehoert; }

  bereit(an: boolean): void {
    if (!this.da && an) return;
    this.runde.bereit(an);
    if (an) this.willBis = Infinity; else if (this.willBis === Infinity) this.willBis = performance.now() + 3000;
    this.sendeBereit();
    this.beginne(performance.now());
  }
  /** Wechselt zwischen Punkten und Krone. Danach sind beide neu gefragt: Niemand landet in einem Spiel, dem er nicht zugestimmt hat. */
  waehleSpiel(s: Spiel): void {
    const r = this.runde;
    if (s === this.wahl || (r.phase !== 'frei' && r.phase !== 'ergebnis')) return;
    if (this.platz === 1 && this.da) { this.l.sende(schreib({ art: Art.Wahl, krone: s === 'krone' })); return; }
    this.setzeWahl(s);
    this.sendeBereit();
  }
  private setzeWahl(s: Spiel): void {
    this.wahl = s;
    this.runde.erBereit = false;
    if (this.runde.ichBereit) this.bereit(false);
  }
  /** Nur Platz 0 sucht die Karte aus, und nie mitten in einer Runde. */
  darfWaehlen(): boolean { return this.platz === 0 && (this.runde.phase === 'frei' || this.runde.phase === 'ergebnis'); }
  waehle(karte: LevelId): void { const i = (MAP_IDS as readonly string[]).indexOf(karte); if (i >= 0) this.l.sende(schreib({ art: Art.Karte, karte: i })); }
  geh(): void { this.l.sende(schreib({ art: Art.Tschuess })); }

  // --- Leitung ---------------------------------------------------------------------------------
  leitung(weg: Weg): void {
    if (weg === null) { if (this.da) this.verloren(); return; }
    this.gehoert = performance.now();
    this.pingUm = 0;
    this.puffer.periode = 1000 / (weg === 'direkt' ? M.SENDE_HZ : M.WEITER_HZ);
    this.puffer.hoechstens = weg === 'direkt' ? M.PUFFER_MAX_MS : 900;
    this.hallo();
    if (this.runde.ergebnis === 'kampflos') this.sendeEnde(true);
  }
  private verloren(): void {
    this.da = false;
    // Ohne den anderen kann sie niemand klauen: Sie wartet, bis er wieder da ist.
    if (this.umKrone && this.runde.phase === 'laeuft') this.legeAb(performance.now());
    this.verlorenSeit = this.gehoert;
    this.meldungen.push({ art: 'weg' });
  }
  private hallo(): void {
    const f = this.fahrt, karte = f ? (MAP_IDS as readonly string[]).indexOf(f.karte) : -1;
    if (karte >= 0) this.l.sende(schreib({ art: Art.Hallo, fassung: FASSUNG, karte, platz: this.platz, runde: this.runde.nr, laeuft: this.runde.aktiv || this.steht, sitzung: this.sitzung }));
  }
  private sendeBereit(): void { this.l.sende(schreib({ art: Art.Bereit, runde: this.runde.naechste, an: this.runde.ichBereit, krone: this.wahl === 'krone' })); }
  private sendeEnde(kampflos: boolean): void { this.l.sende(schreib({ art: Art.Ende, runde: this.runde.nr, punkte: this.runde.meinEnde ?? this.meine, kampflos, krone: this.spiel === 'krone' })); }

  /** Ein Paket vom anderen. Alles hier ist fremd: Was nicht passt, wird still verworfen. */
  paket(v: DataView): void {
    if (v.byteLength < 1) return;
    const jetzt = performance.now();
    if (v.getUint8(0) === Art.Lage) { if (this.fassungAlt || !this.puffer.nimm(v, jetzt)) return; this.gehoert = jetzt; const l = this.puffer.neueste; if (l.runde === this.runde.nr) this.seineLetzten = l.punkte; return; }
    const n = lies(v);
    if (!n) return;
    this.gehoert = jetzt;
    const r = this.runde;
    switch (n.art) {
      case Art.Ping: this.l.sende(schreib({ art: Art.Pong, t0: n.t0, t1: jetzt })); return;
      case Art.Pong: this.uhr.pong(n.t0, n.t1, jetzt); return;
      case Art.Hallo: {
        if (n.platz === this.platz) return;
        if (n.fassung !== FASSUNG) { if (!this.fassungAlt) { this.fassungAlt = true; this.meldungen.push({ art: 'fassung' }); } return; }
        this.fassungAlt = false;
        this.seineKarte = n.karte;
        if (n.sitzung !== this.seineSitzung) {
          this.seineSitzung = n.sitzung;
          this.puffer.leere(); this.uhr.leere(); this.pingUm = 0; this.waechter.leere();
          r.erBereit = false;
          this.hallo();
          if (r.phase === 'frei' && r.nr === 0) r.nr = n.runde;
        }
        // Er war weg und kennt die Runde nicht mehr: Uhr und Punkte zurückgeben.
        if ((r.aktiv || this.steht) && (n.runde !== r.nr || !n.laeuft)) this.sendeStand();
        else if (r.ergebnis === 'kampflos') this.sendeEnde(true);
        // Er war genau beim Ende weg und wartet noch auf meinen Endstand.
        else if (r.phase === 'ergebnis' && r.meinEnde !== null && n.runde === r.nr && n.laeuft) this.sendeEnde(false);
        this.sendeBereit();
        return;
      }
      case Art.Bereit:
        // Sind beide im Leerlauf und zählen verschieden, gilt die Zählung von Platz 0.
        if (this.platz === 1 && n.runde > 0 && !r.aktiv && !this.steht && n.runde !== r.naechste) { r.nr = n.runde === 1 ? (r.nr === 0 ? 0 : 255) : n.runde - 1; r.ichBereit = false; }
        // Beide müssen dasselbe Spiel meinen. Bei Streit gilt die Wahl von Platz 0.
        if (n.krone !== (this.wahl === 'krone')) { if (this.platz === 0 || r.aktiv || this.steht) { r.bereitEr(n.runde, false); return; } this.setzeWahl(n.krone ? 'krone' : 'punkte'); }
        r.bereitEr(n.runde, n.an);
        this.beginne(jetzt);
        return;
      case Art.Start: if (this.platz === 1 && this.will(jetzt)) { this.offenerStart = n; this.nimmStart(jetzt); } return;
      case Art.Stand: if (this.will(jetzt)) { this.offenesStand = n; this.nimmStand(jetzt); } return;
      case Art.Schuss: this.nimmSchuss(n, jetzt); return;
      case Art.Treffer: {
        const k = this.gefeuert.get(n.nr);
        if (k === undefined) return;
        this.gefeuert.delete(n.nr);
        for (const b of this.baelle) if (b.mein && b.nr === n.nr) b.nr = -1;
        // Gezeigt wird der Treffer dort, wo seine Figur hier gerade ist.
        const p = this.puffer.bild, ort = this.zuSehen ? { x: p.x, y: p.y, z: p.z } : { x: n.x, y: n.y, z: n.z };
        this.meldungen.push({ art: 'treffer', ich: false, ort, verlust: Math.min(n.verlust, M.SCHADEN_MAX), sturz: n.sturz, kraft: k });
        return;
      }
      case Art.Ende: {
        if (n.kampflos) { if ((jetzt - this.verlorenSeit < 600_000 || (this.zurueck && r.phase === 'frei')) && r.verpasst(n.runde, n.punkte)) { this.zurueck = false; this.spiel = n.krone ? 'krone' : 'punkte'; this.melde(); } return; }
        if (n.runde === r.nr && !(this.umKrone ? n.punkte <= (M.RUNDE_S + 5) * 10 - this.traegt(this.platz) : glaubhaft(n.punkte, M.RUNDE_S + M.NACHSPIEL_S))) { if (r.aktiv && r.meinEnde !== null) { r.brichAb(false); this.melde(); } return; }
        if (r.werteEr(n.runde, n.punkte, jetzt) && r.phase === 'ergebnis') this.melde();
        return;
      }
      case Art.Wahl: if (this.platz === 0) this.waehleSpiel(n.krone ? 'krone' : 'punkte'); return;
      case Art.Krone: if (this.platz === 1 || this.zurueck || this.kroneHolen || this.offenesStand) { this.offeneKrone = n; this.nimmKrone(jetzt); } return;
      case Art.Griff: this.nimmGriff(n, jetzt); return;
      case Art.Karte: if (this.platz === 1 && !r.aktiv && !this.steht) this.meldungen.push({ art: 'karte', karte: MAP_IDS[n.karte]! }); return;
      case Art.Tschuess:
        this.da = this.zuSehen = false;
        this.gehoert = this.verlorenSeit = -Infinity;
        this.seineSitzung = -1;
        this.meldungen.push({ art: 'gegangen' });
        if (r.aktiv || this.steht) { this.krone.bis = Math.min(this.krone.bis, jetzt); r.brichAb(true); this.melde(); }
        return;
    }
  }

  /** Niemand wird ungefragt versetzt oder auf null gestellt. */
  private will(jetzt: number): boolean { return this.zurueck || jetzt < this.willBis; }

  // --- Runde -----------------------------------------------------------------------------------
  private beginne(jetzt: number): void {
    const r = this.runde;
    if (this.platz !== 0 || !r.beideBereit || !this.da) return;
    const um = jetzt + M.VORLAUF_S * 1000;
    if (!r.starte(r.naechste, um, jetzt)) return;
    this.spiel = this.wahl;
    this.sendeStart();
    this.stelleAuf();
    this.sendeKrone();
  }
  private sendeStart(): void { this.l.sende(schreib({ art: Art.Start, runde: this.runde.nr, um: this.runde.um, krone: this.spiel === 'krone' })); }
  private stelleAuf(punkte = 0): void {
    const f = this.fahrt;
    this.gezaehlt = -1;
    this.zurueck = false;
    this.willBis = -Infinity;
    this.abzugOffen = 0;
    this.seineLetzten = 0;
    this.schutzBis = 0;
    this.endeBis = Infinity;
    this.gefeuert.clear();
    for (const b of this.baelle) b.nr = -1;
    this.verlorenNr = -1;
    if (!f) return;
    this.boden = f.start.pos;
    if (this.spiel === 'krone') this.krone.beginne(kronenplatz(f.ray, f.start), this.runde.um, this.runde.endeUm);
    f.neueRunde();
    if (punkte > 0) f.punkte(punkte);
    f.stelle(neben(f.ray, f.start, (this.platz === 0 ? -1 : 1) * M.START_SEIT_M), f.start.dir);
  }
  private nimmStart(jetzt: number): void {
    const n = this.offenerStart;
    if (!n || !this.uhr.bereit || !this.fahrt) return;
    this.offenerStart = null;
    if (!this.runde.starte(n.runde, this.uhr.meine(n.um), jetzt)) return;
    this.spiel = n.krone ? 'krone' : 'punkte';
    this.stelleAuf();
  }
  private sendeStand(): void {
    const r = this.runde;
    this.l.sende(schreib({ art: Art.Stand, runde: r.nr, um: Math.max(0, r.um), deine: this.seine, meine: this.meine, krone: this.spiel === 'krone' }));
    this.sendeKrone();
    if (r.meinEnde !== null) this.sendeEnde(false);
  }
  private nimmStand(jetzt: number): void {
    const n = this.offenesStand;
    if (!n || !this.uhr.bereit || !this.fahrt) return;
    this.offenesStand = null;
    const um = this.uhr.meine(n.um);
    if (glaubhaft(n.deine, (jetzt - um) / 1000 + 5) && this.runde.steigEin(n.runde, um, jetzt)) {
      this.spiel = this.wahl = n.krone ? 'krone' : 'punkte';
      this.stelleAuf(n.krone ? 0 : n.deine);
      this.kroneHolen = n.krone && this.platz === 0;
      this.holenBis = jetzt + 3000;
    }
  }

  // --- Krone -----------------------------------------------------------------------------------
  /** Platz 0 führt den Stand. Platz 1 schickt ihn nur, wenn Platz 0 neu geladen hat; dort wird er sonst nicht gelesen. */
  private sendeKrone(): void {
    const k = this.krone, { x, y, z } = k.ort;
    if (this.spiel === 'krone' && k.nr > 0) this.l.sende(schreib({ art: Art.Krone, runde: this.runde.nr, nr: k.nr, wer: k.wer !== NIEMAND ? k.wer : k.von === NIEMAND ? 2 : 3 + k.von, x, y, z, um: Math.max(0, k.um), z0: k.zeiten[0]!, z1: k.zeiten[1]! }));
  }
  private nimmKrone(jetzt: number): void {
    const n = this.offeneKrone, k = this.krone, r = this.runde;
    if (!n || (this.platz === 0 && !this.kroneHolen) || !this.uhr.bereit || !this.fahrt || n.runde !== r.nr || !this.umKrone) return;
    this.offeneKrone = null;
    const um = this.uhr.meine(n.um), alt = k.wer;
    // Ein älterer Stand, einer aus der Zukunft oder einer mit mehr Zeit, als die Runde schon dauert.
    if (r.phase === 'ergebnis' || (this.platz === 1 && ((n.nr - k.nr) & 0xffff) > 32768) || um > Math.max(jetzt, r.um) + 1000 || um < r.um - 1000 || n.z0 + n.z1 > um - r.um + 1500) return;
    const neu = n.nr !== k.nr;
    k.nr = n.nr; k.wer = n.wer < 2 ? n.wer : NIEMAND; k.von = n.wer > 2 ? n.wer - 3 : n.wer < 2 ? k.von : NIEMAND; k.um = um;
    k.ort.x = n.x; k.ort.y = n.y; k.ort.z = n.z; k.zeiten[0] = n.z0; k.zeiten[1] = n.z1;
    if (this.kroneHolen) { this.kroneHolen = false; if (k.wer !== NIEMAND) k.falle(this.boden, jetzt); else k.nr = (k.nr + 1) & 0xffff; this.sendeKrone(); }
    if (neu) this.bitteUm = 0;
    if (alt !== k.wer) this.meldeKrone(alt);
  }
  private meldeKrone(alt: number): void {
    const k = this.krone, er = this.puffer.bild, p = k.wer === NIEMAND ? k.ort : k.wer === this.platz || !this.zuSehen ? this.fahrt?.stand().skater.pos ?? k.ort : er;
    this.meldungen.push({ art: 'krone', wer: k.wer === NIEMAND ? 'frei' : k.wer === this.platz ? 'ich' : 'er', meins: alt === this.platz, ort: kopie(p) });
  }
  /** Ein Wechsel, den dieser Rechner selbst feststellt. */
  private kroneWird(tu: () => void): void {
    const alt = this.krone.wer;
    tu();
    if (this.platz === 0) this.sendeKrone();
    if (alt !== this.krone.wer) this.meldeKrone(alt);
  }
  /** Die Leitung ist weg: Beide Seiten legen sie dort ab, wo sie zuletzt war. */
  private legeAb(jetzt: number): void {
    const k = this.krone, er = this.puffer.neueste;
    if (k.wer !== NIEMAND) this.kroneWird(() => k.falle(k.wer === this.platz || er.nr < 0 ? this.boden : er, jetzt));
  }
  private bitte(verloren: boolean, p: Vec3, jetzt: number): void {
    if (jetzt < this.bitteUm) return;
    // Kommt keine Antwort, wird noch einmal gefragt.
    this.bitteUm = jetzt + (this.l.weg === 'direkt' ? 350 : 900);
    this.l.sende(schreib({ art: Art.Griff, runde: this.runde.nr, nr: this.krone.nr, verloren, x: p.x, y: p.y, z: p.z, zeit: jetzt }));
  }
  private verliere(jetzt: number): void {
    if (this.krone.wer !== this.platz) return;
    if (this.platz === 0) this.kroneWird(() => this.krone.falle(this.boden, jetzt));
    else { this.verlorenNr = this.krone.nr; this.bitteUm = 0; this.bitte(true, this.boden, jetzt); }
  }
  /** Platz 1 hat zugegriffen oder sie verloren. Platz 0 prüft, ob das zu dem passt, was er selbst weiß. */
  private nimmGriff(n: Extract<Nachricht, { art: typeof Art.Griff }>, jetzt: number): void {
    const k = this.krone, er = this.puffer.neueste, f = this.fahrt;
    if (this.platz !== 0 || this.spiel !== 'krone' || this.runde.phase !== 'laeuft' || !f || !this.zuSehen || er.nr < 0 || n.runde !== this.runde.nr || n.nr !== k.nr) return;
    const t = Math.max(k.um, this.runde.um, jetzt - GRIFF_ALT_MS, Math.min(jetzt, this.uhr.meine(n.zeit))), spiel = GRIFF_SPIEL_M[this.l.weg === 'direkt' ? 'direkt' : 'server'];
    if (n.verloren) {
      if (k.wer !== 1) return;
      const nah = Math.hypot(n.x - er.x, n.y - er.y, n.z - er.z) < 40;
      this.kroneWird(() => k.falle(nah ? n : er, t));
      return;
    }
    const frei = k.wer === NIEMAND;
    if (!k.darf(1, t + 100) || Math.hypot(n.x - er.x, n.y - er.y, n.z - er.z) > spiel || !reicht(n, frei ? k.ort : f.stand().skater.pos, frei, frei ? 0.5 : spiel)) return;
    this.kroneWird(() => k.nimm(1, t));
  }
  /** Nach jedem eigenen Schritt: zugreifen, verlieren, langsamer fahren. */
  private kroneTakt(s: SimSnapshot, jetzt: number): void {
    const k = this.krone, ich = this.platz, laeuft = this.umKrone && this.runde.phase === 'laeuft', { pos } = s.skater;
    if (steht(s)) this.boden = pos;
    const f = laeuft && k.wer === ich ? M.KRONE_TEMPO : 1;
    if (f !== this.tempo) { this.tempo = f; this.fahrt?.tempo(f); }
    if (this.kroneHolen && jetzt > this.holenBis) this.kroneHolen = false;
    if (!laeuft || !this.da || this.kroneHolen) return;
    if (k.wer === ich) {
      if (this.platz === 1 && this.verlorenNr === k.nr) this.bitte(true, this.boden, jetzt);
      else if (liegt(s)) this.verliere(jetzt);
      return;
    }
    if (ich === 0 && k.heimkehr(jetzt)) { this.sendeKrone(); return; }
    const frei = k.wer === NIEMAND;
    if (liegt(s) || !k.darf(ich, jetzt) || (!frei && !this.zuSehen) || !reicht(pos, frei ? k.ort : this.puffer.bild, frei)) return;
    if (ich === 0) this.kroneWird(() => k.nimm(0, jetzt)); else this.bitte(false, pos, jetzt);
  }
  private melde(): void {
    const r = this.runde;
    this.endeBis = performance.now() + 4000;
    if (r.meinEnde !== null) this.sendeEnde(r.ergebnis === 'kampflos');
    this.meldungen.push({ art: 'ergebnis', wie: r.ergebnis ?? 'offen', ich: this.meine, er: this.seine });
  }
  private werte(punkte: number): void {
    const r = this.runde;
    if (!r.werte(Math.max(0, Math.round(punkte)))) return;
    this.sendeEnde(false);
    if (r.phase === 'ergebnis') this.melde();
  }

  /** Uhr, Fristen und Pings. Läuft je Bild und zusätzlich über einen Zeitgeber, damit auch eine verdeckte Seite die Runde beendet. */
  takt(jetzt: number): void {
    const r = this.runde, { l } = this;
    l.takt(jetzt);
    if (l.weg !== null) {
      if (jetzt >= this.pingUm) {
        this.pingUm = jetzt + (this.uhr.bereit ? M.PING_S * 1000 : 120);
        this.uhr.ping(jetzt);
        l.sende(schreib({ art: Art.Ping, t0: jetzt }));
      }
      const still = this.stumm(jetzt);
      if (!this.da && this.uhr.bereit && still < 1000 && this.seineSitzung !== -1 && !this.fassungAlt) { this.da = true; this.meldungen.push({ art: 'da' }); }
      const grenze = l.weg === 'direkt' ? M.STILL_S * 1000 : M.STILL_S * 1000 + 3000;
      if (still > grenze) { if (this.da) this.verloren(); if (still < 1e9) l.verloren(); this.gehoert = Math.max(this.gehoert, jetzt - grenze + 1000); }
    }
    this.zuSehen = this.puffer.da && this.da && this.fahrt !== null && this.seineKarte === (MAP_IDS as readonly string[]).indexOf(this.fahrt.karte);
    this.nimmStart(jetzt);
    this.nimmStand(jetzt);
    this.nimmKrone(jetzt);
    const neu = r.takt(jetzt);
    if (r.phase === 'anzaehlen') {
      const n = Math.min(3, Math.ceil((r.um - jetzt) / 1000));
      if (n !== this.gezaehlt) { this.gezaehlt = n; this.meldungen.push({ art: 'zaehlt', n }); }
    }
    if (neu === 'los') this.meldungen.push({ art: 'zaehlt', n: 0 });
    if (neu === 'aus' || (r.phase === 'schluss' && r.meinEnde === null)) {
      if (neu === 'aus') { this.meldungen.push({ art: 'aus' }); for (const b of this.baelle) b.nr = -1; }
      const s = this.fahrt?.stand(), punkte = (s?.run.score ?? 0) - this.abzugOffen;
      // Bei der Krone steht die Zeit sofort fest, eine laufende Kombo ändert daran nichts.
      if (this.umKrone) this.werte(zehntel(this.krone.zeit(this.platz, r.endeUm)));
      else if (!s?.combo) this.werte(punkte);
      // Wer nach zehn Sekunden noch in der Kombo steckt, bekommt sie so, wie sie gerade steht.
      else if (r.mussWerten(jetzt)) this.werte(punkte + s.combo.final);
    }
    if (r.phase === 'schluss' && r.meinEnde !== null) {
      const weg = this.da ? 0 : jetzt - this.verlorenSeit;
      if (weg >= M.WARTE_S * 1000 && l.still >= 15 && jetzt - l.gehoert < 5000) { r.brichAb(true); this.melde(); }
      else if (jetzt > r.endeUm + (M.NACHSPIEL_S + 3 * M.WARTE_S) * 1000) { r.brichAb(false); this.melde(); }
    }
    if (jetzt >= this.wiederUm && l.weg !== null) {
      // Kleine Erinnerungen statt Quittungen: Geht eine Nachricht beim Wechsel der Leitung verloren, kommt sie wieder.
      this.wiederUm = jetzt + 1000;
      if (r.phase === 'frei' || r.phase === 'ergebnis') this.sendeBereit();
      if (r.meinEnde !== null && (r.phase === 'schluss' || jetzt < this.endeBis)) this.sendeEnde(r.ergebnis === 'kampflos');
      if (this.steht && this.platz === 0) this.sendeStart();
      // Ich fahre schon, er noch nicht: Er hat den Start verpasst und steigt ein.
      else if (r.phase === 'laeuft' && this.zuSehen && this.puffer.neueste.runde !== r.nr && jetzt > r.um + 1500) this.sendeStand();
      if (this.platz === 0 && this.umKrone && (this.steht || r.phase === 'laeuft') && !this.kroneHolen) this.sendeKrone();
      if (this.seineSitzung === -1 || (r.phase !== 'frei' && !this.da)) this.hallo();
    }
    for (const nr of this.gefeuert.keys()) { if (this.gefeuert.size <= 24) break; this.gefeuert.delete(nr); }
  }

  // --- Fahrt -----------------------------------------------------------------------------------
  /** Nach jedem Schritt des Fahrkerns. */
  nachTick(events: readonly SimEvent[], s: SimSnapshot, jetzt: number): void {
    this.abzugOffen = 0;
    const k = s.skater, n = this.abzug.takt(k.state === 'Air', k.flipId, k.flipPhase), r = this.runde;
    if (n !== 0 && this.darfBrennen) this.feuere(n, s, jetzt);
    this.kroneTakt(s, jetzt);
    if (r.phase === 'schluss' && r.meinEnde === null) for (const e of events) if (e.type === 'comboBanked' || e.type === 'comboLost') { this.werte(s.run.score); break; }
  }
  /** Vor dem Start und nach dem Ende fliegt und trifft nichts. */
  get darfBrennen(): boolean { return !this.steht && this.runde.phase !== 'schluss'; }
  /** Eben die Krone geholt: Einen Augenblick lang nimmt sie einem niemand. */
  kroneSicher(jetzt: number): boolean { return this.umKrone && this.runde.phase === 'laeuft' && this.krone.sicher(this.platz, jetzt); }
  geschuetzt(jetzt: number, s: SimSnapshot): boolean {
    const z = s.skater.state;
    return jetzt < this.schutzBis || jetzt - this.pauseSeit > M.PAUSE_SCHUTZ_S * 1000 || this.kroneSicher(jetzt) || !this.darfBrennen || z === 'Bail' || z === 'GetUp' || s.reise !== undefined;
  }

  private platzFuerBall(): Ball {
    let alt = this.baelle[0]!;
    for (const b of this.baelle) { if (b.nr < 0) return b; if (b.alter > alt.alter) alt = b; }
    return alt;
  }
  private feuere(n: number, s: SimSnapshot, jetzt: number): void {
    const k = s.skater, b = this.platzFuerBall(), kombo = Math.round(s.combo?.final ?? 0);
    richte(b, k.pos, k.vel, k.forward, n > 0, Math.abs(n), kombo);
    b.nr = this.schussNr = (this.schussNr + 1) & 0xffff;
    b.mein = true;
    this.gefeuert.set(b.nr, b.kraft);
    this.l.sende(schreib({ art: Art.Schuss, runde: this.runde.nr, nr: b.nr, x: b.x, y: b.y, z: b.z, rx: b.rx, rz: b.rz, tempo: b.tempo, kombo, zeit: jetzt }));
    this.meldungen.push({ art: 'schuss', ort: kopie(b), kraft: b.kraft, mein: true });
  }
  private nimmSchuss(n: { runde: number; nr: number; x: number; y: number; z: number; rx: number; rz: number; tempo: number; kombo: number; zeit: number }, jetzt: number): void {
    const p = this.puffer.neueste;
    if (!this.fahrt || !this.zuSehen || !this.darfBrennen || n.runde !== this.runde.nr || p.nr < 0) return;
    if (Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z) > SCHUSS_WEIT_M || !this.waechter.erlaubt(n.nr, jetzt)) return;
    const b = this.platzFuerBall();
    Object.assign(b, { nr: n.nr, mein: false, x: n.x, y: n.y, z: n.z, rx: n.rx, rz: n.rz, tempo: n.tempo, hoch: 0, kraft: kraft(n.kombo), kombo: n.kombo, alter: 0, rest: 0 });
    this.meldungen.push({ art: 'schuss', ort: kopie(b), kraft: b.kraft, mein: false });
    // Der Schuss war unterwegs: ein Stück davon aufholen. An mir hält er dabei an und trifft im nächsten Bild, statt durch mich hindurchzuspringen.
    const spaet = Math.max(0, Math.min(M.NACHHOL_MS, jetzt - this.uhr.meine(n.zeit)));
    const s = this.fahrt.stand(), { pos, up } = s.skater;
    if (fliege(b, spaet / 1000, this.fahrt.ray, null, this.geschuetzt(jetzt, s) ? null : (x, y, z, q) => beruehrt(x, y, z, q, pos, up)) !== 'wand') return;
    b.nr = -1;
    this.meldungen.push({ art: 'verpufft', ort: kopie(b), kraft: b.kraft, mein: false });
  }

  /** Je Bild: bilduhr = Zeit des Bildes, rest = Zeit seit dem letzten Schritt des Fahrkerns, ms. */
  bild(bilduhr: number, dt: number, restMs: number): void {
    const f = this.fahrt;
    if (!f) return;
    const jetzt = performance.now(), s = f.stand();
    this.takt(jetzt);
    const abstand = 1000 / (this.l.weg === 'server' ? M.WEITER_HZ : M.SENDE_HZ);
    if (this.da && bilduhr - this.lageUm >= abstand - 3) { this.lageUm = Math.max(this.lageUm + abstand, bilduhr - abstand); this.sendeLage(s, bilduhr - restMs, jetzt); }
    this.puffer.schritt(bilduhr, dt * 1000);
    this.baelleWeiter(f, s, dt, jetzt);
  }
  /** Eine verdeckte Seite bekommt keine Bilder. Einmal je Sekunde sagt sie trotzdem, wo ihre Figur steht. */
  verdeckt(jetzt: number): void {
    this.takt(jetzt);
    if (this.fahrt && this.da && jetzt - this.lageUm > 900) { this.lageUm = jetzt; this.sendeLage(this.fahrt.stand(), jetzt, jetzt, true); }
  }
  private sendeLage(s: SimSnapshot, zeit: number, jetzt: number, steht = false): void {
    const l = this.eigen;
    if (zeit <= l.zeit) return;
    ausStand(s, l);
    // Wer steht, soll beim anderen auch dann nicht weitergleiten, wenn er mitten im Sprung angehalten hat.
    if (this.pause || this.steht || steht) l.vx = l.vy = l.vz = 0;
    if (this.geschuetzt(jetzt, s)) l.merk |= SCHUTZ;
    if (this.steht) l.punkte = 0;
    l.nr = this.lageNr++;
    l.zeit = zeit;
    l.runde = this.runde.nr;
    this.l.sendeLage(schreibLage(l));
  }

  private baelleWeiter(f: Fahrt, s: SimSnapshot, dt: number, jetzt: number): void {
    const er = this.puffer.bild, erGeschuetzt = !this.zuSehen || this.puffer.geschuetzt, ichGeschuetzt = this.geschuetzt(jetzt, s), { pos, up } = s.skater;
    for (const b of this.baelle) {
      if (b.nr < 0) continue;
      const w = b.mein
        ? fliege(b, dt, f.ray, erGeschuetzt ? null : er, erGeschuetzt ? null : (x, y, z, q) => beruehrt(x, y, z, q, er, this.oben))
        : fliege(b, dt, f.ray, ichGeschuetzt ? null : pos, ichGeschuetzt ? null : (x, y, z, q) => beruehrt(x, y, z, q, pos, up));
      if (w === 'fliegt') continue;
      const nr = b.nr;
      b.nr = -1;
      if (w === 'treffer' && !b.mein) { this.getroffen(f, s, b, nr, jetzt); continue; }
      // Am Freund zerplatzt der Ball hier nur leise. Ob er getroffen hat, sagt gleich sein Rechner.
      if (w !== 'aus') this.meldungen.push({ art: 'verpufft', ort: kopie(b), kraft: b.kraft, mein: b.mein });
    }
  }
  private getroffen(f: Fahrt, s: SimSnapshot, b: Ball, nr: number, jetzt: number): void {
    if (jetzt < this.schutzBis) return; // Zwei Bälle im selben Bild: Nur der erste zählt.
    // In der Kronenjagd geht es nicht um Punkte: Dort wirft jeder Ball um.
    const jagd = this.umKrone && this.runde.phase === 'laeuft', verlust = jagd || this.runde.phase === 'ergebnis' ? 0 : schaden(b.kombo, Math.max(0, Math.round(s.run.score))), sturz = jagd || wirftUm(b.kraft), p = s.skater.pos;
    this.schutzBis = jetzt + (sturz ? M.SCHUTZ_STURZ_S : M.SCHUTZ_S) * 1000;
    if (verlust > 0) { f.punkte(-verlust); this.abzugOffen += verlust; }
    if (sturz) f.umwerfen();
    if (jagd) this.verliere(jetzt);
    this.l.sende(schreib({ art: Art.Treffer, runde: this.runde.nr, nr, verlust, sturz, x: p.x, y: p.y, z: p.z }));
    this.meldungen.push({ art: 'treffer', ich: true, ort: kopie(p), verlust, sturz, kraft: b.kraft });
  }
}
