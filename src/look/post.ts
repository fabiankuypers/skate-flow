/**
 * src/look/post.ts: Bildausgabe einer Bildwelt. Kantenglättung im Puffer (MSAA, wegen Drähten und Blättern), kleiner
 * Eckenschatten, neutrales Tonemapping, zarte Randabdunklung. Kein Bloom, kein Farbsaum, keine Sättigungskur.
 * Die Durchgänge selbst stehen in kette.ts.
 */

import { Vector2, type PerspectiveCamera, type Scene, type WebGLRenderTarget } from 'three';
import type { Ecken } from './ecken';
import { flaeche } from '../render/lib/viewport';
import type { GameRenderer, PostChain, QualitySettings } from '../render/types';
import { Kette, type KettenStufe } from './kette';
import { prepareLook, type LookLevel } from './scene';
import { LOOK } from './shared';
import { TEMPO } from './zwischenbild';

export interface LookPostChain extends PostChain {
  readonly passNames: readonly string[];
  /** Schatten in Ecken, zum Vergleichen abschaltbar. */
  readonly ecken: Ecken | null;
  readonly ziel: WebGLRenderTarget;
}

/** Kontaktschatten höchstens in halber Auflösung: Voll kostet auf Retina ein Drittel der Bildzeit mehr und ist im Bildvergleich nicht zu sehen. */
export function kettenStufe(q: Pick<QualitySettings, 'id' | 'ao' | 'smaa' | 'innen'>): KettenStufe {
  return { msaa: q.id === 'low' ? 2 : 4, ao: !q.ao ? 'aus' : q.id === 'med' ? 'halbLeicht' : 'halb', smaa: q.smaa, innen: q.innen ?? 1 };
}

export function createLookPost(renderer: GameRenderer, scene: Scene, camera: PerspectiveCamera, look: LookLevel): LookPostChain {
  const gl = renderer.renderer, size = new Vector2();
  // Auf dem regelmäßigen Fliesenraster kostet die zusätzliche Kantensuche mehrere Millisekunden.
  // Nur bei echter doppelter Pixeldichte und vier MSAA-Proben entfällt sie. Filme behalten den zweiten Pass.
  const stufeFuer = (q: QualitySettings): KettenStufe => {
    const s = kettenStufe(q);
    return look.theme.msaaRetina && !scene.userData.tiefe && gl.getPixelRatio() * (q.innen ?? 1) >= 1.5 && Math.min(gl.capabilities.maxSamples, s.msaa) >= 4
      ? { ...s, smaa: false } : s;
  };
  let qualitaet = renderer.quality;
  let stufe = stufeFuer(qualitaet), kette = new Kette(gl, scene, camera, stufe);
  const bau = (s: KettenStufe): void => {
    if (s.msaa === stufe.msaa && s.ao === stufe.ao && s.smaa === stufe.smaa && (s.innen ?? 1) < 1 === (stufe.innen ?? 1) < 1) { stufe = s; return; }
    stufe = s;
    kette.dispose();
    kette = new Kette(gl, scene, camera, s);
  };
  // Zugang für tools/leistung.mjs, im fertigen Bau nicht enthalten.
  // Gesetzt wird er bei jedem Bild: Ein verspätet fertiges Menübild zeigte sonst auf seine schon abgebaute Szene.
  const werk = import.meta.env.DEV && typeof window !== 'undefined' ? { gl, scene, camera, look, LOOK, TEMPO, bau, get stufe() { return stufe; }, get kette() { return kette; } } : null;

  let seitVoll = 0;

  return {
    get passNames() {
      return kette.namen;
    },
    get ecken() {
      return kette.ao;
    },
    get ziel() {
      return kette.ziel;
    },
    render(dtS) {
      if (werk) (window as { __werk?: unknown }).__werk = werk;
      const takt = TEMPO.fest || TEMPO.takt;
      if (TEMPO.darf && takt > 1 && dtS > 0 && look.prepared && ++seitVoll < takt && kette.verschiebe()) { LOOK.lookTime.value += dtS; return; }
      seitVoll = 0;
      LOOK.lookView.value.copy(kette.masse(flaeche(gl, size)));
      LOOK.lookTime.value += dtS;
      prepareLook(gl, scene, camera, look, qualitaet.id !== 'low');
      gl.toneMappingExposure = look.theme.exposure * (look.theme.bild?.tag ?? 1);
      kette.render(dtS);
    },
    setQuality(q) { qualitaet = q; bau(stufeFuer(q)); },
    setGlowing: () => undefined,
    setSize() {
      bau(stufeFuer(qualitaet));
      flaeche(gl, size);
      kette.setSize(size.x, size.y, stufe.innen);
    },
    dispose() {
      kette.dispose();
      look.bake?.dispose();
      look.laternen?.ziel.dispose();
      look.laternen = null;
    },
  };
}
