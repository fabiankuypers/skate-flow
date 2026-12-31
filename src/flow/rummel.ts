/**
 * src/flow/rummel.ts: Beute, Wunderkisten und die Wahnsinn-Leiste im Fahrkern. Beute gibt Punkte in die laufende Kombo, eine Kiste für
 * ein paar Sekunden einen Effekt, und wenn die Leiste voll ist, dreht die Karte durch: Großereignis und doppelte Punkte.
 * Im normalen Modus bleiben nur Beute an den Leinen, ein wenig Krempel und die Runde.
 * Jedes Großereignis stellt eine Aufgabe (levels/weit/aufgaben.ts): Wer sie schafft, holt die Trophäe, und bis zum Ende zählt alles dreifach.
 * Ubud hat in beiden Modi die Jagd auf die Krone: Bananen locken den König an, Kombos beeindrucken ihn, bis er sie abgibt.
 */
import type { SimEvent } from '../core/events';
import type { Rng } from '../core/rng';
import { TUNING as T } from '../core/tuning';
import { EFFEKT_NAMEN, type AufgabenArt, type EffektId, type SimSnapshot, type Vec3 } from '../core/types';
import type { BuiltLevel } from '../levels/types';
import { ALLES_STROM, AUFGABEN, SOLL } from '../levels/weit/aufgaben';
import { beutezug } from '../levels/weit/beute';
import { weltOf, type Station } from '../levels/weit/runde';
import type { Score } from './score';

const EFFEKTE: readonly EffektId[] = ['mond', 'magnet', 'riese', 'turbo', 'gold'];

export class Rummelplatz {
  private readonly zug;
  private readonly weg: Float64Array;
  /** x und z aller Stücke hintereinander: Fast alle liegen weit weg, und das steht hier ohne Umweg über die Objekte. */
  private readonly orte: Float64Array;
  private readonly kistenWeg: Float64Array;
  private kette = 0;
  private ketteBis = -1;
  private pegel: number;
  private wahnBis = -1;
  /** Nach einer Runde: auch direkt nach dem Ende des letzten Großereignisses wieder voll. */
  private sofort = false;
  private nr: 0 | 1 = 0;
  private effekt: EffektId | null = null;
  private effektBis = -1;
  private naechster: number;
  private readonly stationen: readonly Station[];
  private maske = 0;
  private runden = 0;
  private folgt = 0;
  /** Laufende Kombo: zählt hoch, wenn eine endet. Die Runde am Stück beginnt und endet in derselben. */
  private kombo = 0;
  private ersteKombo = -1;
  /** Jagd auf die Krone: gibt es nur, wo der König der Affen wohnt. */
  private readonly jagd: boolean;
  private bananen = 0;
  private ziel = T.F_KOENIG_BANANEN;
  private koenig = false;
  private eindruck = 0;
  private brauch = T.F_KOENIG_PUNKTE;
  private gewonnen = false;
  private krone: boolean;
  /** Dauer des laufenden Großereignisses in Sekunden. */
  private wahnS = T.F_WAHN_S;
  /** Aufgabe des laufenden Großereignisses, wie weit sie ist und wie leicht sie je nr schon geworden ist. */
  private aufgabe: AufgabenArt | null = null;
  private ist = 0;
  private soll = 1;
  private geschafft = false;
  private readonly leichter: [number, number] = [1, 1];
  private trophaeen: number;
  /** Laufender Sprung: Absprung und höchster Punkt. */
  private flug: { y0: number; hoch: number } | null = null;
  private readonly karte: string;
  private readonly crazy: boolean;
  private readonly score: Score;
  private readonly emit: (e: SimEvent) => void;

  constructor(level: BuiltLevel, score: Score, rng: Rng, emit: (e: SimEvent) => void, crazy = true, krone = false, trophaeen = 0, leer = false) {
    this.crazy = crazy;
    this.karte = level.def.id;
    this.trophaeen = trophaeen;
    this.krone = krone;
    this.zug = beutezug(level, leer ? 'leer' : crazy);
    this.jagd = level.def.id === 'ubud' && this.zug.stuecke.length > 0;
    this.weg = new Float64Array(this.zug.stuecke.length);
    this.orte = Float64Array.from(this.zug.stuecke.flatMap((b) => [b.pos.x, b.pos.z]));
    this.kistenWeg = new Float64Array(this.zug.kisten.length);
    this.stationen = this.zug.stuecke.length > 0 ? weltOf(level.def.id)?.stationen ?? [] : [];
    this.pegel = crazy ? T.F_WAHN_START : 0;
    this.naechster = rng.int(EFFEKTE.length);
    this.score = score;
    this.emit = emit;
    this.nr = this.waehle(0);
  }

  hat(e: EffektId): boolean {
    return this.effekt === e;
  }

  get wahn(): boolean {
    return this.wahnBis >= 0;
  }

  /** Punkte mal. */
  get faktor(): number {
    return (this.wahn ? (this.geschafft ? T.F_AUFGABE_MULT : T.F_WAHN_MULT) : 1) * (this.effekt === 'gold' ? T.F_GOLD_MULT : 1);
  }

  /** Im Großereignis „Alles unter Strom“ zieht jede Schiene auf dieses Tempo. */
  get strom(): number | undefined {
    return this.wahn && ALLES_STROM.has(this.karte) ? T.F_AUFGABE_STROM : undefined;
  }

  /** Welches Großereignis als Nächstes kommt: wunsch, außer nur das andere hat noch eine offene Trophäe. */
  private waehle(wunsch: 0 | 1): 0 | 1 {
    const a = AUFGABEN[this.karte], da = (i: 0 | 1): boolean => a === undefined || (a[i] !== null && a[i] !== 'krone'), offen = (i: 0 | 1): boolean => da(i) && !(this.trophaeen & (1 << i));
    const anders = wunsch === 0 ? 1 : 0;
    return !da(wunsch) || (!offen(wunsch) && offen(anders)) ? anders : wunsch;
  }

  /** Etwas für die laufende Aufgabe geschafft. */
  private zaehle(art: AufgabenArt, q: number, tick: number, pos: Vec3): void {
    if (!this.wahn || this.aufgabe !== art || this.geschafft || q <= 0) return;
    const vorher = this.ist / this.soll;
    this.ist = Math.min(this.soll, this.ist + q);
    if (this.ist >= this.soll) this.schaffe(tick, pos);
    else if (vorher < 0.5 && this.ist / this.soll >= 0.5) this.emit({ type: 'aufgabe', stand: 'halb', tick, nr: this.nr, neu: false, punkte: 0, restS: 0, pos: { ...pos } });
  }

  private schaffe(tick: number, pos: Vec3): void {
    if (!this.wahn || !this.aufgabe || this.geschafft) return;
    this.ist = this.soll;
    this.geschafft = true;
    const neu = !(this.trophaeen & (1 << this.nr));
    this.trophaeen |= 1 << this.nr;
    this.leichter[this.nr] = 1;
    this.score.bonus(T.F_AUFGABE_BONUS);
    this.wahnBis = Math.max(this.wahnBis, tick + T.F_AUFGABE_NACH_S * T.SIM_HZ);
    this.emit({ type: 'aufgabe', stand: 'sieg', tick, nr: this.nr, neu, punkte: T.F_AUFGABE_BONUS, restS: (this.wahnBis - tick) / T.SIM_HZ, pos: { ...pos } });
  }

  /** Ein Gap ist geschafft. */
  gap(tick: number, pos: Vec3): void {
    this.zaehle('gaps', 1, tick, pos);
  }

  /** Aufregung sammeln, Anteil der Leiste. */
  fuelle(q: number): void {
    if (this.crazy && !this.wahn && this.zug.stuecke.length > 0) this.pegel = Math.min(1, this.pegel + q);
  }

  /** Eine Kombo ist gelandet: Der König sieht zu, und die Aufgabe zählt mit. */
  beeindrucke(punkte: number, tick: number, pos: Vec3, hz: number): void {
    this.staune(punkte / this.brauch, tick, pos, hz);
    this.zaehle('kombo', punkte, tick, pos);
  }

  private staune(q: number, tick: number, pos: Vec3, hz: number): void {
    if (!this.koenig || this.gewonnen) return;
    const vorher = this.eindruck;
    this.eindruck = Math.min(1, vorher + q);
    if (this.eindruck >= 1) {
      this.gewonnen = this.krone = true;
      this.score.bonus(T.F_KOENIG_BONUS);
      this.wahnBis = tick + T.F_KOENIG_ABGANG_S * hz;
      this.emit({ type: 'koenig', stand: 'sieg', tick, punkte: T.F_KOENIG_BONUS, pos: { ...pos } });
    } else if (vorher < 0.5 && this.eindruck >= 0.5) this.emit({ type: 'koenig', stand: 'halb', tick, punkte: 0, pos: { ...pos } });
  }

  /** Die Kombo ist zu Ende, gewonnen oder verloren. */
  komboEnde(): void {
    this.kombo += 1;
  }

  /** Gap oder Schleuder geschafft: gehört sie zur Runde? */
  station(id: string, tick: number, pos: Vec3): void {
    const i = this.stationen.findIndex((s) => s.id === id), alle = (1 << this.stationen.length) - 1;
    if (i < 0 || this.maske & (1 << i)) return;
    if (this.maske === 0) this.ersteKombo = this.kombo;
    this.maske |= 1 << i;
    const n = this.stationen.length;
    this.folgt = i;
    do this.folgt = (this.folgt + 1) % n; while (this.maske !== alle && this.maske & (1 << this.folgt));
    const rest = this.stationen.filter((_, j) => !(this.maske & (1 << j))).length;
    this.score.extra(T.F_STATION_PUNKTE);
    this.fuelle(T.F_WAHN_STATION);
    this.emit({ type: 'station', tick, index: i, name: this.stationen[i]!.name, rest, punkte: T.F_STATION_PUNKTE, pos: { ...pos } });
    if (rest > 0) return;
    this.runden += 1;
    this.maske = 0;
    const amStueck = this.ersteKombo === this.kombo, punkte = T.F_RUNDE_PUNKTE * Math.min(5, this.runden) * (amStueck ? T.F_RUNDE_AMSTUECK : 1);
    this.score.extra(punkte);
    this.emit({ type: 'runde', tick, nr: this.runden, amStueck, punkte, pos: { ...pos } });
    if (!this.crazy) return;
    // Läuft schon ein Großereignis, ist seine Aufgabe damit geschafft, und gleich kommt das nächste. Nur der König lässt sich nicht unterbrechen.
    if (!this.wahn) this.pegel = 1;
    else if (!this.koenig) {
      this.schaffe(tick, pos);
      this.wahnBis = tick;
    }
    this.sofort = true;
  }

  /** Eine Himmelsinsel gibt ihre Eigenschaft weiter und frischt sie auf, solange man darauf ist. */
  gib(e: EffektId, tick: number, hz: number, pos: Vec3): void {
    if (this.effekt !== e) {
      if (this.effekt) this.emit({ type: 'effektEnde', tick, effekt: this.effekt });
      this.effekt = e;
      this.emit({ type: 'kiste', tick, effekt: e, name: EFFEKT_NAMEN[e], dauerS: T.F_INSEL_NACH_S, pos: { ...pos } });
    }
    this.effektBis = Math.max(this.effektBis, tick + T.F_INSEL_NACH_S * hz);
  }

  /** Für Proben: Leiste sofort voll. */
  voll(koenig = false): void {
    if (koenig && this.jagd) this.bananen = this.ziel; else if (this.crazy) this.pegel = 1;
  }

  private beginne(nr: 0 | 1, s: number, tick: number, hz: number, pos: Vec3): void {
    this.nr = nr;
    this.wahnS = s;
    this.wahnBis = tick + s * hz;
    const a = AUFGABEN[this.karte]?.[nr];
    this.aufgabe = a && a !== 'krone' ? a : null;
    this.ist = 0;
    this.geschafft = false;
    const roh = this.aufgabe ? SOLL[this.aufgabe]() * this.leichter[nr] : 1, stufe = this.aufgabe === 'kombo' ? 1000 : this.aufgabe === 'gaps' ? 1 : 5;
    this.soll = Math.max(stufe, Math.round(roh / stufe) * stufe);
    this.emit({ type: 'wahnStart', tick, nr, dauerS: s, ...(this.aufgabe ? { soll: this.soll } : {}), pos: { ...pos } });
  }

  step(tick: number, hz: number, pos: Vec3, speed: number, alive: boolean, lage: 'luft' | 'schiene' | null = null): void {
    if (this.zug.stuecke.length === 0) return;
    // Flughöhe zählt erst mit der sicheren Landung, Grindmeter sofort.
    if (lage === 'luft') this.flug = { y0: this.flug?.y0 ?? pos.y, hoch: Math.max(this.flug?.hoch ?? pos.y, pos.y) };
    else if (this.flug) {
      if (alive) this.zaehle('luft', this.flug.hoch - this.flug.y0, tick, pos);
      this.flug = null;
    }
    if (lage === 'schiene') this.zaehle('grind', speed / hz, tick, pos);
    const magnet = this.effekt === 'magnet', riese = this.effekt === 'riese';
    const rs = magnet ? T.F_MAGNET_R : riese ? T.F_BEUTE_R * 2 : T.F_BEUTE_R, rk = riese ? T.F_KREMPEL_R * 2.6 : T.F_KREMPEL_R;
    if (tick > this.ketteBis) this.kette = 0;
    const orte = this.orte, weit = Math.max(rs * rs, rk * rk);
    this.zug.stuecke.forEach((b, i) => {
      const wx = orte[2 * i]! - pos.x, wz = orte[2 * i + 1]! - pos.z;
      if (wx * wx + wz * wz > weit || this.weg[i]! > tick) return;
      const s = b.art === 'stueck', r = s ? rs : rk, dx = b.pos.x - pos.x, dz = b.pos.z - pos.z, dy = b.pos.y - pos.y - (s ? 0.9 : 0);
      if (dx * dx + dz * dz > r * r || Math.abs(dy) > (s ? Math.max(1.5, r * 0.8) : riese ? 2.5 : 1.1) || !alive) return;
      if (!s && speed < 2) return;
      this.nimm(i, tick, hz, speed, pos);
    });
    this.zug.kisten.forEach((k, i) => {
      if (this.kistenWeg[i]! > tick || !alive || Math.hypot(k.x - pos.x, k.z - pos.z) > T.F_KISTE_R || Math.abs(k.y + T.F_KISTE_HOCH - pos.y - 1) > 0.95) return;
      this.kistenWeg[i] = tick + T.F_KISTE_WIEDER_S * hz;
      if (this.effekt) this.emit({ type: 'effektEnde', tick, effekt: this.effekt });
      this.effekt = EFFEKTE[this.naechster % EFFEKTE.length]!;
      this.naechster += 1;
      this.effektBis = tick + T.F_EFFEKT_S * hz;
      this.fuelle(T.F_WAHN_KISTE);
      this.emit({ type: 'kiste', tick, effekt: this.effekt, name: EFFEKT_NAMEN[this.effekt], dauerS: T.F_EFFEKT_S, pos: { ...k } });
    });
    if (this.effekt && tick >= this.effektBis) {
      this.emit({ type: 'effektEnde', tick, effekt: this.effekt });
      this.effekt = null;
    }
    if (this.wahn && tick >= this.wahnBis) {
      this.wahnBis = -1;
      this.emit({ type: 'wahnEnde', tick });
      if (this.koenig) {
        if (!this.gewonnen) this.emit({ type: 'koenig', stand: 'weg', tick, punkte: 0, pos: { ...pos } });
        this.ziel = this.gewonnen ? T.F_KOENIG_BANANEN : T.F_KOENIG_NOCHMAL;
        this.brauch = this.gewonnen ? T.F_KOENIG_PUNKTE : this.brauch * T.F_KOENIG_LEICHTER;
        this.koenig = this.gewonnen = false;
        this.bananen = this.eindruck = 0;
        if (this.sofort) this.pegel = 1;
      } else {
        if (this.aufgabe && !this.geschafft) {
          this.leichter[this.nr] *= T.F_AUFGABE_LEICHTER;
          this.emit({ type: 'aufgabe', stand: 'weg', tick, nr: this.nr, neu: false, punkte: 0, restS: 0, pos: { ...pos } });
        }
        this.pegel = this.sofort ? 1 : 0;
        this.nr = this.waehle(this.nr === 0 ? 1 : 0);
      }
    } else if (!this.wahn && alive && this.jagd && this.bananen >= this.ziel) {
      this.koenig = true;
      this.beginne(0, T.F_KOENIG_S, tick, hz, pos);
    } else if (!this.wahn && this.pegel >= 1 && alive) {
      this.sofort = false;
      this.beginne(this.waehle(this.nr), T.F_WAHN_S, tick, hz, pos);
    }
  }

  /** Zu Fuß mit dem Brett zugeschlagen: Aller Krempel vor ihm in Reichweite fliegt davon. true = etwas getroffen. */
  schlage(tick: number, hz: number, pos: Vec3, dir: Vec3): boolean {
    let traf = false;
    const cos = Math.cos((T.F_SCHLAG_GRAD * Math.PI) / 180), l = Math.hypot(dir.x, dir.z) || 1;
    this.zug.stuecke.forEach((b, i) => {
      const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z, d = Math.hypot(dx, dz);
      if (b.art !== 'krempel' || this.weg[i]! > tick || d > T.F_SCHLAG_M || Math.abs(b.pos.y - pos.y) > 1.1) return;
      if (d > 0.4 && (dx * dir.x + dz * dir.z) / (d * l) < cos) return;
      this.nimm(i, tick, hz, T.F_SCHLAG_TEMPO, pos);
      traf = true;
    });
    return traf;
  }

  /** Stück i ist eingesammelt oder weggeräumt: Kette, Punkte, Leiste und Meldung. */
  private nimm(i: number, tick: number, hz: number, speed: number, pos: Vec3): void {
    const b = this.zug.stuecke[i]!, s = b.art === 'stueck';
    this.weg[i] = tick + T.F_BEUTE_WIEDER_S * hz;
    this.kette += 1;
    this.ketteBis = tick + T.F_KETTE_S * hz;
    const punkte = s ? T.F_BEUTE_PUNKTE * Math.min(10, this.kette) : T.F_KREMPEL_PUNKTE;
    this.score.extra(punkte);
    this.fuelle(s ? T.F_WAHN_BEUTE : T.F_WAHN_KREMPEL);
    if (s && this.jagd) { if (this.koenig) this.staune(T.F_KOENIG_BANANE, tick, pos, hz); else this.bananen = Math.min(this.ziel, this.bananen + 1); }
    this.emit({ type: 'beute', tick, art: b.art, index: i, kette: this.kette, punkte, speed, pos: { ...b.pos } });
  }

  view(tick: number, hz: number): Pick<SimSnapshot, 'wahn' | 'koenig' | 'runde' | 'effekt' | 'beute' | 'kisten'> {
    if (this.zug.stuecke.length === 0) return this.krone ? { koenig: { bananen: 0, ziel: 0, laeuft: false, eindruck: 0, krone: true } } : {};
    return {
      ...(this.crazy || this.wahn ? { wahn: { pegel: this.wahn ? 1 : this.pegel, nr: this.nr, rest: this.wahn ? Math.max(0, (this.wahnBis - tick) / (this.wahnS * hz)) : null, dauerS: this.wahnS } } : {}),
      ...(this.jagd || this.krone ? { koenig: { bananen: this.bananen, ziel: this.jagd ? this.ziel : 0, laeuft: this.koenig, eindruck: this.eindruck, krone: this.krone } } : {}),
      ...(this.wahn && this.aufgabe ? { aufgabe: { art: this.aufgabe, ist: this.ist, soll: this.soll, geschafft: this.geschafft } } : {}),
      ...(this.stationen.length ? { runde: { nr: this.runden, maske: this.maske, naechste: this.folgt } } : {}),
      ...(this.effekt ? { effekt: { id: this.effekt, rest: Math.max(0, (this.effektBis - tick) / (T.F_EFFEKT_S * hz)) } } : {}),
      beute: this.weg, kisten: this.kistenWeg,
    };
  }
}
