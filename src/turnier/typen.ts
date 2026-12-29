/** src/turnier/typen.ts: ein Turnier als Daten. Free Play und Story rufen dasselbe System auf, sie liefern nur andere Daten. */
import type { MapId, Vec3 } from '../core/types';

export const STUFEN = ['leicht', 'normal', 'schwer'] as const;
export type Stufe = (typeof STUFEN)[number];
export const REGELN = ['keine', 'wasser', 'licht'] as const;
export type RegelArt = (typeof REGELN)[number];

export type CrewId = 'tiles' | 'prime' | 'shift' | 'cab44' | 'box' | 'roth' | 'block9';
/** Wie jemand fährt: selten und riesig, immer sicher, alles auf einmal mit vielen Stürzen, oder gemischt. */
export type Stil = 'gross' | 'sicher' | 'wild' | 'gemischt';

export interface Fahrer {
  readonly id: string;
  readonly name: string;
  readonly crew: CrewId;
  readonly stil: Stil;
  /** 0 = schwächster, 1 = stärkster Fahrer der Stadt. */
  readonly staerke: number;
  /** Eigenes Wandbild (public/turnier/<bild>.webp). */
  readonly bild?: string;
}

/** Teil der Karte, in dem Tricks zählen. Fehlt er, zählt die ganze Karte. */
export interface Bereich { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number }

export interface RundeDef {
  readonly id: 'quali' | 'viertel' | 'halb' | 'finale';
  /** quali: jeder für sich, die Besten kommen weiter. duell: zwei fahren gleichzeitig. */
  readonly art: 'quali' | 'duell';
  readonly dauerS: number;
  /** Läufe je Fahrer in der Qualifikation, der beste zählt. */
  readonly laeufe: number;
  /** So viele kommen weiter. */
  readonly weiter: number;
  /** Duell: so viele Siege braucht man. */
  readonly siege: number;
  readonly regel: RegelArt;
  /** Wie weit die Hausregel in dieser Runde schon ist, 0 bis 1, je Durchgang ein Paar [Anfang, Ende]. Der letzte gilt auch für alle weiteren. */
  readonly druck: readonly (readonly [number, number])[];
  readonly bereich?: Bereich;
  /** Fester Startplatz. Ohne ihn beginnt der Lauf auf der Linie des Gegners. */
  readonly start?: { readonly pos: Vec3; readonly dir: Vec3 };
  /** Fester Leistungsbereich des Gegners für diese Storyrunde, vor dem Start ausgelost. */
  readonly punktebereich?: readonly [number, number];
  /** Hinweise direkt beim Start und nach einer gewonnenen Runde. */
  readonly ansage?: string;
  readonly erfolg?: string;
  readonly mast?: readonly [number,number,number];
  readonly linie?: string;
  readonly lichtfahrt?: readonly {readonly linie:string;readonly radius:number}[];
  readonly versatz?: number;
  /** Fester Gegner (Story). */
  readonly gegner?: string;
}

export interface TurnierDef {
  readonly karte: MapId;
  readonly regel: RegelArt;
  readonly stufe: Stufe;
  readonly story?: { readonly boss: string; readonly heim: readonly string[]; readonly faktor: number; readonly sieg: string; readonly farbe: string };
  /** Alle Teilnehmer, der Spieler ist 'sub'. */
  readonly feld: readonly string[];
  readonly runden: readonly RundeDef[];
}

/** Alles, was ein einzelner Lauf wissen muss. */
export interface LaufPlan {
  readonly karte: MapId;
  readonly runde: RundeDef;
  /** Durchgang in dieser Runde, ab 0. */
  readonly durchgang: number;
  readonly stufe: Stufe;
  readonly seed: number;
  /** Gegner und seine Punktzahl in diesem Lauf, null = allein auf der Strecke. */
  readonly gegner: { readonly id: string; readonly punkte: number } | null;
  /** Stand im Duell: Siege von Spieler und Gegner. */
  readonly siege: readonly [number, number];
}
