/**
 * src/look/bahnfrei.ts: In einer Mission bekommen fremde Schienen dort eine Lücke, wo die orange Linie hindurchführt. Sie fangen
 * den Fahrer ohnehin nicht (schienenwahl), also soll er auch nicht sichtbar durch Metall rollen. Eine Karte des Geländes merkt
 * sich, welcher Boden frei bleibt; die Metallstoffe in surfaces.ts lassen dort alles bis auf Kniehöhe weg.
 */
import { DataTexture, LinearFilter, RedFormat } from 'three';
import type { BuiltLevel } from '../levels/types';
import type { AuftragStand } from '../story/auftrag';
import { LOOK } from './shared';

const N = 512, BREIT_M = 1.5, EIGEN_M = 1.3, HOCH_M = 1.6;
const LEER = new DataTexture(new Uint8Array(1), 1, 1, RedFormat);
LEER.needsUpdate = true;
LOOK.lookBahn.value = LEER;

type Strecke2 = readonly [number, number, number, number];
let karte: DataTexture | null = null, zuletzt = '';

/** Setzt alle Felder der Karte, die näher als `radius` an der Strecke liegen. */
function male(daten: Uint8Array, sx: number, sz: number, [a, b, c, d]: Strecke2, radius: number, wert: number): void {
  const lx = c - a, lz = d - b, l2 = lx * lx + lz * lz || 1, zu = (v: number, s: number): number => Math.max(0, Math.min(N - 1, Math.round((v / s) * N)));
  for (let j = zu(Math.min(b, d) - radius, sz); j <= zu(Math.max(b, d) + radius, sz); j++) for (let i = zu(Math.min(a, c) - radius, sx); i <= zu(Math.max(a, c) + radius, sx); i++) {
    const x = ((i + 0.5) / N) * sx, z = ((j + 0.5) / N) * sz, t = Math.max(0, Math.min(1, ((x - a) * lx + (z - b) * lz) / l2));
    if (Math.hypot(a + lx * t - x, b + lz * t - z) < radius) daten[j * N + i] = wert;
  }
}

/** Einmal je Bild aufrufen: Neu gemalt wird nur beim Wechsel der Mission. */
export function bahnFrei(built: BuiltLevel, s: AuftragStand | null): void {
  const teile = s?.weg.teile ?? [], name = s && teile.length > 0 && !s.platz && !s.turm && !s.unten && !s.oper && !s.spiel ? built.def.id + s.nr : '';
  if (name === zuletzt) return;
  zuletzt = name;
  if (!s || !name) { LOOK.lookBahnMass.value.set(0, 0, 0); return; }
  const daten = new Uint8Array(N * N), { x: sx, z: sz } = built.def.size, ist = s.auftrag.ist;
  let von = s.auftrag.start.pos;
  for (const t of teile) {
    if (t.aktion !== 'flug' && t.aktion !== 'deck' && t.ort[1] < HOCH_M && von[1] < HOCH_M) male(daten, sx, sz, [von[0], von[2], t.ort[0], t.ort[2]], BREIT_M, 255);
    von = t.ort;
  }
  // Die Schienen der Mission selbst bleiben ganz.
  const eigene = new Set([...teile.flatMap((t) => t.schiene ?? []), ...(ist.art === 'schiene' ? ist.schienen : [])]);
  for (const r of built.rails) if (eigene.has(r.id)) for (let i = 0; i + 1 < r.points.length; i++) { const a = r.points[i]!, b = r.points[i + 1]!; male(daten, sx, sz, [a.x, a.z, b.x, b.z], EIGEN_M, 0); }
  karte?.dispose();
  karte = new DataTexture(daten, N, N, RedFormat);
  karte.minFilter = karte.magFilter = LinearFilter;
  karte.needsUpdate = true;
  LOOK.lookBahn.value = karte;
  LOOK.lookBahnMass.value.set(1 / sx, 1 / sz, 1);
}
