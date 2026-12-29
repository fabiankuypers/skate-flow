/**
 * src/save/types.ts: persisted data (REQ-SAV-01..03). Frozen after M0 (integration track only).
 * Storage is localStorage under SAVE_KEY, every access wrapped in try/catch (src/save/storage.ts,
 * ui track). Writes happen at run end, on menu changes and on Board Lab changes: never inside a sim
 * tick (REQ-SAV-03).
 */

import {
  DEFAULT_BOARD, DEFAULT_OPTIONS, type BoardConfig, type GameOptions, type MapId,
} from '../core/types';
import { MAP_IDS } from '../data/maps';

export const SAVE_KEY = 'skateFlow.v1';
export const SAVE_VERSION = 1;

export interface CareerProgress {
  /** Geschaffte Ziele je Karte, über alle Läufe gesammelt. */
  readonly goals: Readonly<Record<MapId, readonly string[]>>;
  readonly bestScores: Readonly<Record<MapId, number>>;
  readonly bestCombos: Readonly<Record<MapId, number>>;
  /** Die Krone des Affenkönigs ist gewonnen: Der Fahrer trägt sie auf jeder Karte. */
  readonly krone: boolean;
  /** Trophäen aus dem Crazy-Modus als „karte:nr“ (levels/weit/aufgaben.ts). */
  readonly trophaeen: readonly string[];
}

/** Geschichte „SUB“. */
export interface StoryProgress {
  readonly kronen?: readonly string[];
  /** Wie bekannt der Spieler in der Stadt ist: 0 = niemand, 4 = Legende. */
  readonly status: number;
  /** Geschaffte Aufträge aller Kapitel (story/kapitel.ts). */
  readonly auftrag: number;
  /** Gesehene Filmszenen in der Reihenfolge der Geschichte. */
  readonly szenen: number;
  /** Ohne Weg ist dies noch der unveränderte alte Stand. */
  readonly siege?: readonly MapId[];
  readonly weg?: { readonly version: 3; readonly station: number; readonly alt: number; readonly galleriaFertig?: boolean; readonly serie?: Serie };
}
export interface Serie {
  /** Vorlauf mit der angebotenen Taste übersprungen. Es werden keine Punkte erfunden. */
  readonly freilos?:boolean;
  readonly einzellauf?:boolean;
  readonly seed: number;
  readonly karte: MapId;
  /** Der Baum folgt deterministisch aus Auslosung und allen gewerteten Läufen. */
  readonly punkte: readonly (readonly [number, number])[];
}
export const AUFTRAEGE_ZAHL = 62, SZENEN_ZAHL = 27;
export const STATUS_MAX = 6;

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  readonly career: CareerProgress;
  readonly story: StoryProgress;
  readonly board: BoardConfig;
  readonly options: GameOptions;
}

const each = <T>(v: T): Record<MapId, T> => Object.fromEntries(MAP_IDS.map((id) => [id, v])) as Record<MapId, T>;

export const DEFAULT_CAREER: CareerProgress = { goals: each<readonly string[]>([]), bestScores: each(0), bestCombos: each(0), krone: false, trophaeen: [] };

export const DEFAULT_STORY: StoryProgress = { status: 0, auftrag: 0, szenen: 0 };

export const DEFAULT_SAVE: SaveData = {
  version: SAVE_VERSION,
  career: DEFAULT_CAREER,
  story: DEFAULT_STORY,
  board: DEFAULT_BOARD,
  options: DEFAULT_OPTIONS,
};

/** The subset of the Web Storage API the store uses (tests pass a fake or a throwing one). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveStore {
  /** False when storage is missing or throws (private mode): the game runs, nothing persists. */
  readonly available: boolean;
  /** Parsed, migrated and validated save; DEFAULT_SAVE on any problem. Never throws. */
  load(): SaveData;
  /** Returns false if the write failed. Never throws. */
  save(data: SaveData): boolean;
  /** load -> fn -> save, returns the saved data. */
  update(fn: (data: SaveData) => SaveData): SaveData;
  /** REQ-SAV-02: clears career progress, keeps options and the Board Lab. */
  resetCareer(): SaveData;
}
