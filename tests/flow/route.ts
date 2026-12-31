/**
 * Bot für geplante Linien beliebiger Karten: eine Linie ist ein Weg aus Eckpunkten mit Radius plus Absprungstellen.
 * Er spielt mit reinen Tasteneingaben nach Ort und Lage, wie rideLine für Arroyo. Zwei Bauformen:
 * - geschlossener Weg (Rundkurs),
 * - offene Wege (`legs`), die in einer Quarterpipe enden: hoch, Revert, und am Anfang des nächsten Wegs weiter.
 */
import type { DirOrNeutral, Vec3 } from '../../src/core/types';
import type { LevelDef } from '../../src/levels/types';
import { Rider } from './harness';

export interface Way { readonly x: number; readonly z: number; /** Kurvenradius an dieser Ecke. */ readonly r?: number }
export interface Pop {
  readonly x: number; readonly z: number;
  /** Nur antippen statt voll laden. */
  readonly tap?: boolean;
  /** Danach auf eine Schiene (Grind-Taste halten). */
  readonly grind?: boolean;
  /** Fuß einer Spine: laden, an der Lippe los, Revert-Taste für den Transfer, Revert nach der Landung. */
  readonly transfer?: boolean;
  /** Der Weg kommt hier zweimal vorbei: gemeint ist das zweite Mal. */
  readonly again?: boolean;
}
export interface Leg { readonly way: readonly Way[]; readonly pops: readonly Pop[] }
export interface Route {
  /** Bei geraden Sprüngen die Balancekorrektur vor dem Absprung loslassen. */
  readonly gerade?: boolean;
  readonly name: string;
  readonly way: readonly Way[];
  /** Weg endet in einer Quarterpipe und beginnt nach der Landung von vorn. */
  readonly vert?: boolean;
  readonly pops: readonly Pop[];
  /** Weitere Wege nach jeder Quarterpipe; nach dem letzten geht es mit dem ersten weiter. */
  readonly more?: readonly Leg[];
  /** Start und Tor: Punkt auf dem Weg (Standard: Wegbeginn). */
  readonly gate?: { readonly x: number; readonly z: number; readonly y: number };
}

interface Pt { x: number; z: number; s: number }

/** Eckpunkte mit Radius zu einer dichten Punktfolge (alle 0,5 m). */
export function buildWay(way: readonly Way[], closed: boolean): Pt[] {
  const raw: { x: number; z: number }[] = [];
  const n = way.length;
  for (let i = 0; i < n; i++) {
    const p = way[i]!, a = way[(i + n - 1) % n]!, b = way[(i + 1) % n]!;
    if (!p.r || (!closed && (i === 0 || i === n - 1))) { raw.push({ x: p.x, z: p.z }); continue; }
    const la = Math.hypot(a.x - p.x, a.z - p.z), lb = Math.hypot(b.x - p.x, b.z - p.z);
    const ua = { x: (a.x - p.x) / la, z: (a.z - p.z) / la }, ub = { x: (b.x - p.x) / lb, z: (b.z - p.z) / lb };
    const half = Math.acos(Math.max(-1, Math.min(1, ua.x * ub.x + ua.z * ub.z))) / 2;
    const t = p.r / Math.tan(half);
    if (t > la || t > lb) throw new Error(`Ecke ${p.x}/${p.z}: Radius ${p.r} braucht ${t.toFixed(1)} m gerade Strecke`);
    const m = Math.hypot(ua.x + ub.x, ua.z + ub.z), d = p.r / Math.sin(half);
    const c = { x: p.x + ((ua.x + ub.x) / m) * d, z: p.z + ((ua.z + ub.z) / m) * d };
    const a0 = Math.atan2(p.z + ua.z * t - c.z, p.x + ua.x * t - c.x);
    let da = Math.atan2(p.z + ub.z * t - c.z, p.x + ub.x * t - c.x) - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const k = Math.max(2, Math.ceil((Math.abs(da) * p.r) / 0.5));
    for (let j = 0; j <= k; j++) raw.push({ x: c.x + Math.cos(a0 + (da * j) / k) * p.r, z: c.z + Math.sin(a0 + (da * j) / k) * p.r });
  }
  if (closed) raw.push({ ...raw[0]! });
  const out: Pt[] = [];
  let s = 0;
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i]!, q = raw[i + 1];
    out.push({ ...p, s });
    if (!q) break;
    const l = Math.hypot(q.x - p.x, q.z - p.z), k = Math.ceil(l / 0.5);
    for (let j = 1; j < k; j++) out.push({ x: p.x + ((q.x - p.x) * j) / k, z: p.z + ((q.z - p.z) * j) / k, s: s + (l * j) / k });
    s += l;
  }
  return out;
}

export interface RouteOptions {
  dz?: number; jitterMs?: number; seed?: number; speed?: number; laps?: number;
  trick?: 'flip' | 'grab'; /** Trick planen, aber nie drücken (Gegenprobe). */ mute?: boolean;
  /** Diese Schienen-Anfahrt (Nummer) ohne Grind-Taste. */ miss?: number;
  mode?: 'career' | 'free';
}
export interface RouteResult {
  readonly ok: boolean; readonly why: string; readonly broken: number; readonly minGate: number; readonly timeS: number;
  /** Größte seitliche Abweichung vom Weg am Boden in Metern. */
  readonly off: number;
  readonly names: readonly string[]; readonly mult: number; readonly log: readonly string[]; readonly rider: Rider;
  readonly tricksPlanned: number; readonly missed: boolean;
  /** Startlage, für die Wiedergabe im Browser. */
  readonly start: { readonly pos: Vec3; readonly dir: Vec3 };
}
export const grindHops = (r: Route): number => [r, ...(r.more ?? [])].flatMap((l) => l.pops).filter((p) => p.grind).length;

function compile(name: string, l: Leg, closed: boolean, number: () => number) {
  const pts = buildWay(l.way, closed);
  const total = pts[pts.length - 1]!.s;
  const wrap = (s: number): number => (closed ? ((s % total) + total) % total : Math.max(0, Math.min(total, s)));
  const at = (s: number): Pt => {
    const w = wrap(s);
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m]!.s <= w) lo = m; else hi = m; }
    const a = pts[lo]!, b = pts[hi]!, f = b.s > a.s ? (w - a.s) / (b.s - a.s) : 0;
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, s: w };
  };
  const project = (x: number, z: number, from = -Infinity, to = Infinity): { s: number; d: number } => {
    let best = Infinity, s = 0;
    // Mit Fenster nur die Punkte ansehen, die darin liegen können (pts ist nach s sortiert, eine Handbreit Rand). Die Prüfung unten entscheidet wie immer.
    const eng = from > -Infinity && to - from < total - 2, a = eng ? (closed ? ((from % total) + total) % total : from) - 1 : 0, b = eng ? a + to - from + 2 : 0;
    for (const p of pts) {
      let ps = p.s;
      if (eng && !(ps >= a && ps <= b) && !(closed && (ps + total <= b || ps - total >= a))) continue;
      if (from > -Infinity) {
        if (closed) { while (ps < from) ps += total; while (ps >= from + total) ps -= total; }
        if (ps < from || ps > to) continue;
      }
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < best) { best = d; s = ps; }
    }
    return { s, d: best };
  };
  const pops = l.pops.map((p) => {
    let q = project(p.x, p.z);
    if (p.again) q = project(p.x, p.z, q.s + 20, q.s + total - 20);
    if (q.d > 0.6) throw new Error(`${name}: Absprung ${p.x}/${p.z} liegt ${q.d.toFixed(1)} m neben dem Weg`);
    return { ...p, s: closed ? q.s % total : q.s, no: p.grind ? number() : -1 };
  }).sort((a, b) => a.s - b.s);
  return { total, at, project, pops };
}

export function rideRoute(def: LevelDef, route: Route, o: RouteOptions = {}): RouteResult {
  const closed = !route.vert;
  let grindCount = 0;
  const legs = [route, ...(route.more ?? [])].map((l) => compile(route.name, l, closed, () => grindCount++));
  let leg = legs[0]!;
  const gate = route.gate ? leg.project(route.gate.x, route.gate.z).s : 0;

  const r = new Rider(def, o.seed ?? 1, o.mode);
  const log: string[] = [];
  r.run(2 / 120);
  r.inputs = [];
  const g0 = leg.at(gate), g1 = leg.at(gate + 0.5);
  const hl = Math.hypot(g1.x - g0.x, g1.z - g0.z), h0 = { x: (g1.x - g0.x) / hl, y: 0, z: (g1.z - g0.z) / hl };
  const p0 = { x: g0.x - h0.z * (o.dz ?? 0), y: route.gate?.y ?? 0, z: g0.z + h0.x * (o.dz ?? 0) };
  r.at(p0, h0, o.speed ?? 15);
  r.tick();
  let rnd = (o.seed ?? 1) * 7919;
  const draw = (): number => { rnd = (rnd * 48271) % 2147483647; return (((rnd / 2147483647) * 2 - 1) * (o.jitterMs ?? 0)) / 1000; };

  /** Zurückgelegter Weg, läuft über Runden weiter. `base` = Weglänge der fertigen Runden seit Wegbeginn. */
  let s = gate, base = 0;
  let late = draw();
  let lap = 0;
  let pops = leg.pops, total = leg.total;
  let i = pops.findIndex((p) => p.s > gate + 0.1);
  if (i < 0) i = pops.length;
  let planned = 0, broken = 0, minGate = Infinity, missing = false, missed = false, off = 0;
  let trickAt = -1, flick = 0, wantGrind = false, popped = false, inPop = false, popTick = 0, last = '', needles: number[] = [];
  let cross: 'hoch' | 'luft' = 'hoch';
  let vert: 'nein' | 'hoch' | 'luft' | 'runter' = 'nein';
  const t0 = r.world.tick;
  const done = (ok: boolean, why: string): RouteResult => ({
    ok, why, broken, minGate: Math.min(minGate, r.k.speed), timeS: (r.world.tick - t0) / 120, off, names: r.names(), mult: r.s.combo?.multiplier ?? 0, log, rider: r, tricksPlanned: planned, missed, start: { pos: p0, dir: h0 },
  });
  const gatePassed = (): RouteResult | null => {
    minGate = Math.min(minGate, r.k.speed);
    lap += 1;
    return null;
  };
  for (let n = 0; n < 120 * 60 * (o.laps ?? 1); n++) {
    const k = r.k, d = r.dbg, p = k.pos, v = k.vel;
    const tag = `${d.mode}${d.vert ? 'V' : ''}${d.manual ? 'M' : ''}`;
    if (tag !== last) {
      log.push(`${((r.world.tick - t0) / 120).toFixed(2)} ${tag} x${p.x.toFixed(1)} z${p.z.toFixed(2)} y${p.y.toFixed(2)} v${k.speed.toFixed(1)} s${(s - base).toFixed(0)} ${k.grind?.railId ?? d.surfaceId ?? ''}`);
      last = tag;
    }
    if (r.ev('bail').length) return done(false, `Sturz: ${JSON.stringify(r.ev('bail')[0])}`);
    if (r.ev('comboBanked').length) {
      if (o.miss === undefined) return done(false, 'Kombo gerissen');
      broken += r.ev('comboBanked').length;
      r.events = [];
    }
    // Fortschritt: nächster Wegpunkt im Fenster voraus.
    if (vert === 'nein') {
      const before = s;
      const q = leg.project(p.x, p.z, s - 1, s + 6);
      if (q.d < 12) s = Math.max(s, q.s);
      if (d.mode === 'ground' && q.d > off) off = q.d;
      if (q.d > 9) return done(false, `Weg verloren (${q.d.toFixed(1)} m daneben)`);
      if (closed && s >= base + total) { base += total; i = 0; }
      const g = gate + (closed ? (lap + 1) * total : 0);
      if (leg === legs[0] && before < g && s >= g && (closed || n > 240)) { const e = gatePassed(); if (e) return e; }
    }
    // Runde fertig: ein laufender Sprung wird noch gelandet.
    if (lap >= (o.laps ?? 1) && d.mode === 'ground') return done(true, '');
    if (k.speed < 2 && n > 60 && d.mode === 'ground') return done(false, 'steht');

    let dir: DirOrNeutral = 'N';
    const h = pops[i];
    if (h?.transfer && vert === 'nein' && h.s + base - s < 1) {
      if (cross === 'hoch') {
        if (d.mode === 'ground') r.press('ollie');
        if (r.held.ollie && (k.surface?.flags.slopeDeg ?? 0) > 68) r.release('ollie');
        if (d.vert) r.press('revert');
        if (d.transfer) { cross = 'luft'; r.release('revert'); }
        if (s - h.s - base > 7) { cross = 'hoch'; r.release('revert'); i += 1; }
      } else if (d.mode === 'ground') { cross = 'hoch'; i += 1; r.tap('revert', 0.03); }
    } else if (h && vert === 'nein') {
      const to = h.s + base + (h.transfer ? 0 : late * k.speed) - s;
      if (to > 0 && (!h.tap || to < 1)) r.press('ollie');
      // Vom Schienenende gerollt, bevor der Druck kam: der späte Ollie gilt noch.
      if (to <= 0 && !h.transfer && r.held.ollie && (d.mode !== 'air' || !inPop)) {
        inPop = true;
        r.release('ollie');
        i += 1;
        popped = true;
        if (missing) missed = true;
        missing = h.grind === true && lap === 0 && h.no === o.miss;
        wantGrind = h.grind === true && !missing;
        late = draw();
        if (o.trick && !h.grind) { trickAt = n + 6; planned += 1; }
      } else if (to < -4) i += 1;
    } else if (vert === 'nein' && d.mode === 'ground') r.press('ollie');
    if (!popped && d.mode !== 'air') inPop = false;
    if (missing && !popped && d.mode === 'rail') missing = false;
    if (missing && !popped && d.mode === 'ground') { missing = false; missed = true; }

    // Quarterpipe am Wegende: laden, an der Lippe los, nach der Landung Revert und Weg von vorn.
    if (!closed && vert === 'nein' && i >= pops.length && total - s < 9 && d.mode === 'ground') vert = 'hoch';
    if (vert === 'hoch') {
      if (d.mode === 'ground') r.press('ollie');
      if (r.held.ollie && (k.surface?.flags.slopeDeg ?? 0) > 68) r.release('ollie');
      if (d.vert) vert = 'luft';
    } else if (vert === 'luft' && d.mode === 'ground') {
      vert = 'runter';
      r.tap('revert', 0.03);
      leg = legs[(legs.indexOf(leg) + 1) % legs.length]!;
      ({ pops, total } = leg);
      s = leg.project(p.x, p.z, 0, 25).s; base = 0; i = 0;
      while (pops[i] && pops[i]!.s < s) i += 1;
    } else if (vert === 'runter' && (k.surface?.flags.slopeDeg ?? 90) < 25) vert = 'nein';

    if (o.miss !== undefined && d.manual && r.held.ollie && k.speed < 9 && !h?.transfer && !(h && h.s + base - s < 8)) r.release('ollie');
    // Die Grind-Taste kommt eine Zehntelsekunde nach dem Absprung, mit Blick auf die nächste Schiene.
    if (popped) popTick = n;
    if (d.mode === 'air' && wantGrind && n - popTick >= 12) r.press('grind');
    if (d.mode === 'rail' && !popped) { r.release('grind'); wantGrind = false; }
    if (d.mode === 'ground' && !popped && wantGrind) { r.release('grind'); wantGrind = false; }
    popped = false;
    if (o.trick) {
      if (n === trickAt && d.mode === 'air' && !o.mute) r.press(o.trick);
      else if (n >= trickAt + (o.trick === 'grab' ? 30 : 5)) r.release(o.trick);
    }

    const flat = (k.surface?.flags.slopeDeg ?? 90) < 25;
    if (d.mode === 'ground' && !d.manual && flat && vert !== 'hoch' && (o.miss === undefined || k.speed > 13)) {
      flick = flick === 0 ? 1 : flick;
      dir = flick <= 5 ? 'U' : flick <= 10 ? 'D' : 'N';
      flick = flick >= 16 ? 1 : flick + 1;
    } else {
      if (d.mode === 'air' || flick > 0) needles = [];
      flick = 0;
      if (d.manual || d.mode === 'rail') {
        const raw = r.s.balance?.needle ?? 0;
        needles.push(raw);
        const old = needles.length > 6 ? needles[needles.length - 7]! : raw;
        const nd = raw + (raw - old) * 4;
        if (d.manual) dir = nd > 0.15 ? 'U' : nd < -0.15 ? 'D' : 'N';
        else dir = nd > 0.15 ? 'L' : nd < -0.15 ? 'R' : 'N';
      }
      if (d.mode === 'ground' && vert !== 'hoch' && (dir === 'N' || Math.abs(r.s.balance?.needle ?? 0) < 0.55)) {
        const t = leg.at(s + 2.5 + 0.14 * k.speed);
        let e = Math.atan2(t.z - p.z, t.x - p.x) - Math.atan2(v.z, v.x);
        while (e > Math.PI) e -= 2 * Math.PI;
        while (e < -Math.PI) e += 2 * Math.PI;
        const st: DirOrNeutral = Math.abs(e) < 0.02 ? 'N' : e > 0 ? 'R' : 'L';
        if (st !== 'N') dir = dir === 'N' ? st : ((dir + st) as DirOrNeutral);
      }
    }
    if (o.trick === 'flip' && n >= trickAt && n < trickAt + 3 && d.mode === 'air') dir = 'L';
    r.dir = route.gerade && d.mode === 'rail' && popTick === n ? 'N' : dir;
    r.tick();
  }
  return done(false, 'Zeit');
}
