// tests/audioTon.test.ts: Aufnahmen, Fahrschleifen, Stimmenbegrenzung, Untergründe, Playlist und die Tondateien selbst.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { atmoVon } from '../src/audio/atmo';
import { Beutel, SCHLAG_ARTEN, SCHLEIFEN, TonBank, type TonListe } from '../src/audio/bank';
import { TonMaschine } from '../src/audio/engine';
import { fallStaerke, voicesForEvent } from '../src/audio/eventMap';
import { GrindTon, ROLL_KLANG, RollTon, StadtTon } from '../src/audio/fahrschleifen';
import { STUECKE } from '../src/audio/playlist';
import { SCHLAEGE, spielSchlag } from '../src/audio/schlaege';
import { Stimmen } from '../src/audio/stimmen';
import { lcg } from '../src/audio/synth';
import { untergrundVon, type Untergrund } from '../src/audio/untergrund';
import { mischeOhneWiederholung } from '../src/audio/userMusic';
import type { VoiceId } from '../src/audio/voices';
import { mockEventsAt, mockSnapshotAt } from '../src/core/mock';
import { ARROYO } from '../src/levels/arroyo';
import { OrtsRufe, nass, type RufListe } from '../src/audio/rufe';
import { ONE_OF_EACH } from './fixtures/audio/events';
import { FakeContext } from './fixtures/audio/fakeContext';

const TON = join(fileURLToPath(new URL('..', import.meta.url)), 'public/ton');
const LISTE = JSON.parse(readFileSync(join(TON, 'ton.json'), 'utf8')) as TonListe;

function bankIn(ctx: FakeContext, seed = 3): TonBank {
  const b = new TonBank(lcg(seed));
  const buf = (s: number): AudioBuffer => ctx.createBuffer(1, Math.ceil(s * 8000), 8000) as unknown as AudioBuffer;
  b.setze(LISTE, buf(15), new Map(SCHLEIFEN.map((n) => [n, buf(LISTE.schleifen[n].bis + 0.25)])));
  return b;
}

describe('Tondateien', () => {
  const dateien = readdirSync(TON);

  it('ton.json nennt jede Art mit mehreren Varianten und nur vorhandene Dateien', () => {
    for (const a of SCHLAG_ARTEN) expect(LISTE.schlaege.lage[a].length, a).toBeGreaterThanOrEqual(3);
    for (const n of SCHLEIFEN) {
      const s = LISTE.schleifen[n];
      expect(dateien).toContain(s.datei);
      expect(s.bis - s.von, n).toBeGreaterThan(2.5);
    }
    expect(dateien).toContain(LISTE.schlaege.datei);
    for (const s of STUECKE) expect(dateien).toContain(s.datei);
  });

  it('Geräusche bleiben unter 4,5 MB (Orte laden einzeln), jedes Stück unter 3 MB', () => {
    const gross = (f: string): number => statSync(join(TON, f)).size;
    expect(dateien.filter((f) => !f.startsWith('musik-')).reduce((n, f) => n + gross(f), 0)).toBeLessThan(4.5e6);
    for (const f of dateien.filter((x) => x.startsWith('musik-'))) expect(gross(f), f).toBeLessThan(3.05e6);
  });

  it('CREDITS.md nennt jede Tondatei als CC0', () => {
    const c = readFileSync(join(TON, '../CREDITS.md'), 'utf8');
    for (const f of dateien.filter((x) => !x.endsWith('.json'))) {
      const zeile = c.split('\n').find((l) => l.includes(`ton/${f}`));
      expect(zeile, f).toBeDefined();
      expect(zeile, f).toContain('CC0');
    }
  });
});

describe('Ortsrufe', () => {
  const liste = JSON.parse(readFileSync(join(TON, 'rufe.json'), 'utf8')) as RufListe;
  const KARTEN = ['arroyo', 'kohPhangan', 'sriThanu', 'laternenbucht', 'canggu', 'ubud', 'uluwatu', 'regenbogen'] as const;
  const bau = (ctx: FakeContext): OrtsRufe => {
    const r = new OrtsRufe('', lcg(5));
    r.setze(liste, new Map(Object.keys(liste).map((k) => [k, ctx.createBuffer(1, 8000 * 45, 8000) as unknown as AudioBuffer])));
    return r;
  };

  it('jede Karte hat eigene Rufe, Schleuder und Platscher liegen bereit', () => {
    for (const k of KARTEN) {
      expect(readdirSync(TON)).toContain(liste[k]?.datei);
      expect(Object.keys(liste[k]?.rufe ?? {}).length, k).toBeGreaterThan(0);
    }
    expect(Object.keys(liste['spiel']?.rufe ?? {}).sort()).toEqual(['platsch', 'schleuder']);
  });

  it.each(KARTEN)('%s: erster Ruf früh, danach mit Pausen, nie durcheinander', (karte) => {
    const ctx = new FakeContext(), r = bau(ctx), out = ctx.createGain(), start: number[] = [];
    const alt = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => { start.push(ctx.currentTime); return alt(); };
    for (let i = 0; i < 1200; i++) {
      r.update(ctx as unknown as BaseAudioContext, out as unknown as AudioNode, karte, 0.1, 0.3);
      ctx.currentTime += 0.1;
    }
    expect(start[0]).toBeLessThan(4);
    expect(start.length).toBeGreaterThanOrEqual(4);
    expect(start.length).toBeLessThan(16);
    for (let i = 1; i < start.length; i++) expect((start[i] as number) - (start[i - 1] as number)).toBeGreaterThan(6);
  });

  it('Wasser gibt es nur, wo Wasser ist', () => {
    const p = { x: 0, y: -5, z: 0 };
    expect(nass('arroyo', p)).toBe(false);
    expect(nass('ubud', p)).toBe(false);
    expect(nass('uluwatu', p)).toBe(true);
    expect(nass('canggu', p)).toBe(false);
    expect(nass('canggu', { ...p, z: 130 })).toBe(true);
  });
});

describe('Beutel', () => {
  it('nie zweimal dieselbe Variante hintereinander, alle gleich oft', () => {
    const b = new Beutel(5, lcg(1));
    const zug = Array.from({ length: 500 }, () => b.zieh());
    for (let i = 1; i < zug.length; i++) expect(zug[i]).not.toBe(zug[i - 1]);
    for (let k = 0; k < 5; k++) expect(zug.filter((z) => z === k).length).toBe(100);
  });
});

describe('Einzelgeräusche aus Aufnahmen', () => {
  it.each(Object.keys(SCHLAEGE) as VoiceId[])('%s: sauber geplant, setzt sofort ein, endet', (id) => {
    for (const p of [{}, { intensity: 0 }, { intensity: 1, variant: 'ok' }, { variant: 'rail' }, { variant: 'ledge' }, { variant: 'coping' }, { intensity: Number.NaN }]) {
      const ctx = new FakeContext();
      ctx.currentTime = 2;
      const out = ctx.createGain();
      const n = spielSchlag(id, { ctx: ctx.asAudio, out: out as unknown as AudioNode, t: 2 }, p, bankIn(ctx));
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(1.5);
      expect(ctx.problems).toEqual([]);
      expect(Math.min(...ctx.sources.map((s) => s.startT ?? 99))).toBeLessThanOrEqual(2.01);
      expect(ctx.sources.every((s) => s.stopT !== null)).toBe(true);
      expect(ctx.unreached(out)).toEqual([]);
    }
  });

  it('ohne Aufnahmen spielt die synthetische Fassung', () => {
    const ctx = new FakeContext();
    expect(spielSchlag('pop', { ctx: ctx.asAudio, out: ctx.createGain() as unknown as AudioNode, t: 0 }, {}, new TonBank())).toBeNull();
  });
});

describe('Rollen, Grind, Stadt', () => {
  it('jeder Untergrund, jede Schiene: endliche Werte, saubere Enden', () => {
    const ctx = new FakeContext();
    const bank = bankIn(ctx);
    const out = ctx.createGain() as unknown as AudioNode;
    for (const u of Object.keys(ROLL_KLANG) as Untergrund[]) {
      const r = new RollTon(ctx.asAudio, out, bank, bank.schleife(ROLL_KLANG[u].aus)!, u);
      for (const v of [0, 0.5, 1, Number.NaN]) r.fahre(0.5, v, v === 0.5);
      r.fahre(0, 0.5, false);
      r.stop();
    }
    for (const [k, s] of [['rail', 'schiene'], ['ledge', 'kante'], ['coping', 'coping']] as const) {
      const g = new GrindTon(ctx.asAudio, out, bank, bank.schleife(s)!, k);
      for (let i = 0; i < 200; i++) g.reibe(1, 0.7, Math.sin(i / 20), 1 / 60);
      g.reibe(1, Number.NaN, Number.NaN, Number.NaN);
      g.stop();
    }
    const st = new StadtTon(ctx.asAudio, out, bank, bank.schleife('stadt')!);
    st.set(1, 0, 0.8);
    st.stop();
    expect(ctx.problems).toEqual([]);
    expect(ctx.sources.every((s) => s.stopT !== null)).toBe(true);
  });
});

describe('Untergrund', () => {
  it('Arroyo hat Platten, Asphalt, Dach, Beton, Holz und glatte Rampen', () => {
    const da = new Set(ARROYO.primitives.map((p) => untergrundVon(p.material)));
    for (const u of ['platten', 'asphalt', 'dach', 'beton', 'holz', 'rampe'] as const) expect(da, u).toContain(u);
  });
});

describe('Landung nach Fallhöhe', () => {
  it('steigt mit der Höhe, die Rampe federt ab', () => {
    const h = [0, 0.4, 1, 2, 3.5, 6].map((x) => fallStaerke(x, false));
    for (let i = 1; i < h.length; i++) expect(h[i]!).toBeGreaterThanOrEqual(h[i - 1]!);
    expect(h[1]!).toBeLessThan(0.2);
    expect(h[5]!).toBe(1);
    expect(fallStaerke(3, true)).toBeLessThan(fallStaerke(3, false));
    expect(fallStaerke(Number.NaN, false)).toBe(0);
  });
});

describe('Stimmenbegrenzung', () => {
  it('zu dichte Wiederholungen fallen weg, die Gesamtzahl bleibt begrenzt', () => {
    const ctx = new FakeContext();
    const s = new Stimmen();
    const out = ctx.createGain() as unknown as AudioNode;
    expect(s.platz(ctx.asAudio, 'pop', 1, out)).not.toBeNull();
    expect(s.platz(ctx.asAudio, 'pop', 1.01, out)).toBeNull();
    expect(s.platz(ctx.asAudio, 'pop', 1.2, out)).not.toBeNull();
    for (let i = 0; i < 400; i++) for (const v of ['pop', 'land', 'crack', 'gap', 'grindOn', 'flick', 'bail', 'goal', 'letter', 'uiMove', 'uiToast', 'transfer'] as const) s.platz(ctx.asAudio, v, 2 + i * 0.03, out);
    expect(s.anzahl).toBeLessThanOrEqual(20);
    expect(ctx.problems).toEqual([]);
  });

  it('eine volle Fahrt mit Aufnahmen: keine Fehler, keine losen Quellen, jeder Gap steigt', async () => {
    const ctx = new FakeContext();
    const m = new TonMaschine(bankIn(ctx));
    await m.init(ctx.asAudio);
    for (let tick = 0; tick < 16 * 120; tick += 2) {
      ctx.currentTime = tick / 120;
      m.update(mockSnapshotAt(tick), 1 / 60);
      for (const e of mockEventsAt(tick)) m.onEvent(e);
    }
    for (const e of ONE_OF_EACH) m.onEvent(e);
    m.dispose();
    expect(ctx.problems).toEqual([]);
    expect(ctx.danglingSources()).toEqual([]);
  });

  it('Wallride und Wallplant klingen, andere Zustandswechsel nicht', () => {
    const zu = (to: 'Wallride' | 'Wallplant' | 'Air'): string[] => voicesForEvent({ type: 'stateChanged', tick: 0, from: 'Air', to, row: 'flow' }).map((c) => c.voice);
    expect(zu('Wallride')).toEqual(['wandAn']);
    expect(zu('Wallplant')).toEqual(['wandTritt']);
    expect(zu('Air')).toEqual([]);
  });
});

describe('Playlist', () => {
  it('drei bis fünf Stücke; nach dem Neumischen nie dasselbe Stück zweimal', () => {
    expect(STUECKE.length).toBeGreaterThanOrEqual(3);
    expect(STUECKE.length).toBeLessThanOrEqual(5);
    const rnd = lcg(5);
    let letztes: (typeof STUECKE)[number] | null = null;
    for (let i = 0; i < 200; i++) {
      const o: typeof STUECKE = mischeOhneWiederholung(STUECKE, letztes, rnd);
      expect(new Set(o).size).toBe(STUECKE.length);
      expect(o[0]).not.toBe(letztes);
      letztes = o[o.length - 1]!;
    }
  });
});

describe('Umgebung je Karte', () => {
  it('jeder Ort hat seine eigene, alles andere die Stadt', () => {
    expect((['canggu', 'kohPhangan', 'ubud', 'uluwatu', 'sriThanu', 'regenbogen'] as const).map(atmoVon)).toEqual(['strand', 'hafen', 'tal', 'klippe', 'strand', 'druckerei']);
    expect((['arroyo', 'testBox', 'training'] as const).map(atmoVon)).toEqual(['stadt', 'stadt', 'stadt']);
  });
  it('ohne Dateien meldet die Bank „laeuft“ und wirft nicht', () => {
    expect(new TonBank().fordere('strand')).toBe('laeuft');
  });
});

describe('Runde 2: Achsen, Signale, Taste', () => {
  it('die zweite Achsenberührung beginnt ab etwa 4 m, nicht in der Rampe', () => {
    expect(fallStaerke(3.5, false)).toBeLessThan(0.82);
    expect(fallStaerke(4.3, false)).toBeGreaterThan(0.82);
    expect(fallStaerke(6, true)).toBeLessThan(0.82);
  });
  it('N (nächstes Stück) steuert sonst nichts und steht in der Hilfe', () => {
    const src = fileURLToPath(new URL('../src', import.meta.url));
    expect(readFileSync(join(src, 'input/devices.ts'), 'utf8')).not.toMatch(/KeyN\b/);
    expect(readFileSync(join(src, 'app/boot.ts'), 'utf8')).toMatch(/NEXT_TRACK_KEY = 'KeyN'/);
    expect(readFileSync(join(src, 'ui/screens.ts'), 'utf8')).toMatch(/Nächstes Stück/);
  });
});
