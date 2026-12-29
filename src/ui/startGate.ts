/**
 * src/ui/startGate.ts (ui track): the "Drück eine Taste" gate (REQ-INP-09, REQ-AUD-03).
 * It paints before the game chunk loads, so it must stay tiny: only the language module
 * (src/core/sprache.ts), no three.js, no other UI modules. src/main.ts mounts it and, inside the gesture callback, creates and resumes
 * the AudioContext and starts loading the game.
 * Beim allerersten Besuch steht unten eine kleine Sprachwahl (sprachwahl: true). Links und rechts (Pfeiltasten, Steuerkreuz, Stick)
 * oder ein Klick auf die Sprache wechseln sie, alles andere startet wie immer.
 * Keep the class names start-gate / start-gate__prompt: tests/integrationDom.test.ts and tools/startprobe.mjs depend on them. The gate's
 * CSS lives in src/styles/base.css (integration): ask for CSS changes under requests.
 * Copy: no em dashes (AGENTS.md).
 */

import { setSprache, SPRACH_NAMEN, SPRACHEN, sprache, t } from '../core/sprache';

export type StartSource = 'pointer' | 'keyboard' | 'gamepad';

export interface StartGateOptions {
  readonly title: string;
  /** Deutscher Text, wird hier übersetzt. */
  readonly tagline: string;
  /** Sprachwahl zeigen: nur, solange noch keine Sprache gemerkt ist. */
  readonly sprachwahl?: boolean;
  /** Called once, synchronously inside the user gesture (pointer / key) or on a gamepad press. */
  readonly onStart: (source: StartSource) => void;
}

/** Ausschlag des Sticks, ab dem er als links oder rechts gilt; Steuerkreuz links und rechts am Standard-Controller. */
const STICK_AN = 0.6;
const KREUZ_LINKS = 14, KREUZ_RECHTS = 15;

/** Mount the gate into root; returns an unmount function. */
export function mountStartGate(root: HTMLElement, options: StartGateOptions): () => void {
  const gate = document.createElement('div');
  gate.className = 'start-gate';
  gate.setAttribute('role', 'button');
  gate.setAttribute('tabindex', '0');
  const title = document.createElement('h1');
  title.textContent = options.title;
  const tagline = document.createElement('p');
  tagline.className = 'start-gate__tagline';
  const prompt = document.createElement('p');
  prompt.className = 'start-gate__prompt';
  gate.append(title, tagline, prompt);

  const wahl = document.createElement('div');
  wahl.className = 'start-gate__sprachen';
  wahl.setAttribute('role', 'radiogroup');
  wahl.setAttribute('aria-label', 'Language / Sprache');
  const knoepfe = SPRACHEN.map((s) => {
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'start-gate__sprache';
    k.lang = s;
    k.tabIndex = -1;
    k.setAttribute('role', 'radio');
    k.textContent = SPRACH_NAMEN[s];
    k.addEventListener('click', () => waehle(SPRACHEN.indexOf(s)));
    return k;
  });
  // Ein Klick auf die Sprachwahl startet nicht.
  wahl.addEventListener('pointerdown', (e) => e.stopPropagation());
  wahl.append(...knoepfe);
  if (options.sprachwahl) gate.append(wahl);

  // Weg zur Infoseite mit Steuerung und Impressum (tools/infoseite.py). Startet das Spiel nicht.
  const info = document.createElement('a');
  info.className = 'start-gate__info';
  info.tabIndex = -1;
  info.addEventListener('pointerdown', (e) => e.stopPropagation());
  gate.append(info);

  const beschrifte = (): void => {
    info.textContent = t('Infos und Impressum');
    info.href = sprache() === 'de' ? 'skate-spiel.html' : 'skate-game.html';
    tagline.textContent = t(options.tagline);
    prompt.textContent = t('Drück eine Taste');
    knoepfe.forEach((k, i) => k.setAttribute('aria-checked', String(SPRACHEN[i] === sprache())));
  };
  const waehle = (i: number): void => {
    setSprache(SPRACHEN[Math.max(0, Math.min(SPRACHEN.length - 1, i))] ?? sprache());
    beschrifte();
    gate.focus();
  };
  const weiter = (richtung: -1 | 1): void => waehle(SPRACHEN.indexOf(sprache()) + richtung);
  beschrifte();
  root.append(gate);
  gate.focus();

  let done = false;
  let raf = 0;
  let padRichtung = 0;
  const finish = (source: StartSource): void => {
    if (done) return;
    done = true;
    cleanup();
    options.onStart(source);
  };
  const onPointer = (): void => finish('pointer');
  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (options.sprachwahl && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      weiter(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    finish('keyboard');
  };
  const pollPads = (): void => {
    if (done) return;
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    let richtung = 0;
    for (const pad of pads) {
      if (!pad) continue;
      if (pad.buttons.some((b, i) => b.pressed && !(options.sprachwahl && (i === KREUZ_LINKS || i === KREUZ_RECHTS)))) {
        finish('gamepad');
        return;
      }
      const x = pad.axes[0] ?? 0;
      if (pad.buttons[KREUZ_LINKS]?.pressed || x < -STICK_AN) richtung = -1;
      else if (pad.buttons[KREUZ_RECHTS]?.pressed || x > STICK_AN) richtung = 1;
    }
    if (options.sprachwahl && richtung !== 0 && richtung !== padRichtung) weiter(richtung as -1 | 1);
    padRichtung = richtung;
    raf = requestAnimationFrame(pollPads);
  };
  const cleanup = (): void => {
    window.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf);
    gate.remove();
  };
  window.addEventListener('pointerdown', onPointer);
  window.addEventListener('keydown', onKey);
  raf = requestAnimationFrame(pollPads);
  return () => {
    done = true;
    cleanup();
  };
}
