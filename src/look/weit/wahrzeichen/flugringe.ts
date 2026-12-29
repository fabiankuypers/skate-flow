/**
 * Riesenschleudern der Storykarten: Feld am Boden, aufsteigende Lichtreifen und eine Kette leuchtender Flugringe genau auf der Flugbahn.
 * Ein Licht läuft die Kette hinauf und zeigt die Richtung. Fliegt der Fahrer hindurch, springt der Ring auf. Weich, kein Blitzen.
 */
import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { flugpunkt, ringAnteil } from '../../../levels/schleudern';
import { schleudern } from '../bau';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import type { Laune } from './werkzeug';

const REIFEN = 4;
export function flugringe(b: Buehne, g: Group, l: Laune, built: BuiltLevel, farben: readonly [string, string]): void {
  const alle = (built.def.launchers ?? []).filter((e) => e.meer === undefined);
  // Was in den Bühnenspielen ruht, steckt in einem eigenen Stück und verschwindet dort ganz.
  const teil = (gilt: (e: (typeof alle)[number]) => boolean): Group => b.stueck((k) => schleudern(k, { ...built, def: { ...built.def, launchers: alle.filter(gilt) } }, farben), g);
  const fest = teil((e) => !e.ruhtInBuehne && !e.himmel), himmel = alle.some((e) => e.himmel) ? teil((e) => !!e.himmel) : null;
  const ruhend = alle.some((e) => e.ruhtInBuehne) ? teil((e) => !!e.ruhtInBuehne) : null, weg = (e: { readonly ruhtInBuehne?: boolean; readonly himmel?: boolean }): number => ((e.ruhtInBuehne && RUMMEL.buehne) || (e.himmel && RUMMEL.eigenRuhe) ? 0 : 1);
  const orte = alle.flatMap((e) => Array.from({ length: e.ringe ?? 0 }, (_, i) => {
    const q = ringAnteil(i, e.ringe!), p = flugpunkt(e, q), a = flugpunkt(e, q - 0.01), c = flugpunkt(e, q + 0.01);
    const vor = new Vector3(c.x - a.x, c.y - a.y, c.z - a.z).normalize();
    return { p: new Vector3(p.x, p.y + 0.9, p.z), q: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), vor), i, e, auf: 0 };
  }));
  const m = new MeshBasicMaterial({ color: '#ffffff' });
  m.name = 'spektakel:flugringe';
  const n = orte.length + alle.length * REIFEN, netz = new InstancedMesh(new TorusGeometry(3.3, 0.2, 10, 48), m, n);
  netz.name = 'flugringe';
  netz.frustumCulled = false;
  g.add(netz);
  const M = new Matrix4(), S = new Vector3(), P = new Vector3(), flach = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0, 1, 0));
  const c = new Color(), eins = new Color(farben[0]), zwei = new Color(farben[1]);
  b.jeBild((t) => {
    if (himmel) himmel.visible = !(RUMMEL.eigenRuhe || RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern);
    fest.visible = netz.visible = !(RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern);
    if (RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern) { if (ruhend) ruhend.visible = false; return; }
    if (ruhend) ruhend.visible = !RUMMEL.buehne;
    orte.forEach((o, i) => {
      const d = Math.hypot(RUMMEL.x - o.p.x, RUMMEL.y + 0.9 - o.p.y, RUMMEL.z - o.p.z);
      if (d < 4.6 && RUMMEL.luft) o.auf = 1;
      o.auf *= Math.exp(-l.dt / 0.7);
      const lauf = Math.max(0, Math.sin(t * 3.4 - o.i * 0.95)) ** 3, s = (1 + 0.06 * l.takt + 0.1 * lauf + 1.1 * o.auf) * weg(o.e);
      netz.setMatrixAt(i, M.compose(o.p, o.q, S.set(s, s, s * (1 - 0.6 * o.auf))));
      netz.setColorAt(i, c.copy(o.i % 2 ? zwei : eins).multiplyScalar(0.85 + 0.9 * lauf + 1.6 * o.auf));
    });
    alle.forEach((e, j) => {
      const r = Math.min(e.rect.x1 - e.rect.x0, e.rect.z1 - e.rect.z0) / 6.6;
      for (let i = 0; i < REIFEN; i++) {
        const u = (t * 0.55 + i / REIFEN) % 1, k = r * (1.15 - 0.35 * u) * Math.min(1, (1 - u) * 5) * weg(e);
        P.set((e.rect.x0 + e.rect.x1) / 2, e.y + 0.15 + 6.5 * u * u, (e.rect.z0 + e.rect.z1) / 2);
        netz.setMatrixAt(orte.length + j * REIFEN + i, M.compose(P, flach, S.set(k, k, k)));
        netz.setColorAt(orte.length + j * REIFEN + i, c.copy(i % 2 ? zwei : eins).multiplyScalar(0.7 + 0.9 * (1 - u)));
      }
    });
    netz.instanceMatrix.needsUpdate = true;
    if (netz.instanceColor) netz.instanceColor.needsUpdate = true;
  });
}
