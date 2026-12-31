/** Aus unruhigen Paketen eine ruhige Fahrt: gemessen an einer bekannten Bahn. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { FLUT_JE_S, Gruppen } from '../../src/mehr/funk';
import { Art, leereLage, schreib, schreibLage, type Lage } from '../../src/mehr/protokoll';
import { Puffer } from '../../src/mehr/puffer';
import { baueSdp, liesSdp, pruefeDraht } from '../../src/mehr/sdp';
import { Uhr } from '../../src/mehr/uhr';

const R = 20, W = 0.6;
/** Kreisfahrt mit 12 m/s. */
const bahn = (ms: number): Partial<Lage> => { const a = (ms / 1000) * W; return { x: R * Math.cos(a), y: 0, z: R * Math.sin(a), vx: -R * W * Math.sin(a), vz: R * W * Math.cos(a) }; };

/** Spielt sek Sekunden ab. Liefert je Bild den Ort und den Zeitverzug gegen die wahre Bahn. */
function spiele(o: { ms: number; schwank: number; verlust: number; sek?: number; hz?: number; bildHz?: number }): { fehler: number; ruck: number; verzug: number; p: Puffer } {
  const rng = createRng(5), p = new Puffer(), post: { um: number; b: Uint8Array }[] = [], hz = o.hz ?? 30, l = leereLage(), dt = 1000 / (o.bildHz ?? 60), VERSATZ = 50_000;
  let naechste = 0, nr = 0, fehler = 0, ruck = 0, alt: [number, number] | null = null, verzug = 0, n = 0;
  for (let t = 0; t < (o.sek ?? 12) * 1000; t += dt) {
    if (t >= naechste) {
      naechste += 1000 / hz;
      Object.assign(l, bahn(t), { nr: nr++, zeit: t + VERSATZ });
      if (rng.next() >= o.verlust) post.push({ um: t + o.ms + rng.next() * o.schwank, b: schreibLage(l).slice() });
    }
    for (const e of post.filter((e) => e.um <= t)) { post.splice(post.indexOf(e), 1); p.nimm(new DataView(e.b.buffer), e.um); }
    if (!p.schritt(t, dt)) continue;
    const { x, z } = p.bild;
    if (t > 3000) {
      fehler = Math.max(fehler, Math.abs(Math.hypot(x, z) - R));
      if (alt) ruck = Math.max(ruck, Math.abs(Math.hypot(x - alt[0], z - alt[1]) - (R * W * dt) / 1000));
      let d = (t / 1000) * W - Math.atan2(z, x); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      verzug += (d / W) * 1000; n++;
    }
    alt = [x, z];
  }
  return { fehler, ruck, verzug: verzug / n, p };
}

describe('Puffer', () => {
  it('gute Leitung: glatt und nur wenig hinterher', () => {
    const e = spiele({ ms: 20, schwank: 4, verlust: 0 });
    expect(e.fehler).toBeLessThan(0.02);
    expect(e.ruck).toBeLessThan(0.02);
    expect(e.verzug).toBeLessThan(85);
  });
  it('schwankende Leitung mit Verlust bleibt ruhig', () => {
    const e = spiele({ ms: 60, schwank: 40, verlust: 0.05 });
    expect(e.fehler).toBeLessThan(0.1);
    expect(e.ruck).toBeLessThan(0.08); // 8 cm bei 20 cm Weg je Bild, im schlechtesten Bild
    expect(e.verzug).toBeLessThan(230);
  });
  it('Ausweichweg mit zehn Lagen je Sekunde in Schüben bleibt fahrbar', () => {
    const e = spiele({ ms: 80, schwank: 333, verlust: 0, hz: 10 });
    expect(e.fehler).toBeLessThan(1.5);
  });
  it('eine Lücke fährt kurz weiter, bleibt dann stehen und findet ohne Sprung zurück', () => {
    const p = new Puffer(), l = leereLage();
    let nr = 0, alt = NaN, sprung = 0, weitest = 0;
    for (let t = 0; t < 4000; t += 1000 / 60) {
      if (nr * 33.3 <= t && !(t > 1500 && t < 1900)) { Object.assign(l, { nr, zeit: t + 7, x: t / 100, vx: 10 }); p.nimm(new DataView(schreibLage(l).slice().buffer), t + 20); }
      if (nr * 33.3 <= t) nr++;
      if (!p.schritt(t, 1000 / 60)) continue;
      if (t > 1000) { sprung = Math.max(sprung, Math.abs(p.bild.x - alt)); weitest = Math.max(weitest, p.bild.x - t / 100); }
      alt = p.bild.x;
    }
    expect(weitest).toBeLessThan(0.2);
    expect(sprung).toBeLessThan(1.2); // höchstens ein zügiges Nachholen, kein Satz über die volle Lücke von 4 m
  });
  it('versetzt sich jemand, wird nicht quer durch die Karte geblendet', () => {
    const p = new Puffer(), l = leereLage(), orte = new Set<number>();
    for (let i = 0; i < 40; i++) { Object.assign(l, { nr: i, zeit: i * 33, x: i < 20 ? 0 : 80 }); p.nimm(new DataView(schreibLage(l).slice().buffer), i * 33 + 10); p.schritt(i * 33 + 10, 16); p.schritt(i * 33 + 26, 16); orte.add(Math.round(p.bild.x)); }
    expect([...orte]).toEqual([0, 80]);
  });
});

describe('Uhr', () => {
  it('findet den Versatz trotz Schwankung und nimmt nur eigene Pings an', () => {
    const u = new Uhr(), rng = createRng(1);
    for (let i = 0; i < 16; i++) { const t0 = i * 1000, hin = 30 + rng.next() * 40, her = 30 + rng.next() * 40; u.ping(t0); expect(u.pong(t0, t0 + hin + 5000, t0 + hin + her)).toBe(true); expect(u.pong(t0, 0, t0 + 1)).toBe(false); }
    expect(Math.abs(u.meine(105_000) - 100_000)).toBeLessThan(12);
    expect(u.pong(123.4, 1e9, 200_000)).toBe(false);
  });
});

describe('Ausweichweg', () => {
  const inhalt = (g: Gruppen, s: string): number[] => { const n: number[] = []; g.oeffne(s, (v) => n.push(v.getUint8(0))); return n; };
  it('verpackt, liest einmal und erkennt Wiederholtes', () => {
    const a = new Gruppen(1), b = new Gruppen(2), l = schreibLage({ ...leereLage(), nr: 1, zeit: 1 }).slice(), k = schreib({ art: Art.Karte, karte: 1 }).slice();
    const s = a.packe([k, l, l, l, l, k]);
    expect(s.every((x) => x.length <= 344)).toBe(true);
    expect(s.flatMap((x) => inhalt(b, x))).toEqual([11, 1, 1, 1, 1, 11]);
    expect(s.flatMap((x) => inhalt(b, x))).toEqual([]);
    expect(inhalt(b, new Gruppen(9).packe([k])[0]!)).toEqual([11]); // neue Sitzung zählt von vorn
  });
  it('überlebt Unsinn', () => {
    const b = new Gruppen(2);
    for (const s of [null, 5, '', '%%%', 'AAAA', 'A'.repeat(400), btoa('\x01\0\0\0\x09\0\0\0\xff\x01'), btoa('\x01\0\0\0\x0a\0\0\0\0\0\0')]) expect(b.oeffne(s, () => { throw new Error('darf nicht'); })).toBe(false);
    expect(FLUT_JE_S).toBeLessThan(500);
  });
});

describe('Verbindungsdaten', () => {
  const gut = { art: 'ruf', nr: 3, ufrag: 'abcd', pwd: 'x'.repeat(24), finger: Array(32).fill('AB').join(':'), wege: ['udp 2113937151 192.168.1.4 50000 host', 'udp 1677729535 203.0.113.9 50001 srflx', 'udp 2113937151 0a1b2c3d-0000-4000-8000-000000000000.local 5000 host'] };
  it('baut nur aus geprüften Feldern', () => {
    const d = pruefeDraht(gut)!, s = baueSdp(d).sdp!;
    expect(s.split('\r\n').filter((z) => z.startsWith('m='))).toHaveLength(1);
    expect(liesSdp(s, 'ruf', 3)).toMatchObject({ ufrag: 'abcd', finger: gut.finger });
    expect(liesSdp(s, 'ruf', 3)!.wege).toHaveLength(3);
  });
  it('lässt keine zusätzliche Zeile und keinen falschen Typ durch', () => {
    for (const p of [{ ufrag: 'ab\r\na=x' }, { ufrag: 'abcd\n' }, { pwd: 'kurz' }, { finger: 'AB' }, { finger: `${gut.finger}\r\n` }, { art: 'offer' }, { nr: -1 }, { nr: 1.5 }, { nr: '3' }, { wege: 'x' }, { wege: Array(17).fill(gut.wege[0]) },
      { wege: ['udp 1 1.2.3.4 99999 host'] }, { wege: ['udp 1 1.2.3.4 0 host'] }, { wege: ['tcp 1 1.2.3.4 5 host'] }, { wege: ['udp 1 evil.example.com 5 host'] }, { wege: ['udp 1 1.2.3.4 5 host\r\na=x'] }, { wege: [{}] }]) expect(pruefeDraht({ ...gut, ...p })).toBeNull();
    for (const x of [null, 5, 'x', [], undefined]) expect(pruefeDraht(x)).toBeNull();
  });
});
