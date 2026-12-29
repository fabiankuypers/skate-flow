/** src/look/themes/northside.ts: das leere Freibad bei Nacht: Fackeln am Beckenrand, türkise Kacheln, tausend Leute auf Rängen und Beckenrand. */
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { NORTHSIDE as N, RUTSCHE, MOEBEL } from '../../levels/northside';
import type { BuiltLevel } from '../../levels/types';
import { drawText } from '../glyphs';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { kiosk, sitzbank, pflanzkasten, sonnensegel } from '../badBau';
import { wagen } from '../weit/leben';
import { lightChain, panel, stains } from '../ortBau';
import { fence, hedge, palm, streetLight, trashCan } from '../parts';
import type { LookTheme } from '../theme';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { Buehne } from '../weit/leben';

const TUERKIS = '#2fa7a6', CREME = '#e9dfc6', GOLD = '#d9a441', FEUER = '#ff9a3d';
/** Fackeln am Beckenrand und am Weg vom Tor: [x, z]. */
export const FACKELN: readonly (readonly [number, number])[] = [
  ...[12,20,28,36,44,52,60,68].map(x=>[x,1] as const),
  ...[15,23,31,39,47,55].flatMap(z=>[[1,z],[79,z]] as const),
  [34.2,62.6],[45.8,62.6],[62.5,62.6],[14,62.6],
];
const FACKEL_H = 2.1;

function turm(k: Kit, rutsche: boolean): void {
  const T = N.turm, mx = (T.x0 + T.x1) / 2;
  // Für Kaisers Frühstück ersetzt die Rutsche den vorstehenden Zehnmeterstand.
  if (!rutsche) {
    const y=9.4,z1=14.5,b=2.4;
    k.block('concRaw', mx, y, (T.z0 + z1) / 2, b * 2 + 0.6, 0.3, z1 - T.z0, '#e6ddc8', 0, '');
    k.block('paint', mx, y + 0.02, z1 + 0.012, b * 2 + 0.6, 0.26, 0.03, TUERKIS);
    for (const e of [-1, 1]) for (const h of [0.55, 1.05]) k.tube('galv', [[mx + e * (b + 0.2), y + 0.3 + h, T.z1 + 0.2], [mx + e * (b + 0.2), y + 0.3 + h, z1 - 1.2]], 0.03, 6, '#c9ccc6');
    for (const e of [-1, 1]) for (let z = T.z1 + 0.3; z < z1 - 1; z += 1.3) k.tube('galv', [[mx + e * (b + 0.2), y + 0.3, z], [mx + e * (b + 0.2), y + 1.35, z]], 0.025, 6, '#c9ccc6');
  }
  for (const e of [-1, 1]) k.tube('galv', [[mx + e * 0.3, 0, T.z1 + 0.06], [mx + e * 0.3, 9.6, T.z1 + 0.06]], 0.035, 7, '#c9ccc6');
  for (let y = 0.3; y < 9.4; y += 0.32) k.tube('galv', [[mx - 0.3, y, T.z1 + 0.06], [mx + 0.3, y, T.z1 + 0.06]], 0.02, 5, '#c9ccc6');
  const f = new Frame([T.x1, 0, T.z1], EAST), g = new Frame([T.x0, 0, T.z0], WEST);
  for (const w of [f, g]) for (const y of [1.2, 4.6, 8]) k.box('paint', w, 0, 4, y, y + 0.5, 0, 0.02, TUERKIS, 'b');
}

function platz(k:Kit){
  // Steinbänder um die Becken, rauer roter Klinker am Eingang, dunkle, nasse Rinnen.
  const feld=(x:number,z:number,a:number,b:number,f:string)=>panel(k,'tileWall',x,z,a,b,0,f,{rim:'#e5d3aa',rimMat:'paint',rimW:0.095});
  feld(22.5,12,57.5,14,'#547579'); feld(22.5,38,57.5,40,'#567678');
  for(const x of [22.5,56])feld(x,14,x+1.5,38,'#567678');
  for(const x of [59,72])feld(x,44,x+1,56,'#446670');
  for(const z of [43,56])feld(59,z,73,z+1,'#47707b');
  feld(6,39,14,55,'#39747b');feld(14,44,37,53,'#bf7953');feld(42,44,54,53,'#c18356');
  feld(37,44,42,63.95,'#6f9289');feld(7,55,34,61,'#87806e');feld(44,55,55,64,'#887760');
  feld(0,8.2,22,12,'#8e7965');feld(58,8.2,80,12,'#8e7965');
  for(const [x,z,a,b] of [[6.2,18,10,33],[19,14,22,23],[61.5,13,65.6,23.5],[63,28,65.9,38],[28,45,36.8,49],[47.6,49.5,53.8,52.4]] as const)
    panel(k,'grass',x,z,a,b,0.008,'#92a955',{rim:'#a79d78',rimMat:'concRaw',rimW:0.28});
  for(const z of [40.25,43.85,54.86]){
    panel(k,'dark',7,z,57,z+0.14,0.005,'#333633');
    for(let i=7;i<57;i+=0.19)k.block('galv',i,0.012,z+0.07,0.035,0.009,0.14,'#999577');
  }
  for(const [id,x,z,a,b,h] of MOEBEL){
    if(id.startsWith('BANK'))sitzbank(k,x,z,a,b,h,'#b06736');
    if(id.startsWith('GRUEN'))pflanzkasten(k,x,z,a,b,h);
    if(id==='KIOSK')kiosk(k,x,z,a,b,h);
    if(id==='THEKE')k.block('planks',(x+a)/2,h,(z+b)/2,a-x,0.03,b-z,'#db9247');
    if(id==='LIEGE')for(let j=0;j<4;j++)k.block('paint',(a+x)/2,0.14*j+0.03,(b+z)/2,a-x+0.08,0.094,b-z+0.08,j%2?'#ee632c':'#f9e7ad');
  }
  for(const x of [31,35,45,49]){
    k.block('paint',x,0.53,13.14,1.15,0.13,1.15,'#174973');
    k.block('paint',x,0.66,13.14,1.1,0.024,1.1,'#fff2d6');
  }
  for(const x of [33,36,44,47])for(let i=0;i<40;i++) k.tube('paint',[[x,-2.91,21+i/4],[x,-2.91,21.21+i/4]],0.081,7,i%8<4?'#f63b1c':'#ffffe8');
  for(const [x,z,a,b,c] of [[8.9,18,20.75,22,'#cd4022'],[63.35,14,71.25,22,'#ffb433'],[63.9,29.4,71.1,36.8,'#008587'],[17.3,56.5,28.8,62.1,'#ed803c'],[47.5,50.2,53.4,61.35,'#157887']] as const)
    sonnensegel(k,x,z,a,b,c);
  const pts=RUTSCHE.map(([x,z,y]):P3=>[x!,y!-0.49,z!]);
  k.tube('paint',pts,0.462,14,'#f8a52a',{cap:false});
  for(let i=4;i<pts.length;i+=7){
    const [x,y,z]=pts[i]!;
    k.tube('steel',[[x,0,z],[x,y-0.42,z]],0.106,7,'#28485b');
    k.tube('paint',[pts[i-1]!,pts[i]!],0.474,14,'#ffe9b9');
  }
  for(const x of [15,43])for(const z of [46.6,47.9]){
    const y=x===15?1.03:1.05;
    k.tube('paint',[[x+1,y/4+0.025,z-0.48],[x+2.2,0.55*y+0.025,z],[x+1,y/4+0.025,z+0.48]],0.074,6,'#ffe58f');
  }
  // Die hohe Verbindung ist über der trockenen Strecke frei unterfahrbar.
  for(const z of [31,36,49,56,63]){
    for(const x of [76.28,79.7])k.block('concRaw',x,0,z,0.43,2.2,0.53,'#426467');
    k.block('paint',78,2.01,z,4.05,0.23,0.59,'#dd8132');
  }
  for(const z of [54,59,63])for(const x of [0.4,5.6])k.block('concRaw',x,0,z,0.56,2.8,0.6,'#467171');
  // Wartelinie und eingelassene Pfeile auf der trockenen Strecke.
  for(const x of [31,35])k.tube('paint',[[x,0.019,41.45],[x,0.019,42.55]],0.039,6,CREME);
  for(const x of [30,35,45,50])for(const z of [11,43]){
    const a=z===43?1:-1;
    k.tube('paint',[[x-a*0.55,0.02,z-0.42],[x+a*0.42,0.02,z],[x-a*0.55,0.02,z+0.42]],0.049,7,'#ffd344');
  }
}

function viertel(k:Kit){
  for(const [x,z,a,b] of [[-25,-18,107,-8],[-25,80,107,90],[-20,-8,-10,80],[90,-8,100,80]] as const){
    panel(k,'asphalt',x,z,a,b,-0.03,'#464857');
    for(let i=0;i<(a-x>b-z?a-x:b-z)-3;i+=6) {
      const quer=a-x>b-z;
      k.block('paint',quer?x+i+1.5:x+5,-0.02,quer?z+5:z+i+1.5,quer?3:0.14,0.01,quer?0.14:3,'#e1c978');
    }
  }
  for(const x of [-9,80]){
    panel(k,'asphalt',x,0,x+9,72,-0.03,'#666870');
    for(let i=0;i<24;i++)k.block('paint',x+4.5,-0.015,i*3,5.9,0.02,0.09,'#f9ebce');
  }
  for(const z of [-3,74])for(const x of [0,46])hedge(k,new Frame([x,0,z],SOUTH),0,34,1.55,0,1.3,78+x);
  for(const x of [-23,104])for(let j=0;j<5;j++){
    const z=4+j*15,h=3.6+((j*7)%4),y=x<0?1:-1;
    if(j%2===0)k.block('steel',x,h+0.42,z,1.5,0.85,1.9,'#806856');
    k.block('stucco',x,0,z,6,h,12,['#d78557','#dae0bb','#467781','#b99c76','#7b5361'][j]!);
    k.block('roofTar',x,h,z,6.6,0.47,12.5,'#534239');
    k.block('paint',x+y*3.1,0.18,z,0.25,0.56,12,'#64473f');
    k.block('planks',x+y*3.07,0,z-2,0.27,2.8,1.72,'#7b543f');
    for(let i=-4;i<=4;i+=2)k.block('glass',x+y*3,1.3,z+i,0.13,1.55,1.4,'#224144');
    k.block('paint',x+3.45*y,2.95,z,1.1,0.28,11,'#eb8747');
  }
  for(const z of [-22,94])for(const x of [4,27,62,81]){
    if(z<0&&(x===27||x===62))continue; // hier sitzt der Flamingo (weit/wahrzeichen/northside.ts)
    k.block('brick',x,0,z,16,4.6,6,'#aa7263');
    k.block('roofTar',x,4.6,z,16.3,0.27,6.4,'#534744');
    for(let i=-6;i<7;i+=3)k.block('glass',x+i,0.87,z+(z<0?3:-3),2.5,2.6,0.16,'#275468');
  }
}

export function mitTurmrutsche(k: Kit, b: BuiltLevel): void {
  dress(k,b,true);
}
function dress(k: Kit, _b: BuiltLevel, rutsche=false): void {
  turm(k,rutsche); platz(k); viertel(k);
  // Ein heller Betonsockel folgt dem Metallprofil der eingefassten Rasenstücke.
  for (const r of _b.rails) if (r.id.startsWith('N-SAUM') || r.id === 'N-SUEDRINNE') {
    k.tube('concRaw', r.points.map(({ x, z }) => [x, 0.014, z] as P3), 0.096, 8, '#c2ac82');
  }
  // Beckenrand: türkiser Fries und helle Randsteine
  const B = N.becken, P = N.kinder;
  for (const [r, w] of [[B, 0.7], [P, 0.45]] as const) for (const [x0, z0, x1, z1] of [[r.x0 + 5, r.z0 - w - 0.35, r.x1 - 5, r.z0 - 0.35], [r.x0 + 5, r.z1 + 0.35, r.x1 - 5, r.z1 + w + 0.35], [r.x0 - w - 0.35, r.z0 + 5, r.x0 - 0.35, r.z1 - 5], [r.x1 + 0.35, r.z0 + 5, r.x1 + w + 0.35, r.z1 - 5]] as const) {
    if (x1 <= x0 || z1 <= z0) continue;
    k.quad('tileWall', [[x0, 0.012, z1], [x1, 0.012, z1], [x1, 0.012, z0], [x0, 0.012, z0]], TUERKIS, [x0, z0], { shadow: false });
  }
  // Tor: Sturz, zwei Pfeiler, gekachelter Sockel an beiden Häusern
  const T = N.tor, mitte = (T.x0 + T.x1) / 2;
  k.block('stucco', mitte, 3.8, 67, T.x1 - T.x0 + 1.2, 0.62, 5.2, CREME, 0, '');
  for (const x of [T.x0, T.x1]) { k.block('tileWall', x, 0, 64, 1.1, 4.4, 1.1, TUERKIS); k.block('paint', x, 4.4, 64, 1.5, 0.35, 1.5, GOLD); }
  for (const [x0, x1] of [[0, T.x0 - 0.6], [T.x1 + 0.6, 80]] as const) {
    const f = new Frame([x1, 0, 64], NORTH), w = x1 - x0;
    k.box('stucco', f, 0, w, 1.25, 4.62, 0, 0.03, CREME, 'b'); k.box('tileWall', f, 0, w, 0, 1.25, 0, 0.05, TUERKIS, 'b'); k.box('paint', f, 0, w, 1.25, 1.4, 0, 0.07, GOLD, 'b'); k.box('paint', f, -0.2, w + 0.2, 4.5, 4.9, 0, 0.25, TUERKIS, 'b');
    for (let a = 3; a < w - 2; a += 5.4) { if (Math.abs(x1 - a - N.tafel.x) < 2.6) continue; k.box('dark', f, a - 0.8, a + 0.8, 1.9, 3.2, 0.02, 0.05, '#17303a', 'b'); k.box('glow', f, a - 0.72, a + 0.72, 1.98, 3.12, 0.05, 0.06, '#ffcf87', 'b'); k.box('paint', f, a - 0.05, a + 0.05, 1.9, 3.2, 0.06, 0.09, CREME, 'b'); }
  }
  // Duschen: Kachelwand, Brausen, Rinne
  const D = N.duschen, w = new Frame([D.x, 0, D.z1], EAST), l = D.z1 - D.z0;
  k.box('tileWall', w, 0, l, 0, 2.8, 0, 0.03, '#e8efe9', 'b'); k.box('tileWall', w, 0, l, 1.1, 1.45, 0.03, 0.045, TUERKIS, 'b'); k.box('paint', w, -0.2, l + 0.2, 2.8, 2.95, -0.5, 0.15, TUERKIS, '');
  for (let a = 1.4; a < l; a += 2.2) {
    const q = (y: number, d: number): P3 => w.p(a, y, d);
    k.tube('galv', [q(0.95, 0.07), q(2.3, 0.07), q(2.42, 0.18), q(2.42, 0.42)], 0.018, 7, '#d8dbd6'); k.tube('galv', [q(2.42, 0.42), q(2.36, 0.42), q(2.33, 0.42)], [0.02, 0.05, 0.09], 12, '#d8dbd6'); k.tube('galv', [q(1.05, 0.05), q(1.05, 0.13)], 0.045, 10, '#c9502f');
  }
  k.quad('dark', [[D.x + 0.7, 0.014, D.z1], [D.x + 0.95, 0.014, D.z1], [D.x + 0.95, 0.014, D.z0], [D.x + 0.7, 0.014, D.z0]], '#26343a', [0, 0], { shadow: false });
  stains(k, D.x + 0.5, D.z0, D.x + 5, D.z1, 0.01, 9, 5, ['crack'], '#6f9a98'); stains(k, 4, 41, 76, 62, 0.01, 26, 9, ['crack', 'skid'], '#8a8372');
  // Verwitterte Streifen und Putzkanten an den Seiten der Sprungrampen.
  for(const x of [24,56])for(const y of [0.26,0.5,0.66])k.block('paint',x,y,8.026,22,0.095,0.05,y===0.5?'#fff5b8':'#126669');
  // Retro-Wellenmosaik und leuchtende Gold- und Korallenstreifen an der großen Turmwand
  for (let i = 0; i < 18; i++) {
    const x = 14 + i * 3.1, hMax = Math.max(0.8, 9.2 - Math.abs(x - 40) * 0.34);
    if (hMax > 2.2) {
      k.block('glow', x, 1.3 + (i % 3) * 0.25, 8.05, 2.2, 0.12, 0.04, i % 2 ? '#ff8a5c' : '#ffd86a');
      if (hMax > 4.6) k.block('paint', x, 3.8 + Math.sin(i * 0.7) * 0.4, 8.05, 2.6, 0.32, 0.04, i % 2 ? '#fff1d0' : '#157887');
    }
  }
  for (const s of [-1, 1]) k.block('glow', 40 + s * 4.1, 4.8, 8.06, 0.14, 9.2, 0.06, '#ffe28a');
  // Gestreifte Pool-Cabanas hinter dem Zaun im Westen und Osten
  for (const [x, z, yaw] of [[-4, 14, 90], [-4, 58, 90], [84, 14, -90], [84, 58, -90]] as const) {
    k.block('cloth', x, 0, z, 3.4, 2.4, 3.4, '#f7eedc');
    for (let j = 0; j < 6; j++) k.block('paint', x - 1.5 + j * 0.6, 2.45, z, 0.56, 0.35, 3.6, j % 2 ? '#ff5a4a' : '#fff6ea', yaw * 0);
    k.halo([x, 2.2, z], 2.2, '#ffd27a', 0.3);
  }
  himmelOrtDress(k, 'northside');
  for(const x of [11,33,48,55,74]){
    k.tube('steel',[[x,0,63.76],[x,4.2,63.76],[x,4.4,64]],0.07,8,'#34616b');
    for(const y of [0.5,2.3,4]) k.tube('galv',[[x,y,63.76],[x,y+0.07,63.76]],0.086,8,'#b3a793');
  }
  for(const x of [9,15,21,27,51,57,63,69]){
    k.block('paint',x,4.61,70.3,2.4,0.018,0.12,'#d3a854');
    k.block('paint',x,4.61,65.81,2.4,0.018,0.12,'#d3a854');
  }
  // Fackeln
  for (const [x, z] of FACKELN) {
    k.tube('teak', [[x, 0, z], [x, FACKEL_H - 0.35, z]], 0.045, 7, '#6b4a2c'); k.tube('steel', [[x, FACKEL_H - 0.4, z], [x, FACKEL_H - 0.05, z]], [0.07, 0.15], 9, '#3a3632');
    k.lamp([x, FACKEL_H + 0.25, z], FEUER, 5.5); k.halo([x, FACKEL_H + 0.2, z], 1.5, FEUER, 0.5);
  }
  // Lichterketten vom Turm über das Becken und am Eingang
  const o = { gap: 1.1, power: 0.9, every: 4, halo: 0.34 } as const;
  for (const [x, z] of [[8, 39], [66, 39], [8, 18], [64, 12]] as const) { k.tube('steel', [[x, 0, z], [x, 6.4, z]], 0.07, 7, '#5d6a68'); lightChain(k, [40, 9.6, 8.4], [x, 6.3, z], 1.6, o); }
  lightChain(k, [8, 6.3, 39], [T.x0, 5.9, 64], 1.4, o); lightChain(k, [66, 6.3, 39], [T.x1, 5.9, 64], 1.4, o); lightChain(k, [6, 3.4, 40.5], [8, 6.3, 39], 1, o); lightChain(k, [6, 3.4, 53.5], [12, 4.8, 64], 0.7, o);
  // Bunte Wimpel wie bei einer Schwimmmeisterschaft, die Decks bleiben frei.
  for(const z of [1.1,62.8]) {
    const farben=['#fff5dc','#f05a3e','#ffc523','#00acb4'];
    for(let i=0;i<60;i++){
      const x=1+i*1.3, y=6.9-0.8*Math.sin(i*Math.PI/15);
      const p:P3=[x,y,z],q:P3=[x+1.3,6.9-0.8*Math.sin((i+1)*Math.PI/15),z];
      k.tube('steel',[p,q],0.014,5,CREME);
      const a:P3=[x+0.12,y-0.01,z],b:P3=[x+1.18,q[1]-0.01,z],c:P3=[x+0.69,y-1.11,z+0.23],d:P3=[x+0.58,y-1.1,z+0.23];
      k.quad('paint',z>30?[a,b,c,d]:[b,a,d,c],farben[i%4]!);
    }
    for(const x of [1,16.3,40,59.5,79])k.tube('steel',[[x,z>30?4.6:0,z],[x,7,z]],0.04,7,'#6f8788');
  }
  for(const x of [12,26,54,68])for(const z of [-3,74]){
    k.tube('steel',[[x,0,z],[x,12,z]],0.12,8,'#565963');
    k.block('dark',x,11.9,z,3.8,1.35,0.22,'#1f3546');
    for(let j=0;j<6;j++)for(const y of [12.26,11.64])k.block('glow',x-1.5+j*0.6,y,z+(z>30?-0.14:0.14),0.49,0.47,0.11,'#fff3ba');
  }
  // Sichtbare Sitzreihen, der obere Durchgang bleibt befahrbar.
  for(let i=0;i<3;i++)for(let j=0;j<9;j++){
    const x=68.65+i*1.93,z=22.45+j*0.88,y=i*0.55+1.1,farbe=(i+j)%3===0?'#fac149':'#cf4326';
    k.block('paint',x,y+0.02,z,0.96,0.055,0.81,farbe);
    k.block('paint',x+0.51,y+0.03,z,0.07,0.58,0.81,farbe);
  }
  // Tisch der Anmeldung
  const s = N.tisch;
  k.block('planks', s.x, 0.72, s.z, 2.2, 0.06, 0.8, '#a98455', 0, ''); for (const [x, z] of [[-1, -0.3], [1, -0.3], [-1, 0.3], [1, 0.3]] as const) k.tube('steel', [[s.x + x, 0, s.z + z], [s.x + x, 0.72, s.z + z]], 0.025, 6, '#5d6a68');
  k.block('paint', s.x + 0.65, 0.78, s.z + 0.1, 0.3, 0.05, 0.22, '#f2ead8', 8); k.block('paint', s.x - 0.75, 0.78, s.z - 0.12, 0.16, 0.12, 0.16, '#c9502f', 20);
  k.lamp([s.x + 1.7, 2.7, s.z + 0.6], '#ffd9a0', 4.5); k.tube('steel', [[s.x + 1.9, 0, s.z + 1], [s.x + 1.9, 2.9, s.z + 1], [s.x + 1.4, 3, s.z + 0.8]], 0.03, 6, '#3a3632'); k.tube('glow', [[s.x + 1.4, 3, s.z + 0.8], [s.x + 1.35, 2.86, s.z + 0.78]], [0.05, 0.1], 9, '#ffe9bf');
  // Duschen bekommen zwei Wandlampen
  for (const z of [43.5, 50.5]) { const lx = D.x + 0.24; k.tube('steel', [[D.x, 2.74, z], [lx, 2.74, z]], 0.018, 6, '#3a3632'); k.tube('steel', [[lx, 2.76, z], [lx, 2.68, z], [lx, 2.56, z]], [0.03, 0.07, 0.17], 14, '#2c6f6b'); k.tube('glow', [[lx, 2.6, z], [lx, 2.54, z]], [0.075, 0.05], 12, '#fff0cf'); k.lamp([D.x + 0.7, 2.5, z], '#ffe2b4', 4.2); }
  for (const [x, z] of [[12, 63], [47, 62.6], [10, 57], [78, 44]] as const) trashCan(k, x, 0, z);
  // Rundherum: Zaun, Palmen, Laternen und Häuser der Straße
  fence(k, [0, 0, 0.3], [80, 0, 0.3], 2.6); fence(k, [0.3, 0, 0], [0.3, 0, 72], 2.6); fence(k, [79.7, 0, 0], [79.7, 0, 72], 2.6);
  for(const [a,b,c,d] of [[-70,-70,150,0],[-70,72,150,150],[-70,0,0,72],[80,0,150,72]] as const)
    k.quad('asphalt',[[a,-0.05,d],[c,-0.05,d],[c,-0.05,b],[a,-0.05,b]],'#8a8a86',[0,0],{shadow:false});
  for(const x of [32,36,40,44,48]){
    k.block('paint',x,-2.994,26,0.12,0.013,11,'#1b477b');
    for(const z of [20.5,31.5])k.block('paint',x,-2.99,z,1.3,0.014,0.16,'#164580');
  }
  for(const [a,b,y,z] of [[10,36,0,9.7],[44,70,9.7,0]] as const)
    for(const h of [2.23,7.77])k.tube('paint',[[a,y+0.02,h],[b,z+0.02,h]],0.065,8,GOLD);
  for (let i = 0; i < 9; i++) { if (i < 2 || i > 6) palm(k, 4 + i * 9, 0, -4 - (i % 3) * 2, 11 + (i % 4), 'fan', 40 + i); if (i < 8) { palm(k, -4 - (i % 2) * 3, 0, 4 + i * 9, 10 + (i % 3), 'fan', 60 + i); palm(k, 84 + (i % 2) * 3, 0, 4 + i * 9, 10 + (i % 3), 'fan', 80 + i); } }
  for (const x of [10, 30, 50, 70]) streetLight(k, x, 0, 76, 7, 180);
  const haus = (f: Frame, w2: number, h: number, mat: 'facA' | 'facB' | 'facC', tint: string): void => {
    k.box(mat, f, -w2 / 2, w2 / 2, 0, h, -14, 0, tint, 'bu');
    k.box('concRaw', f, -w2 / 2 - 0.3, w2 / 2 + 0.3, h, h + 0.7, -14.2, 0.3, '#b8ab94', 'u');
    k.box('glow', f, -w2 / 2 + 1.2, w2 / 2 - 1.2, h - 0.45, h - 0.15, 0.06, 0.14, '#ffd9a0', 'b');
    for (let y = 3.2; y < h - 2; y += 3.6) for (let a = -w2 / 2 + 2.4; a < w2 / 2 - 1.6; a += 4.2) {
      if (((Math.round(a * 7 + y * 13) % 5) + 5) % 5 < 2) k.box('glow', f, a - 0.9, a + 0.9, y, y + 1.45, 0.05, 0.1, '#ffcf87', 'b');
    }
  };
  for (let i = 0; i < 7; i++) { haus(new Frame([-22 + i * 21, 0, -30], SOUTH), 19, 12 + ((i * 7) % 5) * 4, (['facA', 'facB', 'facC'] as const)[i % 3]!, ['#c9a98a', '#a9b4b4', '#d3bd98'][i % 3]!); haus(new Frame([-22 + i * 21, 0, 98], NORTH), 19, 11 + ((i * 5) % 4) * 4, (['facC', 'facA', 'facB'] as const)[i % 3]!, ['#d3bd98', '#c9a98a', '#a9b4b4'][i % 3]!); }
  for (let i = 0; i < 4; i++) { haus(new Frame([-28, 0, 2 + i * 24], EAST), 21, 12 + ((i * 3) % 4) * 4, 'facB', '#b9a48c'); haus(new Frame([110, 0, 2 + i * 24], WEST), 21, 14 + ((i * 5) % 4) * 3, 'facA', '#c4b199'); }
}

/** Schrift auf einer Leinwand als Fläche. */
export function schild(text: readonly string[], w: number, h: number, o: { grund: string | null; farbe: string; kontur?: string; leuchtet?: boolean; px?: number; wackelt?: number; groesse?: number }): Mesh {
  const c = document.createElement('canvas'), px = o.px ?? 128;
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  const g = c.getContext('2d')!;
  if (o.grund) { g.fillStyle = o.grund; g.fillRect(0, 0, c.width, c.height); }
  const zeile = c.height / text.length;
  text.forEach((t, i) => drawText(g, t, c.width / 2, zeile * (i + 0.5), { size: zeile * (o.groesse ?? 0.62), weight: 0.15, fill: o.farbe, ...(o.kontur ? { outline: [o.kontur, 0.05] as const } : {}), ...(o.wackelt ? { wobble: o.wackelt, round: true } : {}) }));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const m = o.leuchtet ? new MeshBasicMaterial({ map: t, transparent: !o.grund, toneMapped: false }) : new MeshStandardMaterial({ map: t, transparent: !o.grund, roughness: 0.85 });
  const n = new Mesh(new PlaneGeometry(w, h), m);
  if (!o.grund) n.renderOrder = 2;
  return n;
}

function leben(b: Buehne): void {
  // Leuchtschrift über dem Tor, innen und außen
  for (const e of [1, -1]) {
    const s = schild(['NORTHSIDE POOL'], 9.5, 0.99, { grund: null, farbe: '#ffe2a8', kontur: '#b5482a', leuchtet: true });
    s.position.set(40, 3.97, 67 + e * 3.1); s.rotation.y = e > 0 ? 0 : Math.PI;
    b.group.add(s);
  }
  for(const [text,x,y,z,w,h,yaw,farbe] of [
    ['SNACKS',59.8,2.98,57.72,3.98,0.42,Math.PI,'#cf4024'],
    ['NORTHSIDE',59.8,1.61,57.62,3.51,0.71,Math.PI,'#11464d'],
    ['ICE COLD',56.66,2.41,60.9,3.6,0.38,-Math.PI/2,'#ac3023'],
    ['10 M',40,9.52,14.54,1.38,0.25,0,'#136c72'],
    ['POOL CLUB',27,3.85,63.78,5.1,0.84,Math.PI,'#0e5e65'],
    ['NORTHSIDE',24.5,2.44,8.05,9,1.72,0,'#08616b'],
    ['POOL CLUB',55,2.44,8.05,9,1.72,0,'#08616b'],
  ] as const){
    const s=schild([text],w,h,{grund:farbe,farbe:'#ffe7bd',groesse:0.72});
    s.position.set(x,y,z);s.rotation.y=yaw;b.group.add(s);
  }
  for(const [i,z] of [5,11,26,38,41,53,65].entries()){
    const auto=b.stueck(k=>wagen(k,['#c54d35','#3c6685','#f7eedc','#38988c'][i%4]!,'kombi'));
    auto.position.set(i%2?-6:86,0,z+0.5);auto.rotation.y=i%2?-Math.PI/2:Math.PI/2;
  }
  // Flammen: drei gekreuzte weiche Lichtflecken je Fackel, langsam züngelnd, ohne Blitzen
  const n = FACKELN.length * 5, p = b.punkte(n, 0.62), c = new Color(), heiss = new Color('#ffd27a'), rot = new Color('#ff5a1c');
  b.jeBild((t) => {
    FACKELN.forEach(([x, z], i) => {
      for (let j = 0; j < 5; j++) {
        const k = i * 5 + j, u = (t * (0.9 + 0.2 * ((i * 7 + j) % 3)) + j / 5 + i * 0.37) % 1;
        p.pos[k * 3] = x + Math.sin(t * 3 + i * 2 + j) * 0.05 * (1 + u); p.pos[k * 3 + 1] = FACKEL_H + u * 0.55; p.pos[k * 3 + 2] = z + Math.cos(t * 2.6 + i + j * 2) * 0.05 * (1 + u);
        c.copy(heiss).lerp(rot, u).multiplyScalar(1.5 * (1 - u) * Math.min(1, u * 6));
        p.col[k * 3] = c.r; p.col[k * 3 + 1] = c.g; p.col[k * 3 + 2] = c.b;
      }
    });
    p.fertig();
  });
  // Lichtkegel der beiden Scheinwerfer am Turm
  for (const [x, z, zx, zz] of [[37.5, 9, 40, 60], [42.5, 9, 40, 48]] as const) {
    const l = Math.hypot(zx - x, zz - z, 9.4), g = new PlaneGeometry(2.5, l), m = new Mesh(g, new MeshBasicMaterial({ color: '#ffe9bf', transparent: true, opacity: 0.02, blending: AdditiveBlending, side: DoubleSide, depthWrite: false }));
    m.position.set((x + zx) / 2, 4.9, (z + zz) / 2); m.lookAt(zx, 0, zz); m.rotateX(Math.PI / 2);
    b.group.add(m);
  }
  himmelOrtLeben(b, 'northside');
}

export const NORTHSIDE_THEME: LookTheme = {
  id: 'northside', msaaRetina: true,
  sun: { azimuthDeg: 215, elevationDeg: 40, color: '#ffe4c2', intensity: 4.6 },
  sky: { zenith: '#4f86c6', mid: '#97bfe0', horizon: '#e3dccd', sunGlow: '#ffdca6', ground: '#9c8468', clouds: 0.12, light: 1.3 },
  fogDensity: 0.007, bounce: 1.25, exposure: 1,
  surfaces: { concSlope: { antiTile:false, tint: '#7cc6c4', joints: [1, 1, 0.02], rough: 0.5 }, sidewalk: { antiTile:false, macro:0, tint: '#a79883', joints: [0.8, 0.8, 0.012] } },
  level: { concrete: { wall: 'concWall', surface: 'concFloor' }, slopeConcrete: { wall: 'concSlope', surface: 'concSlope' }, plazaTile: { wall: 'concWall', surface: 'sidewalk' }, roofTar: { wall: 'concWall', surface: 'roofTar' } },
  fallback: 'concWall', cuts: () => [], dress, leben, heights: [-3.2, 24], schatten: [-40, -45, 125, 115, 30],
};
