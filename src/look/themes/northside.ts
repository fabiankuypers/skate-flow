/** src/look/themes/northside.ts: das leere Freibad bei Nacht: Fackeln am Beckenrand, türkise Kacheln, tausend Leute auf Rängen und Beckenrand. */
import { BODEN } from '../boden';
import { dickicht } from '../weit/dickicht';
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { NORTHSIDE as N, RUTSCHE, MOEBEL } from '../../levels/northside';
import type { BuiltLevel } from '../../levels/types';
import { drawText } from '../glyphs';
import { EAST, Frame, NORTH, scale, WEST, type Kit, type P3 } from '../kit';
import { kiosk, sitzbank, pflanzkasten, sonnensegel } from '../badBau';
import { wagen } from '../weit/leben';
import { lightChain, panel, stains } from '../ortBau';
import { fence, palm, trashCan, tuft } from '../parts';
import { bougainvillea } from '../tropenFlora';
import { einstieg, liege, schirm } from '../weit/strand';
import { stadt } from '../weit/stadt';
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

/** Liegewiese rund um das Bad: Terrassen, Flamingobecken, Hecken, große Bäume, dahinter die Straße der Küstenstadt. */
function viertel(k:Kit){
  for(const [x0,z0,x1,z1] of [[-28,-32,108,0],[-28,72,108,98],[-28,0,0,72],[80,0,108,72]] as const)
    k.quad('rasen',[[x0,-0.04,z1],[x1,-0.04,z1],[x1,-0.04,z0],[x0,-0.04,z0]],'#7c8547',[x0,-z1],{shadow:false});
  const platte=(x:number,z:number,a:number,b:number)=>panel(k,'gehplatten',x,z,a,b,-0.02,'#cdbd9f',{rim:'#b9ad97',rimMat:'concRaw',rimW:0.22});
  platte(-1,-8,81,-0.4); platte(-9.5,0,-0.4,72); platte(80.4,0,89.5,72); platte(30,72.4,50,97); platte(-9.5,72.4,30,79); platte(50,72.4,89.5,79);
  // Flamingobecken mit echtem Wasser
  const W={x0:15,z0:-29,x1:65,z1:-9.2};
  k.block('tileWall',(W.x0+W.x1)/2,-0.1,(W.z0+W.z1)/2,W.x1-W.x0+2.4,0.22,W.z1-W.z0+2.4,'#d8cdb6');
  k.block('tileWall',(W.x0+W.x1)/2,0.05,(W.z0+W.z1)/2,W.x1-W.x0+0.5,0.13,W.z1-W.z0+0.5,'#2f8f9c');
  k.quad('wasser',[[W.x0,0.19,W.z1],[W.x1,0.19,W.z1],[W.x1,0.19,W.z0],[W.x0,0.19,W.z0]],'#4fa9b8',[0,0],{shadow:false});
  for(const x of [20,60])einstieg(k,x,0.12,W.z1+0.1,180);
  for(const x of [25,33,47,55])for(let i=0;i<26;i++)k.tube('lack',[[x,0.23,W.z0+0.6+i*0.72],[x,0.23,W.z0+1.1+i*0.72]],0.07,7,i%4<2?'#c8362a':'#efe9dc');
  // Liegen und Schirme in lockeren Gruppen
  const tuch=['#c9573f','#2f7f8c','#e2b557','#e9e2d2','#54708f',null,null] as const, stoff=[['#e8dfca','#e8dfca'],['#2f7480','#ece4d2'],['#c65a3c','#ece4d2'],['#e0b04e','#ece4d2']] as const;
  let n=0;
  const gruppe=(x:number,z:number,dreh:number)=>{
    const h=(q:number)=>{const v=Math.sin((n+1)*q*12.9898)*43758.5;return v-Math.floor(v);}, r=dreh*Math.PI/180,c=Math.cos(r),q=Math.sin(r);
    for(const e of [-0.72,0.72]){n++;liege(k,x+c*e+q*h(3)*0.3,0,z-q*e+c*h(3)*0.3,dreh+(h(1)-0.5)*14,h(2)<0.3?6:28+h(2)*30,'#eceae2',h(4)<0.8?'#e6e2d6':'#8fb7bd',tuch[Math.floor(h(5)*tuch.length)]!);}
    const [a,b]=stoff[Math.floor(h(6)*4)]!; schirm(k,x-q*1.05,0,z-c*1.05,1.55,2.45,a,b,(h(7)-0.5)*0.3,h(8)*360,h(9)>0.16);
  };
  for(let i=0;i<13;i++)gruppe(3+i*6.1,-4.6,i%3===1?8:-4);
  for(let i=0;i<11;i++){gruppe(-5.2,4+i*6.2,90);gruppe(85.2,4+i*6.2,-90);}
  for(const x of [-20,-15,-21,96,102,99])for(const z of [30,41,66])gruppe(x+(z%7),z+x%5,x<0?70:-110);
  // Dichter Garten am Zaun wie in einem alten Küstenbad: Farne vorn, Büsche dahinter, Bäume in der Tiefe
  for(const [r,n] of [[[-28,-31,12,-17],601],[[68,-31,108,-17],602],[[-28,80,29,97],603],[[51,80,108,97],604],[[-28,0,-17,72],605],[[97,0,108,72],606]] as const)
    dickicht(k,r,-0.04,(x,z)=>Math.min(Math.max(-15-x,x-95,-15-z,z-79)+0.4,5),n,{abstand:2.9,min:0,dicht:0.78,baum:3,mass:1.45,ton:[0.94,1,0.78]});
  // Hecken und Bäume, drei Höhen
  for(let i=0;i<62;i++){
    const w=i%2?-31:97.2;
    for(const x of [-27+i*2.2])if(i%2===0||x<28||x>52)k.fundus('hecke',[x,-0.05,w],{dreh:i*90,mass:[1.75,1.35+0.14*(i%3),1.5],farbe:i%5?'#ffffff':'#e8f0d0'});
  }
  for(let i=0;i<56;i++)for(const x of [-26.8,106.8])k.fundus('hecke',[x,-0.05,-29+i*2.25],{dreh:90+i*180,mass:[1.75,1.3+0.16*((i*7)%3),1.5]});
  // baum_b ist licht und wirkt in dieser Größe wie schwebende Büschel, deshalb zweimal baum_a
  const baum=['baum_a','baum_a','baum_c','baum_d'] as const;
  ([[-22,-24],[-12,-20],[2,-22],[78,-22],[92,-17],[101,-26],[-21,-4],[-23,14],[-20,52],[-22,80],[-11,90],[6,86],[23,91],[58,91],[80,86],[93,91],[102,80],[103,55],[101,16],[103,-4],[97,36],[-23,36]] as const).forEach(([x,z],i)=>
    k.fundus(baum[i%4]!,[x,-0.05,z],{dreh:i*67,mass:i%4===1?1.75+0.09*(i%5):1.5+0.26*(i*7%4)}));
  for(let i=0;i<46;i++){const x=i%2?-24+((i*7.3)%14):92+((i*5.7)%13),z=-28+i*2.75;k.fundus((['busch_a','busch_b','busch_c','busch_d','farn_a'] as const)[i%5]!,[x,-0.05,z],{dreh:i*51,mass:0.9+0.14*(i%4)});}
  for(let i=0;i<30;i++)k.fundus((['busch_d','bodendecker_a','busch_b'] as const)[i%3]!,[i<15?-8+i*1.4:68+(i-15)*1.4,-0.05,-9.5-(i%3)*0.7],{dreh:i*80,mass:0.85});
  // Blühende Sträucher und Ziergras zwischen den Liegen, gleich hinter dem Zaun
  for(let i=0;i<12;i++){
    const x=4.9+i*6.1; if(Math.abs(x-27)<1.5||Math.abs(x-53)<1.5)continue;
    bougainvillea(k,[x,-0.02,-1.35],[x+2.3,-0.02,-1.35-(i%3)*0.25],1.15+0.2*(i%3),i*13+5);
    for(let j=0;j<5;j++)tuft(k,x-0.35+j*0.72,-0.02,-0.86-(j%2)*0.16,0.62+0.12*((i+j)%3),i*31+j,'grass');
  }
  for(let i=0;i<10;i++)for(const [x,e] of [[-1.35,-1],[81.35,1]] as const){
    const z=6.6+i*6.2; if(Math.abs(z-20)<1.6||Math.abs(z-50)<1.6||Math.abs(z-10)<1.2||Math.abs(z-58)<1.2)continue;
    bougainvillea(k,[x+e*0.2*(i%3),-0.02,z],[x,-0.02,z+2],1.1+0.2*(i%3),i*17+(e>0?90:40));
    for(let j=0;j<4;j++)tuft(k,x-e*0.45,-0.02,z-0.2+j*0.74,0.6+0.12*((i+j)%3),i*29+j+(e>0?200:0),'grass');
  }
  // Kleinkram an den Terrassen
  for(const [x,z,a] of [[-1.2,20,90],[-1.2,50,90],[81.2,10,-90],[81.2,58,-90],[27,-0.9,0],[53,-0.9,0]] as const){k.tube('lack',[[x,0,z],[x,1.55,z]],0.04,8,'#e9e4d8');k.fundus('lifebuoy',[x+Math.sin(a*Math.PI/180)*-0.1,1.0,z-Math.cos(a*Math.PI/180)*0.1],{dreh:a,mass:1.1,immer:true});}
  for(const [x,z] of [[8,-7.2],[70,-7.2],[-8.8,28],[88.8,36],[34,75],[46,75]] as const)k.fundus('planter_box_01',[x,0,z],{dreh:x*3,mass:1.1});
}

export function mitTurmrutsche(k: Kit, b: BuiltLevel): void {
  dress(k,b,true);
}
/** Fenster in der Mauer: tiefer Rahmen, Glas, Vorhänge, Sprossen und Sims. Nachts brennt in zwei von drei Licht. */
function fenster(k: Kit, f: Frame, a: number, n: number): void {
  const an = k.nacht && n % 3 > 0;
  k.box('dark', f, a - 0.74, a + 0.74, 1.96, 3.14, 0.03, 0.035, an ? '#8a5a2c' : '#131a1e', 'blrtu');
  if (an) k.box('glow', f, a - 0.3, a + 0.34, 2.02, 3.1, 0.035, 0.04, '#b98046', 'blrtu');
  else k.box('dunkelglas', f, a - 0.74, a + 0.74, 1.96, 3.14, 0.035, 0.042, '#4d5f68', 'blrtu');
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) k.box('cloth', f, a + s * (0.7 - j * 0.09) - 0.04, a + s * (0.7 - j * 0.09) + 0.04, 2, 3.1, 0.042, 0.055 + (j % 2) * 0.012, an ? '#a98a63' : '#7d8480', 'b');
  for (const [x0, x1, y0, y1] of [[-0.84, -0.72, 1.86, 3.24], [0.72, 0.84, 1.86, 3.24], [-0.72, 0.72, 3.12, 3.24], [-0.72, 0.72, 1.86, 1.98]] as const) k.box('paint', f, a + x0, a + x1, y0, y1, 0.02, 0.17, '#2c5e5c', 'b');
  k.box('paint', f, a - 0.03, a + 0.03, 1.98, 3.12, 0.04, 0.12, '#2c5e5c', 'b'); k.box('paint', f, a - 0.72, a + 0.72, 2.7, 2.75, 0.04, 0.11, '#2c5e5c', 'b');
  k.box('stucco', f, a - 0.95, a + 0.95, 1.74, 1.86, 0.02, 0.26, '#cfc7b2', 'b');
}

function dress(k: Kit, _b: BuiltLevel, rutsche=false): void {
  turm(k,rutsche); platz(k); viertel(k);
  // Aufgemalte Schriftzüge an der Rampenwand: Regen und Chlor laufen seit Jahren darüber
  for(const x of [24.5,55]){
    const f=new Frame([x,0,8.02],[0,0,1]);
    for(let i=0;i<9;i++){const w=0.5+((i*7)%5)*0.16,h=1.1+((i*3)%4)*0.32;k.decal(f,-4.2+i*1.02+((i*5)%3)*0.14,3.32-h,w,'leak',i%3===1?'#d9d2bd':'#8d8674',h,0.045);}
  }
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
    for (let a = 3; a < w - 2; a += 5.4) { if (Math.abs(x1 - a - N.tafel.x) < 2.6) continue; fenster(k, f, a, Math.round(a)); }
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
  // Mosaikwellen an der großen Turmwand, aus kleinen Fliesen gelegt
  for (let i = 0; i < 116; i++) {
    const x = 11 + i * 0.5, dach = Math.min(9.4, Math.max(0, 9.7 * (1 - (Math.abs(x - 40) - 4) / 26))) - 0.35;
    for (const [m, a, b, c] of [[4.5, 0.55, 0.9, '#e7ddc4'], [5.6, 0.7, 0.6, '#c9764a'], [6.5, 0.5, 0.45, '#e2b659'], [0.95, 0.3, 0.5, '#e7ddc4']] as const) { // Reihen kreuzen sich, jede steht etwas weiter vor
      const y0 = m + a * Math.sin(x * 0.42 + m), y1 = Math.min(dach, y0 + b);
      if (y1 - y0 > 0.12) k.block('tileWall', x + 0.25, y0, 8.02, 0.49, y1 - y0, 0.05 + b * 0.02 + m * 0.004, scale(c, 0.9 + 0.2 * ((i * 0.618) % 1)));
    }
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
  // Nachts leuchten die Becken von innen: runde Unterwasserstrahler in den Wänden, türkises Licht in der Schale
  if (k.nacht) for (const [r, y, n, kraft] of [[B, -1.35, 4, 46], [P, -0.55, 2, 21]] as const) for (let i = 0; i < n; i++) {
    const x = r.x0 + ((i + 0.5) * (r.x1 - r.x0)) / n;
    for (const z of [r.z0 + (r.z1 - r.z0) * 0.27, r.z0 + (r.z1 - r.z0) * 0.73]) k.lamp([x, y, z], '#46d8e6', kraft, 13);
  }
  // Fackeln
  for (const [x, z] of FACKELN) {
    k.tube('teak', [[x, 0, z], [x, FACKEL_H - 0.35, z]], 0.045, 7, '#6b4a2c'); k.tube('guss', [[x, FACKEL_H - 0.42, z], [x, FACKEL_H - 0.3, z], [x, FACKEL_H - 0.12, z], [x, FACKEL_H, z]], [0.05, 0.075, 0.11, 0.125], 14, '#4a4640', { cap: false }); k.tube('steel', [[x, FACKEL_H - 0.03, z], [x, FACKEL_H + 0.01, z]], 0.135, 16, '#8d7a55', { cap: false }); k.tube('glow', [[x, FACKEL_H - 0.08, z], [x, FACKEL_H - 0.02, z]], 0.115, 12, '#e8671c');
    k.lamp([x, FACKEL_H + 0.25, z], FEUER, k.nacht ? 34 : 5.5, k.nacht ? 10 : undefined); k.halo([x, FACKEL_H + 0.2, z], 1.5, FEUER, 0.5);
  }
  // Lichterketten vom Turm über das Becken und am Eingang
  const o = { gap: 1.1, power: k.nacht ? 26 : 0.9, every: 5, halo: 0.34 } as const;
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
  for(const x of [32,36,40,44,48]){
    k.block('paint',x,-2.994,26,0.12,0.013,11,'#1b477b');
    for(const z of [20.5,31.5])k.block('paint',x,-2.99,z,1.3,0.014,0.16,'#164580');
  }
  for(const [a,b,y,z] of [[10,36,0,9.7],[44,70,9.7,0]] as const)
    for(const h of [2.23,7.77])k.tube('paint',[[a,y+0.02,h],[b,z+0.02,h]],0.065,8,GOLD);
  for (let i = 0; i < 9; i++) { if (i < 2 || i > 6) palm(k, 4 + i * 9, 0, -11 - (i % 3) * 2, 11 + (i % 4), 'fan', 40 + i); if (i < 8) { palm(k, -11 - (i % 2) * 3, 0, 4 + i * 9, 10 + (i % 3), 'fan', 60 + i); palm(k, 91 + (i % 2) * 3, 0, 6 + i * 9, 10 + ((i * 2) % 4), 'fan', 80 + i); } }
  for (const x of [10, 24, 56, 72]) palm(k, x, 0, 81, 10 + (x % 3), 'fan', 100 + x);
}

/** Küstenstadt rund um das Bad: helle Fassaden mit Balkonen, dahinter Hochhäuser. */
function weit(k: Kit): void {
  stadt(k, {
    frei: [-28, -32, 108, 98], loch: [0, 0, 80, 72], y: -0.12, seed: 31, strasse: 14, farben: ['#d9cdb4', '#c98f6c', '#cfd6d4', '#b7a487', '#dcb98c'], stock: [2, 5], arten: ['loggia', 'altbau', 'loggia', 'beton'], dach: ['flach'],
    tuerme: [66, 40, 128, 60, 420], turmfarben: ['#a88b70', '#6e757d', '#b39d80', '#8a5f4a', '#5d7382'], boden: '#5f6163',
  });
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
    auto.position.set(i%2?-33.5:113.5,-0.2,z+0.5);auto.rotation.y=i%2?-Math.PI/2:Math.PI/2;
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
  nachtmond: 0.7, nachthimmel: 0.7,
  sun: { azimuthDeg: 215, elevationDeg: 41, color: '#fff1da', intensity: 5.6 },
  sky: { foto: 'quell', hell: 0.78, zenith: '#3a78c4', mid: '#86b4dc', horizon: '#cbdae4', sunGlow: '#fff0d2', ground: '#857a68', clouds: 0.12, light: 0.42 },
  fogDensity: 0.0026, nachtdunst: 1.35, bounce: 0.9, exposure: 0.98,
  bild: { tag: 1.12, rein: 1.2, kontrast: 1.08, satt: 1.04, glanz: 0.07, schatten: '#cfe0ff', licht: '#fffbf2' },
  surfaces: { rasen: { boden: BODEN.stadtgarten }, grass: { boden: BODEN.stadtgarten }, tileWall: { rough: 0.34, streaks: 0.45, macro: 0.2, contrast: 0.5 }, gehplatten: { nass: 0.5, tint: '#bfb5a0', contrast: 0.68, rough: 0.74, macro: 0.44, wear: 1, adern: [0.5, '#5d5d4a', 0.94] }, mosaik: { tint: '#8fc4c9' },
    paint: { tint: '#efe9dc', rough: 0.6, macro: 0.3, streaks: 0.9, contrast: 1 },
    concWall: { streaks: 1.25, joints: [2.4, 1.2, 0.016], macro: 0.3, sockel: [0, 0.9, 0.6, '#5d5a48'] }, concRaw: { streaks: 1.1 },
    // Kalkrand und Algen dort, wo jahrelang der Wasserspiegel stand, darunter Schlieren
    becken: { streaks: 1.1, macro: 0.4, farbe: /* glsl */ `
  { float r = -vLookP.y + ( mC.g - 0.5 ) * 0.16, w = smoothstep( 0.02, 0.1, 1.0 - abs( lkGn.y ) );
    a = mix( a, vec3( 0.13, 0.16, 0.11 ) * ( 0.7 + 0.8 * mC.r ), 0.62 * w * smoothstep( 0.24, 0.3, r ) * ( 1.0 - smoothstep( 0.42, 0.95, r ) ) );
    a = mix( a, vec3( 0.62, 0.62, 0.54 ), 0.55 * w * smoothstep( 0.17, 0.2, r ) * ( 1.0 - smoothstep( 0.24, 0.27, r ) ) );
    // Rollenspuren: Bögen, die schräg die Wand hinauf und wieder herunter führen, stellenweise verwischt
    float q = vLookP.x + vLookP.z * 0.93, e = 0.0, rr = - vLookP.y;
    for ( int i = 0; i < 3; i ++ ) { float f = float( i ), L = ( q * ( i == 1 ? - 1.0 : 1.0 ) + rr * ( 0.9 + 0.7 * f ) + 0.5 * sin( q * 0.31 + f * 2.0 ) ) / ( 2.3 + f * 1.3 ), d = abs( fract( L ) - 0.5 ) * ( 2.3 + f * 1.3 );
      e += ( 1.0 - smoothstep( 0.012, 0.04 + fwidth( d ), abs( d - 0.09 ) ) ) * min( 1.0, 0.03 / max( fwidth( d ), 0.01 ) ) * smoothstep( 0.5, 0.7, texture2D( lookNoise, vec2( floor( L ) * 0.37 + f * 0.2, q * 0.05 ) ).g ) * ( 0.35 + 0.8 * mC.a ); }
    a *= 1.0 - 0.5 * min( e, 1.0 ) * smoothstep( 0.1, 0.4, r );
    // Unter der Kante schlagen Bretter und Achsen an: kurze dunkle Schrammen, dicht an dicht
    float sch = texture2D( lookNoise, vec2( q * 0.9, r * 0.35 ) ).r * smoothstep( 0.42, 0.7, texture2D( lookNoise, vec2( q * 0.045, 0.3 ) ).g );
    a *= 1.0 - 0.6 * smoothstep( 0.36, 0.56, sch ) * smoothstep( 0.0, 0.06, r ) * ( 1.0 - smoothstep( 0.2, 0.75, r ) );
    rough = mix( rough, 0.8, 0.5 * min( e, 1.0 ) ); }` } },
  level: { concrete: { wall: 'concWall', surface: 'concFloor' }, slopeConcrete: { wall: 'concWall', surface: 'becken' }, plazaTile: { wall: 'concWall', surface: 'gehplatten' }, roofTar: { wall: 'concWall', surface: 'roofTar' } },
  fallback: 'concWall', cuts: () => [], dress, weit, leben, heights: [-3.2, 24], schatten: [-40, -45, 125, 115, 30],
};
