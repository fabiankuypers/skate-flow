/**
 * Opernplatz: Die Bühne spielt mit. Jede Landung und jede eingelöste Kombo schickt goldene Schallwellen über Parkett und Platz
 * und lässt glühende Musiknoten rund um den Fahrer aufsteigen.
 */
import { Color, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, klang, RUMMEL, TAU, Vielfach, weich } from './basis';

const FARBEN = ['#ffc24d', '#ff4d79', '#35d6d0', '#fff0d2'] as const;
const HOCH = new Vector3(0, 1, 0);

export function eigenheitOper(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, p = new Vector3(), q = new Quaternion();
    const NN = 24, noten = new Vielfach(w.g, NN, (f) => {
      f.kugel(-0.18, -0.22, 0, 0.22, 0.17, 0.14, '#ffffff', 1.0, 7, 9);
      f.rohr([[0, -0.2, 0, 0.055], [0, 0.55, 0, 0.055]], '#ffffff', 1.0, { n: 3, m: 6 });
      f.rohr([[0, 0.55, 0, 0.07], [0.32, 0.4, 0, 0.055], [0.38, 0.16, 0, 0.025]], '#ffffff', 1.1, { n: 4, m: 6 });
    }, 0.25);
    const NR = 6, ringe = new Vielfach(w.g, NR, (f) => {
      f.lage(0, 0.08, 0, Math.PI / 2).reif(0, 0, 0, 1, 0.05, '#ffffff', 1.15, 32, 6).lage();
    }, 0.2);
    for (let i = 0; i < NN; i++) noten.farbe(i, new Color(FARBEN[i % FARBEN.length]!));
    for (let i = 0; i < NR; i++) ringe.farbe(i, new Color(FARBEN[i % 2 ? 0 : 1]!));

    const liste = Array.from({ length: NN }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ab: -99, yaw: 0 }));
    const wellen = Array.from({ length: NR }, () => ({ x: 0, y: 0, z: 0, ab: -99, kraft: 1 }));
    let ni = 0, ri = 0, abzug = R.abzug.n;

    const sprueh = (x: number, y: number, z: number, anzahl: number, kraft: number): void => {
      for (let k = 0; k < anzahl; k++) {
        const a = (k / anzahl) * TAU + R.t * 1.7, v = 1.6 + (k % 3) * 1.1;
        Object.assign(liste[ni++ % NN]!, {
          x: x + Math.cos(a) * 0.7, y: y + 0.9, z: z + Math.sin(a) * 0.7,
          vx: Math.cos(a) * v, vy: 2.8 + 2.2 * kraft + (k % 4) * 0.6, vz: Math.sin(a) * v,
          ab: R.t, yaw: a,
        });
      }
      Object.assign(wellen[ri++ % NR]!, { x, y: y + 0.05, z, ab: R.t, kraft });
    };

    w.beiTat((e) => {
      if (e.art === 'start') {
        abzug = R.abzug.n;
        for (const n of liste) n.ab = -99;
        for (const r of wellen) r.ab = -99;
      }
    });
    w.beiLandung((l) => {
      if (R.auftrag) return;
      const k = Math.min(1, 0.35 + l.luftS * 0.5);
      sprueh(l.x, l.y, l.z, 4 + Math.min(4, l.tricks.length * 2), k);
      klang('turmReihe', l, 0.55 * k, 4 + (ri % 8));
    });

    w.jeBild((t) => {
      if (R.probe) return;
      if (R.abzug.n !== abzug) {
        abzug = R.abzug.n;
        if (!R.auftrag && R.abzug.punkte > 0) sprueh(R.x, R.y, R.z, 8, Math.min(1.4, 0.6 + R.abzug.punkte / 6000));
      }
      let nc = 0, rc = 0;
      for (const n of liste) {
        const a = t - n.ab;
        if (a < 0 || a > 2.2) continue;
        const s = weich(0, 0.16, a) * (1 - weich(1.45, 2.2, a));
        if (s < 0.01) continue;
        p.set(n.x + n.vx * a, n.y + n.vy * a - 0.8 * a * a, n.z + n.vz * a);
        q.setFromAxisAngle(HOCH, n.yaw + a * 2.4);
        noten.setze(nc++, p, q, s * 1.15);
      }
      for (const r of wellen) {
        const a = t - r.ab;
        if (a < 0 || a > 1.35) continue;
        const rad = 0.8 + a * (6.5 + 4 * r.kraft), s = 1 - weich(0.65, 1.35, a);
        if (s < 0.01) continue;
        p.set(r.x, r.y, r.z);
        q.identity();
        ringe.setze(rc++, p, q, rad, s, rad);
      }
      noten.netz.count = nc; noten.fertig();
      ringe.netz.count = rc; ringe.fertig();
    });
  });
}
