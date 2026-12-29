/**
 * src/sim/run.ts: der Lauf: Uhr, Buchstaben, Punkte und Ziele. Reine Daten, keine Geometrie.
 * Bei 0:00 bleibt die Uhr stehen; eine laufende Kombo darf zu Ende gefahren werden.
 */

import { TUNING } from '../core/tuning';
import { LETTERS, type LetterId, type LevelId, type RunMode, type RunView, type Vec3 } from '../core/types';
import type { GoalDef } from '../data/goals';
import type { BuiltLevel, TriggerSphere } from '../levels/types';

export interface RunState {
  readonly levelId: LevelId;
  readonly mode: RunMode;
  readonly clockS: number;
  /** Seconds since the clock hit 0 with a combo alive. */
  readonly overtimeS: number;
  readonly frozen: boolean;
  readonly ended: boolean;
  readonly score: number;
  readonly bestCombo: number;
  readonly letters: Readonly<Record<LetterId, boolean>>;
  readonly goalsCompleted: readonly string[];
  /** Verschiedene Gaps, die in diesem Lauf gelandet wurden. */
  readonly gapsDone: readonly string[];
}

export interface ClockStep {
  readonly run: RunState;
  /** The clock crossed 0 this tick. */
  readonly reachedZero: boolean;
  /** Whole seconds left when a new whole second was entered this tick (runTick event), else null. */
  readonly secondTick: number | null;
  /** Overtime cap reached this tick (force bail). */
  readonly overtimeExpired: boolean;
}

function noLetters(): Record<LetterId, boolean> {
  const r = {} as Record<LetterId, boolean>;
  for (const l of LETTERS) r[l] = false;
  return r;
}

export function createRun(level: BuiltLevel, mode: RunMode, lengthS: number): RunState {
  return {
    levelId: level.def.id,
    mode,
    clockS: Math.max(0, lengthS),
    overtimeS: 0,
    frozen: false,
    ended: false,
    score: 0,
    bestCombo: 0,
    letters: noLetters(),
    goalsCompleted: [],
    gapsDone: [],
  };
}

export function stepClock(run: RunState, dtS: number, inferenceHeld: boolean, comboAlive: boolean): ClockStep {
  if (run.ended) return { run, reachedZero: false, secondTick: null, overtimeExpired: false };
  if (run.clockS <= 0) {
    // Overtime only runs while a combo is alive at 0:00 (row 40).
    if (!comboAlive) return { run: { ...run, frozen: true }, reachedZero: false, secondTick: null, overtimeExpired: false };
    const overtimeS = run.overtimeS + dtS;
    const cap = TUNING.RUN_OVERTIME_MAX_S;
    // The epsilon absorbs the float sum of dt (120 x 1/120 is a hair under 1).
    const expired = run.overtimeS < cap - 1e-9 && overtimeS >= cap - 1e-9;
    return { run: { ...run, frozen: true, overtimeS }, reachedZero: false, secondTick: null, overtimeExpired: expired };
  }
  const step = inferenceHeld ? dtS / TUNING.INFERENCE_TIME_SCALE : dtS;
  // Round away float noise so 120 ticks of 1/120 s land exactly on whole seconds.
  const raw = run.clockS - step;
  const clockS = Math.max(0, Math.abs(raw - Math.round(raw)) < 1e-9 ? Math.round(raw) : raw);
  const before = Math.ceil(run.clockS - 1e-9);
  const after = Math.ceil(clockS - 1e-9);
  // `+ 0` turns the -0 of ceil(-1e-9) into 0 (JSON and deep-equal safe).
  const secondTick = after < before ? after + 0 : null;
  const reachedZero = clockS <= 0;
  return { run: { ...run, clockS, frozen: reachedZero }, reachedZero, secondTick, overtimeExpired: false };
}

/**
 * Triggers the collect point (feet + COLLECT_POINT_UP_M) or the feet (NPC talk) is inside this tick.
 * A TriggerSphere with radius 0 uses the live tuning radius, read at call time: COLLECT_RADIUS_M for
 * letters and MacGuffins, TALK_TRIGGER_M for NPC talk (so the dev panel slider works without a
 * rebuild); a non-zero radius is an authored override (NpcDef.talkRadius).
 */
export function triggersHit(triggers: readonly TriggerSphere[], feet: Vec3): readonly TriggerSphere[] {
  const collect = { x: feet.x, y: feet.y + TUNING.COLLECT_POINT_UP_M, z: feet.z };
  const out: TriggerSphere[] = [];
  for (const t of triggers) {
    const talk = t.kind === 'npcTalk';
    const r = t.radius > 0 ? t.radius : talk ? TUNING.TALK_TRIGGER_M : TUNING.COLLECT_RADIUS_M;
    const p = talk ? feet : collect;
    if (Math.hypot(p.x - t.center.x, p.y - t.center.y, p.z - t.center.z) <= r) out.push(t);
  }
  return out;
}

/** Fakten zu einer gelandeten Kombo. */
export interface BankedCombo {
  readonly final: number;
  readonly gapIds: readonly string[];
}

/** Ids der Ziele, die jetzt neu geschafft sind: nach einer gelandeten Kombo, einem Buchstaben oder am Ende. */
export function newGoals(goals: readonly GoalDef[], run: RunState, now: { readonly banked?: BankedCombo; readonly runEnded?: boolean }): readonly GoalDef[] {
  return goals.filter((g) => {
    if (run.goalsCompleted.includes(g.id)) return false;
    const c = g.condition;
    switch (c.kind) {
      case 'runScore':
        return now.runEnded === true && run.score >= c.points;
      case 'comboScore':
        return (now.banked?.final ?? 0) >= c.points;
      case 'letters':
        return LETTERS.every((l) => run.letters[l]);
      case 'gapsInCombo':
        return now.banked !== undefined && c.gapIds.every((id) => now.banked?.gapIds.includes(id));
      case 'differentGaps':
        return run.gapsDone.length >= c.count;
    }
  });
}

export function runView(run: RunState): RunView {
  return {
    levelId: run.levelId,
    mode: run.mode,
    clockS: Math.max(0, run.clockS),
    overtime: run.clockS <= 0 && !run.ended && run.overtimeS > 0,
    ended: run.ended,
    score: run.score,
    bestCombo: run.bestCombo,
    letters: { ...run.letters },
    macguffinCollected: false,
    goalsCompleted: [...run.goalsCompleted],
  };
}
