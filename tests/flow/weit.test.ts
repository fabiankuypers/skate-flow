/** Die weite Welt jeder Karte: jede Fernleine ist aus beiden Richtungen fahrbar, jede Schleuder trifft ihr Ziel, jeder Dachsprung geht. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/core/types';
import { buildLevel } from '../../src/levels/builder';
import { loadLevelDef } from '../../src/levels/registry';
import type { BuiltRail, LevelDef } from '../../src/levels/types';
import { validateLevel } from '../../src/levels/validate';
import { weitOf } from '../../src/levels/weit/basis';
import { BRIEFE, SPRUENGE } from './spruenge';
import { Rider } from './harness';

const only = process.env.KARTE;
const maps = (await Promise.all((['arroyo', 'kohPhangan', 'sriThanu', 'laternenbucht', 'canggu', 'ubud', 'uluwatu', 'regenbogen'] as const).filter((i) => !only || only === i).map(loadLevelDef))).filter((d) => weitOf(d));

/** Gegensteuern wie ein ruhiger Spieler. */
const balance = (r: Rider, m: { q: number[] }): void => {
  const raw = r.s.balance?.needle ?? 0;
  m.q.push(raw);
  const old = m.q.length > 6 ? m.q[m.q.length - 7]! : raw, nd = raw + (raw - old) * 4;
  r.dir = nd > 0.15 ? 'L' : nd < -0.15 ? 'R' : 'N';
};
const ort = (p: Vec3): string => `${p.x.toFixed(1)}/${p.y.toFixed(1)}/${p.z.toFixed(1)}`;

/** Anlauf vom Boden, aufspringen, ganze Leine, stehende Landung. Leerer Text = gut. */
const briefe = new Set<string>();
const nah = new Map<string, string>(), abst = new Map<string, number>();
const merke = (def: LevelDef, r: Rider): void => {
  for (const l of def.letters) for (const q of r.log) { const p = q.skater.pos, d = Math.hypot(p.x - l.pos.x, p.y + 0.9 - l.pos.y, p.z - l.pos.z), k = `${def.id} ${l.letter}`; if (d < (abst.get(k) ?? 99)) { abst.set(k, d); nah.set(k, `${k}: ${d.toFixed(2)} m daneben, Fahrer ${ort(p)}`); } }
  for (const q of r.events) if (q.type === 'letter') briefe.add(`${def.id} ${q.letter}`); };
function fahre(def: LevelDef, rail: BuiltRail, umgekehrt: boolean, anlauf: number, ziel?: BuiltRail): { why: string; m: number; s: number } {
  const ganz = umgekehrt ? [...rail.points].reverse() : rail.points, pts = ziel ? ganz.slice(-9) : ganz, a = pts[0]!, b = pts[Math.min(3, pts.length - 1)]!;
  const l = Math.hypot(b.x - a.x, b.z - a.z), d = { x: (b.x - a.x) / l, y: 0, z: (b.z - a.z) / l };
  const r = new Rider(def, 3), start = { x: a.x - d.x * anlauf, y: a.y + (rail.kind === 'rail' ? -0.4 : 0), z: a.z - d.z * anlauf };
  if (ziel) r.press('grind').at({ x: a.x, y: a.y + 1, z: a.z }, d, 15).run(0.05);
  else r.at(start, d, 15).run(0.05);
  if (!ziel && r.k.state === 'Air') return { why: `kein Boden am Anlauf ${ort(start)}`, m: 0, s: 0 };
  const m = { q: [] as number[] };
  let best = 0, t = 0;
  for (let i = 0; i < 120 * 40; i++, t = i / 120) {
    const k = r.k, weg = (a.x - k.pos.x) * d.x + (a.z - k.pos.z) * d.z;
    if (r.ev('grindStart').length === 0) {
      if (weg < 7 && weg > 3.4) r.press('ollie');
      if (weg <= 3.4) { r.release('ollie'); r.press('grind'); }
      if (weg < -8) return { why: `nicht aufgesprungen, jetzt ${ort(k.pos)}`, m: 0, s: t };
    } else if (k.state === 'Grind') {
      balance(r, m);
      best = Math.max(best, k.grind?.railId === (ziel ?? rail).id ? k.grind.distanceM : 0);
      if (k.grind && k.grind.distanceM > 12) r.release('grind');
      // Läuft die Leine in ein Geländer über, reicht das: abspringen, bevor dessen Ende über das Dach hinausführt.
      if (best > (ziel ?? rail).length * 0.8 && k.grind && k.grind.railId !== (ziel ?? rail).id) { if (r.held.ollie) r.release('ollie'); else r.press('ollie'); }
    } else r.dir = 'N';
    r.tick();
    merke(def, r);
    const e = r.ev('bail')[0];
    if (e) return { why: `Sturz ${ort(r.k.pos)}`, m: best, s: t };
    if (r.ev('draussen').length) return { why: `daneben gefallen ${ort(k.pos)}`, m: best, s: t };
    if (best > 0 && (r.k.state === 'Grounded' || r.k.state === 'LandWindow')) { r.run(0.6); return { why: r.ev('draussen').length ? 'nach der Landung hinausgerollt' : '', m: best, s: t }; }
  }
  return { why: `Zeit, bei ${ort(r.k.pos)} ${r.k.state}`, m: best, s: t };
}

for (const def of maps) {
  const built = buildLevel(def);
  describe(`Weite Welt ${def.name}`, () => {
    it('ist gültig', () => expect(validateLevel(def, built).map((x) => x.message)).toEqual([]));

    it('jede Fernleine ist in beide Richtungen fahrbar und endet sicher', () => {
      const bad: string[] = [];
      let laengste = 0;
      for (const rail of built.rails.filter((x) => x.zug !== undefined && x.kind === 'rail')) for (const u of [false, true]) {
        if (u && rail.tags?.includes('einweg')) continue;
        // Beginnt und endet auf einer Rampenkante statt auf Boden: geprüft in reisen.test.ts.
        if (rail.tags?.includes('kante')) continue;
        // Schließt die Leine nahtlos an eine andere an, beginnt die Fahrt dort. Auf kleinen Säulen ist der Anlauf kürzer.
        const a = u ? rail.points[rail.points.length - 1]! : rail.points[0]!, vor = built.rails.find((q) => q !== rail && q.zug !== undefined && q.points.some((p, i) => (i === 0 || i === q.points.length - 1) && Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) < 0.5));
        let e = vor ? fahre(def, vor, Math.hypot(vor.points[0]!.x - a.x, vor.points[0]!.z - a.z) < 0.5, 12, rail) : fahre(def, rail, u, 12);
        for (const kurz of [8.5, 5.6]) if (e.why.startsWith('kein Boden')) e = fahre(def, rail, u, kurz);
        laengste = Math.max(laengste, rail.length);
        console.log(`${rail.id}${u ? ' zurück' : ''}: ${rail.length.toFixed(0)} m, gefahren ${e.m.toFixed(0)} m, ${e.s.toFixed(1)} s ${e.why}`);
        if (e.why || e.m < rail.length * 0.8) bad.push(`${rail.id}${u ? ' zurück' : ''}: ${e.why || `nur ${e.m.toFixed(0)} m`}`);
      }
      expect(bad).toEqual([]);
      expect(laengste).toBeGreaterThan(100);
    });

    it('jede Schleuder trägt ans Ziel und hält die Kombo', () => {
      const bad: string[] = [];
      for (const l of (def.launchers ?? []).filter((e) => e.meer === undefined)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const c = { x: (l.rect.x0 + l.rect.x1) / 2, y: l.y, z: (l.rect.z0 + l.rect.z1) / 2 }, r = new Rider(def, 1).at(c, { x: dx, y: 0, z: dz }, 12);
        if (!r.until((x) => x.ev('schleuder').length > 0, 0.6)) { bad.push(`${l.id}: startet nicht`); continue; }
        r.until((x) => x.k.state !== 'Air', 9);
        merke(def, r);
        const p = r.k.pos, d = Math.hypot(p.x - l.to.x, p.z - l.to.z);
        if (d > 3 || Math.abs(p.y - l.to.y) > 1.5 || r.ev('bail').length || r.ev('draussen').length) bad.push(`${l.id}: landet ${ort(p)} statt ${ort(l.to)} (${r.k.state})`);
        r.run(0.3);
        if (r.ev('bail').length) bad.push(`${l.id}: Sturz nach der Landung`);
      }
      expect(bad).toEqual([]);
    });

    it('das Meer unter der Klippe wirft jeden Fallenden zurück nach oben', () => {
      const bad: string[] = [];
      for (const l of (def.launchers ?? []).filter((e) => e.meer !== undefined)) {
        const sx = Math.max(8, (l.rect.x1 - l.rect.x0) / 9), sz = Math.max(9, (l.rect.z1 - l.rect.z0) / 9);
        for (let x = l.rect.x0 + 1; x < l.rect.x1; x += sx) for (let z = l.rect.z0 + 1; z < l.rect.z1; z += sz) {
          const r = new Rider(def, 1).at({ x, y: 9, z }, { x: -1, y: 0, z: 0 }, 6);
          r.until((q) => q.ev('schleuder').length > 0 || q.ev('bail').length > 0 || q.k.state !== 'Air', 3);
          if (!r.ev('schleuder').some((e) => e.type === 'schleuder' && e.id === l.id)) continue; // auf einem Felsen gelandet oder daneben
          r.until((q) => q.k.state !== 'Air', 9);
          // An der Grenze zweier Meere zählt das, welches ihn zuletzt geworfen hat.
          const wer = r.ev('schleuder').at(-1), z0 = (def.launchers ?? []).find((e) => wer?.type === 'schleuder' && e.id === wer.id) ?? l;
          const p = r.k.pos, d = Math.hypot(p.x - z0.to.x, p.z - z0.to.z);
          r.run(0.4);
          if (d > 3 || Math.abs(p.y - z0.to.y) > 1.5 || r.ev('bail').length || r.ev('draussen').length) bad.push(`${ort({ x, y: 0, z })}: landet ${ort(p)} ${r.k.state}`);
        }
      }
      expect(bad).toEqual([]);
    }, 90_000); // Regenbogen: großes Wolkenmeer, allein schon 20 s

    it('jeder Dachsprung geht mit gutem Anlauf, und die schweren nur mit gutem Anlauf', () => {
      const bad: string[] = [], gap = new Set(def.gaps.map((g) => g.id));
      for (const [id, x, y, z, dx, dz, v, sprung, bone] of SPRUENGE[def.id] ?? []) {
        if (!gap.has(id)) { bad.push(`${id}: gibt es nicht`); continue; }
        const r = new Rider(def, 1).at({ x, y, z }, { x: dx, y: 0, z: dz }, v);
        r.press('ollie').run(bone ? sprung - 0.2 : sprung);
        if (bone) for (const [d, s] of [['U', 0.05], ['N', 0.05], ['U', 0.1]] as const) { r.dir = d; r.run(s); }
        r.release('ollie').run(bone ? 0.03 : 1 / 120);
        r.dir = 'N';
        r.until((q) => q.k.state !== 'Air', 6);
        r.run(0.5);
        merke(def, r);
        const gaps = r.events.flatMap((e) => (e.type === 'gap' ? [e.gapId] : []));
        const ok = gaps.includes(id) && !r.ev('bail').length && !r.ev('draussen').length;
        if (!ok) bad.push(`${id}: ${ort(r.k.pos)} ${r.k.state} ${gaps.join(',')}${r.ev('bail').length ? ' Sturz' : ''}${r.ev('draussen').length ? ' draußen' : ''}`);
      }
      expect(bad).toEqual([]);
    });

    it('jeder Buchstabe hängt auf einer dieser Fahrten', () => {
      for (const [x, y, z, dx, dz, v, sprung, hinueber] of BRIEFE[def.id] ?? []) {
        const r = new Rider(def, 1).at({ x, y, z }, { x: dx, y: 0, z: dz }, v);
        r.press('ollie').run(sprung).release('ollie');
        // Kurz nach der Kante „Vor": nicht in die Rampe zurück, sondern aufs Dach dahinter.
        if (hinueber) { r.until((q) => q.k.state === 'Air', 1); r.run(0.1).dir = 'U'; r.run(0.25).dir = 'N'; }
        r.run(1.9);
        if (process.env.KARTE) console.log(`Brief-Anlauf ${x}/${z}: hoch ${Math.max(...r.log.map((q) => q.skater.pos.y)).toFixed(2)}, jetzt ${ort(r.k.pos)}`);
        merke(def, r);
      }
      expect(['A', 'E', 'K', 'S', 'T'].filter((l) => !briefe.has(`${def.id} ${l}`)).map((l) => nah.get(`${def.id} ${l}`))).toEqual([]);
    });
  });
}
