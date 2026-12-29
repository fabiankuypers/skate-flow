/**
 * src/look/post.ts: Bildausgabe einer Bildwelt. Kantenglättung im Puffer (MSAA, wegen Drähten und Blättern), kleiner
 * Kontaktschatten (N8AO), neutrales Tonemapping, zarte Randabdunklung. Kein Bloom, kein Farbsaum, keine Sättigungskur.
 * Die Durchgänge selbst stehen in kette.ts.
 */

import { Vector2, type PerspectiveCamera, type Scene, type WebGLRenderTarget } from 'three';
import type { N8AOPostPass } from 'n8ao';
import type { GameRenderer, PostChain, QualitySettings } from '../render/types';
import { Kette, type KettenStufe } from './kette';
import { prepareLook, type LookLevel } from './scene';
import { LOOK } from './shared';

export interface LookPostChain extends PostChain {
  readonly passNames: readonly string[];
  readonly n8aoPass: N8AOPostPass | null;
  readonly ziel: WebGLRenderTarget;
}

/** Kontaktschatten höchstens in halber Auflösung: Voll kostet auf Retina ein Drittel der Bildzeit mehr und ist im Bildvergleich nicht zu sehen. */
export function kettenStufe(q: Pick<QualitySettings, 'id' | 'ao' | 'smaa'>): KettenStufe {
  return { msaa: q.id === 'low' ? 2 : 4, ao: !q.ao ? 'aus' : q.id === 'med' ? 'halbLeicht' : 'halb', smaa: q.smaa };
}

export function createLookPost(renderer: GameRenderer, scene: Scene, camera: PerspectiveCamera, look: LookLevel): LookPostChain {
  const gl = renderer.renderer, size = new Vector2();
  // Auf dem regelmäßigen Fliesenraster kostet die zusätzliche Kantensuche mehrere Millisekunden.
  // Nur bei echter doppelter Pixeldichte und vier MSAA-Proben entfällt sie. Filme behalten den zweiten Pass.
  const stufeFuer = (q: QualitySettings): KettenStufe => {
    const s = kettenStufe(q);
    return look.theme.msaaRetina && !scene.userData.tiefe && gl.getPixelRatio() >= 2 && Math.min(gl.capabilities.maxSamples, s.msaa) >= 4
      ? { ...s, smaa: false } : s;
  };
  let qualitaet = renderer.quality;
  let stufe = stufeFuer(qualitaet), kette = new Kette(gl, scene, camera, stufe);
  const bau = (s: KettenStufe): void => {
    if (s.msaa === stufe.msaa && s.ao === stufe.ao && s.smaa === stufe.smaa) return;
    stufe = s;
    kette.dispose();
    kette = new Kette(gl, scene, camera, s);
  };
  // Zugang für tools/leistung.mjs, im fertigen Bau nicht enthalten.
  if (import.meta.env.DEV && typeof window !== 'undefined') Object.assign(window, { __werk: { gl, scene, camera, look, bau, get stufe() { return stufe; }, get kette() { return kette; } } });

  return {
    get passNames() {
      return kette.namen;
    },
    get n8aoPass() {
      return kette.ao;
    },
    get ziel() {
      return kette.ziel;
    },
    render(dtS) {
      gl.getDrawingBufferSize(size);
      LOOK.lookView.value.copy(size);
      LOOK.lookTime.value += dtS;
      prepareLook(gl, scene, camera, look);
      gl.toneMappingExposure = look.theme.exposure;
      kette.render(dtS);
    },
    setQuality(q) { qualitaet = q; bau(stufeFuer(q)); },
    setGlowing: () => undefined,
    setSize() {
      bau(stufeFuer(qualitaet));
      gl.getDrawingBufferSize(size);
      kette.setSize(size.x, size.y);
    },
    dispose() {
      kette.dispose();
      look.bake?.dispose();
    },
  };
}
