/**
 * src/app/debugHook.ts (integration): installs window.__codeSkater.debug (REQ-DEP-07, REQ-TST-02).
 * Imported only behind `if (import.meta.env.DEV)` with a dynamic import, so production bundles never
 * contain it. It forwards to the app (startRun, unlockAll, ready) and to the running session's
 * scripted driver (src/sim/debug.ts through src/app/session.ts): the first setInput() or step()
 * pauses real time and device input, and the sim then advances only through step(n).
 */

import type { CodeSkaterDebug } from '../core/debugApi';
import type { LevelId, RunMode } from '../core/types';
import type { LaufPlan } from '../turnier/typen';
import type { FilmLauf } from '../film/regie';
import type { RawTickInput } from '../input/types';
import type { UiActions } from '../ui/types';
import type { GameSession } from './session';

/** Ein aufgezeichneter Lauf, der im echten Spiel und in echter Zeit noch einmal gefahren wird (tools/nachfahrt.mjs). */
export type Nachfahrt = Window & { __nachfahrt?: { readonly seed: number; readonly krone: boolean; readonly trophaeen: number; taste(tick: number): RawTickInput } };

/** What the hook needs from the app (src/app/boot.ts). */
export interface DebugHost {
  readonly ready: boolean;
  startRun(level: LevelId, mode: RunMode, crazy?: boolean): Promise<void>;
  turnierLauf(plan: LaufPlan): Promise<void>;
  session(): GameSession | null;
  readonly story: UiActions['story'];
  film(): FilmLauf | null;
}

export function installDebugHook(api: CodeSkaterDebug): void {
  window.__codeSkater = { debug: api };
}

export function createDebugApi(host: DebugHost): CodeSkaterDebug {
  const live = (): GameSession => {
    const s = host.session();
    if (!s) throw new Error('code skater debug: no run in progress (call startRun first)');
    return s;
  };
  return {
    get ready() {
      return host.ready;
    },
    startRun: (level, mode, crazy = true) => host.startRun(level, mode, crazy),
    turnierLauf: (plan) => host.turnierLauf(plan),
    duell: () => live().duell,
    story: host.story,
    film: () => host.film(),
    setInput: (input) => live().debug.setInput(input),
    step: (ticks) => live().debug.step(ticks),
    snapshot: () => live().snapshot,
    teleport: (pos, dir, speed) => live().debug.teleport(pos, dir, speed),
    comboBanked: () => live().debug.comboBanked(),
    runScore: () => live().debug.runScore(),
    punkte: (n) => live().debug.punkte(n),
    fillSpecial: () => live().debug.fillSpecial(),
    wahn: (koenig) => live().debug.wahn(koenig),
    resume: () => live().debug.resume(),
  };
}
