import { STAHLWERK } from '../../../src/levels/stahlwerk';
import { Rider } from '../harness';
import { buildWay, type Route, type RouteOptions } from '../route';

function runde(name: string, weg: number[][], sprung: number[][]): Route {
  return { name, way: weg.map(([x, z, r]) => ({ x: x!, z: z!, r })), pops: sprung.map(([x, z, g]) => ({ x: x!, z: z!, grind: !!g })) };
}
export const MITTE = runde(
  'Bandrunde',
  [
    [18, 60],
    [130, 60, 14],
    [130, 92, 14],
    [17, 92, 14],
    [10, 77, 8],
    [10, 60, 7],
  ],
  [
    [43, 60],
    [87, 60, 1],
    [110, 92],
    [72, 92],
  ],
);
export const WERK = [
  runde(
    'Schichtbeginn',
    [
      [38, 60],
      [57, 60, 8],
      [82, 71, 9],
      [130, 71, 10],
      [130, 92, 10],
      [27, 92, 12],
      [17, 78, 10],
      [17, 60, 12],
    ],
    [
      [49, 60],
      [103, 71],
      [108, 92],
      [72, 92],
      [41, 92],
    ],
  ),
  runde(
    'Kranrunde',
    [
      [38, 60],
      [57, 60, 7],
      [82, 49, 9],
      [135, 49, 14],
      [135, 10, 14],
      [14, 10, 14],
      [14, 60, 14],
    ],
    [
      [44, 60],
      [103, 49],
      [135, 29],
      [84, 10],
      [41, 10],
      [14, 40],
    ],
  ),
  runde(
    'Doppelwechsel',
    [
      [76, 60],
      [134, 60, 12],
      [134, 86, 12],
      [60, 86, 9],
      [19, 93, 12],
      [19, 29, 12],
      [129, 29, 7],
      [129, 41, 6],
      [56, 41, 9],
      [56, 60, 9],
    ],
    [
      [89, 60],
      [134, 71],
      [111, 86],
      [78, 86],
      [19, 58],
      [64, 29],
      [95, 29],
      [111, 41],
      [73, 41],
    ],
  ),
];
// Ohne Kombozwang. Wie beim freien Fahren kann man in den engen Kehren absetzen.
export function werkRunde(route: Route, o: RouteOptions = {}, level=STAHLWERK, hoehe=0) {
  const weg = buildWay(route.way, true),
    n = weg.length - 1,
    r = new Rider(level, o.seed);
  const a = weg[0]!,
    b = weg[1]!,
    h = Math.atan2(b.z - a.z, b.x - a.x);
  const start = { pos: { x: a.x, y: hoehe, z: a.z + (o.dz ?? 0) }, dir: { x: Math.cos(h), y: 0, z: Math.sin(h) } };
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
  runde('Beide Rohrbögen', [
    [78, 51], [130, 51, 9], [130, 69, 9], [20, 69, 9], [20, 51, 9],
  ], [[94, 51, 1], [80, 69, 1]]),
];
