/**
 * src/audio/eventMap.ts (audio track): SimEvent -> synth voices (REQ-AUD-01). Pure: tests run it in
 * node. EVENT_VOICES has an entry for EVERY SimEvent type (the Record type makes a missing one a
 * compile error); an entry that returns [] is deliberately silent, and SILENT_EVENTS says why.
 * Continuous sounds (rolling, grind loop, wind) come from the snapshot in engine.update, not from here.
 */

import type { EventOf, SimEvent, SimEventType } from '../core/events';
import { maxSpeed, TUNING } from '../core/tuning';
import { wildesBrett } from '../data/bretter';
import { getTrick } from '../data/tricks';
import { clamp01, finite } from './synth';
import type { VoiceId, VoiceParams } from './voices';

/** "ui" plays on the UI bus, which keeps sounding while the game is paused; "signal" is the quiet bus for points and gaps. */
export type AudioBus = 'game' | 'ui' | 'signal';

export interface VoiceCall {
  readonly voice: VoiceId;
  readonly params?: VoiceParams;
  readonly bus?: AudioBus;
}

type Mapper<K extends SimEventType> = (e: EventOf<K>) => readonly VoiceCall[];
type EventVoiceTable = { readonly [K in SimEventType]: Mapper<K> };

const NONE: readonly VoiceCall[] = [];

function speed01(speed: number): number {
  return clamp01(finite(speed, 0) / Math.max(0.1, maxSpeed(false)));
}

/** Fallhöhe in Metern (Scheitel bis Aufsatz) zu 0..1: Hüpfer leise, 5 m satt. In der Rampe trägt die Rundung den Aufprall. */
export function fallStaerke(hoehe: number, rampe: boolean): number {
  return Math.pow(clamp01((finite(hoehe, 0) - 0.2) / 5), 0.65) * (rampe ? 0.6 : 1);
}

/** Bank size to 0..1: 100 points quiet, 100k points full. */
function bankIntensity(final: number): number {
  return clamp01((Math.log10(Math.max(1, finite(final, 0))) - 2) / 3);
}

/** Events that make no sound of their own, and why (tests check this list against the table). */
export const SILENT_EVENTS: Readonly<Partial<Record<SimEventType, string>>> = {
  stateChanged: 'state changes are heard through the events that caused them; only wallride and wallplant have no event of their own',
  speedTier: 'wind and rolling follow speedRatio continuously in update()',
  trickLand: 'the land / bank sounds cover it',
  elementAdded: 'the element sounds (pop, grind, manual, gap) cover it',
  comboUpdated: 'no sound per score update',
  lipEnd: 'the stall clack at lipStart is the lip sound; the exit is a pop or land',
  manualEnd: 'the exit is a pop, a land or a bail',
  specialEmptied: 'the bail that empties it already has a sound; a drain is quiet',
  pickup: 'letter and macguffin events carry the pickup sounds',
  runStart: 'the park music starting is the cue',
  pause: 'the app calls setPaused(); the pause menu plays its own UI sounds',
};

export const EVENT_VOICES: EventVoiceTable = {
  stateChanged: (e) => (e.to === 'Wallride' ? [{ voice: 'wandAn' }] : e.to === 'Wallplant' ? [{ voice: 'wandTritt' }] : NONE),
  push: () => (TUNING.AUDIO_PUSH_LEVEL > 0 ? [{ voice: 'push', params: { intensity: TUNING.AUDIO_PUSH_LEVEL } }] : NONE),
  pop: (e) => [{ voice: e.boneless ? 'boneless' : 'pop', params: { intensity: clamp01(finite(e.charge, 0)) } }],
  // Ab- und Aufsteigen: das Brett klackt in die Hand oder unter die Füße.
  walk: (e) => [{ voice: e.on === 'foot' ? 'flick' : 'fang', params: { intensity: e.on === 'foot' ? 0.8 : 1 } }],
  foot: (e) => (e.kind === 'doppel' ? [{ voice: 'doppelsprung', params: { intensity: e.strength } }] : [{ voice: 'schritt', params: { intensity: e.strength, variant: e.kind } }]),
  speedTier: () => NONE,
  trickStart: (e) => (e.category === 'flip' ? [{ voice: 'flick', params: { intensity: 0.7 } }] : NONE),
  trickLand: () => NONE,
  elementAdded: () => NONE,
  comboUpdated: () => NONE,
  comboBanked: (e) => [{ voice: 'comboBank', bus: 'signal', params: { intensity: bankIntensity(e.final), variant: e.quality } }],
  comboLost: () => [{ voice: 'comboLost', bus: 'signal' }],
  bail: (e) => [{ voice: 'bail', params: { intensity: speed01(e.speed) } }],
  land: (e) => [{ voice: 'land', params: { intensity: clamp01(speed01(e.speed) + (e.vert ? 0.25 : 0)), variant: e.quality === 'ok' ? 'ok' : 'clean' } }],
  grindStart: (e) => [{ voice: 'grindOn', params: { variant: e.railKind, intensity: speed01(e.speed) } }],
  grindSwitch: (e) => [{ voice: 'grindSwitch', params: { variant: e.railKind } }],
  grindEnd: (e) => (e.reason === 'bail' || e.reason === 'switch' || e.reason === 'lip' ? NONE : [{ voice: 'grindOff', params: { variant: e.railKind } }]),
  lipStart: () => [{ voice: 'lipStall' }],
  lipEnd: () => NONE,
  manualStart: () => [{ voice: 'manualSqueak' }],
  manualEnd: () => NONE,
  flatStart: (e) => [{ voice: getTrick(e.flatId).animMs !== undefined ? 'flick' : 'fang', params: { intensity: 0.8 } }],
  flatHop: (e) => [{ voice: e.clown ? 'hupe' : 'pogo', params: { intensity: 0.8 } }],
  wurf: (e) => (e.teil === 'weg' ? [{ voice: 'brettWeg' }] : [{ voice: 'brettDa', params: { variant: wildesBrett(e.nr)?.klang ?? 'holz' } }]),
  schlag: (e) => (e.teil === 'schwung' ? [{ voice: 'schwung' }] : e.was === 'wand' ? [{ voice: 'brettSchlag' }] : NONE),
  revert: () => [{ voice: 'revertScuff', params: { intensity: 0.8 } }],
  transfer: () => [{ voice: 'transfer' }],
  specialReady: () => [{ voice: 'specialReady', bus: 'signal' }],
  specialUsed: () => [{ voice: 'specialUsed', bus: 'signal' }],
  specialEmptied: () => NONE,
  gap: () => [{ voice: 'gap', bus: 'signal' }],
  letter: (e) => [{ voice: 'letter', bus: 'signal', params: { index: Math.max(0, e.collected.length - 1) } }],
  skateComplete: () => [{ voice: 'rausch', bus: 'signal' }],
  rushEnd: () => [{ voice: 'rauschEnde', bus: 'signal' }],
  schleuder: (e) => [{ voice: 'schleuder', params: { variant: e.kind } }],
  // Jeder Ring klingt höher als der davor: Der Flug spielt eine kleine Tonleiter.
  flugring: (e) => [{ voice: 'letter', bus: 'signal', params: { index: Math.min(4, Math.round((e.nr * 4) / Math.max(1, e.von - 1))) } }],
  schub: () => [{ voice: 'schub' }],
  draussen: () => [{ voice: 'platsch' }, { voice: 'comboLost', bus: 'signal' }],
  platsch: () => [{ voice: 'platsch' }, { voice: 'comboLost', bus: 'signal' }],
  slide: (e) => [{ voice: 'revertScuff', params: { intensity: 0.5 + 0.5 * speed01(e.speed) } }],
  // Krempel klingt je Ort anders: Die Tonmaschine nimmt dafür zuerst die Aufnahmen aus rummelBank.ts.
  beute: (e) => (e.art === 'krempel'
    ? [{ voice: 'krempel', params: { intensity: speed01(e.speed) } }]
    : [{ voice: 'stueck', bus: 'signal', params: { index: Math.max(0, Math.round(finite(e.kette, 1)) - 1) } }]),
  kiste: (e) => [{ voice: 'kiste', bus: 'signal' }, { voice: e.effekt, bus: 'signal' }],
  effektEnde: () => [{ voice: 'effektEnde', bus: 'signal' }],
  wahnStart: () => [{ voice: 'wahnStart' }],
  wahnEnde: () => [{ voice: 'wahnEnde', bus: 'signal' }],
  aufgabe: (e) => (e.stand === 'sieg' ? [{ voice: 'runde', bus: 'signal', params: { variant: e.neu ? 'amStueck' : 'normal' } }] : e.stand === 'halb' ? [{ voice: 'station', bus: 'signal', params: { index: 0 } }] : []),
  koenig: (e) => (e.stand === 'sieg' ? [{ voice: 'runde', bus: 'signal', params: { variant: 'amStueck' } }] : e.stand === 'halb' ? [{ voice: 'station', bus: 'signal', params: { index: 0 } }] : []),
  station: (e) => [{ voice: 'station', bus: 'signal', params: { index: Math.max(0, Math.round(finite(e.rest, 0))) } }],
  // Direkt danach kommt wahnStart: Die Fanfare ersetzt dessen tönenden Anlauf (die Tonmaschine reicht das weiter).
  runde: (e) => [{ voice: 'runde', bus: 'signal', params: { variant: e.amStueck ? 'amStueck' : 'normal' } }],
  macguffin: () => [{ voice: 'macguffin', bus: 'signal' }],
  pickup: () => NONE,
  npcTalk: () => [{ voice: 'uiToast', bus: 'ui' }],
  goalCompleted: () => [{ voice: 'goal', bus: 'signal' }],
  runStart: () => NONE,
  runTick: (e) => (e.secondsLeft > 0 && e.secondsLeft < TUNING.AUDIO_CLOCK_TICK_FROM_S ? [{ voice: 'clockTick', bus: 'signal', params: { index: e.secondsLeft } }] : NONE),
  runEnd: () => [{ voice: 'runEndHorn', bus: 'signal' }],
  pause: () => NONE,
  controllerConnected: () => [{ voice: 'uiConfirm', bus: 'ui' }],
  controllerDisconnected: () => [{ voice: 'uiError', bus: 'ui' }],
};

/** The voices one event plays (possibly none). */
export function voicesForEvent(e: SimEvent): readonly VoiceCall[] {
  const fn = EVENT_VOICES[e.type] as (ev: SimEvent) => readonly VoiceCall[];
  return fn(e);
}
