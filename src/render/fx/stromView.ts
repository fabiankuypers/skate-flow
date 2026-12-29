/**
 * src/render/fx/stromView.ts: Schienen unter Strom (RailDef.strom). Ein leuchtender Kern mit Pulsen, die in Fahrtrichtung bergauf
 * laufen, zwei zuckende Lichtbögen darum und Lichtpunkte, die man noch von weitem sieht. Grindet jemand darauf, schlagen die Bögen
 * um das Brett höher. Drei Zeichenaufrufe für die ganze Karte. Im Großereignis „Alles steht unter Strom“ kommen alle übrigen Schienen dazu.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, Points, ShaderMaterial, type IUniform } from 'three';
import { TUNING } from '../../core/tuning';
import type { SimSnapshot } from '../../core/types';
import type { BuiltLevel, BuiltRail } from '../../levels/types';
import { ALLES_STROM } from '../../levels/weit/aufgaben';
import { RUMMEL } from '../../look/weit/rummel';

export const STROM_FARBE = '#5fd4ff';
const SCHRITT_M = 0.3, KANTEN = 5, PUNKT_M = 1.2;

/** Schlauch um die Fahrlinie: Lage in der Mitte, Richtung nach außen, Bogenlänge und Nummer des Strangs. */
function schlauch(rails: readonly BuiltRail[], straenge: readonly number[]): BufferGeometry {
  const pos: number[] = [], aus: number[] = [], wo: number[] = [], idx: number[] = [];
  for (const r of rails) for (const nr of straenge) {
    const n = Math.ceil(r.length / SCHRITT_M);
    let g = 0;
    const von = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = (r.length * i) / n;
      while (g + 1 < r.segments.length && s > r.segments[g]!.start + r.segments[g]!.length) g++;
      const e = r.segments[g]!, t = e.tangent, d = s - e.start, l = Math.hypot(t.x, t.z) || 1;
      // Quer und nach oben, beide senkrecht zur Schiene.
      const q = { x: t.z / l, y: 0, z: -t.x / l }, h = { x: (-t.x * t.y) / l, y: l, z: (-t.z * t.y) / l };
      for (let k = 0; k < KANTEN; k++) {
        const a = (k / KANTEN) * Math.PI * 2, c = Math.cos(a), u = Math.sin(a);
        pos.push(e.a.x + t.x * d, e.a.y + t.y * d, e.a.z + t.z * d);
        aus.push(q.x * c + h.x * u, q.y * c + h.y * u, q.z * c + h.z * u);
        wo.push(s, nr);
        if (i < n) { const p = von + i * KANTEN + k, w = von + i * KANTEN + ((k + 1) % KANTEN); idx.push(p, w, p + KANTEN, w, w + KANTEN, p + KANTEN); }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aus', new BufferAttribute(new Float32Array(aus), 3));
  g.setAttribute('wo', new BufferAttribute(new Float32Array(wo), 2));
  g.setIndex(idx);
  return g;
}

const GEMEIN = 'uniform float zeit; uniform float takt; uniform float an; uniform vec3 ort; attribute vec2 wo; varying vec3 vF; uniform vec3 farbe; float puls( float s ) { return pow( 0.5 + 0.5 * cos( ( s * 0.09 - zeit * 1.9 ) * 6.2832 ), 6.0 ); }';

export class StromView {
  readonly group = new Group();
  private readonly u: Record<string, IUniform> = { zeit: { value: 0 }, takt: { value: 0 }, an: { value: 0 }, ort: { value: [0, 0, 0] }, farbe: { value: new Color(STROM_FARBE) }, px: { value: 900 }, weit: { value: 0 } };
  private zeit = 0;
  private an = 0;
  private readonly teile: (Mesh<BufferGeometry, ShaderMaterial> | Points<BufferGeometry, ShaderMaterial>)[] = [];
  /** Die übrigen Schienen, nur im Großereignis sichtbar. */
  private readonly alle = new Group();

  constructor(built: BuiltLevel) {
    this.group.name = 'strom';
    this.baue(built.rails.filter((r) => r.strom !== undefined), this.group);
    if (ALLES_STROM.has(built.def.id) && !RUMMEL.ruhig) this.baue(built.rails.filter((r) => r.strom === undefined), this.alle);
    this.alle.visible = false;
    this.group.add(this.alle);
  }

  private baue(rails: readonly BuiltRail[], in_: Group): void {
    if (rails.length === 0) return;
    const stoff = (vertexShader: string, fragmentShader: string): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: this.u, vertexShader, fragmentShader });
    const FEST = 'varying vec3 vF; void main() { gl_FragColor = vec4( vF, 1.0 ); }';
    const kern = new Mesh(schlauch(rails, [0]), stoff(`${GEMEIN} attribute vec3 aus;
void main() {
  float p = puls( wo.x );
  vF = mix( farbe, vec3( 1.0 ), p * 0.6 ) * ( 0.32 + 1.5 * p + 0.5 * an );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position + vec3( 0.0, -0.035, 0.0 ) + aus * ( 0.05 + 0.03 * p ), 1.0 );
}`, FEST));
    // Lichtbögen: Jeder Punkt springt in festen Schritten an einen neuen Ort, alle paar Meter liegt der Bogen wieder an der Schiene an.
    const bogen = new Mesh(schlauch(rails, [1, 2]), stoff(`${GEMEIN} attribute vec3 aus; uniform float weit;
float zu( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
void main() {
  float t = takt + wo.y * 17.0, zelle = floor( wo.x / 3.4 + zu( vec2( takt, wo.y ) ) ), da = step( 0.5, zu( vec2( zelle, t ) ) );
  float i = floor( wo.x / ${SCHRITT_M.toFixed(1)} + 0.5 ), nah = an * exp( - pow( distance( position, ort ) / 2.6, 2.0 ) );
  float a = zu( vec2( i, t ) ) * 6.2832, bauch = sin( fract( wo.x / 3.4 + zu( vec2( takt, wo.y ) ) ) * 3.1416 );
  vec3 los = vec3( cos( a ), 0.25 + abs( sin( a ) ), sin( a * 1.7 ) ) * weit * bauch * ( 0.35 + zu( vec2( t, i ) ) ) * ( 1.0 + 1.6 * nah );
  vF = mix( farbe, vec3( 1.0 ), 0.45 ) * max( da, step( 0.1, nah ) ) * ( 1.5 + 1.5 * nah );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position + los + aus * 0.011 * max( da, step( 0.1, nah ) ), 1.0 );
}`, FEST));
    const p: number[] = [], w: number[] = [];
    for (const r of rails) for (const e of r.segments) for (let s = Math.ceil(e.start / PUNKT_M) * PUNKT_M; s < e.start + e.length; s += PUNKT_M) { const d = s - e.start; p.push(e.a.x + e.tangent.x * d, e.a.y + e.tangent.y * d, e.a.z + e.tangent.z * d); w.push(s, 0); }
    const pg = new BufferGeometry();
    pg.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    pg.setAttribute('wo', new BufferAttribute(new Float32Array(w), 2));
    const punkte = new Points(pg, stoff(`${GEMEIN} uniform float px;
void main() {
  float l = puls( wo.x );
  vF = farbe * ( 0.08 + 0.85 * l );
  vec4 q = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * q;
  gl_PointSize = clamp( px * ( 0.5 + 0.5 * l ) / max( 0.5, - q.z ), 2.0, 54.0 );
}`, 'varying vec3 vF; void main() { float k = max( 0.0, 1.0 - length( gl_PointCoord - 0.5 ) * 2.0 ); gl_FragColor = vec4( vF * k * k, 1.0 ); }'));
    for (const t of [kern, bogen, punkte]) { t.frustumCulled = false; t.renderOrder = 10; in_.add(t); this.teile.push(t); }
  }

  update(s: SimSnapshot, dt: number, pixel: number): void {
    if (this.teile.length === 0) return;
    const g = s.skater.grind, drauf = g?.strom === true && s.skater.state === 'Grind';
    this.zeit = (this.zeit + dt) % 1000;
    this.an += ((drauf ? 1 : 0) - this.an) * (1 - Math.exp(-dt * 12));
    // Der Strom fließt am Anfang des Großereignisses in die Schienen und versiegt am Ende.
    this.alle.visible = RUMMEL.wahn > 0.35 || RUMMEL.probe;
    const u = this.u;
    u.zeit!.value = this.zeit;
    // Mit „weniger Bewegung“ zucken die Bögen langsam statt zu flackern.
    u.takt!.value = Math.floor(this.zeit * (RUMMEL.ruhig ? TUNING.FX_STROM_ZUCK_RUHIG_HZ : TUNING.FX_STROM_ZUCK_HZ));
    u.weit!.value = TUNING.FX_STROM_BOGEN_M;
    u.an!.value = this.an;
    if (drauf) u.ort!.value = [g.contact.x, g.contact.y, g.contact.z];
    u.px!.value = pixel;
  }

  dispose(): void {
    for (const t of this.teile) { t.geometry.dispose(); t.material.dispose(); }
    this.group.clear();
  }
}
