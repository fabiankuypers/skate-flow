import {tafelTurm} from '../story/spielarten/turm/bild';
/**
 * src/app/stage.ts (integration): the one WebGL renderer on #game and what it shows between runs.
 *
 * - One GameRenderer for the whole page (menu backdrop and runs share it), resized with the window,
 *   pixel ratio capped by the quality preset (REQ-REN-07).
 * - Shared, cached resources: the material registry, one EnvironmentHandle per preset (PMREM bakes are
 *   the slow part) and every BuiltLevel (built once per page; views clone its geometry).
 * - The main menu backdrop (REQ-MNU-01, ARCHITECTURE section 2): Market Street built exactly as for a
 *   run (LevelView, lighting, sky, fog) seen through createMenuFlythrough's camera, disposed when a
 *   run starts and rebuilt when the menu comes back.
 * - Quality: "auto" is a live controller (src/render/regler.ts): it watches the frame rate of every drawn scene and moves
 *   the sharpness so the game holds the display's refresh rate; where it settled is kept in localStorage (SCHAERFE_KEY).
 * - Shaders: a scene is compiled with renderer.compileAsync (KHR_parallel_shader_compile) before it is
 *   first drawn (StageScene.warm), so no program links on the main thread in the first frames.
 */

import { Scene, type Camera, type Object3D, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { t } from '../core/sprache';
import type { LevelId, QualityOption } from '../core/types';
import { buildLevel } from '../levels/builder';
import { loadLevelDef } from '../levels/registry';
import type { BuiltLevel, EnvironmentPreset } from '../levels/types';
import { createLevelView } from '../render/levelView';
import { createLighting } from '../render/lighting';
import { createMaterialRegistry, type GameMaterialRegistry } from '../render/materials';
import {tafelUnten} from '../story/spielarten/unten/dach';
import {tafelOper} from '../story/spielarten/oper/figuren';
import { tafelBild } from '../story/spielarten/tafel';
import { createMenuFlythrough } from '../render/menuFlythrough';
import { createNpcFigure } from '../render/npc';
import { createPostChain } from '../render/post';
import { QUALITY_PRESET_IDS, qualitySettings } from '../render/quality';
import { Takter } from '../render/takter';
import { TEMPO } from '../look/zwischenbild';
import { ersteStufe, Regler, stufenFuer, type Stufe } from '../render/regler';
import { createGameRenderer } from '../render/renderer';
import { createEnvironment, type GameEnvironment } from '../render/sky';
import type { GameRenderer, QualitySettings } from '../render/types';
import { restSnapshot } from '../core/mock';
import { adresse, vorladen } from '../render/holen';
import { raeumeLook, warmLook } from '../look/scene';
import { istNacht, lookThemeFor, setNacht } from '../look/theme';
import { TUNING } from '../core/tuning';

/** localStorage: womit „Automatisch“ beim nächsten Mal anfängt. */
const SCHAERFE_KEY = 'skate-flow.schaerfe';
/** Nur im Prüfbau: feste Stufe statt der Automatik, damit Messungen und Bilder vergleichbar sind. */
const FEST_KEY = 'code-skater.probedQuality';

/**
 * Link every program an object needs through KHR_parallel_shader_compile before its first frame
 * (first-playable finding). Without the extension (SwiftShader) there is nothing to gain and three
 * would warn, so it resolves at once; compile errors never reject (the first render compiles the rest).
 */
export function warmScene(renderer: WebGLRenderer, scene: Object3D, camera: Camera, ziel: WebGLRenderTarget | null = null): Promise<void> {
  try {
    if (!renderer.getContext().getSupportedExtensions()?.includes('KHR_parallel_shader_compile')) return Promise.resolve();
    // Farbraum und Tonemapping stecken im Programm: ohne das spätere Ziel entstünde jedes Programm zweimal.
    const vorher = renderer.getRenderTarget();
    renderer.setRenderTarget(ziel);
    const fertig = renderer.compileAsync(scene, camera).then(() => undefined, () => undefined);
    renderer.setRenderTarget(vorher);
    return fertig;
  } catch {
    return Promise.resolve();
  }
}

/** Wartet, bis der Grafikchip alles Angefangene geschafft hat (höchstens hoechstensS). Ohne das hing das erste Bild einer Karte bis zu 0,2 s hinter dem Backen. */
export async function gpuFertig(gl: WebGLRenderer, hoechstensS = 0.5): Promise<void> {
  const c = gl.getContext() as WebGL2RenderingContext, f = c.fenceSync?.(c.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!f) return;
  c.flush();
  for (const ab = performance.now(); performance.now() - ab < hoechstensS * 1000; ) {
    await new Promise((r) => setTimeout(r, 12));
    if (c.getSyncParameter(f, c.SYNC_STATUS) === c.SIGNALED) break;
  }
  c.deleteSync(f);
}

/** Renderer names of software GL: the browser is drawing without the graphics card. */
const SOFTWARE_GL = /basic render driver|swiftshader|llvmpipe|software/i;

/**
 * Founder report 2026-09-23 ("super choppy"): Chrome had fallen back to the Microsoft Basic Render
 * Driver, so the game ran at 12 fps on an RTX 5070. Tell the player once per load. Automated
 * browsers (navigator.webdriver) use software GL on purpose and get no notice.
 */
function warnIfSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): void {
  try {
    if (navigator.webdriver) return;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if (!SOFTWARE_GL.test(name)) return;
    const note = document.createElement('div');
    note.className = 'gpu-warning';
    note.setAttribute('role', 'alert');
    const text = document.createElement('p');
    text.textContent = t('Dein Browser zeichnet das Spiel ohne Grafikkarte, deshalb ruckelt es. Schalte in den Browser-Einstellungen die Grafikbeschleunigung ein und starte den Browser neu.');
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = 'OK';
    ok.addEventListener('click', () => note.remove());
    note.append(text, ok);
    document.body.append(note);
    window.setTimeout(() => note.remove(), TUNING.INT_GPU_WARNING_S * 1000);
  } catch {
    // A missing notice is better than a broken boot.
  }
}

function lies(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function merke(key: string, wert: string): void {
  try {
    window.localStorage.setItem(key, wert);
  } catch {
    // Privates Fenster: dann sucht der Regler beim nächsten Mal neu.
  }
}

/** Der Regler für diesen Bildschirm, mit der gemerkten Schärfe als Anfang. */
function neuerRegler(hz: number): Regler {
  const stufen = stufenFuer(window.devicePixelRatio), alt = lies(SCHAERFE_KEY), nr = stufen.findIndex((s) => `${s.preset} ${s.schaerfe}` === alt);
  return new Regler(stufen, nr < 0 ? ersteStufe(stufen) : nr, nr >= 0, hz);
}

/** Die schönen Stufen füllen immer den ganzen Bildschirm und rechnen innen mit weniger Punkten, die schnellen verkleinern das Bild selbst. */
const einstellung = (s: Stufe): QualitySettings => {
  const q = qualitySettings(s.preset), voll = Math.min(window.devicePixelRatio || 1, 2);
  return s.preset === 'ultra' && s.schaerfe < voll - 0.01 ? { ...q, pixelRatioCap: voll, innen: s.schaerfe / voll } : { ...q, pixelRatioCap: s.schaerfe };
};

/** Something the stage draws each frame (the menu backdrop or a run). */
export interface StageScene {
  render(dtS: number): void;
  resize(width: number, height: number): void;
  setQuality(q: QualitySettings): void;
  dispose(): void;
  /** Compile every program the scene needs without blocking (compileAsync); called before its first frame. */
  warm?(): Promise<void>;
}

export interface Stage {
  readonly renderer: GameRenderer;
  readonly materials: GameMaterialRegistry;
  readonly quality: QualitySettings;
  /** Die Dateien einer Karte schon holen, während sie in der Auswahl angesehen wird. */
  vorladen(id: LevelId): Promise<void>;
  /** Cached BuiltLevel (buildLevel runs once per level per page). */
  level(id: LevelId): Promise<BuiltLevel>;
  environment(preset: EnvironmentPreset): GameEnvironment;
  /** Eine Szene meldet an, welche Welt sie braucht; der Rückgabewert meldet sie wieder ab. Was keiner hält, wird beim nächsten Szenenwechsel freigegeben. */
  halte(id: LevelId, preset: EnvironmentPreset): () => void;
  /** The scene drawn by frame(); null draws nothing (a black frame never shows: the UI covers it). */
  setScene(scene: StageScene | null): void;
  /** Eine Karte macht sich startklar: Eine noch unfertige Menükulisse wartet so lange und verfällt, wenn der Lauf beginnt. */
  vorrang(start: Promise<void> | undefined): Promise<void>;
  /** Build the Market Street flythrough backdrop and make it the current scene. */
  showMenuBackdrop(id?:LevelId,tafel?:string): Promise<void>;

  /** Apply a quality option live: a preset stays fixed, "auto" hands over to the controller. */
  applyQuality(option: QualityOption): void;
  /** dtS: Spielzeit (gedeckelt), echtMs: wirklicher Abstand zum letzten Bild für den Regler. */
  frame(dtS: number, echtMs: number): void;
  readonly width: number;
  readonly height: number;
  /** Frames drawn since the page loaded (window.__shotReady). */
  readonly framesDrawn: number;
}

export function createStage(canvas: HTMLCanvasElement, option: QualityOption, hz = 60): Stage {
  const fest = import.meta.env.DEV ? (QUALITY_PRESET_IDS.find((id) => id === lies(FEST_KEY)) ?? null) : null;
  let regler: Regler | null = null, dpr = window.devicePixelRatio;
  const anfang = (o: QualityOption): QualitySettings => {
    if (regler) hz = regler.bildschirm;
    regler = null;
    // „Sehr hoch“ von Hand gewählt: dieselbe Schärfe wie die schönste Stufe der Automatik. Volle Retina-Auflösung sieht 1:1 gleich aus,
    // kostet aber fast doppelt so viele Punkte: am 30.12.2026 fielen Läufe damit von 118 auf 45 Bilder.
    if (o === 'ultra') return einstellung(stufenFuer(window.devicePixelRatio)[0]!);
    if (o !== 'auto') return qualitySettings(o);
    if (fest) return qualitySettings(fest);
    dpr = window.devicePixelRatio;
    regler = neuerRegler(hz);
    return einstellung(regler.stufe);
  };
  let quality = anfang(option), gewaehlt = option;
  const takter = new Takter(hz);
  const renderer = createGameRenderer(canvas, quality);
  warnIfSoftwareGl(renderer.renderer.getContext());
  const materials = createMaterialRegistry();
  const levels = new Map<LevelId, Promise<BuiltLevel>>();
  /** Himmel je Bildwelt, bei Nacht ein eigener (Schlüssel „preset|nacht“). */
  const envs = new Map<string, GameEnvironment>();
  const himmelVon = (p: EnvironmentPreset): string => (istNacht() ? `${p}|nacht` : p);
  const gehalten = new Set<{ readonly id: LevelId; readonly preset: EnvironmentPreset; readonly himmel: string }>();
  let scene: StageScene | null = null;
  let width = 1;
  let height = 1;
  let frames = 0;
  let menuToken = 0, angesehen = 0, karteAngesehen: LevelId | null = null;
  let startklar: Promise<void> = Promise.resolve();
  /** Dateien je Karte (tools/vorladeliste.mjs). Fehlt eine, lädt sie erst beim Start. */
  let listen: Promise<Partial<Record<LevelId, readonly string[]>>> | null = null;

  /** Himmel, Bilder und Kartendaten freigeben, die keine Szene mehr braucht. Ohne das wuchs der Speicher mit jeder besuchten Karte. */
  const raeumeAuf = (): void => {
    const presets = new Set<string>(), ids = new Set<LevelId>(), welten = new Set<string>();
    for (const h of gehalten) {
      presets.add(h.himmel);
      ids.add(h.id);
      const theme = lookThemeFor(h.preset);
      if (theme) welten.add(theme.id);
    }
    raeumeLook(welten);
    for (const [preset, env] of envs) {
      if (presets.has(preset)) continue;
      envs.delete(preset);
      env.dispose();
    }
    for (const id of levels.keys()) if (!ids.has(id)) levels.delete(id);
  };

  const setQualityNow = (q: QualitySettings): void => {
    quality = q;
    renderer.setQuality(q);
    scene?.setQuality(q);
    scene?.resize(width, height);
  };

  const resize = (): void => {
    // Verdecktes oder eingeklapptes Fenster meldet Größe null: Die Bildpuffer dahinter brauchen ein paar Punkte.
    width = Math.max(16, window.innerWidth);
    height = Math.max(16, window.innerHeight);
    renderer.resize(width, height);
    scene?.resize(width, height);
    // Fenster auf einen anderen Bildschirm gezogen: andere Stufen.
    if (regler && dpr !== window.devicePixelRatio) setQualityNow(anfang('auto'));
  };
  window.addEventListener('resize', resize);
  resize();

  const stage: Stage = {
    renderer,
    materials,
    get quality() {
      return quality;
    },
    level(id) {
      let p = levels.get(id);
      if (!p) {
        p = loadLevelDef(id).then((def) => buildLevel(def));
        levels.set(id, p);
        p.catch(() => levels.delete(id));
      }
      return p;
    },
    async vorladen(id) {
      if (id === karteAngesehen) return;
      karteAngesehen = id;
      const nr = ++angesehen;
      // Wer nur über die Karten huscht, lädt nichts
      await new Promise((r) => setTimeout(r, TUNING.VORLADEN_NACH_MS));
      if (nr !== angesehen || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
      const basis = import.meta.env.BASE_URL;
      listen ??= fetch(adresse(`${basis}vorladen/karten.json`), { priority: 'high' }).then((r) => (r.ok ? r.json() as Promise<Partial<Record<LevelId, readonly string[]>>> : {})).catch(() => ({}));
      const [l, def] = await Promise.all([listen, loadLevelDef(id)]), theme = lookThemeFor(def.environment), dateien = l[id];
      if (nr === angesehen && theme && dateien) vorladen(theme.id, dateien.map((d) => basis + d));
    },
    environment(preset) {
      const key = himmelVon(preset);
      let env = envs.get(key);
      if (!env) {
        env = createEnvironment(renderer, preset);
        envs.set(key, env);
      }
      return env;
    },
    halte(id, preset) {
      const h = { id, preset, himmel: himmelVon(preset) };
      gehalten.add(h);
      return () => void gehalten.delete(h);
    },
    setScene(next) {
      if (scene === next) return;
      scene?.dispose();
      scene = next;
      regler?.neueSzene();
      takter.neueSzene();
      menuToken += 1;
      if (scene) {
        scene.setQuality(quality);
        scene.resize(width, height);
        raeumeAuf();
      }
    },
    async vorrang(start) {
      startklar = Promise.resolve(start).catch(() => undefined);
      await start;
    },
    async showMenuBackdrop(id:LevelId='arroyo',tafel?:string) {
      const token = ++menuToken;
      const built = await stage.level(id);
      await startklar;
      if (token !== menuToken) return; // a run started meanwhile
      setNacht(id==='westside'||!!tafel?.startsWith('K7_'));
      const lassLos = stage.halte(id, built.def.environment), env = stage.environment(built.def.environment);
      const s = new Scene();
      s.background = env.background;
      s.environment = env.environment;
      s.fog = env.fog;
      s.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
      // Hinter dem Menü reicht das mittlere Schattenbild, das große kostet beim Wechsel ins Spiel kurz doppelt Speicher.
      const lighting = createLighting(built.def.environment, quality.id === 'ultra' ? qualitySettings('high') : quality);
      s.add(lighting.group);
      const view = createLevelView({ built, materials, createNpc: createNpcFigure });
      s.add(view.group);
      const fly = createMenuFlythrough(built, width / height);
      // The chain is built at the stage's quality, which setScene below re-applies without a rebuild.
      const ansicht=tafel?.startsWith('K8_')?tafelTurm(tafel,fly.camera):tafel?.startsWith('K7_')?tafelUnten(tafel,fly.camera):tafel?.startsWith('K6_')?tafelOper(tafel,fly.camera):tafel?.startsWith('K5_')?tafelBild(tafel,fly.camera):null;
      if(ansicht)s.add(ansicht.group);
      const post = createPostChain(renderer, s, fly.camera);
      const snap = restSnapshot(id);
      const menuScene: StageScene = {
        render(dtS) {
          s.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
          if(ansicht)ansicht.update(dtS);else fly.update(dtS);
          view.update(snap, dtS);
          lighting.update(fly.camera.position);
          post.render(dtS);
        },
        resize(w, h) {
          post.setSize(w, h);
          fly.setAspect(w / h);
        },
        setQuality(q) {
          lighting.setQuality(q);
          post.setQuality(q);
        },
        dispose() {
          post.dispose();
          view.dispose();
          lighting.dispose();
          ansicht?.dispose();
          fly.dispose();
          lassLos();
        },
      };
      // Compile off the main thread before the first backdrop frame (first-playable finding).
      // Nicht auf fehlende Bilder warten: Das Menü soll auch bei langsamer Leitung sofort dastehen.
      await warmLook(s, renderer.renderer, false);
      await startklar;
      if (token === menuToken) await warmScene(renderer.renderer, s, fly.camera, post.ziel);
      await startklar;
      if (token !== menuToken) {
        menuScene.dispose();
        return;
      }
      scene?.dispose();
      scene = menuScene;
      regler?.neueSzene();
      menuScene.setQuality(quality);
      menuScene.resize(width, height);
      raeumeAuf();
    },
    applyQuality(opt) {
      if (opt === gewaehlt) return;
      gewaehlt = opt;
      setQualityNow(anfang(opt));
    },
    frame(dtS, echtMs) {
      if (!scene) {
        regler?.lerneTakt(echtMs);
        return;
      }
      // Erst Zwischenbilder, dann weniger Schärfe. Nach dem Umschalten misst der Regler neu.
      if (takter.bild(echtMs, TEMPO.darf)) regler?.neueSzene();
      const neu = takter.probiert ? null : regler?.bild(echtMs);
      if (neu) {
        merke(SCHAERFE_KEY, `${neu.preset} ${neu.schaerfe}`);
        setQualityNow(einstellung(neu));
      }
      TEMPO.takt = takter.takt;
      TEMPO.darf = false;
      scene.render(dtS);
      frames += 1;
    },
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    get framesDrawn() {
      return frames;
    },
  };
  return stage;
}
