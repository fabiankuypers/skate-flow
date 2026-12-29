/**
 * src/look/weit/spektakel/canggu.ts: die beiden Großereignisse von Canggu, bewusst schlicht: jedes zeigt genau eine Sache.
 * nr 0: Ein 125 m langer Stoffdrache zieht ruhig und hoch über dem Dorf seine Kreise. nr 1: Eine 25 m hohe Badeente reitet draußen die Welle.
 */
import { Color, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Tint } from '../../kit';
import { rng } from '../../noise';
import type { Buehne } from '../leben';
import { RUMMEL, spurVor } from '../rummel';
import { einmal, ereignis, feder, Gerippe, glatt, glocke, Huelle, klar, klemm, misch, mod, schuppen, TAU, weich, Wolke, type Ring } from './arroyo';

const P = new Vector3(), OBEN = new Vector3(0, 1, 0);

/** Dächer der Karte: darüber muss alles hinweg, was tief fliegt. x0, z0, x1, z1, Höhe. */
const DACH: readonly (readonly [number, number, number, number, number])[] = [[196, 10, 228, 44, 27], [196, 55, 228, 88, 21], [180, 99, 212, 124, 13], [196, -36, 228, -1, 20], [141, -42, 184, -12, 10], [94, -42, 130, -12, 10], [47, -42, 85, -12, 10], [-1, -42, 38, -12, 10], [-42, -42, -11, 46, 10]];
/** Flughöhe, die weich über die Dächer steigt. */
function drueber(x: number, y: number, z: number, luft: number): number {
  let h = y;
  for (const [x0, z0, x1, z1, d] of DACH) {
    const w = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1));
    if (w < 18 && h < d + luft) h += (d + luft - h) * weich(18, 4, w);
  }
  return h;
}

// --- Der Drache lebt ---------------------------------------------------------------------------------------------------------

const GLIED = 40, WEITE = 3.1, BAND = 14, GOLD = '#ffc23a';
const BUNT: readonly Tint[] = ['#e8332e', '#ff7a1f', '#ffc21f', '#38b46a', '#1fa5b4', '#3f6fd8', '#a04cc0', '#ec4f94'];

function stoffdrache(b: Buehne): Gerippe {
  const g = new Gerippe(), h = new Huelle(), z = (i: number): number => -i * WEITE;
  for (let i = 0; i < GLIED + BAND; i++) g.neu(`g${i}`, null, [0, 0, z(i)]);
  g.neu('kiefer', null, [0, 0, 0]);
  const alle = Array.from({ length: GLIED + BAND }, (_, i) => i), kiefer = g.i('kiefer');
  // Leib: Laternenglieder, jedes in seiner Farbe, dazwischen goldene Reifen, Bauch hell
  const dick = (q: number): number => misch(2.3, 2.75, weich(0, 0.2, q)) * (1 - 0.8 * weich(0.35, 1, q)), ringe: Ring[] = [];
  for (let i = 0; i < GLIED * 5 - 4; i++) { const q = i / 5, r = dick(q / GLIED) * (i % 5 === 0 ? 0.9 : 1 + 0.07 * Math.sin((mod(q, 1)) * Math.PI)); ringe.push([0, 0, z(q), r, r * 1.04, q]); }
  h.rohr(ringe.reverse(), 18, (l, w) => { const q = (1 - l) * (ringe.length - 1), i = Math.floor(q / 5); return Math.round(q) % 5 === 0 ? GOLD : Math.sin(w) < -0.55 ? '#fff0cf' : BUNT[Math.floor(i / 2) % 8]!; }, { reihe: alle, kachel: 2.2 });
  for (let i = 1; i < GLIED - 1; i++) for (const t of [0, 0.5]) {
    const q = i + t, r = dick(q / GLIED), s = r / 2.7, c = BUNT[(Math.floor(i / 2) + 4) % 8]!, kn = i;
    // Rückenkamm aus Flammen, seitlich Stofffransen
    h.flaeche([[0, r * 0.9, z(q) + 1.0 * s], [0, r + 1.5 * s, z(q) + 0.25 * s], [0, r + 3.2 * s, z(q) - 2.1 * s], [0, r + 1.0 * s, z(q) - 1.2 * s], [0, r * 0.9, z(q) - 1.1 * s]], [GOLD, c, '#fff0cf', c, GOLD], kn);
    if (t === 0) for (const e of [-1, 1]) h.flaeche([[e * r * 0.95, -0.2, z(q) + 1.1 * s], [e * (r + 1.7 * s), -1.0 * s, z(q) - 0.5 * s], [e * (r + 2.3 * s), -1.7 * s, z(q) - 2.6 * s], [e * r * 0.95, -0.3, z(q) - 1.2 * s]], [c, GOLD, '#fff0cf', c], kn);
  }
  // Vier Pfoten an zwei Stellen
  for (const i of [6, 7, 19, 20]) { const e = i % 2 ? 1 : -1, r = dick(i / GLIED), zz = z(i); h.rohr(glatt([[e * r * 0.7, -r * 0.5, zz, 0.9, 1], [e * (r + 1.2), -r - 0.4, zz - 1.2, 0.7, 0.8], [e * (r + 1.3), -r - 2.2, zz + 0.6, 0.5, 0.5], [e * (r + 1.4), -r - 2.7, zz + 1.6, 0.7, 0.45]], 12), 9, BUNT[(Math.floor(i / 2)) % 8]!, { reihe: [i], kachel: 2.2 }); for (const a of [-1, 0, 1]) h.kegel([e * (r + 1.4) + a * 0.45, -r - 2.7, zz + 1.9], [e * (r + 1.4) + a * 0.8, -r - 3.1, zz + 3.2], 0.26, GOLD, i, 6); }
  // Fünf lange Bänder am Schwanz
  for (let k = 0; k < 5; k++) for (let j = 0; j < BAND * 3 - 4; j++) {
    const pt = (jj: number): [number, number, number, number] => { const q = GLIED - 3 + jj / 3, a = (k / 5) * TAU + jj * 0.09, rr = 0.4 + 2.6 * weich(0, 14, jj); return [Math.cos(a) * rr + 0.7 * Math.sin(jj * 0.55 + k), Math.sin(a) * rr + 0.7 * Math.cos(jj * 0.5 + k * 2), z(q), Math.min(GLIED + BAND - 1, Math.round(q))]; };
    const [ax, ay, az, ka] = pt(j), [bx, by, bz, kb] = pt(j + 1), w = 0.62 * (1 - (j / (BAND * 3)) * 0.6);
    h.flaeche([[ax, ay - w, az], [bx, by - w, bz], [bx, by + w, bz], [ax, ay + w, az]], BUNT[(k * 2 + Math.floor(j / 4)) % 8]!, [ka, kb, kb, ka]);
  }
  // Kopf: breite Schnauze, große Augen, Flammenmähne, Geweih
  h.rohr(glatt([[0, 0.3, -2.2, 0.3, 0.3], [0, 0.6, -1, 2.9, 2.8], [0, 1.2, 1.4, 3.5, 2.8], [0, 1.1, 3.8, 3.0, 2.0], [0, 0.8, 6, 2.3, 1.25], [0, 0.95, 8, 2.35, 1.3], [0, 1.1, 9.3, 1.9, 1.05], [0, 1.1, 10, 0.1, 0.1]], 34), 22, (l, w) => (Math.sin(w) < -0.5 ? '#8c1f30' : l > 0.86 ? GOLD : Math.sin(w) > 0.82 ? GOLD : '#e8332e'), { reihe: [0], kachel: 2.2 });
  h.rohr(glatt([[0, -1.2, -0.8, 0.3, 0.3], [0, -1.6, 0.6, 2.6, 1.0], [0, -1.7, 3.4, 2.5, 0.85], [0, -1.6, 6, 2.0, 0.7], [0, -1.35, 8.2, 1.9, 0.75], [0, -1.2, 9.2, 0.1, 0.1]], 24), 18, (_, w) => (Math.sin(w) > 0.45 ? '#8c1f30' : Math.sin(w) > -0.1 ? GOLD : '#ff7a1f'), { reihe: [kiefer], kachel: 2.2 });
  h.rohr(glatt([[0, -0.9, 1, 0.9, 0.3], [0, -0.7, 4, 1.2, 0.3], [0, -0.35, 7, 1.0, 0.25], [0, 0.15, 8.6, 0.6, 0.18], [0, 0.4, 9.2, 0.05, 0.05]], 14), 10, '#ff6f8f', { reihe: [kiefer], kachel: 5 });
  for (const e of [-1, 1]) {
    h.kugel([e * 2.05, 3.5, 2.6], [1.35, 1.45, 1.3], '#fffaf0', 0, 18, 12); h.kugel([e * 2.25, 3.62, 3.55], [0.72, 0.86, 0.5], '#15110f', 0, 12, 8); h.kugel([e * 2.05, 4.0, 3.98], [0.24, 0.26, 0.14], '#ffffff', 0, 7, 5);
    h.rohr(glatt([[e * 0.8, 4.4, 3.8, 0.15, 0.2], [e * 2.1, 5.2, 3.2, 0.5, 0.45], [e * 3.5, 5.3, 1.6, 0.55, 0.5], [e * 4.8, 6.4, -0.6, 0.05, 0.05]], 14), 9, GOLD);
    h.kugel([e * 1.15, 1.95, 8.8], [0.62, 0.5, 0.62], GOLD, 0, 10, 7); h.kugel([e * 1.2, 1.95, 9.3], [0.28, 0.24, 0.2], '#5a1020', 0, 7, 5);
    // Geweih
    h.rohr(glatt([[e * 1.3, 3.6, -0.6, 0.55, 0.55], [e * 2.1, 6.0, -2.4, 0.42, 0.42], [e * 3.2, 7.6, -5.4, 0.25, 0.25], [e * 3.0, 9.2, -7.4, 0.04, 0.04]], 16), 9, '#fff0cf'); h.rohr(glatt([[e * 2.2, 6.2, -2.8, 0.3, 0.3], [e * 3.6, 7.6, -2.4, 0.2, 0.2], [e * 4.1, 8.9, -3.2, 0.03, 0.03]], 8), 7, '#fff0cf');
    // Barthaare wehen nach hinten
    h.rohr(glatt([[e * 1.9, 1.4, 8.4, 0.24, 0.24], [e * 4.4, 2.6, 8.2, 0.2, 0.2], [e * 6.6, 1.4, 4.4, 0.16, 0.16], [e * 7.4, 2.8, 0, 0.12, 0.12], [e * 6.8, 1.6, -4.6, 0.03, 0.03]], 26), 6, '#1fa5b4');
    for (let i = 0; i < 6; i++) { const q = i / 5, x = e * misch(2.5, 1.5, q * q), zz = misch(4, 9.1, q), l = i === 5 ? 1.5 : 0.8; h.kegel([x, 0.1, zz], [x, 0.1 - l, zz + 0.1], 0.32, '#fffaf0', 0, 6); h.kegel([x * 0.95, -1.05, zz - 0.8], [x * 0.95, -1.05 + l * 0.8, zz - 0.7], 0.28, '#fffaf0', kiefer, 6); }
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + j * 0.16, r0 = 2.5, s = Math.sin(a), c = Math.cos(a), l = 3.2 + 1.3 * ((i + j) % 2); h.flaeche([[c * r0 - s * 0.62, s * r0 + 0.3 + c * 0.62, -0.6 - j * 0.9], [c * r0 + s * 0.62, s * r0 + 0.3 - c * 0.62, -0.6 - j * 0.9], [c * (r0 + l * 0.75) + s * 0.4, s * (r0 + l * 0.75) + 0.3 - c * 0.4, -2.4 - j], [c * (r0 + l), s * (r0 + l) + 0.3, -4.8 - j * 1.1], [c * (r0 + l * 0.75) - s * 0.4, s * (r0 + l * 0.75) + 0.3 + c * 0.4, -2.6 - j]], [BUNT[(i + j * 3) % 8]!, BUNT[(i + j * 3) % 8]!, BUNT[(i + j * 3) % 8]!, GOLD, BUNT[(i + j * 3) % 8]!], 0); }
  for (let i = 0; i < 7; i++) h.kegel([(i - 3) * 0.5, -2.2, 6.8 - Math.abs(i - 3) * 0.7], [(i - 3) * 0.75, -5 - (i % 2), 5.2 - Math.abs(i - 3) * 0.5], 0.42, i % 2 ? GOLD : '#1fa5b4', kiefer, 6);
  g.netze([[h.geometrie(b, true), einmal('drachenstoff', () => { const m = new MeshStandardMaterial({ name: 'drachenstoff', vertexColors: true, map: schuppen(), bumpMap: schuppen(), bumpScale: 1.5, roughness: 0.7, emissive: new Color('#ffffff'), emissiveIntensity: 0.16 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; return klar(m, 0.5); })]]);
  for (const k of g.liste) k.matrixAutoUpdate = false;
  return g;
}

function drachenflug(b: Buehne): void {
  let w0 = 0;
  const a = { x: 0, y: 0, z: 0 }, f = { x: 0, y: 0, z: 0 };
  /** Ort des Fahrers vor d Sekunden, geglättet, damit Sprünge den Drachen nicht knicken. */
  const fahrerVor = (d: number): void => { f.x = f.y = f.z = 0; for (const q of [0, 0.6, 1.2]) { spurVor(d + q, a); f.x += a.x / 3; f.y += a.y / 3; f.z += a.z / 3; } };
  /** Bahn des Kopfs zur Zeit s, d Sekunden vor jetzt: ein weiter, ruhiger Kreis hoch um den Fahrer. Kommt aus der Höhe und steigt am Ende wieder auf. */
  const bahn = (s: number, d: number, o: Vector3): void => {
    fahrerVor(d);
    const c = RUMMEL.dauer - s, weit = 1 - weich(-1.5, 5, s), fort = weich(5, 0, c) ** 2, w = w0 - 0.7 + 0.36 * s, r = 74 + 8 * Math.sin(s * 0.5) + 60 * weit + 40 * fort;
    const x = f.x + Math.sin(w) * r, z = f.z + Math.cos(w) * r;
    o.set(x, drueber(x, f.y + 27 + 5 * Math.sin(s * 0.8) + 55 * weit + 150 * fort, z, 9), z);
  };
  const ev = ereignis(b, 0, () => { w0 = Math.atan2(RUMMEL.dx, RUMMEL.dz); }, (s) => {
    // Bahn rückwärts abtasten, dann Glied für Glied im gleichen Abstand darauflegen
    let n = 0, lang = 0;
    for (let i = 0; i < N; i++) { bahn(s - i * 0.075, i * 0.075, P); ort[i * 3] = P.x; ort[i * 3 + 1] = P.y; ort[i * 3 + 2] = P.z; if (i) { const q = i * 3; lang += Math.hypot(ort[q]! - ort[q - 3]!, ort[q + 1]! - ort[q - 2]!, ort[q + 2]! - ort[q - 1]!); } bis[i] = lang; }
    const stelle = (weg: number, o: Vector3): void => { while (n < N - 2 && bis[n + 1]! < weg) n++; const t = klemm((weg - bis[n]!) / Math.max(1e-4, bis[n + 1]! - bis[n]!), 0, 1.5), q = n * 3; o.set(misch(ort[q]!, ort[q + 3]!, t), misch(ort[q + 1]!, ort[q + 4]!, t), misch(ort[q + 2]!, ort[q + 5]!, t)); };
    for (let i = 0; i < GLIED + BAND; i++) {
      // Eine Welle läuft durch den Leib, im Takt der Musik
      stelle(i * WEITE, P); const v = Math.sin(s * 2.6 - i * 0.42) * weich(0, 8, i) * 1.0; P.y += v;
      lage[i]!.copy(P);
    }
    for (let i = 0; i < GLIED + BAND; i++) {
      const vor = lage[Math.max(0, i - 1)]!, nach = lage[Math.min(GLIED + BAND - 1, i + 1)]!;
      ZA.subVectors(vor, nach).normalize(); XA.crossVectors(OBEN, ZA).normalize(); YA.crossVectors(ZA, XA);
      const roll = 0.3 * Math.sin(s * 2.1 - i * 0.3), c = Math.cos(roll), q = Math.sin(roll);
      P.copy(XA).multiplyScalar(c).addScaledVector(YA, q); YA.multiplyScalar(c).addScaledVector(XA, -q);
      const k = e.liste[i]!, dehn = 1 + 0.09 * RUMMEL.schlag * Math.exp(-(mod(i * 0.09 - RUMMEL.takt * 0.5, 1)) * 3);
      if (i === 0) { P.multiplyScalar(1.25); YA.multiplyScalar(1.25); ZA.multiplyScalar(1.25); } else { P.multiplyScalar(dehn); YA.multiplyScalar(dehn); }
      k.matrix.makeBasis(P, YA, ZA).setPosition(lage[i]!);
      k.matrixWorldNeedsUpdate = true;
    }
    // Maul klappt im Takt: Scharnier hinten unten
    const auf = 0.08 + 0.44 * Math.pow(RUMMEL.schlag, 0.7) + 0.25 * glocke(0.5, 1, 2.4, 3, s), ki = e.k('kiefer');
    ki.matrix.copy(e.liste[0]!.matrix).multiply(M1.makeTranslation(0, -0.8, -0.4)).multiply(M2.makeRotationX(auf)).multiply(M1.makeTranslation(0, 0.8, 0.4));
    ki.matrixWorldNeedsUpdate = true;

  });
  const N = 112, ort = new Float32Array(N * 3), bis = new Float32Array(N), lage = Array.from({ length: GLIED + BAND }, () => new Vector3()), XA = new Vector3(), YA = new Vector3(), ZA = new Vector3(), M1 = new Matrix4(), M2 = new Matrix4();
  const e = stoffdrache(b);
  ev.add(e.wurzel);
}

// --- Die große Ente --------------------------------------------------------------------------------------------------------------

const GELB = '#ffcb14', SCHNABEL = '#ff6d1a';
/** Badeente, 1 hoch, Schnabel bei +z, steht auf y = 0. fein = Ringzahl; teil trennt Leib, Kopf und Unterschnabel. */
function ente(h: Huelle, fein: number, teil: 'alles' | 'leib' | 'kopf' | 'schnabel'): void {
  const n = Math.round(6 * fein), seg = Math.round(8 * fein), alles = teil === 'alles';
  if (alles || teil === 'leib') {
    h.rohr(glatt([[0, 0.56, -0.66, 0.015, 0.015], [0, 0.47, -0.55, 0.13, 0.08], [0, 0.35, -0.38, 0.31, 0.24], [0, 0.3, -0.06, 0.42, 0.31], [0, 0.31, 0.2, 0.39, 0.31], [0, 0.35, 0.4, 0.24, 0.23], [0, 0.36, 0.5, 0.02, 0.02]], n + 1), seg, GELB, { kachel: 50 });
    if (fein > 1.5) { h.kugel([0, 0.54, 0.17], [0.23, 0.14, 0.22], GELB, 0, seg, n); for (const e of [-1, 1]) h.rohr(glatt([[e * 0.33, 0.5, -0.44, 0.012, 0.012], [e * 0.41, 0.44, -0.33, 0.045, 0.08], [e * 0.43, 0.37, -0.12, 0.06, 0.15], [e * 0.41, 0.36, 0.08, 0.05, 0.13], [e * 0.37, 0.36, 0.18, 0.01, 0.01]], n), Math.round(seg * 0.7), '#ffbe08', { kachel: 50 }); }
  }
  if (alles || teil === 'kopf') {
    h.kugel([0, 0.755, 0.2], [0.25, 0.245, 0.25], GELB, 0, seg, Math.max(5, n - 1));
    h.rohr(glatt([[0, 0.735, 0.4, 0.1, 0.06], [0, 0.725, 0.5, 0.135, 0.045], [0, 0.735, 0.585, 0.1, 0.028], [0, 0.745, 0.61, 0.005, 0.005]], Math.max(3, Math.round(n * 0.6))), Math.max(6, Math.round(seg * 0.7)), SCHNABEL, { kachel: 50 });
    for (const e of [-1, 1]) { h.kugel([e * 0.105, 0.83, 0.4], [0.038, 0.05, 0.03], '#17120e', 0, fein > 1.5 ? 12 : 5, fein > 1.5 ? 8 : 3); if (fein > 1.5) h.kugel([e * 0.095, 0.85, 0.427], [0.012, 0.015, 0.01], '#ffffff', 0, 7, 5); }
    if (fein > 1.5) h.rohr(glatt([[0, 0.98, 0.18, 0.05, 0.05], [0, 1.03, 0.13, 0.035, 0.035], [0, 1.04, 0.06, 0.005, 0.005]], 8), 9, GELB, { kachel: 50 });
  }
  if (alles || teil === 'schnabel') h.rohr(glatt([[0, 0.69, 0.38, 0.085, 0.035], [0, 0.68, 0.48, 0.11, 0.028], [0, 0.69, 0.56, 0.07, 0.018], [0, 0.695, 0.58, 0.005, 0.005]], Math.max(2, Math.round(n * 0.5))), Math.max(5, Math.round(seg * 0.6)), '#e8560c', { kachel: 50 });
}

function grosseEnte(b: Buehne): void {
  const r = rng(909), GROSS = 25, GI = 190;
  let x0 = 150, tempo = 8;
  const kamm = (z: number): number => (z < 147 ? 5 : misch(5, -1.5, weich(147, 172, z)));

  const ev = ereignis(b, 1, () => {
    x0 = klemm(RUMMEL.x + RUMMEL.dx * 130 + 15, 80, 186);
    tempo = (x0 + 22) / 23;
  }, (s) => {
    const ende = RUMMEL.dauer - s, sch = RUMMEL.schlag;
    // Riesenente: schießt wie ein Korken aus dem Meer, reitet in Bögen, springt am Ende mit Salto ab
    const q = klemm((3.1 - ende) / 2.5), spr = 4 * q * (1 - q) * 40, x = x0 - tempo * s, z = 152 + 5 * Math.sin(s * 0.62) + 26 * q, auf = feder(s + 0.35, 1.9, 3.1);
    const y = misch(-34, kamm(z) - 3.4, auf) + 1.1 * Math.sin(s * 2.2) + spr - 34 * weich(0.8, 1, q), dehn = 1 + 0.045 * Math.sin(RUMMEL.takt * TAU - 0.6) + 0.1 * glocke(0.2, 0.7, 0.9, 1.6, s);
    gross.position.set(x, y, z);
    gross.scale.set(GROSS / Math.sqrt(dehn), GROSS * dehn, GROSS / Math.sqrt(dehn));
    gross.rotation.set(0.1 * Math.sin(s * 1.7) - q * TAU + 0.12 * (1 - q), -Math.PI / 2 - 0.42 - 0.4 * Math.sin(s * 0.62 + 0.9), 0.13 * Math.sin(s * 1.24 + 0.5) + 0.05 * Math.sin(RUMMEL.takt * Math.PI), 'YXZ');
    const zu = Math.atan2(RUMMEL.x - x, RUMMEL.z - z) - gross.rotation.y;
    kopf.rotation.set(-0.07 * sch + 0.05 * Math.sin(s * 1.4), klemm(mod(zu + Math.PI, TAU) - Math.PI, -0.95, 0.95) * weich(0.8, 2, s) * (1 - q), 0.09 * Math.sin(RUMMEL.takt * Math.PI));
    schnabel.rotation.x = 0.04 + 0.4 * sch;
    // Sonnenbrille fällt vom Himmel und rutscht zurecht
    const br = klemm((s - 3) / 1.1), sitz = s > 4.1 ? 0.05 * Math.exp(-4 * (s - 4.1)) * Math.abs(Math.cos(9 * (s - 4.1))) : 0;
    brille.visible = s > 3;
    brille.position.y = 0.95 * (1 - br * br) + sitz;
    brille.rotation.z = (1 - br) * 5;
    // Gischt am Bug, dazu Fontäne beim Auftauchen und beim Eintauchen
    for (let i = 0; i < GI; i++) {
      const k = K[i]!, font = i % 3 === 0, D = font ? 3.4 : 1.5, alter = font ? (ende < 1.1 ? 1.1 - ende : s - 0.1 - k.p * 0.5) : mod(s + k.p * D, D), t0 = s - alter;
      if (alter < 0 || alter > D || (!font && (q > 0.05 || t0 < 0.5))) { gischt.weg(i); continue; }
      const an = k.a * TAU, rad = font ? 9 + k.v * 9 * alter : 12.5 + 6 * alter, px = (font ? x : x0 - tempo * t0) + Math.cos(an) * rad, pz = z + Math.sin(an) * rad, st = font ? 13 + 21 * k.v : 3 + 5 * k.v, u = alter / D;
      gischt.setze(i, px, kamm(pz) + st * alter - 9 * alter * alter, pz, font ? 5 + 7 * u : 2 + 3 * u, 0.95, 0.98, 1, 0.75 * (1 - u) * weich(0, 0.1, u));
    }
    gischt.fertig();

  });

  const lack = einmal('entenlack', () => { const m = new MeshStandardMaterial({ name: 'entenlack', vertexColors: true, roughness: 0.24, emissive: new Color('#ffffff'), emissiveIntensity: 0.24 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; return klar(m, 0.5); }), gross = new Group(), kopf = new Group(), schnabel = new Group(), brille = new Group();
  const netz = (in_: Group, dy: number, dz: number, bau: (h: Huelle) => void): void => { const h = new Huelle(); bau(h); const g = h.geometrie(b); g.translate(0, -dy, -dz); const m = new Mesh(g, lack); m.frustumCulled = false; in_.add(m); };
  // Kopf dreht sich um den Hals, Unterschnabel um sein Gelenk
  netz(gross, 0, 0, (h) => ente(h, 5, 'leib')); netz(kopf, 0.55, 0.17, (h) => ente(h, 4.5, 'kopf')); netz(schnabel, 0.7, 0.38, (h) => ente(h, 3.5, 'schnabel'));
  netz(brille, 0.55, 0.17, (h) => {
    for (const e of [-1, 1]) { h.rohr(glatt([[e * 0.115, 0.832, 0.42, 0.115, 0.088], [e * 0.115, 0.832, 0.455, 0.112, 0.086], [e * 0.115, 0.832, 0.462, 0.092, 0.068], [e * 0.115, 0.832, 0.46, 0.002, 0.002]], 9), 26, (l) => (l > 0.55 ? '#141a24' : '#e8306a'), { kachel: 50 }); h.rohr(glatt([[e * 0.2, 0.85, 0.44, 0.016, 0.02], [e * 0.262, 0.855, 0.32, 0.014, 0.02], [e * 0.262, 0.845, 0.14, 0.012, 0.018]], 8), 8, '#e8306a', { kachel: 50 }); h.flaeche([[e * 0.06, 0.8, 0.4635], [e * 0.1, 0.8, 0.4635], [e * 0.17, 0.89, 0.4635], [e * 0.13, 0.895, 0.4635]], '#5f7f9f'); }
    h.rohr([[-0.03, 0.85, 0.452, 0.016, 0.016], [0.03, 0.85, 0.452, 0.016, 0.016]], 8, '#e8306a', { kachel: 50 });
  });
  kopf.position.set(0, 0.55, 0.17); schnabel.position.set(0, 0.15, 0.21);
  kopf.add(schnabel, brille); gross.add(kopf); ev.add(gross);
  const K = Array.from({ length: GI }, () => ({ a: r(), v: r(), p: r() }));
  const gischt = new Wolke(b, ev, GI, false);
}

export function spektakelCanggu(b: Buehne, _built: BuiltLevel): void {
  drachenflug(b);
  grosseEnte(b);
}
