/** Uluwatu. Drei Fänge auf dem Weg zum Strand. Der Kaffee fliegt der Tasse getrennt hinterher. */
import { Group } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, glied, klang, riesenhaut, RUMMEL, TAU, weich } from './basis';

const MILCH = '#fff5cb', ROT = '#fb4638', GELB = '#ffbd29', BRAUN = '#53210e', BLAU = '#0b889b';

export function eigenheitUluwatu(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, haut = riesenhaut(b, 0.26), g = new Group();
    w.g.add(g);
    const teller = glied(b, haut, g, (f) => {
      f.kugel(0, 0, 0, 1, 0.096, 1, ROT, 0.31).lage(0, 0, 0, Math.PI / 2).reif(0, 0, -0.07, 0.93, 0.057, GELB, 0.41, 32, 8);
    });
    const tasse = glied(b, haut, g, (f) => {
      f.rohr([[0, 0.17, 0, 0.32], [0, 0.36, 0, 0.49], [0, 0.83, 0, 0.6]], (u) => u < 0.18 ? BLAU : MILCH, 0.37, { n: 14, m: 30, offen: true });
      f.reif(0.61, 0.54, 0, 0.24, 0.078, MILCH, 0.37, 22, 8);
      f.lage(0, 0.83, 0, Math.PI / 2).reif(0, 0, 0, 0.59, 0.04, BLAU, 0.41, 32, 8);
      f.lage().kugel(0, 0.52, 0.51, 0.151, 0.15, 0.046, GELB, 0.45);
      for (let i = 0; i < 10; i++) f.lage(0, 0.52, 0.51, 0, 0, i * TAU / 10).kugel(0, 0.205, 0, 0.022, 0.043, 0.03, ROT, 0.35, 5, 6);
    });
    const kaffee = glied(b, haut, g, (f) => {
      f.kugel(0, -0.21, 0, 0.554, 0.25, 0.554, BRAUN, 0.19, 12, 24, 0.42);
      f.lage(0, 0, 0, Math.PI / 2).reif(0, 0, 0, 0.468, 0.042, '#cd762a', 0.27, 24, 7);
      for (const d of [-1, 1]) f.lage(d * 0.095, 0.035, 0, 0, -d * 0.65).kugel(0, 0, 0, 0.14, 0.025, 0.246, MILCH, 0.43, 7, 14);
    });
    const schirm = glied(b, haut, g, (f) => {
      f.quader(0, 0.36, 0, 0.024, 0.55, 0.024, GELB, 0.28);
      f.rohr([[0, 0.59, 0, 0.61], [0, 0.78, 0, 0.36], [0, 0.87, 0, 0.04]], (_, v) => Math.floor(10 * v) % 2 ? ROT : MILCH, 0.34, { n: 7, m: 50, offen: true });
      f.kugel(0, 0.9, 0, 0.065, 0.08, 0.065, GELB, 0.47, 7, 10);
    });
    let schiene: string | null = null, zuletzt = -99, stand = 0, start = -99, fang = -99, fliegt = false, dx = 0, dz = 0, schief = 0, klein = false, aussen = 0, zurueck = 0, kx = 0, kz = 0;
    function werfe(): void {
      if (fliegt) return;
      klein = R.auftrag || R.wahn > 0.1;
      if (stand >= 3 || klein || R.t - fang > 12) stand = 0;
      start = R.t; fliegt = true; dx = R.dx; dz = R.dz;
      if (!g.visible) { kx = dx; kz = dz; zurueck = 0; }
    }
    function fange(): void {
      if (!fliegt) return;
      fliegt = false;
      if (R.t - start < 0.16) return;
      fang = R.t; stand++;
      schief = Math.min(0.6, Math.max(-0.6, dx * R.dz - dz * R.dx));
      if (R.t - zuletzt < 0.56) return;
      zuletzt = R.t;
      klang(stand === 3 ? 'uluwatuSchirm' : 'uluwatuPorzellan', g.position, 0.86, stand);
    }
    w.beiTat((e) => {
      if (e.art !== 'start' && e.art !== 'sturz') return;
      fliegt = false; stand = 0; fang = start = zuletzt = -99; schiene = null; schief = 0;
    });
    w.beiLandung(fange);
    w.jeBild((t) => {
      if (R.probe) { g.visible = true; return; }
      const F = R.fahrt;
      const neu = F.schiene !== schiene;
      schiene = F.schiene;
      if (R.luft) werfe();
      else if (F.schiene) {
        if (fliegt && t - start > 0.16) fange();
        else if (!fliegt && neu && t - fang > 0.65) werfe();
      } else if (fliegt) fliegt = false;
      const a = t - start, u = t - fang;
      aussen += ((stand > 0 && !(stand === 3 && !fliegt) ? 1.35 : 0) - aussen) * (1 - Math.exp(-w.dt * 3));
      g.visible = fliegt || (stand > 0 && u < 2.1);
      if (!g.visible) return;
      const stufe = fliegt ? stand + 1 : stand, offen = fliegt ? weich(0, 0.34, a) : 1 - weich(0, 0.32, u);
      const sprung = fliegt ? 0 : 0.14 * Math.exp(-5 * u) * Math.sin(u * 18);
      const k = (klein ? 0.78 : 1.12) * (fliegt && (stand === 0 || u > 1.8) ? weich(0, 0.22, a) : fliegt ? 1 : 1 - weich(1.48, 2.1, u));
      // Beim ersten Wurf kommt die Tasse groß ins Bild. Sie folgt der Richtung nur träge und bleibt nach einer Sekunde oder dem Fang zurück, statt am Fahrer zu kleben.
      const mit = fliegt && a < 1.1;
      zurueck += ((mit ? 0 : 7) - zurueck) * (1 - Math.exp(-w.dt * (mit ? 5 : 1.6)));
      const nah = 1 - Math.exp(-w.dt * 4);
      kx += ((fliegt ? R.dx : dx) - kx) * nah * 0.4; kz += ((fliegt ? R.dz : dz) - kz) * nah * 0.4;
      const vor = 4.1 + offen * 0.85 - zurueck, seit = 3.15 + 0.42 * offen + aussen + zurueck * 0.7;
      g.position.set(R.x + kx * vor - kz * seit, R.y + 0.72 - 0.23 * offen + sprung + 0.1 * Math.sin(3 * a), R.z + kz * vor + kx * seit);
      g.rotation.set(0.32, Math.atan2(-kx, -kz) - 0.27, 0.05 * Math.sin(a * 4) + schief * 0.27, 'YXZ');
      // Dreht der Fahrer weit ab, verschwindet sie, bevor sie vor die Kamera gerät.
      g.scale.setScalar(k * weich(-0.2, 0.5, kx * R.dx + kz * R.dz) * (1 - weich(4, 6, zurueck)) + 0.001);
      const bogen = offen * Math.sin(Math.PI * weich(0.12, 0.85, a));
      teller.rotation.z = -0.24 * offen;
      tasse.position.set(-0.62 * offen, 0.52 * offen + 0.15 * bogen, 0); tasse.rotation.z = 0.32 * offen;
      kaffee.visible = stufe >= 2;
      kaffee.position.set(0.58 * offen + 0.18 * bogen, 0.85 + 0.87 * offen + sprung, 0);
      kaffee.scale.set(0.93, 0.18 + 0.82 * offen, 0.93);
      kaffee.rotation.z = schief * 0.14;
      schirm.visible = stufe === 3;
      schirm.position.set(-0.2 - 0.86 * offen, 0.91 + 0.66 * offen, 0);
      schirm.scale.set(1 - 0.79 * offen, 1, 1 - 0.79 * offen);
      schirm.rotation.z = 0.41 + schief + 0.44 * offen + sprung;
    });
  });
}
