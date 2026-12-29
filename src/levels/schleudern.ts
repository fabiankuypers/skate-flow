/**
 * src/levels/schleudern.ts: die Riesenschleudern der Storykarten. Karte, Missionswege und Bild lesen dieselbe Liste.
 * Jede wirft in Fahrtrichtung der Landefläche, damit man nach dem Flug weiterrollt. ringe = so viele Flugringe hängen auf der Bahn.
 */
import { TUNING as T } from '../core/tuning';
import { xzy } from '../core/math';
import type { Vec3 } from '../core/types';
import type { LauncherDef } from './types';

const pad = (x: number, z: number, r = 1.7): LauncherDef['rect'] => ({ x0: x - r, z0: z - r, x1: x + r, z1: z + r });

/** Freibad: Fontäne auf den Zehnmeterturm, Kanone aus dem tiefen Becken, Trampolin von Dach zu Dach über das Tor. */
export const TURMFONTAENE: LauncherDef = { id: 'N-FONTAENE', name: 'Turmfontäne', kind: 'geysir', rect: pad(77.9, 2.7, 1.6), y: 0, to: xzy(41.5, 5, 9.7), apex: 24, ringe: 5 };
/** Galleria: Katapult hinauf zum Plakat, ein Schuss mitten durch den Riesendonut, Trampolin von Laufsteg zu Laufsteg. */
export const PLAKATKATAPULT: LauncherDef = { id: 'G-PLAKAT', name: 'Plakatkatapult', kind: 'rampe', rect: pad(6, 13.2), y: 0, to: xzy(61, 11.5, 9), apex: 15.5, ringe: 6 };
/** Stahlwerk: Krankatapulte von beiden Seiten, dazu zwei Weitwürfe von den Stegen quer durch die Halle. */
export const KRANKATAPULT: LauncherDef = { id: 'H-KATAPULT', name: 'Krankatapult', kind: 'rampe', rect: pad(12, 9), y: 0, to: xzy(70, 10, 8), apex: 27, ringe: 6 };

export const SCHLEUDERN = {
  northside: [
    TURMFONTAENE,
    { id: 'N-BECKENKANONE', name: 'Beckenkanone', kind: 'geysir', rect: pad(40, 23), y: -3, to: xzy(40, 45, 0), apex: 23, ringe: 5 },
    { id: 'N-DACHTRAMPOLIN', name: 'Dachtrampolin', kind: 'trampolin', rect: pad(78, 69.7, 1.6), y: 4.6, to: xzy(28, 68, 4.6), apex: 26, ringe: 6 },
  ],
  galleria: [
    PLAKATKATAPULT,
    { id: 'G-DONUT', name: 'Donutkanone', kind: 'geysir', rect: pad(64, 26.4, 1.5), y: 0, to: xzy(64, 79, 0), apex: 15, ringe: 4 },
    { id: 'G-LAUFSTEG', name: 'Laufstegtrampolin', kind: 'trampolin', rect: pad(92, 85), y: 1, to: xzy(38, 85, 1), apex: 16, ringe: 6 },
  ],
  stahlwerk: [
    KRANKATAPULT,
    { id: 'H-KATAPULT2', name: 'Krankatapult Ost', kind: 'rampe', rect: pad(140, 10), y: 0, to: xzy(82, 10, 8), apex: 27, ringe: 6 },
    { id: 'H-FUNKENWURF', name: 'Funkenwurf', kind: 'geysir', rect: pad(96, 28.6, 1.5), y: 3, to: xzy(36, 28.6, 0), apex: 25, ringe: 6 },
    { id: 'H-GLUTWURF', name: 'Glutwurf', kind: 'geysir', rect: pad(56, 107, 1.5), y: 3, to: xzy(117, 107, 0), apex: 25, ringe: 6 },
  ],
  westside: [
    { id: 'W-TORNADO', name: 'Tornadoschacht', kind: 'geysir', rect: pad(66, 70, 2), y: 0, to: xzy(89, 54.4, 32), apex: 50, ringe: 7 },
    { id: 'W-WIRBELWURF', name: 'Wirbelwurf', kind: 'rampe', rect: pad(34, 48, 2), y: 0, to: xzy(86, 48, 32), apex: 50, ringe: 7 },
  ],
  oper: [
    { id: 'O-ARIENKANONE', name: 'Arienkanone', kind: 'geysir', rect: pad(96, 214), y: 0, to: xzy(110, 118, 5), apex: 42, ringe: 6, ruhtInBuehne: true },
    { id: 'O-BRUNNENSPRUNG', name: 'Brunnensprung', kind: 'rampe', rect: pad(38, 229), y: 0, to: xzy(118, 230, 0), apex: 29, ringe: 6, ruhtInBuehne: true },
    { id: 'O-WESTLIFT', name: 'Westlicher Bühnenaufzug', kind: 'trampolin', rect: { x0: 62, z0: 5, x1: 75, z1: 13 }, y: 5, to: xzy(96, 30, 30), apex: 44, ringe: 5, ruhtInBuehne: true },
  ],
} as const satisfies Record<string, readonly LauncherDef[]>;

/** Punkt der Flugbahn (Füße) nach dem Anteil q der Flugzeit, geworfen aus der Mitte der Schleuder. */
export function flugpunkt(l: LauncherDef, q: number): Vec3 {
  const g = T.F_SCHLEUDER_G, x = (l.rect.x0 + l.rect.x1) / 2, z = (l.rect.z0 + l.rect.z1) / 2;
  const vy = Math.sqrt(2 * g * Math.max(0.5, l.apex - l.y)), t = vy / g + Math.sqrt((2 * Math.max(0.1, l.apex - l.to.y)) / g);
  return { x: x + (l.to.x - x) * q, y: l.y + vy * q * t - (g / 2) * (q * t) ** 2, z: z + (l.to.z - z) * q };
}
/** Die Flugringe hängen gleichmäßig zwischen Abwurf und Landung. */
export const ringAnteil = (i: number, n: number): number => 0.12 + (0.76 * (i + 0.5)) / n;
