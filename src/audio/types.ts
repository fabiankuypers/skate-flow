/**
 * src/audio/types.ts: audio engine contract (REQ-AUD-01..03). Frozen after M0.
 * Geräusche und Musik kommen aus public/ton (CC0); fehlen sie, spielt die synthetische Fassung.
 * The AudioContext is created or resumed only inside init(), which the app calls from the start
 * gate's user gesture (REQ-AUD-03). Before init() every method is a silent no-op.
 */

import type { SimEvent } from '../core/events';
import type { SimSnapshot } from '../core/types';
import type { Klang, Rempler } from '../look/weit/rummel';
import type { FilmTon } from './filmTon';

export interface AudioVolumes {
  /** 0..1 */
  readonly music: number;
  /** 0..1 */
  readonly sfx: number;
}

export type MusicTrack = 'menu' | 'run' | 'punk';

/** Laufendes Stück der Playlist, für eine kurze Anzeige. */
export interface MusikTitel {
  readonly titel: string;
  readonly kuenstler: string;
}

export type UiSound = 'move' | 'confirm' | 'back' | 'error' | 'toast';

export interface AudioEngine {
  readonly ready: boolean;
  /**
   * True while the AudioContext exists but the browser keeps it suspended (no user activation yet:
   * a gamepad press never counts as one). The app shows a "click or press a key" chip meanwhile.
   * Optional so test engines may omit it.
   */
  readonly suspended?: boolean;
  /**
   * Adopt the AudioContext that src/main.ts created and resumed inside the start gate's user
   * gesture (the game chunk loads after the gesture, too late to create one itself), or create and
   * resume one when called from a gesture. Idempotent.
   */
  init(context?: AudioContext): Promise<void>;
  /** One-shot SFX from gameplay events (pop, land, bail, gap chime, letter ding, MacGuffin fanfare, ...). */
  onEvent(e: SimEvent): void;
  /** Geräusch einer Karteneigenheit (look/weit/eigenheit/), im Raum verteilt. */
  eigen?(k: Klang, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }): void;
  /** Jemand wurde aus dem Weg geschubst oder meldet sich danach; ohr = Ort und Blickrichtung des Fahrers. */
  rempler?(r: Rempler, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }): void;
  /** Continuous voices from the interpolated snapshot: roll noise by speed, grind by speed, wind. null = menus. */
  update(snapshot: SimSnapshot | null, dtS: number): void;
  /** Musik an (Playlist läuft über Menü und Läufe hinweg weiter; ohne Dateien das synthetische Lied); null = aus. */
  playMusic(track: MusicTrack | null): void;
  setVolumes(v: AudioVolumes): void;
  /** Player-chosen MP3 folder via the file picker (never bundled). Resolves to the number of playable tracks. */
  loadUserMusic(files: readonly File[]): Promise<number>;
  /** Play the loaded user tracks instead of the synth loop. */
  useUserMusic(on: boolean): void;
  oper?(art:string,n:number,signal:'vor'|'treffer'|'patzer'|'klick'|'ziel'|'husten'|'kerze'):void;
  cab?(art:string,n:number):void;
  zutat?(nr: number, fertig: boolean): void;
  uiSound(kind: UiSound): void;
  /** Was gerade läuft (null: Stille oder synthetische Musik; bei eigenen Dateien der Dateiname ohne Künstler). */
  readonly nowPlaying?: MusikTitel | null;
  /** Meldet jeden neuen Titel, etwa für hud.toast; liefert das Abmelden. */
  onNowPlaying?(cb: (t: MusikTitel) => void): () => void;
  /** Nächstes Stück. */
  nextTrack?(): void;
  /** Takt der laufenden Musik für das Bild, je update() fortgeschrieben; ohne Musik 110 Schläge je Minute. */
  readonly puls?: { readonly takt: number; readonly schlag: number };
  /** Stimmen und Ton der Geschichte. */
  readonly film?: FilmTon;
  /** Pause / resume all audio (pause menu, tab hidden). */
  setPaused(paused: boolean): void;
  dispose(): void;
}
