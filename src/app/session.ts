/**
 * src/app/session.ts (integration): one run from level load to results, wiring every track
 * (ARCHITECTURE.md section 2):
 *   BuiltLevel (levels, cached by the stage) -> createWorld (sim) -> views (render / skater / fx)
 *   -> input (FrameBuilder per tick) -> bus (events to HUD, FX, camera, audio, rumble, hitstop).
 * Per render frame: loop.frame(dt) runs fixed 120 Hz ticks (input.nextTick -> builder.next ->
 * world.step -> bus.emitAll, then loop.setTimeScale(snapshot.timeScale): the 900ms Inference
 * slow-mo); a macguffin event's hitstopTicks freeze the loop (REQ-FX-03). Then
 * lerpSnapshot(prev, curr, alpha) -> level / skater / fx views -> camera -> lighting -> post -> HUD
 * -> audio. Saves never happen here: the app applies the run end (REQ-SAV-03).
 *
 * Scripted mode (the dev debug hook, REQ-DEP-07): the first setInput() or step() pauses real time and
 * device input; the sim then advances only through step(n) (src/sim/debug.ts driver, same builder).
 */

import { DECK,hoehe,koordinaten,R } from '../levels/spirale';
import { Scene, Vector3, type Layers } from 'three';
import { EventBus, type EventOf, type SimEvent } from '../core/events';
import { lerpSnapshot } from '../core/interp';
import { FixedLoop } from '../core/loop';
import { t } from '../core/sprache';
import { TUNING } from '../core/tuning';
import { BUTTONS } from '../core/types';
import type { BoardConfig, InputFrame, InputTimeline, LevelId, RunMode, ScriptInput, SimSnapshot, Vec3 } from '../core/types';
import { createFrameBuilder } from '../input/frameBuilder';
import { rumbleForEvent } from '../input/rumble';
import { createSchulter } from '../input/schulter';
import type { InputSystem } from '../input/types';
import { createFlowCamera } from '../flow/camera';
import { TEMPO } from '../look/zwischenbild';
import { cameraRaycast } from '../flow/cameraRay';
import { durchblick } from '../render/skater/durchblick';
import { createWorld, setMeter, setPunkte, setWahn } from '../flow/world';
import type { BuiltLevel } from '../levels/types';
import { createFxSystem } from '../render/fx/fxSystem';
import { markBloom } from '../render/lib/bloomLayer';
import { VIEWPORT } from '../render/lib/viewport';
import { createLevelView } from '../render/levelView';
import { createLighting } from '../render/lighting';
import { createNpcFigure } from '../render/npc';
import { createPostChain } from '../render/post';
import { abgussVon } from '../look/weit/eigenheit/abguss';
import { blickUnten } from '../story/spielarten/unten/bild';
import { blickPlatz } from '../story/spielarten/platz/bild';
import { blickTurm } from '../story/spielarten/turm/bild';
import { blickOper } from '../story/spielarten/oper/bild';
import { melodie } from '../story/spielarten/oper/klavier';
import { createSkaterView } from '../render/skater/skaterView';
import type { QualitySettings } from '../render/types';
import { createDebugDriver } from '../sim/debug';
import type { Nachfahrt } from './debugHook';
import type { AudioEngine } from '../audio/types';
import type { HudExt, ScreenPoint } from '../ui/hud';
import { warmLook } from '../look/scene';
import { RUMMEL } from '../look/weit/rummel';
import { rummelHimmel } from '../look/weit/himmel';
import { RummelLeiter } from './rummelLeiter';
import { BILDUHR, gerundet, type Spur } from './spur';
import { setNacht } from '../look/theme';
import { mitTurmrutsche } from '../look/themes/northside';
import { TurnierBild, wasserFlaeche } from '../turnier/bild';
import { DuellLauf, stelleHin, type DuellStand, type Meldung } from '../turnier/duell';
import type { Linien } from '../turnier/linien';
import type { LaufPlan } from '../turnier/typen';
import { TURNIER } from '../turnier/werte';
import { AuftragLauf, type AuftragMeldung, type AuftragStand } from '../story/auftrag';
import { Buehne, missionsRegel } from '../story/buehne';
import { ladeFahrt, Vorschau, VORFUEHRUNGEN, type Fahrt } from '../story/vorschau';
import { VorschauKamera } from './vorschauKamera';
import { WerkBild } from '../render/werk';
import { bahnFrei } from '../look/bahnfrei';
import { AuftragBild, RUDI_KAMERA } from '../story/bild';
import { ANSICHT } from '../look/weit/wahrzeichen';
import { AUFTRAEGE } from '../story/kapitel';
import { STATUS_ZEILEN, ZEILEN, type Zeile } from '../story/zeilen';
import { Wegpfeil } from '../story/wegpfeil';
import { Gespraech } from '../ui/gespraech';
import type { MehrSitzung } from '../mehr/typen';
import { generalprobe } from '../look/generalprobe';
import { gpuFertig, warmScene, type Stage, type StageScene } from './stage';

/** Karten, deren Wahrzeichen seit dem Laden der Seite schon einmal gezeigt wurde. */
const gesehen = new Set<string>();
/** Missionen, deren Vorführung seit dem Laden der Seite schon lief. */
const gezeigt = new Set<string>();



const OHNE_TASTEN = Object.fromEntries(BUTTONS.map((b) => [b, false])) as Record<(typeof BUTTONS)[number], boolean>;

export type PauseReason = 'player' | 'controller' | 'focus';

export interface SessionOptions {
  readonly stage: Stage;
  readonly built: BuiltLevel;
  readonly mode: RunMode;
  readonly seed: number;
  readonly board: BoardConfig;
  /** Crazy-Modus, sonst normal. */
  readonly crazy: boolean;
  /** Die Krone des Affenkönigs ist gewonnen. */
  readonly krone: boolean;
  /** Geholte Trophäen dieser Karte als Bitmaske. */
  readonly trophaeen: number;
  /** Alle Trophäen beisammen: Das Brett ist golden. */
  readonly gold: boolean;
  /** Aufzeichnung des Laufs, null = aus. */
  readonly spur: Spur | null;
  /** Lauf in einem Turnier: Hausregel, Gegner und wie bekannt der Spieler schon ist. */
  readonly turnier?: { readonly plan: LaufPlan; readonly linien: Linien; readonly status: number; readonly story: boolean; /** Station der Geschichte, für das Gespräch davor. */ readonly station?: string; readonly wiederholung?: boolean;readonly hilfe?:boolean;readonly auslassen?:()=>void };
  /** Aufträge der Geschichte ab dieser Nummer. */
  readonly auftrag?: { readonly ab: number; geschafft(nr: number, gold: boolean): void; ende(): number | null };
  /** Zu zweit: Freund, Feuerbälle und gemeinsame Runde (src/mehr/). */
  readonly mehr?: MehrSitzung;
  readonly input: InputSystem;
  readonly audio: AudioEngine;
  readonly hud: HudExt;
  /** The canvas: a click during the run asks for pointer lock (mouse camera, REQ-CAM-03). */
  readonly canvas: HTMLCanvasElement;
  /** Fired INT_RESULTS_DELAY_S after the sim's runEnd event. */
  readonly onRunEnd: (e: EventOf<'runEnd'>) => void;
}

export interface GameSession extends StageScene {
  readonly levelId: LevelId;
  readonly mode: RunMode;
  readonly bus: EventBus;
  /** Latest sim snapshot. */
  readonly snapshot: SimSnapshot;
  readonly paused: boolean;
  readonly ended: boolean;
  /** Stand des Turnierlaufs, sonst null. */
  readonly duell: DuellStand | null;
  /** Last input frame the sim consumed (input dev overlay). */
  readonly lastFrame: InputFrame | null;
  pause(reason: PauseReason): void;
  resume(): void;
  /** Den laufenden Auftrag der Geschichte sofort von vorn; false, wenn es keinen gibt. */
  neustart(): boolean;
  /** Debug hook (dev builds): scripted input, exact steps, teleport, scores. */
  readonly debug: {
    setInput(input: ScriptInput | InputTimeline): void;
    step(ticks: number): SimSnapshot;
    teleport(pos: Vec3, dir: Vec3, speed: number): void;
    comboBanked(): number;
    runScore(): number;
    fillSpecial(): void;
    /** Punkte schenken, damit ein Skript Duelle gewinnen kann. */
    punkte(n: number): void;
    /** Wahnsinn-Leiste voll: Das Großereignis beginnt. koenig: der König der Affen. */
    wahn(koenig?: boolean): void;
    /** Leave scripted mode: real time and device input again. */
    resume(): void;
  };
}

export function createGameSession(opts: SessionOptions): GameSession {
  const { stage, built, input, audio, hud } = opts;
  const bus = new EventBus();
  // Vor dem Aufbau der Bildwelt: Danach richtet sich, was überhaupt gebaut wird.
  RUMMEL.kroneWeg = false;
  RUMMEL.ruhig = !opts.crazy;
  RUMMEL.auftrag = opts.auftrag !== undefined;
  const T = opts.turnier, duell = T ? new DuellLauf(T.plan, T.linien, T.status) : null;
  const G = opts.auftrag;
  let geschichte = G ? new AuftragLauf(G.ab) : null;
  setNacht(duell !== null || (geschichte !== null && !['K3_M05','K4_M05','K8_M06'].includes(geschichte.stand.auftrag.id)));
  RUMMEL.fans = duell ? { spieler: 0, gegner: 0, hitze: 0, hitzeG: 0, gx: 0, gy: 0, gz: 0, tat: { n: 0, art: 'start', t: -99, x: 0, y: 0, z: 0, kraft: 0 } } : null;
  let world = createWorld({
    level: built,
    mode: opts.mode,
    seed: opts.seed,
    crazy: opts.crazy,
    krone: opts.krone,
    trophaeen: opts.trophaeen,
    ...(duell && T ? { regel: T.hilfe?{...duell.welt,faktor:(tick)=>duell.welt.faktor(tick)*2}:duell.welt, runLengthS: T.plan.runde.dauerS } : {}),
    ...(geschichte ? { regel: missionsRegel(() => geschichte) } : {}),
    ...(opts.mehr ? { regel: opts.mehr.regel } : {}),
    ...(opts.mode === 'free' ? { runLengthS: TUNING.INT_FREE_SKATE_LENGTH_S } : {}),
  });
  const builder = createFrameBuilder();
  const driver = createDebugDriver(world, builder);
  if (duell) stelleHin(world, duell);

  if (geschichte) world.teleport(geschichte.start.pos, geschichte.start.dir, TUNING.STORY_TEMPO);

  // --- scene ------------------------------------------------------------------------------------
  const lassLos = stage.halte(built.def.id, built.def.environment);
  const env = stage.environment(built.def.environment);
  const scene = new Scene();
  scene.background = env.background;
  scene.environment = env.environment;
  scene.fog = env.fog;
  // three 0.186: a material with envMap null takes scene.environmentIntensity (default 1), so the
  // skater, NPCs, board and FX (outside the registry) got full-strength IBL (render request).
  scene.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
  const lighting = createLighting(built.def.environment, stage.quality);
  scene.add(lighting.group);
  // Auch in Arroyo genügt bei doppelter Pixeldichte vierfaches MSAA wie im Freibad.
  // Nur beim Frühstück ersetzt die Rutsche den Vorsprung des Sprungturms.
  const variante = geschichte?.unten?.art === 'bad' ? { dress: mitTurmrutsche }
    : geschichte?.unten && built.def.environment === 'arroyo' ? { msaaRetina: true } : undefined;
  const levelView = createLevelView({ built, materials: stage.materials, createNpc: createNpcFigure }, variante);
  scene.add(levelView.group);
  // Im Gegenschuss auf Rudi bleiben die Sitzplätze frei. Die Publikumssimulation
  // setzt ihre Sichtbarkeit selbst, deshalb nur die Kamerazuordnung aussetzen.
  const tribuene: { layers: Layers; maske: number }[] = [];
  if (geschichte?.stand.auftrag.id === 'K4_M05') {
    levelView.group.traverse(({ name, layers }) => {
      if (name.startsWith('menge:')) tribuene.push({ layers, maske: layers.mask });
    });
  }
  const skaterView = createSkaterView(opts.board, opts.gold, geschichte?.oper?'#0c9485':opts.mehr?.kleid??null);
  abgussVon(skaterView.rahmen);
  scene.add(skaterView.group);
  const turnierBild = duell ? new TurnierBild(duell, built) : null;
  if (turnierBild) scene.add(turnierBild.group);
  const probe = G && built.def.id==='northside'?wasserFlaeche(built):null;
  if(probe)scene.add(probe);
  const werkBild=world.werk?new WerkBild():null;
  if(werkBild)scene.add(werkBild.group);
  const auftragBild = geschichte ? new AuftragBild(skaterView.group,geschichte.stand.auftrag.id) : null;
  if (auftragBild) scene.add(auftragBild.group);
  const wegpfeil = geschichte ? new Wegpfeil() : null;
  if (wegpfeil) scene.add(wegpfeil.group);
  const strahl = cameraRaycast(built);
  const rig = createFlowCamera(strahl);
  const fx = createFxSystem(rig.camera, opts.seed, {
    // Kein Anhalten der Zeit: der Fluss darf nie stocken.
    freeze: () => undefined,
    viewportHeightPx: () => VIEWPORT.heightPx,
    ...(built.def.posts ? { posts: built.def.posts } : {}),
    level: built,
  });
  // Selective bloom (render polish): sparks, trail, ribbon, glow and flash only bloom when marked.
  markBloom(fx.group);
  scene.add(fx.group);
  const leiter = new RummelLeiter();
  const himmel = rummelHimmel(built.def.id);
  scene.add(himmel.mesh);
  const post = createPostChain(stage.renderer, scene, rig.camera);

  // --- state ------------------------------------------------------------------------------------
  let prev: SimSnapshot | null = null;
  let curr: SimSnapshot = world.snapshot;
  let paused = false;
  let scripted = false;
  /** Simulierte Zeit seit dem letzten Bild (Skriptbetrieb), damit Kamera und Figur im Takt bleiben. */
  let scriptDt = 0;
  let ended = false;
  let endEvent: EventOf<'runEnd'> | null = null;
  let endTimer = 0;
  let endFired = false;
  let disposed = false;
  let lastLook = { x: 0, y: 0 };
  const mouseAcc = { x: 0, y: 0 };
  /** Countdown vor einem Turnierlauf: Die Welt steht, bis er abgelaufen ist. */
  // Beim ersten Auftrag auf einer Storykarte zeigt die Kamera zuerst das Wahrzeichen, dann zählt der Vorlauf wie immer.
  const ansicht = geschichte && !gesehen.has(built.def.id) ? ANSICHT[geschichte.stand.auftrag.id] ?? ANSICHT[built.def.id] : undefined;
  if (ansicht) gesehen.add(built.def.id);
  let schau = ansicht ? TUNING.STORY_BLICK_S : 0;
  /** Der Hinweis „Halte V!“ steht schon da. */
  let gerufen = false;
  let vorlauf = duell ? TURNIER.VORLAUF_S : G ? TUNING.STORY_START_S + schau : 0, gezaehlt = 0;

  const melde = (m: Meldung): void => {
    const F = RUMMEL.fans, g = duell?.gegner?.pos;
    if (F && g && (m.art === 'gegnerBank' || m.art === 'gegnerSturz')) {
      F.tat = { n: F.tat.n + 1, art: m.art === 'gegnerBank' ? 'bank' : 'sturz', t: RUMMEL.t, x: g.x, y: g.y, z: g.z, kraft: 0.6 };
      if (m.art === 'gegnerBank') F.hitzeG = 0.9;
    }
    hud.onDuell(m);
  };
  /** Nach jedem Tick des Fahrkerns. */
  const duellTakt = (events: readonly SimEvent[]): void => {
    if (!duell || !turnierBild) return;
    if (T?.story&&!T.wiederholung&&T.plan.durchgang===0&&world.werk?.warnung&&!faustGemeldet){
      faustGemeldet=true;funke(ZEILEN.K4_TF_WANDA_01!);
    }
    for (const m of duell.schritt(events, curr)) melde(m);
    turnierBild.takt();
  };

  /** Eine Zeile über Funk: Ton und Untertitel. */
  const funke = (z: Zeile): void => { hud.funk(z); void audio.film?.sprich(z.id, z.sprecher === 'MIKA').then((s) => { funkt?.stopp(); funkt = s; if (disposed) s?.stopp(); }); };
  let faustGemeldet = false;
  let funkt: { stopp(): void } | null = null, funkWarte: { z: Zeile; s: number } | null = null;
  const sageAn = (nr: number, s: number): void => { const id = AUFTRAEGE[nr]?.funk, z = id ? ZEILEN[id] : undefined; if (z) funkWarte = { z, s }; };
  const ansage = (nr: number): void => {
    sageAn(nr, AUFTRAEGE[nr]?.id === 'K1_M10' ? TUNING.STORY_START_S : 0);
    if (AUFTRAEGE[nr]?.id === 'K2_M01') hud.toast(t('Wanda hat deinen Grind gesehen. Du fährst als Sub für Block 9. Mit einem Sieg dürfen die Kinder rein.'),TUNING.STORY_START_S);
    if (AUFTRAEGE[nr]?.id === 'K1_M02') hud.toast(t('Rudi wettet, dass er schneller isst, als du deine Runde fährst.'), TUNING.STORY_START_S);
  };
  if(T?.story && !T.wiederholung && T.plan.durchgang===0) {
    const id=T.plan.runde.ansage, z=id?ZEILEN[id]:null;
    if(z)funkWarte={z,s:TURNIER.VORLAUF_S};
  }
  /** Vor der Mission läuft einmal eine Vorführung auf einer eigenen Bühne. Solange zeigen world und geschichte dorthin. */
  interface Schauspiel { fahrt: Fahrt | null | undefined; wart: number; v: Vorschau | null; buehne: Buehne | null; readonly cam: VorschauKamera; haupt: { world: typeof world; geschichte: AuftragLauf } | null }
  let schauspiel: Schauspiel | null = null;
  const vorfuehren = (nochmal = false): boolean => {
    const id = geschichte?.stand.auftrag.id;
    if (!id || scripted || schauspiel || !VORFUEHRUNGEN.has(id) || (!nochmal && gezeigt.has(id))) return false;
    gezeigt.add(id);
    const s: Schauspiel = { fahrt: undefined, wart: 0, v: null, buehne: null, cam: new VorschauKamera(strahl), haupt: null };
    schauspiel = s;
    void ladeFahrt(id).then((f) => { s.fahrt = f; });
    hud.vorschau({ nr: 0, von: 0, titel: '', tipp: '', tasten: [], gedrueckt: [] });
    return true;
  };
  const beendeSchauspiel = (): void => {
    const s = schauspiel;
    if (!s) return;
    schauspiel = null;
    if (s.haupt) ({ world, geschichte } = s.haupt);
    hud.vorschau(null);
    vonVorn();
    if (geschichte) ansage(geschichte.stand.nr);
  };
  /** Ein Bild der Vorführung. Gibt zurück, wie viel Spielzeit dabei vergangen ist. */
  const spieleVor = (s: Schauspiel, dt: number): number => {
    if (!s.v) {
      s.wart += dt;
      if (s.fahrt === null || s.wart > TUNING.VORSCHAU_WARTE_S) { beendeSchauspiel(); return 0; }
      if (!s.fahrt || !geschichte) return 0;
      s.haupt = { world, geschichte };
      s.buehne = new Buehne(built, geschichte.stand.nr);
      s.v = new Vorschau(s.fahrt);
      ({ world, lauf: geschichte } = s.buehne);
      prev = null;
      curr = s.buehne.curr;
      rig.snapTo(curr);
    }
    const v = s.v, b = s.buehne!;
    let n = 0;
    for (let rest = v.takte(dt); rest > 0; rest--) {
      const { events, meldungen: m } = b.schritt(v.eingabe());
      ({ prev, curr } = b);
      n++;
      for (const e of events) {
        fx.onEvent(e);
        rig.onEvent(e);
        // Im Zeitraffer bliebe nur Lärm übrig.
        if (v.nah) audio.onEvent(e);
      }
      for (const { art, ...mehr } of m) if (art === 'halt' && 'halt' in mehr) auftragBild?.liefere(b.lauf.stand.nr, mehr.halt as number);
      if (m.some(({ art }) => art === 'geschafft' || art === 'daneben' || art === 'zeitUm' || art === 'ende')) { v.schluss(); break; }
      if (v.sieh(b.lauf.stand)) break;
    }
    const a = b.lauf.stand.auftrag, r = v.satz;
    const brett = b.lauf.unten?.l;
    hud.vorschau({ ...(brett?.art === 'brett' && brett.n < 5 && !v.ziel ? { neigung: brett.brett.neigung } : {}), nr: r?.nr ?? 0, von: s.fahrt!.saetze, titel: v.ziel || !r ? a.text : '', tipp: r?.tipp ?? '', tasten: r?.tasten ?? [], gedrueckt: v.gedrueckt });
    if (v.fertig) beendeSchauspiel();
    return n / TUNING.SIM_HZ;
  };
  /** Wohin es gerade geht. Spielarten nennen ihr Ziel selbst, auf den Abfahrten zeigt der Pfeil die Bahn entlang. */
  const bahnZiel = new Vector3();
  const wohinJetzt = (st: AuftragStand): Vec3 | null => {
    if (st.platz || st.turm || st.unten || st.oper) return (st.platz ?? st.turm ?? st.unten ?? st.oper)!.ziel ?? null;
    if (st.spiel) { const o = st.spiel.bahn.ort(st.spiel.l.s + TUNING.WEGPFEIL_BAHN_M); return bahnZiel.set(o.x, o.y, o.z); }
    return st.halt < st.weg.teile.length ? auftragBild!.teile.ziel : null;
  };
  /** Das Gespräch vor der Station. Solange es läuft, steht die Welt. */
  let rede: Gespraech | null = null, redeZeit = 0, redeTaste = true;
  const nachRede = (): void => {
    rede = null;
    if (schau <= 0) vonVorn();
    if (geschichte && !vorfuehren()) ansage(geschichte.stand.nr);
  };
  const reden = (station: string | undefined): boolean => {
    redeZeit = 0;
    redeTaste = true;
    rede = scripted ? null : Gespraech.zu(station, (id, funk) => audio.film?.sprich(id, funk), nachRede);
    return rede !== null;
  };
  /** Erst im ersten sichtbaren Bild: Vorher lädt die Karte noch, und die Stimme liefe ins Leere. */
  let begonnen = false;
  const beginne = (): void => {
    begonnen = true;
    if (!reden(T?.station ?? geschichte?.stand.auftrag.id) && geschichte && !vorfuehren()) ansage(geschichte.stand.nr);
  };
  let lupe=0, seitlich=0, patzer=0;
  /** Freier Anteil der Strecke vom Fahrer zur Kamera einer Spielart. */
  let sicht=1;
  /** Nach einem Fehlversuch wartet die Welt am Start, bis der Spieler eine Taste drückt. */
  let bereit=false;
  /** Beim Sturz noch gehaltene Tasten klicken die Tafel nicht weg: Erst loslassen, dann neu drücken. */
  let losgelassen=false;
  /** Gehaltene Tasten gelten im ersten Takt als neu gedrückt; alte Lenkung ruht so viele Takte. */
  let nachholen=true, lenkpause=0;
  /** Die Taste, die eine Fehlertafel wegdrückt, zählt nur, wenn sie danach gehalten bleibt. Ein Tipp springt also nicht los. */
  let tippsperre=0;
  const weiter=():void=>{
    bereit=false;nachholen=true;lenkpause=TUNING.STORY_LENKPAUSE_S*TUNING.SIM_HZ;
    tippsperre=geschichte?.wartetAufV?0:Math.round(TUNING.STORY_TIPP_S*TUNING.SIM_HZ);
    hud.panne(null);
  };
  const vonVorn = (sofort=false): void => {
    if (!geschichte) return;
    RUMMEL.kroneWeg = false;
    vorlauf = sofort ? 0 : TUNING.STORY_START_S;
    schau = 0;
    if(sofort && gezaehlt>0)hud.vorlauf(0);
    lupe=patzer=0;
    bereit=false;nachholen=true;lenkpause=tippsperre=0;
    hud.panne(null);
    if(geschichte.platz)geschichte.platz.unfall=undefined;
    if(geschichte.turm)geschichte.turm.unfall=undefined;
    if(geschichte.unten)geschichte.unten.unfall=undefined;
    if(geschichte.spiel)geschichte.spiel.unfall=undefined;
    if(geschichte.oper)geschichte.oper.unfall=undefined;
    builder.reset();
    world.teleport(geschichte.start.pos, geschichte.start.dir, TUNING.STORY_TEMPO);
    prev = null;
    curr = world.snapshot;
    rig.snapTo(curr);
  };
  // Erst nach dem Takt speichern, dann im selben Park direkt zum nächsten Anlauf schneiden.
  const meldungen: AuftragMeldung[] = [];
  const auftragTakt = (events: readonly SimEvent[]): void => {
    if (!geschichte || meldungen.length) return;
    const alt=geschichte.stand,vor=alt.oper?.l.schlag,husten=alt.oper?.l.ruhe.husten,kerzen=alt.oper?.l.kueche.halb,falsch=alt.oper?.l.piano.falsch??0,punkteVor=alt.oper?.l.punkte??0,heftVor=alt.oper?.l.heft.length??0,gerissen=alt.spiel?.l.gerissen??0;
    meldungen.push(...geschichte.schritt(events,curr));
    const neu=geschichte.stand;
    if(neu.platz){
      const u=neu.platz,l=u.l;
      if(neu.fehler>alt.fehler)audio.oper?.(u.art,l.n,'patzer');
      else if(!alt.fertig&&(neu.fertig||l.ton===neu.zeit||l.treffer===neu.zeit))audio.oper?.(u.art,l.n,neu.fertig?'ziel':l.treffer===neu.zeit?'treffer':'klick');
    }else if(neu.turm){
      const u=neu.turm,l=u.l;
      if(u.art==='zug'&&!neu.fertig&&!alt.fertig){
        const achtel=Math.floor(l.zeit*4);
        if(Math.floor(alt.zeit*4)!==achtel)audio.oper?.('zug',32*l.n+achtel%32,'klick');
      }
      if(neu.fehler>alt.fehler)audio.oper?.(u.art,l.n,'patzer');
      else if(!alt.fertig&&(neu.fertig||l.ton===l.zeit||l.treffer===l.zeit))audio.oper?.(u.art,l.n,neu.fertig?'ziel':l.treffer===l.zeit?'treffer':'klick');
    }else if(neu.unten){
      const u=neu.unten,l=u.l;
      if(u.art==='funk'&&neu.fertig&&!alt.fertig){funke(ZEILEN.STATUS4_MIKA_01!);audio.playMusic('run');}
      if(neu.fehler>alt.fehler)audio.oper?.(u.art,l.n,'patzer');
      else if(!alt.fertig&&(neu.fertig||l.ton===l.zeit||l.treffer===l.zeit))
        audio.oper?.(u.art,l.n,neu.fertig?'ziel':l.treffer===l.zeit?'treffer':'klick');
    }else if(neu.oper){
      const o=neu.oper,l=o.l,r=l.rolle;
      if(neu.fehler>alt.fehler){
        if(r==='piano'&&o.unfall&&o.unfall.piano.ton>=0)audio.oper?.(r,o.unfall.piano.ton,'treffer');
        audio.oper?.(r,0,'patzer');
      }
      else if(!alt.fertig){
        if(l.heft.length>heftVor)hud.toast(t('+{n} Punkte: {name}',{n:l.punkte-punkteVor,name:t(l.heft.at(-1)!)}),2.2);
        if(r==='piano'&&l.piano.falsch>falsch)hud.toast(t('Falsche Taste! Richtig ist die {n}.',{n:melodie[l.n]!+1}));
        if(r==='piano'&&l.piano.seit===l.zeit)audio.oper?.(r,l.piano.ton,l.piano.vor>=0?'vor':'treffer');
        if(r==='leise'&&!husten&&l.ruhe.husten)audio.oper?.(r,0,'husten');
        if(r==='torte'&&!kerzen&&l.kueche.halb)audio.oper?.(r,0,'kerze');
        if((r==='takt'||r==='leise')&&l.schlag!==vor&&l.schlag>=0)audio.oper?.(r,l.schlag,'klick');
        if(neu.fertig||r!=='piano'&&l.treffer===neu.zeit)audio.oper?.(r,l.n,neu.fertig?'ziel':'treffer');
      }
    }else if(neu.spiel){
      if(neu.spiel.l.gerissen>gerissen)hud.toast(t('Schranke gerissen! Die Kugel holt auf.'));
      if(neu.spiel.art==='daecher'&&[109,130].some(x=>neu.spiel!.l.vor<x&&neu.spiel!.l.s>=x))audio.cab?.('taxi',2);
      if(neu.fehler>alt.fehler)audio.cab?.(neu.spiel.art,-1);
      else if(neu.halt>alt.halt || neu.spiel.l.treffer===neu.zeit)audio.cab?.(neu.spiel.art,neu.halt);
    }
    else if(neu.halt>alt.halt && !['sprung','gap'].includes(neu.auftrag.ist.art) && (neu.bonus>alt.bonus || alt.weg.teile[alt.halt]?.aktion!=='bonus') && !neu.fertig) audio.zutat?.(neu.halt,false);
  };
  const auswerten = (): void => {
    for (const m of meldungen.splice(0)) {
      if (m.art === 'geschafft') {
        lupe=TUNING.STORY_LUPE;
        if(!geschichte?.turm&&!geschichte?.unten&&!geschichte?.oper)audio.zutat?.(geschichte?.stand.halt??1,true);
        if(!geschichte?.turm&&!geschichte?.unten&&!geschichte?.oper)audio.film?.ruf('jubelKlein', 0.24);
        auftragBild?.liefere(m.nr);
        const id = AUFTRAEGE[m.nr]?.ende;
        if (id && ZEILEN[id]) funke(ZEILEN[id]);
        G?.geschafft(m.nr,geschichte?.stand.krone??false);
        if(geschichte?.turm?.art==='krone')hud.toast(t('Alle Tore sind offen. Der weiße Streifen gehört dir.'),1.4);
      } else if(m.art==='wechsel'){
        vonVorn(!!geschichte?.turm||!!geschichte?.unten||geschichte?.spiel?.art==='reifen');
        if(geschichte?.oper)hud.toast(t('Erste Runde gewonnen! Folge dem Taktstock.'),2);
        if(geschichte?.spiel?.art==='rennen')hud.toast(t('Erster Sieg! Jetzt hol dir beide Mützen.'),2.6);
      } else if (m.art === 'halt') { if(geschichte?.stand.auftrag.ist.art==='fruehstueck'&&m.halt===0){
          hud.toast(t('Du hast die Brötchen. Fahr zum Kiosk.'),2);
          const id=geschichte.stand.auftrag.abholung;
          if(id&&ZEILEN[id])funke(ZEILEN[id]);
        }
        else auftragBild?.liefere(geschichte?.stand.nr??0, m.halt); }
      else if (m.art === 'ende') {
        const nr = G?.ende();
        if (nr !== null && nr !== undefined) {
          geschichte = new AuftragLauf(nr);
          // Ein voller Spezialbalken verändert Tempo und Sprunghöhe. Nur beim
          // nächsten Auftrag leeren, innerhalb des Finales bleibt er erhalten.
          if (geschichte.platz||geschichte.turm||geschichte.unten||geschichte.oper) setMeter(world, 0);
          vonVorn();
          if (!reden(geschichte.stand.auftrag.id) && !vorfuehren()) ansage(nr);
        }
      } else {
        const spielart=geschichte?.platz||geschichte?.turm||geschichte?.unten||geschichte?.oper||geschichte?.spiel;
        if(!scripted)patzer=TUNING.STORY_PATZER_S;
        else if(spielart)patzer=TUNING.CAB_PAUSE;
        else vonVorn(true);
        hud.panne(geschichte?.grund||'Daneben!');
      }
    }
  };

  const ueberspringen=(e:KeyboardEvent)=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||paused||disposed)return;
    if(rede){if(e.code==='Enter')rede.weiter();return;}
    if(schauspiel){if(e.code==='Space'||e.code==='Enter'||e.code==='KeyP')beendeSchauspiel();return;}
    if(e.code==='KeyT'&&geschichte&&geschichte.stand.fehler>0&&!geschichte.stand.fertig&&patzer<=0){vorfuehren(true);return;}
    // „Beliebige Taste“ heißt auch Enter oder jede andere, die im Spiel nichts tut.
    if(bereit&&!geschichte?.wartetAufV&&!['KeyP','Escape','Tab'].includes(e.code)&&!/^F\d/.test(e.code)){weiter();return;}
    if(e.code!=='KeyP'||meldungen.length)return;
    if(T?.auslassen&&!endEvent){T.auslassen();return;}
    if(!geschichte)return;
    const st=geschichte.stand;
    if(st.fertig||!st.skip)return;
    G?.geschafft(st.nr,false);
    meldungen.push({art:'ende'});
  };
  if(G||T?.auslassen||T?.station)window.addEventListener('keydown',ueberspringen);

  const takeEvents = (): void => {
    const events = driver.takeEvents();
    bus.emitAll(events);
    zuZweit?.nachTick(events, curr);
    auftragTakt(events);
    duellTakt(events);
  };


  const schulter = createSchulter();
  const loop = new FixedLoop({
    onTick: () => {
      if(geschichte?.platz?.unfall||geschichte?.turm?.unfall||geschichte?.unten?.unfall||geschichte?.oper?.unfall||geschichte?.spiel?.unfall)return;
      let raw = gerundet(input.nextTick());
      const tick = world.tick;
      if (tippsperre > 0) {
        tippsperre = BUTTONS.some((b) => raw.held[b]) ? tippsperre - 1 : 0;
        raw = { ...raw, pressed: [], held: OHNE_TASTEN };
      } else if (geschichte && nachholen) {
        nachholen = false;
        const alt = raw.pressed ?? [], neu = (['ollie', 'grind', 'grab'] as const).filter((b) => raw.held[b] && !alt.includes(b));
        if (neu.length) raw = { ...raw, pressed: [...alt, ...neu] };
      }
      if (lenkpause > 0) {
        if (raw.dpad === 'N' && Math.hypot(raw.stick.x, raw.stick.y) < 0.35) lenkpause = 0;
        else { lenkpause--; raw = { ...raw, dpad: 'N', stick: { x: 0, y: 0 } }; }
      }
      raw = schulter(raw, curr.skater.state);
      if (import.meta.env.DEV) raw = (window as Nachfahrt).__nachfahrt?.taste(tick) ?? raw;
      opts.spur?.eingabe(tick, raw);
      const frame = builder.next(raw, tick);
      lastLook = frame.look;
      mouseAcc.x += frame.lookDelta.x;
      mouseAcc.y += frame.lookDelta.y;
      const res = world.step(frame);
      prev = curr;
      curr = res.snapshot;
      loop.setTimeScale(zuZweit ? 1 : curr.timeScale*(lupe>0?0.6:1));
      bus.emitAll(res.events);
      zuZweit?.nachTick(res.events, curr);
      duellTakt(res.events);
      auftragTakt(res.events);
      opts.spur?.danach(tick, curr);
    },
  });

  const zuZweit = opts.mehr?.beginne({
    built, world, stand: () => curr, stage, scene, rig, skaterView, levelView, lighting, fx,
    stelle(pos, dir) {
      builder.reset();
      world.teleport(pos, dir, TUNING.STORY_TEMPO);
      prev = null;
      curr = world.snapshot;
      rig.snapTo(curr);
    },
  }) ?? null;
  if (zuZweit) scene.add(zuZweit.group);

  // --- bus wiring -------------------------------------------------------------------------------
  bus.onAny((e) => {
    opts.spur?.ereignis(e);
    leiter.onEvent(e);
    hud.onEvent(e);
    fx.onEvent(e);
    rig.onEvent(e);
    audio.onEvent(e);
    if (e.type === 'grindStart') input.setRumbleLoop('grindPulse');
    else if (e.type === 'grindEnd' || e.type === 'bail' || e.type === 'runEnd') input.setRumbleLoop(null);
    const r = e.type === 'grindStart' ? null : rumbleForEvent(e);
    if (r) input.rumble(r);
  });
  if (duell && T && !T.story) {
    // Mika sagt ihren Satz einmal je Lauf, nach der ersten guten Kombo.
    let gesagt = false;
    bus.on('comboBanked', (e) => {
      if (gesagt || e.final < TURNIER.GUTE_KOMBO) return;
      gesagt = true;
      const z = STATUS_ZEILEN[T.status];
      if (z) funke(z);
    });
  }
  bus.on('runEnd', (e) => {
    ended = true;
    endEvent = e;
    endTimer = T?.story ? 0 : TUNING.INT_RESULTS_DELAY_S;
  });

  // --- HUD projector (balance meter over the head, ui request) ------------------------------------
  const projV = new Vector3();
  hud.setProjector((p: Vec3): ScreenPoint | null => {
    projV.set(p.x, p.y, p.z).project(rig.camera);
    const visible = projV.z < 1 && projV.x >= -1 && projV.x <= 1 && projV.y >= -1 && projV.y <= 1;
    return { x: ((projV.x + 1) / 2) * stage.width, y: ((1 - projV.y) / 2) * stage.height, visible };
  });

  const onCanvasClick = (): void => {
    if (!paused && !ended) input.requestPointerLock();
  };
  opts.canvas.addEventListener('click', onCanvasClick);

  audio.playMusic(geschichte?.oper||geschichte?.unten||geschichte?.turm?null:'run');
  rig.snapTo(curr);
  let firstFrame = true;

  const enterScripted = (): void => {
    if (scripted) return;
    scripted = true;
    begonnen = true;
    if (rede) { rede.schliesse(); rede = null; }
    beendeSchauspiel();
    if (vorlauf > 0) {hud.vorlauf(0);vorlauf=schau=0;}
    loop.pause();
  };

  const session: GameSession = {
    levelId: built.def.id,
    mode: opts.mode,
    bus,
    get snapshot() {
      return curr;
    },
    get paused() {
      return paused;
    },
    get ended() {
      return ended;
    },
    get duell() {
      return duell?.stand ?? null;
    },
    get lastFrame() {
      return builder.last;
    },
    async warm() {
      // Erst Figur und Bilder der Welt laden: spart das zweite Übersetzen der Shader.
      await Promise.all([warmLook(scene, stage.renderer.renderer), skaterView.bereit, turnierBild?.bereit, auftragBild?.bereit, zuZweit?.bereit]);
      durchblick(skaterView.rahmen);
      // Link every program of the run scene (level, skater, NPCs, FX meshes, hidden ones included:
      // three's compile walks all materials) through KHR_parallel_shader_compile before the first frame.
      scene.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
      await warmScene(stage.renderer.renderer, scene, rig.camera, post.ziel);
      // Generalprobe: alles einmal wirklich zeichnen, auch was sonst erst beim ersten Trick auftaucht
      // (Funken, Staub, Spur). Sonst hakt es genau beim ersten Sprung.
      // Das erste Bild backt das Licht. Es muss vorher kommen, sonst stehen darin auch Dinge, die im Alltag unsichtbar sind.
      rig.snapTo(curr);
      post.render(0);
      const ruhe = generalprobe(scene);
      rig.snapTo(curr);
      zuZweit?.probe(curr);
      try {
        post.render(0);
        post.setGlowing(true);
        post.render(0);
        post.setGlowing(false);
        // Großereignisse blenden sich im Alltag selbst aus: beide einmal an mehreren Stellen ihres Ablaufs zeichnen, mit vollem Rudel und wildem Himmel.
        for (const nr of [0, 1] as const) for (const seit of [0.4, 1.6, 4, 6.5, 10, 14, 18, 22, 24.5]) {
          leiter.probe(nr, seit);
          himmel.update();
          post.render(0);
        }
      } finally {
        leiter.ruhe();
        ruhe();
        zuZweit?.ruhe();
      }
      // Dieses Bild kann kurz zu sehen sein, also ein richtiges.
      levelView.update(curr, 0);
      skaterView.update(curr, 0);
      if (duell) turnierBild?.update(duell.stand, 1, 0);
      if (geschichte) auftragBild?.update(geschichte.stand, curr.skater.pos, 0);
      fx.update(curr, 0);
      post.render(0);
      // Nach einem Update baut der Grafikchip hier alle Pipelines neu. Wer früher losfährt, fährt in den Rückstau.
      await gpuFertig(stage.renderer.renderer, TUNING.GENERALPROBE_WARTEN_S);
    },
    pause(reason) {
      if (paused || disposed) return;
      paused = true;
      loop.pause();
      input.setRumbleLoop(null);
      input.exitPointerLock();
      audio.setPaused(true);
      zuZweit?.pause(true);
      bus.emit({ type: 'pause', tick: world.tick, paused: true, reason });
      opts.spur?.raus(true);
    },
    resume() {
      if (!paused || disposed) return;
      paused = false;
      if (!scripted) loop.resume();
      audio.setPaused(false);
      zuZweit?.pause(false);
      bus.emit({ type: 'pause', tick: world.tick, paused: false, reason: 'player' });
    },
    neustart() {
      if (!geschichte) return false;
      if (rede) { rede.schliesse(); nachRede(); return true; }
      if (schauspiel) { beendeSchauspiel(); return true; }
      if (geschichte.stand.fertig||geschichte.oper?.art==='cass') return true;
      geschichte.neustart();
      vonVorn(true);
      return true;
    },
    render(realDt) {
      if (disposed) return;
      if (!begonnen) beginne();
      const dtS = scripted ? scriptDt : realDt;
      scriptDt = 0;
      if(!paused)lupe=Math.max(0,lupe-dtS);
      /** Vergangene Spielzeit in der Vorführung, sonst null. */
      let gespielt: number | null = null;
      if (rede) {
        const { held } = input.nextTick();
        if (!paused) {
          redeZeit += realDt;
          const taste = held.ollie;
          if (taste && !redeTaste) rede.weiter();
          redeTaste = taste;
          rede?.update(realDt);
        }
      } else if (schauspiel && !paused && schau <= 0) {
        input.nextTick();
        gespielt = spieleVor(schauspiel, realDt);
      } else if (!paused && patzer>0) {
        input.nextTick();
        patzer-=dtS;
        if(patzer<=0){
          const grund=geschichte?.grund||'Daneben!';
          vonVorn(true);
          if(!scripted){bereit=true;losgelassen=false;hud.panne(grund,true);}
        }
      } else if (bereit && !scripted && !paused) {
        const raw=input.nextTick();
        const gedrueckt=raw.dpad!=='N'||Math.hypot(raw.stick.x,raw.stick.y)>.35||BUTTONS.some(b=>raw.held[b]);
        if(!gedrueckt)losgelassen=true;
        if((gedrueckt&&losgelassen||raw.pressed?.length)&&(!geschichte?.wartetAufV||raw.held.grind)){
          weiter();
        }
      } else if (!scripted && !paused && vorlauf > 0) {
        vorlauf -= dtS;
        const wartet = !!geschichte?.wartetAufV && !input.nextTick().held.grind;
        if (!geschichte?.wartetAufV) input.nextTick();
        else if (wartet && vorlauf <= 0) {
          vorlauf = 0.001;
          if (!gerufen) hud.toast(t('Halte V! Dann geht es los.'), 60);
          gerufen = true;
        } else if (!wartet && gerufen) { gerufen = false; hud.toast(t('Halte V! Dann geht es los.'), 0.01); }
        schau = Math.max(0, schau - dtS);
        const n = schau > 0 ? 0 : Math.ceil(vorlauf);
        if (n !== gezaehlt) {
          gezaehlt = n;
          hud.vorlauf(n);
          if(n===0&&T?.hilfe)hud.toast(t(T.auslassen?'Deine Tricks zählen doppelt. Mit P kannst du diese Station überspringen.':'Deine Tricks zählen jetzt doppelt.'),T.auslassen?T.plan.runde.dauerS:4);
          audio.uiSound(n > 0 ? 'move' : 'confirm');
        }
      } else if (zuZweit?.steht && !scripted && !paused) input.nextTick();
      else if (!scripted && !paused) { loop.frame(dtS); opts.spur?.bild(BILDUHR.echtMs, BILDUHR.rechenMs, stage.renderer.renderer.getPixelRatio() * (stage.quality.innen ?? 1), VIEWPORT.heightPx, stage.renderer.renderer.info, TEMPO.takt > 1); }
      else if (!scripted) input.nextTick(); // drain edges that arrive while paused
      if (meldungen.length) auswerten();
      if (disposed) return;
      const zeigt = schauspiel?.v ?? null;
      const alpha = zeigt ? zeigt.anteil : scripted ? 1 : loop.alpha;
      /** Figur und Funken laufen in der Vorführung so schnell wie das Gezeigte. */
      const dtF = gespielt ?? dtS;
      const view = lerpSnapshot(prev, curr, alpha);
      if (firstFrame) {
        rig.snapTo(view);
        firstFrame = false;
      }
      const stand = duell?.stand ?? null, F = RUMMEL.fans;
      if (F && stand) {
        const g = duell?.gegner?.pos;
        F.spieler = stand.aufSpieler;
        F.gegner = stand.aufGegner;
        F.hitzeG = Math.max(0.12, F.hitzeG - dtS * 0.25);
        if (stand.moment !== null) F.hitze = 1;
        if (g) [F.gx, F.gy, F.gz] = [g.x, g.y, g.z];
      }
      RUMMEL.kroneWeg = geschichte?.turm?.art==='krone';
      RUMMEL.zimmerDunkel = geschichte?.turm?.art === 'glas';
      RUMMEL.buehne = !!geschichte?.oper;
      RUMMEL.ohneSchwung = !!geschichte?.platz || !!geschichte?.unten || !!geschichte?.spiel || !!geschichte?.turm?.ohneSchwung;
      RUMMEL.ohneSchleudern = geschichte?.ohneSchleudern ?? false;
      RUMMEL.eigenRuhe = !!geschichte || !!duell;
      RUMMEL.auftrag = !!geschichte;
      if (!paused) leiter.update(view, dtS, audio.puls);
      himmel.update();
      bahnFrei(built, geschichte?.stand ?? null);
      levelView.update(view, dtS);
      zuZweit?.vorFigur(view, dtS, alpha);
      const halb=geschichte?.unten?.l;
      if(halb?.art==='brett'&&!halb.luft&&view.skater.state!=='Grind'){
        skaterView.update({...view,skater:{...view.skater,pose:halb.n>=5?'crouch':'manual',posePhase:halb.brett.neigung*.5+.5}},dtF);
      }else if(geschichte?.platz?.l.zug){
        const l=geschichte.platz.l;
        skaterView.update({...view,skater:{...view.skater,pose:'roll',crouchCharge:0}},dtF);
        const d=l.n===1?-1:1;
        skaterView.rahmen.rotateOnWorldAxis(new Vector3(0,0,1),-d*(.29+.17*Math.sin(5.1*(l.zeit-l.start))));
      }else skaterView.update(view, dtF);
      const kran=geschichte?.platz?.l;
      if(kran?.art==='magnet'){
        // Das Brett trifft das Dach und folgt dem Blech beim Eindrücken.
        const fall=kran.start>=0&&!kran.zug && kran.zeit-kran.flug>.55;
        const u=fall?Math.min(1,(kran.zeit-kran.flug-.55)*2.6):Math.max(0,1-(kran.zeit+(auftragBild?.platz.auslauf??0)-kran.treffer)*5.2);
        if(u>0){
          skaterView.rahmen.position.y+=1.94*u;
          skaterView.rahmen.position.x-=((fall?kran.n:kran.n-1)===1?-1:1)*1.5*u;
        }
      }
      if(probe)probe.position.y=geschichte?.pegel??-50;
      if (stand && turnierBild) turnierBild.update(stand, alpha, dtS,view.skater.pos);
      // Das Publikum hat sich in levelView bewegt: Wer dabei geschubst wurde, wird jetzt laut.
      for (const k of RUMMEL.klaenge.splice(0)) if (!paused) audio.eigen?.(k, RUMMEL);
      for (const r of RUMMEL.rempler.splice(0)) {
        if (paused) continue;
        audio.rempler?.(r, RUMMEL);
        if (r.was === 'schubs') input.rumble('gap');
      }
      fx.update(view, paused ? 0 : dtF);
      rig.update(view, { stick: lastLook, mouseDeltaPx: { x: mouseAcc.x, y: mouseAcc.y } }, dtS);
      // Seitlicher Blick entlang der Zutaten. Die Kamera selbst bleibt am Fahrwerk.
      const aufgabe=geschichte?.stand.auftrag;
      const standAuftrag=geschichte?.stand, zielTeil=standAuftrag?.weg.teile[standAuftrag.halt];
      const spiel=standAuftrag?.spiel;
      if(standAuftrag?.platz)blickPlatz(rig.camera,standAuftrag.platz,view.skater.pos,standAuftrag.fertig);
      if (standAuftrag?.turm) {
        // Nur beim ersten Vorlauf die ganze Glasfläche zeigen. Im Aufnahmebetrieb
        // ersetzt das erste, angehaltene Bild den normalen Countdown.
        const vorstellen = standAuftrag.fehler === 0 && standAuftrag.zeit === 0 &&
          (vorlauf > TUNING.STORY_START_S - 1.3 || scripted);
        blickTurm(rig.camera, standAuftrag.turm, view.skater.pos, standAuftrag.fertig, vorstellen);
      }
      if(standAuftrag?.unten)blickUnten(rig.camera,standAuftrag.unten,view.skater.pos,standAuftrag.fertig);
      if(standAuftrag?.oper)blickOper(rig.camera,standAuftrag.oper,view.skater.pos,standAuftrag.fertig);
      if(spiel){
        const cam=rig.camera,seit=spiel.l.zeit-spiel.l.treffer;
        const p=view.skater.pos;
        if(spiel.unfall){
          // Beim Fehlschlag sieht man seitlich, wer wen erwischt hat.
          const d=spiel.bahn.richtung(spiel.unfall.s),a=Math.atan2(d.z,d.x);
          const breit=spiel.art==='taxi'||spiel.art==='fahne'||spiel.art==='reifen';
          const ab=breit?11:6;
          cam.position.set(p.x-4*Math.cos(a)-ab*Math.sin(a),p.y+(breit?5:3.45),p.z-4*Math.sin(a)+ab*Math.cos(a));
          const voraus=spiel.art==='fahne'?-1:breit?6:0;
          cam.lookAt(p.x+voraus*d.x,p.y+1,p.z+voraus*d.z);
          if(spiel.art==='kugel'&&patzer<TUNING.CAB_PAUSE-.16)skaterView.rahmen.scale.y*=.15;
        }else if(standAuftrag?.fertig&&spiel.art==='rennen'){
          cam.position.set(p.x+5,p.y+2.6,p.z+5);
          cam.lookAt(p.x-1,p.y+1,p.z);
        }else if(standAuftrag?.fertig&&spiel.art==='kugel'){
          cam.position.set(93,4.35,55);
          cam.lookAt(98.4,2.05,48);
        }else if(standAuftrag?.fertig&&['taxi','essen','fahne','daecher'].includes(spiel.art)){
          const d=spiel.bahn.richtung(spiel.l.s);
          const ab=spiel.art==='fahne'?8:6;
          cam.position.set(p.x-3*d.x-ab*d.z,p.y+3.25,p.z-3*d.z+ab*d.x);
          cam.lookAt(p.x+1.6*d.x,p.y+1.4,p.z+1.6*d.z);
        }else if(spiel.art==='reifen'){
          const {s,rad,radQ}=spiel.l;
          const u=Math.min(1,Math.max(0,(rad-88)/14));
          const v=Math.max(0,1-s/30);
          const platz=spiel.bahn.ort((s-6)*(1-u)+98*u,-4.1*v-6*u,6.65-2.85*u+1.1*v);
          const blick=spiel.bahn.ort((s+8)*(1-u)+107*u,radQ*u,1.3+u);
          cam.position.copy(platz);cam.lookAt(blick.x,blick.y,blick.z);
        }else if(spiel.art==='kugel'){
          const a=spiel.l.s/R;
          // Hoch genug, um über die Kugel hinweg auf Figur und Schranke zu schauen.
          cam.position.set(p.x-9.2*Math.cos(a)-2.6*Math.sin(a),p.y+6.6,p.z-9.2*Math.sin(a)+2.6*Math.cos(a));
          cam.lookAt(p.x+4*Math.cos(a),p.y+.3,p.z+4*Math.sin(a));
        }
        if(dtS>0&&seit>=0&&seit<.27)cam.translateY(Math.sin(seit*74)*(.27-seit)*.26);
        cam.updateMatrixWorld();
      }
      if(built.def.id==='westside'&&(!spiel||spiel.art==='essen')){
        // Bei einem Ollie im Erdgeschoss darf die Kamera nicht durch die Rampe steigen.
        const cam=rig.camera,p=view.skater.pos;
        const {s,q}=koordinaten(cam.position,6*DECK);
        const deck=hoehe(s);
        if(q>=-10.5&&q<=18&&p.y+1<deck&&cam.position.y>deck-1.25){
          const boden=Math.max(1.05,deck-1.25);
          if(cam.position.y>boden){
            cam.getWorldDirection(projV).multiplyScalar(8).add(cam.position);
            cam.position.y=boden;
            cam.lookAt(projV);
            cam.updateMatrixWorld();
          }
        }
      }
      // Die Spielarten setzen ihre Kamera selbst. Steht dabei eine Wand oder Decke im Weg, rückt sie davor.
      if(standAuftrag&&!standAuftrag.fertig&&(spiel||standAuftrag.platz||standAuftrag.turm||standAuftrag.unten||standAuftrag.oper)){
        const cam=rig.camera,p=view.skater.pos,u=view.skater.up;
        projV.set(p.x+u.x*.9,p.y+u.y*.9,p.z+u.z*.9);
        const weit=projV.distanceTo(cam.position);
        if(weit>.5&&weit<16){
          const hit=strahl(projV,{x:(cam.position.x-projV.x)/weit,y:(cam.position.y-projV.y)/weit,z:(cam.position.z-projV.z)/weit},weit+.3);
          const g=hit===null?1:Math.max(.2,(hit-.3)/weit);
          sicht=g<sicht||dtS===0?g:Math.min(g,sicht+dtS*1.6);
          if(sicht<1){cam.position.lerpVectors(projV,cam.position,sicht);cam.updateMatrixWorld();}
        }
      }
      const linie=standAuftrag?.weg.teile[0]?.aktion;
      const blick=linie ? (zielTeil?.aktion==='grind'?2.15:zielTeil?.aktion==='manual'?1.55:0) : aufgabe?.ist.art==='schiene'?2.15:aufgabe?.ist.art==='manual'?1.55:0;
      seitlich=linie ? seitlich+(blick-seitlich)*(1-Math.exp(-dtS*8)) : blick;
      if(dtS>0 && seitlich>0.01){
        const cam=rig.camera;
        cam.getWorldDirection(projV).multiplyScalar(10).add(cam.position);
        cam.translateX(seitlich);
        cam.lookAt(projV);
        cam.updateMatrixWorld();
      }
      if(dtS>0 && aufgabe?.ist.art==='fahne' && standAuftrag && standAuftrag.weg.teile.length-standAuftrag.halt<=4 && !standAuftrag.fertig){
        const anstieg=aufgabe.id==='K2_M04'?0.24:0.065;
        rig.camera.rotateX(anstieg*Math.min(1,Math.max(0,(Math.abs(aufgabe.ziel[0]-view.skater.pos.x)-4)/13)));
        rig.camera.updateMatrixWorld();
      }
      if(geschichte?.stand.fertig && geschichte.stand.auftrag.ist.art==='fahne' && geschichte.stand.zeit>0 && lupe<=0){
        const [x,y,z]=geschichte.stand.auftrag.ist.mast;
        if (built.def.id==='galleria')rig.camera.position.set(x-0.64,y+2.03,z+2.8);
        else rig.camera.position.set(x+0.53,y+1.86,z+1.05);
        rig.camera.lookAt(x,y+1.65,z+0.16);
        rig.camera.updateMatrixWorld();
      }
      if (zeigt && geschichte) {
        const st = geschichte.stand, { start, ziel, ist } = st.auftrag;
        if (zeigt.ziel) schauspiel!.cam.ziel(rig.camera, ist.art === 'spiel' || ist.art === 'oper' ? start.pos : ziel, start.pos, start.dir, zeigt.wand / TUNING.VORSCHAU_ZIEL_S);
        else schauspiel!.cam.schnitt();
        if (!zeigt.ziel && st.weg.teile[0]?.aktion) schauspiel!.cam.folge(rig.camera, view.skater.pos, view.skater.vel, zeigt.nah, dtS);
      }
      mouseAcc.x = 0;
      mouseAcc.y = 0;
      lighting.update(view.skater.pos);
      scene.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
      post.setGlowing(view.special.glowing);
      if(werkBild&&world.werk){
        const art=geschichte?.stand.auftrag.ist.art;
        const warnung=zielTeil?.wechsel ? {...world.werk,warnung:true,ziel:49 as const} : world.werk;
        werkBild.update(warnung,vorlauf>0 && !schauspiel && (art==='rampe'||art==='pogo'));
      }
      if (ansicht && schau > 0) {
        const u = 1 - schau / TUNING.STORY_BLICK_S, k = u * u * (3 - 2 * u), [a, c, z] = ansicht;
        rig.camera.position.set(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k);
        rig.camera.up.set(0, 1, 0);
        rig.camera.lookAt(z[0], z[1], z[2]);
        rig.camera.updateMatrixWorld();
      }
      if (rede && schau <= 0) {
        // Schräg von vorn, langsam um den Fahrer herum. Eine Wand im Weg holt die Kamera näher heran.
        const p = view.skater.pos, v = view.skater.vel, cam = rig.camera;
        const a = Math.atan2(v.z, v.x) + 0.75 + redeZeit * 0.05, weit = TUNING.GESPRAECH_KAMERA_M;
        projV.set(p.x, p.y + 1.15, p.z);
        const hin = { x: Math.cos(a) * 0.96, y: 0.2, z: Math.sin(a) * 0.96 }, wand = strahl(projV, hin, weit + 0.3), l = wand === null ? weit : Math.max(1.8, wand - 0.3);
        cam.position.set(p.x + hin.x * l, p.y + 1.15 + hin.y * l, p.z + hin.z * l);
        cam.up.set(0, 1, 0);
        cam.lookAt(projV);
        cam.updateMatrixWorld();
      }
      const beiRudi = geschichte?.stand.auftrag.id === 'K4_M05' && vorlauf > 1;
      if (beiRudi) {
        for (const { layers } of tribuene) layers.disableAll();
        rig.camera.position.copy(RUDI_KAMERA);
        rig.camera.lookAt(68.29, 1.63, 25.49);
        rig.camera.updateMatrixWorld();
      }
      if(geschichte && auftragBild){
        const st=geschichte.stand;
        // Im Zielbild der Vorführung schwebt schon das letzte Stück der Strecke.
        auftragBild.update(zeigt?.ziel && st.weg.teile[0]?.aktion ? {...st,halt:st.weg.teile.length-1} : st,view.skater.pos,paused?0:dtS,beiRudi);
      }
      const wohin = geschichte && auftragBild && !schauspiel && !rede && !beiRudi && !geschichte.stand.fertig && patzer <= 0 ? wohinJetzt(geschichte.stand) : null;
      wegpfeil?.update(view.skater.pos, wohin, paused ? 0 : dtS);
      if(!beiRudi)auftragBild?.teile.freieSicht(rig.camera.position);
      // Nur für den Schlussblick die Decke und den hängenden Donut vor der Kamera abschneiden.
      const ueberblick=standAuftrag?.platz?.art==='domino' && standAuftrag.fertig;
      zuZweit?.nachKamera(rig.camera, stage.width, stage.height, dtS);
      const nah=rig.camera.near;
      if(ueberblick){rig.camera.near=44.5;rig.camera.updateProjectionMatrix();}
      // Zwischenbilder nur in der freien Fahrt: Szenen haben Schnitte, geteilte Bildschirme mehrere Kameras.
      TEMPO.darf = !paused && !zuZweit?.zeichne && !schauspiel && !rede && !zeigt && schau <= 0 && !beiRudi && !ueberblick && standAuftrag?.platz?.art !== 'foto';
      if (zuZweit?.zeichne) zuZweit.zeichne(post, dtS); else post.render(dtS);
      if(ueberblick){rig.camera.near=nah;rig.camera.updateProjectionMatrix();}
      if(standAuftrag?.platz?.art==='foto')auftragBild?.platz.abzug(standAuftrag.platz,opts.canvas,rig.camera);
      if (beiRudi) for (const { layers, maske } of tribuene) layers.mask = maske;
      if (!schauspiel || schau > 0) hud.update(view, dtS);
      if (geschichte && auftragBild && !schauspiel && !rede) {
        const st = geschichte.stand, [zx, zy, zz] = st.ziel, p = view.skater.pos;

        // Wo das Ziel im Bild liegt; hinter der Kamera gespiegelt, damit der Pfeil am Rand in die richtige Richtung zeigt.
        const zielOper=st.platz?.ziel??st.turm?.ziel??st.unten?.ziel??st.oper?.ziel;
        projV.copy(wohin??zielOper??auftragBild.teile.ziel).applyMatrix4(rig.camera.matrixWorldInverse);
        const hinten = projV.z > 0;
        projV.applyMatrix4(rig.camera.projectionMatrix);
        const k = hinten ? -1 : 1;
        hud.auftrag(st, beiRudi || ((st.platz||st.turm||st.unten||st.oper)&&!zielOper) || st.spiel ? undefined : { x: projV.x * k, y: hinten ? -1 : projV.y, hinten, m: Math.hypot((zielOper?.x??zx) - p.x, (zielOper?.y??zy) - p.y, (zielOper?.z??zz) - p.z) });
      }
      if (funkWarte && !paused && (funkWarte.s -= dtS) <= 0) { funke(funkWarte.z); funkWarte = null; }
      if (stand && turnierBild) hud.duell(stand, turnierBild.schild(alpha));
      audio.update(paused || (zeigt && !zeigt.nah) ? null : view, dtS);
      if (endEvent && !endFired) {
        endTimer -= dtS;
        if (endTimer <= 0) {
          endFired = true;
          opts.onRunEnd(endEvent);
        }
      }
    },
    resize(w, h) {
      rig.setAspect(zuZweit?.format?.(w, h) ?? w / h);
      post.setSize(w, h);
    },
    setQuality(q: QualitySettings) {
      lighting.setQuality(q);
      post.setQuality(q);
      fx.setQuality(q);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      rede?.schliesse();
      opts.spur?.raus(true);
      input.setRumbleLoop(null);
      input.exitPointerLock();
      if(G||T?.auslassen||T?.station)window.removeEventListener('keydown',ueberspringen);
      opts.canvas.removeEventListener('click', onCanvasClick);
      hud.setProjector(null);
      bus.clear();
      leiter.ruhe();
      RUMMEL.kroneWeg = false;
      RUMMEL.fans = null; abgussVon(null);
      himmel.dispose();
      post.dispose();
      fx.dispose();
      skaterView.dispose();
      zuZweit?.dispose();
      turnierBild?.dispose();
      probe?.geometry.dispose();probe?.material.dispose();
      werkBild?.dispose();
      auftragBild?.dispose();
      wegpfeil?.dispose();
      funkt?.stopp();
      hud.auftrag(null);
      levelView.dispose();
      lighting.dispose();
      lassLos();
    },
    debug: {
      setInput(inp) {
        enterScripted();
        driver.setInput(inp);
      },
      step(n) {
        enterScripted();
        const steps = Math.max(0, Math.floor(n));
        scriptDt += steps / TUNING.SIM_HZ;
        if(patzer>0)return curr;
        for (let i = 0; i < steps; i++) {
          if(geschichte?.platz?.unfall||geschichte?.turm?.unfall||geschichte?.unten?.unfall||geschichte?.oper?.unfall||geschichte?.spiel?.unfall)break;
          prev = curr;
          driver.step(1);
          curr = world.snapshot;
          takeEvents();
        }
        const last = builder.last;
        if (last) lastLook = last.look;
        prev = curr;
        return curr;
      },
      teleport(pos, dir, speed) {
        driver.teleport(pos, dir, speed);
        prev = null;
        curr = world.snapshot;
        rig.snapTo(curr);
      },
      wahn: (koenig) => setWahn(world, koenig),
      punkte: (n) => setPunkte(world, n),
      fillSpecial: () => setMeter(world, TUNING.F_METER_FULL),
      comboBanked: () => world.lastBanked,
      runScore: () => world.snapshot.run.score,
      resume() {
        if (!scripted) return;
        scripted = false;
        if (!paused) loop.resume();
      },
    },
  };
  return session;
}
