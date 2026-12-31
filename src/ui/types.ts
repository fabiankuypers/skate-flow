/**
 * src/ui/types.ts: Verträge der Oberfläche. Sie liegt als DOM über dem Bild, liest nur Momentaufnahmen
 * und Ereignisse und bittet die App über UiActions um alles Weitere. Jede Seite ist mit Tastatur,
 * Maus und Controller bedienbar.
 */
import type { EventOf, SimEvent } from '../core/events';
import type { Button, GameOptions, GlyphSet, LevelId, MapId, NavInput, RunMode, SimSnapshot, Vec3 } from '../core/types';
import type { GoalDef } from '../data/goals';
import type { SaveData } from '../save/types';
import type { UiSound } from '../audio/types';
import type { NachtWahl, TurnierStand } from '../app/turnierFluss';
import type { DuellStand, Meldung } from '../turnier/duell';
import type { Zeile } from '../story/zeilen';
import type { AuftragStand } from '../story/auftrag';
import type { FilmAnzeige } from '../film/regie';
import type { Zweier } from '../mehr/typen';

export type ScreenId = 'mainMenu' | 'maps' | 'goals' | 'help' | 'specials' | 'hud' | 'pause' | 'options' | 'credits' | 'results' | 'turnier' | 'wand' | 'story' | 'missionen' | 'film' | 'mehr';

export interface UiActions {
  startRun(level: MapId, mode: RunMode): void;
  /** Diese Karte wird gerade angesehen: Ihre Dateien dürfen schon kommen. */
  vorladen?(level: MapId): void;
  /** Zu mehreren auf dieser Karte: Raum öffnen (lokal = an einem Bildschirm) oder darin die Karte wechseln. */
  zuZweit?(level: MapId, lokal?: boolean): void;
  resume(): void;
  restartRun(): void;
  quitToMenu(): void;
  setOptions(options: GameOptions): void;
  resetCareer(): void;
  /** Eigene Musik; liefert die Zahl der abspielbaren Titel. */
  loadMusicFolder(files: readonly File[]): Promise<number>;
  uiSound(kind: UiSound): void;
  /** Die Geschichte: Fortsetzen oder die neue Fassung ab dem ersten Film ansehen. */
  readonly story: {
    weiter(): void;
    vonVorn(nr?:number): void;
    /** Eine einzelne Station aus der Missionsauswahl, danach geht es dorthin zurück. */
    waehle(nr: number): void;
  };
  readonly turnier: {
    beginne(w: NachtWahl): void;
    /** Den nächsten eigenen Lauf fahren. */
    lauf(): void;
    /** Runde weiterschalten: nach dem Vorlauf oder beim Zusehen. */
    weiter(): void;
    ende(): void;
    neu(): void;
  };
}

export interface UiState {
  readonly gegenCass?: boolean;
  /** Eine Mission oder ein Turnier der Geschichte läuft: Die Karte steht fest. */
  readonly geschichte?: boolean;
  readonly storyFehler?: boolean;
  readonly nurSitzung?: boolean;
  readonly save: SaveData;
  readonly glyphs: GlyphSet;
  readonly goals: Readonly<Record<MapId, readonly GoalDef[]>>;
  /** Laufendes Turnier. */
  readonly turnier: TurnierStand | null;
  /** Fahrt zu mehreren: eigene Einträge in der Pause. */
  readonly mehr?: Pick<Zweier, 'punkte' | 'online'>;
}

export interface UiDeps {
  readonly actions: UiActions;
}

export interface RunResults {
  readonly levelId: LevelId;
  readonly mode: RunMode;
  readonly score: number;
  readonly bestCombo: number;
  readonly newBestScore: boolean;
  readonly newBestCombo: boolean;
  readonly goalsCompleted: readonly GoalDef[];
  /** Das nächste offene Ziel und was noch fehlt. */
  readonly nextGoal: { readonly name: string; readonly distance: string } | null;
}

export type BuildRunResults = (runEnd: EventOf<'runEnd'>, before: SaveData, after: SaveData, goals: readonly GoalDef[]) => RunResults;

export interface Hud {
  update(snapshot: SimSnapshot, dtS: number): void;
  onEvent(e: SimEvent): void;
  setVisible(visible: boolean): void;
  setGlyphs(glyphs: GlyphSet): void;
  toast(text: string, seconds?: number): void;
  /** Vor einem Turnierlauf: die Zahl, bei der er gewertet wird (Vorlauf), null = Duell oder kein Turnier. */
  setTurnier(info: { readonly schnitt: number | null; readonly ziel?: string; readonly gegner?: string } | null): void;
  /** Je Bild im Turnier: Stand und Ort des Namensschilds über dem Gegner. */
  duell(stand: DuellStand, schild: Vec3 | null): void;
  onDuell(m: Meldung): void;
  /** Countdown 3, 2, 1, dann 0 = los. */
  vorlauf(n: number): void;
  /** Gesprochene Zeile als Untertitel. */
  funk(z: Zeile): void;
  /** Je Bild in der Geschichte: laufender Auftrag und wo sein Ziel im Bild liegt (x, y von -1 bis 1). null = keiner. */
  auftrag(stand: AuftragStand | null, marke?: Marke): void;
  auftragFertig(danach?: string|null): void;
  /** Der Versuch ist vorbei: Grund groß im Bild. warten = Es geht mit einer Taste weiter, null = weg damit. */
  panne(grund: string | null, warten?: boolean): void;
  /** Je Bild der Vorführung vor einer Mission, null = vorbei. nr 0 = das Ziel wird vorgestellt. */
  vorschau(b: VorschauBild | null): void;
}
export interface VorschauBild {
  readonly nr: number;
  readonly von: number;
  readonly titel: string;
  readonly tipp: string;
  readonly tasten: readonly Button[];
  readonly gedrueckt: readonly Button[];
  /** Neigung des halben Bretts, -1 bis 1: zeigt den Balancezeiger. */
  readonly neigung?: number;
}
export interface Marke { readonly x: number; readonly y: number; readonly hinten: boolean; readonly m: number }

export interface FocusItem {
  readonly el: HTMLElement;
  readonly onConfirm?: () => void;
  /** Der Eintrag ist jetzt ausgewählt. */
  readonly onFocus?: () => void;
  /** Links / rechts auf dem Eintrag; true = verbraucht. */
  readonly onAdjust?: (delta: -1 | 1) => boolean;
  readonly disabled?: boolean;
}

export interface FocusManager {
  setItems(items: readonly FocusItem[], options?: { readonly columns?: number; readonly wrap?: boolean; readonly initial?: number }): void;
  handle(nav: NavInput): boolean;
  readonly index: number;
  focus(index: number): void;
  setOnBack(handler: (() => void) | null): void;
  clear(): void;
}

export interface UiRoot {
  readonly screen: ScreenId | null;
  show(screen: ScreenId): void;
  setState(state: UiState): void;
  readonly hud: Hud;
  /** Balken, Untertitel und Schwarzblende der Filmszenen. */
  readonly film: FilmAnzeige & { bild(element: HTMLElement | null): void };
  showResults(results: RunResults): void;
  setControllerLost(lost: boolean): void;
  toggleDevPanel(): void;
  readonly devPanelOpen: boolean;
  update(nav: NavInput, dtS: number): void;
  dispose(): void;
}
