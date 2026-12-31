/**
 * src/save/storage.ts (ui track): the localStorage-backed SaveStore (REQ-SAV-01..03). Every storage
 * access is wrapped in try/catch; a missing, throwing or corrupt store yields DEFAULT_SAVE and
 * `available: false`, and the game keeps running. Unknown or older shapes are migrated field by field.
 */

import {
  DEFAULT_BOARD, DEFAULT_OPTIONS, MODI, type BoardConfig, type GameOptions, type GripId,
  type MapId, type QualityOption, type StickerPlacement, type StickerSheetId, type TruckColorId, type WheelId,
} from '../core/types';
import { abgeschlossen, FOLGE } from '../story/folge';
import { werteLauf } from '../story/serie';
import type { Serie } from './types';
import { SPRACHEN } from '../core/sprache';
import { MAP_IDS } from '../data/maps';
import { TUNING } from '../core/tuning';
import { TROPHAEEN } from '../levels/weit/aufgaben';
import { DEFAULT_CAREER, DEFAULT_SAVE, DEFAULT_STORY, SAVE_KEY, SAVE_VERSION, AUFTRAEGE_ZAHL, STATUS_MAX, SZENEN_ZAHL, type CareerProgress, type StoryProgress, type SaveData, type SaveStore, type StorageLike } from './types';

const GRIPS: readonly GripId[] = ['black', 'gray', 'clear', 'dieCut'];
const TRUCKS: readonly TruckColorId[] = ['raw', 'black', 'gold', 'red'];
const WHEELS: readonly WheelId[] = ['white99a', 'blue101a', 'green97a', 'orange99a'];
const SHEETS: readonly StickerSheetId[] = ['labA', 'labB', 'chip', 'wafer', 'pcb', 'tokenStream', 'inference'];
const QUALITIES: readonly QualityOption[] = ['auto', 'low', 'med', 'high', 'ultra'];
/** Deck graphic sheets 0..5 (DESIGN H.3). */
export const DECK_GRAPHIC_COUNT = 6;

const PROBE_KEY = `${SAVE_KEY}.probe`;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function oneOf<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;
}

function stringList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const s of v) if (typeof s === 'string' && !out.includes(s)) out.push(s);
  return out;
}

function perMap<T>(v: unknown, read: (x: unknown) => T, fallback: T): Record<MapId, T> {
  const src = isRecord(v) ? v : {};
  const out = {} as Record<MapId, T>;
  for (const id of MAP_IDS) out[id] = id in src ? read(src[id]) : fallback;
  return out;
}

function readSticker(v: unknown): StickerPlacement | null {
  if (!isRecord(v)) return null;
  const sheet = oneOf(v.sheet, SHEETS, null as unknown as StickerSheetId);
  if (!sheet) return null;
  return {
    sheet,
    index: Math.floor(num(v.index, 0, 0, 64)),
    u: num(v.u, 0.5, 0, 1),
    v: num(v.v, 0.5, 0, 1),
    rotDeg: num(v.rotDeg, 0, -360, 360),
  };
}

/** Validate a board config field by field (REQ-LAB-02): unknown values fall back to the default. */
export function sanitizeBoard(v: unknown): BoardConfig {
  const src = isRecord(v) ? v : {};
  const stickers: StickerPlacement[] = [];
  if (Array.isArray(src.stickers)) {
    for (const s of src.stickers) {
      const st = readSticker(s);
      if (st) stickers.push(st);
      if (stickers.length >= TUNING.MAX_STICKERS) break;
    }
  }
  return {
    deckGraphic: Math.floor(num(src.deckGraphic, DEFAULT_BOARD.deckGraphic, 0, DECK_GRAPHIC_COUNT - 1)),
    grip: oneOf(src.grip, GRIPS, DEFAULT_BOARD.grip),
    trucks: oneOf(src.trucks, TRUCKS, DEFAULT_BOARD.trucks),
    wheels: oneOf(src.wheels, WHEELS, DEFAULT_BOARD.wheels),
    stickers,
  };
}

/** Validate options field by field (REQ-MNU-04). */
export function sanitizeOptions(v: unknown): GameOptions {
  const src = isRecord(v) ? v : {};
  return {
    quality: oneOf(src.quality, QUALITIES, DEFAULT_OPTIONS.quality),
    musicVolume: num(src.musicVolume, DEFAULT_OPTIONS.musicVolume, 0, 1),
    sfxVolume: num(src.sfxVolume, DEFAULT_OPTIONS.sfxVolume, 0, 1),
    rumble: typeof src.rumble === 'boolean' ? src.rumble : DEFAULT_OPTIONS.rumble,
    aufzeichnen: typeof src.aufzeichnen === 'boolean' ? src.aufzeichnen : DEFAULT_OPTIONS.aufzeichnen,
    fps: typeof src.fps === 'boolean' ? src.fps : DEFAULT_OPTIONS.fps,
    modus: oneOf(src.modus, MODI, DEFAULT_OPTIONS.modus),
    sprache: SPRACHEN.find((s) => s === src.sprache) ?? null,
  };
}

/** Validate career progress field by field (REQ-SAV-01); derived flags are recomputed from the data. */
export function sanitizeCareer(v: unknown): CareerProgress {
  const src = isRecord(v) ? v : {};
  return {
    goals: perMap(src.goals, stringList, []),
    bestScores: perMap(src.bestScores, (x) => Math.floor(num(x, 0, 0)), 0),
    bestCombos: perMap(src.bestCombos, (x) => Math.floor(num(x, 0, 0)), 0),
    krone: src.krone === true,
    trophaeen: TROPHAEEN.filter((id) => stringList(src.trophaeen).includes(id)),
  };
}

export function sanitizeStory(v: unknown): StoryProgress {
  const src = isRecord(v) ? v : {};
  const zahl = (v: unknown, max: number): number => Math.floor(num(v, 0, 0, max));
  const w = isRecord(src.weg) && (src.weg.version === 2 || src.weg.version === 3) ? src.weg : null;
  const r = isRecord(w?.serie) ? w.serie : null;
  const karte = MAP_IDS.find((k) => k === r?.karte);
  let serie:Serie|null = r && karte && Array.isArray(r.punkte) ? { karte,...(r.einzellauf===true?{einzellauf:true}:{}),...(r.freilos===true&&['northside','galleria','stahlwerk','westside'].includes(karte)?{freilos:true}:{}), seed: zahl(r.seed, 0x7fffffff),
    punkte: r.punkte.filter(Array.isArray).map((p) => [zahl(p[0], Number.MAX_SAFE_INTEGER), zahl(p[1], Number.MAX_SAFE_INTEGER)] as const) } : null;
  const alt = w?.version === 2;
  const nr = zahl(w?.station, alt ? 98 : 101);
  // Vor M03 kommt je eine weitere Fahrt. Die alten TV-Plätze übernehmen die neuen Aufgaben.
  const station = alt ? nr + [18,29,43].filter(i => nr >= i).length : nr;
  let auftrag = zahl(src.auftrag, alt ? 56 : AUFTRAEGE_ZAHL);
  if (alt) {
    // Höchststand auch bei einer Kapitelwiederholung erhalten.
    const neuAb = [[12,18],[13,21],[16,29],[17,32],[21,43],[22,46]];
    auftrag += neuAb.filter(([vor,ab]) => auftrag > vor || (auftrag === vor && nr >= ab)).length;

  }
  let bestanden = false;
  const st = FOLGE[station-1];
  if(serie && !serie.einzellauf && ['northside','galleria','stahlwerk'].includes(serie.karte)){
    const {punkte} = serie;
    if(serie.freilos || punkte.length>=2){
      // Weg 2 hatte zusätzlich ein Viertelfinale. Bereits gesetzte Fahrer behalten das Freilos.
      const duelle = serie.freilos ? punkte : punkte.slice(alt?3:2);
      serie={...serie,einzellauf:true,freilos:true,punkte:duelle};
      bestanden=st?.art==='turnier' && st.turnier.karte===serie.karte && st.id.endsWith('_TF') && duelle.length>=2;
    }else if(punkte.length===1 && st?.art==='turnier' && st.id.endsWith('_TQ') && st.turnier.karte===serie.karte){
      // Ein offener Vorlauf wird gewertet. Wer nicht unter den ersten vier liegt, darf erneut starten.
      const ergebnis=werteLauf(st.turnier,{...serie,einzellauf:true,punkte:[]},punkte[0]![0],0);
      serie=ergebnis.serie;
      bestanden=ergebnis.weiter;
    }
  }
  const weg = w && nr > 0 ? { version: 3 as const, station, alt: zahl(w.alt, AUFTRAEGE_ZAHL), ...(w.galleriaFertig===true ? {galleriaFertig:true}:{}), ...(serie ? { serie } : {}) } : null;
  const siege = MAP_IDS.filter(id=>stringList(src.siege).includes(id));
  const kronen = [...new Set(stringList(src.kronen).filter(id=>/^K(1_M(0[1-9]|10)|2_M0[1-6]|[34]_M0[1-7]|5_(M0[1-6]|TF)|6_(M0[1-6]|T[QF])|7_M0[1-7]|8_(M0[1-6]|TH|TF[12]))$/.test(id)))];
  const fortschritt: StoryProgress = { ...(kronen.length ? {kronen} : {}), ...(siege.length ? {siege} : {}), ...(weg ? { weg } : {}), status: zahl(src.status, STATUS_MAX), auftrag, szenen: zahl(src.szenen, SZENEN_ZAHL) };
  return bestanden ? abgeschlossen(fortschritt,station) : fortschritt;
}

/**
 * Parse and migrate any stored value into a valid SaveData. Anything that is not an object, any
 * missing field, any wrong type falls back to DEFAULT_SAVE's value for that field (never throws).
 * A newer version than ours is still read field by field (forward compatible where the shape agrees).
 */
export function migrateSave(raw: unknown): SaveData {
  if (!isRecord(raw)) return DEFAULT_SAVE;
  return {
    version: SAVE_VERSION,
    career: sanitizeCareer(raw.career),
    story: sanitizeStory(raw.story),
    board: sanitizeBoard(raw.board),
    options: sanitizeOptions(raw.options),
  };
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    const s = window.localStorage;
    return s ? s : null;
  } catch {
    return null;
  }
}

function probe(storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROBE_KEY, '1');
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** storage defaults to window.localStorage when reachable; pass null to force memory-only. */
export function createSaveStore(storage?: StorageLike | null): SaveStore {
  const backing = storage === undefined ? defaultStorage() : storage;
  const available = probe(backing);
  // Memory copy: the game keeps working (and this session persists) when storage is missing.
  let memory: SaveData | null = null, ungeschrieben = false;

  const load = (): SaveData => {
    if (ungeschrieben && memory) return memory;
    if (backing && available) {
      try {
        const text = backing.getItem(SAVE_KEY);
        if (text === null) return memory ?? DEFAULT_SAVE;
        const data = migrateSave(JSON.parse(text));
        memory = data;
        return data;
      } catch {
        return memory ?? DEFAULT_SAVE;
      }
    }
    return memory ?? DEFAULT_SAVE;
  };

  const save = (data: SaveData): boolean => {
    const clean = migrateSave(data);
    memory = clean;
    if (!backing || !available) return false;
    try {
      backing.setItem(SAVE_KEY, JSON.stringify(clean));
      ungeschrieben = false;
      return true;
    } catch {
      ungeschrieben = true;
      return false;
    }
  };

  const update = (fn: (data: SaveData) => SaveData): SaveData => {
    const next = migrateSave(fn(load()));
    save(next);
    return next;
  };

  return {
    available,
    load,
    save,
    update,
    resetCareer: () => update((d) => ({ ...d, career: DEFAULT_CAREER, story: DEFAULT_STORY })),
  };
}
