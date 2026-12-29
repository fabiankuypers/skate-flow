/**
 * src/render/fx/overlays.ts (fx track): full-screen overlay quads that need no camera transform.
 * The vertex shader writes clip space directly (gl_Position = position), depth test off,
 * frustum culling off, so they draw over the scene from any camera and pass through the render
 * track's post chain like any scene object (the white flash blooms, as SPEC section 10 wants).
 * - flash: one colour, alpha 1 -> 0 over a duration (MacGuffin white).
 * - speed lines: a thin flickering streak band in the outer fifth of the frame, strength 0..1
 *   (REQ-FX-02 / REQ-CAM-04); never over the skater.
 * - slow-mo look: letterbox bars, a light cool vignette and a slow horizontal sweep while 900ms
 *   Inference is held.
 */

import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, NormalBlending, ShaderMaterial, type IUniform } from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FLASH_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    if (uAlpha <= 0.002) discard;
    gl_FragColor = vec4(uColor, uAlpha);
  }
`;

const SPEED_FRAG = /* glsl */ `
  uniform float uStrength;
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    if (uStrength <= 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    p.x *= uAspect;
    float r = length(p);
    // Only the outer fifth of the frame carries lines; the centre stays clean.
    float radial = smoothstep(1.05, 1.6, r);
    if (radial <= 0.001) discard;
    float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
    float sectors = 32.0;
    float s = ang * sectors;
    float id = floor(s);
    float h = hash(id);
    // Per-line flicker: a line is on for a few frames at a time.
    if (hash(id + floor(uTime * 14.0)) > 0.55) discard;
    float k = fract(s);
    float width = 0.015 + 0.03 * h;
    float line = smoothstep(0.5 - width, 0.5, k) * smoothstep(0.5 + width, 0.5, k);
    float along = fract(r * 3.0 - uTime * (9.0 + 6.0 * h) + h * 9.0);
    float dash = smoothstep(0.2, 0.45, along) * smoothstep(1.0, 0.75, along);
    float a = line * dash * radial * uStrength * (0.5 + 0.5 * h);
    if (a <= 0.003) discard;
    gl_FragColor = vec4(vec3(1.0, 0.98, 0.92), a);
  }
`;

const SLOWMO_FRAG = /* glsl */ `
  uniform float uStrength;
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  void main() {
    if (uStrength <= 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    p.x *= uAspect;
    float r = length(p);
    // Light cool vignette (0.25 max), real black letterbox bars, a slow 3 px sweep band.
    float vig = smoothstep(0.5, 1.5, r) * 0.25;
    float bar = smoothstep(0.86, 0.9, abs(p.y));
    float sweepY = fract(uTime * 0.4);
    float sweep = smoothstep(0.004, 0.0, abs(vUv.y - sweepY)) * 0.06;
    vec3 cold = vec3(0.35, 0.6, 1.0);
    vec3 rgb = mix(cold, vec3(0.0), bar);
    rgb = mix(rgb, vec3(1.0), sweep * 8.0 * (1.0 - bar));
    float a = uStrength * max(vig + sweep, bar * 0.9);
    if (a <= 0.003) discard;
    gl_FragColor = vec4(rgb, a);
  }
`;

/** Kinobild in der Zeitlupe eines Raums: Balken fahren weich herein, warme Ränder. Nichts blinkt. */
const KINO_FRAG = /* glsl */ `
  uniform float uStrength;
  uniform float uAspect;
  varying vec2 vUv;
  void main() {
    if (uStrength <= 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float kante = 1.0 - 0.17 * uStrength, bar = smoothstep(kante - 0.004, kante, abs(p.y));
    float vig = smoothstep(0.75, 1.9, length(vec2(p.x * uAspect * 0.8, p.y))) * 0.38 * uStrength;
    gl_FragColor = vec4(mix(vec3(0.10, 0.035, 0.0), vec3(0.012, 0.01, 0.01), bar), max(vig, bar));
  }
`;

function quad(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.boundingSphere = null;
  return g;
}

function overlayMesh(material: ShaderMaterial, order: number): Mesh {
  const m = new Mesh(quad(), material);
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
}

export class ScreenFlash {
  readonly mesh: Mesh;
  private readonly uColor: IUniform<Color>;
  private readonly uAlpha: IUniform<number>;
  private readonly material: ShaderMaterial;
  private t = -1;
  private durationS = 0;
  private peak = 1;

  constructor() {
    this.uColor = { value: new Color('#ffffff') };
    this.uAlpha = { value: 0 };
    this.material = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FLASH_FRAG, uniforms: { uColor: this.uColor, uAlpha: this.uAlpha },
      transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
    });
    this.mesh = overlayMesh(this.material, 1002);
  }

  /** Start a flash; a new flash replaces the running one. */
  fire(hex: string, durationS: number, peakAlpha: number): void {
    this.uColor.value.set(hex);
    this.durationS = Math.max(1e-3, durationS);
    this.peak = peakAlpha;
    this.t = 0;
    this.uAlpha.value = peakAlpha;
  }

  get active(): boolean {
    return this.t >= 0;
  }

  get alpha(): number {
    return this.uAlpha.value;
  }

  /** Seconds left, 0 when idle. */
  get remainingS(): number {
    return this.t < 0 ? 0 : Math.max(0, this.durationS - this.t);
  }

  update(dtS: number): void {
    if (this.t < 0) return;
    this.t += dtS;
    const u = this.t / this.durationS;
    if (u >= 1) {
      this.t = -1;
      this.uAlpha.value = 0;
      return;
    }
    // Snappy: full for the first fifth, then a quadratic tail.
    const k = u < 0.2 ? 1 : 1 - (u - 0.2) / 0.8;
    this.uAlpha.value = this.peak * k * k;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/** A strength-driven overlay (speed lines, slow-mo look) that eases toward a target. */
export class StrengthOverlay {
  readonly mesh: Mesh;
  private readonly uStrength: IUniform<number>;
  private readonly uTime: IUniform<number>;
  private readonly uAspect: IUniform<number>;
  private readonly material: ShaderMaterial;

  constructor(kind: 'speedLines' | 'slowMo' | 'kino') {
    this.uStrength = { value: 0 };
    this.uTime = { value: 0 };
    this.uAspect = { value: 16 / 9 };
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: kind === 'speedLines' ? SPEED_FRAG : kind === 'kino' ? KINO_FRAG : SLOWMO_FRAG,
      uniforms: { uStrength: this.uStrength, uTime: this.uTime, uAspect: this.uAspect },
      transparent: true, depthTest: false, depthWrite: false,
      blending: kind === 'speedLines' ? AdditiveBlending : NormalBlending,
    });
    this.mesh = overlayMesh(this.material, kind === 'speedLines' ? 1000 : 1001);
  }

  get strength(): number {
    return this.uStrength.value;
  }

  /** Move strength toward target at 1 / fadeS per second; advance the shader clock. */
  update(dtS: number, target: number, fadeS: number, aspect: number): void {
    const step = dtS / Math.max(1e-3, fadeS);
    const s = this.uStrength.value;
    const d = target - s;
    this.uStrength.value = Math.abs(d) <= step ? target : s + Math.sign(d) * step;
    this.uTime.value += dtS;
    this.uAspect.value = aspect;
    this.mesh.visible = this.uStrength.value > 0.002;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
