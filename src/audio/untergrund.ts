/** src/audio/untergrund.ts: welcher Rollton unter den Rollen liegt, nach dem Material der Fläche in den Kartendaten. */

import type { LevelId } from '../core/types';
import type { LevelDef, MaterialId } from '../levels/types';

/** rampe = glatter Ortbeton ohne Fugen, wand = Wallride. */
export type Untergrund = 'beton' | 'platten' | 'asphalt' | 'dach' | 'holz' | 'metall' | 'rampe' | 'wand';

const NACH_MATERIAL: Readonly<Partial<Record<MaterialId, Untergrund>>> = {
  asphalt: 'asphalt', concrete: 'beton', slopeConcrete: 'rampe', granite: 'platten', marble: 'platten', plazaTile: 'platten', brick: 'platten',
  roofTar: 'dach', maple: 'holz', mapleDark: 'holz', woodPanel: 'holz',
  metalPanel: 'metall', paintedSteel: 'metall', steelCoping: 'metall', steelRail: 'metall', scaffold: 'metall', towerFrame: 'metall',
};

export function untergrundVon(m: MaterialId | undefined): Untergrund {
  return (m && NACH_MATERIAL[m]) || 'beton';
}

/** Liest einmal je Karte, welche Fläche woraus ist. Bis die Karte da ist (und bei Unbekanntem) gilt Beton. */
export class Flaechen {
  private karte: LevelId | null = null;
  private orte = new Map<string, Untergrund>();

  setze(def: Pick<LevelDef, 'id' | 'primitives'>): void {
    this.karte = def.id;
    this.orte = new Map(def.primitives.map((p) => [p.id, untergrundVon(p.material)]));
  }

  finde(karte: LevelId, flaeche: string | undefined): Untergrund {
    if (karte !== this.karte) {
      this.karte = karte;
      this.orte = new Map();
      void import('../levels/registry').then((m) => m.loadLevelDef(karte)).then((d) => {
        if (this.karte === karte) this.setze(d);
      }, () => undefined);
    }
    return (flaeche !== undefined && this.orte.get(flaeche)) || 'beton';
  }
}
