/**
 * src/main.ts (integration): the tiny entry chunk. It paints the start gate (REQ-INP-09), and inside
 * the user gesture creates and resumes the AudioContext (REQ-AUD-03), then dynamic-imports the game
 * (src/app/boot.ts), which pulls in the vendor chunk (three, postprocessing, n8ao, three-mesh-bvh).
 * Nothing heavy is imported statically here, so the first paint stays small (REQ-DEP-03).
 *
 * "?autostart" skips the gate (screenshots, harness runs); audio then waits for a real gesture.
 */

import './styles/base.css';
import { onSprache, setSprache, sprache, STANDARD_SPRACHE, t, type Sprache } from './core/sprache';
import { gemerkteSprache } from './save/sprache';
import { mountStartGate } from './ui/startGate';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing from index.html`);
  return el as T;
}

const canvas = requireElement<HTMLCanvasElement>('game');
const uiRoot = requireElement<HTMLDivElement>('ui-root');

function createAudioContext(): AudioContext | null {
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
}

function showStatus(text: string, error = false): HTMLElement {
  const el = document.createElement('div');
  el.className = error ? 'boot-status boot-status--error' : 'boot-status';
  el.textContent = text;
  uiRoot.append(el);
  return el;
}

/** Takt des Bildschirms, solange nur das Startbild zu sehen ist: Später bremst vielleicht schon das Spiel selbst. */
function messeTakt(): () => number {
  const d: number[] = [];
  let zuletzt = 0, an = true;
  const bild = (t: number): void => {
    if (zuletzt > 0) d.push(t - zuletzt);
    zuletzt = t;
    if (an && d.length < 90) requestAnimationFrame(bild);
  };
  requestAnimationFrame(bild);
  return () => {
    an = false;
    const m = [...d].sort((a, b) => a - b)[d.length >> 1];
    return d.length > 12 && m !== undefined && m > 2 ? 1000 / m : 60;
  };
}

async function start(audioContext: AudioContext | null, gewaehlt?: Sprache, hz = 60): Promise<void> {
  const status = showStatus(t('Lädt'));
  try {
    const { boot } = await import('./app/boot');
    await boot({ canvas, uiRoot, audioContext, hz, ...(gewaehlt ? { sprache: gewaehlt } : {}) });
    status.remove();
  } catch (err) {
    status.remove();
    showStatus(t('Das Spiel konnte nicht starten. Lade die Seite neu.'), true);
    console.error('Skate Flow failed to boot', err);
  }
}

/**
 * The game plays with a keyboard or a controller only, so a phone or tablet (no mouse or trackpad)
 * is told so on first paint instead of reaching a run it cannot move in.
 */
function warnIfTouchOnly(): void {
  if (window.matchMedia('(any-pointer: fine)').matches) return;
  const note = document.createElement('div');
  note.className = 'phone-warning';
  note.setAttribute('role', 'alert');
  const text = document.createElement('p');
  const lead = document.createElement('strong');
  const beschrifte = (): void => {
    lead.textContent = t('Skate Flow braucht einen Computer.');
    text.replaceChildren(lead, ` ${t('Gespielt wird mit Tastatur oder Controller. Auf Handy und Tablet läuft es nicht.')}`);
  };
  beschrifte();
  onSprache(beschrifte);
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';
  ok.addEventListener('click', () => note.remove());
  // A tap on the notice must not also count as the start gate's "press any button".
  note.addEventListener('pointerdown', (e) => e.stopPropagation());
  note.append(text, ok);
  document.body.append(note);
}

const gemerkt = gemerkteSprache();
setSprache(gemerkt ?? STANDARD_SPRACHE);
warnIfTouchOnly();

if (new URLSearchParams(window.location.search).has('autostart')) {
  void start(null);
} else {
  const takt = messeTakt();
  mountStartGate(uiRoot, {
    title: 'Skate Flow',
    tagline: 'Eine Kombo, die ganze Karte.',
    sprachwahl: gemerkt === null,
    onStart: () => {
      void start(createAudioContext(), gemerkt === null ? sprache() : undefined, takt());
    },
  });
}
