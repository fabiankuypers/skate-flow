/**
 * src/look/weit/rummel.ts: die Lage des Rummels. Eine einzige gemeinsame Stelle, an der alles Bewegte der Bildwelt abliest, was der
 * Fahrer gerade treibt: Wo ist er, wie heiß ist die Kombo, schlägt die Musik, läuft gerade ein Großereignis? Geschrieben wird sie nur
 * vom Spiel (app/rummelLeiter.ts) und von den Proben unter dev/, gelesen von Publikum, Begleitern, Großereignissen und Himmel.
 * Nur Bild: nichts hier wirkt auf den Fahrkern zurück.
 */

import type { SkaterStateName } from '../../core/types';

/** Was der Fahrer zuletzt getan hat. Neue Tat = neue Nummer `n`; `t` ist die Uhr aus RUMMEL.t. */
export interface Tat {
  readonly n: number;
  readonly art: 'landung' | 'bank' | 'sturz' | 'gap' | 'krach' | 'schleuder' | 'start';
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** 0..1: kleine Landung bis Riesenkombo. */
  readonly kraft: number;
}

/** Jemand wurde geschubst, schimpft oder ist wieder gut (mengeSchubs.ts). Die Sitzung holt die Meldungen je Bild ab und gibt sie dem Ton. */
export interface Rempler {
  readonly was: 'schubs' | 'weicht' | 'schimpf' | 'versoehnt' | 'lacht';
  readonly wer: 'mensch' | 'hund' | 'affe';
  readonly x: number; readonly y: number; readonly z: number;
  readonly kraft: number;
  /** 0..1, feste Stimme dieser Person. */
  readonly stimme: number;
}

/** Turnier: Wem sieht das Publikum zu? Anteile 0 bis 1; der Rest dreht der Strecke den Rücken zu. */
export interface Fans {
  spieler: number;
  gegner: number;
  /** Aufregung der beiden Lager, 0 bis 1. */
  hitze: number;
  hitzeG: number;
  /** Wo der Gegner gerade ist. */
  gx: number; gy: number; gz: number;
  /** Taten des Gegners, wie `tat`. */
  tat: Tat;
}

/** Was der Fahrer in diesem Bild tut. Grundlage der Eigenheiten je Karte (eigenheit/). */
export interface Fahrt {
  zustand: SkaterStateName;
  /** Kennung der Schiene, solange gegrindet wird, und die Meter darauf. */
  schiene: string | null;
  schieneM: number;
  /** Sekunden im laufenden Manual, 0 = keiner. */
  manualS: number;
  /** Nadel der Balance, -1 bis 1; 0 ohne Balance. */
  nadel: number;
  /** Laufender Trick (Flip, Grab, Special, Grindart) oder null. */
  trick: string | null;
  grab: boolean;
  /** Rollt rückwärts. */
  rueck: boolean;
  /** Teile und Faktor der laufenden Kombo, 0 = keine. */
  teile: number;
  faktor: number;
  /** Höchster Punkt des laufenden Flugs (m, absolut). */
  hoch: number;
}
/** Letzte saubere Landung aus der Luft. */
export interface Landung { readonly n: number; readonly x: number; readonly y: number; readonly z: number; /** Fallhöhe vom Scheitel in m, Zeit in der Luft in s. */ readonly fall: number; readonly luftS: number; readonly grab: boolean; readonly rueck: boolean; /** Tricks in diesem Flug. */ readonly tricks: readonly string[] }
/** Geräusch einer Eigenheit; die Sitzung holt es je Bild ab (audio/eigen/). ton: Halbtöne oder Nummer, je nach Klang. */
export interface Klang { readonly was: string; readonly x: number; readonly y: number; readonly z: number; readonly kraft: number; readonly ton?: number }

export interface Rummel {
  /** Dieselbe Uhr, die jeBild(t) bekommt (Sekunden). */
  t: number;
  /** Fortlaufende Schläge der Musik; der Nachkommateil ist die Phase im Schlag. */
  takt: number;
  /** Wucht des laufenden Schlags: springt weich auf 1 und fällt bis zum nächsten auf 0. */
  schlag: number;
  /** Hitze der Kombo in ganzen Stufen, 0 bis 4. */
  stufe: number;
  /** Aufregung, weich nachgeführt, 0 = Alltag, 1 = alle drehen durch. Steigt mit Kombo und Großereignis. */
  wild: number;
  /** Fahrer: Ort, waagerechte Blickrichtung (Länge 1), Tempo in m/s, in der Luft? */
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  tempo: number;
  luft: boolean;
  /** Lauf der Zeit im Fahrkern: 1 = normal, darunter Zeitlupe. */
  lupe: number;
  /** Großereignis: 0 = aus, blendet in 1,5 s auf 1 ein und am Ende in 2,5 s wieder aus. */
  wahn: number;
  /** Welches der beiden Großereignisse der Karte (bleibt nach dem Ende stehen, bis das nächste beginnt). */
  nr: 0 | 1;
  /** Sekunden seit Beginn des Großereignisses und seine ganze Dauer. */
  seit: number;
  dauer: number;
  /** Wie weit die Aufgabe des Großereignisses geschafft ist, 0 bis 1. */
  fortschritt: number;
  /** Fertige Runden der Karte: Mit jeder bleibt der Ort ein Stück wilder. */
  runden: number;
  /** Geschaffte Stationen der laufenden Runde als Bitmaske (Reihenfolge in levels/weit/runde.ts). */
  stationen: number;
  /** Normaler Modus: Publikum in kleiner Besetzung, kein Himmel, kein Tanz, keine Großereignisse außer dem König der Affen. */
  ruhig: boolean;
  /** Ein Bühnenspiel der Oper läuft: Schleudern mit ruhtInBuehne sind weg. */
  buehne: boolean;
  /** Der Auftrag kommt ohne Schleudern aus: Alle ruhen und sind unsichtbar. */
  ohneSchwung: boolean;
  /** Der Auftrag braucht keine Schleuder. Sie ruhen und sind unsichtbar, die Bänder laufen weiter. */
  ohneSchleudern: boolean;
  /** Die Eigenheit der Karte ruht (Aufträge mit eigener Bühne, Flut). */
  eigenRuhe: boolean;
  /** Kronenturm: Ein Auftrag führt die Krone selbst vor, die große auf dem Dach ist solange weg. */
  kroneWeg: boolean;
  /** Kronenturm: Beim Fensterputzen bleiben die Zimmer hinter den Hängen dunkel, sonst sieht man das Weiß nicht. */
  zimmerDunkel: boolean;
  /** Ein Auftrag läuft: Eigenheiten halten sich zurück, damit Zielobjekte lesbar bleiben. */
  auftrag: boolean;
  /** Der König hat seine Krone gerade abgegeben. eindruck: wie weit sie schon wackelt, 0 bis 1. */
  krone: boolean;
  eindruck: number;
  /** Generalprobe vor dem Lauf: Jede Sorte zeichnet sich mindestens einmal, damit im Lauf kein Shader mehr übersetzt wird. */
  probe: boolean;
  /** Verrückter Flug (levels/reisen.ts): Er läuft, solange nicht null. n zählt jeden neuen Flug. */
  reise: { readonly n: number; readonly id: string; readonly art: 'gong' | 'wal' | 'padel' | 'rutsche'; readonly t: number; readonly dauer: number; readonly verdeckt: boolean } | null;
  tat: Tat;
  /** Zuletzt eingelöste Kombo: neue Kombo = neue Nummer. Die Regenbogendruckerei druckt daraus das Plakat. */
  abzug: { readonly n: number; readonly punkte: number };
  /** Letzter Schlag mit dem Brett: neuer Schlag = neue Nummer. (dx, dz) = Richtung, Länge 1. Wer davor steht, fliegt aus dem Weg (mengeSchubs.ts). */
  hieb: { readonly n: number; readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number };
  readonly rempler: Rempler[];
  readonly fahrt: Fahrt;
  flug: Landung;
  readonly klaenge: Klang[];
  /** Nur im Turnier. */
  fans: Fans | null;
}

export const RUMMEL: Rummel = {
  t: 0, takt: 0, schlag: 0, stufe: 0, wild: 0, x: 0, y: 0, z: 0, dx: 0, dz: -1, tempo: 0, luft: false, lupe: 1, wahn: 0, nr: 0, seit: 0, dauer: 26, fortschritt: 0, runden: 0, stationen: 0, ruhig: false, buehne: false, ohneSchwung: false, ohneSchleudern: false, eigenRuhe: false, kroneWeg: false, zimmerDunkel: false, auftrag: false, krone: false, eindruck: 0, probe: false, reise: null,
  tat: { n: 0, art: 'start', t: -99, x: 0, y: 0, z: 0, kraft: 0 },
  abzug: { n: 0, punkte: 0 },
  hieb: { n: 0, x: 0, y: 0, z: 0, dx: 0, dz: -1 },
  rempler: [],
  fahrt: { zustand: 'Grounded', schiene: null, schieneM: 0, manualS: 0, nadel: 0, trick: null, grab: false, rueck: false, teile: 0, faktor: 0, hoch: 0 },
  flug: { n: 0, x: 0, y: 0, z: 0, fall: 0, luftS: 0, grab: false, rueck: false, tricks: [] },
  klaenge: [],
  fans: null,
};

/** Spur des Fahrers: alle 0,05 s ein Punkt, gut zehn Sekunden lang. */
const N = 220, TAKT_S = 0.05;
const spur = new Float32Array(N * 3);
let kopf = 0, naechste = -1;

/** Je Bild nach dem Setzen von t, x, y, z aufrufen. */
export function spurWeiter(): void {
  if (naechste < 0 || RUMMEL.t < naechste - 1 || RUMMEL.t > naechste + 2) {
    for (let i = 0; i < N; i++) spur.set([RUMMEL.x, RUMMEL.y, RUMMEL.z], i * 3);
    naechste = RUMMEL.t;
  }
  while (RUMMEL.t >= naechste) {
    kopf = (kopf + 1) % N;
    spur.set([RUMMEL.x, RUMMEL.y, RUMMEL.z], kopf * 3);
    naechste += TAKT_S;
  }
}

/** Wo der Fahrer vor s Sekunden war (0 bis 10). Begleiter fahren und fliegen genau hier hinterher: Der Weg ist immer frei. */
export function spurVor(s: number, o: { x: number; y: number; z: number }): void {
  const q = Math.min(N - 2, Math.max(0, s / TAKT_S)), i = Math.floor(q), f = q - i, a = ((kopf - i + N) % N) * 3, b = ((kopf - i - 1 + N) % N) * 3;
  o.x = spur[a]! + (spur[b]! - spur[a]!) * f;
  o.y = spur[a + 1]! + (spur[b + 1]! - spur[a + 1]!) * f;
  o.z = spur[a + 2]! + (spur[b + 2]! - spur[a + 2]!) * f;
}

/** Zweite Zeile zum Titel: die Aufgabe (levels/weit/aufgaben.ts), {n} = so viel ist nötig. */
export const EREIGNIS_TIPP: Readonly<Record<string, readonly [string, string]>> = {
  arroyo: ['Zeig der Echse Kombos für {n} Punkte!', 'Spring vor den Aliens über {n} Gaps!'],
  kohPhangan: ['Grinde {n} Meter, bevor der Krake wieder abtaucht!', 'Sammle {n} Meter Flughöhe, bevor der Mond verschwindet!'],
  sriThanu: ['Jede Schiene macht dich schneller. Grinde {n} Meter!', 'Jede Schiene macht dich schneller. Grinde {n} Meter!'],
  laternenbucht: ['Grinde {n} Meter, solange der Drache fliegt!', 'Grinde {n} Meter, solange der Drache fliegt!'],
  canggu: ['Grinde {n} Meter, bevor der Drache wegfliegt!', 'Zeig der Ente Kombos für {n} Punkte!'],
  ubud: ['Zeig ihm Tricks, bis er dir seine Krone gibt!', 'Spring im Dschungel über {n} Gaps!'],
  uluwatu: ['Sammle {n} Meter Flughöhe unter den Walen!', 'Grinde {n} Meter, bevor die Insel weg ist!'],
  regenbogen: ['Schaff {n} Gaps, damit das Bild wieder stimmt!', 'Grinde {n} Meter, bevor das Papier ausgeht!'],
  kronenturm: ['Sammle {n} Meter Flughöhe zwischen den Sternen!', 'Grinde {n} Meter, solange der Himmel tanzt!'],
  oper: ['Zeig der Diva Kombos für {n} Punkte!', 'Sammle {n} Meter Flughöhe unter den Noten!'],
  westside: ['Grinde {n} Meter durch den Taxi-Sturm!', 'Spring im Neonlicht über {n} Gaps!'],
  stahlwerk: ['Alle Gleise stehen unter Strom. Grinde {n} Meter!', 'Zeig dem Stahlriesen Kombos für {n} Punkte!'],
  galleria: ['Spring unter der Kuppel über {n} Gaps!', 'Grinde {n} Meter durch den Donut-Regen!'],
  northside: ['Sammle {n} Meter Flughöhe über dem Becken!', 'Zeig dem Flamingo Kombos für {n} Punkte!'],
};

/** Namen der beiden Großereignisse je Karte: stehen groß im Bild, wenn sie beginnen. */
export const GROSSEREIGNISSE: Readonly<Record<string, readonly [string, string]>> = {
  arroyo: ['Die Riesenechse ist los', 'Sie sind gelandet'],
  kohPhangan: ['Der Krake erwacht', 'Der Mond legt auf'],
  canggu: ['Der Drache lebt', 'Die große Ente'],
  laternenbucht: ['Das große Lichterfest', 'Das große Lichterfest'],
  sriThanu: ['Alles steht unter Strom', 'Alles steht unter Strom'],
  ubud: ['König der Affen', 'Der Dschungel platzt'],
  uluwatu: ['Der Himmel ist ein Meer', 'Die Insel schwimmt weg'],
  regenbogen: ['Die Druckerei hat Schluckauf', 'Die Rechnung kommt'],
  kronenturm: ['Der Sternenregen', 'Die Krone geht auf Reisen'],
  oper: ['Große Arie', 'Vorhang auf'],
  westside: ['Taxi-Wirbelsturm', 'Nachtschicht in Neon'],
  stahlwerk: ['Die Schmelze kocht', 'Hochspannung im Werk'],
  galleria: ['Donut-Regen', 'Schlussverkauf'],
  northside: ['Flamingo-Parade', 'Arschbombe des Jahres'],
};
