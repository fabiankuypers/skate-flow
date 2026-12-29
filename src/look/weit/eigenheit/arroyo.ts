/** Arroyo. Hinter jeder Kulisse wartet derselbe verdutzte Statist mit der abgerissenen Türklinke. */
import { Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, klang, RUMMEL, Vielfach, weich, type Form } from './basis';

const GOLD = '#ffc333', HELL = '#fff4d7', NACHT = '#211836', HAUT = '#d17b46', BLAU = '#3159a3', ROT = '#f53d23', CYAN = '#4ae9e5';
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

function kulisse(f: Form, mond: boolean): void {
  const rand = mond ? CYAN : GOLD, wand = mond ? BLAU : '#af4027';
  f.quader(0, 1.57, 0, 1.73, 1.57, 0.075, wand, 0.17);
  f.quader(0, 1.14, 0.08, 0.65, 1.14, 0.044, NACHT, 0.1);
  f.quader(0, 2.92, 0.05, 1.8, 0.1, 0.1, rand, 0.46);
  for (const d of [-1, 1]) {
    f.quader(d * 0.7, 1.19, 0.13, 0.058, 1.19, 0.056, HELL, 0.3);
    f.quader(d * 1.62, 1.5, 0.09, 0.075, 1.5, 0.055, rand, 0.26);
    if (mond) {
      f.kugel(d * 1.16, 1.59, 0.09, 0.36, 0.36, 0.07, NACHT, 0.12).reif(d * 1.16, 1.59, 0.15, 0.32, 0.063, CYAN, 0.6, 18, 7);
      f.quader(d * 0.316, 1.13, 0.13, 0.28, 1.04, 0.045, '#8294be', 0.2);
    } else {
      f.quader(d * 1.16, 1.54, 0.08, 0.35, 0.51, 0.06, '#532335', 0.1);
      for (let j = 0; j < 5; j++) f.kugel(d * 0.33, 0.78 + j * 0.213, 0.14, 0.29, 0.1, 0.05, '#e98635', 0.23, 6, 8, 0.28);
      f.quader(d * 1.16, 1.54, 0.15, 0.33, 0.027, 0.024, HELL, 0.3).quader(d * 1.16, 1.54, 0.14, 0.027, 0.51, 0.03, HELL, 0.3);
    }
  }
  f.quader(0, 2.38, 0.12, 0.77, 0.064, 0.063, HELL, 0.33);
  f.kugel(0, 2.98, 0.12, 0.52, 0.51, 0.1, rand, 0.5).reif(0, 2.98, 0.23, 0.4, 0.046, NACHT, 0.1, 18, 6);
  for (let i = 0; i < 3; i++) f.lage(0, 2.98, 0.24, 0, 0, i * Math.PI / 3).quader(0, 0, 0, 0.345, 0.05, 0.028, NACHT, 0.1);
}

function statisten(f: Form): void {
  f.kugel(0, 1.15, 0, 0.45, 0.52, 0.32, HELL, 0.28, 10, 14, 0.59);
  f.quader(0, 0.79, 0, 0.42, 0.1, 0.32, NACHT, 0.1).quader(0, 0.8, 0.33, 0.13, 0.085, 0.03, GOLD, 0.5);
  f.kugel(0, 1.58, 0, 0.48, 0.12, 0.39, ROT, 0.24);
  f.kugel(0, 2, 0, 0.426, 0.48, 0.409, HAUT, 0.28);
  f.kugel(0, 1.89, 0.421, 0.116, 0.1, 0.115, '#ff9261', 0.23);
  f.kugel(0, 1.668, 0.32, 0.07, 0.1, 0.06, NACHT);
  for (const d of [-1, 1]) {
    f.kugel(d * 0.204, 0.49, 0, 0.178, 0.39, 0.21, BLAU, 0.16, 8, 12, 0.62);
    f.kugel(d * 0.24, 0.139, 0.056, 0.2, 0.133, 0.29, NACHT, 0.1, 7, 10, 0.55);
    f.kugel(d * 0.153, 2.08, 0.387, 0.125, 0.16, 0.061, HELL, 0.43, 9, 10).kugel(d * 0.14, 2.07, 0.44, 0.06, 0.083, 0.03, NACHT, 0, 7, 9);
    f.lage(d * 0.155, 1.8, 0.418, 0, 0, -d * 0.25).kugel(0, 0, 0, 0.185, 0.078, 0.07, NACHT, 0.02, 7, 10).lage();
  }
  f.rohr([[-0.35, 1.43, 0, 0.16], [-0.58, 1.23, 0.2, 0.13], [-0.69, 0.96, 0.31, 0.11]], HELL, 0.27, { n: 6, m: 8 });
  f.kugel(-0.69, 0.9, 0.34, 0.147, 0.164, 0.14, HAUT, 0.22, 7, 10);
}

export function eigenheitArroyo(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, p = new Vector3(), q = new Quaternion(), kipp = new Quaternion();
    const wand = [false, true].map((mond) => new Vielfach(w.g, 2, (f) => kulisse(f, mond)));
    const mann = new Vielfach(w.g, 2, statisten);
    const hut = new Vielfach(w.g, 2, (f) => {
      f.kugel(0, 2.37, 0, 0.79, 0.069, 0.58, '#ac5122', 0.3).kugel(0, 2.52, 0, 0.44, 0.26, 0.45, '#db8535', 0.28, 9, 12, 0.56);
      f.kugel(0, 2.44, 0, 0.46, 0.07, 0.47, NACHT, 0.12);
    });
    const helm = new Vielfach(w.g, 2, (f) => {
      f.kugel(0, 2, -0.22, 0.64, 0.68, 0.52, HELL, 0.35).reif(0, 2, 0.2, 0.518, 0.092, CYAN, 0.61, 26, 8);
      for (const s of [-1, 1]) f.quader(0.58 * s, 2, 0, 0.105, 0.189, 0.16, ROT, 0.3);
      f.quader(0, 1.25, 0.302, 0.235, 0.175, 0.06, BLAU, 0.18).quader(0, 1.3, 0.369, 0.165, 0.048, 0.02, CYAN, 0.6);
    });
    const klinke = new Vielfach(w.g, 2, (f) => {
      f.rohr([[0, 0, 0, 0.16], [0.26, -0.25, 0.16, 0.14], [0.48, 0.055, 0.35, 0.12]], HELL, 0.29, { n: 7, m: 9 });
      f.kugel(0.48, 0.13, 0.4, 0.163, 0.162, 0.145, HAUT, 0.31);
      f.quader(0.65, 0.22, 0.56, 0.47, 0.073, 0.073, GOLD, 0.64);
      f.quader(1.05, 0.22, 0.4, 0.075, 0.075, 0.2, GOLD, 0.47);
      f.kugel(1.05, 0.12, 0.22, 0.198, 0.35, 0.055, GOLD, 0.49, 8, 12, 0.52);
      f.kugel(1.05, -0.02, 0.284, 0.077, 0.085, 0.024, NACHT, 0.02, 6, 8).quader(1.05, -0.081, 0.29, 0.042, 0.065, 0.019, NACHT);
    }, 0.24);
    const alle = [...wand, mann, hut, helm, klinke], sets = [0, 1].map(() => ({ x: 0, y: 0, z: 0, seite: 1, winkel: 0, ab: -99, art: 0, klein: false, laut: false }));
    let flug = 0, strecke = 0, startY = 0, zweites = false, schnitt = -99;
    function auf(i: number): void {
      const o = sets[i]!, klein = R.auftrag || R.wahn > 0.15;
      let seite = i ? -sets[0]!.seite : klein ? -1 : 1;
      const vor = Math.min(24, 7 + R.tempo * 0.84);
      const ort = w.voraus(vor, seite * 4.65, 8) ?? w.voraus(vor, (seite *= -1) * 4.65, 8);
      if (!ort) return;
      o.x = ort.x; o.y = ort.y; o.z = ort.z; o.seite = seite;
      o.art = +(i ? !sets[0]!.art : startY >= 2.6 || (R.z > 36 && R.z < 62 && R.x > 30));
      o.ab = R.t; o.winkel = Math.atan2(-R.dx, -R.dz); o.klein = klein; o.laut = false;
      if (R.t - schnitt > 0.65) { klang('arroyoKlappe', o, 0.88); schnitt = R.t; }
    }
    w.beiTat((e) => {
      if (e.art === 'start' || e.art === 'sturz') { flug = 0; for (const o of sets) o.ab = -99; }
    });
    w.jeBild((t) => {
      if (R.probe) return;
      if (R.luft) {
        if (!flug) { strecke = 0; startY = R.y; zweites = false; }
        if (flug < 0.09 && flug + w.dt >= 0.09 && t - sets[0]!.ab > 0.85) auf(0);
        flug += w.dt; strecke += R.tempo * w.dt;
        if (!zweites && (flug > 0.69 || strecke > 8.3) && !R.auftrag && R.wahn < 0.15 && t - sets[0]!.ab < 0.85) { zweites = true; auf(1); }
      } else flug = 0;
      for (const teil of alle) teil.netz.count = 0;
      for (const o of sets) {
        const a = t - o.ab;
        if (a < 0 || a > 2.65) continue;
        const x = o.x - R.x, z = o.z - R.z, seit = Math.abs(x * R.dz - z * R.dx);
        const k = (o.klein ? 0.67 : 1.12) * weich(0, 0.15, a) * (1 - weich(2.15, 2.65, a)) * weich(1.9, 3.8, seit);
        if (k < 0.01) continue;
        const fall = weich(0.2, 0.67, a), d = o.seite;
        if (!o.laut && a > 0.65) { o.laut = true; klang('arroyoHolz', o, o.klein ? 0.36 : 0.82); }
        const bogen = -d * (fall * Math.PI / 2 - 0.11 * Math.sin(Math.PI * weich(0.67, 0.86, a)));
        const verschub = d * 1.73 * k * (1 - Math.cos(bogen));
        const fluegel = wand[o.art]!, kostuem = o.art ? helm : hut;
        p.set(o.x + verschub * Math.cos(o.winkel), o.y + 1.73 * k * Math.abs(Math.sin(bogen)), o.z - verschub * Math.sin(o.winkel));
        q.setFromAxisAngle(Y, o.winkel).multiply(kipp.setFromAxisAngle(Z, bogen));
        fluegel.setze(fluegel.netz.count++, p, q, k);
        const staunen = Math.sin(Math.PI * weich(0.42, 0.86, a));
        p.set(o.x - Math.sin(o.winkel) * k * 0.73, o.y + 0.18 * staunen, o.z - Math.cos(o.winkel) * k * 0.73);
        q.setFromAxisAngle(Y, o.winkel - 0.22 * d);
        mann.setze(mann.netz.count++, p, q, k);
        p.y += 0.25 * staunen;
        kostuem.setze(kostuem.netz.count++, p, q, k);
        p.y -= 0.25 * staunen;
        p.x += 0.34 * k * Math.cos(o.winkel - 0.22 * d); p.z -= 0.34 * k * Math.sin(o.winkel - 0.22 * d); p.y += 1.43 * k;
        q.multiply(kipp.setFromAxisAngle(Z, -0.72 + 1.15 * weich(0.33, 0.78, a) + 0.2 * staunen));
        klinke.setze(klinke.netz.count++, p, q, k);
      }
      for (const teil of alle) teil.fertig();
    });
  });
}
