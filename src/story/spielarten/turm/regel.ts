import { abstand } from "../oper/raum";
import { abbau, schicht, platz } from "./buero";
import { flecken, glasZiel, gondel, wischen } from "./glas";
import { wechsel, stab } from "./staffel";
import { segeln, windZiel, landeplatz, heli } from "./wind";
import { feiern, gast } from "./parade";
import type { InputFrame, Vec3 } from "../../../core/types";
import { TUNING as T } from "../../../core/tuning";
import { t } from "../../../core/sprache";
import { Etappe, KEINE_SCHIENEN, weil, type Spielart, type Takt, type Ergebnis } from "../baukasten";
import { daten, orte, type Spiel } from "./daten";
import { auflage, kabine, fahren } from "./aufzug";
import { jagen, kugel } from "./finale";
import { stock } from "../../../levels/kronenturm";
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
    ton: -20,
    treffer: -20,
    pop: -10,
    luft: false,
    griff: false,
    greifen: false,
    ruf: false,
    hilfe: 1,
    weg: false,
    hand: false,
    gleich: 1e6,
    hub: [1e6, 1e6, 1e6, 1e6, 1e6, 1e6],
    notruf: 1e6,
    /** Auf diesem Aufzugdach stand der Spieler zuletzt. */
    oben: -1,
    stoss: 0,
    prall: { x: 84, z: 30 },
    punkte: 0,
    buero: schicht(),
    sauber: flecken.map(() => false),
    marke: 0,
    geputzt: 0,
    seife: -20,
    kraft: -20,
    wind: [] as number[],
    reihe: [] as number[],
    spur: [] as Vec3[],
  };
}
export type Stand = ReturnType<typeof anfang>;
export class Turm implements Spielart {
  l: Stand;
  unfall?: Stand;
  readonly art: Spiel;
  readonly info;
  private punkt: Etappe<Stand>;
  private faellig = false;
  constructor(art: Spiel) {
    this.art = art;
    this.l = anfang(art);
    this.punkt = new Etappe(this.l);
    this.info = daten.find((d) => d[1] === art)!;
  }
  get start() {
    const { pos, dir } = this.punkt.ort;
    return { pos: { ...pos, y: pos.y + 0.05 }, dir };
  }
  get punktZeit() {
    return this.punkt.zeit;
  }
  get halt() {
    return this.l.n;
  }
  get anteil() {
    return this.punkte
      ? Math.min(1, this.l.punkte / this.gegner)
      : this.halt / this.info[5];
  }
  get symbol() {
    return this.info[8];
  }
  get fehler() {
    return this.info[4];
  }
  get titel() {
    return this.info[2];
  }
  get punkte() {
    return this.art === "haus" || this.art === "cass";
  }
  get gegner() {
    return Math.floor(
      (this.art === "haus" ? T.TURM_HAUS : T.TURM_CASS) / this.l.hilfe,
    );
  }
  get eigeneWertung() {
    return this.punkte;
  }
  get ohneManual() {
    return !this.punkte;
  }
  /** Beim Segeln führt die Jacke das Brett: Jede Landung auf dem Dach steht. */
  get weicheLandung() {
    return this.art === "wind";
  }
  get ohneSchwung() {
    return !this.punkte;
  }
  get cassPunkte() {
    // Cass landet eine eigene Folge. Dieselben Landungen gelten auch im Wiederholungslauf.
    const anteil = [
      [1, 0.05],
      [3, 0.15],
      [6.7, 0.3],
      [9, 0.46],
      [11.6, 0.62],
      [13.8, 0.765],
      [16.4, 0.9],
      [20, 0.95],
      [32, 1],
    ].reduce((wert, [ab, teil]) => ((this.unfall ?? this.l).zeit >= ab ? teil : wert), 0);
    return Math.round(this.gegner * anteil);
  }
  get anzeige() {
    const l = this.unfall ?? this.l;
    if (this.art === "cass") return t("Du") + " " + l.punkte + " : " + this.cassPunkte + " Cass";
    if (this.art === "glas") return l.n + " % / 80 %";
    return this.punkte
      ? l.punkte + " / " + (this.gegner + 1)
      : l.n + " / " + this.info[5];
  }
  get ziel(): Vec3 | undefined {
    if (this.unfall) return;
    const l = this.l;
    if (l.art === "lift") return kabine(l, Math.min(5, l.n));
    if (l.art === "krone")
      return l.n === 8 ? { x: 81, y: 0, z: 255 } : kugel(l);
    if (l.art === "buero") return platz(l);
    if (l.art === "glas") return glasZiel(l);
    if (l.art === "staffel") return stab(l);
    if (l.art === "wind") return windZiel(l);
    if (l.art === "zug") return gast(l);
  }
  /** Der nächste Handgriff, für Vorführung und Signal. */
  get tipp() {
    if (this.unfall) return "Gleich geht es weiter.";
    const l = this.l;
    if (l.n >= this.info[5]) return "Geschafft!";
    if (l.art === "lift") {
      if (l.zeit >= l.gleich) return "Geschafft!";
      return l.oben === l.n && l.pop > l.treffer
        ? "Halte V an der Glocke."
        : "Spring auf das nächste Aufzugdach.";
    }
    if (l.art === "glas") {
      const nah = [0, 1].some((i) => {
        const g = gondel(l, i);
        return Math.abs(g.x - l.s) < 7 && Math.abs(g.z - l.q) < 6;
      });
      return nah ? "Spring über die Gondel!" : this.info[3];
    }
    if (l.art === "wind") return l.luft ? "Halte B zum Segeln." : "Spring am Dachrand ab.";
    if (l.art === "krone" && l.n === 8) return "Fahr zu Cass und hilf ihm auf.";
    if (l.art === "krone" && l.n === 9) return "Fang die Krone!";
    return this.info[3];
  }
  /** Auf dem Dach und in den Büros steht viel Geländer. In den Aufgaben ohne Punkte hält es dich nicht auf. */
  get schienenwahl() {
    return this.punkte ? undefined : KEINE_SCHIENEN;
  }
  reset(ganz: boolean) {
    if (ganz) {
      this.punkt.merke(anfang(this.art));
      this.unfall = undefined;
    }
    this.l = this.punkt.laden();
    this.faellig = false;
  }
  tragen() {
    const l = this.l;
    if (l.art !== "lift" || l.zeit < l.gleich) return null;
    return {
      pos: { ...l.pos, y: kabine(l, 5).y },
      dir: l.dir,
      tempo: 0,
      sprung: false,
    };
  }
  get schwerkraft() {
    return this.art === "lift"
      ? 0.69
      : this.art === "wind"
        ? this.l.greifen
          ? 0.166
          : this.l.griff
            ? 1
            : 0.3
        : 1;
  }
  get lenkung() {
    return this.l.zeit - this.l.seife < 3 ? 0.69 : 1;
  }
  boden(p: Vec3) {
    if (this.art === "wind") {
      // Nach dem Treffer fängt die untere Kante des O den Fahrer auf.
      if (this.l.n === 6)
        return {
          id: "T-Ring",
          y: Math.min(this.l.pos.y, heli(this.l.zeit).y - 2.92),
        };
      return landeplatz(p);
    }
    return this.art === "lift" ? auflage(this.l, p) : null;
  }
  eingabe(f: InputFrame) {
    const l = this.l;
    l.greifen = f.held.grab;
    l.griff = f.held.grind;
    l.ruf = f.pressed.includes("grab");
  }
  zug(_p: Vec3, dir: Vec3, speed: number, _f: InputFrame) {
    const l = this.l;
    let max = 7.9;
    if (l.art === "buero") max = 6.6;
    if (l.art === "zug") max = 8;
    if (l.art === "wind") max = 6.15;
    if (l.art === "glas") {
      max = 7.15;
      speed = Math.max(speed, 5.7);
    }
    if (l.art === "staffel") {
      max = [5.15, 7.2, 8.35, 9][l.n] ?? 0;
      if (l.n === 0) max += 0.54 * Math.sin(l.zeit * 3);
      if (l.n === 1) max = 9.6;
      speed = Math.max(speed, max * 0.93);
    }
    if (l.art === "lift") max = l.zeit >= l.gleich ? 1.12 : T.TURM_LIFT;
    if (l.art === "krone" && l.weg && l.zeit - l.ton < 0.25)
      speed = Math.max(speed, 18);
    if (l.art === "krone")
      max =
        l.n === 8 && Math.hypot(l.s - 81, l.q - 255) < 3.2
          ? 0
          : l.n === 8
            ? 4.7
            : l.weg
              ? 20
              : 8.1 + l.n * 0.38;
    if (this.punkte) max = 36;
    return { dir, tempo: Math.min(speed, l.n === this.info[5] ? 0 : max) };
  }
  schritt(t: Takt): Ergebnis {
    this.unfall = undefined;
    const l = this.l,
      k = t.bild.skater,
      vor = l.n;
    l.zeit = t.zeit;
    l.hilfe = t.fang;
    l.pos = { ...k.pos };
    l.dir = { ...k.forward };
    l.s = k.pos.x;
    l.q = k.pos.z;
    l.luft = k.state === "Air";
    const a = Math.atan2(l.blick.z, l.blick.x),
      d = Math.atan2(k.vel.z, k.vel.x) - a;
    const u = a + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, t.dt * 10);
    if (!l.luft && k.speed > 0.3)
      l.blick = { x: Math.cos(u), y: 0, z: Math.sin(u) };
    for (const e of t.events) {
      if (e.type === "pop") l.pop = l.zeit;
      if (e.type === "comboBanked" && this.punkte) {
        l.punkte += e.final;
        l.ton = t.zeit;
      }
    }
    let ergebnis: Ergebnis = "weiter";
    if (this.punkte) {
      if (t.zeit >= this.info[6]) {
        if (l.punkte <= this.gegner)
          return weil(
            this.art === "cass"
              ? "Cass hatte mehr Punkte! Verbinde Tricks zu langen Kombos."
              : "Zu wenig Punkte! Verbinde Tricks zu langen Kombos.",
          );
        l.n = 1;
        return "ziel";
      }
    } else if (l.art === "lift") ergebnis = fahren(l);
    else if (l.art === "krone") ergebnis = jagen(l, t);
    else if (l.art === "buero") ergebnis = abbau(l, t);
    else if (l.art === "glas") ergebnis = wischen(l, t);
    else if (l.art === "staffel") ergebnis = wechsel(l, t);
    else if (l.art === "wind") ergebnis = segeln(l, t);
    else if (l.art === "zug") ergebnis = feiern(l);
    if (sicherungen[l.art].some((i) => vor < i && l.n >= i)) this.faellig = k.state !== "Grind" || l.art === "buero";
    // Im Büro erst merken, wenn er flach auf dem Boden rollt: Auf der Rampe am Rand stünde er beim Neustart unter dem Holz.
    if (this.faellig && l.n < this.info[5] && (l.art !== "buero" || ((k.state === "Grounded" || k.state === "Crouch") && Math.abs(k.pos.y - stock(k.pos.z)) < 0.1 && k.pos.x > 44 && k.pos.x < 122))) {
      this.faellig = false;
      const p = structuredClone(l);
      if (l.art !== "lift" && l.art !== "wind") p.pos.y = stock(l.q);
      if (l.art === "buero")
        // Beim Weiterfahren steht der Wachmann weit weg, sonst fängt er dich sofort wieder.
        p.buero.mann = [
          { x: 42, z: 178 },
          { x: 124, z: 160 },
          { x: 124, z: 200 },
        ].reduce((a, b) => (abstand(b, p.pos) > abstand(a, p.pos) ? b : a));
      if (l.art === "staffel") p.dir = p.blick = { x: 0, y: 0, z: -1 };
      if (l.art === "krone") {
        p.pos.y = stock(l.q);
        p.dir = p.blick = { x: 0, y: 0, z: 1 };
      }
      this.punkt.merke(p);
    }
    return ergebnis;
  }
}
const sicherungen: Record<Spiel, number[]> = {
  lift: [2, 4],
  krone: [2, 4, 6, 8, 9],
  buero: [15, 30, 45, 60, 75, 90],
  glas: [25, 55],
  haus: [],
  cass: [],
  wind: [2, 4, 5],
  staffel: [1, 2, 3],
  zug: [],
};
