/**
 * src/levels/himmelOrte.ts: die eigene Luftwelt und die Portale jeder der fünf Storykarten (Oper, Parkhaus, Stahlwerk, Galleria, Freibad).
 * Jede Karte bekommt schwebende Inseln mit eigenen Eigenschaften (Feder, Gold, Turbo, Wind, Mond, Magnet, Riese), Portale nach oben und
 * geschwungene Himmelsschienen. Alles ruht automatisch in Missionen und Turnieren; die Luftinseln liegen oberhalb der alten Prüfdecken.
 */
import { xzy } from '../core/math';
import type { GapDef, InselDef, LevelDef, Primitive, RailDef, TorDef } from './types';
import { leine, leinenGap, seile } from './weit/basis';

type P = readonly [number, number, number];
const N = { x: 0, y: 0, z: -1 }, S = { x: 0, y: 0, z: 1 }, O = { x: 1, y: 0, z: 0 }, W = { x: -1, y: 0, z: 0 };

/** Runde Himmelsinsel als Bahn, identisch zum Kronenturm. */
const scheibe = ({ id, x, z, r, y }: InselDef): NonNullable<LevelDef['bahnen']>[number] => ({
  id,
  profile: Array.from({ length: 25 }, (_, i) => {
    const a = 0.06 + ((Math.PI - 0.12) * i) / 24, w = r * Math.sin(a), q = z - r * Math.cos(a);
    return [xzy(x - w, q, y), xzy(x + w, q, y)];
  }),
});

const tor = (id: string, name: string, ein: P, einDir: TorDef['einDir'], aus: P, ausDir: TorDef['ausDir']): TorDef => ({
  id, name, ein: xzy(ein[0], ein[1], ein[2]), einDir, aus: xzy(aus[0], aus[1], aus[2]), ausDir,
});

const himmelSchiene = (id: string, name: string, p: readonly P[], zug = 23, strom?: number): RailDef => ({
  ...leine(id, name, p, strom ? undefined : zug),
  ...(strom !== undefined ? { strom } : {}),
  tags: ['offen'],
});

export interface OrtHimmel {
  readonly inseln: readonly InselDef[];
  readonly tore: readonly TorDef[];
  readonly bahnen: NonNullable<LevelDef['bahnen']>;
  readonly rails: readonly RailDef[];
  readonly primitives: readonly Primitive[];
  readonly gaps: readonly GapDef[];
}

function baue(inseln: readonly InselDef[], tore: readonly TorDef[], rails: readonly RailDef[], gapPrefix: string): OrtHimmel {
  return {
    inseln,
    tore,
    bahnen: inseln.map(scheibe),
    rails,
    primitives: seile(...rails),
    gaps: rails.map((r, i) => leinenGap(`${gapPrefix}${i + 1}`, r, r.name!.toUpperCase(), 900, 0.72)),
  };
}

// --- Opernplatz: schwebende Klangpauke und Dirigentenpult über dem Saal, goldene Notenlinien bis zur Kuppel ---
const operInseln: readonly InselDef[] = [
  { id: 'O-IKLANG', name: 'Klangpauke', art: 'feder', x: 112, z: 112, r: 10, y: 41 },
  { id: 'O-IDIRIGENT', name: 'Dirigentenpult', art: 'gold', x: 112, z: 186, r: 9.5, y: 41 },
];
const operRails: readonly RailDef[] = [
  himmelSchiene('O-HNOTEN1', 'Westliche Notenlinie', [[68, 44, 30.6], [76, 62, 33.4], [88, 84, 37.8], [98, 100, 40.8], [105, 108, 41.6]], 24),
  himmelSchiene('O-HNOTEN2', 'Östliche Notenlinie', [[118, 118, 41.6], [126, 136, 43.2], [126, 162, 43.2], [118, 180, 41.6]], 23),
  himmelSchiene('O-HNOTEN3', 'Kronleuchter-Bogen', [[104, 182, 41.6], [84, 168, 37.4], [64, 146, 30.4], [52, 128, 24.4], [46, 114, 20.6]], 24),
];
export const OPER_HIMMEL = baue(
  operInseln,
  [
    tor('O-TPROSZ', 'Bühnenportal', [72, 232, 0], N, [68, 34, 30], S),
    tor('O-TDIRIG', 'Orchesterportal', [112, 92, 5], S, [112, 180, 41], S),
  ],
  operRails,
  'O-HG',
);

// --- Parkhaus Westside: Turbo-Heliport P9, Tornado-Krone und Skyline-Deck über der Spirale ---
const westInseln: readonly InselDef[] = [
  { id: 'W-IHELI', name: 'Heliport P9', art: 'turbo', x: 34, z: 34, r: 10.5, y: 42 },
  { id: 'W-IWIND', name: 'Tornado-Krone', art: 'wind', x: 134, z: 34, r: 10, y: 44 },
  { id: 'W-IMOND', name: 'Skyline-Deck', art: 'mond', x: 134, z: 134, r: 10, y: 42 },
];
const westRails: readonly RailDef[] = [
  himmelSchiene('W-HNEON1', 'Turbo-Brücke', [[43, 34, 42.6], [64, 28, 44.2], [104, 28, 45.2], [125, 34, 44.6]], 26),
  himmelSchiene('W-HNEON2', 'Skyline-Bogen', [[134, 43, 44.6], [140, 68, 45.4], [140, 100, 44.6], [134, 125, 42.6]], 25),
  himmelSchiene('W-HNEON3', 'Tornado-Sturz', [[126, 128, 42.6], [124, 108, 39.2], [122, 86, 35.0], [118, 66, 31.4]], 26),
];
export const WESTSIDE_HIMMEL = baue(
  westInseln,
  [
    { ...tor('W-TAUFZUG', 'Express-Aufzug', [56, 128, 0], N, [34, 40, 42], N), einRaus: N },
    { ...tor('W-TSPRUNG', 'Tornado-Tor', [112, 128, 0], N, [134, 140, 42], N), einRaus: N },
  ],
  westRails,
  'W-HG',
);

// --- Stahlwerk: Hochofen-Kanzel und Magnetkran unter dem Dach, Hochspannungs-Kranbahnen ---
const stahlInseln: readonly InselDef[] = [
  { id: 'H-IOFEN', name: 'Hochofen-Kanzel', art: 'turbo', x: 34, z: 60, r: 9.5, y: 18 },
  { id: 'H-IMAGNET', name: 'Magnetkran', art: 'magnet', x: 118, z: 60, r: 9.5, y: 18 },
];
const stahlRails: readonly RailDef[] = [
  himmelSchiene('H-HSTROM1', 'Hochspannungs-Kranbahn', [[42, 56, 18.6], [62, 50, 19.6], [90, 50, 19.6], [110, 56, 18.6]], 26, 26),
  himmelSchiene('H-HSTROM2', 'Glutschiene', [[110, 64, 18.6], [90, 70, 19.6], [62, 70, 19.6], [42, 64, 18.6]], 26, 26),
  himmelSchiene('H-HSTROM3', 'Abstich-Leine', [[34, 51, 18.6], [40, 34, 15.8], [54, 18, 11.8], [72, 10, 8.6]], 25, 25),
];
export const STAHLWERK_HIMMEL = baue(
  stahlInseln,
  [
    tor('H-TGLUT', 'Ofentor West', [10, 44, 0], O, [28, 60, 18], O),
    tor('H-TKRAN', 'Krantor Ost', [134, 110, 0], N, [118, 54, 18], S),
  ],
  stahlRails,
  'H-HG',
);

// --- Galleria: Laufsteg-Balkon und Arcade-Balkon mit Grindschiene mitten durch den Riesendonut ---
const mallInseln: readonly InselDef[] = [
  { id: 'G-IMODE', name: 'Laufsteg-Balkon', art: 'riese', x: 28, z: 50, r: 9, y: 18 },
  { id: 'G-IARCADE', name: 'Arcade-Balkon', art: 'feder', x: 100, z: 50, r: 9, y: 18 },
];
const mallRails: readonly RailDef[] = [
  himmelSchiene('G-HDONUT1', 'Donut-Rutsche', [[36, 50, 18.6], [48, 50, 16.4], [64, 50, 15.0], [80, 50, 16.4], [92, 50, 18.6]], 23),
  himmelSchiene('G-HDONUT2', 'Kuppel-Bogen', [[98, 42, 18.6], [92, 26, 15.6], [80, 15, 11.8], [68, 11.5, 9.6]], 22),
];
export const GALLERIA_HIMMEL = baue(
  mallInseln,
  [
    tor('G-TROLL', 'Neon-Aufzug', [22, 95, 0], N, [22, 50, 18], O),
    tor('G-TBRUNNEN', 'Brunnen-Portal', [106, 95, 0], N, [106, 50, 18], W),
  ],
  mallRails,
  'G-HG',
);

// --- Northside Pool: Sprungbrett-Insel und Flamingo-Deck hoch über dem leeren Becken ---
const badInseln: readonly InselDef[] = [
  { id: 'N-IFEDER', name: 'Sprungbrett-Insel', art: 'feder', x: 20, z: 26, r: 8.5, y: 18 },
  { id: 'N-IMOND', name: 'Flamingo-Deck', art: 'mond', x: 60, z: 26, r: 8.5, y: 18 },
];
const badRails: readonly RailDef[] = [
  himmelSchiene('N-HRUTSCH1', 'Himmelsrutsche', [[28, 26, 18.6], [36, 26, 20.2], [44, 26, 20.2], [52, 26, 18.6]], 21),
  himmelSchiene('N-HRUTSCH2', 'Turmspirale', [[58, 19, 18.6], [54, 12, 15.2], [48, 7, 12.2], [42, 5, 10.3]], 20),
];
export const NORTHSIDE_HIMMEL = baue(
  badInseln,
  [
    { ...tor('N-TTURM', 'Becken-Portal', [26, 62, 0], N, [15, 26, 18], O), einRaus: N },
    tor('N-TFLAM', 'Dach-Portal', [60, 68, 4.6], W, [65, 26, 18], W),
  ],
  badRails,
  'N-HG',
);

export const ORT_HIMMEL: Readonly<Record<string, OrtHimmel>> = {
  oper: OPER_HIMMEL,
  westside: WESTSIDE_HIMMEL,
  stahlwerk: STAHLWERK_HIMMEL,
  galleria: GALLERIA_HIMMEL,
  northside: NORTHSIDE_HIMMEL,
};
