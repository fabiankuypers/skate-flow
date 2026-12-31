/**
 * Laternenbucht: Jeder Grind lässt Laternen steigen. Wer eine Schiene fährt, zieht eine Spur aus kleinen Papierlaternen hinter sich her, eine
 * gelandete Kombo schickt einen ganzen Ring davon los, ein Sturz pustet sie aus. Dazu die festen Bewohner: zwei Riesenlaternen, die den
 * Fahrer auf den Hügel tragen, der Wasserpuppen-Drache im Kanal, die Schildkröte, drei Frösche auf dem Kegelhut und ein Büffel auf dem Skateboard.
 */
import { Color, Euler, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { KANAL, kanalX, STUFE2 } from '../../../levels/laternenbucht';
import { SCHILDKROETE } from '../../../levels/weit/laternenbucht';
import { drachenkopf, SEIDE } from '../../ortBauViet';
import { at } from '../../tropenBau';
import type { Buehne } from '../leben';
import { schildkopf, schildlider } from '../laternenbucht';
import { eigenheit, klang, RUMMEL, TAU, Vielfach, weich, wuerfel, type Form, type Werkbank } from './basis';

const P = new Vector3(), Q = new Quaternion(), E = new Euler();
const lege = (v: Vielfach, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1, sy = s): void => v.setze(i, P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), s, sy);
const zu = (von: number, nach: number, dt: number, tempo: number): number => von + (nach - von) * (1 - Math.exp(-dt * tempo));

// --- Riesenlaternen ---------------------------------------------------------------------------------------------------------------------------------

/** Papierlaterne so groß wie ein Haus, unten offen, darin eine Flamme. Unterkante bei y = 0. */
const riese = (nacht: boolean) => (f: Form): void => {
  const L = nacht ? 0.9 : 0.62, ROT = '#ff5a34', GOLD = '#ffd268';
  f.rohr([[0, 0, 0, 1.5], [0, 1.0, 0, 2.15], [0, 2.6, 0, 2.6], [0, 4.2, 0, 2.15], [0, 5.2, 0, 0.8]], (u, v) => (Math.abs(u - 0.5) > 0.4 || Math.abs(u - 0.5) < 0.045 ? GOLD : Math.floor(v * 24) % 2 ? ROT : '#ff7a3c'), (u) => L * (1.08 - 0.3 * u), { n: 22, m: 48, offen: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, s = Math.sin(a), c = Math.cos(a); f.rohr([[s * 1.52, 0, c * 1.52, 0.05], [s * 2.17, 1.0, c * 2.17, 0.05], [s * 2.62, 2.6, c * 2.62, 0.05], [s * 2.17, 4.2, c * 2.17, 0.05], [s * 0.84, 5.2, c * 0.84, 0.05]], '#8a3a20', 0, { n: 14, m: 5 }); }
  for (const [y, R] of [[0, 1.52], [5.2, 0.82]] as const) f.lage(0, y, 0, Math.PI / 2).reif(0, 0, 0, R, 0.1, '#c98a34', 0, 32, 8).lage();
  f.kugel(0, 0.55, 0, 0.34, 0.6, 0.34, '#fff0b0', 1.2, 10, 12).rohr([[-1.5, 0, 0, 0.04], [1.5, 0, 0, 0.04]], '#8a5a2a', 0, { n: 2, m: 5 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; f.rohr([[Math.sin(a) * 1.5, -0.05, Math.cos(a) * 1.5, 0.05], [Math.sin(a) * 1.5, -0.35, Math.cos(a) * 1.5, 0.09], [Math.sin(a) * 1.5, -0.95, Math.cos(a) * 1.5, 0.03]], GOLD, 0.3, { n: 6, m: 6 }); }
};

function riesenlaternen(w: Werkbank): void {
  // Die Laterne wartet neben ihrem Platz, damit Dachlinie und Höhlentau frei bleiben; vier Leinen halten sie unten.
  const L = [{ x: 30, y: 0, z: 65, dx: 5.2, dz: 0 }, { x: -82, y: 12, z: 10, dx: 5.4, dz: 1 }].map((o) => ({ ...o, zustand: 'wartet' as 'wartet' | 'traegt' | 'weg', t: 9, nies: 99, p: new Vector3(o.x + o.dx, o.y + 3.5, o.z + o.dz), hoch: 0, gross: 1 }));
  const v = new Vielfach(w.g, 2, riese(w.b.nacht), 0.75, 'tuch'), seil = new Vielfach(w.g, 8, (f) => { f.rohr([[0, 0, 0, 0.025], [0, 1, 0, 0.025]], '#c9a05a', 0, { n: 2, m: 5 }); }, 0.8), Y = new Vector3(0, 1, 0), d = new Vector3();
  // Kommt jemand näher, niest sie: Fünf kleine Laternen fliegen heraus und hüpfen auf der Lotusplatte. Dort geht es los.
  const K = 5, klein = new Vielfach(w.g, L.length * K, papierlaterne(w.b.nacht ? 0.95 : 0.7), 0.8), FARBE = SEIDE.map((c) => new Color(c)); for (let i = 0; i < L.length * K; i++) klein.farbe(i, FARBE[(i * 3) % 8]!);
  w.beiTat((a) => { if (a.art === 'schleuder') for (const l of L) if (Math.hypot(a.x - l.x, a.z - l.z) < 7 && Math.abs(a.y - l.y) < 9) { l.zustand = 'traegt'; l.t = 0; l.hoch = -99; klang('reisePust', a, 0.8); } });
  w.jeBild((t) => {
    const dt = w.dt;
    for (const [i, l] of L.entries()) {
      l.t += dt;
      const hx = l.x + l.dx, hy = l.y + 3.5 + 0.22 * Math.sin(t * 0.8 + i * 2), hz = l.z + l.dz;
      if (l.zustand === 'traegt') {
        // Über dem Fahrer her, bis er oben den Scheitel hinter sich hat
        // Am Anfang eilt sie voraus, sonst hängt sie der Kamera im Bild
        const k = 1 - Math.exp(-dt * (9 + l.t * 14)), vor = Math.exp(-l.t * 0.9);
        l.p.lerp(d.set(RUMMEL.x + RUMMEL.dx * 3 * vor, RUMMEL.y + 2.5 + 6 * vor, RUMMEL.z + RUMMEL.dz * 3 * vor), k);
        l.hoch = Math.max(l.hoch, RUMMEL.y);
        if (!RUMMEL.luft && l.t > 0.6 || RUMMEL.y < l.hoch - 1.4 || l.t > 9) { l.zustand = 'weg'; l.t = 0; }
      } else if (l.zustand === 'weg') {
        l.p.y += dt * (3 + l.t * 2.4); l.p.x -= dt * 2.4; l.gross = 1 - weich(1.4, 4.2, l.t);
        if (l.t > 4.4) { l.zustand = 'wartet'; l.t = 0; l.p.set(hx, hy - 1.4, hz); }
      } else { l.gross = weich(0, 1.6, l.t); l.p.set(hx, hy - 1.4 * (1 - l.gross), hz); }
      l.nies += dt; const nah = l.zustand === 'wartet' && l.gross > 0.98 && Math.hypot(RUMMEL.x - l.x, RUMMEL.z - l.z) < 27 && Math.abs(RUMMEL.y - l.y) < 7;
      if (nah && l.nies > 6) { l.nies = 0; klang('sriHuch', { x: l.p.x, y: l.p.y + 2, z: l.p.z }, 0.8, 5); }
      if (l.nies > 0.5 && l.nies - dt <= 0.5) klang('reisePust', { x: l.p.x, y: l.p.y, z: l.p.z }, 0.7);
      // Erst Luft holen, dann zusammenzucken
      const blas = l.zustand !== 'wartet' ? 0 : l.nies < 0.5 ? 0.18 * weich(0, 0.4, l.nies) : l.nies < 1.4 ? -0.2 * Math.exp(-(l.nies - 0.5) * 5) * Math.cos((l.nies - 0.5) * 16) : 0;
      for (let j = 0; j < K; j++) {
        const u = l.nies - 0.5 - j * 0.13, m = i * K + j, a = (j / K) * TAU + 0.6; if (u < 0 || u > 5 || l.zustand === 'traegt') { klein.weg(m); continue; }
        const q = Math.min(1, u / 0.7), zx = l.x + Math.cos(a) * 1.35, zz = l.z + Math.sin(a) * 1.35, h = u < 0.7 ? 2.6 * Math.sin(q * Math.PI) + (l.p.y - l.y) * (1 - q) : 0.75 * Math.abs(Math.sin((u - 0.7) * 5.2));
        lege(klein, m, l.p.x + (zx - l.p.x) * q, l.y + 0.05 + h, l.p.z + (zz - l.p.z) * q, 0, u * 2, 0.25 * Math.sin(u * 9), Math.max(0.001, 1.25 * weich(0, 0.2, u) * (1 - weich(4.5, 5, u))));
      }
      const neig = l.zustand === 'traegt' ? 0.14 : 0.04 * Math.sin(t * 0.6 + i);
      lege(v, i, l.p.x, l.p.y, l.p.z, neig * RUMMEL.dz, t * 0.1, -neig * RUMMEL.dx, Math.max(0.001, l.gross * (1 + blas)), Math.max(0.001, l.gross * (1 + blas * 0.4)));
      for (let j = 0; j < 4; j++) {
        if (l.zustand !== 'wartet' || l.gross < 0.98) { seil.weg(i * 4 + j); continue; }
        // Zwei der vier Leinen führen zum Rand der Lotusplatte
        const a = j * (TAU / 4) + 0.785, r = 1.5; if (j === 1 || j === 2) P.set(l.x + 0.6, l.y + 0.05, l.z + (j === 1 ? 3.1 : -3.1)); else P.set(hx + Math.cos(a) * 2.5, l.y + 0.05, hz + Math.sin(a) * 2.5); d.set(hx + Math.cos(a) * r, l.p.y, hz + Math.sin(a) * r).sub(P); const lang = d.length();
        seil.setze(i * 4 + j, P, Q.setFromUnitVectors(Y, d.normalize()), 1, lang, 1);
      }
    }
    v.fertig(); seil.fertig(); klein.fertig();
  });
}

// --- Laternenspur -----------------------------------------------------------------------------------------------------------------------------------

const papierlaterne = (l: number) => (f: Form): void => {
  f.rohr([[0, 0, 0, 0.2], [0, 0.16, 0, 0.27], [0, 0.42, 0, 0.29], [0, 0.6, 0, 0.14]], (_u, v) => (Math.floor(v * 10) % 2 ? '#ffffff' : '#e8d8c8'), (u) => l * (1.1 - 0.4 * u), { n: 7, m: 10 });
  f.rohr([[0, -0.02, 0, 0.21], [0, 0.03, 0, 0.21]], '#7a4a2a', 0, { n: 2, m: 10 });
};

function laternenspur(w: Werkbank): void {
  const N = 64, v = new Vielfach(w.g, N, papierlaterne(w.b.nacht ? 0.95 : 0.7), 0.8), O = Array.from({ length: N }, (_, i) => ({ p: new Vector3(), vx: 0, vy: 0, vz: 0, s: 0, t: 99, ende: 8, ph: wuerfel(i) * TAU, aus: false }));
  const FARBEN = SEIDE.map((c) => new Color(c));
  let n = 0, weg = 0;
  const los = (x: number, y: number, z: number, vx = 0, vz = 0, vy = 0.7): void => { const i = n++ % N, o = O[i]!; o.p.set(x, y, z); o.vx = vx; o.vz = vz; o.vy = vy; o.t = 0; o.s = 0; o.aus = false; o.ende = 6.5 + 3 * wuerfel(n, 3); v.farbe(i, FARBEN[Math.floor(wuerfel(n, 1) * FARBEN.length)]!); };
  w.beiTat((a) => {
    if (a.art === 'sturz') { let laut = false; for (const o of O) if (o.t < o.ende && !o.aus) { o.aus = true; laut = true; } if (laut) klang('reiseFurz', a, 0.35); }
    // Je dicker die Kombo, desto größer der Ring aus Laternen
    if (a.art === 'bank' && a.kraft > 0.04) { const z = Math.round(6 + 16 * a.kraft); for (let i = 0; i < z; i++) { const b = (i / z) * TAU; los(a.x + Math.cos(b) * 1.5, a.y + 0.3, a.z + Math.sin(b) * 1.5, Math.cos(b) * 2.6, Math.sin(b) * 2.6, 1.5); } klang('sriHebt', a, 0.7, Math.min(7, Math.round(a.kraft * 7))); }
  });
  w.jeBild((t) => {
    const dt = w.dt, F = RUMMEL.fahrt;
    if (F.schiene) { weg += RUMMEL.tempo * dt; if (weg > 2.4) { weg = 0; const e = n % 2 ? 1.9 : -1.9; los(RUMMEL.x - RUMMEL.dx * 0.4 - RUMMEL.dz * e, RUMMEL.y - 0.1, RUMMEL.z - RUMMEL.dz * 0.4 + RUMMEL.dx * e, RUMMEL.dx * RUMMEL.tempo * 0.12, RUMMEL.dz * RUMMEL.tempo * 0.12); } } else weg = 2;
    for (const [i, o] of O.entries()) {
      if (o.t >= o.ende || o.s < 0) { v.weg(i); continue; }
      o.t += dt;
      if (o.aus) { o.vy -= 5 * dt; o.s -= dt * 0.7; if (o.s <= 0) { o.t = 99; v.weg(i); continue; } } else { o.vy = zu(o.vy, 1.5, dt, 0.7); o.s = weich(0, 0.35, o.t) * (1 - weich(o.ende - 1.4, o.ende, o.t)); }
      o.vx = zu(o.vx, -0.5, dt, 0.8); o.vz = zu(o.vz, 0.1 * Math.sin(t * 0.7 + o.ph), dt, 0.8);
      o.p.x += o.vx * dt; o.p.y += o.vy * dt; o.p.z += o.vz * dt;
      lege(v, i, o.p.x, o.p.y, o.p.z, 0.1 * Math.sin(t * 1.3 + o.ph), t * 0.3 + o.ph, 0.1 * Math.cos(t * 1.1 + o.ph), Math.max(0.001, o.s * 1.15));
    }
    v.fertig();
  });
}

/** Lotuskerzen treiben den Kanal hinunter und schaukeln zur Seite, wenn man hindurchfährt. */
function lotuskerzen(w: Werkbank): void {
  const N = 34, B = KANAL.z1 - KANAL.z0 - 3, y = -KANAL.tief + 0.15, v = new Vielfach(w.g, N, (f) => {
    for (const [n, r, h, c] of [[8, 0.3, 0.1, '#ff8fb0'], [6, 0.19, 0.18, '#ffc0d2']] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + h * 4, s = Math.sin(a), k = Math.cos(a); f.rohr([[s * 0.06, 0.02, k * 0.06, 0.05], [s * r * 0.75, h * 0.6, k * r * 0.75, 0.085, 0.03], [s * r, h + 0.06, k * r, 0.012]], c, w.b.nacht ? 0.45 : 0.1, { n: 5, m: 6 }); }
    f.rohr([[0, 0.02, 0, 0.055], [0, 0.17, 0, 0.055]], '#fff0c8', 0.6, { n: 2, m: 7 }).kugel(0, 0.24, 0, 0.035, 0.075, 0.035, '#ffd060', 1.3, 6, 7);
  }, 0.6), O = Array.from({ length: N }, (_, i) => ({ q: (i / N) * B + wuerfel(i) * 1.6, s: (wuerfel(i, 2) - 0.5) * 2.4, v: 0, h: 0, hv: 0 }));
  w.jeBild((t) => {
    const imKanal = RUMMEL.y < 0.4, tempo = Math.min(1, RUMMEL.tempo / 9);
    O.forEach((o, i) => {
      o.q += w.dt * (0.34 + 0.12 * wuerfel(i, 4)); if (o.q > B) o.q -= B;
      const z = KANAL.z0 + 1.5 + o.q, x = kanalX(z) + o.s, dx = x - RUMMEL.x, dz = z - RUMMEL.z, l = Math.hypot(dx, dz);
      if (imKanal && l < 1.5 && tempo > 0.1) { o.v += Math.sign(dx || 1) * 26 * w.dt * tempo; if (o.h < 0.02) { o.hv = 1.6 * tempo; klang('plopp', { x, y, z }, 0.35, i % 5); } }
      o.v = zu(o.v, ((wuerfel(i, 2) - 0.5) * 2.4 - o.s) * 0.5, w.dt, 1.6); o.s = Math.max(-1.5, Math.min(1.5, o.s + o.v * w.dt));
      o.hv -= 9.8 * w.dt; o.h = Math.max(0, o.h + o.hv * w.dt); if (o.h === 0) o.hv = 0;
      lege(v, i, kanalX(z) + o.s, y + o.h + 0.02 * Math.sin(t * 1.7 + i), z, 0.08 * Math.sin(t * 1.3 + i), i + t * 0.12, 0.08 * Math.cos(t * 1.5 + i), Math.min(1, o.q * 0.8, (B - o.q) * 0.8) * 1.15);
    });
    v.fertig();
  });
}

// --- Bewohner ---------------------------------------------------------------------------------------------------------------------------------------

/** Der Holzdrache liegt im Kanal und schläft mit halbem Kopf unter Wasser. Wer über seinen Rücken fährt, weckt ihn: Er bäumt sich auf, spuckt und erschrickt vor dem eigenen Strahl. */
function wasserpuppe(w: Werkbank): void {
  const z = 92.4, x = kanalX(z) + 1.5, f = at(0, 0, 0, 0), g = w.b.stueck((k) => { drachenkopf(k, f, 0.62, '#c8402c', '#f0b83c', false); k.tube('lack', [[0, -0.05, -0.35], [0, -0.7, -0.95], [0, -1.8, -1.0]], [0.5, 0.46, 0.5], 11, '#c8402c'); }, w.g);
  const N = 46, tropfen = new Vielfach(w.g, N, (q) => { q.kugel(0, 0, 0, 0.09, 0.13, 0.09, '#cfeef0', 0.35, 6, 8); }, 0.15), O = Array.from({ length: N }, () => ({ p: new Vector3(), v: new Vector3(), an: false }));
  let wach = 0, seit = 99, n = 0, rest = 0, huch = false;
  w.jeBild((t) => {
    const dt = w.dt, reitet = RUMMEL.fahrt.schiene === 'V-PUPPE';
    if (reitet && seit > 4) { seit = 0; huch = false; klang('schwall', { x, y: 0, z }, 0.9); }
    seit += dt;
    const an = seit < 3.6, schreck = seit > 1.05 ? Math.exp(-(seit - 1.05) * 2) : 0; // Der Fahrer ist nach anderthalb Sekunden vorbei: Bis dahin muss der Witz sitzen
    if (seit > 1.05 && !huch) { huch = true; klang('sriHuch', { x, y: 1, z }, 1, 3); }
    wach = zu(wach, an ? 1 : 0, dt, an ? 9 : 1.6);
    const zitter = schreck * 0.09 * Math.sin(t * 46);
    g.position.set(x + zitter, -1.12 + 1.75 * wach + 0.05 * Math.sin(t * 1.1) + 0.35 * schreck, z + 0.5 * schreck);
    // Blick nach Norden auf seinen Rücken, dann Schreck nach hinten
    g.rotation.set(-0.3 * wach * (seit < 1 ? 1 : 0.2) - 0.5 * schreck, Math.PI - 0.35 + 0.22 * Math.sin(t * 2) * wach, zitter);
    if (seit > 0.22 && seit < 1) { rest += dt * 58; while (rest > 1) { rest--; const o = O[n++ % N]!, a = (wuerfel(n) - 0.5) * 0.34; o.an = true; o.p.set(x - 0.4, 0.95, z - 1.4); o.v.set(-1.4 + a * 5, 5.4 + wuerfel(n, 2) * 1.6, -5.2 + a * 3); } }
    O.forEach((o, i) => { if (!o.an) { tropfen.weg(i); return; } o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < -0.9) { o.an = false; tropfen.weg(i); return; } lege(tropfen, i, o.p.x, o.p.y, o.p.z, 0, 0, 0, 0.8 + 0.6 * wuerfel(i, 6)); });
    tropfen.fertig();
  });
}

/** Die Insel in der Bucht ist eine Schildkröte. Ihr Kopf döst im Wasser, bis jemand auf dem Panzer landet, dann kommt er mit einem goldenen Brett im Maul hoch. */
function schildkroete(w: Werkbank): void {
  const f = SCHILDKROETE.rect, kopf = w.b.stueck((k) => schildkopf(k), w.g), lider = w.b.stueck((k) => schildlider(k), w.g);
  let hoch = 0, v = 0, blinz = 0, war = false;
  w.jeBild((t) => {
    const oben = RUMMEL.x > f.x0 - 3 && RUMMEL.x < f.x1 + 3 && RUMMEL.z > f.z0 - 3 && RUMMEL.z < f.z1 + 3 && RUMMEL.y < 9 && RUMMEL.y > 2;
    if (oben && !war) { klang('schwall', { x: f.x1 + 9, y: 1, z: (f.z0 + f.z1) / 2 }, 1); blinz = t + 0.5; }
    war = oben;
    v += ((oben ? 1 : 0) - hoch) * 16 * w.dt - v * 4.2 * w.dt; hoch += v * w.dt;
    if (oben && t > blinz + 0.16) blinz = t + 1.8 + 2 * wuerfel(Math.floor(t));
    const y = -4.1 + 4.1 * hoch + 0.12 * Math.sin(t * 0.7);
    kopf.position.set(0, y, 0); lider.position.set(0, y, 0);
    lider.visible = hoch < 0.4 || (t > blinz && t < blinz + 0.16);
  });
}

/** Drei Frösche hüpfen auf dem Kegelhut. So sieht jeder: Der federt. Fliegt der Fahrer los, fliegen sie ein Stück mit. */
function froesche(w: Werkbank): void {
  const X = 102, Z = 113, v = new Vielfach(w.g, 3, (f) => {
    const G = '#5fae3a', H = '#9ad25a', B = '#f0eec0';
    f.kugel(0, 0.3, -0.05, 0.34, 0.27, 0.4, G, 0.1, 12, 16).kugel(0, 0.22, 0.08, 0.3, 0.19, 0.32, B, 0.1, 10, 14).kugel(0, 0.44, 0.24, 0.29, 0.18, 0.24, G, 0.1, 10, 14);
    for (const s of [-1, 1]) f.kugel(s * 0.17, 0.62, 0.24, 0.12, 0.13, 0.11, H, 0.15, 9, 11).kugel(s * 0.18, 0.64, 0.31, 0.085, 0.095, 0.06, '#fffbe8', 0.5, 8, 10).kugel(s * 0.185, 0.64, 0.36, 0.045, 0.06, 0.025, '#17140e', 0, 6, 8).rohr([[s * 0.26, 0.24, -0.2, 0.12], [s * 0.5, 0.36, 0.02, 0.09], [s * 0.36, 0.08, -0.26, 0.06], [s * 0.52, 0.04, 0.14, 0.05]], H, 0.1, { n: 12, m: 8 }).rohr([[s * 0.2, 0.24, 0.26, 0.07], [s * 0.3, 0.12, 0.38, 0.055], [s * 0.32, 0.03, 0.5, 0.045]], G, 0.1, { n: 6, m: 7 });
    f.rohr([[-0.2, 0.42, 0.42, 0.012], [0, 0.385, 0.49, 0.014], [0.2, 0.42, 0.42, 0.012]], '#2c5a1c', 0, { n: 8, m: 5 });
  }, 0.35), O = [0, 1, 2].map((i) => ({ a: (i / 3) * TAU, h: 0, v: 0, flug: 0 }));
  w.beiTat((a) => { if (a.art === 'schleuder' && Math.hypot(a.x - X, a.z - Z) < 6) { klang('reiseQuak', a, 1); O.forEach((o, i) => { o.v = 13 + i * 2.2; o.flug = 1; }); } });
  w.jeBild((t) => {
    const nah = Math.hypot(RUMMEL.x - X, RUMMEL.z - Z);
    O.forEach((o, i) => {
      o.v -= 9.8 * w.dt; o.h += o.v * w.dt;
      if (o.h <= 0) { o.h = 0; o.flug = 0; o.v = 3.4 + 1.5 * wuerfel(i + Math.floor(t * 3)); if (nah < 24) klang('plopp', { x: X, y: 0, z: Z }, 0.18, i * 3); }
      const r = 1.35 + 0.4 * o.flug * Math.min(1, o.h / 5), streck = Math.max(-0.22, Math.min(0.24, o.v * 0.045)) + (o.h < 0.12 ? -0.2 : 0);
      lege(v, i, X + Math.cos(o.a) * r, 0.16 + o.h, Z + Math.sin(o.a) * r, o.flug * o.h * 0.5, Math.PI / 2 - o.a + 0.3 * Math.sin(t * 0.7 + i), 0, 1 - streck * 0.45, 1 + streck);
    });
    v.fertig();
  });
}

/** Der Büffel hat ein Skateboard und viel Zeit: Er rollt über das obere Reisfeld, die Rampe hinauf und wieder zurück. Kommt ihm jemand nah, springt er mit allen vieren samt Brett. */
function bueffel(w: Werkbank): void {
  const v = new Vielfach(w.g, 1, (f) => {
    const F = '#4c433f', H = '#6a5c54', K = '#d8cbb2';
    f.kugel(0, 1.3, -0.1, 0.62, 0.6, 1.12, F, 0, 16, 22).kugel(0, 1.52, 0.5, 0.52, 0.48, 0.62, F, 0, 14, 18).kugel(0, 1.42, -0.86, 0.5, 0.48, 0.42, F, 0, 12, 16);
    f.rohr([[0, 1.62, 0.85, 0.36], [0, 1.72, 1.15, 0.32], [0, 1.6, 1.42, 0.27], [0, 1.42, 1.68, 0.22]], F, 0, { n: 14, m: 14 }).kugel(0, 1.36, 1.74, 0.23, 0.17, 0.15, H, 0, 10, 12);
    for (const s of [-1, 1]) {
      // Weite Hörner nach hinten, Schlappohren, ruhige Augen
      f.rohr([[s * 0.2, 1.94, 1.12, 0.1], [s * 0.62, 2.02, 0.98, 0.09], [s * 1.0, 2.14, 0.68, 0.065], [s * 1.04, 2.34, 0.34, 0.02]], (u) => (u > 0.8 ? '#2c2622' : K), 0, { n: 18, m: 9 });
      f.rohr([[s * 0.28, 1.78, 1.05, 0.06], [s * 0.5, 1.74, 1.0, 0.11, 0.04], [s * 0.68, 1.62, 0.96, 0.03]], H, 0, { n: 8, m: 8 }).kugel(s * 0.255, 1.72, 1.36, 0.06, 0.065, 0.06, '#14100c', 0, 7, 9).kugel(s * 0.285, 1.745, 1.39, 0.018, 0.018, 0.018, '#ffffff', 0.8, 5, 6).kugel(s * 0.09, 1.38, 1.87, 0.035, 0.03, 0.03, '#1a1412', 0, 5, 6);
      for (const z of [0.62, -0.72]) f.rohr([[s * 0.32, 1.1, z, 0.2], [s * 0.34, 0.66, z + (z > 0 ? 0.06 : -0.08), 0.13], [s * 0.3, 0.32, z, 0.105]], F, 0, { n: 9, m: 10 }).rohr([[s * 0.3, 0.32, z, 0.12], [s * 0.3, 0.22, z + 0.02, 0.135]], '#1c1714', 0, { n: 3, m: 9 });
      for (const z of [0.86, -0.86]) f.lage(s * 0.3, 0.09, z, 0, Math.PI / 2).reif(0, 0, 0, 0.055, 0.045, '#f4efe2', 0.1, 14, 8).lage();
    }
    f.rohr([[0, 1.62, -1.2, 0.055], [0.08, 1.2, -1.36, 0.04], [0.02, 0.86, -1.34, 0.03], [0.02, 0.7, -1.33, 0.07], [0.02, 0.56, -1.33, 0.02]], F, 0, { n: 12, m: 7 });
    f.rohr([[0, 0.3, -1.62, 0.3, 0.03], [0, 0.18, -1.2, 0.44, 0.035], [0, 0.17, 0, 0.45, 0.035], [0, 0.18, 1.2, 0.44, 0.035], [0, 0.32, 1.64, 0.3, 0.03]], '#e8502e', 0.12, { n: 20, m: 12, bezug: [1, 0, 0] });
  }, 0.75);
  // Einmal vermessen: Oval auf dem oberen Reisfeld, die lange Seite trägt ihn in die Ostrampe. Beim Losfahren steht das ganze Netz noch nicht, deshalb erst im ersten Bild.
  const N = 220, weg: Vector3[] = []; let s = 0, h = 0, vh = 0, war = false;
  const C = [[125, 61], [134, 58.5], [143, 60], [149.4, 63.4], [151.5, 67], [149.4, 70.8], [143, 74], [134, 75.4], [125, 73], [121.6, 67]] as const;
  const bei = (u: number): [number, number] => { const q = (((u % 1) + 1) % 1) * C.length, i = Math.floor(q), a = q - i, c = (j: number) => C[(i + j + C.length) % C.length]!, m = (k: 0 | 1): number => { const [p0, p1, p2, p3] = [c(-1)[k], c(0)[k], c(1)[k], c(2)[k]]; return p1 + 0.5 * a * (p2 - p0 + a * (2 * p0 - 5 * p1 + 4 * p2 - p3 + a * (3 * (p1 - p2) + p3 - p0))); }; return [m(0), m(1)]; };
  const e1 = new Vector3(), e2 = new Vector3();
  w.jeBild((t) => {
    if (!weg.length) for (let i = 0; i < N; i++) { const [x, z] = bei(i / N); weg.push(new Vector3(x, w.boden(x, STUFE2 + 3.2, z, 6) ?? STUFE2, z)); }
    const P0 = (q: number, o: Vector3): Vector3 => { const j = ((q % N) + N) % N, i = Math.floor(j); return o.lerpVectors(weg[i]!, weg[(i + 1) % N]!, j - i); };
    // Bergauf wird er langsamer, bergab schneller
    P0(s, e1); s += (w.dt * Math.max(1.5, 4.4 - (e1.y - STUFE2) * 1.5)) / 0.37; P0(s + 2.6, e1); P0(s - 2.6, e2);
    const x = (e1.x + e2.x) / 2, z = (e1.z + e2.z) / 2, y = (e1.y + e2.y) / 2, l = Math.hypot(e1.x - e2.x, e1.z - e2.z) || 1, nah = Math.hypot(RUMMEL.x - x, RUMMEL.z - z) < 6.5 && Math.abs(RUMMEL.y - y) < 4;
    if (nah && !war && h === 0) { vh = 6.6; klang('reiseUuh', { x, y, z }, 0.7); }
    war = nah; vh -= 9.8 * w.dt; const vor = h; h = Math.max(0, h + vh * w.dt); if (h === 0) { if (vor > 0) klang('sriSetzt', { x, y, z }, 0.9); vh = 0; }
    lege(v, 0, x, y + h, z, -Math.atan2(e1.y - e2.y, l) - 0.1 * vh * (h > 0 ? 0.35 : 0), Math.atan2(e1.x - e2.x, e1.z - e2.z), 0.03 * Math.sin(t * 1.4), 1);
    v.fertig();
  });
}

export function eigenheitLaternenbucht(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => { laternenspur(w); lotuskerzen(w); }, true);
  eigenheit(b, built, (w) => { riesenlaternen(w); wasserpuppe(w); schildkroete(w); froesche(w); bueffel(w); }, true);
}
