/**
 * src/look/weit/begleiter.ts: das Rudel, das dem Fahrer ab Stufe 1 nachjagt, je Karte ein anderes. Bewegung in mengeRudel.ts, Körper in mengeTier.ts.
 * Arroyo: Kameradrohnen und ein Fotografenwagen auf der Straße. Koh Phangan: Laternenfische. Canggu: drei Straßenhunde. Ubud: Affenbande. Uluwatu: Möwen und Mantas. Regenbogen: Papierflieger.
 */
import { Matrix4, Vector3, type Camera } from 'three';
import { createLevelRaycaster } from '../../levels/lib/bvh';
import type { BuiltLevel } from '../../levels/types';
import { TON } from '../druck';
import { ball, loft } from '../ortBau';
import { at } from '../tropenBau';
import type { Buehne } from './leben';
import { dreh, weich } from './mengeNetz';
import { Rudel, affenRuhe, leinenSucher, type Glied, type Platz, type Stil } from './mengeRudel';
import { schatten } from './mengeSchatten';
import { tierNetz, type Art, type TierNetz } from './mengeTier';
import { RUMMEL } from './rummel';

const keil = (abstand: number, hoch: number) => (i: number, r: () => number): { seite: number; hoch: number; spaet: number; vor: number } => {
  const n = Math.floor(i / 2);
  return { seite: (i % 2 ? 1 : -1) * (abstand + n * 0.95), hoch: hoch + n * 0.4 + r() * 0.4, spaet: 0, vor: 5.5 - n * 1.3 };
};
/** Fischschwarm: zwei lockere Wolken links und rechts, einzelne hoch darüber. */
const schwarm = (i: number, r: () => number): { seite: number; hoch: number; spaet: number; vor: number } => ({ seite: (i % 2 ? 1 : -1) * (3.5 + r() * 2.6), hoch: 0.6 + r() * 2.8, spaet: 0, vor: r() * 7 - 0.5 });

interface Gruppe { readonly art: Art; readonly stil: Stil; readonly gross: number; readonly farben: readonly string[] }
const RUDEL: Readonly<Record<string, readonly Gruppe[]>> = {
  arroyo: [{ art: 'drohne', gross: 1.15, farben: ['#ffffff'], stil: { max: 9, schritt: 3, seed: 41, flug: (i, r) => ({ seite: (i % 2 ? 1 : -1) * (3.5 + (i % 3) * 0.8), hoch: 1.5 + (i % 4) * 0.6 + r() * 0.4, spaet: 0, vor: 1 + ((i * 2) % 5) * 1.1 }) } }],
  kohPhangan: [{ art: 'fisch', gross: 1, farben: ['#ff9d4a', '#ff6a5a', '#ffd05a', '#ff8fc0', '#7fe0e8', '#ffb03a'], stil: { max: 32, schritt: 2.4, seed: 42, flug: schwarm } }],
  canggu: [{ art: 'hund', gross: 1.08, farben: ['#c08a50', '#2e2622', '#e2cba4', '#7a5234', '#efe3cc', '#9a6a3c'], stil: { max: 3, schritt: 2.3, seed: 43 } }],
  ubud: [{ art: 'affe', gross: 1.12, farben: ['#8b7a63', '#7a6a55', '#9a8870', '#6e5f4c'], stil: { max: 12, schritt: 2.05, seed: 44 } }],
  uluwatu: [{ art: 'moewe', gross: 1.15, farben: ['#ffffff'], stil: { max: 10, schritt: 5, seed: 45, flug: keil(3.6, 1.7) } }, { art: 'manta', gross: 1.25, farben: ['#ffffff', '#cfe0ea', '#9fc0d0'], stil: { max: 6, schritt: 9, seed: 46, flug: keil(4.4, 0.5) } }],
  regenbogen: [{ art: 'flieger', gross: 1.5, farben: [...TON], stil: { max: 14, schritt: 5, seed: 47, flug: keil(3.4, 1.2) } }],
  kronenturm: [{ art: 'flieger', gross: 1.45, farben: ['#ffd86a', '#fff3d6', '#8ff4ea', '#ff9fc4'], stil: { max: 12, schritt: 4.5, seed: 48, flug: keil(3.5, 1.4) } }],
  oper: [{ art: 'flieger', gross: 1.4, farben: ['#fff0d2', '#ffc24d', '#e83d5e'], stil: { max: 10, schritt: 4.5, seed: 49, flug: keil(3.6, 1.6) } }],
  westside: [{ art: 'drohne', gross: 1.1, farben: ['#ffc215', '#2ff9fb', '#ff4688'], stil: { max: 8, schritt: 3.5, seed: 50, flug: (i, r) => ({ seite: (i % 2 ? 1 : -1) * (3.6 + (i % 3) * 0.8), hoch: 1.6 + (i % 4) * 0.5 + r() * 0.4, spaet: 0, vor: 1 + ((i * 2) % 5) * 1.1 }) } }],
  stahlwerk: [{ art: 'drohne', gross: 1.1, farben: ['#ff6a1e', '#ffd873', '#5d7f8c'], stil: { max: 8, schritt: 3.5, seed: 51, flug: (i, r) => ({ seite: (i % 2 ? 1 : -1) * (3.6 + (i % 3) * 0.8), hoch: 1.7 + (i % 4) * 0.5 + r() * 0.4, spaet: 0, vor: 1 + ((i * 2) % 5) * 1.1 }) } }],
  galleria: [{ art: 'flieger', gross: 1.4, farben: ['#ff4d9d', '#4fe3c1', '#ffd04a', '#fff0d6'], stil: { max: 12, schritt: 4.5, seed: 52, flug: keil(3.4, 1.3) } }],
  northside: [{ art: 'moewe', gross: 1.15, farben: ['#ffffff', '#ffe6f0'], stil: { max: 8, schritt: 5, seed: 53, flug: keil(3.6, 1.7) } }],
};

/** Bodenhöhe an (x, z), falls man vom ersten Punkt aus gerade dorthin laufen kann: keine Wand dazwischen, flacher Boden darunter. */
export function platzSucher(built: BuiltLevel): Platz {
  const ray = createLevelRaycaster(built.collider);
  return (vx, vy, vz, x, z) => {
    const dx = x - vx, dz = z - vz, l = Math.hypot(dx, dz) || 1;
    if (ray.raycast({ x: vx, y: vy + 0.7, z: vz }, { x: dx / l, y: 0, z: dz / l }, l + 0.5)) return null;
    const h = ray.raycast({ x, y: vy + 0.7, z }, { x: 0, y: -1, z: 0 }, 3.7);
    return h && h.normal.y > 0.8 ? h.point.y : null;
  };
}

export function begleiter(b: Buehne, built: BuiltLevel): void {
  const voll = RUDEL[built.def.id];
  // Im normalen Modus fährt man allein. Nur in Ubud laufen ein paar Affen mit.
  if (!voll || (RUMMEL.ruhig && built.def.id !== 'ubud')) return;
  const gruppen = RUMMEL.ruhig ? voll.map((g) => ({ ...g, stil: { ...g.stil, max: 4 } })) : voll;
  const own = (b as unknown as { own: { geometries: { dispose(): void }[] } }).own, leine = leinenSucher(built.rails.filter((r) => r.kind === 'rail')), auge = new Vector3(0, -999, 0), mw = new Matrix4();
  // Läufer schließen neben den Fahrer auf, wo der Weg frei ist: keine Wand dazwischen, flacher Boden darunter.
  const platz = platzSucher(built);
  const alle = gruppen.map((g) => ({ g, rudel: new Rudel(g.stil, leine, g.stil.flug ? null : platz), netz: tierNetz(g.art, g.stil.max, g.farben, own) }));
  for (const { netz } of alle) { b.group.add(netz.mesh); netz.mesh.onBeforeRender = (_r, _s, c: Camera) => { mw.copy(c.matrixWorld); auge.setFromMatrixPosition(mw); }; }
  const laeufer = gruppen.reduce((s, g) => s + (g.stil.flug ? 0 : g.stil.max), 0), flecken = laeufer ? schatten(laeufer, own) : null;
  if (flecken) b.group.add(flecken.mesh);
  b.jeBild((t) => {
    let k = 0;
    for (const { g, rudel, netz } of alle) {
      rudel.schritt();
      let n = 0;
      for (const e of rudel.glieder) if (e.gross > 0.01) {
        zeichne(netz, n++, g, rudel, e, auge, t);
        if (flecken && !g.stil.flug) flecken.setze(k++, e.x, (e.purzel >= 0 ? e.hy : e.y) + 0.02, e.z, (g.art === 'huhn' ? 0.55 : 1.05) * e.gross * e.boden, e.yaw, e.purzel >= 0 ? 0 : e.nick);
      }
      netz.fertig(n, t);
    }
    flecken?.fertig(k);
  });
  if (built.def.id === 'arroyo') fotowagen(b);
}

function zeichne(netz: TierNetz, i: number, g: Gruppe, rudel: Rudel, e: Glied, auge: Vector3, t: number): void {
  // Nichts klebt vor der Linse
  const nah = Math.hypot(e.x - auge.x, e.y + 0.3 - auge.y, e.z - auge.z), gross = g.gross * (0.88 + 0.24 * e.ph) * e.gross * weich(0.7, 1.7, nah), s = rudel.salto(e), kopf = Math.max(-0.8, Math.min(0.8, dreh(Math.atan2(RUMMEL.x - e.x, RUMMEL.z - e.z) - e.yaw)));
  const roll = e.roll;
  let y = e.y, nick = e.nick, a = e.ausschlag, ph = e.phase;
  if (g.art === 'hund' || g.art === 'affe') {
    // Federn, Nicken und Rückenbeuge macht der Shader aus der Gangphase; im Hangeln hängt der Körper unter der Leine
    const affe = g.art === 'affe', hang = affe ? e.hang : 0, r = affe && e.sitz > 0.01 ? affenRuhe(t, e.ph, 0) : null, sitz = r ? e.sitz * r.sitz : 0;
    y += s.hoch + (r ? r.hoch * e.sitz : 0) - hang * 1.02 * gross;
    netz.setze(i, e.x, y, e.z, gross, e.yaw, nick * (1 - hang) + s.winkel, roll, kopf * 0.7 * (1 - 0.6 * e.lauf) + (r ? r.kopf * 0.5 * e.sitz : 0), ph, a, hang, Math.max(e.streck, r ? r.streck * e.sitz : 0));
    netz.gang(i, e.weite, e.lauf, sitz, Math.max(e.duck, r ? r.duck * e.sitz : 0), e.ph, r ? r.geste : 0, r ? r.kraft * e.sitz : 0, r ? r.nick * e.sitz : 0);
  } else if (g.art === 'huhn') {
    const hopp = a * (1 - e.hang) * (e.purzel < 0 ? 1 : 0);
    y += hopp * 0.05 * (0.5 + 0.5 * Math.sin(ph + 0.6)) + s.hoch;
    nick += hopp * 0.16 * Math.sin(ph + 1.9) + s.winkel;
    a = 0.6 * a + 0.5 * weich(0.5, 3, Math.abs(e.steig)); ph = t * 19 + e.ph * 9;
    netz.setze(i, e.x, y, e.z, gross, e.yaw, nick, roll, kopf * 0.7, ph, a, 0, e.streck);
  } else {
    const puls = 1 + 0.12 * RUMMEL.schlag * (g.art === 'fisch' ? 1 : 0), schlag = g.art === 'moewe' ? t * (8 + 3 * e.ph) + e.ph * 9 : g.art === 'manta' ? t * 3.4 + e.ph * 5 : t * 9 + e.ph * 9;
    const gleit = g.art === 'moewe' ? 0.25 + 0.55 * weich(-0.3, 0.4, Math.sin(t * 0.9 + e.ph * 8)) : g.art === 'manta' ? 0.42 : 0.5;
    netz.setze(i, e.x, y + s.hoch * 1.4, e.z, gross * puls, e.yaw, g.art === 'drohne' ? 0.03 * e.tempo + nick * 0.3 : nick, roll + s.winkel, kopf, schlag, gleit, 0, 0);
  }
}

/** Kleiner offener Wagen mit Fotograf im Heck: hält auf der freien Spur der Straße Schritt mit dem Fahrer. */
function fotowagen(b: Buehne): void {
  const F = at(0, 0, 0, 0), g = b.stueck((k) => {
    loft(k, F, [[0.5, 1.6, 0.52, 0.14], [0.54, 1.48, 0.66, 0.26], [0.6, 0.8, 0.72, 0.31], [0.58, 0, 0.73, 0.28], [0.58, -0.9, 0.73, 0.28], [0.58, -1.45, 0.64, 0.24], [0.56, -1.58, 0.5, 0.14]], '#e8b52e', 'paint', 0, 14);
    loft(k, F, [[0.93, 0.6, 0.58, 0.03], [1.2, 0.36, 0.53, 0.03]], '#9fb8c0', 'glass', 0, 10);
    for (const e of [-1, 1]) {
      for (const d of [1.0, -1.0]) { k.tube('dark', [[e * 0.56, 0.3, d], [e * 0.76, 0.3, d]], 0.3, 16, '#1b1a19'); k.tube('galv', [[e * 0.74, 0.3, d], [e * 0.775, 0.3, d]], 0.16, 12, '#d5d2ca'); }
      ball(k, [e * 0.42, 0.62, 1.52], 0.1, '#fff0cc', 'glow'); k.box('glow', F, e * 0.42 - 0.08, e * 0.42 + 0.08, 0.6, 0.68, -1.6, -1.55, '#d8402a', '');
      k.tube('galv', [[e * 0.6, 0.84, -0.25], [e * 0.6, 1.5, -0.4], [e * 0.6, 1.5, -1.0], [e * 0.6, 0.84, -1.3]], 0.03, 7, '#d5d2ca');
    }
    k.tube('galv', [[-0.6, 1.5, -0.4], [0.6, 1.5, -0.4]], 0.03, 7, '#d5d2ca'); k.tube('galv', [[-0.55, 0.42, 1.64], [0.55, 0.42, 1.64]], 0.05, 7, '#d5d2ca');
    k.tube('cloth', [[-0.3, 0.8, 0.05], [-0.3, 1.28, -0.02], [-0.3, 1.36, 0]], [0.18, 0.17, 0.07], 9, '#2f8f94'); ball(k, [-0.3, 1.5, 0.02], 0.115, '#9a6a48'); k.tube('cloth', [[-0.3, 1.53, 0.02], [-0.3, 1.63, 0.01]], [0.13, 0.07], 9, '#c9382e');
    for (const e of [-1, 1]) k.tube('paint', [[-0.3 + e * 0.17, 1.28, 0], [-0.3 + e * 0.2, 1.08, 0.18], [-0.3 + e * 0.12, 1.12, 0.38]], [0.055, 0.045, 0.035], 7, '#9a6a48');
  });
  // Der Fotograf dreht sich zum Fahrer, das lange Objektiv immer im Anschlag
  const f = b.stueck((k) => {
    k.tube('cloth', [[0, -0.55, 0], [0, -0.1, 0], [0, 0.02, 0]], [0.13, 0.15, 0.14], 9, '#3a4148'); k.tube('cloth', [[0, 0, 0], [0, 0.32, 0.05], [0, 0.5, 0.07], [0, 0.56, 0.07]], [0.16, 0.18, 0.17, 0.07], 10, '#efe6d0');
    ball(k, [0, 0.7, 0.1], 0.115, '#c68d63'); k.tube('cloth', [[0, 0.74, 0.08], [0, 0.85, 0.07]], [0.13, 0.07], 9, '#23262b'); k.tube('cloth', [[0, 0.755, 0.12], [0, 0.75, 0.27]], [0.09, 0.07], 8, '#23262b');
    for (const e of [-1, 1]) k.tube('paint', [[e * 0.18, 0.46, 0.07], [e * 0.29, 0.34, 0.28], [e * 0.08, 0.62, 0.42]], [0.06, 0.048, 0.036], 7, e > 0 ? '#c68d63' : '#c68d63');
    k.box('dark', F, -0.1, 0.1, 0.62, 0.76, 0.26, 0.36, '#17181b', ''); k.tube('dark', [[0, 0.69, 0.34], [0, 0.69, 0.5], [0, 0.69, 0.74]], [0.05, 0.055, 0.075], 12, '#2a2c30'); k.tube('paint', [[0, 0.69, 0.6], [0, 0.69, 0.64]], 0.071, 12, '#c9382e');
  }, g);
  f.position.set(0.05, 1.12, -0.85);
  let x = 0, v = 0, spur = 0, da = 0, wippe = 0, t0 = Number.NaN;
  g.visible = false;
  b.jeBild((t) => {
    const dt = Math.abs(t - t0) < 1 ? Math.min(0.1, Math.max(0, t - t0)) : 0, R = RUMMEL, will = R.stufe >= 1 || R.wahn > 0.5, z = STRASSEN[spur]!;
    const neu = !(Math.abs(t - t0) < 1);
    t0 = t;
    const naehe = Math.abs(R.z - STRASSEN[0]!) < Math.abs(R.z - STRASSEN[1]!) ? 0 : 1;
    // Straße wechseln nur, wenn der Wagen gerade weg ist
    if (da <= 0.001 || neu) { spur = naehe; x = Math.max(-40, Math.min(176, R.x - R.dx * 7)); v = 0; }
    da += Math.max(-dt * 1.2, Math.min(dt * 1.2, (will && spur === naehe ? 1 : 0) - da));
    if (neu) da = will ? 1 : 0;
    g.visible = da > 0.001;
    if (!g.visible) return;
    const ziel = Math.max(-44, Math.min(180, R.x + R.dx * 3)), a = Math.max(-16, Math.min(13, (ziel - x) * 5 - v * 3.2));
    v = Math.max(-24, Math.min(24, v + a * dt)); x += v * dt;
    // Vor- und rückwärts wie ein Stuntfahrer: der Wagen blickt immer nach Osten auf der Nordstraße, nach Westen im Süden
    const r = spur === 0 ? 1 : -1;
    wippe += (-a * r * 0.007 - wippe) * (1 - Math.exp(-dt * 7));
    g.position.set(x, 0.02 * Math.abs(Math.sin(t * 13)) * Math.min(1, Math.abs(v) / 6), z);
    g.rotation.set(wippe, (r * Math.PI) / 2, 0.012 * Math.sin(t * 9), 'YXZ');
    g.scale.setScalar(Math.max(0.001, weich(0, 1, da)));
    f.rotation.set(-Math.max(-0.2, Math.min(0.6, Math.atan2(R.y - 1.5, Math.hypot(R.x - x, R.z - z)))), dreh(Math.atan2(R.x - x, R.z - z) - g.rotation.y), 0, 'YXZ');
  });
}
/** Freie Spuren neben dem Verkehr aus leben.ts (Nord und Süd). */
const STRASSEN: readonly [number, number] = [-6.4, 107.4];
