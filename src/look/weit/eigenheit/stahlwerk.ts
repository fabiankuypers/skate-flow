/** Stahlwerk. Erst die glühende Rinne, dann der Abguss. Ein kleiner Guss knickt noch warm ein. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { figuren, Gelenkpose } from './abguss';
import { eigenheit, klang, RUMMEL, Vielfach, weich, type Ort } from './basis';

const STAHL = '#414056', EISEN = '#20202b', NIETE = '#a6a4ad', GLUT = '#ff5618', KERN = '#ffcb49';
const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);

export function eigenheitStahlwerk(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, p = new Vector3(), q = new Quaternion(), kipp = new Quaternion(), m = new Matrix4(), skala = new Vector3();
    const stahl = figuren(w, 3, true), pose = new Gelenkpose();
    const sockel = new Vielfach(w.g, 3, (f) => {
      f.quader(0, 0.21, 0, 1.22, 0.21, 0.91, EISEN, 0.09);
      f.quader(0, 0.45, 0, 1.13, 0.071, 0.86, GLUT, 0.8);
      f.quader(0, 0.55, 0, 1.19, 0.072, 0.88, STAHL, 0.18);
      for (let i = -3; i <= 3; i++) f.lage(i * 0.31, 0.22, 0.92, 0, 0, -0.5).kugel(0, 0, 0, 0.072, 0.156, 0.017, KERN, 0.43, 6, 8, 0.3);
    });
    const form = new Vielfach(w.g, 6, (f) => {
      f.quader(0, 1.48, 0, 0.59, 1.48, 0.91, STAHL, 0.13);
      f.quader(0, 1.48, 0.92, 0.47, 1.34, 0.062, EISEN, 0.13);
      for (const y of [0.39, 2.55]) {
        f.quader(0, y, 0, 0.628, 0.112, 1.025, NIETE, 0.12);
        for (const d of [-1, 1]) f.kugel(d * 0.41, y, 1.034, 0.078, 0.078, 0.057, EISEN, 0.1, 6, 8);
      }
      for (let i = -2; i <= 2; i++) f.quader(0, 1.46 + i * 0.28, 0.99, 0.36, 0.05, 0.04, GLUT, 0.7);
    });
    const rinne = new Vielfach(w.g, 3, (f) => {
      f.quader(0, 0.085, 0, 0.31, 0.084, 0.5, EISEN, 0.09);
      f.quader(0, 0.18, 0, 0.22, 0.042, 0.5, GLUT, 0.75).quader(0, 0.22, 0, 0.086, 0.024, 0.5, KERN, 0.68);
    });
    const spritzer = new Vielfach(w.g, 36, (f) => f.kugel(0, 0, 0, 0.054, 0.105, 0.054, KERN, 0.87, 5, 6));
    const plaetze = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, winkel: 0, ab: -99, auf: -99, pose: new Gelenkpose(), wert: 0, klein: false, laut: false }));
    let abzug = R.abzug.n, erwischt = '', zeit = 0, rang = 0, best = 0, aktiv = -1, letzte = -99;
    function freiVonSchienen(o: Ort): boolean {
      for (const r of built.rails) for (const s of r.segments) {
        const x = o.x - s.a.x, z = o.z - s.a.z, d = s.tangent;
        const u = Math.max(0, Math.min(s.length, x * d.x + z * d.z));
        if (Math.abs(o.y - s.a.y - u * d.y) < 3.2 && (x - u * d.x) ** 2 + (z - u * d.z) ** 2 < 2.8) return false;
      }
      return true;
    }
    const seiten = [4.85, -4.85, 6.35, -6.35];
    function belegt(ziel: Ort): boolean {
      for (const o of plaetze) {
        if (o.ab < -90 || o.wert !== best || !best || o.klein) continue;
        if (Math.hypot(o.x - ziel.x, o.z - ziel.z) < 4.2) return true;
      }
      return false;
    }
    function giesserei(t: number): void {
      const weg = 7.5 + Math.min(R.tempo * 0.86, 18);
      let ort: Ort | null = null;
      for (const seite of seiten) {
        const ziel = w.voraus(weg, seite);
        if (ziel && !belegt(ziel) && freiVonSchienen(ziel)) { ort = ziel; break; }
      }
      if (!ort) return;
      let nr = -1, alt = Infinity;
      for (let i = 0; i < plaetze.length; i++) {
        const o = plaetze[i]!;
        if (o.ab > -90 && Math.hypot(o.x - ort.x, o.z - ort.z) < 4.2) { nr = i; break; }
        const wert = o.ab + (o.wert > 0 && o.wert === best ? 10000 : 0);
        if (wert < alt) { nr = i; alt = wert; }
      }
      const o = plaetze[nr]!;
      o.x = ort.x; o.y = ort.y; o.z = ort.z; o.winkel = Math.atan2(-R.dx, -R.dz);
      o.ab = t; o.auf = -99; o.wert = 0; o.klein = R.auftrag; o.laut = false;
      aktiv = nr;
    }
    function frei(t: number): void {
      if (aktiv >= 0) plaetze[aktiv]!.ab = -99;
      aktiv = -1; rang = zeit = 0; erwischt = ''; pose.bereit = false; letzte = t;
    }
    w.beiTat((e) => {
      if (e.art !== 'start' && e.art !== 'sturz') return;
      frei(-99); abzug = R.abzug.n;
      if (e.art === 'start') { best = 0; for (const o of plaetze) { o.ab = -99; o.wert = 0; } }
    });
    w.jeBild((t) => {
      if (R.probe) return;
      const F = R.fahrt, art = F.trick || (F.schiene ? 'Grind' : F.manualS ? 'Manual' : '');
      const neu = abzug !== R.abzug.n;
      abzug = R.abzug.n;
      // Eine gehaltene Figur bleibt beim kleinen Ausstiegssprung erhalten.
      if (art !== erwischt) { zeit = 0; erwischt = art; }
      if (art) {
        const wert = F.grab || F.zustand === 'Lip' ? 4 : F.schiene || F.manualS > 0 ? 3 : 2;
        const ab = wert === 2 ? 0.17 : 0.23;
        if (wert >= rang && zeit < ab && zeit + w.dt >= ab && pose.nimm()) rang = wert;
        zeit += w.dt;
      }
      if (aktiv >= 0) {
        const o = plaetze[aktiv]!, x = o.x - R.x, z = o.z - R.z;
        if (x * R.dx + z * R.dz < 5 + R.tempo * 0.39 || Math.abs(z * R.dx - x * R.dz) > 11 || t - o.ab > 5) { o.ab = -99; aktiv = -1; }
      }
      if (F.schiene && aktiv < 0 && t - letzte > 0.45) {
        giesserei(t); letzte = t;
        if (aktiv >= 0) klang('stahlwerkRinne', R, 0.58);
      }
      if (neu) {
        if (aktiv < 0 && pose.bereit) giesserei(t);
        if (aktiv >= 0 && pose.bereit) {
          const o = plaetze[aktiv]!;
          o.pose.kopiere(pose); o.wert = R.abzug.punkte; o.auf = Math.max(o.ab + 0.31, t);
          best = Math.max(best, o.wert);
          o.klein ||= o.wert < 320 && o.wert < best;
          aktiv = -1;
        }
        frei(t);
      }
      let n = 0;
      sockel.netz.count = form.netz.count = rinne.netz.count = spritzer.netz.count = 0;
      for (const o of plaetze) {
        if (o.ab < -90) continue;
        const a = t - o.ab, auf = o.auf > -90, u = auf ? t - o.auf : -1;
        if (o.klein && u > 2.4) { o.ab = -99; continue; }
        const x = o.x - R.x, z = o.z - R.z, quer = Math.abs(x * R.dz - z * R.dx), vor = x * R.dx + z * R.dz;
        const k = (o.klein ? 0.78 : 1.12) * weich(0, 0.18, a) * weich(1.45, 3.8, quer) * (1 - weich(38, 48, vor)) * (o.klein ? 1 - weich(1.68, 2.4, u) : 1);
        if (k < 0.005 || vor < -6) continue;
        const dx = Math.cos(o.winkel), dz = -Math.sin(o.winkel), fall = o.klein ? weich(0.94, 1.38, u) : 0;
        const spann = weich(0, 0.24, u), hub = (1 - weich(0.43, 0.86, u)) * k;
        p.set(o.x, o.y, o.z); q.setFromAxisAngle(Y, o.winkel); sockel.setze(sockel.netz.count++, p, q, k);
        if (hub > 0.005) {
          const lang = 6.4 * k * weich(0, 0.38, a) * (1 - weich(0.1, 0.63, u));
          p.set(o.x - dz * (lang * 0.5 + 0.77 * k), o.y, o.z + dx * (lang * 0.5 + 0.77 * k));
          if (lang > 0.01) rinne.setze(rinne.netz.count++, p, q, k, k, lang);
          for (let d = -1; d <= 1; d += 2) {
            const weg = d * (0.605 + spann * 1.11) * k;
            p.set(o.x + dx * weg, o.y + 0.61 * k, o.z + dz * weg);
            q.setFromAxisAngle(Y, o.winkel).multiply(kipp.setFromAxisAngle(Z, -d * 0.24 * spann));
            form.setze(form.netz.count++, p, q, hub);
          }
        }
        if (!auf || u < 0) continue;
        if (!o.laut && u < 0.35) { o.laut = true; klang('stahlwerkForm', o, o.klein ? 0.6 : 1); }
        p.set(o.x, o.y + 0.68 * k, o.z);
        q.setFromAxisAngle(Y, o.winkel - 1.93).multiply(kipp.setFromAxisAngle(X, -fall * 1.29));
        m.compose(p, q, skala.setScalar(k * 1.81));
        stahl.setze(n++, o.pose, m);
        if (u < 0.72 && !o.klein) for (let i = 0; i < 12; i++) {
          const r = 0.46 + u * (1.3 + i % 4 * 0.34), h = (5 + i % 5) * u - 11 * u * u;
          if (h < 0) continue;
          p.set(o.x + Math.cos(i * 2.4) * r, o.y + 0.54 + h, o.z + Math.sin(i * 2.4) * r);
          spritzer.setze(spritzer.netz.count++, p, q.identity(), 1 - weich(0.29, 0.72, u));
        }
      }
      stahl.fertig(n); sockel.fertig(); form.fertig(); rinne.fertig(); spritzer.fertig();
    });
  });
}
