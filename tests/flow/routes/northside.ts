import { NORTHSIDE_POOL } from '../../../src/levels/northside';
import { Rider } from '../harness';
import { buildWay, type Route, type RouteOptions } from '../route';

function runde(name: string, weg: number[][], sprung: number[][]): Route {
  return { name, way: weg.map(([x, z, r]) => ({ x: x!, z: z!, r })), pops: sprung.map(([x, z, g]) => ({ x: x!, z: z!, grind: !!g })) };
}
export const BAD = [
  runde(
    'Beckenrand',
    [
      [34, 41],
      [60, 41, 8],
      [60, 11, 8],
      [16, 11, 8],
      [16, 41, 8],
    ],
    [
      [38, 41, 1],
      [60, 31],
      [46, 11],
      [16, 21],
    ],
  ),
  runde(
    'Quer durchs Becken',
    [
      [20, 26],
      [63, 26, 6],
      [56, 54, 10],
      [11, 54, 10],
      [11, 26, 8],
    ],
    [
      [34, 26],
      [39, 54],
      [11, 42],
    ],
  ),
  runde(
    'Sprungturm',
    [
      [10, 5],
      [75, 5, 8],
      [75, 42, 8],
      [56, 42, 6],
      [56, 59, 6],
      [12, 59, 10],
      [12, 21, 6],
      [3, 15, 5],
      [3, 5, 4.9],
    ],
    [
      [32, 5],
      [36, 59],
      [12, 40],
    ],
  ),
];
// Ohne Kombozwang. Wie beim freien Fahren kann man in den engen Kehren absetzen.
export function badRunde(route: Route, o: RouteOptions = {}) {
  const weg = buildWay(route.way, true),
    n = weg.length - 1,
    r = new Rider(NORTHSIDE_POOL, o.seed);
  const a = weg[0]!,
    b = weg[1]!,
    h = Math.atan2(b.z - a.z, b.x - a.x);
  const start = { pos: { x: a.x, y: a.z === 5 ? ((a.x - 10) * 9.7) / 26 : 0, z: a.z + (o.dz ?? 0) }, dir: { x: Math.cos(h), y: 0, z: Math.sin(h) } };
  r.at(start.pos, start.dir, 11);
  const punkte = route.pops.map((p) => weg.reduce((b, w, i) => (Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(weg[b]!.x - p.x, weg[b]!.z - p.z) ? i : b), 0));
  const ende = n * (o.laps ?? 1);
  let i = 0,
    sprung = 0,
    ab = -100,
    weit = 0,
    grind = false;
  const fertig = (why: string) => ({ ok: !why, why, rider: r, timeS: r.log.length / 120, weit, start });
  for (let t = 0; t < 120 * 40 * (o.laps ?? 1); t++) {
    r.tick();
    const k = r.k,
      p = k.pos,
      v = k.vel;
    let d = Infinity;
    for (let j = i, m = i + 14; j < m; j++) {
      const w = weg[j % n]!,
        q = Math.hypot(w.x - p.x, w.z - p.z);
      if (q < d) {
        i = j;
        d = q;
      }
    }
    weit = Math.max(weit, d);
    if (i >= ende) return fertig('');
    if (d > 6 || k.state === 'Bail') return fertig(k.state + ' ' + [p.x, p.y, p.z, d, i].map((x) => x.toFixed(1)).join('/'));
    const w = weg[(i + 7) % n]!,
      ang = Math.atan2(w.z - p.z, w.x - p.x) - Math.atan2(v.z, v.x),
      e = Math.atan2(Math.sin(ang), Math.cos(ang));
    r.dir = r.dbg.mode === 'ground' && Math.abs(e) > 0.03 ? (e > 0 ? 'R' : 'L') : 'N';
    const ziel = route.pops[sprung % route.pops.length]!,
      rest = (punkte[sprung % punkte.length]! + Math.floor(sprung / punkte.length) * n - i) * 0.5;
    if (rest < 4 && t - ab > 65) r.press('ollie');
    if (r.held.ollie && rest < 1 + Math.sin((o.seed ?? 1) + sprung) * (o.jitterMs ?? 0) * 0.01) {
      r.release('ollie');
      ab = t;
      sprung++;
      grind = !!ziel.grind;
    }
    if (r.dbg.mode === 'rail') r.dir = (r.s.balance?.needle ?? 0) > 0.12 ? 'L' : (r.s.balance?.needle ?? 0) < -0.12 ? 'R' : 'N';
    r.held.grind = grind && t - ab >= 8 && t - ab < 58;
    const art = o.trick ?? 'flip';
    r.held[art] = !grind && t - ab >= 7 && t - ab < (art === 'grab' ? 29 : 13);
    if (r.held.flip) r.dir = 'L';
  }
  return fertig('Zeit ' + i + ' ' + JSON.stringify(r.k.pos));
}

export const AUSSEN = [
  runde('Vom Westufer um die Startblöcke', [
    [18.5, 31], [18.5, 9.5, 6.5], [58, 9.5, 1.5], [58, 42, 9], [16, 42, 9],
  ], [[18.5, 27, 1], [36, 9.5, 1], [44, 42, 1]]),
];
