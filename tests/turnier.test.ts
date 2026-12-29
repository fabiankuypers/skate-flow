// tests/turnier.test.ts: Turnierbaum, Hausregeln, Gegner und der Fahrkern unter einer Hausregel. Punktwerte prüft der Test nicht einzeln,
// nur die Zusagen: Jedes Turnier endet, der Gegner holt genau seine Punkte und reagiert nie auf den Spieler, Wasser und Licht wirken.
import { kran } from '../src/flow/werk';
import { POOL,PRIME,SCHICHT } from '../src/story/turniere';
import { RummelLeiter } from '../src/app/rummelLeiter';
import { RUMMEL } from '../src/look/weit/rummel';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { beginne, bisZumEnde, naechster, nachLauf, schalte, type TurnierStand } from '../src/app/turnierFluss';
import { createRng } from '../src/core/rng';
import type { MapId, SimSnapshot } from '../src/core/types';
import { MAP_IDS } from '../src/data/maps';
import { createWorld } from '../src/flow/world';
import { Score } from '../src/flow/score';
import { createFrameBuilder } from '../src/input/frameBuilder';
import { buildLevel } from '../src/levels/builder';
import { loadLevelDef } from '../src/levels/registry';
import { oneNight, ziehe, type Duell } from '../src/turnier/baum';
import { DuellLauf } from '../src/turnier/duell';
import { FAHRER, SPIELER } from '../src/turnier/fahrer';
import { entpacken, type Linien } from '../src/turnier/linien';
import { STUFEN, type LaufPlan, type RegelArt } from '../src/turnier/typen';
import { SPANNE, WASSER } from '../src/turnier/werte';
import { blaetter } from '../src/turnier/wand';

const linien = (karte: string): Linien => entpacken(new Uint8Array(gunzipSync(readFileSync(`public/turnier/linien/${karte}.bin`))));

/** Ein ganzes Turnier; wie(nr) sagt, ob der Spieler seinen Lauf gewinnt. */
function spiele(start: TurnierStand, wie: (nr: number) => boolean): { s: TurnierStand; laeufe: LaufPlan[] } {
  let s = start;
  const laeufe: LaufPlan[] = [];
  for (let i = 0; i < 40 && !s.t.sieger; i++) {
    const p = naechster(s);
    if (p) { laeufe.push(p); s = nachLauf(s, p, wie(laeufe.length) ? 9e7 : 0, p.gegner?.punkte ?? 0); } else s = s.t.raus ? bisZumEnde(s) : schalte(s);
  }
  return { s, laeufe };
}

describe('Turnierbaum', () => {
  for (const zahl of [8, 16] as const) it(`${zahl} Leute: Wer alles gewinnt, gewinnt die Nacht`, () => {
    for (let seed = 1; seed < 60; seed++) {
      const { s, laeufe } = spiele(beginne({ karte: 'arroyo', regel: 'wasser', zahl, stufe: 'normal' }, seed), () => true);
      expect(s.t.sieger).toBe(SPIELER);
      expect(laeufe.map((p) => p.runde.id)).toEqual(zahl === 16 ? ['quali', 'quali', 'viertel', 'halb', 'finale', 'finale'] : ['quali', 'quali', 'halb', 'finale', 'finale']);
      expect(new Set(laeufe.map((p) => p.seed)).size).toBe(laeufe.length);
      expect(new Set(s.t.def.feld).size).toBe(zahl);
    }
  });
  it('Ausscheiden: Der Rest wird ausgefahren, und jemand anderes gewinnt', () => {
    for (let seed = 1; seed < 40; seed++) for (const bis of [0, 2, 3, 4, 5]) {
      const { s, laeufe } = spiele(beginne({ karte: 'ubud', regel: 'keine', zahl: 16, stufe: 'schwer' }, seed), (n) => n <= bis);
      expect(s.t.sieger).not.toBeNull();
      expect(s.t.sieger).not.toBe(SPIELER);
      expect(laeufe.length).toBe(bis === 0 ? 2 : bis === 5 ? 7 : bis === 4 ? 6 : bis + 1);
    }
  });
  it('Finale über drei Runden, wenn es 1 zu 1 steht', () => {
    const { s, laeufe } = spiele(beginne({ karte: 'ubud', regel: 'licht', zahl: 8, stufe: 'leicht' }, 3), (n) => n !== 5);
    expect(laeufe.filter((p) => p.runde.id === 'finale').map((p) => p.siege)).toEqual([[0, 0], [1, 0], [1, 1]].slice(0, laeufe.filter((p) => p.runde.id === 'finale').length));
    expect(s.t.sieger).toBe(SPIELER);
  });
  it('Die Wand zeigt den Spieler ganz unten rechts und trennt keine Paarung', () => {
    for (let i = 0; i < 8; i++) {
      const ids = FAHRER.filter((f) => f.id !== SPIELER).slice(0, 8).map((f) => f.id);
      ids[i] = SPIELER;
      const d = Array.from({ length: 4 }, (_, j): Duell => ({ a: ids[j * 2]!, b: ids[j * 2 + 1]!, punkte: [], siege: [0, 0], sieger: null })), b = blaetter(d);
      expect(b[7]).toBe(SPIELER);
      for (const e of d) expect(Math.floor(b.indexOf(e.a) / 2)).toBe(Math.floor(b.indexOf(e.b) / 2));
      const viertel = (id: string): number => Math.floor(b.indexOf(id) / 4);
      expect(viertel(ids[0]!)).toBe(viertel(ids[2]!));
      expect(viertel(ids[0]!)).not.toBe(viertel(ids[4]!));
    }
  });
  it('Punkte der anderen liegen in der festen Spanne ihrer Stufe', () => {
    const rng = createRng(4);
    for (const stufe of STUFEN) for (const f of FAHRER) for (let i = 0; i < 50; i++) {
      const p = ziehe(f.id, stufe, 60, rng);
      expect(p).toBeGreaterThanOrEqual(SPANNE[stufe][0][0] - 10);
      expect(p).toBeLessThanOrEqual(SPANNE[stufe][1][1] + 10);
    }
  });
});

const plan = (karte: MapId, regel: RegelArt, gegner: LaufPlan['gegner'], durchgang = 0, id: 'quali' | 'finale' = 'finale'): LaufPlan => {
  const def = oneNight({ karte, regel, zahl: 8, stufe: 'normal', seed: 1 });
  return { karte, runde: def.runden.find((r) => r.id === id)!, durchgang, stufe: 'normal', seed: 4711, gegner, siege: [0, 0] };
};

describe('Gegner', () => {
  it('wertet nach Ablauf der Uhr keine Landung des Gegners mehr', () => {
    const d = new DuellLauf(plan('northside', 'wasser', { id: 'kaiser', punkte: 5100 }, 1), linien('northside'), 0);
    const g = d.gegner!;
    for (let i = 0; i < d.plan.runde.dauerS * 120; i++) g.schritt();
    const stand = g.punkte;
    expect(stand).toBeGreaterThan(0);
    for (let i = 0; i < 30 * 120; i++) g.schritt();
    expect(g.punkte).toBe(stand);
  });
  it('holt auf jeder Karte seine Punkte, bleibt trocken und fährt jedes Mal gleich', () => {
    for (const karte of MAP_IDS) for (const regel of ['keine', 'licht', 'wasser'] as const) {
      if (regel === 'wasser' && !WASSER[karte]) continue;
      for (const id of ['kaiser', 'val', 'ferro1']) {
        const fahre = (): { punkte: number; tief: number; stuerze: number; nass: number } => {
          const d = new DuellLauf(plan(karte, regel, { id, punkte: 40000 }, 2), linien(karte), 0), g = d.gegner!;
          let tief = 0, stuerze = 0, nass = 0;
          for (let i = 0; i < 90 * 120; i++) {
            for (const e of g.schritt()) if (e.art === 'sturz') stuerze++; else if (e.art === 'platsch') nass++;
            const w = d.regel.wasser(i / 120);
            if (w !== null && g.sichtbar) tief = Math.max(tief, w - g.pos.y);
            if (i % 40 === 0) { const b = g.bild().skater; expect(Number.isFinite(b.pos.x + b.pos.y + b.pos.z + b.rot.w + b.speed + b.posePhase)).toBe(true); }
          }
          return { punkte: g.punkte, tief, stuerze, nass };
        };
        const a = fahre();
        expect(a, `${karte} ${regel} ${id}`).toEqual(fahre());
        expect(a.punkte, `${karte} ${regel} ${id}`).toBeGreaterThan(9000);
        expect(a.punkte, `${karte} ${regel} ${id}`).toBeLessThan(40400);
        expect(a.tief).toBeLessThan(1.2);
        expect(a.nass, `${karte} ${id}: so oft im Wasser`).toBeLessThan(9);
      }
    }
  });
});

describe('Publikum', () => {
  it('Die Generalprobe vor dem Lauf nimmt dem Turnier sein Publikum nicht weg', () => {
    const fans = { spieler: 0.1, gegner: 0.7, hitze: 0, hitzeG: 0, gx: 0, gy: 0, gz: 0, tat: { n: 0, art: 'start', t: -99, x: 0, y: 0, z: 0, kraft: 0 } } as const;
    RUMMEL.fans = { ...fans, tat: { ...fans.tat } };
    const l = new RummelLeiter();
    l.probe(0, 1);
    l.ruhe();
    expect(RUMMEL.fans).not.toBeNull();
    RUMMEL.fans = null;
  });
});

describe('Fahrkern unter einer Hausregel', () => {
  const lauf = async (p: LaufPlan, s: number, steuer: (i: number) => { dpad?: 'L' | 'N'; ollie?: boolean } = () => ({})): Promise<{ d: DuellLauf; bild: SimSnapshot; typen: string[]; wege: SimSnapshot[] }> => {
    const built = buildLevel(await loadLevelDef(p.karte)), d = new DuellLauf(p, linien(p.karte), 0), w = createWorld({ level: built, mode: 'turnier', seed: 1, crazy: false, regel: d.welt, runLengthS: p.runde.dauerS }), fb = createFrameBuilder(), typen: string[] = [], wege: SimSnapshot[] = [];
    w.teleport(d.start.pos, d.start.dir, 0);
    for (let i = 0; i < s * 120; i++) {
      const q = steuer(i), held = { ollie: q.ollie ?? false } as never;
      const r = w.step(fb.next({ held, stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, dpad: q.dpad ?? 'N', source: 'script' }, w.tick));
      d.schritt(r.events, r.snapshot);
      typen.push(...r.events.map((e) => e.type));
      if (i % 60 === 0) wege.push(r.snapshot);
    }
    return { d, bild: w.snapshot, typen, wege };
  };
  it('Der Lauf endet nach seiner Zeit, ohne Buchstaben und ohne Runde der Karte', async () => {
    const { bild, typen } = await lauf(plan('arroyo', 'keine', null, 0, 'quali'), 64);
    expect(typen.filter((e) => e === 'runEnd')).toHaveLength(1);
    expect(typen).not.toContain('letter');
    expect(bild.runde).toBeUndefined();
    expect(bild.run.ended).toBe(true);
  });
  for (const karte of Object.keys(WASSER) as MapId[]) it(`${karte}: Wer ins Wasser fährt, landet wieder im Trockenen`, async () => {
    const { d, typen, wege } = await lauf(plan(karte, 'wasser', { id: 'val', punkte: 20000 }, 2), 92, (i) => ({ dpad: i % 700 < 60 ? 'L' : 'N' }));
    // Nach jedem Sturz ins Wasser geht es weiter, niemand platscht im Kreis.
    expect(typen.filter((e) => e === 'platsch').length).toBeLessThan(30);
    for (const s of wege) { const w = d.regel.wasser(s.tick / 120); if (w !== null && s.skater.state !== 'Bail') expect(s.skater.pos.y).toBeGreaterThan(w - 0.6); }
    expect(typen).toContain('runEnd');
  });
  it('Außerhalb des Lichts bringt ein Trick nichts und kostet nichts', () => {
    const s = new Score();
    s.zaehlt = false;
    s.add('kickflip');
    expect(s.bank().final).toBe(0);
    s.zaehlt = true;
    s.add('kickflip');
    const voll = s.bank().final;
    expect(voll).toBeGreaterThan(0);
    s.add('heelflip');
    const allein = s.bank().final;
    const b = new Score();
    b.zaehlt = false;
    b.add('kickflip');
    b.zaehlt = true;
    b.add('heelflip');
    expect(b.bank().final).toBe(allein);
  });
});

it('lässt Vals Licht nur beim Sturz stehen und wertet die Vorschau nicht',()=>{
  const li=linien('galleria');
  expect(li.linien.map(l=>l.name)).toEqual(['Schaufenster','Brunnen','Ohr und Glas']);
  {
    const p={...plan('galleria','licht',{id:'val',punkte:3250},0),runde:PRIME.runden[2]!};
    const d=new DuellLauf(p,li,1),g=d.gegner!,r=d.regel;
    expect(d.start.pos).toEqual({x:64,y:0,z:74});
    expect(r.licht(0)?.r).toBe(12.5);
    expect(r.licht(15)?.r).toBe(12.5);
    expect(r.licht(16)?.r).toBe(11.25);
    expect(r.licht(17)?.r).toBe(10);
    expect(Math.hypot(r.licht(15)!.x-r.licht(15.01)!.x,r.licht(15)!.z-r.licht(15.01)!.z)).toBeLessThan(1);
    expect(r.zaehlt(0,d.start.pos)).toBe(true);
    expect(r.zaehlt(0,r.licht(2)!)).toBe(false);
    let fehler=0;
    for(let i=0;i<p.runde.dauerS*120;i++){
      const l=r.licht(i/120)!;
      if(!r.zaehlt(i/120,g.pos))fehler++;
      if(i%60===0&&g.bild().skater.state!=='Bail'&&g.bild().skater.state!=='GetUp'&&Math.hypot(l.x-g.pos.x,l.z-g.pos.z)>0.01)fehler++;
      g.schritt();
    }
    expect(fehler).toBe(0);
  }
});

it('lässt das Wasser durchgehend steigen und beschleunigt den Umbau erst zur Halbzeit',()=>{
 const bad=new DuellLauf({...plan('northside','wasser',{id:'kaiser',punkte:690},0),runde:POOL.runden[2]!},linien('northside'),0);
 for(const t of [0,5.5,11,16.5,22])expect(bad.regel.wasser(t)).toBeCloseTo(-3.2+2.6*t/22);
 const halle=new DuellLauf({...plan('stahlwerk','keine',{id:'breaker',punkte:1110},0),runde:SCHICHT.runden[2]!},linien('stahlwerk'),2);
 expect(halle.welt.werk).toBe('finale');
 const halb=halle.plan.runde.dauerS/2;
 expect(kran('finale',halb-.01)).toMatchObject({feld:49,warnung:true});
 expect(kran('finale',halb)).toMatchObject({feld:null,ziel:71});
 expect(kran('finale',halb+3).tempo).toBeGreaterThan(kran('finale',0).tempo);
 expect(kran('finale',halb+7)).toMatchObject({feld:null,ziel:49});
 expect(kran('eins',halb).feld).toBe(49);
});
