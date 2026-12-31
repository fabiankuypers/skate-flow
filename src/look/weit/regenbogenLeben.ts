/**
 * src/look/weit/regenbogenLeben.ts: was sich in der Regenbogendruckerei von selbst bewegt. Das Plakat druckt nach jeder starken Kombo die
 * eigene Fahrspur, links vom Loch und rechts gespiegelt: zusammen ein Schmetterling. Dazu drehende Walzen über den Mündungen der Halfpipes,
 * Papierflieger, lose Blätter, eine endlose Quittung in der Schraube und die Briefmarken der anderen Karten. Nur Bild, keine Kollision.
 */
import { lichtkegel, type Kegel } from './lichtbahnen';
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Euler, Mesh, MeshBasicMaterial, Path, Quaternion, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, Vector2, Vector3, type Texture } from 'three';
import { onSprache, t as text } from '../../core/sprache';
import { PLAKAT } from '../../levels/weit/regenbogen';
import { KARTON, NACHT, PAPIER, TINTE, TON } from '../druck';
import type { P3 } from '../kit';
import { istNacht } from '../theme';
import { rng } from '../noise';
import type { Buehne } from './leben';
import { walze } from './regenbogen';
import { lebenNacht } from './regenbogenNacht';
import { RUMMEL, spurVor } from './rummel';
import { mod, Schar, TAU, weich } from './spektakel/arroyo';
import { holeBild } from '../../render/holen';

/** Ab so vielen Punkten druckt die Presse. */
const AB_PUNKTEN = 5000;
type Zug = readonly (readonly [number, number])[];
/** Erster Druck, solange noch niemand gefahren ist: der Probeabzug eines Schmetterlingsflügels. */
const PROBE: Zug = (() => {
  // Vom Körper hinauf in die Flügelspitze, zurück zur Mitte, durch den kleinen unteren Flügel und innen noch einmal entlang
  const s: Zug = [[-1, 0], [-0.75, -0.62], [-0.1, -1.12], [0.72, -1.3], [1, -0.95], [0.86, -0.4], [0.3, -0.06], [-0.55, 0.06], [0.05, 0.3], [0.52, 0.66], [0.5, 1.08], [0.12, 1.28], [-0.32, 1.02], [-0.72, 0.42], [-0.62, -0.22], [-0.1, -0.74], [0.42, -0.86], [0.44, -0.52], [-0.05, -0.28], [-0.55, -0.14]];
  return Array.from({ length: 101 }, (_, i) => { const q = (i / 100) * (s.length - 1), j = Math.min(s.length - 2, Math.floor(q)), f = q - j, a = s[Math.max(0, j - 1)]!, b = s[j]!, c = s[j + 1]!, d = s[Math.min(s.length - 1, j + 2)]!, w = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return [w(0), w(1)] as const; });
})();

/** Fahrspur der letzten zehn Sekunden in Draufsicht, Mitte im Nullpunkt, passend für -1 bis 1. */
function fahrspur(): Zug {
  const o = { x: 0, y: 0, z: 0 }, p: [number, number][] = [];
  for (let i = 0; i <= 100; i++) { spurVor(i * 0.1, o); p.push([o.x, o.z]); }
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), w = Math.max(x1 - x0, 1), h = Math.max(z1 - z0, 1);
  // Lange, schmale Fahrten quer legen, damit der Flügel immer groß wird.
  const quer = w > h * 1.25, a = quer ? h : w, b = quer ? w : h, k = Math.min(2 / a, 2.6 / b);
  return p.map(([x, z]) => { const u = (x - (x0 + x1) / 2) * k, v = (z - (z0 + z1) / 2) * k; return quer ? [v, u] as const : [u, v] as const; });
}

const PW = 1536, PH = 1024, LOCH = { x: ((PLAKAT.x1 - PLAKAT.x) / (PLAKAT.x1 - PLAKAT.x0)) * PW, y: ((PLAKAT.y1 - PLAKAT.y) / (PLAKAT.y1 - PLAKAT.y0)) * PH, r: (PLAKAT.r / (PLAKAT.x1 - PLAKAT.x0)) * PW };

/** Flügel und Fühler: der eigene Weg, dreimal leicht versetzt übereinander gedruckt, rechts gespiegelt und um drei Farben verschoben. */
function schmetterling(g: CanvasRenderingContext2D, zug: Zug, cx: number, cy: number, gross: number, loch: number): void {
  g.lineCap = g.lineJoin = 'round';
  for (const e of [-1, 1] as const) {
    const P = zug.map(([u, v]) => [cx + e * (loch * 1.32 + gross * 0.5 + u * gross * 0.47), cy + v * gross * 0.5] as const), farbe = (i: number): string => TON[mod(Math.floor((i / 100) * 6.99) + (e > 0 ? 3 : 0), 7)]!;
    const linie = (dx: number, dy: number, breit: number, stil: (i: number) => string): void => {
      for (let i = 0; i + 1 < P.length; i++) { g.strokeStyle = stil(i); g.lineWidth = breit; g.beginPath(); g.moveTo(P[i]![0] + dx, P[i]![1] + dy); g.lineTo(P[i + 1]![0] + dx, P[i + 1]![1] + dy); g.stroke(); }
    };
    // Verbindung vom Körper zum Flügel, dann Schatten, farbige Säume, die Spur und ihr heller Kern
    const n = P.reduce((m, p, i) => (Math.abs(p[0] - cx) < Math.abs(P[m]![0] - cx) ? i : m), 0);
    for (const [breit, stil] of [[gross * 0.085, TINTE], [gross * 0.05, farbe(n)]] as const) { g.strokeStyle = stil; g.lineWidth = breit; g.beginPath(); g.moveTo(cx + e * loch, cy); g.quadraticCurveTo((cx + e * loch + P[n]![0]) / 2, cy, P[n]![0], P[n]![1]); g.stroke(); }
    linie(0, 0, gross * 0.105, () => TINTE);
    linie(-gross * 0.012, gross * 0.01, gross * 0.07, () => '#14e0c8');
    linie(gross * 0.012, -gross * 0.008, gross * 0.07, () => '#ff2450');
    linie(0, 0, gross * 0.066, farbe);
    linie(0, -gross * 0.008, gross * 0.014, () => PAPIER);
    g.strokeStyle = TINTE; g.lineWidth = gross * 0.022; g.beginPath(); g.moveTo(cx + e * loch * 0.35, cy - loch * 1.02); g.bezierCurveTo(cx + e * loch * 0.5, cy - loch * 1.7, cx + e * loch * 1.1, cy - loch * 1.95, cx + e * loch * 1.35, cy - loch * 1.65); g.stroke();
    g.fillStyle = e > 0 ? TON[0] : TON[5]; g.beginPath(); g.arc(cx + e * loch * 1.35, cy - loch * 1.62, gross * 0.03, 0, TAU); g.fill();
  }
}

function plakatBild(g: CanvasRenderingContext2D, zug: Zug): void {
  // Nachtblauer Bogen, zur Mitte hin etwas heller: Die Farben leuchten, das Blatt selbst nicht.
  const grund = g.createRadialGradient(LOCH.x, LOCH.y, LOCH.r, LOCH.x, LOCH.y, PW * 0.6); grund.addColorStop(0, '#3a3068'); grund.addColorStop(1, '#120e2c'); g.fillStyle = grund; g.fillRect(0, 0, PW, PH);
  // Regenbogenringe um das Loch, nach außen in Rasterpunkte aufgelöst
  for (let i = 6; i >= 0; i--) { g.fillStyle = TON[i]!; g.beginPath(); g.arc(LOCH.x, LOCH.y, LOCH.r * (1.12 + 0.075 * (i + 1)), 0, TAU); g.fill(); }
  g.fillStyle = NACHT; g.beginPath(); g.arc(LOCH.x, LOCH.y, LOCH.r * 1.1, 0, TAU); g.fill();
  const Z = 23;
  for (let j = -1; j * Z * 0.5 < PH + Z; j++) for (let i = -1; i * Z < PW + Z; i++) {
    const x = i * Z + (j % 2 ? Z / 2 : 0), y = j * Z * 0.5, d = Math.hypot(x - LOCH.x, y - LOCH.y);
    if (d < LOCH.r * 1.78) continue;
    const ecke = weich(0.5, 1.05, Math.hypot((x - PW / 2) / (PW / 2), (y - PH / 2) / (PH / 2))), r = Z * 0.5 * ecke;
    if (r < 0.8) continue;
    g.fillStyle = TON[mod(Math.floor((Math.atan2(y - LOCH.y, x - LOCH.x) / TAU) * 14 + 14), 7)]!; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  schmetterling(g, zug, LOCH.x, LOCH.y, 505, LOCH.r);
  // Papierrand mit Passkreuzen und Farbkästchen
  g.fillStyle = KARTON; for (const [x, y, w, h] of [[0, 0, PW, 26], [0, PH - 26, PW, 26], [0, 0, 26, PH], [PW - 26, 0, 26, PH]] as const) g.fillRect(x, y, w, h);
  TON.forEach((f, i) => { g.fillStyle = f; g.fillRect(PW / 2 - 130 + i * 38, PH - 21, 32, 15); });
  g.strokeStyle = TINTE; g.lineWidth = 2; for (const [x, y] of [[13, 13], [PW - 13, 13], [13, PH - 13], [PW - 13, PH - 13]] as const) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.moveTo(x, y - 11); g.lineTo(x, y + 11); g.stroke(); }
}

const leinwand = (w: number, h: number): readonly [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const alsBild = (c: HTMLCanvasElement): CanvasTexture => { const b = new CanvasTexture(c); b.colorSpace = SRGBColorSpace; b.anisotropy = 8; return b; };

/** Das Plakat: Eine Walze fährt von oben nach unten über das Blatt, darüber steht schon das neue Bild. */
function plakat(b: Buehne, neu: (zug: Zug) => void): void {
  const { x0, x1, y0, y1, z, x, y, r } = PLAKAT, A = leinwand(PW, PH), B = leinwand(PW, PH), bilder: [Texture, Texture] = [alsBild(A[0]), alsBild(B[0])];
  plakatBild(A[1], PROBE); plakatBild(B[1], PROBE);
  const s = new Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([a, c]) => new Vector2(a, c))), l = new Path();
  l.absarc(x, y, r, 0, TAU, true); s.holes.push(l);
  const geo = new ShapeGeometry(s, 48), p = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  // Von Norden gelesen: Westen liegt rechts.
  for (let i = 0; i < p.count; i++) { uv.setXY(i, (x1 - p.getX(i)) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0)); p.setZ(i, z); }
  const u = { alt: { value: bilder[1] }, kante: { value: 0 } }, m = new MeshBasicMaterial({ name: 'plakat', map: bilder[0], side: DoubleSide });
  // Am Tag blendet die Sonne mit: Die Leuchtwand steht dann ruhiger im Bild als nachts
  if (!istNacht()) m.color.setScalar(0.8);
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, u);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D alt; uniform float kante;')
      .replace('#include <map_fragment>', `#include <map_fragment>
if ( vMapUv.y < kante ) diffuseColor.rgb = texture2D( alt, vMapUv ).rgb;
{
  // Leuchtwand aus Modulen von 2 x 2 m: feine Stöße, jedes Modul einen Hauch anders hell, nah dran einzelne Leuchtpunkte. In der Ferne mittelt sich alles weg.
  vec2 m = vMapUv * vec2( ${(x1 - x0).toFixed(1)}, ${(y1 - y0).toFixed(1)} ), q = m / 2.0, f = fract( q ), w = fwidth( m );
  float h = fract( sin( dot( floor( q ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), px = max( w.x, w.y );
  float stoss = 1.0 - smoothstep( 0.03, 0.03 + px, 2.0 * min( min( f.x, 1.0 - f.x ), min( f.y, 1.0 - f.y ) ) );
  vec2 p = fract( m / 0.12 ) - 0.5;
  float punkt = mix( 1.0, 1.9 * ( 1.0 - smoothstep( 0.22, 0.42, length( p ) ) ) + 0.12, 1.0 - smoothstep( 0.02, 0.06, px ) );
  vec3 c = diffuseColor.rgb;
  diffuseColor.rgb = c * ( 0.3 + 1.16 * max( c.r, max( c.g, c.b ) ) ) * ( 0.86 + 0.22 * h ) * punkt * ( 1.0 - 0.75 * stoss * min( 1.0, 0.06 / max( px, 0.001 ) ) );
}`);
  };
  b['own'].geometries.push(geo);
  const netz = new Mesh(geo, m); netz.name = 'plakat'; b.group.add(netz);
  // Druckwalzen links und rechts vom Loch: Der Durchflug bleibt immer frei.
  const walzen = [[x0 - 2, x - r - 3], [x + r + 3, x1 + 2]].map(([a, c]) => b.stueck((k) => { walze(k, [a!, 0, z], [c!, 0, z], 1.3, TON[4]); for (let i = 0; i < 7; i++) { const q = a! + ((c! - a!) * (i + 0.5)) / 7; k.tube('paint', [[q - 1.4, 0, z], [q + 1.4, 0, z]], 1.34, 18, TON[i]!, { cap: false, shadow: false }); } }));
  let vorn = 0, abzug = RUMMEL.abzug.n, los = -99;
  b.jeBild((t) => {
    if (RUMMEL.abzug.n !== abzug) {
      abzug = RUMMEL.abzug.n;
      if (RUMMEL.abzug.punkte >= AB_PUNKTEN && t - los > 3) {
        const zug = fahrspur();
        vorn = 1 - vorn;
        plakatBild((vorn ? B : A)[1], zug);
        bilder[vorn]!.needsUpdate = true;
        m.map = bilder[vorn]!; u.alt.value = bilder[1 - vorn]!;
        neu(zug);
        los = t;
      }
    }
    if (t < los - 1) los = -99;
    const q = weich(0, 1, (t - los) / 1.7), h = y1 + 3.4 - q * (y1 - y0 + 3.4);
    u.kante.value = (h - y0) / (y1 - y0);
    if (q >= 1) u.kante.value = -1;
    for (const w of walzen) { w.visible = q > 0 && q < 1; w.position.y = h; }
  });
}

/** Sechs Briefmarken der anderen Karten, die siebte trägt den letzten eigenen Abdruck. */
function briefmarken(b: Buehne): (zug: Zug) => void {
  const N = 7, S = 256, H = 320, [c, g] = leinwand(N * S, H), bild = alsBild(c), ORTE = ['arroyo', 'kohPhangan', 'sriThanu', 'ubud', 'canggu', 'uluwatu'];
  const marke = (i: number, mal: () => void): void => {
    const x = i * S + 10, w = S - 20, y = 10, h = H - 20;
    g.save(); g.clearRect(i * S, 0, S, H); g.fillStyle = PAPIER; g.fillRect(x, y, w, h); g.beginPath(); g.rect(x + 20, y + 20, w - 40, h - 40); g.save(); g.clip(); mal(); g.restore();
    g.strokeStyle = TON[i]!; g.lineWidth = 7; g.strokeRect(x + 20, y + 20, w - 40, h - 40);
    g.globalCompositeOperation = 'destination-out';
    for (let q = 0; q <= 13; q++) for (const yy of [y, y + h]) { g.beginPath(); g.arc(x + (q / 13) * w, yy, 5.6, 0, TAU); g.fill(); }
    for (let q = 0; q <= 17; q++) for (const xx of [x, x + w]) { g.beginPath(); g.arc(xx, y + (q / 17) * h, 5.6, 0, TAU); g.fill(); }
    g.restore(); bild.needsUpdate = true;
  };
  ORTE.forEach((o, i) => {
    marke(i, () => { g.fillStyle = TON[i]!; g.fillRect(i * S, 0, S, H); });
    void holeBild(new URL(`bild/karte-${o}.jpg`, document.baseURI).href).then((m) => marke(i, () => { const k = Math.max((S - 60) / m.width, (H - 60) / m.height); g.drawImage(m, i * S + S / 2 - (m.width * k) / 2, H / 2 - (m.height * k) / 2, m.width * k, m.height * k); }), () => undefined);
  });
  const eigene = (zug: Zug): void => marke(6, () => { g.fillStyle = '#ffe9b8'; g.fillRect(6 * S, 0, S, H); g.fillStyle = TON[3]; g.beginPath(); g.arc(6 * S + S / 2, H / 2, 24, 0, TAU); g.fill(); schmetterling(g, zug, 6 * S + S / 2, H / 2, 78, 18); });
  eigene(PROBE);
  const geo = new BufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const x = 118 + i * 12, y = 55 - i * 0.9 + 1.3 * Math.sin(i * 2.2), n = i * 4, w = 5, h = 6.25, k = 0.07 * Math.sin(i * 1.7);
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(x + a * w - d * h * k, y + d * h + a * w * k, -146); uv.push((i + (a + 1) / 2) / N, (d + 1) / 2); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(idx);
  b['own'].geometries.push(geo);
  b.group.add(new Mesh(geo, new MeshBasicMaterial({ name: 'briefmarken', map: bild, alphaTest: 0.5, side: DoubleSide })));
  return eigene;
}

/** Portal an einer Mündung: zwei Ständer, oben zwei gestreifte Walzen, die sich gegeneinander drehen. */
function portal(b: Buehne, x: number, y: number, z: number, weit = 5.6, hoch = 8.2): void {
  b.stueck((k) => {
    for (const e of [-1, 1]) {
      // Bühnentechnik: Stahlkern, vier Rohre an den Ecken, Leuchtmodule in Rahmen, verschraubter Fuß
      const X = x + e * (weit + 0.9);
      k.block('guss', X, y - 1, z, 1, hoch + 3, 2.3, '#3a3d47', 0, '');
      k.block('riffel', X, y - 1, z, 1.7, 1.16, 3, '#6a6d76', 0, '');
      for (const u of [-0.58, 0.58]) for (const v of [-1.24, 1.24]) k.tube('chrom', [[X + u, y, z + v], [X + u, y + hoch + 2, z + v]], 0.075, 8, '#b4b8c2');
      for (let i = 0; i < 7; i++) { const h = y + 0.72 + i * 1.02; k.block('guss', X, h, z, 1.1, 0.4, 2.42, '#1c1e25', 0, ''); k.block('glow', X, h + 0.1, z, 1.14, 0.2, 2.46, TON[i]!, 0, ''); }
      k.halo([x + e * (weit + 0.9), y + hoch + 2.4, z], 1.6, TON[e > 0 ? 0 : 4], 0.8);
    }
  });
  for (const [dy, r, v] of [[0, 1.05, 1], [1.75, 0.72, -1.46]] as const) {
    const g = b.stueck((k) => { k.tube('guss', [[-weit - 0.3, 0, 0], [weit + 0.3, 0, 0]], r, 24, '#6b6f7c', { shadow: false }); for (let i = 0; i < 14; i++) { const w = (i / 14) * TAU, q = -weit + 0.4 + ((2 * weit - 0.8) * i) / 14; k.block('lack', q + 0.36, Math.cos(w) * r - 0.13, Math.sin(w) * r, 0.7, 0.26, 0.26, TON[i % 7]!, 0, ''); } for (const e of [-1, 1]) k.tube('lack', [[e * (weit - 0.1), 0, 0], [e * (weit + 0.2), 0, 0]], r * 1.08, 20, TON[dy ? 5 : 0]!, { shadow: false }); });
    g.position.set(x, y + hoch + dy, z);
    b.jeBild((t) => { g.rotation.x = mod(t * v * 4.2, TAU); });
  }
}

const Q = new Quaternion(), W = new Euler(), V = new Vector3();

/** Papierflieger: Zwölf kreisen um die Stapel, zu jedem Gap startet einer aus der Hand des Fahrers. */
function flieger(b: Buehne): void {
  const RUHE = 12, WURF = 8, r = rng(808), falz = (k: Parameters<Parameters<Buehne['stueck']>[0]>[0]): void => {
    const f = (p: readonly P3[], n: P3, c: string): void => { k.poly('paint', p, p.map(() => [0, 0] as const), c, { normal: n, shadow: false }); k.poly('paint', [...p].reverse(), p.map(() => [0, 0] as const), c, { normal: [-n[0], -n[1], -n[2]], shadow: false }); };
    for (const e of [-1, 1]) { f([[0, 0.1, 1.5], [e * 0.95, 0.2, -1.1], [e * 0.1, 0.1, -1.1]], [0, 1, 0], '#ffffff'); f([[0, 0.1, 1.5], [e * 0.1, 0.1, -1.1], [0, -0.4, -1.1]], [e, 0, 0], '#d8d2e8'); }
  };
  const s = Schar.ausBausatz(b, b.group, RUHE + WURF, falz).faerbe([...TON, PAPIER]);
  const F = Array.from({ length: RUHE }, (_, i) => ({ x: [70, 210, 80, 165, 230, -40][i % 6]!, z: [80, 95, 215, -60, -12, 90][i % 6]!, y: [34, 32, 66, 52, 44, 40][i % 6]! + r() * 9, r: 26 + r() * 26, v: (0.16 + r() * 0.1) * (i % 2 ? 1 : -1), p: r() * TAU, g: 1.5 + r() * 1.3 }));
  const wurf = Array.from({ length: WURF }, () => ({ t: -99, x: 0, y: 0, z: 0, w: 0, e: 1 }));
  let tat = RUMMEL.tat.n, naechster = 0;
  b.jeBild((t) => {
    if (RUMMEL.tat.n !== tat) { tat = RUMMEL.tat.n; if (RUMMEL.tat.art === 'gap') { wurf[naechster] = { t, x: RUMMEL.tat.x, y: RUMMEL.tat.y + 1.6, z: RUMMEL.tat.z, w: Math.atan2(RUMMEL.dx, RUMMEL.dz) + (naechster % 2 ? 0.35 : -0.35), e: naechster % 2 ? 1 : -1 }; naechster = (naechster + 1) % WURF; } }
    F.forEach((f, i) => { const w = f.p + t * f.v; V.set(f.x + Math.cos(w) * f.r, f.y + 3.4 * Math.sin(t * 0.43 + f.p), f.z + Math.sin(w) * f.r); W.set(-0.18 * Math.cos(t * 0.43 + f.p), Math.atan2(-Math.sin(w) * f.v, Math.cos(w) * f.v), -Math.sign(f.v) * 0.42, 'YXZ'); s.setze(i, V, Q.setFromEuler(W), f.g); });
    wurf.forEach((f, i) => {
      const a = t - f.t;
      if (a < 0 || a > 7) { s.weg(RUHE + i); return; }
      const w = f.w + f.e * 0.16 * a * a * 0.5, d = 24 * a - 0.9 * a * a;
      V.set(f.x + Math.sin(f.w + f.e * 0.03 * a * a) * d, f.y + 7 * a - 0.5 * a * a + Math.sin(a * 2.2), f.z + Math.cos(f.w + f.e * 0.03 * a * a) * d);
      W.set(-0.24 + a * 0.06, w, -f.e * 0.3 * weich(0, 2, a), 'YXZ'); s.setze(RUHE + i, V, Q.setFromEuler(W), 0.85 * weich(0, 0.25, a) * weich(7, 5.6, a));
    });
    s.fertig();
  });
}

/** Lose Blätter segeln am Rand der Stapel hinunter in die Wolken. */
function blaetter(b: Buehne): void {
  const N = 46, r = rng(4711), s = Schar.ausBausatz(b, b.group, N, (k) => {
    const n = 5; for (const e of [1, -1]) for (let i = 0; i < n; i++) { const P = (j: number, x: number): P3 => [x, 0.16 * Math.sin((j / n) * Math.PI), -0.7 + (1.4 * j) / n], q = [P(i, -0.5), P(i + 1, -0.5), P(i + 1, 0.5), P(i, 0.5)]; k.poly('paint', e > 0 ? q : q.reverse(), q.map(() => [0, 0] as const), '#ffffff', { normal: [0, e, 0], shadow: false }); }
  }).faerbe([PAPIER, TON[0], PAPIER, TON[2], TON[4], PAPIER, TON[5], TON[6], TON[3]]);
  const ORTE = [[-8, 40, 26], [170, 40, 26], [30, -100, 54], [128, -120, 54], [80, 200, 60], [180, 150, 34], [20, 190, 30], [232, -12, 56]] as const;
  const B = Array.from({ length: N }, (_, i) => { const o = ORTE[i % ORTE.length]!; return { x: o[0] + (r() - 0.5) * 30, z: o[1] + (r() - 0.5) * 60, y: o[2], p: r(), v: 0.7 + r() * 0.8, w: r() * TAU, g: 0.8 + r() * 1.3 }; });
  b.jeBild((t) => {
    B.forEach((f, i) => {
      const hoch = f.y + 15, u = mod(t * f.v * 1.6 + f.p * hoch, hoch), a = t * f.v + f.w;
      V.set(f.x + 4.2 * Math.sin(a * 0.9), f.y - u + 0.8 * Math.cos(a * 1.8), f.z + 3.2 * Math.cos(a * 0.62)); W.set(0.75 * Math.cos(a * 0.9), a * 0.4, 0.6 * Math.sin(a * 0.9));
      s.setze(i, V, Q.setFromEuler(W), f.g * weich(0, 4, u) * weich(hoch, hoch - 4, u));
    });
    s.fertig();
  });
}

/** Die Quittung: Ein endloser Kassenzettel wickelt sich in der Schraube nach oben. */
function quittung(b: Buehne): void {
  const [c, g] = leinwand(1024, 128), bild = alsBild(c); bild.wrapS = RepeatWrapping;
  const male = (): void => {
    g.fillStyle = PAPIER; g.fillRect(0, 0, 1024, 128); g.fillStyle = TINTE; g.textBaseline = 'middle';
    let s = 58; const w = text('Die erste Kopie geht aufs Haus.'); do { s -= 2; g.font = `800 ${s}px "Courier New", monospace`; } while (g.measureText(w).width > 700);
    g.fillText(w, 24, 66); TON.forEach((f, i) => { g.fillStyle = f; g.fillRect(780 + i * 32, 34, 24, 60); }); g.fillStyle = TINTE; for (let i = 0; i < 64; i++) { g.fillRect(i * 16, 6, 8, 4); g.fillRect(i * 16, 118, 8, 4); }
    bild.needsUpdate = true;
  };
  male(); onSprache(male);
  const N = 220, UM = 3.4, R = 13, B = 3.6, pos: number[] = [], uv: number[] = [], idx: number[] = [], lang = (TAU * R * UM) / (B * 8);
  for (let i = 0; i <= N; i++) { const q = i / N, w = q * TAU * UM, r = R + 1.2 * Math.sin(q * 9); for (const e of [0, 1]) { pos.push(232 + Math.cos(w) * r, 9 + q * 46 + (e - 0.5) * B, -12 + Math.sin(w) * r); uv.push(-q * Math.round(lang), e); } if (i < N) { const n = i * 2; idx.push(n, n + 1, n + 3, n, n + 3, n + 2); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(idx);
  b['own'].geometries.push(geo);
  b.group.add(new Mesh(geo, new MeshBasicMaterial({ name: 'quittung', map: bild, color: '#8d84b0', side: DoubleSide })));
  b.jeBild((t) => { bild.offset.x = mod(t * 0.055, 1); });
  // Kern der Schraube: eine große, langsam drehende Rolle
  const kern = b.stueck((k) => { k.tube('blatt', [[0, 0, 0], [0, 62, 0]], 6.4, 28, [1, 1, 1], { shadow: false }); for (let i = 0; i < 14; i++) k.tube('paint', [[0, 3 + i * 4.2, 0], [0, 4.4 + i * 4.2, 0]], 6.5, 28, TON[i % 7]!, { cap: false, shadow: false }); k.tube('paint', [[0, 62, 0], [0, 64, 0]], [2.6, 1.4], 18, TINTE, { shadow: false }); });
  kern.position.set(232, -9, -12);
}

/** Am Start heben sich die Blattecken wie Ohren, sobald das Brett anrollt. */
function ohren(b: Buehne): void {
  const E = [[38, -76, 1, -1], [112, -76, -1, -1], [38, -138, 1, 1]] as const;
  const G = E.map(([x, z, ex, ez], i) => {
    const g = b.stueck((k) => {
      const L = 6, n = 7;
      // Dreieck aus Streifen: Falz an der Diagonale (lokale x-Achse), Spitze zeigt nach +z
      for (let j = 0; j < n; j++) { const a = j / n, c = (j + 1) / n, h = (q: number): number => L * 0.7071 * q, w = (q: number): number => L * 0.7071 * (1 - q), y = (q: number): number => 0.03 + 0.5 * q * q; const p: P3[] = [[-w(a), y(a), h(a)], [w(a), y(a), h(a)], [w(c), y(c), h(c)], [-w(c), y(c), h(c)]]; k.poly('paint', [p[3]!, p[2]!, p[1]!, p[0]!], p.map(() => [0, 0] as const), TON[(j + i * 2) % 7]!, { shadow: false }); k.poly('paint', p, p.map(() => [0, 0] as const), PAPIER, { shadow: false }); }
    });
    g.position.set(x + ex * 3, 44.02, z + ez * 3); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(-ex, -ez);
    return g;
  });
  let auf = 0;
  b.jeBild((t) => {
    const nah = RUMMEL.y > 40 && RUMMEL.z < -60 && RUMMEL.tempo > 2.5 ? 1 : 0;
    auf += (nah - auf) * 0.09;
    G.forEach((g, i) => { g.rotation.x = -auf * (1.15 + 0.12 * Math.sin(t * 5 + i * 2)) - 0.05; });
  });
}

export function lebenRegenbogen(b: Buehne): void {
  const eigene = briefmarken(b);
  plakat(b, eigene);
  portal(b, 78, 44, -74.6);
  portal(b, 204, 8, 63.4);
  portal(b, 65.6, 0, -1.4, 5.8, 8.6);
  flieger(b);
  blaetter(b);
  quittung(b);
  ohren(b);
  lebenNacht(b);
  // Bühnenlicht: Von den vier Lichttürmen auf den Tisch, von den Tribünen als hohe Finger in den Abendhimmel
  lichtkegel(b, ([[-9, -8, 1, 1], [169, -8, -1, 1], [-9, 152, 1, -1], [169, 152, -1, -1]] as const).flatMap(([x, z, dx, dz]) => [0.7, 1, 1.35].map((q, i): Kegel => [[x + dx * 0.8, 23, z + dz * 0.8], [x + dx * 30 * q, 0, z + (dz * 30) / q], 4.5 + i])), [0.85, 0.6, 0.42]);
  lichtkegel(b, [[[31, 51, -62], [10, 128, 30], 9], [[37, 51, -88], [-30, 120, -20], 8], [[118, 51, -60], [140, 130, 40], 9], [[106, 51, -62], [190, 118, 10], 8]], [0.55, 0.3, 0.62], 0);
}
