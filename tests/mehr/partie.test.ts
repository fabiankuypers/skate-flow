/** Zwei Partien an einer nachgebauten Leitung: ganze Runde, Verlust und Verzögerung, Neuladen, Abbruch und ein feindliches Gegenüber. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../src/core/rng';
import { schaden } from '../../src/mehr/feuer';
import { Partie, type Meldung } from '../../src/mehr/partie';
import { Art, FASSUNG, leereLage, schreib, schreibLage } from '../../src/mehr/protokoll';
import { M } from '../../src/mehr/werte';
import { TestFahrt, TestLeitung } from './hilfe';

interface Seite { p: Partie; f: TestFahrt; l: TestLeitung; m: Meldung[] }
/** Uhren laufen verschieden: Seite b liest die Zeit um diesen Wert versetzt, wie zwei Rechner. */
const VERSATZ = 987_654;
let uhr = 1000, wer = 0;
beforeEach(() => { uhr = 1000; wer = 0; vi.spyOn(performance, 'now').mockImplementation(() => uhr + (wer === 1 ? VERSATZ : 0)); });
afterEach(() => vi.restoreAllMocks());
const als = <T>(n: number, tu: () => T): T => { const alt = wer; wer = n; try { return tu(); } finally { wer = alt; } };

function seite(n: 0 | 1, l: TestLeitung, sitzung: number): Seite {
  const p = new Partie(n, l, sitzung), f = new TestFahrt();
  const s: Seite = { p, f, l, m: [] };
  als(n, () => { p.setze(f); p.leitung('direkt'); });
  return s;
}
function paar(ms = 40, schwank = 0, verlust = 0): [Seite, Seite] {
  const rng = createRng(3), l0 = new TestLeitung(ms, schwank, verlust, () => rng.next()), l1 = new TestLeitung(ms, schwank, verlust, () => rng.next());
  const a = seite(0, l0, 11), b = seite(1, l1, 22);
  verbinde(a, b);
  return [a, b];
}
/** Zeit läuft bei Sender und Empfänger verschieden; TestLeitung rechnet mit der Uhr des Senders. */
function verbinde(a: Seite, b: Seite): void { a.l.an = (v) => als(1, () => b.p.paket(v)); b.l.an = (v) => als(0, () => a.p.paket(v)); }
function lauf(s: readonly Seite[], sek: number, je?: (t: number) => void): void {
  for (let t = 0; t < sek * 1000; t += 1000 / 60) {
    uhr += 1000 / 60;
    je?.(t / 1000);
    s.forEach((x, i) => als(i, () => { x.l.trage(); x.p.bild(performance.now(), 1 / 60, 0); x.f.schritt(); x.p.nachTick([], x.f.s, performance.now()); x.m.push(...x.p.meldungen.splice(0)); }));
  }
}
const ergebnis = (s: Seite): Extract<Meldung, { art: 'ergebnis' }> | undefined => s.m.find((m) => m.art === 'ergebnis') as never;
const beide = (a: Seite, b: Seite): void => { als(0, () => a.p.bereit(true)); als(1, () => b.p.bereit(true)); };

describe('Partie zu zweit', () => {
  for (const [name, ms, schwank, verlust] of [['gute Leitung', 20, 0, 0], ['lange Leitung mit Verlust', 120, 60, 0.1]] as const) it(`${name}: gleicher Start, gleicher Sieger`, () => {
    const [a, b] = paar(ms, schwank, verlust);
    lauf([a, b], 2);
    expect([a.p.da, b.p.da]).toEqual([true, true]);
    beide(a, b);
    lauf([a, b], 1);
    expect([a.p.steht, b.p.steht]).toEqual([true, true]);
    // Beide Uhren meinen denselben Augenblick, auf wenige Millisekunden (bei Verlust etwas mehr).
    expect(Math.abs(a.p.runde.um - (b.p.runde.um - VERSATZ))).toBeLessThan(verlust ? 40 : 10);
    lauf([a, b], 60);
    a.f.setzePunkte(4000); b.f.setzePunkte(9000);
    lauf([a, b], 65);
    expect(ergebnis(a)).toMatchObject({ wie: 'niederlage', ich: 4000, er: 9000 });
    expect(ergebnis(b)).toMatchObject({ wie: 'sieg', ich: 9000, er: 4000 });
    // Noch eine Runde, wieder bei null.
    a.m.length = b.m.length = 0;
    beide(a, b);
    lauf([a, b], 126);
    expect(a.p.runde.nr).toBe(2);
    expect([ergebnis(a)?.wie, ergebnis(b)?.wie]).toEqual(['gleich', 'gleich']);
  });

  it('eine laufende Kombo darf nach 0:00 zu Ende gefahren werden, höchstens zehn Sekunden', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b);
    lauf([a, b], M.VORLAUF_S + M.RUNDE_S - 1);
    a.f.setzePunkte(1000); a.f.kombo(700);
    lauf([a, b], 8);
    expect(a.p.runde.phase).toBe('schluss');
    expect(b.p.runde.meinEnde).toBe(0);
    lauf([a, b], 5);
    expect(ergebnis(b)).toMatchObject({ er: 1700, wie: 'niederlage' });
  });

  it('Feuerball trifft, kostet Punkte, schützt danach und wird beiden gemeldet', () => {
    const [a, b] = paar();
    als(0, () => a.f.figur({ pos: { x: 50, y: 0, z: 60 }, vel: { x: 0, y: 0, z: -8 } }));
    als(1, () => b.f.figur({ pos: { x: 50, y: 0, z: 45 } }));
    b.f.setzePunkte(10_000);
    lauf([a, b], 2);
    a.f.kombo(20_000);
    a.f.figur({ state: 'Air', flipId: 'impossible', flipPhase: 0.1 });
    lauf([a, b], 1.5);
    const t = b.m.filter((m) => m.art === 'treffer');
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ ich: true, verlust: 1500, sturz: true });
    expect([b.f.umgeworfen, b.f.s.run.score]).toEqual([1, 8500]);
    expect(a.m.filter((m) => m.art === 'treffer')).toMatchObject([{ ich: false, verlust: 1500 }]);
    // Geschützt: Der nächste Ball geht durch.
    a.f.figur({ state: 'Grounded', flipId: null }); lauf([a, b], 0.1);
    a.f.figur({ state: 'Air', flipId: 'impossible', flipPhase: 0.1 }); lauf([a, b], 1.5);
    expect(b.m.filter((m) => m.art === 'treffer')).toHaveLength(1);
  });

  it('Pause wehrt keinen Ball ab, der schon anfliegt, schützt aber nach zwei Sekunden', () => {
    for (const [vorher, treffer] of [[0, 1], [M.PAUSE_SCHUTZ_S + 0.2, 0]] as const) {
      const [a, b] = paar();
      als(0, () => a.f.figur({ pos: { x: 50, y: 0, z: 60 }, vel: { x: 0, y: 0, z: -8 } }));
      als(1, () => b.f.figur({ pos: { x: 50, y: 0, z: 45 } }));
      b.f.setzePunkte(10_000);
      lauf([a, b], 2);
      if (vorher) { als(1, () => { b.p.pause = true; }); lauf([a, b], vorher); }
      a.f.kombo(20_000); a.f.figur({ state: 'Air', flipId: 'impossible', flipPhase: 0.1 });
      lauf([a, b], 0.2);
      als(1, () => { b.p.pause = true; });
      lauf([a, b], 1.5);
      expect(b.m.filter((m) => m.art === 'treffer')).toHaveLength(treffer);
    }
  });

  it('ein Treffer kostet nie mehr als den Anteil an den eigenen Punkten, auch bei wenig Punkten', () => {
    for (const punkte of [0, 7, 300, 1000, 5000, 200_000]) for (const kombo of [0, 500, 30_000, 5e6]) {
      const v = schaden(kombo, punkte);
      expect(Number.isInteger(v) && v >= 0 && v <= punkte * M.SCHADEN_ANTEIL && v <= M.SCHADEN_MAX).toBe(true);
    }
    expect([schaden(100, 10_000), schaden(20_000, 100_000), schaden(5e6, 1e6)]).toEqual([M.SCHADEN_MIN, 1600, M.SCHADEN_MAX]);
  });

  it('eins, zwei, drei Bälle nach vorn und nach hinten', () => {
    const [a, b] = paar();
    lauf([a, b], 2);
    for (const [ids, vor] of [[['impossible', 'double_impossible', 'triple_impossible'], true], [['pop_shove_it', 'shove_it_360', 'shove_it_540'], false]] as const) for (const n of [1, 2, 3]) {
      a.f.figur({ state: 'Grounded', flipId: null }); lauf([a, b], 2.2); a.m.length = b.m.length = 0;
      for (let i = 0; i < n; i++) { a.f.figur({ state: 'Air', flipId: ids[i]!, flipPhase: 0.1 + i * 0.1 }); lauf([a, b], 0.1); }
      lauf([a, b], 0.1);
      const eigene = a.p.baelle.filter((k) => k.nr >= 0), fremde = b.p.baelle.filter((k) => k.nr >= 0);
      expect([eigene.length, fremde.length]).toEqual([n, n]);
      for (const k of [...eigene, ...fremde]) expect(k.rz < 0).toBe(vor); // Blick geht nach -z
      expect(a.m.filter((m) => m.art === 'schuss')).toHaveLength(n);
    }
  });

  it('Neuladen mitten in der Runde: zurück mit Punkten und Restzeit, gleicher Sieger', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b);
    lauf([a, b], 40);
    b.f.setzePunkte(5000); a.f.setzePunkte(3000);
    lauf([a, b], 1);
    b.l.weg = null; a.l.weg = null; als(0, () => a.p.leitung(null));
    lauf([a], 4);
    a.l.weg = 'direkt';
    const c = seite(1, new TestLeitung(40), 33);
    c.p.zurueck = true;
    verbinde(a, c);
    als(0, () => a.p.leitung('direkt'));
    lauf([a, c], 2);
    expect(c.p.runde.phase).toBe('laeuft');
    expect(c.f.s.run.score).toBe(5000);
    expect(Math.abs(a.p.runde.um - (c.p.runde.um - VERSATZ))).toBeLessThan(10);
    lauf([a, c], 85);
    expect([ergebnis(a)?.wie, ergebnis(c)?.wie]).toEqual(['niederlage', 'sieg']);
  });

  it('Der Freund bleibt weg: kampflos nur, wenn auch der Server ihn vermisst', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b);
    lauf([a, b], 100);
    a.l.weg = null; b.l.weg = null; als(0, () => a.p.leitung(null)); als(1, () => b.p.leitung(null));
    a.l.still = 40; // Server: von b lange nichts gehört, a selbst spricht noch mit ihm
    const herz = (): void => { a.l.gehoert = uhr; };
    lauf([a, b], 60, herz);
    expect(ergebnis(a)?.wie).toBe('kampflos');
    // b hat selbst keine Verbindung zum Server und erklärt sich nicht zum Sieger.
    expect(ergebnis(b)).toBeUndefined();
    lauf([a, b], 60, herz);
    expect(ergebnis(b)?.wie).toBe('offen');
    // Wieder da: b erfährt das Ergebnis.
    b.m.length = 0; a.l.weg = b.l.weg = 'direkt';
    als(0, () => a.p.leitung('direkt')); als(1, () => b.p.leitung('direkt'));
    lauf([a, b], 2);
    expect(ergebnis(b)?.wie).toBe('niederlage');
  });

  it('Wer genau beim Ende kurz weg war, bekommt den Endstand des anderen nachgereicht', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b);
    lauf([a, b], 100);
    a.f.setzePunkte(2000); b.f.setzePunkte(3000);
    lauf([a, b], M.VORLAUF_S + M.RUNDE_S - 101);
    // b sendet noch, hört aber nichts mehr: a hat das Ergebnis, b nicht.
    const an = a.l.an; a.l.an = () => undefined;
    lauf([a, b], 8);
    expect(ergebnis(a)?.wie).toBe('niederlage');
    expect(ergebnis(b)).toBeUndefined();
    a.l.an = an; als(1, () => { b.p.leitung(null); b.p.leitung('direkt'); });
    lauf([a, b], 2);
    expect(ergebnis(b)).toMatchObject({ wie: 'sieg', ich: 3000, er: 2000 });
  });
  it('Neu geladen nach dem Ende: Wer zurückkommt, erfährt seine Niederlage. Ein neuer Freund im selben Raum erfährt nichts davon', () => {
    for (const zurueck of [true, false]) {
      const [a, b] = paar();
      lauf([a, b], 2); beide(a, b); lauf([a, b], 20);
      als(1, () => b.p.geh()); lauf([a], 0.5); lauf([a, b], 0.2);
      expect(ergebnis(a)?.wie).toBe('kampflos');
      const c = seite(1, new TestLeitung(40), 33);
      c.p.zurueck = zurueck;
      verbinde(a, c); als(0, () => a.p.leitung('direkt'));
      lauf([a, c], 2);
      expect(ergebnis(c)?.wie).toBe(zurueck ? 'niederlage' : undefined);
      // Danach geht es ganz normal weiter.
      beide(a, c); lauf([a, c], 5);
      expect([a.p.runde.phase, c.p.runde.phase]).toEqual(['laeuft', 'laeuft']);
      vi.restoreAllMocks(); uhr = 1000; vi.spyOn(performance, 'now').mockImplementation(() => uhr + (wer === 1 ? VERSATZ : 0));
    }
  });
  it('aus nächster Nähe trifft der Ball auch über eine langsame Leitung', () => {
    for (const abstand of [1.5, 2.5, 4]) {
      const [a, b] = paar(140);
      als(0, () => a.f.figur({ pos: { x: 50, y: 0, z: 50 }, vel: { x: 0, y: 0, z: -12 } }));
      als(1, () => b.f.figur({ pos: { x: 50, y: 0, z: 50 - abstand }, vel: { x: 0, y: 0, z: 0 } }));
      lauf([a, b], 3);
      a.f.figur({ state: 'Air', flipId: 'impossible', flipPhase: 0.1 });
      lauf([a, b], 1);
      expect(b.m.filter((m) => m.art === 'treffer'), `${abstand} m`).toHaveLength(1);
      vi.restoreAllMocks(); uhr = 1000; vi.spyOn(performance, 'now').mockImplementation(() => uhr + (wer === 1 ? VERSATZ : 0));
    }
  });
  it('ein Treffer im letzten Augenblick zählt, auch wenn der Fahrkern danach keinen Schritt mehr macht', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b); lauf([a, b], M.VORLAUF_S + M.RUNDE_S - 0.5);
    b.f.setzePunkte(4000);
    als(1, () => {
      const p = b.p as unknown as { getroffen(f: TestFahrt, s: unknown, k: object, nr: number, jetzt: number): void };
      p.getroffen(b.f, b.f.s, { kombo: 1000, kraft: 0.2, x: 0, y: 0, z: 0 }, 1, performance.now());
    });
    uhr += 1000; als(1, () => b.p.takt(performance.now()));
    expect(b.p.runde.meinEnde).toBe(4000 - M.SCHADEN_MIN);
  });
  it('Gehen beendet die Runde sofort', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b); lauf([a, b], 20);
    als(1, () => b.p.geh());
    lauf([a], 0.5); lauf([a, b], 0.2);
    expect(ergebnis(a)?.wie).toBe('kampflos');
  });
});

describe('feindliches Gegenüber', () => {
  const opfer = (): { a: Seite; roh: (b: Uint8Array) => void } => {
    const [a, b] = paar();
    lauf([a, b], 2);
    b.l.weg = null;
    return { a, roh: (x) => als(0, () => { const k = x.slice(); a.p.paket(new DataView(k.buffer, 0, k.byteLength)); }) };
  };
  it('Schussflut, Wiederholung und Schüsse aus dem Nichts bewirken höchstens einen Treffer je Schutzzeit', () => {
    const { a, roh } = opfer();
    a.f.setzePunkte(10_000);
    const p = a.f.s.skater.pos, schuss = (nr: number, x = p.x + 3): Uint8Array => schreib({ art: Art.Schuss, runde: a.p.runde.nr, nr, x, y: 0.8, z: p.z, rx: -1, rz: 0, tempo: 60, kombo: 50_000_000, zeit: uhr + VERSATZ });
    for (let i = 0; i < 500; i++) roh(schuss(10 + (i % 300)));
    expect(a.p.baelle.filter((b) => b.nr >= 0).length).toBeLessThanOrEqual(7);
    lauf([a], 1);
    expect(a.m.filter((m) => m.art === 'treffer')).toHaveLength(1);
    expect(a.f.s.run.score).toBe(8500);
    roh(schuss(9000, p.x + 900));
    expect(a.p.baelle.every((b) => b.nr !== 9000)).toBe(true);
  });
  it('Neue Sitzungen füllen den Vorrat an Schüssen nicht auf', () => {
    const { a, roh } = opfer();
    const p = a.f.s.skater.pos; let nr = 0;
    a.m.length = 0;
    for (let i = 0; i < 40; i++) {
      roh(schreib({ art: Art.Hallo, fassung: FASSUNG, karte: 0, platz: 1, runde: 0, laeuft: false, sitzung: 1000 + i }));
      roh(schreibLage({ ...leereLage(), nr: 1, zeit: uhr + VERSATZ + i, runde: 0, x: p.x + 3, y: p.y, z: p.z }));
      lauf([a], 1 / 60);
      for (let k = 0; k < 6; k++) roh(schreib({ art: Art.Schuss, runde: 0, nr: ++nr, x: p.x + 3, y: 0.8, z: p.z, rx: -1, rz: 0, tempo: 60, kombo: 100, zeit: uhr + VERSATZ }));
    }
    lauf([a], 1 / 60);
    expect(a.m.filter((m) => m.art === 'schuss').length).toBeLessThanOrEqual(10);
  });
  it('Wer nicht bereit ist, wird in keine Runde geholt und nicht versetzt', () => {
    const [a, b] = paar();
    lauf([a, b], 2);
    a.l.weg = null; b.f.setzePunkte(777);
    const roh = (x: Uint8Array): void => als(1, () => { const k = x.slice(); b.p.paket(new DataView(k.buffer)); });
    for (let i = 0; i < 5; i++) { roh(schreib({ art: Art.Start, runde: 1, um: uhr + 2000, krone: false })); roh(schreib({ art: Art.Stand, runde: 1, um: uhr - 5000, deine: 0, meine: 5, krone: false })); lauf([a, b], 0.2); }
    expect([b.p.runde.phase, b.f.runden, b.f.s.run.score]).toEqual(['frei', 0, 777]);
    als(1, () => b.p.bereit(true));
    roh(schreib({ art: Art.Start, runde: 1, um: uhr + 2000, krone: false })); lauf([a, b], 0.2);
    expect(b.p.runde.phase).toBe('anzaehlen');
  });
  it('erfundene Treffer, Runden, Stände und Siege ändern nichts', () => {
    const { a, roh } = opfer();
    a.f.setzePunkte(777);
    roh(schreib({ art: Art.Treffer, runde: 0, nr: 5, verlust: 9999, sturz: true, x: 0, y: 0, z: 0 }));
    roh(schreib({ art: Art.Start, runde: 1, um: uhr + VERSATZ + 3000, krone: false })); // Platz 1 darf nicht starten
    roh(schreib({ art: Art.Karte, karte: 3 })); // und keine Karte wählen
    roh(schreib({ art: Art.Ende, runde: 1, punkte: 10, kampflos: true, krone: false }));
    roh(schreib({ art: Art.Ende, runde: 0, punkte: 10, kampflos: false, krone: false }));
    roh(schreib({ art: Art.Stand, runde: 9, um: 0, deine: 5, meine: 5, krone: false }));
    lauf([a], 1);
    expect(a.m.filter((m) => m.art !== 'weg')).toEqual([{ art: 'da' }]);
    expect([a.p.runde.phase, a.f.s.run.score, a.f.umgeworfen]).toEqual(['frei', 777, 0]);
  });
  it('zu frühe, doppelte und unglaubhafte Endstände zählen nicht', () => {
    const [a, b] = paar();
    lauf([a, b], 2); beide(a, b); lauf([a, b], 30);
    b.l.weg = null;
    const roh = (x: Uint8Array): void => als(0, () => { const k = x.slice(); a.p.paket(new DataView(k.buffer)); });
    roh(schreib({ art: Art.Ende, runde: 1, punkte: 5, kampflos: false, krone: false }));
    expect(a.p.runde.seinEnde).toBeNull();
    roh(schreib({ art: Art.Ende, runde: 1, punkte: 5, kampflos: true, krone: false })); // kampflos, obwohl ich nie weg war
    expect(a.p.runde.phase).toBe('laeuft');
    lauf([a], 95);
    roh(schreib({ art: Art.Ende, runde: 1, punkte: 49_000_000, kampflos: false, krone: false }));
    expect(ergebnis(a) ?? a.p.runde.ergebnis).toBe('offen');
  });
  it('vertauschte, wiederholte und zeitreisende Lagen verschieben die Figur nicht', () => {
    const { a, roh } = opfer();
    const vorher = a.p.puffer.verworfen, l = { ...leereLage(), ...a.p.puffer.neueste }, nr = l.nr, zeit = l.zeit;
    roh(schreibLage({ ...l }));
    roh(schreibLage({ ...l, nr: nr - 5000 }));
    roh(schreibLage({ ...l, nr: nr + 1, zeit: zeit - 9000 }));
    roh(schreibLage({ ...l, nr: 0x7ffffff0, zeit: zeit + 20 }));
    expect(a.p.puffer.verworfen - vorher).toBe(4);
    expect(a.p.puffer.neueste.nr).toBe(nr);
  });
});
