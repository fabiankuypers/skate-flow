/**
 * src/render/skater/poses.ts: Brettdrehung je Flip, Liste aller Haltungen, Maße der einfachen NPC-Figur (rig.ts, npc.ts).
 * Die Haltungen der Spielfigur stehen in haltung.ts.
 */

import { clamp, mulQuat } from '../../core/math';
import type { BaseTrickId, EnhancedFlipId, FlatId, FlipId, GrabId, GrindTypeId, LipId, PoseId, Quat, SpecialId, TweakedGrabId } from '../../core/types';

/** Knochen der einfachen NPC-Figur. */
export type BoneId =
  | 'hips' | 'spine' | 'chest' | 'neck' | 'head'
  | 'upperArmL' | 'lowerArmL' | 'upperArmR' | 'lowerArmR'
  | 'thighL' | 'shinL' | 'footL' | 'thighR' | 'shinR' | 'footR';

/** Maße der einfachen NPC-Figur (rig.ts). */
export const RIG = {
  hipY: 0.92,
  thigh: 0.42,
  shin: 0.42,
  ankle: 0.08,
  upperArm: 0.3,
  lowerArm: 0.28,
  deckHalfLength: 0.41,
  deckHalfWidth: 0.105,
  truckZ: 0.18,
} as const;

/** Rotation axes a flip spins the board around (REQ-SKT-04): roll = nose-tail axis, pitch = across, yaw = up. */
export interface FlipAxes {
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  /** Transient pitch, degrees (sin(PI x phase)): the hardflip stands up mid-trick without landing upside down. */
  readonly pitchWobble?: number;
  /** Erst ab dieser Phase dreht das Brett (späte Flips: vorher ein anderer Trick mit den Füßen). */
  readonly ab?: number;
}

export const HARDFLIP_PITCH_WOBBLE_DEG = 35;

/** Board rotation per flip, completing exactly at the trick's animMs (REQ-SKT-04). */
export const FLIP_AXES: Readonly<Record<FlipId, FlipAxes>> = {
  kickflip: { roll: 1, pitch: 0, yaw: 0 },
  heelflip: { roll: -1, pitch: 0, yaw: 0 },
  pop_shove_it: { roll: 0, pitch: 0, yaw: 0.5 },
  varial_kickflip: { roll: 1, pitch: 0, yaw: 0.5 },
  varial_heelflip: { roll: -1, pitch: 0, yaw: -0.5 },
  impossible: { roll: 0, pitch: 1, yaw: 0 },
  hardflip: { roll: 1, pitch: 0, yaw: -0.5, pitchWobble: HARDFLIP_PITCH_WOBBLE_DEG },
  inward_heelflip: { roll: -1, pitch: 0, yaw: 0.5, pitchWobble: HARDFLIP_PITCH_WOBBLE_DEG },
  sal_flip: { roll: 1, pitch: 0, yaw: -0.5 },
  ollie_north: { roll: 0, pitch: 0, yaw: 0, pitchWobble: 22 },
  fingerflip: { roll: 1, pitch: 0, yaw: 0, ab: 0.3 },
  ollie_airwalk: { roll: 0, pitch: 0, yaw: 0, pitchWobble: 14 },
};

/** Zweiter und dritter Druck. */
export const ENHANCED_FLIP_AXES: Readonly<Record<EnhancedFlipId, FlipAxes>> = {
  double_kickflip: { roll: 2, pitch: 0, yaw: 0 },
  triple_kickflip: { roll: 3, pitch: 0, yaw: 0 },
  double_heelflip: { roll: -2, pitch: 0, yaw: 0 },
  triple_heelflip: { roll: -3, pitch: 0, yaw: 0 },
  shove_it_360: { roll: 0, pitch: 0, yaw: 1 },
  shove_it_540: { roll: 0, pitch: 0, yaw: 1.5 },
  tre_flip: { roll: 1, pitch: 0, yaw: 1 },
  heelflip_360: { roll: -1, pitch: 0, yaw: -1 },
  double_impossible: { roll: 0, pitch: 2, yaw: 0 },
  triple_impossible: { roll: 0, pitch: 3, yaw: 0 },
  hardflip_360: { roll: 1, pitch: 0, yaw: -1, pitchWobble: HARDFLIP_PITCH_WOBBLE_DEG },
  inward_heelflip_360: { roll: -1, pitch: 0, yaw: 1, pitchWobble: HARDFLIP_PITCH_WOBBLE_DEG },
  sal_flip_360: { roll: 1, pitch: 0, yaw: -1 },
  north_back_foot: { roll: 1, pitch: 0, yaw: 0, pitchWobble: 22, ab: 0.45 },
  double_fingerflip: { roll: 2, pitch: 0, yaw: 0, ab: 0.24 },
  airwalk_late_shove: { roll: 0, pitch: 0, yaw: 0.5, pitchWobble: 14, ab: 0.5 },
};

export function flipAxesOf(flipId: FlipId | EnhancedFlipId): FlipAxes {
  return (FLIP_AXES as Record<string, FlipAxes>)[flipId] ?? ENHANCED_FLIP_AXES[flipId as EnhancedFlipId];
}

/** True when the deck leaves the horizontal plane end over end (the feet tuck higher for these). */
export function flipStandsUp(axes: FlipAxes): boolean {
  return axes.pitch !== 0 || (axes.pitchWobble ?? 0) !== 0;
}

export const GRAB_IDS: readonly GrabId[] = ['nosegrab', 'tailgrab', 'melon', 'indy', 'japan', 'madonna', 'benihana', 'airwalk'];
export const GRAB2_IDS: readonly TweakedGrabId[] = ['rocket_air', 'one_foot_tailgrab', 'method', 'stiffy', 'one_foot_japan', 'judo', 'sacktap', 'christ_air'];
/** Tricks an der Rampenkante. */
export const LIP_IDS: readonly LipId[] = ['axle_stall', 'invert', 'gymnast_plant', 'one_foot_invert', 'varial_invert', 'andrecht', 'switcheroo', 'eggplant', 'bs_boneless', 'fs_noseblunt', 'fs_nosepick', 'blunt_to_fakie', 'disaster', 'rock_to_fakie'];
const GRIND_IDS: readonly GrindTypeId[] = ['fifty_fifty', 'nosegrind', 'five_o', 'boardslide', 'lipslide', 'crooked', 'overcrook', 'feeble', 'smith', 'noseslide', 'tailslide', 'bluntslide', 'nosebluntslide', 'darkslide', 'crail_slide', 'willy', 'salad', 'hurricane', 'gpu_slide', 'handstand_grind', 'coffin_grind'];

/** Boneless: Ab hier (0..1 der Bewegung) steht der vordere Fuß wieder auf dem Brett. Haltung und Ton richten sich danach. */
export const BONELESS_FANG_PHASE = 0.8;

const MANUAL_SPECIAL_IDS: readonly SpecialId[] = ['context_window', 'coffin', 'clown_pogo', 'disco_headspin', 'armchair'];
/** Tricks mitten im Manual. */
export const FLAT_IDS: readonly FlatId[] = ['flat_handstand', 'flat_onefoot', 'flat_onefoot_nose', 'flat_pogo', 'flat_switch_pogo', 'flat_truckstand', 'flat_casper', 'flat_anti_casper', 'flat_rail', 'flat_spacewalk', 'flat_wrap', 'flat_fingerflip', 'flat_halfcab'];

/** Pose ids with the variants each accepts, for tests and the dev page. */
export const POSE_CATALOG: readonly { readonly pose: PoseId; readonly variants: readonly (BaseTrickId | null)[] }[] = [
  { pose: 'roll', variants: [null, 'layback_slide', 'caveman'] },
  { pose: 'push', variants: [null] },
  { pose: 'brake', variants: [null] },
  { pose: 'pump', variants: [null] },
  { pose: 'crouch', variants: [null, 'boneless'] },
  { pose: 'pop', variants: [null, 'boneless'] },
  { pose: 'air', variants: [null, 'boned_ollie', 'caveman'] },
  { pose: 'flip', variants: [...(Object.keys(FLIP_AXES) as FlipId[]), ...(Object.keys(ENHANCED_FLIP_AXES) as EnhancedFlipId[])] },
  { pose: 'grab', variants: [...GRAB_IDS, ...GRAB2_IDS] },
  { pose: 'special', variants: ['kernel_panic', 'token_overflow', 'inference_900ms', 'superman', 'backflip'] },
  { pose: 'grind', variants: GRIND_IDS },
  { pose: 'manual', variants: ['manual', ...MANUAL_SPECIAL_IDS, ...FLAT_IDS] },
  { pose: 'noseManual', variants: ['nose_manual', ...MANUAL_SPECIAL_IDS, ...FLAT_IDS] },
  { pose: 'lip', variants: [...LIP_IDS, 'post_stall', 'post_spin', 'post_handstand', 'post_onefoot', 'post_lsit'] },
  { pose: 'revert', variants: [null] },
  { pose: 'transfer', variants: [null] },
  { pose: 'wallride', variants: ['wallride'] },
  { pose: 'wallplant', variants: ['wallplant'] },
  { pose: 'walk', variants: [null] },
  { pose: 'walkJump', variants: [null, 'double_jump', 'back_tuck', 'wallflip'] },
  { pose: 'climb', variants: [null] },
  { pose: 'kante', variants: [null] },
  { pose: 'hang', variants: [null] },
  { pose: 'bail', variants: [null] },
  { pose: 'getup', variants: [null] },
];

function axisQuat(x: number, y: number, z: number, angle: number): Quat {
  const h = angle / 2;
  const s = Math.sin(h);
  return { x: x * s, y: y * s, z: z * s, w: Math.cos(h) };
}

/**
 * Board orientation relative to the body for a flip at phase 0..1: yaw about +y (skater frame), then pitch about +x,
 * then roll about the deck's own long axis (+z), each at turns x 2 PI x phase, so the rotation completes exactly when
 * phase reaches 1 (REQ-SKT-04). Every flip lands grip up.
 */
export function boardFlipRotation(flipId: FlipId | EnhancedFlipId, phase: number): Quat {
  const axes = flipAxesOf(flipId);
  const p = clamp(Number.isFinite(phase) ? phase : 0, 0, 1);
  const tau = Math.PI * 2;
  const wobble = ((axes.pitchWobble ?? 0) * Math.PI / 180) * Math.sin(Math.PI * p);
  const d = axes.ab === undefined ? p : clamp((p - axes.ab) / (1 - axes.ab), 0, 1);
  const qYaw = axisQuat(0, 1, 0, axes.yaw * tau * d);
  const qPitch = axisQuat(1, 0, 0, axes.pitch * tau * d + wobble);
  const qRoll = axisQuat(0, 0, 1, axes.roll * tau * d);
  return mulQuat(mulQuat(qYaw, qPitch), qRoll);
}
