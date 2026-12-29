import { abstand } from './raum';
import { startorte, daten, type Rolle, type Aufgabe } from './partitur';
import { brut, parade, entenZiel } from './enten';
import { aufzug, kron, lichtTipp, loge, naechsteWinde, schaukel, traeger, winden } from './pendel';
import { TUNING as T } from '../../../core/tuning';
import type { Vec3, InputFrame } from '../../../core/types';
import { parseVariantId } from '../../../data/tricks';
import { Etappe, KEINE_SCHIENEN, type Spielart, type Ergebnis, type Takt } from '../baukasten';
import { klavier, piano, vorgabe, zurKlaviatur } from './klavier';
import { ruhe, schleichen, beckenOrt } from './ruhe';
import { akt, buehne, kulissen, sternOrt, woge } from './buehne';
import { kueche, servieren, lift, liftY, maestro } from './konditorei';
import { dirigent, programm, taktstock } from './turnier';
import { rennen, tore } from './cass';

function anfang(rolle: Rolle) {
  const ort = startorte[rolle];
  return {
    rolle,
    pos: { ...ort.pos },
    blick: { ...ort.dir },
    dir: { ...ort.dir },
    s: ort.pos.x,
    q: ort.pos.z,
    h: ort.pos.y,
    zeit: 0,
    n: 0,
    treffer: -10,
    pop: -10,
    flip: '',
    aktion: -10,
    griff: false,
    laut: 0,
    kipp: 0,
    kurve: 0,
    fall: 0,
    stock: 6,
    schaden: -1,
    flug: false,
    punkte: 0,
    heft: [] as string[],
    enten: 0,
    bonus: 0,
    ab: 0,
    schlag: -1,
    cass: 0,
    warte: 0,
    zielzeit: 0,
    weg: false,
    grind: false,
    hilfe: 1,
    brut: brut(),
    pendel: aufzug(),
    piano: piano(),
    ruhe: ruhe(),
    buehne: buehne(),
    kueche: kueche(),
    dirigent: dirigent(),
  };
}
export type Stand = ReturnType<typeof anfang>;
const spiele: Record<Rolle, (l: Stand, t: Takt) => Ergebnis> = {
  piano: klavier,
  leise: schleichen,
  enten: parade,
  licht: schaukel,
  szene: kulissen,
  torte: servieren,
  probe: programm,
  finale: programm,
  takt: taktstock,
  cass: rennen,
};
const pausen: Record<Rolle, number[]> = {
  piano: [3, 8],
  leise: [1, 2, 3],
  enten: [2, 4, 6, 7],
  licht: [2, 4, 5],
  szene: [2, 4, 6],
  torte: [1, 2, 3],
  probe: [3],
  finale: [],
  takt: [3],
  cass: [1, 2, 3],
};
export class Oper implements Spielart {
  l: Stand;
  unfall?: Stand;
  private punkt: Etappe<Stand>;
  readonly art: Aufgabe;
  constructor(art: Aufgabe) {
    this.art = art;
    this.l = anfang(art);
    this.punkt = new Etappe(this.l);
  }
  get schienen() {
    return undefined;
  }
  get start() {
    const p = this.punkt.ort;
    return { pos: { ...p.pos, y: p.pos.y + 0.05 }, dir: p.dir };
  }
  get punktZeit() {
    return this.punkt.zeit;
  }
  get halt() {
    return this.l.n + (this.l.rolle === 'takt' ? 7 : 0);
  }
  get anteil() {
    if (this.l.rolle === 'probe') return Math.min(1, this.l.punkte / (this.gegner + 1));
    return this.halt / startorte[this.art].anzahl;
  }
  /** „Springen!“ erscheint erst in der Nähe des Sterns, die Taste im Graben erst beim Hochrollen. */
  get zeichen() {
    const { rolle, pos, dir, dirigent } = this.l, z = pos.z - 68;
    if (rolle === 'takt' && (dirigent.dran || Math.abs(z) < 5 || (Math.abs(z) < 7.1 && z * dir.z < 0))) return null;
    return this.l.rolle === 'szene' && abstand(sternOrt(this.l), this.l.pos) > 13 ? null : undefined;
  }
  get gegner() {
    return this.art === 'probe' ? T.OP_PROBE : T.OP_MAESTRO;
  }
  get schwerkraft() {
    const l = this.l;
    if (l.rolle !== 'szene') return 1;
    return akt(l) === 2 ? T.OP_MONDKRAFT : 0.8;
  }
  get lenkung() {
    return this.art === 'szene' && akt(this.l) === 3 ? T.OP_EIS : 1;
  }
  get fehler() {
    return daten.find((d) => d[1] === this.art)![4];
  }
  get ziel(): Vec3 | undefined {
    const l = this.l;
    switch (l.rolle) {
      case 'piano':
        return zurKlaviatur(l);
      case 'enten':
        return entenZiel(l);
      case 'licht':
        return l.n < 4 ? winden[naechsteWinde(l)] : l.n === 4 ? kron(l) : loge;
      case 'leise':
        return beckenOrt;
      case 'torte':
        return l.pos.y < 9 ? { ...lift, y: 5 } : maestro;
      case 'cass':
        return tore[l.n];
      case 'szene':
        return sternOrt(l);
    }
  }
  /** Der nächste Handgriff, für Vorführung und Signal. */
  get tipp() {
    const l = this.l;
    switch (l.rolle) {
      case 'piano':
        return vorgabe(l) !== -1 ? 'Merk dir die Zahlen auf den Tasten.' : 'Fahr die Tasten in derselben Reihenfolge ab.';
      case 'leise':
        return l.n >= 3 ? 'Spring in das große Becken.' : 'Bleib auf dem roten Teppich und meide das gelbe Licht.';
      case 'enten':
        return l.n === 7 ? 'Spring mit den Küken in den Brunnen.' : 'Fahr zu den Küken. Sie folgen dir von selbst.';
      case 'licht':
        return lichtTipp(l);
      case 'szene':
        return 'Spring durch den goldenen Stern.';
      case 'torte':
        return 'Lenk sanft, damit die Torte gerade steht.';
      case 'probe':
      case 'finale':
        return 'Zeig bei jedem Sprung einen anderen Trick.';
      case 'takt':
        return 'Drück oben an jeder Rampe ← und C.';
      case 'cass':
        return 'Fahr durch die Torbögen bis zum Brunnen.';
    }
  }
  /** Im Graben gilt der Flip schon beim Hochrollen. */
  get vormerken() {
    const { rolle, pos, dir } = this.l, z = pos.z - 68;
    return rolle === 'takt' && Math.abs(z) > 4 && z * dir.z >= 0;
  }
  /** Im Graben zählt nur der Flip an der Kante. Eine schiefe Landung beendet den Takt nicht. */
  get weicheLandung() {
    return this.l.rolle === 'takt';
  }
  get ohneManual() {
    return true;
  }
  /** V ist hier der Griff am Aufzug oder am Geländer der Bühne, keine Schiene. */
  get schienenwahl() {
    return this.art === 'torte' ? KEINE_SCHIENEN : undefined;
  }
  reset(ganz: boolean) {
    if (ganz) {
      this.punkt.merke(anfang(this.art));
      this.unfall = undefined;
    }
    this.l = this.punkt.laden();
  }
  tragen(f: InputFrame) {
    const l = this.l;
    l.griff = f.held.grind;
    if (l.rolle === 'licht') return traeger(l, f);
    if (l.rolle === 'torte' && l.kueche.fahrt >= 0 && l.zeit - l.kueche.fahrt < 1.4) {
      // Die Hebebühne zieht das Brett in ihre Mitte und dreht es zum Maestro.
      const u = 0.06;
      const dx = l.dir.x * (1 - u), dz = l.dir.z * (1 - u) - u || -u, lang = Math.hypot(dx, dz);
      return {
        pos: { x: l.pos.x + (lift.x - l.pos.x) * u, y: liftY(l), z: l.pos.z + (lift.z - l.pos.z) * u },
        dir: { x: dx / lang, y: 0, z: dz / lang },
        tempo: 0,
        sprung: false,
      };
    }
    return null;
  }
  boden(p: Vec3) {
    const l = this.l;
    if (l.rolle === 'licht' && l.n >= 4 && l.n <= 5) {
      const a = kron(l);
      if (abstand(a, p) < 3.45) return { y: a.y, id: 'O-Leuchter' };
    }
    if (l.rolle === 'szene' && akt(l) < 2) {
      const h = woge(l, p.x, p.z);
      if (h > 0) return { y: 5 + h, id: 'O-Welle' };
    }
    if (l.rolle === 'torte' && l.kueche.fahrt >= 0 && abstand(p, lift) < 4.4) return { y: liftY(l), id: 'O-Kuchenlift' };
    return null;
  }
  zug(_p: Vec3, dir: Vec3, speed: number, f: InputFrame) {
    this.l.griff = f.held.grind;
    if (this.l.rolle === 'piano') {
      // Beim Vorspiel steht das Brett. Danach rollt es los, sobald der Spieler eine Taste drückt.
      const a = this.l.piano;
      if (vorgabe(this.l) !== -1) return { dir, tempo: Math.max(0, speed - 0.5) };
      const tippt = f.dir !== 'N' || f.pressed.length > 0 || f.held.ollie;
      if (!a.rollt && !tippt) return { dir, tempo: 0 };
      if (!a.rollt) speed = Math.max(speed, 7);
      a.rollt = true;
    }
    // Tasten und Bühne sind klein. Das Tempo lässt Zeit zum Wenden.
    if (this.l.rolle === 'piano') speed = Math.min(speed, 9.5);
    if (this.l.rolle === 'szene') speed = Math.min(speed, 10.5);
    return { dir, tempo: this.art !== 'cass' && this.halt >= startorte[this.art].anzahl ? Math.min(1, speed) : speed };
  }
  private merken() {
    const l = this.l,
      r = l.rolle;
    let pos: Vec3 = l.pos,
      dir: Vec3 = l.dir;
    if (r === 'licht') {
      pos = l.n === 2 ? { x: 46, y: 5, z: 81 } : l.n === 4 ? { x: 118, y: 5, z: 111 } : kron(l);
      dir = { x: 1, y: 0, z: 0 };
    }
    if (r === 'szene' || r === 'takt') ({ pos, dir } = startorte[r]);
    if (r === 'torte' && l.n === 3) {
      pos = { x: 43, y: 10, z: 113 };
      dir = { x: 0, y: 0, z: -1 };
    }
    if (r === 'cass') {
      const z = tore[l.n], d = l.n < 3 ? { x: 1, z: 0 } : { x: z.x - pos.x, z: z.z - pos.z }, lang = Math.hypot(d.x, d.z);
      dir = { x: d.x / lang, y: 0, z: d.z / lang };
    }
    const punkt = {
      ...l,
      pos,
      dir,
      blick: dir,
      treffer: -10,
      pop: -10,
      aktion: -10,
      flip: '',
      griff: false,
      flug: false,
      grind: false,
      kipp: 0,
      kurve: 0,
      bonus: 0,
    };
    if (r === 'takt') punkt.dirigent = dirigent();
    if (r === 'leise') {
      punkt.ruhe = { ...l.ruhe, wach: l.ruhe.wach.slice(-1), landung: 0 };
      punkt.bonus = l.bonus;
    }
    if (r === 'torte') punkt.kueche = { ...l.kueche, schub: 0, alt: 0, fahrt: -1 };
    this.punkt.merke(punkt);
  }
  schritt(t: Takt): Ergebnis {
    this.unfall = undefined;
    const l = this.l,
      k = t.bild.skater,
      vor = l.n;
    l.zeit = t.zeit;
    l.hilfe = t.fang;
    l.bonus = Math.max(0, l.bonus - t.dt);
    l.pos = { ...k.pos };
    l.s = k.pos.x;
    l.q = k.pos.z;
    l.h = k.pos.y;
    const a = Math.atan2(l.blick.z, l.blick.x),
      d = Math.atan2(k.vel.z, k.vel.x) - a;
    const b = a + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, t.dt * 10);
    if (k.speed > 0.3) l.blick = { x: Math.cos(b), y: 0, z: Math.sin(b) };
    l.kurve = Math.atan2(k.forward.z * l.dir.x - k.forward.x * l.dir.z, k.forward.x * l.dir.x + k.forward.z * l.dir.z);
    l.dir = { ...k.forward };
    l.grind = k.state === 'Grind';
    for (const e of t.events) {
      if (e.type === 'pop') {
        l.pop = t.zeit;
        l.flip = '';
      }
      if (e.type === 'trickStart' && (e.category === 'flip' || e.category === 'grab')) {
        l.flip = parseVariantId(e.trickId).baseId;
        l.aktion = t.zeit;
      }
    }
    const ergebnis = spiele[l.rolle](l, t);
    l.flug = k.state === 'Air';
    l.fall = k.vel.y;
    if (ergebnis === 'wechsel') {
      this.l = { ...anfang('takt'), zeit: t.zeit, ab: t.zeit, punkte: l.punkte, heft: l.heft, weg: l.weg };
      this.merken();
    } else if (ergebnis === 'weiter' && vor !== l.n && pausen[l.rolle].includes(l.n)) this.merken();
    return ergebnis;
  }
}
