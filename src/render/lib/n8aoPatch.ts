/**
 * src/render/lib/n8aoPatch.ts (render track): two fixes to the vendored N8AO pass (REQ-REN-04),
 * applied from src/render/post.ts without touching node_modules.
 *
 * 1. Transparency off. N8AO turns `transparencyAware` on by itself whenever the scene holds any
 *    transparent material (our decals, the water, the MacGuffin beacon). That costs two extra scene
 *    renders a frame (plus a shadow map re-render each) and five scene traversals. Decals sit flush on
 *    opaque surfaces, so AO from the depth underneath is right: we switch the auto detect off.
 * 2. Denoise shader. The poisson denoise samples tDiffuse and sceneDepth with implicit derivatives
 *    inside its sample loop. D3D (ANGLE on Windows) warns X3595 ("gradient instruction used in a loop
 *    with varying iteration") and three prints that as a THREE.WebGLProgram warning on every load.
 *    The targets have no mipmaps, so an explicit LOD 0 fetch is the same value without the warning.
 *    N8AO rebuilds the denoise materials when its quality or depth type changes, so post.ts calls
 *    patchN8aoPass every frame; a patched material is skipped by its marker.
 * 3. AO floor (polish round 2). The compositer darkens by pow(ao, intensity), which reaches 0 in any
 *    crease or wall foot, and on the Street's shade faces it multiplied already dark pixels to pure
 *    black. The patched compositer lerps that toward 1 by RPOST_AO_FLOOR (shared uniform, read live):
 *    contact shadows stay, but occlusion can never take more than (1 - floor) of the light.
 */

import { Vector2, Vector4 } from 'three';

/** Marker userData key on a denoise material that already has the explicit-LOD samples. */
export const N8AO_PATCHED = 'codeSkaterLod0';

/** The loop fetches that need an explicit LOD (exact text in n8ao 2.0.1). */
const LOOP_FETCHES: readonly (readonly [string, string])[] = [
  ['texture2D(tDiffuse, uv + offset)', 'textureLod(tDiffuse, uv + offset, 0.0)'],
  ['texture2D(sceneDepth, uv + offset)', 'textureLod(sceneDepth, uv + offset, 0.0)'],
];

/** The compositer lines the AO floor rewrites (exact text in n8ao 2.0.1). */
const AO_FLOOR_EDITS: readonly (readonly [string, string])[] = [
  ['uniform float intensity;', 'uniform float intensity;\nuniform float codeSkaterAoFloor;'],
  ['float finalAo = pow(texel.r, intensity);', 'float finalAo = mix(pow(texel.r, intensity), 1.0, codeSkaterAoFloor);'],
];

/**
 * Farbiger Rückwurf: Ecken zwischen farbigen Flächen verdunkeln in ihrer eigenen Farbe statt grau (Jimenez u. a. 2016, hier über den
 * Farbton des fertigen Bildes genähert). Nur, wenn die Zeile im Shader steht; ohne sie bleibt alles beim Alten.
 */
const BOUNCE_EDIT = ['mix(sceneTexel.rgb, aoApplied, 1.0 - finalAo)', 'sceneTexel.rgb * pow(vec3(finalAo), 1.12 - 0.5 * sceneTexel.rgb / max(max(sceneTexel.r, sceneTexel.g), max(sceneTexel.b, 1e-4)))'] as const;

/**
 * Kontaktschatten zur Sonne: Vom Bildpunkt aus wenige kurze Schritte Richtung Sonne im Tiefenbild. Schließt die letzten Zentimeter unter
 * Rollen, Schuhen, Pfosten und Bordsteinen, für die eine Schattenkarte zu grob ist. Läuft im Mischer mit, der Tiefe und Normale schon hat.
 */
export const KONTAKT_SONNE: { value: Vector4 } = { value: new Vector4(0, 1, 0, 0) };
export const KONTAKT_BILD: { value: Vector2 } = { value: new Vector2(1, 1) };
const KONTAKT_EDITS: readonly (readonly [string, string])[] = [
  ['#include <dithering_pars_fragment>', `#include <dithering_pars_fragment>
    uniform vec4 kontaktSonne; uniform vec2 kontaktBild;
    float sonnenKontakt(vec3 p, vec3 n) {
      float fern = -p.z, nl = dot(n, kontaktSonne.xyz);
      if (fern > 24.0 || nl < 0.06 || kontaktSonne.w <= 0.0) return 1.0;
      vec3 q = p + n * (0.004 + 0.0011 * fern);
      float weite = 0.16 + 0.012 * fern, treffer = 0.0;
      for (int i = 1; i <= 8; i++) {
        float t = float(i) / 8.0;
        vec3 s = q + kontaktSonne.xyz * weite * t * (0.4 + 0.6 * t);
        vec2 u = kontaktBild * s.xy / -s.z * 0.5 + 0.5;
        float d = getWorldPos(textureLod(sceneDepth, u, 0.0).x, u).z - s.z;
        treffer = max(treffer, smoothstep(0.003 + 0.0006 * fern, 0.012 + 0.0012 * fern, d) * (1.0 - smoothstep(0.09, 0.16, d)) * (1.0 - t * t * 0.75));
      }
      return 1.0 - kontaktSonne.w * treffer * smoothstep(0.06, 0.2, nl) * (1.0 - smoothstep(14.0, 24.0, fern));
    }`],
  ['vec3 normal = computeNormal(getWorldPos(depth, vUv), vUv);', 'vec3 normal = computeNormal(worldPos, vUv);\n        kontakt = sonnenKontakt(worldPos, normal);'],
  ['vec4 sceneTexel = texture2D(sceneDiffuse, vUv);', 'vec4 sceneTexel = texture2D(sceneDiffuse, vUv);\n        float kontakt = 1.0;'],
  ['float finalAo = mix(pow(texel.r, intensity), 1.0, codeSkaterAoFloor);', 'float finalAo = mix(pow(texel.r, intensity), 1.0, codeSkaterAoFloor) * kontakt;'],
];

/** Aus der halben Auflösung zurück ins volle Bild reichen die vier nächsten Proben statt neun: Davor glätten schon zwei Durchgänge. Spart zehn Zugriffe je Bildpunkt. */
const VIER_PROBEN: readonly (readonly [string, string])[] = [
  ['for(float x = -1.0; x <= 1.0; x++)', 'for(float x = 0.0; x <= 1.0; x++)'],
  ['for(float y = -1.0; y <= 1.0; y++)', 'for(float y = 0.0; y <= 1.0; y++)'],
  ['(vUv * resolution * 0.5) + offset', '(vUv * resolution * 0.5) - 0.5 + offset'],
];

/** The live AO floor every patched compositer reads (post.ts writes TUNING.RPOST_AO_FLOOR into it each frame). */
export const AO_FLOOR_UNIFORM: { value: number } = { value: 0 };

/** Rewrite the compositer so finalAo = mix(pow(ao, intensity), 1, floor). Returns the input unchanged if the text is not there. */
export function patchCompositerShader(fragmentShader: string): string {
  if (fragmentShader.includes('codeSkaterAoFloor')) return fragmentShader;
  if (!AO_FLOOR_EDITS.every(([from]) => fragmentShader.includes(from))) return fragmentShader;
  let out = fragmentShader;
  for (const [from, to] of AO_FLOOR_EDITS) out = out.replace(from, to);
  out = out.split(BOUNCE_EDIT[0]).join(BOUNCE_EDIT[1]);
  if (VIER_PROBEN.every(([from]) => out.includes(from))) for (const [from, to] of VIER_PROBEN) out = out.replace(from, to);
  if (KONTAKT_EDITS.every(([from]) => out.includes(from))) for (const [from, to] of KONTAKT_EDITS) out = out.replace(from, to);
  return out;
}

/** Rewrite the denoise loop's texture fetches to explicit LOD 0 (idempotent). */
export function patchDenoiseShader(fragmentShader: string): string {
  let out = fragmentShader;
  for (const [from, to] of LOOP_FETCHES) out = out.split(from).join(to);
  return out;
}

interface PatchableMaterial {
  fragmentShader: string;
  needsUpdate: boolean;
  userData: Record<string, unknown>;
  uniforms?: Record<string, { value: unknown }>;
}

/** The parts of N8AOPostPass this patch touches (duck-typed: the vendor types do not declare them). */
export interface PatchableN8ao {
  configuration: { transparencyAware: boolean };
  autoDetectTransparency?: boolean;
  standardDenoiseMaterial?: PatchableMaterial | null;
  neuralDenoiseMaterial?: PatchableMaterial | null;
  effectCompositerQuad?: { material: PatchableMaterial } | null;
}

/** Turn the auto transparency pass off for good (call once after construction). */
export function disableN8aoTransparency(pass: PatchableN8ao): void {
  pass.autoDetectTransparency = false;
  // Setting the value through the configuration proxy also frees the transparency targets when it
  // was on; the explicit flag above covers the case where it was already false (no proxy change).
  pass.configuration.transparencyAware = false;
  pass.autoDetectTransparency = false;
}

/** Patch any denoise material that is not patched yet. Returns how many were patched this call. */
export function patchN8aoPass(pass: PatchableN8ao): number {
  let n = 0;
  for (const m of [pass.standardDenoiseMaterial, pass.neuralDenoiseMaterial]) {
    if (!m || m.userData[N8AO_PATCHED] === true) continue;
    const next = patchDenoiseShader(m.fragmentShader);
    if (next !== m.fragmentShader) {
      m.fragmentShader = next;
      m.needsUpdate = true;
    }
    m.userData[N8AO_PATCHED] = true;
    n += 1;
  }
  const c = pass.effectCompositerQuad?.material;
  if (c && c.userData[N8AO_PATCHED] !== true) {
    const next = patchCompositerShader(c.fragmentShader);
    if (next !== c.fragmentShader) {
      c.fragmentShader = next;
      if (c.uniforms) Object.assign(c.uniforms, { codeSkaterAoFloor: AO_FLOOR_UNIFORM, kontaktSonne: KONTAKT_SONNE, kontaktBild: KONTAKT_BILD });
      c.needsUpdate = true;
    }
    c.userData[N8AO_PATCHED] = true;
    n += 1;
  }
  return n;
}
