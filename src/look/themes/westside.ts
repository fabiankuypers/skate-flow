import { DECK, TAL, ort, richtung, R } from '../../levels/spirale';
import { Frame, type Kit, type P3 } from '../kit';
import type { Buehne } from '../weit/leben';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import { schild } from './northside';
import type { LookTheme } from '../theme';
export const WESTSIDE_THEME: LookTheme = {
  id: 'westside',
  msaaRetina: true,
  sun: { azimuthDeg: 220, elevationDeg: 28, color: '#ffc277', intensity: 3.8 },
  sky: {
    zenith: '#181445',
    mid: '#674b98',
    horizon: '#ff9671',
    sunGlow: '#ffc85d',
    ground: '#494467',
    clouds: 0.25,
    light: 1.2,
    sterne: 1,
  },
  fogDensity: 0.004,
  bounce: 1.32,
  exposure: 1.07,
  surfaces: { concFloor: { tint: '#67728c', rough: 0.21, antiTile: false } },
  level: { asphalt: { wall: 'concWall', surface: 'concFloor' }, slopeConcrete: { surface: 'concSlope', wall: 'concWall' } },
  fallback: 'concWall',
  cuts: () => [],
  dress,
  weit,
  leben,
  heights: [0, 50],
  schatten: [0, 0, 168, 168, 46],
};
const gold = '#ffc215',
  pink = '#ff4688',
  cyan = '#2ff9fb',
  tinte = '#172337',
  weiss = '#ffe9ab';
function p(s: number, q: number, h: number): P3 {
  const a = ort(s, q, h);
  return [a.x, a.y, a.z];
}
function rand(s: number, q: number) {
  const a = s / R,
    v = q > 0 ? -1 : 1;
  return new Frame(p(s, q, 0), [v * Math.sin(a), 0, -v * Math.cos(a)]);
}
function dress(k: Kit) {
  function markierung(s:number,u:number,q:number,b:number,c:string){
    // Dieselben Stützstellen wie die Fahrfläche, ohne Volumen oder Schatten.
    k.quad('paint',[p(s,q-b,.012),p(u,q-b,.012),p(u,q+b,.012),p(s,q+b,.012)],c,[0,0],{shadow:false});
  }
  // Jedes Deck trägt seinen eigenen Lichtstreifen und die tiefere Fahrbahn sieht die Deckenrippen.
  for (let i = 0; i < 8; i++) {
    const start = i * DECK,
      farbe = i % 2 ? pink : cyan;
    for (let j = 0; j < 32; j++) {
      const s = start + (j * DECK) / 32,
        u = s + DECK / 32;
      if (i % 2 === 0 ? j >= 4 : j < 28) {
        const spur = i % 4 < 2 ? 3.3 : -3.3;
        markierung(s, u, spur, 0.16, tinte);
        k.tube('steel', [p(s, spur, 0.025), p(u, spur, 0.025)], 0.072, 5, '#434f68', { cap: false });
      }
      for (const q of [-9.9, 9.9]) {
        const f = q < 0 ? cyan : gold;
        k.quad('steel', [p(s, q, 0.01), p(u, q, 0.01), p(u, q, -0.64), p(s, q, -0.64)], tinte);
        k.tube('glow', [p(s, q, -0.28), p(u, q, -0.28)], 0.072, 5, farbe, { cap: false });
        k.tube('glow', [p(s, q * 0.678, 0.48), p(u, q * 0.678, 0.48)], 0.049, 5, f, { cap: false });
        markierung(s,u,q*.61,.091,f);
        if (j % 4 === 0) {
          const x = q;
          k.tube('steel', [p(s, x, 0), p(s, x, 3.8), p(s, x * 0.87, 4.2)], 0.081, 6, tinte);
          k.tube('glow', [p(s, x * 0.88, 4.2), p(s, x * 0.53, 4.2)], 0.085, 6, weiss);
          k.halo(p(s, x * 0.79, 4.1), 2.1, weiss, 0.34);
          k.lamp(p(s, x * 0.7, 2.4), i % 2 ? '#ff8b67' : '#75d6ff', 29);
        }
        if (j % 2 === 0 && (i % 4 < 2) !== (q > 0)) markierung(s,s+.85,q*.33,.071,weiss);
      }
      if (j % 4 === 0) {
        k.tube('steel', [p(s, -10, -0.62), p(s, 10, -0.62)], 0.35, 6, '#35415a');
        for (const q of [-8.7, 8.7]) {
          const [x, y, z] = p(s, q, -0.5);
          if (y < 1.6) continue;
          const tief = Math.min(y, 15.5);
          if (y <= 15.5 && Math.abs(z - 81) < 12) {
            // Freie Durchfahrt im Querbau. Leuchten statt Stützen auf den beiden unteren Linien.
            k.block('glow', x, y - 0.35, z, 0.29, 0.12, 6, weiss);
            k.lamp([x, 3, z], cyan, 64);
            continue;
          }
          k.block('steel', x, y - tief, z, 0.86, tief, 0.86, '#434f68');
          if (y <= 15.5) {
            k.block('paint', x, 0.13, z, 0.92, 1.3, 0.92, gold);
            k.block('glow', x, 1.5, z, 0.94, 0.13, 0.94, farbe);
          }
          k.block('paint', x, y - 0.65, z, 1, 1, 1, gold);
        }
      }
    }
    for (const q of [-8.9, 9]) {
      const f = rand(start + 7, q);
      k.box('steel', f, -2.5, 2.5, 0.1, 4.8, 0, 0.4, tinte);
      k.box('glow', f, -2.5, 2.5, 4.55, 4.8, -0.08, 0.5, farbe);
      k.box('glow', f, -2.5, 2.5, 0.32, 0.52, -0.06, 0.46, gold);
      // Rückseite der Tafeln ebenfalls mit Leuchtpfeilen und Schachbrettstreifen
      for (let m = -2; m <= 2; m++) k.box('paint', f, m * 0.9 - 0.35, m * 0.9 + 0.35, 2.0, 2.5, -0.06, 0, m % 2 ? gold : farbe);
    }
    // Die Taxis der Parkbucht stehen in weit/eigenheit/westside.ts, sie kippen.
  }
  // Untergeschoss. Die drei freien Linien treffen sich vor der Taxizentrale.
  for (const [z, c] of [
    [16, gold],
    [84, cyan],
    [152, pink],
  ] as const) {
    for (let x = 22; x < 148; x += 8) {
      for (const v of [-1, 1]) {
        k.block('paint', x, 0.009, z + v * 4.4, 6, 0.01, 0.17, c);
        if (x % 24 === 6) k.block('paint', x, 0.018, z + v * 0.54, 1.6, 0.01, 0.34, c, v * (z === 152 ? -38 : 38));
      }
    }
    for (const x of [13, 155]) k.lamp([x, 3, z], c, 48);
  }
  for (const x of [16, 152])
    for (let z = 31; z <= 139; z += 6) {
      k.block('paint', x, 0.012, z, 0.18, 0.01, 2.1, weiss);
      const v = x === 16 ? 1 : -1;
      k.block('paint', x + v * 8, 0.01, z, 6, 0.01, 0.15, gold);
    }
  for (const z of [0, 168])
    for (const x of [18, 51, 84, 117, 150]) {
      const f = new Frame([x, 0, z], [0, 0, z === 0 ? 1 : -1]);
      k.box('steel', f, -7, 7, 4, 8, -0.52, 0, tinte);
      for (const v of [-1, 1]) k.box('glow', f, -7, 7, 5.9 + 1.85 * v, 6.1 + 1.85 * v, 0, 0.1, z === 0 ? gold : pink);
      for (let j = 0; j < 9; j++)
        for (let n = 0; n < 2; n++) {
          const a = -6.75 + j * 1.52;
          k.box('paint', f, a, a + 1.52, 4.4 + n * 1.55, 5.95 + n * 1.55, 0.02, 0.1, (n + j) % 2 ? tinte : z === 0 ? gold : pink);
        }
    }
  for (const z of [69, 99]) {
    k.block('glow', 84, 3.65, z, 30.1, 0.29, 1.1, z === 69 ? pink : cyan);
    for (let x = 70; x < 99; x += 3) k.block('paint', x, 0.1, z, 0.6, 2.6, 1.04, gold);
  }
  // Wasserbecken mit acht Bögen. Das Wasser endet oberhalb der Asphaltfläche.
  k.tube('steel',[[99,.1,48],[99,1.15,48]],.47,12,tinte);
  k.tube('glow',[[99,1.15,48],[99,2.4,48]],.12,8,cyan);
  k.lamp([99,2.1,48],cyan,85);
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16,
      b = ((j + 1) * Math.PI) / 16;
    const w = (u: number, h: number): P3 => [99 + 4 * Math.cos(u), h, 48 + 4 * Math.sin(u)];
    k.quad('steel',[w(a,0),w(b,0),w(b,.68),w(a,.68)],'#3379a5');
    k.tube('glow',[w(a,.66),w(b,.66)],.105,6,cyan);
    k.tube('paint',[w(a,.24),w(b,.24)],.21,6,'#76bfd9');
    if(j%4===0){
      const pfad=Array.from({length:15},(_,i):P3=>{
        const u=i/14,r=.34+u*3.25;
        return [99+Math.cos(a)*r,.56+6.6*u*(1-u),48+Math.sin(a)*r];
      });
      k.tube('glow',pfad,.057,5,'#5fdcfb');
      k.halo(pfad[7],1.2,cyan,.28);
    }
    k.quad('glow', [[99,.53,48],w(b,.53),w(a,.53),[99,.53,48]], '#1685bd');
  }
  for (const z of [0, 168])
    for (let x = 0; x < 168; x += 8) {
      k.block('steel', x + 4, 0, z, 7.99, 4, 0.26, tinte);
      k.block('glow', x + 4, 4.08, z, 7.9, 0.18, 0.38, x % 16 ? pink : cyan);
      k.block('paint', x + 4, 1, z, 6, 0.22, 0.38, gold);
    }
  for (const x of [0, 168]) k.block('glow', x, 4.08, 84, 0.34, 0.18, 168, gold);
  // Parkbuchten, Richtungspfeile und Schachbrett-Taxi-Spuren auf dem Hof
  for (const [z0, c] of [[24, gold], [142, pink]] as const) {
    for (let x = 26; x <= 142; x += 6) k.block('paint', x, 0.011, z0, 0.16, 0.01, 4.4, c);
  }
  for (const [x, z, c] of [[84, 48, cyan], [84, 120, gold], [48, 84, pink], [120, 84, cyan]] as const) {
    k.tube('glow', Array.from({ length: 25 }, (_, i): P3 => [x + Math.cos((i * Math.PI) / 12) * 5.2, 0.025, z + Math.sin((i * Math.PI) / 12) * 5.2]), 0.07, 5, c, { shadow: false });
  }
  // Lüftungsrohre und gelbe Kabelkanäle hoch über dem Hof
  for (const z of [22, 146]) {
    k.tube('steel', [[14, 5.4, z], [154, 5.4, z]], 0.34, 8, '#35415a');
    k.tube('glow', [[14, 5.05, z], [154, 5.05, z]], 0.055, 5, z < 84 ? cyan : pink, { shadow: false });
  }
  himmelOrtDress(k, 'westside');
}
function weit(k: Kit) {
  // Ringstraße bis zu den Häuserfassaden. Von oben sieht man sonst den Himmel unter den Häusern.
  k.block('dark',84,-1,84,420,.82,420,'#3c405d',0,'fblru');
  for(const a of [-13,181]){
    for(const d of [-6,6]){
      k.block('paint',a+d,-.15,84,.18,.04,207,weiss);
      k.block('paint',84,-.15,a+d,207,.04,.18,weiss);
    }
    for(let i=0;i<168;i+=9){
      k.block('paint',a,-.15,i,.2,.04,4,gold);
      k.block('paint',i,-.15,a,4,.04,.2,gold);
    }
  }
  // Nur die zur Fahrbahn gerichteten Fensterflächen sind vom Parkhaus aus sichtbar.

  for (let i = 0; i < 68; i++) {
    const a = (i * Math.PI) / 34,
      d = 134 + 36 * Math.sin(13 * i) ** 2,
      h = 25 + 82 * Math.sin(i * 18) ** 4;
    const f = new Frame([84 + Math.sin(a) * d, 0, 84 - Math.cos(a) * d], [-Math.sin(a), 0, Math.cos(a)]);
    k.box('steel', f, -8, 8, -9, h, -14, 0, i % 3 ? '#263659' : '#51466d');
    for (let y = 4; y < h - 2; y += 3.8) {
      k.box('dark', f, -7, 7, y, y + 1.9, 0, 0.1, tinte,'blrut');
      for (let j = -3; j <= 3; j++)
        if (Math.sin(37 * j + i * y) > 0)
          k.box('glow', f, j * 2 - 0.82, j * 2 + 0.82, y, y + 1.65, 0.11, 0.14, i % 4 === 0 ? '#62a6ca' : '#f2b673','blrut');
    }
    k.box('glow', f, -8, 8, h - 0.6, h, 0, 0.18, i % 3 === 0 ? pink : cyan);
    k.box('steel', f, -5, 4, h, h + 3, -8, -2, tinte);
    if (i % 3 === 0) {
      k.tube('steel', [f.p(0, h, -3), f.p(0, h + 13, -3)], 0.18, 7, tinte);
      k.halo(f.p(0, h + 13, -3), 1.6, pink, 0.85);
    }
  }
}
function leben(b: Buehne) {
  for (let i = 0; i < 8; i++)
    // Nur am Außenrand: Innen schob sich das Schild in der Kurve zwischen Kamera und Fahrer.
    for (const q of [9]) {
      const s = i * DECK + 7,
        f = rand(s, q);
      const nr = schild(['P' + (8 - i)], 4.85, 4, { grund: tinte, farbe: gold, leuchtet: true, px: 64 });
      nr.position.set(...f.p(0, 2.38, 0.43));
      nr.rotation.y = Math.atan2(f.n[0], f.n[2]);
      b.group.add(nr);
    }
  for (const z of [69, 99]) {
    const n = schild(['CAB 44'], 19, 3, { grund: tinte, farbe: gold, leuchtet: true, px: 48 });
    n.position.set(84, 1.82, z + (z === 69 ? 0.52 : -0.52));
    n.rotation.y = z === 69 ? 0 : Math.PI;
    b.group.add(n);
  }
  const tor = schild(['WESTSIDE'], 15, 2.15, { grund: tinte, farbe: gold, leuchtet: true, px: 48 });
  tor.position.set(...p(TAL - 1, 9.7, 3.8));
  const d = richtung(TAL - 1);
  tor.rotation.y = Math.atan2(-d.z, d.x);
  b.group.add(tor);
  himmelOrtLeben(b, 'westside');
}
