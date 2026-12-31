/**
 * src/look/weit/dickicht.ts: dichter Bewuchs in drei Höhen (Bodendecker und Farne am Rand, Büsche dahinter, kleine Bäume in der Tiefe).
 * Wie bei echtem Grün wird es mit dem Abstand vom Weg höher. Alles gescannte Blätter mit echten Schatten; Schienen und Spuren bleiben frei.
 */
import { fundusInfo, type FundusId } from '../fundus';
import type { Kit } from '../kit';
import { rng } from '../noise';
import type { Field, Rect4 } from '../ortBauBali';

const TIEF = ['bodendecker_a', 'farn_a', 'calathea_a', 'bodendecker_b', 'farn_d', 'anthurium_a', 'farn_b'] as const satisfies readonly FundusId[];
const MITTE = ['busch_a', 'busch_c', 'busch_d', 'busch_b', 'busch_d'] as const satisfies readonly FundusId[];
const HOCH = ['baum_d', 'baum_c', 'baum_d', 'baum_a'] as const satisfies readonly FundusId[];

/** Die gescannten Blätter sind sehr dunkel aufgenommen; in der Sonne wirken sie sonst fast schwarz. */
const LAUBHELL = 1.4;

export interface Bewuchs {
  /** Mittlerer Abstand der Pflanzen in m. */
  readonly abstand?: number;
  /** Ab diesem Feldwert (m vom Weg) wächst etwas. */
  readonly min?: number;
  /** Ab hier stehen Bäume; ohne Angabe keine. */
  readonly baum?: number;
  readonly ton?: readonly [number, number, number];
  /** Anteil belegter Plätze. */
  readonly dicht?: number;
  readonly mass?: number;
}

/** f = Abstand vom Weg in m (positiv im Grünen), y = Höhe oder Höhenfunktion. */
export function dickicht(k: Kit, [x0, z0, x1, z1]: Rect4, y: number | ((x: number, z: number) => number), f: Field, seed: number, o: Bewuchs = {}): void {
  const r = rng(seed * 613 + 29), s = o.abstand ?? 2.2, t = o.ton ?? [0.96, 1, 0.84], g = o.mass ?? 1;
  // Kronen und Büsche reichen höchstens bis an den Wegrand
  const bisRand = (id: FundusId, v: number): number => { const b = fundusInfo(id); return (v + (o.min ?? 0.6)) / Math.max(b.max[0], -b.min[0], b.max[2], -b.min[2]); };
  for (let z = z0 + s / 2; z < z1; z += s) for (let x = x0 + s / 2; x < x1; x += s) {
    const px = x + (r() - 0.5) * s * 0.9, pz = z + (r() - 0.5) * s * 0.9, v = f(px, pz) - (o.min ?? 0.6), w = r(), n = Math.floor(r() * 97), dreh = r() * 360, hell = 0.74 + r() * 0.42;
    // Lichtungen: Bewuchs steht in Gruppen, nicht im Raster
    const gruppe = Math.sin(px * 0.31 + seed) + Math.sin(pz * 0.27 + seed * 1.7) + 0.8 * Math.sin((px - pz) * 0.17);
    if (v < 0 || w > (o.dicht ?? 0.75) * (0.72 + 0.24 * gruppe)) continue;
    const h = typeof y === 'number' ? y : y(px, pz);
    if (k.zu(px, pz, 0.6, h + 1)) continue;
    const farbe = [t[0] * hell * LAUBHELL, t[1] * hell * LAUBHELL, t[2] * hell * LAUBHELL] as const;
    if (o.baum !== undefined && v > o.baum && n % 5 === 0) k.fundus(HOCH[n % 4]!, [px, h - 0.1, pz], { dreh, mass: Math.min(g * (0.7 + r() * 0.5), bisRand(HOCH[n % 4]!, v)), farbe });
    else if (v > 0.9 && n % 3 !== 0) k.fundus(MITTE[n % 5]!, [px, h - 0.14, pz], { dreh, mass: Math.min(g * (0.75 + r() * 0.75) * Math.min(1.3, 0.75 + v * 0.18), bisRand(MITTE[n % 5]!, v)), farbe });
    else k.fundus(TIEF[n % 7]!, [px, h - 0.03, pz], { dreh, mass: Math.min(g * (1.1 + r() * 1), Math.max(0.9, bisRand(TIEF[n % 7]!, v + 0.2))), farbe });
  }
}
