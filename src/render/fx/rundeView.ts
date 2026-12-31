/**
 * src/render/fx/rundeView.ts: die Runde der Karte im Bild. Lichtperlen auf jeder Station: Zur nächsten laufen sie in Fahrtrichtung voraus,
 * geschaffte bleiben hell und wandern im Takt, nach einer ganzen Runde leuchtet alles regenbogenbunt. Über der nächsten Station wippt
 * ein großer Pfeil, den man auch von weit weg sieht. Zwei Zeichenaufrufe.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Points, ShaderMaterial, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';
import type { SimEvent } from '../../core/events';
import { TUNING } from '../../core/tuning';
import type { SimSnapshot, Vec3 } from '../../core/types';
import type { BuiltLevel } from '../../levels/types';
import { stationsOrt, weltOf, type Station } from '../../levels/weit/runde';
import { RUMMEL } from '../../look/weit/rummel';

const FARBE: Readonly<Record<string, string>> = {
  arroyo: '#ffb347', kohPhangan: '#7fe9ff', canggu: '#ffd84a', sriThanu: '#ffcf8a', laternenbucht: '#ffb84a', ubud: '#9dff6a', uluwatu: '#ffe6b8', regenbogen: '#ffffff',
  kronenturm: '#ffd86a', oper: '#ffc24d', westside: '#2ff9fb', stahlwerk: '#ff8a3a', galleria: '#ff6fc8', northside: '#35d6d0',
};
const PERLE_M = 1.5, PUNKTE_MAX = 6;

/** Die Spur einer Station: Leine, Flugbahn oder Sprungbogen, in Fahrtrichtung. */
function spur(built: BuiltLevel, s: Station): Vec3[] {
  const r = s.rail ? built.rails.find((e) => e.id === s.rail) : undefined;
  if (r) return s.rueckwaerts ? [...r.points].reverse() : [...r.points];
  const o = stationsOrt(built, s), l = built.def.launchers?.find((e) => e.id === s.id), out: Vec3[] = [];
  if (l) {
    const g = TUNING.F_SCHLEUDER_G, vy = Math.sqrt(2 * g * Math.max(0.5, l.apex - l.y)), t = vy / g + Math.sqrt((2 * Math.max(0.1, l.apex - l.to.y)) / g);
    for (let i = 0; i <= 60; i++) { const q = i / 60; out.push({ x: o.x + (l.to.x - o.x) * q, y: l.y + vy * q * t - (g / 2) * (q * t) ** 2, z: o.z + (l.to.z - o.z) * q }); }
    return out;
  }
  const tor = built.def.tore?.find((e) => e.id === s.id);
  if (tor) {
    for (let i = 0; i <= 32; i++) { const q = i / 32, h = Math.max(tor.ein.y, tor.aus.y) + 8; out.push({ x: tor.ein.x + (tor.aus.x - tor.ein.x) * q, y: tor.ein.y + (tor.aus.y - tor.ein.y) * q + (h - Math.max(tor.ein.y, tor.aus.y)) * 4 * q * (1 - q) + 1.8, z: tor.ein.z + (tor.aus.z - tor.ein.z) * q }); }
    return out;
  }
  for (let i = 0; i <= 14; i++) { const q = i / 14; out.push({ x: o.x + 14 * q, y: o.y + 0.6 + 6 * q * (1 - q), z: o.z }); }
  return out;
}

function pfeilBild(farbe: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!, v = x.createLinearGradient(0, 20, 0, 236);
  v.addColorStop(0, '#ffffff');
  v.addColorStop(0.5, farbe);
  x.beginPath();
  for (const [a, b] of [[88, 26], [168, 26], [168, 118], [222, 118], [128, 232], [34, 118], [88, 118]] as const) x.lineTo(a, b);
  x.closePath();
  x.lineJoin = 'round';
  x.lineWidth = 26;
  x.strokeStyle = '#17140f';
  x.stroke();
  x.fillStyle = v;
  x.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export class RundeView {
  readonly group = new Group();
  private readonly punkte: Points<BufferGeometry, ShaderMaterial> | null = null;
  private readonly pfeil: Sprite | null = null;
  private readonly bild: CanvasTexture | null = null;
  private readonly orte: readonly Vec3[] = [];
  /** Je Station: Helligkeit und Art (0 aus, 1 nächste, 2 geschafft), weich nachgeführt. */
  private readonly hell = new Float32Array(PUNKTE_MAX);
  private readonly ziel = new Float32Array(PUNKTE_MAX);
  private readonly blitz = new Float32Array(PUNKTE_MAX);
  private zeit = 0;
  private bunt = 0;

  constructor(built: BuiltLevel) {
    this.group.name = 'runde';
    const st = built.def.welt ? weltOf(built.def.id)?.stationen ?? [] : [];
    if (st.length === 0) return;
    const p: number[] = [], w: number[] = [];
    st.forEach((s, n) => {
      const pts = spur(built, s);
      let l = 0, next = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!, d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        while (next <= l + d) {
          const t = (next - l) / (d || 1);
          p.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 0.3, a.z + (b.z - a.z) * t);
          w.push(n, next);
          next += PERLE_M;
        }
        l += d;
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('wo', new BufferAttribute(new Float32Array(w), 2));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending,
      uniforms: { farbe: { value: new Color(FARBE[built.def.id] ?? '#ffd23f') }, hell: { value: this.hell }, art: { value: this.ziel }, blitz: { value: this.blitz }, zeit: { value: 0 }, takt: { value: 0 }, puls: { value: 0 }, bunt: { value: 0 }, px: { value: 900 } },
      vertexShader: `
attribute vec2 wo; varying vec3 vF; uniform vec3 farbe; uniform float hell[${PUNKTE_MAX}]; uniform float art[${PUNKTE_MAX}]; uniform float blitz[${PUNKTE_MAX}];
uniform float zeit; uniform float takt; uniform float puls; uniform float bunt; uniform float px;
void main() {
  int n = int( wo.x + 0.5 ); float h = hell[ n ], a = art[ n ], s = wo.y;
  float lauf = pow( 0.5 + 0.5 * cos( ( s * 0.055 - zeit * 0.9 ) * 6.2832 ), 7.0 );
  float welle = 0.55 + 0.45 * cos( ( s * 0.04 - takt * 0.5 ) * 6.2832 );
  float v = h * ( a > 1.5 ? 0.5 + 0.8 * welle : 0.1 + 1.25 * lauf );
  float front = exp( - pow( ( s - blitz[ n ] * 190.0 ) / 14.0, 2.0 ) ) * step( blitz[ n ], 1.0 ) * 2.2;
  v += front;
  vec3 regen = 0.55 + 0.45 * cos( 6.2832 * ( s * 0.02 - zeit * 0.25 + vec3( 0.0, 0.33, 0.67 ) ) );
  vF = mix( farbe, regen * 1.25, bunt ) * v * ( 1.0 + 0.35 * puls );
  vec4 q = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * q;
  gl_PointSize = v < 0.02 ? 0.0 : clamp( px * ( 0.34 + 0.3 * front ) / max( 0.5, - q.z ), 2.2, 46.0 );
}`,
      fragmentShader: 'varying vec3 vF; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; float k = max( 0.0, 1.0 - r ); gl_FragColor = vec4( vF * ( k * k * 0.8 + smoothstep( 0.45, 0.2, r ) ), 1.0 ); }',
    });
    this.punkte = new Points(g, m);
    this.punkte.frustumCulled = false;
    this.punkte.renderOrder = 9;
    this.orte = st.map((s) => stationsOrt(built, s));
    this.bild = pfeilBild(FARBE[built.def.id] ?? '#ffd23f');
    this.pfeil = new Sprite(new SpriteMaterial({ map: this.bild, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    this.pfeil.center.set(0.5, 0);
    this.pfeil.renderOrder = 29;
    this.blitz.fill(9);
    this.group.add(this.punkte, this.pfeil);
  }

  onEvent(e: SimEvent): void {
    if (e.type === 'runStart') { this.bunt = 0; this.blitz.fill(9); }
    else if (e.type === 'station') this.blitz[e.index] = 0;
    else if (e.type === 'runde') { this.bunt = 1; this.blitz.fill(0); }
  }

  update(s: SimSnapshot, dt: number, pixel: number): void {
    const { punkte, pfeil } = this, r = s.runde;
    if (!punkte || !pfeil) return;
    this.zeit += dt;
    this.bunt = Math.max(0, this.bunt - dt / TUNING.F_WAHN_S);
    const u = punkte.material.uniforms, alle = this.bunt > 0;
    this.orte.forEach((_, i) => {
      const fertig = alle || (r !== undefined && (r.maske & (1 << i)) !== 0), dran = r?.naechste === i;
      this.ziel[i] = fertig ? 2 : 1;
      this.hell[i]! += ((fertig ? 1 : dran ? 0.9 : 0) - this.hell[i]!) * (1 - Math.exp(-dt * 3));
      this.blitz[i]! += dt / 1.6;
    });
    u.zeit!.value = this.zeit % 1000;
    u.takt!.value = RUMMEL.takt % 1000;
    u.puls!.value = RUMMEL.schlag;
    u.bunt!.value = Math.min(1, this.bunt * 4);
    u.px!.value = pixel;
    const o = r ? this.orte[r.naechste] : undefined, k = s.skater.pos;
    pfeil.visible = o !== undefined && s.skater.state !== 'RunEnd';
    if (!o) return;
    const d = Math.hypot(o.x - k.x, o.y - k.y, o.z - k.z), g = Math.max(1.5, Math.min(11, d * 0.055));
    pfeil.position.set(o.x, o.y + 2.6 + d * 0.012 + (0.5 + 0.5 * Math.sin(this.zeit * 4.2)) * g * 0.35, o.z);
    pfeil.scale.set(g, g, 1);
    pfeil.material.opacity = Math.max(0, Math.min(1, (d - 7) / 8)) * 0.92;
  }

  dispose(): void {
    this.punkte?.geometry.dispose();
    this.punkte?.material.dispose();
    this.pfeil?.material.dispose();
    this.bild?.dispose();
    this.group.clear();
  }
}
