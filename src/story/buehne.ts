/**
 * src/story/buehne.ts: eine eigene kleine Welt für die Vorführung einer Mission. Die Welt des Spielers bleibt dabei unberührt stehen.
 * Dieselbe Bühne benutzen das Spiel, dev/vorschau-packen.ts und tests/vorschau.test.ts, deshalb läuft die Fahrt überall gleich ab.
 */
import type { SimEvent } from '../core/events';
import { TUNING as T } from '../core/tuning';
import type { SimSnapshot } from '../core/types';
import { createWorld } from '../flow/world';
import { createFrameBuilder } from '../input/frameBuilder';
import type { RawTickInput } from '../input/types';
import type { BuiltLevel } from '../levels/types';
import type { WeltRegel } from '../sim/types';
import { TURNIER } from '../turnier/werte';
import { AuftragLauf, STORY_REGEL, type AuftragMeldung } from './auftrag';

/** Die Hausregel einer Mission: Was die Welt vom laufenden Auftrag wissen muss. */
export function missionsRegel(lauf: () => AuftragLauf | null): WeltRegel {
  return {
    ...STORY_REGEL,
    get fahrt() { const g = lauf(); return g?.platz ?? g?.turm ?? g?.unten ?? g?.oper ?? g?.spiel; },
    get schienenwahl() { return lauf()?.schienenwahl; },
    get ohneManual() { return lauf()?.ohneManual ?? false; },
    get flipGerade() { return lauf()?.flipGerade ?? false; },
    get ohneSchleudern() { return lauf()?.ohneSchleudern ?? false; },
    get sicher() { return lauf()?.balanceRuht ?? false; },
    get werk() { return lauf()!.werk; },
    zaehlt: (_t, p) => lauf()?.zaehlt(p) ?? true,
    wasser: () => lauf()?.pegel ?? null,
    watenM: TURNIER.WATEN_M,
    trocken: () => lauf()!.start,
  };
}

export class Buehne {
  readonly lauf: AuftragLauf;
  readonly world: ReturnType<typeof createWorld>;
  prev: SimSnapshot | null = null;
  curr: SimSnapshot;
  private readonly tasten = createFrameBuilder();

  constructor(level: BuiltLevel, nr: number) {
    this.lauf = new AuftragLauf(nr);
    this.world = createWorld({ level, mode: 'free', seed: 1, crazy: false, runLengthS: T.INT_FREE_SKATE_LENGTH_S, regel: missionsRegel(() => this.lauf) });
    this.anStart();
    this.curr = this.world.snapshot;
  }
  schritt(raw: RawTickInput): { events: readonly SimEvent[]; meldungen: readonly AuftragMeldung[] } {
    const { events, snapshot } = this.world.step(this.tasten.next(raw, this.world.tick));
    this.prev = this.curr;
    this.curr = snapshot;
    const meldungen = this.lauf.schritt(events, snapshot);
    if (meldungen.some((m) => m.art === 'wechsel')) this.anStart();
    return { events, meldungen };
  }
  private anStart(): void {
    const { pos, dir } = this.lauf.start;
    this.tasten.reset();
    this.world.teleport(pos, dir, T.STORY_TEMPO);
    this.prev = null;
    this.curr = this.world.snapshot;
  }
}
