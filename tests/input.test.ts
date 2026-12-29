/** tests/input.test.ts: acht Richtungen, Richtungsverlauf, Eingabebilder. */

import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/core/tuning';
import { DIR8 } from '../src/core/types';
import type { Button, Dir8, DirOrNeutral, InputFrame } from '../src/core/types';
import { analogAxis, combineDir, dir8FromDpad, dir8FromStick, dirParts, dirToAxis } from '../src/input/dir8';
import { createFrameBuilder } from '../src/input/frameBuilder';
import { raw, Script } from './fixtures/input/script';

const deg = (d: number): { x: number; y: number } => ({ x: Math.sin((d * Math.PI) / 180), y: Math.cos((d * Math.PI) / 180) });

/** Hold dir for n ticks then neutral for gap ticks. */
function tap(s: Script, dir: DirOrNeutral, n: number, gap = 0, held: readonly Button[] = []): Script {
  s.hold(n, { dpad: dir, held });
  if (gap > 0) s.hold(gap, { held });
  return s;
}

describe('Dir8 (REQ-INP-02)', () => {
  it('maps 16 stick angles (sector centres and both sides of every boundary) to the expected Dir8', () => {
    DIR8.forEach((d, i) => {
      const next = DIR8[(i + 1) % 8] as Dir8;
      expect(dir8FromStick(deg(i * 45)), `centre ${i * 45}`).toBe(d);
      expect(dir8FromStick(deg(i * 45 + 22.5 - 0.01)), `just before ${i * 45 + 22.5}`).toBe(d);
      expect(dir8FromStick(deg(i * 45 + 22.5 + 0.01)), `just after ${i * 45 + 22.5}`).toBe(next);
    });
    // Just counter-clockwise of up is still U; the -22.5 boundary belongs to U (clockwise-next of UL).
    expect(dir8FromStick(deg(-22.5 + 0.01))).toBe('U');
    expect(dir8FromStick(deg(-22.5 - 0.01))).toBe('UL');
  });

  it('applies the 0.35 radial deadzone (inclusive edge), also on diagonals', () => {
    expect(TUNING.STICK_DEADZONE).toBe(0.35);
    expect(dir8FromStick({ x: 0, y: 0.349 })).toBe('N');
    expect(dir8FromStick({ x: 0, y: 0.35 })).toBe('U');
    expect(dir8FromStick({ x: 0.24, y: 0.24 })).toBe('N'); // |v| 0.339
    expect(dir8FromStick({ x: 0.25, y: 0.25 })).toBe('UR'); // |v| 0.354
    expect(dir8FromStick({ x: 0, y: 0 })).toBe('N');
    expect(dir8FromStick({ x: Number.NaN, y: 0 })).toBe('N');
  });

  it('D-pad and stick give identical Dir8 for every direction; opposite D-pad presses cancel', () => {
    for (const d of DIR8) {
      const p = dirParts(d);
      expect(dir8FromDpad(p.up, p.down, p.left, p.right)).toBe(d);
      expect(dir8FromStick(dirToAxis(d))).toBe(d);
    }
    expect(dir8FromDpad(true, true, false, false)).toBe('N');
    expect(dir8FromDpad(true, true, false, true)).toBe('R');
    expect(dir8FromDpad(false, false, true, true)).toBe('N');
  });

  it('D-pad and stick produce identical frames: same dir, same ring, same press directions', () => {
    const run = (useDpad: boolean): InputFrame[] => {
      const b = createFrameBuilder();
      const frames: InputFrame[] = [];
      let t = 0;
      for (const d of ['U', 'N', 'D', 'DL', 'N', 'R'] as const) {
        for (let i = 0; i < 6; i++) {
          const spec = useDpad ? { dpad: d } : { stick: dirToAxis(d) };
          frames.push(b.next(raw({ ...spec, held: i === 4 ? ['flip'] : [] }), t++));
        }
      }
      return frames;
    };
    const a = run(true);
    const b = run(false);
    expect(a.map((f) => f.dir)).toEqual(b.map((f) => f.dir));
    expect(a.map((f) => f.dirHistory)).toEqual(b.map((f) => f.dirHistory));
    expect(a.map((f) => f.pressHistory)).toEqual(b.map((f) => f.pressHistory));
  });

  it('the D-pad wins over the stick; dirAxis rescales the stick past the deadzone', () => {
    expect(combineDir('L', 'U')).toBe('L');
    expect(combineDir('N', 'U')).toBe('U');
    const f = createFrameBuilder().next(raw({ dpad: 'L', stick: { x: 0, y: 1 } }), 0);
    expect(f.dir).toBe('L');
    expect(f.stickDir).toBe('U');
    expect(f.dirAxis).toEqual({ x: -1, y: 0 });
    expect(analogAxis({ x: 0, y: 0.35 }, 'N').y).toBeCloseTo(0, 9);
    expect(analogAxis({ x: 0, y: 1 }, 'N').y).toBeCloseTo(1, 9);
    expect(analogAxis({ x: 0, y: 0.675 }, 'N').y).toBeCloseTo(0.5, 9);
    expect(analogAxis({ x: 0.2, y: 0 }, 'N')).toEqual({ x: 0, y: 0 });
  });
});

describe('DirEnter ring and frames (REQ-INP-03, REQ-INP-17, REQ-TIM-02)', () => {
  it('Up, Neutral, Down yields two entries stamped in sim ticks (tEnter = began, tExit = left)', () => {
    const s = new Script();
    s.hold(5); // t0..4
    tap(s, 'U', 10, 4); // U t5..14, neutral t15..18
    tap(s, 'D', 6); // D t19..24
    const h = s.last.dirHistory;
    expect(h.map((e) => e.dir)).toEqual(['U', 'D']);
    expect(h[0]).toEqual({ id: 5, dir: 'U', tEnter: 5, tExit: 15, open: false });
    expect(h[1]).toEqual({ id: 19, dir: 'D', tEnter: 19, tExit: 24, open: true });
  });

  it('a direction held shorter than DIR_MIN_DWELL_TICKS never enters; the entry appears on its dwell tick', () => {
    const s = new Script();
    tap(s, 'U', 2, 2);
    expect(s.last.dirHistory).toEqual([]);
    s.hold(TUNING.DIR_MIN_DWELL_TICKS - 1, { dpad: 'R' });
    expect(s.last.dirHistory).toEqual([]);
    s.step({ dpad: 'R' });
    expect(s.last.dirHistory.map((e) => e.dir)).toEqual(['R']);
    expect(s.last.dirHistory[0]?.tEnter).toBe(4);
  });

  it('a fast rim sweep Up to Down records only the directions it dwelt on', () => {
    const s = new Script();
    s.hold(10, { stick: deg(0) });
    for (const a of [30, 55, 80, 105, 130, 155]) s.hold(1, { stick: deg(a) }); // 25 deg per tick
    s.hold(6, { stick: deg(180) });
    expect(s.last.dirHistory.map((e) => e.dir)).toEqual(['U', 'D']);
  });

  it('keeps at most DIR_RING_SIZE entries, oldest first', () => {
    const s = new Script();
    for (const d of ['U', 'R', 'D', 'L', 'U', 'R'] as const) tap(s, d, 4, 1);
    expect(s.last.dirHistory.map((e) => e.dir)).toEqual(['D', 'L', 'U', 'R']);
  });

  it('passes explicit edges through in order, duplicates kept (two presses in one frame)', () => {
    const b = createFrameBuilder();
    const f = b.next(raw({ held: [], pressed: ['flip', 'flip'], released: ['flip'] }), 0);
    expect(f.pressed).toEqual(['flip', 'flip']);
    expect(f.released).toEqual(['flip']);
    expect(f.pressHistory.map((p) => p.button)).toEqual(['flip', 'flip']);
  });

  it('derives edges from held changes when a script omits them', () => {
    const b = createFrameBuilder();
    b.next(raw({ held: ['grab'] }), 0);
    const f1 = b.next(raw({ held: ['grab', 'flip'] }), 1);
    const f2 = b.next(raw({ held: ['flip'] }), 2);
    expect(f1.pressed).toEqual(['flip']);
    expect(f2.released).toEqual(['grab']);
    expect(f2.pressed).toEqual([]);
  });

  it('recovers a release the edge queue lost (drained while paused): held went down, released says so', () => {
    const b = createFrameBuilder();
    b.next(raw({ held: ['ollie', 'grab'], pressed: ['ollie', 'grab'], released: [] }), 0);
    // Paused: the release edges were drained. The first tick after resume carries empty edge arrays.
    const f = b.next(raw({ held: [], pressed: [], released: [] }), 1);
    expect(f.released).toEqual(['ollie', 'grab']);
    expect(f.pressed).toEqual([]);
    // An edge that did arrive is not doubled.
    b.next(raw({ held: ['flip'], pressed: ['flip'], released: [] }), 2);
    expect(b.next(raw({ held: [], pressed: [], released: ['flip'] }), 3).released).toEqual(['flip']);
    // A press the queue lost is NOT invented (the resume button must not fire a trick).
    expect(b.next(raw({ held: ['grab'], pressed: [], released: [] }), 4).pressed).toEqual([]);
  });

  it('REQ-INP-07: a press records the Dir8 and the nollie modifier held at that tick', () => {
    const b = createFrameBuilder();
    b.next(raw({ dpad: 'L', held: ['nollie'] }), 0);
    const f = b.next(raw({ dpad: 'L', held: ['nollie', 'flip'] }), 1);
    expect(f.pressHistory.at(-1)).toEqual({ button: 'flip', tick: 1, dir: 'L', nollieHeld: true });
  });

  it('reset() forgets history', () => {
    const b = createFrameBuilder();
    b.next(raw({ dpad: 'U', held: ['flip'] }), 0);
    b.next(raw({ dpad: 'U' }), 1);
    b.next(raw({ dpad: 'U' }), 2);
    b.reset();
    expect(b.last).toBeNull();
    const f = b.next(raw({ held: ['flip'] }), 0);
    expect(f.dirHistory).toEqual([]);
    expect(f.pressed).toEqual(['flip']);
  });
});
