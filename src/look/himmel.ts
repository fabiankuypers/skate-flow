/** src/look/himmel.ts: Himmelsfoto einer Karte laden, bevor Himmel und Umgebungslicht entstehen (levels/registry.ts wartet darauf). */
import { LinearFilter, NoColorSpace, RepeatWrapping, Texture } from 'three';
import type { EnvironmentPreset } from '../levels/types';
import type { HimmelId } from './himmelData';
import { lookThemeFor } from './theme';
import { holeBild } from '../render/holen';

const bilder = new Map<HimmelId, HTMLImageElement>();

export async function ladeHimmelFuer(environment: EnvironmentPreset): Promise<void> {
  const id = lookThemeFor(environment)?.sky.foto;
  if (!id || bilder.has(id) || typeof WebGL2RenderingContext === 'undefined') return;
  try {
    const b = await holeBild(`${import.meta.env?.BASE_URL ?? './'}himmel/${id}.jpg`);
    await b.decode();
    bilder.set(id, b);
  } catch {
    // Ohne Foto bleibt der gerechnete Himmel.
    console.warn(`look: Himmel fehlt: ${id}`);
  }
}

/** Frisches Bild für die Grafikkarte: Wer es holt, gibt es nach dem Backen wieder frei. */
export function himmelBild(id: HimmelId | undefined): Texture | null {
  const b = id ? bilder.get(id) : undefined;
  if (!b) return null;
  const t = new Texture(b);
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
