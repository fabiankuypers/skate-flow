/**
 * src/look/kontakt.ts: Kontaktschatten unter allem, was steht. Der Baukasten meldet Grundflächen (Kästen, Rohrfüße, gescannte Dinge), hier
 * wird geprüft, ob darunter wirklich Boden liegt, und je Fuß ein weiches dunkles Rechteck aufgelegt. Ein Netz, ein Zeichenaufruf je Karte.
 */
import { BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';

/** Mitte x y z, halbe Breite, halbe Tiefe, Drehung (rad), Kraft 0 bis 1, Saum in m. */
export type Fuss = readonly [x: number, y: number, z: number, a: number, b: number, dreh: number, kraft: number, saum: number];

const FELD = 4, SPANNE = 0.07, HOECHSTENS = 16000;

/** Liegt die Stelle im Dreieck ab Platz i? */
function trifft(l: readonly number[], i: number, x: number, z: number): boolean {
  const ax = l[i]!, az = l[i + 1]!, bx = l[i + 2]!, bz = l[i + 3]!, cx = l[i + 4]!, cz = l[i + 5]!;
  const e = (bx - ax) * (z - az) - (bz - az) * (x - ax), f = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), g = (ax - cx) * (z - cz) - (az - cz) * (x - cx);
  return (e >= -1e-6 && f >= -1e-6 && g >= -1e-6) || (e <= 1e-6 && f <= 1e-6 && g <= 1e-6);
}

/** Nahezu ebene Flächen in Feldern von 4 m. */
export class Boden {
  private readonly felder = new Map<number, number[]>();
  private static schluessel(i: number, j: number): number { return (i + 2048) * 4096 + j + 2048; }

  dazu(p: ArrayLike<number>, ix: ArrayLike<number> | null): void {
    const n = ix ? ix.length : p.length / 3;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = (ix ? ix[i]! : i) * 3, b = (ix ? ix[i + 1]! : i + 1) * 3, c = (ix ? ix[i + 2]! : i + 2) * 3;
      const ya = p[a + 1]!, yb = p[b + 1]!, yc = p[c + 1]!;
      if (Math.max(ya, yb, yc) - Math.min(ya, yb, yc) > 0.02) continue;
      const xa = p[a]!, za = p[a + 2]!, xb = p[b]!, zb = p[b + 2]!, xc = p[c]!, zc = p[c + 2]!, f = (zb - za) * (xc - xa) - (xb - xa) * (zc - za);
      // Nach oben und groß genug, um Boden zu sein
      if (f < 0.12) continue;
      for (let u = Math.floor(Math.min(xa, xb, xc) / FELD); u <= Math.floor(Math.max(xa, xb, xc) / FELD); u++) for (let v = Math.floor(Math.min(za, zb, zc) / FELD); v <= Math.floor(Math.max(za, zb, zc) / FELD); v++) {
        const k = Boden.schluessel(u, v), l = this.felder.get(k);
        if (l) l.push(xa, za, xb, zb, xc, zc, ya); else this.felder.set(k, [xa, za, xb, zb, xc, zc, ya]);
      }
    }
  }

  /** Alle Ebenen an der Stelle von unten nach oben, dicht übereinander liegende (Belag, Matten) zusammengefasst. */
  lagen(x: number, z: number): number[] {
    const l = this.felder.get(Boden.schluessel(Math.floor(x / FELD), Math.floor(z / FELD))) ?? [], aus: number[] = [], hier = new Set<number>(), nah = new Set<number>();
    for (let i = 0; i < l.length; i += 7) if (!hier.has(l[i + 6]!) && trifft(l, i, x, z)) hier.add(l[i + 6]!);
    if (hier.size === 0) return aus;
    for (let i = 6; i < l.length; i += 7) for (const h of hier) if (Math.abs(h - l[i]!) <= SPANNE) { nah.add(l[i]!); break; }
    for (const y of [...nah].sort((a, b) => a - b)) { if (aus.length && y - aus[aus.length - 1]! < 1) aus[aus.length - 1] = y; else aus.push(y); }
    return aus;
  }

  /** Höchster Boden nahe y an der Stelle, sonst null. */
  hoehe(x: number, y: number, z: number): number | null {
    const l = this.felder.get(Boden.schluessel(Math.floor(x / FELD), Math.floor(z / FELD)));
    if (!l) return null;
    let h = -Infinity;
    for (let i = 0; i < l.length; i += 7) {
      const q = l[i + 6]!;
      if (q <= h || Math.abs(q - y) > SPANNE) continue;
      if (trifft(l, i, x, z)) h = q;
    }
    return h === -Infinity ? null : h;
  }
}

/** Gleiche Füße (Sockel, Leiste und Kern eines Pfostens) nur einmal, kleine in einem größeren gar nicht. */
export function fuesse(alle: readonly Fuss[], boden: Boden): Fuss[] {
  const aus: Fuss[] = [], da = new Map<string, Fuss[]>();
  for (const f of [...alle].sort((p, q) => q[3] * q[4] - p[3] * p[4])) {
    if (aus.length >= HOECHSTENS) break;
    const k = (i: number, j: number): string => `${Math.floor(f[0] / 2) + i},${Math.floor(f[2] / 2) + j}`;
    let doppelt = false;
    for (let i = -1; i < 2 && !doppelt; i++) for (let j = -1; j < 2 && !doppelt; j++) doppelt = (da.get(k(i, j)) ?? []).some((g) => {
      if (Math.abs(g[1] - f[1]) > 0.1) return false;
      const dx = f[0] - g[0], dz = f[2] - g[2], c = Math.cos(g[5]), s = Math.sin(g[5]);
      return Math.abs(dx * c - dz * s) < g[3] + 0.06 && Math.abs(dx * s + dz * c) < g[4] + 0.06;
    });
    if (doppelt) continue;
    const y = boden.hoehe(f[0], f[1], f[2]);
    if (y === null) continue;
    const g: Fuss = [f[0], y + 0.006, f[2], f[3], f[4], f[5], f[6], f[7]], l = da.get(k(0, 0));
    if (l) l.push(g); else da.set(k(0, 0), [g]);
    aus.push(g);
  }
  return aus;
}

/**
 * Weicher Schatten unter niedrigen Schienen: Er zeigt schon von weitem, wo eine Linie läuft und wie hoch sie liegt. Je Stück ein Streifen,
 * negative Kraft heißt: nur seitlich auslaufen, damit sich die Enden benachbarter Stücke nicht doppelt abdunkeln.
 */
export function schienenSchatten(linien: readonly (readonly (readonly [number, number, number])[])[], boden: Boden): Fuss[] {
  const STUECK = 1.6, HOCH = 1.7, aus: Fuss[] = [];
  for (const l of linien) for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i]!, b = l[i + 1]!, dx = b[0] - a[0], dz = b[2] - a[2], lang = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(lang / STUECK));
    if (lang < 0.05) continue;
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, x = a[0] + dx * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + dz * t;
      // Genau unter der Linie kann die Schiene selbst als Boden zählen, dann gilt die Stelle knapp daneben
      const unten = (s: number): number | undefined => boden.lagen(x + (dz / lang) * s, z - (dx / lang) * s).filter((q) => q < y - 0.06 && y - q < HOCH).pop();
      const h = unten(0) ?? unten(0.2) ?? unten(-0.2);
      if (h === undefined) continue;
      const fern = (y - h) / HOCH;
      aus.push([x, h + 0.007, z, 0.03, lang / n / 2 + 0.004, Math.atan2(dx, dz), -0.62 * (1 - 0.75 * fern), 0.13 + 0.3 * fern]);
    }
  }
  return aus;
}

/** Nachts fehlt der Sonnenschatten: dort trägt der Kontaktschatten allein, also etwas kräftiger und breiter. */
export function kontaktNetz(liste: readonly Fuss[], own: { geometries: BufferGeometry[] }, nacht = false): Mesh | null {
  if (liste.length === 0) return null;
  const g = new InstancedBufferGeometry(), pl = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), n = liste.length, ort = new Float32Array(n * 4), form = new Float32Array(n * 4);
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pl.getAttribute(k));
  g.setIndex(pl.index);
  liste.forEach((f, i) => { ort.set([f[0], f[1], f[2], f[5]], i * 4); form.set([f[3], f[4], nacht ? Math.max(-0.88, Math.min(0.88, f[6] * 1.3)) : f[6], f[7] * (nacht ? 1.2 : 1)], i * 4); });
  g.setAttribute('iOrt', new InstancedBufferAttribute(ort, 4)); g.setAttribute('iForm', new InstancedBufferAttribute(form, 4));
  g.instanceCount = n;
  own.geometries.push(g);
  const m = new MeshBasicMaterial({ name: 'look:kontakt', color: '#000000', transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iOrt;\nattribute vec4 iForm;\nvarying vec2 vQ;\nvarying vec4 vF;\nvarying float vW;').replace('#include <begin_vertex>', /* glsl */ `
vF = iForm; vQ = position.xz * ( iForm.xy + iForm.w );
float kC = cos( iOrt.w ), kS = sin( iOrt.w );
vec3 transformed = iOrt.xyz + vec3( vQ.x * kC + vQ.y * kS, 0.0, vQ.y * kC - vQ.x * kS );
vW = 1.0 - smoothstep( 34.0, 62.0, distance( iOrt.xyz, cameraPosition ) );
if ( vW <= 0.0 ) transformed = vec3( 0.0, - 9999.0, 0.0 );`);
    // Unter dem Ding am dunkelsten, nach außen weich aus; die Ecken laufen rund
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;\nvarying vec4 vF;\nvarying float vW;').replace('#include <color_fragment>', /* glsl */ `
vec2 kQ = max( abs( vQ ) - vF.xy, 0.0 );
if ( vF.z < 0.0 ) kQ.y = kQ.y > 0.0 ? vF.w : 0.0;
float kD = length( kQ ) / vF.w;
diffuseColor.a = abs( vF.z ) * vW * pow( max( 0.0, 1.0 - kD ), 2.0 );`);
  };
  m.customProgramCacheKey = () => 'look-kontakt';
  const mesh = new Mesh(g, m);
  mesh.name = 'look:kontakt'; mesh.frustumCulled = false; mesh.renderOrder = 1.5; mesh.userData.noVolume = true;
  return mesh;
}
