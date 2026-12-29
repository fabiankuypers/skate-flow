import { GALLERIA } from '../../../src/levels/galleria';
import { Rider } from '../harness';
import { buildWay, type Route, type RouteOptions } from '../route';

function runde(name: string, weg: number[][], sprung: number[][]): Route {
  return { name, way: weg.map(([x, z, r]) => ({ x: x!, z: z!, r })), pops: sprung.map(([x, z, g]) => ({ x: x!, z: z!, grind: !!g })) };
}
export const MALL = [
  runde(
    'Schaufenster',
    [
      [64, 74],
      [56, 75.6, 8],
      [12.9, 75.6, 12],
      [12.9, 22.5, 12],
      [115.1, 22.5, 12],
      [115.1, 75.6, 12],
      [72, 75.6, 8],
    ],
    [
      [50, 74],
      [14, 56],
      [41, 24],
      [74, 24],
      [114, 42],
      [85, 74],
    ],
  ),
  runde(
    'Brunnen',
    [
      [38, 50],
      [38, 31, 9],
      [90, 31, 9],
      [90, 64, 7],
      [61, 74, 7],
      [59, 85, 7],
      [12, 85, 7],
      [12, 76, 5],
      [38, 66, 8],
    ],
    [
      [55, 31],
      [90, 43],
      [75, 69],
      [43, 85],
      [19, 74],
    ],
  ),
  runde(
    'Ohr und Glas',
    [
      [64, 16],
      [126, 16, 6],
      [126, 31, 6],
      [90, 31, 7],
      [90, 64, 6],
      [38, 64, 6],
      [38, 31, 7],
      [2, 31, 6],
      [2, 16, 6],
    ],
    [
      [72, 16, 1],
      [120, 31],
      [90, 44],
      [70, 64],
      [38, 53],
      [20, 31],
    ],
  ),
];
// Ohne Kombozwang. Wie beim freien Fahren kann man in den engen Kehren absetzen.
export function mallRunde(route: Route, o: RouteOptions = {}) {
  const weg = buildWay(route.way, true),
    n = weg.length - 1,
    r = new Rider(GALLERIA, o.seed);
  const a = weg[0]!,
    b = weg[1]!,
    h = Math.atan2(b.z - a.z, b.x - a.x);
  const start = { pos: { x: a.x, y: a.z === 16 ? 4 : 0, z: a.z + (o.dz ?? 0) }, dir: { x: Math.cos(h), y: 0, z: Math.sin(h) } };
  r.at(start.pos, start.dir, 11);
  const punkte = route.pops.map((p) =>
    weg.reduce((b, w, i) => (Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(weg[b]!.x - p.x, weg[b]!.z - p.z) ? i : b), 0),
  );
  const ende = n * (o.laps ?? 1);
  let i = 0,
    sprung = 0,
    ab = -100,
    weit = 0,
    grind = false;
  const fertig = (why: string) => ({ ok: !why, why, rider: r, timeS: r.log.length / 120, weit, start });
  for (let t = 0; t < 120 * 55 * (o.laps ?? 1); t++) {
    r.tick();
    const k = r.k,
      p = k.pos,
      v = k.vel;
    let d = Infinity;
    for (let j = i, m = i + 26; j < m; j++) {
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
    const w = weg[(i + 10) % n]!,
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
  runde('Messing und Nordlicht', [
    [58, 74], [14, 74, 11], [14, 24, 11], [114, 24, 11], [114, 74, 11],
  ], [[50, 74, 1], [34, 24, 1], [59, 24, 1], [92, 24, 1], [78, 74, 1]]),
];
