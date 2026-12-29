/**
 * Bots für die sechs Linien: reine Tasteneingaben, abhängig von Ort und Lage wie beim Spieler.
 * Jeder Absprung streut für sich in echten Millisekunden, der Start seitlich.
 */
import { ARROYO } from '../../src/levels/arroyo';
import type { DirOrNeutral } from '../../src/core/types';
import { E, Rider } from './harness';

export interface LineSpec { readonly name: string; readonly up: 'N' | 'S'; readonly back: 'G' | 'P' | 'D' }
export const LINES: readonly LineSpec[] = [
  { name: 'Marktbrücke', up: 'N', back: 'G' }, { name: 'Hinterhof', up: 'N', back: 'P' }, { name: 'Überland', up: 'N', back: 'D' },
  { name: 'Schaufenster', up: 'S', back: 'G' }, { name: 'Stromschnelle', up: 'S', back: 'P' }, { name: 'Seilbahn', up: 'S', back: 'D' },
];
const Z = { N: 18, S: 82, G: 42, P: 50, D: 58 } as const;

export interface LineResult {
  readonly ok: boolean; readonly why: string; /** So oft riss die Kombo (nur mit miss erlaubt). */ readonly broken: number; readonly minGate: number; readonly timeS: number; readonly gateZ: number; readonly gateDeg: number; readonly speed: number;
  readonly mult: number; readonly names: readonly string[]; readonly log: readonly string[]; readonly rider: Rider;
  /** Geplante Tricks und Ids der Rails, die mit miss wirklich ausblieben (null: kein Fehlversuch zustande gekommen). */
  readonly tricksPlanned: number; readonly missed: boolean;
}

/** Zahl der Rail-Anfahrten je Linie: so viele echte Fehlversuche gibt es. */
export const grindHops = (l: LineSpec): number => [...(l.up === 'N' ? UP_N : UP_S), ...BACK[l.back]].filter((h) => h.grind).length;

interface Hop { readonly x: number; readonly full: boolean; readonly grind: boolean }
const UP_N: Hop[] = [37, 57, 77, 97].map((x) => ({ x, full: true, grind: false }));
const UP_S: Hop[] = [{ x: 34, full: false, grind: true }, { x: 58, full: true, grind: false }, { x: 74, full: false, grind: true }, { x: 98, full: true, grind: false }];
const BACK: Record<'G' | 'P' | 'D', Hop[]> = {
  G: [{ x: 109.7, full: true, grind: true }, { x: 84.8, full: true, grind: true }, { x: 63, full: true, grind: false }],
  P: [{ x: 111.7, full: true, grind: true }, { x: 85, full: true, grind: false }],
  D: [{ x: 120, full: true, grind: true }, { x: 103.8, full: true, grind: true }, { x: 82, full: true, grind: false }, { x: 56, full: true, grind: false }],
};

export function rideLine(l: LineSpec, o: { dz?: number; jitterMs?: number; seed?: number; speed?: number; laps?: number; trick?: 'flip' | 'grab'; /** Trick planen, aber nie drücken (Gegenprobe). */ mute?: boolean; /** Diese Rail-Anfahrt (Nummer) ohne Grind-Taste. */ miss?: number; /** Dachkurve über die geteilten Geländer. */ roof?: boolean; mode?: 'career' | 'free' } = {}): LineResult {
  const r = new Rider(ARROYO, o.seed ?? 1, o.mode);
  const log: string[] = [];
  const zUp = Z[l.up], zBack = Z[l.back];
  // Über die Dachgeländer: engerer Bogen (r 14), Ausgang bei z 46 bzw. 54, Seitabsprung auf den Rückweg.
  const south = l.up === 'S';
  const zEast = o.roof ? (south ? 54 : 46) : zBack;
  const m = (z: number): number => (south ? 100 - z : z);
  let roof: 'in' | 'eins' | 'zwei' | 'aus' = 'in';
  let sideHold = 0;
  // Zwei Leerticks wie im echten Spiel, dann aufstellen.
  r.run(2 / 120);
  r.inputs = [];
  r.at({ x: 28, y: 0, z: zUp + (o.dz ?? 0) }, E, o.speed ?? 15);
  r.tick();
  let rnd = (o.seed ?? 1) * 7919;
  /** Eigener Versatz je Absprung, gleichverteilt in ± jitterMs. */
  const draw = (): number => {
    rnd = (rnd * 48271) % 2147483647;
    return (((rnd / 2147483647) * 2 - 1) * (o.jitterMs ?? 0)) / 1000;
  };
  let late = draw();
  let lap = 1;
  let count = 0;
  let trickAt = -1;
  let broken = 0;
  let minGate = Infinity;
  let missing = false;
  let missed = false;
  let planned = 0;
  let hops = l.up === 'N' ? UP_N : UP_S;
  let phase: 'up' | 'east' | 'back' | 'spine' | 'west' = 'up';
  let i = 0;
  let flick = 0;
  let wantGrind = false;
  const why = '';
  let transferred = false;
  let reverted = false;
  const t0 = r.world.tick;
  let last = '';
  let popped = false;
  let needles: number[] = [];
  const done = (ok: boolean, reason: string): LineResult => {
    const v = r.k.vel;
    return { ok, why: reason, broken, minGate: Math.min(minGate, r.k.speed), timeS: (r.world.tick - t0) / 120, gateZ: r.k.pos.z - zUp, gateDeg: (Math.atan2(v.z, v.x) * 180) / Math.PI, speed: r.k.speed, mult: r.s.combo?.multiplier ?? 0, names: r.names(), log, rider: r, tricksPlanned: planned, missed };
  };
  for (let n = 0; n < 120 * 40 * (o.laps ?? 1); n++) {
    const k = r.k, d = r.dbg, p = k.pos, v = k.vel;
    const tag = `${phase}/${d.mode}${d.vert ? 'V' : ''}${d.transfer ? 'T' : ''}${d.manual ? 'M' : ''}`;
    if (tag !== last) {
      log.push(`${((r.world.tick - t0) / 120).toFixed(2)} ${tag} x${p.x.toFixed(1)} z${p.z.toFixed(2)} y${p.y.toFixed(2)} v${k.speed.toFixed(1)} ${k.grind?.railId ?? d.surfaceId ?? ''}`);
      last = tag;
    }
    if (r.ev('bail').length) return done(false, `Sturz: ${JSON.stringify(r.ev('bail')[0])}`);
    if (r.ev('comboBanked').length) {
      if (o.miss === undefined) return done(false, 'Kombo gerissen');
      broken += r.ev('comboBanked').length;
      r.events = [];
    }
    // Wegpunkte
    if (phase === 'up' && p.x > 122 && i >= hops.length) phase = 'east';
    if (phase === 'east' && v.x < 0 && Math.abs(Math.atan2(v.z, -v.x)) < 0.03 && !o.roof && Math.abs(p.z - zBack) < 3) { phase = 'back'; hops = BACK[l.back]; i = 0; }
    if (phase === 'back' && i >= hops.length && d.mode === 'ground') phase = l.back === 'P' && !transferred ? 'spine' : p.x < 28 ? 'west' : 'back';
    if (phase === 'spine' && transferred && d.mode === 'ground' && k.pos.y < 0.05) phase = p.x < 28 ? 'west' : 'back';
    if (o.miss !== undefined && (phase === 'spine' || phase === 'back') && p.x < 28 && d.mode === 'ground') phase = 'west';
    if (phase === 'west' && v.x > 0 && p.x >= 28) {
      if (Math.abs(p.z - zUp) > (o.miss === undefined ? 1 : 3)) return done(false, `Tor verfehlt: ${(p.z - zUp).toFixed(2)} m`);
      minGate = Math.min(minGate, k.speed);
      if (lap >= (o.laps ?? 1)) return done(true, '');
      lap += 1;
      phase = 'up';
      hops = l.up === 'N' ? UP_N : UP_S;
      i = 0;
      transferred = false;
      reverted = false;
      roof = 'in';
    }

    const cz = (zUp + (phase === 'east' ? zEast : zBack)) / 2;
    const upward = phase === 'up' || phase === 'west' ? 1 : -1;
    let dir: DirOrNeutral = 'N';
    // Absprünge: laden, am Punkt loslassen.
    const h = phase === 'up' || phase === 'back' ? hops[i] : undefined;
    if (h) {
      const s = phase === 'up' ? 1 : -1;
      const at = h.x + s * late * Math.abs(v.x);
      const to = (at - p.x) * s;
      // Wie ein geübter Spieler: X fast immer halten (geduckt rollt es weiter), am Punkt loslassen.
      // Für den kurzen Hüpfer kurz vorher loslassen geht nicht, das wäre schon der Sprung: dort spät drücken.
      if (to > 0 && (h.full || to < 1)) r.press('ollie');
      if (to <= 0 && r.held.ollie) {
        r.release('ollie');
        i += 1;
        popped = true;
        wantGrind = h.grind && count !== o.miss;
        if (missing) missed = true; // bis zum nächsten Absprung kein Rail: der Fehlversuch war echt
        missing = h.grind && count === o.miss;
        if (h.grind) count += 1;
        late = draw();
        if (o.trick && !h.grind) {
          trickAt = n + 6;
          planned += 1;
        }
      }
    }
    if ((phase === 'east' || phase === 'west' || ((phase === 'back' || phase === 'up') && !h)) && d.mode === 'ground') r.press('ollie');
    if (missing && !popped && d.mode === 'rail') missing = false;
    if (missing && !popped && d.mode === 'ground') {
      missing = false;
      missed = true;
    }
    if (o.roof && phase === 'east') {
      const a = (Math.atan2(m(p.z) - 32, p.x - 122) * 180) / Math.PI;
      const pop = (): void => {
        r.release('ollie');
        popped = true;
        wantGrind = true;
        late = draw();
      };
      const slip = late * k.speed;
      if (roof === 'in' && d.mode === 'ground' && r.held.ollie && a > -40 + (slip / 14) * 57) { pop(); roof = 'eins'; }
      else if (roof === 'eins' && d.mode === 'rail') { r.press('ollie'); if (m(p.z) > 37.1 + slip * 0.6) { pop(); roof = 'zwei'; } }
      else if (roof === 'zwei' && d.mode === 'rail' && k.grind?.railId.endsWith('2')) {
        r.press('ollie');
        if (p.x < 119.5) sideHold += 1;
        if (p.x < 115 + slip * 0.3) { pop(); roof = 'aus'; phase = 'back'; hops = BACK[l.back].map((h) => ({ ...h, grind: h.grind && l.back !== 'G' })); i = 1; count += 1; }
      } else if (roof !== 'in' && d.mode === 'ground') return done(false, `Dachgeländer verfehlt (${roof})`);
    }
    // Nach einem Fehlversuch zählt Tempo: aus einem lahmen Manual heraushüpfen und wieder anschieben.
    if (o.miss !== undefined && d.manual && r.held.ollie && k.speed < (phase === 'back' || phase === 'up' ? 10 : 7) && phase !== 'spine') r.release('ollie');
    if (phase === 'spine') {
      if (d.mode === 'ground' && !transferred) r.press('ollie');
      if (r.held.ollie && p.y > 2.5) r.release('ollie');
      if (d.vert && !transferred) r.press('revert');
      if (d.transfer) { transferred = true; r.release('revert'); }
      if (transferred && d.mode === 'ground' && p.y > 0.3 && !reverted) { reverted = true; r.tap('revert', 0.03); }
    }
    if (d.mode === 'air' && wantGrind && !popped) r.press('grind');
    if (d.mode === 'rail' && !popped) { r.release('grind'); wantGrind = false; }
    popped = false;
    // Trick mitten im freien Sprung: kurz nach dem Pop antippen oder den Grab eine Viertelsekunde halten.
    if (o.trick) {
      if (n === trickAt && d.mode === 'air' && !o.mute) r.press(o.trick);
      else if (n >= trickAt + (o.trick === 'grab' ? 30 : 5)) r.release(o.trick);
    }

    if (d.mode === 'ground' && !d.manual && p.y < 9 && (o.miss === undefined || (k.speed > 13 && phase !== 'spine')) && k.surface && k.surface.flags.slopeDeg < 25) {
      // Manual-Paar: hoch, runter.
      flick = flick === 0 ? 1 : flick;
      dir = flick <= 5 ? 'U' : flick <= 10 ? 'D' : 'N';
      flick = flick >= 16 ? 1 : flick + 1;
    } else {
      if (d.mode === 'air' || flick > 0) needles = [];
      flick = 0;
      if (d.manual || d.mode === 'rail') {
        const raw = r.s.balance?.needle ?? 0;
        // Lage plus Tendenz über die letzten 50 ms, wie man den Zeiger liest.
        needles.push(raw);
        const old = needles.length > 6 ? needles[needles.length - 7]! : raw;
        const nd = raw + (raw - old) * 4;
        if (d.manual) dir = nd > 0.15 ? 'U' : nd < -0.15 ? 'D' : 'N';
        else dir = nd > 0.15 ? 'L' : nd < -0.15 ? 'R' : 'N';
      }
      // Lenken hat im Manual Vorrang, solange die Nadel ruhig ist.
      if (d.mode === 'ground' && (dir === 'N' || Math.abs(r.s.balance?.needle ?? 0) < 0.55)) {
        // Verpasster Kabelaufzug im Süden: über die Seitenrampe daneben auf dieselbe Höhe.
        const detour = phase === 'up' && l.up === 'S' && ((p.x > 38 && p.x < 62 && p.y < 2.9) || (p.x > 80 && p.x < 102 && p.y < 5.9)) ? 4.5 : 0;
        // Neben der Brücke ins Flussbett gefallen: die Stirnwand der Galerie ist von weitem zu sehen, also links vorbei.
        const dodge = phase === 'back' && l.back === 'G' && p.y < 1 && p.x > 60 ? 2.5 : 0;
        const st = steer(phase, p, v, cz, Math.abs(zUp - (phase === 'east' ? zEast : zBack)) / 2, (phase === 'up' ? zUp : zBack - ((roof === 'aus' || (missed && p.y > 1 && p.x < 104)) && l.back === 'G' ? 1.5 : 0)) + detour + dodge, upward);
        if (st !== 'N') dir = dir === 'N' ? st : ((dir + st) as DirOrNeutral);
      }
    }
    // Seitabsprung vom zweiten Dachgeländer: Richtung zum Rückweg halten.
    if (sideHold > 0 && (phase === 'east' || d.mode === 'rail') && roof !== 'in') dir = zBack > zEast ? 'L' : 'R';
    if (roof === 'aus') sideHold = 0;
    if (o.trick === 'flip' && n >= trickAt && n < trickAt + 3 && d.mode === 'air') dir = 'L';
    r.dir = dir;
    if (why) return done(false, why);
    r.tick();
  }
  return done(false, 'Zeit');
}

/** Ziel ist die Fahrtrichtung, die auf Spur oder Bogen zurückführt. */
function steer(phase: string, p: { x: number; z: number }, v: { x: number; z: number }, cz: number, rad: number, lane: number, s: number): DirOrNeutral {
  let want: number;
  if (phase === 'east' || phase === 'west') {
    const cx = phase === 'east' ? 122 : 28;
    const a = Math.atan2(p.z - cz, p.x - cx);
    const r = Math.hypot(p.x - cx, p.z - cz);
    // Umlaufsinn: Ost von Norden nach Süden = im Uhrzeigersinn (Draufsicht x rechts, z unten).
    const startNorth = phase === 'east' ? lane > cz : lane > cz;
    const cw = phase === 'east' ? startNorth : lane > cz;
    want = a + (cw ? 1 : -1) * (Math.PI / 2 + Math.max(-0.6, Math.min(0.6, (r - rad) * 0.25)));
  } else {
    const off = p.z - lane;
    want = Math.atan2(Math.max(-0.35, Math.min(0.35, -off * 0.25)), s);
  }
  const have = Math.atan2(v.z, v.x);
  let e = want - have;
  while (e > Math.PI) e -= 2 * Math.PI;
  while (e < -Math.PI) e += 2 * Math.PI;
  if (Math.abs(e) < 0.02) return 'N';
  return e > 0 ? 'R' : 'L';
}
