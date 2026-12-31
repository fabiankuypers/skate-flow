/**
 * src/look/scene.ts: die Naht zum Spiel. levelView baut damit die stehende Map einer Bildwelt, post ruft prepareLook einmal
 * vor dem ersten Bild: Schattenbild einfrieren, indirektes Licht backen. Danach kostet die Map keine Schattenpässe mehr.
 */

import { BufferAttribute, BufferGeometry, DepthFormat, DepthTexture, LessEqualCompare, LinearFilter, Mesh, PCFShadowMap, RedFormat, UnsignedShortType, Vector3, WebGLRenderTarget, type Camera, type Group, type Material, type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three';
import { TUNING } from '../core/tuning';
import type { BuiltLevel, LevelMeshPart } from '../levels/types';
import { Kit, type P3 } from './kit';
import { weitOf } from '../levels/weit/basis';
import type { LookLightRig } from './lighting';
import { adoptMovers } from './movers';
import { ankleiden } from './ankleiden';
import { dressRails } from './rails';
import { laternenBacken, laternenZeigen, type Laternen } from './laternen';
import { nachtlicht } from './nachtlicht';
import { LOOK } from './shared';
import { gemalteBilder } from './art';
import { createLookMaterials, lookBilddateien, nimmKleine, type LookId, type LookMaterialSet } from './surfaces';
import { applyTheme, haltTheme, type CutRect, type LookTheme } from './theme';
import { halme, type Halme } from './weit/halme';
import { streu, type Streu } from './weit/streu';
import { zieheNach } from './nachziehen';
import { beginneWelt, gepackt, weltDa } from '../render/holen';
import { Buehne, type Leben } from './weit/leben';
import { rummelAuf } from './weit/spektakel';
import { Sammler, type Sammelgut } from './sammler';
import { bakeVolume, warmBacken, type Aussen, type VolumeBake } from './volume';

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
  /** Schatten der Nachtlampen, nur nachts. */
  laternen: Laternen | null;
  readonly leben: Leben | null;
  readonly halme: Halme | null;
  readonly streu: Streu | null;
  prepared: boolean;
  frame: number;
  sonne?: LookLightRig;
  readonly lamps: Kit['lamps'];
  /** Formen, die mit der Karte wieder verschwinden. */
  readonly eigen: { geometries: BufferGeometry[] };
  /** Lichtfeld des Außengebiets, nur bei weiten Karten. */
  readonly aussen: Aussen | null;
  readonly staticSet: Set<Object3D>;
  /** Pflanzen und Gegenstände, danach das Kleinzeug am Boden: viele Felder in wenigen Aufträgen, sobald Schatten und Licht gebacken sind. */
  sammler?: readonly [Sammler, Sammler];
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

/**
 * Bilder einer Welt nach und nach auf den Grafikchip laden, damit das laufende Bild dabei nicht stehen bleibt. Ausgepackt werden sie im
 * Hintergrund, sechs im Voraus: Auf dem Hauptfaden kostete das über eine Sekunde je Karte. Behalten wird nur die gepackte Datei.
 */
async function ladeHoch(gl: WebGLRenderer, look: LookLevel): Promise<void> {
  const offen = [...look.materials.bilder()].filter((t) => (gl.properties.get(t) as { __version?: number }).__version !== t.version);
  const auspacken = async (t: Texture | undefined): Promise<ImageBitmap | null> => {
    const datei = t && gepackt.get(t.image as object ?? t);
    if (!datei || typeof createImageBitmap === 'undefined') return null;
    try { return await createImageBitmap(datei, { imageOrientation: t.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return null; }
  };
  const voraus = offen.slice(0, 6).map(auspacken);
  let seit = performance.now();
  for (const [i, t] of offen.entries()) {
    const b = await voraus[i], bild = t.image as unknown;
    voraus.push(auspacken(offen[i + 6]));
    if (b) t.image = b;
    gl.initTexture(t);
    if (b) { t.image = bild; b.close(); }
    if (performance.now() - seit < 6) continue;
    await new Promise((r) => setTimeout(r, 0));
    seit = performance.now();
  }
}

export function lookIdFor(theme: LookTheme, part: LevelMeshPart): LookId {
  if (part.role === 'rail') return 'rail';
  if (part.role === 'coping') return 'coping';
  const eigen = part.role === 'surface' ? theme.belag?.[part.surfaceId] : undefined;
  if (eigen) return eigen;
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

/**
 * Grundflächen weichen im Tiefenbild ein kleines Stück hinter ihre Verkleidung zurück. Verputz, Läufer und Platten liegen oft genau auf
 * Wand oder Boden, beide Bilder wechselten sich dann in der Fahrt flimmernd ab (dev/flimmern.ts). Verschoben wird nichts, so bleibt jede Fuge zu.
 */
function zurueck(m: Mesh, id: LookId): void {
  const q = /slope|rolle/i.test(id) ? 1 : /wall/i.test(id) ? 3 : 2;
  let an = false;
  m.onBeforeRender = (_r, _s, _c, _g, stoff) => { if ((an = !stoff.polygonOffset)) { stoff.polygonOffset = true; stoff.polygonOffsetFactor = q * 0.5; stoff.polygonOffsetUnits = q * 4; } };
  m.onAfterRender = (_r, _s, _c, _g, stoff) => { if (an) { stoff.polygonOffset = false; stoff.polygonOffsetFactor = stoff.polygonOffsetUnits = 0; } };
}

/** Bei Nacht und Dämmerung tragen die Lampen das Bild, am Mittag gehen sie im Sonnenlicht unter. */
const lampenAus = (kit: Kit, theme: LookTheme, min: P3, max: P3, n?: number): Kit['lamps'] => (theme.lampen === 0 ? [] : kit.leuchten(theme.lampen ?? (theme.sky.sterne ? 1 : 0.6), min, max, n));

/** Die ganze stehende Map einer Bildwelt in group bauen. */
export function buildLookLevel(built: BuiltLevel, theme: LookTheme, group: Group, own: { geometries: BufferGeometry[] }, merge: (g: readonly BufferGeometry[]) => BufferGeometry[]): LookLevel {
  beginneWelt(theme.id);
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
      zurueck(m, id);
    }
  }
  const kit = new Kit();
  kit.fensterLicht = theme.fensterLicht ?? 0;
  kit.nacht = !!theme.istNacht;
  for (const l of by.values()) for (const g of l) kit.boden.dazu(g.getAttribute('position').array, g.index?.array ?? null);
  for (const p of built.def.posts ?? []) kit.fuss.push([p.pos.x, p.pos.y, p.pos.z, 0.17, 0.17, 0, 0.6, 0.24]);
  dressRails(kit, built);
  kit.kontakt = true;
  ankleiden(kit, built, theme);
  const before = group.children.length;
  kit.build(group, materials, own);
  for (const c of group.children.slice(before)) statics.push(c as Mesh);
  const rasen = halme(group, statics.filter((m) => /(^|:)(grass|rasen)$/.test((m.material as Material).name) && m.geometry.getAttribute('color')), kit.boden, built.def.size, own);
  const klein = streu(group, statics, kit.boden, built.def.environment, built.def.size, own);
  for (const m of [...(rasen?.netze ?? []), ...(klein?.netze ?? [])]) statics.push(m);
  // Bewegtes bleibt unsichtbar, bis Schatten und Licht der stehenden Map gebacken sind.
  let leben: Leben | null = null;
  if (theme.leben) {
    const b = new Buehne(materials, own, theme.stoffe ?? null);
    b.nacht = !!theme.istNacht;
    theme.leben(b);
    rummelAuf(b, built);
    leben = b.fertig();
    leben.group.visible = false;
    group.add(leben.group);
  }
  const s = built.def.size, [y0, y1] = theme.heights ?? [-0.9, 21];
  const w = theme.schatten;
  const [bx, bz, tx, tz] = theme.lichtraum ?? [-9, -9, s.x + 9, s.z + 9];
  // Weite Karten: Dächer, Türme und Felsen ringsum bekommen ein eigenes, gröberes Lichtfeld samt ihrer Lampen
  const fern = theme.lichtraum ? undefined : weitOf(built.def)?.primitives.flatMap((p) => (p.kind === 'box' && p.material !== 'boundary' ? [p] : []));
  let aussen: Aussen | null = null;
  if (fern && fern.length > 0) {
    const von: P3 = [Math.min(bx, ...fern.map((p) => p.rect.x0 - 10)), y0, Math.min(bz, ...fern.map((p) => p.rect.z0 - 10))], bis: P3 = [Math.max(tx, ...fern.map((p) => p.rect.x1 + 10)), Math.max(y1, ...fern.map((p) => p.y0 + p.height + 9)), Math.max(tz, ...fern.map((p) => p.rect.z1 + 10))];
    aussen = { min: new Vector3(...von), max: new Vector3(...bis), lamps: [...kit.lamps, ...lampenAus(kit, theme, von, bis, 1100), ...(theme.sky.sterne ? nachtlicht(kit.boden, bis[0], bis[2], (theme.nachtlicht ?? 1) * TUNING.NACHT_LAMPEN_KRAFT, theme.nachtzonen, von[0], von[2]) : [])] };
  }
  const look: LookLevel = { eigen: own, leben, halme: rasen, streu: klein, theme, materials, statics, schattenMin: w ? new Vector3(w[0], y0, w[1]) : new Vector3(-9, y0, -9), schattenMax: w ? new Vector3(w[2], w[4], w[3]) : new Vector3(s.x + 9, y1, s.z + 9), min: new Vector3(bx, y0, bz), max: new Vector3(tx, y1, tz), bake: null, laternen: null, aussen, prepared: false, frame: 0, lamps: [...kit.lamps, ...lampenAus(kit, theme, [bx - 6, y0 - 2, bz - 6], [tx + 6, y1 + 4, tz + 6]), ...(theme.sky.sterne ? nachtlicht(kit.boden, s.x, s.z, (theme.nachtlicht ?? 1) * TUNING.NACHT_LAMPEN_KRAFT, theme.nachtzonen) : [])], staticSet: new Set<Object3D>(statics) };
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
  warmBacken(gl);
  // Ohne die Formen fehlten ihre Schatten im gebackenen Licht: Darauf wartet auch das Menü, aber nicht ewig.
  const zuspaet = warten ? setTimeout(() => nimmKleine(look.theme.id), TUNING.KLEINE_BILDER_NACH_MS) : 0;
  await Promise.race([weltDa(look.theme.id, warten), new Promise((r) => setTimeout(r, warten ? 60_000 : 5000))]);
  clearTimeout(zuspaet);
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

/** Wie deutlich Wolkenschatten über eine Karte ziehen. Hallen und Abendstadt haben keine. */
const WOLKEN: Partial<Record<string, number>> = { arroyo: 1, northside: 1, canggu: 0.9, ubud: 0.9, sriThanu: 0.9, laternenbucht: 0.8, uluwatu: 1, kohPhangan: 0.7, oper: 0.8, kronenturm: 0.7 };

/** Einmal je Szene vor dem ersten Bild. Braucht das Lichtpaar aus lighting.ts in derselben Szene. */
export function prepareLook(gl: WebGLRenderer, scene: Scene, camera: Camera, look: LookLevel, fein = true): void {
  // Figuren laden nach: alle halbe Sekunde überall nachsehen. Was die Figur neu in die Hand oder auf den Leib bekommt, sofort: Sonst baut der erste
  // Auftritt ein Programm ohne Kartenlicht und eine halbe Sekunde später das richtige, beide Male steht das Spiel bis zu 0,6 s.
  if (look.frame++ % 30 === 0) adoptMovers(scene, look.staticSet);
  else for (const c of scene.children) if (c.name === 'skater') adoptMovers(c, look.staticSet);
  look.leben?.update(LOOK.lookTime.value);
  if (look.prepared) zieheNach(gl);
  if (look.sonne) {
    // Wolkenschatten (chunks.ts): Stärke und Zeit reisen in den Schattenwerten des Lichtpaars mit, so gelten sie für jeden Stoff.
    look.sonne.sun.shadow.intensity = 1 - (look.theme.sky.sterne ? 0 : (WOLKEN[look.theme.id] ?? 0) * TUNING.WOLKEN_SCHATTEN);
    look.sonne.mover.shadow.intensity = 1 + LOOK.lookTime.value;
  }
  if (look.prepared) {
    haltTheme(look.theme);
    look.bake?.zeigen();
    laternenZeigen(look.laternen);
    look.halme?.zeige(camera, fein);
    look.sammler?.[0].zeige(camera);
    look.sammler?.[1].zeige(camera, fein);
    if (look.streu?.saum) look.streu.saum.visible = fein;
    // Jedes Bild neu: Die Generalprobe in app/session.ts merkt sich die Sichtbarkeit von vor dem Backen und stellt sie danach zurück.
    if (look.leben) look.leben.group.visible = true;
    return;
  }
  look.prepared = true;
  applyTheme(look.theme);
  const rig = scene.children.map((c) => c.userData.lookLight as LookLightRig | undefined).find((r) => r !== undefined);
  const root = scene.children.find((c) => c.userData.look === look) as Group;
  scene.updateMatrixWorld(true);
  if (rig) look.sonne = rig;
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
    // Zuschauer werfen einen stehenden Schatten: nur für dieses eine Bild in der Szene
    const stehend: Mesh[] = [];
    look.leben?.group.traverse((o) => { if (o.userData.nurSchatten) stehend.push(o as Mesh); });
    for (const o of stehend) { root.add(o); o.visible = o.castShadow = true; }
    rig.sun.shadow.autoUpdate = false;
    rig.sun.shadow.needsUpdate = true;
    if (!rig.sun.shadow.map && gl.shadowMap.type === PCFShadowMap) rig.sun.shadow.map = sonnenBild(gl, rig.sun.shadow.mapSize.x, rig.sun.shadow.mapSize.y);
    const tiny = new WebGLRenderTarget(8, 8);
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(tiny);
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    tiny.dispose();
    if (look.theme.sky.sterne) look.laternen = laternenBacken(gl, root, new Set<Object3D>([...look.statics.filter((m) => m.castShadow), ...stehend]), look.lamps, look.min, look.max);
    laternenZeigen(look.laternen);
    for (const o of stehend) root.remove(o);
    rig.sun.shadow.needsUpdate = false;
    farbbildWeg(gl, rig.sun.shadow.map as WebGLRenderTarget | null);
    for (const m of look.statics) m.castShadow = false;
    for (const m of movers) m.castShadow = true;
  }
  look.bake = bakeVolume(gl, root, look.theme, rig?.sunDir ?? LOOK.lookSunDir.value, look.min, look.max, look.lamps, look.aussen);
  const sammle = (gut: readonly Sammelgut[]): Sammler => new Sammler(gut, root, look.eigen, (n) => look.staticSet.add(n));
  look.sammler = [sammle(look.statics.flatMap((m) => (m.userData.sammelgut as Sammelgut | undefined) ?? [])), sammle(look.streu?.gut ?? [])];
  if (look.leben) look.leben.group.visible = true;
}
