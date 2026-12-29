/** src/look/weit/northsideOrte.ts: Zuschauerplätze im Northside Pool, gerechnet statt gemessen: Ränge im Osten, Reihen am Beckenrand, Spalier am Tor. Format wie mengeOrte.ts. */
import { rng } from '../noise';

type Ort = readonly [x: number, y: number, z: number, blick: number, dekor: number, gruppe: number];
/** Hier läuft die Handlung, hier steht niemand: x0, z0, x1, z1. */
const FREI: readonly (readonly [number, number, number, number])[] = [[67.5,23.2,69.8,27.2], [34.9, 40.6, 45.1, 72], [5.5, 40.5, 15.5, 54.5], [15.5, 56.5, 26, 64], [43, 54.2, 52, 57.8]];

function plaetze(): Ort[] {
  const o: Ort[] = [], q = rng(77);
  let n = 0;
  const dazu = (x: number, y: number, z: number, zx: number, zz: number): void => {
    const X = x + (q() - 0.5) * 0.45, Z = z + (q() - 0.5) * 0.4;
    if (FREI.some(([a, b, c, d]) => X > a && X < c && Z > b && Z < d)) return;
    o.push([X, y, Z, Math.atan2(zx - X, zz - Z), 0, Math.floor(n++ / 6)]);
  };
  for (let r = 0; r < 3; r++) for (let z = 22.4; z < 29.8; z += 0.79) dazu(68.4 + r * 1.9, 1.1 + (r > 0 ? 0.55 : 0) + (r > 1 ? 0.55 : 0), z, 40, 26);
  for (let x=9;x<72;x+=0.84) if(x<34||x>46&&x<61) dazu(x,4.6,65,40,26);
  return o;
}
export const NORTHSIDE_ORTE: readonly Ort[] = plaetze();
