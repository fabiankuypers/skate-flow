// tests/takter.test.ts: wann Zwischenbilder an- und ausgehen, gegen nachgestellte Rechner.
import { describe, expect, it } from 'vitest';
import { Takter } from '../src/render/takter';

/** ms je vollem Bild auf der Grafikkarte über der Zeit, dazu der Prozessor je Bild. */
function fahre(voll: (s: number) => number, sek: number, hz = 120, prozessor = 1): { fps: number[]; wechsel: number[]; t: Takter } {
  const t = new Takter(hz), fps: number[] = [], wechsel: number[] = [];
  let ms = 0, n = 0, naechste = 1000;
  while (ms < sek * 1000) {
    const v = voll(ms / 1000), g = t.takt === 2 ? (v + 0.7) / 2 : v, dt = Math.max(1000 / hz, g, prozessor);
    ms += dt; n += 1;
    if (t.bild(dt, true)) wechsel.push(Math.round(ms / 100) / 10);
    if (ms >= naechste) { fps.push(n); n = 0; naechste += 1000; }
  }
  return { fps, wechsel, t };
}

describe('Zwischenbilder', () => {
  it('bleiben aus, solange der Takt hält', () => {
    const r = fahre(() => 7, 60);
    expect(r.wechsel).toEqual([]);
    expect(r.t.takt).toBe(1);
  });
  it('verdoppeln die Bildrate fast, wenn die Grafikkarte nicht nachkommt', () => {
    const r = fahre(() => 20, 30);
    expect(r.fps[1]).toBeLessThan(56);
    expect(r.fps[6]).toBeGreaterThan(90);
    expect(r.t.takt).toBe(2);
  });
  it('gehen nach fremder Last von selbst wieder aus', () => {
    const r = fahre((s) => (s < 20 ? 15 : 6), 60);
    expect(r.t.takt).toBe(1);
    expect(r.wechsel.length).toBeLessThan(6);
  });
  it('proben bei Dauerlast immer seltener', () => {
    const r = fahre(() => 14, 300);
    expect(r.fps.filter((f) => f < 100).length).toBeLessThan(12);
  });
  it('lassen es, wenn der Prozessor bremst', () => {
    const r = fahre(() => 5, 50, 120, 15);
    expect(r.t.takt).toBe(1);
    expect(r.wechsel.length).toBe(2);
  });
});
