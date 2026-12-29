import { TUNING as T } from '../../../core/tuning';
import { abstand } from '../oper/raum';
import type { Vec3, InputFrame } from '../../../core/types';
import { t } from '../../../core/sprache';
import { Etappe, KEINE_SCHIENEN, nurSchienen, type Takt, type Ergebnis, type Spielart } from '../baukasten';
import { orte, daten, type Spiel } from './daten';
import { teig, rollen, teigZiel } from './teig';
import { blitz, schnitte, verpasst, vorTuer, zeichen, zeit, schnell, zielBlitz } from './blitz';
import { brett, regen, regenTipp, regenZiel } from './regen';
import { schwarm, jagen, vogelZiel } from './jagd';
import { wasser, flut, planschen } from './bad';
import { stapel, belegen, ziele, bandZ, richtung } from './stapel';
import { spule, senden, funkZiel, leitung } from './funk';
const kabel = [leitung];
const FLUSS = nurSchienen('A-FL1', 'A-FL2');
function directionImpulse(i: number, l: Stand, d: Vec3) {
  return richtung(i, l.zeit) * d.x * 0.13;
}
function anfang(art: Spiel) {
  const { pos, dir } = orte[art];
  return {
    art,
    pos: { ...pos },
    dir: { ...dir },
    blick: { ...dir },
    s: pos.x,
    q: pos.z,
    n: 0,
    zeit: 0,
    treffer: -10,
    ton: -10,
    pop: -10,
    luft: false,
    flip: false,
    griff: false,
    joker: false,
    bremse: false,
    hilfe: 1,
    weg: false,
    bad: wasser(),
    stapel: stapel(),
    funk: spule(),
    greifen: false,
    brett: brett(),
    jagd: schwarm(),
    teig: teig(),
    blitz: blitz(),
  };
}
export type Stand = ReturnType<typeof anfang>;
export class Unten implements Spielart {
  l: Stand;
  unfall?: Stand;
  private punkt: Etappe<Stand>;
  readonly info;
  readonly art: Spiel;
  readonly ohneSchwung = true;
  readonly ohneManual = true;
  constructor(art: Spiel) {
    this.art = art;
    this.l = anfang(art);
    this.punkt = new Etappe(this.l);
    this.info = daten.find((d) => d[0] === art)!;
  }
  get start() {
    const { pos, dir } = this.art === 'blitz' ? schnitte[Math.min(7, this.l.n)][0] : this.punkt.ort;
    return { pos: { ...pos, y: pos.y + 0.05 }, dir };
  }
  get punktZeit() {
    return this.punkt.zeit;
  }
  get halt() {
    return this.l.n;
  }
  get anteil() {
    return this.halt / this.info[4];
  }
  get rest() {
    return Math.max(0, zeit(this.l) - this.l.zeit + this.l.blitz.ab);
  }
  get symbol() {
    return this.info[7];
  }
  get fehler() {
    return this.info[3];
  }
  get vorschau() {
    const l = this.l;
    return this.art === 'blitz' && !this.unfall && l.blitz.gut && l.n < 7 && l.zeit - l.treffer > 0.62;
  }
  get titel() {
    const l = this.unfall ?? this.l;
    if (this.vorschau) return 'Die nächste Aufgabe kommt gleich.';
    return this.art === 'blitz' ? schnitte[Math.min(l.n, 7)][3] : this.info[1];
  }
  get anzeige() {
    const l = this.unfall ?? this.l;
    if (l.art === 'blitz') return Math.min(8, l.n + 1) + '/8   ✕ ' + Math.min(3, l.blitz.patzer) + '/3';
    if (l.art === 'brett') return t('Etappe') + ' ' + Math.min(6, l.n + 1) + ' / ' + this.info[4];
    return l.n + ' / ' + this.info[4];
  }
  get ziel() {
    if (this.unfall) return undefined;
    const l = this.l;
    if (l.art === 'bad') return l.bad;
    if (l.art === 'stapel') return ziele(l)[0];
    if (l.art === 'funk') return funkZiel(l);
    if (l.art === 'brett') return regenZiel(l);
    if (l.art === 'jagd') return vogelZiel(l);
    if (l.art === 'teig') return teigZiel(l);
    if (l.art === 'blitz') return l.blitz.vorbei ? null : zielBlitz(l);
  }
  /** Der nächste Handgriff, für Vorführung und Signal. */
  get tipp() {
    const l = this.unfall ?? this.l;
    if (this.unfall) return 'Gleich geht es weiter.';
    if (this.vorschau) return schnitte[l.n + 1][4];
    switch (l.art) {
      case 'bad':
        return l.bad.drin ? 'Fahr mit Schwung gegen Kaisers Matratze.' : 'Rutsch geradeaus ins Wasser.';
      case 'stapel':
        return 'Spring zum leuchtenden Sandwichteil.';
      case 'funk':
        return l.n === 3 ? 'Spring zum Radio.' : 'Halte V und fahr einmal halb um den Mast.';
      case 'brett':
        return regenTipp(l);
      case 'jagd':
        return l.jagd.dran >= 0 ? 'Fahr unter das fallende Sandwich.' : 'Spring gegen die Möwe.';
      case 'teig':
        return 'Roll mit der Teigkugel über das leuchtende Ziel.';
      case 'blitz':
        return l.blitz.gut ? 'Treffer!' : l.blitz.stempel ? 'Fast!' : schnitte[Math.min(l.n, 7)][4];
    }
  }
  /** In der Schnellrunde hat jede Aufgabe ihr eigenes Zeichen. Nach dem Treffer ist es weg, damit niemand auf Verdacht drückt. */
  get zeichen() {
    if (this.art !== 'blitz') {
      // Die Taste erscheint erst, wenn das Ziel nah ist. Sonst springt man auf gut Glück.
      const l = this.unfall ?? this.l, z = this.ziel;
      if (l.art === 'stapel' || l.art === 'jagd') return z && abstand(z, l.pos) < 11 ? undefined : null;
      if (l.art === 'funk' && l.n < 3) return l.funk.nah >= 0 ? undefined : null;
      return undefined;
    }
    const { n, blitz: b } = this.l, i = Math.min(n, 7);
    if (b.vorbei && !b.gut) return { wort: verpasst[i], tasten: [] };
    return this.unfall || b.gut ? null : zeichen[i];
  }
  /** V gehört hier Türen, Glocken und Masten. Nur das Kabel und das Flussgeländer greifen. */
  get schienenwahl() {
    return this.art === 'funk' ? KEINE_SCHIENEN : this.art === 'brett' ? FLUSS : this.art === 'jagd' ? undefined : KEINE_SCHIENEN;
  }
  reset(ganz: boolean) {
    if (ganz) {
      this.punkt.merke(anfang(this.art));
      this.unfall = undefined;
    }
    this.l = this.punkt.laden();
  }
  get schwerkraft() {
    return this.l.zeit - this.l.jagd.flug < 1 ? 0.35 : 1;
  }
  get schienen() {
    return this.art === 'funk' ? kabel : undefined;
  }
  get lenkung() {
    return this.art === 'bad' && this.l.bad.drin ? T.UNTEN_WENDE : this.art === 'teig' ? 1 - this.l.n * 0.029 : 1;
  }
  boden(p: Vec3) {
    return this.art === 'bad' ? flut(p, !this.l.bad.drin || this.l.zeit - this.l.bad.seit < 0.42) : null;
  }
  eingabe(f: InputFrame) {
    const l = this.l;
    l.brett.vor = f.dir.includes('U') ? 1 : f.dir.includes('D') ? -1 : 0;
    l.greifen = f.held.grab;
    l.griff = f.held.grind;
    l.bremse = f.dir.includes('D');
    l.joker = f.pressed.includes('grab');
  }
  zug(_p: Vec3, dir: Vec3, speed: number, _f: InputFrame) {
    const l = this.l;
    if (l.art === 'stapel') {
      const i = bandZ.findIndex((z) => Math.abs(l.pos.z - z) < 3.8);
      if (i >= 0 && l.pos.x > 40 && l.pos.x < 101) speed += directionImpulse(i, l, dir);
    }
    if (l.art === 'bad' && l.bad.drin && l.n < 7 && !l.bremse) speed = Math.max(speed, 5.1);
    const limit = l.n === this.info[4] ? 0 : tempo(l, dir);
    return { dir, tempo: Math.min(limit, speed) };
  }
  schritt(t: Takt): Ergebnis {
    this.unfall = undefined;
    const l = this.l,
      k = t.bild.skater,
      n = l.n;
    l.zeit = t.zeit;
    l.hilfe = t.fang;
    l.pos = { ...k.pos };
    l.s = k.pos.x;
    l.q = k.pos.z;
    l.dir = { ...k.forward };
    l.luft = k.state === 'Air';
    const a = Math.atan2(l.blick.z, l.blick.x),
      b = Math.atan2(k.vel.z, k.vel.x) - a;
    const u = a + Math.atan2(Math.sin(b), Math.cos(b)) * Math.min(1, t.dt * (l.art === 'teig' ? 7 : 12));
    if (k.speed > 0.3 && !l.luft) l.blick = { x: Math.cos(u), y: 0, z: Math.sin(u) };
    for (const e of t.events) {
      if (e.type === 'pop') {
        l.pop = l.zeit;
        l.flip = false;
      }
      if (e.type === 'trickStart' && e.category === 'flip') l.flip = true;
    }
    const r = regeln[l.art](l, t);
    if (l.n !== n && l.n < this.info[4] && sicherungen[l.art].some((v) => n < v && l.n >= v)) {
      const p = structuredClone(l);
      if (p.art === 'stapel') {
        p.stapel.kipp = p.stapel.wucht = 0;
        p.pos.y = 0;
        p.pos.x = 55;
        p.pos.z = 60;
        p.dir = p.blick = { x: 0, y: 0, z: 1 };
      }
      if (p.art === 'brett') {
        p.brett = { ...p.brett, neigung: 0, ab: l.zeit };
        // Oben auf den Terrassen mitten auf den Weg stellen und zum Pfeil schauen, nicht an die Hauswand.
        if (p.n < 3) p.pos.z = 16;
        const z = regenZiel(p), d = Math.hypot(z.x - p.pos.x, z.z - p.pos.z);
        p.dir = p.blick = { x: (z.x - p.pos.x) / d, y: 0, z: (z.z - p.pos.z) / d };
      }
      if (p.art === 'bad') {
        // Nach einem Fehler geht es mitten im Wasser weiter, mit Blick auf Kaisers Matratze.
        const b = p.bad, x = b.x + (b.x > 40 ? -9 : 9), d = Math.hypot(b.x - x, b.z - 26);
        p.pos = { x, y: b.y, z: 26 };
        p.dir = p.blick = { x: (b.x - x) / d, y: 0, z: (b.z - 26) / d };
      }
      if (p.art === 'funk') {
        // Das Dach ist um den Schacht herum gebaut. Quer hinüber geht es nur durch die Mitte.
        const z = funkZiel(p), o = (z.z - 57) * (p.pos.z - 57) < 0 ? { x: 129, z: 57 } : z, d = Math.hypot(o.x - p.pos.x, o.z - p.pos.z);
        p.dir = p.blick = { x: (o.x - p.pos.x) / d, y: 0, z: (o.z - p.pos.z) / d };
      }
      if (p.art === 'blitz') p.blitz.patzer = 0;
      this.punkt.merke(p);
    }
    return r;
  }
}

const regeln: Record<Spiel, (l: Stand, t: Takt) => Ergebnis> = {
  brett: regen,
  teig: rollen,
  jagd: jagen,
  bad: planschen,
  stapel: belegen,
  funk: senden,
  blitz: schnell,
};
const sicherungen: Record<Spiel, number[]> = {
  brett: [1, 2, 3, 4],
  teig: [4, 8, 12],
  jagd: [2, 4],
  bad: [2, 4],
  stapel: [12, 28, 48],
  funk: [1, 2],
  blitz: [4],
};
function tempo(l: Stand, dir: Vec3) {
  switch (l.art) {
    case 'bad':
      return l.bad.drin ? 7 : 13;
    case 'funk':
      return 7.2;
    case 'stapel':
      return 10.5;
    case 'brett':
      return l.n >= 5 ? 12 : 7.6 + Math.max(0, -dir.y) * 8;
    case 'jagd':
      return 6.55;
    case 'teig':
      return 10.5 - 0.16 * l.n;
    case 'blitz':
      return l.n === 7 ? Math.min(l.blitz.gut ? 1 : 24, vorTuer(l)) : l.blitz.gut ? 1 : 24;
  }
}
