/**
 * Ubud: Ochs am Berg. An Brückenköpfen, Stufen und Baumhäusern sitzen moosgrüne Steinfrösche mit Seerosenblatt. Sie tanzen
 * nur, solange der Fahrer in der Luft ist. Berührt er Boden oder Schiene, erstarren sie in genau dieser Haltung; beim nächsten Sprung
 * geht es dort weiter. Wer gerade hüpft, hängt noch einen Moment in der Luft und plumpst dann. Nach einem langen Flug merkt einer das
 * Ende nicht, tanzt allein weiter und wird ertappt.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, gischt, klang, RUMMEL, TAU, Vielfach, weich, wuerfel, type Form } from './basis';

// Bewusst Tiere: Dunkle Steinfiguren mit Menschengesicht sahen aus wie eine Karikatur der Leute dort.
const STEIN = ['#77796a', '#6b6f60', '#828271', '#70745f'] as const, BAUCH = '#a89f88', MUND = '#4c3a33', FUSS = '#6d6f60', BLATT = '#33613a', BLATTRAND = '#6c8a4a', BLUETE = '#d9849f', STIEL = '#4d6a34', LEUCHT = 0.05;
/** Verwitterter grüner Stein in festen Flecken. */
const stein = (u: number, v: number): string => STEIN[Math.floor(wuerfel(Math.floor(u * 9) * 17 + Math.floor(v * 11), 3) * 3.999)]!;

/** Standorte paarweise, x, ungefähre Höhe, z; H setzt denselben Ort auf beide Hänge. */
const H = (x: number, z: number, y: number): [number, number, number][] => [[x, y, z], [160 - x, y, z]];
const PLAETZE: readonly (readonly [number, number, number])[] = [
  [75, 1, 48.5], [88.8, 1, 48.5], [74.6, 1, 83], [89.2, 1, 83], [77.6, 1, 116], [82.4, 1, 116], [76, 1, 7], [84, 1, 7],
  ...H(49, 105.6, 3), ...H(49, 118.6, 3), ...H(31, 106.4, 3), ...H(33, 118.4, 3), ...H(20.6, 88, 4), ...H(31.6, 88, 4), ...H(20.4, 50, 6), ...H(31.6, 50, 6), ...H(48.6, 49.4, 6), ...H(48.6, 62.6, 6), ...H(20.4, 25, 4), ...H(31.6, 25, 4),
  [74.4, 29, 172], [85.6, 29, 172], [74.6, 20, -40], [85.4, 20, -40], [-28.4, 18, 104], [-17.6, 18, 104], [177.4, 17, 104], [188.6, 17, 104],
];

/** Gelenke: Neigung und Hüftschwung, Kopf, je Seite Arm vor/seitlich, Ellbogen vor/seitlich, Bein, Knie; dazu Hüpfer (m) und Drehung. */
interface Haltung { beuge: number; hueft: number; kopf: number; kopfD: number; av: [number, number]; as: [number, number]; ev: [number, number]; es: [number, number]; b: [number, number]; k: [number, number]; hopp: number; dreh: number }
const leer = (): Haltung => ({ beuge: 0, hueft: 0, kopf: 0, kopfD: 0, av: [0, 0], as: [0.12, 0.12], ev: [0, 0], es: [0, 0], b: [0, 0], k: [0, 0], hopp: 0, dreh: 0 });

/** Vier alberne Tänze. p zählt Schläge. */
function tanze(h: Haltung, art: number, p: number): void {
  const s = Math.sin(p * Math.PI), c = Math.cos(p * Math.PI), d = Math.abs(s), halb = Math.sin(p * Math.PI * 0.5);
  if (art === 0) {
    // Disco: ein Arm zeigt schräg in den Himmel, die Hüfte schlägt dagegen aus
    const l = halb > 0 ? 1 : 0, k = weich(0, 0.5, Math.abs(halb));
    for (const i of [0, 1] as const) { const an = i === l ? k : 0; h.as[i] = 0.5 + 2.1 * an; h.av[i] = 0.1; h.ev[i] = 1.9 * (1 - an); h.es[i] = 0; h.b[i] = 0.25 * d * (i === l ? 1 : 0); h.k[i] = 0.3 * d + 0.35 * h.b[i]; }
    h.hueft = 0.34 * Math.sign(halb) * k; h.beuge = -0.06; h.kopf = -0.22 * Math.sign(halb) * k; h.kopfD = 0.5 * Math.sign(halb) * k; h.hopp = 0;
  } else if (art === 1) {
    // Huhn: Ellbogen flattern, Knie tief, der Kopf pickt
    for (const i of [0, 1] as const) { h.as[i] = 0.65 + 0.75 * d; h.av[i] = -0.35; h.ev[i] = 0.7; h.es[i] = -2.1; h.b[i] = 0.75 + 0.3 * c * (i ? 1 : -1); h.k[i] = 1.25; }
    h.beuge = 0.42 + 0.16 * c; h.hueft = 0.12 * s; h.kopf = 0; h.kopfD = 0.35 * halb; h.hopp = 0.1 * d;
  } else if (art === 2) {
    // Hampelmann mit hohen Knien
    const l = halb > 0 ? 1 : 0;
    for (const i of [0, 1] as const) { h.as[i] = 0.5 + 2.2 * d; h.av[i] = 0; h.ev[i] = 0; h.es[i] = 0.5 * d; h.b[i] = i === l ? 1.5 * d : -0.1 * d; h.k[i] = i === l ? 1.7 * d : 0.1; }
    h.beuge = 0; h.hueft = 0.16 * (l ? -1 : 1) * d; h.kopf = 0.24 * (l ? 1 : -1) * d; h.kopfD = 0; h.hopp = 0.55 * d;
  } else {
    // Welle: Arme waagerecht, Unterarme abwechselnd rauf und runter, der Kopf wandert
    for (const i of [0, 1] as const) { const q = i ? 1 : -1; h.as[i] = 1.5 + 0.2 * s * q; h.av[i] = 0; h.ev[i] = 0; h.es[i] = 1.5 * (halb * q > 0 ? 1 : -1) * weich(0, 0.35, Math.abs(halb)); h.b[i] = 0.35 + 0.2 * s * q; h.k[i] = 0.7 + 0.2 * s * q; }
    h.beuge = -0.12; h.hueft = 0.26 * c; h.kopf = -0.3 * c; h.kopfD = 0.75 * halb; h.hopp = 0;
  }
}

export function eigenheitUbud(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const N = PLAETZE.length, G = 1.28;
    const teil = (n: number, bau: (f: Form) => void): Vielfach => { const v = new Vielfach(w.g, n, bau, 0.92, 'stein'); v.netz.castShadow = true; return v; };
    const rumpf = teil(N, (f) => f.kugel(0, 0.02, 0, 0.42, 0.3, 0.34, stein, LEUCHT).kugel(0, 0.32, 0.03, 0.45, 0.42, 0.39, stein, LEUCHT).kugel(0, 0.24, 0.13, 0.35, 0.4, 0.34, BAUCH, LEUCHT));
    // Breites Froschmaul, Augen oben auf dem Kopf, keine Nase, keine Ohren
    const kopf = teil(N, (f) => {
      f.kugel(0, 0.24, 0.02, 0.5, 0.27, 0.4, stein, LEUCHT).kugel(0, 0.13, 0.07, 0.46, 0.2, 0.38, BAUCH, LEUCHT);
      f.rohr(Array.from({ length: 13 }, (_, i) => { const a = -1.15 + (i * 2.3) / 12; return [0.475 * Math.sin(a), 0.19 + 0.05 * a * a, 0.055 + 0.41 * Math.cos(a), 0.022] as [number, number, number, number]; }), MUND, 0.2, { n: 24, m: 6 });
      for (const s of [-1, 1]) f.kugel(s * 0.25, 0.47, 0.06, 0.17, 0.17, 0.16, stein, LEUCHT).kugel(s * 0.26, 0.49, 0.13, 0.125, 0.125, 0.115, '#ded3b4', 0.1, 10, 14).kugel(s * 0.07, 0.31, 0.385, 0.016, 0.012, 0.012, STIEL, 0, 6, 8);
    });
    const pupille = teil(N, (f) => { for (const s of [-1, 1]) f.kugel(s * 0.26, 0.49, 0.235, 0.066, 0.034, 0.022, '#15120e', 0, 6, 10); });
    const oberarm = teil(N * 2, (f) => f.rohr([[0, 0.02, 0, 0.12], [0, -0.2, 0, 0.1], [0, -0.38, 0, 0.085]], stein, LEUCHT, { n: 6, m: 10 }));
    const zehen = (f: Form, y: number, z: number, l: number): void => { for (const d of [-1, 0, 1]) f.rohr([[0, y, z, 0.04], [d * 0.13, y - 0.02, z + l * (d ? 0.85 : 1), 0.034]], FUSS, LEUCHT, { n: 3, m: 8 }).kugel(d * 0.13, y - 0.02, z + l * (d ? 0.85 : 1), 0.062, 0.05, 0.062, FUSS, LEUCHT, 7, 9); };
    const unterarm = teil(N * 2, (f) => { f.rohr([[0, 0, 0, 0.09], [0, -0.2, 0, 0.08], [0, -0.4, 0, 0.07]], stein, LEUCHT, { n: 6, m: 10 }); zehen(f, -0.42, 0, 0.17); });
    const oberbein = teil(N * 2, (f) => f.rohr([[0, 0.04, 0, 0.22], [0, -0.2, 0, 0.18], [0, -0.4, 0, 0.12]], stein, LEUCHT, { n: 6, m: 10 }));
    const unterbein = teil(N * 2, (f) => { f.rohr([[0, 0, 0, 0.12], [0, -0.2, 0, 0.1], [0, -0.38, 0, 0.08]], stein, LEUCHT, { n: 6, m: 10 }); zehen(f, -0.42, 0.02, 0.3); });
    // Die einen halten ein Seerosenblatt am Stiel, die anderen tragen eins mit Blüte als Hut.
    const blatt = (f: Form, y: number, r: number): void => { f.kugel(0, y, 0, r, 0.035, r, BLATTRAND, LEUCHT, 8, 28).kugel(0, y + 0.02, 0, r * 0.9, 0.035, r * 0.9, BLATT, LEUCHT, 8, 28); };
    const schirm = teil(N, (f) => { f.rohr([[0, 0.3, 0, 0.028], [0, -1.0, 0, 0.028]], STIEL, LEUCHT, { n: 3, m: 7 }); blatt(f, -1.02, 0.42); });
    const hut = teil(N, (f) => { blatt(f, -0.12, 0.44); for (let i = 0; i < 7; i++) f.kugel(0.12 * Math.sin((i * TAU) / 7), 0, 0.12 * Math.cos((i * TAU) / 7), 0.075, 0.12, 0.075, BLUETE, 0.4, 7, 9); f.kugel(0, 0.02, 0, 0.07, 0.07, 0.07, '#ffe06a', 0.5, 7, 9); });
    // Sockel aus Bruchstein, damit die Paare auch im Gras auffallen
    const staub = gischt(w.b, 3, 26, '#d8cdb0', 41, 9);
    let staubNr = 0;
    const wolke = (x: number, y: number, z: number): void => { staub.ort[staubNr]!.set(x, y + 0.08, z, 0); staub.art[staubNr]!.set(1.6, 2.2, 0.3, 0.7); staubNr = (staubNr + 1) % 3; };

    const F = PLAETZE.map(([x, y0, z], i) => ({ i, x, y: w.boden(x, y0 + 0.6, z, 6) ?? -99, z, h: leer(), p: i * 0.37, art: Math.floor(i / 2) % 4, tanz: Math.floor(i / 2) % 4, tempo: 0.92 + 0.16 * wuerfel(i), yaw: Math.atan2(80 - x || 0.01, 60 - z), zu: 0, hopp: 0, vy: 0, haengt: 0, kipp: 0, starr: 9, wackelt: wuerfel(i, 5) > 0.62, dirty: true }));
    const wurzel = new Matrix4(), R = new Matrix4(), K = new Matrix4(), A = new Matrix4(), T = new Matrix4(), e = new Euler(), q = new Quaternion(), v = new Vector3(), eins = new Vector3(1, 1, 1);
    /** Kind = Eltern × Lage; Drehung in XYZ-Folge. */
    const kind = (aus: Matrix4, eltern: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => aus.multiplyMatrices(eltern, T.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'ZYX')), eins));

    let luftS = 0, schlag = 0, ton = 0, allein = -1, alleinS = 0;
    w.jeBild((t) => {
      const dt = w.dt, war = luftS > 0.12;
      for (const o of staub.ort) if (o.w >= 0) o.w = o.w > 3 ? -1 : o.w + dt;
      if (RUMMEL.luft) luftS += dt;
      else {
        if (war) {
          klang('ubudStarr', { x: RUMMEL.x + RUMMEL.dx * 6, y: RUMMEL.y, z: RUMMEL.z + RUMMEL.dz * 6 }, Math.min(1, 0.45 + luftS * 0.3), 0);
          // Nach einem langen Flug merkt der Nächste voraus nicht, dass es vorbei ist.
          if (luftS > 1.25) {
            let gut = 1e9; allein = -1;
            for (const f of F) { const dx = f.x - RUMMEL.x, dz = f.z - RUMMEL.z, d = Math.hypot(dx, dz), vor = (dx * RUMMEL.dx + dz * RUMMEL.dz) / (d || 1); if (d > 7 && d < 48 && vor > 0.55 && Math.abs(f.y - RUMMEL.y) < 6 && d - 20 * vor < gut) { gut = d - 20 * vor; allein = f.i; } }
            alleinS = 1.7;
          }
          for (const f of F) { f.starr = 0; f.haengt = f.h.hopp > 0.12 ? 0.75 : 0; }
        }
        luftS = 0;
      }
      const tanzt = luftS > 0.12;
      if (tanzt || allein >= 0) {
        schlag += dt * 5.6;
        if (schlag >= 1) { schlag -= 1; ton++; const f = allein >= 0 && !tanzt ? F[allein]! : null; klang('ubudTakt', f ?? { x: RUMMEL.x + RUMMEL.dx * 7, y: RUMMEL.y, z: RUMMEL.z + RUMMEL.dz * 7 }, f ? 0.9 : Math.min(1, 0.55 + luftS * 0.25), ton); }
      } else schlag = 0.99;
      if (allein >= 0 && !tanzt) {
        alleinS -= dt;
        if (alleinS <= 0) { const f = F[allein]!; f.starr = 0; f.haengt = 0; klang('ubudUps', f, 1); allein = -1; }
      } else if (tanzt) allein = -1;

      let n = 0;
      const gemeinsam = luftS > 1.4;
      for (const f of F) {
        const dx = RUMMEL.x - f.x, dz = RUMMEL.z - f.z, d = Math.hypot(dx, dz), dy = RUMMEL.y - f.y, los = (tanzt && (RUMMEL.wahn < 0.4 || d < 28)) || f.i === allein;
        if (f.y < -50 || d > 95) { f.dirty = false; continue; }
        if (los) {
          // Bei langen Flügen tanzen alle dasselbe, im gleichen Takt, mit Drehung.
          f.p += dt * 2.8 * f.tempo * (1 + 0.25 * Math.min(2, luftS));
          f.tanz = gemeinsam ? 2 : f.art;
          tanze(f.h, f.tanz, f.p);
          if (gemeinsam) f.zu += dt * 5.2;
          let a = Math.atan2(dx, dz) + f.zu - f.yaw;
          a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
          f.yaw += a * (1 - Math.exp(-dt * 7));
          f.hopp = f.h.hopp; f.vy = 0; f.starr = 0; f.haengt = 0;
        } else {
          f.starr += dt; f.zu = 0;
          if (f.haengt > 0) f.haengt -= dt;
          else if (f.hopp > 0) { f.vy -= 11 * dt; f.hopp += f.vy * dt; if (f.hopp <= 0) { f.hopp = 0; f.h.hopp = 0; f.vy = 0; if (d < 45) { wolke(f.x, f.y, f.z); klang('ubudPlumps', f, 0.8, f.i % 5); } } }
        }
        // Wer angefahren wird, kippt steif zur Seite und federt wieder hoch.
        const nah = Math.abs(dy) < 2.4 ? weich(2.5, 1.0, d) : 0;
        f.kipp += (nah - f.kipp) * (1 - Math.exp(-dt * (nah > f.kipp ? 18 : 4)));
        const wack = !los && f.wackelt && f.starr > 0.9 && f.starr < 3.4 ? 0.13 * Math.sin((f.starr - 0.9) * 9) * weich(0.9, 1.6, f.starr) * (1 - weich(2.2, 3.4, f.starr)) : 0;
        const h = f.h, seit = (dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)) > 0 ? 1 : -1;
        const tief = (i: 0 | 1): number => 0.42 * Math.cos(h.b[i]) + 0.5 * Math.cos(h.b[i] - h.k[i]), huefte = Math.max(tief(0), tief(1));
        wurzel.compose(v.set(f.x, f.y + f.hopp * G, f.z), q.setFromEuler(e.set(0, f.yaw, 0)), eins).multiply(T.compose(v.set(0, 0, 0), q.setFromEuler(e.set(0, 0, seit * 1.25 * f.kipp + wack)), eins.set(G, G, G)));
        eins.set(1, 1, 1);
        const i2 = n * 2;
        rumpf.netz.setMatrixAt(n, kind(R, wurzel, 0.12 * h.hueft, huefte, 0, h.beuge, 0, h.hueft));
        kopf.netz.setMatrixAt(n, kind(K, R, 0, 0.68, 0.02, -h.beuge * 0.8, h.kopfD, h.kopf));
        // Die Augen folgen dem Fahrer auch dann, wenn alles andere aus Stein ist.
        let blick = Math.atan2(dx, dz) - f.yaw - h.kopfD;
        blick = ((blick + Math.PI) % TAU + TAU) % TAU - Math.PI;
        pupille.netz.setMatrixAt(n, kind(A, K, 0.055 * Math.max(-1, Math.min(1, blick * 1.2)), 0.03 * Math.max(-1, Math.min(1, dy * 0.3)), 0));
        for (const i of [0, 1] as const) {
          const s = i ? 1 : -1;
          oberarm.netz.setMatrixAt(i2 + i, kind(A, R, s * 0.43, 0.56, 0, -h.av[i], 0, s * h.as[i]));
          unterarm.netz.setMatrixAt(i2 + i, kind(A, A, 0, -0.38, 0, -h.ev[i], 0, s * h.es[i]));
          if (i === 1) { if (f.i % 2 === 0) schirm.netz.setMatrixAt(n, kind(A, A, 0.02, -0.46, 0.08, 1.2, 0, 0.35)); else schirm.weg(n); }
          oberbein.netz.setMatrixAt(i2 + i, kind(A, wurzel, s * 0.19, huefte, 0, -h.b[i], 0, s * 0.06));
          unterbein.netz.setMatrixAt(i2 + i, kind(A, A, 0, -0.4, 0, h.k[i]));
        }
        if (f.i % 2) hut.netz.setMatrixAt(n, kind(A, K, 0, 0.76, 0, 0.1 * Math.sin(f.p * 3), 0, -0.6 * h.kopf)); else hut.weg(n);
        n++;
      }
      for (const x of [rumpf, kopf, pupille, schirm, hut]) { x.netz.count = n; x.fertig(); }
      for (const x of [oberarm, unterarm, oberbein, unterbein]) { x.netz.count = n * 2; x.fertig(); }
      if (RUMMEL.probe && t < 0) wolke(80, -50, 0);
    });
  });
}
