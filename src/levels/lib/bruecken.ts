/**
 * src/levels/lib/bruecken.ts: verbindet Rails zu durchgehenden Linien. Drei Arten, alle aus den fertigen Rails berechnet:
 * - 'ecke': Treffen sich zwei Kanten in einer Ecke (Dachrand, Podest), führt ein kleiner Bogen herum. Wer die eine Kante grindet,
 *   läuft ohne Zutun auf der nächsten weiter, einmal ganz herum, wenn alle Seiten frei sind.
 * - 'rohr': Enden, die nur ein paar Meter auseinander liegen, verbindet ein gebogenes Rohr, wie es Skater selbst hinschrauben.
 * - 'kehre': Wo eine Schiene vor einem Abgrund endet (Tags kehreEnde, kehreAnfang), führt ein tropfenförmiger Bogen zurück auf dieselbe Schiene.
 * Die Rails selbst und ihre Ids bleiben unverändert, Gaps und Ziele zählen wie bisher.
 */
import type { Vec3 } from '../../core/types';
import type { BuiltRail, RailDef } from '../types';
import { toBuiltRail } from './rails';

export interface Abzweig {
  readonly rail: string;
  /** Bogenlänge, an der man auf das Verbindungsstück wechselt, und Fahrtrichtung dorthin. */
  readonly s: number;
  readonly dir: 1 | -1;
}
export interface Bruecke {
  readonly art: 'ecke' | 'rohr' | 'kehre';
  readonly rail: BuiltRail;
  /** Anschluss am Anfang und am Ende des Stücks; dir zeigt jeweils zum Stück hin. */
  readonly a: Abzweig;
  readonly b: Abzweig;
}
type Strahl = (von: Vec3, richtung: Vec3, weit: number) => { readonly point: Vec3; readonly tag?: string } | null;

const DEG = 180 / Math.PI;
/** Ecke: Winkel zwischen den Fahrtrichtungen, Bogenansatz vor der Ecke in m, Anteil an der Kantenlänge. */
const ECKE_MIN = 48, ECKE_MAX = 118, ECKE_M = 2.4, ECKE_ANTEIL = 0.42;
/** Rohr: Lücke, Höhenunterschied, größter Winkel gegen die Verbindungslinie. Weiter als ROHR_NAH nur, wo sonst nichts käme. */
const ROHR_MIN = 0.7, ROHR_MAX = 17, ROHR_DY = 2.6, ROHR_WINKEL = 82, ROHR_NAH = 6.5;

/** Kehre: Halbmesser, der größte passende gilt. Der Bogen dreht um 180 Grad plus KEHRE_AUS und schwenkt dann auf die Schiene zurück. */
const KEHRE_R = [3.2, 2.7, 2.2, 1.8, 1.5], KEHRE_AUS = 62 / DEG, KEHRE_SCHRITT = 9 / DEG;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const winkel = (a: Vec3, b: Vec3): number => Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / Math.max(1e-9, len(a) * len(b))))) * DEG;
export function punktAn(r: BuiltRail, s: number): Vec3 {
  const g = r.segments.find((e) => s <= e.start + e.length) ?? r.segments[r.segments.length - 1]!, t = Math.max(0, Math.min(1, (s - g.start) / g.length));
  return { x: g.a.x + (g.b.x - g.a.x) * t, y: g.a.y + (g.b.y - g.a.y) * t, z: g.a.z + (g.b.z - g.a.z) * t };
}

/** Derselbe Abzweig auf der abgesenkten Rail: Durch die Rampen der Senke ist sie ein paar Zentimeter länger. */
export function abzweigNach(a: Abzweig, alt: readonly BuiltRail[], neu: readonly BuiltRail[]): Abzweig {
  const i = alt.findIndex((r) => r.id === a.rail), vorher = alt[i], jetzt = neu[i];
  if (!vorher || !jetzt || vorher === jetzt) return a;
  const p = punktAn(vorher, a.s);
  let best = Infinity, s = a.s;
  for (const g of jetzt.segments) {
    const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, k = Math.max(0, Math.min(1, ((p.x - g.a.x) * ux + (p.z - g.a.z) * uz) / Math.max(1e-9, ux * ux + uz * uz)));
    const d = Math.hypot(g.a.x + ux * k - p.x, g.a.z + uz * k - p.z) + Math.abs(g.start + g.length * k - a.s) * 0.01;
    if (d < best) { best = d; s = g.start + g.length * k; }
  }
  return { ...a, s };
}

/** Ein Ende: Punkt, Richtung hinaus. */
interface Ende { readonly r: BuiltRail; readonly p: Vec3; readonly aus: Vec3; readonly dir: 1 | -1; readonly s: number; frei: boolean }

function frei(p: readonly Vec3[], ray: Strahl, hoehen: readonly number[]): boolean {
  for (let i = 0; i + 1 < p.length; i++) {
    const d = sub(p[i + 1]!, p[i]!);
    for (const h of hoehen) if (ray({ x: p[i]!.x, y: p[i]!.y + h, z: p[i]!.z }, d, len(d) + 0.15)) return false;
  }
  return true;
}

/** sprung: Ist die Lücke zwischen diesen beiden ein Gap der Karte? Dann bleibt sie offen, der Sprung ist der Witz. */
export function bruecken(rails: readonly BuiltRail[], ray: Strahl, sprung: (a: string, b: string) => boolean = () => false): Bruecke[] {
  const out: Bruecke[] = [];
  const nutzbar = rails.filter((r) => r.kind !== 'coping' && r.zug === undefined && !r.tags?.includes('einweg') && !r.tags?.includes('transfer') && r.length > 1.5);
  const stueck = (id: string, art: Bruecke['art'], points: Vec3[], a: Abzweig, b: Abzweig, kind: RailDef['kind']): void => {
    // Zwei Rails, die sich an beiden Enden treffen, haben zwei Stücke. Gleiche Ids würden den Fahrer am Ende auf das falsche setzen.
    const eigen = out.some((q) => q.rail.id === id) ? `${id}+2` : id;
    out.push({ art, rail: toBuiltRail({ id: eigen, kind, points }), a, b });
  };
  const bezier = (p: Vec3, c: Vec3, q: Vec3, n: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t, k = (e: 'x' | 'y' | 'z'): number => u * u * p[e] + 2 * u * t * c[e] + t * t * q[e];
    return { x: k('x'), y: k('y'), z: k('z') };
  });
  const enden: Ende[] = nutzbar.filter((r) => !r.closed).flatMap((r): Ende[] => {
    const a = r.segments[0]!, b = r.segments[r.segments.length - 1]!;
    return [
      { r, p: a.a, aus: { x: -a.tangent.x, y: -a.tangent.y, z: -a.tangent.z }, dir: -1, s: 0, frei: true },
      { r, p: b.b, aus: b.tangent, dir: 1, s: r.length, frei: true },
    ];
  });
  // Nahtlose Anschlüsse gehen vor (world.ts leaveRail): dort weder Bogen noch Rohr.
  const alle: Ende[] = rails.filter((r) => !r.closed).flatMap((r) => [{ r, p: r.points[0]!, aus: r.segments[0]!.tangent, dir: -1, s: 0, frei: true }, { r, p: r.points[r.points.length - 1]!, aus: r.segments[r.segments.length - 1]!.tangent, dir: 1, s: r.length, frei: true }]);
  for (const e of enden) {
    if (alle.some((o) => o.r !== e.r && len(sub(o.p, e.p)) < 0.5 && Math.abs(90 - winkel(o.aus, e.aus)) > 90 - ECKE_MIN)) e.frei = false;
  }

  // Knicke innerhalb eines Rails.
  for (const r of nutzbar) {
    r.segments.forEach((g, i) => {
      const n = r.segments[i + 1] ?? (r.closed ? r.segments[0] : undefined);
      if (!n || g.bendToNextDeg < ECKE_MIN || g.bendToNextDeg > ECKE_MAX) return;
      const c1 = Math.min(ECKE_M, g.length * ECKE_ANTEIL), c2 = Math.min(ECKE_M, n.length * ECKE_ANTEIL), s0 = g.start + g.length - c1, s1 = n.start + c2;
      const p = bezier(punktAn(r, s0), g.b, punktAn(r, s1), 10);
      if (c1 > 0.4 && c2 > 0.4 && frei(p, ray, [0.5, 1.2])) stueck(`${r.id}~K${i}`, 'ecke', p, { rail: r.id, s: s0, dir: 1 }, { rail: r.id, s: s1, dir: -1 }, r.kind);
    });
  }
  // Ecken aus zwei Rails.
  enden.forEach((e, i) => {
    if (!e.frei) return;
    let best: { o: Ende; w: number } | null = null;
    for (const o of enden.slice(i + 1)) {
      if (!o.frei || o.r === e.r || len(sub(o.p, e.p)) > 0.35) continue;
      const w = winkel(e.aus, { x: -o.aus.x, y: -o.aus.y, z: -o.aus.z });
      if (w >= ECKE_MIN && w <= ECKE_MAX && (!best || w < best.w)) best = { o, w };
    }
    if (!best) return;
    const { o } = best, c1 = Math.min(ECKE_M, e.r.length * ECKE_ANTEIL), c2 = Math.min(ECKE_M, o.r.length * ECKE_ANTEIL);
    const s0 = e.s - e.dir * c1, s1 = o.s - o.dir * c2, p = bezier(punktAn(e.r, s0), e.p, punktAn(o.r, s1), 10);
    if (!frei(p, ray, [0.5, 1.2])) return;
    e.frei = o.frei = false;
    stueck(`${e.r.id}~${o.r.id}`, 'ecke', p, { rail: e.r.id, s: s0, dir: e.dir }, { rail: o.r.id, s: s1, dir: o.dir }, e.r.kind);
  });
  const vorRampe = (e: Ende): boolean => ray({ x: e.p.x + e.aus.x * 0.2, y: e.p.y - 0.2, z: e.p.z + e.aus.z * 0.2 }, { x: e.aus.x, y: 0, z: e.aus.z }, 13)?.tag === 'transition';
  // Rohre über Lücken, die kürzesten zuerst.
  const paare: { e: Ende; o: Ende; d: number }[] = [];
  enden.forEach((e, i) => {
    for (const o of enden.slice(i + 1)) {
      const v = sub(o.p, e.p), d = Math.hypot(v.x, v.z);
      if (e.r.tags?.includes('offen') || o.r.tags?.includes('offen')) continue;
      if (o.r === e.r || d < ROHR_MIN || d > ROHR_MAX || Math.abs(v.y) > Math.min(ROHR_DY, d * 0.35)) continue;
      if (sprung(e.r.id, o.r.id)) continue;
      if (winkel(e.aus, v) > ROHR_WINKEL || winkel(o.aus, sub(e.p, o.p)) > ROHR_WINKEL) continue;
      // Führt das Ende ohnehin auf eine Rampe, bleibt der Weg dorthin frei.
      if (d > ROHR_NAH && (vorRampe(e) || vorRampe(o))) continue;
      paare.push({ e, o, d });
    }
  });
  for (const { e, o, d } of paare.sort((a, b) => a.d - b.d)) {
    if (!e.frei || !o.frei) continue;
    const h = d * 0.42, n = Math.max(6, Math.ceil(d / 0.4));
    const c1 = { x: e.p.x + e.aus.x * h, y: e.p.y, z: e.p.z + e.aus.z * h }, c2 = { x: o.p.x + o.aus.x * h, y: o.p.y, z: o.p.z + o.aus.z * h };
    const p = Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const t = i / n, u = 1 - t, k = (q: 'x' | 'y' | 'z'): number => u ** 3 * e.p[q] + 3 * u * u * t * c1[q] + 3 * u * t * t * c2[q] + t ** 3 * o.p[q];
      return { x: k('x'), y: k('y'), z: k('z') };
    });
    if (toBuiltRail({ id: 'probe', kind: 'rail', points: p }).segments.some((g) => g.bendToNextDeg > 38)) continue;
    if (!frei(p.slice(0), ray, [0.12, 0.6, 1.5])) continue;
    // Nichts darf aus dem Boden wachsen oder frei über einem Abgrund hängen.
    if (p.some((q) => { const b = ray({ x: q.x, y: q.y + 0.3, z: q.z }, { x: 0, y: -1, z: 0 }, 3); return !b || q.y - b.point.y < 0.06; })) continue;
    e.frei = o.frei = false;
    stueck(`${e.r.id}+${o.r.id}`, 'rohr', p, { rail: e.r.id, s: e.s, dir: e.dir }, { rail: o.r.id, s: o.s, dir: o.dir }, 'rail');
  }
  // Kehren am Ende einer Schiene: zurück statt in den Abgrund. Zuerst mit dem Bogen vor dem Ende, sonst ragt er darüber hinaus nur, wo Boden ist.
  for (const e of enden) {
    if (!e.frei || !e.r.tags?.includes(e.dir === 1 ? 'kehreEnde' : 'kehreAnfang')) continue;
    const kehre = (): boolean => {
      for (const r of KEHRE_R) for (const vor of [0, r]) for (const seite of [1, -1]) {
        // Halbmesser des Rückschwenks so, dass er genau auf der Schiene ankommt.
        const r2 = (r * (1 + Math.cos(KEHRE_AUS))) / (1 - Math.cos(KEHRE_AUS)), weg = (r + r2) * Math.sin(KEHRE_AUS), sa = e.s - e.dir * vor, sb = sa - e.dir * weg;
        if (sb < 1 || sb > e.r.length - 1) continue;
        const a = punktAn(e.r, sa), b = punktAn(e.r, sb), v = sub(a, b), l = Math.hypot(v.x, v.z), t = { x: v.x / l, z: v.z / l }, q = { x: -t.z * seite, z: t.x * seite };
        // Nur an geraden, ebenen Stücken.
        if (l < weg - 0.03 || Math.abs(v.y) > 0.05) continue;
        const p: Vec3[] = [], in2d = (x: number, y: number): void => { p.push({ x: a.x + t.x * x + q.x * y, y: a.y, z: a.z + t.z * x + q.z * y }); };
        const w1 = Math.PI + KEHRE_AUS, n1 = Math.ceil(w1 / KEHRE_SCHRITT), n2 = Math.ceil((KEHRE_AUS / KEHRE_SCHRITT) * Math.max(1, r2 / r));
        for (let i = 0; i <= n1; i++) in2d(r * Math.sin((w1 * i) / n1), r * (1 - Math.cos((w1 * i) / n1)));
        for (let i = n2 - 1; i >= 0; i--) in2d(-weg + r2 * Math.sin((KEHRE_AUS * i) / n2), r2 * (1 - Math.cos((KEHRE_AUS * i) / n2)));
        if (!frei(p, ray, [0.12, 0.6, 1.5])) continue;
        if (p.some((c) => { const g = ray({ x: c.x, y: c.y + 0.3, z: c.z }, { x: 0, y: -1, z: 0 }, 2.4); return !g || c.y - g.point.y < 0.06; })) continue;
        stueck(`${e.r.id}~${e.dir === 1 ? 'E' : 'A'}`, 'kehre', p, { rail: e.r.id, s: sa, dir: e.dir }, { rail: e.r.id, s: sb, dir: e.dir }, 'rail');
        return true;
      }
      return false;
    };
    if (kehre()) e.frei = false;
  }
  return out;
}
