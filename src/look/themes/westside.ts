import { lichtkegel, type Kegel } from '../weit/lichtbahnen';
import { palm } from '../parts';
import { rampWear } from '../ortBau';
import { AUTOFARBEN, auto } from '../weit/auto';
import { DECK, TAL, ort, richtung, R } from '../../levels/spirale';
import { Frame, type Kit, type P3 } from '../kit';
import type { Buehne } from '../weit/leben';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import { schild } from './northside';
import { gruen, stadt, stadtbaum } from '../weit/stadt';
import { strahl } from '../weit/zierde';
import { gruppe, pfostenschild, plakat, saeulentechnik, schachband, tafelbau } from '../weit/ausstattung';
import type { LookTheme } from '../theme';
export const WESTSIDE_THEME: LookTheme = {
  id: 'westside',
  msaaRetina: true,
  sun: { azimuthDeg: 220, elevationDeg: 14, color: '#ff9f7a', intensity: 1.56 },
  nachthimmel: 0.525, eckenTag: 1.15, nachtmond: 0.4, nachtlicht: 0.75,
  sky: { foto: 'warm', hell: 0.17, zenith: '#0c1a36', mid: '#2f3a63', horizon: '#c9756a', sunGlow: '#ff9c6a', ground: '#23252e', clouds: 0.25, light: 0.333 },
  fogDensity: 0.0028,
  bounce: 0.9,
  lampen: 2.8,
  exposure: 1.12,
  bild: { tag: 1.1, rein: 0.9, kontrast: 1.08, satt: 1.1, glanz: 0.13, fuss: 1.18, schatten: '#e4ecff', licht: '#fff1e2' },
  fenster: [0.55, 3],
  surfaces: {
    garage: { tint: '#8d877c', rough: 0.5, nass: 0.72, macro: 0.46, crack: 'asphalt_crack', adern: [0.8, '#1b1c1e', 0.5],
      // Taxis drehen hier ihre Kreise: doppelte Gummispuren in Bögen, dazwischen ausgeblichene Stellplätze
      farbe: /* glsl */ `{
  a *= vColor.rgb;
  if ( lkFloor ) {
    float gummi = 0.0;
    for ( int i = 0; i < 2; i++ ) {
      vec2 g = pl / ( i == 0 ? 23.0 : 31.0 ) + float( i ) * 0.37, c = floor( g );
      float h = lkHash( c + float( i ) * 9.0 ), r = ( i == 0 ? 5.2 : 8.4 ) + 3.0 * h;
      vec2 f = ( fract( g ) - 0.5 ) * ( i == 0 ? 23.0 : 31.0 );
      float w = atan( f.y, f.x ) + h * 6.28, bogen = smoothstep( 0.0, 0.5, sin( w ) ) * smoothstep( 1.0, 0.75, sin( w ) * 0.5 + 0.5 * cos( w * 0.5 ) );
      float d = length( f ) + ( mB.r - 0.5 ) * 0.16, px = fwidth( d ) + 0.01;
      float sp = max( 1.0 - smoothstep( 0.03, 0.17 + px, abs( d - r ) ), 1.0 - smoothstep( 0.03, 0.17 + px, abs( d - r - 1.42 ) ) );
      gummi = max( gummi, sp * bogen * step( 0.25, h ) * ( 0.55 + 0.6 * mC.g ) );
    }
    a = mix( a, vec3( 0.024 ), 0.33 * clamp( gummi, 0.0, 1.0 ) );
    rough = mix( rough, 0.42, 0.5 * gummi );
  }
}` },
    concSlope: { tint: '#8f8f8d', streaks: 1.1, sockel: [0, 2.1, 0.72, '#2b2d30'] },
    concWall: { tint: '#8d8d8b', streaks: 1.1, sockel: [0, 1.5, 0.7, '#2b2d30'] },
    concRaw: { tint: '#80807f', streaks: 1 },
  },
  level: { asphalt: { wall: 'concWall', surface: 'garage' }, slopeConcrete: { surface: 'concSlope', wall: 'concWall' } },
  stoffe: (mat, tint, oben) => mat === 'steel' ? 'guss' : mat === 'paint' ? (oben ? 'strich' : 'lack') : mat,
  fallback: 'concWall',
  cuts: () => [],
  dress,
  weit,
  leben,
  heights: [0, 50],
  schatten: [0, 0, 168, 168, 46],
};
const gold = '#e2a516',
  pink = '#ff4688',
  cyan = '#38dff0',
  tinte = '#1c2128',
  weiss = '#ffe3b4';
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
    k.quad('strich',[p(s,q-b,.012),p(u,q-b,.012),p(u,q+b,.012),p(s,q+b,.012)],c,[0,0],{shadow:false});
  }
  // Die vier langen Rampen: Schriftzüge, Plakatreste, Rollspuren und Rostfahnen statt blanker Wand
  for (const [i, [facing, foot]] of ([['south', 6], ['north', 162], ['east', 6], ['west', 162]] as const).entries()) rampWear(k, { facing, foot, r: 4, y: 0 }, 10, 158, 5 + i * 3, 1.15);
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
        k.quad('concRaw', [p(s, q, 0.01), p(u, q, 0.01), p(u, q, -0.64), p(s, q, -0.64)], '#ffffff');
        k.tube('glow', [p(s, q, -0.28), p(u, q, -0.28)], 0.035, 6, farbe, { cap: false });
        k.tube('glow', [p(s, q * 0.678, 0.48), p(u, q * 0.678, 0.48)], 0.028, 6, f, { cap: false });
        markierung(s,u,q*.61,.091,f);
        if (j % 4 === 0) {
          const x = q;
          k.tube('steel', [p(s, x, 0), p(s, x, 0.5)], 0.13, 10, '#59626b'); k.tube('steel', [p(s, x, 0.4), p(s, x, 3.6), p(s, x * 0.98, 3.95), p(s, x * 0.87, 4.2)], [0.085, 0.07, 0.065, 0.05], 10, '#4a535c');
          k.tube('glow', [p(s, x * 0.88, 4.2), p(s, x * 0.53, 4.2)], 0.085, 6, weiss);
          k.halo(p(s, x * 0.79, 4.1), 2.1, weiss, 0.34);
          k.lamp(p(s, x * 0.7, 2.4), i % 2 ? '#ff8b67' : '#75d6ff', 29);
        }
        // Sprinklerrohr mit Köpfen und Kabelbahn unter jedem Deck, über Kopfhöhe
        const frei = (v: number): boolean => p(v, q, 0)[1] > 4;
        // Am Ende knickt jedes Rohr nach oben in die Decke
        if (frei(s) !== frei(s - DECK / 32)) for (const [w, r, c] of [[q * 0.74, 0.06, '#b3241f'], [0.4, 0.37, '#b4babf']] as const) k.tube(r > 0.1 ? 'guss' : 'lack', [p(s, w, r > 0.1 ? -1.46 - r : -1.18), p(s, w, -0.5)], r, 12, c);
        if (frei(s)) {
          k.tube('lack', [p(s, q * 0.74, -1.12), p(u, q * 0.74, -1.12)], 0.06, 7, '#b3241f', { cap: false });
          k.tube('guss', [p(s, q * 0.74, -1.12), p(s, q * 0.74, -1.3)], 0.035, 5, '#c9ccce');
          if (q > 0) for (const v of [0, 1]) k.tube('guss', [p(s + v * 0.12, 0.4, -1.46), p(v ? s + 0.2 : u, 0.4, -1.46)], v ? 0.42 : 0.37, 14, v ? '#8f959a' : '#b4babf', { cap: false });
        }
        if (j % 2 === 0 && (i % 4 < 2) !== (q > 0)) markierung(s,s+.85,q*.33,.071,weiss);
      }
      if (j % 4 === 0) {
        const [x0, , z0] = p(s - 0.1, 0, 0), [x1, , z1] = p(s + 0.1, 0, 0), l = Math.hypot(x1 - x0, z1 - z0);
        k.box('concRaw', new Frame(p(s, 0, -1.02), [(x1 - x0) / l, 0, (z1 - z0) / l]), -9.9, 9.9, 0, 0.5, -0.3, 0.3, '#ffffff', '');
        // Leuchtstoffröhren an der Deckenunterseite, dazu ein Lüftungskanal
        for (const q of [-5, 5]) { k.tube('guss', [p(s + 1.6, q - 0.9, -0.52), p(s + 1.6, q + 0.9, -0.52)], 0.09, 6, '#c9ccce'); k.tube('glow', [p(s + 1.6, q - 0.85, -0.62), p(s + 1.6, q + 0.85, -0.62)], 0.035, 6, '#eaf4ff', { shadow: false }); }
        for (const q of [-5, 5]) k.lamp(p(s + 1.6, q, -1.5), '#dff0ff', 62, 11);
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
          k.block('concRaw', x, y - tief, z, 0.86, tief, 0.86, '#ffffff');
          k.block('concRaw', x, y - 1.1, z, 1.25, 0.6, 1.25, '#ffffff');
          if (y <= 15.5) {
            k.block('gummi', x, 0, z, 1, 0.16, 1, '#26282b');
            for (let r = 0; r < 4; r++) k.block('strich', x, 0.16 + r * 0.2, z, 0.88, 0.2, 0.88, r % 2 ? '#22252a' : gold);
            saeulentechnik(k, x, 0, z, 0.86, tief - 0.6, i * 40 + j + (q > 0 ? 7 : 0));
          }
        }
      }
    }
    for (const q of [-8.9, 9]) pfostenschild(k, rand(start + 7, q), 0, 0.15, 2.35, 2.5, 1.25, '#1b1f25', q > 0 ? gold : farbe);
  }
    // Die Taxis der Parkbucht stehen in weit/eigenheit/westside.ts, sie kippen.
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
    for (const x of TAFELN) tafelbau(k, new Frame([x, 0, z], [0, 0, z === 0 ? 1 : -1]), 0, 5.7, 9.6, 3.6, '#ffe6bd');
  for (const z of [69, 99]) {
    k.block('glow', 84, 3.65, z, 30.1, 0.29, 1.1, z === 69 ? pink : cyan);
    for (let x = 70; x < 99; x += 3) k.block('paint', x, 0.1, z, 0.6, 2.6, 1.04, gold);
    // Neonröhren in dunklen Kästen: Von ihnen kommt das farbige Licht an der Wand
    const neon = z === 69 ? '#ff6f9f' : '#8fe6f2';
    for (const x of [73, 79, 89, 95]) for (const s of [-1, 1]) {
      k.block('guss', x + 0.5, 0.75, z + s * 0.62, 0.34, 2.5, 0.16, '#15171a');
      k.block('glow', x + 0.5, 0.9, z + s * 0.72, 0.1, 2.2, 0.06, z === 69 ? pink : cyan);
      k.lamp([x + 0.5, 1.9, z + s * 1.5], neon, 46, 8);
    }
  }
  // Wasserbecken mit acht Bögen. Das Wasser endet oberhalb der Asphaltfläche.
  k.tube('steel',[[99,.1,48],[99,1.15,48]],.47,12,tinte);
  k.tube('glow',[[99,1.15,48],[99,2.4,48]],.12,8,cyan);
  k.lamp([99,2.1,48],cyan,85);
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16,
      b = ((j + 1) * Math.PI) / 16;
    const w = (u: number, h: number): P3 => [99 + 4 * Math.cos(u), h, 48 + 4 * Math.sin(u)];
    k.quad('granit',[w(a,0),w(b,0),w(b,.68),w(a,.68)],'#4a4d50');
    k.tube('granit',[w(a,.68),w(b,.68)],.14,8,'#5a5d60');
    k.tube('glow',[w(a,.12),w(b,.12)],.03,6,cyan);
    if(j%4===0){
      const pfad=Array.from({length:15},(_,i):P3=>{
        const u=i/14,r=.34+u*3.25;
        return [99+Math.cos(a)*r,.56+6.6*u*(1-u),48+Math.sin(a)*r];
      });
      strahl(k,[99+Math.cos(a)*.34,.56,48+Math.sin(a)*.34],Math.atan2(Math.cos(a),Math.sin(a)),1.7,3.2,.09,12);
      k.halo(pfad[7],1.2,cyan,.28);
    }
    k.quad('wasser', [[99,.53,48],w(b,.53),w(a,.53),[99,.53,48]], '#2f5f6c', [0,0], { shadow: false });
  }
  for (const z of [0, 168])
    for (let x = 0; x < 168; x += 8) {
      k.block('concRaw', x + 4, 0, z, 7.99, 4, 0.26, '#ffffff');
      k.block('glow', x + 4, 4.08, z, 7.9, 0.18, 0.38, x % 16 ? pink : cyan);
    }
  for (const x of [0, 168]) k.block('glow', x, 4.08, 84, 0.34, 0.18, 168, gold);
  // Parkbuchten, Richtungspfeile und Schachbrett-Taxi-Spuren auf dem Hof
  for (const [z0, c] of [[24, gold], [142, pink]] as const) {
    for (let x = 26; x <= 142; x += 6) k.block('paint', x, 0.011, z0, 0.16, 0.01, 4.4, c);
  }
  for (const [x, z, c] of [[84, 48, cyan], [84, 120, gold], [48, 84, pink], [120, 84, cyan]] as const) {
    k.tube('glow', Array.from({ length: 25 }, (_, i): P3 => [x + Math.cos((i * Math.PI) / 12) * 5.2, 0.025, z + Math.sin((i * Math.PI) / 12) * 5.2]), 0.07, 5, c, { shadow: false });
  }
  // Schmaler Streifen am Rand der Mauer, dazu der Kram eines Parkhauses auf dem Gehweg davor
  for (const z of [0, 168]) schachband(k, new Frame([84, 0, z], [0, 0, z === 0 ? 1 : -1]), -80, 80, 3.3, 0.24, 0.135, gold, '#22252a');
  for (const [i, [x, z, sx, sz]] of ([[0, 0, 1, 1], [168, 0, -1, 1], [168, 168, -1, -1], [0, 168, 1, -1]] as const).entries()) {
    const ns = new Frame([x, 0, z], [0, 0, sz]), ow = new Frame([x, 0, z], [sx, 0, 0]), q = (f: Frame, m: number): number => (f.p(1, 0, 0)[0] !== x ? (f.p(1, 0, 0)[0] - x) * sx : (f.p(1, 0, 0)[2] - z) * sz) * m;
    gruppe(k, (['werkstatt', 'muell', 'lager', 'technik'] as const)[i]!, ns, q(ns, 4.2), 1, i + 3);
    gruppe(k, (['muell', 'technik', 'werkstatt', 'lager'] as const)[i]!, ow, q(ow, 5.6), 1, i + 9);
    auto(k, x + sx * 4.6, 0, z + sz * 5.2, 45 + i * 90, AUTOFARBEN[(i * 3 + 1) % 8]!, i);
    k.fundus('caged_hanging_light', [x + sx * 0.2, 3.6, z + sz * 5], { dreh: 90 });
    k.lamp([x + sx * 3, 3, z + sz * 3], '#ffd9a0', 40, 12);
  }
  for (const [z, n] of [[69, -1], [100, 1]] as const) {
    const f = new Frame([84, 0, z], [0, 0, n]);
    for (const [i, a] of [-12.5, -5, 4, 12].entries()) gruppe(k, (['technik', 'muell', 'lager', 'werkstatt'] as const)[(i + (n > 0 ? 2 : 0)) % 4]!, f, a, 0.55, i * 5 + n + 20);
  }
  // Lüftungsrohre und gelbe Kabelkanäle hoch über dem Hof
  for (const z of [22, 146]) {
    k.tube('steel', [[14, 5.4, z], [154, 5.4, z]], 0.34, 8, '#35415a');
    k.tube('glow', [[14, 5.05, z], [154, 5.05, z]], 0.055, 5, z < 84 ? cyan : pink, { shadow: false });
  }
  himmelOrtDress(k, 'westside');
}
/** Lichtmasten vor den Mauern: Ausleger nach innen, warmer Kegel auf der Fahrfläche. Außerhalb der Halle, also nie im Weg. */
function masten(k: Kit) {
  const warm = '#ffb870';
  for (let i = 0; i < 6; i++) for (const [x, z, a, b] of [[14 + i * 28, -0.9, 0, 1], [14 + i * 28, 168.9, 0, -1], [-0.9, 14 + i * 28, 1, 0], [168.9, 14 + i * 28, -1, 0]] as const) {
    const o = (d: number, y: number): P3 => [x + a * d, y, z + b * d];
    k.tube('guss', [o(0, -0.2), o(0, 7.6), o(0.35, 8.25), o(1, 8.5), o(3.4, 8.6)], 0.075, 8, '#3b4048');
    k.block('guss', ...o(3.9, 8.62), a ? 1.3 : 0.42, 0.16, a ? 0.42 : 1.3, '#2b2f36');
    k.block('glow', ...o(3.9, 8.52), a ? 1.05 : 0.3, 0.05, a ? 0.3 : 1.05, [2.6, 1.75, 0.95]);
    k.halo(o(3.9, 8.45), 1.5, warm, 0.5);
    k.lamp(o(4.4, 7.4), warm, 620, 16);
  }
}
function weit(k: Kit) {
  masten(k);
  // Hecke und Straßenbäume hinter der Mauer, vom Licht der Masten gestreift
  for (const [i, f] of [new Frame([0, 0, 0], [0, 0, 1]), new Frame([168, 0, 168], [0, 0, -1]), new Frame([0, 0, 168], [1, 0, 0]), new Frame([168, 0, 0], [-1, 0, 0])].entries()) {
    gruen(k, f, 2, 166, 3.1, -1.7, i + 5, 2.1, 0.75, '#8f9a80');
    for (let a = 28; a < 160; a += 28) stadtbaum(k, ...f.p(a + 3 * Math.sin(a), -0.16, -5), 9.5, a + i, '#e8f0d8');
    for (let a = 6; a < 164; a += 8.5) {
      const [x, y, z] = f.p(a + 2 * Math.sin(a * 3), -0.16, -3.4 - ((a * 7) % 5) * 0.55), h = 8.5 + ((a * 5) % 8);
      palm(k, x, y, z, h, 'fan', Math.round(a) + i * 40);
      // Strahler am Fuß: Stamm und Krone leuchten warm vor der dunklen Stadt
      if (Math.round(a / 8.5) % 2 === 0) k.lamp([x + f.n[0] * 0.9, h * 0.72, z + f.n[2] * 0.9], '#ffb060', 420, 12);
    }
  }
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

  stadt(k, {
    frei: [-20, -20, 188, 188], y: -0.16, seed: 44, strasse: 14, farben: ['#7d7369', '#8c6a58', '#6f7378', '#9a8d7c', '#5d6268'], stock: [6, 13], arten: ['altbau', 'beton', 'loggia', 'glas'], dach: ['flach'],
    tuerme: [84, 62, 210, 42, 400], turmfarben: ['#6f8490', '#8b8478', '#5a6c78', '#7a6a60', '#4e5d6a'], turmlicht: [pink, cyan, '#ffd08a', '#ffd08a'], laterne: '#ffb56a', boden: '#3b3d42',
    neon: [['HOTEL', [3.2, 0.5, 0.42], false], ['DINER', [0.4, 2.3, 2.6], true], ['BAR', [3, 0.55, 1.7], false], ['RADIO', [3.2, 1.5, 0.35], true], ['LOANS', [0.6, 2.6, 1.1], false], ['TOWER', [3.2, 0.7, 0.4], true]],
  });
}
const TAFELN = [18, 62, 106, 150] as const;
/** Erfundene Reklame im Viertel: Nachttaxi, Reifen, Imbiss, Radio. */
const REKLAME = [
  { gross: 'NIGHT CAB', klein: 'HOME BY SUNRISE', himmel: ['#1b1f4a', '#7a2e63', '#f0783c'], farbe: '#ffe2a0' },
  { gross: 'BIG TIRES', klein: 'WE GO ROUND', himmel: ['#c9b48c', '#b8522c', '#4a1a14'], farbe: '#fff3df' },
  { gross: 'OPEN LATE', klein: 'NOODLES AND PIE', himmel: ['#0f3d3c', '#1c6a5c', '#d8b25a'], farbe: '#fff0cf' },
  { gross: 'RADIO 44', klein: 'LOUD ALL NIGHT', himmel: ['#20242c', '#3b4452', '#a8323c'], farbe: '#f4ead8' },
] as const;
function leben(b: Buehne) {
  // Feuchte Abendluft: Unter jedem Lichtmast steht ein warmer Kegel
  const kegel: Kegel[] = [];
  for (let i = 0; i < 6; i++) for (const [x, z, a, c] of [[14 + i * 28, -0.9, 0, 1], [14 + i * 28, 168.9, 0, -1], [-0.9, 14 + i * 28, 1, 0], [168.9, 14 + i * 28, -1, 0]] as const) kegel.push([[x + a * 3.9, 8.45, z + c * 3.9], [x + a * 6.4, 0, z + c * 6.4], 5]);
  lichtkegel(b, kegel, [1.5, 0.92, 0.45]);
  for (const z of [0, 168]) TAFELN.forEach((x, i) => {
    const m = plakat(9.6, 3.6, i + (z ? 9 : 2), { ...REKLAME[(i + (z ? 2 : 0)) % 4]!, leuchtet: 0.42, motiv: (g, W, H) => {
      // Skyline im Gegenlicht unter der Schrift
      g.fillStyle = 'rgba(16,14,24,0.55)';
      for (let q = 0, n = 0; q < W; n++) { const w = 26 + ((n * 37 + i * 11) % 50), h = H * (0.08 + 0.2 * (((n * 53 + i * 29) % 100) / 100)); g.fillRect(q, H - h, w, h); q += w + 3; }
    } });
    m.position.set(x, 7.5, z === 0 ? 0.03 : 167.97); m.rotation.y = z === 0 ? 0 : Math.PI;
    b.group.add(m);
  });
  for (let i = 0; i < 8; i++)
    // Nur am Außenrand: Innen schob sich das Schild in der Kurve zwischen Kamera und Fahrer.
    for (const q of [9]) {
      const s = i * DECK + 7,
        f = rand(s, q);
      const nr = schild(['P' + (8 - i)], 2.36, 1.12, { grund: tinte, farbe: gold, leuchtet: true, px: 96 });
      nr.position.set(...f.p(0, 2.975, 0.36));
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
