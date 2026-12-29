/**
 * tests/fixtures/input/script.ts (input track): helpers to drive the FrameBuilder tick by tick.
 * A Script feeds RawTickInput with held buttons, D-pad and stick; presses are derived from held
 * changes (the script path, like the debug hook) unless given explicitly.
 */

import { BUTTONS } from '../../../src/core/types';
import type { Button, ButtonState, DirOrNeutral, InputFrame, Vec2 } from '../../../src/core/types';
import { createFrameBuilder } from '../../../src/input/frameBuilder';
import type { RawTickInput } from '../../../src/input/types';

export function buttons(list: readonly Button[] = []): ButtonState {
  const r = {} as Record<Button, boolean>;
  for (const b of BUTTONS) r[b] = list.includes(b);
  return r;
}

export interface RawSpec {
  readonly held?: readonly Button[];
  readonly dpad?: DirOrNeutral;
  readonly stick?: Vec2;
  readonly pressed?: readonly Button[];
  readonly released?: readonly Button[];
}

export function raw(spec: RawSpec = {}): RawTickInput {
  return {
    held: buttons(spec.held),
    ...(spec.pressed ? { pressed: spec.pressed } : {}),
    ...(spec.released ? { released: spec.released } : {}),
    stick: spec.stick ?? { x: 0, y: 0 },
    look: { x: 0, y: 0 },
    lookDelta: { x: 0, y: 0 },
    dpad: spec.dpad ?? 'N',
    source: 'script',
  };
}

/** Speist den FrameBuilder Tick für Tick. */
export class Script {
  readonly builder = createFrameBuilder();
  tick = 0;
  readonly log: InputFrame[] = [];

  hold(n: number, spec: RawSpec = {}): this {
    for (let i = 0; i < n; i++) this.step(spec);
    return this;
  }

  step(spec: RawSpec = {}): InputFrame {
    const frame = this.builder.next(raw(spec), this.tick);
    this.log.push(frame);
    this.tick += 1;
    return frame;
  }

  get last(): InputFrame {
    const l = this.log[this.log.length - 1];
    if (!l) throw new Error('no frames yet');
    return l;
  }
}
