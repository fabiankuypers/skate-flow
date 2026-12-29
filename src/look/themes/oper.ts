import { SAMT_Z, baenke, moebel, samtOben } from '../../levels/opernmoebel';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { LookTheme } from '../theme';
export const OPER_THEME: LookTheme = {
  id: 'oper',
  msaaRetina: true,
  sun: { azimuthDeg: 185, elevationDeg: 33, color: '#ffdb9c', intensity: 3.1 },
  sky: { zenith: '#422151', mid: '#df695e', horizon: '#ffd284', sunGlow: '#ffe5a2', ground: '#835348', clouds: 0.32, light: 1.04 },
  fogDensity: 0.003,
  bounce: 1.12,
  exposure: 1,
  surfaces: { concFloor: { tint: '#edc8a4', rough: 0.83, roughVar: 0.22, joints: [1.55, 1.55, 0.018], antiTile: false } },
  level: { asphalt: { wall: 'concWall', surface: 'concFloor' } },
  fallback: 'concWall',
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
const gold = '#e7a443',
  creme = '#ffebc1',
  wein = '#861234',
  samt = '#410f27',
  warm = '#ffcf79',
  tuerkis = '#359c9a';
const ring = (x: number, y: number, z: number, r: number, n = 36) =>
  Array.from({ length: n + 1 }, (_, i): P3 => [x + r * Math.cos((i * 2 * Math.PI) / n), y, z + r * Math.sin((i * 2 * Math.PI) / n)]);
function saele(k: Kit) {
  // Gerippte Säulen, vergoldete Kapitelle und Samtbögen bilden das Proszenium.
  for (const z of [58, 122, 159]) {
    for (let i = 0; i <= 10; i++) {
      const x = 22 + 18 * i;
      const rand = i < 2 || i > 8;
      if (rand || (z === 159 && i !== 5 && i % 2 === 0 && i !== 2)) {
        k.tube(
          'stucco',
          [
            [x, 5, z],
            [x, 6, z],
            [x, 6.45, z],
            [x, 18, z],
            [x, 18.55, z],
          ],
          [1.2, 1.2, 0.83, 0.68, 1.14],
          14,
          creme,
        );
        for (const h of [6.1, 17.4, 18.4])
          k.tube(
            'steel',
            [
              [x, h, z],
              [x, h + 0.24, z],
            ],
            1.15,
            14,
            gold,
          );
        k.lamp([x, 8, z + 1], warm, 54);
      }
      // Offene Bühnengasse für die Abfahrt vom Dach. Die Kamera folgt oberhalb des Fahrers.
      if (i === 10 || (z === 58 && (i === 6 || i === 7))) continue;
      for (const v of [-1, 1]) {
        const a = Array.from(
          { length: 15 },
          (_, j): P3 => [x + 9 - 9 * Math.cos((j * Math.PI) / 14), 18 + 6 * Math.sin((j * Math.PI) / 14), z + v * 0.63],
        );
        k.tube('steel', a, 0.48, 7, gold);
        k.tube(
          'glow',
          a.map(([u, h, w]) => [u, h - 0.51, w]),
          0.07,
          5,
          creme,
        );
      }
      k.block('cloth', x + 9, 24, z, 18, 4, 1.6, z === 159 ? creme : wein);
      for (const y of [24, 27.7]) k.block('steel', x + 9, y, z, 18, 0.38, 2.1, gold);
      // Vergoldete Medaillons und geraffte Borten auf dem roten Fries
      for (const v of [-1, 1]) {
        const zf = z + v * 0.92;
        k.tube('steel', Array.from({ length: 11 }, (_, j): P3 => [x + 1 + j * 1.6, 26.8 - 1.55 * Math.sin((j / 10) * Math.PI), zf]), 0.13, 6, gold, { shadow: false });
        k.tube('glow', [[x + 9, 26.0, zf], [x + 9, 26.0, zf + v * 0.18]], 0.52, 12, warm, { shadow: false });
        k.tube('steel', ring(x + 9, 26.0, zf + v * 0.08, 0.72, 16), 0.1, 6, gold, { shadow: false });
      }
      k.halo([x + 9, 23, z + 1], 3, warm, 0.6);
    }
  }
  for (const v of [-1, 1]) {
    const x = 112 + v * 87;
    for (const [i, z] of SAMT_Z.entries()) {
      const oben = samtOben(v, z + 4.4);
      k.block('stucco', x, 5, z, 1, oben - 5, 8.82, samt);
      k.block('cloth', x - v, 6, z, 1, Math.min(20, oben - 6), 7.8, i % 2 ? wein : '#690d31');
      k.block('steel', x - v * 1.6, 6, z - 4, 0.45, Math.min(21, oben - 6), 0.4, gold);
      for (const y of [9, 16, 23]) if (y + 1.6 < oben) k.block('glow', x - 1.6 * v, y, z, 0.32, 1.4, 0.48, creme);
    }
    for (let j = 0; j < 3; j++) {
      const a = 112 + v * (65.5 - 5 * j),
        y = 10 + 5 * j;
      k.block('cloth', a, y - 1.63, 91.5, 1.1, 1.65, 59, wein);
      for (const h of [-1.6, -0.39]) k.block('steel', a, y + h, 91.5, 1.25, 0.25, 59, gold);
      k.block('glow', a, y - 0.9, 91.5, 1.26, 0.085, 59, warm);
      for (let z = 64; z < 121; z += 3.8) {
        if ((z > 75 && z < 91) || (z > 103 && z < 121)) continue;
        k.block('paint', a + v * 4, y, z, 1.5, 0.67, 2.3, wein);
        k.block('cloth', a + v * 4.8, y + 0.26, z, 0.42, 1.26, 2.2, samt);
        k.tube(
          'steel',
          [
            [a, y - 0.88, z],
            [a - v * 0.74, y - 0.88, z],
          ],
          0.36,
          8,
          gold,
        );
      }
    }
    // Bühnengassen und geraffter Vorhang.
    for (let i = 0; i < 14; i++) {
      const a = 112 + v * (60 + i * 1.25);
      k.tube(
        'cloth',
        [
          [a, 5, 58],
          [a + v * 4, 11, 58],
          [a, 23, 58],
        ],
        [0.93, 0.77, 1.25],
        10,
        i % 2 ? '#b21e42' : wein,
      );
      k.tube(
        'steel',
        [
          [a + v * 4, 10.8, 58],
          [a + v * 4, 11.3, 58],
        ],
        0.82,
        9,
        gold,
      );
    }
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
          6,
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
    }
    k.block('steel',x,6.29,z+.66,11.64,.07,.35,gold);
  }
  for(const [art,x,z,w,d,h] of moebel){
    const y=z>210?0:5;
    k.block(art==='koffer'?'paint':art==='tisch'?'planks':'stucco',x,y,z,w+.035,h+.012,d+.035,art==='koffer'?'#27253b':art==='tisch'?'#a75134':creme);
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
        k.block('cloth',x+v*1.52,y+h,z,.69,.04,d,wein);
        k.tube('stucco',[[x+v*.9,y+h,z],[x+v*.9,y+h+.072,z]],.53,14,creme);
        k.tube('paint',[[x+v*.9,y+h+.08,z],[x+v*.9,y+h+.41,z]],[.16,.22],10,wein);
      }
    }
    if(art==='blumen'){
      k.block('planks',x,y+h,z,w-.3,.06,d-.37,'#285b55');
      for(let j=0;j<w*1.5;j++){
        const a=x-w*.44+j*.58,b=z+Math.sin(j*8)*.58;
        k.tube('paint',[[a,y+h,z],[a,y+h+.37,b],[a+.15,y+h+.63,b]],[.26,.45,.06],6,'#368268');
        k.tube('cloth',[[a,y+h+.39,b],[a,y+h+.68,b]],[.11,.26],7,[wein,creme,'#f0676d'][j%3]);
      }
    }
  }
  // Einlegearbeiten im Parkett. Die Fahrfläche bleibt durchgehend frei.
  for(const x of [62,112,162]){
    k.block('cloth',x,5.004,103,7,.009,50,wein);
    for(const v of [-1,1])k.block('paint',x+v*3.13,5.014,103,.13,.008,50,gold);
  }
  for (const x of [65, 112, 159]) {
    k.tube(
      'steel',
      [
        [x, 28, 140],
        [x, 20, 140],
      ],
      0.08,
      6,
      gold,
    );
    for (let i = 0; i < 3; i++) {
      const y = 16 + i * 1.64,
        r = 1.6 + i * 1.7;
      k.tube('steel', ring(x, y, 140, r), 0.14, 6, gold);
      for (const [a, , b] of ring(x, y, 140, r, 16).slice(1)) {
        k.tube(
          'glow',
          [
            [a, y - 0.78, b],
            [a, y + 0.78, b],
          ],
          [0.03, 0.22],
          6,
          creme,
        );
        k.tube(
          'steel',
          [
            [a, y, b],
            [x, 21, 140],
          ],
          0.035,
          4,
          gold,
        );
      }
    }
    k.halo([x, 17, 140], 10, warm, 0.38);
    k.lamp([x, 12, 140], warm, 110);
    for (const r of [6, 7, 9, 10]) k.tube('steel', ring(x, 5.02, 140, r), 0.061, 5, gold);
    for (let i = 0; i < 8; i++)
      k.block(
        'tileWall',
        x + 4.3 * Math.sin((i * Math.PI) / 4),
        5.008,
        140 + 4.3 * Math.cos((i * Math.PI) / 4),
        1.4,
        0.02,
        1.4,
        samt,
        i * 45,
      );
  }
  k.block('planks', 112, 5, 34, 132, 0.036, 45, '#c58148');
  k.tube(
    'planks',
    [
      [112, 5, 34],
      [112, 5.06, 34],
    ],
    20,
    60,
    '#a55230',
  );
  for (const r of [18, 19.5, 20]) k.tube('steel', ring(112, 5.06, 34, r, 60), 0.067, 6, gold);
  // Bühnenrampe: warme Fußlichter entlang der vorderen Bühnenkante und Stern-Einlegearbeit
  for (let x = 52; x <= 172; x += 4.8) {
    k.block('steel', x, 5.02, 55.6, 0.7, 0.12, 0.32, gold);
    k.block('glow', x, 5.08, 55.3, 0.5, 0.08, 0.14, warm);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    k.quad('paint', [[112, 5.07, 34], [112 + Math.cos(a - 0.12) * 14, 5.07, 34 + Math.sin(a - 0.12) * 14], [112 + Math.cos(a) * 18, 5.07, 34 + Math.sin(a) * 18], [112 + Math.cos(a + 0.12) * 14, 5.07, 34 + Math.sin(a + 0.12) * 14]], i % 2 ? gold : wein, [0, 0], { shadow: false });
  }
  for (let i = 0; i < 15; i++) {
    const x = 36 + i * 11;
    k.block('cloth', x, 5, 3, 10.95, 21, 1, i % 2 ? samt : wein);
    for (let j = 0; j < 6; j++) {
      const a = x - 4 + j * 1.6,
        h = 6 + 10 * Math.abs(Math.sin(0.21 * i + j * 0.25));
      k.tube(
        'steel',
        [
          [a, 5, 4],
          [a, 5 + h, 4],
        ],
        0.66,
        10,
        gold,
      );
      k.block('dark', a, 5 + h - 1, 4.65, 0.67, 0.4, 0.1, samt);
    }
  }
  k.block('glow', 155.5, 5.02, 9, 13, 0.06, 8, warm);
  for (let i = 0; i < 3; i++) k.block('paint', 155.5, 5.1, 7 + i * 2, 9, 0.03, 0.35, wein);
}
function dress(k: Kit) {
  saele(k);
  for (const z of [94, 104]) {
    k.block('steel', 111, 5, z, 82, 0.05, 0.22, samt);
    for (const d of [-0.08, 0.08]) k.block('steel', 111, 5.05, z + d, 82, 0.012, 0.036, gold);
  }
  // Zwei schmale Läufer weisen von den Koffern zur Messingkante am Treppenabsatz.
  for (const x of [88, 136]) {
    k.block('cloth', x, 5.012, 155.2, 1.45, 0.016, 9.6, wein);
    for (const u of [-0.62, 0.62]) k.block('paint', x + u, 5.03, 155.2, 0.062, 0.01, 9.6, gold);
  }
  for (let i = 0; i < 40; i++) {
    const z = 160 + i * 1.25,
      h = (210 - z) / 10;
    k.block('stucco', 112, h - 0.134, z + 0.625, 143, 0.133, 1.25, i % 2 ? '#efc998' : '#ffe6c0');
    k.block('steel', 112, h - 0.022, z + 1.23, 143, 0.033, 0.052, gold);
  }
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
      tuerkis,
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
  for(const [y,r,h] of [[.02,5.64,.13],[.15,5.34,.16],[.31,5.06,.17],[.48,4.91,.19],[.67,4.84,.06]]){
    k.tube('stucco',ring(112,y+h*.5,240,r,48),h*.63,8,'#b4a69e');
  }
  k.tube('paint',[[112,.61,240],[112,.64,240]],4.48,48,'#249ca7');
  for(const r of [2.4,3.5,4.32])k.tube('glow',ring(112,.654,240,r,48),.022,5,'#8de4e4');
  k.tube('stucco',[[112,.64,240],[112,.85,240],[112,.92,240],[112,1.42,240],[112,1.6,240],[112,1.74,240]],[1.68,1.68,1.2,.63,1.4,1.4],32,'#aaa09e');
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    k.tube(
      'glow',
      Array.from(
        { length: 15 },
        (_, j): P3 => [112 + Math.cos(a) * j * 0.29, 1.68 + Math.sin((j * Math.PI) / 14) * 2.6 - j * 0.075, 240 + Math.sin(a) * j * 0.29],
      ),
      0.051,
      5,
      '#93fffb',
    );
  }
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
        i % 2 ? wein : tuerkis,
      );
      for (const d of [-1, 1]) k.block('planks', x + d * 2, 0, z, 1, 0.65, 1, wein);
    }
  // Platz-Ornamente: roter Teppichläufer vom Brunnen zur Freitreppe, goldene Fugen und Kandelaber am Platzrand
  k.block('cloth', 112, 0.008, 222, 9.6, 0.012, 23, wein);
  for (const s of [-1, 1]) k.block('paint', 112 + s * 4.5, 0.014, 222, 0.24, 0.01, 23, gold);
  for (const r of [7.2, 9.4, 11.2]) k.tube('paint', ring(112, 0.016, 240, r, 48), 0.09, 5, r === 9.4 ? wein : gold, { shadow: false });
  for (const x of [16, 56, 168, 208]) {
    k.block('cloth', x, 0.008, 236, 4.4, 0.01, 46, wein);
    for (const s of [-1, 1]) k.block('paint', x + s * 2.1, 0.013, 236, 0.14, 0.01, 46, gold);
  }
  // Klassische Opernlaternen und Zypressen in Kübeln an den äußeren Ecken des Platzes
  for (const x of [4, 220]) for (const z of [218, 238, 256]) {
    k.tube('steel', [[x, 0, z], [x, 0.6, z], [x, 5.2, z]], [0.36, 0.22, 0.1], 10, '#27253b');
    k.tube('steel', [[x, 5.1, z], [x, 5.5, z]], [0.3, 0.12], 8, gold);
    k.tube('glow', [[x, 5.5, z], [x, 6.2, z]], [0.34, 0.34], 10, creme, { shadow: false });
    k.halo([x, 5.85, z], 2.8, warm, 0.45);
    k.lamp([x, 5.4, z], warm, 48);
  }
  himmelOrtDress(k, 'oper');
}
function weit(k: Kit) {
  k.block('dark', 112, -1, 132, 540, 0.95, 560, '#652e3b');
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      x = 112 + 210 * Math.cos(a),
      z = 132 + 210 * Math.sin(a),
      h = 19 + 42 * Math.sin(13 * i) ** 4;
    k.block('stucco', x, -3, z, 21, h, 22, i % 3 === 0 ? '#783c4c' : i % 2 ? '#592c46' : '#8f5557');
    k.block('steel', x, h - 3, z, 22.2, 0.9, 23.2, gold);
    if (i % 3 === 0) k.tube('paint', [[x, h - 2.2, z], [x, h + 4.5, z]], [8.5, 0.5], 12, '#3a6c74', { shadow: false });
    for (let j = 5; j < h - 4; j += 4) for (const d of [-1, 1]) k.block('glow', x, j, z + d * 11.1, 15, 0.78, 0.2, (i + j) % 5 === 0 ? '#ffd0a0' : warm);
  }
}
function leben(b: Buehne) {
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
