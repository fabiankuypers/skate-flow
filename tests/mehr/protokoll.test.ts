/** Feindliche und kaputte Pakete: Nichts davon darf durchkommen, werfen oder einen Wert außerhalb der Grenzen liefern. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { ausStand, FremderStand } from '../../src/mehr/lage';
import { Art, LAGE_BYTES, leereLage, lies, liesLage, ORT_MAX, POSE_LISTE, PUNKTE_MAX, schreib, schreibLage, TRICKS_ZAHL, Z_LISTE, type Lage } from '../../src/mehr/protokoll';
import { mockSnapshotAt } from '../../src/core/mock';
import { BASE_TRICK_IDS_PRUEFUNG } from './hilfe';

const sicht = (b: Uint8Array): DataView => { const k = b.slice(); return new DataView(k.buffer, k.byteOffset, k.byteLength); };
const lage = (p: Partial<Lage> = {}): Lage => ({ ...leereLage(), nr: 5, zeit: 1000, x: 10, y: 2, z: -3, ...p });

describe('Lagepaket', () => {
  it('kommt so an, wie es losging', () => {
    const a = lage({ vx: 3.21, vy: -1.5, vz: 9, qx: 0.1, qy: -0.7, qz: 0.2, qw: 0.678, blick: 2.5, haltung: 7, phase: 0.25, kombo: 12345, punkte: 67890, mal: 7, merk: 255, luftdreh: -540, runde: 3 }), b = leereLage();
    expect(liesLage(sicht(schreibLage(a)), b)).toBe(true);
    const l = Math.hypot(0.1, 0.7, 0.2, 0.678);
    for (const [k, w] of [['x', 10], ['z', -3], ['vx', 3.21], ['blick', 2.5], ['phase', 0.25], ['kombo', 12345], ['punkte', 67890], ['mal', 7], ['luftdreh', -540], ['runde', 3], ['nr', 5]] as const) expect(b[k]).toBeCloseTo(w, 2);
    // q und -q sind dieselbe Drehung.
    expect(Math.abs(a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw) / l).toBeCloseTo(1, 4);
  });
  it('trägt jede Haltung aus einer echten Fahrt', () => {
    const l = leereLage(), z = leereLage(), f = new FremderStand('arroyo');
    for (let t = 0; t < 960; t += 7) {
      const s = mockSnapshotAt(t);
      ausStand(s, l); l.nr = t; l.zeit = t * 8.3 + 1;
      expect(liesLage(sicht(schreibLage(l)), z)).toBe(true);
      const k = f.zeige(z).skater;
      expect([k.state, k.pose, k.poseVariant, k.flipId, k.fakie]).toEqual([s.skater.state, s.skater.pose, s.skater.poseVariant, s.skater.flipId, s.skater.fakie]);
      expect(k.pos.x).toBeCloseTo(s.skater.pos.x, 3);
      expect(k.forward.x).toBeCloseTo(s.skater.forward.x, 2);
      expect(k.up.y).toBeCloseTo(s.skater.up.y, 2);
    }
  });
  it('verwirft falsche Länge, unendliche und unmögliche Werte', () => {
    const l = leereLage(), gut = schreibLage(lage()).slice(), kaputt = (tu: (v: DataView) => void): boolean => { const v = sicht(gut); tu(v); return liesLage(v, l); };
    expect(liesLage(sicht(gut), l)).toBe(true);
    expect(liesLage(sicht(gut.slice(0, LAGE_BYTES - 1)), l)).toBe(false);
    expect(liesLage(new DataView(new ArrayBuffer(LAGE_BYTES + 1)), l)).toBe(false);
    expect(liesLage(new DataView(new ArrayBuffer(200_000)), l)).toBe(false);
    for (const w of [NaN, Infinity, -Infinity, ORT_MAX * 2]) for (const o of [14, 18, 22]) expect(kaputt((v) => v.setFloat32(o, w, true))).toBe(false);
    for (const w of [NaN, Infinity, -1, 1e300]) expect(kaputt((v) => v.setFloat64(6, w, true))).toBe(false);
    expect(kaputt((v) => v.setUint8(42, Z_LISTE.length))).toBe(false);
    expect(kaputt((v) => v.setUint8(43, POSE_LISTE.length))).toBe(false);
    for (const o of [44, 45, 46, 63]) expect(kaputt((v) => v.setUint8(o, TRICKS_ZAHL + 1))).toBe(false);
    expect(kaputt((v) => v.setUint8(54, 5))).toBe(false);
    expect(kaputt((v) => v.setUint32(66, PUNKTE_MAX + 1, true))).toBe(false);
    expect(kaputt((v) => v.setUint32(70, 0xffffffff, true))).toBe(false);
    expect(kaputt((v) => v.setInt16(26, 32767, true))).toBe(false);
    expect(kaputt((v) => v.setUint32(2, 0xffffffff, true))).toBe(false);
  });
  it('lässt als Flip nur Flips und als Grab nur Grabs zu', () => {
    const l = leereLage();
    for (const [i, t] of BASE_TRICK_IDS_PRUEFUNG.entries()) {
      expect(liesLage(sicht(schreibLage(lage({ flip: i + 1 }))), l)).toBe(t.category === 'flip');
      expect(liesLage(sicht(schreibLage(lage({ griff: i + 1 }))), l)).toBe(t.category === 'grab');
    }
  });
});

describe('Zufallsbytes', () => {
  it('werfen nie und liefern nie etwas außerhalb der Grenzen', () => {
    const rng = createRng(7), l = leereLage(), f = new FremderStand('ubud');
    let durch = 0;
    for (let i = 0; i < 60_000; i++) {
      const n = i % 3 === 0 ? LAGE_BYTES : Math.floor(rng.next() * 90), b = new Uint8Array(n);
      for (let k = 0; k < n; k++) b[k] = Math.floor(rng.next() * 256);
      if (n > 0 && i % 2 === 0) b[0] = 1 + Math.floor(rng.next() * 17);
      const v = new DataView(b.buffer);
      if (liesLage(v, l)) {
        durch++;
        for (const w of Object.values(l)) expect(Number.isFinite(w)).toBe(true);
        expect(Math.hypot(l.qx, l.qy, l.qz, l.qw)).toBeCloseTo(1, 3);
        f.zeige(l);
      }
      const m = lies(v);
      if (m) for (const w of Object.values(m)) expect(typeof w === 'boolean' || (typeof w === 'number' && Number.isFinite(w))).toBe(true);
    }
    expect(durch).toBeLessThan(2000);
  });
});

describe('andere Nachrichten', () => {
  const alle = [
    { art: Art.Ping, t0: 5 }, { art: Art.Pong, t0: 5, t1: 6 }, { art: Art.Hallo, fassung: 0xfedcba98, karte: 2, platz: 1, runde: 7, laeuft: true, sitzung: 0xffffffff }, { art: Art.Bereit, runde: 1, an: true, krone: false }, { art: Art.Start, runde: 1, um: 123456.5, krone: false },
    { art: Art.Schuss, runde: 1, nr: 65535, x: 1, y: 2, z: 3, rx: 0, rz: 1, tempo: 20, kombo: 1000, zeit: 99 }, { art: Art.Treffer, runde: 1, nr: 3, verlust: 250, sturz: false, x: 1, y: 2, z: 3 },
    { art: Art.Stand, runde: 1, um: 5, deine: 1, meine: 2, krone: false }, { art: Art.Ende, runde: 1, punkte: 9, kampflos: false, krone: false }, { art: Art.Karte, karte: 0 }, { art: Art.Tschuess },
    { art: Art.Krone, runde: 3, nr: 65535, wer: 4, x: 1, y: 2, z: 3, um: 77, z0: 1200, z1: 0 }, { art: Art.Griff, runde: 3, nr: 2, verloren: true, x: 1, y: 2, z: 3, zeit: 99 }, { art: Art.Wahl, krone: true },
  ] as const;
  it('kommen unverändert an, eine andere Länge nicht', () => {
    for (const n of alle) {
      const b = schreib(n).slice();
      expect(lies(sicht(b))).toEqual(n);
      if (b.length > 1) expect(lies(sicht(b.slice(0, b.length - 1)))).toBeNull();
      expect(lies(sicht(new Uint8Array([...b, 0])))).toBeNull();
    }
  });
  it('unmögliche Werte fallen durch', () => {
    const schuss = alle[5];
    for (const p of [{ rx: 5, rz: 5 }, { rx: 0, rz: 0 }, { rx: NaN }, { tempo: 5000 }, { tempo: 0 }, { tempo: NaN }, { x: Infinity }, { y: 1e9 }, { zeit: NaN }, { kombo: 4e9 }]) expect(lies(sicht(schreib({ ...schuss, ...p })))).toBeNull();
    expect(lies(sicht(schreib({ art: Art.Ende, runde: 1, punkte: 4e9, kampflos: false, krone: false })))).toBeNull();
    expect(lies(sicht(schreib({ art: Art.Karte, karte: 200 })))).toBeNull();
    expect(lies(sicht(schreib({ art: Art.Start, runde: 1, um: NaN, krone: false })))).toBeNull();
    const krone = { art: Art.Krone, runde: 1, nr: 1, wer: 0, x: 1, y: 2, z: 3, um: 5, z0: 0, z1: 0 } as const, griff = { art: Art.Griff, runde: 1, nr: 1, verloren: false, x: 1, y: 2, z: 3, zeit: 5 } as const;
    for (const p of [{ wer: 5 }, { x: NaN }, { y: 1e9 }, { um: Infinity }, { z0: 4e9 }, { z1: 1e9 }]) expect(lies(sicht(schreib({ ...krone, ...p })))).toBeNull();
    for (const p of [{ x: NaN }, { z: -Infinity }, { zeit: -1 }]) expect(lies(sicht(schreib({ ...griff, ...p })))).toBeNull();
    expect(lies(sicht(new Uint8Array([Art.Wahl, 2])))).toBeNull();
    expect(lies(new DataView(new Uint8Array([99, 1, 2]).buffer))).toBeNull();
    expect(lies(new DataView(new ArrayBuffer(0)))).toBeNull();
  });
});
