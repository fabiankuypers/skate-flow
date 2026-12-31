/**
 * src/film/kurz.ts: kurze Filme aus den Spielfiguren vor Missionen und Turnieren. Die Sätze stehen in story/gespraeche.ts, die Regie
 * (Kameras, Gesten, Requisiten, Bewegungen) in public/film/kurz.json, geschrieben von dev/kurz-regie.mjs. Hier steht nur, wie sie gelesen wird.
 * Gruppenrahmen: x ist rechts im Bild, z zeigt zur Kamera, Winkel in Grad. Sub steht rechts, die anderen links.
 */
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, LineBasicMaterial, LineSegments, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, Object3D } from 'three';
import type { LevelId } from '../core/types';
import { GESPRAECHE, type Satz } from '../story/gespraeche';
import { kugel, keil, muetze, pylone, rad, taxi } from '../story/spielarten/modelle';
import { gischt, lichtkegel, springbrunnen, wasserflaeche } from '../story/spielarten/nass';
import { ente, gastBild, leuchter, torte } from '../story/spielarten/oper/figuren';
import { becken, kulisse, note, stern } from '../story/spielarten/oper/requisiten';
import { auto, bolzen, haken, insel, kamera as fotoapparat, puppeBild, roboter, schrott } from '../story/spielarten/platz/modelle';
import { person } from '../story/spielarten/turm/personal';
import { vogel } from '../story/spielarten/unten/fluss';
import type { Rolle } from './besetzung';
import { tisch } from './gespraech';
import { block, brett, hand, kurier, papier, v } from './kurier';
import lippen from './lippen.json';
import { HAND, type Hand, type HandName, type Miene, type P3, type Puppe } from './puppe';
import { ROLLE_VON, type Einstellung, type Film, type Kamera, type Regie } from './regie';
import { klemmbrett, matratze, sandwich } from './requisiten';
import { schwamm } from './schwamm';

/** n nah, u über die Schulter des anderen, t von unten, z beide im Bild. */
export type Blick = 'n' | 'u' | 't' | 'z';
/** Eigene Kamera: von, nach (Fahrt), auf (Figur, Ding oder Punkt) mit Versatz p, zuletzt auf z, Bildwinkel b bis c, Tiefe t, Licht l, Lichtseite s. */
export interface Kam { readonly v: P3; readonly n?: P3; readonly a: string | P3; readonly p?: P3; readonly z?: string | P3; readonly b: number; readonly c?: number; readonly t?: number; readonly l?: number; readonly s?: 1 | -1 }
/** Anweisung an eine Figur. */
export interface Spiel {
  /** Hände: Haltung oder ein Punkt, auf den gezeigt wird. */
  readonly r?: Geste | P3; readonly l?: Geste | P3;
  readonly m?: Miene; readonly b?: string | P3 | null;
  readonly geh?: readonly [x: number, z: number, tempo?: number, yaw?: number];
  readonly d?: number; readonly st?: readonly [x: number, z: number, yaw: number, y?: number];
  readonly h?: Parameters<Puppe['halt']>[0];
  /** Rollt auf dem Brett von hier nach da, hopp: Sprunghöhe, bis: Anteil des Wegs bis zur Landung, flip: Drehungen des Bretts um die Längsachse in der Luft. */
  readonly roll?: readonly [x: number, z: number, xNach: number, zNach: number, dauer: number, y?: number, hopp?: number, bis?: number, flip?: number];
  readonly v?: 0 | 1;
  /** Körpergröße, für Kinder. */
  readonly gr?: number;
}
/** Anweisung an ein Ding: Ort, Drehung und Größe am Ende der Dauer d. e: g fällt, l gleichmäßig. an: in die Hand geben. */
export interface Zug { readonly o?: P3; readonly w?: P3; readonly s?: number | P3; readonly d?: number; readonly e?: 'g' | 'l'; readonly hopp?: number; readonly v?: 0 | 1; readonly an?: string }
type Anweisung = readonly [sek: number, wer: string, tu: Spiel | Zug | 'papier' | 'stoff' | 'kreide' | 'biss' | 'luft'];
export interface Bild {
  readonly k: Blick | Kam;
  /** Schnitte innerhalb des Bildes. */
  readonly k2?: readonly (readonly [ab: number, k: Blick | Kam])[];
  /** Nächster Satz: Miene, Geste, wer angesprochen wird (sonst Sub, und Sub spricht zum letzten Redner). Ohne s ein stummes Bild. */
  readonly s?: readonly [miene: Miene, geste: Geste | P3, zu?: string | P3];
  readonly d?: number; readonly nach?: number;
  readonly a?: readonly Anweisung[];
}
/** Name, Modell, Spielart, Ort, Drehung, Größe, sonst: an = Hand, w = eigene Bewegung, v0 = erst unsichtbar. */
export type Ding = readonly [name: string, modell: string, art: number | string, ort: P3, dreh?: P3, gross?: number | P3, mehr?: { readonly an?: string; readonly w?: string; readonly v?: 0 }];
export interface Szene {
  readonly ort: LevelId;
  /** Mitte der Gruppe und Drehung: Aus dieser Richtung sieht die Kamera. */
  readonly m: P3; readonly g: number;
  /** Plätze: x, z, Blickrichtung, Höhe. */
  readonly p: Readonly<Record<string, readonly [x: number, z: number, yaw: number, y?: number]>>;
  /** Stumme Mitspieler: Name und Rolle. */
  readonly extra?: Readonly<Record<string, Rolle>>;
  readonly dinge?: readonly Ding[];
  readonly bilder: readonly Bild[];
  /** Wer keinen Platz hat, spricht aus dem Funkgerät oder dem Telefon. */
  readonly fern?: 'funk' | 'telefon';
  /** Der Film setzt ein Video fort und beginnt mit diesem Satz (ab 0). */
  readonly ab?: number;
  readonly tag?: 1;
  readonly ohneBrett?: 1;
}
const LIPPEN = lippen as Readonly<Record<string, { readonly dauer: number }>>, G = Math.PI / 180;
const stoff = (color: string, roughness = 0.8, metalness = 0): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness, metalness });
const mit = (...t: (Object3D | readonly [Object3D, number, number, number, number?])[]): Group => { const g = new Group(); for (const q of t) if (Array.isArray(q)) { const [o, x, y, z, w = 0] = q as [Object3D, number, number, number, number?]; o.position.set(x, y, z); o.rotation.y = w; g.add(o); } else g.add(q as Object3D); return g; };
/** Haltungen nur für die kurzen Filme: abbeißen (das Handgelenk folgt dem Mund), Jubel auf Kopfhöhe, Arme zum Ausbalancieren. */
const EIGEN = {
  beisst: { ...HAND.mund, finger: [-0.9, 0.25, 0.1], ell: 0.35 },
  psst: { ...HAND.mund, n: [-1, 0, 0], finger: [0, 1, 0], ell: 0.3, faust: 0.95, zeigt: true },
  fluester: { ...HAND.mund, n: [-1, 0, -0.4], finger: [-0.1, 1, 0.1], ell: 0.35, faust: 0.1 },
  faust: { o: 0.36, u: 0.08, f: 0.44, n: [-0.4, 0, 1], faust: 1, finger: [0, 1, 0] },
  vorhalten: { o: 0.2, u: -0.16, f: 0.5, n: [-0.4, 0, 1], faust: 1, finger: [0, 1, 0] },
  balance: { o: 0.62, u: -0.42, f: 0.16, n: [0, -1, 0], faust: 0.3, finger: [1, -0.15, 0.25] },
} as const satisfies Record<string, Hand>;
export type Geste = HandName | keyof typeof EIGEN;
/** Handgelenk vom Augenpunkt aus: außen, oben, hinten. */
const KOPF: Readonly<Record<string, P3>> = { beisst: [0.07, -0.135, -0.145], psst: [0.02, -0.255, -0.125], fluester: [0.075, -0.21, -0.09], kopf: [0.16, 0.03, 0.05] };
const NULL: P3 = [0, 0, 0];
/** Ein durchgebrochenes Brett: alles hinter der Mitte fällt weg, die Bruchkante ist gezackt. Mitte des Stücks im Ursprung. */
function halbesBrett(): Group {
  const b = brett(), p = new Vector3(), um = new Matrix4();
  b.updateMatrixWorld(true);
  b.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = (o.geometry as BufferGeometry).index ? (o.geometry as BufferGeometry).toNonIndexed() : (o.geometry as BufferGeometry).clone(), ort = g.getAttribute('position'), bleibt: number[] = [];
    um.copy(o.matrixWorld).invert();
    for (let i = 0; i < ort.count; i += 3) {
      const z = [0, 1, 2].map((k) => p.fromBufferAttribute(ort, i + k).applyMatrix4(o.matrixWorld).z);
      if (Math.max(...z) <= 0) continue;
      for (let k = 0; k < 3; k++) {
        bleibt.push(i + k);
        if (z[k]! >= 0) continue;
        p.fromBufferAttribute(ort, i + k).applyMatrix4(o.matrixWorld); p.z = 0.012 * Math.sin(p.x * 140); p.applyMatrix4(um); ort.setXYZ(i + k, p.x, p.y, p.z);
      }
    }
    g.setIndex(bleibt); o.geometry = g; o.position.z -= 0.2;
  });
  return b;
}
const FARBEN = ['#ff4d6d', '#2f8cff', '#ffb62e', '#25c7a0', '#8b5cf6', '#e8edf2'];

const MODELLE: Readonly<Record<string, (art: number, r: Regie, text: string) => Object3D>> = {
  sandwich: () => sandwich(true), paket: () => sandwich(), schwamm: (i) => { const g = schwamm(); g.children.at(-1)!.visible = i < 2; return g; }, liste: klemmbrett, brett: () => brett(), kugel, pylone: () => pylone(), rad, keil, magnet: haken, schraube: bolzen, foto: fotoapparat, becken, note, leuchter, stern: () => stern(), brunnen: springbrunnen, gischt,
  taxi: (i) => taxi(false, i), muetze, auto: (i) => auto(FARBEN[i]!), schrott: (i) => schrott(i, FARBEN[i % 6]!), puppe: puppeBild, tier: insel, ente: (i) => ente(!!i), kulisse, gast: (i) => gastBild(!!i), matratze: () => matratze(),
  arbeiter: (i) => person(FARBEN[i % 6]!, 5, i > 9),
  hund: () => { const { o, schwanz } = roboter(); schwanz.name = 'schwanz'; return o; },
  moewe: (i) => { const { o, schlag } = vogel(!!i); o.userData.schlag = schlag; return o; },
  torte: () => mit(...torte().map((t, i) => [t, 0, i * 0.46, 0] as const)),
  tisch: (i) => tisch(i, 0.78, 0.7),
  zettel: (i, _r, text) => { const [a = '', b = ''] = text.split('|'); const p = papier(0.3 * (i || 1), 0.4 * (i || 1), a, b, a === ''); (p.material as MeshStandardMaterial).side = 2; return p; },
  /** Das Foto: Sub fährt auf dem Brett vor Val durchs Bild. */
  bild: () => {
    const p = papier(0.4, 0.3, ''), t = (p.material as MeshStandardMaterial).map!, c = t.image as HTMLCanvasElement, k = c.getContext('2d')!, m = (f: string, x: number, y: number, b: number, h: number, w = 0): void => { k.fillStyle = f; k.save(); k.translate(x, y); k.rotate(w); k.fillRect(-b / 2, -h / 2, b, h); k.restore(); };
    m('#2b2350', 384, 262, 700, 480); m('#ff4fa0', 384, 455, 700, 94); 
    // Val dahinter: blondes Haar, erschrockener Mund, pinkes Hemd. Sub fährt mitten davor durch.
    m('#fff', 560, 380, 92, 110); m('#ff2f8a', 560, 268, 150, 170); m('#e2aa84', 474, 300, 34, 120, 0.5); m('#e2aa84', 652, 226, 34, 130, 0.5); m('#f0c39c', 560, 140, 84, 92); m('#ffd23f', 560, 88, 100, 42); m('#2a1a1a', 542, 134, 12, 14); m('#2a1a1a', 580, 134, 12, 14); m('#2a1a1a', 561, 166, 26, 20);
    m('#d8432f', 292, 218, 100, 126, 0.2); m('#0f6b66', 372, 226, 96, 150, 0.2); m('#0f6b66', 470, 196, 130, 34, -0.35); m('#c8a878', 352, 336, 44, 120, 0.5); m('#c8a878', 424, 336, 44, 120, -0.5); m('#e2aa84', 404, 118, 66, 74, 0.2); m('#4a2f22', 408, 78, 80, 32, 0.2); m('#f3b34c', 390, 412, 290, 22, -0.08); m('#fff', 300, 440, 34, 34, 0.7); m('#fff', 480, 424, 34, 34, 0.7);
    t.needsUpdate = true; (p.material as MeshStandardMaterial).side = 2; return p;
  },
  klotz: (_i, _r, text) => { const [f = '#fff', x = 1, y = 1, z = 1] = text.split(' '); return block(f, +x, +y, +z); },
  /** Der Taktstock liegt immer in der rechten Hand des Maestros. */
  stab: () => mit(new Mesh(new CylinderGeometry(0.0035, 0.007, 0.42, 8), stoff('#fff6df', 0.4)), [new Mesh(new SphereGeometry(0.015, 12, 8), stoff('#c88a35', 0.3, 0.6)), 0, -0.2, 0]),
  ring: () => mit(new Mesh(new TorusGeometry(0.31, 0.085, 14, 40), stoff('#f4f1e8', 0.45)), ...[0, 1, 2, 3].map((i) => { const b = new Mesh(new TorusGeometry(0.31, 0.089, 14, 10, 0.42), stoff('#e8432e', 0.45)); b.rotation.z = i * Math.PI / 2; return b; })),
  teig: () => { const t = new Mesh(new SphereGeometry(0.12, 24, 16), stoff('#f0d9ac', 0.95)); t.scale.set(1, 0.8, 1); return mit(t); },
  schluessel: () => { const m = stoff('#e2b04a', 0.3, 0.85), t = (o: Mesh): Mesh => { o.material = m; return o; }; return mit([t(new Mesh(new TorusGeometry(0.036, 0.004, 8, 28))), 0, -0.036, 0], ...[-0.5, 0, 0.5].flatMap((w, i) => { const g = mit([t(new Mesh(new TorusGeometry(0.014, 0.004, 8, 18))), 0, -0.014, 0], [t(block('#fff', 0.008, 0.062, 0.004)), 0, -0.056, 0], [t(block('#fff', 0.018, 0.007, 0.004)), 0.009, -0.082, 0], [t(block('#fff', 0.014, 0.007, 0.004)), 0.007, -0.068, 0]); g.rotation.z = w; return [[g, w * 0.03, -0.07, i * 0.006 - 0.006] as const]; })); },
  halb: () => mit(halbesBrett()),
  wasser: (i) => { const m = new Mesh(new PlaneGeometry(i === 1 ? 31.98 : i, i === 1 ? 23.98 : i), wasserflaeche('#13c0d3', 0.86)); m.rotation.x = -Math.PI / 2; return mit(m); },
  spot: (i) => mit((() => { const k = lichtkegel(i, 9, '#ffe9b0'); k.rotation.x = Math.PI / 2; k.position.y = 9; return k; })(), (() => { const m = new Mesh(new CylinderGeometry(i, i, 0.012, 40), new MeshStandardMaterial({ color: '#fff0c4', emissive: '#ffdf90', emissiveIntensity: 0.55, transparent: true, opacity: 0.4 })); m.position.y = 0.012; return m; })()),
  /** Heller Lichtstreifen am Boden, ohne Lichtkegel. */
  streif: () => { const m = new Mesh(new PlaneGeometry(2, 2), new MeshStandardMaterial({ color: '#fff0c4', emissive: '#ffd35e', emissiveIntensity: 1.1, transparent: true, opacity: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; return mit(m); },
  /** Handrad an einem Rohr. */
  hahn: () => mit([new Mesh(new CylinderGeometry(0.09, 0.09, 1.1, 18), stoff('#2d7f8c', 0.4, 0.4)), 0, 0.55, 0], [block('#f3c13a', 0.3, 0.16, 0.2), 0, 1.04, 0]),
  handrad: () => mit(new Mesh(new TorusGeometry(0.2, 0.028, 12, 32), stoff('#e8432e', 0.4, 0.3)), ...[0, 1, 2].map((i) => { const s = block('#e8432e', 0.38, 0.03, 0.03); s.rotation.z = i * Math.PI / 3; return s; })),
  gitter: (i) => mit(...Array.from({ length: i * 5 }, (_, k) => [block('#24727b', 0.045, 2.2, 0.045), (k - (i * 5 - 1) / 2) * 0.2, 1.1, 0] as const), [block('#2d8691', i, 0.07, 0.06), 0, 0.3, 0], [block('#2d8691', i, 0.07, 0.06), 0, 2.1, 0]),
  radio: () => mit(block('#d8432f', 0.36, 0.22, 0.12), [block('#f7e7c1', 0.12, 0.1, 0.125), 0.09, 0.03, 0], [new Mesh(new CylinderGeometry(0.07, 0.07, 0.128, 24).rotateX(Math.PI / 2), stoff('#1a2329', 0.6)), -0.08, 0, 0], [new Mesh(new CylinderGeometry(0.004, 0.004, 0.24, 6), stoff('#dfe5e8', 0.2, 0.8)), 0.15, 0.23, 0]),
  tuete: () => mit([block('#c99a5f', 0.2, 0.26, 0.13), 0, 0.13, 0], ...[0, 1, 2, 3].map((i) => { const b = new Mesh(new SphereGeometry(0.052, 18, 12), stoff('#d58a3c', 0.6)); b.scale.set(1, 0.72, 0.85); b.position.set((i % 2 - 0.5) * 0.09, 0.27 + (i > 1 ? 0.045 : 0), (i - 1.5) * 0.022); return b; })),
  pfuetze: () => { const m = new Mesh(new CylinderGeometry(1, 1, 0.004, 40), new MeshStandardMaterial({ color: '#141c24', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.72 })); m.scale.set(0.85, 1, 0.5); return mit(m); },
  telefon: () => block('#14232f', 0.018, 0.156, 0.073),
  regen(_i, r) {
    const n = 420, p = new Float32Array(n * 6), zufall = (i: number): number => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1, g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    const l = new LineSegments(g, new LineBasicMaterial({ color: '#b9d6e8', transparent: true, opacity: 0.42 }));
    l.frustumCulled = false; r.eigen.add(g); r.eigen.add(l.material);
    r.takte.push((_, t) => {
      for (let i = 0; i < n; i++) { const x = zufall(i) * 9 - 4.5, z = zufall(i + 500) * 8 - 4.6, y = 4.4 - ((t * 7.5 + zufall(i + 900) * 4.4) % 4.4); p.set([x, y, z, x + 0.015, y + 0.24, z], i * 6); }
      g.getAttribute('position').needsUpdate = true;
    });
    return l;
  },
};
/** Was sich von allein bewegt. Das Modell steckt in einer Hülle, die Züge bewegen nur die Hülle. */
const LEBT: Readonly<Record<string, (o: Object3D, t: number) => void>> = {
  schweb: (o, t) => { o.position.y = Math.sin(t * 1.7) * 0.06; o.rotation.z = Math.sin(t * 1.1) * 0.05; },
  dreh: (o, t) => { o.rotation.y = t * 1.3; },
  atmet: (o, t) => { o.scale.y = 1 + Math.sin(t * 2.1) * 0.03; o.rotation.x = Math.sin(t * 1.05) * 0.03; },
  watschel: (o, t) => { o.rotation.x = Math.sin(t * 11) * 0.16; o.position.y = Math.abs(Math.sin(t * 11)) * 0.05; },
  zittert: (o, t) => { o.rotation.z = Math.sin(t * 23) * 0.012; },
  flatter: (o, t) => { (o.userData.schlag as (t: number) => void)(t); o.position.y = Math.sin(t * 10) * 0.06; },
  wedel: (o, t) => { const s = o.getObjectByName('schwanz'); if (s) s.rotation.x = Math.sin(t * 13) * 0.55; },
  blinkt: (o, t) => { o.visible = Math.sin(t * 9) + Math.sin(t * 5.3) > 0.9; },
};

export function kurzfilm(id: string, sz: Szene): Film {
  const saetze: readonly Satz[] = GESPRAECHE[id]!, phi = sz.g * G, c = Math.cos(phi), s = Math.sin(phi);
  const punkt = (x: number, y: number, z: number): P3 => [sz.m[0] + c * x + s * z, sz.m[1] + y, sz.m[2] + c * z - s * x];
  const rolle = (q: Satz): string => ROLLE_VON[q.sprecher].find((n) => sz.p[n]) ?? ROLLE_VON[q.sprecher][0]!;
  const fern = (q: Satz): boolean => !!sz.fern && !sz.p[rolle(q)];
  const andere = Object.keys(sz.p).filter((n) => n !== 'sub'), redner = andere.filter((n) => !sz.extra?.[n]);
  const plaetze = redner.map((n) => sz.p[n]![0]), links = Math.min(sz.p.sub![0], ...plaetze), rechts = Math.max(sz.p.sub![0], ...plaetze), breit = rechts - links, hell = sz.p.breaker ? 1.7 : 1;
  const auf = (a: string | P3, plus?: P3): Kamera['auf'] => {
    if (typeof a !== 'string') return punkt(...a);
    const [x, y, z] = plus ?? [0, 0, 0], d: P3 = [c * x + s * z, y, c * z - s * x];
    if (sz.p[a]) return { wer: a, plus: d };
    const o = new Vector3();
    return (r) => r.welt.getObjectByName(a)!.getWorldPosition(o).add(v(...d));
  };
  const kamera = (k: Blick | Kam, wer: string, zu: string | null): Kamera => {
    if (typeof k !== 'string') return { von: punkt(...k.v), ...(k.n ? { nach: punkt(...k.n) } : {}), auf: auf(k.a, k.p), ...(k.z ? { aufNach: auf(k.z, [0, -0.18, 0]) } : {}), brenn: k.b, brennNach: k.c ?? k.b, tiefe: k.t ?? 0.004, licht: k.l ?? 0.8 * hell, lichtSeite: k.s ?? 1 };
    const [x, z] = sz.p[wer]!, seite = zu && sz.p[zu] ? Math.sign(sz.p[zu]![0] - x) || 1 : wer === 'sub' ? -1 : 1, m = (links + rechts) / 2;
    if (k === 'z') { const g = sz.p.maestro ? 0.14 : 0.04; return { von: punkt(m + 0.5, 1.5, 2.3 + breit * 0.8), nach: punkt(m + 0.25, 1.48, 2.05 + breit * 0.8), auf: punkt(m, 1.22 + g, 0), brenn: 36 + g * 20, tiefe: 0.003, licht: 0.7 * hell }; }
    if (k === 'u' && zu && sz.p[zu]) { const [a, b] = sz.p[zu]!; return { von: punkt(a + seite * 0.3, 1.66, b + 0.86), auf: auf(wer, [seite * 0.1, -0.08, 0]), brenn: 29, brennNach: 27, licht: 0.8 * hell }; }
    if (k === 't') return { von: punkt(x + seite * 0.75, 1.02, z + 1.5), nach: punkt(x + seite * 0.62, 1.06, z + 1.36), auf: auf(wer, [0, -0.1, 0]), brenn: 32, licht: 0.85 * hell, lichtSeite: -1 };
    return { von: punkt(x + seite * 0.95, 1.6, z + 1.32), nach: punkt(x + seite * 0.88, 1.6, z + 1.2), auf: auf(wer, [0, -0.12, 0]), brenn: 29, licht: 0.8 * hell };
  };
  const arm = (n: string): 'l' | 'r' => (n === 'pitt' || n === 'kaiser' ? 'l' : 'r');
  const amKopf = (p: Puppe, x: number, y: number, z: number) => { const o = new Vector3(), a = p.augeKnochen; return () => p.knochen.head.localToWorld(o.copy(a.l.position).add(a.r.position).multiplyScalar(0.5).add(v(x, y, z))); };
  /** Eine Haltung, oder ein Punkt: Dann zeigt der Arm wirklich dorthin. */
  const haltung = (p: Puppe, e: 'l' | 'r', h: Geste | P3): Hand | HandName => {
    if (typeof h === 'string') {
      const k = KOPF[h];
      return k ? { ...(h === 'kopf' ? HAND.kopf : EIGEN[h as 'beisst']), welt: amKopf(p, e === 'l' ? -k[0] : k[0], k[1], k[2]) } : h in EIGEN ? EIGEN[h as 'faust'] : (h as HandName);
    }
    const ziel = v(...punkt(...h)), o = new Vector3(), w = Math.atan2(p.pos.x - ziel.x, p.pos.z - ziel.z) - p.yaw, rel = Math.atan2(Math.sin(w), Math.cos(w)) / G * (e === 'l' ? 1 : -1);
    // Wer das Ziel im Rücken oder auf der falschen Seite hat, dreht sich erst hin.
    if (!p.geht && (rel > 70 || rel < -35)) p.dreh(p.yaw / G + (rel - (rel > 0 ? 55 : -20)) * (e === 'l' ? 1 : -1));
    return { ...HAND.zeigVorn, welt: () => { p.knochen[`upperarm_${e}`].getWorldPosition(o); return o.add(new Vector3().copy(ziel).sub(o).setLength(0.52)); } };
  };
  const voll = new Set((sz.dinge ?? []).map((d) => d[6]?.an));
  /** Der Arm auf der Seite des Ziels, wenn die Hand frei ist. */
  const armFuer = (p: Puppe, n: string, h: Geste | P3): 'l' | 'r' => {
    if (typeof h === 'string') return arm(n);
    const [x, , z] = punkt(...h), e = Math.sin(Math.atan2(p.pos.x - x, p.pos.z - z) - p.yaw) > 0 ? 'l' : 'r', a = e === 'l' ? 'r' : 'l';
    return voll.has(`${n}.${e}`) ? a : e;
  };
  const blick = (r: Regie, b: string | P3 | null): Puppe | Vector3 | (() => Vector3) | null => {
    if (b === null) return null;
    if (typeof b !== 'string') return v(...punkt(...b));
    if (r.puppen[b]) return r.p(b);
    const o = new Vector3(), d = r.welt.getObjectByName(b)!;
    return () => d.getWorldPosition(o);
  };
  /** Von jetzt an d Sekunden lang, danach genau am Ende, auch wenn der Spieler weiterspringt. */
  const lauf = (r: Regie, d: number, je: (u: number) => void): void => {
    const ab = r.t, tu = (): void => je(Math.min(1, (r.t - ab) / d));
    je(0); r.takte.push(tu);
    r.bei(d, () => { const i = r.takte.indexOf(tu); if (i >= 0) r.takte.splice(i, 1); je(1); });
  };
  const spiele = (r: Regie, n: string, q: Spiel): void => {
    const p = r.p(n);
    if (q.v !== undefined) p.gruppe.visible = !!q.v;
    if (q.gr) p.gruppe.scale.setScalar(q.gr);
    if (q.st) { const [x, z, w, y = 0] = q.st, [a, b, e] = punkt(x, y, z); p.stell(a, e, sz.g + w, b).sofort(); }
    if (q.r) p.hand('r', haltung(p, 'r', q.r));
    if (q.l) p.hand('l', haltung(p, 'l', q.l));
    if (q.m) p.mienen(q.m);
    if (q.b !== undefined) p.blick(blick(r, q.b));
    if (q.h) p.halt(q.h);
    if (q.d !== undefined) p.dreh(sz.g + q.d);
    if (q.geh) { p.sofort(); const [x, z, tempo = 1.4, w] = q.geh, [a, , b] = punkt(x, 0, z); p.geh([[a, b]], tempo, w === undefined ? null : sz.g + w); }
    if (q.roll) {
      const [x, z, xn, zn, d, y = 0, hopp = 0, bis = 0.625, flip = 0] = q.roll, b = r.welt.getObjectByName('fahrbrett')!, w = Math.atan2(x - xn, z - zn);
      b.visible = true; r.welt.getObjectByName('rueckenbrett')!.visible = false;
      // Die Brust zeigt zur Kamera, die Knie bleiben weich.
      const yaw = w / G + (Math.cos(w - Math.PI / 2) > 0 ? 90 : -90);
      p.halt({ hocke: 0.3 }).hand('lr', EIGEN.balance).blick(v(...punkt(xn * 3 - x * 2, 1.2, zn * 3 - z * 2)));
      lauf(r, d, (u) => { const [a, h, e] = punkt(x + (xn - x) * u, y + 0.108 + hopp * Math.sin(Math.PI * Math.min(1, u / bis)), z + (zn - z) * u); b.position.set(a, h, e); const luft = Math.min(1, u / bis); b.rotation.set(0, phi + w, flip * 2 * Math.PI * MathUtils.smoothstep(luft, 0.25, 0.85), 'YXZ'); p.stell(a, e, sz.g + yaw, h + (flip ? 0.27 * Math.sin(Math.PI * luft) : 0)); });
    }
  };
  const haenge = (r: Regie, o: Object3D, an: string, ort: P3, dreh: P3): void => {
    const [n, e] = an.split('.') as [string, string], w: P3 = [dreh[0] * G, dreh[1] * G, dreh[2] * G];
    // An ein bewegtes Ding hängen, zum Beispiel das Sandwich an die Möwe. Die Größe bleibt.
    if (!sz.p[n]) { const h = r.welt.getObjectByName(n)!.children[0]!; r.gib(o, h, ort, w); o.scale.divideScalar(h.getWorldScale(v(0, 0, 0)).x); return; }
    r.gib(o, e === 'l' || e === 'r' ? r.p(n).griff[e] : r.p(n).knochen[e as 'head'], ort, w);
  };
  const ziehe = (r: Regie, n: string, q: Zug): void => {
    const o = r.welt.getObjectByName(n)!;
    if (q.v !== undefined) o.visible = !!q.v;
    if (q.an) { haenge(r, o, q.an, q.o ?? hand, q.w ?? [0, 0, 0]); return; }
    const gross = typeof q.s === 'number' ? v(q.s, q.s, q.s) : q.s && v(...q.s);
    // Was in einer Hand lag, liegt ab jetzt in der Welt.
    if (q.o && o.parent !== r.welt) r.welt.attach(o);
    const o0 = o.position.clone(), w0 = [o.rotation.x, o.rotation.y, o.rotation.z] as const, s0 = o.scale.clone(), o1 = q.o && v(...punkt(...q.o));
    const setz = (u: number): void => {
      const e = q.e === 'l' ? u : q.e === 'g' ? u * u : u * u * (3 - 2 * u);
      if (o1) { o.position.lerpVectors(o0, o1, e); if (q.hopp) o.position.y += q.hopp * Math.sin(Math.PI * u); }
      if (q.w) o.rotation.set(w0[0] + (q.w[0] * G - w0[0]) * e, w0[1] + (phi + q.w[1] * G - w0[1]) * e, w0[2] + (q.w[2] * G - w0[2]) * e);
      if (gross) o.scale.lerpVectors(s0, gross, e);
    };
    if (q.o || q.w || gross) { if (q.d) lauf(r, q.d, setz); else setz(1); }
  };
  const mache = (r: Regie, a: readonly Anweisung[] | undefined): void => {
    for (const [sek, wer, tu] of a ?? []) {
      const los = (): void => { if (typeof tu === 'string') r.ton?.geraeusch(tu); else if (r.puppen[wer]) spiele(r, wer, tu as Spiel); else ziehe(r, wer, tu as Zug); };
      if (sek > 0) r.bei(sek, los); else los();
    }
  };
  /** Nach einem Schnitt steht jeder schon in seiner Haltung. Wer gerade losgeht, wird nicht versetzt. */
  const schnitt = (r: Regie): void => { for (const p of Object.values(r.puppen)) if (!p.geht) p.sofort(); };
  let nr = sz.ab ?? 0, letzter: string | null = redner[0] ?? null;
  const bilder = sz.bilder.map((b): Einstellung => {
    if (!b.s) { const dann = b.k2?.map(([ab, k]) => [ab, kamera(k, 'sub', letzter)] as const); return { kam: kamera(b.k, 'sub', letzter), ...(dann ? { dann } : {}), dauer: b.d ?? 1.2, los: (r) => { mache(r, b.a); schnitt(r); } }; }
    const q = saetze[nr]!, i = nr++, [miene, geste, an] = b.s, weg = fern(q), wer = weg ? 'sub' : rolle(q), zu = an ?? (wer === 'sub' ? letzter : 'sub'), person = typeof zu === 'string' && sz.p[zu] ? zu : null;
    if (wer !== 'sub') letzter = wer;
    const dauer = LIPPEN[q.id]?.dauer ?? 2, dann = b.k2?.map(([ab, k]) => [ab, kamera(k, wer, person)] as const);
    return {
      zeile: q.id, vor: i ? 0.2 : 0.3, nach: b.nach ?? 0.32, kam: kamera(b.k, wer, person), ...(dann ? { dann } : {}), ...(weg ? { quelle: sz.fern } : {}), ...(b.d ? { dauer: b.d } : {}),
      los(r) {
        const p = r.p(wer).mienen(miene);
        if (!weg) {
          if (zu !== null) p.blick(blick(r, zu as string | P3));
          for (const n of redner.concat('sub')) if (n !== wer) r.p(n).blick(p);
          p.halt({ beuge: 3 });
          r.bei(0.35, () => {
            const e = armFuer(p, wer, geste), vor = p.yaw / G;
            p.hand(e, haltung(p, e, geste));
            r.bei(Math.max(1.5, dauer * 0.85) - 0.35, () => { p.hand(e, voll.has(`${wer}.${e}`) ? 'traegt' : 'locker').halt({ beuge: 0 }); if (typeof geste !== 'string' && !p.geht) p.dreh(vor); });
          });
        }
        mache(r, b.a); schnitt(r);
      },
    };
  });
  return {
    id, ort: sz.ort, ...(sz.tag ? { tag: true } : {}), besetzung: Object.fromEntries(Object.keys(sz.p).map((n) => [n, (sz.extra?.[n] ?? (n === 'rudi' ? 'kunde1' : n)) as Rolle])),
    aufbau(r) {
      kurier(r, !sz.ohneBrett);
      const tasche = r.p('sub').knochen.spine_03.getObjectByName('lieferung'), ruecken = tasche?.children.find((o) => o instanceof Group) ?? new Group(), b = brett();
      ruecken.name = 'rueckenbrett'; if (!ruecken.parent) r.welt.add(ruecken);
      b.name = 'fahrbrett'; r.gib(b, r.welt); b.visible = false;
      for (const [n, [x, z, w, y = 0]] of Object.entries(sz.p)) { const [a, h, e] = punkt(x, y, z), q = r.p(n).stell(a, e, sz.g + w, h).hand('lr', 'locker').mienen('freundlich'); if (n !== 'sub') q.blick(r.p('sub')); else if (redner[0]) q.blick(r.p(redner[0])); }
      for (const [n, modell, art, ort, dreh = NULL, gross = 1, mehr] of sz.dinge ?? []) {
        const o = MODELLE[modell]!(typeof art === 'number' ? art : 1, r, String(art)), h = new Group();
        h.name = n; h.add(o);
        if (mehr?.an) { const [q, e] = mehr.an.split('.') as [string, 'l' | 'r']; if (e === 'l' || e === 'r') r.p(q).hand(e, 'traegt'); haenge(r, h, mehr.an, ort, dreh); } else r.gib(h, r.welt, punkt(...ort), [dreh[0] * G, phi + dreh[1] * G, dreh[2] * G]);
        if (typeof gross === 'number') h.scale.setScalar(gross); else h.scale.set(...gross);
        if (modell === 'zettel' || modell === 'bild') {
          // In der Hand steht das Papier aufrecht und zeigt seine Vorderseite.
          const hoch = v(0, 0, 0), hin = v(0, 0, 0), ort = v(0, 0, 0), q = new Object3D();
          r.nachKam.add((k) => {
            if (h.parent === r.welt) { o.position.set(0, 0, 0); o.quaternion.identity(); return; }
            h.getWorldPosition(ort); hin.copy(k.position).sub(ort).setY(0).normalize().add(hoch.set(0, 0.3, 0)).normalize();
            q.position.copy(ort).addScaledVector(hin, 0.035).add(hoch.set(0, 0.13 * h.scale.x, 0)); q.lookAt(hin.add(q.position)); q.updateMatrixWorld();
            o.matrix.copy(h.matrixWorld).invert().multiply(q.matrixWorld).decompose(o.position, o.quaternion, hoch);
          });
        }
        // Der Schlüsselbund hängt immer senkrecht.
        if (modell === 'schluessel') r.nachKam.add(() => { h.getWorldQuaternion(o.quaternion).invert(); });
        if (mehr?.v === 0) h.visible = false;
        if (mehr?.w) { const lebt = LEBT[mehr.w]!, vor = [...n].reduce((q, e) => q + e.charCodeAt(0), 0) * 0.7; r.takte.push((_, t) => lebt(o, t + vor)); }
      }
      if (sz.fern === 'telefon') {
        const sub = r.p('sub'), o = v(0, 0, 0);
        sub.hand('l', { ...HAND.kopf, finger: [0, 1, 0], ell: 0.18, welt: () => sub.knochen.head.localToWorld(o.set(-0.129, -0.039, -0.001)) });
        const h = block('#14232f', 0.018, 0.156, 0.073); h.name = 'handy'; r.gib(h, sub.knochen.head, [-0.098, 0.046, -0.033], [-0.38, 0, 0]);
      }
      if (sz.p.kaiser && sz.p.kaiser[3]! < -0.3) {
        // Kaiser treibt auf seiner Luftmatratze im Becken.
        const k = r.p('kaiser'), m = r.welt.getObjectByName('matratze')!, { x, y, z } = m.position;
        k.leg({ y: 0.36, neige: 52, fuesse: { l: [-0.13, 0.13, -1.02], r: [0.15, 0.13, -1.05] } });
        k.folgt = (p) => { const t = r.t; m.position.set(x + Math.sin(t * 0.5) * 0.1, y + Math.sin(t * 1.3) * 0.025, z + Math.sin(t * 0.37) * 0.08); m.rotation.y = -0.5 + Math.sin(t * 0.3) * 0.08; p.pos.copy(m.position); p.yaw = m.rotation.y; };
      }
    },
    bilder,
  };
}

let geladen: Promise<Readonly<Record<string, Szene>>> | null = null;
export const szenen = (): Promise<Readonly<Record<string, Szene>>> => (geladen ??= fetch(`${import.meta.env.BASE_URL}film/kurz.json`, { cache: 'no-cache', signal: AbortSignal.timeout(6000) })
  .then((r) => { if (!r.ok) throw new Error(`kurz.json ${r.status}`); return r.json() as Promise<Record<string, Szene>>; })
  .catch((err: unknown) => { geladen = null; throw err; }));
export async function ladeKurzfilm(id: string): Promise<Film | null> {
  const sz = (await szenen())[id];
  return sz && GESPRAECHE[id] ? kurzfilm(id, sz) : null;
}
