/**
 * src/look/scene.ts: die Naht zum Spiel. levelView baut damit die stehende Map einer Bildwelt, post ruft prepareLook einmal
 * vor dem ersten Bild: Schattenbild einfrieren, indirektes Licht backen. Danach kostet die Map keine Schattenpässe mehr.
 */

import { BufferAttribute, BufferGeometry, DepthFormat, DepthTexture, LessEqualCompare, LinearFilter, Mesh, PCFShadowMap, RedFormat, UnsignedShortType, Vector3, WebGLRenderTarget, type Camera, type Group, type Material, type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three';
import type { BuiltLevel, LevelMeshPart } from '../levels/types';
import { Kit } from './kit';
import type { LookLightRig } from './lighting';
import { adoptMovers } from './movers';
import { ankleiden } from './ankleiden';
import { dressRails } from './rails';
import { LOOK } from './shared';
import { gemalteBilder } from './art';
import { createLookMaterials, lookBilddateien, lookTexturesReady, type LookId, type LookMaterialSet } from './surfaces';
import { applyTheme, type CutRect, type LookTheme } from './theme';
import { Buehne, type Leben } from './weit/leben';
import { rummelAuf } from './weit/spektakel';
import { bakeVolume, type VolumeBake } from './volume';

export interface LookLevel {
  readonly theme: LookTheme;
  readonly materials: LookMaterialSet;
  readonly statics: Mesh[];
  readonly min: Vector3;
  readonly max: Vector3;
  /** Bereich des Sonnenschattens: mit der weiten Welt. */
  readonly schattenMin: Vector3;
  readonly schattenMax: Vector3;
  bake: VolumeBake | null;
  readonly leben: Leben | null;
  prepared: boolean;
  frame: number;
  readonly lamps: Kit['lamps'];
  readonly staticSet: ReadonlySet<Object3D>;
}

const sets = new Map<string, LookMaterialSet>();
/** Materialien je Bildwelt bleiben über Neustarts erhalten (Shader und Texturen sind teuer). */
export function lookMaterials(theme: LookTheme): LookMaterialSet {
  let s = sets.get(theme.id);
  if (!s) {
    s = createLookMaterials(theme.surfaces);
    sets.set(theme.id, s);
  }
  return s;
}

/**
 * Kartenwechsel: gibt den Grafikspeicher aller Bilder frei, die keine der genannten Bildwelten braucht (je Karte 400 bis 700 MB).
 * Materialien und Shader bleiben. Die Bilder selbst bleiben als Datei im Speicher, three lädt sie beim nächsten Gebrauch von selbst wieder hoch.
 */
export function raeumeLook(behalten: ReadonlySet<string>): void {
  const gebraucht = new Set<Texture>();
  for (const [id, s] of sets) {
    if (behalten.has(id)) for (const t of s.bilder()) gebraucht.add(t);
    else s.setEnvironment(null, 1);
  }
  for (const liste of [lookBilddateien(), gemalteBilder()]) for (const t of liste) if (!gebraucht.has(t)) t.dispose();
}

/** Beim Abbau einer Karte: Bilder freigeben, die sie für sich gemalt hat (Plakate, Rechnung, Funken). Gemeinsame Bilder bleiben. */
export function eigeneBilderWeg(group: Object3D): void {
  const gemeinsam = new Set<unknown>([...lookBilddateien(), ...gemalteBilder(), ...Object.values(LOOK).map((u) => u.value as unknown)]);
  group.traverse((o) => {
    for (const m of [(o as Mesh).material ?? []].flat() as (Material & { uniforms?: Record<string, { value: unknown }> })[]) {
      for (const w of [...Object.values(m) as unknown[], ...Object.values(m.uniforms ?? {}).map((u) => u.value)]) {
        const t = w as Texture | null | undefined;
        if (t?.isTexture && !(t as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !gemeinsam.has(t)) t.dispose();
      }
    }
  });
}

/** Bilder einer Welt nach und nach auf den Grafikchip laden, damit das laufende Bild dabei nicht stehen bleibt. */
async function ladeHoch(gl: WebGLRenderer, look: LookLevel): Promise<void> {
  let seit = performance.now();
  for (const t of look.materials.bilder()) {
    gl.initTexture(t);
    if (performance.now() - seit < 6) continue;
    await new Promise((r) => setTimeout(r, 0));
    seit = performance.now();
  }
}

export function lookIdFor(theme: LookTheme, part: LevelMeshPart): LookId {
  if (part.role === 'rail') return 'rail';
  if (part.role === 'coping') return 'coping';
  const m = theme.level[part.material];
  if (!m) return theme.fallback;
  return part.role === 'surface' ? m.surface : m.wall;
}

const EPS = 0.015;
/** Dreiecke entfernen, die ganz in einem Ausschnitt liegen und in seine Richtung zeigen. */
export function cutFaces(g: BufferGeometry, cuts: readonly CutRect[]): void {
  const idx = g.index;
  if (!idx || cuts.length === 0) return;
  const pos = g.getAttribute('position'), nrm = g.getAttribute('normal');
  const keep: number[] = [];
  const inside = (c: CutRect, i: number): boolean => {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = c.facing === 'north' ? -nrm.getZ(i) : c.facing === 'south' ? nrm.getZ(i) : c.facing === 'east' ? nrm.getX(i) : c.facing === 'west' ? -nrm.getX(i) : nrm.getY(i);
    if (n < 0.9) return false;
    const [plane, a, b] = c.facing === 'up' ? [y, x, z] : c.facing === 'north' || c.facing === 'south' ? [z, x, y] : [x, z, y];
    return Math.abs(plane - c.at) < EPS && a > c.a[0] - EPS && a < c.a[1] + EPS && b > c.b[0] - EPS && b < c.b[1] + EPS;
  };
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (!cuts.some((r) => inside(r, a) && inside(r, b) && inside(r, c))) keep.push(a, b, c);
  }
  if (keep.length < idx.count) g.setIndex(new BufferAttribute(pos.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1));
}

/** Die ganze stehende Map einer Bildwelt in group bauen. */
export function buildLookLevel(built: BuiltLevel, theme: LookTheme, group: Group, own: { geometries: BufferGeometry[] }, merge: (g: readonly BufferGeometry[]) => BufferGeometry[]): LookLevel {
  const materials = lookMaterials(theme);
  const statics: Mesh[] = [];
  const cuts = theme.cuts(built);
  const by = new Map<LookId, BufferGeometry[]>();
  for (const part of built.parts) {
    if (part.material === 'boundary') continue;
    const id = lookIdFor(theme, part);
    const list = by.get(id);
    if (list) list.push(part.geometry);
    else by.set(id, [part.geometry]);
  }
  for (const [id, geoms] of by) {
    for (const g of merge(geoms)) {
      cutFaces(g, cuts);
      own.geometries.push(g);
      const m = new Mesh(g, materials.get(id));
      m.name = `level:${id}`;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      statics.push(m);
    }
  }
  const kit = new Kit();
  dressRails(kit, built);
  ankleiden(kit, built, theme);
  const before = group.children.length;
  kit.build(group, materials, own);
  for (const c of group.children.slice(before)) statics.push(c as Mesh);
  // Bewegtes bleibt unsichtbar, bis Schatten und Licht der stehenden Map gebacken sind.
  let leben: Leben | null = null;
  if (theme.leben) {
    const b = new Buehne(materials, own);
    theme.leben(b);
    rummelAuf(b, built);
    leben = b.fertig();
    leben.group.visible = false;
    group.add(leben.group);
  }
  const s = built.def.size, [y0, y1] = theme.heights ?? [-0.9, 21];
  const w = theme.schatten;
  const look: LookLevel = { leben, theme, materials, statics, schattenMin: w ? new Vector3(w[0], y0, w[1]) : new Vector3(-9, y0, -9), schattenMax: w ? new Vector3(w[2], w[4], w[3]) : new Vector3(s.x + 9, y1, s.z + 9), min: new Vector3(-9, y0, -9), max: new Vector3(s.x + 9, y1, s.z + 9), bake: null, prepared: false, frame: 0, lamps: kit.lamps, staticSet: new Set<Object3D>(statics) };
  group.userData.look = look;
  return look;
}

export function lookOf(scene: Object3D): LookLevel | null {
  for (const c of scene.children) if (c.userData.look) return c.userData.look as LookLevel;
  return null;
}

/** Vor dem Vorwärmen (compileAsync) aufrufen, wenn Fahrer und Sammelstücke in der Szene sind: wartet auf die Bilder und spart das zweite Übersetzen. */
export async function warmLook(scene: Object3D, gl: WebGLRenderer, warten = true): Promise<void> {
  const look = lookOf(scene);
  if (!look) return;
  adoptMovers(scene, look.staticSet);
  if (warten) await lookTexturesReady();
  await ladeHoch(gl, look);
}

/**
 * three hängt an jedes Schattenbild ein Farbbild gleicher Größe, das niemand liest (bei 8192 Punkten 268 MB). Das Sonnenbild
 * wird nur einmal gezeichnet, danach kann das Farbbild weg. Vorher aushängen, sonst behält der Rahmen den Speicher.
 */
function farbbildWeg(gl: WebGLRenderer, map: WebGLRenderTarget | null): void {
  const farbe = map?.depthTexture ? (gl.properties.get(map.texture) as { __webglTexture?: WebGLTexture }).__webglTexture : undefined;
  if (!map || !farbe) return;
  const c = gl.getContext(), prev = gl.getRenderTarget();
  gl.setRenderTarget(map);
  c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, null, 0);
  gl.setRenderTarget(prev);
  c.deleteTexture(farbe);
}

/**
 * Schattenbild der stehenden Welt mit 16 statt 32 Bit Tiefe: halbiert 268 MB. Auf gut 200 m Tiefe sind das 4 mm je Stufe, der Abstand
 * gegen Selbstschatten beträgt ein Vielfaches davon. Sonst genau so, wie three es in WebGLShadowMap anlegt.
 */
function sonnenBild(gl: WebGLRenderer, breite: number, hoehe: number): WebGLRenderTarget {
  const g = Math.min(gl.capabilities.maxTextureSize, Math.max(breite, hoehe)), b = Math.min(breite, g), h = Math.min(hoehe, g);
  const map = new WebGLRenderTarget(b, h, { format: RedFormat, depthTexture: new DepthTexture(b, h, UnsignedShortType) }), t = map.depthTexture as DepthTexture;
  t.name = 'sun.shadowMap';
  t.format = DepthFormat;
  t.compareFunction = LessEqualCompare;
  t.minFilter = t.magFilter = LinearFilter;
  return map;
}

/** Einmal je Szene vor dem ersten Bild. Braucht das Lichtpaar aus lighting.ts in derselben Szene. */
export function prepareLook(gl: WebGLRenderer, scene: Scene, camera: Camera, look: LookLevel): void {
  // Figuren laden nach: alle halbe Sekunde nachsehen.
  if (look.frame++ % 30 === 0) adoptMovers(scene, look.staticSet);
  look.leben?.update(LOOK.lookTime.value);
  if (look.prepared) {
    // Jedes Bild neu: Die Generalprobe in app/session.ts merkt sich die Sichtbarkeit von vor dem Backen und stellt sie danach zurück.
    if (look.leben) look.leben.group.visible = true;
    return;
  }
  look.prepared = true;
  applyTheme(look.theme);
  const rig = scene.children.map((c) => c.userData.lookLight as LookLightRig | undefined).find((r) => r !== undefined);
  const root = scene.children.find((c) => c.userData.look === look) as Group;
  scene.updateMatrixWorld(true);
  if (rig) {
    const pad = 16;
    rig.fit(look.schattenMin.clone().sub(new Vector3(pad, 0, pad)), look.schattenMax.clone().add(new Vector3(pad, 4, pad)));
    const movers: Object3D[] = [];
    scene.traverse((o) => {
      if (o.castShadow && !(o as { isLight?: boolean }).isLight && !look.staticSet.has(o)) {
        movers.push(o);
        o.castShadow = false;
      }
    });
    rig.sun.shadow.autoUpdate = false;
    rig.sun.shadow.needsUpdate = true;
    if (!rig.sun.shadow.map && gl.shadowMap.type === PCFShadowMap) rig.sun.shadow.map = sonnenBild(gl, rig.sun.shadow.mapSize.x, rig.sun.shadow.mapSize.y);
    const tiny = new WebGLRenderTarget(8, 8);
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(tiny);
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    tiny.dispose();
    rig.sun.shadow.needsUpdate = false;
    farbbildWeg(gl, rig.sun.shadow.map as WebGLRenderTarget | null);
    for (const m of look.statics) m.castShadow = false;
    for (const m of movers) m.castShadow = true;
  }
  look.bake = bakeVolume(gl, root, look.theme, rig?.sunDir ?? LOOK.lookSunDir.value, look.min, look.max, look.lamps);
  if (look.leben) look.leben.group.visible = true;
}
