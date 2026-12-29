/**
 * src/turnier/gegner.ts: ein Gegner auf einer aufgenommenen Linie (linien.ts). Er fährt sie wie aufgenommen, macht aber jedes Mal andere Flips
 * und Grabs und stürzt so oft, wie es zu ihm passt. Seine Punktzahl steht vor dem Lauf fest (Ziehung aus seiner Spanne); eine stille
 * Vorfahrt zählt, wo er seine Kombos landet, und verteilt die Punkte darauf. Auf den Spieler reagiert er nicht.
 */
import { restSnapshot } from '../core/mock';
import { slerpQuat } from '../core/math';
import { createRng, type Rng } from '../core/rng';
import { TUNING as T } from '../core/tuning';
import type { BaseTrickId, FlipId, GrabId, MapId, PoseId, RailKind, SimSnapshot, SkaterSnapshot, SkaterStateName, Vec3 } from '../core/types';
import { TRICK_LIST } from '../data/tricks';
import type { Hausregel } from './regeln';
import { LINIEN_HZ, MERK, type Linie, type Linien, type Moment } from './linien';
import type { Fahrer, Stufe } from './typen';
import { STILE, TURNIER as W } from './werte';

const FLIPS = TRICK_LIST.filter((t) => t.category === 'flip').map((t) => t.id) as readonly FlipId[], GRABS = TRICK_LIST.filter((t) => t.category === 'grab').map((t) => t.id) as readonly GrabId[];
const BODEN: ReadonlySet<string> = new Set(['Grounded', 'Crouch', 'Manual', 'LandWindow', 'RevertWindow', 'Bail', 'GetUp']);
/** Die letzten Bilder vor der Naht gleiten weich in den Anfang hinüber. */
const NAHT_WEICH = 15;
/** So viele Kombos braucht er mindestens für seine volle Punktzahl. */
const VOLL_AB = 3;

export type GegnerTat = { readonly art: 'bank'; readonly punkte: number; readonly pos: Vec3 } | { readonly art: 'sturz' | 'platsch'; readonly pos: Vec3 };
export interface GegnerPlan {
  readonly karte: MapId;
  readonly linien: Linien;
  readonly linie: Linie;
  readonly ab: number;
  readonly fahrer: Fahrer;
  readonly stufe: Stufe;
  readonly sichererStart?:boolean;
  readonly zweiteLinie?: Linie;
  readonly zielpunkte?: boolean;
  readonly punkte: number;
  readonly dauerS: number;
  readonly seed: number;
  readonly regel: Hausregel;
}

const mix = (a: number, b: number, f: number): number => a + (b - a) * f;

export class Gegner {
  readonly fahrer: Fahrer;
  punkte = 0;
  private readonly plan: GegnerPlan;
  private l: Linie;
  private wechsel?: {ort:Vec3; tick:number};
  private momente: ReadonlyMap<number, Moment>;
  private rng!: Rng;
  private f = 0;
  private alt = -1;
  private tick = 0;
  private phase: 'fahrt' | 'sturz' | 'auf' | 'weg' = 'fahrt';
  private seit = 0;
  private rate = 0;
  private topf = 0;
  private bankAb = 0;
  private willSturz = false;
  private runde = 0;
  /** Punkte je Einheit Kombowert, aus der Vorfahrt. */
  private kurs = 0;
  /** Zuletzt gezählter Boden: Beginn des laufenden Sprungs (für die Trickwahl). */
  private sprung = 0;

  constructor(plan: GegnerPlan, vorfahrt?: (p:Vec3)=>void) {
    this.plan = plan;
    this.fahrer = plan.fahrer;
    this.l = plan.linie;
    this.momente = new Map();
    this.anfang();
    let summe = 0, zahl = 0;
    let ort=this.pos;
    for (let i = 0; i < plan.dauerS * T.SIM_HZ; i++) {
      if(vorfahrt){
        if(this.phase==='fahrt')ort=this.pos;
        vorfahrt(ort);
      }
      for (const t of this.schritt()) if (t.art === 'bank') { summe += t.punkte; zahl += 1; }
    }
    vorfahrt?.(this.pos);
    this.kurs = summe > 0 ? (plan.punkte * (plan.zielpunkte ? 1 : Math.min(1, zahl / VOLL_AB))) / summe : 0;
    this.anfang();
  }

  private anfang(): void {
    this.rng = createRng(this.plan.seed);
    this.wechsel = undefined;
    this.l = this.plan.linie;
    this.momente = new Map(this.l.momente.map(m=>[m.i,m]));
    this.f = this.plan.ab;
    this.alt = this.plan.ab;
    this.tick = this.runde = 0;
    this.phase = 'fahrt';
    this.seit = this.topf = this.punkte = 0;
    this.rate = 0.05;
    this.willSturz = false;
    this.naechsteBank();
  }

  private naechsteBank(): void {
    const s = STILE[this.fahrer.stil];
    this.bankAb = this.tick + (60 / s.kombos) * this.rng.range(0.55, 1.35) * T.SIM_HZ;
    // Die Gegner mit festem Punktebereich landen die erste Kombo spätestens beim nächsten
    // geeigneten Trick nach einem Drittel der Zeit. Spätere Landungen folgen ihrem Stil.
    if(this.plan.zielpunkte && !this.tick)this.bankAb=Math.min(this.bankAb,this.plan.dauerS*T.SIM_HZ/3);
    this.willSturz = this.rng.next() < s.sturz[this.plan.stufe] && !(this.plan.sichererStart && this.tick===0);
  }

  get pos(): Vec3 {
    return this.ort(this.f);
  }
  /** Unter Wasser oder gerade wieder aufgetaucht: nicht zu sehen. */
  get sichtbar(): boolean {
    return this.phase !== 'weg';
  }

  private ort(f: number): Vec3 {
    const { s, n, naht } = this.l, i = Math.min(n - 1, Math.floor(f)), a = f - i, j = i + 1 >= n ? naht : i + 1, w = Math.max(0, (f - (n - 1 - NAHT_WEICH)) / NAHT_WEICH);
    const eins = (c: Int16Array): number => {
      if (w <= 0) return mix(c[i]!, c[j]!, a) / 100;
      const versatz = c[naht]! - c[n - 1]!;
      return (mix(c[i]!, i + 1 >= n ? c[n - 1]! : c[j]!, a) + versatz * Math.min(1, w)) / 100;
    };
    const p = { x: eins(s.x), y: eins(s.y), z: eins(s.z) };
    if (!this.wechsel) return p;
    const u = Math.min(1, (this.tick-this.wechsel.tick)/(2*T.SIM_HZ)), a0 = this.wechsel.ort;
    return {x:mix(a0.x,p.x,u),y:mix(a0.y,p.y,u),z:mix(a0.z,p.z,u)};

  }

  /** Nächstes trockenes Stück voraus, auf dem man zwei Sekunden rollen kann. */
  private trocken(wasser: number): number {
    const { s, n } = this.l, z = this.plan.linien.woerter.zustand;
    let best = -1, laenge = 0;
    for (let k = 8; k < n; k++) {
      const i = (Math.floor(this.f) + k) % n;
      if (!BODEN.has(z[s.zustand[i]! - 1]!)) continue;
      let d = 0;
      while (d < LINIEN_HZ * 4 && s.y[(i + d) % n]! / 100 > wasser + W.TROCKEN_M) d++;
      if (d > laenge) { laenge = d; best = i; }
      if (d >= LINIEN_HZ * 4) return i;
    }
    return best < 0 ? Math.floor(this.f) : best;
  }

  /** Ein Tick (120 Hz). Liefert, was dabei passiert ist. */
  schritt(): GegnerTat[] {
    const D = 1 / T.SIM_HZ, s = this.tick * D, { regel } = this.plan, aus: GegnerTat[] = [];
    // Val fährt aus dem äußeren Ring in die nächste Spur am Brunnen.
    const ziel = this.plan.zweiteLinie;
    if (ziel && this.tick === this.plan.dauerS * T.SIM_HZ / 2) {
      const o = this.pos;
      this.wechsel = {ort:o, tick:this.tick};
      this.l = ziel;
      this.momente = new Map(ziel.momente.map(m=>[m.i,m]));
      const abstand = (i:number)=>Math.hypot(ziel.s.x[i]! / 100-o.x,ziel.s.z[i]! / 100-o.z);
      this.alt = this.f = ziel.s.x.reduce((beste,_,i)=>abstand(i)<abstand(beste)?i:beste,0);
    }
    this.tick += 1;
    this.seit += D;
    if (this.phase === 'sturz') {
      this.rate = Math.max(0, 1 - this.seit / W.STURZ_BREMS_S);
      if (this.seit >= W.STURZ_BREMS_S + W.STURZ_LIEGT_S) { this.phase = 'auf'; this.seit = 0; }
    } else if (this.phase === 'auf') {
      this.rate = 0;
      if (this.seit >= T.F_GETUP_S) { this.phase = 'fahrt'; this.seit = 0; this.rate = 0.05; }
    } else if (this.phase === 'weg') {
      this.rate = 0;
      if (this.seit >= W.PLATSCH_S) { this.f = this.alt = this.trocken(regel.wasser(s) ?? -99); this.phase = 'fahrt'; this.seit = 0; this.rate = 0.05; }
    } else this.rate = Math.min(1, this.rate + D / W.ANLAUF_S);

    this.f += this.rate * LINIEN_HZ * D;
    if (this.f >= this.l.n) { this.f = this.l.naht + (this.f - this.l.n); this.alt = this.l.naht - 1; this.runde += 1; }
    const p = this.pos, wasser = regel.wasser(s);
    if (this.phase !== 'weg' && wasser !== null && p.y < wasser - W.WATEN_M) {
      this.phase = 'weg';
      this.seit = this.topf = 0;
      // Danach holt er die verlorene Kombo gleich nach.
      this.bankAb = Math.min(this.bankAb, this.tick + (W.PLATSCH_S + 2.5) * T.SIM_HZ);
      aus.push({ art: 'platsch', pos: p });
      return aus;
    }
    for (const i = Math.floor(this.f); this.alt < i;) {
      this.alt += 1;
      const m = this.momente.get(this.alt);
      // Die Fahrt läuft beim Ausrollen weiter. Nach der Schlusssekunde bleibt der Punktestand stehen.
      if (!m || this.phase !== 'fahrt' || this.tick > this.plan.dauerS * T.SIM_HZ) continue;
      if (regel.zaehlt(s, p)) this.topf += Math.sqrt(m.wert);
      if (this.tick < this.bankAb || this.topf <= 0) continue;
      if (this.willSturz) {
        // Hier ist kein Platz zum Stürzen: Die Kombo läuft weiter bis zur nächsten Landung.
        if (!m.sturz) continue;
        this.phase = 'sturz';
        this.seit = this.topf = 0;
        aus.push({ art: 'sturz', pos: p });
      } else {
        const punkte = this.kurs === 0 ? this.topf : Math.round((this.topf * this.kurs) / 10) * 10;
        this.punkte += punkte;
        this.topf = 0;
        aus.push({ art: 'bank', punkte, pos: p });
      }
      this.naechsteBank();
    }
    return aus;
  }

  /** Wahl für den laufenden Sprung: gleiche Stelle, andere Runde oder anderer Lauf, anderer Trick. */
  private wahl<A>(liste: readonly A[]): A {
    const h = Math.sin(this.sprung * 12.9898 + this.runde * 78.233 + this.plan.seed * 0.137) * 43758.5453;
    return liste[Math.floor((h - Math.floor(h)) * liste.length) % liste.length]!;
  }

  /** Das Bild für skaterView, dieselbe Form wie aus dem Fahrkern. */
  bild(): SimSnapshot {
    const { s, n, naht } = this.l, w = this.plan.linien.woerter, i = Math.min(n - 1, Math.floor(this.f)), a = this.f - i, j = i + 1 >= n ? naht : i + 1;
    const wort = <A extends string>(l: readonly string[], v: number): A | null => (v > 0 ? (l[v - 1] as A) : null), q = (k: number): { x: number; y: number; z: number; w: number } => ({ x: s.qx[k]! / 1e4, y: s.qy[k]! / 1e4, z: s.qz[k]! / 1e4, w: s.qw[k]! / 1e4 });
    const pos = this.ort(this.f), vor = this.ort(Math.min(n - 1, i + 1)), hin = this.ort(i), tempo = (i + 1 >= n ? 0 : LINIEN_HZ) * this.rate, vel = { x: (vor.x - hin.x) * tempo, y: (vor.y - hin.y) * tempo, z: (vor.z - hin.z) * tempo }, speed = Math.hypot(vel.x, vel.y, vel.z);
    let zustand = wort<SkaterStateName>(w.zustand, s.zustand[i]!) ?? 'Grounded', haltung = wort<PoseId>(w.haltung, s.haltung[i]!) ?? 'roll', art = wort<BaseTrickId>(w.art, s.art[i]!);
    const gleich = s.haltung[i] === s.haltung[j] && s.art[i] === s.art[j], phase = (c: Int16Array): number => (gleich && Math.abs(c[j]! - c[i]!) < 500 ? mix(c[i]!, c[j]!, a) : c[i]!) / 1000;
    let flip = wort<FlipId>(w.flip, s.flip[i]!), grab = wort<GrabId>(w.grab, s.grab[i]!), pp = phase(s.phase), bail: SkaterSnapshot['bail'] = null;
    if (zustand !== 'Air') this.sprung = i;
    if (flip) { const neu = this.wahl(FLIPS); if (art === flip) art = neu; flip = neu; }
    if (grab) { const neu = this.wahl(GRABS); if (haltung === 'grab') art = neu; grab = neu; }
    if (this.phase === 'sturz') { zustand = 'Bail'; haltung = 'bail'; art = null; pp = Math.min(1, this.seit / (W.STURZ_BREMS_S + W.STURZ_LIEGT_S)); bail = { phase: 'tumble', t: pp }; flip = grab = null; }
    else if (this.phase === 'auf') { zustand = 'GetUp'; haltung = 'getup'; art = null; pp = Math.min(1, this.seit / T.F_GETUP_S); bail = { phase: 'getup', t: pp }; flip = grab = null; }
    else if (this.rate < 0.9 && BODEN.has(zustand)) { zustand = 'Grounded'; haltung = 'push'; art = null; pp = (this.seit * 1.4) % 1; }
    const merk = s.merk[i]!, blick = s.blick[i]! / 1e4, brett = s.brett[i]! / 2e4, rot = slerpQuat(q(i), q(j), a), vorn = { x: Math.sin(blick), y: 0, z: -Math.cos(blick) }, schiene = wort<RailKind>(w.schiene, s.schiene[i]!), kontakt = (merk & MERK.kontakt) !== 0;
    const up = { x: 2 * (rot.x * rot.y - rot.w * rot.z), y: 1 - 2 * (rot.x * rot.x + rot.z * rot.z), z: 2 * (rot.y * rot.z + rot.w * rot.x) };
    const skater: SkaterSnapshot = {
      pos, rot, vel, speed, speedRatio: speed / T.F_VMAX_SOFT, speedTier: 'cruise', forward: vorn, up, state: zustand, stateTicks: 0, stance: 'regular', fakie: (merk & MERK.fakie) !== 0, pumping: false, crouchCharge: s.hocke[i]! / 1000,
      boardRel: { x: 0, y: Math.sin(brett), z: 0, w: Math.cos(brett) }, trickId: null, flipId: flip, flipPhase: flip ? phase(s.flipPhase) : 0, grabId: grab, pose: haltung, poseVariant: art, posePhase: Math.max(0, Math.min(1, pp)), airYawDeg: s.luftdreh[i]!,
      grind: schiene && zustand === 'Grind' ? { type: (art ?? 'fifty_fifty') as never, railId: '', railKind: schiene, contact: pos, tangent: vorn, distanceM: 0 } : null,
      contactPoint: kontakt ? pos : null, surface: merk & MERK.boden ? { surfaceId: '', normal: { x: s.nx[i]! / 1000, y: s.ny[i]! / 1000, z: s.nz[i]! / 1000 }, flags: { slopeDeg: 0 } as never } : null, bail,
    };
    const r = restSnapshot(this.plan.karte), l = Math.hypot(vel.x, vel.z);
    return { ...r, tick: this.tick, simTime: this.tick / T.SIM_HZ, skater, camera: { ...r.camera, lookAhead: { x: pos.x + vorn.x * 6, y: pos.y, z: pos.z + vorn.z * 6 }, heading: l > 0.3 ? { x: vel.x / l, y: 0, z: vel.z / l } : vorn } };
  }
}
