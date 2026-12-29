/** Galleria. Der erste Trick kleidet eine Puppe ein, der zweite die Reihe. Beim vierten rollt ein Kopf. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { figuren, Gelenkpose } from './abguss';
import { eigenheit, klang, misch, RUMMEL, Vielfach, weich, type Form } from './basis';

const GOLD = '#ffc968', PINK = '#ff3265', MINT = '#4effe2', LACK = '#222342';
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
function wagen(f: Form): void {
  for (const z of [-0.39, 0.39]) {
    f.rohr([[-0.96, 1.18, z, 0.045], [-0.67, 1.15, z, 0.045], [-0.45, 0.26, z, 0.045], [0.62, 0.2, z, 0.045]], MINT, 0.55, { n: 9, m: 6 });
    for (const x of [-0.48, 0.49]) f.kugel(x, 0.14, z, 0.14, 0.14, 0.07, LACK, 0.1, 7, 10).reif(x, 0.14, z, 0.085, 0.032, PINK, 0.6, 12, 6);
    for (let i = 0; i < 7; i++) f.kugel(-0.57 + i * 0.2, 0.77, z, 0.024, 0.29, 0.024, GOLD, 0.5, 5, 6, 0.4);
    for (const y of [0.54, 0.78, 1.04]) f.kugel(0.03, y, z, 0.65, 0.037, 0.037, y > 1 ? PINK : GOLD, 0.5, 5, 8, 0.3);
  }
  for (const x of [-0.58, 0.64]) f.quader(x, 0.77, 0, 0.033, 0.29, 0.4, PINK, 0.4);
  f.quader(0, 0.5, 0, 0.64, 0.04, 0.4, GOLD, 0.36).quader(-0.96, 1.19, 0, 0.065, 0.065, 0.45, PINK, 0.5);
}

export function eigenheitGalleria(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, vKopf = new Vector3(), p = new Vector3(), q = new Quaternion(), kipp = new Quaternion(), m = new Matrix4(), lose = new Matrix4(), groesse = new Vector3();
    const reihe = (x: number, y: number, z: number, winkel: number, innen = false) => {
      const dx = Math.cos(winkel), dz = -Math.sin(winkel);
      return { x, y, z, dx, dz, winkel, innen, nr: 0, puppen: [-1, 0, 1].map((i) => ({
        x: x + i * dx * 2.12, y, z: z + i * dz * 2.12, pose: new Gelenkpose(), seit: -99,
      })) };
    };
    const reihen: ReturnType<typeof reihe>[] = [];
    for (const h of [0.35, 6.85]) {
      for (let x = 4; x < 128; x += 8) {
        reihen.push(reihe(x, h, 100.05, Math.PI));
        if (x < 50 || x > 78) reihen.push(reihe(x, h, -0.05, 0));
      }
      for (let z = 5; z < 100; z += 10) reihen.push(reihe(-0.05, h, z, Math.PI / 2), reihe(128.05, h, z, -Math.PI / 2));
    }
    // Freistehende Auslagen zwischen den Schienen. Vor dem Brett versinken sie im Sockel.
    for (const d of [-1, 1]) {
      reihen.push(reihe(64 + d * 6.7, 0, 61.5, -d * 0.32, true), reihe(64 + d * 6.7, 0, 38.5, Math.PI + d * 0.32, true));
      reihen.push(reihe(64 + d * 13, 0, 50, -d * Math.PI / 2, true), reihe(64 + d * 24, 0, 94.7, Math.PI, true));
    }
    const max = 18, puppen = figuren(w, max, false), korb = new Vielfach(w.g, 1, wagen);
    const fenster = new Vielfach(w.g, max, (f) => {
      f.kugel(0, 0.16, 0, 1.02, 0.16, 0.62, LACK, 0.14, 7, 12, 0.3).kugel(0, 0.28, 0, 1, 0.055, 0.62, MINT, 0.54, 6, 14, 0.38);
      for (const d of [-1, 1]) f.kugel(d * 0.98, 1.65, -0.51, 0.032, 1.58, 0.035, GOLD, 0.51, 5, 6, 0.3);
      f.kugel(0, 3.2, -0.51, 1.04, 0.07, 0.13, PINK, 0.56, 6, 10, 0.3);
    });
    const still = new Gelenkpose(), bild = new Gelenkpose(), erste = new Gelenkpose();
    let trick = '', gleich = 0, sprung = '', zeit = 0, fest = false, warLuft = false, gefallen = -99, fang = false;
    let letzte: (typeof reihen)[number]['puppen'][number] | undefined;
    function zeige(art: string): void {
      if (!bild.bereit && !bild.nimm()) return;
      const folge = art === trick ? gleich + 1 : 1, voll = !R.auftrag && folge % 4 === 0;
      let ziel, beste = Infinity;
      for (const r of reihen) {
        if (R.auftrag && r.innen) continue;
        const x = r.x - R.x, z = r.z - R.z, vor = x * R.dx + z * R.dz, quer = Math.abs(z * R.dx - x * R.dz);
        if (vor < 2 || quer > (vor + 7) * 0.88 || Math.abs(R.y - r.y) > 5.2) continue;
        const wert = Math.abs(vor - (voll ? 12 + R.tempo * 0.6 : 12)) + Math.abs(quer - 5) * 1.5 + 2.8 * Math.abs(R.y - r.y);
        if (wert < beste) { beste = wert; ziel = r; }
      }
      if (!ziel) return;
      trick = art; gleich = folge;
      if (gleich === 1) erste.kopiere(bild);
      const nr = ziel.nr++ % 3, alles = !R.auftrag && gleich > 1;
      for (let j = 0; j < 3; j++) {
        if (!alles && j !== nr) continue;
        const d = ziel.puppen[j]!;
        d.pose.kopiere(erste); d.seit = R.t + (alles ? 0.046 * j : 0);
      }
      // Auch das Gegenstück am Brunnen oder das Nachbarfenster übernimmt die Pose.
      if (alles) {
        let nah = 15, zweite;
        for (const r of reihen) {
          if (r === ziel || r.y !== ziel.y || r.innen !== ziel.innen) continue;
          if (r.innen ? r.z !== ziel.z : r.winkel !== ziel.winkel) continue;
          const weit = Math.hypot(r.x - ziel.x, r.z - ziel.z);
          if (weit < nah) { zweite = r; nah = weit; }
        }
        if (zweite) {
          zweite.nr++;
          for (const d of zweite.puppen) { d.pose.kopiere(erste); d.seit = R.t + 0.12; }
        }
      }
      klang('galleriaBuegel', ziel, alles ? 1 : 0.74, alles ? 3 : 1);
      if (voll) { letzte = ziel.puppen[2]; gefallen = R.t; fang = false; }
    }
    w.beiTat((e) => {
      if (e.art === 'sturz' || e.art === 'start') {
        gleich = zeit = 0; trick = sprung = ''; letzte = undefined; bild.bereit = fest = false;
        if (e.art === 'start') for (const r of reihen) { r.nr = 0; for (const d of r.puppen) { d.pose.bereit = false; d.seit = -99; } }
      }
    });
    w.beiLandung((l) => {
      if (l.luftS > 0.22 || l.tricks.length) zeige(sprung || l.tricks.at(-1) || 'Ollie');
      bild.bereit = false;
    });
    w.jeBild((t) => {
      if (R.probe || (!still.bereit && !still.nimm())) return;
      const F = R.fahrt, balance = F.zustand === 'Grind' || F.zustand === 'Manual' || F.zustand === 'Lip';
      const art = R.luft ? F.trick || (warLuft && sprung) || 'Ollie' : balance ? F.trick || F.zustand : '';
      warLuft = R.luft;
      if (art !== sprung) { sprung = art; fest = false; zeit = 0; }
      if (art && !fest && (zeit += w.dt) >= (balance ? 0.26 : 0.18)) {
        fest = bild.nimm();
        if (fest && balance) zeige(art);
      }
      const u = t - gefallen;
      if (u > 1.46) letzte = undefined;
      let n = 0;
      korb.netz.count = 0;
      for (const r of reihen) {
        const x = r.x - R.x, z = r.z - R.z, vor = x * R.dx + z * R.dz, quer = z * R.dx - x * R.dz;
        if (vor < -5 || vor > 44 || Math.abs(quer) > (vor + 12) * 1.05 || Math.abs(r.y - R.y) > 5.3 || n >= max) continue;
        // In Missionen verdeckten die freistehenden Auslagen Ringe.
        if (r.innen ? R.auftrag : !r.nr) continue;
        const wert = weich(44, 32, Math.hypot(x, z));
        for (const d of r.puppen) {
          const a = Math.abs((d.z - R.z) * R.dx - (d.x - R.x) * R.dz);
          const frei = r.innen ? Math.max(weich(1.3, 2.7, a), weich(7, 15, vor)) : 1;
          const k = wert * frei * (R.auftrag ? 0.76 : 1);
          if (k < 0.015 || n >= max) continue;
          const pose = d.pose.bereit ? d.pose : still, alter = t - d.seit;
          const schnapp = Math.sin(Math.PI * weich(0, 0.43, alter));
          p.set(d.x, d.y, d.z); q.setFromAxisAngle(Y, r.winkel);
          fenster.setze(n, p, q, k);
          p.y += (0.36 + 0.32 * schnapp) * k;
          q.setFromAxisAngle(Y, r.winkel - 1.93 + 0.65 * schnapp);
          m.compose(p, q, groesse.setScalar(k * (d.pose.bereit ? 1.52 : 1.31)));
          if (d === letzte && u > 0.18) {
            const fall = weich(0.23, 0.74, u), fahrt = (u - 0.74) * 5.6, aus = 1 - weich(1.15, 1.46, u);
            p.set(d.x + r.dx * fahrt - r.dz * 1.24, d.y, d.z + r.dz * fahrt + r.dx * 1.24);
            q.setFromAxisAngle(Y, r.winkel);
            korb.setze(0, p, q, k * aus * weich(0.18, 0.37, u) * 1.22); korb.netz.count = 1;
            if (!fang && u > 0.74) { klang('galleriaKorb', p); fang = true; }
            lose.multiplyMatrices(m, pose.kopf);
            vKopf.setFromMatrixPosition(lose);
            p.lerpVectors(vKopf, p, fall);
            p.y = misch(vKopf.y, d.y + 1.28 * k, fall) + 0.74 * Math.sin(Math.PI * fall);
            q.multiply(kipp.setFromAxisAngle(Z, -fall * 5.7));
            lose.compose(p, q, groesse.setScalar(k * (1.52 + fall * 0.75) * aus));
          }
          puppen.setze(n++, pose, m, d === letzte && u > 0.18 ? lose : undefined, d.pose.bereit);
        }
      }
      puppen.fertig(n); fenster.netz.count = n; fenster.fertig(); korb.fertig();
    });
  });
}
