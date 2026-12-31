// @vitest-environment happy-dom
/** Die Leitung mit nachgebautem Server und nachgebautem WebRTC: Ausweichweg, Wechsel auf die direkte Leitung, Flut und Müll. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLUT_JE_S, Funk, Gruppen, type Weg } from '../../src/mehr/funk';
import { Art, schreib } from '../../src/mehr/protokoll';
import { baueSdp } from '../../src/mehr/sdp';

const DRAHT = { ufrag: 'abcd', pwd: 'p'.repeat(24), finger: Array(32).fill('AB').join(':'), wege: ['udp 1 10.0.0.1 5000 host'] };
const LOKAL = (art: 'ruf' | 'antwort'): string => baueSdp({ art, nr: 1, ...DRAHT }).sdp!;

class Kanal {
  readyState = 'connecting'; bufferedAmount = 0; binaryType = ''; gesendet: Uint8Array[] = [];
  onopen: (() => void) | null = null; onclose: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null;
  send(b: Uint8Array): void { this.gesendet.push(b.slice()); }
  auf(): void { this.readyState = 'open'; this.onopen?.(); }
}
let pcs: Pc[] = [];
class Pc extends EventTarget {
  iceGatheringState = 'complete'; signalingState = 'stable'; connectionState = 'new'; localDescription: { sdp: string } | null = null; zu = false;
  kanaele: Kanal[] = []; ondatachannel: unknown = null; onconnectionstatechange: (() => void) | null = null; fern: { sdp: string } | null = null;
  constructor() { super(); pcs.push(this); }
  createDataChannel(): Kanal { const k = new Kanal(); this.kanaele.push(k); return k; }
  createOffer(): Promise<{ sdp: string }> { return Promise.resolve({ sdp: LOKAL('ruf') }); }
  createAnswer(): Promise<{ sdp: string }> { return Promise.resolve({ sdp: LOKAL('antwort') }); }
  setLocalDescription(d: { sdp: string }): Promise<void> { this.localDescription = d; this.signalingState = 'have-local-offer'; return Promise.resolve(); }
  setRemoteDescription(d: { sdp: string }): Promise<void> { this.fern = d; this.signalingState = 'stable'; return Promise.resolve(); }
  close(): void { this.zu = true; }
}

interface Frage { tun: string; draht?: { nr: number }; p?: string[] }
let antwort: (f: Frage) => object, fragen: Frage[], pakete: DataView[], wege: Weg[], zu: number;
const neu = (platz: 0 | 1): Funk => new Funk({ code: 'a'.repeat(16), zeichen: '0'.repeat(32), platz, karte: 'arroyo' },
  { paket: (v) => pakete.push(v), leitung: (w) => wege.push(w), karte: () => undefined, zu: () => { zu++; } });
/** Lässt Zeit vergehen, wie das Spiel sie sieht. */
const lauf = async (f: Funk, s: number): Promise<void> => { for (let i = 0; i < s * 20; i++) { f.takt(performance.now()); await vi.advanceTimersByTimeAsync(50); } };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
  pcs = []; fragen = []; pakete = []; wege = []; zu = 0;
  vi.stubGlobal('RTCPeerConnection', Pc);
  vi.stubGlobal('fetch', (_: unknown, o: { body: string }) => { const f = JSON.parse(o.body) as Frage; fragen.push(f); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(antwort(f)) }); });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const DA = { da: true, still: 0, karte: 'arroyo', wer: 'freund01' };
describe('Leitung', () => {
  it('lädt der andere langsam, springt der Ausweichweg ein, und die direkte Leitung löst ihn ohne Unterbrechung ab', async () => {
    let nr = -1, spaet = false;
    antwort = (f) => { if (f.tun === 'draht') nr = f.draht!.nr; return f.tun === 'tausch' ? { da: true, still: 0, p: [], bis: 0 } : { ...DA, draht: spaet ? { art: 'antwort', nr, ...DRAHT } : null }; };
    const f = neu(0);
    await lauf(f, 12);
    expect(wege).toEqual(['server']);
    spaet = true;
    await lauf(f, 3);
    const pc = pcs.at(-1)!;
    expect(pc.fern).not.toBeNull();
    for (const k of pc.kanaele) k.auf();
    expect(wege).toEqual(['server', 'direkt']);
    const vorher = fragen.length;
    await lauf(f, 5);
    expect(fragen.slice(vorher).filter((x) => x.tun === 'tausch').length).toBeLessThanOrEqual(1);
  });
  it('geht es nie direkt, bleibt es nach drei Versuchen beim Ausweichweg, ohne ihn zu unterbrechen', async () => {
    antwort = (f) => (f.tun === 'tausch' ? { da: true, still: 0, p: [], bis: 0 } : { ...DA, draht: null });
    const f = neu(0);
    await lauf(f, 130);
    expect(wege).toEqual(['server']);
    expect(pcs.length).toBeLessThanOrEqual(4);
    const vorher = fragen.length;
    await lauf(f, 10);
    expect(fragen.slice(vorher).every((x) => x.tun === 'tausch')).toBe(true);
  });
  it('nach dem Abschied des Freundes ist die Leitung zu, und eine verspätete Auskunft des Servers öffnet sie nicht wieder', async () => {
    let halt = false, gib: (() => void) | null = null;
    antwort = (f) => (f.tun === 'tausch' ? { da: true, still: 0, p: [], bis: 0 } : { ...DA, draht: null });
    const ruf = globalThis.fetch;
    vi.stubGlobal('fetch', async (u: never, o: never) => { if (halt) await new Promise<void>((r) => { gib = r; }); return ruf(u, o); });
    const f = neu(0);
    await lauf(f, 12);
    expect(f.weg).toBe('server');
    halt = true; await lauf(f, 1); expect(gib).not.toBeNull();
    f.allein(); halt = false; gib!();
    await vi.advanceTimersByTimeAsync(100);
    expect([f.weg, f.still]).toEqual([null, 9999]);
    // Der Server weiß es inzwischen auch.
    antwort = () => ({ da: false, still: 0, karte: 'arroyo', wer: '' });
    await lauf(f, 4);
    expect([f.weg, f.still]).toEqual([null, 9999]);
  });
  it('trennt bei einer Flut und nimmt danach nichts mehr an; Text und Übergroßes fallen vorher weg', async () => {
    antwort = () => ({ ...DA, draht: { art: 'ruf', nr: 7, ...DRAHT } });
    const f = neu(1);
    await lauf(f, 2);
    const [lage, sicher] = pcs.at(-1)!.kanaele as [Kanal, Kanal];
    lage.auf(); sicher.auf();
    expect(wege).toEqual(['direkt']);
    const nimm = lage.onmessage!;
    nimm({ data: '<img src=x onerror=alert(1)>' }); nimm({ data: new ArrayBuffer(100_000) }); nimm({ data: new ArrayBuffer(0) }); nimm({ data: { byteLength: 5 } });
    expect(pakete).toHaveLength(0);
    for (let i = 0; i < 5000; i++) nimm({ data: new ArrayBuffer(9) });
    expect(pakete.length).toBeLessThanOrEqual(FLUT_JE_S);
    expect([f.getrennt, zu, pcs.at(-1)!.zu]).toEqual([true, 1, true]);
  });
  it('auch eine Flut aus Text oder zusätzlichen Kanälen trennt', async () => {
    for (const art of ['text', 'kanal'] as const) {
      zu = 0; antwort = () => ({ ...DA, draht: { art: 'ruf', nr: 7, ...DRAHT } });
      const f = neu(1);
      await lauf(f, 2);
      const pc = pcs.at(-1)!;
      for (const k of pc.kanaele) k.auf();
      for (let i = 0; i <= FLUT_JE_S; i++) if (art === 'text') pc.kanaele[0]!.onmessage!({ data: 'x' }); else (pc.ondatachannel as (e: object) => void)({ channel: { close: () => undefined } });
      expect([art, f.getrennt, zu, pc.zu]).toEqual([art, true, 1, true]);
    }
  });
  it('antwortet nicht endlos auf neue Verbindungsversuche', async () => {
    let nr = 1;
    antwort = (f) => (f.tun === 'tausch' ? { da: true, still: 0, p: [], bis: 0 } : { ...DA, draht: { art: 'ruf', nr: nr++, ...DRAHT } });
    await lauf(neu(1), 60);
    expect(pcs.length).toBeGreaterThan(2);
    expect(pcs.length).toBeLessThanOrEqual(10);
  });
  it('nimmt die eigenen Verbindungsdaten vom Server, sobald die Leitung steht, und nur einmal', async () => {
    antwort = () => ({ ...DA, draht: { art: 'ruf', nr: 7, ...DRAHT } });
    const f = neu(1);
    await lauf(f, 2);
    for (const k of pcs.at(-1)!.kanaele) k.auf();
    f.raeumeAuf();
    expect(fragen.filter((x) => (x as { fertig?: boolean }).fertig === true)).toHaveLength(1);
  });
  it('kaputte Antworten des Servers werfen nicht und verbinden nicht', async () => {
    for (const a of [{}, { da: 'ja' }, { ...DA, draht: { art: 'ruf', nr: -1 } }, { ...DA, draht: { art: 'ruf', nr: 1, ...DRAHT, wege: ['udp 1 10.0.0.1 5000 host\r\na=x'] } }, { ...DA, wer: 5, karte: 9, draht: [] }]) {
      antwort = () => a;
      await lauf(neu(1), 2);
    }
    expect(wege).toEqual([]);
    expect(pcs.every((p) => p.fern === null)).toBe(true);
  });
});

describe('Gruppen im Ausweichweg', () => {
  const ping = (t0: number): Uint8Array => schreib({ art: Art.Ping, t0 }).slice();
  it('kommen vollständig, einmal und in Reihenfolge an, auch wenn eine Gruppe wiederholt wird', () => {
    const a = new Gruppen(5), b = new Gruppen(9), an: number[] = [], g = a.packe(Array.from({ length: 60 }, (_, i) => ping(i)));
    for (const s of [...g, ...g]) b.oeffne(s, (v) => an.push(v.getFloat64(1, true)));
    expect(an).toEqual(Array.from({ length: 60 }, (_, i) => i));
  });
  it('Müll wird verworfen', () => {
    const b = new Gruppen(9), tu = vi.fn();
    const kopf = [1, 0, 0, 0, 1, 0, 0, 0];
    for (const s of [null, 5, '', '%%%', 'A'.repeat(400), btoa('kurz'), btoa(String.fromCharCode(...kopf, 0, 1)), btoa(String.fromCharCode(...kopf, 200, 1, 2)), btoa(String.fromCharCode(...kopf, 9, 1))]) expect(b.oeffne(s, tu)).toBe(false);
    expect(tu).not.toHaveBeenCalled();
  });
});
