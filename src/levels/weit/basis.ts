/**
 * src/levels/weit/basis.ts: Bausteine für die weite Welt einer Karte: Dächer und Felsen, die man befahren kann, Fernleinen über
 * hundert Meter und mehr, Schleudern nach oben. Der Park selbst bleibt unverändert, mitWelt() legt die Welt darum herum.
 */
import { xzy } from '../../core/math';
import type { Facing, Vec3 } from '../../core/types';
import type { GoalDef } from '../../data/goals';
import type {
  BoxPrim, GapDef, LauncherDef, LetterDef, LevelDef, MaterialId, PostDef, Primitive, QuarterPipePrim, RailDef, RailTag, SpawnDef,
} from '../types';

export interface Weit {
  readonly welt: NonNullable<LevelDef['welt']>;
  readonly primitives: readonly Primitive[];
  readonly rails: readonly RailDef[];
  readonly gaps: readonly GapDef[];
  readonly launchers?: readonly LauncherDef[];
  readonly posts?: readonly PostDef[];
  readonly randtore?: LevelDef['randtore'];
  readonly reisen?: LevelDef['reisen'];
  readonly hinueber?: LevelDef['hinueber'];
  readonly strassen?: LevelDef['strassen'];
  /** Neuer Startplatz mit Blick auf das Besondere der Karte. */
  readonly spawn?: SpawnDef;
  /** Ziele in der weiten Welt: Satz und die Gaps, die in einer Kombo fallen müssen. Zählen hinter den zehn Zielen des Parks weiter. */
  readonly ziele?: readonly (readonly [string, ...string[]])[];
  /** Verlegte Buchstaben. */
  readonly letters?: readonly LetterDef[];
}

/** Bezeichnungen der Teile, die zur weiten Welt gehören (für die Kulisse). */
export const weitOf = (def: LevelDef): Weit | undefined => (def as LevelDef & { weit?: Weit }).weit;

export function mitWelt(def: LevelDef, w: Weit): LevelDef & { weit: Weit } {
  const s = w.spawn ?? def.spawn, l = new Map((w.letters ?? []).map((e) => [e.letter, e]));
  return {
    ...def, weit: w, welt: w.welt, spawn: s,
    spawnArea: w.spawn ? { x0: s.pos.x - 3, z0: s.pos.z - 3, x1: s.pos.x + 3, z1: s.pos.z + 3 } : def.spawnArea,
    primitives: [...def.primitives, ...w.primitives],
    rails: [...def.rails, ...w.rails],
    gaps: [...def.gaps, ...w.gaps],
    launchers: [...(def.launchers ?? []), ...(w.launchers ?? [])],
    posts: [...(def.posts ?? []), ...(w.posts ?? [])],
    ...(w.randtore ? { randtore: w.randtore } : {}), ...(w.reisen ? { reisen: w.reisen } : {}), ...(w.hinueber ? { hinueber: w.hinueber } : {}), ...(w.strassen ? { strassen: w.strassen } : {}),
    letters: def.letters.map((e) => l.get(e.letter) ?? e),
    goals: [...def.goals, ...(w.ziele ?? []).map(([name, ...gapIds], i): GoalDef => ({ id: `${gapIds[0]!.charAt(0)}-Z${def.goals.length + i + 1}`, levelId: def.id, index: def.goals.length + i + 1, name, condition: { kind: 'gapsInCombo', gapIds } }))],
  };
}

/**
 * Befahrbares Dach, Deck oder Fels: Quader von y0 bis top. `kanten` nennt die freien Oberkanten zum Grinden (n, s, w, o);
 * Seiten, an denen eine Rampe oder ein Nachbar steht, weglassen.
 */
export function dach(id: string, x0: number, z0: number, x1: number, z1: number, top: number, y0 = 0, material: MaterialId = 'roofTar', kanten = 'nswo'): BoxPrim {
  const e: Record<string, [Vec3, Vec3]> = { n: [xzy(x0, z0, top), xzy(x1, z0, top)], s: [xzy(x0, z1, top), xzy(x1, z1, top)], w: [xzy(x0, z0, top), xzy(x0, z1, top)], o: [xzy(x1, z0, top), xzy(x1, z1, top)] };
  const grindable = [...kanten].map((k) => ({ a: e[k]![0], b: e[k]![1] }));
  return { kind: 'box', id, rect: { x0, z0, x1, z1 }, y0, height: top - y0, material, ...(grindable.length ? { grindable } : {}) };
}

/** Sprungkasten mit Schrägen auf zwei Seiten, auf einer Fläche in Höhe y. */
export function podest(id: string, x0: number, z0: number, x1: number, z1: number, y: number, h: number, achse: 'x' | 'z', lauf = 4, material: MaterialId = 'concrete'): Primitive[] {
  const b = (n: string, r: BoxPrim['rect'], downhill: Facing): Primitive => ({ kind: 'bank', id: `${id}-${n}`, rect: r, yHigh: y + h, yLow: y, downhill, material: 'slopeConcrete' });
  return [
    dach(id, x0, z0, x1, z1, y + h, y, material, achse === 'x' ? 'ns' : 'wo'),
    ...(achse === 'x' ? [b('A', { x0: x0 - lauf, z0, x1: x0, z1 }, 'west'), b('B', { x0: x1, z0, x1: x1 + lauf, z1 }, 'east')] : [b('A', { x0, z0: z0 - lauf, x1, z1: z0 }, 'north'), b('B', { x0, z0: z1, x1, z1: z1 + lauf }, 'south')]),
  ];
}

/** Quarterpipe auf einer Fläche in Höhe y. fuss = Fußlinie, die Kante liegt r dahinter. */
export function rampe(id: string, facing: Facing, fuss: number, span: readonly [number, number], y: number, r = 3, deckDepth = 2, material: MaterialId = 'slopeConcrete'): QuarterPipePrim {
  const vor = facing === 'south' || facing === 'east' ? -1 : 1;
  return { kind: 'quarterPipe', id, facing, footLine: fuss, copingLine: fuss + vor * r, span: [span[0], span[1]], baseY: y, copingHeight: r, radius: r, deckDepth, copingRailId: `${id}-C`, material };
}

/** Weiche Linie durch die Stützpunkte [x, z, y], etwa alle `schritt` Meter ein Punkt. */
export function bogen(p: readonly (readonly [number, number, number])[], schritt = 2.5): Vec3[] {
  const out: Vec3[] = [];
  const at = (i: number): readonly [number, number, number] => {
    if (i < 0) { const a = p[0]!, b = p[1]!; return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]]; }
    if (i >= p.length) { const a = p[p.length - 1]!, b = p[p.length - 2]!; return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]]; }
    return p[i]!;
  };
  for (let i = 0; i + 1 < p.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / schritt));
    // Zentripetal: läuft auch bei ungleichen Abständen ohne Schlenker.
    const k = (u: typeof a, v: typeof a): number => Math.sqrt(Math.max(1e-3, Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2])));
    const t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = t1 + ((t2 - t1) * j) / n;
      const e = [0, 1, 2].map((q) => {
        const A = (a[q]! * (t1 - t) + b[q]! * t) / t1, B = (b[q]! * (t2 - t) + c[q]! * (t - t1)) / (t2 - t1), C = (c[q]! * (t3 - t) + d[q]! * (t - t2)) / (t3 - t2);
        const U = (A * (t2 - t) + B * t) / t2, V = (B * (t3 - t) + C * (t - t1)) / (t3 - t1);
        return (U * (t2 - t) + V * (t - t1)) / (t2 - t1);
      });
      out.push(xzy(e[0]!, e[1]!, e[2]!));
    }
  }
  return out;
}

/** Fernleine durch die Stützpunkte [x, z, y]; zieht auf `zug` m/s. */
export const leine = (id: string, name: string, p: readonly (readonly [number, number, number])[], zug = 27): RailDef => ({ id, kind: 'rail', name, points: bogen(p), zug });

/** Lücke zwischen zwei Rampenkanten: Der Grind läuft von der einen auf die andere. */
export const kantenleine = (id: string, name: string, p: readonly (readonly [number, number, number])[], zug = 21): RailDef => ({ ...leine(id, name, p, zug), tags: ['kante'] });

/** Name und Punkte für eine lange Fahrt auf einer Leine (Anteil der Länge). */
export function leinenGap(id: string, r: RailDef, name: string, base: number, anteil = 0.8): GapDef {
  let l = 0;
  for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1]!, b = r.points[i]!; l += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
  return { id, name, base, rule: { kind: 'grindDistance', rails: [r.id], minM: Math.floor(l * anteil) } };
}

/** Sprung von Fläche zu Fläche (Rechtecke auf ihrer Höhe), auch zurück. */
export function sprungGap(id: string, name: string, base: number, a: BoxPrim, b: BoxPrim, zurueck = true): GapDef {
  const box = (p: BoxPrim, lo: number, hi: number) => ({ x: [p.rect.x0 - 0.6, p.rect.x1 + 0.6] as const, z: [p.rect.z0 - 0.6, p.rect.z1 + 0.6] as const, y: [p.y0 + p.height - lo, p.y0 + p.height + hi] as const });
  return { id, name, base, rule: { kind: 'airBoxToBox', start: box(a, 0.2, 4), land: box(b, 0.2, 1), eitherDirection: zurueck } };
}

/** Seilkörper zu Fernleinen, ohne Stützen. */
export const seile = (...r: readonly RailDef[]): Primitive[] => r.map((e) => ({ kind: 'railPipe', id: `${e.id}P`, railId: e.id, style: 'flatbar', posts: false }));

/** Gerades Geländer von a nach b auf Höhe y. */
export const stange = (id: string, name: string, x0: number, z0: number, x1: number, z1: number, y: number, ...tags: RailTag[]): RailDef => ({ id, kind: 'rail', name, points: [xzy(x0, z0, y), xzy(x1, z1, y)], ...(tags.length ? { tags } : {}) });

/** Gebogenes Geländer durch die Stützpunkte [x, z, y]. */
export const schwung = (id: string, name: string, p: readonly (readonly [number, number, number])[]): RailDef => ({ id, kind: 'rail', name, points: bogen(p, 0.9) });

/** Sprung aus einem Bereich in einen anderen (x, z, y je von, bis). */
type Raum = readonly [number, number, number, number, number, number];
export const raumGap = (id: string, name: string, base: number, a: Raum, b: Raum): GapDef => {
  const r = (q: Raum) => ({ x: [q[0], q[1]] as const, z: [q[2], q[3]] as const, y: [q[4], q[5]] as const });
  return { id, name, base, rule: { kind: 'airBoxToBox', start: r(a), land: r(b) } };
};

/** Punkt über einer Leine nach einem Anteil ihrer Länge: hier hängt ein Buchstabe genau im Fahrweg. */
export function anLeine(r: RailDef, anteil: number, h = 1.1): Vec3 {
  const d = r.points.map((b, i) => { const a = r.points[Math.max(0, i - 1)]!; return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); });
  let rest = d.reduce((a, b) => a + b, 0) * anteil;
  for (let i = 1; i < d.length; i++) {
    if (rest <= d[i]!) { const a = r.points[i - 1]!, b = r.points[i]!, t = rest / d[i]!; return xzy(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y + (b.y - a.y) * t + h); }
    rest -= d[i]!;
  }
  return r.points[r.points.length - 1]!;
}

type Unsicht = NonNullable<Weit['welt']['unsicht']>[number];
/** Fester Boden unter der Kulisse, damit niemand durch sichtbares Gelände fällt (tools/loch-probe.ts sucht solche Stellen). Punkte: [x, z, y], eben und konvex. */
export const boden = (id: string, ...p: readonly (readonly [number, number, number])[]): Unsicht => ({ id, pts: p.map(([x, z, y]) => xzy(x, z, y)), n: { x: 0, y: 1, z: 0 } });
/** Ende der Welt an einer Hecke oder Felswand, von beiden Seiten fest. Punkte: [x, z] der Reihe nach. */
export const grenze = (id: string, y0: number, y1: number, ...p: readonly (readonly [number, number])[]): Unsicht[] => p.slice(1).flatMap(([x1, z1], i) => {
  const [x0, z0] = p[i]!, l = Math.hypot(x1 - x0, z1 - z0), n = { x: (z1 - z0) / l, y: 0, z: -(x1 - x0) / l }, pts = [xzy(x0, z0, y0), xzy(x1, z1, y0), xzy(x1, z1, y1), xzy(x0, z0, y1)];
  return [{ id, pts, n }, { id, pts, n: { x: -n.x, y: 0, z: -n.z } }];
});
