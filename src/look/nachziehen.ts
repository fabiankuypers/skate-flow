/**
 * src/look/nachziehen.ts: Große Bilder, die erst mitten im Lauf ankommen, auf den Grafikchip bringen, ohne dass es ruckelt. Ausgepackt wird im
 * Hintergrund, hochgeladen in Streifen, einer je Bild. Erst wenn alles oben ist, löst das große Bild seine kleine Fassung ab.
 *
 * Die Streifen sind vorher zugeschnitten: Aus dem ganzen Bild geladen, schickt Chrome für jeden Streifen alle 17 MB und wartet, bis dafür Platz ist
 * (unter Last 100 bis 250 ms je Bild, 31.12.2026).
 */
import type { WebGLRenderer } from 'three';
import { gepackt } from '../render/holen';
import { nachzuege, type Nachzug } from './surfaces';

const STREIFEN = 256;
let dran: { readonly n: Nachzug; readonly streifen: readonly ImageBitmap[]; dran: number } | null = null, packtAus = false;

/** Einmal je Bild, vor dem Zeichnen. */
export function zieheNach(gl: WebGLRenderer): void {
  if (!dran) {
    const n = packtAus ? undefined : nachzuege.shift();
    if (!n) return;
    packtAus = true;
    const datei = gepackt.get(n.t.image as object);
    void (datei ? createImageBitmap(datei, { imageOrientation: n.t.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : Promise.reject(new Error('leer')))
      .then(async (bild) => {
        const wahl = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
        const streifen = await Promise.all(Array.from({ length: Math.ceil(bild.height / STREIFEN) }, (_, i) => createImageBitmap(bild, 0, i * STREIFEN, bild.width, Math.min(STREIFEN, bild.height - i * STREIFEN), wahl)));
        bild.close();
        dran = { n, streifen, dran: -1 };
      }).catch(() => n.fertig()).finally(() => { packtAus = false; });
    return;
  }
  const { n: { t, fertig }, streifen } = dran, i = dran.dran++;
  if (i < 0) {
    // Nur den Platz anlegen; die Punkte kommen in den nächsten Bildern.
    t.source.dataReady = false;
    gl.initTexture(t);
    t.source.dataReady = true;
    return;
  }
  const c = gl.getContext() as WebGL2RenderingContext, s = streifen[i];
  // Von Hand: copyTextureToTexture fragt bei jedem Aufruf den Zustand der Grafikkarte ab und wartet darauf.
  gl.state.activeTexture(c.TEXTURE0);
  gl.state.bindTexture(c.TEXTURE_2D, (gl.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture);
  if (s) c.texSubImage2D(c.TEXTURE_2D, 0, 0, i * STREIFEN, c.RGBA, c.UNSIGNED_BYTE, s);
  else c.generateMipmap(c.TEXTURE_2D);
  gl.state.unbindTexture();
  if (s) { s.close(); return; }
  dran = null;
  fertig();
}
