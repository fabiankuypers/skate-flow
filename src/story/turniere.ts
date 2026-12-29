import { TUNING } from '../core/tuning';
import { MAST_WERK, MAST_POOL, MAST_GALLERIA } from './kapitel';
import { oneNight } from '../turnier/baum';
import type { TurnierDef, RundeDef } from '../turnier/typen';

const zeiten = { northside: [18, 20, 22], galleria: [24, 26, 30], stahlwerk: [23, 26, 30] } as const;
export function wettkampf(
  karte: keyof typeof zeiten,
  regel: TurnierDef['regel'],
  story: NonNullable<TurnierDef['story']>,
  starts: readonly RundeDef['start'][],
  druck: RundeDef['druck'],
  details: Partial<
    Record<
      RundeDef['id'],
      Pick<RundeDef, 'punktebereich' | 'ansage' | 'erfolg' | 'linie' | 'lichtfahrt' | 'versatz' | 'mast'>
    >
  >,
): TurnierDef {
  const basis = oneNight({ karte, regel, zahl: 8, stufe: 'leicht', seed: 1 });
  const feld = ['sub', 'pitt', 'wanda', 'neun', story.boss, ...story.heim];
  return {
    ...basis,
    feld,
    story,
    runden: basis.runden.map((r, i) => ({
      ...r,
      dauerS: zeiten[karte][i]!,
      laeufe: 1,
      siege: 1,
      ...details[r.id],
      start: starts[i],
      ...(r.id === 'finale' ? { gegner: story.boss, druck } : { regel: 'keine' as const }),
    })),
  };
}
const start = (x: number, z: number, ost = false) => ({
  pos: { x, y: 0, z },
  dir: { x: ost ? 1 : 0, y: 0, z: ost ? 0 : -1 },
});
export const POOL = wettkampf(
  'northside',
  'wasser',
  {
    boss: 'kaiser',
    heim: ['tiles2', 'tiles3', 'tiles4'],
    faktor: TUNING.STORY_POOL_FAKTOR,
    sieg: 'Kaiser besiegt. Türkis gehört dir. Alle dürfen ins Freibad. Weiter zu Val in die Galleria.',
    farbe: '#14c5bc',
  },
  [start(18, 43, true), start(16, 43, true), start(16, 43, true)],
  [[0, 1]],
  {
    quali: { ansage: 'K2_TQ_MIKA_01' },
    halb: { punktebereich: [350, 480], erfolg: 'K2_TH_MIKA_01' },
    finale: {
      punktebereich: [TUNING.STORY_KAISER_MIN, TUNING.STORY_KAISER_MAX],
      ansage: 'K2_TF_WANDA_01',
      linie: 'Beckenrand',
      versatz: 3,
      mast: MAST_POOL,
    },
  },
);

export const PRIME = wettkampf(
  'galleria',
  'licht',
  {
    boss: 'val',
    heim: ['prime2', 'prime3', 'prime4'],
    faktor: TUNING.STORY_GALLERIA_FAKTOR,
    sieg: 'Val besiegt. Rosa gehört dir. Die Galleria ist offen. Nach dem Kiosk wartet Breaker im Stahlwerk.',
    farbe: '#ff3187',
  },
  [start(64, 84), start(64, 24, true), { pos: { x: 64, y: 0, z: 74 }, dir: { x: -1, y: 0, z: 0 } }],
  [[0, 1]],
  {
    quali: { ansage: 'K3_TQ_MIKA_01' },
    halb: { punktebereich: [520, 650], erfolg: 'K3_TH_MIKA_01' },
    finale: {
      punktebereich: [TUNING.STORY_VAL_MIN, TUNING.STORY_VAL_MAX],
      ansage: 'K3_TF_WANDA_01',
      versatz: 3,
      mast: MAST_GALLERIA,
      lichtfahrt: [
        { linie: 'Schaufenster', radius: TUNING.STORY_VAL_R1 },
        { linie: 'Brunnen', radius: TUNING.STORY_VAL_R2 },
      ],
    },
  },
);

export const SCHICHT = wettkampf(
  'stahlwerk',
  'keine',
  {
    boss: 'breaker',
    heim: ['shift2', 'shift3', 'shift4'],
    faktor: TUNING.STORY_WERK_FAKTOR,
    sieg: 'Breaker besiegt. Orange gehört dir. Die Halle ist offen. Mika wartet am Tor.',
    farbe: '#ff6a13',
  },
  [start(10, 60, true), start(35, 60, true), start(14, 60, true)],
  [[0, 1]],
  {
    quali: { ansage: 'K4_TQ_MIKA_01' },
    halb: { punktebereich: [700, 820], linie: 'Doppelwechsel' },
    finale: {
      linie: 'Bandrunde',
      punktebereich: [TUNING.STORY_BREAKER_MIN, TUNING.STORY_BREAKER_MAX],
      versatz: 4,
      mast: MAST_WERK,
    },
  },
);

// Nach dem Halbfinale übernehmen die beiden Rennläufe die Entscheidung.
const nacht = oneNight({ karte: 'westside', regel: 'keine', zahl: 8, stufe: 'leicht', seed: 44 });
export const CAB: TurnierDef = {
  ...nacht,
  feld: ['sub', 'pitt', 'wanda', 'neun', 'ferro1', 'ferro2', 'cab443', 'cab444'],
  story: {
    boss: 'ferro1',
    heim: ['ferro2', 'cab443', 'cab444'],
    faktor: TUNING.CAB_FAKTOR,
    sieg: 'Das Parkhaus ist offen. Der gelbe Streifen gehört dir.',
    farbe: '#ffce12',
  },
  runden: nacht.runden
    .slice(0, 2)
    .map((r, i) => ({
      ...r,
      dauerS: i ? TUNING.CAB_HALB : TUNING.CAB_VORLAUF,
      start: start(48, i ? 84 : 16, true),
      ...(i ? { linie: 'Schichtende', gegner: 'ferro2', versatz: 4, punktebereich: [820, 930] as const } : {}),
    })),
};
