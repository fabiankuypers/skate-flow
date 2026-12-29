// tests/flow/eingabe.test.ts: Eingaben, wie sie Anfänger machen. An beiden Stellen hingen die Prüfer fest (27.12.2026).
import { describe, expect, it } from 'vitest';
import { BUTTONS, type Button, type ButtonState, type DirOrNeutral } from '../../src/core/types';
import { buildLevel } from '../../src/levels/builder';
import { loadLevelDef } from '../../src/levels/registry';
import { Buehne } from '../../src/story/buehne';
import { FOLGE } from '../../src/story/folge';

type Schritt = readonly [ms: number, d: DirOrNeutral, ...h: Button[]];
const karten = new Map<string, ReturnType<typeof buildLevel>>();
/** Spielt die Tasten und nennt alle Ereignisse bis zum Erfolg oder Fehlschlag. */
async function spiele(id: string, plan: readonly Schritt[]): Promise<string[]> {
  const f = FOLGE.find((q) => q.id === id)!;
  if (f.art !== 'auftrag') throw new Error(id);
  if (!karten.has(f.karte)) karten.set(f.karte, buildLevel(await loadLevelDef(f.karte)));
  const b = new Buehne(karten.get(f.karte)!, f.nr), aus: string[] = [];
  for (const [ms, d, ...h] of plan)
    for (let i = 0; i < ms * 0.12; i++) {
      const held = Object.fromEntries(BUTTONS.map((k) => [k, h.includes(k)])) as unknown as ButtonState;
      const r = b.schritt({ held, stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, dpad: d, source: 'script' });
      aus.push(...r.events.map((e) => e.type), ...r.meldungen.map((m) => m.art));
      if (r.meldungen.some((m) => m.art === 'daneben')) aus.unshift(b.lauf.grund);
      if (r.meldungen.length) return aus;
    }
  return aus;
}
describe('Eingaben von Anfängern', () => {
  it('steht einen Flip, egal wie lange ← gehalten wird', async () => {
    let gut = 0;
    for (const ms of [80, 200, 320, 450, 700])
      for (const ab of [900, 990, 1080]) {
        const r = await spiele('K3_M01', [[ab, 'N', 'ollie'], [90, 'N'], [ms, 'L', 'flip'], [900, 'N']]);
        expect(r, `${ab} ${ms}`).not.toContain('bail');
        if (r.includes('trickLand')) gut++;
      }
    expect(gut).toBeGreaterThan(9);
  });
  it('macht aus ↑↓ kurz vor dem Schienenende einen Manual', async () => {
    let schiene = 0;
    for (const ab of [1000, 1100, 1200])
      for (const l of [750, 800, 850, 900]) {
        const r = await spiele('K2_M02', [[ab, 'N', 'ollie'], [l, 'L', 'ollie'], [750, 'N', 'grind'], [70, 'U'], [50, 'N'], [70, 'D'], [1000, 'N']]);
        if (!r.includes('grindStart') || !r.includes('grindEnd') || r.at(-1) === 'daneben' && !r.includes('land')) continue;
        schiene++;
        expect(r, `${ab} ${l}`).toContain('manualStart');
      }
    expect(schiene).toBeGreaterThan(2);
  });
  it('nennt beim Sprung die Richtung des Fehlers', async () => {
    const sprung = async (id: string, ms: number): Promise<string> => (await spiele(id, [[ms, 'N', 'ollie'], [90, 'N'], [130, 'L', 'flip'], [4000, 'N']]))[0]!;
    expect(await sprung('K1_M03', 400)).toMatch(/^Zu früh gesprungen/);
    expect(await sprung('K1_M03', 5000)).toMatch(/^Zu lange gehalten/);
    expect(await sprung('K3_M01', 250)).toMatch(/^Zu früh gesprungen/);
    expect(await sprung('K3_M01', 1250)).toMatch(/^Zu spät gesprungen/);
    expect((await spiele('K1_M08', [[5000, 'N']]))[0]).toMatch(/^Nicht gesprungen/);
  });
  it('verzeiht einen gemütlichen Tipp ↑ ↓ und sagt ehrlich, wenn kein Manual kam', async () => {
    expect(await spiele('K1_M05', [[300, 'N'], [120, 'U'], [150, 'N'], [120, 'D'], [600, 'N']])).toContain('manualStart');
    expect((await spiele('K1_M05', [[5000, 'N']]))[0]).toMatch(/^Kein Manual/);
  });
  it('nennt auf den Dächern und an den Aufzügen den wahren Grund', async () => {
    expect((await spiele('K5_M02', [[6000, 'N']]))[0]).toMatch(/^Du bist vom Dach gefallen/);
    const gruende = new Set<string>();
    for (let ab = 700; ab <= 2300; ab += 100) gruende.add((await spiele('K8_M03', [[ab, 'N', 'ollie'], [6000, 'N']]))[0]!.slice(0, 13));
    expect([...gruende]).toContain('An der Glocke');
    expect([...gruende]).toContain('Heruntergefal');
  });
  it('unterscheidet zu spätes Lenken von zu langem', async () => {
    expect((await spiele('K1_M01', [[5000, 'N']]))[0]).toMatch(/^Vorbeigefahren/);
    expect((await spiele('K1_M01', [[1300, 'L'], [5000, 'N']]))[0]).toMatch(/^Zu weit eingelenkt/);
  });
});
