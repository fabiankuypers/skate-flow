import { TUNING as T } from '../../core/tuning';
import type { Vec3, InputFrame } from '../../core/types';
import { DECK } from '../../levels/spirale';
import type { Art } from './daten';
import { Etappe, KEINE_SCHIENEN, auflage, startAuf, weil, type Ergebnis, type Spielart, type Takt } from './baukasten';
import { dachfahrt, dach, daecher, slalom, abschleppen } from './taxi';
import { flucht, schranke } from './kugel';
import { kunde, liefern } from './essen';
import { bowling, soll } from './reifen';
import { anstieg, rampe, stufen } from './fahne';
import { huerden, rennen } from './rennen';
import { wege, startS, ende, steg, zusatz } from './wege';

const regeln = { taxi: abschleppen, daecher: dachfahrt, kugel: flucht, essen: liefern, reifen: bowling, fahne: anstieg, rennen };
function anfang(art: Art) {
  const s = startS[art];
  return {
    s,
    q: 0,
    h: 0,
    vor: s,
    halt: 0,
    zeit: 0,
    treffer: -10,
    auto: 16,
    ball: -3,
    griff: false,
    pop: -100,
    flip: false,
    los: 0,
    stolper: -10,
    wurf: { x: 0, y: 0, z: 0 },
    rad: 0,
    radQ: 0,
    quer: 0,
    drift: 0,
    schub: 0,
    pins: [] as number[],
    linie: false,
    rampe: false,
    runde: 0,
    rundenzeit: 0,
    muetzen: [0, 0],
    fang: 1,
    sog: false,
    rempler: 0,
    innen: false,
    vorsprung: 0,
    /** Schranken, die nicht übersprungen wurden. */
    gerissen: 0,
    boost: 0,
  };
}
export type Lage = ReturnType<typeof anfang>;
export class West implements Spielart {
  l: Lage;
  unfall?: Lage;
  private punkt: Etappe<Lage>;
  readonly art: Art;
  readonly ohneManual = true;
  /** Schleudern und Beschleuniger der Karte gehören nicht zur Aufgabe. */
  readonly ohneSchwung = true;
  readonly bahn;
  constructor(art: Art) {
    this.art = art;
    this.bahn = wege[art];
    this.l = anfang(art);
    this.punkt = new Etappe(this.l);
  }
  get schienen() {
    return this.art === 'daecher' || this.art === 'essen' ? zusatz[this.art] : undefined;
  }
  get start() {
    const p = this.punkt.ort;
    return startAuf(this.bahn, p, this.art === 'daecher' ? dach(p.halt, p.zeit).h : 0.05);
  }
  get punktZeit() {
    return this.punkt.zeit;
  }
  get halt() {
    return this.l.halt;
  }
  get anteil() {
    const l = this.l;
    switch (this.art) {
      case 'rennen':
        return (l.runde + l.s / ende.rennen) / 2;
      case 'reifen':
        return Math.min(1, (l.halt + l.pins.filter(Boolean).length / soll(l.halt)) / 3);
      case 'essen':
        return l.halt / 8;
      default:
        return Math.min(0.99, l.s / ende[this.art]);
    }
  }
  /** Die Taste erscheint erst kurz vor der Stelle, an der man sie braucht. */
  get zeichen() {
    const l = this.l;
    if (this.art === 'rennen' && l.runde && !l.muetzen.every(Boolean)) return undefined;
    const naechste =
      this.art === 'kugel' ? schranke(l.halt) : this.art === 'essen' ? kunde(Math.min(7, l.halt), l.zeit).s : this.art === 'rennen' ? huerden.find((s) => s > l.s) : undefined;
    return this.art === 'kugel' || this.art === 'rennen' || this.art === 'essen' ? (naechste !== undefined && naechste > l.s - 4 && naechste - l.s < T.STORY_TASTE_M ? undefined : null) : undefined;
  }
  /** Der nächste Handgriff, für Vorführung und Signal. */
  get tipp() {
    const l = this.l;
    switch (this.art) {
      case 'taxi':
        if (l.s >= 322) return 'Lass am Pfeil die Leertaste los und spring aufs Dach.';
        return l.halt ? 'Halte V und lenk zwischen die grünen Pylonen.' : 'Fahr hinten ans Taxi heran und halte V.';
      case 'daecher':
        return 'Lass am Pfeil die Leertaste los und spring aufs nächste Dach.';
      case 'kugel':
        return 'Spring am Pfeil über die Schranke.';
      case 'essen':
        return 'Spring neben der ausgestreckten Hand.';
      case 'reifen':
        return 'Lenk genau in den Reifen und lass ihn auf die Pylonen rollen.';
      case 'fahne':
        return l.halt >= 8 ? 'Spring am letzten Pfeil zur Fahne.' : 'Lenk mitten auf die grüne Motorhaube.';
      case 'rennen':
        return l.runde && !l.muetzen.every(Boolean) ? 'Halte V beim Überholen dicht neben den Brüdern.' : 'Spring am Pfeil über die Schranke.';
    }
  }
  /** Am Haken und beim Schnappen nach der Mütze darf V keine Schiene fangen. */
  get schienenwahl() {
    return this.art === 'taxi' || (this.art === 'rennen' && this.l.runde) ? KEINE_SCHIENEN : undefined;
  }
  reset(ganz: boolean) {
    if (ganz) {
      this.punkt.merke(anfang(this.art));
      this.unfall = undefined;
    }
    this.l = this.punkt.laden();
  }
  boden(p: Vec3) {
    const l = this.l,
      k = this.bahn.koordinaten(p, l.s),
      { s, q } = k,
      y = this.bahn.ort(s).y;
    switch (this.art) {
      case 'taxi':
        if (l.halt === slalom.length + 1 && s >= 326) return auflage(k, { s: l.auto, q: 0 }, 5, 3.8 * l.fang, 1.35, 'taxi');
        break;
      case 'daecher':
        for (let i = l.halt; i < Math.min(daecher.length, l.halt + 2); i++) {
          const a = dach(i, l.zeit);
          const hit = auflage(k, a, 2 * a.lang, 2 * a.breit * l.fang, y + a.h, 'dach' + i);
          if (hit) return hit;
        }
        break;
      case 'fahne': {
        if (l.halt < 8) {
          const a = rampe(l.halt, l.s),
            d = s - a.s;
          if (d >= -5 && d <= 2) {
            if (Math.abs(q - a.q) < 2.05 * l.fang) return { y: y + (5 + d) * 0.32, id: 'rampe' };
            if (a.lift && Math.abs(q + a.q) < 2.2 * l.fang) return { y: y + Math.min(1.7, (5 + d) * 0.37), id: 'lift' };
          }
        }
        if (Math.abs(q) <= 6.4) return { y, id: 'auffahrt' };
        break;
      }
      case 'rennen':
      case 'kugel': {
        // Nach der Ziellinie läuft das Brett über den Rand des Beckens aus.
        if (this.art === 'kugel' && l.s >= ende.kugel) {
          const abstand = Math.hypot(p.x - 99, p.z - 48);
          if (abstand < 7) return { y: Math.min(0.71, (7 - abstand) * 0.3), id: 'brunnen' };
        }
        const innen = steg(s);
        if (innen !== null && Math.abs(q - innen) < 2.6 && q < -9.1 && (l.innen || l.pop > s - 14)) return { y, id: 'steg' };
      }
    }
    return null;
  }
  // Nur Zugkraft, keine Korrektur von Winkel oder Spur. Kontakt mit dem
  // Bruder verdrängt den Fahrer quer, unabhängig vom Kurvenverlauf.
  zug(p: Vec3, fwd: Vec3, speed: number, f: InputFrame) {
    const l = this.l;
    l.griff = f.held.grind;
    const { s } = this.bahn.koordinaten(p, l.s);
    // Die Zielfahrt dauert noch anderthalb Sekunden. Auf dem letzten Dach
    // und hinter dem Rennziel reicht ein kurzer Auslauf bis zur Siegespose.
    if ((this.art === 'daecher' && l.halt === daecher.length - 1) ||
        (this.art === 'rennen' && l.runde && l.s >= ende.rennen))
      return { dir: fwd, tempo: Math.min(speed, T.CAB_AUSLAUF) };
    if (this.art === 'taxi' && l.halt) {
      const tempo = (s >= 326 ? 10 : T.CAB_TEMPO + (l.boost ? 2.5 : 0)) + Math.max(-3, Math.min(3, (l.auto - s - 3.52) * 6));
      return { dir: fwd, tempo };
    }
    if (this.art === 'fahne') {
      const d = this.boden(p);
      if (d?.id === 'rampe' && p.y - this.bahn.ort(s).y > 1.3 && !l.rampe) {
        l.rampe = true;
        return { dir: fwd, tempo: T.CAB_LIFT + 2, absprung: T.CAB_SPRUNG };
      }
      return { dir: fwd, tempo: Math.min(T.CAB_LIFT + (l.schub > 0 ? 2 : 0), speed) };
    }
    if (this.art === 'rennen' && l.rempler) {
      const d = l.rempler / T.SIM_HZ;
      return { dir: { x: fwd.x + fwd.z * d, y: fwd.y, z: fwd.z - fwd.x * d }, tempo: speed * 0.998 };
    }
    // Wer an einer Schranke hängen bleibt, stolpert kurz.
    if (l.zeit - l.stolper < 0.55) return { dir: fwd, tempo: Math.min(speed, 8) };
    const limit = this.art === 'daecher' ? T.CAB_DACH : this.art === 'reifen' ? T.CAB_BAHN : this.art === 'essen' ? T.CAB_LIFT : T.CAB_VMAX;
    const schub = l.boost > 0 ? 3 : l.sog ? T.CAB_SOG : 0;
    return { dir: fwd, tempo: Math.min(limit + schub, speed + (schub * 4) / T.SIM_HZ) };
  }
  schritt(t: Takt): Ergebnis {
    this.unfall = undefined;
    const l = this.l,
      k = t.bild.skater,
      vor = l.halt;
    l.fang = t.fang;
    l.vor = l.s;
    l.zeit = t.zeit;
    Object.assign(l, this.bahn.koordinaten(k.pos, l.s));
    const d = this.bahn.richtung(l.s);
    l.quer = k.vel.x * d.z - k.vel.z * d.x;
    l.h = k.pos.y - this.bahn.ort(l.s).y;
    for (const e of t.events) {
      if (e.type === 'pop') {
        l.pop = l.s;
        l.flip = false;
      }
      if (e.type === 'trickStart' && e.category === 'flip') l.flip = true;
    }
    if (this.art === 'fahne') l.schub = Math.max(0, l.schub - t.dt);
    if (this.art === 'rennen' || this.art === 'kugel') {
      l.innen = k.surface?.surfaceId === 'steg';
      l.boost = k.state === 'Grind' && l.q > 6 ? 1.8 : Math.max(0, l.boost - t.dt);
    }
    const innen = steg(l.s);
    const abkuerzung = (this.art === 'rennen' || this.art === 'kugel') && innen !== null && l.q < -8 && l.q > innen - 3.2;
    if (this.art === 'daecher' && l.h < -0.75 && Math.abs(l.q) <= 9.95) return weil('Du bist vom Dach gefallen! Spring am Rand ab und ziel auf das nächste Dach.');
    if (l.h < -0.75 || (!abkuerzung && Math.abs(l.q) > (this.art === 'essen' ? 13 : 9.95)) || l.s < 0 || l.s > this.bahn.laenge + 1) return weil('Von der Bahn abgekommen! Lenk zurück zur Mitte.');
    const ergebnis = regeln[this.art](l, t);
    if (ergebnis === 'wechsel') {
      this.punkt.merke({ ...anfang(this.art), ...(this.art === 'rennen' ? { runde: 1, muetzen: l.muetzen, halt: 1 + l.muetzen.filter(Boolean).length } : { halt: l.halt || 1 }), zeit: t.zeit });
      this.reset(false);
    } else if (ergebnis === 'weiter' && this.art !== 'rennen') {
      let punkt: Lage | undefined;
      if (this.art === 'kugel' && Math.floor(l.s / DECK) > Math.floor(this.punkt.ort.s / DECK))
        punkt = { ...l, q: 0, ball: l.s - 10, innen: false };
      if (this.art === 'taxi' && l.halt > vor && l.halt > 1) punkt = { ...l, s: l.s + 5, q: slalom[l.halt - 2][1], auto: l.s + 8.52, los: -0.8 };
      if (this.art === 'daecher' && l.halt > vor) {
        const a = dach(l.halt, l.zeit);
        punkt = { ...l, s: a.s - (a.typ === 'bus' ? 4 : a.typ === 'kurve' ? 19 : 1), q: a.q };
      }
      if (this.art === 'essen' && l.halt > vor) punkt = { ...l, s: l.s + 6, q: 0 };
      if (this.art === 'fahne' && l.halt > vor) punkt = { ...l, s: stufen[l.halt - 1] + 11, q: 0 };
      if (punkt) this.punkt.merke({ ...punkt, treffer: -10, h: 0, flip: false, pop: -100, griff: false });
    }
    return ergebnis;
  }
}
