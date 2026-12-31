// @vitest-environment happy-dom
// tests/sprache.test.ts: Jeder sichtbare Text hat eine englische Fassung. Sammelt alle deutschen Texte aus Karten, Beute, Rummel, Hilfe,
// Tricks, Zielen und Einstellungen und zeigt jede Menüseite und jede Meldung im Lauf einmal auf Englisch. Fehlt etwas, nennt der Test
// die Texte; eingetragen werden sie in src/core/woerterbuch.ts. Die Texte selbst prüft er nicht, sie dürfen sich jederzeit ändern.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SimEvent } from '../src/core/events';
import { WOERTERBUCH } from '../src/core/woerterbuch';
import { restSnapshot } from '../src/core/mock';
import { fehlendeTexte, setSprache, t, zahl } from '../src/core/sprache';
import { DEFAULT_OPTIONS, EFFEKT_NAMEN, type MapId, type SimSnapshot } from '../src/core/types';
import type { GoalDef } from '../src/data/goals';
import { MAP_IDS, MAPS } from '../src/data/maps';
import { FOLGE } from '../src/story/folge';
import { ZEILEN_LISTE } from '../src/story/drehbuch';
import { AuftragLauf } from '../src/story/auftrag';
import { hinweis, lehre, panne } from '../src/story/hinweis';
import { AUFTRAEGE } from '../src/story/kapitel';
import { TRICK_LIST, trickName } from '../src/data/tricks';
import { LEVEL_IDS, loadLevelDef } from '../src/levels/registry';
import { WELTEN } from '../src/levels/weit/runde';
import { WORTE as PAPPSCHILDER } from '../src/look/weit/mengeDinge';
import { EREIGNIS_TIPP, GROSSEREIGNISSE } from '../src/look/weit/rummel';
import { WORTE as KRACHWOERTER } from '../src/render/fx/rummelView';
import { gemerkteSprache } from '../src/save/sprache';
import { createSaveStore } from '../src/save/storage';
import { DEFAULT_SAVE, SAVE_KEY } from '../src/save/types';
import { beginne, naechster, nachLauf, schalte } from '../src/app/turnierFluss';
import { createUiRoot, type UiRootExt } from '../src/ui/root';
import type { ScreenId, UiActions, UiState } from '../src/ui/types';
import { mountStartGate } from '../src/ui/startGate';

const ROOT = process.cwd();
const HILFE = 'Diese deutschen Texte haben noch keine englische Fassung in src/core/woerterbuch.ts';
const en = (key: string): string => WOERTERBUCH[key]!.en;
const de = (key: string): string => WOERTERBUCH[key]!.de ?? key;
const ENGLISCHE = new Set(Object.values(WOERTERBUCH).map((e) => e.en));
const DEUTSCHE = new Set(Object.keys(WOERTERBUCH).flatMap((k) => [k, de(k)]).filter((s) => !ENGLISCHE.has(s)));
/** Deutsch, das im englischen Spiel stehen geblieben ist: eine deutsche Fassung aus dem Wörterbuch oder ein Umlaut. */
const deutsch = (s: string): boolean => /[äöüßÄÖÜ]/.test(s) || DEUTSCHE.has(s);

/** Alle Texte im Baum, ohne das Abstimmfenster der Entwickler (~). */
function texte(root: Element): string[] {
  const out: string[] = [], lauf = document.createTreeWalker(root, 4);
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) if (n.textContent?.trim() && !n.parentElement?.closest('.devpanel')) out.push(n.textContent.trim());
  return out;
}

const GOALS = {} as Record<MapId, readonly GoalDef[]>;
beforeEach(() => setSprache('en'));
afterEach(() => {
  document.body.innerHTML = '';
  setSprache('en');
});

describe('t()', () => {
  it('liefert Englisch oder Deutsch, setzt Werte ein und schreibt Zahlen passend', () => {
    expect(t('Neu starten')).toBe(en('Neu starten'));
    expect(t('Runde {nr}!', { nr: 3 })).toBe(en('Runde {nr}!').replace('{nr}', '3'));
    expect(t('Hol 150.000 Punkte in einem Lauf.')).toBe(en('Hol # Punkte in einem Lauf.').replace('#', '150,000'));
    expect(zahl(46600)).toBe('46,600');
    setSprache('de');
    expect(t('Neu starten')).toBe(de('Neu starten'));
    expect(t('Runde {nr}!', { nr: 3 })).toBe(de('Runde {nr}!').replace('{nr}', '3'));
    expect(t('Hol 150.000 Punkte in einem Lauf.')).toBe(de('Hol # Punkte in einem Lauf.').replace('#', '150.000'));
    expect(t('Diesen Text kennt niemand')).toBe('Diesen Text kennt niemand');
    expect(zahl(46600)).toBe('46.600');
    expect(document.documentElement.lang).toBe('de');
  });

  it('übersetzt deutsche Tricknamen auch mit Drehung und Stand davor, englische bleiben', () => {
    expect(t('360 Switch Raketenstart')).toBe(`360 Switch ${en('Raketenstart')}`);
    expect(t('540 Switch Nollie Kickflip')).toBe('540 Switch Nollie Kickflip');
    expect(t('50-50')).toBe('50-50');
  });
});

describe('Wörterbuch', () => {
  it('hat zu jedem Text dieselben Platzhalter, keine Gedankenstriche und kein übrig gebliebenes Deutsch', () => {
    const platz = (s: string): string => (s.match(/\{\w+\}|#/g) ?? []).sort().join(' ');
    for (const key of Object.keys(WOERTERBUCH)) {
      for (const s of [en(key), de(key)]) {
        expect(platz(s), key).toBe(platz(key));
        expect(s, key).not.toMatch(/[—–]/);
        expect(s.trim().length, key).toBeGreaterThan(0);
      }
      expect(en(key), key).not.toMatch(/[äöüßÄÖÜ]/);
    }
  });
});

describe('alle sichtbaren Texte gibt es auf Englisch', () => {
  it('Karten, Runden, Ziele, Gaps, Schleudern, Tricks, Effekte, Rummel', async () => {
    const alle = new Set<string>();
    for (const m of MAPS) for (const s of [m.name, m.place, m.text]) alle.add(s);
    for (const w of Object.values(WELTEN)) for (const s of [w.satz, w.beute, ...w.stationen.map((e) => e.name)]) alle.add(s);
    for (const id of LEVEL_IDS.filter((e) => e !== 'testBox' && e !== 'training')) {
      const def = await loadLevelDef(id);
      GOALS[id as MapId] = def.goals;
      for (const e of [...def.goals, ...def.gaps, ...(def.launchers ?? [])]) alle.add(e.name);
    }
    for (const e of TRICK_LIST) if (e.category !== 'macguffin') alle.add(trickName(e.id));
    for (const s of [...Object.values(EFFEKT_NAMEN), ...Object.values(GROSSEREIGNISSE).flat(), ...Object.values(EREIGNIS_TIPP).flat(), ...KRACHWOERTER, ...PAPPSCHILDER]) alle.add(s);
    for (const st of FOLGE) alle.add(st.text);
    for (const z of ZEILEN_LISTE) if (z.id.startsWith('K')) alle.add(z.de);
    for (const [nr,a] of AUFTRAEGE.entries()) {
      alle.add(a.text);
      alle.add(a.tipp);
      const stand = new AuftragLauf(nr).stand;
      for(const halt of stand.weg.teile.keys()) for (const r of [hinweis({...stand,halt}).tipp, lehre({...stand,halt}).tipp, panne({...stand,halt}), panne({...stand,halt})]) if (r) alle.add(r);
    }
    expect(alle.size).toBeGreaterThan(300);
    for (const s of alle) t(s);
    expect(fehlendeTexte(), HILFE).toEqual([]);
  });

  it('deutsche Texte im Quelltext von Oberfläche, Ablauf und Fahrkern', () => {
    const dateien = ['src/ui', 'src/app', 'src/flow', 'src/turnier', 'src/story/spielarten','src/story/spielarten/unten'].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.ts')).map((f) => join(ROOT, d, f)));
    const fehlt: string[] = [];
    for (const f of [...dateien, join(ROOT, 'src/main.ts')]) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, '');
      for (const [, s = ''] of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
        if (/[äöüßÄÖÜ]|\b(?:der|die|das|und|nicht|dein|deine|dich|ist|wird|mit|zum|ein|eine)\b/i.test(s) && !Object.hasOwn(WOERTERBUCH, s.trim())) fehlt.push(`${f.slice(ROOT.length + 1)}: ${s}`);
      }
    }
    expect(fehlt, HILFE).toEqual([]);
  });
});

function spiel(): { ui: UiRootExt; root: HTMLElement; state: () => UiState } {
  const root = document.createElement('div');
  document.body.append(root);
  let state: UiState = { save: DEFAULT_SAVE, glyphs: 'keyboard', goals: GOALS, turnier: null };
  const nichts = (): void => undefined;
  const actions: UiActions = {
    startRun: nichts, resume: nichts, restartRun: nichts, quitToMenu: nichts, story: { weiter: nichts, vonVorn: nichts, waehle: nichts }, resetCareer: nichts, uiSound: nichts, loadMusicFolder: () => Promise.resolve(0),
    turnier: { beginne: nichts, lauf: nichts, weiter: nichts, ende: nichts, neu: nichts },
    setOptions(o) {
      state = { ...state, save: { ...state.save, options: o } };
      setSprache(o.sprache ?? 'en');
      ui.setState(state);
    },
  };
  const ui = createUiRoot(root, { actions });
  ui.setState(state);
  return { ui, root, state: () => state };
}

const SEITEN: readonly ScreenId[] = ['mainMenu', 'maps', 'goals', 'help', 'specials', 'pause', 'options', 'credits', 'results', 'turnier', 'wand', 'story', 'missionen'];

describe('Oberfläche', () => {
  it('zeigt auf Englisch nirgends Deutsch: alle Seiten und Meldungen im Lauf, mit Tastatur und Controller', () => {
    const { ui, root, state } = spiel();
    const pos = { x: 0, y: 0, z: 0 }, rest = restSnapshot();
    for (const [glyphs, karten] of [['keyboard', MAP_IDS], ['xbox', ['arroyo']], ['playstation', ['arroyo']]] as const) for (const karte of karten) {
      ui.setState({ ...state(), glyphs });
      const snap = (mehr: Partial<SimSnapshot>, mode: 'free' | 'career'): SimSnapshot => ({ ...rest, ...mehr, run: { ...rest.run, levelId: karte, mode } });
      const zeig = (e: SimEvent | null, s: SimSnapshot): void => {
        if (e) ui.hud.onEvent(e);
        ui.hud.update(s, 0.01);
        expect(texte(root).filter(deutsch), HILFE).toEqual([]);
      };
      const ziele = GOALS[karte];
      ui.showResults({ levelId: karte, mode: 'career', score: 1234567, bestCombo: 5000, newBestScore: true, newBestCombo: true, goalsCompleted: ziele, nextGoal: ziele[0] ? { name: ziele[0].name, distance: '' } : null });
      ui.hud.setGoals(ziele, []);
      zeig({ type: 'runStart', tick: 0, levelId: karte, mode: 'free', lengthS: 120 }, snap({}, 'free'));
      for (const [i] of (WELTEN[karte]?.stationen ?? []).entries()) zeig(null, snap({ runde: { nr: 0, maske: 0, naechste: i } }, 'career'));
      for (const id of Object.keys(EFFEKT_NAMEN) as (keyof typeof EFFEKT_NAMEN)[]) zeig({ type: 'kiste', tick: 0, effekt: id, name: EFFEKT_NAMEN[id], dauerS: 9, pos }, snap({ effekt: { id, rest: 0.5 } }, 'free'));
      for (const nr of [0, 1] as const) zeig({ type: 'wahnStart', tick: 0, nr, dauerS: 26, pos }, snap({ wahn: { pegel: 1, nr, rest: nr ? 0.5 : null, dauerS: 26 } }, 'free'));
      for (const stand of ['halb', 'sieg', 'weg'] as const) for (const laeuft of [false, true]) zeig({ type: 'koenig', tick: 0, stand, punkte: 1, pos }, snap({ koenig: { bananen: 3, ziel: 40, laeuft, eindruck: 0.4, krone: true } }, 'free'));
      for (const nr of [1, 2]) for (const amStueck of [true, false]) zeig({ type: 'runde', tick: 0, nr, amStueck, punkte: 1, pos }, snap({}, 'free'));
      zeig({ type: 'land', tick: 0, quality: 'ok', offAxisDeg: 0, tiltDeg: 0, vert: false, speed: 5, pos, linker: 'none' }, snap({}, 'free'));
      for (const quality of ['sick', 'insane'] as const) zeig({ type: 'comboBanked', tick: 0, final: 9000, base: 900, multiplier: 10, elementCount: 10, quality, runScore: 9000 }, snap({}, 'free'));
      for (const multiplier of [1, 5, 10, 15, 20, 30, 60]) zeig(null, snap({ combo: { elements: [], names: ['360 Raketenstart', 'Kickflip'], base: 100, multiplier } as unknown as NonNullable<SimSnapshot['combo']> }, 'free'));
      const z = ziele[0];
      if (z) zeig({ type: 'goalCompleted', tick: 0, levelId: karte, goalId: z.id, name: z.name, index: 1 }, snap({}, 'career'));
      for (const seite of SEITEN) {
        ui.show(seite);
        expect(texte(root).filter(deutsch), `${seite}: ${HILFE}`).toEqual([]);
      }
    }
    expect(fehlendeTexte(), HILFE).toEqual([]);
  });

  it('zeigt auch im Turnier nur Englisch: Wand in jeder Lage und alles im Lauf', () => {
    const { ui, root, state } = spiel(), rest = restSnapshot();
    let s = beginne({ karte: 'arroyo', regel: 'licht', zahl: 16, stufe: 'leicht' }, 5);
    const pruefe = (): void => { ui.setState({ ...state(), turnier: s }); ui.show('wand'); expect(texte(root).filter(deutsch), HILFE).toEqual([]); };
    for (let i = 0; i < 20 && !s.t.sieger; i++) {
      pruefe();
      const plan = naechster(s);
      if (!plan) { s = schalte(s); continue; }
      ui.show('hud');
      ui.hud.setTurnier({ schnitt: plan.gegner ? null : 1234 });
      for (const zaehlt of [true, false]) ui.hud.duell({ plan, gegnerPunkte: 5, aufSpieler: 0, aufGegner: 0, moment: 0.5, wasser: null, licht: null, zaehlt }, null);
      ui.hud.onEvent({ type: 'runStart', tick: 0, levelId: 'arroyo', mode: 'turnier', lengthS: 60 });
      for (const art of ['moment', 'geklaut'] as const) { ui.hud.onDuell({ art }); ui.hud.update({ ...rest, run: { ...rest.run, mode: 'turnier' } }, 2); }
      ui.hud.vorlauf(3);
      ui.hud.vorlauf(0);
      expect(texte(root).filter(deutsch), HILFE).toEqual([]);
      s = nachLauf(s, plan, i < 5 ? 9e6 : 0, 100);
    }
    pruefe();
    expect(fehlendeTexte(), HILFE).toEqual([]);
  });

  it('zeigt unter der Kartenauswahl den Satz zur ausgewählten Karte', () => {
    const { ui } = spiel();
    ui.show('maps');
    const satz = (): string | null | undefined => ui.screenElement('maps')?.querySelector('.karten__text')?.textContent;
    for (const m of MAPS) {
      expect(satz(), m.id).toBe(en(m.text));
      ui.press('right');
    }
  });

  it('wechselt in den Einstellungen sofort die Sprache und bleibt auf dem Eintrag', () => {
    const { ui, root, state } = spiel();
    ui.show('options');
    const kopf = (): string | null | undefined => ui.screenElement('options')?.querySelector('.ueberschrift')?.textContent;
    const wahl = (): HTMLElement | null | undefined => ui.screenElement('options')?.querySelector('.wahl.is-focused');
    expect(kopf()).toBe(en('Einstellungen'));
    expect(wahl()?.textContent).toContain('Language / Sprache');
    expect(wahl()?.textContent).toContain('English');
    ui.press('right');
    expect(state().save.options.sprache).toBe('de');
    expect(kopf()).toBe(de('Einstellungen'));
    expect(wahl()?.textContent).toContain('Deutsch');
    expect(root.querySelector('.rausch__text')?.textContent).toBe(de('Doppelte Punkte'));
    ui.press('confirm');
    expect(kopf()).toBe(en('Einstellungen'));
    expect(root.querySelector('.rausch__text')?.textContent).toBe(en('Doppelte Punkte'));
  });
});

describe('Startbild', () => {
  const start = (sprachwahl: boolean): { root: HTMLElement; starts: string[]; weg: () => void } => {
    const root = document.createElement('div'), starts: string[] = [];
    document.body.append(root);
    return { root, starts, weg: mountStartGate(root, { title: 'Skate Flow', tagline: 'Eine Kombo, die ganze Karte.', sprachwahl, onStart: (s) => starts.push(s) }) };
  };
  const taste = (key: string): boolean => window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  const satz = (root: HTMLElement): string | null | undefined => root.querySelector('.start-gate__prompt')?.textContent;
  const gewaehlt = (root: HTMLElement): string | null | undefined => root.querySelector('[aria-checked="true"]')?.textContent;

  it('fragt beim ersten Besuch: Pfeiltasten wechseln, jede andere Taste startet', () => {
    const { root, starts } = start(true);
    expect(gewaehlt(root)).toBe('English');
    expect(satz(root)).toBe(en('Drück eine Taste'));
    taste('ArrowRight');
    expect(gewaehlt(root)).toBe('Deutsch');
    expect(satz(root)).toBe(de('Drück eine Taste'));
    taste('ArrowLeft');
    expect(satz(root)).toBe(en('Drück eine Taste'));
    expect(starts).toEqual([]);
    taste('Enter');
    expect(starts).toEqual(['keyboard']);
  });

  it('ein Klick auf die Sprache wechselt nur, ein Klick daneben startet', () => {
    const { root, starts } = start(true);
    const knopf = [...root.querySelectorAll<HTMLElement>('.start-gate__sprache')].find((k) => k.textContent === 'Deutsch')!;
    knopf.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    knopf.click();
    expect(satz(root)).toBe(de('Drück eine Taste'));
    expect(starts).toEqual([]);
    root.querySelector('.start-gate')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(starts).toEqual(['pointer']);
  });

  it('Steuerkreuz am Controller wechselt einmal je Druck, ein anderer Knopf startet', async () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    const vorher = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{ buttons, axes: [0, 0] }] });
    const bilder = (): Promise<void> => new Promise((r) => setTimeout(r, 80));
    try {
      const { root, starts } = start(true);
      buttons[15]!.pressed = true;
      await bilder();
      expect(gewaehlt(root)).toBe('Deutsch');
      buttons[15]!.pressed = false;
      await bilder();
      buttons[14]!.pressed = true;
      await bilder();
      expect(gewaehlt(root)).toBe('English');
      expect(starts).toEqual([]);
      buttons[0]!.pressed = true;
      await bilder();
      expect(starts).toEqual(['gamepad']);
    } finally {
      if (vorher) Object.defineProperty(navigator, 'getGamepads', vorher);
      else delete (navigator as { getGamepads?: unknown }).getGamepads;
    }
  });

  it('fragt nicht mehr, wenn eine Sprache gemerkt ist', () => {
    const { root, starts, weg } = start(false);
    expect(root.querySelector('.start-gate__sprachen')).toBeNull();
    taste('ArrowRight');
    expect(starts).toEqual(['keyboard']);
    weg();
  });
});

describe('gemerkte Sprache', () => {
  it('liegt in den Einstellungen des Spielstands, ohne Wahl gilt null', () => {
    const ablage = new Map<string, string>();
    const storage = { getItem: (k: string) => ablage.get(k) ?? null, setItem: (k: string, v: string) => void ablage.set(k, v), removeItem: (k: string) => void ablage.delete(k) };
    expect(DEFAULT_OPTIONS.sprache).toBeNull();
    expect(gemerkteSprache(storage)).toBeNull();
    const store = createSaveStore(storage);
    store.save(DEFAULT_SAVE);
    expect(gemerkteSprache(storage)).toBeNull();
    store.update((d) => ({ ...d, options: { ...d.options, sprache: 'de' } }));
    expect(gemerkteSprache(storage)).toBe('de');
    expect(store.load().options.sprache).toBe('de');
    ablage.set(SAVE_KEY, '{kaputt');
    expect(gemerkteSprache(storage)).toBeNull();
    ablage.set(SAVE_KEY, JSON.stringify({ options: { sprache: 'fr' } }));
    expect(gemerkteSprache(storage)).toBeNull();
    expect(createSaveStore(storage).load().options.sprache).toBeNull();
  });
});
