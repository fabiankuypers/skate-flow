// tests/regler.test.ts: die Automatik für die Schärfe gegen nachgestellte Rechner (Grafikzeit je Stufe, Bildschirmtakt).
import { describe, expect, it } from 'vitest';
import { ersteStufe, Regler, stufenFuer, type Stufe } from '../src/render/regler';

/** Ein Rechner: ms je Bild bei voller Schärfe, davon fest (unabhängig von der Auflösung) und der Bildschirm. */
interface Rechner { readonly voll: number; readonly fest?: number; readonly prozessor?: number; readonly hz?: number; readonly dpr?: number }
function fahre(r: Rechner, sek: number, o: { start?: number; bekannt?: boolean; regler?: Regler } = {}): { regler: Regler; fps: number; wechsel: { bei: number; s: Stufe }[] } {
  const dpr = r.dpr ?? 2, hz = r.hz ?? 120, stufen = stufenFuer(dpr), g = o.regler ?? new Regler(stufen, o.start ?? ersteStufe(stufen), o.bekannt ?? false), wechsel: { bei: number; s: Stufe }[] = [];
  for (let i = 0; i < 70; i++) g.lerneTakt(1000 / hz);
  let t = 0, letzte: number[] = [];
  while (t < sek * 1000) {
    const q = (g.stufe.schaerfe / Math.min(1.5, dpr)) ** 2, last = Math.max(r.prozessor ?? 0, (r.fest ?? 1) + (r.voll - (r.fest ?? 1)) * q * (g.stufe.preset === 'low' ? 0.5 : 1));
    const dt = Math.max(1000 / hz, last); t += dt;
    const s = g.bild(dt); if (s) wechsel.push({ bei: t / 1000, s });
    letzte.push(dt); if (letzte.length > 200) letzte = letzte.slice(-120);
  }
  return { regler: g, fps: 1000 / (letzte.reduce((a, b) => a + b, 0) / letzte.length), wechsel };
}

describe('Stufen', () => {
  it('Retina hat fünf scharfe Stufen, ein einfacher Bildschirm beginnt bei 1, nichts wird je hochskaliert über den Bildschirm', () => {
    expect(stufenFuer(2).map((s) => s.schaerfe)).toEqual([1.5, 1.35, 1.2, 1.1, 1, 0.85, 0.72, 0.85, 0.72, 0.6]);
    expect(stufenFuer(1)[0]).toEqual({ preset: 'ultra', schaerfe: 1 });
    expect(stufenFuer(3)[0]!.schaerfe).toBe(1.5);
    for (const d of [0.8, 1, 1.25, 1.5, 2, 3]) for (const s of stufenFuer(d)) expect(s.schaerfe).toBeLessThanOrEqual(d);
    expect(stufenFuer(2)[ersteStufe(stufenFuer(2))]!.schaerfe).toBe(1.5);
    expect(ersteStufe(stufenFuer(1))).toBe(0);
  });
});

describe('Regler', () => {
  it('schneller Rechner: volle Schärfe von Anfang an, nie ein Wechsel', () => {
    const r = fahre({ voll: 5 }, 120);
    expect(r.regler.stufe.schaerfe).toBe(1.5);
    expect(r.wechsel).toHaveLength(0);
    expect(r.fps).toBeCloseTo(120, 0);
  });

  it('halb so schneller Grafikchip: hält 120 mit weniger Schärfe und probiert nur selten', () => {
    const r = fahre({ voll: 11, fest: 1.5 }, 300);
    expect(r.fps).toBeGreaterThan(108);
    expect(r.regler.stufe.schaerfe).toBeGreaterThanOrEqual(1.2);
    expect(r.wechsel.length).toBeLessThan(12);
  });

  it('gemerkte falsche Stufe: nach drei Sekunden schon kleiner', () => {
    const r = fahre({ voll: 14 }, 60, { start: 0, bekannt: true });
    expect(r.wechsel[0]!.bei).toBeLessThan(4);
    // Lieber 107 Bilder mit Schärfe 1,2 als 120 darunter (Grenzschärfe seit 30.12.2026).
    expect(r.regler.stufe.schaerfe).toBe(1.2);
    expect(r.fps).toBeGreaterThan(100);
  });

  it('reicht es nicht für 120, bleibt das Bild scharf genug, solange es über 55 läuft', () => {
    const r = fahre({ voll: 30, fest: 1 }, 60);
    expect(r.regler.stufe.schaerfe).toBe(1.1);
    expect(r.fps).toBeGreaterThan(55);
  });

  it('nach fremder Last auf dem Rechner kommt die Schärfe zurück, auch wenn es für 120 nicht reicht', () => {
    const tief = stufenFuer(2).length - 1;
    // Wie am 30.12.2026: gemerkt war 0,6, das Spiel lief wieder mit gut 100 Bildern und blieb trotzdem matschig.
    const r = fahre({ voll: 15.5, fest: 7 }, 25, { start: tief, bekannt: true });
    expect(r.regler.stufe.schaerfe).toBeGreaterThanOrEqual(1.2);
    expect(r.fps).toBeGreaterThan(55);
    // Last kommt und geht: erst hinunter, dann von allein wieder hinauf bis zur vollen Schärfe.
    const last = fahre({ voll: 60 }, 40);
    expect(last.regler.stufe.schaerfe).toBeLessThan(1.2);
    expect(fahre({ voll: 6 }, 90, { regler: last.regler }).regler.stufe.schaerfe).toBe(1.5);
  });

  it('schwacher Rechner pendelt nicht: unter der Grenze wird jeder Fehlversuch seltener', () => {
    for (const voll of [36, 45, 60, 90]) {
      const r = fahre({ voll }, 600);
      expect(r.wechsel.filter((w) => w.bei > 60).length).toBeLessThan(12);
    }
  });

  it('sehr schwacher Rechner: geht bis zu den kleinen Stufen hinunter', () => {
    const r = fahre({ voll: 90, hz: 60 }, 60);
    expect(r.regler.stufe.schaerfe).toBeLessThan(1);
    expect(r.fps).toBeGreaterThan(30);
  });

  it('der Prozessor bremst: weniger Schärfe hilft nicht, also kommt die Schärfe zurück', () => {
    const r = fahre({ voll: 6, prozessor: 14 }, 40, { start: 0, bekannt: true });
    expect(r.regler.stufe.schaerfe).toBe(1.5);
    expect(r.wechsel.length).toBeLessThanOrEqual(3);
  });

  it('240 Hz: Ziel sind 120, 144 Hz: Ziel sind 144', () => {
    expect(fahre({ voll: 3, hz: 240 }, 5).regler.ziel).toBeCloseTo(120, 0);
    expect(fahre({ voll: 3, hz: 144 }, 5).regler.ziel).toBeCloseTo(144, 0);
  });

  it('einzelne Hänger und lange Pausen (Karte lädt, Tab im Hintergrund) ändern nichts', () => {
    const g = new Regler(stufenFuer(2), 0, true);
    for (let i = 0; i < 70; i++) g.lerneTakt(1000 / 120);
    for (let i = 0; i < 6000; i++) expect(g.bild(i % 400 === 0 ? 1500 : i % 170 === 0 ? 40 : 1000 / 120)).toBeNull();
  });

  it('neue Szene: die ersten Bilder zählen nicht', () => {
    const g = new Regler(stufenFuer(2), 0, true);
    for (let i = 0; i < 70; i++) g.lerneTakt(1000 / 120);
    for (let k = 0; k < 20; k++) { g.neueSzene(); for (let i = 0; i < 20; i++) expect(g.bild(50)).toBeNull(); for (let i = 0; i < 100; i++) expect(g.bild(1000 / 120)).toBeNull(); }
  });
});
