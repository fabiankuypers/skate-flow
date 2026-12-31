/** Jeder Text zu zweit steht auf Englisch und Deutsch bereit: gleiche Regeln wie tests/sprache.test.ts. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mehrWoerter, setSprache, t } from '../../src/core/sprache';
import { WOERTERBUCH } from '../../src/core/woerterbuch';
import { MEHR_WOERTER } from '../../src/mehr/woerter';

const quellen = readdirSync('src/mehr').filter((f) => /\.ts$/.test(f) && f !== 'woerter.ts').map((f) => [f, readFileSync(`src/mehr/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, '')] as const);
describe('Texte zu zweit', () => {
  it('stehen im Wörterbuch, ohne Gedankenstriche, mit gleichen Platzhaltern, nichts doppelt', () => {
    for (const [k, e] of Object.entries(MEHR_WOERTER)) {
      expect(Object.hasOwn(WOERTERBUCH, k) && WOERTERBUCH[k]!.en !== e.en, `${k} steht im großen Wörterbuch anders`).toBe(false);
      for (const s of [k, e.en, e.de ?? k]) { expect(s).not.toMatch(/[—–]/); expect((s.match(/\{\w+\}/g) ?? []).join()).toBe((k.match(/\{\w+\}/g) ?? []).join()); }
      expect(e.en).not.toMatch(/[äöüßÄÖÜ]/);
      expect(quellen.some(([, c]) => c.includes(`'${k}'`)), `${k} wird nicht gebraucht`).toBe(true);
    }
  });
  it('alles Deutsche im Quelltext ist übersetzt', () => {
    const fehlt: string[] = [];
    for (const [f, c] of quellen) for (const [, s = ''] of c.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if ((/[äöüßÄÖÜ]|\b(?:der|die|das|und|nicht|dein|deine|dich|ist|wird|mit|zum|ein|eine)\b/i.test(s) || new RegExp(`(?<![\\w.])t\\('${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`).test(c)) && /\p{L}/u.test(s) && !/^Skate Flow: |^[\w-]+[.:][\w-]+$/.test(s) && !Object.hasOwn(MEHR_WOERTER, s) && !Object.hasOwn(WOERTERBUCH, s)) fehlt.push(`${f}: ${s}`);
    expect(fehlt).toEqual([]);
  });
  it('t() findet sie erst nach dem Laden', () => {
    setSprache('en');
    mehrWoerter(MEHR_WOERTER);
    expect(t('Revanche')).toBe('Rematch');
    setSprache('de');
    expect(t('Revanche')).toBe('Revanche');
    setSprache('en');
  });
});
