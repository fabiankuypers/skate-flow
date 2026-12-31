// tests/tricks.test.ts: Trickliste, Eingabetabellen, abgeleitete Namen.
import { afterEach, describe, expect, it } from 'vitest';
import { resetTuning } from '../src/core/tuning';
import type { BaseTrickId, TrickVariantId } from '../src/core/types';
import { BRANDS } from '../src/data/brands';
import {
  enhancedOf, FLIP_BY_DIR, FLIP_DOPPELT, getTrick, GRAB_BY_DIR, grindTypeFromDir, lipFolge, lipFromDir, LIP_BY_DIR, LIP_FOLGE, parseVariantId, SALTO_DOPPELT, specialFor, SPECIALS,
  TRICK_LIST, TRICKS, trickName, variantId,
} from '../src/data/tricks';

afterEach(() => resetTuning());

// [id, Punkte]: was der Spieler kennt. Größenordnung siehe recherche/10-tricks-combo.md.
const POINTS: [BaseTrickId, number][] = [
  ['kickflip', 100], ['heelflip', 100], ['pop_shove_it', 100], ['impossible', 150], ['varial_kickflip', 300], ['hardflip', 300],
  ['double_kickflip', 500], ['shove_it_360', 500], ['double_impossible', 750], ['indy', 300], ['madonna', 750], ['stiffy', 500], ['body_frontflip', 1000],
  ['fifty_fifty', 100], ['smith', 125], ['boardslide', 200], ['axle_stall', 400], ['invert', 500], ['switcheroo', 600], ['manual', 100], ['revert', 100],
  ['wallride', 200], ['wallplant', 750], ['boneless', 250], ['spine_transfer', 250], ['acid_drop', 250], ['inference_900ms', 9000],
];

describe('Trickliste', () => {
  it.each(POINTS)('%s bringt %s Punkte', (id, base) => {
    expect(getTrick(id).id).toBe(id);
    expect(getTrick(id).base).toBe(base);
  });

  it('jedes Special bringt mindestens doppelt so viel wie der beste normale Trick', () => {
    const bester = Math.max(...TRICK_LIST.filter((t) => ['flip', 'grab', 'grind', 'lip', 'manual'].includes(t.category)).map((t) => t.base));
    expect(SPECIALS.filter((t) => t.base < 2 * bester).map((t) => `${t.id} ${t.base}`)).toEqual([]);
  });

  it('jeder Trick hat einen Namen, positive Punkte und eine Art', () => {
    for (const x of TRICK_LIST) {
      expect(x.name.length, x.id).toBeGreaterThan(1);
      expect(x.base, x.id).toBeGreaterThan(0);
      expect(x.category, x.id).toBeTruthy();
    }
  });

  it('REQ-SCR-11: kein Doppeltrick dauert über 740 ms, und jeder bringt mehr als der einfache', () => {
    for (const t of TRICK_LIST) {
      if (t.enhancedOf) {
        const plain = TRICKS[t.enhancedOf];
        expect(t.base, t.id).toBeGreaterThan(plain.base);
        if (t.animMs !== undefined) expect(t.animMs, t.id).toBeLessThanOrEqual(740);
      }
    }
    expect(enhancedOf('kickflip')).toBe('double_kickflip');
    expect(enhancedOf('indy')).toBe('stiffy');
  });

  it('balance axes: grind and lip horizontal, manual vertical (CR-02)', () => {
    for (const t of TRICK_LIST) {
      if (t.category === 'grind' || t.category === 'lip') expect(t.balanceAxis, t.id).toBe('h');
      if (t.category === 'manual') expect(t.balanceAxis, t.id).toBe('v');
    }
    expect(TRICKS.context_window.balanceAxis).toBe('v');
    expect(TRICKS.gpu_slide.balanceAxis).toBe('h');
  });
});

describe('input tables', () => {
  it('flip and grab directions per SPEC §9.1', () => {
    expect([FLIP_BY_DIR.L, FLIP_BY_DIR.R, FLIP_BY_DIR.U, FLIP_BY_DIR.D]).toEqual(['kickflip', 'heelflip', 'impossible', 'pop_shove_it']);
    expect([FLIP_BY_DIR.UL, FLIP_BY_DIR.UR, FLIP_BY_DIR.DL, FLIP_BY_DIR.DR]).toEqual(['hardflip', 'inward_heelflip', 'varial_kickflip', 'varial_heelflip']);
    expect([FLIP_DOPPELT.U, FLIP_DOPPELT.D, FLIP_DOPPELT.L, FLIP_DOPPELT.R]).toEqual(['sal_flip', 'ollie_north', 'fingerflip', 'ollie_airwalk']);
    expect([GRAB_BY_DIR.U, GRAB_BY_DIR.D, GRAB_BY_DIR.L, GRAB_BY_DIR.R]).toEqual(['nosegrab', 'tailgrab', 'melon', 'indy']);
    expect([GRAB_BY_DIR.UL, GRAB_BY_DIR.UR, GRAB_BY_DIR.DL, GRAB_BY_DIR.DR]).toEqual(['japan', 'madonna', 'benihana', 'airwalk']);
    expect([SALTO_DOPPELT.U, SALTO_DOPPELT.D, SALTO_DOPPELT.L, SALTO_DOPPELT.R]).toEqual(['body_frontflip', 'body_backflip', 'body_roll_l', 'body_roll_r']);
  });

  it('every lip trick has its own direction, and switching never lands on the same one', () => {
    expect(new Set(Object.values(LIP_BY_DIR)).size).toBe(9);
    for (const a of ['grab', 'flip', 'grind'] as const) for (const b of ['grab', 'flip', 'grind'] as const) for (const jetzt of LIP_FOLGE[a][b]) expect(lipFolge(a, b, jetzt)).not.toBe(jetzt);
  });

  it('grind types by direction with the toe-side rule (REQ-GRD-06)', () => {
    expect(grindTypeFromDir('N', true)).toBe('fifty_fifty');
    expect(grindTypeFromDir('U', true)).toBe('nosegrind');
    expect(grindTypeFromDir('D', false)).toBe('five_o');
    expect(grindTypeFromDir('L', true)).toBe('boardslide');
    expect(grindTypeFromDir('R', false)).toBe('lipslide');
    expect(grindTypeFromDir('DR', true)).toBe('smith');
    expect(lipFromDir('N')).toBe('axle_stall');
    expect(lipFromDir('D')).toBe('invert');
  });

  it('special sequences per state (CR-10, CR-12)', () => {
    expect(specialFor('U', 'D', 'grab', 'Air')).toBe('kernel_panic');
    expect(specialFor('L', 'R', 'flip', 'Air')).toBe('token_overflow');
    expect(specialFor('D', 'U', 'grab', 'Air')).toBe('inference_900ms');
    expect(specialFor('U', 'D', 'grind', 'Grind')).toBe('gpu_slide');
    expect(specialFor('L', 'R', 'grind', 'Manual')).toBe('context_window');
    expect(specialFor('L', 'R', 'grab', 'Manual')).toBe('clown_pogo');
    expect(specialFor('R', 'L', 'grind', 'Manual')).toBe('disco_headspin');
    expect(specialFor('R', 'L', 'flip', 'Manual')).toBe('armchair');
    expect(specialFor('R', 'L', 'grab', 'Manual')).toBe('coffin');
    expect(specialFor('D', 'U', 'grind', 'Grind')).toBe('handstand_grind');
    expect(specialFor('L', 'R', 'grind', 'Grind')).toBe('coffin_grind');
    expect(specialFor('D', 'U', 'flip', 'Air')).toBe('backflip');
    expect(new Set(SPECIALS.map((t) => `${t.specialState} ${t.input.button} ${t.input.seq?.join('')}`)).size).toBe(SPECIALS.length);
    expect(specialFor('U', 'D', 'grind', 'Air')).toBeNull();
    expect(specialFor('R', 'L', 'flip', 'Air')).toBeNull();
  });
});

describe('derived variant ids (REQ-DEG-03, REQ-SCR-10)', () => {
  it('switch, nollie, fakie prefixes in DESIGN order', () => {
    expect(variantId('kickflip', { switchStance: false })).toBe('kickflip');
    expect(variantId('kickflip', { switchStance: true })).toBe('switch_kickflip');
    expect(variantId('kickflip', { switchStance: false, nollie: true })).toBe('nollie_kickflip');
    expect(variantId('kickflip', { switchStance: false, fakie: true })).toBe('fakie_kickflip');
    expect(variantId('kickflip', { switchStance: true, nollie: true })).toBe('switch_nollie_kickflip');
    expect(variantId('manual', { switchStance: true })).toBe('switch_manual');
    expect(variantId('manual', { switchStance: false, nollie: true })).toBe('manual');
    expect(variantId('secret_laptop', { switchStance: true })).toBe('secret_laptop');
  });

  it('parseVariantId inverts variantId for every trick and flag combination', () => {
    for (const t of TRICK_LIST) {
      for (const switchStance of [false, true]) {
        for (const l2 of ['none', 'nollie', 'fakie'] as const) {
          const id = variantId(t.id, { switchStance, nollie: l2 === 'nollie', fakie: l2 === 'fakie' });
          const back = parseVariantId(id);
          expect(back.baseId).toBe(t.id);
          expect(variantId(back.baseId, back)).toBe(id);
        }
      }
    }
    expect(() => parseVariantId('switch_unknown' as TrickVariantId)).toThrow();
  });

  it('names read BRANDS for marks and prefix variants', () => {
    expect(trickName('switch_kickflip')).toBe('Switch Kickflip');
    expect(trickName('switch_nollie_heelflip')).toBe('Switch Nollie Heelflip');
    expect(trickName('fakie_indy')).toBe('Fakie Indy');
    expect(trickName('gpu_slide')).toBe('Tailblock Slide');
    expect(trickName('secret_laptop')).toBe(BRANDS.macguffins.secret_laptop.name);
  });
});
