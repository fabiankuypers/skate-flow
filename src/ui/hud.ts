import {AUFTRAEGE} from '../story/kapitel';
/**
 * src/ui/hud.ts: Anzeige im Lauf. Oben links Punkte und Special, oben Mitte Uhr, oben rechts S-K-A-T-E,
 * unten in der Mitte die Kombo (Wert x Tricks, darunter die Namen), am Fahrer die Balance.
 * Nur DOM, je Bild an Ort und Stelle geändert.
 */
import type { SimEvent } from '../core/events';
import { t } from '../core/sprache';
import { hinweis, signalVon } from '../story/hinweis';
import { KAPITEL, kapitelVon } from '../story/gespraeche';
import { lieferung } from './lieferung';
import { TUNING } from '../core/tuning';
import { UHR_ENG_S, uhrSchlag } from '../core/uhr';
import { EFFEKT_NAMEN, type AufgabenArt, LETTERS, type Button, type Dir8, type GlyphSet, type LetterId, type SimSnapshot, type Vec3 } from '../core/types';
import { wildesBrett } from '../data/bretter';
import type { GoalDef } from '../data/goals';
import { SPECIALS, trickName, type Trick } from '../data/tricks';
import { el, setClass, setStyle, setText, svgIcon } from './dom';
import { formatClock, formatScore } from './format';
import { glyphBadge } from './glyphs';
import { stufeVon } from '../render/fx/show';
import { weltOf } from '../levels/weit/runde';
import { EREIGNIS_TIPP, GROSSEREIGNISSE, RUMMEL } from '../look/weit/rummel';
import type { Hud } from './types';
import { untertitel, type Zeile } from '../story/zeilen';
import { CREWS, fahrer, REGEL_TEXT, RUNDEN_NAMEN } from '../turnier/fahrer';

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}
export type WorldProjector = (world: Vec3) => ScreenPoint | null;

export interface HudExt extends Hud {
  /** Ziele der Karte für den Hinweis auf das nächste Ziel (nur im Punktelauf). */
  setGoals(goals: readonly GoalDef[], doneBefore: readonly string[]): void;
  /** Feste Beschriftungen in der gewählten Sprache; nach jedem Wechsel aufrufen. */
  beschrifte(): void;
  /** Welt zu Bild, damit die Balance am Fahrer klebt. */
  setProjector(project: WorldProjector | null): void;
}

/** So viele Namen stehen höchstens in der Kombozeile, die neuesten zuletzt. */
/** So weit reicht der Auftragskasten von oben, in Prozent der Höhe. */
const AUFTRAG_FREI = 27;
/** So weit schwebt das Zeichen über dem Ziel, in Prozent der Bildhöhe. */
const MARKE_UEBER = 7;
const MAX_NAMES = 9;
const ARC_DEG = 78;

export function tickerText(names: readonly string[], max = MAX_NAMES): string {
  return names.length > max ? `… + ${names.slice(-max).join(' + ')}` : names.join(' + ');
}

const arcPoint = (deg: number): string => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(100 + 84 * Math.cos(a)).toFixed(1)} ${(100 + 84 * Math.sin(a)).toFixed(1)}`;
};
const arc = (from: number, to: number, cls: string): string => `<path class="${cls}" d="M ${arcPoint(from)} A 84 84 0 0 1 ${arcPoint(to)}" fill="none"/>`;

/** Punkt auf der Körperachse, h Anteile der Körpergröße über den Füßen. */
const bodyPoint = (s: SimSnapshot, h: number): Vec3 => {
  const { pos, up } = s.skater;
  const k = TUNING.SKATER_HEIGHT_M * h;
  return { x: pos.x + up.x * k, y: pos.y + up.y * k, z: pos.z + up.z * k };
};

/** Fortschritt der Aufgabe im Großereignis. */
const AUFGABE_TEXT: Readonly<Record<AufgabenArt, string>> = {
  kombo: 'Kombos {a} / {b}', grind: 'Grind {a} / {b} m', luft: 'Flughöhe {a} / {b} m', gaps: 'Gaps {a} / {b}',
};

/** Zurufe, wenn die Kombo eine Stufe heißer wird. */
const RUFE = ['', 'Läuft!', 'Heiß!', 'Brennt!', 'Unaufhaltsam!'] as const;

const PFEIL: Readonly<Partial<Record<Dir8, string>>> = { U: '↑', D: '↓', L: '←', R: '→' };
/** Eine Zeile Name und Tastenfolge, auch für Pause und Hilfe. */
export function specialRow(trick: Trick, set: GlyphSet): HTMLElement {
  return el('div', 'folge', el('span', 'folge__name', t(trick.name), el('span', 'folge__punkte', formatScore(trick.base))),
    el('span', 'folge__tasten', el('span', 'folge__pfeile', (trick.input.seq ?? []).map((d) => PFEIL[d] ?? '').join(' ')), trick.input.button !== 'none' ? glyphBadge(set, trick.input.button as Button) : null));
}

export function createHud(container: HTMLElement): HudExt {
  const score = el('div', 'hud__score', '0');
  const specialFill = el('div', 'special__fill');
  const specialText = el('span', 'special__label');
  const special = el('div', 'special', specialFill, specialText);
  const wahnFill = el('div', 'wahn__fill');
  const wahnText = el('span', 'wahn__label');
  const wahn = el('div', 'wahn', wahnFill, wahnText);
  const effektRest = el('div', 'effekt__rest');
  const effektText = el('span', 'effekt__name');
  const effekt = el('div', 'effekt', effektText, el('div', 'effekt__leiste', effektRest));
  const kette = el('div', 'kette');
  const rundePunkte = el('div', 'runde__punkte');
  const rundeText = el('div', 'runde__name');
  const runde = el('div', 'runde', rundePunkte, rundeText);
  const jagdFill = el('div', 'jagd__fill');
  const jagdText = el('span', 'jagd__label');
  const jagd = el('div', 'jagd', jagdFill, jagdText);
  const intro = el('div', 'weltsatz');
  const titel = el('div', 'grossereignis');
  const specialList = el('div', 'special__liste');
  const splash = el('div', 'spezial');
  const clock = el('div', 'hud__clock', '2:00');
  const letterEls = Object.fromEntries(LETTERS.map((l) => [l, el('span', 'letter', l)])) as Record<LetterId, HTMLElement>;
  const goalText = el('div', 'hud__goal');
  const gapName = el('span', 'gap__name');
  const gapPoints = el('span', 'gap__points');
  const gap = el('div', 'gap', gapName, gapPoints);
  const land = el('div', 'land');
  const comboBase = el('span', 'combo__base');
  const comboMult = el('span', 'combo__mult');
  const comboNames = el('div', 'combo__names');
  // Stoppuhr, solange die Kombo zu Fuß weiterlebt.
  const comboRest = el('div', 'combo__sekunden');
  let uhrNr = -1;
  const comboFrist = el('div', 'combo__uhr', el('div', 'combo__blatt'), el('div', 'combo__zeiger'), comboRest);
  const combo = el('div', 'combo', el('div', 'combo__total', comboBase, el('span', 'combo__x', '×'), comboMult), comboFrist, comboNames);
  const arcSvg = svgIcon('0 0 200 110', `${arc(-ARC_DEG, ARC_DEG, 'arc__rand')}${arc(-ARC_DEG, ARC_DEG, 'arc__track')}${arc(-ARC_DEG, -ARC_DEG * 0.7, 'arc__danger')}${arc(ARC_DEG * 0.7, ARC_DEG, 'arc__danger')}<path class="arc__needle" d="M 100 30 L 91 8 L 109 8 Z"/>`);
  const needle = arcSvg.querySelector('.arc__needle') as SVGPathElement;
  const lipName = el('span', 'balance__name');
  const arcBox = el('div', 'balance balance--bogen', arcSvg, lipName);
  const barNeedle = el('div', 'bar__needle');
  const barBox = el('div', 'balance balance--stab', el('div', 'bar', barNeedle));
  const toasts = el('div', 'hud__toasts');
  const rahmen = el('div', 'rausch');
  const ruf = el('div', 'ruf');
  const neu = el('div', 'combo__neu');
  combo.prepend(neu);
  const rauschRest = el('div', 'rausch__rest');
  const rauschName = el('span');
  const rauschText = el('div', 'rausch__text', rauschName, el('div', 'rausch__leiste', rauschRest));
  const gross = LETTERS.map((l) => el('span', 'skate__b', l));
  const skateBonus = el('div', 'skate__bonus');
  const skateBox = el('div', 'skate', el('div', 'skate__wort', ...gross), skateBonus);
  const duRunde = el('div', 'duell__runde'), duIch = el('span', 'duell__zahl'), duEr = el('span', 'duell__zahl'), duErName = el('span', 'duell__name'), duIchSieg = el('span', 'duell__siege'), duErSieg = el('span', 'duell__siege');
  const duIchSeite = el('div', 'duell__seite', el('span', 'duell__name', 'SUB'), duIchSieg, duIch), duErSeite = el('div', 'duell__seite duell__seite--er', duEr, duErSieg, duErName);
  const duZeile = el('div', 'duell__zeile', duIchSeite, duErSeite), duHinweis = el('div', 'duell__hinweis'), duMomentRest = el('div', 'duell__rest'), duMoment = el('div', 'duell__moment', duMomentRest);
  const wasserstand=el('div','pegel__stand'),pegel=el('div','pegel',wasserstand);
  const ansage=el('div','duell__auftrag'),portrait=el('img','duell__bild');
  const duBox = el('div', 'duell', duRunde, duZeile, duMoment, duHinweis,pegel,ansage);
  const schild = el('div', 'schild'), zaehler = el('div', 'vorlauf'), funkText = el('span'), funkWer = el('strong', 'funk__wer'), funk = el('div', 'funk', funkWer, funkText);
  const auZahl = el('div', 'auftrag__zahl'), auText = el('div', 'auftrag__text'), auTipp = el('div', 'auftrag__tipp'), auUhr = el('div', 'auftrag__uhr'), auFuell = el('div', 'auftrag__fuell');
  const foto=el('img',''),fahne=el('div','auftrag__fahne',foto,el('span','',t('Unsere Fahne')));
  const liefer=lieferung();
  const auBox = el('div', 'auftrag', auZahl, auText, auTipp, fahne, el('div', 'auftrag__leiste', auFuell), auUhr), auPfeil = el('div', 'zielmarke__pfeil'), auWeit = el('span', 'zielmarke__weit'), auMarke = el('div', 'zielmarke', auPfeil, liefer.symbol, auWeit);
  const voZahl = el('div', 'vorfuehrung__zahl'), voTitel = el('div', 'vorfuehrung__titel'), voTipp = el('div', 'vorfuehrung__tipp'), voWeiter = el('div', 'vorfuehrung__weiter'), voZeiger = el('div', ''), voWaage = el('div', 'op-pegel waage', voZeiger);
  const voBox = el('div', 'vorfuehrung', el('div', 'vorfuehrung__oben', voZahl, voTitel), el('div', 'vorfuehrung__unten', voTipp, voWeiter), voWaage);
  const paGrund = el('div', 'panne__grund'), paWeiter = el('div', 'panne__weiter'), paBox = el('div', 'panne', paGrund, paWeiter);
  const siBox = el('div', 'signal');
  let siWort = '';
  let voSatz = '';
  let fahneBis = 0;
  let voTasten: readonly (readonly [Button, HTMLElement])[] = [];
  const root = el('div', 'hud',
    voBox, paBox, siBox,
    auBox, auMarke, liefer.tafel, liefer.skip,
    el('div', 'hud__left', score, special, wahn, jagd, runde, effekt, specialList),
    clock, duBox, schild, zaehler, funk,
    el('div', 'hud__right', el('div', 'hud__letters', ...LETTERS.map((l) => letterEls[l])), rauschText, goalText),
    rahmen, arcBox, barBox, gap, splash, land, ruf, combo, toasts, kette, titel, intro, skateBox);
  container.append(root);

  let glyphs: GlyphSet = 'keyboard';
  let listed = '';
  let splashLeft = 0;
  /** Punkte des Tricks, der gerade dazukam. */
  let neuWert = 0;
  let landLeft = 0;
  let gapLeft = 0;
  let comboLeft = 0;
  let stufe = 0;
  let rufLeft = 0;
  let skateLeft = 0;
  let ketteLeft = 0;
  let introLeft = 0;
  type Titel = { text: string; art: string; s: number; dann?: Titel };
  let titelWarte: Titel | null = null;
  /** Hinter den Titel, der gerade steht oder wartet. */
  const danach = (text: string, art: string, s: number): void => {
    if (titelWarte) titelWarte.dann = { text, art, s }; else titelWarte = { text, art, s };
  };
  /** Erst feiern, dann ankündigen: Nach einer Runde wartet der Titel des Großereignisses, bis ihrer verklungen ist. */
  const zeigeTitel = (text: string, art: string, s: number): void => {
    if (titelLeft > 0 && titel.dataset.art === 'runde' && art !== 'runde') { titelWarte = { text, art, s }; return; }
    setText(titel, text);
    titel.dataset.text = text;
    titel.dataset.art = art;
    titelLeft = s;
    retrigger(titel, 'is-pop');
  };
  let titelLeft = 0;
  let ketteSumme = 0;
  /** Der gezeigte Punktestand läuft dem echten hinterher. */
  let gezeigt = 0;
  let goals: readonly GoalDef[] = [];
  let doneBefore: readonly string[] = [];
  let project: WorldProjector | null = null;
  let mode: SimSnapshot['run']['mode'] = 'free';
  let karte = '';
  let regelText = '';
  let turnier: { readonly schnitt: number | null } | null = null;
  let funkLeft = 0, funkZeile: Zeile | null = null, zaehlerLeft = 0;
  let auNr = -1, auSatz = '';
  const list: { readonly el: HTMLElement; left: number }[] = [];

  /** CSS-Animation neu starten, auch mitten im Ablauf. */
  const retrigger = (node: HTMLElement, cls: string): void => {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  };
  const toast = (text: string, seconds: number = TUNING.UI_TOAST_S): void => {
    // Dieselbe Meldung steht nie doppelt da.
    const alt = list.find((x) => x.el.textContent === text);
    if (alt) { alt.left = seconds; retrigger(alt.el, 'is-neu'); return; }
    const node = el('div', 'toast', text);
    toasts.append(node);
    list.push({ el: node, left: seconds });
    while (list.length > 3) list.shift()?.el.remove();
  };
  /** Der Buchstabe steht riesig im Bild und fliegt dann an seinen Platz oben rechts. */
  const fliege = (l: LetterId): void => {
    const node = el('div', 'brief', l);
    root.append(node);
    const zu = letterEls[l].getBoundingClientRect(), von = root.getBoundingClientRect();
    setStyle(node, '--x', `${(zu.left + zu.width / 2 - von.left - von.width / 2).toFixed(0)}px`);
    setStyle(node, '--y', `${(zu.top + zu.height / 2 - von.top - von.height * 0.42).toFixed(0)}px`);
    node.addEventListener('animationend', () => {
      node.remove();
      retrigger(letterEls[l], 'is-flash');
    });
  };
  const showLand = (text: string, cls: string, seconds: number): void => {
    setText(land, t(text));
    land.className = `land ${cls}`;
    landLeft = seconds;
    retrigger(land, 'is-on');
  };
  const place = (node: HTMLElement, p: ScreenPoint | null, x: string, y: string, dx = 0): void => {
    const on = p !== null && p.visible;
    setStyle(node, 'left', on ? `${(p.x + dx).toFixed(1)}px` : x);
    setStyle(node, 'top', on ? `${p.y.toFixed(1)}px` : y);
  };

  /** Ubud sagt gleich, worum es geht: die Krone. */
  const einleitung = (): string => t(turnier ? regelText : karte === 'ubud' ? 'Sammle Bananen und beeindrucke den König mit Tricks, bis er seine Krone abgibt.' : weltOf(karte)?.satz ?? '');

  /** Welche Specials gerade gehen: in der Luft, auf der Schiene oder im Manual. */
  const specials = (s: SimSnapshot): void => {
    const st = s.skater.state;
    const where: Trick['specialState'] = st === 'Grind' ? 'Grind' : st === 'Manual' ? 'Manual' : 'Air';
    const key = s.special.glowing && !s.onFoot ? `${where}|${glyphs}` : '';
    if (key === listed) return;
    listed = key;
    setClass(specialList, 'is-on', key !== '');
    if (key === '') return;
    specialList.replaceChildren(...SPECIALS.filter((e) => e.specialState === where).map((e) => specialRow(e, glyphs)));
  };

  const balance = (s: SimSnapshot): void => {
    const b = s.balance;
    setClass(arcBox, 'is-on', b?.axis === 'h');
    setClass(barBox, 'is-on', b?.axis === 'v');
    // Solange er balanciert, treten alle großen Schriften zurück: Der Zeiger hat Vorrang.
    setClass(root, 'is-balance', b !== null && b !== undefined);
    if (!b) return;
    const v = Math.max(-1, Math.min(1, b.needle));
    const box = b.axis === 'h' ? arcBox : barBox;
    setClass(box, 'is-danger', Math.abs(v) > 0.7);
    if (b.axis === 'h') {
      // Der Lip hat seine eigene Balance und sieht deshalb auch anders aus als der Grind.
      const lip = s.skater.state === 'Lip';
      setClass(box, 'is-lip', lip);
      setText(lipName, lip ? t('Lip') : '');
      needle.setAttribute('transform', `rotate(${(v * ARC_DEG).toFixed(2)} 100 100)`);
      place(box, project?.(bodyPoint(s, 1.12)) ?? null, '50%', '30%');
    } else {
      // Oben = nach vorn kippen, unten = nach hinten: Hoch schiebt den Zeiger hoch, Runter hinunter.
      setStyle(barNeedle, 'top', `${(50 + v * 50).toFixed(2)}%`);
      const head = project?.(bodyPoint(s, 1)) ?? null;
      const feet = project?.(s.skater.pos) ?? null;
      const size = head && feet ? Math.hypot(head.x - feet.x, head.y - feet.y) : 200;
      setStyle(barBox, 'height', `${Math.max(90, size * 0.62).toFixed(0)}px`);
      place(box, project?.(bodyPoint(s, 0.55)) ?? null, '60%', '50%', size * 0.42);
    }
  };

  return {
    update(s, dt) {
      mode = s.run.mode;
      landLeft = Math.max(0, landLeft - dt);
      gapLeft = Math.max(0, gapLeft - dt);
      splashLeft = Math.max(0, splashLeft - dt);
      rufLeft = Math.max(0, rufLeft - dt);
      skateLeft = Math.max(0, skateLeft - dt);
      ketteLeft = Math.max(0, ketteLeft - dt);
      titelLeft = Math.max(0, titelLeft - dt);
      if (titelLeft === 0 && titelWarte) {
        const w = titelWarte;
        titelWarte = w.dann ?? null;
        zeigeTitel(w.text, w.art, w.s);
      }
      funkLeft = Math.max(0, funkLeft - dt);
      zaehlerLeft = Math.max(0, zaehlerLeft - dt);
      setClass(funk, 'is-on', funkLeft > 0);
      setClass(zaehler, 'is-on', zaehlerLeft > 0);
      introLeft = Math.max(0, introLeft - dt);
      setClass(intro, 'is-on', introLeft > 0 && titelLeft === 0);
      const st = s.runde ? weltOf(karte)?.stationen : undefined;
      setClass(runde, 'is-da', st !== undefined);
      if (s.runde && st) {
        if (rundePunkte.childElementCount !== st.length) rundePunkte.replaceChildren(...st.map(() => el('span', 'runde__punkt')));
        st.forEach((_, i) => {
          const e = rundePunkte.children[i] as HTMLElement;
          setClass(e, 'is-voll', (s.runde!.maske & (1 << i)) !== 0);
          setClass(e, 'is-dran', s.runde!.naechste === i);
        });
        setText(rundeText, t(st[s.runde.naechste]?.name ?? ''));
      }
      setClass(kette, 'is-on', ketteLeft > 0);
      setClass(titel, 'is-on', titelLeft > 0 && skateLeft === 0);
      setClass(toasts, 'is-weg', titelLeft > 0);
      const w = s.wahn;
      setClass(wahn, 'is-da', w !== undefined);
      if (w) {
        setStyle(wahnFill, 'transform', `scaleX(${(w.rest ?? w.pegel).toFixed(3)})`);
        setClass(wahn, 'is-an', w.rest !== null);
        setText(wahnText, t(w.rest === null ? 'Wahnsinn' : s.aufgabe?.geschafft ? 'Dreifache Punkte' : 'Doppelte Punkte'));
      }
      const j = s.koenig, a = s.aufgabe, zeigt = a === undefined && j !== undefined && j.ziel > 0;
      setClass(jagd, 'is-da', zeigt || a !== undefined);
      setClass(jagd, 'is-voll', a?.geschafft === true);
      if (a) {
        setClass(jagd, 'is-an', true);
        setStyle(jagdFill, 'transform', `scaleX(${(a.ist / a.soll).toFixed(3)})`);
        setText(jagdText, a.geschafft ? t('Aufgabe geschafft') : t(AUFGABE_TEXT[a.art], { a: formatScore(Math.floor(a.ist)), b: formatScore(a.soll) }));
      } else if (zeigt) {
        setClass(jagd, 'is-an', j.laeuft);
        setStyle(jagdFill, 'transform', `scaleX(${(j.laeuft ? j.eindruck : j.bananen / j.ziel).toFixed(3)})`);
        setText(jagdText, j.laeuft ? t('Eindruck {n} %', { n: Math.floor(j.eindruck * 100) }) : t('Bananen {a} von {b}', { a: j.bananen, b: j.ziel }));
      }
      setClass(rahmen, 'is-wahn', w !== undefined && w.rest !== null);
      setClass(effekt, 'is-on', s.effekt !== undefined);
      if (s.effekt) {
        setText(effektText, t(EFFEKT_NAMEN[s.effekt.id]));
        effekt.dataset.art = s.effekt.id;
        setStyle(effektRest, 'transform', `scaleX(${s.effekt.rest.toFixed(3)})`);
      }
      setClass(ruf, 'is-on', rufLeft > 0);
      setClass(skateBox, 'is-on', skateLeft > 0);
      setClass(rahmen, 'is-on', s.rush !== undefined || (!RUMMEL.ruhig && (s.wahn?.rest ?? null) !== null));
      setClass(rauschText, 'is-on', s.rush !== undefined);
      if (s.rush !== undefined) setStyle(rauschRest, 'transform', `scaleX(${s.rush.toFixed(3)})`);
      setClass(splash, 'is-on', splashLeft > 0 && skateLeft === 0);
      setClass(land, 'is-on', landLeft > 0);
      setClass(gap, 'is-on', gapLeft > 0);
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i] as (typeof list)[number];
        e.left -= dt;
        if (e.left <= 0) {
          e.el.remove();
          list.splice(i, 1);
        }
      }
      const fehlt = s.run.score - gezeigt;
      gezeigt = fehlt < 0 || fehlt < 3 ? s.run.score : gezeigt + fehlt * (1 - Math.exp(-dt * 7));
      setText(score, formatScore(Math.round(gezeigt)));
      setClass(score, 'is-running', fehlt >= 3);
      const free = mode === 'free';
      setText(clock, free ? '' : formatClock(s.run.clockS));
      setClass(clock, 'is-red', !free && s.run.clockS < TUNING.CLOCK_RED_S);
      for (const l of LETTERS) setClass(letterEls[l], 'is-got', s.run.letters[l]);
      const rest = s.onFoot?.combo ?? null;
      setClass(comboFrist, 'is-on', rest !== null);
      if (rest === null) uhrNr = -1;
      else {
        const ganz = TUNING.F_WALK_COMBO_S, restS = rest * ganz, nr = uhrSchlag(restS, ganz);
        setClass(comboFrist, 'is-red', restS <= UHR_ENG_S);
        setStyle(comboFrist, '--rest', `${(rest * 360).toFixed(1)}deg`);
        if (nr !== uhrNr) {
          uhrNr = nr;
          setText(comboRest, String(Math.ceil(restS)));
          setStyle(comboFrist, '--zeiger', `${(rest * 360).toFixed(1)}deg`);
          retrigger(comboFrist, nr % 2 ? 'is-tack' : 'is-tick');
          setClass(comboFrist, nr % 2 ? 'is-tick' : 'is-tack', false);
        }
      }
      const c = s.combo;
      if (c && c.names.length > 0) {
        comboLeft = 0;
        setClass(combo, 'is-on', true);
        setClass(combo, 'is-lost', false);
        setClass(combo, 'is-banked', false);
        setText(comboBase, formatScore(c.base));
        setText(comboMult, String(Math.round(c.multiplier)));
        // Außerhalb des Scheinwerfers zählt nichts: nur die Namen, keine „0 × 0“.
        setClass(combo, 'is-leer', c.multiplier === 0);
        setText(comboNames, tickerText(c.names.map((n) => t(n))));
        const n = stufeVon(c.multiplier);
        if (n > stufe && !RUMMEL.ruhig) {
          setText(ruf, t(RUFE[n] ?? ''));
          ruf.dataset.stufe = String(n);
          rufLeft = 1.1;
          retrigger(ruf, 'is-pop');
        }
        stufe = n;
        combo.dataset.stufe = String(n);
      } else {
        // Nach dem Landen oder Sturz bleibt das Ergebnis kurz stehen.
        stufe = 0;
        comboLeft = Math.max(0, comboLeft - dt);
        setClass(combo, 'is-on', comboLeft > 0);
      }
      setStyle(specialFill, 'width', `${(Math.max(0, Math.min(1, s.special.meter)) * 100).toFixed(1)}%`);
      setClass(special, 'is-full', s.special.glowing);
      specials(s);
      balance(s);
      const next = free ? undefined : goals.find((g) => !doneBefore.includes(g.id) && !s.run.goalsCompleted.includes(g.id));
      setText(goalText, next ? t(next.name) : '');
    },
    onEvent(e: SimEvent) {
      if (e.type === 'comboBanked') {
        setText(comboBase, formatScore(e.final));
        setText(comboMult, '');
        setText(neu, '');
        combo.dataset.stufe = String(e.final >= 100000 ? 4 : e.final >= 40000 ? 3 : e.final >= 15000 ? 2 : e.final >= 5000 ? 1 : 0);
        if (e.final >= 5000) retrigger(combo, 'is-treffer');
        setClass(combo, 'is-banked', true);
        comboLeft = 1.4;
        if (e.quality === 'sick') showLand('Stark', 'is-stark', 1.1);
        else if (e.quality === 'insane') showLand('Wahnsinn', 'is-wahnsinn', 1.5);
      } else if (e.type === 'comboLost') {
        // Die ganze Kombo mit Multiplikator, denn genau so viel ist weg.
        setText(comboBase, formatScore(e.final));
        setText(comboMult, '');
        setClass(combo, 'is-lost', true);
        setText(neu, t('Verloren'));
        comboLeft = 1.8;
      } else if (e.type === 'land' && e.quality === 'ok') showLand('Wacklig', 'is-wacklig', 0.7);
      else if (e.type === 'gap') {
        setText(gapName, t(e.name));
        setText(gapPoints, `+${formatScore(e.base)}`);
        gapLeft = TUNING.GAP_SPLASH_S;
        retrigger(gap, 'is-pop');
      } else if (e.type === 'beute') {
        ketteSumme = e.kette === 1 ? e.punkte : ketteSumme + e.punkte;
        if (e.kette >= 2) {
          kette.replaceChildren(el('span', 'kette__zahl', String(e.kette)), el('span', 'kette__punkte', `+${formatScore(ketteSumme)}`));
          setStyle(kette, '--hitze', String(Math.min(1, e.kette / 20)));
          ketteLeft = 1.3;
          retrigger(kette, 'is-pop');
        }
      } else if (e.type === 'kiste') {
        zeigeTitel(`${t(e.name)}!`, 'kiste', 1.5);
      } else if (e.type === 'wahnStart') {
        zeigeTitel(`${t(GROSSEREIGNISSE[karte]?.[e.nr] ?? 'Wahnsinn')}!`, 'wahn', 2.6);
        const tipp = EREIGNIS_TIPP[karte]?.[e.nr];
        if (tipp) danach(t(tipp, { n: formatScore(e.soll ?? 0) }), 'tipp', 3.4);
      } else if (e.type === 'aufgabe') {
        titelWarte = null;
        if (e.stand === 'halb') zeigeTitel(t('Die Hälfte ist geschafft!'), 'tipp', 1.5);
        else {
          titelLeft = 0;
          zeigeTitel(t(e.stand === 'weg' ? 'Diesmal hat es nicht gereicht.' : e.neu ? 'Trophäe geholt!' : 'Aufgabe geschafft!'), e.stand === 'sieg' ? 'wahn' : 'tipp', 2.4);
          danach(e.stand === 'sieg' ? t('{n} Punkte extra, und jetzt zählt alles dreifach!', { n: formatScore(e.punkte) }) : t('Beim nächsten Mal wird die Aufgabe leichter.'), 'tipp', 2.6);
        }
      } else if (e.type === 'koenig') {
        titelWarte = null;
        if (e.stand === 'halb') zeigeTitel(t('Die Krone wackelt!'), 'tipp', 1.8);
        else {
          titelLeft = 0;
          zeigeTitel(t(e.stand === 'sieg' ? 'Die Krone gehört dir!' : 'Der König behält die Krone.'), e.stand === 'sieg' ? 'wahn' : 'tipp', 2.8);
          danach(e.stand === 'sieg' ? `+${formatScore(e.punkte)}` : t('Hol sie dir beim nächsten Mal!'), 'tipp', 2.2);
        }
      } else if (e.type === 'station') {
        retrigger(runde, 'is-pop');
      } else if (e.type === 'runde') {
        titelLeft = 0;
        titelWarte = null;
        zeigeTitel(e.amStueck ? t('Runde am Stück!') : e.nr === 1 ? t('Die Runde ist rund!') : t('Runde {nr}!', { nr: e.nr }), 'runde', 1.7);
      } else if (e.type === 'runStart') {
        karte = e.levelId;
        titelLeft = 0;
        titelWarte = null;
        setText(intro, einleitung());
        introLeft = turnier || weltOf(karte) ? 5.5 : 0;
      }
      else if (e.type === 'letter') fliege(e.letter);
      else if (e.type === 'skateComplete') {
        for (const n of root.querySelectorAll('.brief')) n.remove();
        setText(skateBonus, `+${formatScore(e.bonus)}`);
        skateLeft = 2.9;
        retrigger(skateBox, 'is-pop');
      } else if (e.type === 'elementAdded') {
        retrigger(comboMult, 'is-pop');
        setText(neu, t(e.element.name));
        neuWert = e.element.value;
        retrigger(neu, 'is-pop');
      }
      else if (e.type === 'goalCompleted') toast(t('Geschafft: {name}', { name: t(e.name) }), 4);
      else if (e.type === 'wurf') { if (e.teil === 'fang') toast(t('Neues Brett: {name}', { name: t(wildesBrett(e.nr)?.name ?? '') }), 1.8); }
      else if (e.type === 'specialReady') retrigger(special, 'is-pop');
      else if (e.type === 'specialUsed') {
        splash.replaceChildren(t(trickName(e.specialId)), ...(neuWert > 0 ? [el('span', 'spezial__punkte', `+${formatScore(neuWert)}`)] : []));
        splashLeft = 1.6;
        retrigger(splash, 'is-pop');
      }
    },
    setVisible: (on) => setClass(root, 'is-hidden', !on),
    setGlyphs: (set: GlyphSet) => {
      glyphs = set;
    },
    beschrifte() {
      setText(specialText, t('Special'));
      setText(rauschName, t('Doppelte Punkte'));
      setText(intro, einleitung());
      if (funkZeile) setText(funkText, untertitel(funkZeile));
      listed = '';
      auNr = -1;
    },
    toast,
    auftrag(s, m) {
      liefer.update(s,m?.x,m?.y);
      setClass(root, 'is-auftrag', s !== null);
      setClass(root,'is-unten',!!s?.platz||!!s?.unten||!!s?.turm);
      setClass(root,'is-turm',!!s?.platz||!!s?.turm);
      // Im Turnier zählen eigene Punkte. Zwei verschiedene Zahlen zugleich verwirren nur.
      setClass(root, 'is-heft', s?.oper?.l.rolle === 'probe' || s?.oper?.l.rolle === 'finale' || s?.oper?.l.rolle === 'takt');
      setClass(root, 'is-tribuene', s?.auftrag.id === 'K4_M05' && !m);
      if(!s?.fertig)setClass(root,'is-haken',false);
      if (!s) { auNr = -1; setClass(funk, 'is-on', false); funkLeft = 0; return; }
      const satz = `${s.nr}|${glyphs}|${s.spiel?.l.runde ?? 0}`;
      const sig = signalVon(s), wort = sig ? sig.wort + sig.tasten.join() + glyphs : '';
      if (wort !== siWort) {
        siWort = wort;
        siBox.replaceChildren(...(sig ? [...sig.tasten.map((b) => glyphBadge(glyphs, b)), el('span', '', t(sig.wort))] : []));
        if (sig) retrigger(siBox, 'is-neu');
      }
      setClass(siBox, 'is-on', sig !== null);
      if (!s.fertig && (s.nr !== auNr || satz !== auSatz)) {
        const neu = s.nr !== auNr;
        auNr = s.nr; auSatz = satz;
        const n = kapitelVon(s.auftrag.id);
        setText(auZahl, t('Kapitel {n}: {ziel}', { n, ziel: t(KAPITEL[n - 1]!.ziel) }));
        setText(auText, t(s.spiel?.l.runde?'Hol beide Mützen und komm als Erster ins Ziel.':s.auftrag.text));
        fahne.hidden=s.auftrag.ist.art!=='fahne';
        fahneBis=s.zeit+TUNING.STORY_FOTO_S;
        if(!fahne.hidden)foto.src=import.meta.env.BASE_URL+'story/schwamm.webp';
        const {tipp,tasten}=hinweis(s);
        auTipp.replaceChildren(...tasten.map((b) => glyphBadge(glyphs, b)), el('span', '', t(tipp)));
        setClass(auBox, 'is-fertig', false);
        if (neu) {
          if (funkZeile && funkZeile.id !== s.auftrag.funk) { funkLeft = 0; setClass(funk, 'is-on', false); }
          retrigger(auBox, 'is-neu');
        }
      }
      if(!fahne.hidden&&(s.zeit>fahneBis||s.halt>1)&&!s.fertig)fahne.hidden=true;
      // Der Satz bleibt stehen. Kurz vor dem Absprung leuchtet er auf.
      const strich=s.weg.teile[s.halt]?.strich;
      setClass(auTipp,'is-jetzt',!!m&&!s.fertig&&strich!==undefined&&m.m<strich+7);
      setStyle(auFuell, 'transform', `scaleX(${s.anteil.toFixed(3)})`);
      setClass(auBox, 'is-halten', s.anteil > 0);
      // Wer eine Frist hat, sieht sie von Anfang an (STORY_UHR_S). Punkterunden zeigen die Uhr immer.
      const eng = s.uhr !== null && (s.uhr <= TUNING.STORY_UHR_S || !!s.turm?.punkte || s.auftrag.id === 'K8_M01' || s.oper?.l.rolle === 'probe' || s.oper?.l.rolle === 'finale');
      setText(auUhr, eng ? formatClock(s.uhr!) : '');
      setClass(auUhr, 'is-red', s.uhr !== null && s.uhr < Math.min(TUNING.CLOCK_RED_S,(s.weg.limit??0)*0.3));
      // Das Zeichen steht die ganze Mission über da: im Bild über dem Ziel, sonst am Rand in seiner Richtung.
      setClass(auMarke, 'is-on', !!m && !(s.unten?.l.art==='blitz'&&s.unten.l.blitz.gut) && !s.fertig && s.halt<s.weg.teile.length);
      if (!m) return;
      const RAND = 0.86, k = Math.max(Math.abs(m.x), Math.abs(m.y)) / RAND, raus = m.hinten || k > 1, x = raus ? m.x / Math.max(k, 1e-3) : m.x, y = raus ? m.y / Math.max(k, 1e-3) : m.y;
      setClass(auMarke, 'is-drin', !raus);
      setStyle(auMarke, 'left', `${((x + 1) * 50).toFixed(2)}%`);
      // In der Mitte oben steht der Auftrag: Dort bleibt das Zeichen darunter.
      // Der Abzug vom letzten Sprung belegt für eine Sekunde den rechten unteren Bildrand.
      const abzug = s.platz?.art === 'foto' && x > 0.26 && s.platz.l.zeit - s.platz.l.treffer < 1.16;
      const oben = Math.abs(x) < 0.6 ? AUFTRAG_FREI : 0, hoehe = (1 - y) * 50 - (raus ? 0 : MARKE_UEBER);
      setStyle(auMarke, 'top', `${s.platz||s.turm||s.unten?Math.max(s.unten?.l.art==='brett'?38:28,Math.min(abzug?36:s.skip?71:s.turm?80:91,hoehe)):Math.max(hoehe, oben).toFixed(2)}%`);
      setStyle(auPfeil, 'transform', `rotate(${raus ? (Math.atan2(m.x, m.y) * (180 / Math.PI)).toFixed(0) : '180'}deg)`);
      setText(auWeit, `${Math.round(m.m)} m`);
    },
    auftragFertig(danach) {
      setClass(auBox, 'is-fertig', true);
      setClass(root,'is-haken',AUFTRAEGE[auNr]?.ist.art==='fahne');
      setText(auZahl, t(auNr===AUFTRAEGE.findIndex(a=>a.id==='K6_M07')?'Cass war schneller. Das gehört zur Geschichte.':'Geschafft!'));
      const entschuldigung:Record<string,string>={
        K7_M02:'„Es tut mir leid, Val.“',
        K7_M03:'„Rudi, ich hätte auf dich hören sollen.“',
        K7_M04:'„Kaiser, ich mache das wieder gut.“',
        K7_M05:'„Breaker, die nächste Schicht geht auf mich.“',
      };
      const satz=entschuldigung[AUFTRAEGE[auNr]?.id];
      setText(auText, satz?t(satz):danach===null ? '' : danach ? t('Nächstes Ziel: {name}', { name: t(danach) }) : t('Endlich eine Runde im Freibad.'));
      retrigger(auBox, 'is-pop');
    },

    setTurnier(info) {
      turnier = info;
      // Ein Wechsel aus dem Halbfinale darf keine Punkte oder Rufe in die Fahnenfahrt tragen.
      for (const node of root.querySelectorAll('.zutat-plus, .zutat-flug, .toast')) node.remove();
      for (const n of [auMarke, siBox, paBox, combo, gap]) setClass(n, 'is-on', false);
      setClass(root, 'is-panne', false);
      titelWarte=null;
      titelLeft=landLeft=gapLeft=comboLeft=rufLeft=0;
      setClass(titel,'is-on',false);
      duErSeite.querySelector('.duell__bild')?.remove();
      ansage.hidden=false;
      setText(ansage,info?.ziel?t(info.ziel)+' '+t('Spring mit der Leertaste und drück in der Luft ← und C.'):'');
      if(info?.gegner){
        const f=fahrer(info.gegner);
        if(f.bild){portrait.src=import.meta.env.BASE_URL+'turnier/'+f.bild+'.webp';duErSeite.append(portrait);}else{const badge=el('span','duell__bild duell__nummer',f.name.split(' ').pop()); duErSeite.append(badge);}
      }
      setClass(root, 'is-turnier', info !== null);
      for (const n of [schild, funk, zaehler]) setClass(n, 'is-on', false);
      funkLeft = zaehlerLeft = 0;
    },
    duell(d, ort) {
      const { runde: r, gegner: g, durchgang, siege } = d.plan;
      regelText = r.gegner==='breaker'?'Faust heißt Wechsel. Der Mittelweg bleibt frei.':r.lichtfahrt?'Fahr neben Val ins Licht.':REGEL_TEXT[r.regel];
      setText(duRunde, r.art === 'quali' && r.laeufe>1 ? t('Vorlauf, Lauf {a} von {b}', { a: durchgang + 1, b: r.laeufe }) : r.siege > 1 ? t('{runde}, Runde {n}', { runde: t(RUNDEN_NAMEN[r.id]), n: durchgang + 1 }) : t(RUNDEN_NAMEN[r.id]));
      setClass(duZeile, 'is-allein', g === null);
      setText(duIch, formatScore(Math.round(gezeigt)));
      if (g) {
        const f = fahrer(g.id);
        setText(duErName, f.name);
        setText(schild, f.name);
        setText(duEr, formatScore(d.gegnerPunkte));
        setStyle(duBox, '--er', CREWS[f.crew].farbe);
        setStyle(schild, '--er', CREWS[f.crew].farbe);
        setClass(duIchSeite, 'is-vorn', gezeigt >= d.gegnerPunkte);
        setClass(duErSeite, 'is-vorn', gezeigt < d.gegnerPunkte);
        setText(duIchSieg, r.siege > 1 ? '●'.repeat(siege[0]) : '');
        setText(duErSieg, r.siege > 1 ? '●'.repeat(siege[1]) : '');
      } else if (typeof turnier?.schnitt === 'number') setText(duEr, t('Für Platz {n} über {p} Punkte', { n: r.weiter, p: formatScore(turnier.schnitt) }));
      setClass(duMoment, 'is-on', d.moment !== null);
      if (d.moment !== null) setStyle(duMomentRest, 'transform', `scaleX(${d.moment.toFixed(3)})`);
      pegel.hidden=d.wasser===null||d.plan.karte!=='northside';
      if(!pegel.hidden && d.wasser!==null) setStyle(wasserstand,'transform','scaleX('+((d.wasser+3.2)/2.6).toFixed(3)+')');
      setText(duHinweis, d.wasser!==null && d.plan.karte==='northside' ? t(d.wasser>=-1.2?'Der Rand ist trocken. Meide beide Becken!':'Das Wasser steigt. Bleib am Rand!') : d.zaehlt ? '' : t(r.regel === 'licht' ? 'Hier zählt nichts. Fahr zurück ins Licht!' : 'Hier zählt nichts. Fahr zurück auf die Strecke!'));
      const p = ort && project ? project(ort) : null;
      setClass(schild, 'is-on', p !== null && p.visible && (ansage.hidden || !ansage.textContent) && p.y>root.clientHeight*0.32);
      if (p?.visible) { setStyle(schild, 'left', `${p.x.toFixed(1)}px`); setStyle(schild, 'top', `${p.y.toFixed(1)}px`); }
    },
    onDuell(m) {
      if (m.art === 'moment') {
        titelLeft = 0;
        zeigeTitel(t('Dein Moment!'), 'wahn', 1.8);
        danach(t('Alle sehen dir zu. Zehn Sekunden lang zählt alles doppelt.'), 'tipp', 2.6);
      } else if (m.art === 'geklaut') zeigeTitel(t('Publikum geklaut!'), 'kiste', 1.6);
      else if (m.art === 'gegnerBank') retrigger(duErSeite, 'is-pop');
    },
    panne(grund, warten = false) {
      setClass(root, 'is-panne', grund !== null);
      if (grund === null) return;
      for (const node of root.querySelectorAll('.zutat-plus, .zutat-flug, .toast')) node.remove();
      setText(paGrund, t(grund));
      paWeiter.replaceChildren(...(warten ? [el('span', 'panne__taste', t('Weiter mit jeder Taste'))] : []));
      if (!warten) retrigger(paBox, 'is-neu');
    },
    vorschau(b) {
      setClass(root, 'is-vorschau', b !== null);
      if (!b) { voSatz = ''; return; }
      voWaage.hidden = b.neigung === undefined;
      if (b.neigung !== undefined) {
        voZeiger.style.left = Math.max(0, Math.min(100, 50 + b.neigung * 50)) + '%';
        setClass(voWaage, 'zu-weit', Math.abs(b.neigung) > 0.4);
      }
      setText(voZahl, t('So geht es'));
      setText(voTitel, t(b.titel));
      const satz = `${b.nr}|${b.tipp}|${glyphs}`;
      if (satz !== voSatz) {
        voSatz = satz;
        voTasten = b.tasten.map((k) => [k, glyphBadge(glyphs, k)] as const);
        voTipp.replaceChildren(...(b.nr && b.von > 1 ? [el('b', '', String(b.nr))] : []), ...voTasten.map(([, k]) => k), el('span', '', t(b.tipp)));
        setClass(voTipp, 'is-on', b.tipp !== '');
        if (b.tipp) retrigger(voTipp, 'is-neu');
        voWeiter.replaceChildren(el('span', '', t('Überspringen')), glyphBadge(glyphs, 'ollie'));
      }
      for (const [k, node] of voTasten) setClass(node, 'is-gedrueckt', b.gedrueckt.includes(k));
    },
    vorlauf(n) {
      ansage.hidden=n<=0;
      setText(zaehler, n > 0 ? String(n) : t('Los!'));
      zaehlerLeft = n > 0 ? 1.2 : 0.7;
      retrigger(zaehler, 'is-pop');
    },
    funk(z) {
      funkZeile = z;
      setText(funkWer, z.sprecher);
      setText(funkText, untertitel(z));
      funkLeft = 1.8 + z.text.length * 0.065;
    },
    setGoals(next, before) {
      goals = [...next].sort((a, b) => a.index - b.index);
      doneBefore = before;
    },
    setProjector(fn) {
      project = fn;
    },
  };
}
