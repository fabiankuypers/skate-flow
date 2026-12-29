/**
 * src/turnier/baum.ts: der Turnierbaum als reine Daten. Wer fährt gegen wen, wer kommt weiter, was tut der Spieler als Nächstes?
 * Läufe ohne den Spieler werden aus denselben Punktspannen gezogen, die auch seine Gegner haben.
 */
import { createRng, type Rng } from '../core/rng';
import type { MapId } from '../core/types';
import { FAHRER, fahrer, SPIELER } from './fahrer';
import type { LaufPlan, RegelArt, RundeDef, Stufe, TurnierDef } from './typen';
import { SPANNE, STILE } from './werte';

export interface Duell {
  readonly a: string;
  readonly b: string;
  /** Punkte je Durchgang. */
  readonly punkte: readonly (readonly [number, number])[];
  readonly siege: readonly [number, number];
  readonly sieger: string | null;
}
export interface Turnier {
  readonly def: TurnierDef;
  readonly seed: number;
  /** Laufende Runde. */
  readonly nr: number;
  /** Qualifikation: Läufe je Fahrer. */
  readonly quali: Readonly<Record<string, readonly number[]>>;
  /** Rangliste nach der Qualifikation, Beste zuerst. */
  readonly rang: readonly string[];
  /** Paarungen je Duellrunde (Schlüssel = Nummer der Runde). */
  readonly duelle: Readonly<Record<number, readonly Duell[]>>;
  readonly raus: boolean;
  readonly sieger: string | null;
}

const zahl = (...t: readonly (string | number)[]): number => { let h = 2166136261; for (const c of t.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** Punkte eines Laufs aus der festen Spanne des Fahrers. */
export function ziehe(id: string, stufe: Stufe, dauerS: number, rng: Rng): number {
  const f = fahrer(id), [schwach, stark] = SPANNE[stufe], [von, bis] = STILE[f.stil].spanne;
  const spur = (k: 0 | 1): number => schwach[k] * (stark[k] / schwach[k]) ** f.staerke, lo = spur(0), hi = spur(1), u = von + (bis - von) * rng.next();
  // Gleichmäßig in der Größenordnung, nicht in Punkten: Kombos wachsen vervielfachend.
  return Math.round((lo * (hi / lo) ** u * (dauerS / 60)) / 10) * 10;
}

const DRUCK: Readonly<Record<RundeDef['id'], RundeDef['druck']>> = { quali: [[0, 0.3], [0, 0.3]], viertel: [[0.2, 0.55]], halb: [[0.35, 0.75]], finale: [[0.3, 0.6], [0.5, 0.82], [0.72, 1]] };
export function oneNight(o: { readonly karte: MapId; readonly regel: RegelArt; readonly zahl: 8 | 16; readonly stufe: Stufe; readonly seed: number }): TurnierDef {
  const r = (id: RundeDef['id'], weiter: number): RundeDef => ({ id, art: id === 'quali' ? 'quali' : 'duell', dauerS: id === 'quali' ? 60 : 90, laeufe: id === 'quali' ? 2 : 1, weiter, siege: id === 'finale' ? 2 : 1, regel: o.regel, druck: DRUCK[id] });
  const rng = createRng(zahl('feld', o.seed)), topf = FAHRER.map((f) => f.id).filter((id) => id !== SPIELER), feld = [SPIELER];
  // Ausgelost, aber die Köpfe der Crews sind eher dabei.
  while (feld.length < o.zahl) { const i = Math.min(rng.int(topf.length), rng.int(topf.length)); feld.push(...topf.splice(i, 1)); }
  return { karte: o.karte, regel: o.regel, stufe: o.stufe, feld, runden: o.zahl === 16 ? [r('quali', 8), r('viertel', 4), r('halb', 2), r('finale', 1)] : [r('quali', 4), r('halb', 2), r('finale', 1)] };
}

// Vorab feste Leistungsbereiche. Die drei gesetzten Gastgeber qualifizieren sich schon mit dem ersten Versuch.
function punkte(def:TurnierDef,id:string,r:RundeDef,rng:Rng):number {
  if ((r.gegner === id || (r.id==='halb' && id===def.story?.heim[0])) && r.punktebereich) {
    const [von, bis] = r.punktebereich;
    return Math.round((von + rng.next() * (bis - von)) / 10) * 10;
  }
  const p=ziehe(id,def.stufe,r.dauerS,rng), s=def.story;
  if(!s)return p;
  const rang=[s.boss,...s.heim].indexOf(id);
  const wert=Math.round(p*s.faktor);
  return r.id==='quali' && rang>=0 && rang<3 ? Math.round((32000-rang*2000)*s.faktor)+wert : wert;
}

export function neuesTurnier(def: TurnierDef, seed: number): Turnier {
  const q = def.runden[0]!, quali = Object.fromEntries(def.feld.map((id) => [id, id === SPIELER ? [] : Array.from({ length: q.laeufe }, (_, i) => punkte(def,id,q, createRng(zahl(seed, 'quali', id, i))))]));
  return { def, seed, nr: 0, quali, rang: [], duelle: {}, raus: false, sieger: null };
}

export function mitFreilos(t:Turnier):Turnier {
 const s=t.def.story;
 if(!s||t.def.runden[0]?.weiter!==4||t.def.runden[1]?.id!=='halb')return t;
 return {...t,nr:1,duelle:{1:paare([SPIELER,s.heim[0]!,s.boss,s.heim[1]!])}};
}

export const runde = (t: Turnier): RundeDef => t.def.runden[t.nr]!;
export const besterLauf = (t: Turnier, id: string): number => Math.max(0, ...(t.quali[id] ?? []));
/** Zwischenstand der Qualifikation: nur so viele Läufe zählen, wie der Spieler schon gefahren ist. */
export function tabelle(t: Turnier): { readonly id: string; readonly punkte: number }[] {
  const n = Math.max(1, t.quali[SPIELER]?.length ?? 0);
  return t.def.feld.map((id) => ({ id, punkte: Math.max(0, ...(t.quali[id] ?? []).slice(0, t.rang.length ? undefined : n)) })).sort((a, b) => b.punkte - a.punkte || (a.id === SPIELER ? -1 : b.id === SPIELER ? 1 : 0));
}
export const meinDuell = (t: Turnier): Duell | null => t.duelle[t.nr]?.find((d) => d.a === SPIELER || d.b === SPIELER) ?? null;

/** Der nächste Lauf des Spielers, oder null: Dann ist die Runde für ihn vorbei, oder er ist ausgeschieden. */
export function naechsterLauf(t: Turnier): LaufPlan | null {
  if (t.raus || t.sieger) return null;
  const r = runde(t), plan = (durchgang: number, gegner: LaufPlan['gegner'], siege: readonly [number, number]): LaufPlan => ({ karte: t.def.karte, runde: r, durchgang, stufe: t.def.stufe, seed: zahl(t.seed, 'lauf', t.nr, durchgang), gegner, siege });
  if (r.art === 'quali') { const n = t.quali[SPIELER]!.length; return n < r.laeufe ? plan(n, null, [0, 0]) : null; }
  const d = meinDuell(t);
  if (!d || d.sieger) return null;
  const n = d.punkte.length, vorn = d.a === SPIELER, wer = vorn ? d.b : d.a;
  return plan(n, { id: wer, punkte: punkte(t.def,wer,r, createRng(zahl(t.seed, t.nr, n, wer))) }, vorn ? d.siege : [d.siege[1], d.siege[0]]);
}

function werte(d: Duell, p: readonly [number, number], noetig: number): Duell {
  // Gleichstand geht an den Spieler, sonst an den besser Gesetzten.
  const a = p[0] > p[1] || (p[0] === p[1] && d.b !== SPIELER), siege: readonly [number, number] = [d.siege[0] + (a ? 1 : 0), d.siege[1] + (a ? 0 : 1)];
  return { ...d, punkte: [...d.punkte, p], siege, sieger: siege[0] >= noetig ? d.a : siege[1] >= noetig ? d.b : null };
}

/** Ergebnis eines Laufs eintragen. */
export function melde(t: Turnier, spieler: number, gegner = 0): Turnier {
  const r = runde(t);
  if (r.art === 'quali') return { ...t, quali: { ...t.quali, [SPIELER]: [...t.quali[SPIELER]!, spieler] } };
  return { ...t, duelle: { ...t.duelle, [t.nr]: t.duelle[t.nr]!.map((d) => (d.sieger || (d.a !== SPIELER && d.b !== SPIELER) ? d : werte(d, d.a === SPIELER ? [spieler, gegner] : [gegner, spieler], r.siege))) } };
}

/** Alle Duelle der Runde ohne den Spieler ausfahren (oder alle, wenn er draußen ist). */
export function simuliere(t: Turnier): Turnier {
  const r = runde(t), alle = t.duelle[t.nr];
  if (!alle) return t;
  return { ...t, duelle: { ...t.duelle, [t.nr]: alle.map((d, i) => {
    if (!t.raus && (d.a === SPIELER || d.b === SPIELER)) return d;
    let e = d;
    for (let n = d.punkte.length; !e.sieger; n++) { const z = (id: string): number => punkte(t.def,id,r, createRng(zahl(t.seed, t.nr, i, n, id))); const [a,b]=[z(e.a),z(e.b)],gesetzt=t.def.story && [t.def.story.boss,t.def.story.heim[1]].find(id=>id===e.a||id===e.b);
      e = werte(e, [gesetzt===e.a?Math.max(a,b+10):a, gesetzt===e.b?Math.max(b,a+10):b], r.siege); }
    return e;
  }) } };
}

/** Ist die Runde komplett ausgefahren? */
export function rundeFertig(t: Turnier): boolean {
  const r = runde(t);
  return r.art === 'quali' ? t.raus || t.quali[SPIELER]!.length >= r.laeufe : (t.duelle[t.nr] ?? []).every((d) => d.sieger !== null);
}

/** Setzliste: Der Beste trifft auf den Letzten, und die beiden Besten sehen sich erst im Finale. */
const SETZUNG: Readonly<Record<number, readonly number[]>> = { 8: [0, 7, 3, 4, 1, 6, 2, 5], 4: [0, 3, 1, 2], 2: [0, 1] };
const paare = (ids: readonly string[]): Duell[] => Array.from({ length: ids.length / 2 }, (_, i) => ({ a: ids[i * 2]!, b: ids[i * 2 + 1]!, punkte: [], siege: [0, 0], sieger: null }));

/** Die Runde abschließen und die nächste auslosen. Nach dem Finale steht der Sieger fest. */
export function weiter(t: Turnier): Turnier {
  if (!rundeFertig(t) || t.sieger) return t;
  const r = runde(t);
  let rang = t.rang, ids: readonly string[];
  if (r.art === 'quali') {
    rang = tabelle({ ...t, rang: ['fertig'] }).map((e) => e.id);
    // Die Gastgeber sind schon qualifiziert. Nur die Paarungen ändern sich, der Boss fährt im Gegenast.
    ids = SETZUNG[r.weiter]!.map((i) => rang[i]!);
    const s=t.def.story;
    if(s && r.weiter===4 && ids.includes(SPIELER))ids=[SPIELER,s.heim[0]!,s.boss,s.heim[1]!];
    else if(s && ids.includes(SPIELER)){
      const [v,h]=s.heim,rest=ids.filter(id=>![SPIELER,v,h,s.boss].includes(id));
      ids=[SPIELER,v!,h!,rest[0]!,s.boss,...rest.slice(1)];
    }
  } else ids = t.duelle[t.nr]!.map((d) => d.sieger!);
  const raus = t.raus || !ids.includes(SPIELER);
  if (t.nr + 1 >= t.def.runden.length) return { ...t, rang, raus, sieger: ids[0]! };
  return { ...t, rang, raus, nr: t.nr + 1, duelle: { ...t.duelle, [t.nr + 1]: paare(ids) } };
}
