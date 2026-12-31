/**
 * src/look/weit/wahrzeichen/werkzeug.ts: Handwerk für die Wahrzeichen der Storykarten. Anders als die Großereignisse (spektakel/) stehen
 * Wahrzeichen immer da, auch im normalen Modus. Form baut weiche Riesenkörper, riesenhaut() ist ihr Anstrich mit Eigenlicht für die
 * Nacht, laune() übersetzt die Taten des Fahrers in Freude, lichtshow() legt bewegtes Licht auf alle Fahrflächen.
 * Nur Bild, keine Kollision. Kein Blitzen: Helligkeit ändert sich weich und höchstens zweimal je Sekunde.
 */
import { BufferGeometry, Color, Euler, Group, Matrix4, Quaternion, ShaderMaterial, Vector3, type IUniform, type Mesh, type MeshStandardMaterial } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { haut, lichthaut, LICHTHAUT_VS, Netz, schein, stelle, TAU, type Ecke, type Uni } from '../spektakel/kohPhangan';

export { misch, mod, schein, stelle, TAU, viele, weich, Netz } from '../spektakel/kohPhangan';

export type Wert<T> = T | ((u: number, v: number) => T);
/** Punkt einer Mittellinie: Ort und Halbmesser, quer zur Bezugsrichtung ein zweiter. */
export type Glied = readonly [x: number, y: number, z: number, r: number, quer?: number];

const farben = new Map<string, Color>();
const farbe = (s: string): Color => { let c = farben.get(s); if (!c) farben.set(s, (c = new Color(s))); return c; };
const hoch = (x: number, e: number): number => Math.sign(x) * Math.abs(x) ** e;

/** Weiche Körper in einem Netz. l = Eigenlicht: 0 nur beleuchtet, 1 kräftig leuchtend. */
export class Form {
  readonly netz = new Netz();
  /** Anteil des Eigenlichts, der im Takt und mit der Freude pulst. */
  puls = 0;

  /** Lage der nächsten Körper; ohne Angabe wieder der Nullpunkt. */
  lage(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1): this {
    this.netz.ort = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), new Vector3(s, s, s));
    return this;
  }

  private male(o: Ecke, u: number, v: number, f: Wert<string>, l: Wert<number>): void {
    o.c.copy(farbe(typeof f === 'string' ? f : f(u, v)));
    o.a = typeof l === 'number' ? l : l(u, v);
    o.b = this.puls;
  }

  /** Bunte Quader mit einem Drittel der Dreiecke: für Dinge, die zu Dutzenden im Bild stehen. */
  sparsam = false;
  /** Kugel oder Ei. e < 1 macht daraus einen Quader mit runden Kanten. */
  kugel(x: number, y: number, z: number, rx: number, ry: number, rz: number, f: Wert<string>, l: Wert<number> = 0, n0?: number, m0?: number, e = 1): this {
    // Ohne Angabe so fein, wie die Größe es braucht; bemalte Körper bleiben fein, weil die Farbe an den Ecken hängt
    const g = typeof f === 'string' && typeof l === 'number' ? Math.max(rx, ry, rz) : 9, n = n0 ?? (g < 0.09 ? 6 : g < 0.25 ? 9 : g < 0.7 ? 12 : 16), m = m0 ?? (g < 0.09 ? 9 : g < 0.25 ? 14 : g < 0.7 ? 18 : 24);
    this.netz.gitter(n, m, (u, v, o) => {
      const a = u * Math.PI, b = v * TAU, s = hoch(Math.sin(a), e);
      o.x = x + rx * s * hoch(Math.sin(b), e); o.y = y + ry * hoch(Math.cos(a), e); o.z = z + rz * s * hoch(Math.cos(b), e);
      this.male(o, u, v, f, l);
    }, true);
    return this;
  }

  quader(x: number, y: number, z: number, hx: number, hy: number, hz: number, f: Wert<string>, l: Wert<number> = 0, e = 0.22): this {
    if (typeof f !== 'string' || typeof l !== 'number' || e > 0.5) return this.kugel(x, y, z, hx, hy, hz, f, l, this.sparsam ? 8 : 14, this.sparsam ? 16 : 28, e);
    const rund = (1 - 0.5 ** (e / 2)) / 0.293, kante = 1.5 * rund * Math.min(hx, hy, hz), r = (h: number): number => Math.min(rund * h, kante);
    this.netz.kasten([x, y, z], [hx, hy, hz], [r(hx), r(hy), r(hz)], farbe(f), l, this.puls);
    return this;
  }

  /** Schlauch durch die Glieder, Enden rund geschlossen. u läuft längs, v rundherum. bezug = Richtung des Halbmessers r. */
  rohr(P: readonly Glied[], f: Wert<string>, l: Wert<number> = 0, o: { n?: number; m?: number; bezug?: readonly [number, number, number]; offen?: boolean } = {}): this {
    const n = o.n ?? Math.max(8, (P.length - 1) * 6), m = o.m ?? 16, K = P.length - 1, q = (i: number, k: number): number => { const p = P[Math.max(0, Math.min(K, i))]!; return k === 4 ? p[4] ?? p[3] : p[k]!; };
    const bei = (x: number, k: number): number => {
      const i = Math.min(K - 1, Math.floor(x)), t = x - i, a = q(i - 1, k), b = q(i, k), c = q(i + 1, k), d = q(i + 2, k);
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
    const ort: Vector3[] = [], s: Vector3[] = [], w: Vector3[] = [], r: [number, number][] = [], ende = 3, R = new Vector3(...(o.bezug ?? [0.0001, 0.0002, 1]));
    for (let i = 0; i <= n + 2 * ende; i++) {
      const j = Math.max(0, Math.min(n, i - ende)), x = (j / n) * K, p = new Vector3(bei(x, 0), bei(x, 1), bei(x, 2)), e = 0.002;
      const t = new Vector3(bei(Math.min(K, x + e), 0) - bei(Math.max(0, x - e), 0), bei(Math.min(K, x + e), 1) - bei(Math.max(0, x - e), 1), bei(Math.min(K, x + e), 2) - bei(Math.max(0, x - e), 2)).normalize();
      if (!o.bezug && i > 0) R.copy(s[i - 1]!);
      const a = R.clone().addScaledVector(t, -R.dot(t)).normalize(), b = new Vector3().crossVectors(t, a);
      let [ra, rb] = [Math.max(0.001, bei(x, 3)), Math.max(0.001, bei(x, 4))];
      // Kappen: Viertelkreis über das Ende hinaus
      const k = i < ende ? ende - i : i > n + ende ? i - n - ende : 0;
      if (k > 0) {
        const g = o.offen ? (k === ende ? 0.0005 : 1) : Math.cos((k / ende) * Math.PI * 0.4999), h = o.offen ? 0 : Math.sin((k / ende) * Math.PI * 0.5);
        p.addScaledVector(t, (i < ende ? -1 : 1) * h * Math.min(ra, rb));
        ra *= g; rb *= g;
      }
      ort.push(p); s.push(a); w.push(b); r.push([ra, rb]);
    }
    const N = n + 2 * ende;
    this.netz.gitter(N, m, (u, v, e) => {
      const i = Math.round(u * N), c = Math.cos(v * TAU) * r[i]![0], d = Math.sin(v * TAU) * r[i]![1], p = ort[i]!, a = s[i]!, b = w[i]!;
      e.x = p.x + a.x * c + b.x * d; e.y = p.y + a.y * c + b.y * d; e.z = p.z + a.z * c + b.z * d;
      this.male(e, Math.max(0, Math.min(1, (i - ende) / n)), v, f, l);
    }, true);
    return this;
  }

  /** Reifen um die z-Achse des Ortes (mit lage() kippen). */
  reif(x: number, y: number, z: number, R: number, r: number, f: Wert<string>, l: Wert<number> = 0, n = 48, m = 18, flach = 1): this {
    this.netz.gitter(n, m, (u, v, o) => {
      const a = u * TAU, b = v * TAU, q = R + r * Math.cos(b);
      o.x = x + q * Math.sin(a); o.y = y + q * Math.cos(a); o.z = z + r * flach * Math.sin(b);
      this.male(o, u, v, f, l);
    }, true);
    return this;
  }
}

/** Alterung des Lacks: Regenfahnen, matte Stellen, feine Kratzer, dunkle Unterseite. Ohne das wirken die Riesen wie Spielzeug. */
const RIESEN_LACK = /* glsl */ `{
  vec3 rn = normalize( vLookN );
  vec2 rp = abs( rn.y ) > 0.6 ? vRuhe.xz : vec2( vRuhe.x + vRuhe.z, vRuhe.y );
  float grob = texture2D( lookNoise, rp / 11.0 ).g, fein = texture2D( lookNoise, rp / 1.9 ).r, lauf = texture2D( lookNoise, vec2( rp.x / 2.6, rp.y / 13.0 ) ).g;
  float regen = smoothstep( 0.52, 0.8, lauf ) * ( 1.0 - abs( rn.y ) ), matt = smoothstep( 0.45, 0.75, grob );
  diffuseColor.rgb *= ( 0.86 + 0.26 * grob ) * ( 1.0 - 0.13 * regen ) * ( 0.94 + 0.12 * fein ) * mix( 0.72, 1.0, smoothstep( -0.9, 0.1, rn.y ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) ) ) * vec3( 1.0, 0.95, 0.86 ), 0.12 + 0.12 * regen );
  lkRough = clamp( lkRough + 0.24 * ( matt - 0.4 ) + 0.18 * regen, 0.16, 0.9 );
  // Naht und Falten: Die Körper sind aus verschweißten Bahnen genäht. An der Naht zieht sich die Haut zusammen, darin sitzt Schmutz.
  float laengs = ( abs( rn.x ) > abs( rn.z ) ? vRuhe.z : vRuhe.x ) / 2.35, ab = ( fract( laengs ) - 0.5 ) * 2.35, aaN = fwidth( laengs ) * 2.35;
  float nah = smoothstep( 0.4, 0.05, aaN ), naht = ( 1.0 - smoothstep( 0.02, 0.045 + aaN, abs( ab ) ) ) * nah, zug = exp( - abs( ab ) * 4.2 ) * nah;
  float falte = texture2D( lookNoise, vec2( ab * 0.22, vRuhe.y / 0.62 + floor( laengs ) * 0.37 ) ).r - 0.5;
  diffuseColor.rgb *= ( 1.0 - 0.42 * naht ) * ( 1.0 - 0.16 * zug * ( 0.5 + falte ) );
  // Oben ausgeblichen und staubig, unten satt
  float sonne = smoothstep( 0.1, 1.0, rn.y ) * ( 0.5 + 0.7 * grob );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.82 + vec3( 0.13, 0.125, 0.11 ), 0.26 * sonne );
  lkRough = clamp( lkRough - 0.1 + 0.3 * sonne + 0.2 * naht, 0.14, 0.9 );
  // Kein Relief über lkNxy: Diese Körper haben keine Texturkoordinaten, es bliebe ohne Wirkung
}`;

export interface Riesenhaut { readonly m: MeshStandardMaterial; readonly puls: IUniform<number> }

/** Anstrich aller Riesen einer Karte: lackierter Glasfaserkörper mit Schmutz und Nähten. Eigenlicht nur nachts oder im Takt der Freude. */
export function riesenhaut(b: Buehne, rauh = 0.42, eigen = 0.22, metall = 0): Riesenhaut {
  const puls = { value: 0 }, uEigen = { value: eigen };
  const m = haut(b, 'riese', {
    uniforms: { uPuls: puls, uEigen }, pars: 'uniform float uPuls; uniform float uEigen;', rauh, metall, korn: 6, dunst: 0.7,
    farbe: RIESEN_LACK,
    leuchten: /* glsl */ `{
      float rand = pow( max( 0.0, 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ) ), 2.5 );
      totalEmissiveRadiance += diffuseColor.rgb * ( vAkt.x * smoothstep( 0.3, 0.8, vAkt.x ) * ( uEigen + vAkt.y * uPuls * 0.6 ) + 0.08 * uEigen + 0.35 * uEigen * rand );
    }`,
  });
  return { m, puls };
}

/** Form als eigenes Glied: Gruppe mit einem Netz darin. */
export function glied(b: Buehne, h: Riesenhaut, in_: Group, bau: (f: Form) => void, x = 0, y = 0, z = 0): Group {
  const f = new Form(), g = new Group();
  bau(f);
  const e = stelle(b, f.netz.geo(new BufferGeometry()), h.m, g);
  e.name = 'wahrzeichen';
  e.frustumCulled = true;
  e.castShadow = true;
  g.position.set(x, y, z);
  in_.add(g);
  return g;
}

/**
 * Alles, was bau() auf die Bühne stellt, wird beim Kartenwechsel mit aufgeräumt: Netze kommen in die Liste der Karte,
 * eigene Materialien hängen sich an ihr Netz.
 */
export function wahrzeichen(b: Buehne, bau: (g: Group) => void): void {
  const n = b.group.children.length, g = new Group();
  g.name = 'wahrzeichen';
  bau(g);
  for (const c of b.group.children.slice(n)) g.add(c);
  const own = (b as unknown as { own: { geometries: BufferGeometry[] } }).own.geometries, da = new Set(own);
  g.traverse((o) => {
    const { geometry: e, material: m } = o as Mesh;
    if (!e || da.has(e)) return;
    da.add(e);
    own.push(e);
    if (m instanceof ShaderMaterial || (!Array.isArray(m) && m.name.startsWith('spektakel:'))) e.addEventListener('dispose', () => m.dispose());
  });
  b.group.add(g);
}

export interface Laune {
  /** 0 = Alltag, 1 = große Freude nach einer Kombo; klingt in drei Sekunden ab. */
  freude: number;
  /** Nach einem Sturz kurz 1. */
  mitleid: number;
  /** Weicher Schlag der Musik, 0 bis 1. */
  takt: number;
  /** Sekunden seit dem letzten Bild, höchstens 0,1. */
  dt: number;
  /** Zählt mit jeder großen Tat hoch. */
  jubel: number;
}

/** Was fühlt der Riese? Wird je Bild aus RUMMEL nachgeführt. */
export function laune(b: Buehne): Laune {
  const l: Laune = { freude: 0, mitleid: 0, takt: 0, dt: 0, jubel: 0 };
  let n = -1, t0 = 0, will = 0;
  b.jeBild((t) => {
    l.dt = Math.min(0.1, Math.max(0, t - t0));
    t0 = t;
    const T = RUMMEL.tat;
    if (n < 0) n = T.n;
    if (T.n !== n) {
      n = T.n;
      const k = { landung: 0.12 + 0.25 * T.kraft, bank: 0.55 + 0.45 * T.kraft, gap: 0.5 + 0.4 * T.kraft, schleuder: 0.8, krach: 0.35, sturz: 0, start: 0 }[T.art];
      will = Math.max(will, k);
      if (T.art === 'sturz') l.mitleid = 1;
      if (k >= 0.5) l.jubel++;
    }
    will = Math.max(will * Math.exp(-l.dt / 1.6), RUMMEL.wild * 0.5);
    l.freude += (will - l.freude) * (1 - Math.exp(-l.dt * 7));
    l.mitleid *= Math.exp(-l.dt / 1.2);
    l.takt += (RUMMEL.schlag - l.takt) * (1 - Math.exp(-l.dt * 6));
  });
  return l;
}

/** Drehung zum Fahrer hin, gemessen von (x, y, z) und einer Grundrichtung, weich und begrenzt. */
export function blickZu(g: Group, l: Laune, x: number, y: number, z: number, grund: number, weitest = 0.7, neig = 0.5): { dreh: number; neigung: number } {
  const o = { dreh: 0, neigung: 0 }, d = Math.hypot(RUMMEL.x - x, RUMMEL.z - z);
  let a = Math.atan2(RUMMEL.x - x, RUMMEL.z - z) - grund;
  a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const k = 1 - Math.exp(-l.dt * 2.6);
  g.rotation.y += (Math.max(-weitest, Math.min(weitest, a)) - g.rotation.y) * k;
  g.rotation.x += (Math.max(-neig, Math.min(neig, Math.atan2(y - RUMMEL.y, d))) - g.rotation.x) * k;
  o.dreh = g.rotation.y; o.neigung = g.rotation.x;
  return o;
}

/**
 * Umzug: Riesen ziehen auf einem abgerundeten Rechteck um den Park. Sie bleiben knapp über dem Horizont, denn dort sieht die
 * Fahrkamera sie aus jeder Richtung. Hohe Wahrzeichen allein verschwinden beim Fahren hinter der oberen Bildkante.
 */
export function umzug(g: Group, b: Buehne, l: Laune, stuecke: readonly Group[], o: { x: number; z: number; hx: number; hz: number; y: number; tempo: number; wippt?: number; quer?: number }): void {
  let weg = 0;
  for (const s of stuecke) g.add(s);
  const ort = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = (c ** 6 + s ** 6) ** (-1 / 6); return [o.x + o.hx * c * k, o.z + o.hz * s * k]; };
  b.jeBild((t) => {
    weg += (l.dt * o.tempo * (1 + 1.6 * l.freude)) / (o.hx + o.hz);
    stuecke.forEach((s, i) => {
      const a = weg + (i / stuecke.length) * TAU, [x, z] = ort(a), [x2, z2] = ort(a + 0.02);
      s.position.set(x, o.y + (o.wippt ?? 0.8) * (Math.sin(t * 0.9 + i * 1.9) + 1.6 * l.freude * Math.abs(Math.sin(t * 4 + i))), z);
      s.rotation.set(0, Math.atan2(x2 - x, z2 - z) + (o.quer ?? 0), 0.07 * Math.sin(t * 1.1 + i * 2.3));
    });
  });
}

/** Anteil der Lichtshow im Alltag: kaum zu sehen, erst die Freude über eine Kombo dreht sie auf. */
const LICHTSHOW_RUHE = 0.1;

/**
 * Lichtshow: alle Fahrflächen bekommen bewegtes Licht. farbe ist GLSL und schreibt vec3 c (nur addiert) aus vP (Ort), vN, uT, uTakt, uFreude.
 * Das Licht bleibt so schwach, dass Zielobjekte und Schatten lesbar sind.
 */
export function lichtshow(b: Buehne, built: BuiltLevel, l: Laune, name: string, farbe: string, pars = '', uni: Uni = {}): Uni {
  const u: Uni = { uT: { value: 0 }, uTakt: { value: 0 }, uFreude: { value: 0 }, uKraft: { value: 0 }, uFahrer: { value: new Vector3() }, ...uni };
  stelle(b, lichthaut(built, 0.02), schein(`licht-${name}`, u, LICHTHAUT_VS, /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uTakt, uFreude, uKraft, lookFogDensity;
    uniform vec3 uFahrer;
    varying vec3 vP;
    varying vec3 vN;
    float netz( vec2 p, float t ) {
      vec2 w = texture2D( lookNoise, p * 0.011 + t * 0.006 ).rg * 5.0;
      float a = texture2D( lookNoise, ( p + w ) * 0.034 + vec2( t * 0.011, - t * 0.008 ) ).g, b = texture2D( lookNoise, ( p.yx - w ) * 0.031 + vec2( - t * 0.009, t * 0.012 ) ).g;
      float l = 1.0 - smoothstep( 0.0, 0.085, abs( a - b ) );
      return l * l + 0.25 * ( 1.0 - smoothstep( 0.0, 0.25, abs( a - b ) ) );
    }
    ${pars}
    void main() {
      vec3 c = vec3( 0.0 );
      {
      ${farbe}
      }
      float d = distance( vP, cameraPosition );
      gl_FragColor = vec4( c * uKraft * exp( - ( lookFogDensity * lookFogDensity * d * d + 0.00045 * max( d - 120.0, 0.0 ) ) ), 0.0 );
    }`), undefined, 1).name = 'wahrzeichen';
  b.jeBild((t) => {
    u.uT!.value = t % 3600; u.uTakt!.value = l.takt; u.uFreude!.value = l.freude; u.uKraft!.value = LICHTSHOW_RUHE + ( 0.75 - LICHTSHOW_RUHE ) * l.freude;
    (u.uFahrer!.value as Vector3).set(RUMMEL.x, RUMMEL.y, RUMMEL.z);
  });
  return u;
}

/** Konfettiregen: Punkte steigen bei jedem Jubel aus einer Quelle auf und schweben zu Boden. */
export function konfetti(b: Buehne, l: Laune, quellen: readonly (readonly [number, number, number])[], farben_: readonly string[], n = 260, wurf = 17, breit = 9): void {
  const p = b.punkte(n, 0.5), v = new Float32Array(n * 4), c = farben_.map(farbe);
  let jubel = -1, alter = 99;
  for (let i = 0; i < n; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453, r = a - Math.floor(a), q = Math.sin(i * 78.233) * 12543.123, s = q - Math.floor(q);
    v.set([r * TAU, (0.25 + 0.75 * s) * breit, (0.55 + 0.45 * r) * wurf, s * 9], i * 4);
    p.pos[i * 3 + 1] = -999;
  }
  b.jeBild(() => {
    if (jubel < 0) jubel = l.jubel;
    if (l.jubel !== jubel) { jubel = l.jubel; if (alter > 1.5) alter = 0; }
    if (alter > 9) return;
    alter += l.dt;
    for (let i = 0; i < n; i++) {
      const Q = quellen[i % quellen.length]!, a = v[i * 4]!, d = v[i * 4 + 1]! * (1 - Math.exp(-alter * 0.9)), w = v[i * 4 + 2]!, ph = v[i * 4 + 3]!, h = w * (1 - Math.exp(-alter * 1.3)) - 2.3 * alter * Math.min(1, alter / 2);
      p.pos[i * 3] = Q[0] + Math.cos(a) * d + Math.sin(alter * 2.4 + ph) * 0.5; p.pos[i * 3 + 1] = Q[1] + h; p.pos[i * 3 + 2] = Q[2] + Math.sin(a) * d + Math.cos(alter * 2.1 + ph) * 0.5;
      const k = Math.min(1, alter * 5) * Math.max(0, Math.min(1, (8 - alter) / 2)) * (0.75 + 0.35 * Math.sin(alter * 5 + ph)), e = c[i % c.length]!;
      p.col[i * 3] = e.r * k; p.col[i * 3 + 1] = e.g * k; p.col[i * 3 + 2] = e.b * k;
      if (k < 0.02) p.pos[i * 3 + 1] = -999;
    }
    p.fertig();
  });
}

/** Suchscheinwerfer: weiche Lichtkegel, die langsam über den Himmel schwenken. */
export function strahler(b: Buehne, l: Laune, in_: Group, orte: readonly { x: number; y: number; z: number; farbe: string; neig?: number; laenge?: number }[], kraft = 0.2): void {
  const m = schein('strahler', { uKraft: { value: kraft } }, 'attribute vec4 akt; varying float vU; varying vec3 vC; varying vec3 vN; varying vec3 vV; void main() { vU = akt.x; vC = color; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vV = - p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; gl_Position.z = min( gl_Position.z, 0.99995 * gl_Position.w ); }', /* glsl */ `
    uniform float uKraft; varying float vU; varying vec3 vC; varying vec3 vN; varying vec3 vV;
    void main() { float k = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.2 ); gl_FragColor = vec4( vC * k * uKraft * pow( max( 0.0, 1.0 - vU ), 1.6 ) * smoothstep( 0.0, 0.02, vU ), 0.0 ); }`);
  m.vertexColors = true;
  orte.forEach((o, i) => {
    const L = o.laenge ?? 90, n = new Netz().gitter(8, 20, (u, v, e) => { const r = 0.9 + 6.5 * u * (L / 90); e.x = Math.cos(v * TAU) * r; e.y = u * L; e.z = Math.sin(v * TAU) * r; e.a = u; e.c.copy(farbe(o.farbe)); }, true);
    const g = new Group();
    stelle(b, n.geo(new BufferGeometry()), m, g, 2);
    g.position.set(o.x, o.y, o.z);
    in_.add(g);
    b.jeBild((t) => { const w = o.neig ?? 0.42; g.rotation.set(w * Math.sin(t * 0.31 + i * 1.7), 0, w * Math.cos(t * 0.27 + i * 2.3)); });
  });
  b.jeBild(() => { m.uniforms.uKraft!.value = kraft * (0.8 + 0.25 * l.takt + 0.7 * l.freude); });
}
