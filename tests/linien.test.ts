// tests/linien.test.ts: Die Fahrlinien der Turniere liegen gepackt auf dem Server. Zweimal ausgepackt startet kein Turnier mehr.
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { ladeLinien } from '../src/turnier/linien';

const ORDNER = 'public/turnier/linien/';
afterEach(() => vi.unstubAllGlobals());

it('lädt die Fahrlinien jeder Karte so, wie sie auf dem Server liegen', async () => {
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(new Response(readFileSync(ORDNER + url.split('/').at(-1)!.split('?')[0]))));
  const karten = readdirSync(ORDNER).map((d) => d.replace('.bin', ''));
  expect(karten.length).toBeGreaterThan(10);
  for (const k of karten) {
    const l = await ladeLinien(k);
    expect(l.karte).toBe(k);
    expect(l.linien.length).toBeGreaterThan(0);
  }
});
