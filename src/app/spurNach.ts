/** src/app/spurNach.ts: spielt eine Aufzeichnung (spur.ts) im Fahrkern nach. Nur für Auswertung und Tests, das Spiel lädt es nie. */
import { BUTTONS, type Button, type SimSnapshot } from '../core/types';
import type { SimEvent } from '../core/events';
import { createWorld } from '../flow/world';
import { createFrameBuilder } from '../input/frameBuilder';
import type { BuiltLevel } from '../levels/types';
import type { RunMode } from '../core/types';
import { DuellLauf, stelleHin } from '../turnier/duell';
import type { Linien } from '../turnier/linien';
import type { SpurKopf, SpurStueck } from './spur';

export interface Nachspiel {
  /** Größter Abstand zum aufgezeichneten Weg in m und der Tick, ab dem er über 5 cm lag. */
  readonly abweichung: number;
  readonly ab: number | null;
}

export function spieleNach(built: BuiltLevel, kopf: Pick<SpurKopf, 'art' | 'seed' | 'crazy' | 'krone' | 'trophaeen' | 'turnier'>, stuecke: readonly SpurStueck[], runLengthS?: number, je?: (s: SimSnapshot, events: readonly SimEvent[]) => void, linien?: Linien): Nachspiel {
  // Turnierläufe brauchen die Hausregel und den Startplatz, beides ergibt sich aus Plan und Linien (wie in session.ts).
  const duell = kopf.turnier && linien ? new DuellLauf(kopf.turnier.plan, linien, kopf.turnier.status) : null;
  const world = createWorld({ level: built, mode: kopf.art as RunMode, seed: kopf.seed, crazy: kopf.crazy, krone: kopf.krone, trophaeen: kopf.trophaeen ?? 0, ...(runLengthS === undefined ? {} : { runLengthS }), ...(duell ? { regel: duell.welt, runLengthS: duell.plan.runde.dauerS } : {}) }), fb = createFrameBuilder();
  if (duell) stelleHin(world, duell);
  const eingaben = stuecke.flatMap((s) => s.eingaben), weg = new Map(stuecke.flatMap((s) => s.weg).map((w) => [w[0], w])), bis = stuecke.at(-1)?.bis ?? -1, namen = (l: readonly number[]): Button[] => l.map((i) => BUTTONS[i]!);
  let i = 0, abweichung = 0, ab: number | null = null;
  for (let tick = world.tick; tick <= bis; tick++) {
    const neu = eingaben[i]?.[0] === tick, e = neu ? eingaben[i++]! : eingaben[i - 1];
    const held = Object.fromEntries(BUTTONS.map((b, n) => [b, ((e?.[1] ?? 0) & (1 << n)) !== 0])) as Record<Button, boolean>;
    const { snapshot, events } = world.step(fb.next({ held, dpad: e?.[2] ?? 'N', stick: { x: e?.[3] ?? 0, y: e?.[4] ?? 0 }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, pressed: neu ? namen(e![5]) : [], released: neu ? namen(e![6]) : [], source: 'script' }, tick));
    duell?.schritt(events, snapshot);
    je?.(snapshot, events);
    const w = weg.get(tick), p = snapshot.skater.pos;
    if (!w) continue;
    const d = Math.hypot(p.x - w[1] / 100, p.y - w[2] / 100, p.z - w[3] / 100);
    abweichung = Math.max(abweichung, d);
    if (d > 0.05 && ab === null) ab = tick;
  }
  return { abweichung, ab };
}
