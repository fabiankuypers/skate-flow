/**
 * src/data/tricks.ts: the complete MVP trick catalog (SPEC §9.1 schema, DESIGN D.2 values). Frozen.
 *
 * - Only base tricks are authored. Switch, nollie and fakie variants are DERIVED ids (variantId),
 *   never authored (SPEC §9.1, REQ-DEG-03).
 * - Values that DESIGN's Locked numbers table makes tunable (grab / 50-50 / manual / lip / revert
 *   bases and hold rates, flip tiers and anims, enhanced bonuses, special hold rates, MacGuffin base)
 *   are getters that read TUNING live, so the dev panel changes scoring immediately. Values DESIGN
 *   gives only per trick (directional grind bases, special bases, special anims) are data here.
 * - Names that reference real marks are read from src/data/brands.ts (gpu_slide, MacGuffins).
 * - "gpu_slide" is DESIGN D.2's special grind, renamed from the chip-brand id (DESIGN §L CR-20).
 * - Neutral flip = Kickflip and neutral grab = Indy (M0 default: DESIGN leaves neutral Square /
 *   Circle open; logged in ARCHITECTURE.md decisions).
 */

import { TUNING } from '../core/tuning';
import type {
  AirTrickId, BaseTrickId, Dir8, DirOrNeutral, EnhancedFlipId, FlipId, GrabId, GrindTypeId, LipId,
  FlatId, MacGuffinId, ManualId, MoveId, SaltoId, SpecialId, TrickCategory, TrickVariantId, TweakedGrabId,
} from '../core/types';
import { BRANDS } from './brands';

/** SPEC §9.1 schema, plus the optional fields the systems need (all documented). */
export interface Trick {
  readonly id: BaseTrickId;
  /** Display name. For gpu_slide and MacGuffins use trickName(): it reads BRANDS. */
  readonly name: string;
  readonly category: TrickCategory;
  readonly input: {
    readonly button: 'flip' | 'grab' | 'grind' | 'ollie' | 'none';
    /** Direction held with the button; omitted = neutral. */
    readonly dir?: Dir8;
    /** Either of these directions (Boardslide / Lipslide: L or R, chosen by the toe-side rule). */
    readonly dirs?: readonly Dir8[];
    /** Two-direction sequence (specials, manuals). */
    readonly seq?: readonly [Dir8, Dir8];
  };
  readonly base: number;
  /** Points per second while held. */
  readonly holdRate?: number;
  /** Animation length that must finish before landing or snapping (REQ-SM-03). */
  readonly animMs?: number;
  /** Specials: only while glowing (REQ-INP-12). */
  readonly requiresSpecial?: boolean;
  /** "h" grind / lip, "v" manual (CR-02). */
  readonly balanceAxis?: 'h' | 'v';
  readonly reqId: string;
  // ---- extensions (not in the SPEC §9.1 literal schema) ----
  /** Flip difficulty tier 1..4 (for enhanced flips: the tier of the plain flip). */
  readonly tier?: 1 | 2 | 3 | 4;
  /** Was der nächste schnelle Druck daraus macht. Ein doppelter Flip kann selbst noch einen dreifachen haben. */
  readonly enhancedId?: EnhancedFlipId | TweakedGrabId;
  /** On an enhanced flip or tweaked grab: the plain version. */
  readonly enhancedOf?: FlipId | GrabId;
  /** Specials: the state the input is parsed in (REQ-INP-10 P3). */
  readonly specialState?: 'Air' | 'Grind' | 'Manual';
  /** Held tricks accrue holdRate while held (grabs, holdable specials). */
  readonly holdable?: boolean;
  /** Minimum pose / hold before release counts (grabs 250 ms, 900ms Inference 900 ms). */
  readonly minHoldMs?: number;
  /** Rock to Fakie exits riding fakie. */
  readonly exitsFakie?: boolean;
  /** Boardslide = rail on the toe side at approach; Lipslide = heel side (REQ-GRD-06). */
  readonly side?: 'toe' | 'heel';
}

/** Punkte je Lufttrick wie im Original, wo Zahlen überliefert sind, sonst in derselben Größenordnung. */
const AIR_POINTS: Readonly<Record<FlipId | EnhancedFlipId | GrabId | TweakedGrabId, number>> = {
  kickflip: 100, double_kickflip: 500, triple_kickflip: 1000, heelflip: 100, double_heelflip: 500, triple_heelflip: 1000,
  pop_shove_it: 100, shove_it_360: 500, shove_it_540: 1000, varial_kickflip: 300, tre_flip: 550, varial_heelflip: 300, heelflip_360: 500,
  impossible: 150, double_impossible: 750, triple_impossible: 1500, hardflip: 300, hardflip_360: 500, inward_heelflip: 350, inward_heelflip_360: 500,
  sal_flip: 900, sal_flip_360: 1150, ollie_north: 169, north_back_foot: 1050, fingerflip: 700, double_fingerflip: 1000, ollie_airwalk: 500, airwalk_late_shove: 1050,
  nosegrab: 300, rocket_air: 400, tailgrab: 300, one_foot_tailgrab: 500, indy: 300, stiffy: 500, melon: 300, method: 400,
  japan: 350, one_foot_japan: 800, madonna: 750, judo: 1150, benihana: 300, sacktap: 1500, airwalk: 450, christ_air: 550,
};

function flipAnim(tier: 1 | 2 | 3 | 4): number {
  switch (tier) {
    case 1:
      return TUNING.FLIP_ANIM_MS_T1;
    case 2:
      return TUNING.FLIP_ANIM_MS_T2;
    case 3:
      return TUNING.FLIP_ANIM_MS_T3;
    case 4:
      return TUNING.FLIP_ANIM_MS_T4;
  }
}

/** dir als Paar: zweimal schnell dieselbe Richtung, dann Flip. */
function flip(id: FlipId, name: string, dir: Dir8 | readonly [Dir8, Dir8], tier: 1 | 2 | 3 | 4, enhancedId: EnhancedFlipId): Trick {
  return {
    id, name, category: 'flip', input: typeof dir === 'string' ? { button: 'flip', dir } : { button: 'flip', seq: dir }, tier, enhancedId, reqId: 'REQ-SCR-09', base: AIR_POINTS[id],
    get animMs() {
      return flipAnim(tier);
    },
  };
}

function enhancedFlip(id: EnhancedFlipId, name: string, of: FlipId, tier: 1 | 2 | 3 | 4, enhancedId?: EnhancedFlipId): Trick {
  return {
    id, name, category: 'flip', input: { button: 'flip' }, tier, enhancedOf: of, ...(enhancedId ? { enhancedId } : {}), reqId: 'REQ-SCR-11', base: AIR_POINTS[id],
    get animMs() {
      return flipAnim(tier) + TUNING.ENHANCED_ANIM_EXTRA_MS;
    },
  };
}

function grab(id: GrabId, name: string, dir: Dir8, enhancedId: TweakedGrabId): Trick {
  return {
    id, name, category: 'grab', input: { button: 'grab', dir }, holdable: true, enhancedId, reqId: 'REQ-SCR-09', base: AIR_POINTS[id],
    get holdRate() {
      return TUNING.HOLD_GRAB;
    },
    get minHoldMs() {
      return TUNING.GRAB_MIN_POSE_MS;
    },
  };
}

function zweit(id: TweakedGrabId, name: string, of: GrabId, dir: Dir8): Trick {
  return {
    id, name, category: 'grab', input: { button: 'grab', dir }, holdable: true, enhancedOf: of, reqId: 'REQ-SCR-11', base: AIR_POINTS[id],
    get holdRate() {
      return TUNING.HOLD_GRAB;
    },
    get minHoldMs() {
      return TUNING.GRAB_MIN_POSE_MS;
    },
  };
}

/** Directional grind: base is DESIGN D.2 data, hold rate is the tunable directional rate. */
function special(id: SpecialId, name: string, state: 'Air' | 'Grind' | 'Manual', button: 'flip' | 'grab' | 'grind', seq: readonly [Dir8, Dir8], base: number, animMs?: number): Trick {
  const t = { id, name, category: 'special', input: { button, seq }, base, requiresSpecial: true, specialState: state, reqId: 'REQ-SPC-06' } as const;
  // Griffe in der Luft hält man so lange wie die Grab-Taste, Flips laufen einmal ab.
  if (animMs !== undefined) return { ...t, animMs, ...(button === 'grab' ? { holdable: true } : {}) };
  return {
    ...t, holdable: true, balanceAxis: state === 'Grind' ? 'h' : 'v',
    get holdRate() {
      return TUNING.HOLD_SPECIAL;
    },
  };
}

function grind(id: GrindTypeId, name: string, base: number, input: Trick['input'], side?: 'toe' | 'heel'): Trick {
  return {
    id, name, category: 'grind', input, base, balanceAxis: 'h', reqId: 'REQ-SCR-09', ...(side ? { side } : {}),
    get holdRate() {
      return TUNING.HOLD_GRIND_DIRECTIONAL;
    },
  };
}

function lip(id: LipId, name: string, dir: Dir8 | undefined, exitsFakie: boolean, base = 450): Trick {
  return {
    id, name, category: 'lip', input: dir ? { button: 'grind', dir } : { button: 'grind' }, balanceAxis: 'h',
    reqId: 'REQ-LIP-01', ...(exitsFakie ? { exitsFakie } : {}),
    base,
    get holdRate() {
      return TUNING.HOLD_LIP;
    },
  };
}

function manual(id: ManualId, name: string, seq: readonly [Dir8, Dir8]): Trick {
  return {
    id, name, category: 'manual', input: { button: 'none', seq }, balanceAxis: 'v', reqId: 'REQ-MAN-01',
    base: 100,
    get holdRate() {
      return TUNING.HOLD_MANUAL;
    },
  };
}

/** Trick mitten im Manual. Mit animMs läuft er einmal ab, ohne wird er gehalten. */
function flat(id: FlatId, name: string, base: number, animMs?: number): Trick {
  return {
    id, name, category: 'manual', input: { button: 'none' }, balanceAxis: 'v', reqId: 'FLOW', base, ...(animMs !== undefined ? { animMs } : {}),
    get holdRate() {
      return TUNING.HOLD_MANUAL;
    },
  };
}

function move(id: MoveId, name: string, base: number): Trick {
  return { id, name, category: 'move', input: { button: 'none' }, base, reqId: 'FLOW' };
}

function macguffin(id: MacGuffinId, name: string): Trick {
  return {
    id, name, category: 'macguffin', input: { button: 'none' }, reqId: 'REQ-SCR-06',
    get base() {
      return TUNING.MACGUFFIN_BASE;
    },
  };
}

/** Dauer einer ganzen Körperdrehung zum Grab. */
const SALTO_MS = 560;

/** Every authored trick, keyed by id (DESIGN D.2). */
export const TRICKS: Readonly<Record<BaseTrickId, Trick>> = {
  // Flip-Tricks: Richtung und Flip, Belegung wie im Vorbild. Schneller zweiter und dritter Druck macht mehr daraus.
  kickflip: flip('kickflip', 'Kickflip', 'L', 1, 'double_kickflip'),
  heelflip: flip('heelflip', 'Heelflip', 'R', 1, 'double_heelflip'),
  pop_shove_it: flip('pop_shove_it', 'Pop Shove-It', 'D', 1, 'shove_it_360'),
  impossible: flip('impossible', 'Impossible', 'U', 2, 'double_impossible'),
  varial_kickflip: flip('varial_kickflip', 'Varial Kickflip', 'DL', 2, 'tre_flip'),
  varial_heelflip: flip('varial_heelflip', 'Varial Heelflip', 'DR', 2, 'heelflip_360'),
  hardflip: flip('hardflip', 'Hardflip', 'UL', 3, 'hardflip_360'),
  inward_heelflip: flip('inward_heelflip', 'Inward Heelflip', 'UR', 3, 'inward_heelflip_360'),
  // Zweimal dieselbe Richtung, dann Flip. Links und rechts sind im Original frei belegbar.
  sal_flip: flip('sal_flip', 'Sal Flip', ['U', 'U'], 4, 'sal_flip_360'),
  ollie_north: flip('ollie_north', 'Ollie North', ['D', 'D'], 3, 'north_back_foot'),
  fingerflip: flip('fingerflip', 'Fingerflip', ['L', 'L'], 4, 'double_fingerflip'),
  ollie_airwalk: flip('ollie_airwalk', 'Ollie Airwalk', ['R', 'R'], 4, 'airwalk_late_shove'),
  double_kickflip: enhancedFlip('double_kickflip', 'Double Kickflip', 'kickflip', 1, 'triple_kickflip'),
  triple_kickflip: enhancedFlip('triple_kickflip', 'Triple Kickflip', 'kickflip', 4),
  double_heelflip: enhancedFlip('double_heelflip', 'Double Heelflip', 'heelflip', 1, 'triple_heelflip'),
  triple_heelflip: enhancedFlip('triple_heelflip', 'Triple Heelflip', 'heelflip', 4),
  shove_it_360: enhancedFlip('shove_it_360', '360 Shove-It', 'pop_shove_it', 1, 'shove_it_540'),
  shove_it_540: enhancedFlip('shove_it_540', '540 Shove-It', 'pop_shove_it', 4),
  tre_flip: enhancedFlip('tre_flip', '360 Flip', 'varial_kickflip', 2),
  heelflip_360: enhancedFlip('heelflip_360', '360 Heelflip', 'varial_heelflip', 2),
  double_impossible: enhancedFlip('double_impossible', 'Double Impossible', 'impossible', 2, 'triple_impossible'),
  triple_impossible: enhancedFlip('triple_impossible', 'Triple Impossible', 'impossible', 4),
  hardflip_360: enhancedFlip('hardflip_360', '360 Hardflip', 'hardflip', 3),
  inward_heelflip_360: enhancedFlip('inward_heelflip_360', '360 Inward Heelflip', 'inward_heelflip', 3),
  sal_flip_360: enhancedFlip('sal_flip_360', '360 Sal Flip', 'sal_flip', 4),
  north_back_foot: enhancedFlip('north_back_foot', 'Ollie North Back Foot Flip', 'ollie_north', 4),
  double_fingerflip: enhancedFlip('double_fingerflip', 'Double Fingerflip', 'fingerflip', 4),
  airwalk_late_shove: enhancedFlip('airwalk_late_shove', 'Ollie Airwalk Late Shove-It', 'ollie_airwalk', 4),
  // Grab-Tricks: Richtung und Grab halten. Zweiter schneller Druck: die zweite Fassung.
  nosegrab: grab('nosegrab', 'Nosegrab', 'U', 'rocket_air'),
  tailgrab: grab('tailgrab', 'Tailgrab', 'D', 'one_foot_tailgrab'),
  melon: grab('melon', 'Melon', 'L', 'method'),
  indy: grab('indy', 'Indy', 'R', 'stiffy'),
  japan: grab('japan', 'Japan', 'UL', 'one_foot_japan'),
  madonna: grab('madonna', 'Madonna', 'UR', 'judo'),
  benihana: grab('benihana', 'Benihana', 'DL', 'sacktap'),
  airwalk: grab('airwalk', 'Airwalk', 'DR', 'christ_air'),
  rocket_air: zweit('rocket_air', 'Rocket Air', 'nosegrab', 'U'),
  one_foot_tailgrab: zweit('one_foot_tailgrab', 'One Foot Tailgrab', 'tailgrab', 'D'),
  method: zweit('method', 'Method', 'melon', 'L'),
  stiffy: zweit('stiffy', 'Stiffy', 'indy', 'R'),
  one_foot_japan: zweit('one_foot_japan', 'One Foot Japan', 'japan', 'UL'),
  judo: zweit('judo', 'Judo', 'madonna', 'UR'),
  sacktap: zweit('sacktap', 'Sacktap', 'benihana', 'DL'),
  christ_air: zweit('christ_air', 'Christ Air', 'airwalk', 'DR'),
  // Grinds (Triangle + Dir8), balance axis h.
  fifty_fifty: {
    id: 'fifty_fifty', name: '50-50', category: 'grind', input: { button: 'grind' }, balanceAxis: 'h', reqId: 'REQ-SCR-09',
    get base() {
      return TUNING.BASE_FIFTY_FIFTY;
    },
    get holdRate() {
      return TUNING.HOLD_FIFTY_FIFTY;
    },
  },
  nosegrind: grind('nosegrind', 'Nosegrind', 100, { button: 'grind', dir: 'U' }),
  five_o: grind('five_o', '5-0', 100, { button: 'grind', dir: 'D' }),
  boardslide: grind('boardslide', 'Boardslide', 200, { button: 'grind', dirs: ['L', 'R'] }, 'toe'),
  lipslide: grind('lipslide', 'Lipslide', 200, { button: 'grind', dirs: ['L', 'R'] }, 'heel'),
  crooked: grind('crooked', 'Crooked', 125, { button: 'grind', dir: 'UL' }),
  overcrook: grind('overcrook', 'Overcrook', 125, { button: 'grind', dir: 'UR' }),
  feeble: grind('feeble', 'Feeble', 125, { button: 'grind', dir: 'DL' }),
  smith: grind('smith', 'Smith', 125, { button: 'grind', dir: 'DR' }),
  noseslide: grind('noseslide', 'Noseslide', 150, { button: 'grind', dirs: ['L', 'R'] }),
  tailslide: grind('tailslide', 'Tailslide', 150, { button: 'grind', dirs: ['L', 'R'] }),
  // Zweimal dieselbe Richtung vor der Taste, oder auf der Schiene über Tastenfolgen (GRIND_FOLGE).
  bluntslide: grind('bluntslide', 'Bluntslide', 250, { button: 'grind', seq: ['D', 'D'] }),
  nosebluntslide: grind('nosebluntslide', 'Nosebluntslide', 250, { button: 'grind', seq: ['U', 'U'] }),
  crail_slide: grind('crail_slide', 'Crail Slide', 300, { button: 'grind', seq: ['UR', 'UR'] }),
  willy: grind('willy', 'Willy Grind', 250, { button: 'grind', seq: ['UL', 'UL'] }),
  salad: grind('salad', 'Salad Grind', 250, { button: 'grind', seq: ['DR', 'DR'] }),
  hurricane: grind('hurricane', 'Hurricane', 300, { button: 'grind', seq: ['DL', 'DL'] }),
  darkslide: grind('darkslide', 'Darkslide', 400, { button: 'flip' }),
  // Lips (MVP, CR-13): Triangle at coping.
  axle_stall: lip('axle_stall', 'Axle Stall', undefined, false, 400),
  invert: lip('invert', 'Invert', 'D', false, 500),
  gymnast_plant: lip('gymnast_plant', 'Gymnast Plant', 'DL', false, 575),
  one_foot_invert: lip('one_foot_invert', 'One Foot Invert', 'DR', false, 500),
  varial_invert: lip('varial_invert', 'Varial Invert to Fakie', 'L', true, 450),
  bs_boneless: lip('bs_boneless', 'BS Boneless', 'R', false, 550),
  fs_noseblunt: lip('fs_noseblunt', 'FS Noseblunt', 'U', false, 550),
  andrecht: lip('andrecht', 'Andrecht Invert', 'UL', false, 550),
  switcheroo: lip('switcheroo', 'The Switcheroo', 'UR', false, 600),
  // Nur über den Wechsel an der Lippe (LIP_FOLGE).
  disaster: lip('disaster', 'Disaster', undefined, false, 600),
  blunt_to_fakie: lip('blunt_to_fakie', 'Blunt to Fakie', undefined, true, 500),
  eggplant: lip('eggplant', 'Eggplant', undefined, false, 550),
  fs_nosepick: lip('fs_nosepick', 'FS Nosepick', undefined, false, 550),
  post_stall: lip('post_stall', 'Post Stall', undefined, false),
  post_spin: { ...lip('post_spin', 'Natas Spin', undefined, false), base: 1000 },
  // Im Natas Spin zweimal dieselbe Taste (POST_DOPPELT), Namen und Punkte: recherche/10-tricks-combo.md.
  post_handstand: { ...lip('post_handstand', 'Handstand Spin', undefined, false), base: 300 },
  post_onefoot: { ...lip('post_onefoot', 'One Foot Spin', undefined, false), base: 300 },
  post_lsit: { ...lip('post_lsit', 'L Spin', undefined, false), base: 300 },
  rock_to_fakie: lip('rock_to_fakie', 'Rock to Fakie', undefined, true, 500),
  // Manuals (balance axis v).
  manual: manual('manual', 'Manual', ['U', 'D']),
  nose_manual: manual('nose_manual', 'Nose Manual', ['D', 'U']),
  // Mitten im Manual (FLAT_FOLGE), Namen, Tasten und Punkte: recherche/10-tricks-combo.md.
  flat_pogo: flat('flat_pogo', 'Pogo', 750),
  flat_switch_pogo: flat('flat_switch_pogo', 'Switch Foot Pogo', 800),
  flat_handstand: flat('flat_handstand', 'Handstand', 1100),
  flat_onefoot: flat('flat_onefoot', 'One Foot Manual', 1050),
  flat_onefoot_nose: flat('flat_onefoot_nose', 'One Foot Nose Manual', 1050),
  flat_casper: flat('flat_casper', 'Casper', 1100),
  flat_anti_casper: flat('flat_anti_casper', 'Anti Casper', 1100),
  flat_rail: flat('flat_rail', 'To Rail', 1050),
  flat_truckstand: flat('flat_truckstand', 'Truckstand', 800),
  flat_spacewalk: flat('flat_spacewalk', 'Spacewalk', 1200),
  flat_wrap: flat('flat_wrap', 'Wrap Around', 750, 640),
  flat_fingerflip: flat('flat_fingerflip', '360 Fingerflip', 750, 620),
  flat_halfcab: flat('flat_halfcab', 'Half Cab Impossible', 750, 680),
  // Zweimal Flip in einer Haltung (FLAT_FLIP): Das Brett dreht sich einmal, die Haltung bleibt.
  flat_handflip: flat('flat_handflip', 'Handflip', 800, 500),
  flat_casper_flip: flat('flat_casper_flip', 'Casper Flip', 700, 460),
  flat_anti_casper_flip: flat('flat_anti_casper_flip', 'Anti Casper Flip', 700, 460),
  flat_rail_flip: flat('flat_rail_flip', 'Rail Flip', 700, 460),
  flat_truckstand_flip: flat('flat_truckstand_flip', 'Truckstand Flip', 700, 480),
  flat_half_wrap: flat('flat_half_wrap', 'Half Wrap Truck Transfer', 750, 520),
  // Revert (R2 on a vert landing, CR-04).
  revert: {
    id: 'revert', name: 'Revert', category: 'revert', input: { button: 'none' }, reqId: 'REQ-REV-01',
    get base() {
      return TUNING.BASE_REVERT;
    },
  },
  // Bewegungen, die selbst zählen.
  ollie: move('ollie', 'Ollie', 75),
  boneless: move('boneless', 'Boneless', 250),
  layback_slide: move('layback_slide', 'Layback Slide', 200),
  schleuder: move('schleuder', 'Raketenstart', 500),
  randtor: move('randtor', 'Portalgrind', 500),
  luftballon: move('luftballon', 'Luftballonflug', 3000),
  walflug: move('walflug', 'Vom Wal verschluckt', 3000),
  padelball: move('padelball', 'Padelball', 3000),
  entenrutsche: move('entenrutsche', 'Entenrutsche', 3000),
  boned_ollie: move('boned_ollie', 'Boned Ollie', 100),
  pivot: move('pivot', 'Pivot', 100),
  wallride: move('wallride', 'Wallride', 200),
  wallplant: move('wallplant', 'Wallplant', 750),
  spine_transfer: move('spine_transfer', 'Spine Transfer', 250),
  ramp_transfer: move('ramp_transfer', 'Ramp Transfer', 500),
  body_frontflip: { ...move('body_frontflip', 'Frontflip', 1000), animMs: SALTO_MS },
  body_backflip: { ...move('body_backflip', 'Backflip', 1000), animMs: SALTO_MS },
  body_roll_l: { ...move('body_roll_l', 'FS Roll', 1000), animMs: SALTO_MS },
  body_roll_r: { ...move('body_roll_r', 'BS Roll', 1000), animMs: SALTO_MS },
  hip_transfer: move('hip_transfer', 'Hip Transfer', 250),
  acid_drop: move('acid_drop', 'Acid Drop', 250),
  caveman: move('caveman', 'Caveman', 200),
  // Zu Fuß: zweiter Sprung im Lauf nach vorn, aus dem Stand nach hinten; aus dem Wandlauf ein Rückwärtssalto von der Wand weg.
  double_jump: move('double_jump', 'Front Tuck', 250),
  back_tuck: move('back_tuck', 'Back Tuck', 250),
  wallflip: move('wallflip', 'Wallflip', 500),
  // Specials: nur bei voller Leiste, zwei Richtungen und eine Taste. Jeder bringt mindestens doppelt so viel wie der beste normale Trick (1500).
  kernel_panic: special('kernel_panic', 'McTwist', 'Air', 'grab', ['U', 'D'], 5000, 640),
  inference_900ms: special('inference_900ms', 'The 900', 'Air', 'grab', ['D', 'U'], 9000, 760),
  superman: special('superman', 'Superman', 'Air', 'grab', ['L', 'R'], 4500, 640),
  token_overflow: special('token_overflow', 'Kickflip Underflip', 'Air', 'flip', ['L', 'R'], 4000, 560),
  backflip: special('backflip', 'Kickflip Backflip', 'Air', 'flip', ['D', 'U'], 5000, 640),
  gpu_slide: special('gpu_slide', 'Tailblock Slide', 'Grind', 'grind', ['U', 'D'], 3000),
  handstand_grind: special('handstand_grind', 'Handstand Grind', 'Grind', 'grind', ['D', 'U'], 3000),
  coffin_grind: special('coffin_grind', 'Coffin Grind', 'Grind', 'grind', ['L', 'R'], 3000),
  clown_pogo: special('clown_pogo', 'Clown Pogo', 'Manual', 'grab', ['L', 'R'], 5000),
  disco_headspin: special('disco_headspin', 'Disco Headspin', 'Manual', 'grind', ['R', 'L'], 4500),
  armchair: special('armchair', 'Armchair Cruise', 'Manual', 'flip', ['R', 'L'], 4000),
  coffin: special('coffin', 'Coffin', 'Manual', 'grab', ['R', 'L'], 3000),
  context_window: special('context_window', 'Airplane', 'Manual', 'grind', ['L', 'R'], 3000),
  // MacGuffins (never degrade, once per career).
  secret_laptop: macguffin('secret_laptop', 'Laptop'),
  secret_drive: macguffin('secret_drive', 'Drive'),
};

export const TRICK_LIST: readonly Trick[] = Object.values(TRICKS);
export const SPECIALS: readonly Trick[] = TRICK_LIST.filter((t) => t.category === 'special');

export function getTrick(id: BaseTrickId): Trick {
  return TRICKS[id];
}

/** Flip-Taste und Richtung. Ohne Richtung: Kickflip. */
export const FLIP_BY_DIR: Readonly<Record<DirOrNeutral, FlipId>> = {
  N: 'kickflip', L: 'kickflip', R: 'heelflip', U: 'impossible', D: 'pop_shove_it',
  DL: 'varial_kickflip', DR: 'varial_heelflip', UL: 'hardflip', UR: 'inward_heelflip',
};
/** Zweimal schnell dieselbe Richtung, dann Flip. */
export const FLIP_DOPPELT: Readonly<Partial<Record<Dir8, FlipId>>> = { U: 'sal_flip', D: 'ollie_north', L: 'fingerflip', R: 'ollie_airwalk' };

/** Grab-Taste und Richtung. Ohne Richtung: Indy. */
export const GRAB_BY_DIR: Readonly<Record<DirOrNeutral, GrabId>> = {
  N: 'indy', U: 'nosegrab', D: 'tailgrab', L: 'melon', R: 'indy',
  UL: 'japan', UR: 'madonna', DL: 'benihana', DR: 'airwalk',
};
/** Zweimal schnell dieselbe Richtung zum Grab: Vorne ein Vorwärtssalto, hinten ein Rückwärtssalto, seitlich eine Rolle. */
export const SALTO_DOPPELT: Readonly<Partial<Record<Dir8, SaltoId>>> = { U: 'body_frontflip', D: 'body_backflip', L: 'body_roll_l', R: 'body_roll_r' };

/** Triangle + Dir8; "slide" = L or R, resolved by grindTypeFromDir's toe-side rule (REQ-GRD-06). */
export const GRIND_BY_DIR: Readonly<Record<DirOrNeutral, GrindTypeId | 'slide'>> = {
  N: 'fifty_fifty', U: 'nosegrind', D: 'five_o', L: 'slide', R: 'slide',
  UL: 'crooked', UR: 'overcrook', DL: 'feeble', DR: 'smith',
};

/** Zweimal schnell dieselbe Richtung, dann Grind: die großen Fassungen. */
export const GRIND_DOPPELT: Readonly<Partial<Record<Dir8, GrindTypeId>>> = {
  U: 'nosebluntslide', D: 'bluntslide', UL: 'willy', UR: 'crail_slide', DL: 'hurricane', DR: 'salad',
};

export type GrindTaste = 'flip' | 'grab' | 'grind';
/**
 * Wechsel mitten im Grind: zwei Tasten schnell nacheinander, gleiche oder verschiedene. Je Folge zwei Tricks im Wechsel, damit auch
 * dieselbe Folge noch einmal etwas Neues zeigt.
 */
export const GRIND_FOLGE: Readonly<Record<GrindTaste, Readonly<Record<GrindTaste, readonly [GrindTypeId, GrindTypeId]>>>> = {
  flip: { flip: ['darkslide', 'bluntslide'], grab: ['willy', 'crooked'], grind: ['salad', 'five_o'] },
  grab: { grab: ['crail_slide', 'tailslide'], flip: ['hurricane', 'feeble'], grind: ['nosebluntslide', 'nosegrind'] },
  grind: { grind: ['bluntslide', 'noseslide'], flip: ['noseslide', 'overcrook'], grab: ['tailslide', 'smith'] },
};
export function grindFolge(erste: GrindTaste, zweite: GrindTaste, jetzt: GrindTypeId): GrindTypeId {
  const [a, b] = GRIND_FOLGE[erste][zweite];
  return a === jetzt ? b : a;
}

/**
 * Mitten im Manual: zwei Tasten schnell nacheinander, wie im Vorbild. Dieselbe Folge noch einmal gibt den zweiten Trick, damit immer etwas
 * Neues kommt. Im Nose Manual heißen zwei davon anders (flatFolge). Links, rechts, Flip gibt den Spacewalk.
 */
export const FLAT_FOLGE: Readonly<Record<GrindTaste, Readonly<Record<GrindTaste, readonly [FlatId, FlatId]>>>> = {
  grab: { grab: ['flat_handstand', 'flat_onefoot'], flip: ['flat_rail', 'flat_truckstand'], grind: ['flat_onefoot', 'flat_handstand'] },
  flip: { flip: ['flat_fingerflip', 'flat_wrap'], grab: ['flat_anti_casper', 'flat_casper'], grind: ['flat_casper', 'flat_anti_casper'] },
  grind: { grind: ['flat_pogo', 'flat_switch_pogo'], flip: ['flat_truckstand', 'flat_rail'], grab: ['flat_switch_pogo', 'flat_pogo'] },
};
const AUF_DER_NOSE: Readonly<Partial<Record<FlatId, FlatId>>> = { flat_onefoot: 'flat_onefoot_nose', flat_fingerflip: 'flat_halfcab' };
export function flatFolge(erste: GrindTaste, zweite: GrindTaste, zuletzt: FlatId | null, nose: boolean): FlatId {
  const [a, b] = FLAT_FOLGE[erste][zweite].map((id) => (nose ? AUF_DER_NOSE[id] ?? id : id)) as [FlatId, FlatId];
  return a === zuletzt ? b : a;
}
/**
 * Zweimal Flip mitten in einer gehaltenen Haltung, wie im Vorbild: Er bleibt, wie er steht, und das Brett dreht sich einmal herum.
 * brett = so dreht es sich dabei. Ohne Eintrag (Fingerflip, Specials) gilt FLAT_FOLGE.
 */
export const FLAT_FLIP: Readonly<Partial<Record<BaseTrickId, { readonly id: FlatId; readonly brett: FlipId }>>> = {
  flat_handstand: { id: 'flat_handflip', brett: 'kickflip' },
  flat_casper: { id: 'flat_casper_flip', brett: 'heelflip' },
  flat_anti_casper: { id: 'flat_anti_casper_flip', brett: 'kickflip' },
  flat_rail: { id: 'flat_rail_flip', brett: 'kickflip' },
  flat_truckstand: { id: 'flat_truckstand_flip', brett: 'kickflip' },
  flat_pogo: { id: 'flat_wrap', brett: 'kickflip' },
  flat_switch_pogo: { id: 'flat_half_wrap', brett: 'heelflip' },
  flat_onefoot: { id: 'flat_halfcab', brett: 'impossible' },
  flat_onefoot_nose: { id: 'flat_fingerflip', brett: 'fingerflip' },
  flat_spacewalk: { id: 'flat_fingerflip', brett: 'fingerflip' },
};
/** Dabei stehen die Rollen nicht auf dem Boden: Das Brett bremst bis zum Stand, und er balanciert auf der Stelle weiter. */
export const STEHT_IM_FLAT: ReadonlySet<BaseTrickId> = new Set<BaseTrickId>(['flat_pogo', 'flat_switch_pogo', 'flat_casper', 'flat_anti_casper', 'flat_rail', 'flat_truckstand', 'clown_pogo']);
/** Diese hüpfen im Takt F_FLAT_TAKT_MS. */
export const HUEPFT: ReadonlySet<BaseTrickId> = new Set<BaseTrickId>(['flat_pogo', 'flat_switch_pogo', 'clown_pogo']);

/** Natas Spin auf dem Pfosten: zweimal dieselbe Taste. Kreis, Quadrat, Dreieck, auf der Tastatur B, C und V. */
export const POST_DOPPELT: Readonly<Record<GrindTaste, LipId>> = { grab: 'post_handstand', flip: 'post_onefoot', grind: 'post_lsit' };

/** Liptrick nach der Richtung, beim Ansetzen und beim Wechseln. */
export const LIP_BY_DIR: Readonly<Record<DirOrNeutral, LipId>> = {
  N: 'axle_stall', D: 'invert', DL: 'gymnast_plant', DR: 'one_foot_invert', L: 'varial_invert', R: 'bs_boneless', U: 'fs_noseblunt', UL: 'andrecht', UR: 'switcheroo',
};
export function lipFromDir(dir: DirOrNeutral): LipId {
  return LIP_BY_DIR[dir];
}
/** Wechsel mitten im Liptrick: zwei Tasten schnell nacheinander, wie im Grind. */
export const LIP_FOLGE: Readonly<Record<GrindTaste, Readonly<Record<GrindTaste, readonly [LipId, LipId]>>>> = {
  grab: { grab: ['gymnast_plant', 'invert'], flip: ['eggplant', 'one_foot_invert'], grind: ['andrecht', 'varial_invert'] },
  flip: { flip: ['blunt_to_fakie', 'fs_noseblunt'], grab: ['fs_nosepick', 'bs_boneless'], grind: ['rock_to_fakie', 'axle_stall'] },
  grind: { grind: ['disaster', 'axle_stall'], grab: ['bs_boneless', 'switcheroo'], flip: ['fs_noseblunt', 'fs_nosepick'] },
};
export function lipFolge(erste: GrindTaste, zweite: GrindTaste, jetzt: LipId): LipId {
  const [a, b] = LIP_FOLGE[erste][zweite];
  return a === jetzt ? b : a;
}

/** Enhanced (double-tap) version of a flip or grab (REQ-INP-04, REQ-SCR-11). */
export function enhancedOf(id: FlipId | EnhancedFlipId | GrabId): EnhancedFlipId | TweakedGrabId {
  const e = TRICKS[id].enhancedId;
  if (!e) throw new Error(`no enhanced version for ${id}`);
  return e;
}

/**
 * Grind type for a direction at snap or switch time (REQ-GRD-06). railOnToeSide is computed by the
 * sim: toe side = right of travel when (stance regular XOR fakie), else left; the rail is on the
 * toe side when dot(railPoint - boardCentre, right) x toeSign > 0 (DESIGN E.1).
 */
export function grindTypeFromDir(dir: DirOrNeutral, railOnToeSide: boolean): GrindTypeId {
  const t = GRIND_BY_DIR[dir];
  if (t === 'slide') return railOnToeSide ? 'boardslide' : 'lipslide';
  return t;
}

/** The special whose sequence and button match, in the given state, or null (REQ-INP-10 P3). */
export function specialFor(first: Dir8, second: Dir8, button: 'flip' | 'grab' | 'grind', state: 'Air' | 'Grind' | 'Manual'): SpecialId | null {
  for (const t of TRICK_LIST) {
    if (t.category !== 'special' || t.specialState !== state || t.input.button !== button) continue;
    const seq = t.input.seq;
    if (seq && seq[0] === first && seq[1] === second) return t.id as SpecialId;
  }
  return null;
}

const AIR_CATEGORIES: readonly TrickCategory[] = ['flip', 'grab'];

export interface VariantFlags {
  /** Stance flag is switch when the element is added (CR-05). */
  readonly switchStance: boolean;
  /** Flip/grab with L2 held while rolling forward (REQ-SCR-10). */
  readonly nollie?: boolean;
  /** Flip/grab with L2 held while rolling fakie (REQ-SCR-10). */
  readonly fakie?: boolean;
}

/**
 * Derive the degradation id (REQ-DEG-03): switch_ prefix for any trick in switch stance, then
 * nollie_ / fakie_ for flips and grabs. MacGuffins never take a variant.
 */
export function variantId(baseId: BaseTrickId, flags: VariantFlags): TrickVariantId {
  const t = TRICKS[baseId];
  if (t.category === 'macguffin') return baseId;
  let id: string = baseId;
  if (AIR_CATEGORIES.includes(t.category)) {
    if (flags.nollie) id = `nollie_${id}`;
    else if (flags.fakie) id = `fakie_${id}`;
  }
  if (flags.switchStance) id = `switch_${id}`;
  return id as TrickVariantId;
}

export interface ParsedVariant {
  readonly baseId: BaseTrickId;
  readonly switchStance: boolean;
  readonly nollie: boolean;
  readonly fakie: boolean;
}

/** Inverse of variantId. */
export function parseVariantId(id: TrickVariantId): ParsedVariant {
  let rest: string = id;
  const switchStance = rest.startsWith('switch_');
  if (switchStance) rest = rest.slice('switch_'.length);
  const nollie = rest.startsWith('nollie_');
  if (nollie) rest = rest.slice('nollie_'.length);
  const fakie = rest.startsWith('fakie_');
  if (fakie) rest = rest.slice('fakie_'.length);
  if (!(rest in TRICKS)) throw new Error(`unknown trick id ${id}`);
  return { baseId: rest as BaseTrickId, switchStance, nollie, fakie };
}

/** Brand-resolved display name of a base trick. */
export function baseTrickName(baseId: BaseTrickId): string {
  if (baseId === 'secret_laptop' || baseId === 'secret_drive') return BRANDS.macguffins[baseId].name;
  return TRICKS[baseId].name;
}

/** Display name of any variant: "Switch Nollie Kickflip", "Fakie Indy". */
export function trickName(id: TrickVariantId): string {
  const v = parseVariantId(id);
  const parts: string[] = [];
  if (v.switchStance) parts.push('Switch');
  if (v.nollie) parts.push('Nollie');
  if (v.fakie) parts.push('Fakie');
  parts.push(baseTrickName(v.baseId));
  return parts.join(' ');
}

/** True for flips and grabs (the tricks with nollie/fakie variants and double-tap versions). */
export function isAirTrick(id: BaseTrickId): id is AirTrickId {
  return AIR_CATEGORIES.includes(TRICKS[id].category);
}
