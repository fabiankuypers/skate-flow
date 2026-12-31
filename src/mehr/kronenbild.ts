/**
 * src/mehr/kronenbild.ts: die Krone der Kronenjagd. Riesig, schwebt über dem Kopf des Trägers und wächst mit der Entfernung, damit man sie
 * quer über die Karte sieht. Hinter Wänden scheint sie durch, darüber steht ein Lichtstrahl. Steine und Strahl tragen die Farbe des Trägers.
 * Drei Zeichenaufrufe, kein Licht. Das Wachsen rechnet der Shader: So stimmt es am geteilten Bildschirm für jede Kamera.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CustomBlending, CylinderGeometry, DoubleSide, GreaterDepth, Group, Mesh, OctahedronGeometry, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../core/types';
import { markBloom } from '../render/lib/bloomLayer';
import { FARBEN } from './feuerbild';

/** Halbmesser in m, Zahl der Zacken, Abstand der Unterkante vom Fußpunkt des Trägers und vom Boden. */
const R = 0.85, ZACKEN = 7, UEBER_KOPF_M = 2.15, UEBER_BODEN_M = 0.9, FLUG_S = 0.4;
/** Frei leuchtet sie weiß-golden. */
const FREI = '#fff1c0';

/** Teil: 0 = Gold, 1 = Stein. */
function form(): BufferGeometry {
  const teile: BufferGeometry[] = [], dazu = (g: BufferGeometry, teil: number): void => {
    const n = g.index ? g.toNonIndexed() : g, sauber = new BufferGeometry();
    sauber.setAttribute('position', n.getAttribute('position'));
    sauber.setAttribute('normal', n.getAttribute('normal'));
    sauber.setAttribute('teil', new BufferAttribute(new Float32Array(n.getAttribute('position').count).fill(teil), 1));
    teile.push(sauber);
  };
  // Reif: außen und innen, dazu zwei Wülste.
  dazu(new CylinderGeometry(R, R * 0.94, 0.36, 40, 1, true).translate(0, 0.2, 0), 0);
  dazu(new CylinderGeometry(R * 0.92, R * 0.86, 0.36, 40, 1, true).scale(-1, 1, 1).translate(0, 0.2, 0), 0);
  dazu(new TorusGeometry(R * 0.93, 0.07, 8, 40).rotateX(Math.PI / 2).translate(0, 0.04, 0), 0);
  dazu(new TorusGeometry(R * 0.99, 0.055, 8, 40).rotateX(Math.PI / 2).translate(0, 0.38, 0), 0);
  for (let i = 0; i < ZACKEN; i++) {
    const a = (i / ZACKEN) * Math.PI * 2, b = a + Math.PI / ZACKEN;
    // Vierkantige Zacke, flach gedrückt und leicht nach außen geneigt, oben eine Kugel.
    dazu(new ConeGeometry(0.4, 0.8, 4).rotateY(Math.PI / 4).scale(0.92, 1, 0.26).translate(0, 0.4, 0).rotateX(0.16).translate(0, 0.38, R * 0.95).rotateY(a), 0);
    dazu(new SphereGeometry(0.115, 12, 8).translate(0, 1.24, R * 0.95 + 0.14).rotateY(a), 0);
    dazu(new OctahedronGeometry(0.13, 0).scale(0.95, 1.15, 0.6).translate(0, 0.21, R * 0.98).rotateY(b), 1);
    dazu(new BoxGeometry(0.12, 0.12, 0.06).rotateZ(Math.PI / 4).translate(0, 0.21, R * 0.98).rotateY(a), 1);
  }
  const g = mergeGeometries(teile);
  for (const e of teile) e.dispose();
  return g;
}

const GROSS = /* glsl */ `
uniform vec3 ort;
uniform float an;
/* Ab 11 m bleibt sie im Bild gleich groß, egal wie weit sie weg ist. Dicht vor einer Kamera wird sie kleiner, damit der Weg frei bleibt. */
float gross() { float d = distance( cameraPosition, ort ); return an * ( mix( 0.2, 0.48, smoothstep( 1.5, 5.0, d ) ) + 0.73 * smoothstep( 6.5, 11.0, d ) + 0.11 * max( 0.0, d - 11.0 ) ) * smoothstep( 0.6, 2.0, d ); }`;
const VERT = /* glsl */ `
attribute float teil;
uniform float zeit;
varying vec3 vN;
varying vec3 vV;
varying float vTeil;
varying float vHoch;
${GROSS}
void main() {
  float c = cos( zeit * 1.3 ), s = sin( zeit * 1.3 );
  mat3 dreh = mat3( c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c );
  vec3 w = ort + dreh * position * gross();
  vN = dreh * normal; vV = cameraPosition - w; vTeil = teil; vHoch = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
}`;
const FRAG = /* glsl */ `
uniform vec3 farbe;
uniform float an;
varying vec3 vN;
varying vec3 vV;
varying float vTeil;
varying float vHoch;
void main() {
  vec3 n = normalize( vN ), v = normalize( vV );
  if ( dot( n, v ) < 0.0 ) n = -n;
  // Gold ohne Lampe: dunkler Fuß, helle Mitte, dazu ein Glanz, der beim Drehen über die Flächen wandert.
  float licht = dot( n, normalize( vec3( 0.45, 0.75, 0.35 ) ) ) * 0.5 + 0.5;
  vec3 gold = mix( vec3( 0.42, 0.17, 0.015 ), vec3( 1.0, 0.6, 0.07 ), smoothstep( 0.1, 0.72, licht ) );
  float glanz = pow( max( 0.0, dot( reflect( -v, n ), normalize( vec3( 0.3, 0.85, 0.25 ) ) ) ), 14.0 );
  gold += vec3( 1.5, 1.2, 0.6 ) * glanz + vec3( 0.25, 0.14, 0.02 ) * vHoch;
  vec3 stein = farbe * ( 1.15 + 0.7 * licht ) + vec3( 1.2 ) * glanz;
  gl_FragColor = vec4( mix( gold, stein, step( 0.5, vTeil ) ), 1.0 );
}`;
const DURCH = /* glsl */ `
uniform vec3 farbe;
uniform float an;
varying vec3 vN;
varying vec3 vV;
varying float vTeil;
varying float vHoch;
void main() {
  float rand = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) );
  gl_FragColor = vec4( mix( vec3( 1.0, 0.68, 0.12 ), farbe, step( 0.5, vTeil ) ), ( 0.16 + 0.3 * rand ) * an );
}`;
/** Der Strahl dreht sich um die Hochachse zur Kamera. */
const STRAHL_VERT = /* glsl */ `
varying vec2 vUv;
varying float vWeit;
${GROSS}
void main() {
  vUv = uv;
  vec2 zu = cameraPosition.xz - ort.xz;
  vWeit = length( zu );
  vec3 quer = vec3( normalize( vec2( -zu.y, zu.x ) + vec2( 1e-4 ) ), 0.0 ).xzy;
  float g = gross();
  vec3 w = ort + quer * position.x * g * 0.4 + vec3( 0.0, g * 0.5 + position.y * 70.0, 0.0 );
  gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
}`;
const STRAHL_FRAG = /* glsl */ `
uniform vec3 farbe;
uniform float an;
varying vec2 vUv;
varying float vWeit;
void main() {
  float q = 1.0 - abs( vUv.x * 2.0 - 1.0 );
  // Aus der Nähe kaum zu sehen, aus der Ferne ein klares Zeichen.
  float a = q * q * pow( 1.0 - vUv.y, 1.3 ) * an * mix( 0.0, 0.8, smoothstep( 9.0, 26.0, vWeit ) );
  // Halb deckend: Vor hellem Himmel ginge reines Licht unter.
  gl_FragColor = vec4( mix( farbe, vec3( 1.0, 0.85, 0.4 ), q * 0.5 ) * a * 1.25, a * 0.75 );
}`;

export class KronenBild {
  readonly group = new Group();
  private readonly u = { ort: { value: new Vector3() }, zeit: { value: 0 }, an: { value: 0 }, farbe: { value: new Color(FREI) } };
  private readonly soll = new Color();
  private readonly von = new Vector3();
  private readonly ziel = new Vector3();
  private readonly teile: readonly Mesh<BufferGeometry, ShaderMaterial>[];
  private wer: number | null = null;
  private flug = 1;

  constructor() {
    this.group.name = 'mehr:krone';
    const g = form(), { u } = this, flaeche = new BufferGeometry();
    flaeche.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    flaeche.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    flaeche.setIndex([0, 1, 2, 0, 2, 3]);
    const krone = new Mesh(g, new ShaderMaterial({ name: 'mehr:krone', uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, fog: false, side: DoubleSide }));
    const durch = new Mesh(g, new ShaderMaterial({ name: 'mehr:kroneDurch', uniforms: u, vertexShader: VERT, fragmentShader: DURCH, transparent: true, depthWrite: false, depthFunc: GreaterDepth, fog: false }));
    const strahl = new Mesh(flaeche, new ShaderMaterial({ name: 'mehr:kroneStrahl', uniforms: u, vertexShader: STRAHL_VERT, fragmentShader: STRAHL_FRAG, transparent: true, depthWrite: false, fog: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    // Erst der Schein hinter Wänden: Danach schriebe die Krone selbst in die Tiefe und schiene durch sich hindurch.
    durch.renderOrder = 4; krone.renderOrder = 5; strahl.renderOrder = 6;
    this.teile = [durch, krone, strahl];
    for (const m of this.teile) m.frustumCulled = false;
    markBloom(krone);
    this.group.add(...this.teile);
    this.group.visible = false;
  }

  /** Je Bild. auf = Fußpunkt des Trägers oder Boden unter der freien Krone, null = keine Krone. wer = Farbe des Trägers, -1 = frei. */
  zeige(auf: Vec3 | null, wer: number, dt: number): void {
    const { u } = this;
    if (!auf) { this.group.visible = false; this.wer = null; return; }
    u.zeit.value += dt;
    this.ziel.set(auf.x, auf.y + (wer < 0 ? UEBER_BODEN_M : UEBER_KOPF_M) + 0.1 * Math.sin(u.zeit.value * 2.4), auf.z);
    this.soll.set(wer < 0 ? FREI : FARBEN[wer]!);
    if (this.wer === null) { this.flug = 1; u.farbe.value.copy(this.soll); u.an.value = 1; }
    // Beim Wechsel fliegt sie im Bogen vom einen zum anderen.
    else if (this.wer !== wer) { this.von.copy(u.ort.value); this.flug = 0; }
    this.wer = wer;
    this.flug = Math.min(1, this.flug + dt / FLUG_S);
    const f = this.flug, w = f * f * (3 - 2 * f);
    u.ort.value.lerpVectors(this.von, this.ziel, w);
    u.ort.value.y += Math.sin(Math.PI * f) * 0.9;
    u.farbe.value.lerp(this.soll, 1 - Math.exp(-dt * 10));
    // Ein kurzer Satz in der Größe: Jetzt hat sie jemand anders.
    u.an.value = 1 + 0.35 * Math.sin(Math.PI * f);
    this.group.visible = true;
  }
  probe(p: Vec3): void { this.zeige(p, 0, 0); }
  ruhe(): void { this.zeige(null, -1, 0); }
  dispose(): void { for (const m of this.teile) { m.geometry.dispose(); m.material.dispose(); } }
}
