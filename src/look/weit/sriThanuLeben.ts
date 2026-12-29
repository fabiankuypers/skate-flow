/** src/look/weit/sriThanuLeben.ts: Was sich in Sri Thanu leise von selbst bewegt: Boote auf der Bucht, Papierlaternen, Möwen, ein Paddler. */
import type { Group } from 'three';
import { scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ball, longtail, surfboard } from '../ortBau';
import { at } from '../tropenBau';
import type { Buehne } from './leben';
import { blasen } from './mengeBlase';
import { BLASE, Schubser } from './mengeSchubs';
import { AUFTRIEB } from './eigenheit/sriThanu';
import { RUMMEL } from './rummel';

const F0 = at(0, 0, 0, 0), M = -0.92;
const mod = (a: number, b: number): number => ((a % b) + b) % b;
const weich = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Eine Yogafigur am Ursprung: Krieger (Blick nach +z), Baum oder Schneidersitz. */
function yogi(k: Kit, art: 'krieger' | 'baum' | 'sitz', stoff: Tint, haut: Tint, haar: Tint): void {
  const bein = (p: readonly P3[], t: Tint = stoff): void => k.tube('cloth', p, [0.095, 0.075, 0.05], 8, t), arm = (p: readonly P3[]): void => k.tube('paint', p, [0.05, 0.043, 0.032], 7, haut);
  const h = art === 'krieger' ? 0.68 : art === 'baum' ? 0.92 : 0.12;
  if (art === 'krieger') { bein([[0.02, h, 0.06], [0.04, 0.52, 0.52], [0.04, 0.06, 0.56]]); bein([[-0.02, h, -0.06], [-0.04, 0.4, -0.46], [-0.05, 0.05, -0.86]]); for (const z of [0.62, -0.88]) k.tube('paint', [[0, 0.045, z - 0.08], [0, 0.04, z + 0.1]], [0.045, 0.03], 7, haut); }
  else if (art === 'baum') { bein([[0.07, h, 0], [0.06, 0.48, 0.01], [0.04, 0.05, 0]]); bein([[-0.07, h, 0], [-0.42, 0.72, 0.1], [-0.03, 0.56, 0.05]]); k.tube('paint', [[0.04, 0.04, -0.06], [0.04, 0.035, 0.15]], [0.045, 0.03], 7, haut); }
  else for (const e of [-1, 1]) bein([[e * 0.09, h, 0], [e * 0.4, 0.13, 0.2], [-e * 0.12, 0.07, 0.36]]);
  k.tube('cloth', [[0, h - 0.06, 0], [0, h + 0.12, 0], [0, h + 0.36, 0.01], [0, h + 0.5, 0]], [0.13, 0.115, 0.145, 0.06], 10, stoff);
  k.tube('paint', [[0, h + 0.46, 0], [0, h + 0.6, 0.01]], 0.045, 7, haut);
  ball(k, [0, h + 0.71, 0.02], 0.1, haut, 'paint', 11, 1.15); ball(k, [0, h + 0.755, -0.015], 0.107, haar, 'paint', 11, 0.95); ball(k, [0, h + 0.88, -0.03], 0.05, haar, 'paint', 8);
  const s = h + 0.44;
  if (art === 'krieger') { arm([[0, s, 0.1], [0, s + 0.01, 0.4], [0, s, 0.72]]); arm([[0, s, -0.1], [0, s + 0.01, -0.4], [0, s, -0.72]]); }
  else if (art === 'baum') for (const e of [-1, 1]) arm([[e * 0.14, s, 0], [e * 0.24, s + 0.36, 0.02], [e * 0.02, s + 0.72, 0.02]]);
  else for (const e of [-1, 1]) arm([[e * 0.15, s, 0], [e * 0.27, s - 0.24, 0.1], [e * 0.36, 0.21, 0.24]]);
}

/** Jemand liegt in der Hängematte von a nach b (Aufhängung) mit Durchhang sag und schaut in den Himmel. */
function lieger(k: Kit, a: P3, b: P3, sag: number, stoff: Tint, haut: Tint, haar: Tint): void {
  const P = (t: number, hoch: number, seit = 0): P3 => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t - ((b[2] - a[2]) / L) * seit, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t) + hoch + 0.15, a[2] + (b[2] - a[2]) * t + ((b[0] - a[0]) / L) * seit]; };
  k.tube('cloth', [P(0.36, 0.14), P(0.42, 0.15), P(0.52, 0.13)], [0.1, 0.15, 0.13], 9, stoff);
  for (const e of [-1, 1]) { k.tube('cloth', [P(0.52, 0.13, e * 0.08), P(0.62, 0.22, e * 0.11), P(0.72, 0.12, e * 0.07)], [0.09, 0.075, 0.05], 7, scale(stoff, 0.8)); k.tube('paint', [P(0.38, 0.16, e * 0.15), P(0.34, 0.22, e * 0.3), P(0.29, 0.2, e * 0.08)], [0.05, 0.042, 0.03], 6, haut); }
  ball(k, P(0.29, 0.22), 0.11, haut, 'paint', 10); ball(k, P(0.275, 0.23), 0.112, haar, 'paint', 10, 0.95);
}

export function lebenSriThanu(b: Buehne): void {
  const yogis: { g: Group; x: number; z: number; ph: number; sitz: boolean }[] = [];
  // Yoga am Ende des Stegs: Alle schauen in die Sonne und atmen im selben Takt
  const K = ['#d9743f', '#2f8f94', '#b0486a', '#7a4a8a', '#e8b23a', '#f2e6cc'] as const, H = ['#b87f58', '#9a6644', '#e2b08c', '#c68d63'] as const, HAAR = ['#2a1c14', '#6b4626', '#1a1412', '#a8763c'] as const;
  ([[-40.6, 63.2, 'sitz'], [-38.2, 62.9, 'krieger'], [-38.2, 64.9, 'krieger'], [-38.2, 66.9, 'krieger'], [-35.8, 63.1, 'baum'], [-35.8, 65.1, 'baum'], [-40.6, 65.2, 'sitz']] as const).forEach(([x, z, art], i) => {
    b.stueck((k) => k.box('cloth', at(x, 0, z, 270), -0.36, 0.36, 0.004, 0.026, -0.95, 0.95, K[(i + 3) % 5]!, 'u'));
    const g = b.stueck((k) => yogi(k, art, K[i % 6]!, H[i % 4]!, HAAR[(i * 3) % 4]!));
    g.position.set(x, 0.026, z); g.rotation.y = -Math.PI / 2;
    yogis.push({ g, x, z, ph: ((i * 5) % 7) / 7, sitz: art === 'sitz' });
    b.jeBild((t) => { const a = Math.sin(t * 0.9); g.scale.set(1 + 0.012 * a, 1 + 0.014 * a, 1 + 0.012 * a); g.rotation.z = art === 'baum' ? 0.02 * Math.sin(t * 0.7 + i) : 0; });
  });
  // Wer sie umfährt, bringt sie aus der Ruhe: Sie trudeln beiseite, atmen durch und kehren auf ihre Matte zurück
  const schubs = new Schubser(yogis.map(({ x, z, ph }) => ({ x, y: 0, z, ph })), (_x, _y, _z, x, z) => (x > -41.6 && x < -16.4 && z > 58.4 && z < 69.6 ? 0 : null)), blase = blasen((b as unknown as { own: { geometries: { dispose(): void }[] } }).own);
  b.group.add(blase.mesh);
  b.jeBild(() => {
    schubs.schritt(RUMMEL);
    blase.leer();
    const hebt = RUMMEL.x < 20 ? AUFTRIEB.h : 0;
    schubs.wer.forEach((s, i) => { const y = yogis[i]!; y.g.position.set(y.x + s.dx, 0.026 + s.dy + (y.sitz ? 1.5 : 0.9) * hebt, y.z + s.dz); y.g.rotation.y = -Math.PI / 2 + s.spin; y.g.rotation.x = s.kipp; if (s.blase !== BLASE.keine) blase.dazu(y.x + s.dx, s.dy + 1.75, y.z + s.dz, s.blase, s.blaseAlter); });
    blase.fertig();
  });
  // In einigen Hängematten liegt schon jemand
  for (const [i, [a, c, sag]] of ([[[61.25, 4.7, 125.4], [65.5, 4.7, 125.4], 0.55], [[78.25, 4.7, 125.4], [82.5, 4.7, 125.4], 0.55]] as const).entries()) b.stueck((k) => lieger(k, [...a], [...c], sag, K[i % 6]!, H[(i + 1) % 4]!, HAAR[i % 4]!));
  // Langboote ziehen langsam durch die Bucht
  const B: readonly (readonly [number, number, number, number, number, Tint, Tint, Tint | null])[] = [[-170, 60, 12, 90, 0.035, '#9a6a42', '#e8b23a', '#f2e6cc'], [-64, 60, 9, 26, 0.05, '#8c5f3c', '#2f8f94', null], [-150, -60, 60, 14, -0.03, '#a5764c', '#d9743f', '#e8b23a']];
  B.forEach(([cx, cz, rx, rz, w, farbe, band, dach], i) => {
    const g = b.stueck((k) => {
      longtail(k, F0, { len: 10, tint: farbe, band, canopy: dach });
      k.tube('cloth', [[0, 0.7, -3.6], [0, 1.3, -3.6]], [0.18, 0.15], 7, '#efe6d2'); ball(k, [0, 1.5, -3.6], 0.13, '#a8714a');
    });
    b.jeBild((t) => { const a = t * w + i * 2.1; g.position.set(cx + Math.sin(a) * rx, M + 0.06 + Math.sin(t * 0.9 + i) * 0.05, cz + Math.cos(a) * rz); g.rotation.set(0, Math.atan2(Math.cos(a) * rx * w, -Math.sin(a) * rz * w), Math.sin(t * 0.8 + i) * 0.025); });
  });
  // Paddler stehen auf ihren Brettern und treiben mit der Sonne
  for (const [i, [x, z, c]] of ([[-34, 34, '#d9743f'], [-38, 96, '#2f8f94'], [-62, 78, '#e8b23a']] as const).entries()) {
    const g = b.stueck((k) => {
      surfboard(k, [0, 0.08, 0], 3.2, '#f2ead8', [0, 0, 1], [1, 0, 0], c);
      for (const e of [-0.13, 0.13]) k.tube('cloth', [[e, 0.1, 0], [e, 0.52, 0.05], [e * 0.8, 0.95, 0]], [0.06, 0.07, 0.09], 7, '#a8714a');
      k.tube('cloth', [[0, 0.9, 0], [0, 1.2, 0.03], [0, 1.46, 0]], [0.15, 0.14, 0.17], 9, c);
      ball(k, [0, 1.66, 0.02], 0.12, '#a8714a', 'paint', 9, 1.1); ball(k, [0, 1.74, -0.03], 0.125, '#3a2a20', 'paint', 9, 0.8);
      k.tube('cloth', [[0.17, 1.42, 0], [0.4, 1.2, 0.2], [0.42, 1.0, 0.42]], 0.045, 6, '#a8714a'); k.tube('cloth', [[-0.17, 1.42, 0], [0.1, 1.36, 0.3], [0.38, 1.62, 0.4]], 0.045, 6, '#a8714a');
      k.tube('teak', [[0.36, 1.86, 0.36], [0.46, 0.2, 0.52]], 0.018, 6, '#c9a064'); k.tube('paint', [[0.46, 0.3, 0.52], [0.49, -0.12, 0.57]], [0.05, 0.1], 7, c);
    });
    b.jeBild((t) => { const a = t * 0.05 + i * 2; g.position.set(x + Math.sin(a) * 5, M + 0.02 + Math.sin(t * 0.9 + i) * 0.03, z + Math.cos(a * 0.8) * 8); g.rotation.set(0, Math.sin(a * 0.7) * 1.1 + i, Math.sin(t * 0.7 + i * 2) * 0.03); });
  }
  // Einzelne Papierlaternen steigen vom Strand auf und verglühen über dem Meer
  const r = rng(77);
  for (let s = 0; s < 7; s++) {
    const cx = -14 + r() * 24, cz = 6 + r() * 116, g = b.stueck((k) => { k.tube('glow', [[0, 0, 0], [0, 0.4, 0], [0, 1.1, 0], [0, 1.3, 0]] as P3[], [0.3, 0.44, 0.46, 0.22], 9, scale('#ffb765', 0.95), { cap: false, shadow: false }); k.halo([0, 0.6, 0], 1.5, '#ffbf74', 0.4); });
    b.jeBild((t) => { const h = mod(s * 9 + t * 0.8, 62); g.position.set(cx - h * 0.9 + Math.sin(t * 0.2 + s) * 1.4, 2 + h, cz + Math.cos(t * 0.17 + s) * 2); g.scale.setScalar(Math.max(0.001, Math.min(weich(0, 5, h), 1 - weich(50, 62, h)))); });
  }
  b.schwarm(9, '#f6f1e6', 1.1, 2.8, (t, o) => { const q = t * 0.07; o.set(-70 + Math.sin(q) * 60, 30 + Math.sin(q * 2.3) * 6, 50 + Math.cos(q) * 80); }, 41, 1.8);
  b.schwarm(6, '#3a342c', 1.5, 4, (t, o) => { const q = -t * 0.05; o.set(120 + Math.sin(q) * 90, 58 + Math.sin(q * 2) * 5, 60 + Math.cos(q) * 70); }, 42, 1.1);
}
