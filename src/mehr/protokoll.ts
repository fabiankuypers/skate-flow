/**
 * src/mehr/protokoll.ts: Was zwischen den beiden Rechnern hin und her geht, als feste Bytefolgen. Jede Art hat genau eine Länge,
 * jeder Wert wird beim Lesen geprüft. Was nicht passt, gibt es nicht: lies() liefert dann null. Es wird nie Text übertragen,
 * also kann auch keiner in die Seite geraten. Lagepakete landen in einem vorhandenen Objekt, damit beim Fahren nichts neu angelegt wird.
 */
import { DIR8, type PoseId, type RailKind, type SaltoId, type SkaterStateName } from '../core/types';
import { MAP_IDS } from '../data/maps';
import { TRICK_LIST } from '../data/tricks';

export const PROTOKOLL = 2;
export const LAGE_BYTES = 74;
/** Längstes Paket überhaupt. Alles darüber wird ungelesen verworfen. */
export const PAKET_MAX = LAGE_BYTES;

export const Z_LISTE: readonly SkaterStateName[] = ['Grounded', 'Crouch', 'Air', 'Grind', 'Lip', 'Manual', 'Wallride', 'Wallplant', 'Walk', 'WalkAir', 'Climb', 'RevertWindow', 'LandWindow', 'Bail', 'GetUp', 'RunEnd'];
export const POSE_LISTE: readonly PoseId[] = ['roll', 'push', 'brake', 'pump', 'crouch', 'pop', 'air', 'flip', 'grab', 'special', 'grind', 'manual', 'noseManual', 'lip', 'revert', 'transfer', 'bail', 'getup', 'wallride', 'wallplant', 'walk', 'walkJump', 'climb', 'hang', 'kante'];
export const SCHIENEN: readonly RailKind[] = ['rail', 'ledge', 'coping'];
export const SALTOS: readonly SaltoId[] = ['body_frontflip', 'body_backflip', 'body_roll_l', 'body_roll_r'];
/** 0 = keiner, sonst Platz in TRICK_LIST + 1. */
export const TRICKS_ZAHL = TRICK_LIST.length;

/** Beide Seiten müssen dieselben Listen haben. Nach einer Veröffentlichung kann einer noch die alte Fassung offen haben. */
export const FASSUNG = ((): number => {
  let h = 0x811c9dc5 ^ PROTOKOLL;
  for (const s of [...TRICK_LIST.map((t) => t.id), ...MAP_IDS, ...Z_LISTE, ...POSE_LISTE, ...DIR8]) for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
})();

export const Art = { Lage: 1, Ping: 2, Pong: 3, Hallo: 4, Bereit: 5, Start: 6, Schuss: 7, Treffer: 8, Stand: 9, Ende: 10, Karte: 11, Tschuess: 12, Krone: 13, Griff: 14, Wahl: 15 } as const;
export type Art = (typeof Art)[keyof typeof Art];

export const FAKIE = 1, KONTAKT = 2, BODEN = 4, VERDECKT = 8, SCHUTZ = 16, GRIFF = 32, GLUEHT = 64, GEGEN = 128;

/** Alles, was der andere von einer Figur sehen muss. Wird wiederverwendet, nie weitergereicht. */
export interface Lage {
  nr: number; zeit: number; runde: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  qx: number; qy: number; qz: number; qw: number; bx: number; by: number; bz: number; bw: number;
  /** Blickrichtung (Winkel um die Hochachse, forward = (sin, 0, -cos)). */
  blick: number;
  zustand: number; haltung: number; art: number; flip: number; griff: number;
  phase: number; flipPhase: number; griffPhase: number; hocke: number;
  salto: number; saltoPhase: number; luftdreh: number; merk: number;
  nx: number; ny: number; nz: number; grind: number; schiene: number; mal: number;
  kombo: number; punkte: number;
}
export const leereLage = (): Lage => ({
  nr: -1, zeit: 0, runde: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1, bx: 0, by: 0, bz: 0, bw: 1, blick: 0,
  zustand: 0, haltung: 0, art: 0, flip: 0, griff: 0, phase: 0, flipPhase: 0, griffPhase: 0, hocke: 0, salto: 0, saltoPhase: 0, luftdreh: 0, merk: 0,
  nx: 0, ny: 1, nz: 0, grind: 0, schiene: 0, mal: 0, kombo: 0, punkte: 0,
});

export type Nachricht =
  | { readonly art: typeof Art.Lage; readonly lage: Lage }
  | { readonly art: typeof Art.Ping; readonly t0: number }
  | { readonly art: typeof Art.Pong; readonly t0: number; readonly t1: number }
  | { readonly art: typeof Art.Hallo; readonly fassung: number; readonly karte: number; readonly platz: number; readonly runde: number; readonly laeuft: boolean; readonly sitzung: number }
  | { readonly art: typeof Art.Bereit; readonly runde: number; readonly an: boolean; readonly krone: boolean }
  | { readonly art: typeof Art.Start; readonly runde: number; readonly um: number; readonly krone: boolean }
  | { readonly art: typeof Art.Schuss; readonly runde: number; readonly nr: number; readonly x: number; readonly y: number; readonly z: number; readonly rx: number; readonly rz: number; readonly tempo: number; readonly kombo: number; readonly zeit: number }
  | { readonly art: typeof Art.Treffer; readonly runde: number; readonly nr: number; readonly verlust: number; readonly sturz: boolean; readonly x: number; readonly y: number; readonly z: number }
  | { readonly art: typeof Art.Stand; readonly runde: number; readonly um: number; readonly deine: number; readonly meine: number; readonly krone: boolean }
  | { readonly art: typeof Art.Ende; readonly runde: number; readonly punkte: number; readonly kampflos: boolean; readonly krone: boolean }
  | { readonly art: typeof Art.Karte; readonly karte: number }
  | { readonly art: typeof Art.Tschuess }
  /** Stand der Krone. Platz 0 führt ihn. wer: 0 und 1 = Träger, 2 = frei, 3 und 4 = frei, verloren von Platz 0 oder 1. z0, z1 = Zeiten bis um. */
  | { readonly art: typeof Art.Krone; readonly runde: number; readonly nr: number; readonly wer: number; readonly x: number; readonly y: number; readonly z: number; readonly um: number; readonly z0: number; readonly z1: number }
  /** Platz 1 hat zugegriffen (verloren = false) oder sie verloren. nr = der Stand, den er dabei gesehen hat. */
  | { readonly art: typeof Art.Griff; readonly runde: number; readonly nr: number; readonly verloren: boolean; readonly x: number; readonly y: number; readonly z: number; readonly zeit: number }
  /** Platz 1 möchte das andere Spiel. */
  | { readonly art: typeof Art.Wahl; readonly krone: boolean };
type Feste = Exclude<Nachricht, { readonly art: typeof Art.Lage }>;

/** Grenzen, die kein echtes Spiel erreicht. */
export const ORT_MAX = 4000, TEMPO_MAX = 120, PUNKTE_MAX = 50_000_000, ZEIT_MAX = 2 ** 45;
/** Länger als eine Runde trägt niemand die Krone, ms. */
const DAUER_MAX = 3_600_000;
const LAENGE: Readonly<Record<number, number>> = {
  [Art.Lage]: LAGE_BYTES, [Art.Ping]: 9, [Art.Pong]: 17, [Art.Hallo]: 13, [Art.Bereit]: 4, [Art.Start]: 11, [Art.Schuss]: 40, [Art.Treffer]: 21,
  [Art.Stand]: 19, [Art.Ende]: 8, [Art.Karte]: 2, [Art.Tschuess]: 1, [Art.Krone]: 33, [Art.Griff]: 25, [Art.Wahl]: 2,
};

// --- Schreiben ---------------------------------------------------------------------------------
const puffer = new ArrayBuffer(PAKET_MAX), W = new DataView(puffer), BLICKE = new Map<number, Uint8Array<ArrayBuffer>>();
/** Ansicht auf den gemeinsamen Schreibpuffer. Der Kanal kopiert beim Senden, danach darf sie überschrieben werden. */
const fertig = (n: number): Uint8Array<ArrayBuffer> => { let b = BLICKE.get(n); if (!b) BLICKE.set(n, (b = new Uint8Array(puffer, 0, n))); return b; };
const eng = (v: number, a: number, b: number): number => (v > a ? (v < b ? v : b) : a);
const u16 = (o: number, v: number): void => W.setUint16(o, Math.round(eng(v, 0, 1) * 65535), true);
const u32 = (o: number, v: number): void => W.setUint32(o, eng(Math.round(v), 0, 0xffffffff), true);

/** Drehung auf 32 Bit: welches Glied das größte ist, die drei anderen mit je 10 Bit. */
function schreibDrehung(o: number, x: number, y: number, z: number, w: number): void {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), aw = Math.abs(w);
  let g = 3, m = aw;
  if (ax > m) { g = 0; m = ax; }
  if (ay > m) { g = 1; m = ay; }
  if (az > m) g = 2;
  const s = (g === 0 ? x : g === 1 ? y : g === 2 ? z : w) < 0 ? -1 : 1;
  const f = (v: number): number => Math.round((eng(v * s, -Math.SQRT1_2, Math.SQRT1_2) * Math.SQRT1_2 + 0.5) * 1023);
  const a = f(g === 0 ? y : x), b = f(g <= 1 ? z : y), c = f(g <= 2 ? w : z);
  W.setUint32(o, ((g << 30) | (a << 20) | (b << 10) | c) >>> 0, true);
}

export function schreibLage(l: Lage): Uint8Array<ArrayBuffer> {
  W.setUint8(0, Art.Lage); W.setUint8(1, l.runde & 255);
  W.setUint32(2, l.nr, true); W.setFloat64(6, l.zeit, true);
  W.setFloat32(14, l.x, true); W.setFloat32(18, l.y, true); W.setFloat32(22, l.z, true);
  W.setInt16(26, eng(l.vx, -TEMPO_MAX, TEMPO_MAX) * 100, true); W.setInt16(28, eng(l.vy, -TEMPO_MAX, TEMPO_MAX) * 100, true); W.setInt16(30, eng(l.vz, -TEMPO_MAX, TEMPO_MAX) * 100, true);
  schreibDrehung(32, l.qx, l.qy, l.qz, l.qw); schreibDrehung(36, l.bx, l.by, l.bz, l.bw);
  W.setInt16(40, Math.round((Math.atan2(Math.sin(l.blick), Math.cos(l.blick)) / Math.PI) * 32767), true);
  W.setUint8(42, l.zustand); W.setUint8(43, l.haltung); W.setUint8(44, l.art); W.setUint8(45, l.flip); W.setUint8(46, l.griff);
  u16(47, l.phase); u16(49, l.flipPhase); u16(51, l.griffPhase); W.setUint8(53, Math.round(eng(l.hocke, 0, 1) * 255));
  W.setUint8(54, l.salto); u16(55, l.saltoPhase); W.setInt16(57, eng(Math.round(l.luftdreh), -32000, 32000), true); W.setUint8(59, l.merk);
  W.setInt8(60, Math.round(eng(l.nx, -1, 1) * 127)); W.setInt8(61, Math.round(eng(l.ny, -1, 1) * 127)); W.setInt8(62, Math.round(eng(l.nz, -1, 1) * 127));
  W.setUint8(63, l.grind); W.setUint8(64, l.schiene); W.setUint8(65, eng(l.mal, 0, 255));
  u32(66, l.kombo); u32(70, l.punkte);
  return fertig(LAGE_BYTES);
}

export function schreib(n: Feste): Uint8Array<ArrayBuffer> {
  W.setUint8(0, n.art);
  switch (n.art) {
    case Art.Ping: W.setFloat64(1, n.t0, true); break;
    case Art.Pong: W.setFloat64(1, n.t0, true); W.setFloat64(9, n.t1, true); break;
    case Art.Hallo: W.setUint32(1, n.fassung, true); W.setUint8(5, n.karte); W.setUint8(6, n.platz); W.setUint8(7, n.runde); W.setUint8(8, n.laeuft ? 1 : 0); W.setUint32(9, n.sitzung, true); break;
    case Art.Bereit: W.setUint8(1, n.runde); W.setUint8(2, n.an ? 1 : 0); W.setUint8(3, n.krone ? 1 : 0); break;
    case Art.Start: W.setUint8(1, n.runde); W.setFloat64(2, n.um, true); W.setUint8(10, n.krone ? 1 : 0); break;
    case Art.Schuss:
      W.setUint8(1, n.runde); W.setUint16(2, n.nr, true); W.setFloat32(4, n.x, true); W.setFloat32(8, n.y, true); W.setFloat32(12, n.z, true);
      W.setFloat32(16, n.rx, true); W.setFloat32(20, n.rz, true); W.setFloat32(24, n.tempo, true); u32(28, n.kombo); W.setFloat64(32, n.zeit, true);
      break;
    case Art.Treffer:
      W.setUint8(1, n.runde); W.setUint16(2, n.nr, true); u32(4, n.verlust); W.setUint8(8, n.sturz ? 1 : 0);
      W.setFloat32(9, n.x, true); W.setFloat32(13, n.y, true); W.setFloat32(17, n.z, true);
      break;
    case Art.Stand: W.setUint8(1, n.runde); W.setFloat64(2, n.um, true); u32(10, n.deine); u32(14, n.meine); W.setUint8(18, n.krone ? 1 : 0); break;
    case Art.Ende: W.setUint8(1, n.runde); u32(2, n.punkte); W.setUint8(6, n.kampflos ? 1 : 0); W.setUint8(7, n.krone ? 1 : 0); break;
    case Art.Karte: W.setUint8(1, n.karte); break;
    case Art.Tschuess: break;
    case Art.Krone:
      W.setUint8(1, n.runde); W.setUint16(2, n.nr, true); W.setUint8(4, n.wer); W.setFloat32(5, n.x, true); W.setFloat32(9, n.y, true); W.setFloat32(13, n.z, true);
      W.setFloat64(17, n.um, true); u32(25, n.z0); u32(29, n.z1);
      break;
    case Art.Griff:
      W.setUint8(1, n.runde); W.setUint16(2, n.nr, true); W.setUint8(4, n.verloren ? 1 : 0); W.setFloat32(5, n.x, true); W.setFloat32(9, n.y, true); W.setFloat32(13, n.z, true);
      W.setFloat64(17, n.zeit, true);
      break;
    case Art.Wahl: W.setUint8(1, n.krone ? 1 : 0); break;
  }
  return fertig(LAENGE[n.art]!);
}

// --- Lesen -------------------------------------------------------------------------------------
const ort = (v: number): boolean => v >= -ORT_MAX && v <= ORT_MAX;
const zeit = (v: number): boolean => v >= 0 && v <= ZEIT_MAX;

const D = { x: 0, y: 0, z: 0, w: 1 };
function liesDrehung(v: DataView, o: number): void {
  const b = v.getUint32(o, true), g = b >>> 30, f = (n: number): number => (n / 1023 - 0.5) * Math.SQRT2;
  const p = f((b >>> 20) & 1023), q = f((b >>> 10) & 1023), r = f(b & 1023), m = Math.sqrt(Math.max(0, 1 - p * p - q * q - r * r));
  D.x = g === 0 ? m : p; D.y = g === 1 ? m : g === 0 ? p : q; D.z = g === 2 ? m : g <= 1 ? q : r; D.w = g === 3 ? m : r;
  // Drei große Werte zusammen kann nur ein kaputtes Paket enthalten: wieder auf Länge eins bringen.
  const l = Math.hypot(D.x, D.y, D.z, D.w) || 1;
  D.x /= l; D.y /= l; D.z /= l; D.w /= l;
}

/** Nur Nummer und Zeit: damit der Puffer weiß, wohin damit, bevor etwas überschrieben wird. */
export const lageNr = (v: DataView): number => v.getUint32(2, true);

/** Liest ein Lagepaket in l. false = ungültig, l ist dann nicht zu gebrauchen. */
export function liesLage(v: DataView, l: Lage): boolean {
  if (v.byteLength !== LAGE_BYTES || v.getUint8(0) !== Art.Lage) return false;
  l.nr = -1;
  const nr = v.getUint32(2, true), t = v.getFloat64(6, true), x = v.getFloat32(14, true), y = v.getFloat32(18, true), z = v.getFloat32(22, true);
  const zustand = v.getUint8(42), haltung = v.getUint8(43), art = v.getUint8(44), flip = v.getUint8(45), griff = v.getUint8(46), salto = v.getUint8(54), grind = v.getUint8(63), schiene = v.getUint8(64);
  const kombo = v.getUint32(66, true), punkte = v.getUint32(70, true);
  if (nr > 0x7fffffff || !zeit(t) || !ort(x) || !ort(y) || !ort(z)) return false;
  if (zustand >= Z_LISTE.length || haltung >= POSE_LISTE.length || art > TRICKS_ZAHL || flip > TRICKS_ZAHL || griff > TRICKS_ZAHL || grind > TRICKS_ZAHL) return false;
  if (salto > SALTOS.length || schiene > SCHIENEN.length || kombo > PUNKTE_MAX || punkte > PUNKTE_MAX) return false;
  // Flips drehen das Brett nach einer Tafel: Nur wer dort steht, darf hinein.
  if (flip > 0 && TRICK_LIST[flip - 1]!.category !== 'flip') return false;
  if (griff > 0 && TRICK_LIST[griff - 1]!.category !== 'grab') return false;
  l.runde = v.getUint8(1); l.zeit = t; l.x = x; l.y = y; l.z = z;
  l.vx = v.getInt16(26, true) / 100; l.vy = v.getInt16(28, true) / 100; l.vz = v.getInt16(30, true) / 100;
  if (Math.abs(l.vx) > TEMPO_MAX || Math.abs(l.vy) > TEMPO_MAX || Math.abs(l.vz) > TEMPO_MAX) return false;
  liesDrehung(v, 32); l.qx = D.x; l.qy = D.y; l.qz = D.z; l.qw = D.w;
  liesDrehung(v, 36); l.bx = D.x; l.by = D.y; l.bz = D.z; l.bw = D.w;
  l.blick = (v.getInt16(40, true) / 32767) * Math.PI;
  l.zustand = zustand; l.haltung = haltung; l.art = art; l.flip = flip; l.griff = griff;
  l.phase = v.getUint16(47, true) / 65535; l.flipPhase = v.getUint16(49, true) / 65535; l.griffPhase = v.getUint16(51, true) / 65535; l.hocke = v.getUint8(53) / 255;
  l.salto = salto; l.saltoPhase = v.getUint16(55, true) / 65535; l.luftdreh = v.getInt16(57, true); l.merk = v.getUint8(59);
  l.nx = v.getInt8(60) / 127; l.ny = v.getInt8(61) / 127; l.nz = v.getInt8(62) / 127;
  const n = Math.hypot(l.nx, l.ny, l.nz);
  if (n < 0.5) { l.nx = l.nz = 0; l.ny = 1; } else { l.nx /= n; l.ny /= n; l.nz /= n; }
  l.grind = grind; l.schiene = schiene; l.mal = v.getUint8(65); l.kombo = kombo; l.punkte = punkte;
  l.nr = nr;
  return true;
}

/** Alle anderen Arten. null = unbekannt, falsche Länge oder ein Wert außerhalb seiner Grenzen. */
export function lies(v: DataView): Feste | null {
  if (v.byteLength < 1 || v.byteLength > PAKET_MAX) return null;
  const art = v.getUint8(0) as Art;
  if (art === Art.Lage || LAENGE[art] !== v.byteLength) return null;
  const ja = (o: number): boolean | null => { const b = v.getUint8(o); return b === 0 ? false : b === 1 ? true : null; };
  switch (art) {
    case Art.Ping: { const t0 = v.getFloat64(1, true); return zeit(t0) ? { art, t0 } : null; }
    case Art.Pong: { const t0 = v.getFloat64(1, true), t1 = v.getFloat64(9, true); return zeit(t0) && zeit(t1) ? { art, t0, t1 } : null; }
    case Art.Hallo: {
      const karte = v.getUint8(5), platz = v.getUint8(6), laeuft = ja(8);
      return karte < MAP_IDS.length && platz <= 1 && laeuft !== null ? { art, fassung: v.getUint32(1, true), karte, platz, runde: v.getUint8(7), laeuft, sitzung: v.getUint32(9, true) } : null;
    }
    case Art.Bereit: { const an = ja(2), krone = ja(3); return an === null || krone === null ? null : { art, runde: v.getUint8(1), an, krone }; }
    case Art.Start: { const um = v.getFloat64(2, true), krone = ja(10); return zeit(um) && krone !== null ? { art, runde: v.getUint8(1), um, krone } : null; }
    case Art.Schuss: {
      const x = v.getFloat32(4, true), y = v.getFloat32(8, true), z = v.getFloat32(12, true), rx = v.getFloat32(16, true), rz = v.getFloat32(20, true), tempo = v.getFloat32(24, true), kombo = v.getUint32(28, true), t = v.getFloat64(32, true);
      const l = Math.hypot(rx, rz);
      if (!ort(x) || !ort(y) || !ort(z) || !(l > 0.98 && l < 1.02) || !(tempo >= 1 && tempo <= 80) || kombo > PUNKTE_MAX || !zeit(t)) return null;
      return { art, runde: v.getUint8(1), nr: v.getUint16(2, true), x, y, z, rx: rx / l, rz: rz / l, tempo, kombo, zeit: t };
    }
    case Art.Treffer: {
      const verlust = v.getUint32(4, true), sturz = ja(8), x = v.getFloat32(9, true), y = v.getFloat32(13, true), z = v.getFloat32(17, true);
      return verlust <= PUNKTE_MAX && sturz !== null && ort(x) && ort(y) && ort(z) ? { art, runde: v.getUint8(1), nr: v.getUint16(2, true), verlust, sturz, x, y, z } : null;
    }
    case Art.Stand: {
      const um = v.getFloat64(2, true), deine = v.getUint32(10, true), meine = v.getUint32(14, true), krone = ja(18);
      return zeit(um) && deine <= PUNKTE_MAX && meine <= PUNKTE_MAX && krone !== null ? { art, runde: v.getUint8(1), um, deine, meine, krone } : null;
    }
    case Art.Ende: { const punkte = v.getUint32(2, true), kampflos = ja(6), krone = ja(7); return punkte <= PUNKTE_MAX && kampflos !== null && krone !== null ? { art, runde: v.getUint8(1), punkte, kampflos, krone } : null; }
    case Art.Karte: { const karte = v.getUint8(1); return karte < MAP_IDS.length ? { art, karte } : null; }
    case Art.Tschuess: return { art };
    case Art.Krone: {
      const wer = v.getUint8(4), x = v.getFloat32(5, true), y = v.getFloat32(9, true), z = v.getFloat32(13, true), um = v.getFloat64(17, true), z0 = v.getUint32(25, true), z1 = v.getUint32(29, true);
      return wer <= 4 && ort(x) && ort(y) && ort(z) && zeit(um) && z0 <= DAUER_MAX && z1 <= DAUER_MAX ? { art, runde: v.getUint8(1), nr: v.getUint16(2, true), wer, x, y, z, um, z0, z1 } : null;
    }
    case Art.Griff: {
      const verloren = ja(4), x = v.getFloat32(5, true), y = v.getFloat32(9, true), z = v.getFloat32(13, true), t = v.getFloat64(17, true);
      return verloren !== null && ort(x) && ort(y) && ort(z) && zeit(t) ? { art, runde: v.getUint8(1), nr: v.getUint16(2, true), verloren, x, y, z, zeit: t } : null;
    }
    case Art.Wahl: { const krone = ja(1); return krone === null ? null : { art, krone }; }
    default: return null;
  }
}
