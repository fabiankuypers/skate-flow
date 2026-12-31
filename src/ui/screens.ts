/** src/ui/screens.ts: alle Menüseiten. Jede baut ihr DOM beim Betreten neu aus dem Zustand auf. */
import type { UiSound } from '../audio/types';
import { MODI, type Button, type GameOptions, type GlyphSet, type LevelId, type MapId, type Modus, type QualityOption, type RunMode, type SimSnapshot } from '../core/types';
import { SPRACH_NAMEN, SPRACHEN, sprache, t } from '../core/sprache';
import { isMapId, mapInfo, MAPS } from '../data/maps';
import { SPECIALS } from '../data/tricks';
import { clear, el, setClass, setText } from './dom';
import { formatScore } from './format';
import { glyphBadge, type NavVerb } from './glyphs';
import { specialRow } from './hud';
import type { FocusItem, FocusManager, RunResults, ScreenId, UiActions, UiState } from './types';
import { hatTrophaee, TROPHAEEN, trophaeenZahl } from '../levels/weit/aufgaben';
import { weltOf } from '../levels/weit/runde';
import { durchgespielt } from '../story/folge';
import { geschichte, missionen } from './story';
import { turnierWahl, wand } from './turnier';
import { adresse } from '../render/holen';

export interface ScreenContext {
  readonly actions: UiActions;
  readonly focus: FocusManager;
  state(): UiState;
  go(screen: ScreenId): void;
  back(): void;
  sound(kind: UiSound): void;
  mode: RunMode;
  map: MapId;
  /** Die Kartenwahl gilt einer Fahrt zu mehreren. */
  zuZweit?: 'online' | 'lokal' | null;
  results(): RunResults | null;
  snapshot(): SimSnapshot | null;
  hints(list: readonly (readonly [NavVerb, string])[]): HTMLElement;
}

export interface Screen {
  readonly id: ScreenId;
  readonly el: HTMLElement;
  /** Neu aufbauen und Fokus setzen; index = zuletzt gewählter Eintrag. */
  enter(index: number): void;
}

export const button = (text: string, onConfirm: () => void, note?: string): FocusItem => {
  const node = el('button', 'eintrag', el('span', 'eintrag__text', t(text)), note ? el('span', 'eintrag__note', t(note)) : null);
  node.type = 'button';
  return { el: node, onConfirm };
};

export const kopf = (text: string): HTMLElement => el('h2', 'ueberschrift', t(text));

/** Seite mit Überschrift, frei gebautem Inhalt und Fußzeile. */
export function page(ctx: ScreenContext, id: ScreenId, build: (box: HTMLElement) => { readonly items: readonly FocusItem[]; readonly columns?: number; readonly back?: () => void; readonly hints: readonly (readonly [NavVerb, string])[] }): Screen {
  const box = el('div', 'seite__inhalt');
  const root = el('section', `seite seite--${id}`, box);
  return {
    id,
    el: root,
    enter(index) {
      clear(box);
      const p = build(box);
      box.append(el('div', 'seite__fuss', ctx.hints(p.hints)));
      ctx.focus.setItems(p.items, { columns: p.columns ?? 1, wrap: true, initial: index });
      ctx.focus.setOnBack(p.back ?? null);
    },
  };
}

export const list = (items: readonly FocusItem[]): HTMLElement => el('nav', 'liste', ...items.map((i) => i.el));

/** Zeile mit Wert: links und rechts ändern, Bestätigen schaltet weiter. */
export const row = (label: string, read: () => string, adjust?: (d: -1 | 1) => void, confirm?: () => void): FocusItem => {
  const value = el('span', 'wahl__wert', read());
  const node = el('button', 'wahl', el('span', 'wahl__name', t(label)), adjust ? el('span', 'wahl__pfeil', '‹') : null, value, adjust ? el('span', 'wahl__pfeil', '›') : null);
  node.type = 'button';
  const change = (d: -1 | 1): boolean => {
    if (!adjust) return false;
    adjust(d);
    setText(value, read());
    return true;
  };
  return { el: node, onAdjust: change, onConfirm: confirm ? () => { confirm(); setText(value, read()); } : () => { change(1); } };
};

const MODUS_NAMEN: Readonly<Record<Modus, string>> = { normal: 'Normal', crazy: 'Crazy' };
const MODUS_TEXT: Readonly<Record<Modus, string>> = {
  normal: 'Skaten pur: die Karte, deine Kombos und die Runde.',
  crazy: 'Auf jeder Karte brechen Riesenereignisse los. Löse ihre Aufgaben, sammle alle Trophäen und hol dir das goldene Brett.',
};
/** Normal oder Crazy. Mitten im Lauf gilt die Wahl erst ab dem nächsten Start. */
function modusZeile(ctx: ScreenContext, imLauf: boolean, danach?: (m: Modus) => void): FocusItem {
  const o = (): GameOptions => ctx.state().save.options, vorher = o().modus;
  return row('Modus', () => (imLauf && o().modus !== vorher ? t('{modus} ab dem nächsten Start', { modus: t(MODUS_NAMEN[o().modus]) }) : t(MODUS_NAMEN[o().modus])), (d) => {
    ctx.actions.setOptions({ ...o(), modus: MODI[(MODI.indexOf(o().modus) + d + MODI.length) % MODI.length] as Modus });
    ctx.sound('move');
    danach?.(o().modus);
  });
}

function mainMenu(ctx: ScreenContext): Screen {
  return page(ctx, 'mainMenu', (box) => {
    const start = (mode: RunMode) => (): void => {
      ctx.mode = mode;
      ctx.zuZweit = null;
      ctx.go('maps');
    };
    const text = el('span', 'modus__text', t(MODUS_TEXT[ctx.state().save.options.modus]));
    const modus = modusZeile(ctx, false, (m) => setText(text, t(MODUS_TEXT[m])));
    modus.el.classList.add('wahl--gross');
    const items = [
      button('Geschichte', () => ctx.go('story'), 'Aus einem Sandwichkurier wird ein Name.'),
      ...(durchgespielt(ctx.state().save.story) ? [button('Missionen', () => ctx.go('missionen'), 'Jede Mission und jeder Film, einzeln.')] : []),
      button('Frei fahren', start('free'), 'Ohne Uhr. Zum Üben und Entdecken.'),
      button('Mehrspieler', () => ctx.go('mehr'), 'Online zu zweit oder bis zu vier an einem Bildschirm.'),
      button('Punktelauf', start('career'), 'Zwei Minuten. Fünfzehn Ziele je Karte.'),
      button('Freies Turnier', () => ctx.go('turnier'), 'Eine einzelne Nacht ohne Storyfortschritt.'),
      modus,
      button('So fährst du', () => ctx.go('help')),
      button('Einstellungen', () => ctx.go('options')),
      button('Mitwirkende', () => ctx.go('credits')),
    ];
    box.append(el('h1', 'titel', 'Skate', el('span', 'titel__zwei', 'Flow')), list(items));
    modus.el.append(text);
    return { items, hints: [['move', 'Auswählen'], ['confirm', 'Weiter']] };
  });
}

function mehrspieler(ctx: ScreenContext): Screen {
  return page(ctx, 'mehr', (box) => {
    const auf = (art: 'online' | 'lokal') => (): void => { ctx.mode = 'free'; ctx.zuZweit = art; ctx.go('maps'); };
    const items = [
      button('Online mit einem Freund', auf('online'), 'Schick einen Link und skatet in derselben Welt.'),
      button('An einem Bildschirm', auf('lokal'), 'Zwei bis vier Spieler mit Tastatur und Controllern.'),
    ];
    box.append(kopf('Mehrspieler'), list(items));
    return { items, back: ctx.back, hints: [['move', 'Auswählen'], ['confirm', 'Weiter'], ['back', 'Zurück']] };
  });
}

function maps(ctx: ScreenContext): Screen {
  return page(ctx, 'maps', (box) => {
    const c = ctx.state().save.career;
    const text = el('p', 'karten__text'), crazy = ctx.state().save.options.modus === 'crazy', zahl = trophaeenZahl(c);
    const items = MAPS.map((m): FocusItem => {
      const goals = ctx.state().goals[m.id];
      const line = !m.ready ? t('Im Bau') : ctx.mode === 'career' ? t('{a} von {b} Zielen', { a: c.goals[m.id].length, b: goals.length }) : c.bestCombos[m.id] > 0 ? t('Beste Kombo {n}', { n: formatScore(c.bestCombos[m.id]) }) : t('Noch nicht gefahren');
      const node = el('button', `karte karte--${m.id}`, el('span', 'karte__ort', t(m.place)), el('span', 'karte__name', t(m.name)), el('span', 'karte__stand', line),
        crazy ? el('span', 'karte__trophaeen', el('span', '', t('Trophäen')), ...TROPHAEEN.filter((id) => id.startsWith(`${m.id}:`)).map((id) => el('span', `karte__trophaee${hatTrophaee(c, id) ? ' is-geholt' : ''}`))) : null);
      node.type = 'button';
      node.style.setProperty('--bild', `url("${adresse(new URL(`bild/karte-${m.id}.jpg`, document.baseURI).href)}")`);
      setClass(node, 'is-zu', !m.ready);
      return {
        el: node,
        disabled: !m.ready,
        onFocus: () => { setText(text, t(m.text)); if (m.ready) ctx.actions.vorladen?.(m.id); },
        onConfirm: () => {
          ctx.map = m.id;
          if (ctx.zuZweit) ctx.actions.zuZweit?.(m.id, ctx.zuZweit === 'lokal');
          else if (ctx.mode === 'career') ctx.go('goals');
          else ctx.actions.startRun(m.id, 'free');
        },
      };
    });
    const karten = el('div', 'karten', ...items.map((i) => i.el));
    const spalten = Math.ceil(items.length / 2);
    karten.style.setProperty('--spalten', String(spalten));
    box.append(kopf(ctx.zuZweit === 'online' ? 'Online mit einem Freund' : ctx.zuZweit ? 'An einem Bildschirm' : ctx.mode === 'career' ? 'Punktelauf' : 'Frei fahren'), karten, text);
    if (crazy) box.append(el('p', 'karten__text', zahl === TROPHAEEN.length ? t('Du hast alle Trophäen und fährst das goldene Brett.') : t('{a} von {b} Trophäen. Hast du alle, fährst du das goldene Brett.', { a: zahl, b: TROPHAEEN.length })));
    return { items, columns: window.matchMedia('(max-aspect-ratio: 13 / 10)').matches ? 2 : spalten, back: ctx.back, hints: [['move', 'Karte wählen'], ['confirm', 'Weiter'], ['back', 'Zurück']] };
  });
}

function goalRows(ctx: ScreenContext, map: LevelId, doneNow: readonly string[]): HTMLElement {
  const ol = el('ol', 'ziele');
  if (!isMapId(map)) return ol;
  const done = new Set([...ctx.state().save.career.goals[map], ...doneNow]);
  for (const g of [...ctx.state().goals[map]].sort((a, b) => a.index - b.index)) {
    const li = el('li', 'ziel', t(g.name));
    setClass(li, 'is-geschafft', done.has(g.id));
    ol.append(li);
  }
  return ol;
}

function goals(ctx: ScreenContext): Screen {
  return page(ctx, 'goals', (box) => {
    const items = [button('Los', () => ctx.actions.startRun(ctx.map, 'career'))];
    box.append(kopf(mapInfo(ctx.map).name), goalRows(ctx, ctx.map, []), list(items));
    return { items, back: ctx.back, hints: [['confirm', 'Los'], ['back', 'Zurück']] };
  });
}

function pause(ctx: ScreenContext): Screen {
  return page(ctx, 'pause', (box) => {
    const s = ctx.snapshot(), mehr = ctx.state().mehr;
    const items = [
      button('Weiterfahren', () => ctx.actions.resume()),
      ...(mehr?.punkte(() => { ctx.mode = 'free'; ctx.zuZweit = mehr.online ? 'online' : 'lokal'; ctx.go('maps'); }) ?? []).map((p) => button(p.text, () => { p.los(); if (p.weiter) ctx.actions.resume(); }, p.note)),
      // Im Turnier gibt es keine zweite Chance.
      ...(s?.run.mode === 'turnier' || ctx.state().gegenCass || mehr ? [] : [button('Neu starten', () => ctx.actions.restartRun())]),
      // Zu mehreren steht der Kartenwechsel schon in den eigenen Einträgen, in Geschichte und Turnier gehört die Karte zum Lauf.
      ...(!s || s.run.mode === 'turnier' || ctx.state().geschichte || mehr ? [] : [button('Karte wechseln', () => { ctx.mode = s.run.mode; ctx.zuZweit = null; ctx.go('maps'); })]),
      button('Specials', () => ctx.go('specials')),
      button('So fährst du', () => ctx.go('help')),
      button('Einstellungen', () => ctx.go('options')),
      button(s?.run.mode === 'turnier' ? 'Turnier aufgeben' : mehr?.online ? 'Raum verlassen' : 'Zum Hauptmenü', () => ctx.actions.quitToMenu()),
    ];
    const welt = s && s.run.mode !== 'turnier' ? weltOf(s.run.levelId) : undefined;
    box.append(kopf('Pause'), list(items));
    if (welt && !mehr && s?.run.mode !== 'career') box.append(el('p', 'absatz', `${t(welt.satz)} ${t(welt.beute)}`));
    if (s?.run.mode === 'career') box.append(goalRows(ctx, s.run.levelId, s.run.goalsCompleted));
    return { items, back: () => ctx.actions.resume(), hints: [['confirm', 'Auswählen'], ['back', 'Weiterfahren']] };
  });
}

/** Die Techniken in der Reihenfolge, in der man sie braucht. Jeder Satz steht für sich. */
const LESSONS: readonly { readonly title: string; readonly keys: readonly Button[]; readonly dirs?: string; readonly text: string }[] = [
  { title: 'Tempo halten', keys: ['ollie'], text: 'Halte die Sprungtaste beim Rollen gedrückt. In der Hocke wirst du schneller und verlierst kaum Tempo.' },
  { title: 'Ollie', keys: ['ollie'], text: 'Lass die Sprungtaste los, um abzuspringen. Je länger du sie gehalten hast, desto höher springst du.' },
  { title: 'Boneless', keys: ['ollie'], dirs: '↑ ↑', text: 'Tipp zweimal nach vorn und spring dann. Der Fuß stößt sich vom Boden ab, und du kommst höher als mit dem Ollie.' },
  { title: 'Boned Ollie', keys: ['ollie'], text: 'Drück die Sprungtaste in der Luft noch einmal. Er streckt das vordere Bein, solange du sie hältst.' },
  { title: 'Schnell wenden', keys: ['nollie'], dirs: '← →', text: 'Drück Ausrichten beim Rollen zusammen mit links oder rechts. Er stützt die Hand auf den Boden und reißt das Brett herum.' },
  { title: 'Hydrant und Pfosten', keys: ['grind', 'nollie'], text: 'Spring darauf zu und halte die Grind-Taste, dann bleibst du oben stehen. Mit Ausrichten dazu drehst du dich wie ein Kreisel. Links und rechts halten dich im Gleichgewicht.' },
  { title: 'Natas Spin', keys: ['grab', 'flip', 'grind'], dirs: '2 ×', text: 'Tipp beim Drehen auf einem Pfosten zweimal schnell dieselbe Taste. Grab gibt den Handstand, Flip dreht dich auf einem Fuß, Grind bringt dich in den L-Sitz. Mit derselben Taste kommst du zurück.' },
  { title: 'S-K-A-T-E', keys: [], dirs: '★', text: 'Sammle alle fünf Buchstaben. Danach zählen 20 Sekunden lang alle Punkte doppelt, und die Special-Leiste bleibt voll.' },
  { title: 'Die Runde', keys: [], dirs: '↻', text: 'Jede Karte hat eine Runde. Der Pfeil und die laufenden Lichter zeigen dir die nächste Station, die Reihenfolge ist egal. Hast du alle, leuchten die Leinen. In einer einzigen Kombo zählt die Runde viermal so viel.' },
  { title: 'Jagd auf die Krone', keys: [], dirs: '♛', text: 'In Ubud locken 40 Bananen den König der Affen an. Lande vor seinen Augen Kombos, bis die Leiste voll ist. Dann gehört die Krone dir, und du trägst sie auf jeder Karte.' },
  { title: 'Wahnsinn', keys: [], dirs: '!', text: 'Im Crazy-Modus füllen Beute, Krempel und gute Kombos die bunte Leiste. Ist sie voll, beginnt ein Riesenereignis, und alle Punkte zählen doppelt. In die Fragezeichen-Kisten springst du hinein: Mondsprung, Magnet, Riese, Raketenbrett oder dreifache Punkte.' },
  { title: 'Trophäen', keys: [], dirs: '🏆', text: 'Jedes Riesenereignis stellt dir eine Aufgabe. Schaffst du sie, bevor es vorbei ist, bekommst du die Trophäe, und bis zum Ende zählt alles dreifach. Schaffst du sie nicht, wird sie beim nächsten Mal leichter. Mit allen Trophäen fährst du das goldene Brett.' },
  { title: 'Fliptrick', keys: ['flip'], text: 'Drück die Taste in der Luft zusammen mit einer Richtung. Jede Richtung ist ein anderer Trick. Drückst du zwei- oder dreimal schnell, dreht sich das Brett öfter.' },
  { title: 'Flips mit Doppeltipp', keys: ['flip'], dirs: '↑ ↑', text: 'Tipp zweimal schnell hoch und drück dann Flip, das gibt den Sal Flip. Zweimal runter gibt den Ollie North. Hältst du Flip schon vorher gedrückt, machst du stattdessen einen Salto.' },
  { title: 'Grab', keys: ['grab'], text: 'Halte die Taste in der Luft zusammen mit einer Richtung. Lass sie los, bevor du landest. Drückst du zweimal schnell, wird ein schwierigerer Grab daraus.' },
  { title: 'Salto', keys: ['grab'], dirs: '↑ ↑', text: 'Tipp in der Luft zweimal dieselbe Richtung und halte dann die Taste. Nach vorn gibt es einen Vorwärtssalto im Nosegrab, nach hinten einen Rückwärtssalto im Tailgrab, zur Seite eine Rolle.' },
  { title: 'Grind', keys: ['grind'], text: 'Spring auf eine Kante oder Stange zu und halte die Taste. Links und rechts halten dich im Gleichgewicht.' },
  { title: 'Wallride', keys: ['grind'], text: 'Fahr dicht an einer Wand entlang und drück die Taste. Mehr brauchst du nicht: kein Sprung, keine Richtung. Mit der Sprungtaste stößt du dich wieder ab.' },
  { title: 'Liptrick', keys: ['grind'], dirs: '↓', text: 'Fahr gerade eine Rampe hinauf und halte die Grind-Taste mit einer Richtung. Jede Richtung ist ein anderer Liptrick. Oben wechselst du, wenn du Grab, Flip oder Grind zweimal schnell drückst.' },
  { title: 'Manual', keys: [], dirs: '↑ ↓', text: 'Tipp kurz vor der Landung hoch und dann runter. So rollst du auf zwei Rollen weiter, und die Kombo läuft weiter.' },
  { title: 'Tricks im Manual', keys: ['grab', 'flip', 'grind'], dirs: '2 ×', text: 'Drück im Manual zwei Tricktasten schnell nacheinander. Zweimal Grab gibt den Handstand, zweimal Grind den Pogo. Gemischte Paare geben weitere Tricks. Zweimal Flip dreht das Brett einmal herum, und du bleibst dabei in deiner Haltung, auch im Handstand. Flip allein bringt dich zurück auf die Rollen.' },
  { title: 'Revert', keys: ['revert'], text: 'Drück die Taste, wenn du in einer Rampe landest. Mach danach sofort einen Manual, damit die Kombo weiterläuft.' },
  { title: 'Ausrichten', keys: ['revert', 'nollie'], text: 'Drück die Taste in der Luft. Liegt eine Rampe hinter der Kante, fliegst du hinüber. Sonst richtest du dich an der nächsten Rampe aus und landest sauber darin. Umschalt und Steuerung können beide dasselbe.' },
  { title: 'Rampenwechsel', keys: ['revert'], dirs: '← →', text: 'Spring schräg aus der Rampe, dann fliegst du über das Ende hinaus in die nächste Rampe daneben. Von weiter weg hilft Ausrichten zusammen mit links oder rechts.' },
  { title: 'Special', keys: ['grab'], dirs: '↑ ↓', text: 'Tricks füllen die Leiste oben links. Ist sie voll, tipp zwei Richtungen und dann eine Tricktaste. Welche Specials gerade gehen, steht unter der Leiste, alle zusammen findest du in der Pause.' },
  { title: 'Absteigen', keys: ['walk'], text: 'Nimm das Board in die Hand und lauf. An Kanten kletterst du im Sprung hoch. Drück die Taste oder einen Trick im Sprung, dann stehst du wieder drauf. Ausrichten dreht die Kamera hinter dich. Deine Kombo hält zu Fuß fünf Sekunden.' },
  { title: 'Mit dem Brett zuschlagen', keys: ['grab'], text: 'Drück zu Fuß die Taste, wenn du das Brett in der Hand hältst. Du schlägst nach vorn zu und läufst dabei weiter. Was herumliegt, fliegt davon, und wer im Weg steht, auch.' },
  { title: 'Neues Brett', keys: ['flip'], text: 'Drück zu Fuß die Taste. Du wirfst dein Brett weg und fängst sofort ein neues. Jedes ist verrückter als das davor, und du kannst mit jedem fahren.' },
  { title: 'Festhalten', keys: ['nollie'], text: 'Halte zu Fuß Ausrichten, wenn ein Rail in Reichweite ist. Du hängst dich daran, links und rechts hangeln dich weiter. Mit der Sprungtaste ziehst du dich hoch und grindest sofort los.' },
  { title: 'Wand hochlaufen', keys: ['nollie'], dirs: '↑', text: 'Lauf zu Fuß auf eine Wand zu und halte Ausrichten. Du läufst die Wand hinauf und hängst dich oben an die Kante. Links und rechts hangeln dich weiter, hoch zieht dich hinauf, runter lässt los.' },
  { title: 'Wallflip', keys: ['nollie', 'ollie'], text: 'Drück beim Lauf die Wand hinauf die Sprungtaste. Du stößt dich ab und machst einen Rückwärtssalto von der Wand weg.' },
  { title: 'Im Stand drehen', keys: [], dirs: '← →', text: 'Halte runter, bis du stehst. Links und rechts drehen dich auf der Stelle, hoch bringt dich wieder in Fahrt.' },
  { title: 'Doppelsprung', keys: ['ollie'], text: 'Drück die Sprungtaste zu Fuß in der Luft noch einmal. Im Lauf wird daraus ein Vorwärtssalto, aus dem Stand ein Rückwärtssalto. Liegt eine Rampe vor dir, drück Ausrichten: Du springst aufs Brett und landest gleich darin.' },
  { title: 'Drehen', keys: [], dirs: '← →', text: 'Halte in der Luft links oder rechts. Lande gerade, sonst stürzt du. Drehungen vervielfachen die Punkte des Tricks.' },
  { title: 'Nächstes Stück', keys: [], dirs: 'N', text: 'Drück N auf der Tastatur, um zum nächsten Musikstück zu wechseln.' },
];

function help(ctx: ScreenContext): Screen {
  return page(ctx, 'help', (box) => {
    const set: GlyphSet = ctx.state().glyphs;
    const punkte = LESSONS.map((l) => el('div', 'hilfe__punkt',
      el('div', 'hilfe__kopf', el('h3', 'hilfe__titel', t(l.title)), el('span', 'hilfe__tasten', l.dirs ? el('span', 'glyph glyph--wide', el('span', 'glyph__text', l.dirs)) : null, ...l.keys.map((k) => glyphBadge(set, k)))),
      el('p', 'hilfe__text', t(l.text))));
    const zurueck = button('Zurück', ctx.back);
    // Auch die Absätze sind anwählbar: So blättern Tastatur und Controller durch die ganze Seite.
    const items: FocusItem[] = [...punkte.map((e) => ({ el: e })), zurueck];
    box.append(kopf('So fährst du'),
      el('p', 'hilfe__einleitung', t('Punkte zählen erst, wenn du sicher weiterrollst. Hänge vorher möglichst viele Tricks aneinander: Jeder weitere Trick vervielfacht die ganze Kombo.')),
      el('div', 'hilfe', ...punkte), list([zurueck]));
    return { items, columns: window.matchMedia('(max-aspect-ratio: 13 / 10)').matches ? 1 : 4, back: ctx.back, hints: [['move', 'Blättern'], ['back', 'Zurück']] };
  });
}

const ORTE = [['Air', 'In der Luft'], ['Grind', 'Beim Grinden'], ['Manual', 'Im Manual']] as const;
function specials(ctx: ScreenContext): Screen {
  return page(ctx, 'specials', (box) => {
    const set: GlyphSet = ctx.state().glyphs;
    const items = [button('Zurück', ctx.back)];
    box.append(kopf('Specials'),
      el('p', 'hilfe__einleitung', t('Tricks füllen die Special-Leiste. Ist sie voll, tipp schnell hintereinander zwei Richtungen und dann die Taste.')),
      el('p', 'hilfe__einleitung', t('Superman, McTwist und The 900 lassen sich halten: Halte die Taste gedrückt und lass sie vor der Landung los.')),
      el('div', 'folgen', ...ORTE.map(([ort, name]) => el('div', 'folgen__spalte', el('h3', 'folgen__ort', t(name)), ...SPECIALS.filter((s) => s.specialState === ort).map((s) => specialRow(s, set))))),
      list(items));
    return { items, back: ctx.back, hints: [['back', 'Zurück']] };
  });
}

const QUALITIES: readonly QualityOption[] = ['auto', 'low', 'med', 'high', 'ultra'];
const QUALITY_NAMES: Readonly<Record<QualityOption, string>> = { auto: 'Automatisch', low: 'Niedrig', med: 'Mittel', high: 'Hoch', ultra: 'Sehr hoch' };

function options(ctx: ScreenContext): Screen {
  let confirmReset = false;
  let musicNote = (): string => t('Ordner auswählen');
  const picker = el('input');
  picker.type = 'file';
  picker.multiple = true;
  picker.accept = 'audio/*';
  picker.setAttribute('webkitdirectory', '');
  picker.hidden = true;
  const screen = page(ctx, 'options', (box) => {
    const o = (): GameOptions => ctx.state().save.options;
    const set = (patch: Partial<GameOptions>): void => {
      ctx.actions.setOptions({ ...o(), ...patch });
      ctx.sound('move');
    };
    const vol = (v: number, d: -1 | 1): number => Math.round(Math.min(1, Math.max(0, v + d * 0.1)) * 10) / 10;
    const pct = (v: number): string => t('{n} %', { n: Math.round(v * 100) });
    const musik = row('Eigene Musik', () => musicNote(), undefined, () => picker.click());
    const items = [
      row('Language / Sprache', () => SPRACH_NAMEN[sprache()], (d) => set({ sprache: SPRACHEN[(SPRACHEN.indexOf(sprache()) + d + SPRACHEN.length) % SPRACHEN.length] ?? null })),
      modusZeile(ctx, ctx.snapshot() !== null),
      row('Grafik', () => t(QUALITY_NAMES[o().quality]), (d) => set({ quality: QUALITIES[(QUALITIES.indexOf(o().quality) + d + QUALITIES.length) % QUALITIES.length] as QualityOption })),
      row('FPS-Anzeige', () => t(o().fps ? 'An' : 'Aus'), () => set({ fps: !o().fps })),
      row('Musik', () => pct(o().musicVolume), (d) => set({ musicVolume: vol(o().musicVolume, d) })),
      row('Geräusche', () => pct(o().sfxVolume), (d) => set({ sfxVolume: vol(o().sfxVolume, d) })),
      row('Spieldaten senden', () => t(o().aufzeichnen ? 'An' : 'Aus'), () => set({ aufzeichnen: !o().aufzeichnen })),
      row('Vibration', () => t(o().rumble ? 'An' : 'Aus'), () => set({ rumble: !o().rumble })),
      musik,
      row('Spielstand löschen', () => t(confirmReset ? 'Wirklich alles löschen?' : 'Ziele und Bestwerte'), undefined, () => {
        if (confirmReset) ctx.actions.resetCareer();
        confirmReset = !confirmReset;
      }),
    ];
    picker.onchange = () => {
      void ctx.actions.loadMusicFolder(Array.from(picker.files ?? [])).then((n) => {
        musicNote = () => (n > 1 ? t('{n} Titel geladen', { n }) : t(n === 1 ? 'Ein Titel geladen' : 'Keine Musik gefunden'));
      }, () => {
        musicNote = () => t('Der Ordner ließ sich nicht lesen');
      }).then(() => setText(musik.el.querySelector('.wahl__wert') as HTMLElement, musicNote()));
    };
    box.append(kopf('Einstellungen'), list(items));
    return { items, back: () => { confirmReset = false; ctx.back(); }, hints: [['adjust', 'Ändern'], ['back', 'Zurück']] };
  });
  screen.el.append(picker);
  return screen;
}

function credits(ctx: ScreenContext): Screen {
  return page(ctx, 'credits', (box) => {
    const items = [button('Zurück', ctx.back)];
    box.append(kopf('Mitwirkende'),
      el('p', 'absatz', t('Das Fahrgefühl ist eine Verbeugung vor den Skatespielen der frühen 2000er. Alle Karten, Texte und Programmteile dieses Spiels sind selbst gemacht.')),
      el('p', 'absatz', t('Die technische Grundlage stammt aus dem freien Projekt „Code Skater“ (MIT-Lizenz). Die 3D-Darstellung läuft mit three.js, postprocessing, n8ao und three-mesh-bvh.')),
      el('p', 'absatz', t('Das Spiel schickt anonym mit, wo du fährst, springst und stürzt, damit die Karten besser werden. In den Einstellungen kannst du das abschalten.')),
      el('p', 'absatz', t('Die Schriften Anton und Barlow Condensed stehen unter der SIL Open Font License.')),
      list(items));
    return { items, back: ctx.back, hints: [['back', 'Zurück']] };
  });
}

function results(ctx: ScreenContext): Screen {
  return page(ctx, 'results', (box) => {
    const r = ctx.results();
    const items = [button('Noch mal', () => ctx.actions.restartRun()), button('Zum Hauptmenü', () => ctx.actions.quitToMenu())];
    if (r) {
      const stat = (name: string, value: number, best: boolean): HTMLElement =>
        el('div', 'ergebnis__zahl', el('span', 'ergebnis__name', t(name)), el('span', 'ergebnis__wert', formatScore(value)), best ? el('span', 'ergebnis__neu', t('Neuer Bestwert')) : null);
      box.append(kopf('Zeit um'), el('div', 'ergebnis', stat('Punkte', r.score, r.newBestScore), stat('Beste Kombo', r.bestCombo, r.newBestCombo)));
      if (r.goalsCompleted.length > 0) box.append(el('ol', 'ziele', ...r.goalsCompleted.map((g) => el('li', 'ziel is-geschafft', t(g.name)))));
      if (r.nextGoal) box.append(el('p', 'absatz', el('strong', '', t('Nächstes Ziel: {name}', { name: t(r.nextGoal.name) })), ` ${r.nextGoal.distance}`));
    }
    box.append(list(items));
    return { items, back: () => ctx.actions.quitToMenu(), hints: [['confirm', 'Auswählen'], ['back', 'Zum Hauptmenü']] };
  });
}

export const createScreens = (ctx: ScreenContext): readonly Screen[] => [mainMenu, mehrspieler, maps, goals, pause, help, specials, options, credits, results, turnierWahl, wand, geschichte, missionen].map((f) => f(ctx));
