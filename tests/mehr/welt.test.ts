/** Die Eingriffe für zwei am echten Fahrkern: Feuer aus echten Tastendrücken, umgeworfen werden, neue Runde, offene Karte. */
import { describe, expect, it } from 'vitest';
import { EINGRIFF, setPunkte } from '../../src/flow/world';
import { TRAINING } from '../../src/levels/training';
import { Abzug } from '../../src/mehr/feuer';
import type { WeltRegel } from '../../src/sim/types';
import { N, Rider } from '../flow/harness';

const REGEL: WeltRegel = { offen: true, zaehlt: () => true, faktor: () => 1, wasser: () => null, watenM: 1, trocken: (_t, pos) => ({ pos, dir: N }) };
const start = { x: 55, y: 0, z: 130 };
const fahrer = (): Rider => new Rider(TRAINING, 1, 'free', REGEL).at(start, N, 9);

/** Ollie, Richtung, n Drücke im Abstand; liefert die gezündeten Bälle. */
function zuende(dir: 'U' | 'D', n: number, abstand: number, laden: number): number[] {
  const r = fahrer(), a = new Abzug(), aus: number[] = [];
  const schau = (): void => { const k = r.k, b = a.takt(k.state === 'Air', k.flipId, k.flipPhase); if (b) aus.push(b); };
  const lauf = (s: number): void => { for (let i = 0; i < Math.round(s * 120); i++) { r.tick(); schau(); } };
  r.press('ollie'); lauf(laden); r.release('ollie'); lauf(0.05);
  r.dir = dir; lauf(0.02);
  for (let i = 0; i < n; i++) { r.press('flip'); lauf(0.04); r.release('flip'); lauf(abstand - 0.04); }
  r.dir = 'N'; lauf(1);
  return aus;
}

describe('Feuer aus echten Tastendrücken', () => {
  for (const [dir, z] of [['U', 1], ['D', -1]] as const) for (const n of [1, 2, 3]) for (const abstand of [0.08, 0.14, 0.2]) for (const laden of [0.15, 0.5]) {
    it(`${dir} ${n}-mal alle ${abstand * 1000} ms nach ${laden} s Hocke gibt ${n} Bälle`, () => {
      expect(zuende(dir, n, abstand, laden)).toEqual(Array.from({ length: n }, (_, i) => z * (i + 1)));
    });
  }
  it('andere Flips zünden nichts', () => {
    const r = fahrer(), a = new Abzug(); let n = 0;
    r.press('ollie').run(0.3).release('ollie').run(0.05); r.dir = 'L'; r.press('flip');
    r.run(0.6, () => { if (a.takt(r.k.state === 'Air', r.k.flipId, r.k.flipPhase)) n++; });
    expect(n).toBe(0);
  });
});

describe('Eingriffe', () => {
  it('umwerfen: Sturz im nächsten Tick, danach geht es weiter', () => {
    const r = fahrer().run(0.3);
    EINGRIFF.get(r.world)!.umwerfen();
    r.run(0.05);
    expect(r.k.state).toBe('Bail');
    expect(r.until((x) => x.k.state === 'Grounded', 6)).toBe(true);
    r.run(1);
    expect(r.k.state).not.toBe('Bail');
  });
  it('umwerfen in der Luft kostet die Kombo und stürzt ebenso', () => {
    const r = fahrer().press('ollie').run(0.4).release('ollie').run(0.05);
    r.dir = 'L'; r.tap('flip'); r.run(0.1);
    expect(r.s.combo).not.toBeNull();
    EINGRIFF.get(r.world)!.umwerfen();
    r.run(0.05);
    expect(r.k.state).toBe('Bail');
    expect(r.s.combo).toBeNull();
    expect(r.ev('comboBanked')).toEqual([]);
  });
  it('neue Runde: Punkte und Kombo weg, Treffer ziehen ab', () => {
    const r = fahrer();
    setPunkte(r.world, 5000); r.run(0.05); expect(r.s.run.score).toBe(5000);
    setPunkte(r.world, -700); r.run(0.05); expect(r.s.run.score).toBe(4300);
    EINGRIFF.get(r.world)!.neueRunde(); r.run(0.05);
    expect(r.s.run.score).toBe(0); expect(r.s.run.bestCombo).toBe(0); expect(r.s.combo).toBeNull();
  });
});
