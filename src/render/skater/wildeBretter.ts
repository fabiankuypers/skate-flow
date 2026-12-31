/**
 * src/render/skater/wildeBretter.ts: die verrückten Bretter aus data/bretter.ts als Modelle, eins je Eintrag. Oben auf y = 0 stehen die Füße
 * (vorn bei z = -0.19, hinten bei z = 0.25), dort bleibt jedes Modell flach. Achsen und Rollen kommen vom echten Brett, schwebende haben keine.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, RingGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type Mesh, type MeshBasicMaterial,
} from 'three';
import type { BrettId } from '../../data/bretter';
import { DECK_STACK_HEIGHT } from './deckGeometry';
import { Bau, bunt, gitter, KANAL_N, lang, lichter, mal, platte, rumpf, RX, RY, RZ, S, schale, scheinMaterial, T, wildMaterial, type Lichter } from './wildesBau';

const PI = Math.PI, TAU = PI * 2;
const SCHWARZ = '#15161a', CHROM = '#d7dce2', GOLD = '#ffb42e', WEISS = '#f6f2ea';

/** Was sich am fertigen Modell bewegt: t = Sekunden, dt = Bilddauer. */
type Takt = (t: number, dt: number) => void;
interface Rezept { readonly rollen?: false; /** Hohe Aufbauten zeigen beim Tragen vom Körper weg. */ readonly aussen?: true; bau(b: Bau, l: Lichter): Takt | void }

/** Fester Zufall: Jedes Modell sieht immer gleich aus. */
const wuerfel = (s: number) => (): number => { s = (s * 48271) % 2147483647; return s / 2147483647; };
const kugel = (r: number, fein = 14): SphereGeometry => new SphereGeometry(r, fein, Math.round(fein * 0.7));
const rohr = (p: readonly (readonly [number, number, number])[], r: number, n = 40, zu = false): TubeGeometry => new TubeGeometry(new CatmullRomCurve3(p.map((q) => new Vector3(...q)), zu), n, r, 8, zu);
/** Gerader Stab von a nach b. */
const stab = (a: readonly [number, number, number], b: readonly [number, number, number], r: number): TubeGeometry => rohr([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r, 2);
const rand = (b: number, n0: number, n1: number, y: number, r: number): BufferGeometry => rohr(lang(b, n0, n1).getSpacedPoints(60).slice(0, 60).map((p) => [p.x, y, -p.y] as const), r, 120, true);
function sternForm(zacken: number, aussen: number, innen: number): Shape {
  return new Shape(Array.from({ length: zacken * 2 }, (_, i) => { const a = (i / (zacken * 2)) * TAU, r = i % 2 ? innen : aussen; return new Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
}
/** Stehende Scheibe: Vorderseite zum Fahrer (z). */
const schild = (s: Shape, dicke: number): BufferGeometry => platte(s, dicke / 2, dicke, 0.004).applyMatrix4(RX(PI / 2));
/** Lauflicht über die Kanäle 1..n: Einer ist hell, die davor klingen ab. */
function lauf(l: Lichter, t: number, n: number, tempo: number, farbe: (i: number) => number, hell = 2.4, dunkel = 0.12): void {
  const k = l.uKanal.value;
  for (let i = 1; i <= n; i++) { const x = (((t * tempo - i) % n) + n) % n / n; bunt(farbe(i), dunkel + (hell - dunkel) * (1 - x) ** 3, k[i]!); }
}
/** Farbiger Schein auf dem Boden, weich nach außen. Nur unter den Füßen zu sehen (WildesModell.boden). */
function bodenschein(b: Bau, farbe: string, rx: number, rz: number, teil: string): Mesh {
  const e = b.leuchte(new RingGeometry(0, 1, 36, 9).applyMatrix4(mal(T(0, 0.012 - DECK_STACK_HEIGHT, 0), S(rx, 1, rz), RX(-PI / 2))), farbe, (p) => 0.42 * Math.max(0, 1 - Math.hypot(p.x / rx, p.z / rz)) ** 1.8, teil);
  e.name = 'brett:boden';
  return e;
}
const augen = (b: Bau, x: number, y: number, z: number, r: number, teil = ''): void => {
  for (const s of [-1, 1]) {
    b.dazu(kugel(r), '#ffffff', { rau: 0.15, teil }, T(s * x, y, z));
    b.dazu(kugel(r * 0.62), '#08090c', { rau: 0.1, teil }, T(s * (x + r * 0.5), y + r * 0.12, z - r * 0.36));
    b.dazu(kugel(r * 0.17, 8), '#ffffff', { rau: 0.1, teil }, T(s * (x + r * 0.98), y + r * 0.5, z - r * 0.72));
  }
};

const REZEPTE: Readonly<Record<BrettId, Rezept>> = {
  neon: { bau(b, l) {
    b.dazu(platte(lang(0.105, -0.41, 0.41), 0, 0.02), '#101018', { rau: 0.25 });
    b.dazu(rand(0.109, -0.414, 0.414, -0.01, 0.0085), '#ff2fa0', { glut: 1, kanal: 1 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.dazu(new BoxGeometry(0.085, 0.004, 0.014), '#0b3b40', { glut: 1, kanal: 2 + i }, mal(T(s * 0.034, 0.001, 0.3 - i * 0.12), RY(s * -0.7)));
    bodenschein(b, '#ff2fa0', 0.62, 0.85, 'schein');
    return (t) => {
      const k = l.uKanal.value;
      bunt(0.91, 2.1 + 0.4 * Math.sin(t * 5), k[1]!);
      for (let i = 0; i < 6; i++) bunt(0.5, 0.15 + 2.2 * Math.max(0, Math.sin(t * 7 - i * 0.9)) ** 3, k[2 + i]!);
    };
  } },
  banane: { bau(b) {
    const y = (z: number): number => -0.047 + 0.42 * z * z, r = wuerfel(7);
    const flecken = Array.from({ length: 26 }, () => [r() * TAU, (r() - 0.5) * 0.9, 0.012 + r() * 0.028] as const);
    b.dazu(rumpf([[-0.62, y(0.62) + 0.045, 0.014, 0.014], [-0.56, y(0.56), 0.026, 0.024], [-0.46, y(0.46), 0.07, 0.048], [-0.25, y(0.25), 0.108, 0.047], [0, y(0), 0.118, 0.047], [0.25, y(0.25), 0.108, 0.047], [0.44, y(0.44), 0.07, 0.046], [0.53, y(0.53), 0.034, 0.03], [0.57, y(0.57), 0.02, 0.02]], 54, 16, 1.75), (p) => {
      if (p.z < -0.575 || p.z > 0.545) return '#4a3510';
      if (p.z < -0.52) return '#8f9a2c';
      const a = Math.atan2(p.x, p.y - y(p.z));
      for (const [w, z, g] of flecken) if (Math.hypot(Math.atan2(Math.sin(a - w), Math.cos(a - w)) * 0.1, p.z - z) < g) return '#a8791a';
      return Math.abs(p.x) > 0.095 ? '#f0b90f' : '#ffd62b';
    }, { rau: 0.42 });
    // Der kleine blaue Aufkleber
    b.dazu(new CylinderGeometry(0.036, 0.036, 0.003, 22), '#1c55c9', { rau: 0.3 }, mal(T(0.02, 0.003, 0.03), RZ(-0.04), S(1, 1, 1.35)));
    b.dazu(new CylinderGeometry(0.022, 0.022, 0.003, 18), '#ffe04a', { rau: 0.3 }, mal(T(0.02, 0.0048, 0.03), RZ(-0.04), S(1, 1, 1.35)));
  } },
  surf: { bau(b) {
    b.dazu(rumpf([[-1.05, 0.10, 0.004, 0.004], [-0.98, 0.075, 0.075, 0.014], [-0.8, 0.032, 0.15, 0.021], [-0.45, -0.015, 0.215, 0.026], [0, -0.026, 0.235, 0.026], [0.45, -0.024, 0.21, 0.025], [0.75, -0.012, 0.15, 0.018], [0.86, -0.004, 0.09, 0.01], [0.9, 0, 0.02, 0.004]], 80, 9), (_p, u, z) => {
      const s = Math.min(Math.abs(u), 0.5 - Math.abs(u)) * 80;
      if (z < -0.62) return '#ff5a4a';
      if (z < -0.56) return '#ffffff';
      if (z < -0.51) return '#17a7a0';
      if (z > 0.6) return '#17a7a0';
      if (z > 0.54) return '#ffffff';
      if (z > 0.48) return '#ff5a4a';
      return s < 1 ? '#7a4a24' : s > 4 && s < 6 ? '#17a7a0' : s > 7 && s < 8 ? '#ffb42e' : '#fff6e2';
    }, { rau: 0.16 });
    const finne = new Shape([new Vector2(0, 0), new Vector2(0.13, 0), new Vector2(0.155, 0.075), new Vector2(0.1, 0.05)]);
    for (const [x, z, k] of [[0, 0.72, 1], [-0.1, 0.6, 0.75], [0.1, 0.6, 0.75]] as const) b.dazu(platte(finne, 0.004, 0.008, 0.002), '#17a7a0', { rau: 0.2 }, mal(T(x, -0.028, z), S(k), RZ(PI / 2), RY(-PI / 2), RX(PI)));
  } },
  buegel: { aussen: true, bau(b) {
    const halb = (t: number): number => 0.17 * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.52) / 0.48) ** 2.2)) + 0.02) * Math.min(1, 0.75 + t * 5);
    const N0 = -0.62, N1 = 0.86, um = [...Array.from({ length: 34 }, (_, i) => [halb(i / 33), N0 + ((N1 - N0) * i) / 33] as const), ...Array.from({ length: 34 }, (_, i) => [-halb(1 - i / 33), N0 + ((N1 - N0) * (33 - i)) / 33] as const)];
    b.dazu(platte(um, -0.003, 0.032, 0.012), '#e9eef2', { rau: 0.9 });
    gitter(8, 38, N0 + 0.02, N1 - 0.03, (t) => halb(t) * 0.94, 0.0005).forEach((g, i) => {
      const x = i % 8, z = Math.floor(i / 8);
      b.dazu(g, (x + 8) % 2 && z % 2 ? '#2f6fc4' : x % 2 || z % 2 ? '#9cc0ea' : '#fbfbf7', { rau: 0.95 });
    });
    // Eingeklappte Beine
    for (const s of [-1, 1]) b.dazu(stab([s * 0.05, -0.047, 0.55], [-s * 0.05, -0.047, -0.5], 0.008), CHROM, { rau: 0.3, metall: 0.9 });
    // Das Bügeleisen fährt vorn mit
    const sohle = new Shape([new Vector2(-0.06, -0.11), new Vector2(0.06, -0.11), new Vector2(0.06, -0.01), new Vector2(0.035, 0.09), new Vector2(0, 0.135), new Vector2(-0.035, 0.09), new Vector2(-0.06, -0.01)]), an = T(0, 0, -0.52);
    b.dazu(platte(sohle, 0.014, 0.013, 0.003), CHROM, { rau: 0.12, metall: 0.95 }, an);
    b.dazu(platte(sohle, 0.066, 0.05, 0.02), '#e2352b', { rau: 0.25 }, mal(an, S(0.93, 1, 0.93)));
    b.dazu(rohr([[0, 0.05, 0.075], [0, 0.125, 0.075], [0, 0.138, 0.0], [0, 0.118, -0.065], [0, 0.055, -0.075]], 0.014), '#26282d', { rau: 0.5 }, an);
    b.dazu(kugel(0.012, 10), '#ff8a1a', { glut: 2.2 }, T(0, 0.075, -0.605));
    b.dazu(rohr([[0, 0.1, -0.445], [0.06, 0.12, -0.4], [0.13, 0.03, -0.36], [0.16, 0.006, -0.22], [0.12, 0.006, 0.0], [0.15, 0.006, 0.2]], 0.005, 50), '#26282d', { rau: 0.7 });
  } },
  pizza: { bau(b) {
    const N0 = -0.44, N1 = 0.56, halb = (n: number): number => 0.29 * (N1 - n) / (N1 - N0) + 0.004, r = wuerfel(31);
    b.dazu(platte([[-0.285, N0], [0.285, N0], [0.012, N1], [-0.012, N1]], -0.012, 0.022, 0.008), '#d99a4a', { rau: 0.85 });
    gitter(12, 30, N0 + 0.03, N1 - 0.01, (t) => halb(N0 + 0.03 + (N1 - N0 - 0.04) * t) * 0.96, -0.002).forEach((g, i) => b.dazu(g, ['#ffc93c', '#ffd15a', '#ffbf30', '#f7ad2b', '#ffd867'][Math.floor(r() * 5 + (i % 3) * 0.1) % 5]!, { rau: 0.32 }));
    b.dazu(rumpf([[-0.31, -0.004, 0.02, 0.018], [-0.27, 0.008, 0.046, 0.036], [-0.12, 0.014, 0.052, 0.043], [0.02, 0.01, 0.047, 0.037], [0.15, 0.015, 0.053, 0.043], [0.27, 0.008, 0.046, 0.036], [0.31, -0.004, 0.02, 0.018]], 18, 7), (p) => (p.y > 0.03 ? (Math.sin(p.x * 61) + Math.sin(p.z * 47 + 2) > 1.15 ? '#8a4a18' : '#cf8433') : '#e6ad62'), { rau: 0.8 }, mal(T(0, 0, 0.44), RY(PI / 2)));
    for (const [x, n, g] of [[-0.12, -0.27, 0.05], [0.11, -0.2, 0.055], [-0.02, -0.06, 0.05], [0.075, 0.09, 0.044], [-0.055, 0.17, 0.042], [0.01, 0.34, 0.036]] as const) {
      b.dazu(new CylinderGeometry(g, g * 0.98, 0.008, 22), '#c22f1f', { rau: 0.35 }, T(x, 0.002, -n));
      for (let i = 0; i < 4; i++) b.dazu(new CylinderGeometry(g * 0.13, g * 0.13, 0.0088, 8), '#f0917a', { rau: 0.4 }, T(x + (r() - 0.5) * g, 0.0022, -n + (r() - 0.5) * g));
    }
    for (let i = 0; i < 6; i++) { const n = -0.33 + i * 0.13; b.dazu(kugel(1, 10), '#2f9e3c', { rau: 0.5 }, mal(T((r() - 0.5) * halb(n), 0.004, -n), RY(r() * 6), S(0.03, 0.004, 0.015))); }
    // Käse läuft über den Rand
    for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, n = -0.36 + i * 0.075, h = 0.018 + r() * 0.03; b.dazu(new CapsuleGeometry(0.011 + r() * 0.006, h, 4, 10), '#ffc93c', { rau: 0.3 }, T(s * halb(n) * 0.985, -0.012 - h / 2, -n)); }
  } },
  klavier: { bau(b, l) {
    const L = 1.12, N = 16, w = L / N;
    b.dazu(platte(lang(0.17, -L / 2 - 0.04, L / 2 + 0.04, 0.02), -0.014, 0.03), '#0c0c10', { rau: 0.12 });
    b.dazu(new BoxGeometry(0.045, 0.03, L + 0.07), '#0c0c10', { rau: 0.12 }, T(-0.148, -0.001, 0));
    b.dazu(new BoxGeometry(0.006, 0.01, L), '#b3122e', { rau: 0.95 }, T(-0.121, 0.002, 0));
    for (let i = 0; i < N; i++) {
      b.dazu(platte(lang(0.139, -w / 2 + 0.002, w / 2 - 0.002, 0.004), 0, 0.016, 0.003), WEISS, { rau: 0.18, glut: 1, kanal: 1 + (i % 12) }, T(0.026, 0, L / 2 - w * (i + 0.5)));
      if (i % 7 !== 2 && i % 7 !== 6 && i < N - 1) b.dazu(new BoxGeometry(0.16, 0.012, w * 0.52), '#0d0d12', { rau: 0.2 }, T(-0.036, 0.006, L / 2 - w * (i + 1)));
    }
    for (const s of [-1, 1]) b.dazu(new BoxGeometry(0.34, 0.034, 0.028), '#0c0c10', { rau: 0.12 }, T(0, 0, s * (L / 2 + 0.02)));
    const an = new Float32Array(KANAL_N);
    let n = 0;
    const LIED = [1, 3, 5, 8, 10, 8, 5, 3, 2, 4, 6, 9, 11, 9, 6, 4];
    return (t, dt) => {
      const jetzt = Math.floor(t * 7);
      if (jetzt !== n) { n = jetzt; an[LIED[n % LIED.length]!] = 1; an[(LIED[(n + 5) % LIED.length]! % 12) + 1] = 0.7; }
      for (let i = 1; i < KANAL_N; i++) { an[i] = an[i]! * Math.exp(-dt * 6); bunt(i / 12, 1.5 * an[i]!, l.uKanal.value[i]!); }
    };
  } },
  fisch: { aussen: true, bau(b) {
    const schuppe = (p: Vector3): string => {
      const s = Math.sin(p.z * 95 + (Math.floor(p.x * 40) % 2) * PI) * Math.sin(p.x * 120);
      if (p.y < -0.052) return '#f3f4f2';
      if (p.y < -0.02) return s > 0.35 ? '#ffffff' : '#c3d2dc';
      return s > 0.3 ? '#7fb2cf' : p.y > -0.006 ? '#2c6386' : '#4a87a8';
    };
    b.dazu(rumpf([[-0.72, 0.045, 0.01, 0.012], [-0.68, 0.045, 0.06, 0.045], [-0.56, 0.035, 0.11, 0.085], [-0.4, 0.0, 0.135, 0.075], [-0.22, -0.045, 0.145, 0.045], [0, -0.046, 0.14, 0.046], [0.24, -0.042, 0.11, 0.042], [0.42, -0.022, 0.06, 0.036], [0.5, -0.012, 0.03, 0.03]], 56, 14), schuppe, { rau: 0.2, metall: 0.15 });
    augen(b, 0.088, 0.08, -0.6, 0.036);
    b.dazu(new TorusGeometry(0.03, 0.012, 8, 18), '#f08c86', { rau: 0.35 }, mal(T(0, 0.042, -0.715), S(1, 0.8, 1)));
    for (const s of [-1, 1]) b.dazu(platte([[0, 0], [0.16, -0.07], [0.13, 0.03], [0.02, 0.06]], 0.003, 0.006, 0.002), '#e9785f', { rau: 0.35 }, mal(T(s * 0.12, -0.03, -0.32), S(s, 1, 1), RZ(-0.25)));
    b.dazu(platte([[-0.012, 0], [0.012, 0], [0.012, 0.05], [0.14, 0.24], [0.045, 0.17], [-0.045, 0.17], [-0.14, 0.24], [-0.012, 0.05]], 0.006, 0.012, 0.004), '#e9785f', { rau: 0.35, teil: 'schwanz' }, mal(RZ(PI / 2), RX(PI)));
    const schwanz = b.gruppe('schwanz');
    schwanz.position.set(0, 0.02, 0.47);
    return (t) => { schwanz.rotation.y = 0.55 * Math.sin(t * 13); schwanz.rotation.x = 0.05 * Math.sin(t * 6.5); };
  } },
  tuer: { bau(b) {
    const gruen = '#1f6b4a', hell = '#2b8a60';
    b.dazu(new BoxGeometry(0.56, 0.042, 1.36), gruen, { rau: 0.35 }, T(0, -0.0215, 0));
    for (const [z, h] of [[0.42, 0.34], [0.02, 0.3]] as const) for (const s of [-1, 1]) {
      b.dazu(new BoxGeometry(0.2, 0.004, h), '#154c35', { rau: 0.4 }, T(s * 0.125, 0.0005, z));
      b.dazu(platte(lang(0.082, -h / 2 + 0.02, h / 2 - 0.02, 0.01), 0.006, 0.008, 0.004), hell, { rau: 0.35 }, T(s * 0.125, 0, z));
    }
    // Oberlicht: Drinnen brennt noch Licht
    for (const s of [-1, 1]) b.dazu(platte(lang(0.09, -0.1, 0.1, 0.03), 0.003, 0.006), '#ffb65a', { rau: 0.2, glut: 1.1 }, T(s * 0.125, 0, -0.47));
    b.dazu(new BoxGeometry(0.16, 0.008, 0.035), GOLD, { rau: 0.22, metall: 0.9 }, T(0, 0.003, -0.215));
    b.dazu(new BoxGeometry(0.12, 0.002, 0.009), '#1a120a', {}, T(0, 0.0078, -0.215));
    b.dazu(new CylinderGeometry(0.03, 0.034, 0.012, 20), GOLD, { rau: 0.22, metall: 0.9 }, T(0.235, 0.006, 0.1));
    b.dazu(kugel(0.032, 18), GOLD, { rau: 0.18, metall: 0.95 }, T(0.235, 0.045, 0.1));
    b.dazu(new CylinderGeometry(0.009, 0.009, 0.004, 10), '#1a120a', {}, T(0.235, 0.002, 0.175));
    b.dazu(new TorusGeometry(0.042, 0.008, 10, 24), GOLD, { rau: 0.22, metall: 0.9 }, mal(T(0, 0.012, -0.32), RX(PI / 2)));
    for (const z of [-0.5, 0, 0.5]) b.dazu(new CylinderGeometry(0.012, 0.012, 0.09, 10), GOLD, { rau: 0.3, metall: 0.9 }, mal(T(-0.285, -0.01, z), RX(PI / 2)));
  } },
  disco: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.21, -0.5, 0.62, 0.03), -0.006, 0.036), '#0b0b10', { rau: 0.3 });
    gitter(4, 10, -0.48, 0.52, () => 0.195, 0, 0.045).forEach((g, i) => b.dazu(g, '#1a1a22', { rau: 0.12, glut: 1, kanal: 1 + ((i % 4) * 5 + Math.floor(i / 4) * 3) % 12 }));
    b.dazu(stab([0, 0, -0.57], [0, 0.17, -0.57], 0.012), CHROM, { rau: 0.2, metall: 0.95 });
    const r = wuerfel(11);
    // Spiegelkugel: Jede Facette hat ihren eigenen Ton
    const kug = new IcosahedronGeometry(0.115, 5), n = kug.getAttribute('position').count, ton: string[] = Array.from({ length: n / 3 }, () => ['#ffffff', '#cfe6ff', '#ffd9f3', '#fff3c4', '#8f9bb0'][Math.floor(r() * 5)]!);
    let i = 0;
    b.dazu(kug, () => ton[Math.floor(i++ / 3)]!, { rau: 0.08, metall: 1, teil: 'kugel', kante: 0.02 });
    b.gruppe('kugel').position.set(0, 0.27, -0.57);
    // Lichtstrahlen, die mit der Kugel kreisen
    for (let j = 0; j < 7; j++) b.leuchte(new ConeGeometry(0.075, 1.1, 10, 10, true).applyMatrix4(mal(RY((j / 7) * TAU), RZ(PI / 2 + (j % 2 ? 0.35 : -0.2)), T(0, -0.55, 0))), ['#ff3fa4', '#35e0ff', '#ffe14a', '#7bff5a', '#a45bff', '#ff7a2e', '#4a7bff'][j]!, (p) => 0.42 * Math.max(0, 1 - p.length() / 1.05) ** 1.6, 'kugel');
    bodenschein(b, '#a45bff', 0.8, 1.05, 'schein');
    return (t) => {
      const s = Math.floor(t * 4.2);
      for (let k = 1; k < KANAL_N; k++) bunt(((k * 7 + s * 5) % 12) / 12, (k * 5 + s * 3) % 4 === 0 ? 0.12 : 1.5 * (0.45 + 0.55 * (1 - ((t * 4.2) % 1))), l.uKanal.value[k]!);
      b.gruppe('kugel').rotation.y = t * 2.4;
    };
  } },
  baum: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.13, -0.46, 0.66, 0.05), 0, 0.024), '#a5262b', { rau: 0.5 });
    b.dazu(rand(0.131, -0.461, 0.661, -0.006, 0.012), '#ffffff', { rau: 1 });
    const an = T(0, 0, -0.5), r = wuerfel(5);
    b.dazu(new CylinderGeometry(0.03, 0.038, 0.1, 10), '#5b3a1e', { rau: 0.95 }, mal(an, T(0, 0.05, 0)));
    for (let e = 0; e < 5; e++) {
      const y = 0.08 + e * 0.115, R = 0.2 - e * 0.034, zack = 22, p: number[] = [];
      // Äste als gezackter Schirm, oben auf jeder Lage etwas Schnee
      for (let i = 0; i < zack; i++) {
        const a = (i / zack) * TAU, c = ((i + 1) / zack) * TAU, ra = R * (i % 2 ? 0.72 : 1), rc = R * (i % 2 ? 1 : 0.72);
        p.push(0, y + 0.17, 0, Math.sin(a) * ra, y - (i % 2 ? 0 : 0.03), Math.cos(a) * ra, Math.sin(c) * rc, y - (i % 2 ? 0.03 : 0), Math.cos(c) * rc);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      g.computeVertexNormals();
      b.dazu(g, (q) => (Math.hypot(q.x, q.z) < 0.01 ? '#e8f4ee' : Math.hypot(q.x, q.z) > R * 0.9 ? '#2f8f4a' : '#176034'), { rau: 0.85 }, an);
      for (let i = 0; i < 7 - e; i++) { const a = (i / (7 - e)) * TAU + e; b.dazu(kugel(0.017, 10), WEISS, { rau: 0.2, glut: 1, kanal: 1 + Math.floor(r() * 8) }, mal(an, T(Math.sin(a) * R * 0.93, y - 0.012, Math.cos(a) * R * 0.93))); }
    }
    b.dazu(schild(sternForm(5, 0.07, 0.03), 0.02), '#ffd23a', { rau: 0.3, glut: 1, kanal: 9 }, mal(an, T(0, 0.75, 0)));
    // Geschenke auf dem Tail
    for (const [x, z, s, f, band] of [[-0.02, 0.53, 0.15, '#2f6fc4', '#ffe14a'], [0.03, 0.51, 0.09, '#35b06a', '#ff4a5a']] as const) {
      const y = s === 0.09 ? 0.15 : 0, m = mal(T(x, y + s / 2, z), RY(s * 4));
      b.dazu(new BoxGeometry(s, s, s), f, { rau: 0.35 }, m);
      for (const q of [0, PI / 2]) b.dazu(new BoxGeometry(s * 0.2, s * 1.03, s * 1.03), band, { rau: 0.25 }, mal(m, RY(q)));
      for (const q of [-1, 1]) b.dazu(new TorusGeometry(s * 0.17, s * 0.05, 6, 14), band, { rau: 0.25 }, mal(m, T(q * s * 0.17, s * 0.6, 0), RZ(q * 0.5)));
    }
    return (t) => {
      for (let k = 1; k <= 8; k++) bunt([0, 0.12, 0.33, 0.6][k % 4]!, 0.15 + 2.3 * Math.max(0, Math.sin(t * 4.5 + k * 2.1)) ** 2, l.uKanal.value[k]!);
      bunt(0.13, 1.6 + 0.9 * Math.sin(t * 9), l.uKanal.value[9]!);
    };
  } },
  wanne: { aussen: true, bau(b) {
    // Innen steht er auf dem Boden der Wanne (y = 0).
    b.dazu(schale([[-0.05, 0.02, 0.04], [-0.05, 0.16, 0.44], [-0.02, 0.215, 0.53], [0.09, 0.247, 0.576], [0.12, 0.255, 0.588], [0.15, 0.262, 0.6], [0.21, 0.275, 0.62], [0.225, 0.3, 0.645], [0.238, 0.298, 0.643], [0.236, 0.272, 0.617], [0.2, 0.258, 0.6], [0.06, 0.225, 0.555], [0.004, 0.19, 0.5], [0, 0.02, 0.04]], 56), (_p, u, ring) => ((ring === 3 || ring === 4) && (Math.round(u * 56) + ring) % 2 === 0 ? '#45b7d8' : '#fbfaf6'), { rau: 0.08 });
    for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { b.dazu(kugel(0.032, 12), GOLD, { rau: 0.2, metall: 0.95 }, T(s * 0.18, -0.045, z)); b.dazu(kugel(0.02, 10), GOLD, { rau: 0.2, metall: 0.95 }, T(s * 0.205, -0.075, z)); }
    const r = wuerfel(19);
    // Schaum an den Enden und Rändern, dort wo keine Füße stehen
    for (let i = 0; i < 74; i++) {
      const a = r() * TAU, q = 0.78 + r() * 0.2, x = Math.sin(a) * 0.235 * q, z = Math.cos(a) * 0.56 * q, g = 0.028 + r() * 0.04;
      b.dazu(kugel(g, 10), i % 9 === 0 ? '#dff2ff' : '#ffffff', { rau: 0.35 }, T(x, 0.15 + r() * 0.05 + (Math.abs(z) > 0.42 ? 0.05 : 0), z));
    }
    // Quietscheente
    const e = mal(T(0.05, 0.3, -0.44), RY(0.5));
    b.dazu(kugel(1, 16), '#ffd21f', { rau: 0.2 }, mal(e, S(0.058, 0.045, 0.075)));
    b.dazu(kugel(0.04, 16), '#ffd21f', { rau: 0.2 }, mal(e, T(0, 0.066, -0.035)));
    b.dazu(new ConeGeometry(0.02, 0.04, 10), '#ff7a1a', { rau: 0.25 }, mal(e, T(0, 0.06, -0.085), S(1.2, 0.6, 1), RX(-PI / 2)));
    b.dazu(new ConeGeometry(0.022, 0.05, 10), '#ffd21f', { rau: 0.2 }, mal(e, T(0, 0.025, 0.08), RX(0.9)));
    for (const s of [-1, 1]) b.dazu(kugel(0.007, 8), '#111111', { rau: 0.1 }, mal(e, T(s * 0.022, 0.078, -0.066)));
    // Brause
    b.dazu(rohr([[-0.1, 0.2, -0.63], [-0.1, 0.42, -0.64], [-0.09, 0.6, -0.61], [-0.06, 0.66, -0.52], [-0.05, 0.63, -0.45]], 0.012), CHROM, { rau: 0.1, metall: 1 });
    b.dazu(new CylinderGeometry(0.02, 0.07, 0.045, 20), CHROM, { rau: 0.1, metall: 1 }, mal(T(-0.048, 0.605, -0.43), RX(-0.35)));
    for (const s of [-1, 1]) b.dazu(new TorusGeometry(0.022, 0.008, 8, 14), GOLD, { rau: 0.2, metall: 0.95 }, T(-0.1 + s * 0.05, 0.27, -0.63));
    for (let i = 0; i < 8; i++) b.dazu(new CapsuleGeometry(0.004, 0.03, 3, 6), '#8fd8ff', { rau: 0.05, glut: 0.35, teil: `tropfen${i % 2}` }, T(-0.048 + (r() - 0.5) * 0.1, 0.5 - (i % 4) * 0.07, -0.42 + (r() - 0.5) * 0.07));
    return (t) => { for (const i of [0, 1]) { const u = (t * 2.6 + i * 0.5) % 1; b.gruppe(`tropfen${i}`).position.y = 0.06 - 0.24 * u * u; } };
  } },
  teppich: { rollen: false, bau(b) {
    const N = 1.45, B = 0.36, rot = '#a3172f', blau = '#1d2f73', gold = '#f0b638';
    const muster = (i: number, j: number): string => {
      const nx = 15, nz = 45, x = Math.min(i, nx - 1 - i), z = Math.min(j, nz - 1 - j);
      if (x === 0 || z === 0) return gold;
      if (x === 1 || z === 1) return (i + j) % 2 ? blau : '#f7ead0';
      if (x === 2 || z === 2) return gold;
      const dx = Math.abs(i - 7), dz = Math.abs(((j - 4) % 12) - 6), d = dx + dz;
      return d === 5 ? gold : d === 4 ? '#f7ead0' : d < 4 ? (d % 2 ? '#e2661f' : blau) : (i + j) % 6 === 0 ? '#d43a4a' : rot;
    };
    for (const u of [0, 1]) gitter(15, 45, -N / 2, N / 2, () => B / 2 * 1.35, u ? -0.008 : -0.001).forEach((g, i) => b.dazu(g, u ? '#7c1326' : muster(i % 15, Math.floor(i / 15)), { rau: 0.95, teil: 'tuch' }));
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) b.dazu(new CapsuleGeometry(0.006, 0.07, 3, 6), gold, { rau: 0.8, teil: 'tuch' }, mal(T(((i / 15) * 2 - 1) * B / 2 * 1.32, -0.006, s * (N / 2 + 0.035)), RX(PI / 2)));
    bodenschein(b, '#c79bff', 0.55, 0.95, 'schein');
    let netz: Mesh | null = null, ruhe: Float32Array | null = null;
    return (t) => {
      netz ??= b.gruppe('tuch').children[0] as Mesh;
      const p = netz.geometry.getAttribute('position') as BufferAttribute, n = netz.geometry.getAttribute('normal') as BufferAttribute;
      ruhe ??= (p.array as Float32Array).slice();
      for (let i = 0; i < p.count; i++) {
        const z = ruhe[i * 3 + 2]!, a = 0.012 + 0.075 * Math.max(0, Math.abs(z - 0.03) - 0.3), w = z * 8.5 + t * 7, unten = ruhe[i * 3 + 1]! < -0.004 ? -1 : 1;
        p.setY(i, ruhe[i * 3 + 1]! + a * Math.sin(w) - 0.006);
        n.setXYZ(i, 0, unten, -unten * a * 8.5 * Math.cos(w));
      }
      p.needsUpdate = n.needsUpdate = true;
    };
  } },
  blaulicht: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.13, -0.5, 0.5, 0.06), -0.002, 0.024), '#f4f6f8', { rau: 0.2 });
    gitter(4, 16, -0.42, 0.42, () => 0.112, 0).forEach((g, i) => b.dazu(g, (i % 4 + Math.floor(i / 4)) % 2 ? '#1346b8' : '#f3e33a', { rau: 0.35 }));
    for (const z of [-0.45, 0.47]) {
      b.dazu(platte(lang(0.17, -0.035, 0.035, 0.02), 0.022, 0.026), SCHWARZ, { rau: 0.4 }, T(0, 0, z));
      for (const s of [-1, 1]) {
        b.dazu(new CylinderGeometry(0.036, 0.042, 0.07, 20), s < 0 ? '#1846ff' : '#ff1c1c', { rau: 0.08, glut: 1, kanal: s < 0 ? 1 : 2 }, T(s * 0.1, 0.056, z));
        b.dazu(kugel(0.036, 16), s < 0 ? '#1846ff' : '#ff1c1c', { rau: 0.08, glut: 1, kanal: s < 0 ? 1 : 2 }, T(s * 0.1, 0.09, z));
      }
      b.dazu(new BoxGeometry(0.07, 0.05, 0.05), CHROM, { rau: 0.15, metall: 1 }, T(0, 0.045, z));
    }
    for (const [teil, farbe, x] of [['blau', '#2a5cff', -0.1], ['rot', '#ff2020', 0.1]] as const) {
      for (const s of [0, PI]) b.leuchte(new ConeGeometry(0.3, 1.5, 16, 12, true).applyMatrix4(mal(RY(s), RX(PI / 2 + 0.06), T(0, -0.75, 0))), farbe, (p) => 0.4 * Math.max(0, 1 - p.length() / 1.45) ** 1.8, teil);
      b.gruppe(teil).position.set(x, 0.08, -0.45);
      bodenschein(b, farbe, 0.95, 1.2, `${teil}Boden`);
    }
    return (t) => {
      const u = (t * 1.9) % 1, blitz = (v: number): number => (v < 0.07 || (v > 0.13 && v < 0.2) || (v > 0.26 && v < 0.33) ? 1 : 0), an = blitz(u), aus = blitz((u + 0.5) % 1), k = l.uKanal.value;
      k[1]!.set(0.1, 0.25, 1).multiplyScalar(0.25 + 5 * an);
      k[2]!.set(1, 0.05, 0.04).multiplyScalar(0.25 + 4 * aus);
      b.gruppe('blauBoden').visible = an > 0;
      b.gruppe('rotBoden').visible = aus > 0;
      b.gruppe('blau').rotation.y = t * 7;
      b.gruppe('rot').rotation.y = -t * 7 + 1;
    };
  } },
  hai: { aussen: true, bau(b) {
    const haut = (p: Vector3): string => (p.z < -0.5 && p.y < 0.075 ? '#f1f3f3' : p.y < -0.055 ? '#f1f3f3' : Math.abs(p.z + 0.43) < 0.05 && Math.abs(p.x) > 0.13 && Math.sin(p.z * 260) > 0.3 ? '#35434f' : '#66798a');
    b.dazu(rumpf([[-1.0, 0.17, 0.012, 0.012], [-0.95, 0.165, 0.07, 0.045], [-0.8, 0.14, 0.13, 0.075], [-0.6, 0.075, 0.175, 0.095], [-0.42, 0.0, 0.19, 0.065], [-0.24, -0.045, 0.195, 0.045], [0, -0.046, 0.18, 0.046], [0.26, -0.044, 0.135, 0.044], [0.48, -0.03, 0.08, 0.042], [0.66, -0.012, 0.035, 0.03]], 48, 14), haut, { rau: 0.32 });
    augen(b, 0.125, 0.175, -0.74, 0.027);
    for (const s of [-1, 1]) b.dazu(platte([[0, 0.07], [0.27, -0.12], [0.24, -0.15], [0, -0.06]], 0.006, 0.014, 0.005), '#5b6d7d', { rau: 0.35 }, mal(T(s * 0.15, -0.03, -0.32), S(s, 1, 1), RZ(-0.06)));
    // Rückenflosse hinter dem hinteren Fuß
    b.dazu(platte([[0, 0], [0.2, 0], [0.235, 0.21], [0.19, 0.22], [0.08, 0.11]], 0.009, 0.018, 0.007), '#5b6d7d', { rau: 0.35 }, mal(T(0, -0.02, 0.37), RY(-PI / 2), RX(PI / 2)));
    b.dazu(platte([[0, -0.03], [0.07, -0.03], [0.24, -0.1], [0.19, 0.0], [0.16, 0.03], [0.28, 0.27], [0.21, 0.26], [0, 0.03]], 0.009, 0.018, 0.007), '#5b6d7d', { rau: 0.35, teil: 'schwanz' }, mal(RY(-PI / 2), RX(PI / 2)));
    const schwanz = b.gruppe('schwanz');
    schwanz.position.set(0, -0.01, 0.62);
    // Maul: oben Rachen und Zähne fest am Kopf, unten der Kiefer, der zuschnappt
    b.dazu(rumpf([[-0.93, 0.105, 0.03, 0.02], [-0.84, 0.08, 0.1, 0.03], [-0.62, 0.02, 0.135, 0.03], [-0.55, 0.0, 0.05, 0.02]], 20, 5), '#8f1626', { rau: 0.4 });
    b.dazu(rumpf([[-0.36, 0.0, 0.03, 0.012], [-0.27, -0.004, 0.092, 0.02], [-0.06, -0.006, 0.14, 0.026], [0.02, 0, 0.1, 0.03]], 22, 5), (p) => (p.y > 0.002 ? '#b32338' : '#eceeee'), { rau: 0.4, teil: 'kiefer' });
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * 2, x = Math.sin(a * 1.35) * 0.115, z = -0.93 + 0.22 * a * a, y = 0.085 - 0.03 * a * a;
      b.dazu(new ConeGeometry(0.013, 0.042, 4), '#ffffff', { rau: 0.15 }, mal(T(x, y - 0.008, z), RX(PI)));
      if (i % 2 === 0) b.dazu(new ConeGeometry(0.012, 0.036, 4), '#ffffff', { rau: 0.15, teil: 'kiefer' }, T(x * 0.86, 0.022, -0.32 + 0.2 * a * a));
    }
    const kiefer = b.gruppe('kiefer');
    kiefer.position.set(0, 0.0, -0.56);
    return (t) => {
      const u = (t * 1.5) % 1, auf = u < 0.62 ? Math.sin((u / 0.62) * PI * 0.5) : Math.max(0, 1 - (u - 0.62) / 0.09);
      kiefer.rotation.x = 0.23 - 0.42 * auf + 0.05;
      schwanz.rotation.y = 0.4 * Math.sin(t * 8);
    };
  } },
  rakete: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.125, -0.46, 0.46, 0.05), 0, 0.03), '#f5f5f2', { rau: 0.2 });
    gitter(2, 9, -0.36, 0.36, () => 0.1, 0.0008).forEach((g, i) => b.dazu(g, (i + Math.floor(i / 2)) % 2 ? '#1b1c22' : '#f5f5f2', { rau: 0.3 }));
    b.dazu(rumpf([[-0.8, 0.03, 0.004, 0.004], [-0.74, 0.024, 0.034, 0.026], [-0.6, 0.004, 0.09, 0.048], [-0.44, -0.02, 0.125, 0.04], [-0.4, -0.024, 0.12, 0.03]], 26, 7), '#e4291f', { rau: 0.18 });
    for (const s of [-1, 1]) {
      b.dazu(new LatheGeometry([[0.0, 0.36], [0.02, 0.345], [0.045, 0.28], [0.06, 0.2], [0.064, 0.1], [0.064, -0.3], [0.05, -0.34], [0.034, -0.35], [0.058, -0.42], [0.052, -0.42], [0.02, -0.35]].map(([x, y]) => new Vector2(x, y)), 24), (p) => (p.z < -0.2 ? '#e4291f' : p.z > 0.33 ? '#50555c' : Math.abs(p.z - 0.05) < 0.05 ? '#f0b638' : '#f5f5f2'), { rau: 0.18, metall: 0.1 }, mal(T(s * 0.195, 0.012, 0.02), RX(-PI / 2)));
      for (const w of [0.35, 1.9]) b.dazu(platte([[0, -0.09], [0.1, -0.16], [0.1, -0.08], [0, 0.07]], 0.004, 0.008, 0.002), '#e4291f', { rau: 0.2 }, mal(T(s * 0.195, 0.012, 0.24), S(s, 1, 1), RZ(w), T(0.055, 0, 0)));
      b.dazu(kugel(0.02, 12), '#8fe3ff', { rau: 0.05, metall: 0.4 }, T(s * 0.195, 0.066, -0.12));
      b.dazu(new ConeGeometry(0.036, 0.2, 12), '#fff4c0', { glut: 1, kanal: 1, teil: 'flamme' }, mal(T(s * 0.195, 0.012, 0.1), RX(PI / 2)));
      b.leuchte(new ConeGeometry(0.075, 0.62, 16, 6, true).applyMatrix4(mal(T(s * 0.195, 0.012, 0.31), RX(PI / 2))), '#ff7a14', (p) => 1.6 * Math.max(0, 0.5 - p.y / 0.62), 'flamme');
    }
    const flamme = b.gruppe('flamme');
    flamme.position.z = 0.44;
    bodenschein(b, '#ff7a14', 0.6, 0.8, 'schein');
    b.gruppe('schein').position.z = 0.6;
    return (t) => {
      const f = 1 + 0.22 * Math.sin(t * 47) + 0.14 * Math.sin(t * 71 + 1);
      flamme.scale.set(1, 1, f);
      l.uKanal.value[1]!.set(1, 0.62, 0.2).multiplyScalar(3.2 * f);
      b.gruppe('schein').scale.set(f, 1, f);
    };
  } },
  reklame: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.14, -0.5, 0.6, 0.05), 0, 0.03), '#5a0f3c', { rau: 0.25 });
    const um = lang(0.128, -0.488, 0.588).getSpacedPoints(36);
    um.slice(0, 36).forEach((p, i) => b.dazu(kugel(0.013, 8), '#fff2c8', { glut: 1, kanal: 1 + (i % 6) }, T(p.x, 0.004, -p.y)));
    for (const s of [-1, 1]) b.dazu(stab([s * 0.1, 0, -0.54], [s * 0.2, 0.56, -0.56], 0.013), GOLD, { rau: 0.2, metall: 0.95 });
    // Schild mit Stern, zwei Pfeile zeigen auf den Fahrer
    const form = lang(0.44, -0.15, 0.15, 0.13), an = T(0, 0.72, -0.56);
    b.dazu(schild(form, 0.05), '#c4142f', { rau: 0.25 }, an);
    b.dazu(schild(lang(0.4, -0.115, 0.115, 0.1), 0.06), '#1a1140', { rau: 0.2 }, an);
    form.getSpacedPoints(30).slice(0, 30).forEach((p, i) => { for (const z of [-0.03, 0.03]) b.dazu(kugel(0.015, 8), '#fff2c8', { glut: 1, kanal: 1 + (i % 6) }, mal(an, T(p.x * 0.96, p.y * 0.93, z))); });
    b.dazu(schild(sternForm(5, 0.1, 0.042), 0.075), '#ffe14a', { glut: 1, kanal: 7 }, an);
    for (const s of [-1, 1]) {
      b.dazu(schild(sternForm(5, 0.05, 0.021), 0.07), '#ffffff', { glut: 1, kanal: 8 }, mal(an, T(s * 0.19, 0.03, 0)));
      b.dazu(schild(sternForm(5, 0.035, 0.015), 0.07), '#ffffff', { glut: 1, kanal: 9 }, mal(an, T(s * 0.29, -0.03, 0)));
      const pfeil = new Shape([[0, -0.13], [0.095, -0.02], [0.038, -0.02], [0.038, 0.12], [-0.038, 0.12], [-0.038, -0.02], [-0.095, -0.02]].map(([x, y]) => new Vector2(x, y)));
      b.dazu(schild(pfeil, 0.035), '#ffb42e', { glut: 1, kanal: s < 0 ? 10 : 11 }, mal(an, T(s * 0.5, -0.2, 0.05), RZ(s * -0.55)));
    }
    bodenschein(b, '#ff4a8a', 0.8, 1.1, 'schein');
    return (t) => {
      const k = l.uKanal.value, z = Math.floor(t * 9);
      for (let i = 1; i <= 6; i++) k[i]!.set(1, 0.72, 0.28).multiplyScalar((i + z) % 3 === 0 ? 3.2 : 0.25);
      bunt(t * 0.6, 2.2, k[7]!);
      bunt(0.52, z % 4 < 2 ? 2.2 : 0.2, k[8]!);
      bunt(0.88, z % 4 < 2 ? 0.2 : 2.2, k[9]!);
      const an2 = Math.floor(t * 4) % 2;
      k[10]!.set(1, 0.4, 0.05).multiplyScalar(an2 ? 2.8 : 0.3);
      k[11]!.set(1, 0.4, 0.05).multiplyScalar(an2 ? 0.3 : 2.8);
    };
  } },
  ufo: { rollen: false, aussen: true, bau(b, l) {
    b.dazu(schale([[-0.055, 0.02, 0.02], [-0.055, 0.2, 0.2], [-0.045, 0.38, 0.38], [-0.02, 0.56, 0.56], [-0.008, 0.575, 0.575], [0.0, 0.56, 0.56], [0.001, 0.02, 0.02]], 60, 2), (p) => (Math.hypot(p.x, p.z) > 0.5 ? '#aeb8c4' : p.y < -0.04 ? '#59636f' : '#dfe5ea'), { rau: 0.18, metall: 0.75, kante: 0.5 });
    b.dazu(new TorusGeometry(0.34, 0.008, 8, 60), '#59636f', { rau: 0.3, metall: 0.8 }, mal(T(0, 0.001, 0), RX(PI / 2)));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.dazu(kugel(0.024, 12), '#e8ffe8', { rau: 0.1, glut: 1, kanal: 1 + (i % 12) }, T(Math.sin(a) * 0.545, -0.006, Math.cos(a) * 0.545)); }
    // Kanzel vorn, darin winkt der Pilot
    const an = T(0, 0, -0.37);
    b.dazu(new TorusGeometry(0.135, 0.014, 8, 34), '#59636f', { rau: 0.2, metall: 0.9 }, mal(an, T(0, 0.006, 0), RX(PI / 2)));
    b.leuchte(new SphereGeometry(0.13, 22, 12, 0, TAU, 0, PI / 2).applyMatrix4(mal(an, S(1, 1.25, 1))), '#7fe8ff', (p) => 0.05 + 0.2 * Math.max(0, p.y / 0.13) ** 3, 'glas');
    b.dazu(new CapsuleGeometry(0.028, 0.05, 4, 10), '#57c93c', { rau: 0.4 }, mal(an, T(0, 0.03, 0)));
    b.dazu(kugel(1, 18), '#6fe34c', { rau: 0.35, teil: 'pilot' }, mal(T(0, 0.045, 0), S(0.052, 0.046, 0.045)));
    for (const s of [-1, 1]) {
      b.dazu(kugel(1, 12), '#07080c', { rau: 0.05, teil: 'pilot' }, mal(T(s * 0.022, 0.05, 0.034), RZ(s * 0.5), S(0.012, 0.018, 0.01)));
      b.dazu(kugel(1, 12), '#07080c', { rau: 0.05, teil: 'pilot' }, mal(T(s * 0.022, 0.05, -0.034), RZ(s * 0.5), S(0.012, 0.018, 0.01)));
      b.dazu(stab([s * 0.016, 0.08, 0], [s * 0.034, 0.112, 0], 0.003), '#57c93c', { rau: 0.4, teil: 'pilot' });
      b.dazu(kugel(0.008, 8), '#ffe14a', { glut: 2, teil: 'pilot' }, T(s * 0.034, 0.114, 0));
    }
    const pilot = b.gruppe('pilot');
    pilot.position.set(0, 0.035, -0.37);
    const strahl = b.leuchte(new CylinderGeometry(0.26, 0.62, 0.07, 30, 1, true), '#5aff6e', (p) => (p.y > 0 ? 0.9 : 0.15), 'strahl', T(0, -0.075, 0));
    bodenschein(b, '#5aff6e', 0.95, 0.95, 'strahl');
    return (t) => {
      lauf(l, t, 12, 14, (i) => i / 12, 3, 0.15);
      pilot.rotation.z = 0.22 * Math.sin(t * 5);
      pilot.rotation.y = 0.5 * Math.sin(t * 1.7);
      strahl.parent!.scale.setScalar(1 + 0.06 * Math.sin(t * 9));
    };
  } },
  klo: { aussen: true, bau(b, l) {
    b.dazu(platte(lang(0.15, -0.52, 0.86, 0.06), 0, 0.028), '#f3efe6', { rau: 0.08 });
    const r = wuerfel(3);
    // Marmoradern
    for (let i = 0; i < 9; i++) { const z = -0.45 + i * 0.12, x = (r() - 0.5) * 0.16; b.dazu(rohr([[x - 0.06, 0.0005, z], [x, 0.0005, z + 0.05 * r()], [x + 0.03, 0.0005, z + 0.09], [x + 0.08, 0.0005, z + 0.1 + 0.05 * r()]], 0.0016, 14), i % 3 ? '#b8ad9c' : GOLD, { rau: 0.2 }); }
    b.dazu(rand(0.152, -0.522, 0.862, -0.012, 0.009), GOLD, { rau: 0.15, metall: 1 });
    const an = T(0, 0, 0.56), g = { rau: 0.22, metall: 0.8 } as const;
    b.dazu(schale([[0, 0.09, 0.11], [0.03, 0.075, 0.09], [0.1, 0.07, 0.08], [0.2, 0.125, 0.15], [0.27, 0.15, 0.18], [0.285, 0.148, 0.178], [0.28, 0.105, 0.135], [0.2, 0.08, 0.1], [0.14, 0.02, 0.03]], 40, 2.1), GOLD, g, an);
    b.dazu(new TorusGeometry(0.128, 0.026, 10, 40), '#fff6df', { rau: 0.12 }, mal(an, T(0, 0.297, 0), S(1, 0.6, 1.2), RX(PI / 2)));
    b.dazu(platte(lang(0.15, -0.17, 0.17, 0.14), 0.01, 0.02), '#fff6df', { rau: 0.12 }, mal(an, T(0, 0.47, 0.155), RX(PI / 2 - 0.12)));
    b.dazu(new BoxGeometry(0.31, 0.25, 0.12), GOLD, g, mal(an, T(0, 0.43, 0.24)));
    b.dazu(new BoxGeometry(0.33, 0.028, 0.14), GOLD, g, mal(an, T(0, 0.565, 0.24)));
    b.dazu(new CapsuleGeometry(0.01, 0.06, 4, 8), CHROM, { rau: 0.1, metall: 1 }, mal(an, T(-0.17, 0.52, 0.19), RZ(1.2)));
    // Krone auf dem Spülkasten, blinkende Lampen drumherum
    b.dazu(new CylinderGeometry(0.07, 0.06, 0.045, 24, 1, true), GOLD, g, mal(an, T(0, 0.6, 0.24)));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.dazu(new ConeGeometry(0.02, 0.06, 6), GOLD, g, mal(an, T(Math.sin(a) * 0.069, 0.65, 0.24 + Math.cos(a) * 0.069))); b.dazu(kugel(0.011, 10), '#ffffff', { glut: 1, kanal: 1 + (i % 6) }, mal(an, T(Math.sin(a) * 0.069, 0.685, 0.24 + Math.cos(a) * 0.069))); }
    lang(0.14, -0.51, 0.85).getSpacedPoints(34).slice(0, 34).forEach((p, i) => b.dazu(kugel(0.011, 8), '#ffffff', { glut: 1, kanal: 1 + (i % 12) }, T(p.x, 0.004, -p.y)));
    // Vorn der Halter mit der Rolle, das Papier flattert hinterher
    for (const s of [-1, 1]) b.dazu(stab([s * 0.075, 0, -0.46], [s * 0.075, 0.12, -0.46], 0.009), GOLD, g);
    b.dazu(stab([-0.09, 0.115, -0.46], [0.09, 0.115, -0.46], 0.008), GOLD, g);
    b.dazu(new CylinderGeometry(0.055, 0.055, 0.115, 26), '#ffffff', { rau: 0.95 }, mal(T(0, 0.115, -0.46), RZ(PI / 2)));
    for (let i = 0; i < 9; i++) b.dazu(new BoxGeometry(0.11, 0.003, 0.05), i % 2 ? '#ffffff' : '#eef3f7', { rau: 0.95, teil: `blatt${i}` });
    bodenschein(b, '#ffcf4a', 0.75, 1.2, 'schein');
    return (t) => {
      lauf(l, t, 12, 11, (i) => i / 12 + t * 0.25, 3, 0.2);
      for (let i = 0; i < 9; i++) {
        const q = b.gruppe(`blatt${i}`), w = t * 9 - i * 0.75, h = 0.012 + i * 0.006;
        q.position.set(0.05 * Math.sin(w * 0.5) * (i / 9) + 0.19 * Math.min(1, i / 4), 0.168 + h * Math.sin(w) + 0.008 * i, -0.44 + i * 0.047);
        q.rotation.set(-h * 14 * Math.cos(w) * 0.4, 0, 0.12 * Math.sin(w * 0.6));
      }
    };
  } },
};

export interface WildesModell {
  readonly group: Bau['group'];
  readonly rollen: boolean;
  /** Beim Tragen: Drehung um die Längsachse und Versatz, damit die Hand am Rand greift und Aufbauten vom Körper weg zeigen. */
  readonly tragDreh: number;
  readonly tragX: number;
  readonly triangles: number;
  /** Schein auf dem Boden zeigen oder nicht. */
  boden(an: boolean): void;
  /** wild 0..1: ab der zweiten Runde schillert alles. */
  takt(t: number, dt: number, wild: number): void;
  dispose(): void;
}

/** Greifkante des echten Bretts und Höhe der tragenden Mitte über dem Boden. */
const GRIFF = 0.105, TRAGHOEHE = 0.66;

export function baueWildesBrett(id: BrettId): WildesModell {
  const l = lichter(), mat = wildMaterial(l), schein: MeshBasicMaterial = scheinMaterial(), b = new Bau(mat, schein), rezept = REZEPTE[id];
  const takt = rezept.bau(b, l);
  b.fertig();
  b.group.name = `brett:${id}`;
  let halb = GRIFF, dreiecke = 0;
  const scheine: Mesh[] = [];
  const v = new Vector3();
  b.group.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    if (m.name === 'brett:boden') scheine.push(m);
    const p = m.geometry.getAttribute('position');
    dreiecke += (m.geometry.index?.count ?? p.count) / 3;
    if (m.material !== mat || m.parent !== b.group) return;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y < 0.05 && Math.abs(v.z) < 0.3) halb = Math.max(halb, Math.abs(v.x)); }
  });
  takt?.(0, 0);
  const runter = Math.max(0, Math.min(halb - GRIFF, TRAGHOEHE - halb));
  return {
    group: b.group, rollen: rezept.rollen !== false, tragDreh: rezept.aussen ? PI : 0, tragX: -runter, triangles: dreiecke,
    boden(an) { for (const m of scheine) m.visible = an; },
    takt(t, dt, wild) {
      l.uZeit.value = t % 1000;
      l.uWild.value = 0.55 * wild;
      takt?.(t, dt);
    },
    dispose() {
      for (const e of b.weg) e.dispose();
      mat.dispose();
      schein.dispose();
      b.group.removeFromParent();
    },
  };
}
