/**
 * src/look/weit/streu.ts: was sich am Fuß jeder Wand sammelt. Kies, trockene Blätter, Papierschnipsel und Unkraut aus der Fuge, als echte
 * kleine Körper. Die Wandfüße werden aus den fertigen Netzen gelesen: senkrechte Fläche, davor Boden. Felder von 14 m Kante, nur nahe der
 * Kamera sichtbar, flach genug, dass nichts davon nach Hindernis aussieht.
 */
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DstColorFactor, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, Quaternion, ShaderMaterial, Vector3, ZeroFactor, type Group, type Material, type Mesh } from 'three';
import type { EnvironmentPreset } from '../../levels/types';
import type { Boden } from '../kontakt';
import { rng } from '../noise';
import { LOOK } from '../shared';
import type { Sammelgut } from '../sammler';
import { UMGEBUNG, kleinteil } from '../surfaces';

const FELD = 14, WEITE = 34, HOECHSTENS = 15000;
const HOCH = new Vector3(0, 1, 0);
type Art = {
  /** Körner, Blätter, Schnipsel je Häufchen, Anteil der Stellen mit Unkraut. */
  readonly korn: number; readonly blatt: number; readonly schnipsel: number; readonly kraut: number;
  readonly kornFarben: readonly string[]; readonly blattFarben: readonly string[]; readonly schnipselFarben: readonly string[];
  /** Länge eines Blattes in m, Höhe des Unkrauts in m. */
  readonly blattM: number; readonly krautM: number;
  /** Staub und Erde, die sich in der Ecke sammeln: Faktor auf die Bodenfarbe (über 1 = heller Staub auf dunklem Belag) und Deckung. */
  readonly saum: readonly [ton: readonly [number, number, number], deckt: number];
  /** Verwehtes auf der freien Fläche: Bahnen je 100 m², Blätter und Schnipsel je Bahn. Alles flach, nichts davon liest sich als Hindernis. */
  readonly frei: readonly [dichte: number, blatt: number, schnipsel: number];
};
const STADT: Art = { korn: 22, blatt: 6, schnipsel: 1, kraut: 0.6, kornFarben: ['#8b857b', '#6f6a62', '#a39b8d', '#57534d'], blattFarben: ['#8a6538', '#a87f43', '#6d5230', '#b8934c'], schnipselFarben: ['#d9d4c8', '#c8bfae', '#b5432f'], blattM: 0.088, krautM: 0.23, saum: [[0.4, 0.33, 0.26], 0.85], frei: [4.6, 18, 3] };
const TROPEN: Art = { korn: 16, blatt: 9, schnipsel: 0, kraut: 0.72, kornFarben: ['#a8977b', '#8c7d66', '#c2b192', '#6d6252'], blattFarben: ['#8a6a34', '#a5803c', '#6f7a34', '#b98f46', '#5d4a2a'], schnipselFarben: ['#e6d9cf'], blattM: 0.1, krautM: 0.26, saum: [[0.48, 0.37, 0.25], 0.88], frei: [4.8, 19, 0] };
const HALLE: Art = { korn: 26, blatt: 0, schnipsel: 3, kraut: 1.05, kornFarben: ['#4a4541', '#6b625a', '#7d4a2c', '#2f2c2a'], blattFarben: ['#a39684', '#a4602f', '#7f7a72', '#8c5a38'], schnipselFarben: ['#a8a298', '#a85a2c', '#c9c2b2'], blattM: 0.085, krautM: 0.44, saum: [[0.55, 0.44, 0.34], 0.8], frei: [5.6, 7, 15] };
const PARK: Art = { korn: 9, blatt: 8, schnipsel: 1, kraut: 0.1, kornFarben: ['#a49a88', '#857c6d', '#c0b6a2'], blattFarben: ['#8f6a34', '#a8823f', '#6d5230', '#b0702c'], schnipselFarben: ['#e6dfd0', '#8a2230', '#d0a850'], blattM: 0.085, krautM: 0.11, saum: [[0.52, 0.45, 0.37], 0.66], frei: [2.6, 13, 1] };
const KONFETTI: Art = { korn: 0, blatt: 0, schnipsel: 22, kraut: 0, kornFarben: ['#888888'], blattFarben: ['#888888'], schnipselFarben: ['#e23b5a', '#f2b62c', '#2f9fd8', '#39b36a', '#f4efe4', '#8a4fd0'], blattM: 0.05, krautM: 0.1, saum: [[0.6, 0.55, 0.62], 0.5], frei: [2.4, 0, 26] };
const ARTEN: Partial<Record<EnvironmentPreset, Art>> = {
  arroyo: STADT, northside: { ...STADT, kraut: 0.5 }, westside: { ...STADT, blatt: 3, schnipsel: 3, kraut: 0.14, saum: [[1.5, 1.38, 1.2], 0.6], frei: [3.6, 7, 8] }, stahlwerk: HALLE, oper: { ...PARK, blattFarben: ['#7d1322', '#96182a', '#b23a4a', '#611019'], blattM: 0.05, frei: [1.3, 18, 0] }, kronenturm: { ...PARK, korn: 5, kraut: 0.03 }, galleria: { ...PARK, korn: 3, blatt: 4, kraut: 0, frei: [1.7, 9, 3] }, regenbogen: KONFETTI,
  canggu: TROPEN, kohPhangan: TROPEN, sriThanu: TROPEN, laternenbucht: { ...TROPEN, kraut: 0.6 }, ubud: { ...TROPEN, kraut: 0.8 }, uluwatu: { ...TROPEN, kornFarben: ['#c9bda2', '#b0a288', '#ded2b8', '#8f836c'] },
};
/** Stoffe, die als Wand zählen. Alles andere (Laub, Glas, Tuch, Schilder, Schienen) hat keinen Fuß. */
const WAND = /^look:(concSlope|teakDeck|concWall|concRaw|concFloor|stucco|brick|brickPaint|tileWall|corr|corrRust|shutter|limestone|lavaStone|coralConc|putz|marmor|marmorWand|granit|mossWall|planks|dielen|schiefer|ziegel|halle|teak|garage|gehplatten|paver|estrich)$/;

class Netz {
  private readonly pos: number[] = []; private readonly nrm: number[] = []; private readonly col: number[] = []; private readonly idx: number[] = [];
  private readonly c = new Color();
  punkte(p: readonly (readonly number[])[], n: readonly (readonly number[])[], farbe: string, hell: readonly number[], drei: readonly (readonly [number, number, number])[]): void {
    const o = this.pos.length / 3; this.c.set(farbe);
    p.forEach((q, i) => { this.pos.push(q[0]!, q[1]!, q[2]!); this.nrm.push(n[i]![0]!, n[i]![1]!, n[i]![2]!); const h = hell[i]!; this.col.push(this.c.r * h, this.c.g * h, this.c.b * h); });
    for (const t of drei) this.idx.push(o + t[0], o + t[1], o + t[2]);
  }
  fertig(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2)); g.setIndex(this.idx);
    return g;
  }
}
/** Nester: unter der Schwelle nichts, darüber schnell dicht. */
const nestDicht = (q: number): number => { const t = Math.min(1, Math.max(0, (q - 0.4) / 0.4)); return t * t * (3 - 2 * t); };
const waehl = <T>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length) % l.length]!;

/** Ein Häufchen von gut einem halben Meter: viel Feines, wenig Grobes, darüber Blätter und Schnipsel. Zur Mitte hin dichter. */
function haeufchen(a: Pick<Art, 'korn' | 'blatt' | 'schnipsel' | 'kornFarben' | 'blattFarben' | 'schnipselFarben' | 'blattM'>, seed: number, lang = 1, quer = 1): BufferGeometry {
  const r = rng(seed), g = new Netz();
  const platz = (weit: number): [number, number] => { const w = r() * 6.283, d = weit * r() ** 0.8; return [Math.cos(w) * d * lang, Math.sin(w) * d * quer]; };
  for (let i = 0; i < a.korn; i++) {
    const [x, z] = platz(0.34), s = 0.005 + 0.026 * r() ** 3, w = r() * 6.283, c = Math.cos(w), t = Math.sin(w), u = s * (0.8 + r() * 0.6), v = s * (0.6 + r() * 0.4), h = s * (0.7 + r() * 0.5);
    const P = [[u * c, h * 0.35, u * t], [-v * t, h * 0.3, v * c], [-u * c, h * 0.35, -u * t], [v * t, h * 0.3, -v * c]].map((q) => [x + q[0]!, q[1]!, z + q[2]!]);
    g.punkte([...P, [x + s * 0.2 * c, h, z + s * 0.2 * t], ...P.map((q) => [q[0]!, -0.002, q[2]!])], [...[[c, 0.6, t], [-t, 0.6, c], [-c, 0.6, -t], [t, 0.6, -c]], [0, 1, 0], [c, 0.1, t], [-t, 0.1, c], [-c, 0.1, -t], [t, 0.1, -c]], waehl(r, a.kornFarben), [1, 1, 1, 1, 1.12, 0.5, 0.5, 0.5, 0.5],
      [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0], [0, 1, 6], [0, 6, 5], [1, 2, 7], [1, 7, 6], [2, 3, 8], [2, 8, 7], [3, 0, 5], [3, 5, 8]]);
  }
  for (let i = 0; i < a.blatt; i++) {
    // Trockenes Blatt: Mittelrippe durchgebogen, die Hälften unterschiedlich weit hochgerollt
    const [x, z] = platz(0.42), l = a.blattM * (0.6 + r() * 0.8), b = l * (0.24 + r() * 0.16), w = r() * 6.283, c = Math.cos(w), s = Math.sin(w), y = 0.003 + r() * 0.006, k1 = l * r() * 0.3, k2 = l * r() * 0.22, e = l * r() * 0.16;
    const Q = (u: number, h: number, v: number): number[] => [x + u * c - v * s, y + h, z + u * s + v * c], n = (v: number): number[] => [-s * -v * 0.45, 0.9, c * -v * 0.45];
    // Umriss: Stiel, bauchige Mitte, auslaufende Spitze; die Rippe liegt tiefer und dunkler als die Hälften
    const P = [Q(-l * 0.66, e * 0.5, b * 0.1), Q(-l * 0.42, e * 0.4, 0), Q(0, 0, 0), Q(l * 0.52, e * 0.5, b * 0.16)], N = [n(0), n(0), n(0), n(0)], H = [0.5, 0.6, 0.62, 0.8], D: [number, number, number][] = [];
    for (const [q, k] of [[1, k1], [-1, k2]] as const) {
      const o = P.length; P.push(Q(-l * 0.28, k * 0.45, q * b * 0.74), Q(-l * 0.02, k * 0.6, q * b), Q(l * 0.28, k * 0.4, q * b * 0.66)); N.push(n(q), n(q), n(q)); H.push(0.98, 1.12, 0.94);
      for (const [f, g2, h] of [[1, o, 2], [2, o, o + 1], [2, o + 1, o + 2], [2, o + 2, 3]] as const) D.push(q > 0 ? [f, g2, h] : [f, h, g2]);
    }
    P.push(Q(-l * 0.42, e * 0.4, b * 0.09)); N.push(n(0)); H.push(0.5); D.push([0, P.length - 1, 1]);
    g.punkte(P, N, waehl(r, a.blattFarben), H, D);
  }
  for (let i = 0; i < a.schnipsel; i++) {
    const [x, z] = platz(0.45), l = 0.018 + r() * r() * 0.06, b = l * (0.4 + r() * 0.5), w = r() * 6.283, c = Math.cos(w), s = Math.sin(w), h = l * r() * 0.5;
    const Q = (u: number, y: number, v: number): number[] => [x + u * c - v * s, 0.003 + y, z + u * s + v * c];
    g.punkte([Q(-l, h, -b), Q(l, 0, -b), Q(l, h * 0.7, b), Q(-l, 0.001, b)], [[0, 1, 0], [0, 1, 0], [0.2, 0.9, 0], [0, 1, 0.2]], waehl(r, a.schnipselFarben), [1, 0.92, 1.05, 0.9], [[0, 2, 1], [0, 3, 2]]);
  }
  return g.fertig();
}

/** Unkraut aus der Fuge: ein paar lange Halme und eine flache Rosette, alles wächst von der Wand weg (+z). */
function kraut(hoch: number, seed: number): BufferGeometry {
  const r = rng(seed), g = new Netz(), stark = Math.max(1, hoch / 0.24);
  for (let b = 0; b < 3; b++) {
    const ox = (b - 1) * 0.11 + (r() - 0.5) * 0.08, voll = 0.5 + r() * 0.7;
    for (let i = 0; i < 9; i++) {
      const rosette = i < 4, w = 0.35 + r() * 2.44, l = hoch * voll * (rosette ? 0.42 : 0.6 + r() * 0.6), br = (rosette ? 0.007 : 0.0026 + r() * 0.0016) * stark * stark, neig = rosette ? 0.85 : 0.18 + r() * 0.42, c = Math.cos(w), s = Math.sin(w);
      const P = (t: number, q: number): number[] => { const d = l * neig * t * (0.6 + 0.5 * t); return [ox + c * d - s * q, l * (rosette ? 0.42 : 0.96) * t * (1 - (rosette ? 0.62 : 0.24) * t), 0.012 + s * d + c * q]; };
      const n = [c * 0.35, 0.9, s * 0.35], farbe = waehl(r, ['#5d7030', '#6f7f38', '#4d6129', '#8a8a45']);
      g.punkte([P(0, -br * 0.5), P(0, br * 0.5), P(0.5, -br), P(0.5, br), P(1, 0)], [n, n, n, n, n], farbe, [0.38, 0.38, 0.9, 0.9, 1.3], [[0, 1, 3], [0, 3, 2], [2, 3, 4]]);
    }
  }
  return g.fertig();
}

/** Fugengras: kurze Büschel in einer Reihe entlang x, dazwischen flache Rosetten. Höchstens so hoch wie eine Rolle, nichts davon liest sich als Hindernis. */
function fugengras(seed: number): BufferGeometry {
  const r = rng(seed), g = new Netz();
  for (let b = 0; b < 5; b++) {
    const ox = -0.3 + b * 0.15 + (r() - 0.5) * 0.12, voll = 0.45 + r() * 0.75, flach = r() < 0.35;
    for (let i = 0; i < (flach ? 6 : 10); i++) {
      const w = r() * 6.283, l = (flach ? 0.045 : 0.075) * voll * (0.6 + r() * 0.7), br = flach ? 0.0075 : 0.0025, neig = flach ? 0.95 : 0.25 + r() * 0.5, c = Math.cos(w), s = Math.sin(w);
      const P = (t: number, q: number): number[] => { const d = l * neig * t * (0.6 + 0.5 * t); return [ox + c * d - s * q + (i - 4) * 0.007, 0.001 + l * (flach ? 0.3 : 0.95) * t * (1 - (flach ? 0.6 : 0.2) * t), s * d + c * q]; };
      const n = [c * 0.3, 0.92, s * 0.3], farbe = waehl(r, ['#5f6e33', '#75803c', '#8f8a4a', '#a3935a', '#4f622c']);
      g.punkte([P(0, -br * 0.6), P(0, br * 0.6), P(0.5, -br), P(0.5, br), P(1, 0)], [n, n, n, n, n], farbe, [0.4, 0.4, 0.9, 0.9, 1.25], [[0, 1, 3], [0, 3, 2], [2, 3, 4]]);
    }
  }
  return g.fertig();
}
/** Fugenraster der Beläge im eigenen Bildmaß (surfaces.ts, joints). */
const FUGEN: Readonly<Record<string, readonly [number, number]>> = { concFloor: [4, 3], sidewalk: [1.8, 1.2] };

/**
 * Schmutzsaum: weiche Zungen aus Staub und Erde vor der Wand. Ein Netz je Karte, das Muster hängt am Ort und läuft deshalb durch.
 * Er färbt nur den Boden darunter ein (Malnehmen statt Decken): Licht und Schatten sind schon gerechnet, das kostet fast nichts.
 */
function saum(felder: readonly (readonly number[])[], art: Art, group: Group, own: { geometries: BufferGeometry[] }): InstancedMesh {
  const g = new BufferGeometry(), [ton, deckt] = art.saum;
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.75, 0, 0, 0.75, 0, 0, 0.75, 0, 0.8, -0.75, 0, 0.8]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
  g.setIndex([0, 2, 1, 0, 3, 2]); own.geometries.push(g);
  const m = new ShaderMaterial({
    name: 'streu:saum', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: { lookNoise: LOOK.lookNoise, ton: { value: new Vector3(...ton) } },
    vertexShader: /* glsl */ `
      varying vec2 vU; varying vec3 vP; varying float vF;
      void main() {
        float weg = distance( instanceMatrix[ 3 ].xyz, cameraPosition );
        vec4 w = modelMatrix * instanceMatrix * vec4( position * ( 1.0 - step( 60.0, weg ) ), 1.0 );
        vU = uv; vP = w.xyz; vF = 1.0 - smoothstep( 38.0, 58.0, weg );
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D lookNoise; uniform vec3 ton; varying vec2 vU; varying vec3 vP; varying float vF;
      void main() {
        float n1 = texture2D( lookNoise, vP.xz / 1.7 ).g, n2 = texture2D( lookNoise, vP.xz / 0.43 + 0.3 ).r, n3 = texture2D( lookNoise, vP.xz / 0.11 ).b;
        float voll = 1.0 - vU.y - 0.55 * vU.x * vU.x;
        float d = smoothstep( 0.2, 0.78, voll + ( n1 - 0.5 ) * 1.3 + ( n2 - 0.5 ) * 0.7 );
        d *= ${deckt.toFixed(2)} * smoothstep( 1.0, 0.72, abs( vU.x ) ) * ( 0.55 + 0.75 * n3 ) * vF;
        if ( d < 0.01 ) discard;
        gl_FragColor = vec4( mix( vec3( 1.0 ), ton * ( 0.75 + 0.5 * n3 ), min( d, 1.0 ) ), 1.0 );
      }`,
  });
  const n = new InstancedMesh(g, m, felder.reduce((q, f) => q + f.length / 6, 0)), M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), E = new Vector3(1, 1, 1);
  let i = 0;
  for (const f of felder) for (let j = 0; j < f.length; j += 6) n.setMatrixAt(i++, M.compose(P.set(f[j]!, f[j + 1]! + 0.004, f[j + 2]!), Q.setFromAxisAngle(HOCH, Math.atan2(f[j + 3]!, f[j + 4]!)), E.set(1.2, 1, 0.95 + 1.35 * f[j + 5]! ** 2)));
  n.name = 'streu:saum'; n.frustumCulled = false; n.receiveShadow = false; n.castShadow = false; n.visible = false; n.renderOrder = 1.2; n.userData.noVolume = true;
  g.addEventListener('dispose', () => { n.dispose(); m.dispose(); });
  group.add(n);
  return n;
}

export interface Streu { readonly netze: readonly InstancedMesh[]; readonly gut: readonly Sammelgut[]; readonly saum: InstancedMesh | null }

export function streu(group: Group, waende: readonly Mesh[], boden: Boden, karte: EnvironmentPreset, size: { readonly x: number; readonly z: number }, own: { geometries: BufferGeometry[] }): Streu | null {
  const art = ARTEN[karte];
  if (!art) return null;
  const r = rng(9157), A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), da = new Set<string>(), felder = new Map<string, number[]>(), RAND = 30;
  let zahl = 0;
  for (const m of waende) {
    if (!WAND.test((m.material as Material).name)) continue;
    const p = m.geometry.getAttribute('position'), ix = m.geometry.index;
    for (let i = 0, n = ix?.count ?? p.count; i + 2 < n && zahl < HOECHSTENS; i += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)) as [number, number, number];
      A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, c);
      if (Math.max(A.y, B.y, C.y) - Math.min(A.y, B.y, C.y) < 0.16 || Math.min(A.x, B.x, C.x) > size.x + RAND || Math.max(A.x, B.x, C.x) < -RAND || Math.min(A.z, B.z, C.z) > size.z + RAND || Math.max(A.z, B.z, C.z) < -RAND) continue;
      N.subVectors(B, A).cross(C.clone().sub(A));
      const l = N.length();
      if (l < 0.02 || Math.abs(N.y) / l > 0.14) continue;
      N.y = 0; N.normalize();
      // Waagrechte Achse der Wand; an jeder Stelle reicht das Dreieck von unten bis oben
      const ux = -N.z, uz = N.x, S = [A, B, C].map((q) => [q.x * ux + q.z * uz, q.y] as const), s0 = Math.min(S[0]![0], S[1]![0], S[2]![0]), s1 = Math.max(S[0]![0], S[1]![0], S[2]![0]), fern = A.x * N.x + A.z * N.z;
      if (s1 - s0 < 0.5) continue;
      for (let s = s0 + r() * 0.6; s < s1; s += 0.42 + r() * 0.5) {
        let y0 = Infinity, y1 = -Infinity;
        for (let e = 0; e < 3; e++) {
          const [sa, ya] = S[e]!, [sb, yb] = S[(e + 1) % 3]!;
          if ((s - sa) * (s - sb) > 0 || Math.abs(sb - sa) < 1e-5) continue;
          const y = ya + ((yb - ya) * (s - sa)) / (sb - sa); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        if (y1 - y0 < 0.04) continue;
        const x = ux * s + N.x * fern, z = uz * s + N.z * fern;
        for (const y of boden.lagen(x + N.x * 0.1, z + N.z * 0.1)) {
          if (y < y0 - 0.06 || y > y1 - 0.04) continue;
          const h = boden.hoehe(x + N.x * 0.4, y, z + N.z * 0.4);
          if (h === null || Math.abs(h - y) > 0.015) continue;
          const k = `${Math.round(x / 0.45)},${Math.round(z / 0.45)},${Math.round(y)}`;
          if (da.has(k)) continue;
          da.add(k);
          // Wind und Besen: mal liegt viel, mal über Meter nichts
          const dicht = 0.5 + 0.5 * Math.sin(x * 0.37 + 1.3 * Math.sin(z * 0.21)) * Math.sin(z * 0.29 + 1.7 * Math.sin(x * 0.17) + 0.8);
          if (r() > 0.4 + dicht * 0.8) continue;
          const f = `${Math.floor(x / FELD)},${Math.floor(z / FELD)},${Math.floor(y / 6)}`, liste = felder.get(f) ?? []; felder.set(f, liste);
          liste.push(x, y, z, N.x, N.z, dicht); zahl++;
        }
      }
    }
  }
  const stoff = kleinteil(`streu`, ['', /* glsl */ `
    {
      vec3 o = instanceMatrix[ 3 ].xyz;
      transformed *= 1.0 - smoothstep( ${(WEITE * 0.6).toFixed(1)}, ${WEITE.toFixed(1)}, distance( o.xz, cameraPosition.xz ) );
      // Direkt vor der Linse verschwindet alles, sonst sieht man jede Ecke
      transformed *= smoothstep( 0.9, 2.2, distance( o, cameraPosition ) );
    }`], '', 'lkRough = 0.9;', '// Halme und Blätter stehen im selben Licht, egal von welcher Seite man sie sieht\nnormal = normalize( normal ) * faceDirection;', '');
  stoff.side = 2;
  const haufen = [11, 23, 37].map((q) => haeufchen(art, q)), gruen = art.kraut > 0 ? [5, 17].map((q) => kraut(art.krautM, q)) : [];
  own.geometries.push(...haufen, ...gruen);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), G = new Vector3(), netze: InstancedMesh[] = [];
  const auf = (g: BufferGeometry, stellen: readonly { readonly m: Matrix4; readonly h: number }[]): void => {
    if (!stellen.length) return;
    const n = new InstancedMesh(g, stoff, stellen.length);
    stellen.forEach((q, i) => n.setMatrixAt(i, q.m));
    n.instanceColor = new InstancedBufferAttribute(new Float32Array(stellen.flatMap((q) => [q.h, q.h, q.h])), 3);
    n.name = 'streu'; n.receiveShadow = true; n.castShadow = false; n.visible = false; n.userData.noVolume = true;
    n.computeBoundingSphere();
    n.onBeforeRender = () => { if (stoff.envMap !== UMGEBUNG.env) { stoff.envMap = UMGEBUNG.env; stoff.needsUpdate = true; } stoff.envMapIntensity = UMGEBUNG.kraft; };
    g.addEventListener('dispose', () => n.dispose());
    group.add(n); netze.push(n);
  };
  // Eigene Würfel fürs Unkraut: Wer daran dreht, verschiebt sonst alles Verwehte auf der Karte
  const rk = rng(4481);
  let nr = 0;
  for (const f of felder.values()) {
    const h: { m: Matrix4; h: number }[] = [], k: { m: Matrix4; h: number }[] = [];
    for (let i = 0; i < f.length; i += 6) {
      const [x, y, z, nx, nz, dicht] = f.slice(i, i + 6) as [number, number, number, number, number, number], weg = 0.1 + r() ** 2 * 0.28, g = 0.7 + dicht * 0.45 + r() * 0.3;
      h.push({ m: M.compose(P.set(x + nx * weg, y + 0.003, z + nz * weg), Q.setFromAxisAngle(HOCH, r() * 6.283), G.set(g, 0.85 + r() * 0.4, g)).clone(), h: 0.8 + r() * 0.4 });
      if (rk() < art.kraut * (0.35 + dicht)) { const s = 0.55 + rk() * 0.75; k.push({ m: M.compose(P.set(x + nx * 0.004, y, z + nz * 0.004), Q.setFromAxisAngle(HOCH, Math.atan2(nx, nz) + (rk() - 0.5) * 0.3), G.set(s, s * (0.8 + rk() * 0.5), s)).clone(), h: 0.75 + rk() * 0.5 }); }
    }
    auf(haufen[nr % haufen.length]!, h);
    if (gruen.length) auf(gruen[nr % gruen.length]!, k);
    nr++;
  }
  const rand = zahl > 0 ? saum([...felder.values()], art, group, own) : null;
  // Verwehtes: der Wind legt Blätter und Papier in Bahnen quer über die Fläche, dazwischen bleibt sie frei
  const bahnen = [61, 73, 89].map((q, i) => haeufchen({ ...art, korn: Math.round(art.korn * 0.3), blatt: Math.round(art.frei[1] * (0.7 + 0.35 * i)), schnipsel: Math.round(art.frei[2] * (0.7 + 0.35 * i)) }, q, 4.2 - i * 0.7, 1.5 + i * 0.45));
  own.geometries.push(...bahnen);
  const wind = r() * 3.14, lose = new Map<string, { m: Matrix4; h: number }[]>();
  for (let i = 0, n = Math.round((size.x * size.z * art.frei[0]) / 100); i < n; i++) {
    const x = r() * size.x, z = r() * size.z, dicht = 0.5 + 0.5 * Math.sin(x * 0.23 + 1.9 * Math.sin(z * 0.13)) * Math.sin(z * 0.19 + 1.4 * Math.sin(x * 0.11));
    if (r() > 0.25 + dicht) continue;
    for (const y of boden.lagen(x, z)) {
      const w = wind + (r() - 0.5) * 0.9, c = Math.cos(w), s = Math.sin(w);
      // Nur wo die ganze Bahn auf einer Ebene liegt
      if ([[1.7, 0], [-1.7, 0], [0.8, 0.6], [-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6]].some(([u, v]) => { const h = boden.hoehe(x + u! * c + v! * s, y, z - u! * s + v! * c); return h === null || Math.abs(h - y) > 0.012; })) continue;
      const k = `${Math.floor(x / FELD)},${Math.floor(z / FELD)},${Math.floor(y / 6)}`, l = lose.get(k) ?? []; lose.set(k, l);
      l.push({ m: M.compose(P.set(x, y + 0.004, z), Q.setFromAxisAngle(HOCH, w), G.set(0.75 + r() * 0.5, 0.8, 0.75 + r() * 0.5)).clone(), h: 0.8 + r() * 0.4 });
    }
  }
  for (const l of lose.values()) auf(bahnen[nr++ % bahnen.length]!, l);
  // Gras in den Fugen der Betonplatten: folgt dem Raster, das der Stoff zeichnet, in Nestern statt überall
  if (art.kraut >= 0.4) {
    const rf = rng(7703), gras = [3, 8].map(fugengras), nester = new Map<string, { m: Matrix4; h: number }[]>();
    own.geometries.push(...gras);
    for (const m of waende) {
      const raster = FUGEN[/^look:(\w+)/.exec((m.material as Material).name)?.[1] ?? ''], p = m.geometry.getAttribute('position'), t = m.geometry.getAttribute('uv'), ix = m.geometry.index;
      if (!raster || !t) continue;
      for (let i = 0, n = ix?.count ?? p.count; i + 2 < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)) as [number, number, number];
        A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, c);
        if (Math.max(A.y, B.y, C.y) - Math.min(A.y, B.y, C.y) > 0.004) continue;
        const ua = t.getX(a), va = t.getY(a), d1 = t.getX(b) - ua, e1 = t.getY(b) - va, d2 = t.getX(c) - ua, e2 = t.getY(c) - va, det = d1 * e2 - d2 * e1;
        if (Math.abs(det) < 0.05) continue;
        for (const achse of [0, 1] as const) {
          // achse 0: Fuge bei festem u, läuft in v
          const [fest, lauf] = achse === 0 ? [[ua, ua + d1, ua + d2], [va, va + e1, va + e2]] : [[va, va + e1, va + e2], [ua, ua + d1, ua + d2]], g = raster[achse];
          for (let j = Math.ceil(Math.min(...fest) / g); j * g <= Math.max(...fest); j++) for (let l = Math.min(...lauf) + rf() * 0.7; l < Math.max(...lauf); l += 0.55 + rf() * 0.5) {
            const du = (achse === 0 ? j * g : l) - ua, dv = (achse === 0 ? l : j * g) - va, q1 = (du * e2 - dv * d2) / det, q2 = (dv * d1 - du * e1) / det;
            if (q1 < 0 || q2 < 0 || q1 + q2 > 1) continue;
            const x = A.x + q1 * (B.x - A.x) + q2 * (C.x - A.x), z = A.z + q1 * (B.z - A.z) + q2 * (C.z - A.z), y = A.y;
            const nest = 0.5 + 0.5 * Math.sin(x * 0.31 + 2.1 * Math.sin(z * 0.17)) * Math.sin(z * 0.27 + 1.3 * Math.sin(x * 0.23) + 2);
            if (rf() > art.kraut * nestDicht(nest) || x < -RAND || z < -RAND || x > size.x + RAND || z > size.z + RAND) continue;
            const h = boden.hoehe(x, y, z); if (h === null || Math.abs(h - y) > 0.012) continue;
            // Richtung der Fuge in der Welt
            const [s1, s2] = achse === 0 ? [-d2 / det, d1 / det] : [e2 / det, -e1 / det], rx = s1 * (B.x - A.x) + s2 * (C.x - A.x), rz = s1 * (B.z - A.z) + s2 * (C.z - A.z), f = `${Math.floor(x / FELD)},${Math.floor(z / FELD)},${Math.floor(y / 6)}`, liste = nester.get(f) ?? [], s = 0.6 + rf() * 0.7;
            nester.set(f, liste);
            liste.push({ m: M.compose(P.set(x, y, z), Q.setFromAxisAngle(HOCH, Math.atan2(-rz, rx) + (rf() < 0.5 ? Math.PI : 0)), G.set(0.8 + rf() * 0.5, s, s)).clone(), h: 0.75 + rf() * 0.5 });
          }
        }
      }
    }
    for (const l of nester.values()) auf(gras[nr++ % gras.length]!, l);
  }
  return { netze: rand ? [...netze, rand] : netze, saum: rand, gut: netze.map((netz) => ({ schluessel: netz.geometry.uuid, netz, weite: [WEITE, 22] })) };
}
