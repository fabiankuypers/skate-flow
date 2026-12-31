// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { createFpsAnzeige } from '../src/app/fpsAnzeige';
import { setSprache } from '../src/core/sprache';

const lauf = (a: ReturnType<typeof createFpsAnzeige>, ms: readonly number[]): void => ms.forEach((x) => a.bild(true, x));

it('zählt die Bilder, nennt das längste und bleibt aus, solange sie nicht gewählt ist', () => {
  setSprache('de');
  const a = createFpsAnzeige(document.body);
  a.bild(false, 8);
  expect(a.el.hidden).toBe(true);
  a.bild(true, 8);
  expect(a.el.hidden).toBe(false);
  lauf(a, Array<number>(50).fill(10));
  expect(a.el.textContent).toBe('100 FPS · längstes Bild 10 ms');
  lauf(a, [...Array<number>(46).fill(10), 40]);
  expect(a.el.textContent).toBe('94 FPS · längstes Bild 40 ms');
  // Der verdeckte Tab zählt nicht als Bild
  lauf(a, [60000, ...Array<number>(50).fill(10)]);
  expect(a.el.textContent).toBe('100 FPS · längstes Bild 10 ms');
  a.bild(false, 8);
  expect(a.el.hidden).toBe(true);
});
