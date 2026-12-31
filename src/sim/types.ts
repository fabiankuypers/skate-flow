/** src/sim/types.ts: Vertrag zwischen Simulation und App: gleicher Startwert + gleiche Eingaben = gleicher Lauf. */
import type { InputFrame, LevelId, RunMode, SimSnapshot, Vec3 } from '../core/types';
import type { SimEvent } from '../core/events';
import type { BuiltLevel,BuiltRail } from '../levels/types';

export interface WorldConfig {
  readonly level: BuiltLevel;
  readonly mode: RunMode;
  /** Seeds the sim Rng (needle start sign, anything random). Same seed + same frames = same run. */
  readonly seed: number;
  /** Run length override for tests; default TUNING.RUN_LENGTH_S. */
  readonly runLengthS?: number;
  /** Crazy-Modus: Wunderkisten, Wahnsinn-Leiste und Großereignisse. Fehlt = an. */
  readonly crazy?: boolean;
  /** Der Fahrer hat die Krone des Affenkönigs schon gewonnen. */
  readonly krone?: boolean;
  /** Schon geholte Trophäen dieser Karte als Bitmaske (levels/weit/aufgaben.ts). */
  readonly trophaeen?: number;
  /** Turnier: Hausregel und Moment. Dann gibt es weder S-K-A-T-E noch die Runde der Karte. */
  readonly regel?: WeltRegel;
}

/** Was der Fahrkern von einer Hausregel wissen muss (turnier/duell.ts). Reine Funktionen des Ticks, damit ein Lauf wiederholbar bleibt. */
/** Welche Schienen gerade greifen. key wechselt mit der Auswahl. */
export interface Schienenwahl { readonly key:string; greift(id:string):boolean }
export interface Fahrhilfe {
  /** Während einer Mission greifen nur ihre eigenen Schienen, sonst alle. */
  readonly schienenwahl?:Schienenwahl;
  /** Tasten auch in der Luft und zu Fuß erfassen. */
  eingabe?(f:InputFrame):void;
  /** Ein beweglicher Träger übernimmt den Körper nur während des Kontakts. */
  tragen?(f:InputFrame):{pos:Vec3;dir:Vec3;tempo:number;sprung:boolean}|null;
  readonly schwerkraft?:number;
  /** Schleudern und Beschleuniger der Karte ruhen, solange dieses Spiel läuft. */
  readonly ohneSchwung?:boolean;
  /** Landungen enden hier nie in einem Sturz. */
  readonly weicheLandung?:boolean;
  /** Ein Flip beim Hochrollen gilt, sobald das Brett die Kante verlässt, egal wie früh er kam. */
  readonly vormerken?:boolean;
  /** ↑ und ↓ dienen hier nur dem Tempo. Ein Manual aus Versehen würde die Mission mit einem Sturz beenden. */
  readonly ohneManual?:boolean;
  /** Beim Start dieses Duells zählen alle Tricks wieder zum vollen Wert. */
  readonly eigeneWertung?:boolean;
  readonly lenkung?:number;
  /** Schienen, die nur während dieser Aufgabe vorhanden sind. */
  readonly schienen?:readonly BuiltRail[];
  /** Nur die Oberseite trägt. Von unten und von der Seite kann nichts einklemmen. */
  boden(p:Vec3):{y:number;id:string}|null;
  zug(p:Vec3,fwd:Vec3,speed:number,f:InputFrame):{dir:Vec3;tempo:number;absprung?:number};
}
export interface WeltRegel {
  readonly fahrt?:Fahrhilfe;
  /** In einer Mission: nur diese Schienen nehmen das Brett an, durch alle anderen rollt man hindurch. */
  readonly schienenwahl?:Schienenwahl;
  readonly ohneManual?:boolean;
  /** Die Richtung zum Flip dreht den Fahrer nicht mit: ← und C zusammen landen gerade. */
  readonly flipGerade?:boolean;
  /** Die Mission braucht keine Schleuder: Alle ruhen. */
  readonly ohneSchleudern?:boolean;
  /** Die Balance ruht: nach geschaffter Übung und in der ersten Manual-Übung. */
  readonly sicher?:boolean;
  readonly werk?: import('../flow/werk').WerkPlan;
  /** Himmelstore, Inseln und Reisen der Karte bleiben offen (zu zweit). */
  readonly offen?:boolean;
  /** Zählt ein Trick an dieser Stelle? */
  zaehlt(tick: number, pos: Vec3): boolean;
  /** Punkte mal beim Einlösen. */
  faktor(tick: number): number;
  /** Wasserstand in m, null = trocken. */
  wasser(tick: number): number | null;
  /** So tief darf man stehen, ohne umgerissen zu werden (m). */
  readonly watenM: number;
  /** Trockener Platz in der Nähe. */
  trocken(tick: number, pos: Vec3): { readonly pos: Vec3; readonly dir: Vec3 };
}

export interface WorldStepResult {
  readonly snapshot: SimSnapshot;
  /** Events of this tick, in the order they happened. */
  readonly events: readonly SimEvent[];
}

export interface SkaterWorld {
  readonly werk?: import('../flow/werk').WerkStand;
  readonly levelId: LevelId;
  /** Ticks simulated so far; the next frame must carry this tick index. */
  readonly tick: number;
  /** Latest snapshot (the spawn snapshot before the first step). */
  readonly snapshot: SimSnapshot;
  /** Advance exactly one fixed tick. */
  step(frame: InputFrame): WorldStepResult;
  /** Debug / e2e: place the skater (REQ-DEP-07 teleport). */
  teleport(pos: Vec3, dir: Vec3, speed: number): void;
  /** FINAL of the most recently banked combo (0 if none). */
  readonly lastBanked: number;
}
