/**
 * src/app/fpsAnzeige.ts: die FPS-Anzeige aus den Einstellungen. Zählt die wirklich gezeigten Bilder und
 * nennt dazu das längste, denn ein einzelner Ruckler verschwindet im Mittelwert.
 */
import { t, zahl } from '../core/sprache';
import { TUNING } from '../core/tuning';

export interface FpsAnzeige {
  readonly el: HTMLElement;
  /** Je Bild: ist die Anzeige an, und wie viele Millisekunden sind seit dem vorigen Bild vergangen? */
  bild(an: boolean, ms: number): void;
}

export function createFpsAnzeige(root: HTMLElement): FpsAnzeige {
  const el = root.ownerDocument.createElement('div');
  el.className = 'fps';
  el.hidden = true;
  root.append(el);
  let bilder = 0, zeit = 0, laengstes = 0;
  const vonVorn = (): void => { bilder = zeit = laengstes = 0; };
  return {
    el,
    bild(an, ms) {
      if (el.hidden === an) {
        el.hidden = !an;
        el.textContent = '';
        vonVorn();
        return;
      }
      // Eine so lange Lücke war kein Bild, sondern ein verdeckter Tab.
      if (!an || ms <= 0 || ms > TUNING.FPS_LUECKE_MS) return;
      bilder += 1;
      zeit += ms;
      laengstes = Math.max(laengstes, ms);
      if (zeit < TUNING.FPS_TAKT_MS) return;
      el.textContent = t('{n} FPS · längstes Bild {ms} ms', { n: zahl(Math.round((bilder * 1000) / zeit)), ms: zahl(Math.round(laengstes)) });
      vonVorn();
    },
  };
}
