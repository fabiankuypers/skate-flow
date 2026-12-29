/**
 * src/look/kette.ts: die Bildkette einer Bildwelt mit möglichst wenig Speicherverkehr. Der EffectComposer von postprocessing
 * tauscht zwei gleiche Puffer, also löst jeder einzelne Schritt vierfach geglättete Bilder auf (bei Retina-Auflösung über die
 * Hälfte der ganzen Bildzeit). Hier ist nur das Bild der Welt geglättet (MSAA), alles danach läuft einfach:
 * Welt → Kontaktschatten (N8AO, ohne seine zwei Umkopien) → Tonemapping → Kantenglättung, Kontrast, Randabdunklung.
 */
import { DepthTexture, FloatType, HalfFloatType, LinearFilter, RGBFormat, UnsignedInt101111Type, Uniform, Vector2, WebGLRenderTarget, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { Effect, EffectAttribute, EffectPass, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { disableN8aoTransparency, patchN8aoPass, type PatchableN8ao } from '../render/lib/n8aoPatch';
import { SoftContrastEffect } from '../render/lib/softContrast';

/** Das schmale Farbformat rundet bei jedem Schreiben ab. Gemessen fehlen danach 0,67 % Rot und Grün und 1,4 % Blau: hier kommen sie zurück. */
class Ausgleich extends Effect {
  constructor(anteil: number) {
    const f = (v: number): string => (1 + v * anteil).toFixed(5);
    super('Ausgleich', `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(inputColor.rgb * vec3(${f(0.0067)}, ${f(0.0067)}, ${f(0.014)}), 1.0); }`);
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
  readonly ao: 'aus' | 'halbLeicht' | 'halb' | 'voll';
  readonly smaa: boolean;
}

/** Was wir von N8AO brauchen, ohne es zu verändern. */
interface AoInnen {
  outputTargetInternal: WebGLRenderTarget;
  copyQuad: { render(gl: WebGLRenderer): void };
}

export class Kette {
  readonly namen: readonly string[];
  readonly ao: N8AOPostPass | null = null;
  private readonly gl: WebGLRenderer;
  private readonly welt: WebGLRenderTarget;
  private readonly bild: WebGLRenderTarget | null;
  private readonly szene: RenderPass;
  private readonly ton: EffectPass;
  private readonly schluss: EffectPass | null;

  constructor(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, s: KettenStufe) {
    const tiefe = s.ao === 'aus' ? undefined : (scene.userData.tiefe as Tiefe | undefined);
    this.gl = gl;
    const { x: b, y: h } = gl.getDrawingBufferSize(new Vector2()), filter = { minFilter: LinearFilter, magFilter: LinearFilter, type: HalfFloatType, stencilBuffer: false } as const;
    const namen = ['render'];
    // 4 statt 8 Byte je Punkt: das Bild der Welt braucht kein Alpha, und bei vierfacher Glättung zählt jedes Byte vierfach.
    this.welt = new WebGLRenderTarget(b, h, { ...filter, format: RGBFormat, type: UnsignedInt101111Type, samples: Math.min(s.msaa, gl.capabilities.maxSamples) });
    this.welt.texture.name = 'kette:welt';
    this.szene = new RenderPass(scene, camera);
    if (s.ao !== 'aus') {
      this.welt.depthTexture = new DepthTexture(b, h, FloatType);
      const ao = new N8AOPostPass(scene, camera, b, h), c = ao.configuration;
      c.aoRadius = 0.75;
      c.distanceFalloff = 0.6;
      c.intensity = 2.2;
      c.gammaCorrection = false;
      c.halfRes = s.ao !== 'voll';
      ao.setQualityMode(s.ao === 'halbLeicht' ? 'Low' : 'Medium');
      disableN8aoTransparency(ao as unknown as PatchableN8ao);
      patchN8aoPass(ao as unknown as PatchableN8ao);
      ao.setDepthTexture(this.welt.depthTexture);
      // N8AO kopiert sein fertiges Bild noch einmal um. Wir lesen es direkt dort, wo es entsteht.
      (ao as unknown as AoInnen).copyQuad.render = () => undefined;
      this.ao = ao;
      namen.push('n8ao');
    }
    const vor = new Ausgleich(this.ao ? 1 : 0.67), ende: Effect[] = [new SoftContrastEffect(0.06), new VignetteEffect({ offset: 0.32, darkness: 0.34 })], ton = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), weich = tiefe ? [new Schaerfentiefe(tiefe)] : [];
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
    for (const p of [this.szene, this.ton, this.schluss]) {
      if (!p) continue;
      Object.assign(p, { renderer: gl });
      p.setSize(b, h);
      p.initialize(gl, alpha, HalfFloatType);
    }
    if (tiefe && this.welt.depthTexture) this.ton.setDepthTexture(this.welt.depthTexture);
    (this.schluss ?? this.ton).renderToScreen = true;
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
    if (this.ao) {
      patchN8aoPass(this.ao as unknown as PatchableN8ao);
      this.ao.render(gl, welt, welt);
      von = (this.ao as unknown as AoInnen).outputTargetInternal;
    }
    this.ton.render(gl, von, this.bild as never, dtS);
    if (this.schluss && this.bild) this.schluss.render(gl, this.bild, null as never, dtS);
    gl.setRenderTarget(null);
  }

  /** Größe in echten Bildpunkten. */
  setSize(b: number, h: number): void {
    if (this.welt.width === b && this.welt.height === h) return;
    this.welt.setSize(b, h);
    this.bild?.setSize(b, h);
    for (const p of [this.szene, this.ao, this.ton, this.schluss]) p?.setSize(b, h);
  }

  dispose(): void {
    for (const p of [this.szene, this.ao, this.ton, this.schluss]) p?.dispose();
    this.welt.depthTexture?.dispose();
    this.welt.dispose();
    this.bild?.dispose();
  }
}
