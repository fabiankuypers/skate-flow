// tests/audioRummel.test.ts: Ton zum Rummel. Beute, Krempel, Kisten, Großereignisse, Publikum und der Taktgeber für das Bild.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EFFEKT_DAUER } from '../src/audio/dauer';
import { TonBank } from '../src/audio/bank';
import { TonMaschine } from '../src/audio/engine';
import { voicesForEvent } from '../src/audio/eventMap';
import { Publikum, STUFEN, jubelVon, wildVon } from '../src/audio/publikum';
import { Taktgeber, schlagVon } from '../src/audio/puls';
import { RummelBank, rummelOrt, type RummelListe } from '../src/audio/rummelBank';
import { Stimmen } from '../src/audio/stimmen';
import { lcg } from '../src/audio/synth';
import { STATION_AKKORDE, playVoice } from '../src/audio/voices';
import { EREIGNISSE, Wahnsinn } from '../src/audio/wahn';
import type { SimEvent } from '../src/core/events';
import { restSnapshot } from '../src/core/mock';
import type { ComboView, EffektId, SimSnapshot } from '../src/core/types';
import { GROSSEREIGNISSE } from '../src/look/weit/rummel';
import { STUFEN as STUFEN_BILD } from '../src/render/fx/show';
import { FakeContext } from './fixtures/audio/fakeContext';

const TON = join(fileURLToPath(new URL('..', import.meta.url)), 'public/ton');
const LISTE = JSON.parse(readFileSync(join(TON, 'rummel.json'), 'utf8')) as RummelListe;
const KARTEN = Object.keys(GROSSEREIGNISSE) as SimSnapshot['levelId'][];
const pos = { x: 0, y: 0, z: 0 };
const B = 1 / 60;

function bankIn(ctx: FakeContext, seed = 5): RummelBank {
  const b = new RummelBank('', lcg(seed));
  b.setze(LISTE, new Map(Object.keys(LISTE).map((k) => [k, ctx.createBuffer(1, 8000 * 25, 8000) as unknown as AudioBuffer])));
  return b;
}
const beute = (art: 'stueck' | 'krempel', kette = 1, speed = 10): SimEvent => ({ type: 'beute', tick: 0, art, index: 0, kette, punkte: 50, speed, pos });
const combo = (multiplier: number): ComboView => ({ elements: [], names: [], base: 0, multiplier, spin180s: 0, final: 0 });
const mitWahn = (karte: SimSnapshot['levelId'], nr: 0 | 1, rest: number | null): SimSnapshot => ({ ...restSnapshot(karte), wahn: { pegel: 0, nr, rest, dauerS: 26 } });

describe('Stationen und Runde', () => {
  const station = (rest: number): SimEvent => ({ type: 'station', tick: 0, index: 0, name: 's', rest, punkte: 1, pos });

  it('jede Station klingt höher als die davor', () => {
    for (let r = 1; r < STATION_AKKORDE.length; r++) expect(Math.max(...STATION_AKKORDE[r - 1]!), String(r)).toBeGreaterThan(Math.max(...STATION_AKKORDE[r]!));
    expect(voicesForEvent(station(2))).toEqual([{ voice: 'station', bus: 'signal', params: { index: 2 } }]);
  });

  it('am Stück ist die Fanfare größer', () => {
    const f = (amStueck: boolean): [number, number] => {
      const ctx = new FakeContext(), vorher = ctx.nodes.length, d = playVoice('runde', { ctx: ctx as unknown as BaseAudioContext, out: ctx.destination as unknown as AudioNode, t: 0 }, { variant: amStueck ? 'amStueck' : 'normal' });
      return [d, ctx.nodes.length - vorher];
    };
    const [d, n] = f(false), [D, N] = f(true);
    expect(D).toBeGreaterThan(d);
    expect(N).toBeGreaterThan(n);
  });

  it('nach einer Runde lässt der Einschlag Töne und Akkord der Fanfare', () => {
    const f = (variant?: string): number => {
      const ctx = new FakeContext();
      playVoice('wahnStart', { ctx: ctx as unknown as BaseAudioContext, out: ctx.destination as unknown as AudioNode, t: 0 }, variant ? { variant } : {});
      return ctx.nodes.length;
    };
    expect(f('runde')).toBeLessThan(f());
  });
  it('geht ein Großereignis nahtlos ins nächste über, fängt dessen Klang von vorn an', () => {
    const ctx = new FakeContext(), w = new Wahnsinn(bankIn(ctx)), out = ctx.createGain() as unknown as AudioNode, c = ctx as unknown as BaseAudioContext;
    const lauf = (nr: 0 | 1, n: number): void => { for (let i = 0; i < n; i++) { ctx.currentTime += B; w.update(c, out, 'arroyo', { nr, rest: 0.8, dauerS: 26 }, B, ctx.currentTime * 2, 0.5); } };
    lauf(1, 300);
    lauf(0, 1);
    const vorher = ctx.nodes.length;
    lauf(0, 30);
    expect(ctx.nodes.length - vorher).toBeLessThan(5);
    lauf(0, 120);
    expect(ctx.nodes.length - vorher).toBeGreaterThan(20);
    expect(ctx.problems).toEqual([]);
  });
});

describe('Rummeldateien', () => {
  it('jede Karte hat vier bis sechs Fassungen Krempel, alles liegt da und bleibt klein', () => {
    let summe = 0;
    for (const k of [...KARTEN, 'publikum']) {
      const e = LISTE[k === 'publikum' ? k : rummelOrt(k)]!;
      expect(readdirSync(TON)).toContain(e.datei);
      summe += statSync(join(TON, e.datei)).size;
      if (k === 'publikum') continue;
      expect(e.stellen['krempel']!.length, k).toBeGreaterThanOrEqual(4);
      expect(e.stellen['krempel']!.length, k).toBeLessThanOrEqual(6);
    }
    expect(summe).toBeLessThan(2.5e6);
    expect(rummelOrt('training')).toBe('arroyo');
  });

  it('nie zweimal dieselbe Fassung hintereinander', () => {
    const ctx = new FakeContext(), b = bankIn(ctx), out = ctx.createGain() as unknown as AudioNode, zug: number[] = [];
    const alt = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => {
      const s = alt(), start = s.start.bind(s);
      s.start = (t?: number, von?: number) => { zug.push(von ?? -1); start(t); };
      return s;
    };
    for (let i = 0; i < 200; i++) expect(b.spiele(ctx.asAudio, out, 'ubud', 'krempel', { pegel: 1 })).toBeGreaterThan(0.2);
    expect(new Set(zug).size).toBe(6);
    for (let i = 1; i < zug.length; i++) expect(zug[i]).not.toBe(zug[i - 1]);
  });
});

describe('Beute und Kisten', () => {
  it('das Klingeln steigt mit der Kette über mehr als zwei Oktaven und bleibt dann in der oberen Oktave', () => {
    const hoehe = (kette: number): number => {
      const ctx = new FakeContext(), frei: number[] = [], alt = ctx.createOscillator.bind(ctx);
      ctx.createOscillator = () => {
        const o = alt(), set = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = (x: number, t: number) => { frei.push(x); return set(x, t); };
        return o;
      };
      const m = new TonMaschine(new TonBank(), bankIn(ctx));
      return m.init(ctx.asAudio).then(() => { m.onEvent(beute('stueck', kette)); m.dispose(); return frei[0]; }) as unknown as number;
    };
    return Promise.all([1, 2, 3, 6, 11, 13, 20, 21, 60].map(hoehe)).then((h) => {
      for (let i = 1; i < 6; i++) expect(h[i]!).toBeGreaterThan(h[i - 1]!);
      expect(h[5]! / h[0]!).toBeGreaterThan(4);
      // Oben wandert die Kette durch die obere Oktave.
      for (const x of h.slice(6)) expect(x / h[5]!).toBeGreaterThan(0.49);
    });
  });

  it('acht Stück je Sekunde: höchstens drei Glocken zugleich', () => {
    const ctx = new FakeContext(), s = new Stimmen(), out = ctx.createGain() as unknown as AudioNode;
    for (let i = 0; i < 80; i++) s.platz(ctx.asAudio, 'stueck', 1 + i / 8, out)?.fertig(0.6);
    expect(s.anzahl).toBeLessThanOrEqual(3);
  });

  it('jeder Effekt hat seinen eigenen Klang, Turbo und Mond klingen weiter', () => {
    const effekte: EffektId[] = ['mond', 'riese', 'magnet', 'gold', 'turbo'];
    for (const effekt of effekte) expect(voicesForEvent({ type: 'kiste', tick: 0, effekt, name: 'x', dauerS: 8, pos }).map((c) => c.voice)).toEqual(['kiste', effekt]);
    expect(Object.keys(EFFEKT_DAUER).sort()).toEqual(['mond', 'turbo']);
  });
});

describe('Wahnsinn', () => {
  it('kennt jede Karte mit beiden Großereignissen', () => {
    expect(Object.keys(EREIGNISSE).sort()).toEqual([...KARTEN].sort());
  });

  it.each(KARTEN.flatMap((k) => [[k, 0], [k, 1]] as const))('%s %i: 26 Sekunden sauber geplant, danach Stille', (karte, nr) => {
    const ctx = new FakeContext(), w = new Wahnsinn(bankIn(ctx)), out = ctx.createGain() as unknown as AudioNode;
    let takt = 3.3;
    for (let t = 0; t < 26; t += B) {
      ctx.currentTime = t;
      w.update(ctx.asAudio, out, karte, { nr, rest: 1 - t / 26, dauerS: 26 }, B, takt, 0.5);
      takt += B / 0.5;
    }
    const n = ctx.sources.length;
    expect(n).toBeGreaterThan(100);
    expect(n).toBeLessThan(2600);
    for (let t = 26; t < 30; t += B) {
      ctx.currentTime = t;
      w.update(ctx.asAudio, out, karte, { nr, rest: null, dauerS: 26 }, B, (takt += B / 0.5), 0.5);
    }
    expect(ctx.sources.length).toBe(n);
    expect(w.laeuft).toBe(false);
    expect(ctx.problems).toEqual([]);
    expect(ctx.danglingSources()).toEqual([]);
  });
});

describe('Publikum', () => {
  it('Schwellen wie im Bild; wild steigt mit Kombo und Großereignis', () => {
    expect(STUFEN).toEqual(STUFEN_BILD);
    const s = restSnapshot('arroyo');
    const w = [0, 4, 8, 14, 22].map((m) => wildVon({ ...s, combo: combo(m) }));
    for (let i = 1; i < 5; i++) expect(w[i]!).toBeGreaterThan(w[i - 1]!);
    expect(wildVon(mitWahn('arroyo', 0, 0.5))).toBe(1);
    expect(wildVon(mitWahn('arroyo', 0, null))).toBe(0);
  });

  it('Jubel ab 5.000 Punkten, größer mit der Kombo; Hey und Raunen nicht im Dauerfeuer', () => {
    expect(jubelVon(4999)).toBeNull();
    expect(jubelVon(5000)).toBe(0);
    expect(jubelVon(50000)!).toBeGreaterThan(jubelVon(9000)!);
    expect(jubelVon(9e9)).toBe(1);
    const ctx = new FakeContext(), p = new Publikum(bankIn(ctx)), out = ctx.createGain() as unknown as AudioNode;
    for (let i = 0; i < 10; i++) p.onEvent(ctx.asAudio, out, { type: 'gap', tick: 0, gapId: 'g', name: 'g', base: 1 });
    expect(ctx.sources.length).toBe(1);
    for (let i = 0; i < 10; i++) p.onEvent(ctx.asAudio, out, { type: 'bail', tick: 0, reason: 'landing', speed: 5, pos });
    expect(ctx.sources.length).toBe(2);
  });
});

describe('ganze Maschine mit Rummel', () => {
  it('Beute, Kiste, Wahnsinn, Pause, Menü: keine Fehler, keine losen Quellen', async () => {
    const ctx = new FakeContext(), m = new TonMaschine(new TonBank(), bankIn(ctx));
    await m.init(ctx.asAudio);
    for (let i = 0; i < 60 * 20; i++) {
      const t = i * B;
      ctx.currentTime = t;
      if (i % 8 === 0) m.onEvent(beute('stueck', 1 + (i / 8) % 40));
      if (i % 50 === 0) m.onEvent(beute('krempel', 1, i % 100 === 0 ? Number.NaN : 14));
      if (i === 120) m.onEvent({ type: 'wahnStart', tick: 0, nr: 1, dauerS: 26, pos });
      if (i === 300) m.setPaused(true);
      if (i === 360) m.setPaused(false);
      const s = mitWahn('canggu', 1, i > 120 && i < 900 ? 1 - (i - 120) / 780 : null);
      m.update(i >= 300 && i < 360 ? null : { ...s, combo: combo(i / 40), ...(i < 600 ? { effekt: { id: i < 300 ? 'turbo' : 'mond', rest: 0.5 } } : {}) }, B);
    }
    expect(ctx.problems).toEqual([]);
    m.update(null, B);
    m.dispose();
    expect(ctx.danglingSources()).toEqual([]);
  });

  it('ohne Musik 110 Schläge je Minute, in der Pause steht der Takt', async () => {
    const ctx = new FakeContext(), m = new TonMaschine(new TonBank(), bankIn(ctx));
    await m.init(ctx.asAudio);
    const lauf = (s: number): number => {
      const a = m.puls.takt;
      for (let i = 0; i < s * 60; i++) { ctx.currentTime += B; m.update(restSnapshot('arroyo'), B); }
      return m.puls.takt - a;
    };
    lauf(5);
    expect(lauf(60)).toBeCloseTo(110, 0);
    m.setPaused(true);
    expect(lauf(3)).toBe(0);
    m.dispose();
  });
});

describe('Taktgeber', () => {
  /** Künstliche Musik: Kick auf jedem Schlag, Snare auf 2 und 4, Hi-Hat auf Achteln, Rauschen darunter. still(t) = leise Stelle. */
  function probe(bpm: number, o: { fps?: number; still?: (t: number) => boolean; dauer?: number } = {}): { fehler: number[]; schritte: number[]; g: Taktgeber } {
    const g = new Taktgeber(), z = lcg(9), fps = o.fps ?? 60, fehler: number[] = [], schritte: number[] = [];
    let vor = 0;
    for (let i = 0; i < (o.dauer ?? 40) * fps; i++) {
      // Bilder kommen nie ganz gleichmäßig.
      const t = (i + 0.3 * z()) / fps, b = ((t - 0.13) * bpm) / 60 + 8, still = o.still?.(t) ?? false;
      // Der Messweg sieht jeden Anschlag etwas später (AUDIO_PULS_VORLAUF_S).
      const q = b - (0.02 * bpm) / 60, f = q - Math.floor(q), a = 2 * q - Math.floor(2 * q), n = Math.floor(q) % 4;
      const kick = Math.exp(-f * 6), snare = n % 2 === 1 ? Math.exp(-f * 9) : 0, hat = Math.exp(-a * 8);
      g.messe(still ? 0.002 * z() : 0.12 * kick + 0.02 * z(), still ? 0.002 * z() : 0.07 * snare + 0.03 * hat + 0.01 * z(), t);
      schritte.push((g.takt - vor) * fps);
      vor = g.takt;
      if (t > 12) {
        // Halbes oder doppeltes Tempo gilt auch. Läuft die Uhr doppelt so schnell, liegt jeder zweite Schlag auf der Achtel dazwischen.
        const e = g.innen - Math.round(g.innen), k = 60 / g.dauer / bpm > 1.5 ? 2 : 1;
        if (Math.abs(e) < 0.02) fehler.push((Math.abs(b * k - Math.round(b * k)) * (60 / bpm)) / k);
      }
    }
    return { fehler: fehler.sort((x, y) => x - y), schritte, g };
  }
  const p95 = (l: number[]): number => l[Math.floor(l.length * 0.95)]!;

  it.each([82, 96, 110, 128, 145, 172])('findet %i Schläge je Minute und sitzt', (bpm) => {
    const { fehler, g } = probe(bpm), v = 60 / g.dauer / bpm;
    expect(Math.min(...[0.5, 1, 2].map((k) => Math.abs(v / k - 1)))).toBeLessThan(0.015);
    expect(fehler.length).toBeGreaterThan(20);
    expect(p95(fehler)).toBeLessThan(0.045);
  });

  it('läuft gleichmäßig weiter, auch durch eine ruhige Stelle, und springt nie', () => {
    const { fehler, schritte, g } = probe(120, { still: (t) => t > 18 && t < 26 });
    expect(60 / g.dauer).toBeCloseTo(120, 0);
    expect(p95(fehler)).toBeLessThan(0.05);
    expect(Math.min(...schritte)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...schritte.slice(900))).toBeLessThan(2 * 1.7);
  });

  it('kommt mit 30 und 144 Bildern je Sekunde zurecht', () => {
    for (const fps of [30, 144]) expect(p95(probe(126, { fps }).fehler), String(fps)).toBeLessThan(0.05);
  });

  it('die Wucht hat ihre Spitze auf dem Schlag und fällt bis zum nächsten auf 0', () => {
    expect(schlagVon(5)).toBe(1);
    for (let i = 1; i <= 94; i++) expect(schlagVon(i / 100)).toBeLessThan(schlagVon((i - 1) / 100));
    expect(schlagVon(0.94)).toBeLessThan(0.001);
    expect(schlagVon(0.97)).toBeGreaterThan(0.4);
  });
});
