/**
 * Parkhaus: Taxi-Domino. In jeder Parkbucht der Spirale stehen Taxis hochkant auf der Stoßstange. Wer springt, grindet oder den Manual
 * hält, stößt die nächste Reihe an, und sie kippt im eigenen Tempo neben ihm um. Das letzte Taxi springt auf die Leitplanke, grindet
 * vor dem Fahrer her und stößt die nächste Bucht an, solange er nicht bloß rollt. Sonst kippt es über die Kante. Ganz unten und bei den
 * Reihen im Hof parkt das letzte Taxi rückwärts ein.
 */
import { Matrix4, Vector3 } from 'three';
import { DECK, ort, richtung, hoehe, MITTE, R } from '../../../levels/spirale';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, gischt, glied, klang, misch, riesenhaut, RUMMEL, Vielfach, weich, type Form } from './basis';

const GOLD = '#ffc215', TINTE = '#172337', WEISS = '#fff0c4', ABSTAND = 2.75, JE = 7, HINTEN = 2.5, UNTEN = 0.76, LIEGT = 0.98, Q = 11.9;

/** Schlankes Taxi, Nullpunkt in der Mitte, Nase nach +z. */
function taxi(f: Form): void {
  const k = (x: number, y: number, z: number, a: number, b: number, c: number, col: string, l: number): Form => f.kugel(x, y, z, a, b, c, col, l, 6, 12, 0.24);
  k(0, 0, 0, 1.06, 0.44, 2.5, GOLD, 0.3); k(0, 0.62, -0.2, 0.9, 0.4, 1.3, '#27405e', 0.2); k(0, 0.98, -0.2, 0.86, 0.07, 1.16, GOLD, 0.3); k(0, 1.18, -0.2, 0.42, 0.16, 0.2, WEISS, 1.5);
  for (const s of [-1, 1]) {
    f.kugel(s * 0.68, 0.1, 2.46, 0.25, 0.21, 0.12, WEISS, 1.8, 6, 8).kugel(s * 0.72, 0.1, -2.46, 0.24, 0.16, 0.1, '#ff2a3a', 1.6, 5, 8);
    for (let i = 0; i < 6; i++) f.kugel(s * 1.06, 0.03 + (i % 2 ? 0.1 : -0.1), -1 + i * 0.4, 0.03, 0.1, 0.2, TINTE, 0, 4, 6, 0.3);
    for (const z of [-1.5, 1.5]) f.lage(s * 0.98, -0.42, z, 0, Math.PI / 2).kugel(0, 0, 0, 0.36, 0.36, 0.17, '#11151f', 0, 8, 14).kugel(0, 0, 0, 0.15, 0.15, 0.19, WEISS, 0.3, 5, 8).lage();
  }
}

interface Reihe { readonly p: readonly Vector3[]; readonly t: readonly Vector3[]; readonly bucht: number; dir: 1 | -1; schau: number; seit: number; rate: number; steht: number; weg: boolean; laut: number }
type Akt = 'aus' | 'hupf' | 'schiene' | 'rein' | 'steht' | 'sturz' | 'park';
interface Bote { akt: Akt; a: number; s: number; v: number; dir: 1 | -1; reihe: number; o: Vector3; von: Vector3; vx: number; vy: number; vz: number; yaw: number; yaw0: number; roll: number; nick: number; ziel: Vector3 }

export function eigenheitWestside(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const HOF = [[33, 21, 1], [113, 21, 1], [33, 146.6, 1], [113, 146.6, 1]] as const;
    const reihen: Reihe[] = [];
    const neu = (p: Vector3[], t: Vector3[], bucht: number): void => { reihen.push({ p, t, bucht, dir: 1, schau: 0, seit: -1, rate: 1, steht: 1, weg: false, laut: -1 }); };
    for (let i = 0; i < 8; i++) neu(Array.from({ length: JE }, (_, k) => { const o = ort(i * DECK + 4 + k * ABSTAND, Q); return new Vector3(o.x, o.y, o.z); }), Array.from({ length: JE }, (_, k) => { const d = richtung(i * DECK + 4 + k * ABSTAND); return new Vector3(d.x, 0, d.z); }), i);
    // In den Aufträgen bleibt der Hof frei: Die Reihen stünden sonst mitten auf der ersten Rampe.
    if (!RUMMEL.auftrag) for (const [x, z] of HOF) neu(Array.from({ length: JE }, (_, k) => new Vector3(x + k * ABSTAND, 0, z)), Array.from({ length: JE }, () => new Vector3(1, 0, 0)), -1);

    const N = reihen.length * JE + 2, autos = new Vielfach(w.g, N, taxi, 0.32);
    autos.netz.castShadow = true;
    const funken = gischt(w.b, 4, 34, '#ffc65a', 23, 12, [1.5, 4]), rauch = gischt(w.b, 3, 26, '#c9c6d8', 29, 5, [2, 5]);
    let fn = 0, rn = 0;
    const funke = (o: Vector3, kraft: number): void => { funken.ort[fn]!.set(o.x, o.y - 0.4, o.z, 0); funken.art[fn]!.set(2.5 + 4 * kraft, 2.2 + 2 * kraft, 0.09, 1); fn = (fn + 1) % 4; };
    const qualm = (x: number, y: number, z: number, kraft: number): void => { rauch.ort[rn]!.set(x, y + 0.1, z, 0); rauch.art[rn]!.set(1.6 * kraft, 3 * kraft, 0.6, 0.4); rn = (rn + 1) % 3; };
    // Gemalte Parklücken: im Hof hinter jeder Reihe auf beiden Seiten und am Ende der Spirale
    const ENDE = new Vector3(99, 0, 41), luecke = (o: Vector3): void => {
      glied(w.b, haut, w.g, (f) => { for (const s of [-1, 1]) f.quader(0, 0.012, s * 1.5, 3.1, 0.008, 0.07, WEISS, 0.7).quader(s * 3.1, 0.012, 0, 0.07, 0.008, 1.5, WEISS, 0.7); }, o.x, o.y, o.z);
    }, haut = riesenhaut(b, 0.6), parkt = (r: Reihe, dir: 1 | -1): Vector3 => { const e = r.p[dir > 0 ? JE - 1 : 0]!; return new Vector3(e.x + dir * 9, 0, e.z); };
    luecke(ENDE);
    for (const r of reihen) if (r.bucht < 0) for (const d of [1, -1] as const) luecke(parkt(r, d));

    const M = new Matrix4(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), O = new Vector3(), T = new Vector3();
    /** Taxi mit Nase nach Z und Dach nach Y zeichnen, Mitte in O. */
    const setze = (i: number, s = 1): void => { X.crossVectors(Y, Z); M.makeBasis(X.multiplyScalar(s), Y.clone().multiplyScalar(s), Z.clone().multiplyScalar(s)).setPosition(O); autos.netz.setMatrixAt(i, M); };
    const boten: Bote[] = [0, 1].map(() => ({ akt: 'aus', a: 0, s: 0, v: 0, dir: 1, reihe: 0, o: new Vector3(), von: new Vector3(), vx: 0, vy: 0, vz: 0, yaw: 0, yaw0: 0, roll: 0, nick: 0, ziel: new Vector3() }));
    let naechster = 0, tat = -9, funkT = 0, sR: number | null = null;

    /** Kippwinkel des k-ten Autos der Reihe, a = Sekunden seit seinem Anstoß. Bis auf das letzte lehnen alle am nächsten. */
    const kipp = (a: number, letztes: boolean): number => {
      if (a <= 0) return 0;
      const e = letztes ? Math.PI / 2 : LIEGT, d = letztes ? 0.55 : 0.42, u = a / d;
      return u < 1 ? e * u ** 2.2 : e - (letztes ? 0.16 : 0.07) * Math.abs(Math.sin((a - d) * 13)) * Math.exp(-(a - d) * 5);
    };
    const STOSS = 0.215;

    const stossAn = (r: Reihe, dir: 1 | -1): void => {
      r.dir = dir; r.seit = 0; r.steht = 0; r.weg = false; r.laut = -1;
      r.rate = Math.max(0.85, Math.min(1.9, RUMMEL.tempo / 12));
    };
    const starte = (r: Reihe): void => {
      // Das letzte Taxi ist auf den Rädern gelandet und macht sich selbstständig.
      const B = boten[naechster]!, i = r.dir > 0 ? JE - 1 : 0, t = r.t[i]!, p = r.p[i]!;
      naechster = 1 - naechster;
      r.weg = true;
      B.dir = r.dir; B.a = 0; B.roll = 0; B.nick = 0; B.reihe = reihen.indexOf(r);
      B.o.copy(p).addScaledVector(t, r.dir * (0.75 + HINTEN)); B.o.y = p.y + UNTEN; B.von.copy(B.o);
      B.yaw = B.yaw0 = Math.atan2(t.x * r.dir, t.z * r.dir);
      if (r.bucht < 0) { B.akt = 'park'; B.ziel.copy(parkt(r, r.dir)); B.ziel.y = UNTEN; }
      else { B.akt = 'hupf'; B.s = r.bucht * DECK + 4 + i * ABSTAND + r.dir * 3; B.v = Math.max(9, RUMMEL.tempo); klang('westHup', B.o, 0.9, 0); }
    };
    const aufSchiene = (s: number, o: Vector3, q = 9.7): Vector3 => { const e = ort(s, q, 0.57 + 0.5); return o.set(e.x, e.y, e.z); };

    w.jeBild((t) => {
      const dt = w.dt, F = RUMMEL.fahrt;
      for (const g of [funken, rauch]) for (const o of g.ort) if (o.w >= 0) o.w = o.w > 3 ? -1 : o.w + dt;
      if (RUMMEL.luft || F.schiene || F.manualS > 0 || RUMMEL.t - RUMMEL.tat.t < 0.1) tat = t;
      const aktiv = t - tat < 0.6, dabei = t - tat < 3.2;
      // Wo auf der Spirale ist der Fahrer? Die Windung ergibt sich aus der Höhe.
      const dx = RUMMEL.x - MITTE, dz = MITTE - RUMMEL.z, q = Math.hypot(dx, dz) - R;
      sR = null;
      if (Math.abs(q) < 14) { const a = Math.atan2(dx, dz) * R; let gut = 7; for (let k = -1; k < 4; k++) { const s = a + k * 4 * DECK, h = RUMMEL.y - hoehe(s); if (s > -6 && s < 8 * DECK + 4 && Math.abs(h - 1) < gut) { gut = Math.abs(h - 1); sR = s; } } }
      const rt = sR === null ? null : richtung(sR), dirR: 1 | -1 = rt && rt.x * RUMMEL.dx + rt.z * RUMMEL.dz < 0 ? -1 : 1;

      let n = 0;
      for (const [ri, r] of reihen.entries()) {
        const m = r.p[3]!, weit = Math.hypot(m.x - RUMMEL.x, m.y - RUMMEL.y, m.z - RUMMEL.z);
        // Abstand bis zum ersten Auto in Fahrtrichtung; unter null ist man schon vorbei
        let vor = 999, dir: 1 | -1 = 1;
        if (r.bucht >= 0) { if (sR !== null && Math.abs(RUMMEL.y - m.y) < 9) { dir = dirR; vor = (r.bucht * DECK + 4 + (dir > 0 ? 0 : (JE - 1) * ABSTAND) - sR) * dir; } }
        else if (RUMMEL.y < 5 && Math.abs(RUMMEL.dx) > 0.35 && Math.abs(RUMMEL.z - m.z) < 14) { dir = RUMMEL.dx > 0 ? 1 : -1; vor = (r.p[dir > 0 ? 0 : JE - 1]!.x - RUMMEL.x) * dir; }
        const lang = 7 + RUMMEL.tempo * 0.75;
        if (r.seit < 0) {
          if (r.steht >= 1 && vor < 70 && vor > lang) r.dir = dir;
          const kommt = boten.some((B) => (B.akt === 'hupf' || B.akt === 'schiene' || B.akt === 'rein') && reihen[B.reihe + B.dir]?.bucht === r.bucht && r.bucht >= 0);
          if (r.steht > 0.95 && vor < lang && vor > -9 && aktiv && !kommt && RUMMEL.tempo > 3) stossAn(r, dir);
          if (r.steht < 1) r.steht = Math.min(1, r.steht + dt / 1.6);
        } else {
          r.seit += dt * r.rate;
          const k = Math.floor(r.seit / STOSS);
          if (k > r.laut && k < JE) { r.laut = k; klang('westKipp', r.p[r.dir > 0 ? k : JE - 1 - k]!, 0.8, k); }
          const ende = (JE - 1) * STOSS + 0.55;
          if (!r.weg && r.seit > ende && r.seit < ende + 1) { if (r.laut < 90) { r.laut = 99; const e = r.p[r.dir > 0 ? JE - 1 : 0]!; klang('westLand', e, 1); qualm(e.x, e.y, e.z, 1); } if (r.seit > ende + 0.42 && !RUMMEL.auftrag) starte(r); }
          if (r.seit > 5 && (weit > 62 || (r.seit > 16 && weit > 24)) && !boten.some((B) => B.akt === 'steht' && B.reihe === ri && weit < 50)) { r.seit = -1; r.steht = 0; r.weg = false; }
        }
        r.schau += ((r.dir > 0 ? 0 : Math.PI) - r.schau) * (1 - Math.exp(-dt * 5));
        if (weit > 130) continue;
        // Nervöses Zittern, wenn jemand ohne Trick vorbeirollt
        const bang = r.seit < 0 && r.steht >= 1 ? weich(16, 5, weit) * 0.05 : 0;
        for (let k = 0; k < JE; k++) {
          const i = r.dir > 0 ? k : JE - 1 - k, letztes = k === JE - 1, p = r.p[i]!, t0 = r.t[i]!;
          if (letztes && r.weg && r.seit >= 0) continue;
          let a = r.seit >= 0 ? kipp(r.seit - k * STOSS, letztes) : 0, s = 1;
          if (r.seit < 0 && r.steht < 1) { const u = weich(0, 1, r.steht * 1.7 - (JE - 1 - k) * 0.11); a = (letztes ? Math.PI / 2 : LIEGT) * (1 - u); if (letztes) s = Math.max(0.01, Math.min(1, r.steht * 5)); }
          a += bang * Math.sin(t * 17 + k * 1.9);
          const c = Math.cos(r.schau), sn = Math.sin(r.schau);
          T.set(t0.x * c + t0.z * sn, 0, t0.z * c - t0.x * sn);
          Z.set(0, Math.cos(a), 0).addScaledVector(T, Math.sin(a)); Y.set(0, Math.sin(a), 0).addScaledVector(T, -Math.cos(a));
          O.copy(p).addScaledVector(T, 0.75).addScaledVector(Y, UNTEN).addScaledVector(Z, HINTEN);
          setze(n++, s);
        }
      }

      for (const B of boten) {
        if (B.akt === 'aus') continue;
        const alt = B.a;
        B.a += dt;
        if (B.akt === 'hupf' || B.akt === 'schiene') {
          // Bleibt immer ein Stück vor dem Fahrer, egal wie schnell er ist.
          const ab = sR === null ? 14 : (B.s - sR) * B.dir, will = Math.max(7, Math.min(34, RUMMEL.tempo + (11 + RUMMEL.tempo * 0.4 - ab) * 1.4));
          B.v += (will - B.v) * (1 - Math.exp(-dt * 5));
          B.s += B.v * dt * B.dir;
          aufSchiene(B.s, O);
          const d = richtung(B.s, B.dir), u = B.akt === 'hupf' ? Math.min(1, B.a / 0.55) : 1;
          B.yaw = Math.atan2(d.x, d.z);
          B.o.copy(O);
          if (u < 1) { const e = ort(B.s, misch(Q, 9.7, u), UNTEN + (0.57 + 0.5 - UNTEN) * u); B.o.set(e.x, e.y + 5.2 * u * (1 - u), e.z); B.nick = 0.5 * (0.5 - u); }
          else if (B.akt === 'hupf') { B.akt = 'schiene'; klang('westSchleif', B.o, 1); funke(B.o, 1); }
          else { B.nick = 0.05 * Math.sin(t * 11); B.roll = 0.16 * Math.sin(t * 5.2) + 0.05 * Math.sin(t * 13); if ((funkT -= dt) < 0) { funkT = 0.13; O.set(B.o.x - d.x * 1.4, B.o.y, B.o.z - d.z * 1.4); funke(O, 0.7); klang('westSchleif', B.o, 0.55); } }
          const nr = B.reihe + B.dir, r = nr >= 0 && nr < 8 ? reihen[nr]! : null, zielS = r ? r.bucht * DECK + 4 + (B.dir > 0 ? 0 : (JE - 1) * ABSTAND) - B.dir * 3.6 : B.dir > 0 ? 8 * DECK - 1 : -1;
          const faellt = B.akt === 'schiene' && (!dabei || sR === null || Math.abs(ab) > 75);
          if (faellt || (!r && (B.s - zielS) * B.dir > 0 && B.dir < 0)) { B.akt = 'sturz'; B.a = 0; const n0 = ort(B.s, 12), m0 = ort(B.s, 9); const l = Math.hypot(n0.x - m0.x, n0.z - m0.z); B.vx = ((n0.x - m0.x) / l) * 3.4 + d.x * B.v * 0.6; B.vz = ((n0.z - m0.z) / l) * 3.4 + d.z * B.v * 0.6; B.vy = 4.5; klang('westWeg', B.o, 1); }
          else if ((B.s - (zielS - B.dir * B.v * 0.3)) * B.dir > 0) {
            if (r) { B.akt = 'rein'; B.a = 0; B.von.copy(B.o); const e = ort(zielS, 10.5, 0.57 + 0.5); B.ziel.set(e.x, e.y, e.z); B.reihe = nr; }
            else { B.akt = 'park'; B.a = 0; B.von.copy(B.o); B.yaw0 = B.yaw; B.ziel.copy(ENDE); B.ziel.y = UNTEN; }
          }
        } else if (B.akt === 'rein') {
          const u = Math.min(1, B.a / 0.3);
          B.o.lerpVectors(B.von, B.ziel, u); B.o.y += 1.6 * u * (1 - u); B.roll *= 0.8; B.nick = 0;
          if (u >= 1) { B.akt = 'steht'; B.a = 0; const r = reihen[B.reihe]!; if (r.seit < 0) { r.dir = B.dir; r.schau = B.dir > 0 ? 0 : Math.PI; stossAn(r, B.dir); } klang('westKrach', B.o, 1); funke(B.o, 1); qualm(B.o.x, B.o.y - UNTEN, B.o.z, 1); }
        } else if (B.akt === 'steht') {
          const z = Math.exp(-B.a * 4);
          B.nick = 0.3 * z * Math.abs(Math.sin(B.a * 14)); B.roll = 0.14 * Math.sin(t * 2.6);
          const o = Math.hypot(B.o.x - RUMMEL.x, B.o.z - RUMMEL.z);
          if (B.a > 4 && (o > 50 || B.a > 14)) B.akt = 'aus';
        } else if (B.akt === 'sturz') {
          B.vy -= 14 * dt; B.o.x += B.vx * dt; B.o.y += B.vy * dt; B.o.z += B.vz * dt; B.roll += dt * 2.6; B.nick += dt * 1.1;
          if (B.o.y < 0.6 || B.a > 5) { if (B.a < 5) { klang('westKrach', B.o, 0.8); qualm(B.o.x, 0, B.o.z, 1.6); } B.akt = 'aus'; }
        } else {
          // Vorwärts an der Lücke vorbei, dann rückwärts im Bogen hinein, einmal wippen, zweimal piepen
          const seit = Math.sin(B.yaw0) >= 0 ? 1 : -1, auf = Math.min(1, B.a / 0.75), zu = weich(0.85, 1.75, B.a), bx = B.ziel.x + seit * 6.4, bz = B.ziel.z - 1.5;
          if (B.a < 0.8) { B.o.set(misch(B.von.x, bx, auf), misch(B.von.y, UNTEN, auf ** 2), misch(B.von.z, bz, auf * auf)); B.yaw = misch(B.yaw0, (seit * Math.PI) / 2, auf); }
          else { B.o.set(misch(bx, B.ziel.x, zu), UNTEN, misch(bz, B.ziel.z, weich(0.15, 0.85, zu))); B.yaw = (seit * Math.PI) / 2 + seit * 0.55 * Math.sin(Math.PI * zu); }
          B.roll = B.a < 1.8 ? 0.12 * Math.sin(B.a * 4) * seit : 0;
          B.nick = B.a > 1.75 ? 0.12 * Math.exp(-(B.a - 1.75) * 4) * Math.sin((B.a - 1.75) * 16) : 0;
          if (alt < 0.75 && B.a >= 0.75) { klang('westQuietsch', B.o, 0.8); qualm(B.o.x, 0, B.o.z, 1.3); }
          if (alt < 1.85 && B.a >= 1.85) klang('westHup', B.o, 0.8, 1);
          if (B.a > 5 && (Math.hypot(B.o.x - RUMMEL.x, B.o.z - RUMMEL.z) > 45 || B.a > 16)) B.akt = 'aus';
        }
        if ((B.akt as Akt) === 'aus') continue;
        const cy = Math.cos(B.yaw), sy = Math.sin(B.yaw), cr = Math.cos(B.roll), sr = Math.sin(B.roll), cn = Math.cos(B.nick), nn = Math.sin(B.nick);
        Z.set(sy * cn, nn, cy * cn); X.set(cy, 0, -sy);
        T.crossVectors(Z, X); Y.copy(T).multiplyScalar(cr).addScaledVector(X, sr).normalize();
        O.copy(B.o);
        setze(n++);
      }
      autos.netz.count = n;
      autos.fertig();
    });
  }, true);
}
