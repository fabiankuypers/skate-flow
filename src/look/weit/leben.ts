/**
 * src/look/weit/leben.ts: alles, was sich an einem Ort von selbst bewegt: Autos und Luftschiff, Roller und Drachen, Boote, Laternen und
 * Feuerwerk, Reiher und Affen, Gleitschirme und ein Wal. Nur Bild, keine Kollision, kein Einfluss auf den Fahrkern.
 * Jedes Stück ist ein eigener kleiner Bausatz um den Nullpunkt, Blick nach Süden (+z); bewegt wird nur die Gruppe.
 */

import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Vector3 } from 'three';
import { Kit, scale, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ball, loft, scooter, surfboard } from '../ortBau';
import { LOOK } from '../shared';
import type { LookMaterialSet } from '../surfaces';
import { strauch } from '../ortBauBali';
import { at, longboat } from '../tropenBau';
import { affenRuhe } from './mengeRudel';
import { tierNetz, type Art, type TierNetz } from './mengeTier';

export interface Leben {
  readonly group: Group;
  update(t: number): void;
}
type Schritt = (t: number) => void;
const TAU = Math.PI * 2;
const mod = (a: number, b: number): number => ((a % b) + b) % b;
const weich = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const F0 = at(0, 0, 0, 0);

export class Buehne {
  readonly group = new Group();
  readonly schritte: Schritt[] = [];
  private readonly mats: LookMaterialSet;
  private readonly own: { geometries: BufferGeometry[] };
  private readonly tausch: Kit['tausch'];
  /** Nachtfassung: Bewegliche Stücke haben kein gebackenes Licht, ihr Anstrich gleicht das aus. */
  nacht = false;
  constructor(mats: LookMaterialSet, own: { geometries: BufferGeometry[] }, tausch: Kit['tausch'] = null) {
    this.tausch = tausch;
    this.mats = mats;
    this.own = own;
    this.group.name = 'leben';
  }

  /** Ein bewegliches Stück aus Bausatzteilen, gebaut um den Nullpunkt. */
  stueck(bau: (k: Kit) => void, in_: Group = this.group): Group {
    const k = new Kit(), g = new Group();
    k.ungeteilt = true;
    k.tausch = this.tausch;
    bau(k);
    k.build(g, this.mats, this.own);
    in_.add(g);
    return g;
  }

  /** Tiere mit Gelenken (mengeTier.ts), ein Zeichenaufruf für alle. */
  tiere(art: Art, max: number, farben: readonly string[]): TierNetz {
    const n = tierNetz(art, max, farben, this.own);
    this.group.add(n.mesh);
    return n;
  }

  jeBild(s: Schritt): void {
    this.schritte.push(s);
  }

  /** Vogelschwarm: ein Netz, Flügelschlag und Bahn je Vogel auf der CPU. bahn liefert Ort des Schwarms. */
  schwarm(n: number, farbe: string, spann: number, weite: number, bahn: (t: number, o: Vector3) => void, seed: number, schlag = 3): void {
    const g = new BufferGeometry(), E = 14, pos = new Float32Array(n * E * 3), idx: number[] = [], r = rng(seed);
    // Je Vogel: Schnabel, Schwanz, Bauch und Rücken, dann je Flügel Wurzel, Gelenk (je vorn und hinten) und Spitze
    for (let i = 0; i < n; i++) { const b = i * E; idx.push(b, b + 2, b + 1, b, b + 1, b + 3); for (const f of [b + 4, b + 9]) idx.push(f, f + 1, f + 3, f, f + 3, f + 2, f + 2, f + 3, f + 4); }
    const a = new BufferAttribute(pos, 3);
    g.setAttribute('position', a);
    g.setIndex(idx);
    this.own.geometries.push(g);
    // Ohne Lichtberechnung: Nachts bekommt das Gefieder das kühle Restlicht des Himmels von Hand
    const grund = new Color(farbe), stoff = new MeshBasicMaterial({ color: farbe, side: DoubleSide }), m = new Mesh(g, stoff);
    m.frustumCulled = false;
    this.group.add(m);
    const V = Array.from({ length: n }, (_, i) => ({ s: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * weite * (0.7 + r() * 0.5), d: Math.ceil(i / 2) * weite * (0.8 + r() * 0.5), h: (r() - 0.5) * weite * 1.4, p: r() * TAU, v: schlag * (0.85 + r() * 0.3) }));
    const p = new Vector3(), q = new Vector3();
    this.jeBild((t) => {
      if (LOOK.lookDeckel.value > 0) stoff.color.setRGB(grund.r * 0.17, grund.g * 0.2, grund.b * 0.28); else stoff.color.copy(grund);
      bahn(t, p);
      bahn(t + 0.15, q);
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / l, dz = (q.z - p.z) / l;
      V.forEach((v, i) => {
        const wo = Math.sin(t * 0.5 + v.p) * weite * 0.3, s = v.s + wo, h = p.y + v.h + Math.sin(t * 0.7 + v.p) * weite * 0.3, x = p.x - dx * v.d - dz * s, z = p.z - dz * v.d + dx * s;
        // Ein paar Schläge, dann gleiten
        const ruhe = 0.35 + 0.65 * weich(-0.2, 0.4, Math.sin(t * 0.6 + v.p)), f = Math.sin(t * v.v * 2 + v.p) * ruhe * spann * 0.34, w = spann / 2;
        const set = (j: number, fwd: number, seit: number, hoch: number): void => { const o = (i * E + j) * 3; pos[o] = x + dx * fwd - dz * seit; pos[o + 1] = h + hoch; pos[o + 2] = z + dz * fwd + dx * seit; };
        set(0, w * 0.62, 0, 0); set(1, -w * 0.7, 0, 0.01 * spann); set(2, 0, -w * 0.09, -0.03 * spann); set(3, 0, w * 0.09, -0.03 * spann);
        for (const [o, e] of [[4, -1], [9, 1]] as const) {
          set(o, w * 0.2, e * w * 0.05, 0.02 * spann); set(o + 1, -w * 0.16, e * w * 0.05, 0.02 * spann);
          set(o + 2, w * 0.24, e * w * 0.5, f * 0.5 + 0.05 * spann); set(o + 3, -w * 0.1, e * w * 0.5, f * 0.5 + 0.05 * spann); set(o + 4, -w * 0.14, e * w, f * 1.1);
        }
      });
      a.needsUpdate = true;
    });
  }

  /** Weiche Lichtpunkte: gibt Netz und Felder zurück, der Aufrufer schreibt Orte und Farben. */
  punkte(n: number, groesse: number, additiv = true): { pos: Float32Array; col: Float32Array; fertig(): void } {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d')!, v = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.35, 'rgba(255,255,255,0.55)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = v;
    x.fillRect(0, 0, 32, 32);
    const g = new BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), a = new BufferAttribute(pos, 3), b = new BufferAttribute(col, 3);
    g.setAttribute('position', a);
    g.setAttribute('color', b);
    this.own.geometries.push(g);
    const p = new Points(g, new PointsMaterial({ size: groesse, map: new CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, fog: false, ...(additiv ? { blending: AdditiveBlending } : {}) }));
    p.frustumCulled = false;
    p.renderOrder = 6;
    this.group.add(p);
    return { pos, col, fertig: () => { a.needsUpdate = true; b.needsUpdate = true; } };
  }

  fertig(): Leben {
    return { group: this.group, update: (t) => { for (const s of this.schritte) s(t); } };
  }
}

/** Gruppe an einen Ort stellen und in Fahrtrichtung drehen. */
const stelle = (g: Group, x: number, y: number, z: number, dx: number, dz: number, gross = 1): void => {
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(dx, dz);
  g.scale.setScalar(Math.max(0.001, gross));
};

// --- Figuren und Fahrzeuge ---------------------------------------------------------------------------------------------------

const HAUT: Tint = '#9a6a48';

/** Mensch auf einem Roller, sitzt auf der Bank von scooter(). */
export function rollerfahrer(k: Kit, x: number, y: number, z: number, yaw: number, hemd: Tint, helm: Tint): void {
  const f = at(x, y, z, yaw), P = (a: number, h: number, d: number): P3 => f.p(a, h, d);
  k.tube('cloth', [P(0, 0.8, -0.34), P(0, 1.0, -0.36), P(0, 1.32, -0.24), P(0, 1.42, -0.2)], [0.17, 0.17, 0.19, 0.09], 8, hemd);
  ball(k, P(0, 1.6, -0.14), 0.135, helm);
  for (const e of [-1, 1]) {
    k.tube('cloth', [P(e * 0.09, 0.84, -0.3), P(e * 0.17, 0.84, 0.08), P(e * 0.13, 0.44, 0.14), P(e * 0.13, 0.33, 0.2)], [0.085, 0.075, 0.055, 0.05], 6, '#37414a');
    k.tube('paint', [P(e * 0.19, 1.32, -0.2), P(e * 0.27, 1.08, -0.02), P(e * 0.31, 1.06, 0.18)], 0.045, 6, HAUT);
  }
}

/** Wagen: flache Karosserie mit Dach aus gewölbten Querschnitten. */
export function wagen(k: Kit, farbe: Tint, art: 'cabrio' | 'kombi' | 'taxi'): void {
  const B = (pts: readonly (readonly [number, number, number, number])[], t: Tint, mat: 'paint' | 'glass' | 'dark' = 'paint'): void => loft(k, F0, pts, t, mat, 0, 14);
  B([[0.62, 2.3, 0.7, 0.16], [0.64, 2.2, 0.86, 0.26], [0.7, 1.2, 0.92, 0.3], [0.72, 0.2, 0.93, 0.32], [0.72, -1.2, 0.93, 0.32], [0.7, -2.0, 0.88, 0.28], [0.68, -2.25, 0.72, 0.18]], farbe);
  if (art === 'cabrio') {
    B([[1.02, 0.62, 0.72, 0.05], [1.3, 0.34, 0.66, 0.05]], '#9fb8c0', 'glass');
    for (const e of [-1, 1]) for (const d of [-0.2, -1.05]) { k.tube('cloth', [[e * 0.4, 0.95, d], [e * 0.4, 1.3, d - 0.12]], [0.24, 0.2], 8, '#efe0c4'); }
    k.tube('cloth', [[-0.4, 1.0, -0.12], [-0.4, 1.42, -0.12]], [0.19, 0.14], 7, '#2f8f94'); ball(k, [-0.4, 1.6, -0.1], 0.13, HAUT);
  } else {
    const h = art === 'kombi' ? -1.95 : -1.35;
    B([[1.0, 0.85, 0.78, 0.1], [1.22, 0.3, 0.76, 0.24], [1.24, -0.7, 0.76, 0.26], [1.18, h, 0.72, 0.2], [1.0, h - 0.35, 0.7, 0.08]], '#27343a', 'glass');
    B([[1.43, 0.2, 0.6, 0.04], [1.5, -0.3, 0.66, 0.05], [1.48, h + 0.3, 0.64, 0.05], [1.4, h, 0.58, 0.04]], farbe);
    if (art === 'taxi') k.box('glow', F0, -0.28, 0.28, 1.54, 1.72, -0.4, -0.2, '#ffd890');
    if (art === 'kombi') for (const e of [-0.3, 0.1]) surfboard(k, [e, 1.62, -0.5], 2.5, e < 0 ? '#f2ead8' : '#e0b04a', [0, 0, 1], [1, 0, 0]);
  }
  for (const e of [-1, 1]) for (const d of [1.45, -1.35]) { k.tube('dark', [[e * 0.74, 0.36, d], [e * 0.95, 0.36, d]], 0.36, 14, '#1b1a19'); k.tube('galv', [[e * 0.9, 0.36, d], [e * 0.965, 0.36, d]], 0.2, 10, '#d5d2ca'); }
  for (const e of [-1, 1]) { ball(k, [e * 0.62, 0.7, 2.28], 0.12, '#fff0cc', 'glow'); k.box('glow', F0, e * 0.6 - 0.14, e * 0.6 + 0.14, 0.68, 0.78, -2.32, -2.24, '#d8402a', ''); }
  k.tube('galv', [[-0.8, 0.45, 2.36], [0.8, 0.45, 2.36]], 0.055, 6, '#d5d2ca'); k.tube('galv', [[-0.8, 0.48, -2.32], [0.8, 0.48, -2.32]], 0.055, 6, '#d5d2ca');
}

/** Langschwanzaffe. sitzt = hockend, sonst hängend an den Armen (Hände bei 0). */
export function affe(k: Kit, sitzt: boolean): void {
  const FELL: Tint = '#8b7a63', HELL: Tint = '#cbb9a0', o = sitzt ? 0 : -1.05;
  k.tube('cloth', [[0, o + 0.05, -0.05], [0, o + 0.2, -0.07], [0, o + 0.42, 0], [0, o + 0.52, 0.03]], [0.13, 0.17, 0.13, 0.07], 8, FELL);
  ball(k, [0, o + 0.62, 0.07], 0.115, FELL, 'cloth'); ball(k, [0, o + 0.6, 0.15], 0.065, HELL, 'cloth'); for (const e of [-1, 1]) { ball(k, [e * 0.11, o + 0.63, 0.06], 0.035, HELL, 'cloth', 6); ball(k, [e * 0.028, o + 0.63, 0.205], 0.012, '#1b1512', 'paint', 5); }
  for (const e of [-1, 1]) {
    k.tube('cloth', sitzt ? [[e * 0.1, o + 0.44, 0.02], [e * 0.17, o + 0.26, 0.12], [e * 0.1, o + 0.2, 0.24]] : [[e * 0.1, o + 0.48, 0], [e * 0.13, o + 0.78, 0.02], [e * 0.04, 0, 0]], [0.045, 0.035, 0.03], 6, FELL);
    k.tube('cloth', sitzt ? [[e * 0.09, 0.08, 0], [e * 0.17, 0.26, 0.17], [e * 0.13, 0.03, 0.22]] : [[e * 0.08, o + 0.08, 0], [e * 0.14, o - 0.12, 0.12], [e * 0.1, o - 0.3, 0.02]], [0.065, 0.045, 0.03], 6, FELL);
  }
  k.tube('cloth', [[0, o + 0.05, -0.16], [0.05, o - 0.02, -0.4], [0.16, o + (sitzt ? 0.02 : -0.4), -0.6], [0.1, o + (sitzt ? 0.22 : -0.62), -0.68]], [0.03, 0.026, 0.02, 0.012], 5, FELL);
}

/** Affenbande einer Karte: sitze = Ort und Blick in Grad, lianen = Aufhängung, Länge, Blick. Lianen pendeln nach ihrer Länge, die Affen klettern daran ein Stück hoch und wieder herunter, mit langen Pausen. */
function affen(b: Buehne, sitze: readonly (readonly [x: number, y: number, z: number, blick: number])[], lianen: readonly (readonly [x: number, y: number, z: number, l: number, blick: number])[] = []): void {
  const netz = b.tiere('affe', sitze.length + lianen.length, ['#8b7a63', '#7a6a55', '#9a8870', '#6e5f4c']), GROSS = 1.15, GRIFF = 1.02, MITTE = 0.42, WEITE = 0.42;
  const seile = lianen.map(([, , , l]) => b.stueck((k) => { k.wire([0, 0, 0], [0, -l, 0], 0, 0.035, '#5d6b34'); }));
  b.jeBild((t) => {
    sitze.forEach(([x, y, z, blick], i) => {
      const ph = mod(i * 0.618 + 0.21, 1), r = affenRuhe(t, ph, 0);
      netz.setze(i, x, y + r.hoch, z, GROSS * (0.92 + 0.16 * ph), (blick * Math.PI) / 180, 0, 0, Math.max(-1, Math.min(1, r.kopf)), 0, 0, 0, r.streck);
      netz.gang(i, 0, 0, r.sitz, r.duck, ph, r.geste, r.kraft, r.nick);
    });
    lianen.forEach(([x, y, z, l, blick], j) => {
      const i = sitze.length + j, ph = mod(j * 0.618 + 0.4, 1), yaw = (blick * Math.PI) / 180, w = Math.sqrt(9.8 / l), a = Math.sin(t * w + j * 1.3) * 0.34, T = 17 + 5 * ph, u = mod(t + ph * 40, T), s = seile[j]!;
      s.position.set(x, y, z); s.rotation.set(a, yaw, 0, 'YXZ');
      // Hoch in gut 3 s, sitzen bleiben, langsam herunter. Die Griffe folgen genau dem Weg am Seil.
      const hoch = 1.5 * (weich(1, 4.6, u) - weich(9.5, 14.5, u)), r = l - 1.35 - hoch, pause = weich(4.8, 5.6, u) * (1 - weich(8.4, 9.2, u)), g = GROSS * (0.92 + 0.16 * ph);
      // Seil hängt von (x, y, z) um a gekippt, der Körper pendelt etwas später nach
      const n = a - 0.1 * Math.cos(t * w + j * 1.3), sy = Math.sin(yaw), cy = Math.cos(yaw), v = -Math.sin(a) * r, h = -Math.cos(a) * r, o = (GRIFF - MITTE) * g, v2 = v - Math.sin(n) * o, h2 = h - Math.cos(n) * o - MITTE * g, ruhe = affenRuhe(t, ph, 0);
      netz.setze(i, x + sy * v2, y + h2, z + cy * v2, g, yaw, n, 0, ruhe.kopf, (hoch / (WEITE * g)) * TAU + ph * 3, 0, 2, 0);
      netz.gang(i, WEITE * g, 0, 0, 0, ph, 4, pause, ruhe.nick - 0.1);
    });
    netz.fertig(sitze.length + lianen.length, t);
  });
}

/** Surfer in der Hocke, fährt nach +z: Brett mit Streifen und Finnen, Gesicht, Hände, dahinter Kielwasser und Gischt. */
function wellenreiter(k: Kit, hose: Tint, nr = 0): void {
  const haut: Tint = ['#a8704a', '#d8a47c', '#7a4a30', '#c08a60'][nr % 4]!, haar: Tint = ['#2a201a', '#c99a52', '#171310', '#6a3a22'][nr % 4]!, brett: Tint = ['#f6f1e6', '#ffd66a', '#8fe0dc', '#ff9a7a'][nr % 4]!;
  surfboard(k, [0, 0.05, 0], 2.3, brett, [0, 0.05, 1], [1, 0, 0], hose);
  for (const e of [-1, 0, 1]) k.poly('paint', [[e * 0.14, 0.02, -0.75 + Math.abs(e) * 0.12], [e * 0.14, 0.02, -0.98], [e * 0.16, -0.16, -1.02]], [[0, 0], [1, 0], [1, 1]], '#2b2a28', { shadow: false });
  k.tube('cloth', [[0.02, 0.56, -0.14], [0.02, 0.66, -0.13], [0.02, 0.8, -0.1]], [0.14, 0.18, 0.155], 12, hose);
  k.tube('paint', [[0.02, 0.76, -0.1], [0.04, 0.94, -0.03], [0.06, 1.1, 0.04], [0.07, 1.2, 0.08], [0.075, 1.27, 0.1]], [0.14, 0.165, 0.19, 0.12, 0.058], 12, nr % 3 === 1 ? '#2f6f94' : haut);
  ball(k, [0.09, 1.4, 0.15], 0.125, haut, 'paint', 12, 1.1); ball(k, [0.075, 1.455, 0.105], 0.128, haar, 'paint', 12, 0.95);
  for (const e of [-1, 1]) {
    ball(k, [0.09 + e * 0.045, 1.42, 0.268], 0.014, '#1a1512', 'paint', 6);
    k.tube('cloth', [[0.02, 0.62, -0.12 + e * 0.07], [e * 0.06 + 0.1, 0.52, e * 0.2]], [0.115, 0.1], 10, hose);
    k.tube('paint', [[e * 0.05 + 0.08, 0.54, e * 0.17], [e * 0.1 + 0.13, 0.45, e * 0.3], [0.06, 0.25, e * 0.38], [0.0, 0.11, e * 0.42]], [0.08, 0.075, 0.062, 0.042], 10, haut);
    k.tube('paint', [[-0.07, 0.085, e * 0.42], [0.12, 0.085, e * 0.44]], [0.04, 0.045], 8, haut);
    k.tube('paint', [[0.05, 1.12, 0.04 + e * 0.14], [0.09, 1.04, e * 0.32], [0.11, 1.0, e * 0.48], [0.16, 1.08, e * 0.72]], [0.062, 0.052, 0.044, 0.034], 10, haut); ball(k, [0.17, 1.1, e * 0.78], 0.05, haut, 'paint', 8);
  }
  // Kielwasser: zwei Schaumzungen, dazu ein Fächer aus Tropfen an der Kante
  for (const [b, l, c] of [[0.22, 3.8, '#d5eeee'], [0.1, 5.4, '#f6fcfc']] as const) for (let i = 0; i < 9; i++) { const P = (q: number, s: number): P3 => { const t = q / 9; return [s * b * (0.5 + 1.6 * t) * (1 - t * t) - 0.5 * t * t, 0.03 + b * 0.05, -0.9 - t * l]; }; k.poly('paint', [P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1)].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], c, { normal: [0, 1, 0], shadow: false }); }
  for (let i = 0; i < 26; i++) { const t = ((i * 0.618) % 1) * 0.95, a = i * 2.4; ball(k, [-0.25 - t * 0.7 + Math.cos(a) * 0.12, 0.1 + Math.sin(t * Math.PI) * 0.75 + Math.sin(a) * 0.12, -0.7 - t * 2.2], 0.085 * (1 - t * 0.7), '#f4fbfa', 'paint', 5); }
}

/** Drachen: zwei Flügelbögen, Kopf, Schweif. Größe s, Blick nach -z (Bauch zum Betrachter bei +z). */
export function drachenBau(k: Kit, s: number, c: readonly [Tint, Tint, Tint], schweif: number): void {
  const P = (a: number, h: number, d: number): P3 => [a * s, h * s, d * s], n = 9;
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
    const q = (t: number): [P3, P3] => { const a = e * t * 1.55, o = 0.42 + 0.34 * Math.sin(t * 2.6) - t * t * 0.42, u = -0.4 + 0.1 * Math.sin(t * 6.3) + t * t * 0.62; return [P(a, o, t * t * 0.35), P(a, u, t * t * 0.45 + 0.06)]; };
    const [a0, b0] = q(i / n), [a1, b1] = q((i + 1) / n);
    k.quad('cloth', [b0, b1, a1, a0], c[i % 3 === 1 ? 1 : i >= n - 2 ? 2 : 0]!, [i, 0]);
    k.tube('bambooPole', [a0, b0], 0.03 * s ** 0.5, 5, '#8a6442', { cap: false });
  }
  k.poly('cloth', [P(-0.2, 0.3, -0.05), P(0.2, 0.3, -0.05), P(0.12, 0.95, -0.1), P(0, 1.15, -0.1), P(-0.12, 0.95, -0.1)], [[0, 0], [1, 0], [1, 1], [0.5, 1.4], [0, 1]], c[2]);
  k.poly('cloth', [P(0, -0.35, 0.05), P(0.5, -1.25, 0.2), P(0, -0.95, 0.12), P(-0.5, -1.25, 0.2)], [[0, 1], [1, 0], [0.5, 0.3], [0, 0]], c[0]);
  const m = Math.round(schweif / 1.4), S = (i: number, b: number): P3 => { const t = i / m; return [Math.sin(t * 11) * 1.5 * t + b, -s * 0.7 - t * schweif * 0.35 + Math.sin(t * 9 + 1) * 1.6 * t, s * 0.2 + t * schweif * 0.8]; };
  for (let i = 0; i < m; i++) { const w = 0.11 * s * (1 - (i / m) * 0.7), v = 0.11 * s * (1 - ((i + 1) / m) * 0.7); k.quad('cloth', [S(i, -w), S(i + 1, -v), S(i + 1, v), S(i, w)], c[Math.floor(i / 2) % 3]!, [i, 0]); }
}

/** Gleitschirm mit Pilot, Schirm 9 m über ihm. */
function gleitschirm(k: Kit, c: readonly [Tint, Tint]): void {
  const n = 16, P = (i: number, d: number, h: number): P3 => { const a = (i / n - 0.5) * 2.1; return [Math.sin(a) * 6.4, 2.6 + Math.cos(a) * 6 + h, d * (1 - 0.5 * Math.abs(i / n - 0.5) ** 2 * 3)]; };
  for (let i = 0; i < n; i++) {
    const t = i % 4 === 1 ? c[1] : c[0], o = [P(i, 1.2, 0), P(i + 1, 1.2, 0), P(i + 1, 0.2, 0.42), P(i, 0.2, 0.42), P(i + 1, -1.4, 0.05), P(i, -1.4, 0.05)] as const;
    k.quad('cloth', [o[0], o[1], o[2], o[3]], t); k.quad('cloth', [o[3], o[2], o[4], o[5]], t);
    k.quad('cloth', [o[5], o[4], o[1], o[0]], scale(t, 0.8));
    if (i % 2 === 0) for (const d of [0.9, -0.8]) k.tube('wire', [P(i, d, 0), [Math.sign(i - n / 2 + 0.1) * 0.24, 0.5, 0]], 0.014, 3, '#e8e2d0', { cap: false });
  }
  k.tube('cloth', [[0, -0.2, -0.3], [0, -0.1, 0], [0, 0.45, -0.1]], [0.2, 0.26, 0.18], 8, '#2b3a44'); ball(k, [0, 0.72, -0.04], 0.15, c[1]);
  for (const e of [-1, 1]) { k.tube('cloth', [[e * 0.1, -0.12, 0.05], [e * 0.12, 0.0, 0.5], [e * 0.12, -0.3, 0.86]], [0.1, 0.08, 0.06], 6, '#37414a'); k.tube('paint', [[e * 0.18, 0.4, -0.05], [e * 0.36, 0.62, 0.04], [e * 0.3, 0.95, 0]], 0.045, 5, HAUT); }
}

/** Buckelwal, 14 m, Kopf bei +z. */
function wal(k: Kit): void {
  const DUNKEL: Tint = '#2f3c47', HELL: Tint = '#d9ddd6';
  const l: readonly (readonly [number, number, number, number])[] = [[0.1, 6.8, 0.3, 0.2], [0.05, 6.2, 1.0, 0.75], [0, 4.6, 1.6, 1.3], [0, 2.2, 1.85, 1.7], [0.05, -0.4, 1.6, 1.5], [0.15, -3, 1.0, 0.95], [0.3, -5.4, 0.45, 0.45], [0.4, -6.6, 0.22, 0.2]];
  loft(k, F0, l, DUNKEL, 'paint', 0, 18);
  loft(k, F0, [[-0.35, 6.3, 0.7, 0.4], [-0.55, 4.6, 1.35, 0.85], [-0.6, 2.2, 1.55, 1.18], [-0.45, -0.2, 1.2, 1.02], [-0.2, -2.4, 0.5, 0.6]], HELL, 'paint', 0, 18);
  for (let i = -4; i <= 4; i++) k.tube('dark', [[i * 0.27, -1.15 + i * i * 0.03, 5.4], [i * 0.34, -1.72 + i * i * 0.045, 3], [i * 0.3, -1.6 + i * i * 0.045, 0.6]], 0.03, 4, '#7f8a8a');
  for (const e of [-1, 1]) {
    loft(k, at(0, 0, 0, e * 90), [[-0.5, 1.5, 0.75, 0.16], [-1.0, 3, 0.7, 0.13], [-1.3, 4.6, 0.42, 0.09], [-1.3, 5.4, 0.1, 0.04]], HELL, 'paint', 0, 10);
    k.poly('paint', [[0, 0.42, -6], [e * 1.2, 0.6, -6.5], [e * 2.7, 0.75, -7.9], [e * 1.2, 0.55, -7.5], [0, 0.42, -7.1]], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]], DUNKEL);
    k.poly('paint', [[0, 0.4, -7.1], [e * 1.2, 0.53, -7.5], [e * 2.7, 0.73, -7.9], [e * 1.2, 0.58, -6.5], [0, 0.4, -6]], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]], HELL);
    ball(k, [e * 1.45, -0.1, 5.0], 0.09, '#0f1214');
  }
  k.poly('paint', [[0, 1.5, -1.2], [0, 2.1, -2.2], [0, 1.0, -2.8]], [[0, 0], [1, 0], [1, 1]], DUNKEL); k.poly('paint', [[0, 1.0, -2.8], [0, 2.1, -2.2], [0, 1.5, -1.2]], [[0, 0], [1, 0], [1, 1]], DUNKEL);
}

// --- Orte ------------------------------------------------------------------------------------------------------------------

export function lebenArroyo(b: Buehne): void {
  // Luftschiff zieht seine Runde um das Viertel
  const schiff = b.stueck((k) => {
    const p: P3[] = [], r: number[] = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18; p.push([0, 0, 17 - t * 34]); r.push(0.1 + 5.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.72)); }
    k.tube('paint', p, r, 22, '#e6e0d2');
    k.tube('paint', p.slice(5, 11), r.slice(5, 11).map((e) => e + 0.05), 22, '#c9502f', { cap: false });
    k.block('steel', 0, -6.6, 1, 1.9, 1.7, 6, '#4a5558');
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const e of [1, -1]) {
      const c = Math.cos(a), s = Math.sin(a), q: [P3, P3, P3, P3] = [[c * 2.6, s * 2.6, -10], [c, s, -16.4], [c * 5.6, s * 5.6, -17.6], [c * 5.4, s * 5.4, -13.6]];
      k.quad('paint', e > 0 ? q : [q[3], q[2], q[1], q[0]], '#c9502f');
    }
  });
  b.jeBild((t) => { const w = 1.9 + t * 0.034, x = 62 + Math.sin(w) * 172, z = 10 + Math.cos(w) * 138; stelle(schiff, x, 68 + Math.sin(t * 0.2) * 3, z, Math.cos(w) * 172, -Math.sin(w) * 138); });
  // Hubschrauber mit Kamera: umkreist das Hochhaus, als würde hier gedreht
  const heli = b.stueck((k) => {
    loft(k, F0, [[0, 2.5, 0.3, 0.2], [0, 2.1, 0.85, 0.75], [0.1, 0.6, 1.15, 1.15], [0.15, -1.0, 1.0, 1.0], [0.5, -2.2, 0.4, 0.42], [0.8, -5.6, 0.18, 0.18]], '#d9b23a', 'paint', 0, 14);
    loft(k, F0, [[0.1, 2.56, 0.3, 0.2], [0.25, 2.1, 0.8, 0.65], [0.45, 0.9, 1.08, 0.9]], '#22323a', 'glass', 0, 14);
    k.poly('paint', [[0, 0.7, -5.2], [0, 2.2, -6.1], [0, 2.2, -5.5], [0, 0.95, -4.5]], [[0, 0], [1, 0], [1, 1], [0, 1]], '#c9502f'); k.poly('paint', [[0, 0.95, -4.5], [0, 2.2, -5.5], [0, 2.2, -6.1], [0, 0.7, -5.2]], [[0, 0], [1, 0], [1, 1], [0, 1]], '#c9502f');
    for (const e of [-1, 1]) { k.tube('steel', [[e * 0.95, -1.55, 1.9], [e * 0.95, -1.65, 1.4], [e * 0.95, -1.65, -1.5]], 0.06, 6, '#3a3936'); for (const d of [0.9, -0.8]) k.tube('steel', [[e * 0.6, -0.7, d], [e * 0.95, -1.62, d]], 0.045, 5, '#3a3936'); }
    k.tube('steel', [[0, 1.1, 0], [0, 1.75, 0]], 0.1, 7, '#3a3936'); ball(k, [0, -1.25, 1.9], 0.34, '#1d1c1b');
  });
  const rotor = b.stueck((k) => { for (const a of [0, 1.571]) k.box('dark', at(0, 0, 0, (a * 180) / Math.PI), -4.8, 4.8, -0.02, 0.03, -0.13, 0.13, '#2b2a28', ''); }, heli);
  rotor.position.y = 1.8;
  b.jeBild((t) => { const w = -t * 0.16, x = 110 + Math.sin(w) * 84, z = 38 + Math.cos(w) * 76; stelle(heli, x, 47 + Math.sin(t * 0.43) * 5, z, -Math.cos(w) * 84, Math.sin(w) * 76); heli.rotation.z = 0.16; rotor.rotation.y = t * 21; });
  // Zwei Straßen mit Verkehr unter den Dachlücken
  const F: readonly (readonly [Tint, 'cabrio' | 'kombi' | 'taxi'])[] = [['#c9502f', 'cabrio'], ['#e0b04a', 'taxi'], ['#7fb0a8', 'kombi'], ['#efe6d0', 'cabrio'], ['#3f6f8a', 'kombi'], ['#e0b04a', 'taxi'], ['#8fb0aa', 'cabrio'], ['#b5502f', 'kombi']];
  F.forEach(([farbe, art], i) => {
    const g = b.stueck((k) => wagen(k, farbe, art)), hin = i % 2 === 0, L = 250;
    b.jeBild((t) => { const s = mod(Math.floor(i / 2) * 63 + (hin ? 0 : 20) + t * (hin ? 8.5 : 9.2), L), gr = weich(0, 7, s) * (1 - weich(L - 7, L, s)); stelle(g, hin ? -57 + s : 193 - s, 0, hin ? -8.4 : 105.6, hin ? 1 : -1, 0, gr); });
  });
  b.schwarm(9, '#3a3733', 1.1, 2.4, (t, o) => { o.set(70 + Math.sin(t * 0.11) * 90, 40 + Math.sin(t * 0.23) * 6, 40 + Math.sin(t * 0.17 + 1) * 70); }, 11, 4);
}

export function lebenKohPhangan(b: Buehne): void {
  // Himmelslaternen steigen auf, verblassen oben und fangen unten wieder an
  const r = rng(321);
  for (let s = 0; s < 9; s++) {
    const cx = -150 + r() * 210, cz = -60 + r() * 200, fern = cx > -60 && cx < 40, g = b.stueck((k) => {
      for (let i = 0; i < 11; i++) {
        const x = (r() - 0.5) * 46, z = (r() - 0.5) * 46, y = (r() - 0.5) * 26;
        k.tube('glow', [[x, y, z], [x, y + 0.5, z], [x, y + 1.5, z], [x, y + 1.8, z]], [0.42, 0.62, 0.66, 0.3], 8, scale('#ff9d4a', 1.1), { cap: false, shadow: false });
        k.halo([x, y + 0.8, z], 2.6, '#ffab5c', 0.5);
      }
    });
    b.jeBild((t) => { const h = mod(s * 17 + t * 0.9, 100), y = (fern ? 44 : 30) + h; stelle(g, cx + Math.sin(t * 0.07 + s) * 6 + h * 0.18, y, cz + Math.cos(t * 0.05 + s) * 6, 0, 1, Math.min(weich(0, 12, h), 1 - weich(84, 100, h))); });
  }
  // Boote kreuzen in der Bucht, jedes mit Laterne und Kielwasser
  const B: readonly (readonly [number, number, number, number, number, Tint, Tint])[] = [[-162, 30, 9, 118, 0.05, '#c9502f', '#ffd23f'], [-160, 20, 7, 104, -0.045, '#2f7f8a', '#e06a8a'], [-76, 56, 22, 40, 0.09, '#8c5f3c', '#2f8f94'], [-70, 60, 26, 48, -0.06, '#e0b04a', '#c9382e']];
  B.forEach(([cx, cz, rx, rz, w, farbe, band], i) => {
    const g = b.stueck((k) => {
      longboat(k, F0, { len: 10, tint: farbe, band });
      k.halo([0, 2.6, 3.2], 1.5, '#ffd08a', 0.8); ball(k, [0, 2.6, 3.2], 0.14, '#ffd08a', 'glow');
      k.tube('cloth', [[0, 0.7, -3.6], [0, 1.3, -3.6]], [0.18, 0.15], 7, '#efe6d2'); ball(k, [0, 1.5, -3.6], 0.13, HAUT);
      for (const e of [-1, 1]) k.quad('cloth', e > 0 ? [[0.3, 0.06, -4], [0.9, 0.06, 1], [1.0, 0.06, 1], [4.6, 0.06, -15]] : [[-4.6, 0.06, -15], [-1.0, 0.06, 1], [-0.9, 0.06, 1], [-0.3, 0.06, -4]], '#b9cdd2', [0, 0], { shadow: false });
    });
    b.jeBild((t) => { const a = t * w + i * 2.1, x = cx + Math.sin(a) * rx, z = cz + Math.cos(a) * rz; stelle(g, x, -2.05 + Math.sin(t * 0.9 + i) * 0.06, z, Math.cos(a) * rx * w, -Math.sin(a) * rz * w); g.rotation.z = Math.sin(t * 0.8 + i) * 0.03; });
  });
  // Feuerwerk über dem Mondfelsen: weiche, langsam verglühende Kugeln, kein Blitzen
  const N = 210, S = 3, p = b.punkte(N * S, 2.7), FARBEN = ['#ff7a5c', '#ffd23f', '#6fd8ff', '#ff8fc8', '#9fe88a', '#ffe9c0'], R: P3[] = Array.from({ length: N }, () => { const h = r() * 2 - 1, a = r() * TAU, c = Math.sqrt(1 - h * h), v = 0.82 + r() * 0.18; return [Math.cos(a) * c * v, h * v, Math.sin(a) * c * v]; });
  const farbe = FARBEN.map((f) => new Color(f)), DAUER = 7.5;
  b.jeBild((t) => {
    for (let s = 0; s < S; s++) {
      const u = t + (s * DAUER) / S, n = Math.floor(u / DAUER), q = u - n * DAUER, z = rng(n * 7 + s * 31 + 5), x0 = -190 + z() * 130, y0 = 74 + z() * 22, z0 = -70 + z() * 190, gross = 17 + z() * 9, c = farbe[Math.floor(z() * 6)]!, d = farbe[Math.floor(z() * 6)]!;
      const auf = 1.7, e = q - auf, hell = e < 0 ? 0.9 : weich(0, 0.35, e) * (1 - weich(1.8, 5.4, e)) * 5;
      for (let i = 0; i < N; i++) {
        const o = (s * N + i) * 3, v = R[i]!;
        if (e < 0) { const h = Math.max(0, (q - i * 0.006) / auf), k = i < 34 ? 1 - i / 34 : 0; p.pos[o] = x0; p.pos[o + 1] = -2 + (y0 + 2) * (1 - (1 - h) ** 2); p.pos[o + 2] = z0; p.col[o] = k * 3; p.col[o + 1] = k * 1.9; p.col[o + 2] = k * 0.8; continue; }
        const innen = i % 3 === 0, w = gross * (innen ? 0.55 : 1) * (1 - Math.exp(-e * 1.7)), m = innen ? d : c;
        p.pos[o] = x0 + v[0] * w; p.pos[o + 1] = y0 + v[1] * w - e * e * 0.75; p.pos[o + 2] = z0 + v[2] * w;
        p.col[o] = m.r * hell; p.col[o + 1] = m.g * hell; p.col[o + 2] = m.b * hell;
      }
    }
    p.fertig();
  });
}

export function lebenCanggu(b: Buehne): void {
  // Drachen stehen im Seewind und pendeln
  const D: readonly (readonly [number, number, number, number, number, Tint, Tint, Tint])[] = [[78, 52, 176, 5, 200, '#2f8f94', '#ffd23f', '#1f1d1a'], [140, 44, 190, 6, 190, '#ff8a3c', '#f6f1e6', '#7a2f86'], [-60, 58, 150, 7, 215, '#3f6fc4', '#ffd23f', '#d9382e'], [190, 60, 160, 5, 180, '#e06a8a', '#f6f1e6', '#2f8f94'], [40, 64, 60, 4, 200, '#ffd23f', '#d9382e', '#1f1d1a'], [110, 60, 100, 4.4, 210, '#5fb45a', '#f6f1e6', '#1f1d1a'], [-90, 40, 60, 5, 220, '#d9382e', '#1f1d1a', '#f6f1e6']];
  D.forEach(([x, y, z, s, yaw, c1, c2, c3], i) => {
    const g = b.stueck((k) => drachenBau(k, s, [c1, c2, c3], s * 5)), a = ((yaw + 180) * Math.PI) / 180;
    b.jeBild((t) => { const q = t * 0.42 + i * 1.7, w = Math.sin(q) + 0.35 * Math.sin(q * 2.7 + i); g.position.set(x + w * s * 1.5, y + Math.sin(q * 1.6 + i) * s * 0.6, z); g.rotation.set(0.28 + 0.1 * Math.sin(q * 2.1), a, -w * 0.3); });
  });
  // Roller rollen in kleinen Pulks durch den Stau
  const C: Tint[] = ['#c9502f', '#2b2a28', '#e2b33a', '#2f7f8a', '#efe6d2', '#8a3a5a'], r = rng(65);
  for (let i = 0; i < 6; i++) {
    const g = b.stueck((k) => { for (let j = 0; j < 4; j++) { const x = (j % 2 ? 0.55 : -0.55) + (r() - 0.5) * 0.3, z = -j * 2.7 + r(); scooter(k, x, 0, z, 0, C[(i + j) % 6]!, j % 3 === 1 ? '#efe8d8' : null, 0); rollerfahrer(k, x, 0, z, 0, C[(i + j * 2 + 1) % 6]!, C[(i * 3 + j + 2) % 6]!); } });
    const L = 200;
    b.jeBild((t) => { const s = mod(i * 33.4 + t * 6.2 + Math.sin(t * 0.3 + i) * 3, L); stelle(g, 190 - s, 1.36, -7.55, -1, 0, weich(0, 6, s) * (1 - weich(L - 6, L, s))); });
  }
  reiter(b, 135.5, 5, 6, [[200, 94, '#c9502f', 0], [200, 94, '#2f7f8a', 6.5], [200, 94, '#e0b04a', 13], [76, -26, '#e0b04a', 4], [76, -26, '#8a3a5a', 10], [76, -26, '#2b2a28', 15.5]]);
  b.schwarm(14, '#f4f1ea', 1.0, 2.1, (t, o) => { o.set(90 + Math.sin(t * 0.09) * 120, 17 + Math.sin(t * 0.21) * 7, 150 + Math.sin(t * 0.18) * 26); }, 12, 2.6);
}

/** Surfer auf der befahrbaren Welle: fahren in Bögen durch die Wand, in Richtung -x. y = Kammhöhe, R = Tiefe der Wand. */
function reiter(b: Buehne, fuss: number, y: number, R: number, S: readonly (readonly [number, number, Tint, number])[]): void {
  const m = new Matrix4(), vor = new Vector3(), hoch = new Vector3(), seit = new Vector3();
  for (const [nr, [x0, x1, hose, start]] of S.entries()) {
    const g = b.stueck((k) => wellenreiter(k, hose, nr)), L = x0 - x1, v = 7.4, T = L / v + 5;
    const ort = (s: number): [number, number] => { const a = 0.72 + 0.4 * Math.sin(s * 0.17); return [y * (1 - Math.cos(a)), fuss + R * Math.sin(a)]; };
    g.matrixAutoUpdate = false;
    b.jeBild((t) => {
      const q = mod(t + start, T), s = Math.min(L, q * v), [h, z] = ort(s), [h2, z2] = ort(s + 0.6), gr = weich(0, 5, s) * (1 - weich(L - 6, L, s)), a = Math.asin(Math.min(1, (z - fuss) / R));
      vor.set(-0.6, h2 - h, z2 - z).normalize();
      hoch.set(0, Math.cos(a), -Math.sin(a));
      seit.crossVectors(hoch, vor).normalize();
      hoch.crossVectors(vor, seit);
      m.makeBasis(seit, hoch, vor).scale(new Vector3(1, 1, 1).setScalar(Math.max(0.001, gr) * 1.35)).setPosition(x0 - s, h + 0.04, z);
      g.matrix.copy(m);
      g.matrixWorldNeedsUpdate = true;
    });
  }
}

export function lebenUbud(b: Buehne): void {
  // Weiße Reiher ziehen in Keilen durch das Tal
  b.schwarm(19, '#f7f5ee', 1.5, 2.3, (t, o) => { const w = t * 0.075; o.set(80 + Math.sin(w) * 78, 25 + Math.sin(w * 3) * 5, 60 + Math.cos(w) * 92); }, 21, 2.2);
  b.schwarm(13, '#f7f5ee', 1.4, 2.2, (t, o) => { const w = -t * 0.06 + 2; o.set(74 + Math.sin(w) * 120, 41 + Math.sin(w * 2) * 6, 70 + Math.cos(w) * 70); }, 22, 2.2);
  // Affen schaukeln an Lianen unter den Seilen und hocken auf den Dächern
  affen(b, [[-31.2, 16, 98, 90], [-31.2, 16, 99.1, 70], [66, 18, -51.2, 0], [191.3, 15, 60, 270], [191.3, 15, 74, 250], [47.2, 27.5, 166, 90], [112.8, 27.5, 169, 270]],
    [[-6.5, 24, 88, 6.5, 0], [165.5, 23, 47, 6, 0], [165.5, 24, 88, 7, 90], [60, 25.6, 141.5, 6, 90], [100, 25.6, 141.5, 7, 90], [80, 21, -23.6, 5.5, 90]]);
  // Riesenschaukeln schwingen wirklich
  for (const [i, [x, z]] of ([[66, 93], [70.5, 16.5]] as const).entries()) {
    const l = 9.8, g = b.stueck((k) => {
      for (const e of [-1, 1]) k.tube('wire', [[e * 0.8, 0, 0], [e * 0.8, -l, 0]], 0.045, 5, '#c9b78e', { cap: false });
      k.block('teak', 0, -l - 0.1, 0, 2, 0.14, 0.6, '#a5835e');
      // Blumenranken als kleine Blätterbüschel entlang der Seile, dazu ein Mensch auf dem Brett
      for (let j = 0; j < 16; j++) for (const e of [-1, 1]) strauch(k, e * 0.8 + Math.sin(j) * 0.06, -(j / 16) * l * 0.96 - 0.1, 0, 0.36, j, j % 3 ? 'broad' : 'bougain');
      k.tube('cloth', [[0, -l + 0.05, 0], [0, -l + 0.3, -0.03], [0, -l + 0.62, -0.05]], [0.17, 0.14, 0.17], 8, i ? '#e0b04a' : '#c9382e'); ball(k, [0, -l + 0.88, -0.02], 0.13, '#2a201a');
      for (const e of [-1, 1]) { k.tube('paint', [[e * 0.17, -l + 0.58, -0.04], [e * 0.5, -l + 0.72, 0], [e * 0.8, -l + 0.95, 0]], 0.04, 6, HAUT); k.tube('paint', [[e * 0.08, -l + 0.08, 0.05], [e * 0.1, -l + 0.06, 0.48], [e * 0.1, -l - 0.28, 0.72]], 0.055, 6, HAUT); }
      k.poly('cloth', [[-0.3, -l + 0.1, -0.05], [0.3, -l + 0.1, -0.05], [0.55, -l - 0.25, -1.2], [-0.55, -l - 0.25, -1.2]], [[0, 0], [1, 0], [1, 1], [0, 1]], i ? '#e0b04a' : '#c9382e'); k.poly('cloth', [[-0.55, -l - 0.25, -1.2], [0.55, -l - 0.25, -1.2], [0.3, -l + 0.1, -0.05], [-0.3, -l + 0.1, -0.05]], [[0, 0], [1, 0], [1, 1], [0, 1]], i ? '#e0b04a' : '#c9382e');
    });
    b.jeBild((t) => { g.position.set(x, 15, z); g.rotation.x = -Math.sin(t * 1.0 + i * 2) * 0.95; });
  }
}

export function lebenUluwatu(b: Buehne): void {
  // Gleitschirme im Aufwind vor der Kante
  for (const [i, c] of ([['#d9743f', '#f2ead8'], ['#2f8f94', '#ffd23f'], ['#c9382e', '#f2ead8']] as const).entries()) {
    const g = b.stueck((k) => gleitschirm(k, c)), T = 46 + i * 9;
    b.jeBild((t) => { const w = ((t + i * 19) / T) * TAU, x = 40 + Math.sin(w) * 92, z = 14 + i * 16 + Math.sin(w * 2) * 13, dx = Math.cos(w) * 92, dz = Math.cos(w * 2) * 26; stelle(g, x, 55 + i * 5 + Math.sin(w * 3) * 3.5, z, dx, dz); g.rotation.z = Math.sin(w) * -0.3; g.rotation.order = 'YXZ'; });
  }
  // Der Riesenwal: springt haushoch hinter dem Felsentor vorbei, vom Start aus mitten im Bogen zu sehen
  const w = b.stueck(wal), N = 420, p = b.punkte(N, 5, false), r = rng(8), K = Array.from({ length: N }, () => ({ a: r() * TAU, v: 4 + r() * 12, h: 9 + r() * 15, z: r() })), T = 26, X = -165, Z = -50, M = -2.2, D = 7, H = 60;
  w.scale.setScalar(1.9);
  b.jeBild((t) => {
    const q = mod(t + T - 3.5, T), s = q / D;
    w.visible = s < 1;
    if (s < 1) {
      // Wurfbahn, der Körper folgt der Tangente und dreht sich auf die Seite
      const dh = (4 * H * (1 - 2 * s)) / 78;
      w.position.set(X, M - 14 + 4 * H * s * (1 - s), Z - 39 + 78 * s);
      w.rotation.set(-Math.atan(dh), 0, weich(0.2, 0.9, s) * 1.9, 'YXZ');
    }
    for (let i = 0; i < N; i++) {
      const o = i * 3, k = K[i]!, zwei = i % 2 === 1, e = q - (zwei ? D * 0.9 : D * 0.03) - k.z * 0.7, zz = zwei ? Z + 34 : Z - 34;
      if (e < 0 || e > 5) { p.pos[o + 1] = -90; continue; }
      p.pos[o] = X + Math.cos(k.a) * (3 + k.v * e * 0.6); p.pos[o + 1] = M + k.h * (zwei ? 1.3 : 0.8) * e - 4.9 * e * e; p.pos[o + 2] = zz + Math.sin(k.a) * (3 + k.v * e * 0.6);
      p.col[o] = p.col[o + 1] = p.col[o + 2] = 0.92;
    }
    p.fertig();
  });
  reiter(b, 198, 6.5, 6.5, [[148, -36, '#c9502f', 0], [148, -36, '#2f8f94', 8], [148, -36, '#e0b04a', 17]]);
  b.schwarm(13, '#f6f4ee', 1.2, 2.6, (t, o) => { const q = t * 0.1; o.set(-60 + Math.sin(q) * 70, 45 + Math.sin(q * 2.3) * 7, -30 + Math.cos(q) * 55); }, 31, 2);
  b.schwarm(9, '#2f3438', 1.9, 3.6, (t, o) => { const q = -t * 0.07; o.set(60 + Math.sin(q) * 90, 62 + Math.sin(q * 2) * 6, 30 + Math.cos(q) * 40); }, 32, 1.3);
  // Freche Affen auf der Mauer und den Säulen
  affen(b, [[31, 42, -13.9, 0], [32.2, 42, -13.9, 30], [104.5, 42, -14, 0], [-23.6, 42, -36, 270], [-23.6, 42, -52, 270], [52, 42, -80, 180]]);
}
