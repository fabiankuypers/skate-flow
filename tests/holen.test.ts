// @vitest-environment happy-dom
// tests/holen.test.ts: Reihenfolge beim Laden (src/render/holen.ts). Eine Karte wartet nur auf ihre eigenen Dateien, und die kommen vor allem anderen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Holen = typeof import('../src/render/holen');
let h: Holen, anfragen: { url: string; los: (status?: number) => void; weg: boolean }[];
const takt = (): Promise<void> => new Promise((r) => setTimeout(r, 5));
const offen = (): string[] => anfragen.filter((a) => !a.weg).map((a) => a.url);

beforeEach(async () => {
  vi.resetModules();
  anfragen = [];
  vi.stubGlobal('fetch', (url: string, o: { signal: AbortSignal }) => new Promise((ja, nein) => {
    const a = { url, weg: false, los: (status = 200) => { a.weg = true; ja(new Response('x', { status })); } };
    o.signal.addEventListener('abort', () => { a.weg = true; nein(new Error('abgebrochen')); });
    anfragen.push(a);
  }));
  document.body.innerHTML = '<script type="application/json" id="fassungen">{"tex":{"a_c.jpg":"k1","klein/a_c.jpg":"k2"},"story":"s1"}</script>';
  h = await import('../src/render/holen');
});
afterEach(() => vi.unstubAllGlobals());

describe('holen', () => {
  it('hängt die Kennung je Datei an, sonst die des Ordners', () => {
    expect(h.adresse('./tex/a_c.jpg')).toBe('./tex/a_c.jpg?v=k1');
    expect(h.adresse('./tex/klein/a_c.jpg')).toBe('./tex/klein/a_c.jpg?v=k2');
    expect(h.adresse('./story/x/y.mp3')).toBe('./story/x/y.mp3?v=s1');
    expect(h.gibtEs('./tex/fehlt.jpg')).toBe(false);
  });

  it('eine Karte wartet nicht auf die Dateien der Menükulisse, und ihre kommen zuerst', async () => {
    h.beginneWelt('menue');
    for (let i = 0; i < 30; i++) { h.gebraucht(`m${i}.jpg`); void h.holen(`m${i}.jpg`).then(() => h.abgehakt(`m${i}.jpg`)); }
    await takt();
    expect(anfragen).toHaveLength(16);
    h.beginneWelt('karte');
    h.gebraucht('k.jpg'); void h.holen('k.jpg').then(() => h.abgehakt('k.jpg'));
    // Auch gemeinsame Dateien, die das Menü schon angefordert hat, zählen für die Karte
    h.gebraucht('m29.jpg');
    let da = false;
    void h.weltDa('karte').then(() => { da = true; });
    anfragen[0]!.los(); anfragen[1]!.los();
    await takt();
    expect(offen().slice(-2).sort()).toEqual(['k.jpg', 'm29.jpg']);
    expect(da).toBe(false);
    for (const a of anfragen.filter((x) => !x.weg && ['k.jpg', 'm29.jpg'].includes(x.url))) a.los();
    await takt();
    expect(da).toBe(true);
    expect(offen().length).toBeGreaterThan(0);
  });

  it('spaeter(): bricht ab, gibt die Wartenden frei und lädt danach trotzdem', async () => {
    h.beginneWelt('karte');
    h.gebraucht('gross.jpg');
    let fertig = false, da = false;
    void h.holen('gross.jpg').then(() => { fertig = true; });
    void h.weltDa('karte').then(() => { da = true; });
    await takt();
    h.spaeter('gross.jpg'); h.gebraucht('klein.jpg'); h.abgehakt('klein.jpg');
    await takt();
    expect(da).toBe(true);
    expect(offen()).toEqual(['gross.jpg']);
    anfragen.find((a) => !a.weg)!.los();
    await takt();
    expect(fertig).toBe(true);
  });

  it('vorgeladene Dateien werden nicht zweimal geholt, und eine andere Karte räumt die Schlange', async () => {
    h.vorladen('eins', Array.from({ length: 20 }, (_, i) => `e${i}.jpg`));
    await takt();
    expect(anfragen).toHaveLength(16);
    h.vorladen('zwei', ['z.jpg']);
    for (const a of [...anfragen]) a.los();
    await takt();
    expect(anfragen.map((a) => a.url).filter((u) => /e1[6-9]/.test(u))).toEqual([]);
    const r = h.holen('z.jpg');
    anfragen.find((a) => a.url === 'z.jpg')!.los();
    expect(await (await r).text()).toBe('x');
    expect(anfragen.filter((a) => a.url === 'z.jpg')).toHaveLength(1);
  });

  it('packt gepackte .bin-Dateien aus und lässt rohe in Ruhe', async () => {
    const roh = new Uint8Array([1, 2, 3, 4]), zu = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    for (const b of [roh, zu]) {
      vi.stubGlobal('fetch', () => Promise.resolve(new Response(b)));
      expect([...new Uint8Array(await h.holePuffer('a.bin'))]).toEqual([1, 2, 3, 4]);
    }
  });
});
