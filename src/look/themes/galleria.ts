/** Offene Ladenpassage unter den Messingbögen eines alten Lichtspielhauses. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawText } from '../glyphs';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from 'three';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { panel } from '../ortBau';
import { palm } from '../parts';
import type { LookTheme } from '../theme';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { Buehne } from '../weit/leben';
import { schild } from './northside';

const gold = '#d89d53',
  rosa = '#fa3575',
  blau = '#153044',
  sahne = '#ffe4b9',
  jade = '#286067',
  bronze = '#764637';
const zeilen = [
  [new Frame([0, 0, 0], SOUTH), 16, 8, 0],
  [new Frame([128, 0, 100], NORTH), 16, 8, Math.PI],
  [new Frame([0, 0, 100], EAST), 10, 10, Math.PI / 2],
  [new Frame([128, 0, 0], WEST), 10, 10, -Math.PI / 2],
] as const;
const laeden = [
  'VINYL',
  'CLUB 9',
  'PALMS',
  'GOLD',
  'LUNA',
  'ARCADE',
  'SUNDAE',
  'PIER',
  'STUDIO',
  'SOCKS',
  'GEMS',
  'RADIO',
  'PLAZA',
  'DISCO',
  'TAPES',
  'SODA',
];
function laden(k: Kit, f: Frame, w: number, i: number) {
  const c = [jade, '#a64254', '#245d79', '#76274b', '#882f24'][i % 5]!;
  for (const a of [1, w - 1]) {
    k.lamp(f.p(a, 3.8, 1.3), '#ffb877', 12);
    k.lamp(f.p(a, 8.6, 2.4), '#ffb077', 9);
    k.halo(f.p(a, 4.2, 0.27), 1.25, '#ffc28c', 0.32);
  }
  // Zum Hof offene Schaufenster. Rückseiten im Mauerwerk und verdeckte Regalböden entfallen.
  k.box('dark', f, 0, w, 0, 15, -5, -4.8, blau, 'blrtu');
  for (const [a, b] of [
    [0, 5],
    [6.5, 12],
  ] as const) {
    k.box('paint', f, 0, w, a, b, -4.75, -4.68, c, 'blrtu');
    for (let n = 0; n < 6; n++) {
      const x = (w * (n + 0.5)) / 6;
      k.box('glow', f, x - 0.44, x + 0.44, a + 0.6, b - 0.45, -4.66, -4.62, n % 3 === 0 ? '#ff8b82' : i % 3 === 0 ? '#9ae2ed' : '#ffc275', 'blrtu');
      k.box('planks', f, x - 0.57, x + 0.57, a + 2.3, a + 2.38, -3.6, -2.1, bronze, 'b');
      for (const j of [-1, 0, 1])
        k.box('paint', f, x + 0.3 * j - 0.12, x + 0.3 * j + 0.12, a + 2.38, a + 2.65 + 0.1 * ((i + j + n) % 4), -2.6, -2.22, [jade, rosa, gold][j + 1]!, 'bu');
      k.box('planks', f, x - 0.57, x + 0.57, a, a + 0.5 + ((i * n) % 5) * 0.37, -3.6, -2.35, n % 2 ? bronze : jade, 'bu');
      k.box('paint', f, x - 0.07, x + 0.07, a, b, -0.79, -0.7, blau, 'btu');
    }
    for (const y of [a + 0.3, b - 0.6, b]) k.box('galv', f, 0, w, y, y + 0.11, -0.76, -0.62, gold, 'blr');
    k.box('paint', f, 0, w, a, a + 0.26, -4.8, -0.6, blau);
    k.box('paint', f, 0, w, b, b + 0.59, -4.8, 0, c);
  }
  k.box('paint', f, 0, w, 4.35, 5.55, -0.71, 0.07, c, 'blr');
  for (const y of [4.25, 5.55, 11.9, 13.18]) k.box('glow', f, 0, w, y, y + 0.09, 0, 0.14, '#ffc471', 'blr');
  k.box('stucco', f, 0, w, 5.7, 6.45, -5, 2.4, sahne);
  k.box('paint', f, 0, w, 5.78, 6.11, 2.4, 2.45, blau);
  k.box('glow', f, 0, w, 6.13, 6.24, 2.4, 2.46, i % 2 ? '#ff5984' : '#63efdc');
  k.box('stucco', f, 0, w, 12.25, 14.4, -5, 0.1, '#e6a680');
  for (const y of [6.8, 7.44]) k.box('galv', f, 0, w, y, y + 0.075, 2.18, 2.26, gold);
  for (let j = 0; j < w; j++) k.box('galv', f, j, j + 0.044, 6.45, 7.44, 2.2, 2.25, bronze);
  // Gestufte Kapitelle und kannelierte Säulen.
  k.tube('stucco', [f.p(0, 0, -0.24), f.p(0, 14.9, -0.24)], 0.52, 12, '#e8c3a1', {cap:false});
  for (const y of [0.2, 4.1, 5.4, 6.5, 11.3, 12, 14.3]) k.tube('galv', [f.p(0, y, -0.24), f.p(0, y + 0.18, -0.24)], 0.67, 12, gold, {cap:false});
  for (const x of [-0.24, 0, 0.24]) k.tube('paint', [f.p(x, 0.5, 0.2), f.p(x, 11.2, 0.2)], 0.055, 5, bronze,{cap:false});
  const arc = Array.from({ length: 19 }, (_, j) =>
    f.p(w / 2 - (w / 2 - 0.45) * Math.cos((j * Math.PI) / 18), 8.6 + 3 * Math.sin((j * Math.PI) / 18), 0.05),
  );
  k.tube('paint', arc, 0.31, 7, sahne);
  k.tube(
    'glow',
    arc.map(([x, y, z]): P3 => [x, y - 0.29, z]),
    0.066,
    4,
    '#ffb647',
  );
}
function dress(k: Kit) {
  k.block('steel', 64, 0, 74, 10, 0.064, 0.28, bronze);
  for (const z of [73.9, 74.1]) k.block('steel', 64, 0.064, z, 10, 0.018, 0.045, gold);
  for (const [f, n, w] of zeilen) for (let i = 0; i < n; i++) laden(k, f.at(i * w, 0), w, i);
  // Luftige Dachbinder. Der Mittelhof bleibt zum Himmel offen.
  for (const x of [0, 16, 32, 48, 64, 80, 96, 112, 128]) {
    const bogen = (y: number) => Array.from({ length: 33 }, (_, i): P3 => [x, y + 13 * Math.sin((i * Math.PI) / 32), (100 * i) / 32]);
    const a = bogen(14.5),
      b = bogen(15.85);
    for (const p of [a, b]) k.tube('paint', p, 0.22, 7, blau);
    k.tube('glow', bogen(14.22), 0.065, 5, '#ffae72');
    k.tube(
      'galv',
      a.map((p, j) => (j % 2 ? p : b[j]!)),
      0.09,
      6,
      gold,
    );
    for (const z of [22, 50, 78]) {
      if (x === 64 && z === 50) continue; // hier hängt der Riesendonut (weit/wahrzeichen/galleria.ts)
      const y = 14 + 13 * Math.sin((z * Math.PI) / 100);
      k.tube(
        'wire',
        [
          [x, y, z],
          [x, y - 6, z],
        ],
        0.043,
        4,
        blau,
      );
      for (const r of [0.65, 1.3, 2.1])
        k.tube(
          'glow',
          Array.from({ length: 33 }, (_, i): P3 => [x + r * Math.cos((i * Math.PI) / 16), y - 6 + r * 0.7, z + r * Math.sin((i * Math.PI) / 16)]),
          0.081,
          6,
          '#ffd782',
        );
    }
  }
  for (const z of [0, 7, 14, 86, 93, 100]) {
    const h = 14.75 + 13 * Math.sin((z * Math.PI) / 100);
    k.block('paint', 64, h, z, 128, 0.29, 0.35, blau, 0, '');
    if (z === 0 || z === 100) k.block('paint', 64, h - 0.45, z, 128, 0.4, 3.8, blau, 0, '');
  }
  for (const [i, x] of [5, 21, 37, 53, 69, 85, 101, 117].entries())
    for (const z of [-18, 122]) {
      const h = 22 + ((i * 17) % 24);
      k.block('stucco', x, 0, z, 15, h, 14, '#745869');
      for (let j = 16; j < h - 1; j += 2.6)
        for (let d = -6; d < 7; d += 2.7) k.block('glow', x + d, j, z < 0 ? z + 7 : z - 7, 1.48, 1.2, 0.16, (i + d + j) % 3 < 1 ? '#ffb160' : '#34465b',0,z<0?'blrtu':'flrtu');
    }
  for (const x of [-9, 137]) for (let z = 6; z < 100; z += 11) palm(k, x, 0, z, 18 + (z % 6), 'feather', z + 50);
  for (const x of [1.5, 126.5]) for (const z of [33, 47, 62]) palm(k, x, 4, z, 9, 'fan', z + 40);
  for (const x of [13, 38, 64, 90, 115])
    for (const z of [22, 49, 76]) {
      k.lamp([x, 4, z], z === 49 ? '#65cfff' : '#ffe6b4', 54);
    }
  for (const x of [40, 51, 64, 78, 89]) {
    k.lamp([x, 12, 12], '#ffd4cb', 35);
    k.lamp([x, 3, 88], '#ff8a87', 26);
  }
  for (const z of [43, 57])
    for (const x of [57, 71]) {
      k.lamp([x, 1.3, z], '#70ecff', 11);
      k.halo([x, 0.62, z], 1.9, '#52d5ef', 0.62);
    }
  // Marmoreinlagen und warme Metallfugen folgen den Fahrwegen.
  for (const [x, z, a, b, c] of [
    [0, 18, 128, 26, blau],
    [0, 73, 128, 80, blau],
    [0, 90, 128, 100, jade],
    [0, 26, 18, 73, blau],
    [110, 26, 128, 73, blau],
    [18, 26, 32, 73, '#ac6663'],
    [96, 26, 110, 73, '#ac6663'],
    [32, 26, 96, 34, '#c28468'],
    [32, 64, 96, 73, '#c28468'],
    [34, 35, 42, 63, jade],
    [86, 35, 94, 63, jade],
    [44, 36, 84, 62, '#be7473'],
    [54, 40, 74, 60, blau],
  ] as const)
    panel(k, 'tileWall', x, z, a, b, 0, c, { rim: gold, rimMat: 'paint', rimW: 0.14, lift: x === 54 ? 0.022 : 0.009 });
  for (const x of [19, 31, 44, 84, 97, 109])
    for (const z of [28, 64]) {
      for (let i = 0; i < 5; i++) k.block('paint', x, 0.021, z + 1.6 * i, 0.72, 0.012, 0.72, sahne, 45);
    }
  for (const z of [21.3, 25.2, 73.5, 77.3, 92.5, 96]) for (const x of [29, 99]) k.block('paint', x, 0.021, z, 50, 0.012, 0.11, gold);
  for (const x of [36, 92]) k.block('glow', x, 4.015, 16, 0.18, 0.02, 3.9, '#ffcc42');
  for (const x of [24, 80]) panel(k, 'tileWall', x, 81, x + 24, 89, 1, jade, { rim: gold, rimW: 0.16 });
  for (const x of [21, 99]) panel(k, 'tileWall', x, 44, x + 8, 54, 1.45, blau, { rim: sahne, rimW: 0.2 });
  for (const z of [8.25, 17.74]) {
    k.block('paint', 64, 3.48, z, 80, 0.46, 0.58, rosa);
    k.block('glow', 64, 3.73, z, 80, 0.08, 0.6, '#ffadc1');
  }
  k.block('paint', 64, 5.5, 5.3, 28, 13.4, 0.44, blau, 0, '');
  for (const y of [5.7, 18.55]) k.block('glow', 64, y, 5.6, 28, 0.19, 0.21, rosa);
  for (const x of [50.3, 77.7]) k.block('glow', x, 5.7, 5.6, 0.21, 13, 0.22, rosa);
  for (const y of [12.6, 13.85]) k.block('galv', 65, y, 5.83, 0.12, 0.1, 0.44, gold, 0, '');
  for (const x of [51, 77])
    k.tube(
      'paint',
      [
        [x, 0, 5.1],
        [x, 15, 5.1],
      ],
      0.26,
      9,
      blau,
    );
  // Der flache Brunnen ist komplett überfahrbar.
  panel(k, 'tileWall', 56, 42, 72, 58, 0.45, '#22768b', { rim: sahne, rimW: 0.42 });
  for (const r of [1.4, 3.8, 5.4, 7.1]) {
    const ring = Array.from({ length: 65 }, (_, j): P3 => [64 + r * Math.cos((j * Math.PI) / 32), 0.49, 50 + r * Math.sin((j * Math.PI) / 32)]);
    k.tube('glow', ring, 0.033, 5, '#91e7f6');
  }
  // Außenfenster der Bäckerei, Kiosk mit Markise und zwei Kaffeebechern.
  for (const [x, z, w, yaw] of [
    [92, 100, 10, Math.PI],
    [0, 76, 8, Math.PI / 2],
  ] as const) {
    const f = new Frame([x, 0, z], yaw === Math.PI ? NORTH : EAST);
    k.lamp(f.p(0, 2.35, 1.7), '#ffcd87', 22);
    k.box('glow', f, -w / 2, w / 2, 3.2, 3.26, 1.9, 2, '#ffb274');
    k.box('glow', f, -w / 2, w / 2, 0.94, 1, 1.05, 1.13, '#ff883e');
    for (let i = 0; i < 8; i++) {
      const a = i * 0.35 - 2.2;
      k.tube('paint', [f.p(a, 1.19, 0.25), f.p(a, 1.19 + 0.12 + (i % 3) * 0.04, 0.25)], [0.12, 0.095], 9, i % 2 ? gold : rosa);
    }
    for (const a of [-w / 2, w / 2]) k.tube('galv', [f.p(a, 0, 1), f.p(a, 3.3, 1)], 0.07, 8, gold);
    k.box('tileWall', f, -w / 2, w / 2, 0, 1.05, -1, 1.05, jade);
    k.box('planks', f, -w / 2, w / 2, 1.05, 1.19, -1, 1.2, bronze);
    for (let i = 0; i < 18; i++) k.box('paint', f, -w / 2 + (i * w) / 18, -w / 2 + ((i + 1) * w) / 18, 3.3, 3.7, -0.3, 2.6, i % 2 ? rosa : sahne, '');
    for (const a of [-0.7, 0.7]) k.tube('paint', [f.p(a, 1.19, 0.78), f.p(a, 1.44, 0.78)], [0.067, 0.09], 12, sahne);
  }
  // Art-Deco-Terrazzo-Sterne um den Brunnen und dekorative Hängebanner unter der Glaskuppel
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8, r0 = 11.4, r1 = i % 2 ? 15.2 : 13.4;
    k.quad('paint', [[64 + Math.cos(a - 0.1) * r0, 0.025, 50 + Math.sin(a - 0.1) * r0], [64 + Math.cos(a) * r1, 0.025, 50 + Math.sin(a) * r1], [64 + Math.cos(a + 0.1) * r0, 0.025, 50 + Math.sin(a + 0.1) * r0], [64 + Math.cos(a) * (r0 - 0.6), 0.025, 50 + Math.sin(a) * (r0 - 0.6)]], i % 2 ? gold : sahne, [0, 0], { shadow: false });
  }
  for (const x of [16, 48, 80, 112]) for (const z of [26, 74]) {
    const y = 14.5 + 13 * Math.sin((z * Math.PI) / 100);
    k.block('cloth', x, y - 5.4, z, 2.2, 4.6, 0.12, (x + z) % 32 === 0 ? rosa : jade);
    k.block('paint', x, y - 5.5, z, 2.4, 0.22, 0.16, gold);
    k.block('glow', x, y - 0.85, z, 2.4, 0.14, 0.16, '#ffd782');
  }
  // Palmenkübel in den geschützten Ecken der Ladenzeilen
  for (const [x, z] of [[4, 16], [124, 16], [4, 84], [124, 84]] as const) {
    k.tube('tileWall', [[x, 0, z], [x, 1.05, z]], [0.85, 1.05], 12, jade);
    k.tube('paint', [[x, 1.05, z], [x, 1.18, z]], [1.08, 1.08], 12, gold);
    palm(k, x, 1.1, z, 4.4, 'fan', x + z);
  }
  himmelOrtDress(k, 'galleria');
}
function leben(b: Buehne) {
  function schrift(text: string, x: number, y: number, z: number, yaw: number, w: number, h: number, c: string) {
    const s = schild([text], w, h, { grund: null, farbe: c, leuchtet: true, groesse: 0.78, px: Math.min(96, Math.round(1024 / w)) });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    b.group.add(s);
  }
  // Eine gemeinsame Textur und ein Zeichenaufruf für alle 52 Ladenfronten.
  const namen = [...laeden, 'BAKERY', 'COFFEE'];
  const atlas = document.createElement('canvas');
  atlas.width = 1536;
  atlas.height = 9 * 112;
  const ctx = atlas.getContext('2d')!;
  namen.forEach((name, i) => drawText(ctx, name, (i % 2 + 0.5) * 768, (Math.floor(i / 2) + 0.5) * 112, {
    size: 73, weight: 0.15, fill: '#ffedbc',
  }));
  const teile: PlaneGeometry[] = [];
  for (const [f, n, w, yaw] of zeilen)
    for (let i = 0; i < n; i++) {
      const [x, y, z] = f.p(w * (i + 0.5), 4.97, 0.21);
      const index = x === 92 && z > 98 ? 16 : x < 1 && z === 75 ? 17 : (i + 2 * n) % 16;
      const flaeche = new PlaneGeometry(8, 0.98).rotateY(yaw).translate(x, y, z);
      const uv = flaeche.getAttribute('uv');
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, (index % 2 + uv.getX(j)) / 2, 1 - (Math.floor(index / 2) * 112 + 9 + (1 - uv.getY(j)) * 94) / atlas.height);
      teile.push(flaeche);
    }
  const map = new CanvasTexture(atlas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const ladenfront = new Mesh(mergeGeometries(teile), new MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
  ladenfront.renderOrder = 2;
  b.group.add(ladenfront);
  for (const teil of teile) teil.dispose();
  const karte = new TextureLoader().load(import.meta.env.BASE_URL + 'turnier/val.webp');
  karte.colorSpace = SRGBColorSpace;
  const plakat = new Mesh(new PlaneGeometry(12, 12), new MeshBasicMaterial({ map: karte, toneMapped: false, transparent: true }));
  plakat.position.set(67, 12.2, 5.65);
  b.group.add(plakat);
  schrift('PRIME', 55.7, 13.6, 5.7, 0, 9.3, 2.35, '#ff73a3');
  schrift('VAL', 55.7, 10.8, 5.7, 0, 7.5, 2.5, sahne);
  for (const [x, z, yaw] of [
    [64, 98, Math.PI],
    [25, 2, 0],
    [103, 2, 0],
  ] as const)
    schrift('GALLERIA', x, 12.95, z, yaw, 23, 2.7, '#ffdeb4');
  // Je Düse nur ein Winkel und eine Wellenhöhe, unabhängig von der Zahl der Tropfen.
  const p = b.punkte(560, 0.21);
  const duesen = Array.from({length:14},(_,j) => ({x:Math.cos(Math.PI*j/7), z:Math.sin(Math.PI*j/7)}));
  for (let i=0;i<560;i++) {
    p.col[3*i]=.27; p.col[3*i+1]=.87; p.col[3*i+2]=1;
  }
  b.jeBild((t) => {
    for(let j=0;j<14;j++){
      const {x,z}=duesen[j]!, hoehe=4*(3.5+1.2*Math.sin(j+t));
      for(let k=0;k<40;k++){
        const i=3*(j+14*k), u=(t*.92+k/40)%1, r=5.6-4.5*u;
        p.pos[i]=64+r*x; p.pos[i+1]=.5+hoehe*u*(1-u); p.pos[i+2]=50+r*z;
      }
    }
    p.fertig();
  });
  himmelOrtLeben(b, 'galleria');
}

export const GALLERIA_THEME: LookTheme = {
  id: 'galleria',
  msaaRetina: true,
  sun: { azimuthDeg: 230, elevationDeg: 39, color: '#ffd2a9', intensity: 4.7 },
  sky: { zenith: '#697bc6', mid: '#f09aa0', horizon: '#ffd3a0', sunGlow: '#ffb063', ground: '#885762', clouds: 0.12, light: 1.26 },
  fogDensity: 0.004,
  bounce: 1.23,
  exposure: 1,
  surfaces: {
    concSlope: { antiTile: false, tint: '#dc766a', joints: [1, 1, 0.018], rough: 0.45 },
    sidewalk: { antiTile: false, macro: 0, tint: '#c7ac99', joints: [1.2, 1.2, 0.014], rough: 0.32 },
  },
  level: {
    concrete: { wall: 'concWall', surface: 'concFloor' },
    slopeConcrete: { wall: 'concSlope', surface: 'concSlope' },
    plazaTile: { wall: 'concWall', surface: 'sidewalk' },
  },
  fallback: 'concWall',
  cuts: () => [],
  dress,
  leben,
  heights: [0, 34],
  schatten: [-18, -20, 146, 119, 38],
};
