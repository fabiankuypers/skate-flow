/**
 * src/story/auftrag.ts: wertet die Aufträge eines Kapitels aus. Läuft im Takt des Fahrkerns und kennt kein Bild: liest nur Ereignisse und
 * Momentaufnahmen. Ein geschaffter Auftrag geht nahtlos in den nächsten über.
 */
import { Platz } from './spielarten/platz/regel';
import { Turm } from './spielarten/turm/regel';
import { Unten } from './spielarten/unten/regel';
import { Oper } from './spielarten/oper/regel';
import { West } from './spielarten/west';
import type { SimEvent } from '../core/events';
import { panne, sturz } from './hinweis';
import { holeGrund, nurSchienen, weil } from './spielarten/baukasten';
import { strecke, type Strecke } from './strecke';
import { TUNING as T } from '../core/tuning';
import type { SimSnapshot, Vec3 } from '../core/types';
import type { Licht } from '../turnier/regeln';
import { WASSER } from '../turnier/werte';
import { getTrick, parseVariantId } from '../data/tricks';
import type { Schienenwahl, WeltRegel } from '../sim/types';
import { AUFTRAEGE, type Auftrag, type Kasten, type Ort } from './kapitel';

export type AuftragMeldung =
  | { readonly art: 'geschafft'; readonly nr: number }
  /** Halt i der Tour ist beliefert. */
  | { readonly art: 'halt'; readonly halt: number }
  | { readonly art: 'zeitUm' }
  | { readonly art: 'daneben' }
  | {readonly art:'wechsel'}
  | { readonly art: 'ende' };

export interface AuftragStand {
  readonly platz?:Platz;
  readonly turm?:Turm;
  readonly unten?:Unten;
  readonly oper?:Oper;
  readonly spiel?:West;
  readonly weg: Strecke;
  readonly fehler: number;
  readonly hilfe: boolean;
  readonly skip: boolean;
  readonly zweite: boolean;
  readonly krone: boolean;
  /** In einer Punkterunde mit fester Dauer gibt es die Krone für so viele Punkte statt für die Zeit. */
  readonly kroneAb: number | null;
  readonly zeit: number;
  readonly bonus: number;
  readonly nr: number;
  readonly licht: Licht | null;
  readonly von: number;
  readonly auftrag: Auftrag;
  readonly ziel: Ort;
  /** Der Auftrag ist gerade geschafft, der nächste beginnt gleich. */
  readonly fertig: boolean;
  /** Restzeit in Sekunden, null = ohne Uhr. */
  readonly uhr: number | null;
  /** Fortschritt 0 bis 1 beim Halten (Manual, Wand, Schiene), sonst 0. */
  readonly anteil: number;
  readonly halt: number;
}

/** In der Geschichte liegen keine Buchstaben und keine Beute herum. */
export const STORY_REGEL: WeltRegel = {
  zaehlt: () => true,
  faktor: () => 1,
  wasser: () => null,
  watenM: 0,
  trocken: (_t, pos) => ({ pos, dir: { x: 1, y: 0, z: 0 } }),
};

const in_ = (p: Vec3, k: Kasten): boolean =>
  p.x >= k.x[0] && p.x <= k.x[1] && p.z >= k.z[0] && p.z <= k.z[1] && (!k.y || (p.y >= k.y[0] && p.y <= k.y[1]));
const weg = (p: Vec3, o: Ort): number => Math.hypot(p.x - o[0], p.z - o[2]) + Math.max(0, Math.abs(p.y - o[1]) - 1.6) * 3;

export class AuftragLauf {
  readonly platz?:Platz;
  readonly turm?:Turm;
  readonly unten?:Unten;
  readonly oper?:Oper;
  readonly spiel?:West;
  private readonly nr: number;
  private readonly a: Auftrag;
  private readonly weg: Strecke;
  private halt = 0;
  private tick = 0;
  private fehler = 0;
  private zweite = false;
  private punkt = 0;
  private punktTick = 0;
  private wiederholt = false;
  private lichtAb = 0;
  private schiene: string | null = null;
  private flip = false;
  private flipOffen = false;
  private bonus = 0;
  private fertigBis = -1;
  private anteil = 0;
  private flug: { getroffen: boolean; begonnen: Set<string>; tricks: Set<string> } | null = null;
  private seit = 0;
  private ab: Vec3 | null = null;
  private aus = false;
  private verpasst = false;
  /** Der Flip durchs Ziel zählt erst nach der Landung. */
  private imFlug = false;
  /** Wer früh von der Schiene springt, hat bis zum nächsten Ring entsprechend weiter. */
  private extra = 0;
  /** Wo zuletzt abgesprungen wurde und ob ein Flip dazukam. */
  private absprung: { readonly x: number; readonly z: number; flip: boolean } | null = null;
  /** Wo der Spieler gerade ist und ob er noch geduckt die Leertaste hält. */
  private jetzt: { readonly x: number; readonly z: number; readonly duckt: boolean } | null = null;
  private rollte = false;
  /** Warum der letzte Versuch auf einer Strecke vorbei war. */
  grund = '';
  private readonly kombo = new Set<string>();

  constructor(nr = 0) {
    this.nr = Math.min(Math.max(0, nr), AUFTRAEGE.length - 1);
    this.a = AUFTRAEGE[this.nr]!;
    if(this.a.ist.art==='platz')this.platz=new Platz(this.a.ist.spiel);
    if(this.a.ist.art==='turm')this.turm=new Turm(this.a.ist.spiel);
    if(this.a.ist.art==='unten')this.unten=new Unten(this.a.ist.spiel);
    if(this.a.ist.art==='oper')this.oper=new Oper(this.a.ist.spiel);
    if(this.a.ist.art==='spiel')this.spiel=new West(this.a.ist.spiel);
    this.weg = strecke(this.a);
    if (!(this.platz ?? this.turm ?? this.unten ?? this.oper ?? this.spiel)) {
      const ids = [...(this.a.ist.art === 'schiene' ? this.a.ist.schienen : []), ...this.weg.teile.flatMap((t) => t.schiene ?? [])];
      this.schienenwahl = nurSchienen(...ids);
      this.ohneSchleudern = !this.weg.teile.some((t) => t.abwurf || t.aktion === 'flug' || t.aktion === 'deck');
      this.ohneManual = !['manual', 'kombo', 'pogo'].includes(this.a.ist.art) && !this.weg.teile.some((t) => t.kombo || t.aktion === 'manual' || t.aktion === 'pogo');
    }
  }
  private get zeit(): number {
    return this.tick / T.SIM_HZ;
  }
  private get hilfe(): boolean {
    return this.fehler >= T.STORY_HILFE;
  }
  private get faktor(): number {
    return this.hilfe ? T.STORY_FANG : 1;
  }
  private get rest(): number | null {
    if(this.platz?.frist!==undefined && this.fertigBis<0)return Math.max(0.05,this.platz.frist);
    if(this.turm && this.fertigBis<0){
      if(this.turm.punkte)return Math.max(0,this.turm.info[6]-this.zeit);
      if(this.turm.l.hand || this.turm.art==='zug')return null;
    }
    if(this.unten?.art==='blitz'&&this.fertigBis<0)return this.unten.rest;
    if(this.oper?.l.rolle==='probe'||this.oper?.l.rolle==='finale'){
      const runde=this.oper.art==='probe'?T.OP_RUNDE:T.OP_SOLO;
      return this.fertigBis<0?Math.max(0,runde-this.zeit):null;
    }
    return this.weg.limit && this.fertigBis < 0 ? Math.max(0, this.weg.limit * this.faktor + this.bonus - this.zeit) : null;
  }
  get pegel(): number | null {
    if (!this.a.flut) return null;
    const [start, ende] = WASSER.northside!;
    return start + (ende - start) * Math.min(1, this.zeit / (T.STORY_FLUT_S * this.faktor));
  }
  private get licht(): Licht | null {
    const art = this.a.ist.art;
    if (art !== 'lichtflip' && art !== 'folgen' && !(this.a.ist.art === 'schiene' && this.a.ist.licht)) return null;
    const von = this.weg.teile[this.halt - 1]?.ort ?? this.a.start.pos;
    const nach = this.weg.teile[this.halt]?.ort ?? von;
    const d = Math.hypot(nach[0] - von[0], nach[2] - von[2]);
    const tempo = this.weg.teile[this.halt]?.schiene ? 18 : 32 / T.STORY_LICHT_S;
    const u = Math.min(1, ((this.tick - this.lichtAb) * tempo) / (T.SIM_HZ * Math.max(1, d)));
    return { x: von[0] + u * (nach[0] - von[0]), z: von[2] + u * (nach[2] - von[2]), y: 0, r: (art === 'folgen' ? 5 : 7) * this.faktor };
  }
  zaehlt(p: Vec3): boolean {
    const l = this.licht;
    return !l || Math.hypot(p.x - l.x, p.z - l.z) <= l.r;
  }
  get geschafft(): boolean {
    return this.fertigBis >= 0;
  }
  /** Auf einer Strecke greifen nur ihre eigenen Schienen. Gehaltenes V fängt so keine fremde ein. */
  readonly schienenwahl: Schienenwahl | undefined;
  /** Gehört kein Manual zur Aufgabe, startet ↑↓ auch keinen. */
  readonly ohneManual: boolean = false;
  /** In reinen Punkterunden dreht ← im Flip wie im freien Spiel. Sonst landet der Flip gerade. */
  get flipGerade(): boolean {
    return !(this.turm?.punkte || this.oper?.art === 'probe' || this.oper?.art === 'finale' || this.oper?.art === 'cass');
  }
  /** Die allererste Manual-Übung lehrt nur ↑↓. Balancieren kommt erst später dran. */
  get balanceRuht(): boolean {
    return this.geschafft || this.a.ist.art === 'manual';
  }
  /** Der Lauf beginnt an der Wand: Erst wenn V gehalten wird, geht es los. */
  get wartetAufV(): boolean {
    return this.a.ist.art === 'wand';
  }
  /** Schleudern, die nicht zur Strecke gehören, werfen niemanden aus der Bahn. */
  readonly ohneSchleudern: boolean = false;
  get werk(): import('../flow/werk').WerkPlan {
    switch (this.a.ist.art) {
      case 'band':
        return 'band';
      case 'rampe':
        return this.zweite ? 'zurueck' : 'wechsel';
      case 'pogo':
        return 'pogo';
      default:
        return 'still';
    }
  }
  get stand(): AuftragStand {
    const teile = this.weg.teile;
    const runde = this.turm?.punkte ? this.turm : this.oper?.art === 'probe' || this.oper?.art === 'finale' ? this.oper : null;
    const ab = runde && Math.round((runde.gegner * T.STORY_KRONE_X) / 50) * 50, punkte = runde?.l.punkte ?? 0;
    return {
      platz:this.platz,turm:this.turm,spiel:this.spiel,oper:this.oper,unten:this.unten,
      nr: this.nr,
      auftrag: this.a,
      von: AUFTRAEGE.length,
      licht: this.licht,
      weg: this.weg,
      ziel: teile[Math.min(this.halt, teile.length - 1)]!.ort,
      fertig: this.fertigBis >= 0,
      uhr: this.rest,
      anteil: this.anteil,
      halt: this.halt,
      fehler: this.fehler,
      hilfe: this.hilfe,
      skip: this.fehler >= T.STORY_SKIP && this.fertigBis < 0,
      zweite: this.zweite,
      zeit: this.zeit,
      bonus: this.bonus,
      krone: this.oper?.art!=='cass' && !this.unten?.l.blitz.makel && this.fertigBis >= 0 && !this.wiederholt && (ab === null ? this.zeit <= this.weg.gold : punkte > ab),
      kroneAb: ab,
    };
  }
  get start(): { pos: Vec3; dir: Vec3 } {
    const {
        pos: [x, y, z],
        dir: [dx, dz],
      } = this.a.start,
      l = Math.hypot(dx, dz);
    if(this.platz)return this.platz.start;
    if(this.turm)return this.turm.start;
    if(this.unten)return this.unten.start;
    if(this.oper)return this.oper.start;
    if(this.spiel)return this.spiel.start;
    if (this.punkt) {
      const [x, y, z] = this.weg.teile[this.punkt - 1]!.ort;
      const [a, , b] = this.weg.teile[this.punkt]!.ort;
      const d = Math.hypot(a - x, b - z);
      return { pos: { x, y: y + 0.05, z }, dir: { x: (a - x) / d, y: 0, z: (b - z) / d } };
    }
    return { pos: { x, y: y + 0.05, z }, dir: { x: dx / l, y: 0, z: dz / l } };
  }
  neustart(): void {
    this.platz?.reset(true);this.turm?.reset(true);this.unten?.reset(true);
    this.oper?.reset(true);
    this.spiel?.reset(true);
    this.punkt = this.punktTick = 0;
    this.wiederholt = false;
    this.zurueck();
  }
  private zurueck(): void {
    this.tick = this.lichtAb = this.punktTick;
    this.halt = this.punkt;
    this.anteil = this.halt / this.weg.teile.length;
    this.zweite = this.weg.teile.slice(0, this.halt).some((t) => t.wechsel);
    this.seit = this.bonus = 0;
    // Bei spätem Erreichen bleibt ein voller Anlauf. Bewegliche Ziele behalten ihre Phase.
    if((this.platz||this.turm||this.oper||this.unten) && this.punkt && this.weg.limit) this.bonus=Math.max(0,T.OP_REST-(this.weg.limit*this.faktor-this.zeit));
    this.schiene = null;
    this.flip = this.flipOffen = false;
    this.fertigBis = -1;
    this.ab = this.flug = this.absprung = this.jetzt = null;
    this.rollte = false;
    this.aus = this.verpasst = this.imFlug = false;
    this.extra = 0;
    this.kombo.clear();
  }
  /** Wer neben dem Strich absprang, soll lesen, in welche Richtung. */
  private sprungGrund(): string {
    const { ist, marke, linie, start } = this.a, t = this.weg.teile[this.halt], p = this.absprung ?? this.jetzt;
    if (!t || !p) return '';
    let strich: Ort, vx: number, vz: number;
    if (t.strich) {
      const v = this.weg.teile[this.halt - 1]?.ort ?? start.pos, d = Math.hypot(t.ort[0] - v[0], t.ort[2] - v[2]);
      [vx, vz] = [(t.ort[0] - v[0]) / d, (t.ort[2] - v[2]) / d];
      strich = [t.ort[0] - vx * t.strich, 0, t.ort[2] - vz * t.strich];
    } else {
      const m = marke ?? linie;
      if (t.aktion || m?.length !== 2 || !['sprung', 'gap', 'schiene'].includes(ist.art)) return '';
      const l = Math.hypot(...start.dir);
      [vx, vz] = [start.dir[0] / l, start.dir[1] / l];
      strich = [(m[0]![0] + m[1]![0]) / 2, 0, (m[0]![2] + m[1]![2]) / 2];
    }
    const weit = (p.x - strich[0]) * vx + (p.z - strich[2]) * vz;
    // Seitlich am Strich vorbei: Dann lag es am Lenken und nicht am Sprung.
    if (Math.abs((p.x - strich[0]) * vz - (p.z - strich[2]) * vx) > T.STORY_QUER_M) return 'Am Strich vorbeigefahren! Lenk früher mit ← und →.';
    if (!this.absprung) return weit <= 0 ? '' : this.jetzt?.duckt ? 'Zu lange gehalten! Lass die Leertaste genau am Strich los.' : 'Nicht gesprungen! Halte die Leertaste und lass sie am Strich los.';
    if (weit > T.STORY_STRICH_M) return 'Zu spät gesprungen! Lass die Leertaste genau am Strich los.';
    // Am Strich oder davor war noch Zeit für den Flip: Dann fehlte der Flip.
    if ((t.aktion === 'flip' || (ist.art === 'sprung' && ist.trick === 'flip')) && !this.absprung.flip) return 'Kein Flip! Drück direkt nach dem Absprung ← und C.';
    return weit < -T.STORY_STRICH_M && weit > -12 ? 'Zu früh gesprungen! Lass die Leertaste erst am Strich los.' : '';
  }
  private daneben(zeitUm = false, gestuerzt = false): AuftragMeldung[] {
    const satz = holeGrund();
    this.grund = zeitUm ? (this.platz ?? this.turm ?? this.unten ?? this.oper ?? this.spiel ? 'Die Zeit ist um!' : 'Die Zeit ist um! Brems nicht. Mit gehaltener Leertaste rollst du schneller.') : gestuerzt ? satz || 'Gestürzt!' : satz || this.sprungGrund() || (this.a.ist.art === 'manual' && !this.rollte ? 'Kein Manual! Tipp ↑ und direkt danach ↓.' : panne(this.stand));
    this.fehler++;
    const spiel=this.platz??this.turm??this.unten??this.oper??this.spiel;
    if(spiel){
      if(this.platz)this.platz.unfall=this.platz.l;
      if(this.turm)this.turm.unfall=this.turm.l;
      if(this.unten)this.unten.unfall=this.unten.l;
      if(this.oper)this.oper.unfall=this.oper.l;
      if(this.spiel)this.spiel.unfall=this.spiel.l;
      spiel.reset(false);
      this.punkt=spiel.halt;
      this.punktTick=Math.round(spiel.punktZeit*T.SIM_HZ);
      this.wiederholt=true;
    }
    if (this.punkt) this.wiederholt = true;
    this.zurueck();
    return [{ art: zeitUm ? 'zeitUm' : 'daneben' }];
  }
  schritt(events: readonly SimEvent[], s: SimSnapshot): AuftragMeldung[] {
    if (this.aus) return [];
    if (this.fertigBis >= 0) {
      if (--this.fertigBis > 0) return [];
      this.aus = true;
      return [{ art: 'ende' }];
    }
    this.tick++;
    if (this.turm?.art!=='zug' && !this.turm?.l.hand && !this.turm?.punkte && this.oper?.art!=='cass' && this.oper?.l.rolle!=='probe' && this.oper?.l.rolle!=='finale' && events.some((e) => e.type === 'bail' || e.type === 'platsch')) {
      weil(sturz(events));
      return this.daneben(false, true);
    }
    this.jetzt = { x: s.skater.pos.x, z: s.skater.pos.z, duckt: s.skater.state === 'Crouch' };
    for (const e of events) {
      if (e.type === 'manualStart') this.rollte = true;
      if (e.type === 'pop') this.absprung = { x: s.skater.pos.x, z: s.skater.pos.z, flip: false };
      if (e.type === 'trickStart' && e.category === 'flip' && this.absprung) this.absprung.flip = true;
    }
    const aus: AuftragMeldung[] = [];
    const etappe = this.weg.teile[this.halt]?.aktion;
    const spiel=this.platz??this.turm??this.unten??this.oper??this.spiel;
    const ergebnis=spiel?.schritt({bild:s,events,zeit:this.zeit,dt:1/T.SIM_HZ,fang:this.faktor});
    if(spiel){this.anteil=spiel.anteil;this.halt=spiel.halt;}
    if(ergebnis==='daneben')return this.daneben();
    if(ergebnis==='wechsel')return [{art:'wechsel'}];
    if (spiel ? ergebnis==='ziel':etappe ? this.etappe(events, s, aus) : this.pruefe(events, s, aus)) {
      this.halt = this.weg.teile.length;
      this.anteil = 1;
      this.fertigBis = (this.a.ende || this.a.ist.art === 'fahne' ? T.STORY_RUF_S : T.STORY_PAUSE_S) * T.SIM_HZ;
      aus.push({ art: 'geschafft', nr: this.nr });
    } else {
      if (this.rest === 0) return this.daneben(true);
      if(spiel)return aus;
      if (etappe) return this.verpasst ? this.daneben() : aus;
      const p = s.skater.pos,
        art = this.a.ist.art;
      const ziel = this.weg.teile.at(-1)!.ort;
      const [x, , z] = this.a.start.pos,
        dx = ziel[0] - x,
        dz = ziel[2] - z;
      const vorbei = (p.x - ziel[0]) * dx + (p.z - ziel[2]) * dz > T.STORY_SPUR_M * Math.hypot(dx, dz);
      const drehtUm = dx * s.skater.vel.x + dz * s.skater.vel.z < 0 && weg(p, this.a.start.pos) > T.STORY_SPUR_M;
      const boden = s.skater.state === 'Grounded' || s.skater.state === 'Crouch';
      if (boden && !this.flug && (art === 'sprung' || art === 'gap' || art === 'lichtflip' || art === 'schiene') && !this.halt) {
        const t = this.weg.teile[0]!,
          [ux, uz] = this.a.start.dir;
        const quer = Math.abs((p.x - t.ort[0]) * uz - (p.z - t.ort[2]) * ux);
        const laengs = (p.x - t.ort[0]) * ux + (p.z - t.ort[2]) * uz;
        if (quer > 4 * this.faktor || laengs > t.r * this.faktor || (art === 'gap' && laengs > -0.8)) this.verpasst = true;
      }
      if (
        (art === 'manual' || art === 'wand' || art === 'band' || art === 'fahne' || art === 'ringe') &&
        this.halt < this.weg.teile.length
      ) {
        const t = this.weg.teile[this.halt]!,
          v = this.weg.teile[this.halt - 1]?.ort ?? this.a.start.pos;
        const ux = t.ort[0] - v[0],
          uz = t.ort[2] - v[2];
        if ((p.x - t.ort[0]) * ux + (p.z - t.ort[2]) * uz > t.r * this.faktor * Math.hypot(ux, uz)) this.verpasst = true;
      }
      if (
        this.verpasst ||
        (art !== 'fruehstueck' && boden && (vorbei || drehtUm || weg(p, ziel) > weg(this.start.pos, ziel) + T.STORY_SPUR_M))
      ) {
        // Liegt das Ziel jetzt auf der anderen Seite der Fahrtrichtung als beim Start, war die Kurve zu eng.
        const [ux, uz] = this.a.start.dir, v = s.skater.vel;
        if (art === 'ort' && (ux * dz - uz * dx) * (v.x * (ziel[2] - p.z) - v.z * (ziel[0] - p.x)) < 0) weil('Zu weit eingelenkt! Tipp ← oder → nur kurz an.');
        return this.daneben();
      }
    }
    return aus;
  }

  private nah(p: Vec3): boolean {
    const t = this.weg.teile[this.halt];
    return !!t && weg(p, t.ort) <= t.r * this.faktor;
  }
  private nimm(): boolean {
    this.extra = 0;
    this.halt++;
    this.anteil = this.halt / this.weg.teile.length;
    return this.halt === this.weg.teile.length;
  }
  /** Nur die aktuelle Passage zählt. Bei Kehren darf die Entfernung zum Endziel wachsen. */
  private etappe(events: readonly SimEvent[], s: SimSnapshot, aus: AuftragMeldung[]): boolean {
    const { pos: p, state, surface } = s.skater;
    const t = this.weg.teile[this.halt]!,
      vor = this.weg.teile[this.halt - 1];
    const [x, y, z] = t.ort,
      [a, , b] = vor?.ort ?? this.a.start.pos;
    const dx = x - a,
      dz = z - b,
      d = Math.hypot(dx, dz);
    const vorbei = ((p.x - x) * dx + (p.z - z) * dz) / d;
    const nah = this.nah(p) && this.zaehlt(p);
    for (const e of events) {
      if (e.type === 'grindStart') {
        this.schiene = e.railId;
        const b = this.a.ist;
        if (b.art === 'schiene' && b.marken && e.pos.x > b.marken[0] + (this.hilfe ? 1 : 0)) this.schiene = null;
      }
      if (e.type === 'grindEnd') this.schiene = null;
      if (e.type === 'pop') this.flip = false;
      if (e.type === 'trickStart' && e.category === 'flip' && this.zaehlt(p)) this.flip = true;
      if (e.type === 'trickLand' && this.flipOffen && getTrick(parseVariantId(e.trickId).baseId).category === 'flip')
        this.flipOffen = false;
      if (e.type === 'land') {
        if (this.flipOffen || (this.flip && !this.zaehlt(p))) this.verpasst = true;
        this.flipOffen = this.flip = false;
      }
      if (t.kombo && (e.type === 'comboLost' || e.type === 'comboBanked')) this.verpasst = true;
    }
    if (this.verpasst) return false;
    const boden = state === 'Grounded' || state === 'Crouch' || state === 'LandWindow';
    const verbunden = !t.kombo || s.combo?.elements.some((e) => e.category === t.kombo);
    let ok = nah && verbunden;
    if (this.imFlug) {
      if (!events.some((e) => e.type === 'land')) return false;
      this.imFlug = false;
      ok = true;
    } else switch (t.aktion) {
      case 'bonus':
        if (nah) this.bonus += T.STORY_BONUS;
        else if (vorbei <= t.r * this.faktor) return false;
        return this.nimm();
      case 'abholen':
        if (ok) aus.push({ art: 'halt', halt: 0 });
        break;
      case 'flug':
        ok = ok && state === 'Air';
        break;
      case 'sprung':
      case 'flip':
        ok = ok && state === 'Air' && p.y > 0.4 && (t.aktion === 'sprung' || this.flip);
        if (ok && t.aktion === 'flip') {
          this.flipOffen = this.imFlug = true;
          return false;
        }
        break;
      case 'grind': {
        const rail = state === 'Grind' && this.schiene?.split('+').includes(t.schiene!);
        if (vor?.schiene === t.schiene && !rail) {
          // Ab der Hälfte darf man abspringen: Der Rest der Schiene ist dann geschenkt.
          const teile = this.weg.teile, ab = teile.findIndex((q) => q.schiene === t.schiene), bis = teile.map((q) => q.schiene).lastIndexOf(t.schiene);
          const marken = this.a.ist.art === 'schiene' && this.a.ist.marken;
          const [ax, , az] = teile[ab]!.ort, [bx, , bz] = teile[bis]!.ort, lang = Math.hypot(bx - ax, bz - az);
          const gefahren = ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / lang;
          if (marken || gefahren < lang / 2 - Math.min(3, lang / 4)) this.verpasst = true;
          else {
            this.halt = bis;
            const fertig = this.nimm();
            this.extra = Math.max(0, lang - gefahren);
            return fertig;
          }
        }
        ok = ok && !!rail && vorbei >= -0.05;
        break;
      }
      case 'manual':
        if (vor?.aktion === 'manual' && state !== 'Manual') {
          weil(state === 'Air' ? 'Zu früh gesprungen! Bleib bis zum Strich im Manual.' : 'Manual verloren! Halte mit kurzen Tipps auf ↑ und ↓ die Balance.');
          this.verpasst = true;
        }
        ok = ok && state === 'Manual';
        break;
      case 'pogo':
        ok = ok && s.skater.trickId === 'flat_pogo';
        break;
      case 'rampe':
        ok = ok && surface?.surfaceId === 'H-RAMPE' + z;
        break;
      case 'boden':
        ok = ok && !!surface && Math.abs(y - p.y) < 0.15;
        break;
      case 'landung':
        ok = ok && boden;
        break;
      case 'deck':
        ok = ok && !!surface && this.a.ist.art === 'fahne' && in_(p, this.a.ist.deck);
        break;
      case 'wende':
        ok = ok && p.x >= 141;
        break;
      case 'spur':
        if (this.a.flut) ok = ok && p.y >= -0.05;
        break;
    }
    if (!ok) {
      if (vorbei > t.r * this.faktor || Math.hypot(p.x - x, p.z - z) > d + this.extra + T.STORY_SPUR_M) this.verpasst = true;
      return false;
    }
    if (t.wechsel) this.zweite = true;
    this.lichtAb = this.tick;
    if (t.sicher) {
      this.punkt = this.halt + 1;
      // Auch nach einer langsamen Anfahrt bleibt genug Zeit für den restlichen Weg.
      this.punktTick = Math.min(this.tick, Math.floor((T.SIM_HZ * this.weg.gold * this.punkt) / this.weg.teile.length));
    }
    return this.nimm();
  }
  private pruefe(events: readonly SimEvent[], s: SimSnapshot, aus: AuftragMeldung[]): boolean {
    const b = this.a.ist,
      p = s.skater.pos,
      st = s.skater.state,
      an = this.nah(p);
    switch (b.art) {
      case 'ort':
        return an;
      case 'boden':
        if (!s.skater.surface || !an) return false;
        if (Math.abs(p.y - this.weg.teile[this.halt]!.ort[1]) > 0.15) return false;
        return this.nimm();
      case 'sprung':
      case 'gap': {
        for (const e of events) {
          if (e.type === 'pop') this.flug = { getroffen: false, begonnen: new Set(), tricks: new Set(e.boneless ? ['boneless'] : []) };
          if (e.type === 'trickStart') this.flug?.begonnen.add(e.category);
          if (e.type === 'trickLand' && this.flug) this.flug.tricks.add(getTrick(parseVariantId(e.trickId).baseId).category);
        }
        if (this.flug && !this.halt && st === 'Air' && an && this.zaehlt(p) && (b.art !== 'sprung' || in_(p, b.ueber))) {
          const trick = b.art === 'sprung' ? b.trick : null;
          if (!trick || this.flug.begonnen.has(trick) || this.flug.tricks.has(trick)) {
            this.flug.getroffen = true;
            // Auf eine Stufe zählt der Sprung erst, wenn man oben steht.
            if (b.art === 'sprung') this.nimm();
          }
        }
        if (b.art === 'gap') {
          if (this.flug?.getroffen && events.some((e) => e.type === 'gap' && e.gapId === b.gap)) return true;
          if (events.some((e) => e.type === 'land')) this.verpasst = true;
          return false;
        }
        if (events.some((e) => e.type === 'land')) {
          const trick = b.trick;
          const ok = this.flug?.getroffen && (!trick || this.flug.tricks.has(trick)) && this.zaehlt(p);
          this.flug = null;
          if (!ok) {
            this.verpasst = true;
            return false;
          }
          return true;
        }
        return false;
      }
      case 'wand':
      case 'manual': {
        const aktiv = b.art === 'wand' ? st === 'Wallride' && in_(p, b.in) : st === 'Manual';
        if (!aktiv) {
          if (this.halt) this.verpasst = true;
          this.seit = 0;
          return false;
        }
        this.seit++;
        if (an) this.nimm();
        return this.halt === this.weg.teile.length && this.seit >= (b.s * T.SIM_HZ) / this.faktor;
      }
      case 'schiene': {
        for (const e of events)
          if (e.type === 'grindStart') {
            const frueh = e.pos.x <= this.weg.teile[0]!.ort[0] + (this.hilfe ? 1 : 0);
            this.ab = frueh && e.railId.split('+').some((q) => b.schienen.includes(q)) ? e.pos : null;
            this.halt = 0;
          }
        if (this.ab && st === 'Grind') {
          while (
            this.halt < this.weg.teile.length &&
            p.x >= this.weg.teile[this.halt]!.ort[0] &&
            Math.abs(p.z - this.weg.teile[this.halt]!.ort[2]) <= 1
          )
            this.nimm();
          return this.halt === this.weg.teile.length && Math.hypot(p.x - this.ab.x, p.z - this.ab.z) >= b.m / this.faktor;
        }
        if (this.ab && events.some((e) => e.type === 'grindEnd')) this.verpasst = true;
        return false;
      }
      case 'touren':
        if (!an) return false;
        aus.push({ art: 'halt', halt: this.halt });
        return this.nimm();
      case 'kombo':
        for (const e of events) {
          if (e.type === 'elementAdded') this.kombo.add(e.element.category);
          if (e.type === 'comboLost') this.kombo.clear();
          if (e.type === 'comboBanked') {
            const ok = b.mit.every((k) => this.kombo.has(k));
            this.kombo.clear();
            if (ok) return true;
          }
        }
        this.anteil = b.mit.filter((k) => this.kombo.has(k)).length / b.mit.length;
        return false;
    }
    return false;
  }
}
