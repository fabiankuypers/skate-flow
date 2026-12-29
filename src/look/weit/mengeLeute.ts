/** src/look/weit/mengeLeute.ts: wer steht hier? Kleidung, Haltung und Mitgebrachtes je Karte, dazu die gepackten Werte für den Shader. */
import { stock } from '../../levels/kronenturm';
import { TON } from '../druck';
import { rng } from '../noise';
import type { DingName } from './mengeDinge';
import { WORTE } from './mengeDinge';
import type { Kopf } from './mengeLeben';
import { FEST_T, HALT, MERKMAL } from './mengeMensch';
import { MENGE_ORTE } from './mengeOrte';
import { NORTHSIDE_ORTE } from './northsideOrte';

export interface Ding { readonly name: DingName; readonly c: string; readonly o?: { wort?: number; wurf?: boolean; seite?: number; c2?: string; glut?: number } }
export interface Person extends Kopf {
  readonly gross: number; readonly breit: number; readonly merkmale: number;
  readonly hemd: string; readonly hose: string; readonly haut: string; readonly haar: string; readonly schuh: string;
  readonly halt: number; readonly tanz: number; readonly muster: number;
  readonly dinge: readonly Ding[];
}
export interface Tierplatz { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly ph: number }
export interface Besetzung { readonly leute: readonly Person[]; readonly tiere: readonly Tierplatz[] }

const HAUT = ['#f0c8a8', '#e2b08c', '#d39a72', '#b87f58', '#9a6644', '#7a4c32', '#5c3826', '#eebd9a', '#c68d63'], TROPEN = ['#b87f58', '#a87048', '#c68d63', '#9a6644', '#8a5a3c', '#eebd9a', '#e2b08c'];
const HAAR = ['#1a1412', '#2a1c14', '#46301f', '#6b4626', '#a8763c', '#d8b06a', '#8c3f1e', '#9b958c', '#1a1412', '#2a1c14'];
const HELL = ['#e8503a', '#f2b632', '#2f8f94', '#f4efe2', '#3f6fc4', '#e06a8a', '#5fae5a', '#7a4a9a', '#ff8a3c', '#26364a', '#c9dfe6', '#f7d9b0', '#1f7a6c', '#b8324a'], HOSE = ['#2f4560', '#37414a', '#c9b48c', '#8a6a48', '#20242a', '#5b7a94', '#efe6d2', '#6a4a3a', '#a33c34', '#476a4c'];

type W = <T>(l: readonly T[]) => T;
interface Entwurf { hemd: string; hose: string; schuh: string; m: number; halt: number; muster: number; dinge: Ding[]; haut?: string; haar?: string; sitzt?: boolean }

/** Jede Karte hat ihre eigenen Leute. g = Nummer in der Gruppe, G = Gruppe. */
const ROLLEN: Readonly<Record<string, (w: W, q: () => number, G: number, g: number, e: Entwurf, dekor: boolean) => void>> = {
  arroyo: (w, q, G, g, e) => {
    const art = G % 5;
    if (art === 0) {
      // Filmleute: dunkle Kleidung, Gerät in der Hand
      e.hemd = w(['#23262b', '#2f3338', '#1f3a4a', '#4a4d52']); e.hose = w(['#2a2d33', '#4d4436', '#33404d']); e.muster = 0;
      const d: DingName[] = ['kamera', 'angel', 'megafon', 'klappe', 'becher', 'handy'], n = d[g % 6]!;
      e.halt = n === 'angel' ? HALT.schild : n === 'handy' || n === 'kamera' ? HALT.filmt : HALT.haelt;
      e.dinge.push({ name: n, c: n === 'megafon' ? '#f4efe2' : n === 'becher' ? '#e8e2d0' : '#6b6e73', o: { wurf: n === 'klappe' } });
      e.dinge.push(q() < 0.5 ? { name: 'kopfhoerer', c: '#1b1c1f' } : { name: 'kappe', c: w(['#23262b', '#a33c34', '#2f4560']), o: { wurf: true } });
    } else if (art === 1) {
      e.dinge.push({ name: 'rollschuh', c: w(['#f4efe2', '#e06a8a', '#ffd23f', '#7fd0d8']), o: { c2: w(['#ff8a3c', '#e8503a', '#2f8f94']) } }, { name: 'stirnband', c: w(HELL) });
      e.m |= MERKMAL.kurz | MERKMAL.barfuss; e.muster = q() < 0.6 ? 4 : 1; e.halt = w([HALT.huefte, HALT.haengt, HALT.redet]);
    } else if (art < 4) {
      // Touristen: Hemd mit Blumen, Sonnenhut, Telefon
      e.muster = q() < 0.5 ? 3 : w([0, 1, 2]); if (q() < 0.6) e.m |= MERKMAL.kurz;
      const a = q();
      if (a < 0.45) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); } else if (a < 0.62) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c: w(['#e8503a', '#f4efe2', '#7fd0d8']), o: { wurf: true } }); }
      if (q() < 0.55) e.dinge.push({ name: w(['strohhut', 'sonnenhut', 'kappe']), c: w(['#e6cf9a', '#f4efe2', '#d8b878']), o: { wurf: true, c2: w(HELL) } });
      if (q() < 0.4) e.dinge.push({ name: 'brille', c: '#1a1a1d' });
    }
  },
  westside: () => {},
  stahlwerk: (w,q,_gruppe,_g,e)=>{
    e.hemd=w(['#324246','#e87928','#deb040','#476d6d','#ac4531']);e.hose=w(['#253846','#2f4560']);
    if(q()<.42)e.dinge.push({name:'kappe',c:w(['#f19a2c','#f0ead4','#35485a'])});
    if(q()<.35){e.halt=HALT.filmt;e.dinge.push({name:'handy',c:'#1c2d31'});}
  },
  kronenturm: (w, q, G, g, e) => {
    // Der ganze Turm schaut zu: Angestellte in Hemd und dunkler Hose, Pagen in Rot, dazwischen Skater aus der Stadt
    const a = q();
    if (G % 5 === 0) {
      e.hemd = '#a3172b'; e.hose = '#1c2536'; e.schuh = '#14161a'; e.muster = 0; e.m = MERKMAL.lang; e.halt = g % 2 ? HALT.verschraenkt : HALT.redet;
      e.dinge.push({ name: 'kappe', c: '#a3172b', o: { wurf: true } });
    } else if (G % 5 < 4) {
      e.hemd = w(['#f4efe2', '#c9dfe6', '#26364a', '#f7d9b0', '#1f4a45', '#8fa9c4']); e.hose = w(['#20242a', '#26364a', '#37414a', '#5a4636']); e.schuh = w(['#14161a', '#5a3a26']); e.muster = w([0, 0, 0, 1]); e.m |= MERKMAL.lang;
      if (a < 0.2) { e.halt = HALT.tippt; e.dinge.push({ name: 'laptop', c: '#39414c' }); } else if (a < 0.48) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c: w(['#f4efe2', '#e8503a']), o: { wurf: true } }); } else if (a < 0.72) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); }
      if (q() < 0.25) e.dinge.push({ name: 'brille', c: '#1a1a1d' });
    } else {
      if (a < 0.35) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); } else if (a < 0.5) { e.halt = HALT.schild; e.dinge.push({ name: 'megafon', c: '#f2b632' }); }
      if (q() < 0.5) e.dinge.push({ name: 'kappe', c: w(HELL), o: { wurf: true } });
    }
  },
  galleria: (w, q, G, _g, e) => {
    // Publikum an den Ladenfronten mit Handys und Kaffeebechern.
    e.hemd = w(['#1f6f74', '#ec3980', '#e9dfc6', '#26364a', '#e8503a', '#f2b632', '#5b4a7a', '#23262b', '#c9502f']); e.hose = w(['#20242a', '#2f4560', '#37414a', '#8a6a48', '#efe6d2']);
    if (q() < 0.5) e.m |= MERKMAL.lang;
    const a = q();
    if (a < 0.22) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); } else if (a < 0.45) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c: w(['#e8503a', '#f4efe2', '#7fd0d8']), o: { wurf: true } }); }
    if (G % 6 === 0 && q() < 0.6) e.hemd = e.hose = '#ec3980';
    const k = q();
    if (k < 0.28) e.dinge.push({ name: 'kappe', c: w(['#23262b', '#ec3980', '#e8503a']), o: { wurf: true } }); else if (k < 0.4) e.dinge.push({ name: 'stirnband', c: w(['#ec3980', '#ffd23f', '#e8503a']) });
  },
  northside: (w, q, G, _g, e) => {
    // Turniernacht im Freibad: Jacken und Kapuzen, Schwimmsachen, Handys und Becher
    e.hemd = w(['#1f6f74', '#2fa7a6', '#e9dfc6', '#26364a', '#e8503a', '#f2b632', '#5b4a7a', '#23262b', '#c9502f']); e.hose = w(['#20242a', '#2f4560', '#37414a', '#8a6a48', '#efe6d2']);
    if (q() < 0.5) e.m |= MERKMAL.lang;
    const a = q();
    if (a < 0.22) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); } else if (a < 0.45) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c: w(['#e8503a', '#f4efe2', '#7fd0d8']), o: { wurf: true } }); }
    if (G % 6 === 0 && q() < 0.6) e.hemd = e.hose = '#2fa7a6';
    const k = q();
    if (k < 0.28) e.dinge.push({ name: 'kappe', c: w(['#23262b', '#2fa7a6', '#e8503a']), o: { wurf: true } }); else if (k < 0.4) e.dinge.push({ name: 'stirnband', c: w(['#2fa7a6', '#ffd23f', '#e8503a']) });
  },
  kohPhangan: (w, q, _G, _g, e) => {
    const NEON = ['#39ff9c', '#ff4fd0', '#49c8ff', '#ffe23a', '#ff7a2a', '#b06bff'];
    e.hemd = w(['#1c2030', '#f4efe2', '#2a1f3c', '#e8503a', '#2f8f94', '#ff4fd0', '#ffe23a']); e.hose = w(['#1c2030', '#2f4560', '#efe6d2', '#3a2a4a', '#2f8f94']);
    if (q() < 0.72) e.m |= MERKMAL.leucht;
    if (q() < 0.65) e.m |= MERKMAL.kurz;
    if (q() < 0.6) e.m |= MERKMAL.barfuss;
    if (q() < 0.28) e.m |= MERKMAL.obenohne;
    if (q() < 0.6) { e.halt = HALT.staebe; const c = w(NEON); e.dinge.push({ name: 'stab', c, o: { wurf: q() < 0.4 } }); if (q() < 0.7) e.dinge.push({ name: 'stab', c: q() < 0.5 ? c : w(NEON), o: { seite: 1 } }); }
    else if (q() < 0.3) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c: w(NEON), o: { wurf: true, glut: 0 } }); }
    const k = q();
    if (k < 0.18) e.dinge.push({ name: 'kranz', c: w(['#ff8fc8', '#ffe9c0', '#ff7a5c']), o: { wurf: true, c2: '#ffffff' } }); else if (k < 0.34) e.dinge.push({ name: 'stirnband', c: w(NEON) });
  },
  sriThanu: (w, q, G, _g, e) => {
    // Ruhige Leute: Yoga im Schneidersitz, Kokosnuss im Café, Leinen, Batik und Blumenkränze; niemand filmt
    e.hemd = w(['#f4efe2', '#e8a08a', '#f7d9b0', '#c9dfe6', '#d9743f', '#2f8f94', '#b0486a', '#7a4a8a', '#e8b23a']); e.hose = w(['#efe6d2', '#c9b48c', '#2f8f94', '#7a4a8a', '#d9743f', '#5b7a94', '#b0486a']);
    e.m |= MERKMAL.barfuss | (q() < 0.35 ? MERKMAL.kurz : 0); e.muster = w([0, 0, 1, 2, 3, 3]); e.halt = w([HALT.haengt, HALT.redet, HALT.huefte]);
    const art = G % 4;
    if (art < 2) { e.sitzt = q() < 0.85; e.halt = HALT.haengt; if (q() < 0.25) e.dinge.push({ name: 'stirnband', c: w(['#e8b23a', '#d9743f', '#2f8f94', '#b0486a']) }); }
    else if (art === 2) { e.sitzt = q() < 0.35; e.halt = HALT.haelt; e.dinge.push(q() < 0.55 ? { name: 'kokos', c: '#7fa648', o: { wurf: true, c2: '#ffd23f' } } : { name: 'becher', c: w(['#ff8a3c', '#ffd23f', '#9ec24a', '#e06a8a']), o: { wurf: true } }); }
    const k = q();
    if (k < 0.24) e.dinge.push({ name: 'kranz', c: w(['#ff8fc8', '#ffe9c0', '#ff9a5c']), o: { wurf: true, c2: '#ffffff' } }); else if (k < 0.42) e.dinge.push({ name: w(['strohhut', 'sonnenhut']), c: w(['#e6cf9a', '#f4efe2', '#d8b878']), o: { wurf: true, c2: w(['#d9743f', '#2f8f94', '#7a4a8a']) } });
  },
  canggu: (w, q, G, _g, e) => {
    const a = q();
    if (q() < 0.75) e.m |= MERKMAL.kurz;
    if (q() < 0.6) e.m |= MERKMAL.barfuss;
    if (a < 0.26) { e.halt = HALT.brett; e.m |= MERKMAL.kurz | MERKMAL.barfuss | (q() < 0.65 ? MERKMAL.obenohne : 0); e.hose = w(['#e8503a', '#2f8f94', '#f2b632', '#3f6fc4', '#1f7a6c']); e.dinge.push({ name: 'brett', c: w(['#f6f1e6', '#f7d9b0', '#c9dfe6', '#ffd23f']), o: { c2: w(['#e8503a', '#2f8f94', '#26364a', '#ff8a3c']) } }); }
    else if (a < 0.5) { e.halt = HALT.haelt; e.dinge.push({ name: 'kokos', c: '#7fa648', o: { wurf: q() < 0.7, c2: w(['#ff4f7a', '#ffd23f', '#ffffff']) } }); }
    else if (a < 0.66) { e.halt = HALT.tippt; e.sitzt = true; e.dinge.push({ name: 'laptop', c: '#b9bcc2' }); if (q() < 0.5) e.dinge.push({ name: 'kopfhoerer', c: w(['#f4efe2', '#1b1c1f', '#e8503a']) }); }
    else if (a < 0.76) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); }
    const k = q();
    if (k < 0.35) e.dinge.push({ name: w(['strohhut', 'kappe', 'sonnenhut']), c: w(['#e6cf9a', '#f4efe2', '#26364a', '#e8503a']), o: { wurf: true, c2: w(HELL) } }); else if (k < 0.58) e.dinge.push({ name: 'brille', c: '#1a1a1d' });
    e.muster = w([0, 0, 3, 3, 1, 2]); if (G % 7 === 3) e.dinge.push({ name: 'kranz', c: '#ffe9c0', o: { wurf: true, c2: '#ff8fc8' } });
  },
  ubud: (w, q, G, _g, e) => {
    if (G % 5 < 2) {
      // Bauern: Kegelhut, gedeckte Farben, hochgekrempelte Hosen, Korb
      e.hemd = w(['#5f7a86', '#8a6a48', '#b0a487', '#4f6a4c', '#7a3f34', '#3f4f66']); e.hose = w(['#4a4438', '#33404d', '#6a5a44']); e.m |= MERKMAL.lang | MERKMAL.barfuss | (q() < 0.7 ? MERKMAL.kurz : 0); e.muster = 0; e.haut = w(TROPEN.slice(0, 5)); e.haar = w(['#1a1412', '#201814', '#6f6a64']);
      e.dinge.push({ name: 'kegelhut', c: w(['#d8b878', '#c9a25e', '#e6cf9a']), o: { wurf: true } });
      if (q() < 0.35) { e.dinge.push({ name: 'korb', c: '#b08a54' }); e.halt = HALT.brett; } else e.halt = w([HALT.huefte, HALT.haengt, HALT.redet, HALT.verschraenkt]);
    } else {
      e.hemd = w(['#f4efe2', '#f7d9b0', '#c9dfe6', '#e8a08a', '#b8c98a', '#f2b632', '#2f8f94']); e.muster = w([0, 0, 1, 3, 2]);
      if (q() < 0.5) e.m |= MERKMAL.kurz;
      const a = q();
      if (a < 0.42) { e.halt = HALT.schirm; e.dinge.push({ name: 'schirm', c: w(['#e8503a', '#f4efe2', '#ffd23f', '#e06a8a', '#7fd0b8']), o: { c2: w(['#f4efe2', '#ffd23f', '#f7d9b0']) } }); }
      else if (a < 0.65) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); }
      else if (a < 0.78) { e.halt = HALT.haelt; e.dinge.push({ name: 'faecher', c: w(HELL), o: { wurf: true } }); }
      if (q() < 0.4) e.dinge.push({ name: 'sonnenhut', c: w(['#f4efe2', '#e6cf9a', '#d8b878']), o: { wurf: true, c2: w(HELL) } });
    }
  },
  uluwatu: (w, q, G, _g, e, dekor) => {
    if (q() < 0.7) e.m |= MERKMAL.kurz;
    if (G % 3 !== 1) {
      if (q() < 0.6) e.m |= MERKMAL.barfuss;
      if (q() < 0.55) { e.halt = HALT.brett; e.m |= MERKMAL.kurz | MERKMAL.barfuss | (q() < 0.55 ? MERKMAL.obenohne : 0); e.hose = w(['#e8503a', '#1f7a6c', '#f2b632', '#26364a', '#3f6fc4']); e.dinge.push({ name: 'brett', c: w(['#f6f1e6', '#ffd23f', '#c9dfe6', '#ff8f6b']), o: { c2: w(['#1f7a6c', '#e8503a', '#26364a']) } }); }
      else if (q() < 0.4) { e.halt = HALT.filmt; e.dinge.push({ name: 'handy', c: '#17181b' }); }
    } else {
      // Bar an der Klippe: Getränk in der Hand, Leinen und Blumen
      e.hemd = w(['#f4efe2', '#f7d9b0', '#e8a08a', '#c9dfe6', '#f2b632']); e.halt = HALT.haelt; e.dinge.push(q() < 0.4 ? { name: 'kokos', c: '#7fa648', o: { wurf: true, c2: '#ff4f7a' } } : { name: 'becher', c: w(['#ff8a3c', '#ffd23f', '#e06a8a', '#c9dfe6']), o: { wurf: true } });
      if (q() < 0.3) e.dinge.push({ name: 'kranz', c: w(['#ff8fc8', '#ffe9c0']), o: { wurf: true, c2: '#ffffff' } });
    }
    e.muster = w([0, 0, 3, 1, 2]); if (e.dinge.length < 2 && q() < 0.4) e.dinge.push({ name: dekor ? 'strohhut' : w(['strohhut', 'kappe', 'brille']), c: w(['#e6cf9a', '#f4efe2', '#26364a']), o: { wurf: true, c2: w(HELL) } });
  },
  regenbogen: (w, q, G, g, e) => {
    // Nachtfest: jede vierte Gruppe ist noch die Schicht im Overall, alle anderen tragen Staubfarben, Leuchtstoff, Schutzbrille und Leuchtstäbe
    if (G % 4 === 0) {
      const c = TON[(G / 4 + (q() < 0.2 ? 1 + g : 0)) % 7]!;
      e.hemd = e.hose = c; e.muster = 0; e.schuh = '#f4efe2'; e.m |= MERKMAL.lang;
      e.dinge.push({ name: 'kappe', c: w(['#fff3d9', '#191631']), o: { wurf: true } }, { name: 'brille', c: '#191631' });
      e.halt = w([HALT.huefte, HALT.verschraenkt, HALT.redet]);
      return;
    }
    const STAUB = ['#cbb79a', '#8d7a68', '#3a3340', '#54392a', '#e0d2b8', '#6b4a63'];
    e.hemd = w([...STAUB, ...TON]); e.hose = w([...STAUB, '#2a2350']); e.schuh = w(['#54392a', '#2b2430']); e.muster = w([0, 0, 1, 3, 4]);
    if (q() < 0.55) e.m |= MERKMAL.leucht;
    const lang = q();
    if (lang < 0.4) e.m |= MERKMAL.kurz; else if (lang > 0.76) e.m |= MERKMAL.lang;
    if (q() < 0.62) e.dinge.push({ name: 'brille', c: w(['#c9793f', '#191631', '#12a0a6']) });
    const a = q(), c = w(TON);
    if (a < 0.4) { e.halt = HALT.staebe; e.dinge.push({ name: 'stab', c }); if (q() < 0.7) e.dinge.push({ name: 'stab', c: w(TON), o: { seite: 1 } }); }
    else if (a < 0.55) { e.halt = HALT.haelt; e.dinge.push({ name: 'becher', c, o: { wurf: true } }); } else e.halt = w([HALT.redet, HALT.huefte, HALT.haengt]);
    const h = q();
    if (h < 0.2) e.dinge.push({ name: 'sonnenhut', c: w(STAUB), o: { wurf: true, c2: c } }); else if (h < 0.4) e.dinge.push({ name: 'stirnband', c }); else if (h < 0.55) e.dinge.push({ name: 'kranz', c, o: { wurf: true, c2: '#ffffff' } });
  },
};
const HUETE: ReadonlySet<DingName> = new Set<DingName>(['strohhut', 'kegelhut', 'kappe', 'sonnenhut']);
/** Affen in Ubud und Hunde in Canggu belegen jeden n-ten Platz. */
const TIER_JE: Readonly<Record<string, number>> = { ubud: 9, canggu: 11 };

function werk(){
  const o:number[][]=[],r=rng(411);
  for(const s of [-1,1]){
    for(let i=3;i<149;i+=1.2)if(r()<.7)o.push([i,9.25,s<0?1.24:118.76,s<0?0:Math.PI,0,Math.floor(o.length/6)]);
    for(let i=3;i<117;i+=1.2)if(r()<.65)o.push([s<0?1.24:150.76,9.25,i,-s*Math.PI/2,0,Math.floor(o.length/6)]);
  }
  return o;
}
function galerien(){
  const o:number[][]=[],r=rng(307);
  for(const s of [-1,1]){
    for(let i=3;i<126;i+=0.92){
      if(r()<0.3 || (s<0 && Math.abs(64-i)<15))continue;
      o.push([i,6.45,s<0?1.52:98.48,s<0?0:Math.PI,0,Math.floor(o.length/6)]);
    }
    for(let i=3;i<97;i+=0.86){
      if(r()<0.22)continue;
      o.push([s<0?1.56:126.44,6.45,i,-s*Math.PI/2,0,Math.floor(o.length/6)]);
    }
  }
  return o;
}
/** Kronenturm: auf den goldenen Stufen neben den Glashängen, auf dem Sims hinter der Dachbrüstung und oben auf der Hallenwand. */
function turm(): number[][] {
  const o: number[][] = [], r = rng(523), H = -Math.PI / 2;
  for (const s of [-1, 1]) {
    for (const [a, b] of [[64, 144], [208, 248]] as const) for (let z = a + 2; z < b; z += 4) {
      const G = Math.floor(o.length / 6);
      for (const d of [0.9, 2.5, 4.2]) for (const u of [-0.85, 0.85]) if (r() < 0.5) o.push([84 + (84 + d + r() * 0.5) * s, stock(z) + 1.22, z + u + (r() - 0.5) * 0.4, H * s, 1, G]);
    }
    for (let z = 2; z < 62; z += 1.1) if (r() < 0.5) o.push([84 + (85.3 + r() * 0.9) * s, 35.9, z, H * s, 1, 200 + Math.floor(z / 8) + (s > 0 ? 10 : 0)]);
    for (let z = 250; z < 319; z += 1.2) if (r() < 0.42) o.push([84 + (85.2 + r() * 0.7) * s, 19, z, H * s, 1, 230 + Math.floor(z / 9) + (s > 0 ? 10 : 0)]);
  }
  return o;
}
export function besetzen(karte: string): Besetzung {
  const orte = karte==='stahlwerk'?werk():karte === 'kronenturm' ? turm() : karte==='galleria'?galerien(): karte === 'northside' ? NORTHSIDE_ORTE : MENGE_ORTE[karte] ?? [], rolle = ROLLEN[karte], leute: Person[] = [], tiere: Tierplatz[] = [];
  if (!rolle) return { leute, tiere };
  const r = rng(karte.length * 131 + 17), w: W = (l) => l[Math.floor(r() * l.length)]!, mitte = new Map<number, [number, number, number]>(), nr = new Map<number, number>();
  for (const [x, , z, , , G] of orte as number[][]) { const m = mitte.get(G!) ?? mitte.set(G!, [0, 0, 0]).get(G!)!; m[0] += x!; m[1] += z!; m[2]++; }
  let schild = 0;
  orte.forEach((o, i) => {
    const [x, y, z, blick, dekor, G] = o as [number, number, number, number, number, number], g = nr.get(G) ?? 0, ph = r();
    nr.set(G, g + 1);
    const je = TIER_JE[karte];
    if (je && i % je === je - 1) { tiere.push({ x, y, z, yaw: blick + (r() - 0.5) * 2, ph }); return; }
    const tropen = karte !== 'arroyo' && karte !== 'northside' && karte !== 'galleria' && karte !== 'stahlwerk' && karte !== 'kronenturm', frau = r() < 0.5;
    const e: Entwurf = { hemd: w(HELL), hose: w(HOSE), schuh: w(['#f4efe2', '#20242a', '#e8503a', '#6a4a3a', '#c9dfe6']), m: 0, halt: w([HALT.haengt, HALT.verschraenkt, HALT.huefte, HALT.redet, HALT.redet]), muster: w([0, 0, 0, 1, 2, 3]), dinge: [] };
    if (r() < 0.25) e.m |= MERKMAL.lang;
    rolle(w, r, G, g, e, dekor === 1);
    if (e.sitzt && dekor === 0 && r() < 0.5) e.sitzt = false;
    if (frau) { if (r() < 0.8) e.m |= MERKMAL.langhaar; if (!e.sitzt && r() < 0.35 && e.halt !== HALT.brett) e.m = (e.m | MERKMAL.rock | MERKMAL.kurz) & ~MERKMAL.obenohne; if (e.m & MERKMAL.obenohne) e.m &= ~MERKMAL.obenohne; } else if (r() < 0.08) e.m |= MERKMAL.langhaar;
    if (r() < 0.085 && e.halt !== HALT.brett && e.halt !== HALT.schirm && !e.sitzt) {
      e.dinge = e.dinge.filter((d) => HUETE.has(d.name) || d.name === 'brille' || d.name === 'rollschuh' || d.name === 'stirnband');
      e.halt = HALT.schild; e.dinge.push({ name: 'schild', c: '#ffffff', o: { wort: schild++ % WORTE.length } });
    }
    if (e.m & MERKMAL.obenohne) e.m &= ~MERKMAL.lang;
    if (e.dinge.some((d) => HUETE.has(d.name))) e.m |= MERKMAL.hut;
    // Grüppchen: die Hälfte schaut in Ruhe zueinander, die anderen zum Park
    const m = mitte.get(G)!, zuein = m[2] > 1 && (G * 7 + g) % 5 < 2 && !e.sitzt, yaw = zuein ? Math.atan2(m[0] / m[2] - x, m[1] / m[2] - z) + (r() - 0.5) * 0.7 : blick + (r() - 0.5) * 0.9;
    leute.push({
      x, y, z, yaw, ph, sitzt: e.sitzt ?? false, rennt: r() < 0.4 && !e.sitzt, gross: (frau ? 0.945 : 1) + (r() - 0.5) * 0.1 - (r() < 0.07 ? 0.22 : 0), breit: 0.94 + r() * 0.2 + (r() < 0.12 ? 0.14 : 0), merkmale: e.m,
      hemd: e.hemd, hose: e.hose, haut: e.haut ?? w(tropen ? TROPEN : HAUT), haar: e.haar ?? w(HAAR), schuh: e.schuh, halt: e.halt, tanz: Math.floor(r() * 4), muster: e.muster, dinge: e.dinge,
    });
  });
  return { leute, tiere };
}

const zahl = (hex: string): number => parseInt(hex.slice(1), 16);
export function packen(leute: readonly Person[]): Float32Array {
  const d = new Float32Array(leute.length * FEST_T * 4);
  leute.forEach((p, i) => d.set([p.x, p.y, p.z, p.yaw, p.ph, p.gross, p.breit, p.merkmale, zahl(p.hemd), zahl(p.hose), zahl(p.haut), zahl(p.haar), p.halt, p.tanz, p.muster, zahl(p.schuh)], i * FEST_T * 4));
  return d;
}
