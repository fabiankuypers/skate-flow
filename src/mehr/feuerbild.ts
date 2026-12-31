/**
 * src/mehr/feuerbild.ts: Feuerbälle, Einschläge und der Schutz nach einem Treffer, für zwei bis vier Farben. Alles ist ein einziger
 * Zeichenaufruf mit festen Plätzen, dazu ein zweiter für den Schein am Boden. Kein Licht, kein neues Programm mitten in der Fahrt.
 */
import { AdditiveBlending, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type BufferGeometry } from 'three';
import type { Vec3 } from '../core/types';
import { markBloom } from '../render/lib/bloomLayer';
import { radius, wirftUm, type Ball } from './feuer';
import { M } from './werte';

/** Farbe je Spieler. Zu zweit online ist 0 immer ich und 1 der Freund. */
export const FARBEN = ['#ff6a1f', '#1fa8ff', '#9be22d', '#ff4fc3'] as const;
/** Wer so dicht vor einer fremden Kamera steht, verdeckt nur die Sicht. */
const KAMERA_FREI_M = 2.1;
export const imWeg = (cam: { readonly position: Vec3 }, p: Vec3): boolean => Math.hypot(cam.position.x - p.x, cam.position.y - p.y - 1, cam.position.z - p.z) < KAMERA_FREI_M;
/** Art eines Platzes im Shader. */
const BALL = 0, KNALL = 1, SCHUTZ = 2;

const VERT = /* glsl */ `
attribute vec4 iOrt;
attribute vec4 iWeg;
attribute vec4 iArt;
varying vec3 vL;
varying vec3 vN;
varying vec3 vV;
varying vec4 vArt;
varying float vHinten;
float wirr( vec3 p ) { return sin( p.x * 5.1 + p.y * 3.7 ) * sin( p.y * 4.3 - p.z * 5.9 ) * sin( p.z * 3.1 + p.x * 2.3 ); }
void main() {
  vec3 p = position, n = normalize( position );
  float art = iArt.x, stur = iArt.w, u = iWeg.w;
  vHinten = max( 0.0, - dot( n, iWeg.xyz ) );
  float gross = iOrt.w;
  if ( art < 0.5 ) {
    p *= 1.0 + 0.1 * wirr( n * 1.6 - iWeg.xyz * u * 7.0 );
    // Wer umwirft, trägt Zacken und dreht sich: Das sieht man schon von weitem.
    float w = u * 9.0, za = max( 0.0, sin( atan( n.y, n.x * iWeg.z - n.z * iWeg.x ) * 5.0 + w ) );
    p += n * stur * 0.55 * pow( za, 3.0 ) * ( 1.0 - vHinten );
    // Der Schweif: Die Rückseite wird nach hinten gezogen und wird dabei schmal.
    float h = vHinten * vHinten;
    p = p * ( 1.0 - 0.45 * h ) - iWeg.xyz * h * ( 2.3 + 0.35 * sin( u * 31.0 + n.y * 6.0 ) );
  } else if ( art < 1.5 ) p *= 1.0 + 0.22 * wirr( n * 2.2 + u );
  vec4 w4 = modelMatrix * vec4( iOrt.xyz + p * gross, 1.0 );
  vL = n;
  vN = n;
  vV = cameraPosition - w4.xyz;
  vArt = vec4( iArt.xyz, u );
  gl_Position = projectionMatrix * viewMatrix * w4;
}`;
const FRAG = /* glsl */ `
varying vec3 vL;
varying vec3 vN;
varying vec3 vV;
varying vec4 vArt;
varying float vHinten;
uniform vec3 farben[ 4 ];
float h31( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
float rausch( vec3 p ) {
  vec3 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( h31( i ), h31( i + vec3( 1, 0, 0 ) ), f.x ), mix( h31( i + vec3( 0, 1, 0 ) ), h31( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( h31( i + vec3( 0, 0, 1 ) ), h31( i + vec3( 1, 0, 1 ) ), f.x ), mix( h31( i + vec3( 0, 1, 1 ) ), h31( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
void main() {
  float art = vArt.x, seite = vArt.y, staerke = vArt.z, u = vArt.w;
  vec3 farbe = farben[ int( seite + 0.5 ) ], v = normalize( vV );
  float rand = abs( dot( normalize( vN ), v ) );
  if ( art > 1.5 ) {
    // Schutz: nur ein heller Rand, die Figur bleibt gut zu sehen.
    float r = pow( 1.0 - rand, 5.0 ) * staerke;
    gl_FragColor = vec4( farbe * r * 0.9 + r * 0.2, r * 0.25 );
    return;
  }
  float n = rausch( vL * 3.2 + vec3( 0.0, - u * 3.0, u * 5.0 ) ) * 0.65 + rausch( vL * 7.5 - vec3( u * 6.0 ) ) * 0.35;
  if ( art > 0.5 ) {
    // Einschlag: ein Feuerball, der aufplatzt und in Fetzen zerfällt.
    float da = smoothstep( u * 1.15 - 0.12, u * 1.15 + 0.06, n );
    float heiss = clamp( ( 1.0 - u ) * 1.25 + ( n - 0.5 ), 0.0, 1.0 );
    vec3 c = mix( farbe * 0.35, farbe * 1.7, smoothstep( 0.1, 0.55, heiss ) );
    c = mix( c, vec3( 2.6, 2.3, 1.9 ), smoothstep( 0.72, 1.0, heiss ) );
    float a = da * ( 1.0 - u * u ) * staerke;
    if ( a < 0.01 ) discard;
    gl_FragColor = vec4( c * a, a * 0.85 );
    return;
  }
  // Der Schütze sieht seine Bälle von hinten: Auch durch den Schweif muss der heiße Kern scheinen.
  float kern = smoothstep( 0.2, 0.92, rand + ( n - 0.5 ) * 0.7 ) * ( 1.0 - vHinten * 0.35 );
  vec3 c = mix( farbe * 0.42, farbe * 1.9, smoothstep( 0.05, 0.6, kern + n * 0.25 ) );
  c = mix( c, vec3( 2.8, 2.5, 2.0 ), smoothstep( 0.55, 1.0, kern ) );
  // Fliegt ein Ball an der Kamera vorbei, deckt er sonst für einen Augenblick das ganze Bild zu.
  float a = clamp( 1.3 - ( 1.0 - n ) * vHinten * 1.35 - ( 1.0 - rand ) * vHinten * 0.8, 0.0, 1.0 ) * staerke * smoothstep( 1.6, 3.8, length( vV ) );
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( c * a, a * 0.94 );
}`;
const SCHEIN_VERT = /* glsl */ `
attribute vec4 iOrt;
attribute vec4 iArt;
varying vec2 vUv;
varying vec4 vArt;
void main() {
  vUv = uv * 2.0 - 1.0;
  vArt = iArt;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( iOrt.xyz + position * iOrt.w, 1.0 );
}`;
const SCHEIN_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vArt;
uniform vec3 farben[ 4 ];
void main() {
  float r = 1.0 - clamp( length( vUv ), 0.0, 1.0 );
  gl_FragColor = vec4( farben[ int( vArt.y + 0.5 ) ] * r * r * vArt.z, 1.0 );
}`;

interface Knall { alter: number; dauer: number; x: number; y: number; z: number; gross: number; seite: number }

function plaetze(form: BufferGeometry, felder: readonly string[], zahl: number): { geo: InstancedBufferGeometry; feld: Record<string, InstancedBufferAttribute> } {
  const geo = new InstancedBufferGeometry(), feld: Record<string, InstancedBufferAttribute> = {};
  geo.setAttribute('position', form.getAttribute('position'));
  if (form.getAttribute('uv')) geo.setAttribute('uv', form.getAttribute('uv'));
  geo.setIndex(form.getIndex());
  for (const n of felder) { const a = new InstancedBufferAttribute(new Float32Array(zahl * 4), 4); a.setUsage(DynamicDrawUsage); geo.setAttribute(n, a); feld[n] = a; }
  geo.instanceCount = 0;
  return { geo, feld };
}

export class FeuerBild {
  readonly group = new Group();
  private readonly feuer: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly schein: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly f: Record<string, InstancedBufferAttribute>;
  private readonly s: Record<string, InstancedBufferAttribute>;
  private readonly knalle: readonly Knall[];
  private readonly schutz: number[];
  /** In der Kronenjagd wirft jeder Ball um und trägt darum Zacken. */
  jagd = false;
  private n = 0;
  private ns = 0;

  /** baelle = höchste Zahl gleichzeitiger Bälle, spieler = wie viele Schutzhüllen es geben kann. */
  constructor(baelle: number, spieler: number) {
    const knalle = 6 + 2 * spieler, zahl = baelle + knalle + spieler, uniforms = { farben: { value: FARBEN.map((c) => new Color(c)) } };
    this.group.name = 'mehr:feuer';
    this.knalle = Array.from({ length: knalle }, () => ({ alter: 1, dauer: 0, x: 0, y: 0, z: 0, gross: 1, seite: 0 }));
    this.schutz = Array.from({ length: spieler }, () => 0);
    const kugel = plaetze(new IcosahedronGeometry(1, 9), ['iOrt', 'iWeg', 'iArt'], zahl), flach = plaetze(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ['iOrt', 'iArt'], zahl);
    this.f = kugel.feld;
    this.s = flach.feld;
    // Vormultipliziert: deckt am hellen Tag und leuchtet trotzdem in der Nacht.
    this.feuer = new Mesh(kugel.geo, new ShaderMaterial({ name: 'mehr:feuer', uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.schein = new Mesh(flach.geo, new ShaderMaterial({ name: 'mehr:schein', uniforms, vertexShader: SCHEIN_VERT, fragmentShader: SCHEIN_FRAG, transparent: true, depthWrite: false, fog: false, side: DoubleSide, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    for (const m of [this.feuer, this.schein]) { m.frustumCulled = false; m.renderOrder = 6; }
    markBloom(this.feuer);
    this.group.add(this.schein, this.feuer);
  }

  /** seite = Farbe des Schützen. */
  knall(ort: Vec3, kraft: number, seite: number, voll: boolean): void {
    let k = this.knalle[0]!;
    for (const e of this.knalle) if (e.alter / (e.dauer || 1) > k.alter / (k.dauer || 1)) k = e;
    Object.assign(k, { alter: 0, dauer: voll ? 0.5 + 0.25 * kraft : 0.28, x: ort.x, y: ort.y, z: ort.z, gross: (voll ? 1.3 + 1.9 * kraft : 0.45 + 0.6 * kraft), seite });
  }

  private setze(x: number, y: number, z: number, r: number, dx: number, dy: number, dz: number, u: number, art: number, seite: number, staerke: number, sturz: number): void {
    const i = this.n++;
    this.f.iOrt!.setXYZW(i, x, y, z, r); this.f.iWeg!.setXYZW(i, dx, dy, dz, u); this.f.iArt!.setXYZW(i, art, seite, staerke, sturz);
  }
  private leuchte(x: number, y: number, z: number, r: number, seite: number, staerke: number): void {
    const i = this.ns++;
    this.s.iOrt!.setXYZW(i, x, y, z, r); this.s.iArt!.setXYZW(i, 0, seite, staerke, 0);
  }

  /** Je Bild in dieser Reihenfolge: beginne, dann baelle und huelle, dann fertig. */
  beginne(): void { this.n = this.ns = 0; }
  ball(b: Ball, seite: number): void {
    if (b.nr < 0) return;
    const r = radius(b.kraft) * Math.min(1, 0.35 + b.alter * 7), rest = Math.min(1, (M.LEBEN_S - b.alter) * 5);
    this.setze(b.x, b.y, b.z, r, b.rx, 0, b.rz, b.alter, BALL, seite, rest, this.jagd || wirftUm(b.kraft) ? 1 : 0);
    this.leuchte(b.x, b.y - M.BRUST_M + 0.06, b.z, 1.1 + r * 3, seite, 0.55 * rest);
  }
  /** Schutzhülle um Spieler i, blendet weich ein und aus. */
  huelle(i: number, ort: Vec3 | null, an: boolean, dt: number): void {
    const w = this.schutz[i]! + ((an && ort ? 1 : 0) - this.schutz[i]!) * (1 - Math.exp(-dt * 9));
    this.schutz[i] = w;
    if (w > 0.02 && ort) this.setze(ort.x, ort.y + 0.9, ort.z, 1.02, 0, 1, 0, 0, SCHUTZ, i, w, 0);
  }
  fertig(dt: number): void {
    for (const k of this.knalle) if (k.alter < k.dauer) {
      k.alter += dt;
      const u = Math.min(1, k.alter / k.dauer), e = 1 - (1 - u) ** 3;
      this.setze(k.x, k.y + 0.8, k.z, k.gross * (0.3 + 0.7 * e), 0, 1, 0, u, KNALL, k.seite, 1, 0);
      this.leuchte(k.x, k.y + 0.05, k.z, k.gross * 2.4, k.seite, 1.4 * (1 - u) ** 2);
    }
    this.schreibe();
  }
  private schreibe(): void {
    this.feuer.geometry.instanceCount = this.n;
    this.schein.geometry.instanceCount = this.ns;
    this.feuer.visible = this.n > 0;
    this.schein.visible = this.ns > 0;
    if (this.n) for (const a of Object.values(this.f)) a.needsUpdate = true;
    if (this.ns) for (const a of Object.values(this.s)) a.needsUpdate = true;
  }

  /** Für die Generalprobe vor der Fahrt: Ball, Einschlag und Schein einmal wirklich zeichnen. */
  probe(p: Vec3): void {
    this.beginne();
    this.setze(p.x, p.y + 1, p.z, 0.4, 0, 0, 1, 0.1, BALL, 0, 1, 1);
    this.setze(p.x, p.y + 1, p.z, 0.4, 0, 0, 1, 0.1, KNALL, 1, 1, 0);
    this.leuchte(p.x, p.y, p.z, 1, 0, 1);
    this.schreibe();
  }
  ruhe(): void { this.beginne(); this.schreibe(); }
  dispose(): void { for (const m of [this.feuer, this.schein]) { m.geometry.dispose(); m.material.dispose(); } }
}
