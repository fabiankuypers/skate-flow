/**
 * src/look/kette.ts: die Bildkette einer Bildwelt mit möglichst wenig Speicherverkehr. Der EffectComposer von postprocessing
 * tauscht zwei gleiche Puffer, also löst jeder einzelne Schritt vierfach geglättete Bilder auf (bei Retina-Auflösung über die
 * Hälfte der ganzen Bildzeit). Hier ist nur das Bild der Welt geglättet (MSAA), alles danach läuft einfach:
 * Welt → Eckenschatten (ecken.ts, halbe Auflösung) → Mischen und Tonemapping → Kantenglättung, Kontrast, Randabdunklung.
 */
import { DepthTexture, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, Uniform, Vector2, Vector3, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { Effect, EffectAttribute, EffectPass, RenderPass, SMAAEffect, SMAAPreset, VignetteEffect } from 'postprocessing';
import { Ecken, Eckenmischer } from './ecken';
import { SoftContrastEffect } from '../render/lib/softContrast';
import { flaeche } from '../render/lib/viewport';
import { Bildschirmwerte, Hochrechnen } from './hochrechnen';
import { LOOK } from './shared';
import { Spiegel } from './spiegel';
import { Zwischenbild } from './zwischenbild';

/** Das schmale Farbformat rundet bei jedem Schreiben ab. Gemessen fehlen danach 0,67 % Rot und Grün und 1,4 % Blau: hier kommen sie zurück. */
class Ausgleich extends Effect {
  constructor(anteil: number) {
    const f = (v: number): string => (1 + v * anteil).toFixed(5);
    super('Ausgleich', `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(inputColor.rgb * vec3(${f(0.0067)}, ${f(0.0067)}, ${f(0.014)}), 1.0); }`);
  }
}

/**
 * Das fertige Bild der Welt in halber Größe mit Mip-Stufen, Tiefe im Alpha: Quelle für Spiegelungen im nächsten Bild (surfaces.ts)
 * und für das Überstrahlen heller Stellen im selben Bild.
 */
class Vorbild {
  readonly ziel: WebGLRenderTarget;
  private readonly szene = new Scene();
  private readonly blick = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stoff: ShaderMaterial;
  private readonly m = new Matrix4();
  private readonly spiegel: Spiegel;
  constructor(b: number, h: number) {
    this.spiegel = new Spiegel(b >> 1, h >> 1);
    this.ziel = new WebGLRenderTarget(b >> 1, h >> 1, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.ziel.texture.name = 'kette:vorbild';
    this.stoff = new ShaderMaterial({
      depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { farbe: { value: null }, tiefe: { value: null }, nf: { value: new Vector2() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D farbe; uniform sampler2D tiefe; uniform vec2 nf; void main() { float d = texture2D( tiefe, vUv ).r; gl_FragColor = vec4( min( texture2D( farbe, vUv ).rgb, vec3( 14.0 ) ), nf.x * nf.y / ( nf.y - d * ( nf.y - nf.x ) ) ); }',
    });
    const q = new Mesh(new PlaneGeometry(2, 2), this.stoff);
    q.frustumCulled = false;
    this.szene.add(q);
  }
  male(gl: WebGLRenderer, welt: WebGLRenderTarget, camera: PerspectiveCamera): void {
    const u = this.stoff.uniforms as Record<string, { value: unknown }>, h = this.ziel.height;
    u.farbe!.value = welt.texture;
    u.tiefe!.value = welt.depthTexture;
    (u.nf!.value as Vector2).set(camera.near, camera.far);
    gl.setRenderTarget(this.ziel);
    gl.render(this.szene, this.blick);
    LOOK.lookVor.value = this.ziel.texture;
    LOOK.lookVorM.value.copy(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    LOOK.lookVorAn.value.set(1, h, camera.projectionMatrix.elements[5]! * 0.5);
    this.spiegel.male(gl, welt, this.ziel, camera);
  }
  setSize(b: number, h: number): void {
    this.ziel.setSize(b >> 1, h >> 1);
    this.spiegel.ziel.setSize(b >> 1, h >> 1);
  }
  dispose(): void {
    this.spiegel.dispose();
    if (LOOK.lookVor.value === this.ziel.texture) { LOOK.lookVor.value = null; LOOK.lookVorAn.value.x = 0; }
    this.ziel.dispose();
    this.stoff.dispose();
  }
}

/**
 * Filmkurve statt neutraler Abbildung: gerade Mitte, weicher Fuß, lange Schulter (Uchimura). Zu einem Drittel nach dem hellsten Kanal, damit
 * kräftige Farben beim Aufhellen nicht umkippen. Davor strahlt Helles leicht über, danach kommt die Farbgebung der Karte (theme.bild).
 */
class Filmton extends Effect {
  constructor() {
    super('Filmton', /* glsl */ `
      uniform float belichtung; uniform sampler2D vor; uniform vec4 bild; uniform vec3 tonS; uniform vec3 tonL; uniform float vorAn;
      vec3 kurve(vec3 x) {
        const float P = 1.0, m = 0.2, l = 0.36;
        float a = bild.x, c = bild.w;
        float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1);
        vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(m + l0, x), w1 = 1.0 - w0 - w2;
        vec3 T = m * pow(max(x, 1e-5) / m, vec3(c)), L = m + a * (x - m), S = P - (P - S1) * exp(-C2 * (x - S0) / P);
        return T * w0 + L * w1 + S * w2;
      }
      vec3 weich(vec2 uv, float lod) {
        vec2 s = vec2(textureSize(vor, int(lod))), p = uv * s - 0.5, f = fract(p); p = (floor(p) + 0.5);
        vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
        vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = w1 / g0 - 1.0, h1 = w3 / g1 + 1.0;
        return g0.y * (g0.x * textureLod(vor, (p + vec2(h0.x, h0.y)) / s, lod).rgb + g1.x * textureLod(vor, (p + vec2(h1.x, h0.y)) / s, lod).rgb)
          + g1.y * (g0.x * textureLod(vor, (p + vec2(h0.x, h1.y)) / s, lod).rgb + g1.x * textureLod(vor, (p + vec2(h1.x, h1.y)) / s, lod).rgb);
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        if (vorAn > 0.5 && bild.z > 0.0) c = mix(c, weich(uv, 2.0) * 0.4 + weich(uv, 4.0) * 0.34 + weich(uv, 5.0) * 0.26, bild.z);
        c *= belichtung;
        float g = max(c.r, max(c.g, c.b));
        c = mix(kurve(c), c * (kurve(vec3(g)).x / max(g, 1e-4)), 0.36);
        float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(mix(vec3(y), c, bild.y), 0.0) * mix(tonS, tonL, smoothstep(0.02, 0.38, y));
        // Gemessen an Filmbildern dieser Tageszeiten: Schatten und untere Mitten tiefer, Lichter bleiben stehen und werden fast weiß statt gelb.
        // Nur blasse Flächen verlieren den Gelbstich, kräftige Farben behalten ihren Ton.
        float h = pow(clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5, 1.0), 0.4545), t = max(0.68 - h, 0.0);
        c *= pow(1.0 - 1.95 * t * t * h / (h + 0.09), 2.2);
        float hoch = max(c.r, max(c.g, c.b)), satt = (hoch - min(c.r, min(c.g, c.b))) / max(hoch, 1e-4);
        c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.03, 1.0, 0.93), 0.33 * smoothstep(0.42, 0.8, h) * (1.0 - smoothstep(0.55, 0.85, satt)));
        outputColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { uniforms: new Map<string, Uniform>([['belichtung', new Uniform(1)], ['vor', new Uniform(null)], ['vorAn', new Uniform(0)], ['bild', new Uniform(LOOK.lookBild.value)], ['tonS', new Uniform(LOOK.lookTonS.value)], ['tonL', new Uniform(LOOK.lookTonL.value)]]) });
  }
  override update(gl: WebGLRenderer): void {
    const u = this.uniforms;
    u.get('belichtung')!.value = gl.toneMappingExposure;
    u.get('vor')!.value = LOOK.lookVor.value;
    u.get('vorAn')!.value = LOOK.lookVorAn.value.x;
    u.get('tonS')!.value = LOOK.lookTonS.value;
    u.get('tonL')!.value = LOOK.lookTonL.value;
  }
}

/** Schärfentiefe der Filmszenen: fokus in Metern, staerke als Zerstreuungskreis im Unendlichen (Anteil der Bildhöhe). Werte je Bild lesbar. */
export interface Tiefe { fokus: number; staerke: number }
const TIEFE_PROBEN = 42, TIEFE_GRENZE = 0.014;
class Schaerfentiefe extends Effect {
  private readonly tiefe: Tiefe;
  constructor(tiefe: Tiefe) {
    super('Schaerfentiefe', /* glsl */ `
      uniform float fokus; uniform float staerke;
      float kreis(const in float z) { return min(abs(1.0 - fokus / z) * staerke, ${TIEFE_GRENZE}); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float z = -getViewZ(depth), eigen = kreis(z), n = 1.0;
        vec3 summe = inputColor.rgb;
        for (int i = 1; i <= ${TIEFE_PROBEN}; i++) {
          float r = sqrt(float(i) / ${TIEFE_PROBEN}.0) * ${TIEFE_GRENZE}, a = float(i) * 2.399963;
          vec2 p = uv + vec2(cos(a) / aspect, sin(a)) * r;
          float zs = -getViewZ(readDepth(p)), c = kreis(zs);
          if (zs > z) c = min(c, eigen * 1.6);
          summe += mix(summe / n, min(texture2D(inputBuffer, p).rgb, vec3(14.0)), smoothstep(r - 0.0014, r + 0.0014, c));
          n += 1.0;
        }
        outputColor = vec4(summe / n, 1.0);
      }`, { attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH, uniforms: new Map([['fokus', new Uniform(tiefe.fokus)], ['staerke', new Uniform(tiefe.staerke)]]) });
    this.tiefe = tiefe;
  }
  override update(): void {
    this.uniforms.get('fokus')!.value = this.tiefe.fokus;
    this.uniforms.get('staerke')!.value = this.tiefe.staerke;
  }
}

export interface KettenStufe {
  readonly msaa: number;
  readonly ao: 'aus' | 'halbLeicht' | 'halb';
  readonly smaa: boolean;
  /** Anteil der Bildpunkte je Achse, mit dem die Welt gerechnet wird. Unter 1 rechnet hochrechnen.ts das fertige Bild auf den Bildschirm hoch. */
  readonly innen?: number;
}

const FUSS = new Vector3();

export class Kette {
  readonly namen: readonly string[];
  readonly ao: Ecken | null = null;
  /** Nur mit Schärfentiefe: Die Ecken müssen vor dem Weichzeichnen im Bild sein. */
  private readonly vorab: EffectPass | null = null;
  private readonly mitte: WebGLRenderTarget | null = null;
  private readonly gl: WebGLRenderer;
  private readonly welt: WebGLRenderTarget;
  private readonly bild: WebGLRenderTarget | null;
  private readonly szene: RenderPass;
  private readonly ton: EffectPass;
  private readonly schluss: EffectPass | null;
  private readonly vorbild: Vorbild | null;
  private readonly hoch: Hochrechnen | null;
  private readonly zwischen: Zwischenbild | null;
  private geprobt = false;
  private anteil: number;
  private readonly kamera: PerspectiveCamera;

  constructor(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, s: KettenStufe) {
    const tiefe = s.ao === 'aus' ? undefined : (scene.userData.tiefe as Tiefe | undefined);
    this.gl = gl;
    this.kamera = camera;
    this.anteil = s.innen ?? 1;
    const { x: b, y: h } = this.masse(flaeche(gl, new Vector2())), filter = { minFilter: LinearFilter, magFilter: LinearFilter, type: HalfFloatType, stencilBuffer: false } as const;
    const namen = ['render'];
    // 4 statt 8 Byte je Punkt: das Bild der Welt braucht kein Alpha, und bei vierfacher Glättung zählt jedes Byte vierfach.
    this.welt = new WebGLRenderTarget(b, h, { ...filter, format: RGBFormat, type: UnsignedInt101111Type, samples: Math.min(s.msaa, gl.capabilities.maxSamples) });
    this.welt.texture.name = 'kette:welt';
    this.vorbild = s.ao === 'aus' ? null : new Vorbild(b, h);
    this.szene = new RenderPass(scene, camera);
    if (s.ao !== 'aus') {
      this.welt.depthTexture = new DepthTexture(b, h, FloatType);
      this.ao = new Ecken(this.welt.depthTexture, b, h, s.ao === 'halbLeicht' ? 6 : 9);
      namen.push('ecken');
    }
    // Ab der mittleren Stufe entsteht das fertige Bild immer neben dem Bildschirm: Daraus kommen die Zwischenbilder.
    const zwischen = this.anteil < 1 || !!this.welt.depthTexture;
    const mischer = this.ao ? [new Eckenmischer(this.ao)] : [], vor = new Ausgleich(0.67), ende: Effect[] = [new SoftContrastEffect(0.06), new VignetteEffect({ offset: 0.32, darkness: 0.34 }), ...(zwischen ? [new Bildschirmwerte()] : [])], ton = new Filmton(), weich = tiefe ? [new Schaerfentiefe(tiefe)] : mischer;
    if (tiefe) {
      this.mitte = new WebGLRenderTarget(b, h, { ...filter, depthBuffer: false });
      this.vorab = new EffectPass(camera, ...mischer);
    }
    if (s.smaa) {
      this.bild = new WebGLRenderTarget(b, h, { ...filter, depthBuffer: false });
      this.bild.texture.name = 'kette:bild';
      this.ton = new EffectPass(camera, ...weich, vor, ton);
      this.schluss = new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM }), ...ende);
      namen.push('tone', 'smaa+finish');
    } else {
      this.bild = this.schluss = null;
      this.ton = new EffectPass(camera, ...weich, vor, ton, ...ende);
      namen.push('tone+finish');
    }
    const alpha = gl.getContext().getContextAttributes()?.alpha ?? false;
    for (const p of [this.szene, this.vorab, this.ton, this.schluss]) {
      if (!p) continue;
      Object.assign(p, { renderer: gl });
      p.setSize(b, h);
      p.initialize(gl, alpha, HalfFloatType);
    }
    if (tiefe && this.welt.depthTexture) this.ton.setDepthTexture(this.welt.depthTexture);
    this.hoch = zwischen ? new Hochrechnen(b, h, this.anteil >= 1) : null;
    this.zwischen = this.hoch && this.welt.depthTexture ? new Zwischenbild(b, h) : null;
    if (this.anteil < 1) namen.push('hochrechnen');
    if (!this.hoch) (this.schluss ?? this.ton).renderToScreen = true;
    this.namen = namen;
  }

  /** Ziel, in das die Welt gezeichnet wird: Wer Shader vorab übersetzt, muss es gesetzt haben, sonst entstehen die falschen. */
  get ziel(): WebGLRenderTarget {
    return this.welt;
  }

  render(dtS: number): void {
    const { gl, welt } = this;
    this.szene.render(gl, welt, null as never, dtS);
    let von = welt;
    this.ao?.render(gl, this.kamera);
    if (this.vorab && this.mitte) {
      this.vorab.render(gl, welt, this.mitte, dtS);
      von = this.mitte;
    }
    this.vorbild?.male(gl, welt, this.kamera);
    this.ton.render(gl, von, (this.bild ?? this.hoch?.klein) as never, dtS);
    if (this.schluss && this.bild) this.schluss.render(gl, this.bild, (this.hoch?.klein ?? null) as never, dtS);
    this.hoch?.male(gl);
    gl.setRenderTarget(null);
    this.zwischen?.merke(this.kamera);
    // Einmal gleich beim ersten Bild (Generalprobe): So entstehen die Shader nicht erst mitten in der Fahrt.
    if (this.zwischen && !this.geprobt) {
      this.geprobt = true;
      this.zwischen.male(gl, this.hoch!.klein.texture, welt.depthTexture!, this.kamera, FUSS);
      gl.setRenderTarget(null);
    }
  }

  /** Statt eines vollen Bildes das letzte passend verschieben. false: Das geht gerade nicht (Schnitt, erstes Bild). */
  verschiebe(): boolean {
    const { gl, hoch, zwischen: z, welt } = this;
    if (!hoch || !z || !welt.depthTexture || !z.geht(this.kamera)) return false;
    const f = LOOK.lookFigur.value;
    z.male(gl, hoch.klein.texture, welt.depthTexture, this.kamera, FUSS.set(f.x, f.y, f.z));
    hoch.male(gl, z.ziel.texture);
    gl.setRenderTarget(null);
    return true;
  }

  /** Größe des gerechneten Bildes zu einer Größe auf dem Bildschirm. */
  masse(v: Vector2): Vector2 {
    return this.anteil < 1 ? v.multiplyScalar(this.anteil).round() : v;
  }

  /** Größe auf dem Bildschirm in echten Bildpunkten, dazu der Anteil, mit dem gerechnet wird. */
  setSize(breite: number, hoehe: number, innen = this.anteil): void {
    this.anteil = innen;
    const { x: b, y: h } = this.masse(new Vector2(breite, hoehe));
    if (this.welt.width === b && this.welt.height === h) return;
    this.welt.setSize(b, h);
    this.bild?.setSize(b, h);
    this.mitte?.setSize(b, h);
    this.vorbild?.setSize(b, h);
    this.hoch?.klein.setSize(b, h);
    this.zwischen?.setSize(b, h);
    for (const p of [this.szene, this.ao, this.vorab, this.ton, this.schluss]) p?.setSize(b, h);
  }

  dispose(): void {
    for (const p of [this.szene, this.ao, this.vorab, this.ton, this.schluss]) p?.dispose();
    this.vorbild?.dispose();
    this.hoch?.dispose();
    this.zwischen?.dispose();
    this.welt.depthTexture?.dispose();
    this.welt.dispose();
    this.bild?.dispose();
    this.mitte?.dispose();
  }
}
