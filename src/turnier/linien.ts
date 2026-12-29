/**
 * src/turnier/linien.ts: aufgenommene Linien der Gegner. dev/linien-aufnahme.ts fährt sie einmal im echten Fahrkern und legt je Karte eine
 * Datei ab (public/turnier/linien/<karte>.bin). Danach hängen sie an keiner Stellschraube des Fahrkerns mehr.
 * Aufbau der Datei nach dem Entpacken: Länge des Kopfs (Uint32), Kopf als JSON, dann alle Spalten aller Linien als Int16, jeweils als
 * Unterschied zum vorigen Wert (das packt gzip auf ein Zehntel).
 */
import type { SkaterSnapshot } from '../core/types';

/** Bilder je Sekunde der Aufnahme. */
export const LINIEN_HZ = 30;
const SPALTEN = ['x', 'y', 'z', 'qx', 'qy', 'qz', 'qw', 'blick', 'zustand', 'haltung', 'art', 'phase', 'flip', 'flipPhase', 'grab', 'hocke', 'schiene', 'brett', 'nx', 'ny', 'nz', 'luftdreh', 'merk'] as const;
export type Spalte = (typeof SPALTEN)[number];
/** Merkmale als Bits: hat Boden, rückwärts, Brett berührt etwas. */
export const MERK = { boden: 1, fakie: 2, kontakt: 4 } as const;

/** Hier landet eine Kombo. wert = Anteil an den Punkten der Linie, sturz = danach ist genug ebener Boden für einen Sturz. */
export interface Moment { readonly i: number; readonly wert: number; readonly sturz: boolean }
export interface Linie {
  readonly name: string;
  readonly n: number;
  /** Bild, ab dem es nach dem Ende weitergeht: Dort war die Fahrt fast genauso. */
  readonly naht: number;
  readonly momente: readonly Moment[];
  readonly s: Readonly<Record<Spalte, Int16Array>>;
}
/** Namen hinter den Nummern in den Spalten. */
export interface Woerter { readonly zustand: readonly string[]; readonly haltung: readonly string[]; readonly art: readonly string[]; readonly flip: readonly string[]; readonly grab: readonly string[]; readonly schiene: readonly string[] }
export interface Linien { readonly karte: string; readonly woerter: Woerter; readonly linien: readonly Linie[] }
interface Kopf { readonly v: 1; readonly karte: string; readonly woerter: Woerter; readonly linien: readonly Omit<Linie, 's'>[] }

const rund = (v: number): number => Math.max(-32768, Math.min(32767, Math.round(v)));

/** Bilder einer Fahrt in Spalten. Null in den Wortspalten heißt: nichts. */
export function spalten(bilder: readonly SkaterSnapshot[], w: { [K in keyof Woerter]: string[] }): Record<Spalte, Int16Array> {
  const s = Object.fromEntries(SPALTEN.map((k) => [k, new Int16Array(bilder.length)])) as Record<Spalte, Int16Array>;
  const nr = (l: string[], v: string | null | undefined): number => { if (v === null || v === undefined) return 0; let i = l.indexOf(v); if (i < 0) i = l.push(v) - 1; return i + 1; };
  let vz = 1, alt = 0;
  bilder.forEach((k, i) => {
    // Eine Drehung hat zwei Schreibweisen: immer die nehmen, die zum vorigen Bild passt.
    const v = i > 0 ? bilder[i - 1]!.rot : k.rot;
    if (v.x * k.rot.x + v.y * k.rot.y + v.z * k.rot.z + v.w * k.rot.w < 0) vz = -vz;
    let blick = Math.atan2(k.forward.x, -k.forward.z);
    while (blick - alt > Math.PI) blick -= 2 * Math.PI;
    while (blick - alt < -Math.PI) blick += 2 * Math.PI;
    alt = blick;
    const n = k.surface?.normal, werte: Record<Spalte, number> = {
      x: k.pos.x * 100, y: k.pos.y * 100, z: k.pos.z * 100, qx: vz * k.rot.x * 1e4, qy: vz * k.rot.y * 1e4, qz: vz * k.rot.z * 1e4, qw: vz * k.rot.w * 1e4, blick: Math.atan2(Math.sin(blick), Math.cos(blick)) * 1e4,
      zustand: nr(w.zustand, k.state), haltung: nr(w.haltung, k.pose), art: nr(w.art, k.poseVariant), phase: k.posePhase * 1000, flip: nr(w.flip, k.flipId), flipPhase: k.flipPhase * 1000, grab: nr(w.grab, k.grabId),
      hocke: k.crouchCharge * 1000, schiene: nr(w.schiene, k.grind?.railKind), brett: 2 * Math.atan2(k.boardRel.y, k.boardRel.w) * 1e4, nx: (n?.x ?? 0) * 1000, ny: (n?.y ?? 1) * 1000, nz: (n?.z ?? 0) * 1000, luftdreh: k.airYawDeg,
      merk: (k.surface ? MERK.boden : 0) | (k.fakie ? MERK.fakie : 0) | (k.contactPoint ? MERK.kontakt : 0),
    };
    for (const c of SPALTEN) s[c][i] = rund(werte[c]);
  });
  return s;
}

export function packen(l: Linien): Uint8Array {
  const kopf: Kopf = { v: 1, karte: l.karte, woerter: l.woerter, linien: l.linien.map(({ name, n, naht, momente }) => ({ name, n, naht, momente })) };
  const text = new TextEncoder().encode(JSON.stringify(kopf)), zahl = l.linien.reduce((s, e) => s + e.n, 0) * SPALTEN.length, ab = 4 + text.length + (text.length % 2);
  const aus = new Uint8Array(ab + zahl * 2), v = new DataView(aus.buffer);
  v.setUint32(0, text.length, true);
  aus.set(text, 4);
  let o = ab;
  for (const e of l.linien) for (const c of SPALTEN) { let alt = 0; for (const w of e.s[c]) { v.setInt16(o, w - alt, true); alt = w; o += 2; } }
  return aus;
}

export function entpacken(roh: Uint8Array): Linien {
  const v = new DataView(roh.buffer, roh.byteOffset, roh.byteLength), lang = v.getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(roh.subarray(4, 4 + lang))) as Kopf;
  let o = 4 + lang + (lang % 2);
  const linien = kopf.linien.map((e): Linie => {
    const s = {} as Record<Spalte, Int16Array>;
    for (const c of SPALTEN) { const a = (s[c] = new Int16Array(e.n)); let alt = 0; for (let i = 0; i < e.n; i++) { alt += v.getInt16(o, true); a[i] = alt; o += 2; } }
    return { ...e, s };
  });
  return { karte: kopf.karte, woerter: kopf.woerter, linien };
}

const geladen = new Map<string, Promise<Linien>>();
/** Linien einer Karte laden, einmal je Seite. */
export function ladeLinien(karte: string): Promise<Linien> {
  let p = geladen.get(karte);
  if (!p) {
    p = (async () => {
      const r = await fetch(`${import.meta.env.BASE_URL}turnier/linien/${karte}.bin?v=1`);
      if (!r.ok || !r.body) throw new Error(`Linien ${karte}: ${r.status}`);
      return entpacken(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
    })();
    p.catch(() => geladen.delete(karte));
    geladen.set(karte, p);
  }
  return p;
}
