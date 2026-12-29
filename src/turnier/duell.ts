/**
 * src/turnier/duell.ts: ein Lauf im Turnier neben dem Fahrkern. Hier leben Hausregel, Gegner, Aufmerksamkeit des Publikums und der Moment.
 * Läuft im selben Takt wie der Fahrkern (120 Hz) und kennt kein Bild. Der Fahrkern fragt nur `welt` (WeltRegel in sim/types.ts).
 */
import type { SimEvent } from '../core/events';
import { createRng } from '../core/rng';
import { TUNING as T } from '../core/tuning';
import type { SimSnapshot, Vec3 } from '../core/types';
import type { SkaterWorld, WeltRegel } from '../sim/types';
import { fahrer } from './fahrer';
import { Gegner } from './gegner';
import { LINIEN_HZ, type Linie, type Linien } from './linien';
import { MODULE, mitBereich, type Hausregel, type Licht } from './regeln';
import type { LaufPlan } from './typen';
import { SPANNE, TURNIER as W, WASSER } from './werte';

export type Meldung =
  | { readonly art: 'gegnerBank'; readonly punkte: number }
  | { readonly art: 'gegnerSturz' | 'gegnerPlatsch' | 'moment' | 'momentEnde' | 'geklaut' };
export interface DuellStand {
  readonly plan: LaufPlan;
  readonly gegnerPunkte: number;
  /** Anteil des Publikums, der auf den Spieler und auf den Gegner schaut, 0 bis 1. */
  readonly aufSpieler: number;
  readonly aufGegner: number;
  /** Restzeit des Moments 0 bis 1, null = läuft nicht. */
  readonly moment: number | null;
  readonly vorschau?:Licht|null;
  readonly lenkziel?:Licht|null;
  readonly wasser: number | null;
  readonly licht: Licht | null;
  /** Zählt gerade, was der Spieler macht? */
  readonly zaehlt: boolean;
}

const ORT = (l: Linie, i: number): Vec3 => ({ x: l.s.x[i]! / 100, y: l.s.y[i]! / 100, z: l.s.z[i]! / 100 });
const BODEN = (li: Linien, l: Linie, i: number): boolean => { const z = li.woerter.zustand[l.s.zustand[i]! - 1]; return (z === 'Manual' || z === 'Crouch' || z === 'Grounded' || z === 'LandWindow') && l.s.ny[i]! > 985; };

/** Startplätze auf einer Linie: ebener Boden, danach mindestens so viele Sekunden geradeaus rollen. */
function startplatz(li: Linien, l: Linie, wahl: number, trockenAb: number): number {
  const gut: number[] = [];
  for (const mindest of [1.2, 0.8, 0.4]) {
    const n = Math.round(mindest * LINIEN_HZ);
    for (let i = 0; i + n < l.n; i++) { let ok = l.s.y[i]! / 100 > trockenAb; for (let k = 0; ok && k < n; k++) ok = BODEN(li, l, i + k); if (ok) { gut.push(i); i += n; } }
    if (gut.length) break;
  }
  return gut[Math.floor(wahl * gut.length) % Math.max(1, gut.length)] ?? 0;
}

/** Bei steigendem Wasser nur die beiden Linien, die am Ende am seltensten hineinführen. Sonst jede. */
function waehleLinie(li: Linien, w: readonly [number, number] | undefined, druck: number, wahl: number): Linie {
  if (!w) return li.linien[Math.floor(wahl * li.linien.length)]!;
  const hoch = (w[0] + (w[1] - w[0]) * druck - W.WATEN_M) * 100;
  const nass = li.linien.map((l) => { let n = 0; for (let i = 0; i < l.n; i++) if (l.s.y[i]! < hoch) n += i > 0 && l.s.y[i - 1]! < hoch ? 0.01 : 1; return { l, n: n / l.n }; }).sort((a, b) => a.n - b.n);
  // Eine ganz trockene Linie schlägt jede andere.
  return nass[nass[0]!.n === 0 && nass[1] && nass[1].n > 0 ? 0 : Math.floor(wahl * Math.min(2, nass.length))]!.l;
}

/** Neben den Gegner, nicht in ihn hinein: der erste Platz, auf dem fester Boden liegt. */
export function stelleHin(world: SkaterWorld, duell: DuellLauf): void {
  const { pos: p, dir: d } = duell.start;
  for (const q of duell.gegner && !duell.plan.runde.start ? [1.7, -1.7, 1.2, -1.2, 0] : [0]) {
    world.teleport({ x: p.x - d.z * q, y: p.y, z: p.z + d.x * q }, d, 0);
    if (world.snapshot.skater.surface && Math.abs(world.snapshot.skater.pos.y - p.y) < 0.25) break;
  }
}

export class DuellLauf {
  readonly plan: LaufPlan;
  readonly regel: Hausregel;
  readonly gegner: Gegner | null;
  readonly start: { readonly pos: Vec3; readonly dir: Vec3 };
  readonly welt: WeltRegel;
  private readonly li: Linien;
  private tick = 0;
  private auf: number;
  private aufG = 0;
  private readonly grund: number;
  private momentBis = -1;
  private momentWar = false;
  private hier = true;
  /** Spuren beider Fahrer, viermal je Sekunde: Zeit und Ort. */
  private readonly spurS: { t: number; p: Vec3 }[] = [];
  private readonly spurG: { t: number; p: Vec3 }[] = [];
  private gBank: { t: number; punkte: number; ab: number } | null = null;
  private gAlt = 0;

  constructor(plan: LaufPlan, linien: Linien, status: number) {
    this.plan = plan;
    this.li = linien;
    const { runde: r } = plan, rng = createRng(plan.seed);
    const druck = r.druck[Math.min(plan.durchgang, r.druck.length - 1)] ?? [0, 0];
    const fahrt=r.lichtfahrt?.[0], zweite=r.lichtfahrt?.[1], start=r.start;
    const vorgabe = linien.linien.find((l) => l.name === (fahrt?.linie??r.linie));
    const linie = vorgabe || waehleLinie(linien, r.regel === 'wasser' ? WASSER[plan.karte] : undefined, druck[1], rng.next());
    const vorab = MODULE[r.regel]({ karte: plan.karte, druck, dauerS: r.dauerS, linie, ab: 0 });
    let ab: number;
    if (r.gegner && start) {
      // Der Boss startet etwas vor dem Spieler auf seiner eigenen Fahrspur.
      const { pos, dir } = start, m = r.versatz ?? 0;
      const x = pos.x + dir.x * m, z = pos.z + dir.z * m;
      const distanz = (i: number): number => Math.hypot(linie.s.x[i]! / 100 - x, linie.s.z[i]! / 100 - z);
      ab = linie.s.x.reduce((beste, _, i) => distanz(i) < distanz(beste) ? i : beste, 0);
    } else {
      ab = startplatz(linien, linie, rng.next(), (vorab.wasser(0) ?? -99) + W.TROCKEN_M);
    }
    // Die ohnehin nötige Vorfahrt des Gegners liefert die gesamte Spur inklusive Sturzpausen.
    const spur:Vec3[]=[];
    const licht=(s:number):Licht=>({...spur[Math.min(spur.length-1,Math.max(0,Math.round(s*T.SIM_HZ)))]!,r:fahrt!.radius+((zweite?.radius??fahrt!.radius)-fahrt!.radius)*Math.min(1,Math.max(0,(s-r.dauerS/2)/2))});
    this.regel = fahrt ? {
      art:'licht',licht,wasser:()=>null,
      zaehlt:(s,p)=>{const l=licht(s);return Math.hypot(l.x-p.x,l.z-p.z)<=l.r;}
    } : mitBereich(MODULE[r.regel]({ karte: plan.karte, druck, dauerS: r.dauerS, linie, ab }), r.bereich);
    const p = ORT(linie, ab), b = linie.s.blick[ab]! / 1e4;
    this.start = start ?? { pos: p, dir: { x: Math.sin(b), y: 0, z: -Math.cos(b) } };
    this.gegner = plan.gegner ? new Gegner({ zielpunkte:!!r.punktebereich&&plan.karte!=="westside", zweiteLinie:zweite?linien.linien.find(l=>l.name===zweite.linie):undefined, sichererStart:!!r.gegner || (!!r.start&&r.id==='halb'), karte: plan.karte, linien, linie, ab, fahrer: fahrer(plan.gegner.id), stufe: plan.stufe, punkte: plan.gegner.punkte, dauerS: r.dauerS, seed: rng.int(1e9), regel: this.regel }, fahrt ? p=>{spur.push(p);} : undefined) : null;
    this.grund = W.STATUS_AUF[Math.max(0, Math.min(W.STATUS_AUF.length - 1, status))]!;
    this.auf = this.grund;
    this.aufG = this.gegner ? Math.min(1 - this.auf, 0.3 + 0.5 * this.gegner.fahrer.staerke) : 0;
    this.welt = {
      ...(plan.karte==='stahlwerk'&&r.gegner ? {werk:'finale' as const}:{}),
      zaehlt: (t, pos) => this.regel.zaehlt(t / T.SIM_HZ, pos),
      faktor: (t) => (t < this.momentBis ? W.MOMENT_MULT : 1),
      wasser: (t) => this.regel.wasser(t / T.SIM_HZ),
      watenM: W.WATEN_M,
      trocken: (t, pos) => this.trocken(t / T.SIM_HZ, pos),
    };
  }

  /** Der nächste trockene Platz auf einer der Linien: Dorthin kommt, wer ins Wasser gefallen ist. */
  private trocken(s: number, von: Vec3): { pos: Vec3; dir: Vec3 } {
    // Auch in ein paar Sekunden noch trocken
    const w = (this.regel.wasser(s + 6) ?? -99) + W.TROCKEN_M;
    let best: { pos: Vec3; dir: Vec3 } = this.start, wert = Infinity;
    for (const l of this.li.linien) for (let i = l.n - LINIEN_HZ, frei = 0; i >= 0; i -= 6) {
      const p = ORT(l, i);
      // Von hinten gezählt: So lange geht es von hier aus trocken weiter. Wer gleich wieder ins Wasser rollt, steht am falschen Platz.
      frei = p.y < w ? 0 : Math.min(LINIEN_HZ * 4, frei + 6);
      if (frei === 0 || !BODEN(this.li, l, i) || !BODEN(this.li, l, i + 12)) continue;
      const d = Math.hypot(p.x - von.x, (p.y - von.y) * 0.5, p.z - von.z) + (LINIEN_HZ * 4 - frei) * 0.4;
      if (d < wert) { wert = d; const b = l.s.blick[i]! / 1e4; best = { pos: p, dir: { x: Math.sin(b), y: 0, z: -Math.cos(b) } }; }
    }
    return best;
  }

  get stand(): DuellStand {
    const s = this.tick / T.SIM_HZ;
    return {
      plan: this.plan, gegnerPunkte: this.gegner?.punkte ?? 0, aufSpieler: this.auf, aufGegner: this.aufG, moment: this.tick < this.momentBis ? (this.momentBis - this.tick) / (W.MOMENT_S * T.SIM_HZ) : null,
      wasser: this.regel.wasser(s), licht: this.regel.licht(s), lenkziel:this.plan.runde.lichtfahrt?this.regel.licht(s+T.STORY_PFEIL_S):null, vorschau:this.plan.runde.lichtfahrt?this.regel.licht(s+T.STORY_VORLICHT_S):null, zaehlt: this.hier,
    };
  }

  /** Nach jedem Tick des Fahrkerns. */
  schritt(ereignisse: readonly SimEvent[], bild: SimSnapshot): Meldung[] {
    const aus: Meldung[] = [], t = this.tick, s = t / T.SIM_HZ, p = bild.skater.pos;
    this.hier = this.regel.zaehlt(s, p);
    if (t % (T.SIM_HZ / 4) === 0) {
      this.spurS.push({ t, p });
      if (this.gegner?.sichtbar) this.spurG.push({ t, p: this.gegner.pos });
      while (this.spurS.length > 160) this.spurS.shift();
      while (this.spurG.length > 160) this.spurG.shift();
    }

    // Nach dem Ende der Uhr fährt der Gegner nur noch aus.
    if (this.gegner) for (const e of this.gegner.schritt()) {
      if (s >= this.plan.runde.dauerS) continue;
      if (e.art === 'bank') {
        this.gBank = { t, punkte: e.punkte, ab: this.gAlt };
        this.gAlt = t;
        this.zieh('gegner', 0.5 * Math.sqrt(Math.min(1, e.punkte / Math.max(1, this.plan.gegner!.punkte) * 3)));
        aus.push({ art: 'gegnerBank', punkte: e.punkte });
      } else { this.gAlt = t; this.aufG = Math.max(0.05, this.aufG - W.AUF_STURZ); aus.push({ art: e.art === 'sturz' ? 'gegnerSturz' : 'gegnerPlatsch' }); }
    }
    for (const e of ereignisse) {
      if (e.type === 'comboBanked' && e.final > 0) {
        const [, stark] = SPANNE[this.plan.stufe], neu = e.neu ?? 1, guete = Math.min(1.4, Math.sqrt(e.final / (stark[0] / 3)));
        if (this.klau(e.final, t)) {
          this.auf = Math.min(1, this.auf + this.aufG * 0.85);
          this.aufG *= 0.15;
          aus.push({ art: 'geklaut' });
        }
        // Neues zieht Blicke an, der dritte gleiche Kickflip vertreibt sie.
        this.zieh('spieler', W.AUF_KOMBO * guete * neu);
        if (neu < 0.5) this.auf = Math.max(0, this.auf - W.AUF_ALT * (1 - neu));
      } else if (e.type === 'bail') this.auf = Math.max(0, this.auf - W.AUF_STURZ);
    }
    this.auf += (this.grund - this.auf) * (W.AUF_ABKLINGEN / T.SIM_HZ) * 10;
    if (!this.momentWar && this.auf >= W.MOMENT_AB && s < this.plan.runde.dauerS) {
      this.momentWar = true;
      this.momentBis = t + W.MOMENT_S * T.SIM_HZ;
      aus.push({ art: 'moment' });
    } else if (this.momentWar && t === this.momentBis) aus.push({ art: 'momentEnde' });
    this.tick += 1;
    return aus;
  }

  private zieh(wer: 'spieler' | 'gegner', wieviel: number): void {
    // Erst kommen die Unentschlossenen, dann die Leute des anderen.
    if (wer === 'spieler') { this.auf = Math.min(1, this.auf + (1 - this.auf) * wieviel); this.aufG = Math.min(this.aufG, 1 - this.auf); }
    else { this.aufG = Math.min(1, this.aufG + (1 - this.aufG) * wieviel); this.auf = Math.min(this.auf, Math.max(this.grund, 1 - this.aufG)); }
  }

  /** Ist der Spieler gerade die Linie des Gegners direkt nach ihm und besser gefahren? */
  private klau(punkte: number, t: number): boolean {
    const g = this.gBank;
    if (!g || t - g.t > W.KLAU_S * T.SIM_HZ || punkte <= g.punkte) return false;
    const seine = this.spurG.filter((e) => e.t >= g.ab && e.t <= g.t), meine = this.spurS.filter((e) => e.t >= t - 12 * T.SIM_HZ);
    let meter = 0;
    for (let i = 1; i < meine.length; i++) {
      const a = meine[i]!, b = meine[i - 1]!;
      if (seine.some((q) => q.t < a.t && Math.hypot(q.p.x - a.p.x, q.p.y - a.p.y, q.p.z - a.p.z) < W.KLAU_NAH_M)) meter += Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);
    }
    if (meter < W.KLAU_WEG_M) return false;
    this.gBank = null;
    return true;
  }
}
