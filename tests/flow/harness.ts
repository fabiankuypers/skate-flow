import type {WeltRegel} from '../../src/sim/types';
import { createFrameBuilder } from '../../src/input/frameBuilder';
import { BUTTONS, type Button, type DirOrNeutral, type RunMode, type SimSnapshot, type Vec3 } from '../../src/core/types';
import type { SimEvent } from '../../src/core/events';
import type { LevelDef } from '../../src/levels/types';
import { buildLevel } from '../../src/levels/builder';
import { createWorld, flowDebug } from '../../src/flow/world';

const cache = new Map<string, ReturnType<typeof buildLevel>>();

/** Die gebaute Karte, je Testlauf nur einmal. */
export function gebaut(def: LevelDef): ReturnType<typeof buildLevel> {
  let b = cache.get(def.id);
  if (!b) {
    b = buildLevel(def);
    cache.set(def.id, b);
  }
  return b;
}

/** Fahrer für Tests: echte Eingabebilder, ein Schritt je Tick. */
export class Rider {
  readonly world;
  private readonly fb = createFrameBuilder();
  readonly held: Record<Button, boolean>;
  dir: DirOrNeutral = 'N';
  events: SimEvent[] = [];
  log: SimSnapshot[] = [];
  /** Gehaltene Tasten je Tick, für die Wiedergabe im Browser. */
  inputs: { h: string; d: DirOrNeutral }[] = [];

  constructor(def: LevelDef, seed = 1, mode: RunMode = 'free',regel?:WeltRegel) {
    this.world = createWorld({ level: gebaut(def), mode, seed, regel,...(regel?{crazy:false}:{}),runLengthS: 100000 });
    this.held = {} as Record<Button, boolean>;
    for (const k of BUTTONS) this.held[k] = false;
  }

  get s(): SimSnapshot {
    return this.world.snapshot;
  }

  get k() {
    return this.s.skater;
  }

  get dbg() {
    return flowDebug(this.world)!;
  }

  // Wie die Sitzung beim Wechsel zur zweiten Turnierrunde.
  resetInput(): void {
    this.fb.reset();
  }

  at(pos: Vec3, dir: Vec3, speed: number): this {
    this.world.teleport(pos, dir, speed);
    return this;
  }

  tick(): SimSnapshot {
    this.inputs.push({ h: BUTTONS.filter((b) => this.held[b]).join(','), d: this.dir });
    const f = this.fb.next({ held: { ...this.held }, stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, dpad: this.dir, source: 'script' }, this.world.tick);
    const r = this.world.step(f);
    this.events.push(...r.events);
    this.log.push(r.snapshot);
    if (process.env.SPERRE) this.zeigeSperre();
    return r.snapshot;
  }

  private sperre: string | null = null;
  /** SPERRE=1: meldet jede Rail, die ihn aufhält oder ablenkt. */
  private zeigeSperre(): void {
    const id = this.dbg.sperreId, { pos: p, vel: v, state } = this.k;
    if (id && id !== this.sperre) console.log(`SPERRE ${id} ${p.x.toFixed(1)}/${p.z.toFixed(1)}/${p.y.toFixed(1)} v ${v.x.toFixed(1)}/${v.z.toFixed(1)}/${v.y.toFixed(1)} ${state}`);
    this.sperre = id;
  }

  run(s: number, each?: (r: Rider) => void): this {
    const n = Math.round(s * 120);
    for (let i = 0; i < n; i++) {
      each?.(this);
      this.tick();
    }
    return this;
  }

  until(cond: (r: Rider) => boolean, maxS = 10): boolean {
    for (let i = 0; i < maxS * 120; i++) {
      if (cond(this)) return true;
      this.tick();
    }
    return false;
  }

  press(b: Button): this {
    this.held[b] = true;
    return this;
  }

  release(b: Button): this {
    this.held[b] = false;
    return this;
  }

  /** Ein Tick gedrückt, dann los. */
  tap(b: Button, s = 0.05): this {
    this.press(b).run(s);
    return this.release(b);
  }

  ollie(charge = 0.2): this {
    return this.tap('ollie', charge);
  }

  names(): string[] {
    return this.s.combo?.names.slice() ?? [];
  }

  ev(type: SimEvent['type']): SimEvent[] {
    return this.events.filter((e) => e.type === type);
  }
}

export const N: Vec3 = { x: 0, y: 0, z: -1 };
export const S: Vec3 = { x: 0, y: 0, z: 1 };
export const E: Vec3 = { x: 1, y: 0, z: 0 };
export const W: Vec3 = { x: -1, y: 0, z: 0 };
