import { describe, expect, it } from 'vitest';
import { naechster } from '../src/app/turnierFluss';
import { restSnapshot } from '../src/core/mock';
import type { SkaterStateName } from '../src/core/types';
import { AuftragLauf } from '../src/story/auftrag';
import { createSaveStore, migrateSave, sanitizeStory } from '../src/save/storage';
import { DEFAULT_SAVE, DEFAULT_STORY, SAVE_KEY, type Serie } from '../src/save/types';
import { abgeschlossen, FOLGE, ziel } from '../src/story/folge';
import { stand, werteLauf } from '../src/story/serie';
import { POOL, PRIME, SCHICHT } from '../src/story/turniere';
import { oneNight } from '../src/turnier/baum';
import { ZEILEN_LISTE } from '../src/story/drehbuch';
import { AUFTRAEGE } from '../src/story/kapitel';
import lippen from '../src/film/lippen.json';

describe('Kuriernacht', () => {
  it('speichert jeden Schritt genau einmal, auch beim Überspringen und Neuladen', () => {
    let save = DEFAULT_SAVE;
    for (let nr = 1; nr <= 14; nr++) {
      expect(ziel(save.story)).toBe(nr);
      const next = abgeschlossen(save.story, nr);
      expect(abgeschlossen(next, nr)).toBe(next);
      save = migrateSave(JSON.parse(JSON.stringify({ ...save, story: next })));
      expect(save.story).toEqual(next);
    }
    expect(save.story).toMatchObject({ szenen: 4, auftrag: 10, weg: { station: 15 } });
    expect(ziel(abgeschlossen(save.story, 15))).toBe(16);
    expect(FOLGE.slice(0,14).map((s) => s.id)).toEqual(['K1_S01', 'K1_M01', 'K1_S02', 'K1_M02', 'K1_M03', 'K1_M04', 'K1_M05', 'K1_S03', 'K1_M06', 'K1_M07', 'K1_M08', 'K1_M09', 'K1_M10', 'K1_S04']);
  });
  it('übernimmt alte Meilensteine, ohne den Grind über beide Marken zu verschenken', () => {
    expect([0, 1, 2, 3, 5, 9, 10].map((auftrag) => ziel({ ...DEFAULT_STORY, auftrag }))).toEqual([1, 3, 6, 7, 7, 8, 14]);
    expect(ziel({ ...DEFAULT_STORY, szenen: 1 })).toBe(14);
    const alt = { ...DEFAULT_STORY, auftrag: 5 };
    const bis = [7, 8, 9].reduce((s, n) => sanitizeStory(abgeschlossen(s, n)), alt);
    expect(ziel(bis)).toBe(12);
    expect(ziel({ ...DEFAULT_STORY, status: 4 })).toBe(1);
  });
  it('lädt bei vollem Speicher in derselben Sitzung weiterhin das zuletzt erreichte Ziel', () => {
    const store = createSaveStore({
      getItem: () => JSON.stringify(DEFAULT_SAVE),
      setItem(k) { if (k === SAVE_KEY) throw new Error('QuotaExceededError'); },
      removeItem() {},
    });
    expect(store.save({ ...DEFAULT_SAVE, story: abgeschlossen(DEFAULT_STORY, 1) })).toBe(false);
    expect(ziel(store.load().story)).toBe(2);
  });
  it('verlangt beide Marken im selben Grind und die sichere Landung', () => {
    const lauf = new AuftragLauf(8), s = restSnapshot('arroyo');
    const bild = (x: number, state: SkaterStateName) => ({ ...s, skater: { ...s.skater, state, pos: { x, y: 0.5, z: 46 } } });
    const einstieg = (x: number) => lauf.schritt([{ type: 'grindStart', tick: 1, railId: 'A-FL1', railKind: 'rail', grindType: 'fifty_fifty', pos: { x, y: 0.5, z: 46 }, speed: 8 }], bild(x, 'Grind'));
    const anfahrt=()=>{
      for(const t of lauf.stand.weg.teile){
        if(t.schiene) break;
        const [x,y,z]=t.ort;
        lauf.schritt([],{...s,skater:{...s.skater,pos:{x,y,z},state:t.aktion==='sprung'?'Air':'Grounded'}});
      }
      expect(lauf.stand.ziel[0]).toBe(34);
    };
    anfahrt();
    einstieg(35);
    expect(lauf.schritt([], bild(43, 'Grind'))).toEqual([{ art: 'daneben' }]);
    anfahrt();
    einstieg(33);
    for (const x of [34,35.6,37.2,38.8,40.4,42]) lauf.schritt([],bild(x,'Grind'));
    expect(lauf.schritt([{ type: 'bail', tick: 3, pos: { x: 43, y: 0, z: 46 }, speed: 8, reason: 'balance' }], bild(43, 'Bail'))).toEqual([{ art: 'daneben' }]);
    anfahrt();
    einstieg(34);
    for (const x of [34,35.6,37.2,38.8,40.4,42]) lauf.schritt([],bild(x,'Grind'));
    expect(lauf.schritt([], bild(48, 'LandWindow'))).toEqual([{ art: 'geschafft', nr: 8 }]);
  });
  it('verknüpft alle fünf Rufe und alle Sprachaufnahmen mit der Lippenbewegung', () => {
    const zeilen = ZEILEN_LISTE.filter((z) => z.id.startsWith('K1_'));
    expect(zeilen).toHaveLength(36);
    expect(zeilen.filter((z) => z.id.startsWith('K1_M')).map((z) => z.id)).toEqual(AUFTRAEGE.slice(0,10).flatMap((a) => [a.funk, a.ende].filter(Boolean)));
    for (const z of zeilen) expect(lippen).toHaveProperty(z.id);
  });
});

describe('Wiederholung einer Storyrunde', () => {
  const def = oneNight({ karte: 'arroyo', seed: 1, regel: 'keine', zahl: 16, stufe: 'leicht' });
  const start: Serie = { karte: 'arroyo', seed: 1, punkte: [] };
  it('wiederholt beide Vorläufe mit demselben Feld und speichert den ersten Versuch', () => {
    const eins = werteLauf(def, start, 0, 0);
    expect(eins.weiter).toBe(false);
    expect(naechster(stand(def, eins.serie))?.durchgang).toBe(1);
    expect(werteLauf(def, eins.serie, 0, 0)).toEqual({ serie: start, weiter: false });
  });
  it('behält nach Niederlagen Gegner, Versuch und jeden Finalrundensieg', () => {
    let serie = start;
    for (let nr = 0; nr < 6; nr++) {
      const plan = naechster(stand(def, serie))!;
      if (nr > 1) expect(werteLauf(def, serie, 1, 2)).toEqual({ serie, weiter: false });
      if (nr === 5) expect(plan.siege).toEqual([1, 0]);
      const erg = werteLauf(def, serie, 999999, 0);
      expect(erg.weiter).toBe(![0, 4].includes(nr));
      serie = sanitizeStory({ weg: { version: 2, station: 13, alt: 0, serie: erg.serie } }).weg!.serie!;
    }
    expect(stand(def, serie).t.sieger).toBe('sub');
  });
});

describe('Freibad', () => {
  it('setzt am Ende der Kuriernacht an und speichert den Streifen schon vor dem Siegerfilm genau einmal', () => {
    let s = sanitizeStory({ weg: { version: 2, station: 15, alt: 0 }, auftrag: 10, szenen: 4 });
    for (let nr = 15; nr <= 26; nr++) {
      expect(ziel(s)).toBe(nr);
      s = sanitizeStory(abgeschlossen(s, nr));
      expect(abgeschlossen(s, nr)).toBe(s);
      expect(s.siege ?? []).toEqual(nr < 25 ? [] : ['northside']);
    }
    expect(s).toMatchObject({ status: 1, auftrag: 16, szenen: 7, weg: { station: 27 } });
    expect(abgeschlossen({ ...s, weg: { version: 3, station: 25, alt: 0 } }, 25).siege).toEqual(['northside']);
  });

  it('hält Kaiser in jedem Baum bis zum Finale im Gegenast und die Vorrunden trocken', () => {
    for (let seed = 0; seed < 32; seed++) {
      let serie: Serie = { karte: 'northside', seed, punkte: [] };
      for (const id of [null, 'tiles2', 'kaiser']) {
        const s = stand(POOL, serie), plan = naechster(s)!;
        expect(new Set(s.t.def.feld).size).toBe(8);
        expect(plan.gegner?.id ?? null).toBe(id);
        expect(plan.runde.regel).toBe(id === 'kaiser' ? 'wasser' : 'keine');
        if (id) expect(werteLauf(POOL, serie, 0, 1).serie).toBe(serie);
        serie = werteLauf(POOL, serie, 20000, 0).serie;
      }
      expect(stand(POOL, serie).t.sieger).toBe('sub');
    }
    const druck = POOL.runden[2]!.druck;
    expect(druck[0]![0]).toBe(0);
    expect(druck).toEqual([[0,1]]);
  });

  it('verknüpft die 24 Filmzeilen und vier Rufe mit ihren Lippenbewegungen', () => {
    const zeilen = ZEILEN_LISTE.filter((z) => z.id.startsWith('K2_'));
    expect(zeilen).toHaveLength(28);
    const rufe = [...AUFTRAEGE.slice(10,16).map(a => a.ende), ...POOL.runden.flatMap(r => [r.ansage, r.erfolg])].filter(Boolean);
    expect(zeilen.filter(z => !z.id.startsWith('K2_S')).map(z => z.id)).toEqual(rufe);
    for (const z of zeilen) expect(lippen).toHaveProperty(z.id);
  });
});

describe('Galleria',()=>{
  it('übernimmt Station 26, behält den Sieg beim Laden und bietet die Rückkehr erst nach dem Frühstück an',()=>{
    let s=sanitizeStory({...DEFAULT_STORY,auftrag:14,szenen:7,weg:{version:2,station:26,alt:0},status:1,siege:['northside']});
    for(let i=27;i<=41;i++){
      expect(ziel(s)).toBe(i);
      expect(s.weg?.galleriaFertig).toBeFalsy();
      s=sanitizeStory(abgeschlossen(s,i));
      expect(s.siege).toEqual(i<37?['northside']:['northside','galleria']);
    }
    expect(s).toMatchObject({auftrag:23,szenen:12,status:2,weg:{station:42,galleriaFertig:true}});
  });
  it('setzt Val in den Gegenast und wiederholt bei einer Niederlage exakt denselben Versuch',()=>{
    for(let seed=1;seed<=30;seed++){
      let serie:Serie={karte:'galleria',seed,punkte:[]};
      for(let i=0;i<3;i++){
        const lauf=naechster(stand(PRIME,serie))!;
        expect(lauf.runde.regel).toBe(i<2?'keine':'licht');
        expect(lauf.gegner?.id==='val').toBe(i>=2);
        if(i>=1){
          const alt=werteLauf(PRIME,serie,0,500).serie;
          expect(naechster(stand(PRIME,alt))).toEqual(lauf);
        }
        serie=werteLauf(PRIME,serie,10000,500).serie;
      }
      expect(stand(PRIME,serie).t.sieger).toBe('sub');
    }
  });
  it('kennt jede Szene und alle fünf Rufe einschließlich der Abholung',()=>{
    const z=ZEILEN_LISTE.filter(z=>z.id.startsWith('K3_'));
    expect(z).toHaveLength(46);
    const rufe=[...AUFTRAEGE.slice(16,23).flatMap(a=>[a.funk,a.abholung]),...PRIME.runden.flatMap(r=>[r.ansage,r.erfolg])].filter(Boolean).sort();
    expect(z.filter(q=>!q.id.startsWith('K3_S')).map(q=>q.id).sort()).toEqual(rufe);
    for(const q of z)expect(lippen).toHaveProperty(q.id);
  });
});

describe('Die letzte Schicht',()=>{
  it('bewahrt die Krone und alle drei Siege über den Abspann und eine Wiederholung hinweg',()=>{
    let s=sanitizeStory({...DEFAULT_STORY,auftrag:19,szenen:12,weg:{version:2,station:40,alt:0,galleriaFertig:true},status:2,siege:['northside','galleria']});
    for(let i=42;i<=55;i++){
      expect(ziel(s)).toBe(i);
      s=sanitizeStory(abgeschlossen(s,i));
      expect(s.siege).toHaveLength(i<52?2:3);
    }
    expect(s).toMatchObject({auftrag:30,szenen:16,status:3,weg:{station:56}});
    expect(FOLGE[ziel(s)-1]?.id).toBe('K5_S01');
    const neu=abgeschlossen({...s,weg:{version:3,station:42,alt:0}},42);
    expect(neu).toMatchObject({auftrag:30,status:3,siege:['northside','galleria','stahlwerk'],weg:{station:43}});
  });
  it('hält Breaker im Finale und wiederholt nur den verlorenen Lauf',()=>{
    for(let seed=1;seed<=30;seed++){
      let serie:Serie={karte:'stahlwerk',seed,punkte:[]};
      for(let i=0;i<3;i++){
        const lauf=naechster(stand(SCHICHT,serie))!;
        expect(lauf.gegner?.id==='breaker').toBe(i>=2);
        if(i>=1)expect(werteLauf(SCHICHT,serie,0,500).serie).toBe(serie);
        serie=werteLauf(SCHICHT,serie,10000,500).serie;
      }
      expect(stand(SCHICHT,serie).t.sieger).toBe('sub');
    }
    const z=ZEILEN_LISTE.filter(z=>z.id.startsWith('K4_'));
    expect(z).toHaveLength(41);
    for(const q of z)expect(lippen).toHaveProperty(q.id);
  });
});
