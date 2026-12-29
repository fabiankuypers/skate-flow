import { describe, expect, it } from 'vitest';
import { restSnapshot } from '../src/core/mock';
import type { SkaterStateName } from '../src/core/types';
import { TUNING } from '../src/core/tuning';
import { buildLevel } from '../src/levels/builder';
import { createCollisionWorld } from '../src/sim/collision';
import { Haeppchen } from '../src/story/haeppchen';
import { loadLevelDef } from '../src/levels/registry';
import { AuftragLauf } from '../src/story/auftrag';
import { AUFTRAEGE, type Ort } from '../src/story/kapitel';
import { strecke } from '../src/story/strecke';
import { hinweis, signal, tastenIn } from '../src/story/hinweis';
import { abgeschlossen, FOLGE, ziel } from '../src/story/folge';
import { migrateSave } from '../src/save/storage';
import { DEFAULT_SAVE } from '../src/save/types';

const basis = restSnapshot('arroyo');
function bild([x, y, z]: Ort, state: SkaterStateName = 'Grounded') {
  return { ...basis, skater: { ...basis.skater, state, pos: { x, y, z } } };
}
const sturz = { type: 'bail', tick: 1, pos: { x: 1, y: 0, z: 0 }, speed: 8, reason: 'balance' } as const;

describe('Aufträge und ihre Sammelobjekte', () => {
  it('legt die Zutaten genau auf die Schienen der jeweiligen Karte', async () => {
    for (const station of FOLGE) {
      if (station.art !== 'auftrag') continue;
      const a = AUFTRAEGE[station.nr]!,
        b = a.ist;
      const level = await loadLevelDef(station.karte);
      const alle = strecke(a).teile;
      const schienen = new Set(alle.map((t) => t.schiene).filter(Boolean));
      if (b.art === 'schiene') schienen.add(b.schienen[0]);
      for (const id of schienen) {
        const [u, v] = level.rails.find((r) => r.id === id)!.points;
        const teile = alle.filter((t) => t.schiene === id || a.id === 'K1_M08');
        expect(teile.length).toBeGreaterThanOrEqual(2);
        for (const {
          ort: [x, y, z],
        } of teile) {
          const d = Math.hypot(u!.x - v!.x, u!.z - v!.z);
          expect(y).toBeCloseTo(u!.y);
          expect(Math.hypot(u!.x - x, u!.z - z) + Math.hypot(v!.x - x, v!.z - z)).toBeCloseTo(d);
        }
      }
    }
  });
  it('wertet bloßes Vorbeifahren bei keinem Trick als Treffer', () => {
    for (const [nr, a] of AUFTRAEGE.entries()) {
      if (!['sprung', 'gap', 'wand', 'manual', 'schiene', 'lichtflip', 'band', 'pogo'].includes(a.ist.art)) continue;
      const lauf = new AuftragLauf(nr);
      for (const t of lauf.stand.weg.teile) {
        lauf.schritt([], bild(t.ort));
        if (!t.aktion) expect(lauf.stand.halt, a.id).toBe(0);
        expect(lauf.stand.fertig, a.id).toBe(false);
      }
    }
  });
  it('wertet die Zutat erst im wandernden Licht und nach einem echten Absprung aus', () => {
    const lauf = new AuftragLauf(17);
    const start = lauf.stand.ziel;
    lauf.schritt([], bild(start));
    expect(lauf.stand.halt).toBe(0);
    for (let i = 0; i < 100 && !lauf.stand.halt; i++) lauf.schritt([], bild(start));
    expect(lauf.stand.halt).toBe(1);
    const sprung = lauf.stand.ziel;
    for (let i = 0; i < 100; i++) lauf.schritt([], bild(sprung));
    expect(lauf.stand.halt).toBe(1);
    lauf.schritt([], bild(sprung, 'Air'));
    expect(lauf.stand.halt).toBe(2);
  });
  it('hält die beiden Rampen und ihre Schienen in einer einzigen Fahrt', () => {
    const teile = new AuftragLauf(24).stand.weg.teile;
    const wechsel = teile.findIndex((t) => t.wechsel);
    expect(teile.filter((t) => t.aktion === 'rampe').map((t) => t.ort[2])).toEqual([71, 49]);
    expect(teile.slice(0, wechsel).some((t) => t.schiene === 'H-S')).toBe(true);
    expect(teile.slice(wechsel).some((t) => t.schiene === 'H-N')).toBe(true);
    expect(teile.slice(0, wechsel).some((t) => t.sicher)).toBe(true);
  });
  it('nimmt das Brot beim Sprung in der Luft, beim Flip erst mit passendem Trick', () => {
    for (const nr of [1, 5, 6]) {
      const lauf = new AuftragLauf(nr),
        ort = lauf.stand.ziel,
        s = bild(ort, 'Air');
      lauf.schritt([{ type: 'pop', tick: 1, heightM: 1.6, charge: 1, from: 'Crouch', pos: s.skater.pos }], s);
      expect(lauf.stand.halt).toBe(nr === 1 ? 1 : 0);
      expect(lauf.stand.fertig).toBe(false);
      lauf.schritt([sturz], s);
      expect(lauf.stand.halt).toBe(0);
    }
  });
  it('zählt die Stufe erst, wenn der Fahrer oben steht', () => {
    const lauf = new AuftragLauf(2), s = bild(lauf.stand.ziel, 'Air');
    lauf.schritt([{ type: 'pop', tick: 1, heightM: 1.6, charge: 1, from: 'Crouch', pos: s.skater.pos }], s);
    lauf.schritt([], s);
    expect(lauf.stand.halt).toBe(0);
    lauf.schritt([{ type: 'gap', tick: 2, gapId: 'A-G10', name: '', score: 0, pos: s.skater.pos } as never], bild(lauf.stand.ziel));
    expect(lauf.stand.fertig).toBe(true);
  });
  it('sagt nach einem Sturz und nach einem zu frühen Absprung, woran es lag', () => {
    const lauf = new AuftragLauf(9), s = bild(lauf.stand.ziel);
    const gruende = (['landing', 'midTrick', 'balance'] as const).map((reason) => {
      lauf.schritt([{ ...sturz, reason }], s);
      return lauf.grund;
    });
    expect(new Set(gruende).size).toBe(3);
    expect(gruende).not.toContain('Gestürzt!');
    const band = new AuftragLauf(AUFTRAEGE.findIndex((a) => a.id === 'K4_M01'));
    const auf = (z: SkaterStateName): string => {
      band.neustart();
      band.schritt([], bild(band.stand.ziel, 'Manual'));
      expect(band.stand.halt).toBe(1);
      band.schritt([], bild(band.stand.ziel, z));
      return band.grund;
    };
    expect(auf('Air')).not.toBe(auf('Grounded'));
  });
  it('lässt Schleudern ruhen, die nicht zur Strecke gehören', () => {
    const ruht = AUFTRAEGE.flatMap((a, nr) => (new AuftragLauf(nr).ohneSchleudern ? [a.id] : []));
    expect(ruht).toContain('K2_M01');
    expect(ruht).not.toContain('K3_M04');
  });
  it('erweitert nach drei Stürzen Radius und Zeit und bietet nach sechs den Ausstieg an', () => {
    const lauf = new AuftragLauf(9),
      start = lauf.stand.uhr!;
    const knapp = bild([23, 0, 41.8]);
    for (let i = 0; i < 6; i++) {
      expect(lauf.stand.skip).toBe(false);
      lauf.schritt([], knapp);
      expect(lauf.stand.halt).toBe(i < 3 ? 0 : 1);
      expect(lauf.schritt([sturz], knapp)).toEqual([{ art: 'daneben' }]);
      expect(lauf.stand.uhr).toBe(i < 2 ? start : start * TUNING.STORY_FANG);
      expect(lauf.stand.bonus).toBe(0);
    }
    expect(lauf.stand.skip).toBe(true);
    expect(lauf.stand.krone).toBe(false);
  });
  it('gibt eine Sekunde nur einmal und lässt eine ausgelassene Zutat aus', () => {
    const lauf = new AuftragLauf(9),
      s = bild(lauf.stand.ziel);
    lauf.schritt([], s);
    lauf.schritt([], bild(lauf.stand.ziel, 'Air'));
    lauf.schritt([], bild(lauf.stand.ziel));
    const brot = bild(lauf.stand.ziel);
    lauf.schritt([], brot);
    lauf.schritt([], brot);
    expect(lauf.stand.bonus).toBe(1);
    lauf.schritt([], bild([75, 0, 44]));
    expect(lauf.stand.halt).toBe(5);
    expect(lauf.stand.bonus).toBe(1);
  });
  it('setzt nach einem Sturz sofort an der letzten sicheren Ausfahrt ein', () => {
    const lauf = new AuftragLauf(10);
    const teile = lauf.stand.weg.teile;
    const i = teile.findIndex((t) => t.sicher);
    expect(i).toBeGreaterThan(0);
    for (const t of teile.slice(0, i + 2)) lauf.schritt([], bild(t.ort));
    expect(lauf.stand.halt).toBe(i + 2);
    lauf.schritt([sturz], bild(teile[i + 1]!.ort));
    expect(lauf.stand.halt).toBe(i + 1);
    expect(lauf.start.pos.x).toBe(teile[i]!.ort[0]);
    expect(lauf.stand.fehler).toBe(1);
    lauf.neustart();
    expect(lauf.stand.halt).toBe(0);
  });
  it('liest alte Stände und behält jede Krone über Wiederholungen und Neuladen', () => {
    const alt = migrateSave({ ...DEFAULT_SAVE, story: { auftrag: 1, szenen: 0, status: 0 } });
    expect(ziel(alt.story)).toBe(3);
    const start = abgeschlossen(DEFAULT_SAVE.story, 1);
    const gewonnen = abgeschlossen(start, 2, true);
    const neu = migrateSave({ ...DEFAULT_SAVE, story: { ...gewonnen, kronen: ['K1_M01', 'K1_M01', 'K8_M77'] } });
    expect(neu.story).toEqual(gewonnen);
    expect(gewonnen.kronen).toEqual(['K1_M01']);
    expect(abgeschlossen({ ...gewonnen, weg: start.weg }, 2, false).kronen).toEqual(['K1_M01']);
  });
});

it('verlangt auf jeder Strecke vom Start bis ins Ziel nur eine Sache und lässt den Satz dazu stehen', () => {
  for (const [nr, a] of AUFTRAEGE.entries()) {
    const { teile } = strecke(a);
    if (!teile[0]?.aktion) continue;
    const stand = new AuftragLauf(nr).stand;
    expect(new Set([...teile.keys()].map((halt) => hinweis({ ...stand, halt }).tipp)), a.id).toEqual(new Set([a.tipp]));
    // Der Absprung aus dem Manual und der eine Manual nach dem Grind im Freibad gehören zur selben Übung.
    const tricks = new Set(teile.flatMap((t, i) => (['grind', 'flip', 'manual', 'sprung'].includes(t.aktion!) && !(t.aktion === 'sprung' && teile[i - 1]?.aktion === 'manual') ? [t.aktion] : [])));
    expect(tricks.size, a.id).toBeLessThanOrEqual(a.id === 'K2_M02' ? 2 : 1);
  }
});
it('lässt ab der Hälfte einer Schiene abspringen und nennt sonst den Grund', () => {
  const nr = AUFTRAEGE.findIndex((a) => a.id === 'K4_M04'), teile = strecke(AUFTRAEGE[nr]!).teile, erste = teile.findIndex((t) => t.schiene);
  const fahr = (bis: number) => {
    const lauf = new AuftragLauf(nr);
    for (const t of teile.slice(0, erste)) lauf.schritt([], bild(t.ort));
    lauf.schritt([{ type: 'grindStart', tick: 1, railId: 'H-M', railKind: 'rail', grindType: 'fifty_fifty', pos: bild(teile[erste]!.ort).skater.pos, speed: 9 }], bild(teile[erste - 1]!.ort));
    for (const t of teile.slice(erste, erste + bis)) lauf.schritt([], bild(t.ort, 'Grind'));
    return { lauf, aus: lauf.schritt([], bild(teile[erste + bis - 1]!.ort, 'Air')) };
  };
  const frueh = fahr(1);
  expect(frueh.aus).toEqual([{ art: 'daneben' }]);
  expect(frueh.lauf.grund).toContain('Schiene verpasst');
  const spaet = fahr(2);
  expect(spaet.aus).toEqual([]);
  expect(spaet.lauf.stand.halt).toBe(erste + 3);
});

it('hält die schwebenden Ziele über dem Boden und vor der Wand', async () => {
  for (const karte of ['arroyo', 'northside', 'galleria', 'stahlwerk'] as const) {
    const welt = createCollisionWorld(buildLevel(await loadLevelDef(karte)).collider);
    const bild = new Haeppchen();
    for (const station of FOLGE) {
      if (station.art !== 'auftrag' || station.karte !== karte || AUFTRAEGE[station.nr].ist.art==='platz') continue;
      const lauf = new AuftragLauf(station.nr),
        st = lauf.stand;
      for (const [halt, t] of st.weg.teile.entries()) {
        const [x, y, z] = t.ort;
        bild.update({ ...st, halt }, { x, y, z }, 0.25);
        expect(bild.ziel.x).toBe(x);
        expect(bild.ziel.z).toBe(z);
        const tiefe = welt.raycast(bild.ziel, { x: 0, y: -1, z: 0 }, 40);
        expect.soft(tiefe?.point.y, station.id + ' ' + halt).toBeLessThanOrEqual(y + 0.08);
        expect.soft(welt.closestPoint(bild.ziel, 0.36), station.id + ' ' + halt).toBeNull();
      }
    }
    bild.dispose();
  }
}, 20000);
it('hält Möwe, Bürste und Vorhang nicht für die Tasten M, B und V', () => {
  expect(signal('Spring gegen die Möwe.')?.tasten).toEqual(['ollie']);
  expect(signal('Halte die Leertaste unter der Bürste.')?.tasten).toEqual(['ollie']);
  expect(tastenIn('Halte B und fahr über das Weiß. Spring über die Gondeln.')).toEqual(['grab', 'ollie']);
  expect(tastenIn('Fahr durch den Vorhang zur Möwe.')).toEqual([]);
});
