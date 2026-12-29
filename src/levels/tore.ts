/** src/levels/tore.ts: Jedes Himmelstor hat zwei Ringe. Fahrkern und Bild lesen dieselbe Liste. */
import type { Vec3 } from '../core/types';
import type { TorDef } from './types';

export interface TorRing {
  readonly tor: TorDef;
  /** Mitte am Boden und Fahrtrichtung, in der man von vorn hineinfährt. */
  readonly an: Vec3;
  readonly hinein: Vec3;
  /** Der andere Ring und die Richtung, in der es dort herausgeht. */
  readonly zu: Vec3;
  readonly raus: Vec3;
}

const um = (v: Vec3): Vec3 => ({ x: -v.x || 0, y: 0, z: -v.z || 0 });
export const torRinge = (t: TorDef): readonly [TorRing, TorRing] => [
  { tor: t, an: t.ein, hinein: t.einDir, zu: t.aus, raus: t.ausDir },
  { tor: t, an: t.aus, hinein: um(t.ausDir), zu: t.ein, raus: t.einRaus ?? um(t.einDir) },
];
