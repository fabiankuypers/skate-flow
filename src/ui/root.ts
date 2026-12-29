/**
 * src/ui/root.ts: Wurzel der Oberfläche: Anzeige im Lauf, Menüseiten, Abstimmfenster (~) und der
 * Hinweis bei verlorenem Controller. Zurück führt immer zu dem Eintrag, von dem man kam.
 */
import './styles.css';
import type { UiSound } from '../audio/types';
import { sprache, t } from '../core/sprache';
import type { GlyphSet, MapId, NavInput, RunMode, SimSnapshot } from '../core/types';
import type { GoalDef } from '../data/goals';
import { isMapId, MAP_IDS } from '../data/maps';
import { DEFAULT_SAVE } from '../save/types';
import { createDevPanel, type DevPanel } from './devPanel';
import { el, setClass } from './dom';
import { createFilmRahmen } from './film';
import { createFocusManager } from './focus';
import { hintBar, type NavVerb } from './glyphs';
import { createHud, type HudExt } from './hud';
import { createScreens, type Screen, type ScreenContext } from './screens';
import type { RunResults, ScreenId, UiDeps, UiRoot, UiState } from './types';

export const NO_NAV: NavInput = {
  up: false, down: false, left: false, right: false, confirm: false, back: false, tabPrev: false, tabNext: false,
  action1: false, action2: false, pause: false, dev: false, lookX: 0, cursor: { x: 0, y: 0 }, source: 'none',
};
const anyButton = (n: NavInput): boolean => n.confirm || n.back || n.tabPrev || n.tabNext || n.action1 || n.action2 || n.pause || n.dev;
const anyPress = (n: NavInput): boolean => n.up || n.down || n.left || n.right || anyButton(n);

export const NO_GOALS = Object.fromEntries(MAP_IDS.map((id) => [id, []])) as unknown as Readonly<Record<MapId, readonly GoalDef[]>>;

export interface UiRootExt extends UiRoot {
  readonly hud: HudExt;
  screenElement(id: ScreenId): HTMLElement | null;
  /** Ein einzelner Tastendruck auf demselben Weg wie update() (Klick auf Hinweise, Tests). */
  press(verb: NavVerb | 'up' | 'down' | 'left' | 'right'): void;
  readonly devPanel: DevPanel;
}

export function createUiRoot(root: HTMLElement, deps: UiDeps): UiRootExt {
  const hudBox = el('div', 'ui__hud');
  const pages = el('div', 'ui__seiten');
  const lostBox = el('div', 'ui__verloren');
  const layer = el('div', 'ui', hudBox, pages, lostBox);
  root.append(layer);

  let state: UiState = { save: DEFAULT_SAVE, glyphs: 'xbox', goals: NO_GOALS, turnier: null };
  let current: Screen | null = null;
  let id: ScreenId | null = null;
  let history: { readonly id: ScreenId; readonly index: number }[] = [];
  let lastResults: RunResults | null = null;
  let last: SimSnapshot | null = null;
  let lost = false;
  /** Nach dem Wiederverbinden setzt der erste Knopf den Lauf fort. */
  let resumeOnPad = false;
  /** Während eines Laufs bleibt die Anzeige hinter Pause und deren Unterseiten stehen. */
  let inRun = false;

  const sound = (kind: UiSound): void => deps.actions.uiSound(kind);
  const focus = createFocusManager({ onMove: () => sound('move'), onConfirm: () => sound('confirm'), onBlocked: () => sound('error') });
  const base = createHud(hudBox);
  const hud: HudExt = {
    ...base,
    update(s, dt) {
      last = s;
      base.update(s, dt);
    },
  };
  const film = createFilmRahmen(layer);
  const devPanel = createDevPanel(layer);

  const setLost = (on: boolean): void => {
    lost = on;
    setClass(lostBox, 'is-on', on);
  };

  const show = (next: ScreenId, index = 0): void => {
    // Kein Lauf mehr: Die Einstellungen gelten sofort.
    if (next === 'mainMenu' || next === 'wand' || next === 'story') last = null;
    if (current) setClass(current.el, 'is-on', false);
    focus.clear();
    if (next === 'hud' || next === 'pause') inRun = true;
    if (next === 'mainMenu' || next === 'results' || next === 'wand' || next === 'story' || next === 'film') inRun = false;
    if (next === 'film') film.hinweis(hintBar(state.glyphs, [['confirm', 'Weiter'], ['back', 'Überspringen']]));
    if (next !== 'pause') {
      setLost(false);
      resumeOnPad = false;
    }
    id = next;
    current = screens.get(next) ?? null;
    layer.dataset.seite = next;
    setClass(layer, 'is-lauf', inRun);
    if (current) {
      setClass(current.el, 'is-on', true);
      current.enter(index);
    }
  };

  const ctx: ScreenContext = {
    actions: deps.actions,
    focus,
    state: () => state,
    go(next) {
      if (id) history.push({ id, index: focus.index });
      show(next);
    },
    back() {
      sound('back');
      const prev = history.pop();
      show(prev?.id ?? 'mainMenu', prev?.index ?? 0);
    },
    sound,
    mode: 'free' as RunMode,
    map: 'arroyo',
    results: () => lastResults,
    snapshot: () => last,
    hints(list) {
      const bar = hintBar(state.glyphs, list);
      list.forEach(([verb], i) => {
        if (verb !== 'move' && verb !== 'adjust') bar.children[i]?.addEventListener('click', () => press(verb));
      });
      return bar;
    },
  };
  const screens = new Map<ScreenId, Screen>();
  for (const s of createScreens(ctx)) {
    screens.set(s.id, s);
    pages.append(s.el);
  }

  const handle = (nav: NavInput): void => {
    if (devPanel.open) {
      devPanel.handle(nav);
      return;
    }
    if (nav.dev) {
      devPanel.toggle();
      return;
    }
    if (lost) {
      if (nav.source === 'keyboard' && anyPress(nav)) setLost(false);
      return;
    }
    if (resumeOnPad && anyPress(nav)) {
      resumeOnPad = false;
      if (nav.source === 'gamepad' && id === 'pause' && anyButton(nav)) {
        deps.actions.resume();
        return;
      }
    }
    if (id !== 'hud' && id !== 'film') focus.handle(nav);
  };
  const press = (verb: NavVerb | 'up' | 'down' | 'left' | 'right'): void => handle({ ...NO_NAV, [verb]: true, source: 'keyboard' });
  lostBox.addEventListener('pointerdown', () => setLost(false));

  const applyGlyphs = (set: GlyphSet): void => {
    hud.setGlyphs(set);
    layer.dataset.glyphs = set;
  };
  applyGlyphs(state.glyphs);
  let gezeigt = sprache();
  const beschrifte = (): void => {
    lostBox.replaceChildren(el('strong', '', t('Der Controller ist nicht mehr verbunden.')), ` ${t('Verbinde ihn wieder und drück einen Knopf, oder spiel mit der Tastatur weiter.')}`);
    hud.beschrifte();
  };
  beschrifte();

  return {
    get screen() {
      return id;
    },
    show(next) {
      history = [];
      show(next);
    },
    setState(next) {
      const glyphs = next.glyphs !== state.glyphs;
      const goals = next.goals !== state.goals || next.save.career !== state.save.career || next.turnier !== state.turnier;
      const neueSprache = sprache() !== gezeigt;
      state = next;
      if (glyphs) applyGlyphs(next.glyphs);
      if (neueSprache) {
        gezeigt = sprache();
        beschrifte();
      }
      // Regler schreiben ihren Wert selbst; neu gebaut wird nur, wenn sich mehr geändert hat.
      if (current && (glyphs || goals || neueSprache)) current.enter(focus.index);
    },
    hud,
    film,
    showResults(r) {
      lastResults = r;
      if (isMapId(r.levelId)) ctx.map = r.levelId;
      history = [];
      show('results');
    },
    setControllerLost(on) {
      resumeOnPad = !on && lost && id === 'pause';
      setLost(on);
    },
    toggleDevPanel: () => devPanel.toggle(),
    get devPanelOpen() {
      return devPanel.open;
    },
    update: (nav) => handle(nav),
    dispose() {
      focus.clear();
      devPanel.dispose();
      layer.remove();
    },
    screenElement: (i) => screens.get(i)?.el ?? null,
    press,
    devPanel,
  };
}
