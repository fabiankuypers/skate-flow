import type { Tint } from '../kit';
import { lichtkegel, type Kegel } from '../weit/lichtbahnen';
import { SAMT_Z, baenke, moebel, samtOben } from '../../levels/opernmoebel';
import { rang } from '../weit/rang';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { LookTheme } from '../theme';
/** Abendsonne durch die offene Vorderseite: warmes Streiflicht auf Parkett und Marmor, kühle Schatten, dazwischen Kerzenlicht. */
export const OPER_THEME: LookTheme = {
  id: 'oper',
  msaaRetina: true,
  nachtdunst: 1.05,
  sun: { azimuthDeg: 204, elevationDeg: 21, color: '#ffc48c', intensity: 4.8 },
  sky: { zenith: '#3a618f', mid: '#a48fa0', horizon: '#f2ba7d', sunGlow: '#ffd9a0', ground: '#5a4538', foto: 'rose', hell: 0.5, ton: '#fff2e4', clouds: 0.32, light: 0.63 },
  fogDensity: 0.0022,
  bounce: 0.9,
  lampen: 1.7,
  exposure: 1,
  bild: { tag: 1.12, rein: 1.9, kontrast: 1.08, satt: 0.97, glanz: 0.07, fuss: 0.98, schatten: '#eef0ff', licht: '#fff6ea' },
  fenster: [0.52, 2.5], fensterNacht: [0.55, 1.55],
  nachtzonen: [[0, 0, 224, 112, 11.5]],
  surfaces: {
    parkett: { tint: '#8c6a4a', rough: 0.36, contrast: 1.15 },
    marmor: { nass: 0.5, tint: '#c9bca6', rough: 0.6, roughVar: 0.7, cells: 0.24, joints: [1.6, 1.6, 0.008], macro: 0.26, wear: 0.8 },
    marmorWand: { tint: '#ded3c0' },
    granit: { tint: '#6b504a' },
    messing: { rough: 0.2 },
  },
  level: { asphalt: { wall: 'marmorWand', surface: 'marmor' }, granite: { wall: 'granit', surface: 'granit' } },
  belag: { 'O-Parkett': 'parkett', 'O-Platz': 'marmor' },
  stoffe: (mat, tint, oben) => mat === 'stucco' ? 'marmorWand' : mat === 'cloth' ? (oben ? 'teppich' : 'samt') : mat === 'steel' ? (tint === gold ? 'messing' : 'guss') : mat === 'paint' ? 'lack' : mat === 'planks' ? 'dielen' : mat,
  fallback: 'marmorWand',
  cuts: () => [],
  dress,
  weit,
  leben,
  heights: [0, 52],
  schatten: [0, 0, 224, 264, 48],
};
import type { Kit, P3 } from '../kit';
import type { Buehne } from '../weit/leben';
import { schild } from './northside';
import { Frame, scale } from '../kit';
import { drehkoerper, einlage, kordel, kuebel, rosette, saeule, strahl } from '../weit/zierde';
import { stadt } from '../weit/stadt';
const gold = '#e3b765',
  creme = '#efe5d2',
  wein = '#7d1226',
  samt = '#3d0d1a',
  warm = '#ffc27a',
  tuerkis = '#47736d';
const ring = (x: number, y: number, z: number, r: number, n = 36) =>
  Array.from({ length: n + 1 }, (_, i): P3 => [x + r * Math.cos((i * 2 * Math.PI) / n), y, z + r * Math.sin((i * 2 * Math.PI) / n)]);
function saele(k: Kit) {
  // Die freien Bögen hängen wie eine Brücke: Masten auf den äußeren Säulen, Tragseile im Durchhang, an jedem Kapitell ein Hänger
  for (const z of [58, 122, 159]) {
    const xa = 40, xb = 184, mitte = (xa + xb) / 2, y = (x: number): number => 29.4 + 15 * ((x - mitte) / (xb - mitte)) ** 2;
    for (const x of [xa, xb]) {
      k.tube('steel', [[x, 28.1, z], [x, 36, z], [x, 45.4, z]], [0.52, 0.42, 0.26], 12, gold);
      for (const h of [28.5, 34, 40, 44.6]) k.tube('steel', [[x, h, z], [x, h + 0.36, z]], [0.72, 0.6], 12, '#8c6a34');
      k.tube('steel', [[x, 45.4, z], [x, 46.1, z], [x, 46.8, z], [x, 47.3, z]], [0.2, 0.52, 0.4, 0.04], 12, gold);
      const aus = x === xa ? 22 : 202;
      for (const v of [-0.7, 0.7]) k.tube('steel', [[x, 44.6, z + v * 0.4], [aus, 28.2, z + v]], 0.075, 6, '#3a3128');
    }
    for (const v of [-0.7, 0.7]) k.tube('steel', Array.from({ length: 33 }, (_, i): P3 => { const x = xa + ((xb - xa) * i) / 32; return [x, y(x), z + v]; }), 0.1, 6, '#3a3128');
    for (let x = xa + 9; x < xb; x += 9) for (const v of [-0.7, 0.7]) k.tube('steel', [[x, y(x), z + v], [x, 28.1, z + v]], 0.045, 5, '#3a3128', { shadow: false });
  }
  // Gerippte Säulen, vergoldete Kapitelle und Samtbögen bilden das Proszenium.
  for (const z of [58, 122, 159]) {
    for (let i = 0; i <= 10; i++) {
      const x = 22 + 18 * i;
      const rand = i < 2 || i > 8;
      if (rand || (z === 159 && i !== 5 && i % 2 === 0 && i !== 2)) {
        saeule(k, x, z, 5, 18.6, 0.82, creme, gold);
        k.lamp([x, 8, z + 1], warm, 54);
      }
      // Offene Bühnengasse für die Abfahrt vom Dach. Die Kamera folgt oberhalb des Fahrers.
      // Wo keine Säule im Weg stehen darf, trägt das hängende Gebälk flache Stichbögen auf kurzen Konsolen
      if (!rand && !(z === 159 && i !== 5 && i % 2 === 0)) {
        k.block('stucco', x, 21.5, z, 1.5, 2.5, 1.5, creme, 0, 'u');
        for (const [y, w] of [[21.36, 1.74], [21.2, 1.3], [21.06, 0.86]] as const) k.block('steel', x, y, z, w, 0.15, w, gold, 0, 'u');
        k.tube('steel', [[x, 21.06, z], [x, 20.9, z], [x, 20.66, z]], [0.3, 0.24, 0.03], 9, gold);
      }
      if (i === 10 || (z === 58 && (i === 6 || i === 7))) continue;
      const saeuleBei = (j: number): boolean => j < 2 || j > 8 || (z === 159 && j !== 5 && j % 2 === 0 && j !== 2), flach = !saeuleBei(i) || !saeuleBei(i + 1), FUSS = flach ? 21.6 : 18, STICH = flach ? 2 : 6;
      if (flach) for (const j of [i, i + 1]) if (saeuleBei(j)) {
        // Die Säule läuft als Pfeiler mit Spiegelfeld bis unter das Gebälk
        const px = 22 + 18 * j;
        k.block('stucco', px, 18.6, z, 1.7, 5.3, 1.7, creme, 0, 'u');
        for (const v of [-1, 1]) for (const [w, h, t, m] of [[1.1, 2.3, 0.03, 0], [0.86, 2.06, 0.05, 1]] as const) k.block(m ? 'cloth' : 'steel', px, 20.2 - h / 2, z + v * (0.85 + t / 2), w, h, t, m ? wein : gold, 0, '');
      }
      else k.tube('steel', [[x, 18.3, z], [x + 18, 18.3, z]], 0.06, 6, '#5d4a30');
      for (const v of [-1, 1]) {
        const a = Array.from(
          { length: 15 },
          (_, j): P3 => [x + 9 - 9 * Math.cos((j * Math.PI) / 14), FUSS + STICH * Math.sin((j * Math.PI) / 14), z + v * 0.63],
        );
        k.tube('stucco', a, 0.42, 8, creme);
        k.tube('steel', a.map(([u, h, w]): P3 => [u, h - 0.3, w + v * 0.2]), 0.17, 7, gold);
        k.tube('steel', a.map(([u, h, w]): P3 => [u, h + 0.34, w + v * 0.24]), 0.09, 6, gold);
        // Glühbirnen in Fassungen statt eines Leuchtstreifens
        for (let j = 1; j < 14; j++) {
          const [u, h, w] = a[j]!;
          k.tube('steel', [[u, h - 0.42, w + v * 0.2], [u, h - 0.56, w + v * 0.2]], 0.07, 6, gold, { shadow: false });
          k.tube('glow', [[u, h - 0.56, w + v * 0.2], [u, h - 0.64, w + v * 0.2], [u, h - 0.71, w + v * 0.2]], [0.07, 0.1, 0.03], 7, '#ffd9a0', { shadow: false });
        }
      }
      // Laibung: Der Bogen ist zwischen den Wulsten geschlossen, unten dunkle Kassetten zwischen Goldstegen, in jeder zweiten eine Rosette
      {
        const B = (j: number, tief: number): readonly [number, number] => { const w = (j * Math.PI) / 14; return [x + 9 - (9 - tief) * Math.cos(w), FUSS - 0.14 + (STICH - tief) * Math.sin(w)]; };
        const steg = (j0: number, j1: number, z0: number, z1: number, t: number, mat: 'steel' | 'dielen', c: Tint): void => {
          const [a0, b0] = B(j0, t), [a1, b1] = B(j1, t);
          k.quad(mat, [[a0, b0, z + z0], [a1, b1, z + z0], [a1, b1, z + z1], [a0, b0, z + z1]], c, [j0, z0], { shadow: false });
        };
        for (let j = 0; j < 14; j++) {
          steg(j, j + 1, -0.6, 0.6, -0.16, 'dielen', j % 2 ? '#3a2015' : '#2f1a11');
          for (const [z0, z1] of [[-0.6, -0.5], [-0.045, 0.045], [0.5, 0.6]] as const) steg(j, j + 1, z0, z1, -0.02, 'steel', gold);
          steg(j - 0.09, j + 0.09, -0.6, 0.6, -0.03, 'steel', gold);
          if (j % 2) for (const d of [-0.27, 0.27]) { const [a, b] = B(j + 0.5, -0.15), [c, e] = B(j + 0.5, 0.02); k.tube('steel', [[a, b, z + d], [c, e, z + d]], [0.13, 0.05], 8, '#e0b45c', { shadow: false }); }
        }
      }
      // Kassettendecke im Bogen: dunkles Holz, goldene Rippen
      k.block('dielen', x + 9, 23.2, z, 17.4, 0.7, 1.1, '#4a2b1c', 0, '');
      k.block(z === 159 ? 'stucco' : 'granit', x + 9, 24, z, 18, 4, 1.6, z === 159 ? creme : '#a8453f');
      // Gebälk: Architrav, Zahnschnitt, ausladendes Gesims
      for (const [y, h, d, m] of [[23.86, 0.3, 1.9, 0], [24.16, 0.16, 2.1, 1], [27.3, 0.3, 1.9, 0], [27.6, 0.18, 2.3, 1], [27.78, 0.34, 2.9, 0], [28.12, 0.1, 3.1, 1]] as const) k.block(m ? 'steel' : 'stucco', x + 9, y, z, 18, h, d, m ? gold : creme, 0, '');
      for (let j = 0; j < 30; j++) for (const v of [-1, 1]) k.block('stucco', x + 0.3 + j * 0.6, 27.36, z + v * 1.12, 0.3, 0.24, 0.3, creme, 0, '');
      // Vergoldete Medaillons und geraffte Borten auf dem roten Fries
      for (const v of [-1, 1]) {
        const zf = z + v * 0.92;
        k.tube('steel', Array.from({ length: 11 }, (_, j): P3 => [x + 1 + j * 1.6, 26.8 - 1.55 * Math.sin((j / 10) * Math.PI), zf]), 0.13, 6, gold, { shadow: false });
        k.tube('stucco', [[x + 9, 26.0, zf], [x + 9, 26.0, zf + v * 0.1], [x + 9, 26, zf + v * 0.24]], [0.66, 0.66, 0.3], 18, creme, { shadow: false });
        k.tube('steel', ring(x + 9, 26.0, zf + v * 0.08, 0.72, 16), 0.1, 6, gold, { shadow: false });
      }
      k.lamp([x + 9, 17, z], warm, 260, 22);
    }
  }
  for (const v of [-1, 1]) {
    const x = 112 + v * 87;
    for (const [i, z] of SAMT_Z.entries()) {
      const oben = samtOben(v, z + 4.4);
      wandfeld(k, v, x, z, oben, i);
    }
    for (let j = 0; j < 3; j++) {
      const a = 112 + v * (65.5 - 5 * j),
        y = 10 + 5 * j;
      rang(k, a, y, 91.5, [-v, 0, 0], 59, 16.6, warm);
      for (let z = 64; z < 121; z += 3.8) {
        if ((z > 75 && z < 91) || (z > 103 && z < 121)) continue;
        k.block('cloth', a + v * 4, y, z, 1.5, 0.67, 2.3, wein);
        k.block('cloth', a + v * 4.8, y + 0.26, z, 0.42, 1.26, 2.2, samt);
      }
    }
    // Bühnengassen und geraffter Vorhang.
    vorhang(k, v);
    for (let i = 0; i < 10; i++) {
      const a = 112 + v * (33 + i * 5);
      if ((a < 69 && a > 40) || (a > 143 && a < 173)) continue;
      k.block('planks', a, 5, 156, 4.7, 1.26, 1.5, '#814434');
      k.tube(
        'steel',
        [
          [a - 2.2, 8, 157],
          [a + 2.2, 8, 157],
        ],
        0.07,
        6,
        gold,
      );
      for (let j = -1; j <= 1; j++)
        k.tube(
          'cloth',
          [
            [a + j, 6.35, 157],
            [a + j, 7.72, 157],
            [a + j, 7.99, 157],
          ],
          [0.38, 0.49, 0.09],
          12,
          [samt, tuerkis, wein][j + 1],
        );
    }
  }
  // Samtsitze mit zusammenhängender, grindbarer Messinglehne.
  for(const {x,z} of baenke){
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*1.94;
      k.block('cloth',u,5.02,z,1.9,.68,1.65,wein);
      k.block('cloth',u,5.49,z+.66,1.91,.84,.32,'#a9324a');
      k.block('steel',u-.87,5.68,z,.14,.27,1.56,gold);
      const R=new Frame([u,5,z+.82],[0,0,1]);
      k.box('planks',R,-.88,.88,.1,1.2,0,.035,'#4b2517','b'); k.box('cloth',R,-.74,.74,.42,1.08,.035,.06,'#7d1d30','b'); for(const a of [-.76,.73])k.box('messing',R,a,a+.03,.4,1.1,.035,.066,gold,'b'); for(const y of [.4,1.07])k.box('messing',R,-.76,.76,y,y+.03,.035,.066,gold,'b');
      k.box('messing',R,-.09,.09,.2,.31,.035,.045,gold,'b'); k.tube('cloth',[[u-.9,6.17,z+.5],[u+.9,6.17,z+.5]],.13,8,'#a9324a');
    }
    k.block('steel',x,6.29,z+.66,11.64,.07,.35,gold);
  }
  for(const [art,x,z,w,d,h] of moebel){
    const y=z>210?0:5;
    k.block(art==='koffer'?'paint':art==='tisch'?'parkett':'stucco',x,y,z,w+.035,h+.012,d+.035,art==='koffer'?'#27253b':art==='tisch'?'#6a3b26':creme);
    if(art==='tisch')k.block('marmor',x,y+h-.05,z,w+.12,.07,d+.12,'#efe4d2');
    for(const v of [-1,1]){
      k.block('steel',x,y+h-.12,z+v*d*.51,w+.05,.08,.08,gold);
      if(art==='koffer'){
        for(const m of [-1,-.38,.38,1]){
          k.block('steel',x+m*(w*.5-.17),y,z,.13,h+.04,d+.12,'#c7c4c6');
        }
        k.block('steel',x,y+h*.45,z+v*d*.53,1.21,.17,.12,gold);
        k.block('paint',x+w*.29,y+.12,z+v*d*.52,.91,.42,.04,wein);
      }
      if(art==='tisch'){
        k.block('cloth',x+v*1.52,y+h+.02,z,.69,.012,d+.14,wein);
        k.tube('stucco',[[x+v*.9,y+h,z],[x+v*.9,y+h+.072,z]],.53,14,creme);
        k.tube('paint',[[x+v*.9,y+h+.08,z],[x+v*.9,y+h+.41,z]],[.16,.22],10,wein);
      }
    }
    if(art==='blumen'){
      k.block('dirt',x,y+h-.04,z,w-.3,.06,d-.37,'#5a4433');
      for(let j=0;j<w*1.3;j++){
        const a=x-w*.44+j*.7,b=z+Math.sin(j*8)*.4;
        k.fundus((['busch_d','bodendecker_a','calathea_a','busch_a','bodendecker_b'] as const)[j%5]!,[a,y+h-.05,b],{dreh:j*77,mass:[.7,.8,1.2,.55,.8][j%5]!});
      }
    }
  }
  // Einlegearbeiten im Parkett. Die Fahrfläche bleibt durchgehend frei.
  for(const x of [62,112,162]){
    k.block('cloth',x,5.004,103,6.4,.014,50,wein);
    for(const v of [-1,1]){k.block('cloth',x+v*2.9,5.012,103,.34,.012,50,'#b08a4a');k.block('cloth',x+v*2.45,5.012,103,.07,.012,50,'#b08a4a');}
    for(const v of [-1,1])k.tube('steel',[[x-3.2,5.02,103+v*25],[x+3.2,5.02,103+v*25]],.03,6,gold,{shadow:false});
  }
  for (const x of [65, 112, 159]) {
    // Kristalllüster an der Kette, darunter eine Marmorrosette im Parkett
    k.tube('steel', [[x, 29, 140], [x, 22, 140]], 0.07, 6, gold);
    k.fundus('Chandelier_03', [x, 23.2, 140], { mass: 7.4, immer: true, farbe: '#fff1d8' });
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; k.halo([x + Math.sin(a) * 2.7, 18.7, 140 + Math.cos(a) * 2.7], 0.9, '#ffcf8f', 0.8); }
    // Kristalle: je zwei kleine Funken dicht unter jeder Kerze, sonst schweben sie neben den Armen
    for (let i = 0; i < 24; i++) { const a = ((i >> 1) * Math.PI) / 6 + (i % 2 ? 0.03 : -0.025); k.halo([x + Math.sin(a) * 2.68, 18.42 - (i % 2) * 0.13, 140 + Math.cos(a) * 2.68], 0.1 + ((i * 7) % 5) * 0.02, i % 4 ? '#fff0c4' : '#dfeaff', 1.3 + ((i * 13) % 7) * 0.3); }
    k.halo([x, 18.4, 140], 8, warm, 0.22);
    k.lamp([x, 14, 140], warm, 640, 26);
    einlage(k, 'parkett', x, 5.006, 140, 0, 6.2, '#5f4430', 48);
    rosette(k, 'parkett', x, 5.012, 140, 5.7, 12, '#fff0c4', '#3f2a1a');
    einlage(k, 'messing', x, 5.013, 140, 6.2, 6.32, gold, 64);
    einlage(k, 'parkett', x, 5.006, 140, 6.32, 7.7, (j) => (j % 4 < 2 ? '#7a2420' : '#d9b983'), 96);
    einlage(k, 'messing', x, 5.013, 140, 7.7, 7.82, gold, 64);
  }
  k.block('planks', 112, 5, 34, 132, 0.036, 45, '#86583a');
  einlage(k, 'parkett', 112, 5.042, 34, 0, 20, '#a37c56', 72);
  for (const r of [18, 19.5, 20]) einlage(k, 'messing', 112, 5.048, 34, r, r + 0.07, gold, 72);
  // Bühnenrampe: warme Fußlichter entlang der vorderen Bühnenkante und Stern-Einlegearbeit
  for (let x = 52; x <= 172; x += 4.8) {
    k.block('steel', x, 5.02, 55.6, 0.7, 0.12, 0.32, gold);
    k.tube('glow', [[x, 5.12, 55.4], [x, 5.17, 55.3]], [0.12, 0.05], 8, warm, { shadow: false }); k.halo([x, 5.18, 55.2], 0.8, warm, 0.6); if (Math.round((x - 52) / 4.8) % 3 === 0) k.lamp([x, 5.5, 54.6], warm, 16);
  }
  rosette(k, 'parkett', 112, 5.052, 34, 17, 16, '#cfa873', '#6e4e35');
  // Kassettendecke unter dem Dachdeck: dunkle Felder, helle Balken, goldene Leisten und Rosetten
  k.block('dielen', 113, 29.72, 34, 178, 0.1, 28, '#4a2a1c', 0, 't');
  for (let i = 0; i <= 25; i++) k.block('stucco', 24 + i * 7.12, 29.3, 34, 0.7, 0.42, 28, creme, 0, 't');
  for (let j = 0; j <= 4; j++) { k.block('stucco', 113, 29.24, 20.35 + j * 6.82, 178, 0.48, 0.8, creme, 0, 't'); k.block('steel', 113, 29.2, 20.35 + j * 6.82, 178, 0.05, 0.16, gold, 0, 't'); }
  for (let i = 0; i < 25; i++) for (let j = 0; j < 4; j++) k.tube('steel', [[27.56 + i * 7.12, 29.72, 23.76 + j * 6.82], [27.56 + i * 7.12, 29.6, 23.76 + j * 6.82], [27.56 + i * 7.12, 29.5, 23.76 + j * 6.82]], [1.1, 0.8, 0.2], 10, gold, { shadow: false });
  // Im Schnürboden brennt das Arbeitslicht: warmer Boden, und die Pfeifen der Orgel bekommen Streiflicht
  for (let x = 60; x <= 164; x += 13) { k.lamp([x, 11.5, 32], '#ffb46a', k.nacht ? 170 : 70, 20); k.lamp([x, 10.5, 9.5], '#ffc07a', k.nacht ? 122 : 82, 13); }
  orgel(k);
  // Dunkle Bühnenflügel schließen die Lücke neben der Orgel
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const x = 112 + s * (84 + j * 0.6), z = 5 + j * 9; k.block('samt', x, 5, z, 0.2, 24, 8.4, '#5a1220', s * 14, ''); falten(k, x - s * 0.35, z, s); falten(k, x + s * 0.35, z, s, -1); }
  k.block('glow', 155.5, 5.02, 9, 13, 0.06, 8, warm);
  for (let i = 0; i < 3; i++) k.block('paint', 155.5, 5.1, 7 + i * 2, 9, 0.03, 0.35, wein);
}
/** Hauptvorhang, zur Seite gerafft: ein Tuch in tiefen Falten, in Hüfthöhe von einer Goldkordel gehalten. v = Seite. */
function vorhang(k: Kit, v: number) {
  const n = 84, H = [5.02, 5.3, 6.4, 7.8, 9.2, 10.4, 11, 11.6, 13, 15, 17.6, 20.4, 23.4] as const;
  // Innere Kante: unten halb offen, an der Kordel eng, nach oben weit in die Bühne
  const innen = (y: number): number => (y < 11 ? 69.5 - 4 * ((11 - y) / 6) ** 0.7 : 69.5 - 10.5 * Math.min(1, (y - 11) / 11) ** 0.62);
  const P = (j: number, y: number, d: number): P3 => {
    const u = j / n, eng = Math.exp(-(((y - 11) / 1.5) ** 2)), x0 = innen(y);
    return [112 + v * (x0 + (78 - x0) * u), y, 58 + d + (1 - 0.55 * eng) * (0.42 * Math.sin(j * 1.08 + 0.2 * Math.sin(y * 0.3)) + 0.16 * Math.sin(j * 0.41 + 1.1 + y * 0.05))];
  };
  for (let j = 0; j < n; j++) for (let i = 0; i + 1 < H.length; i++) for (const s of [-1, 1]) {
    const Q: [P3, P3, P3, P3] = [P(j, H[i]!, s * 0.03), P(j + 1, H[i]!, s * 0.03), P(j + 1, H[i + 1]!, s * 0.03), P(j, H[i + 1]!, s * 0.03)], tal = 0.74 + 0.26 * s * Math.sin(j * 1.08);
    k.quad(i ? 'cloth' : 'steel', s * v > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], i ? scale('#8d1a2c', tal) : gold, [j * 0.2, H[i]!]);
  }
  k.tube('steel', Array.from({ length: 25 }, (_, i): P3 => { const w = (i / 24) * Math.PI * 2; return [112 + v * (73.8 + 4.9 * Math.cos(w)), 11 - 0.35 * Math.sin((w + Math.PI) / 2) ** 2 + 0.2 * Math.cos(w), 58 + 0.62 * Math.sin(w)]; }), 0.13, 8, gold, { cap: false });
  for (const s of [-1, 1]) k.tube('steel', [[112 + v * 69.2, 10.8, 58 + s * 0.55], [112 + v * 69.1, 9.6, 58 + s * 0.6], [112 + v * 69.1, 8.9, 58 + s * 0.6]], [0.09, 0.14, 0.24], 9, gold);
}
/** Geraffte Gasse aus schwerem Samt: tiefe Falten, Goldborte unten, Schabracke oben. s = Seite (1 = Osten), Blick zur Bühne. */
function falten(k: Kit, x: number, z: number, s: number, um = 1) {
  const w = (s * 14 * Math.PI) / 180, n = 56, c = Math.cos(w), d = Math.sin(w), P = (j: number, y: number, t = 1): P3 => {
    const a = -4.1 + (8.2 * j) / n, q = t * (0.17 * Math.sin(j * 1.12) + 0.07 * Math.sin(j * 0.47 + s));
    return [x - um * s * (q + 0.1) * c + a * d, y, z + a * c + um * s * q * d];
  };
  for (let j = 0; j < n; j++) {
    const v = 0.72 + 0.28 * Math.sin(j * 1.12), seite = (y0: number, y1: number, f: string, mat: 'cloth' | 'steel', t = 1): void => { const Q: [P3, P3, P3, P3] = [P(j, y0, t), P(j + 1, y0, t), P(j + 1, y1, t), P(j, y1, t)]; k.quad(mat, s * um > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], scale(f, mat === 'cloth' ? v : 1), [j * 0.2, y0]); };
    seite(5.32, 26, '#8a1a2c', 'cloth'); seite(5.04, 5.32, gold, 'steel', 1.05); seite(24, 28.6 - 0.5 * Math.abs(Math.sin(j * 0.22)), '#6d1424', 'cloth', 1.9);
  }
}
/** Loge im Rahmen: gerechneter Raum mit Publikum, davor eine geschwungene Brüstung mit Samtpolster und Goldgirlande. */
function loge(k: Kit, F: Frame, y: number, y1: number, art: number) {
  k.poly('loge', [F.p(-3.12, y + 0.38, 0.52), F.p(2.92, y + 0.38, 0.52), F.p(2.92, y1 - 0.38, 0.52), F.p(-3.12, y1 - 0.38, 0.52)], [[0, 0], [6.04, 0], [6.04, y1 - y - 0.76], [0, y1 - y - 0.76]], [art, 1, 1], { shadow: false });
  const n = 14, d = (j: number): number => 0.56 + 0.36 * Math.sin((Math.PI * j) / n) ** 0.7, a = (j: number): number => -3.3 + (6.4 * j) / n;
  const bahn = (mat: 'stucco' | 'steel' | 'cloth', h0: number, h1: number, t0: number, t1: number, f: Tint): void => {
    for (let j = 0; j < n; j++) k.quad(mat, [F.p(a(j), h0, d(j) + t0), F.p(a(j + 1), h0, d(j + 1) + t0), F.p(a(j + 1), h1, d(j + 1) + t1), F.p(a(j), h1, d(j) + t1)], f, [j * 0.46, 0]);
  };
  bahn('stucco', y - 0.05, y + 0.18, -0.3, 0, creme);
  bahn('stucco', y + 0.18, y + 0.62, 0, 0.05, creme);
  bahn('stucco', y + 0.62, y + 1.06, 0.05, 0, creme);
  bahn('steel', y + 0.14, y + 0.22, 0.03, 0.05, gold);
  bahn('steel', y + 1.0, y + 1.09, 0.03, 0.05, gold);
  bahn('cloth', y + 1.09, y + 1.2, 0.06, 0.02, wein);
  bahn('cloth', y + 1.2, y + 1.21, 0.02, -0.4, wein);
  // Girlande: Bögen aus Goldperlen zwischen Rosetten
  for (let j = 0; j < 4; j++) {
    const j0 = 1 + j * 3, pt = (u: number): P3 => { const q = j0 + u * 3, i0 = Math.floor(q), w = q - i0; return F.p(a(q), y + 0.86 - 0.36 * Math.sin(Math.PI * u), d(i0) * (1 - w) + d(i0 + 1) * w + 0.08); };
    k.tube('steel', [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(pt), [0.025, 0.04, 0.055, 0.065, 0.055, 0.04, 0.025], 6, gold, { shadow: false });
    if (j) k.tube('steel', [F.p(a(j0), y + 0.88, d(j0)), F.p(a(j0), y + 0.88, d(j0) + 0.12)], [0.13, 0.05], 8, gold, { shadow: false });
  }
}
/** Seitenwand des Saals: Marmorsockel, Pilaster, gerahmte Felder mit Spiegel, Samt oder Bild, dazwischen Wandleuchter. */
function wandfeld(k: Kit, v: number, x: number, z: number, oben: number, i: number) {
  const F = new Frame([x - v * 0.5, 5, z], [-v, 0, 0]), h = oben - 5, tief = scale(creme, 0.82);
  k.block('stucco', x, 5, z, 1, h, 8.82, creme);
  // Außenseite zur Straße: Sockel, Pilaster, Bossenfugen, zwei Gesimse, dazwischen ein gerahmter Schaukasten oder ein hohes Fenster
  { const G = new Frame([x + v * 0.5, 5, z], [v, 0, 0]);
    k.box('granit', G, -4.41, 4.41, 0, 1.1, 0, 0.05, '#7d726a', 'b'); k.box('stucco', G, -4.41, 4.41, 1.1, 1.24, 0, 0.08, creme, 'b');
    for (const a of [-4.41, 3.61]) { k.box('stucco', G, a, a + 0.8, 1.24, 2.4, 0, 0.06, creme, 'b'); k.box('stucco', G, a, a + 0.8, 2.4, h - 1.5, 0, 0.26, creme, 'b'); k.box('stucco', G, a - (a < 0 ? 0 : 0.1), a + (a < 0 ? 0.9 : 0.8), h - 1.9, h - 1.5, 0, 0.4, creme, 'b'); }
    for (const y of [2.4, 3.6, 4.8]) k.box('stucco', G, -3.61, 3.61, y, y + 1.12, 0, 0.07, tief, 'b');
    for (const y of [6.1, h - 1.5]) { k.box('stucco', G, -4.41, 4.41, y, y + 0.4, 0, 0.42, creme, 'b'); k.box('stucco', G, -4.41, 4.41, y + 0.4, y + 0.55, 0, 0.62, creme, 'b'); }
    if (i % 2) { const S = new Frame([x + v * 0.5, 5.42, z], [v, 0, 0]); k.box('messing', S, -1.1, 1.1, 1.7, 4.9, 0.05, 0.2, gold, 'b'); k.box('lack', S, -0.98, 0.98, 1.82, 4.78, 0.2, 0.21, ['#5a1220', '#1d3a44'][(i >> 1) & 1]!, 'blrtu'); k.box('paint', S, -0.7, 0.7, 3.5, 4.4, 0.21, 0.215, '#d8b56e', 'blrtu'); for (let j = 0; j < 4; j++) k.box('paint', S, -0.6 + (j % 2) * 0.15, 0.6 - (j % 2) * 0.15, 2.2 + j * 0.28, 2.3 + j * 0.28, 0.21, 0.215, '#e9dcc0', 'blrtu'); k.lamp(S.p(0, 4.6, 1.3), warm, 12, 7); }
    for (let y = 7.4; y + 5 < h - 1.6; y += 7) { k.box('stucco', G, -1.5, 1.5, y - 0.3, y + 5, 0, 0.22, creme, 'b'); k.box(k.nacht && (i + y) % 3 < 1 ? 'glow' : 'dunkelglas', G, -1.12, 1.12, y + 0.1, y + 4.5, 0.22, 0.225, k.nacht && (i + y) % 3 < 1 ? '#a8713a' : '#54626b', 'blrtu'); for (const a of [-1.16, -0.03, 1.08]) k.box('paint', G, a, a + 0.08, y, y + 4.6, 0.22, 0.29, '#3b3230', 'b'); for (const q of [0.05, 1.6, 3.1, 4.5]) k.box('paint', G, -1.12, 1.12, y + q, y + q + 0.07, 0.22, 0.28, '#3b3230', 'b'); k.box('stucco', G, -1.75, 1.75, y + 5, y + 5.25, 0, 0.5, creme, 'b'); k.box('stucco', G, -1.7, 1.7, y - 0.5, y - 0.3, 0, 0.42, creme, 'b'); }
  }
  k.box('granit', F, -4.41, 4.41, 0, 1.25, 0, 0.5, '#8c6660', 'b');
  k.box('steel', F, -4.41, 4.41, 1.25, 1.33, 0, 0.56, gold, 'b');
  // Pilaster an der Fuge
  k.box('stucco', F, 3.75, 4.41, 1.33, h - 0.7, 0, 0.62, creme, 'b');
  for (const y of [1.4, h - 1.7]) k.box('steel', F, 3.68, 4.48, y, y + 0.42, 0, 0.74, gold, 'b');
  for (const a of [3.95, 4.21]) k.box('stucco', F, a - 0.03, a + 0.03, 2, h - 1.9, 0.6, 0.64, tief, 'b');
  // Gesims
  k.box('stucco', F, -4.41, 4.41, h - 0.7, h - 0.35, 0, 0.8, creme, 'b');
  k.box('steel', F, -4.41, 4.41, h - 0.35, h - 0.22, 0, 0.95, gold, 'b');
  k.box('stucco', F, -4.41, 4.41, h - 0.22, h, 0, 1.15, creme, 'b');
  for (let y = 1.9; y + 6.2 < h - 0.8; y += 7) {
    const y1 = y + 6.1, m = (y + y1) / 2, art = (i + Math.round(y)) % 3;
    // Rahmen in drei Stufen
    for (const [q, d, c] of [[0, 0.62, gold], [0.16, 0.55, creme], [0.3, 0.6, gold]] as const) {
      const w = q === 0.16 ? 0.14 : 0.08, l = q === 0.16 ? 'stucco' : 'steel';
      for (const y2 of [y + q, y1 - q - w]) k.box(l, F, -3.5 + q, 3.3 - q, y2, y2 + w, 0, d, c, 'b');
      for (const a of [-3.5 + q, 3.3 - q - w]) k.box(l, F, a, a + w, y + q, y1 - q, 0, d, c, 'b');
    }
    if (art !== 2) loge(k, F, y, y1, ((i * 7 + Math.round(y) * 3) % 23) / 23);
    else {
      // Gespannter Samt in weichen Falten, davor ein Bild
      const n = 28, P = (j: number, h2: number): P3 => F.p(-3.12 + (6.04 * j) / n, h2, 0.5 + 0.055 * Math.sin(j * 1.57));
      for (let j = 0; j < n; j++) k.quad('cloth', [P(j, y + 0.38), P(j + 1, y + 0.38), P(j + 1, y1 - 0.38), P(j, y1 - 0.38)], wein, [j * 0.22, 0]);
      k.fundus('fancy_picture_frame_02', F.p(-0.1, m, 0.62), { dreh: v > 0 ? -90 : 90, mass: 3.6 });
    }
    // Wandleuchter: Arm, zwei Kerzen
    const b = F.at(4.08, m, 0.62);
    k.tube('steel', [b.p(0, -0.7, 0.02), b.p(0, -0.1, 0.06), b.p(0, 0.5, 0.02)], [0.05, 0.17, 0.04], 8, gold);
    for (const s of [-1, 1]) {
      k.tube('steel', [b.p(0, -0.1, 0.08), b.p(s * 0.2, -0.3, 0.3), b.p(s * 0.34, -0.12, 0.42), b.p(s * 0.34, 0.05, 0.42)], 0.028, 6, gold, { shadow: false });
      k.tube('steel', [b.p(s * 0.34, 0.03, 0.42), b.p(s * 0.34, 0.08, 0.42)], 0.1, 8, gold, { shadow: false });
      k.tube('paint', [b.p(s * 0.34, 0.08, 0.42), b.p(s * 0.34, 0.36, 0.42)], 0.045, 7, '#f0e6cf', { shadow: false });
      k.tube('glow', [b.p(s * 0.34, 0.37, 0.42), b.p(s * 0.34, 0.45, 0.42), b.p(s * 0.34, 0.58, 0.42)], [0.03, 0.055, 0.005], 6, '#ffd08a', { shadow: false });
    }
    k.halo(b.p(0, 0.45, 0.46), 1.7, warm, 0.45);
    k.lamp(b.p(0, 0.4, 1.1), warm, 20);
  }
}
/** Orgelprospekt hinter der Bühne: Eichengehäuse mit Türmen, Zinnpfeifen mit Labium, Schleierwerk. */
function orgel(k: Kit) {
  const zinn = '#aea692', eiche = '#5a3420', F0 = new Frame([112, 5, 3.4], [0, 0, 1]);
  k.box('planks', F0, -82, 82, 0, 21, -1.2, 0, '#331c11', 'b');
  for (let i = 0; i < 15; i++) {
    const c = (i - 7) * 11, turm = i % 2 === 0, d = turm ? 1.15 : 0.35, h = turm ? 17.5 - Math.abs(i - 7) * 0.7 : 12.5, F = F0.at(c, 0, 0);
    // Unterbau mit Füllungen
    k.box('planks', F, -5.5, 5.5, 0, 3.1, 0, d + 0.35, eiche, 'b');
    for (const s of [-3.6, 0, 3.6]) { k.box('planks', F, s - 1.5, s + 1.5, 0.5, 2.6, 0, d + 0.42, scale(eiche, 0.75), 'b'); k.box('steel', F, s - 1.3, s + 1.3, 0.66, 0.71, 0, d + 0.46, gold, 'b'); k.box('steel', F, s - 1.3, s + 1.3, 2.39, 2.44, 0, d + 0.46, gold, 'b'); }
    k.box('planks', F, -5.6, 5.6, 3.1, 3.5, 0, d + 0.75, scale(eiche, 1.15), 'b'); k.box('steel', F, -5.6, 5.6, 3.5, 3.58, 0, d + 0.8, gold, 'b');
    // Pfeifen: in den Türmen zur Mitte hin länger, dazwischen in V-Form
    const n = turm ? 9 : 13, w = 10.4 / n;
    for (let j = 0; j < n; j++) {
      const q = Math.abs(j - (n - 1) / 2) / ((n - 1) / 2), l = (turm ? 1 - 0.32 * q : 0.62 + 0.36 * q) * (h - 4.2), a = -5.2 + w * (j + 0.5), r = w * 0.44, dd = d + (turm ? 0.55 * (1 - q * q) : 0), P = (y: number): P3 => F.p(a, y, dd);
      k.tube('lack', [P(3.6), P(4.5), P(4.62), P(3.6 + l)], [r * 0.3, r, r, r], 14, zinn);
      // Labium: dunkler Spalt mit aufgeworfenen Lippen
      k.box('dark', F, a - r * 0.55, a + r * 0.55, 4.72, 4.72 + r * 0.42, dd, dd + r + 0.015, '#0a0807', 'b');
      k.box('lack', F, a - r * 0.6, a + r * 0.6, 4.72 + r * 0.42, 4.72 + r * 1.5, dd, dd + r * 0.98, '#efe7d6', 'b');
      k.tube('dark', [P(3.6 + l), P(3.62 + l)], r * 0.86, 12, '#0a0807', { shadow: false });
    }
    // Wangen, Gesims, Bekrönung
    for (const s of [-5.5, 5.5]) k.box('planks', F, s - 0.22, s + 0.22, 3.5, h + 0.4, 0, d + 0.6, eiche, 'b');
    k.box('planks', F, -5.7, 5.7, h, h + 0.7, 0, d + 0.95, eiche, 'b'); k.box('steel', F, -5.8, 5.8, h + 0.7, h + 0.84, 0, d + 1.1, gold, 'b');
    for (let j = 0; j < 12; j++) { const a = -5 + j * 0.91; k.tube('steel', Array.from({ length: 9 }, (_, m): P3 => { const t = m * 0.6; return F.p(a + Math.cos(t) * 0.3 * (1 - m / 12), h - 0.45 + Math.sin(t) * 0.3 * (1 - m / 12), d + 0.5); }), 0.05, 5, gold, { shadow: false }); }
    if (turm && i % 4 === 0) k.fundus('gothic_statue', [112 + c, 5 + h + 0.84, 3.9], { mass: 1.6 });
    // Zinn als matter Lack: Reines Metall spiegelte nachts nur den blauen Himmel und nahm kein Lampenlicht an
    k.lamp([112 + c, turm ? 9 : 14, 7.5], warm, turm ? 34 : 30);
  }
}
function dress(k: Kit) {
  saele(k);
  for (const z of [94, 104]) {
    k.block('granit', 111, 5, z, 82, 0.02, 0.4, '#8a4a44');
    for (const d of [-0.2, 0.2]) k.block('steel', 111, 5, z + d, 82, 0.026, 0.05, gold);
  }
  // Zwei schmale Läufer weisen von den Koffern zur Messingkante am Treppenabsatz.
  for (const x of [88, 136]) {
    k.block('cloth', x, 5.012, 155.2, 1.45, 0.016, 9.6, wein);
    for (const u of [-0.62, 0.62]) k.block('paint', x + u, 5.03, 155.2, 0.062, 0.01, 9.6, gold);
  }
  for (let i = 0; i < 40; i++) {
    const z = 160 + i * 1.25,
      h = (210 - z) / 10;
    // Trittstufe mit Überstand, Setzstufe im Schatten
    const f = scale(creme, 0.86 + 0.1 * ((i * 7) % 5) / 5);
    k.quad('marmor', [[40.5, h - 0.001, z + 1.27], [183.5, h - 0.001, z + 1.27], [183.5, h - 0.001, z], [40.5, h - 0.001, z]], f, [i * 0.7, 0]);
    k.quad('marmorWand', [[40.5, h - 0.036, z + 1.27], [183.5, h - 0.036, z + 1.27], [183.5, h - 0.001, z + 1.27], [40.5, h - 0.001, z + 1.27]], '#fff6e6', [i * 0.7, 0]);
    k.quad('marmorWand', [[40.5, h - 0.134, z + 1.235], [183.5, h - 0.134, z + 1.235], [183.5, h - 0.034, z + 1.235], [40.5, h - 0.034, z + 1.235]], '#8f8474', [i * 0.7, 0], { shadow: false });
  }
  // Roter Läufer mit goldener Borte und Messingstangen, seitlich dunklere Wangen aus rotem Stein
  for (let i = 0; i < 40; i++) {
    const z = 160 + i * 1.25, h = (210 - z) / 10 + 0.006, y1 = h - 0.128;
    for (const [x, w, bund] of [[112, 9.6, 0.42], [70, 4.2, 0.24], [154, 4.2, 0.24]] as const) {
      const auf = (a: number, b: number, c: string, d: number): void => {
        k.quad('teppich', [[a, h + d, z + 1.285], [b, h + d, z + 1.285], [b, h + d, z], [a, h + d, z]], c, [a, z], { shadow: false });
        k.quad('teppich', [[a, y1, z + 1.29 + d], [b, y1, z + 1.29 + d], [b, h + d, z + 1.29 + d], [a, h + d, z + 1.29 + d]], scale(c, 0.82), [a, 0], { shadow: false });
      };
      auf(x - w / 2, x + w / 2, wein, 0);
      for (const s of [-1, 1]) auf(Math.min(x + s * (w / 2 - bund * 0.4), x + s * (w / 2 - bund)), Math.max(x + s * (w / 2 - bund * 0.4), x + s * (w / 2 - bund)), '#b08a4a', 0.002);
      if (i % 2 === 0) k.tube('messing', [[x - w / 2 - 0.12, y1 + 0.02, z + 1.31], [x + w / 2 + 0.12, y1 + 0.02, z + 1.31]], 0.014, 6, gold, { shadow: false });
    }
    for (const s of [-1, 1]) for (const [a, b, c] of [[66.2, 71.5, '#8d5a50'], [63.4, 66.2, '#d9c7a6'], [62.6, 63.4, '#7b4a42']] as const) k.quad('marmor', [[112 + (s > 0 ? a : -b), h, z + 1.272], [112 + (s > 0 ? b : -a), h, z + 1.272], [112 + (s > 0 ? b : -a), h, z], [112 + (s > 0 ? a : -b), h, z]], scale(c, 0.9 + 0.05 * (i % 3)), [i * 0.7, 0], { shadow: false });
  }
  // Platz: Bänder aus rotem und dunklem Stein gliedern die helle Fläche in Felder
  for (const z of [214, 262]) { k.block('marmor', 112, 0.007, z, 214, 0.004, 1.5, '#8d5a50', 0, 'ublrf'); for (const s of [-1, 1]) k.block('marmor', 112, 0.011, z + s * 1.05, 214, 0.004, 0.42, '#5b4a40', 0, 'ublrf'); }
  for (let x = 26; x <= 198; x += 21.5) if (Math.abs(x - 112) > 14) { k.block('marmor', x, 0.003, 238, 1.1, 0.004, 47, '#8d5a50', 0, 'ublrf'); for (const z of [226, 250]) { einlage(k, 'marmor', x, 0.013, z, 0, 1.9, '#5b4a40', 32); rosette(k, 'marmor', x, 0.018, z, 1.75, 8, '#efe0c4', '#8d5a50'); } }
  for (let i = 0; i < 9; i++) {
    const r = 16 * Math.cos((i * Math.PI) / 18),
      y = 30 + 19 * Math.sin((i * Math.PI) / 18);
    k.tube(
      'paint',
      [
        [108, y, 11],
        [108, 30 + 19 * Math.sin(((i + 1) * Math.PI) / 18), 11],
      ],
      [r, Math.max(0.1, 16 * Math.cos(((i + 1) * Math.PI) / 18))],
      36,
      i % 2 ? tuerkis : '#54857c',
    );
    k.tube('steel', ring(108, y, 11, r), 0.16, 6, gold);
  }
  for (let i = 0; i < 20; i++)
    k.tube(
      'steel',
      Array.from(
        { length: 12 },
        (_, j): P3 => [
          108 + 16.2 * Math.cos((i * Math.PI) / 10) * Math.cos((j * Math.PI) / 22),
          30 + 19.2 * Math.sin((j * Math.PI) / 22),
          11 + 16.2 * Math.sin((i * Math.PI) / 10) * Math.cos((j * Math.PI) / 22),
        ],
      ),
      0.23,
      6,
      gold,
    );
  // Die steinerne Fassung sitzt auf der fahrbaren Brunnenwand der Karte.
  drehkoerper(k, 'granit', 112, 240, [[5.72, 0.02], [5.72, 0.16], [5.6, 0.2], [5.42, 0.26], [5.36, 0.52], [5.3, 0.58], [5.24, 0.6], [5.22, 0.69], [4.86, 0.72], [4.7, 0.7], [4.66, 0.4]], '#cbb8ae', 64);
  einlage(k, 'wasser', 112, 0.6, 240, 0, 4.7, '#2b4a48', 64);
  // Schalenbrunnen: Balusterfuß, zwei Schalen, Zapfen
  drehkoerper(k, 'granit', 112, 240, [[1.5, 0.55], [1.5, 0.75], [1.2, 0.85], [0.55, 1.05], [0.42, 1.4], [0.62, 1.75], [0.4, 1.95], [0.9, 2.1], [2.2, 2.42], [2.5, 2.62], [2.44, 2.68], [2.2, 2.6], [0.4, 2.5]], '#b9a79d', 40);
  drehkoerper(k, 'granit', 112, 240, [[0.36, 2.45], [0.24, 2.9], [0.4, 3.2], [0.24, 3.4], [0.5, 3.5], [1.15, 3.72], [1.28, 3.84], [1.1, 3.82], [0.2, 3.72]], '#b9a79d', 32);
  drehkoerper(k, 'messing', 112, 240, [[0.2, 3.7], [0.3, 3.95], [0.16, 4.2], [0.24, 4.4], [0.02, 4.7]], gold, 18);
  einlage(k, 'wasser', 112, 2.63, 240, 0.3, 2.42, '#35524f', 40); einlage(k, 'wasser', 112, 3.83, 240, 0.2, 1.16, '#35524f', 28);
  for (let i = 0; i < 16; i++) strahl(k, [112 + Math.sin(i * 0.3927) * 2.44, 2.63, 240 + Math.cos(i * 0.3927) * 2.44], i * 0.3927, 0.02, 0.35, 0.16, 5);
  for (let i = 0; i < 24; i++) { const a = i * 0.2618, r = 2.5; for (let j = 0; j < 4; j++) { const y0 = 2.62 - j * 0.5, y1 = y0 - 0.5, w = 0.2, s = Math.sin(a), c = Math.cos(a), q = r + 0.05 * j; k.poly('fall', [[112 + s * q - c * w, y1, 240 + c * q + s * w], [112 + s * q + c * w, y1, 240 + c * q - s * w], [112 + s * q + c * w, y0, 240 + c * q - s * w], [112 + s * q - c * w, y0, 240 + c * q + s * w]], [[i, j * 0.5 + 0.5], [i + 0.4, j * 0.5 + 0.5], [i + 0.4, j * 0.5], [i, j * 0.5]], [1.15, 0.62 - j * 0.07, 1], { shadow: false }); } }
  for (let i = 0; i < 12; i++) strahl(k, [112 + Math.sin(i * 0.5236) * 4.3, 0.62, 240 + Math.cos(i * 0.5236) * 4.3], i * 0.5236 + Math.PI, 1.5, 2.6, 0.075);
  for (const v of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = 112 + v * (83 + i * 5),
        z = 244 + Math.sin(i) * 6;
      k.tube(
        'steel',
        [
          [x, 0.02, z],
          [x, 4, z],
        ],
        0.085,
        7,
        gold,
      );
      k.tube(
        'planks',
        [
          [x, 1.04, z],
          [x, 1.21, z],
        ],
        1.6,
        14,
        creme,
      );
      k.tube(
        'cloth',
        [
          [x, 3.54, z],
          [x, 4.7, z],
        ],
        [3.3, 0.14],
        12,
        i % 2 ? wein : '#ddd2bb',
      );
      for (const d of [-1, 1]) k.fundus('GreenChair_01', [x + d * 2, 0, z], { dreh: d * -90 });
    }
  // Platz-Ornamente: roter Teppichläufer vom Brunnen zur Freitreppe, goldene Fugen und Kandelaber am Platzrand
  k.block('cloth', 112, 0.008, 222, 9.6, 0.012, 23, wein);
  for (const s of [-1, 1]) k.block('paint', 112 + s * 4.5, 0.014, 222, 0.24, 0.01, 23, gold);
  einlage(k, 'marmor', 112, 0.006, 240, 5.8, 7.4, '#8f7a68', 72);
  // Spritzwasser hält den Stein rund um das Becken dunkel und nass
  einlage(k, 'granit', 112, 0.009, 240, 5.72, 6.95, (j) => (j % 3 ? '#574c46' : '#483f3b'), 72);
  einlage(k, 'marmor', 112, 0.006, 240, 7.4, 10.6, (j) => (j % 6 < 3 ? '#fff4e0' : '#a68c74'), 72);
  einlage(k, 'marmor', 112, 0.006, 240, 10.6, 12, '#7b2f2e', 72);
  for (const r of [7.4, 10.6, 12]) einlage(k, 'messing', 112, 0.012, 240, r - 0.04, r + 0.04, gold, 72);
  for (const x of [16, 56, 168, 208]) {
    k.block('marmor', x, 0.013, 236, 4.4, 0.006, 46, '#a68c74');
    for (const s of [-1, 1]) k.block('steel', x + s * 2.1, 0.016, 236, 0.08, 0.008, 46, gold);
  }
  // Kandelaber und Bäumchen am Rand der Treppe und des Platzes, Kordeln am Eingang
  for (const x of [4, 220]) for (const z of [218, 238, 256]) laterne(k, x, 0, z);
  for (const s of [-1, 1]) for (const z of [161.5, 173, 185, 197, 209]) laterne(k, 112 + s * 74, Math.min(5, (210 - z) / 10), z);
  for (const x of [8, 216]) for (const z of [214, 224, 231, 246, 251, 261]) kuebel(k, x, 0, z, 1.25, z % 2 ? 'baum' : 'kugel', x + z, '#a99d8b', 'putz', '#c9d6b8');
  for (const s of [-1, 1]) for (const z of [167, 179, 191, 203]) kuebel(k, 112 + s * 74, Math.min(5, (210 - z) / 10), z, 1.35, z % 4 === 3 ? 'baum' : 'kugel', z + s, '#a99d8b', 'putz', '#c9d6b8');
  for (const s of [-1, 1]) {
    for (const z of [211, 221, 231]) laterne(k, 112 + s * 7.5, 0, z);
    kordel(k, [112 + s * 6.1, 0, 212], [112 + s * 6.1, 0, 232], gold, wein);
    for (const [i, z] of [213.5, 218.5, 223.5, 228.5].entries()) kuebel(k, 112 + s * 7.5, 0, z, 1.3, i % 2 ? 'baum' : 'kugel', z + s, '#a99d8b', 'putz', '#c9d6b8');
  }
  for (const s of [-1, 1]) for (const [z, y] of [[62, 5], [100, 5], [118, 5]] as const) k.fundus('marble_bust_01', [112 + s * 84.4, y + 1.5, z], { mass: 2.2, dreh: -s * 90 });
  // Rampe von der Bühne in den Rang: Wange mit Messingkante und schlanke Säulen, damit sie nicht als Strich in der Luft liegt
  for (const x of [176, 183]) {
    const a = x < 180 ? -1 : 1, Y = (z: number): number => 5 + ((z - 27) / 35) * 5;
    k.poly('dielen', ((p: P3[]) => (a > 0 ? [...p].reverse() : p))([[x + a * 0.03, Y(29) - 0.28, 29], [x + a * 0.03, Y(62) - 0.5, 62], [x + a * 0.03, Y(62) + 0.02, 62], [x + a * 0.03, Y(29) + 0.02, 29]]), [[0, 0], [33, 0], [33, 0.5], [0, 0.3]], '#4a2417');
    k.tube('messing', [[x + a * 0.05, Y(28) - 0.02, 28], [x + a * 0.05, Y(62) - 0.02, 62]], 0.035, 8, gold);
    for (let z = 34; z < 62; z += 5.5) drehkoerper(k, 'messing', x - a * 0.25, z, [[0.17, 5], [0.17, 5.08], [0.08, 5.16], [0.055, 5.3], [0.05, Y(z) - 0.45], [0.09, Y(z) - 0.32], [0.14, Y(z) - 0.2]], gold, 12);
  }
  himmelOrtDress(k, 'oper');
}
/** Gusseiserner Kandelaber mit drei Kugeln. */
function laterne(k: Kit, x: number, y: number, z: number) {
  const eisen = '#3a433d';
  k.requisit(() => {
    k.block('granit', x, y - 0.3, z, 0.7, 0.75, 0.7, '#cbb8ae');
    drehkoerper(k, 'guss', x, z, [[0.3, 0.45], [0.3, 0.5], [0.27, 0.53], [0.275, 0.57], [0.22, 0.62], [0.165, 0.7], [0.15, 0.76], [0.175, 0.8], [0.175, 0.83], [0.15, 0.86], [0.165, 0.95], [0.16, 1.06], [0.115, 1.16], [0.1, 1.2], [0.125, 1.23], [0.125, 1.26], [0.09, 1.3], [0.082, 1.4], [0.068, 3.4], [0.11, 3.46], [0.12, 3.5], [0.06, 3.6], [0.05, 4.3]].map(([r, h]) => [r!, y + h!] as const), eisen, 20);
    for (const s of [-1, 1]) k.tube('guss', [[x, y + 3.45, z], [x + s * 0.4, y + 3.3, z], [x + s * 0.62, y + 3.55, z], [x + s * 0.62, y + 3.75, z]], 0.032, 6, eisen);
    for (const [d, h] of [[-0.62, 3.75], [0.62, 3.75], [0, 4.3]] as const) {
      k.tube('messing', [[x + d, y + h, z], [x + d, y + h + 0.07, z]], [0.07, 0.12], 10, gold);
      k.tube('glow', [[x + d, y + h + 0.06, z], [x + d, y + h + 0.13, z], [x + d, y + h + 0.26, z], [x + d, y + h + 0.38, z], [x + d, y + h + 0.44, z]], [0.1, 0.17, 0.21, 0.15, 0.02], 12, '#ffe0b0', { shadow: false });
    }
  });
  k.halo([x, y + 4.3, z], 2.6, warm, 0.4);
  k.lamp([x, y + 3.6, z], warm, k.nacht ? 92 : 34, k.nacht ? 15 : undefined);
}
function weit(k: Kit) {
  // Nachts bleibt die Arbeitsbeleuchtung über der Bühne an, sonst versinkt das Parkett im Schwarz
  if (k.nacht) for (const x of [66, 88, 110, 132, 154]) for (const z of [14, 31, 47]) k.lamp([x, 14, z], '#ffd2a2', 300, 24);
  // Geschnittene Hecke hinter der Balustrade des Vorplatzes
  for (const [f, l] of [[new Frame([224, 0, 174], [-1, 0, 0]), 90], [new Frame([0, 0, 264], [1, 0, 0]), 90], [new Frame([224, 0, 264], [0, 0, -1]), 224]] as const)
    for (let a = 1; a < l; a += 2.2) k.fundus('hecke', f.p(a, -0.05, -1.5), { dreh: (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI + (a % 3 > 1.5 ? 180 : 0), mass: [1.75, 1.25, 1.5], farbe: '#c9d6b8' });
  // Boulevard mit Altbauten: Sandstein, Zinkdächer, Platanen, dahinter die Stadt im Abenddunst
  stadt(k, { frei: [-12, -34, 236, 280], y: -0.02, seed: 11, farben: ['#e9dcc4', '#dcc8a2', '#f1eadc', '#d2bfa2', '#e0c9b6', '#cfcbc0'], stock: [4, 6], arten: ['altbau'], dach: ['mansarde'], dachfarbe: '#5d6871', tuerme: [0, 40, 110, 150, 420], turmfarben: ['#b9ab98', '#9aa4ab', '#c7b8a2'], baum: '#b6c69c', boden: '#6d675f', laterne: warm });
}
function leben(b: Buehne) {
  // Verfolger aus der Obermaschinerie auf die Bühne, dazu der Schein der Lüster
  lichtkegel(b, [[[74, 25, 14], [96, 5, 34], 3], [[96, 26, 10], [118, 5, 32], 3], [[128, 26, 10], [112, 5, 38], 3], [[150, 25, 14], [134, 5, 34], 3], [[84, 24, 58], [104, 5, 26], 4], [[140, 24, 58], [124, 5, 26], 4]], [0.34, 0.2, 0.09]);
  lichtkegel(b, [65, 112, 159].map((x): Kegel => [[x, 22, 140], [x, 5, 140], 9]), [0.3, 0.2, 0.1]);
  const s = schild(['OPERA'], 29, 4.1, { grund: samt, farbe: creme, leuchtet: true, px: 58 });
  s.position.set(112, 25.9, 160.2);
  b.group.add(s);
  for (const [x, text] of [[42, 'LA SKATA'], [182, 'FINALE']] as const) {
    const p = schild([text], 14, 2.4, { grund: wein, farbe: gold, leuchtet: true, px: 48 });
    p.position.set(x, 25.9, 160.2);
    b.group.add(p);
  }
  himmelOrtLeben(b, 'oper');
}
