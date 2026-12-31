// tests/look/mengeSchubs.test.ts: Wer umgefahren wird, wird aus dem Weg geschubst, schimpft kurz, ist wieder gut und geht zurück an seinen Platz.
import { describe, expect, it } from 'vitest';
import { Remplerstimmen } from '../../src/audio/rempler';
import { lcg } from '../../src/audio/synth';
import { BLASE, Schubser, TREFFER_M, type Boden } from '../../src/look/weit/mengeSchubs';
import { RUMMEL, type Rempler, type Rummel, type Tat } from '../../src/look/weit/rummel';
import { FakeContext } from '../fixtures/audio/fakeContext';

const FREI: Boden = () => 0, B = 1 / 60;
const einer = { x: 0, y: 0, z: 0, ph: 0.8 }, schlau = { x: 0, y: 0, z: 0, ph: 0.1 };
const lage = (o: Partial<Rummel> = {}): Rummel => ({ ...RUMMEL, t: 50, x: 0, y: 0, z: -8, dx: 0, dz: 1, tempo: 14, rempler: [], ...o });
/** Fährt mit dem Tempo aus r in Richtung +z und ruft nach jedem Bild. */
const fahr = (s: Schubser, r: Rummel, sek: number, je: (t: number) => void = () => undefined): void => { for (let i = 0; i < sek / B; i++) { r.t += B; r.z += r.tempo * B; s.schritt(r); je(i * B); } };
const was = (r: Rummel): Rempler['was'][] => r.rempler.map((e) => e.was);

describe('Aus dem Weg geschubst', () => {
  it('macht Platz, schimpft, verzeiht und steht danach wieder genau an seinem Platz', () => {
    const s = new Schubser([einer], FREI), r = lage({ x: 0.2 }), g = s.wer[0]!, laune: number[] = [];
    let weit = 0, spin = 0, frei = 99;
    s.schritt(r);
    fahr(s, r, 12, () => { weit = Math.max(weit, Math.hypot(g.dx, g.dz)); spin = Math.max(spin, Math.abs(g.spin)); laune.push(g.laune); if (g.seit > 0.25 && g.seit < 1) frei = Math.min(frei, Math.abs(g.dx - r.x)); });
    expect(weit).toBeGreaterThan(1.4);
    expect(weit).toBeLessThan(2.6);
    expect(spin).toBeGreaterThan(5);
    expect(frei).toBeGreaterThan(TREFFER_M);
    expect(Math.max(...laune)).toBe(2);
    expect(was(r)).toEqual(['schubs', 'schimpf']); // beim Verzeihen ist der Fahrer schon weit weg
    expect([g.phase, g.dx, g.dy, g.dz, g.laune, g.blase]).toEqual(['ruhe', 0, 0, 0, 0, BLASE.keine]);
    expect(s.rege).toBe(false);
  });

  it('trifft bei jedem Tempo, aber niemanden unter einem Sprung oder daneben', () => {
    for (const tempo of [2, 9, 26, 45]) { const s = new Schubser([einer], FREI), r = lage({ tempo, x: 0.3 }); s.schritt(r); fahr(s, r, 20 / tempo); expect(was(r)[0], String(tempo)).toBe('schubs'); }
    for (const o of [{ y: 2.1 }, { x: 1.3 }, { y: -3 }]) { const s = new Schubser([einer], FREI), r = lage(o); s.schritt(r); fahr(s, r, 2); expect(was(r)).toEqual([]); }
    // Ein Versetzen quer über die Karte schubst niemanden
    const s = new Schubser([einer], FREI), r = lage(); s.schritt(r); r.t += B; r.z = 40; s.schritt(r); expect(was(r)).toEqual([]);
  });

  it('ein Schlag mit dem Brett trifft alle davor, auch aus dem Stand, und niemanden dahinter oder zu weit weg', () => {
    const leute = [{ x: 0, y: 0, z: 1.4, ph: 0.8 }, { x: 0.9, y: 0, z: 1, ph: 0.6 }, { x: 0, y: 0, z: -1.2, ph: 0.7 }, { x: 0, y: 0, z: 2.6, ph: 0.9 }, { x: 0, y: 3, z: 1, ph: 0.5 }];
    const s = new Schubser(leute, FREI), r = lage({ x: 0, z: 0, tempo: 0 });
    s.schritt(r);
    fahr(s, r, 0.2);
    expect(was(r)).toEqual([]);
    r.hieb = { n: r.hieb.n + 1, x: 0, y: 0, z: 0, dx: 0, dz: 1 };
    fahr(s, r, 0.5);
    expect(s.wer.map((g) => g.seit < 2)).toEqual([true, true, false, false, false]);
    // Weg vom Schläger, nicht auf ihn zu
    expect(s.wer[0]!.dz).toBeGreaterThan(0.8);
    r.z = -3;
    fahr(s, r, 12);
    expect(s.wer.every((g) => g.phase === 'ruhe')).toBe(true);
  });

  it('niemand landet in der Wand oder über dem Abgrund', () => {
    const nurLinks: Boden = (_a, _b, _c, x) => (x < 0.3 && x > -3 ? 0 : null), s = new Schubser([einer], nurLinks), r = lage({ x: -0.4 }), g = s.wer[0]!;
    s.schritt(r);
    fahr(s, r, 10, () => expect(g.dx).toBeLessThan(0.31));
    const eng = new Schubser([einer], () => null), r2 = lage();
    eng.schritt(r2);
    fahr(eng, r2, 3, () => expect(Math.hypot(eng.wer[0]!.dx, eng.wer[0]!.dz)).toBe(0));
    expect(was(r2)).toEqual(['schubs', 'schimpf']);
  });

  it.each([['bank', 'versoehnt', BLASE.herz], ['sturz', 'lacht', BLASE.haha]] as const)('%s in der Nähe: %s', (art, wie, blase) => {
    const s = new Schubser([einer], FREI), r = lage({ tempo: 6, z: -3 });
    s.schritt(r);
    fahr(s, r, 1.8);
    expect(s.wer[0]!.phase).toBe('sauer');
    r.tat = { n: r.tat.n + 1, art: art as Tat['art'], t: r.t, x: 0, y: 0, z: 8, kraft: 0.6 };
    fahr(s, r, B);
    expect(s.wer[0]!.phase).toBe('froh');
    expect(s.wer[0]!.blase).toBe(blase);
    expect(was(r).at(-1)).toBe(wie);
  });

  it('wer schlau ist, springt beim zweiten Mal rechtzeitig weg', () => {
    const s = new Schubser([schlau], FREI), r = lage();
    s.schritt(r);
    fahr(s, r, 12);
    Object.assign(r, { z: -8 }); r.t += B; s.schritt(r); r.rempler.length = 0;
    let nah = 99;
    fahr(s, r, 1.5, () => { nah = Math.min(nah, Math.hypot(s.wer[0]!.dx - r.x, s.wer[0]!.dz - r.z)); });
    expect(was(r)).toEqual(['weicht']);
    expect(nah).toBeGreaterThan(TREFFER_M);
  });

  it('wer in ein Grüppchen stolpert, rempelt höchstens einen weiter', () => {
    const gruppe = Array.from({ length: 9 }, (_, i) => ({ x: (i % 3) * 0.8, y: 0, z: Math.floor(i / 3) * 0.8, ph: 0.6 })), s = new Schubser(gruppe, FREI), r = lage({ x: -0.6 });
    s.schritt(r);
    fahr(s, r, 1.6);
    const n = was(r).filter((w) => w === 'schubs').length;
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThanOrEqual(6);
    fahr(s, r, 12);
    expect(s.rege).toBe(false);
  });
});

describe('Stimmen', () => {
  it('jede Meldung klingt, höchstens drei zugleich, und die Zeiten stimmen', () => {
    const ctx = new FakeContext(), st = new Remplerstimmen(lcg(3)), out = ctx.createGain() as unknown as AudioNode, ohr = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
    for (const wer of ['mensch', 'hund', 'affe'] as const) for (const w of ['schubs', 'weicht', 'schimpf', 'versoehnt', 'lacht'] as const) for (const stimme of [0, 0.3, 0.9]) {
      const vorher = ctx.nodes.length;
      ctx.currentTime += 4;
      st.spiele(ctx.asAudio, out, { was: w, wer, x: 3, y: 0, z: 4, kraft: 0.8, stimme }, ohr, 0.5);
      expect(ctx.nodes.length - vorher, `${wer} ${w}`).toBeGreaterThan(8);
    }
    ctx.currentTime += 4;
    const n = (): number => { const v = ctx.nodes.length; st.spiele(ctx.asAudio, out, { was: 'schimpf', wer: 'mensch', x: 1, y: 0, z: 1, kraft: 1, stimme: 0.5 }, ohr, 0.5); return ctx.nodes.length - v; };
    expect([n() > 0, n() > 0, n()]).toEqual([true, true, 0]);
    expect(ctx.problems).toEqual([]);
  });
});
