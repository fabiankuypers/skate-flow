/** src/mehr/typen.ts: Naht zwischen dem Spiel und dem nachgeladenen Teil für zwei. Nur Typen: Davon landet nichts im ersten Laden. */
import type { Camera, Object3D, Scene } from 'three';
import type { SimEvent } from '../core/events';
import type { GameOptions, LevelId, MapId, NavInput, SimSnapshot, Vec3 } from '../core/types';
import type { AudioEngine } from '../audio/types';
import type { InputSystem } from '../input/types';
import type { BuiltLevel } from '../levels/types';
import type { CameraRig, FxSystem, LevelView, Lighting, PostChain } from '../render/types';
import type { SkaterViewExtras } from '../render/skater/skaterView';
import type { Stage } from '../app/stage';
import type { SkaterWorld, WeltRegel } from '../sim/types';
import type { HudExt } from '../ui/hud';

/** Was die Fahrt (app/session.ts) hergibt. */
export interface FahrtHaken {
  readonly built: BuiltLevel;
  readonly world: SkaterWorld;
  stand(): SimSnapshot;
  /** Figur, Eingabe und Kamera an einen Ort setzen. */
  stelle(pos: Vec3, dir: Vec3): void;
  /** Für den geteilten Bildschirm: Jedes Fenster zeigt dieselbe Szene mit eigener Kamera. */
  readonly stage: Stage;
  readonly scene: Scene;
  readonly rig: CameraRig;
  readonly skaterView: SkaterViewExtras;
  readonly levelView: LevelView;
  readonly lighting: Lighting;
  readonly fx: FxSystem;
}
/** Was die Fahrt dafür je Bild aufruft. */
export interface MehrLauf {
  readonly group: Object3D;
  readonly bereit: Promise<unknown>;
  /** Die Welt steht: Countdown. */
  readonly steht: boolean;
  nachTick(events: readonly SimEvent[], s: SimSnapshot): void;
  vorFigur(view: SimSnapshot, dt: number, alpha: number): void;
  nachKamera(cam: Camera, breite: number, hoehe: number, dt: number): void;
  /** Mehrere Fenster: zeichnet statt der Fahrt selbst. */
  zeichne?(post: PostChain, dt: number): void;
  /** Mehrere Fenster: teilt das Bild ein und liefert das Seitenverhältnis des ersten. */
  format?(breite: number, hoehe: number): number;
  pause(an: boolean): void;
  probe(s: SimSnapshot): void;
  ruhe(): void;
  dispose(): void;
}
export interface MehrSitzung {
  readonly regel: WeltRegel;
  /** An einem Bildschirm hat jeder Spieler eigene Tasten, eine eigene Anzeige und eine eigene Farbe. */
  readonly eingabe?: InputSystem;
  readonly hud?: HudExt;
  readonly kleid?: string;
  beginne(h: FahrtHaken): MehrLauf;
}
/** Was die App (app/boot.ts) hergibt. */
export interface MehrWirt {
  readonly wurzel: HTMLElement;
  readonly hud: HudExt;
  readonly audio: AudioEngine;
  readonly input: InputSystem;
  /** Lädt die Karte und fährt los. */
  fahre(karte: LevelId, m: MehrSitzung): Promise<void>;
  zumMenue(): void;
  imLauf(): boolean;
  optionen(): GameOptions;
  /** Fängt die Maus für die Kamera. */
  readonly canvas: HTMLElement;
}
export interface PausenPunkt { readonly text: string; readonly note?: string; /** Danach geht die Fahrt gleich weiter. */ readonly weiter?: boolean; los(): void }
/** Der laufende Raum aus Sicht der App. */
export interface Zweier {
  /** Online läuft die Uhr auch bei verdeckter Seite weiter, an einem Bildschirm hält sie an. */
  readonly online: boolean;
  /** true = Die Eingabe ist verbraucht (Einladung offen). */
  nav(n: NavInput): boolean;
  waehle(karte: MapId): void;
  /** Zusätzliche Einträge der Pause. */
  punkte(kartenwahl: () => void): readonly PausenPunkt[];
  ende(): void;
}
