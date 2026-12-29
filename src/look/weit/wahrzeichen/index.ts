import { turm } from './kronenturm';
/** Wahrzeichen der Storykarten: je Karte ein Riese, der den Fahrer ansieht und sich über Tricks freut. */
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { wahrzeichenGalleria } from './galleria';
import { wahrzeichenNorthside } from './northside';
import { wahrzeichenOper } from './oper';
import { wahrzeichenStahlwerk } from './stahlwerk';
import { wahrzeichenWestside } from './westside';

const WAHRZEICHEN: Readonly<Record<string, (b: Buehne, built: BuiltLevel) => void>> = {
  kronenturm:turm,
  northside: wahrzeichenNorthside, galleria: wahrzeichenGalleria, stahlwerk: wahrzeichenStahlwerk, westside: wahrzeichenWestside, oper: wahrzeichenOper,
};

/** Eröffnungsblick auf das Wahrzeichen: Kamera von, Kamera bis, Blickpunkt. */
export const ANSICHT: Readonly<Record<string, readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]]>> = {
  // Einzelne Aufträge mit eigener Bühne brauchen einen eigenen Flug, sonst führt er durch ihre Bauten
  K2_M05: [[40, 9, 55], [40, 7, 48], [40, 16, -12]],
  K2_M06: [[47, 14, 58], [42, 10, 48], [40, 14, -10]],
  K3_M06: [[71, 8, 93], [68, 6, 85], [64, 13, 50]],
  K3_M07: [[80, 10, 88], [74, 7, 81], [64, 13, 50]],
  K4_M06: [[15, 5, 65], [24, 4, 62], [179, 40, 60]],
  K4_M07: [[36, 4, 58], [50, 5, 58], [179, 40, 60]],
  K8_M05: [[24, 84, 84], [34, 75, 70], [70, 68, 44]],
  K8_TF2: [[72, 41, 12], [80, 38.4, 22], [86, 37.6, 40]],
  northside: [[40, 3, 64], [40, 5, 50], [40, 17, -16]],
  galleria: [[64, 3, 96], [64, 5, 82], [64, 13, 50]],
  stahlwerk: [[30, 3, 60], [52, 6, 60], [179, 40, 60]],
  westside: [[84, 13, 7], [84, 12, -8], [84, 40, 84]],
  oper: [[112, 9, 118], [110, 16, 84], [108, 66, 11]],
  kronenturm:[[84,45,108],[84,44,74],[84,61,0]],
};

export function wahrzeichenAuf(b: Buehne, built: BuiltLevel): void {
  WAHRZEICHEN[built.def.id]?.(b, built);
}
