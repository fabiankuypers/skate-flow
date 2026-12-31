/**
 * src/flow/world.ts: der Fahrkern. Ein fester Schritt je InputFrame (120 Hz), deterministisch aus
 * (seed, Eingaben). Regeln, die das Gefühl tragen (recherche/03-physikwerte.md, Abschnitt 2):
 *
 * 1. Wechselt die Fläche, wird das Tempo gedreht, nie gekürzt. Nur die Landung verwirft den Anteil
 *    senkrecht zum Boden.
 * 2. Das Brett rutscht nie seitlich: Lenken dreht Tempo und Nase zusammen, immer gleich schnell.
 * 3. Vert ist eine senkrechte Ebene an der Lippe. Man fliegt in ihr hoch und in ihr zurück.
 * 4. Rails fängt man nur in der Luft und nur mit gehaltener Taste; geprüft wird der ganze Flugweg.
 * 5. Was die Hand vorbereitet (Ollie laden, Manual-Paar, Transfer-Taste), bleibt über Landungen,
 *    Rails und Kanten hinweg gespeichert.
 *
 * Richtungen: fwd = Fahrtrichtung. rev = Brett zeigt mit dem Heck voraus (rückwärts gelandet).
 */
import { ringAnteil } from '../levels/schleudern';
import { endeVon, randRinge, reiseBahn, rutschLage, type ReiseBahn, type ReiseDef } from '../levels/reisen';
import { torRinge } from '../levels/tore';
import { DEG, RAD, add3, cross3, dot3, len3, norm3, rotate3, scale3, slerpQuat, sub3 } from '../core/math';
import { createRng } from '../core/rng';
import { ticks, tickSeconds, TUNING as T } from '../core/tuning';
import type { SimEvent } from '../core/events';
import type {
  BailReason, BaseTrickId, DirOrNeutral, EnhancedFlipId, FlatId, FlipId, GrabId, GrindTypeId, InputFrame, LandView, LetterId, LipId, ManualId, PoseId, Quat, SaltoId,
  SimSnapshot, SkaterSnapshot, SkaterStateName, SpecialId, SpeedTier, SurfaceFlags, SurfaceTag, TweakedGrabId, Vec3,
} from '../core/types';
import { enhancedOf, FLAT_FLIP, flatFolge, FLIP_BY_DIR, FLIP_DOPPELT, HUEPFT, STEHT_IM_FLAT, getTrick, GRAB_BY_DIR, GRIND_DOPPELT, POST_DOPPELT, grindFolge, type GrindTaste, grindTypeFromDir, lipFolge, lipFromDir, SALTO_DOPPELT, specialFor } from '../data/tricks';
import { Werk, antrieb } from './werk';
import { railBuckel, railNeben, railSperre } from './railWand';
import { punktAn, type Bruecke } from '../levels/lib/bruecken';
import type { BuiltRail, RailSegment, RinnePrim } from '../levels/types';
import { createCollisionWorld, type SurfaceHit } from '../sim/collision';
import { createGapTracker, type GapFeed } from '../sim/gaps';
import { angleDeg, basisQuat, normOr, plain, projectOnPlane, rotateAbout, rotateToward, signedAngleAbout, slopeOf, UP } from '../sim/physics/vec';
import { railOnToeSide, railPointAt } from '../sim/rails';
import { type BankedCombo, createRun, newGoals, runView, stepClock, triggersHit } from '../sim/run';
import type { SkaterWorld, WorldConfig, WorldStepResult } from '../sim/types';
import { Balance } from './balance';
import { buildLips, findAcidDrop, findRampe, findTransfer, type Lip, nearestLip, onLip, type TransferTarget } from './lips';
import { type Element, quality, Score } from './score';
import { Rummelplatz } from './rummel';
import { Walker, type WalkMode } from './walk';
import { zielsprung } from './zielsprung';

type Mode = 'ground' | 'air' | 'rail' | 'lip' | 'wallride' | 'wallplant' | 'bail' | 'getup' | 'end' | WalkMode;

interface Ground {
  n: Vec3;
  point: Vec3;
  tag: SurfaceTag;
  id: string;
}

interface Vert {
  /** Waagerecht, von der Wand in die Rampe. */
  h: Vec3;
  railId: string | null;
  /** Kein Rückdrehen (Spieler hat lange gehalten oder fliegt genau senkrecht). */
  autoturn: boolean;
}

interface Flight {
  target: TransferTarget;
  start: number;
  end: number;
  /** Ausrichtung am Start; null beim Acid Drop (dort steht man schon). */
  h: Vec3 | null;
  dir: Vec3;
  yaw0: number;
  acid: boolean;
  /** Rampe zu Rampe mit gleicher Blickrichtung: Er bleibt in der Ebene, fliegt über die Lücke und darf weiter drehen. */
  seit?: true;
}

interface AirTrick {
  kind: 'flip' | 'grab' | 'special' | 'salto';
  id: BaseTrickId;
  start: number;
  /** Letzter Druck auf dieselbe Taste: So lange gilt der nächste als Steigerung. */
  druck: number;
  /** Salto: Drehsinn je nach Fahrt vorwärts oder rückwärts. */
  sinn?: 1 | -1;
  /** null = wird noch gehalten. */
  end: number | null;
  len: number;
  released: number | null;
  minHold: number;
  el: Element;
}

interface RailRun {
  rail: BuiltRail;
  s: number;
  dir: 1 | -1;
  type: GrindTypeId;
  travelled: number;
  /** Anteil von travelled auf früheren, nahtlos verbundenen Rails. */
  davor?: number;
  since: number;
}

/** Anteil eines gehaltenen Specials, ab dem die Haltung stehen bleibt, bis die Taste losgelassen wird. */
const SPECIAL_HALT = 0.7;
/** Fortschritt der Haltung 0..1 nach so vielen Ticks: bleibt bei SPECIAL_HALT stehen und läuft nach dem Loslassen zu Ende. */
export const specialGriff = (seit: number, los: number | null, len: number): number => {
  const frei = seit / Math.max(1, len);
  if (los === null) return Math.min(SPECIAL_HALT, frei);
  return Math.min(1, los / Math.max(1, len) <= SPECIAL_HALT ? frei : SPECIAL_HALT + (seit - los) / Math.max(1, len));
};

const NEVER = -1_000_000;
const FLAT_DEG = 12;

export interface FlowDebug {
  readonly mode: Mode;
  readonly vert: boolean;
  readonly transfer: boolean;
  readonly surfaceId: string | null;
  readonly manual: ManualId | null;
  readonly charge: number;
  readonly meter: number;
  readonly railId: string | null;
  /** Schiene, auf die der letzte seitliche Absprung gezielt hat. */
  readonly zielId: string | null;
  /** Rail, die ihn in diesem Schritt aufgehalten oder abgelenkt hat. */
  readonly sperreId: string | null;
}

const DEBUG = new WeakMap<SkaterWorld, () => FlowDebug>();
const WAHN = new WeakMap<SkaterWorld, (koenig?: boolean) => void>();
const METER = new WeakMap<SkaterWorld, (v: number) => void>();
const PUNKTE = new WeakMap<SkaterWorld, (n: number) => void>();
/** Zu zweit (src/mehr/): umgeworfen werden und eine neue Runde beginnen. Beides wirkt im nächsten Tick. */
export const EINGRIFF = new WeakMap<SkaterWorld, { umwerfen(): void; neueRunde(): void; /** Anteil am Höchsttempo: Die Krone ist schwer. */ tempo(f: number): void }>();

export function flowDebug(w: SkaterWorld): FlowDebug | null {
  return DEBUG.get(w)?.() ?? null;
}

/** Proben: Die Wahnsinn-Leiste ist sofort voll. */
export function setWahn(w: SkaterWorld, koenig = false): void {
  WAHN.get(w)?.(koenig);
}

export function setMeter(w: SkaterWorld, points: number): void {
  METER.get(w)?.(points);
}

/** Proben: Punkte schenken. */
export function setPunkte(w: SkaterWorld, n: number): void {
  PUNKTE.get(w)?.(n);
}

/** Dreht v in die Ebene mit Normale n und behält die Länge. */
function turnInto(v: Vec3, n: Vec3): Vec3 {
  const l = len3(v);
  const p = projectOnPlane(v, n);
  const pl = len3(p);
  return pl > 1e-6 ? scale3(p, l / pl) : { x: 0, y: 0, z: 0 };
}

const has = (d: DirOrNeutral, c: 'U' | 'D' | 'L' | 'R'): boolean => d !== 'N' && d.includes(c);

export function createWorld(config: WorldConfig): SkaterWorld {
  const level = config.level;
  let col = createCollisionWorld(level.collider);
  const werk=level.def.id==='stahlwerk'?new Werk(config.regel?.werk??(config.regel?'still':'eins'),level.collider,col):null;
  const lips = buildLips(level, col);
  const bandLippen = new Set(level.def.primitives.flatMap((p) => (p.kind === 'rinne' && p.zug ? [...p.rimRailIds] : [])));
  /** Laufende Bahnen nach Flächen-Id. */
  const baender = new Map(level.def.primitives.flatMap((p): [string, RinnePrim][] => (p.kind === 'rinne' && p.zug ? [[p.id, p]] : [])));
  const gaps = createGapTracker(level);
  const rng = createRng(config.seed);
  const bal = new Balance(rng);
  /** Zuletzt gehaltene Seite beim Balancieren und der Zeigerstand in dem Moment. */
  let pressSide: -1 | 0 | 1 = 0;
  let pressNeedle = 0;
  const score = new Score();
  const platz = new Rummelplatz(level, score, createRng(config.seed ^ 0x5eed), (e) => events.push(e), config.crazy ?? true, config.krone ?? false, config.trophaeen ?? 0, config.regel !== undefined);
  let run = createRun(level, config.mode, config.runLengthS ?? T.RUN_LENGTH_S);
  const regel = config.regel;
  /** Himmelstore, Inseln und Reisen gehören zur freien Fahrt. */
  const eng = regel !== undefined && !regel.offen;
  const dach = (p:Vec3):SurfaceHit|null=>{
    const d=regel?.fahrt?.boden(p);
    return d?{point:{...p,y:d.y},normal:UP,distance:0,tag:'solid',surfaceId:d.id,triangle:-1,front:true}:null;
  };
  // Im Turnier zählt nur die Hausregel: keine Buchstaben.
  if (regel) run = { ...run, letters: Object.fromEntries((Object.keys(run.letters) as LetterId[]).map((l) => [l, true])) as typeof run.letters };

  let tick = 0;
  let started = false;
  let stoss = false;
  let events: SimEvent[] = [];
  let I: InputFrame | null = null;

  // --- Körper ---
  let mode: Mode = 'ground';
  let modeTick = 0;
  let pos: Vec3 = plain(level.spawn.pos);
  let vel: Vec3 = { x: 0, y: 0, z: 0 };
  let fwd: Vec3 = { x: -Math.sin(level.spawn.yaw), y: 0, z: -Math.cos(level.spawn.yaw) };
  let up: Vec3 = UP;
  let nose: Vec3 = fwd;
  let rev = false;
  let ground: Ground | null = null;
  let lastGround: Ground | null = null;
  let safe = { pos, fwd };

  // --- Boden ---
  let pushTick: number | null = null;
  /** Steht nach dem Bremsen still auf dem Brett. */
  let steht = false;
  let braking = false;
  /** flat: Trick mitten im Manual, bis = Ende (null = gehalten). zuletzt: damit dieselbe Folge etwas Neues zeigt. */
  let manual: { id: ManualId; since: number; el: Element; special: SpecialId | null; ab: number; flat: { id: FlatId; bis: number | null } | null; zuletzt: FlatId | null; wartet: FlatId | null; /** Das Brett dreht sich gerade, die Haltung bleibt (FLAT_FLIP). */ dreh: { brett: FlipId; ab: number; bis: number } | null } | null = null;
  let revertTick = NEVER;
  let revertCount = 0;
  let landTick = NEVER;
  let landVert = false;
  let landStraight = true;
  let graceOpen = false;

  // --- Luft ---
  let airTick = 0;
  let jumped = false;
  let popTick = NEVER;
  let vert: Vert | null = null;
  let flight: Flight | null = null;
  let spinDeg = 0;
  let launchSpeed = 0;
  let launchUpHeld = false;
  let canBreak = false;
  let tricks: AirTrick[] = [];
  let spinEl: Element | null = null;
  type Druck = { button: 'flip' | 'grab'; dir: DirOrNeutral; tick: number };
  let queued: Druck | null = null;
  /** Trick, der am Boden kurz vor dem Abheben gedrückt wurde. Er startet, sobald das Brett in der Luft ist. */
  let vorgemerkt: Druck | null = null;
  let acidLand = false;
  /** Seitlich aus der Vert-Ebene gefallen: schnell aufrichten. */
  let righting = false;
  /** Von der Wand gelöst: erst aufrichten, dann gilt die Neigung aus der Richtungstaste. */
  let vonWand = false;
  let transferTick = NEVER;
  /** Der letzte Transfer ging in eine Rampe daneben: Kamera und Haltung bleiben wie im Vert. */
  let seitFlug = false;
  let crossDir: Vec3 = { x: 0, y: 0, z: -1 };
  let overspeed = 1;
  /** Steht er gerade auf einem Beschleuniger, und wann hat der letzte gezündet? */
  let imSchub = false;
  let schubTick = NEVER;

  // --- Rail, Lippe, Wand ---
  let rail: RailRun | null = null;
  let railEl: Element | null = null;
  let lockRail: { id: string; until: number } | null = null;
  /** Grindwechsel: erste Taste einer Folge, letzter Wechsel, schon verbrauchte Doppelrichtung. */
  let folge: { taste: GrindTaste; tick: number } | null = null;
  let folgeTick = NEVER;
  let doppeltUsed = -1;
  const brueckeVon = new Map(level.bruecken.map((b) => [b.rail.id, b]));
  const abzweige = new Map<string, { br: Bruecke; anfang: boolean; s: number; dir: 1 | -1 }[]>();
  for (const br of level.bruecken) for (const [z, anfang] of [[br.a, true], [br.b, false]] as const) abzweige.set(z.rail, [...(abzweige.get(z.rail) ?? []), { br, anfang, s: z.s, dir: z.dir }]);
  /** Rails, die man anspringen kann: auch die Rohre. */
  const alleRails: readonly BuiltRail[] = [...level.rails, ...level.bruecken.flatMap((b) => (b.art === 'ecke' ? [] : [b.rail]))];
  /** Freie Stangen stehen im Weg. Kanten und Rampen haben ihre eigene Fläche. */
  // Die Geschichte kann während desselben Laufs die Aufgabe wechseln.
  let extra:readonly BuiltRail[]|undefined;
  let wahlKey:string|undefined;
  let aktiv=alleRails;
  const fahrRails=()=>{
    const neu=regel?.fahrt?.schienen, wahl=regel?.schienenwahl??regel?.fahrt?.schienenwahl;
    if(neu!==extra||wahl?.key!==wahlKey){
      extra=neu;wahlKey=wahl?.key;
      const basis=wahl?alleRails.filter((r)=>wahl.greift(r.id)):alleRails;
      aktiv=neu?.length?[...basis,...neu]:basis;
    }
    return aktiv;
  };
  const stangen = [...level.rails, ...level.bruecken.map((b) => b.rail)].filter((r) => r.kind === 'rail');
  /** Vom Liptrick zurück in die Rampe: Die Figur dreht sich weich mit. */
  let lipAb = NEVER;
  let lip: { at: Vec3; n: Vec3; railId: string; id: LipId; back: Vec3; el: Element; post?: PostRun } | null = null;
  /** Auf einem Pfosten: dir und speed vom Anflug, side = Drehrichtung, w = Drehtempo in Grad je Sekunde. */
  interface PostRun { readonly dir: Vec3; readonly speed: number; spin: boolean; side: 1 | -1; w: number }
  /** Layback Slide am Boden. */
  let slide: { side: 1 | -1; deg: number; counted: boolean } | null = null;
  let slideAmt = 0;
  let slideSide: 1 | -1 = 1;
  // --- SKATE-Rausch ---
  let rushUntil = NEVER;
  let slowUntil = NEVER;
  let wall: { n: Vec3; id: string } | null = null;
  let wallTick = NEVER;
  let plantTick = NEVER;
  let plantOut: Vec3 = { x: 0, y: 0, z: 0 };

  // --- Zu Fuß ---
  const walker = new Walker(col, stangen);
  let walkTick = NEVER;
  /** Zuletzt aufs Brett gestiegen. */
  /** Flug aus einer Schleuder: eigene Schwerkraft, kein Tempolimit, bis zur nächsten Berührung. */
  let wurf: { id: string; /** Flugringe der Bahn: wann der nächste kommt. */ ringe?: { n: number; nr: number; dauer: number; seit: number }; /** Erst senkrecht nach oben bis über diese Höhe, dann hinüber. */ steil?: { hoehe: number; ziel: Vec3 } } | null = null;
  /** Unterwegs auf einer festen Bahn: Gong, Wal, Krabben. */
  let reise: { def: ReiseDef; bahn: ReiseBahn; seit: number } | null = null;
  /** Der Gong ist getroffen, gleich geht es los. */
  let gongReise: ReiseDef | null = null;
  /** Der letzte Absprung war ein Boneless. */
  let nachReise = -1e9;
  let boneFlug = false, boneTick = -1e9;
  let mountTick = NEVER;
  /** So viele Ticks lief die Kombo schon zu Fuß weiter. */
  let footUsed = 0;

  // --- Eingaben ---
  let tense: number | null = null;
  let ollieReq: number | null = null;
  let turnHeld = 0;
  let turnDir = 0;
  let leanHeld = 0;
  let leanDir = 0;
  let triggerPress = NEVER;
  let triggerUsed = true;
  /** Ausrichten ist an: nach einem Druck in der Luft bis zur Landung, sonst solange die Taste gehalten wird. */
  let aligning = false;
  let grindPress = NEVER;
  let olliePress = NEVER;
  let upHeld = 0;
  /** Hoch wurde im Manual gedrückt: das ist Balance, kein Ausbrechen an der Lippe. */
  let upBalance = false;
  let pairUsed = NEVER;
  /** Der Richtungsdruck, der zum letzten Flip gehört. */
  let flipDruck = NEVER;
  /** Hoch, Hoch kam vor oder während der Hocke: Der nächste Absprung ist ein Boneless, egal wie lange man lädt. */
  let boneArmed = false;
  let bonePop = false;
  /** Boned Ollie: Leertaste in der Luft. amt = Streckung 0..1, counted = schon als Trick gezählt. */
  let boned: { start: number; amt: number; counted: boolean } | null = null;

  // --- Anzeige ---
  let vis: Vec3 = { x: 0, y: 0, z: 0 };
  let shown: Quat = basisQuat(nose, up);
  let meter = 0;
  let glowing = false;
  let lastLand: LandView | null = null;
  let tier: SpeedTier = 'slow';
  let bailReason: BailReason = 'landing';
  let specialHeld = 0;

  const dt = (): number => tickSeconds();
  const emit = (e: SimEvent): void => {
    events.push(e);
  };
  const since = (t: number): number => tick - t;
  const within = (t: number, ms: number): boolean => since(t) < ticks(ms);

  const NAME: Record<Mode, SkaterStateName> = {
    ground: 'Grounded', air: 'Air', rail: 'Grind', lip: 'Lip', wallride: 'Wallride', wallplant: 'Wallplant', bail: 'Bail', getup: 'GetUp', end: 'RunEnd',
    walk: 'Walk', walkAir: 'WalkAir', climb: 'Climb', hang: 'Climb', wand: 'Climb',
  };
  let stateShown: SkaterStateName = 'Grounded';
  let stateTick = 0;

  const setMode = (m: Mode): void => {
    mode = m;
    modeTick = tick;
  };

  const feed = (e: GapFeed): void => {
    for (const g of gaps.feed(e, tick)) {
      const el = score.addGap(g.gap.id, g.gap.name, g.gap.base);
      platz.fuelle(T.F_WAHN_GAP);
      emit({ type: 'gap', tick, gapId: g.gap.id, name: g.gap.name, base: g.gap.base });
      announce(el);
      platz.gap(tick, pos);
      platz.station(g.gap.id, tick, pos);
    }
  };

  const announce = (el: Element): void => {
    const combo = score.view();
    if (combo) emit({ type: 'elementAdded', tick, element: score.elementView(el), index: score.elements.length - 1, combo });
  };

  const addTrick = (id: BaseTrickId, hold = 0, railId: string | null = null): Element => {
    const cat = getTrick(id).category;
    // Ein Special lohnt sich auch beim Halten: Griff, Grind und Manual sammeln schneller als jeder normale Trick.
    const el = score.add(id, cat === 'special' ? hold * T.F_HOLD_SPECIAL_X : hold, railId);
    announce(el);
    if (cat !== 'gap') feed({ kind: 'element', category: cat });
    return el;
  };

  // ------------------------------------------------------------------ Kombo

  /** Ziele gelten nur im Punktelauf. */
  const checkGoals = (now: { banked?: BankedCombo; runEnded?: boolean }): void => {
    if (run.mode !== 'career') return;
    for (const g of newGoals(level.def.goals, run, now)) {
      run = { ...run, goalsCompleted: [...run.goalsCompleted, g.id] };
      emit({ type: 'goalCompleted', tick, levelId: level.def.id, goalId: g.id, name: g.name, index: g.index });
    }
  };

  /** S-K-A-T-E, Wunderkisten und Hausregel vervielfachen die ganze Kombo. */
  const komboFaktor = (): number => (tick < rushUntil ? T.F_RUSH_MULT : 1) * platz.faktor * (regel?.faktor(tick) ?? 1);

  const bank = (): void => {
    if (!score.alive) return;
    const b = score.bank(komboFaktor());
    platz.komboEnde();
    run = { ...run, score: score.total, bestCombo: score.best };
    bal.reset();
    revertCount = 0;
    feed({ kind: 'comboEnd' });
    if (b.elements.length === 0) return;
    const q = quality(b.final, landStraight);
    platz.fuelle(Math.min(0.5, b.final / T.F_WAHN_BANK));
    platz.beeindrucke(b.final, tick, pos, T.SIM_HZ);
    emit({ type: 'comboBanked', tick, final: b.final, base: b.base, multiplier: b.multiplier, elementCount: b.elements.length, quality: q, runScore: score.total, neu: b.elements.reduce((n, e) => n + e.repeat, 0) / b.elements.length });
    lastLand = { quality: q, tick: landTick > 0 ? landTick : tick, final: b.final };
    const gapIds = b.elements.filter((e) => e.category === 'gap').map((e) => e.id.slice(4));
    run = { ...run, gapsDone: [...new Set([...run.gapsDone, ...gapIds])] };
    checkGoals({ banked: { final: b.final, gapIds } });
  };

  const bail = (reason: BailReason): void => {
    if (mode === 'bail' || mode === 'getup' || mode === 'end') return;
    if (score.alive) {
      const l = score.lose(komboFaktor());
      platz.komboEnde();
      if (l.multiplier > 0) emit({ type: 'comboLost', tick, final: l.final, base: l.base, multiplier: l.multiplier, elementCount: l.multiplier, reason });
    }
    emit({ type: 'bail', tick, reason, speed: len3(vel), pos: plain(pos) });
    if (glowing && tick >= rushUntil) emit({ type: 'specialEmptied', tick, reason: 'bail' });
    if (tick >= rushUntil) {
      meter = 0;
      glowing = false;
    }
    slide = null;
    bal.reset();
    feed({ kind: 'comboEnd' });
    endHolds('bail');
    manual = null;
    rail = null;
    lip = null;
    wall = null;
    vert = null;
    flight = null;
    reise = gongReise = null;
    tricks = [];
    queued = vorgemerkt = null;
    tense = null;
    ollieReq = null;
    graceOpen = false;
    revertCount = 0;
    bailReason = reason;
    setMode('bail');
  };

  /** Meldet das Ende eines laufenden Grinds, Manuals oder Lips. */
  const endHolds = (why: 'pop' | 'bail' | 'railEnd' | 'corner' | 'grind' | 'stop' | 'leftSurface' | 'swap' | 'exit'): void => {
    if (bal.active) {
      // Was zum Balancieren gedrückt wurde, löst später weder Manual noch Special aus.
      const h = I?.dirHistory;
      // Auf der Schiene balancieren nur ← und →: Ein ↑↓ kurz vor ihrem Ende gilt noch für den Manual danach.
      const last = rail ? h?.filter((e) => e.dir.includes('L') || e.dir.includes('R')).at(-1) : h?.[h.length - 1];
      if (last) pairUsed = Math.max(pairUsed, last.id);
    }
    if (rail && railEl) {
      emit({
        type: 'grindEnd', tick, railId: rail.rail.id, railKind: rail.rail.kind, grindType: rail.type,
        reason: why === 'bail' || why === 'railEnd' || why === 'corner' ? why : 'pop', heldS: since(rail.since) * dt(), distanceM: rail.travelled, pos: plain(pos),
      });
      feed({ kind: 'grindEnd', railId: rail.rail.id, pos: plain(pos), travelledM: rail.travelled - (rail.davor ?? 0) });
      railEl = null;
    }
    if (manual) {
      emit({
        type: 'manualEnd', tick, manualId: manual.id, heldS: since(manual.since) * dt(),
        reason: why === 'pop' || why === 'grind' || why === 'swap' || why === 'bail' || why === 'leftSurface' ? why : 'stop',
      });
      feed({ kind: 'manualEnd', pos: plain(pos) });
    }
    if (lip) emit({ type: 'lipEnd', tick, railId: lip.railId, lipId: lip.id, heldS: since(modeTick) * dt(), reason: why === 'bail' ? 'bail' : 'exit' });
    score.close();
    bal.stop();
  };

  // ------------------------------------------------------------------ Tempo

  const turbo = (): number => (platz.hat('turbo') ? T.F_TURBO_VMAX : 1);
  let last = 1;
  const softMax = (): number => last * (T.F_VMAX_SOFT + (glowing ? T.F_SPECIAL_VMAX_ADD : 0)) * overspeed * turbo();
  const hardMax = (): number => last * (T.F_VMAX_HARD + (glowing ? T.F_SPECIAL_VMAX_ADD : 0)) * overspeed * turbo();

  /** Begrenzt nur waagerechtes Tempo: über dem weichen Limit bremst die Luft stark. */
  const limitSpeed = (): void => {
    const h = Math.hypot(vel.x, vel.z);
    const hard = hardMax();
    let k = 1;
    if (h > hard) k = hard / h;
    const h1 = h * k;
    const soft = softMax();
    if (h1 > soft) k *= Math.max(soft / h1, 1 - T.F_DRAG_HEAVY * h1 * dt());
    if (k !== 1) vel = { x: vel.x * k, y: mode === 'ground' ? vel.y * k : vel.y, z: vel.z * k };
    if (overspeed > 1) overspeed = Math.max(1, overspeed - T.F_OVERSPEED_DECAY * dt());
  };

  const snapTo = (p: Vec3): void => {
    vis = add3(vis, sub3(pos, p));
    const l = len3(vis);
    if (l > 1.6) vis = scale3(vis, 1.6 / l);
    pos = p;
  };

  // ------------------------------------------------------------------ Flächen

  const skatable = (h: SurfaceHit): boolean => h.front === true && h.tag !== 'boundary' && (h.tag === 'transition' ? h.normal.y > -0.05 : h.normal.y >= T.F_SKATABLE_NY);
  /** Senkrechte Fläche, gleich von welcher Seite: Wo zwei Körper bündig stehen, trifft ein Strahl mal die Vorder- und mal die Rückseite. */
  const wandartig = (h: SurfaceHit): boolean => h.tag === 'boundary' || (h.tag !== 'transition' && Math.abs(h.normal.y) < T.F_SKATABLE_NY);
  const isWall = (h: SurfaceHit): boolean => h.front === true && wandartig(h);
  const groundOf = (h: SurfaceHit): Ground => ({ n: h.normal, point: h.point, tag: h.tag, id: h.surfaceId });

  const flagsOf = (g: Ground): SurfaceFlags => {
    const slope = slopeOf(g.n);
    const tr = g.tag === 'transition';
    return { slopeDeg: slope, tag: g.tag, flat: slope < FLAT_DEG, bank: slope >= FLAT_DEG && !tr, transition: tr, nearVertical: tr && slope >= T.F_VERT_MIN_DEG, vertLanding: tr && slope >= 30, wall: false };
  };

  // ------------------------------------------------------------------ Abheben

  const leaveInto = (byJump: boolean): void => {
    setMode('air');
    airTick = tick;
    jumped = byJump;
    spinDeg = 0;
    vert = null;
    flight = null;
    acidLand = false;
    righting = false;
    vonWand = false;
    launchSpeed = len3(vel);
    wurf = null;
    reise = gongReise = null;
    launchUpHeld = false;
    canBreak = false;
    aligning = false;
    seitFlug = false;
    lipAb = NEVER;
    slide = null;
    boned = null;
    bonePop = false;
    tricks = [];
    spinEl = null;
    turnHeld = 0;
    leanHeld = 0;
    queued = vorgemerkt;
    vorgemerkt = null;
    if (queued && regel?.fahrt?.vormerken) queued.tick = tick;
  };

  /** Rollt oder läuft der Fahrer auf eine Schleuder, trägt sie ihn in hohem Bogen zu ihrem Ziel. Zu Fuß springt er dabei auf sein Brett. */
  const schleudern = (): boolean => {
    const zuFuss = mode === 'walk' || mode === 'walkAir', inDerLuft = mode === 'air' || mode === 'walkAir';
    if (regel?.fahrt?.ohneSchwung || regel?.ohneSchleudern) return false;
    for (const l of level.def.launchers ?? []) {
      if ((l.ruhtInBuehne && regel?.fahrt) || (l.himmel && eng)) continue;
      if (pos.x < l.rect.x0 || pos.x > l.rect.x1 || pos.z < l.rect.z0 || pos.z > l.rect.z1 || Math.abs(pos.y - l.y) > 0.7 || inDerLuft !== (l.meer !== undefined) || (l.meer !== undefined && vel.y > 0)) continue;
      const g = T.F_SCHLEUDER_G, vy = Math.sqrt(2 * g * Math.max(0.5, l.apex - pos.y));
      const t = vy / g + Math.sqrt((2 * Math.max(0.1, l.apex - l.to.y)) / g);
      if (manual) {
        endHolds('pop');
        manual = null;
      }
      if (zuFuss) aufsBrett();
      graceOpen = false;
      ground = null;
      const d = { x: l.to.x - pos.x, y: 0, z: l.to.z - pos.z }, s = len3(d);
      const from = pos;
      pos = add3(pos, { x: 0, y: 0.05, z: 0 });
      vel = { x: d.x / t, y: vy, z: d.z / t };
      leaveInto(true);
      wurf = { id: l.id, ...(l.ringe ? { ringe: { n: l.ringe, nr: 0, dauer: t, seit: tick } } : {}) };
      if (l.meer !== undefined) {
        vel = { x: 0, y: vy, z: 0 };
        wurf = { id: l.id, steil: { hoehe: l.meer, ziel: l.to } };
      }
      up = UP;
      fwd = s > 0.5 ? scale3(d, 1 / s) : fwd;
      nose = rev ? scale3(fwd, -1) : fwd;
      tense = null;
      ollieReq = null;
      addTrick('schleuder');
      if (zuFuss) {
        spinEl = addTrick('caveman');
        emit({ type: 'walk', tick, on: 'board', pos: plain(from) });
      }
      emit({ type: 'schleuder', tick, id: l.id, kind: l.kind, name: l.name, pos: plain(from), flugS: t });
      platz.station(l.id, tick, from);
      feed({ kind: 'airStart', pos: plain(from), surfaceId: l.id, tag: 'solid' });
      return true;
    }
    return false;
  };

  /** Himmelsinseln und Himmelstore gehören zur freien Fahrt. */
  const inseln = eng ? [] : level.def.inseln ?? [], tore = eng ? [] : level.def.tore ?? [];
  const inselBei = (p: Vec3, hoch: number): (typeof inseln)[number] | undefined => inseln.find((i) => p.y > i.y - 0.6 && p.y < i.y + hoch && Math.hypot(p.x - i.x, p.z - i.z) < i.r);

  /** Auf der Insel: Eigenschaft weitergeben, auf dem Karussell mitdrehen. */
  const inselBoden = (): void => {
    const i = inseln.length ? inselBei(pos, 0.6) : undefined;
    if (!i) return;
    if (i.art === 'karussell') {
      const w = T.F_KARUSSELL * dt(), dreh = (v: Vec3): Vec3 => rotateAbout(v, UP, w);
      const p = add3({ x: i.x, y: pos.y, z: i.z }, dreh({ x: pos.x - i.x, y: 0, z: pos.z - i.z }));
      pos = p;
      vel = dreh(vel);
      fwd = dreh(fwd);
      nose = dreh(nose);
      if (ground) ground = { ...ground, point: p };
    } else if (i.art !== 'feder' && i.art !== 'wind') platz.gib(i.art, tick, T.SIM_HZ, pos);
  };

  let federTick = NEVER, federNr = 0;
  /** Trampolininsel: Die Landung federt höher zurück, die Kombo läuft weiter. Wer bremst, bleibt unten. */
  const federn = (fall: number, f: InputFrame): boolean => {
    if (fall < T.F_FEDER_AB || !inseln.length || has(f.dir, 'D') || inselBei(pos, 0.6)?.art !== 'feder') return false;
    // Dreimal wirft sie, dann steht er. So kommt man auch wieder herunter.
    if (tick - federTick > ticks(4000)) federNr = 0;
    federTick = tick;
    if (++federNr > T.F_FEDER_OFT) {
      federNr = 0;
      return false;
    }
    const v = vel, weit = Math.min(1, T.F_FEDER_WEIT / Math.max(0.1, Math.hypot(v.x, v.z)));
    graceOpen = false;
    ground = null;
    leaveInto(true);
    pos = add3(pos, { x: 0, y: 0.05, z: 0 });
    vel = { x: v.x * weit, y: Math.min(T.F_FEDER_MAX, fall + T.F_FEDER_MEHR), z: v.z * weit };
    up = UP;
    emit({ type: 'pop', tick, pos: plain(pos), charge: 1, from: 'Grounded', heightM: vel.y ** 2 / (2 * T.F_GRAV_AIR) });
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: lastGround?.id ?? '', tag: 'solid' });
    return true;
  };

  /**
   * Himmelstore gehen in beide Richtungen und von beiden Seiten, mit und ohne Brett. Hinten kommt man immer aufs Deck heraus, vorn dort,
   * wo man sonst hineinfährt. Ein Ring greift erst wieder, wenn man ihn verlassen hat.
   */
  const ringe = [...tore.flatMap(torRinge), ...(eng ? [] : (level.def.randtore ?? []).flatMap((t) => randRinge(level.rails, t)))];
  let ringZu: Vec3 | null = null;
  const torDurch = (): boolean => {
    if (ringZu && len3(sub3(pos, ringZu)) > T.F_TOR_R + 0.5) ringZu = null;
    for (const e of ringe) {
      if (e.an === ringZu) continue;
      const d = sub3(pos, e.an);
      if (d.y < -0.6 || d.y > T.F_TOR_R * 2 || Math.hypot(d.x, d.z) > T.F_TOR_R) continue;
      // Durch die Fläche des Rings, egal von welcher Seite.
      const jetzt = dot3(d, e.hinein), tempo = dot3(vel, e.hinein);
      if (Math.abs(tempo) < 0.3 || Math.abs(jetzt) > 0.6 || jetzt * tempo > 0.15 * Math.abs(tempo)) continue;
      const from = plain(pos), zuFuss = onFoot(), h = Math.hypot(vel.x, vel.z);
      ringZu = e.zu;
      vis = { x: 0, y: 0, z: 0 };
      if (zuFuss) {
        walker.versetze(add3(add3(e.zu, scale3(e.raus, 0.7)), { x: 0, y: 0.1, z: 0 }), scale3(e.raus, Math.max(T.F_TOR_FUSS_V, h)));
        syncWalker();
      } else {
        if (manual) {
          endHolds('pop');
          manual = null;
        }
        graceOpen = false;
        ground = null;
        leaveInto(true);
        pos = add3(e.zu, { x: 0, y: 0.3, z: 0 });
        vel = add3(scale3(e.raus, Math.max(T.F_TOR_V, h)), { x: 0, y: 6, z: 0 });
        up = UP;
        fwd = e.raus;
        nose = rev ? scale3(fwd, -1) : fwd;
        tense = null;
        ollieReq = null;
      }
      if (!zuFuss || score.alive) addTrick('schleuder');
      emit({ type: 'schleuder', tick, id: e.tor.id, kind: 'rampe', name: e.tor.name, pos: plain(pos), flugS: 0.5 });
      platz.station(e.tor.id, tick, from);
      if (!zuFuss) feed({ kind: 'airStart', pos: plain(pos), surfaceId: e.tor.id, tag: 'solid' });
      return true;
    }
    return false;
  };

  const amEnde = (e: { rail: string; ende: string }): string => `${e.rail} ${e.ende}`;
  /** Enden, an denen es weitergeht: durchs Portal auf die andere Kante oder auf eine verrückte Reise. */
  const randZu = new Map(eng ? [] : (level.def.randtore ?? []).flatMap((t) => {
    const [r1, r2] = randRinge(level.rails, t), a = endeVon(level.rails, t.a), b = endeVon(level.rails, t.b);
    return r1 && r2 && a && b ? [[amEnde(t.a), { ziel: b, ring: r1 }] as const, [amEnde(t.b), { ziel: a, ring: r2 }] as const] : [];
  }));
  const reisen = eng ? [] : level.def.reisen ?? [];
  const reiseAb = new Map(reisen.flatMap((d) => ('rail' in d.start ? [[amEnde(d.start), d] as const] : [])));
  const reiseTore = reisen.flatMap((d) => ('tor' in d.start ? [{ ...d, start: d.start }] : []));
  const reiseWand = new Map(reisen.flatMap((d) => ('wand' in d.start ? [[d.start.wand, d] as const] : [])));

  /** Durchs Portal am Ende der Kante: Der Grind läuft auf der anderen Kante weiter. */
  const randDurch = (r: RailRun): boolean => {
    const z = randZu.get(`${r.rail.id} ${r.dir === 1 ? 'ende' : 'anfang'}`);
    if (!z) return false;
    const { ziel, ring } = z, v = Math.max(T.F_RANDTOR_V, len3(vel)), von = plain(pos);
    feed({ kind: 'grindEnd', railId: r.rail.id, pos: von, travelledM: r.travelled - (r.davor ?? 0) });
    rail = { ...r, rail: ziel.rail, s: ziel.s, dir: ziel.dir === 1 ? -1 : 1, davor: r.travelled };
    ringZu = ring.zu;
    vis = { x: 0, y: 0, z: 0 };
    const g = railPointAt(ziel.rail, ziel.s);
    pos = plain(g.point);
    vel = scale3(g.tangent, rail.dir * v);
    feed({ kind: 'grindStart', railId: ziel.rail.id, pos: plain(pos) });
    railPose();
    shown = basisQuat(nose, up);
    // Der Blick springt mit: kurz Zeit, sich zurechtzufinden.
    bal.erhole();
    nachReise = tick;
    addTrick('randtor');
    emit({ type: 'schleuder', tick, id: ring.tor.id, kind: 'rampe', name: ring.tor.name, pos: plain(pos), flugS: 0.5 });
    return true;
  };

  const TRICK_DER_REISE = { gong: 'luftballon', wal: 'walflug', padel: 'padelball', rutsche: 'entenrutsche' } as const;
  const reiseAn = (d: ReiseDef): boolean => {
    const ziel = level.rails.find((r) => r.id === d.ziel.rail);
    if (!ziel) return false;
    const z = railPointAt(ziel, d.ziel.s);
    if (rail) endHolds('railEnd');
    rail = null;
    leaveInto(true);
    lockRail = null;
    tense = null;
    ollieReq = null;
    reise = { def: d, bahn: reiseBahn(d, plain(pos), plain(z.point), scale3(z.tangent, d.ziel.dir * d.ziel.tempo)), seit: tick };
    addTrick(TRICK_DER_REISE[d.art]);
    if (d.station) platz.station(d.station, tick, pos);
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: d.id, tag: 'solid' });
    return true;
  };

  /** Rollt oder springt er gerade durch ein Tor, hinter dem eine Reise beginnt? */
  const reiseTor = (): boolean => {
    for (const d of reiseTore) {
      const { tor: e, dir } = d.start, tief = (pos.z - e.z) * dir;
      if (tief < 0 || tief > 2 || pos.x < e.x0 || pos.x > e.x1 || pos.y > e.y1 || vel.z * dir < T.F_RUTSCHE_MIN_V) continue;
      if (manual) {
        endHolds('pop');
        manual = null;
      }
      if (wall) offWall();
      graceOpen = false;
      ground = null;
      if (reiseAn(d)) return true;
    }
    return false;
  };

  /** Ein Schritt auf der Bahn. Nichts hält ihn auf, am Ende steht er auf der Leine. */
  const reiseStep = (f: InputFrame): void => {
    if (!reise) return;
    const { def: d, bahn, seit } = reise, t = (tick - seit + 1) * dt(), p = bahn.ort(t);
    vel = scale3(sub3(p, pos), 1 / dt());
    pos = p;
    airTricks(f);
    bonedAir(f);
    if (t >= bahn.dauer) {
      const ziel = level.rails.find((r) => r.id === d.ziel.rail)!;
      settleAir();
      reise = null;
      rev = false;
      rail = { rail: ziel, s: d.ziel.s, dir: d.ziel.dir, type: grindTypeFromDir(f.dir, true), travelled: 0, since: tick };
      vel = scale3(railPointAt(ziel, d.ziel.s).tangent, d.ziel.dir * d.ziel.tempo);
      railEl = addTrick(rail.type, T.F_HOLD_GRIND, ziel.id);
      bal.start('grind', 0, ziel.id);
      bal.erhole();
      nachReise = tick;
      grindPress = NEVER;
      setMode('rail');
      railPose();
      emit({ type: 'grindStart', tick, railId: ziel.id, railKind: ziel.kind, grindType: rail.type, pos: plain(pos), speed: len3(vel) });
      feed({ kind: 'grindStart', railId: ziel.id, pos: plain(pos) });
      return;
    }
    // Haltung: der Luftballon eiert und dreht sich um die Flugrichtung, die anderen überschlagen sich. Kurz vor der Leine steht er gerade.
    const vor = normOr({ x: vel.x, y: 0, z: vel.z }, fwd), rest = bahn.dauer - t, ruhig = Math.min(1, rest / 0.7), rechts = norm3(cross3(vor, UP));
    fwd = rotateToward(fwd, vor, 9 * dt());
    if (d.rutsche && t < d.rutsche[1]) {
      const lage = rutschLage(bahn, t);
      nose = lage.vor;
      up = lage.up;
    } else if (d.art === 'gong') {
      const auf = Math.max(0, Math.min(1, (t - 1.1) / 0.3)) * ruhig, w = (t - 1.1) * 7;
      nose = normOr(add3(scale3(fwd, 1), add3(scale3(UP, 0.5 * auf * Math.sin(w * 1.7)), scale3(rechts, 0.45 * auf * Math.cos(w * 2.3)))), fwd);
      up = rotateAbout(normOr(projectOnPlane(UP, nose), UP), nose, auf * (0.9 * Math.sin(w * 0.9) + 0.6 * Math.sin(w * 2.1)));
    } else {
      const ab = d.art === 'wal' ? (d.verdeckt?.[1] ?? 0) : d.rutsche?.[1] ?? 0.35, runden = Math.max(1, Math.round((bahn.dauer - ab) * (d.art === 'wal' ? 0.8 : 1)));
      const w = -2 * Math.PI * runden * Math.max(0, Math.min(1, (t - ab) / (bahn.dauer - ab - 0.4)));
      nose = rotateAbout(fwd, rechts, w);
      up = rotateAbout(UP, rechts, w);
    }
  };

  /** Verlässt den Boden. An einer steilen Rampe geht es in die Vert-Ebene. */
  const leaveGround = (byJump: boolean, jump: number, vertJump: number): void => {
    const g = ground ?? lastGround;
    const surf = g ?? { n: UP, point: pos, tag: 'solid' as SurfaceTag, id: '' };
    ground = null;
    if (manual) {
      endHolds(byJump ? 'pop' : 'leftSurface');
      manual = null;
    }
    graceOpen = false;
    // Kurz unter der Kante abgesprungen berührt er die steile Rampe noch einmal: Der Boneless gilt weiter.
    if (!byJump && since(boneTick) > ticks(250)) boneFlug = false;
    const steep = surf.tag === 'transition' && slopeOf(surf.n) >= T.F_VERT_MIN_DEG && (vel.y > 0 || baender.has(surf.id));
    const flat = steep ? normOr({ x: surf.n.x, y: 0, z: surf.n.z }, UP) : UP;
    const at = steep ? nearestLip(lips, pos, flat, 1.6, 1.8, 1.2) : null;
    leaveInto(byJump);
    if (at) {
      const h = at.lip.n;
      vel = turnInto(vel, h);
      nose = normOr(turnInto(nose, h), { x: 0, y: rev ? -1 : 1, z: 0 });
      up = h;
      vert = { h, railId: at.lip.rail.id, autoturn: true };
      const straight = angleDeg(vel, UP);
      if (straight < T.F_AUTOTURN_MIN_DEG) vert.autoturn = false;
      canBreak = true;
      launchUpHeld = upHeld >= (boneFlug && level.def.hinueber?.some((e) => e.rails.includes(at.lip.rail.id)) ? 1 : ticks(T.F_BREAK_HOLD_MS));
      snapTo({ x: at.point.x + h.x * T.F_VERT_PUSH, y: pos.y, z: at.point.z + h.z * T.F_VERT_PUSH });
      if (byJump) vel = { x: vel.x, y: Math.max(0, vel.y) + vertJump, z: vel.z };
      launchSpeed = len3(vel);
      if (launchUpHeld && I && !I.held.flip && !I.held.grab && !I.held.grind) breakVert(1);
    } else if (byJump) {
      vel = { x: vel.x, y: Math.max(0, vel.y) + jump, z: vel.z };
    }
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: surf.id, tag: surf.tag });
  };

  /** Liegt jenseits der Straße ein Dach vor ihm? Dann trägt der Boneless genau bis dorthin. */
  const hinueber = (): { hoch: number; v: number } | null => {
    if (!vert) return null;
    const h = vert.h;
    for (const e of level.def.hinueber ?? []) {
      if (!vert.railId || !e.rails.includes(vert.railId)) continue;
      const g = T.F_GRAV_AIR, hoch = Math.max(vel.y, Math.sqrt(2 * g * Math.max(0.5, e.y + T.F_HINUEBER_FREI_M - pos.y)));
      const zeit = (hoch + Math.sqrt(Math.max(0, hoch * hoch - 2 * g * (e.y - pos.y)))) / g;
      // Bis zur nahen Dachkante und einen Schritt darauf.
      const weit = 1.6 + (Math.abs(h.x) > Math.abs(h.z) ? (h.x > 0 ? pos.x - e.dach.x1 : e.dach.x0 - pos.x) : h.z > 0 ? pos.z - e.dach.z1 : e.dach.z0 - pos.z), v = Math.max(weit / zeit, 6);
      const x = pos.x + (vel.x - h.x * v) * zeit, z = pos.z + (vel.z - h.z * v) * zeit;
      if (weit > 0 && v <= T.F_HINUEBER_VMAX && x > e.dach.x0 && x < e.dach.x1 && z > e.dach.z0 && z < e.dach.z1) return { hoch, v };
    }
    return null;
  };

  /** Aus der Vert-Ebene über die Kante hinweg aufs Deck. */
  const breakVert = (k: number): void => {
    if (!vert) return;
    const h = vert.h, dach = boneFlug ? hinueber() : null, s = dach ? dach.v : len3(vel) * T.F_BREAK_SPEED * k;
    vel = { x: vel.x - h.x * s, y: dach ? dach.hoch : vel.y * T.F_BREAK_UP, z: vel.z - h.z * s };
    if (dach) overspeed = Math.max(overspeed, Math.min(T.F_OVERSPEED_MAX, len3(vel) / T.F_VMAX_SOFT + 0.6));
    const dir = normOr({ x: vel.x, y: 0, z: vel.z }, scale3(h, -1));
    const sign = rev ? -1 : 1;
    up = norm3({ x: h.x, y: 1, z: h.z });
    nose = normOr(projectOnPlane(scale3(dir, sign), up), nose);
    vert = null;
    canBreak = false;
  };

  const chargeOf = (): number => (tense === null ? 0 : Math.min(1, since(tense) / Math.max(1, ticks(T.F_CHARGE_MS))));

  const isBoneless = (f: InputFrame): boolean => {
    const h = f.dirHistory;
    const a = h[h.length - 1], b = h[h.length - 2];
    return !!a && !!b && a.dir === 'U' && b.dir === 'U' && tick - b.tEnter < ticks(T.F_BONELESS_WINDOW_MS + 200);
  };

  /** Seitlicher Absprung nur mit Absicht: kurzes Gegenhalten für die Balance zählt nicht. 1 = links. */
  const railSide = (f: InputFrame): -1 | 0 | 1 => {
    const side = has(f.dir, 'L') ? 1 : has(f.dir, 'R') ? -1 : 0;
    if (side === 0) return 0;
    let from = tick;
    for (let i = f.dirHistory.length - 1; i >= 0; i--) {
      const e = f.dirHistory[i]!;
      if (!has(e.dir, side === 1 ? 'L' : 'R')) break;
      from = e.tEnter;
    }
    // Zeiger rechts und Taste links heißt: der Spieler balanciert gerade.
    // Es zählt auch der Stand beim Drücken, denn die Korrektur schiebt den Zeiger über die Mitte.
    const correcting = bal.needle * side > 0 || pressNeedle * side > 0;
    return tick - from >= ticks(correcting ? T.F_RAIL_SIDE_HOLD_MS : T.F_RAIL_SIDE_MS) ? side : 0;
  };

  let zielId: string | null = null;
  const jump = (f: InputFrame, charge: number): void => {
    const bone = mode === 'ground' && (boneArmed || isBoneless(f));
    boneArmed = false;
    boneFlug = bone;
    if (bone) boneTick = tick;
    const add = glowing ? T.F_SPECIAL_JUMP_ADD : 0;
    const lo = bone ? T.F_BONELESS_MIN : T.F_OLLIE_MIN, hi = bone ? T.F_BONELESS_MAX : T.F_OLLIE_MAX;
    const v = lo + (hi - lo) * charge + add;
    const vv = T.F_VERT_OLLIE_MIN + (T.F_VERT_OLLIE_MAX - T.F_VERT_OLLIE_MIN) * charge + add + (bone ? T.F_BONELESS_MAX - T.F_OLLIE_MAX : 0);
    const from = NAME[mode];
    if (mode === 'ground') {
      leaveGround(true, v, vv);
      if (bone) {
        spinEl = addTrick('boneless');
        bonePop = true;
      }
    } else if (mode === 'rail' && rail) {
      const id = rail.rail.id;
      const coping = rail.rail.kind === 'coping';
      endHolds('pop');
      const side = railSide(f);
      let dreh = side * T.F_RAIL_EXIT_DEG * DEG;
      if (side !== 0) {
        const vor = vel, seit = rotateAbout(vel, UP, dreh);
        const z = coping ? null : zielsprung(fahrRails(), pos, vor, { x: seit.x, y: Math.max(0, seit.y) + v, z: seit.z }, side, id, {
          g: T.F_GRAV_AIR * (platz.hat('mond') ? T.F_MOND_G : regel?.fahrt?.schwerkraft ?? 1),
          maxGrad: T.F_ZIEL_GRAD, wunschGrad: has(f.dir, 'U') ? T.F_RAIL_EXIT_DEG : T.F_ZIEL_WUNSCH, fang: T.F_RAIL_SNAP,
        }, (a, b) => { const d = sub3(b, a), l = len3(d); return l > 1e-3 && col.raycast(a, d, l) !== null; });
        zielId = z?.rail.id ?? null;
        vel = z ? { x: z.v.x, y: seit.y, z: z.v.z } : seit;
        if (z) dreh = signedAngleAbout({ x: vor.x, y: 0, z: vor.z }, { x: vel.x, y: 0, z: vel.z }, UP);
      } else if (coping) {
        // Vom Coping geht es zurück in die Rampe, nicht aufs Blech.
        const n = lips.find((l) => l.rail.id === id && onLip(l, pos).dist < 0.3)?.n;
        if (n) vel = add3(vel, scale3(n, 1.2));
      }
      vel = { x: vel.x, y: Math.max(0, vel.y) + v, z: vel.z };
      pos = add3(pos, { x: 0, y: 0.03, z: 0 });
      rail = null;
      lockRail = { id, until: tick + ticks(T.F_RAIL_RELOCK_OLLIE_MS) };
      leaveInto(true);
      if (side !== 0) nose = rotateAbout(nose, UP, dreh);
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: id, tag: 'solid' });
    } else if (mode === 'wallride' && wall) {
      const n = wall.n;
      endHolds('pop');
      vel = add3(vel, scale3(n, T.F_WR_OUT));
      vel = { x: vel.x, y: Math.max(0, vel.y) + (has(f.dir, 'U') ? T.F_WR_PLANT_UP : T.F_WR_UP) + (v - T.F_OLLIE_MIN), z: vel.z };
      const ziel = wandZiel(vel);
      if (ziel) vel = ziel;
      const keepNose = nose;
      wall = null;
      wallTick = tick;
      leaveInto(true);
      vonWand = true;
      nose = normOr({ x: keepNose.x, y: 0, z: keepNose.z }, fwd);
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: '', tag: 'solid' });
    } else if (mode === 'lip' && lip?.post) {
      // Vom Pfosten in jede Richtung: ohne Taste weiter wie beim Anflug.
      const p = lip.post, id = lip.railId;
      endHolds('exit');
      const side = (has(f.dir, 'L') ? 1 : 0) - (has(f.dir, 'R') ? 1 : 0);
      const a = has(f.dir, 'D') ? 180 - side * 45 : side * (has(f.dir, 'U') ? 45 : 80);
      const d = rotateAbout(p.dir, UP, a * DEG);
      const s = Math.max(p.speed, T.F_POST_EXIT);
      vel = { x: d.x * s, y: v, z: d.z * s };
      pos = add3(pos, { x: 0, y: 0.05, z: 0 });
      lip = null;
      lockRail = { id, until: tick + ticks(500) };
      leaveInto(true);
      fwd = d;
      nose = rev ? scale3(d, -1) : d;
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: id, tag: 'solid' });
    } else if (mode === 'lip' && lip) {
      const l = lip;
      endHolds('exit');
      const out = has(f.dir, 'U');
      const side = (has(f.dir, 'R') ? 1 : 0) - (has(f.dir, 'L') ? 1 : 0);
      if (!out && side !== 0) {
        // Seitlich aus dem Stall: mit Schwung an der Kante entlang zurück in die Rampe.
        const along = scale3(cross3(l.n, UP), -side * T.F_LIP_SIDE);
        dropFromLip(1.5 + vv * 0.5);
        vel = { x: along.x, y: vel.y, z: along.z };
      } else if (out) {
        vel = { x: -l.n.x * T.F_LIP_HOP_OUT, y: 4, z: -l.n.z * T.F_LIP_HOP_OUT };
        lip = null;
        lockRail = { id: l.railId, until: tick + ticks(T.F_RAIL_RELOCK_MS) };
        leaveInto(true);
        up = UP;
        nose = scale3(l.n, rev ? 1 : -1);
      } else {
        dropFromLip(1.5 + vv * 0.5);
      }
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: l.railId, tag: 'transition' });
    } else if (mode === 'air') {
      // Später Ollie: die Kante ist gerade erst vorbei.
      if (vert) {
        if (vel.y < 0) vel = add3(vel, scale3(vert.h, vv));
        else vel = { x: vel.x, y: vel.y + vv, z: vel.z };
      } else vel = { x: vel.x, y: Math.max(0, vel.y) + v, z: vel.z };
      jumped = true;
    } else return;
    popTick = tick;
    emit({ type: 'pop', tick, heightM: (v * v) / (2 * T.F_GRAV_AIR), charge, from, pos: plain(pos), ...(bone ? { boneless: true } : {}) });
  };

  const dropFromLip = (vy: number): void => {
    if (!lip) return;
    const l = lip;
    lip = null;
    lockRail = { id: l.railId, until: tick + ticks(T.F_RAIL_RELOCK_MS) };
    leaveInto(false);
    jumped = true;
    vert = { h: l.n, railId: l.railId, autoturn: true };
    up = l.n;
    nose = { x: 0, y: rev ? -1 : 1, z: 0 };
    if (getTrick(l.id).exitsFakie) vert.autoturn = false;
    lipAb = tick;
    snapTo({ x: l.at.x + l.n.x * T.F_VERT_PUSH, y: l.at.y + 0.05, z: l.at.z + l.n.z * T.F_VERT_PUSH });
    vel = { x: 0, y: vy, z: 0 };
  };

  // ------------------------------------------------------------------ Boden

  const bonk = (n: Vec3, point: Vec3): void => {
    const s = len3(vel);
    if (s < 1e-3) return;
    const into = -dot3(vel, n);
    if (into <= 0) return;
    // Ein schmaler Pfosten hält ihn nicht auf: Er rollt seitlich daran vorbei, statt mit gehaltener Taste davor zu stehen.
    const pfosten = ground && level.def.posts?.find((p) => Math.hypot(p.pos.x - point.x, p.pos.z - point.z) < 0.3 && Math.abs(p.pos.y - pos.y) < p.h);
    if (pfosten && ground) {
      const r = normOr({ x: pos.x - pfosten.pos.x, y: 0, z: pos.z - pfosten.pos.z }, n), quer = { x: -r.z, y: 0, z: r.x };
      fwd = normOr(projectOnPlane(add3(scale3(quer, dot3(vel, quer) < 0 ? -1 : 1), scale3(r, 0.25)), ground.n), fwd);
      vel = scale3(fwd, s * T.F_BONK_POST);
      return;
    }
    const deg = Math.asin(Math.min(1, into / s)) * RAD;
    let dir: Vec3;
    let k: number;
    if (deg > 75) {
      dir = add3(vel, scale3(n, 2 * into));
      k = 0.35;
    } else {
      dir = add3(projectOnPlane(vel, n), scale3(n, s * T.F_BONK_PUSH));
      k = deg <= T.F_BONK_FREE_DEG ? 1 : Math.max(0.15, 1 - (deg - T.F_BONK_FREE_DEG) / (90 - T.F_BONK_FREE_DEG));
    }
    if (ground) dir = projectOnPlane(dir, ground.n);
    fwd = normOr(dir, fwd);
    vel = scale3(fwd, s * k);
    const d = dot3(sub3(pos, point), n);
    if (d < T.F_BODY_R) pos = add3(pos, scale3(n, T.F_BODY_R - d));
  };

  /** Seitliche Wände auf Brusthöhe. */
  const sideWalls = (): void => {
    const c = add3(pos, scale3(up, 0.75));
    for (const h of col.sphereContacts(c, T.F_BODY_R)) {
      if (!isWall(h)) continue;
      const n = normOr({ x: h.normal.x, y: 0, z: h.normal.z }, UP);
      if (n.y > 0.5) continue;
      if (mode === 'ground') bonk(n, h.point);
      else if (hitWall(n, h)) return;
    }
  };

  /** Ausrichten und links oder rechts am Boden: Hand auf den Boden, Brett herumreißen, fast auf der Stelle wenden. */
  const slideStep = (f: InputFrame): void => {
    const lr = (has(f.dir, 'L') ? 1 : 0) - (has(f.dir, 'R') ? 1 : 0);
    const key = f.held.nollie || f.held.revert;
    if (!ground) return;
    if (!slide) {
      if (!key || lr === 0 || manual || triggerPress < modeTick || since(revertTick) < ticks(T.F_REVERT_LEN_MS) || len3(vel) < T.F_SLIDE_MIN || slopeOf(ground.n) > 40) return;
      slide = { side: lr > 0 ? 1 : -1, deg: 0, counted: false };
      slideSide = slide.side;
      triggerUsed = true;
      emit({ type: 'slide', tick, pos: plain(pos), speed: len3(vel) });
    } else if (!key || lr !== slide.side || manual || len3(vel) < 1) {
      slide = null;
      return;
    }
    if (!slide.counted && slide.deg >= T.F_SLIDE_COUNT_DEG) {
      slide.counted = true;
      addTrick('layback_slide');
    }
    // Solange er rutscht, hält die Kombo, danach bleibt das übliche Fenster für den Manual.
    if (score.alive) {
      graceOpen = true;
      landTick = tick;
    }
  };

  /** Es geht steil hinauf zur Kante. */
  const lippeVoraus = (): boolean => ground !== null && vel.y > 1 && ground.tag === 'transition' && slopeOf(ground.n) > 30;

  const steerGround = (f: InputFrame): void => {
    const lr = (has(f.dir, 'L') ? 1 : 0) - (has(f.dir, 'R') ? 1 : 0);
    if (slide && ground) {
      const step = T.F_SLIDE_TURN * Math.max(0.35, slideAmt) * dt();
      fwd = normOr(rotateAbout(fwd, ground.n, slide.side * step * DEG), fwd);
      slide.deg += step;
      return;
    }
    // Mit gehaltener Grind-Taste die Rampe hinauf wählt die Richtung den Liptrick, sie lenkt nicht mehr.
    if (lr === 0 || !ground || (f.held.grind && lippeVoraus())) return;
    const rate = steht ? T.F_STAND_TURN : has(f.dir, 'D') && !manual ? T.F_TURN_SHARP : T.F_TURN;
    fwd = normOr(rotateAbout(fwd, ground.n, lr * rate * (regel?.fahrt?.lenkung??1) * DEG * dt()), fwd);
    // Im Stand nimmt ihn keine Bewegung mit: Brett und Körper drehen hier.
    if (len3(vel) < 0.05) nose = rev ? scale3(fwd, -1) : fwd;
  };

  const groundStep = (f: InputFrame): void => {
    if (!ground) return;
    slideStep(f);
    const g0 = ground, davor = pos;
    const D = dt();
    const crouch = tense !== null;
    fwd = normOr(projectOnPlane(fwd, g0.n), fwd);
    let speed = len3(vel);
    vel = scale3(fwd, speed);

    // Hang: nur der Anteil in Fahrtrichtung wirkt, das Brett rutscht nicht.
    const gt = projectOnPlane({ x: 0, y: -T.F_GRAV_GROUND, z: 0 }, g0.n);
    speed += dot3(gt, fwd) * D;

    // Laufende Bahn (Rinne mit zug): Sie nimmt den Fahrer in ihrer Richtung mit und dreht ihn dabei sanft in die Kurve.
    const band = baender.get(g0.id);
    if (band) {
      const t = projectOnPlane(bandRichtung(band.mitte, pos), g0.n), fehlt = band.zug! - speed * dot3(fwd, t);
      if (fehlt > 0) {
        // Das Band lenkt in seine Richtung und bringt auf Bandtempo, aber nie darüber: oben an der Wand zählt die Höhe mit.
        const v = add3(scale3(fwd, speed), scale3(t, Math.min(fehlt, T.F_BAND_ACC * D)));
        const deckel = Math.sqrt(Math.max(9, band.zug! ** 2 - 2 * T.F_GRAV_GROUND * Math.max(0, pos.y - bandHoehe)));
        speed = Math.min(len3(v), Math.max(speed, deckel));
        fwd = normOr(v, fwd);
      }
    }

    // Beschleuniger im Stahlwerk: Mit den Pfeilen schießt er den Fahrer nach vorn. Quer oder gegen die Pfeile fährt man frei darüber.
    const richtung = werk && !regel?.fahrt?.ohneSchwung ? antrieb(pos) : 0;
    const mit = richtung !== 0 && (fwd.x * richtung > 0.35 || Math.abs(speed) < 3) && (manual !== null || !has(f.dir, 'D'));
    if (mit) {
      const zug = richtung === 1 ? werk!.stand.tempo : T.F_SCHUB_TEMPO, volle = zug === T.F_SCHUB_TEMPO;
      const fehlt = Math.max(0, zug - speed * fwd.x * richtung);
      const v = add3(scale3(fwd, speed), { x: richtung * Math.min(T.F_SCHUB_ACC * D, fehlt), y: 0, z: 0 });
      speed = Math.min(Math.max(speed, zug), len3(v));
      fwd = normOr(v, fwd);
      if (volle) overspeed = Math.max(overspeed, T.F_SCHUB_UEBER);
      steht = false;
      if (volle && !imSchub && since(schubTick) > ticks(900)) {
        schubTick = tick;
        emit({ type: 'schub', tick, pos: plain(pos), richtung: richtung as -1 | 1 });
      }
    }
    imSchub = mit;
    const steepSlow = Math.abs(speed) < T.F_SLOPE_TURN_SPEED && slopeOf(g0.n) > T.F_SLOPE_TURN_DEG;
    const lr = has(f.dir, 'L') || has(f.dir, 'R');
    const slow = Math.abs(speed) < T.F_SLOW;
    const reverting = since(revertTick) < ticks(T.F_REVERT_LEN_MS);
    braking = false;
    pushTick = pushTick !== null && tick - pushTick < 0 ? null : pushTick;
    // Bis zum Halt gebremst bleibt er stehen und dreht sich auf der Stelle, bis er wieder losfahren will.
    if (steht && (has(f.dir, 'U') || crouch || Math.abs(speed) > T.F_SLOW)) steht = false;
    let kicking = false;
    if (!manual && !reverting && !slide && started) {
      // Mit gehaltener Grind-Taste in der Rampe meint Runter den Liptrick, nicht die Bremse.
      if (has(f.dir, 'D') && !steepSlow && (slow || !lr) && !(f.held.grind && lippeVoraus())) {
        braking = true;
        const b = T.F_BRAKE * D;
        speed = Math.abs(speed) < b * 2 ? 0 : speed - Math.sign(speed) * b;
        if (speed === 0) steht = true;
      } else if (!has(f.dir, 'D') && !steht) {
        const cap = crouch ? T.F_KICK_CROUCH + (glowing ? T.F_SPECIAL_VMAX_ADD : 0) : T.F_KICK_STAND;
        if (speed < cap && slopeOf(g0.n) < 40) {
          kicking = true;
          speed = Math.min(cap, speed + (crouch ? T.F_ACC_CROUCH : T.F_ACC_STAND) * D);
        }
      }
    }
    if (kicking && !crouch) {
      const cyc = ticks(T.PUSH_CYCLE_S * 1000);
      // Hat er sein Rolltempo, steht er still auf dem Brett. Neu geschoben wird erst, wenn es spürbar gefallen ist.
      const satt = speed > T.F_KICK_STAND * 0.93;
      if (pushTick !== null && tick - pushTick >= cyc && satt) pushTick = null;
      if (!satt && (pushTick === null || tick - pushTick >= cyc)) {
        pushTick = tick;
        emit({ type: 'push', tick, pos: plain(pos) });
      }
    } else if (pushTick !== null && tick - pushTick >= ticks(T.PUSH_CYCLE_S * 1000)) pushTick = null;

    const drag = crouch ? T.F_DRAG_CROUCH : T.F_DRAG_STAND;
    speed -= Math.sign(speed) * Math.min(Math.abs(speed), (drag * speed * speed + T.F_ROLL_FRICTION) * D);
    if (reverting) speed = Math.max(0, speed - [0, 0, 1, 2, 3, 5][Math.min(5, revertCount - 1)]! * T.F_REVERT_DRAG * D);

    if (slide) speed = Math.max(0, speed - T.F_SLIDE_DRAG * D);
    const imManual = manual?.special ?? manual?.flat?.id;
    if (imManual && STEHT_IM_FLAT.has(imManual)) speed = Math.max(0, speed - T.F_FLAT_BREMSE * D);

    if (steepSlow) {
      const down = normOr(gt, fwd);
      const want = dot3(fwd, down) >= 0 ? down : scale3(down, -1);
      fwd = normOr(projectOnPlane(rotateToward(fwd, want, T.F_SLOPE_TURN_RATE * DEG * D), g0.n), fwd);
    }
    // Rollt man zurück, ist hinten jetzt vorn.
    if (speed < 0) {
      fwd = scale3(fwd, -1);
      speed = -speed;
      rev = !rev;
    }
    steerGround(f);
    const zug=regel?.fahrt?.zug(pos,fwd,speed,f);
    if(zug){
      fwd=normOr(projectOnPlane(zug.dir,g0.n),fwd);
      nose=rev?scale3(fwd,-1):fwd;
      speed=zug.tempo;
      if(zug.absprung){
        vel=scale3(fwd,speed);
        leaveGround(true,zug.absprung,zug.absprung);
        return;
      }
    }
    vel = scale3(fwd, speed);
    limitSpeed();
    speed = len3(vel);

    // Bewegen und an der Fläche bleiben.
    let move = speed * D;
    for (let pass = 0; pass < 3 && move > 1e-5 && mode === 'ground'; pass++) {
      const g = ground as Ground;
      const from = pos;
      const ahead = col.raycast(add3(pos, scale3(g.n, T.F_FEELER_UP)), fwd, move + T.F_FEELER_LEN);
      if (ahead && ahead.front) {
        if (skatable(ahead)) {
          // Steile Rampe direkt voraus: aufsteigen statt anstoßen.
          if (ahead.distance <= move && dot3(ahead.normal, g.n) < 0.7) {
            pos = add3(ahead.point, scale3(ahead.normal, 0.002));
            stickTo(groundOf(ahead));
            break;
          }
        } else if (isWall(ahead)) {
          const n = normOr({ x: ahead.normal.x, y: 0, z: ahead.normal.z }, UP);
          if (-dot3(fwd, n) * (ahead.distance) < T.F_BODY_R + move) {
            bonk(n, ahead.point);
            break;
          }
        }
      }
      const to = add3(pos, scale3(fwd, move));
      if (!snapGround(to, move)) {
        // Über die Kante hinaus, sonst landet der nächste Schritt wieder auf ihr.
        pos = add3(to, scale3(g.n, 0.01));
        leaveGround(false, 0, 0);
        return;
      }
      const done = Math.max(1e-4, len3(sub3(pos, from)));
      if (move - done < 0.0025) break;
      move -= done;
    }
    if (mode === 'ground') sideWalls();
    if (mode === 'ground') railWand(davor, f);
    if (mode === 'ground') lippeFassen(f);
    if (mode === 'ground') wandGreifen(f);
  };

  /**
   * Grind neben einer Wand: Der Fahrer drückt sich vom Boden an sie hoch, ohne Sprung und ohne Richtungstaste.
   * Ein Druck ergibt einen Wallride. Liegt ein Rail in der Bahn, zu dem er schon ansetzt, gehört die Taste dem Rail.
   */
  const wandGreifen = (f: InputFrame): void => {
    if (!ground || slide || manual?.special || manual?.flat || grindPress <= wallTick || since(wallTick) <= ticks(T.F_WR_RELOCK_MS)) return;
    if (!(f.held.grind || within(grindPress, T.F_WR_WINDOW_MS)) || slopeOf(ground.n) > T.F_WR_BODEN_DEG) return;
    const w = wandNeben(T.F_WR_BODEN_REACH, T.F_WR_BODEN_HOCH);
    if (!w || !wandWeiter(w)) return;
    const v = entlang(w.n);
    if (!v || (tense !== null && railImSprung())) return;
    // Wie beim Sprung aus dem Rollen: Nur ein Manual trägt die Kombo weiter.
    if (!manual && score.alive) {
      graceOpen = false;
      bank();
    }
    grindPress = NEVER;
    leaveGround(false, 0, 0);
    if (mode !== 'air') return;
    vel = { x: v.x, y: Math.max(0, vel.y) + T.F_WR_HOCH, z: v.z };
    rideWall(w.n, w.hit);
  };

  /** Der Schwung reicht nur bis kurz unter die Kante: Mit gehaltener Grind-Taste kommt er trotzdem in den Liptrick. */
  const lippeFassen = (f: InputFrame): void => {
    if (!f.held.grind || !ground || ground.tag !== 'transition' || slopeOf(ground.n) < T.F_VERT_MIN_DEG || vel.y <= 0 || vel.y > T.F_LIP_FASSEN_V || angleDeg(vel, UP) > 90 - slopeOf(ground.n) + T.F_LIP_TOL_DEG) return;
    const at = nearestLip(lips, pos, normOr({ x: ground.n.x, y: 0, z: ground.n.z }, UP), 0.5, T.F_LIP_FASSEN_M, 0);
    if (!at) return;
    leaveGround(false, 0, 0);
    if (vert && mode === 'air') startLip(f, at.point, vert.h, at.lip.rail);
  };

  /**
   * Stangen sind fest, egal welche Taste gerade gehalten wird: Wer dagegenrollt, wird an ihnen entlang abgelenkt. `von` ist der Platz vor
   * diesem Schritt. In Missionen gelten die Schienen der Aufgabe, dort bleibt der vorgegebene Weg frei.
   */
  let sperreId: string | null = null;
  /** Letzte Ablenkung am Boden. Kommt gleich darauf die nächste von der anderen Seite, steckt er zwischen zwei Rails und hopst darüber. */
  let zwickel: { n: Vec3; bis: number } | null = null;
  const railWand = (von: Vec3, f: InputFrame): void => {
    sperreId = null;
    if (!ground || regel?.schienenwahl || regel?.fahrt || (ground.tag === 'transition' && slopeOf(ground.n) > 20)) return;
    const w = railSperre(stangen, von, pos, T.F_RAIL_WAND_R, T.F_RAIL_WAND_TIEF, T.F_RAIL_WAND_HOCH);
    if (w) {
      sperreId = w.id;
      const s = len3(vel), into = -dot3(vel, w.n), deg = Math.asin(Math.max(0, Math.min(1, into / Math.max(1e-6, s)))) * RAD;
      if (zwickel && tick < zwickel.bis && dot3(zwickel.n, w.n) < 0.2 && into > 0) {
        zwickel = null;
        leaveGround(false, 0, 0);
        vel = { x: vel.x, y: T.F_RAIL_ZWICKEL_V, z: vel.z };
        return;
      }
      zwickel = { n: w.n, bis: tick + ticks(T.F_RAIL_ZWICKEL_MS) };
      const k = 1 - T.F_RAIL_WAND_BREMST * Math.max(0, (deg - T.F_BONK_FREE_DEG) / (90 - T.F_BONK_FREE_DEG));
      if (into > 0) {
        // Frontal entscheidet der kleinste Rest an Schräge, zu welcher Seite es weitergeht.
        const laengs = projectOnPlane(vel, w.n), quer = { x: -w.n.z, y: 0, z: w.n.x };
        fwd = normOr(projectOnPlane(add3(len3(laengs) > 0.02 * s ? norm3(laengs) : quer, scale3(w.n, T.F_BONK_PUSH)), ground.n), fwd);
        vel = scale3(fwd, s * k);
        nose = rev ? scale3(fwd, -1) : fwd;
      }
      if (!col.raycast(add3(von, { x: 0, y: 0.4, z: 0 }), w.n, w.tief + 0.2)) snapTo(add3(pos, scale3(w.n, w.tief)));
      else pos = von;
      return;
    }
    // Genau in Längsrichtung: seitlich vorbeigleiten, statt in der Stange zu stecken. Wer zum Sprung ansetzt, darf bis ans Ende geradeaus.
    const vor = tense !== null || f.held.grind ? 0 : T.F_RAIL_NEBEN_VOR;
    const g = railNeben(stangen, pos, vel, T.F_RAIL_NEBEN_R, vor, T.F_RAIL_WAND_TIEF, T.F_RAIL_WAND_HOCH);
    if (!g) return;
    sperreId = g.id;
    const weg = Math.min(g.tief, len3(vel) * T.F_RAIL_NEBEN_TEMPO * dt());
    if (col.raycast(add3(pos, { x: 0, y: 0.4, z: 0 }), g.n, weg + 0.3)) return;
    pos = add3(pos, scale3(g.n, weg));
    const hinein = -dot3(vel, g.n);
    if (hinein > 0) vel = scale3(normOr(add3(vel, scale3(g.n, hinein)), fwd), len3(vel));
  };

  /** Dasselbe im freien Sprung ohne Grind: Knapp drunter hebt er die Füße darüber, sonst gleitet er an der Stange ab. */
  const railLuft = (von: Vec3, f: InputFrame): void => {
    sperreId = null;
    if (vert || flight || wurf || f.held.grind || regel?.schienenwahl || regel?.fahrt) return;
    const w = railSperre(stangen, von, pos, T.F_RAIL_WAND_R, 0.02, T.F_RAIL_WAND_HOCH, lockRail && tick < lockRail.until ? lockRail.id : null);
    if (!w) return;
    sperreId = w.id;
    // Fällt er längs daran entlang, trägt sie ihn nicht, da rutscht er seitlich ab.
    const quer = -dot3(vel, w.n) > 0.42 * Math.hypot(vel.x, vel.z);
    if ((quer || vel.y > 2) && w.point.y - pos.y <= (vel.y > 0 ? T.F_RAIL_HEBT_AUF : T.F_RAIL_HEBT_AB)) {
      if (col.raycast(add3(pos, { x: 0, y: 0.1, z: 0 }), UP, w.point.y - pos.y + 0.2)) return;
      snapTo({ x: pos.x, y: w.point.y + 0.03, z: pos.z });
      vel = { x: vel.x, y: Math.max(vel.y, 1), z: vel.z };
      return;
    }
    vel = add3(vel, scale3(w.n, Math.max(0, -dot3(vel, w.n))));
    if (!col.raycast(add3(von, { x: 0, y: 0.4, z: 0 }), w.n, w.tief + 0.2)) snapTo(add3(pos, scale3(w.n, w.tief)));
  };

  /** Neue Fläche übernehmen: das Tempo wird in sie hineingedreht. */
  const stickTo = (g: Ground): void => {
    if (ground && g.id !== ground.id) feed({ kind: 'groundContact', surfaceId: g.id });
    ground = g;
    lastGround = g;
    fwd = normOr(turnInto(fwd, g.n), fwd);
    vel = scale3(fwd, len3(vel));
    up = g.n;
    nose = rev ? scale3(fwd, -1) : fwd;
  };

  const snapGround = (to: Vec3, move: number): boolean => {
    const g = ground as Ground;
    const deck=dach(to);
    if(deck && Math.abs(deck.point.y-to.y)<.22){
      pos=deck.point;
      stickTo(groundOf(deck));
      return true;
    }
    const reach = 1.2;
    let h = col.raycast(add3(to, scale3(g.n, T.F_SNAP_UP)), scale3(g.n, -1), T.F_SNAP_UP + reach);
    if (!h || !skatable(h)) {
      // Kuppen: noch einmal senkrecht nach unten suchen.
      h = col.raycast({ x: to.x, y: to.y + T.F_SNAP_UP, z: to.z }, { x: 0, y: -1, z: 0 }, T.F_SNAP_UP + reach);
      if (!h || !skatable(h)) return false;
    }
    // Der schmale Rand einer laufenden Bahn ist kein Weg: Dort geht es in den Flug, nicht außen hinunter.
    if (baender.has(g.id) && slopeOf(g.n) > T.F_VERT_MIN_DEG && slopeOf(h.normal) < 30) return false;
    const nf = normOr(turnInto(fwd, h.normal), fwd);
    const ang = angleDeg(nf, fwd);
    const convex = dot3(h.normal, fwd) > 0;
    if (convex && ang > T.F_STICK_DEG) return false;
    const drop = -dot3(sub3(h.point, to), g.n);
    if (drop > Math.max(move * Math.tan(Math.min(80, ang) * DEG), T.F_SNAP_DOWN)) return false;
    if (drop < -0.05 || drop > 0.05) snapTo(plain(h.point));
    else pos = plain(h.point);
    stickTo(groundOf(h));
    return true;
  };

  // ------------------------------------------------------------------ Anschlüsse am Boden

  const manualPair = (f: InputFrame, airborne: boolean): ManualId | null => {
    const h = f.dirHistory;
    const b = h[h.length - 1], a = h[h.length - 2];
    if (!a || !b || a.id <= pairUsed) return null;
    const vertical = (d: string): 'U' | 'D' | null => (d.includes('U') ? 'U' : d.includes('D') ? 'D' : null);
    const va = vertical(a.dir), vb = vertical(b.dir);
    if (!va || !vb || va === vb) return null;
    const win = airborne ? T.F_MANUAL_AIR_PAIR_MS : T.F_MANUAL_GROUND_PAIR_MS;
    if (b.tEnter - a.tEnter > ticks(win)) return null;
    if (tick - b.tEnter > ticks(airborne ? T.F_MANUAL_AIR_VALID_MS : T.F_MANUAL_GROUND_PAIR_MS)) return null;
    return va === 'U' ? 'manual' : 'nose_manual';
  };

  const startManual = (f: InputFrame, id: ManualId): void => {
    const last = f.dirHistory[f.dirHistory.length - 1];
    if (last) pairUsed = last.id;
    const swap = manual !== null;
    if (manual) endHolds('swap');
    const el = addTrick(id, T.F_HOLD_MANUAL);
    // Wer aus dem Stand zurück auf die Rollen kommt, rollt wieder an.
    if (swap && len3(vel) < T.F_FLAT_ANROLLEN) vel = scale3(fwd, T.F_FLAT_ANROLLEN);
    manual = { id, since: tick, el, special: null, ab: tick, flat: null, zuletzt: null, wartet: null, dreh: null };
    folge = null;
    graceOpen = false;
    bal.start('manual', id === 'manual' ? 1 : -1);
    emit({ type: 'manualStart', tick, manualId: id, swap, pos: plain(pos) });
    feed({ kind: 'manualStart', pos: plain(pos) });
  };

  const doRevert = (onVert: boolean): void => {
    triggerUsed = true;
    revertTick = tick;
    revertCount += 1;
    rev = !rev;
    nose = rev ? scale3(fwd, -1) : fwd;
    graceOpen = true;
    landTick = tick;
    addTrick(onVert ? 'revert' : 'pivot');
    emit({ type: 'revert', tick, stance: rev ? 'switch' : 'regular', pos: plain(pos) });
  };

  const startFlat = (id: FlatId): void => {
    if (!manual) return;
    const ms = getTrick(id).animMs;
    manual.el.open = false;
    manual.el = addTrick(id, T.F_HOLD_MANUAL);
    manual.special = null;
    manual.flat = { id, bis: ms === undefined ? null : tick + ticks(ms) };
    manual.zuletzt = id;
    manual.wartet = manual.dreh = null;
    manual.ab = tick;
    folge = null;
    folgeTick = tick;
    bal.fange();
    emit({ type: 'flatStart', tick, flatId: id, pos: plain(pos) });
  };

  /** Der eigene Flip der laufenden Haltung: Sie bleibt, und die Balance wird dabei nicht leichter. */
  const startDreh = (id: FlatId, brett: FlipId): void => {
    if (!manual) return;
    manual.el.open = false;
    manual.el = addTrick(id, T.F_HOLD_MANUAL);
    manual.wartet = null;
    manual.dreh = { brett, ab: tick, bis: tick + ticks(getTrick(id).animMs ?? 0) };
    folge = null;
    emit({ type: 'flatStart', tick, flatId: id, pos: plain(pos) });
  };

  /**
   * Tricktasten im Manual: zwei schnell nacheinander geben einen Trick (FLAT_FOLGE), zwei Richtungen und eine Taste bei voller Leiste ein
   * Special. Flip allein wechselt zwischen Manual und Nose Manual oder bringt ihn aus einem Trick zurück auf die Rollen.
   */
  const flatTasten = (f: InputFrame): void => {
    if (!manual) return;
    const m = manual;
    if (m.flat && m.flat.bis !== null && tick >= m.flat.bis) {
      m.flat = null;
      m.ab = tick;
    }
    if (m.dreh && tick >= m.dreh.bis) m.dreh = null;
    // Mitten im Trick kommt der nächste erst danach. In den Handstand muss er erst hochgekommen sein, bevor er das Brett loslässt.
    const imTrick = (): boolean => m.dreh !== null || (m.flat !== null && m.flat.bis !== null);
    const los = (id: FlatId): void => {
      const eigen = m.flat ? FLAT_FLIP[m.flat.id] : undefined, dreht = eigen?.id === id;
      if (imTrick() || (dreht && m.flat?.id === 'flat_handstand' && since(m.ab) < ticks(T.F_HANDSTAND_MS))) { m.wartet = id; folge = null; } else if (dreht) startDreh(id, eigen!.brett);
      else startFlat(id);
    };
    if (m.wartet) los(m.wartet);
    for (const b of f.pressed) {
      if (b !== 'flip' && b !== 'grab' && b !== 'grind') continue;
      const sp = specialInput(f, b, 'Manual');
      if (sp && sp !== m.special) {
        m.el.open = false;
        m.special = sp;
        m.flat = null;
        m.wartet = m.dreh = null;
        m.ab = tick;
        m.el = addTrick(sp, T.F_HOLD_MANUAL);
        folge = null;
        // Der Griff ans Brett beruhigt die Fahrt: Die Balance beginnt noch einmal in der Mitte.
        bal.start('manual', 0);
        emit({ type: 'specialUsed', tick, specialId: sp });
        return;
      }
      const h = f.dirHistory, z = h[h.length - 1], y = h[h.length - 2];
      const zweite = folge !== null && tick - folge.tick <= ticks(T.F_FOLGE_MS);
      const eigen = m.flat ? FLAT_FLIP[m.flat.id] : undefined;
      const id = zweite && b === 'flip' && folge!.taste === 'flip' && eigen ? eigen.id : zweite ? flatFolge(folge!.taste, b, m.flat?.id ?? m.zuletzt, m.id === 'nose_manual')
        : b === 'flip' && y?.dir === 'L' && z?.dir === 'R' && tick - y.tEnter <= ticks(T.F_SPECIAL_SEQ_MS) && m.flat?.id !== 'flat_spacewalk' ? 'flat_spacewalk' : null;
      if (!id) folge = { taste: b, tick };
      else los(id);
    }
    if (!folge || tick - folge.tick <= ticks(T.F_FOLGE_MS)) return;
    const allein = folge.taste;
    folge = null;
    if (allein !== 'flip' || imTrick() || since(m.since) <= ticks(T.F_MANUAL_SWAP_MS)) return;
    startManual(f, (m.flat || m.special) === null ? (m.id === 'manual' ? 'nose_manual' : 'manual') : m.id);
  };

  const groundLinks = (f: InputFrame): void => {
    if (mode !== 'ground' || !ground) return;
    const speed = len3(vel);
    const fresh = !triggerUsed && within(triggerPress, T.F_TRIGGER_BUFFER_MS);
    const wantsSlide = !landVert && triggerPress >= modeTick && (has(f.dir, 'L') || has(f.dir, 'R'));
    if (graceOpen && fresh && !wantsSlide && since(revertTick) > ticks(T.F_REVERT_LEN_MS) / 2 && speed > (landVert ? T.F_REVERT_MIN_SPEED : 2)) {
      if (since(landTick) <= ticks(landVert ? T.F_REVERT_WINDOW_MS : T.F_LAND_GRACE_MS) && (landVert || score.alive)) doRevert(landVert);
    }
    const reverting = since(revertTick) < ticks(T.F_REVERT_LEN_MS);
    const flatEnough = slopeOf(ground.n) < 40;
    const landing = graceOpen && !reverting && since(landTick) <= ticks(T.F_LAND_GRACE_MS);
    // Im Manual gehören Hoch und Runter allein der Balance. Gewechselt wird mit der Flip-Taste.
    const pair = manual || regel?.ohneManual || regel?.fahrt?.ohneManual ? null : manualPair(f, landing);
    if (pair && flatEnough && (landing || speed > T.F_MANUAL_MIN_SPEED)) {
      startManual(f, pair);
      return;
    }
    if (manual) {
      // Auch im Stand balanciert er weiter: Der Manual endet nur mit Sprung, Absteigen, Sturz oder an einer Kante, nie von allein.
      flatTasten(f);
      return;
    }
    if (score.alive) {
      const wait = reverting ? false : since(landTick) >= ticks(T.F_LAND_GRACE_MS);
      if (wait) {
        graceOpen = false;
        bank();
      }
    } else if (since(landTick) >= ticks(T.F_LAND_GRACE_MS)) graceOpen = false;
  };

  // ------------------------------------------------------------------ Lufttricks

  /** Der laufende Trick mit Händen oder Füßen. Ein Salto läuft daneben. */
  const busy = (): AirTrick | undefined => tricks.find((t) => t.kind !== 'salto' && (t.end === null || tick < t.end));

  const startAirTrick = (kind: AirTrick['kind'], id: BaseTrickId): void => {
    const t = getTrick(id);
    const el = addTrick(id, kind === 'grab' || t.holdable ? T.F_HOLD_GRAB : 0);
    if (!spinEl) spinEl = el;
    const len = ticks(t.animMs ?? 0);
    tricks.push({ kind, id, start: tick, druck: tick, ...(kind === 'salto' ? { sinn: rev ? -1 as const : 1 as const } : {}), end: kind === 'grab' || t.holdable ? null : tick + len, len, released: null, minHold: ticks(t.minHoldMs ?? 0), el });
    emit({ type: 'trickStart', tick, trickId: id as FlipId, category: t.category, animMs: t.animMs ?? null });
    if (kind === 'special') {
      specialHeld = 0;
      emit({ type: 'specialUsed', tick, specialId: id as SpecialId });
    }
  };

  const specialInput = (f: InputFrame, button: 'flip' | 'grab' | 'grind', where: 'Air' | 'Grind' | 'Manual'): SpecialId | null => {
    if (!glowing) return null;
    const h = f.dirHistory;
    const b = h[h.length - 1], a = h[h.length - 2];
    if (!a || !b || (where === 'Air' && a.id <= pairUsed) || tick - a.tEnter > ticks(T.F_SPECIAL_SEQ_MS)) return null;
    return specialFor(a.dir, b.dir, button, where);
  };

  /** Zweimal schnell dieselbe Richtung in diesem Sprung, der letzte Druck gerade eben und noch nicht verbraucht. */
  const doppelSprung = (f: InputFrame, ab: number, vorS = T.F_SALTO_VOR_MS): 'U' | 'D' | 'L' | 'R' | null => {
    const h = f.dirHistory, b = h[h.length - 1];
    if (!b || b.id === doppeltUsed || (b.dir !== 'U' && b.dir !== 'D' && b.dir !== 'L' && b.dir !== 'R')) return null;
    const a = h[h.length - 2];
    if (!a || a.dir !== b.dir || tick - b.tEnter > ticks(T.F_DOPPELT_MS) || b.tEnter - a.tEnter > ticks(T.F_DOPPELT_MS)) return null;
    return a.tEnter >= Math.max(airTick - ticks(vorS), ab) ? b.dir : null;
  };
  /** Ganze Körperdrehung: zweimal eine Richtung und Grab, oder zweimal eine Richtung, während Grab oder Flip gehalten wird. */
  const saltoTaste = (f: InputFrame): void => {
    if (tricks.some((t) => t.kind === 'salto' && t.end !== null && tick < t.end)) return;
    const cur = busy();
    const griff = f.pressed.includes('grab');
    const gehalten = !griff && cur !== undefined && ((cur.kind === 'grab' && f.held.grab && cur.released === null) || (cur.kind === 'flip' && f.held.flip));
    if (!griff && !gehalten) return;
    const d = doppelSprung(f, gehalten ? cur!.start - ticks(130) : NEVER);
    const id = d ? SALTO_DOPPELT[d] : undefined;
    if (!id) return;
    // Beim gehaltenen Griff muss mindestens der zweite Druck neu sein.
    const b = f.dirHistory[f.dirHistory.length - 1]!;
    if (gehalten && b.tEnter <= cur!.start) return;
    doppeltUsed = b.id;
    pairUsed = b.id;
    startAirTrick('salto', id);
  };

  const airTricks = (f: InputFrame): void => {
    for (const button of ['flip', 'grab'] as const) {
      if (!f.pressed.includes(button)) continue;
      const sp = specialInput(f, button, 'Air');
      const cur = busy();
      if (sp && !cur) {
        startAirTrick('special', sp);
        continue;
      }
      // Zweiter Druck auf denselben Knopf: größere Fassung desselben Tricks.
      if (cur && cur.kind === button && getTrick(cur.id).enhancedId && tick - cur.druck <= ticks(T.F_EXTRA_MS)) {
        const id = enhancedOf(cur.id as FlipId | GrabId);
        cur.druck = tick;
        score.upgrade(cur.el, id);
        cur.id = id;
        cur.len = ticks(getTrick(id).animMs ?? 0);
        if (cur.end !== null) cur.end = cur.start + cur.len;
        const combo = score.view();
        if (combo) emit({ type: 'comboUpdated', tick, combo });
        continue;
      }
      queued = { button, dir: f.dir, tick };
    }
    if (queued && tick - queued.tick >= ticks(T.F_TRICK_BUFFER_MS)) queued = null;
    // Ein Flip braucht eine Richtung. Kommt sie einen Moment nach der Taste, gilt sie noch.
    if (queued?.button === 'flip' && queued.dir === 'N') queued.dir = f.dir;
    if (queued && !busy() && (queued.button === 'grab' || queued.dir !== 'N')) {
      const q = queued;
      queued = null;
      if (q.button === 'flip') {
        // Ohne Boneless im selben Sprung gilt auch eine Doppelrichtung kurz vor dem Absprung.
        const d = doppelSprung(f, NEVER, bonePop ? T.F_SALTO_VOR_MS : T.F_DOPPELT_MS * 2), z = d && d === q.dir ? FLIP_DOPPELT[d] : undefined;
        if (z) pairUsed = doppeltUsed = f.dirHistory[f.dirHistory.length - 1]!.id;
        startAirTrick('flip', z ?? FLIP_BY_DIR[q.dir]);
        flipDruck = f.dirHistory.at(-1)?.id ?? NEVER;
      }
      else startAirTrick('grab', GRAB_BY_DIR[q.dir]);
    }
    saltoTaste(f);
    for (const t of tricks) {
      if (t.end !== null) continue;
      if (t.kind === 'special') specialHeld += dt();
      if (t.released === null && !f.held.grab && tick - t.start >= t.minHold) {
        t.released = tick;
        // Ein Special dreht immer zu Ende. Wer es länger hält, braucht danach noch den Weg aus der Haltung.
        t.end = t.kind === 'special' ? Math.max(t.start + t.len, tick + Math.round((1 - SPECIAL_HALT) * t.len)) : tick + ticks(T.GRAB_RELEASE_BEFORE_LAND_MS);
        t.el.open = false;
        t.el.accrual = Math.round(t.el.accrual);
      }
    }
  };

  /** Leertaste in der Luft: vorderes Bein durchstrecken. Zählt einmal je Sprung, stört weder andere Tricks noch die Landung. */
  const bonedAir = (f: InputFrame): void => {
    if (!boned && f.pressed.includes('ollie') && since(airTick) > 0 && !busy() && !flight && (jumped || since(airTick) >= ticks(T.F_LATE_OLLIE_MS))) boned = { start: tick, amt: 0, counted: false };
    if (!boned) return;
    const out = busy() !== undefined || flight !== null;
    const on = !out && (f.held.ollie || since(boned.start) < ticks(T.F_BONED_MIN_MS));
    boned.amt = Math.max(0, Math.min(1, boned.amt + (on ? 1 : -1) / ticks(T.F_BONED_EASE_MS)));
    if (!boned.counted && !out && since(boned.start) >= ticks(T.F_BONED_COUNT_MS)) {
      boned.counted = true;
      addTrick('boned_ollie');
    }
  };

  /** Schließt den Sprung ab: Spin zählt, Tricks gelten als gestanden. */
  const settleAir = (): void => {
    if (spinEl) {
      const wasVert = vert !== null || transferTick >= airTick;
      const abs = Math.abs(spinDeg) + T.F_SPIN_SLOP;
      const half = wasVert && abs < 360 ? 0 : Math.floor(abs / 180);
      if (half > 0) {
        score.spin(spinEl, half);
        const combo = score.view();
        if (combo) emit({ type: 'comboUpdated', tick, combo });
      }
    }
    for (const t of tricks) emit({ type: 'trickLand', tick, trickId: t.id as FlipId });
    spinEl = null;
    tricks = [];
    queued = null;
    score.close();
  };

  const unfinished = (): boolean => tricks.some((t) => (t.end === null && t.released === null) || (t.kind !== 'grab' && t.end !== null && t.start + t.len - tick > ticks(T.F_ANIM_GRACE_MS)));

  // ------------------------------------------------------------------ Luft

  const spinAir = (f: InputFrame): void => {
    const D = dt();
    const shoulder = (f.held.spinL ? 1 : 0) - (f.held.spinR ? 1 : 0);
    const flipRichtung = regel?.flipGerade && !vert && !flight && shoulder === 0 && flipDruck !== NEVER && f.dirHistory.at(-1)?.id === flipDruck;
    if (flipRichtung) {
      // Die Richtung gehört zum Flip: Das Brett bleibt längs, auch wenn man ← lange hält.
      const ziel = projectOnPlane(rev ? scale3(vel, -1) : vel, up);
      if (len3(ziel) > 0.5) {
        const a = signedAngleAbout(nose, ziel, up), step = T.F_SPIN * DEG * D, d = Math.abs(a) < step ? a : Math.sign(a) * step;
        nose = rotateAbout(nose, up, d);
        spinDeg += d / DEG;
      }
      turnDir = 0;
      turnHeld = 0;
      return;
    }
    const lr = (has(f.dir, 'L') ? 1 : 0) - (has(f.dir, 'R') ? 1 : 0);
    if (lr !== turnDir) {
      turnDir = lr;
      turnHeld = 0;
    } else if (lr !== 0) turnHeld += 1;
    let k = shoulder;
    if (k === 0 && lr !== 0) {
      const ms = turnHeld * D * 1000;
      k = lr * Math.max(0, Math.min(1, (ms - T.F_SPIN_DEAD_MS) / Math.max(1, T.F_SPIN_RAMP_MS)));
    }
    if (k !== 0) {
      const a = k * (T.F_SPIN + (glowing ? T.F_SPECIAL_SPIN_ADD : 0)) * D;
      spinDeg += a;
      nose = rotateAbout(nose, up, a * DEG);
      if (vert && (shoulder !== 0 || turnHeld * D * 1000 > T.F_AUTOTURN_CANCEL_MS)) vert.autoturn = false;
      return;
    }
    if (vert && aligning) vert.autoturn = true;
    if (vert && vert.autoturn && (!flight || flight.seit)) {
      // Nase zurück zur Falllinie, auf der Seite, zu der man ohnehin treibt.
      // An einer laufenden Bahn fährt man weiter vorwärts: Dort zeigt die Nase dahin, wohin man landen wird.
      const ziel = vert.railId !== null && bandLippen.has(vert.railId) ? norm3({ x: vel.x, y: Math.min(-3, vel.y - T.F_GRAV_VERT * 0.12), z: vel.z }) : { x: 0, y: -1, z: 0 };
      const down = rev ? scale3(ziel, -1) : ziel;
      const a = signedAngleAbout(nose, down, up);
      const step = (aligning ? T.F_ALIGN_TURN : T.F_AUTOTURN) * DEG * D;
      let dir = Math.sign(a);
      if (Math.abs(a) > 170 * DEG) {
        const right = cross3(vel, up);
        dir = right.y > 0 ? -1 : 1;
        const side = signedAngleAbout(rev ? scale3(nose, -1) : nose, vel, up);
        if (Math.abs(side) > 1e-3) dir = Math.sign(side);
      }
      nose = rotateAbout(nose, up, Math.abs(a) < step ? a : dir * step);
    }
  };

  const leanAir = (f: InputFrame): void => {
    if (vert || flight) return;
    const ud = f.held.flip || f.held.grab ? 0 : (has(f.dir, 'D') ? 1 : 0) - (has(f.dir, 'U') ? 1 : 0);
    if (ud !== leanDir) {
      leanDir = ud;
      leanHeld = 0;
    } else if (ud !== 0) leanHeld += 1;
    const D = dt();
    const ms = leanHeld * D * 1000;
    const k = ud * Math.max(0, Math.min(1, (ms - T.F_LEAN_DEAD_MS) / Math.max(1, T.F_LEAN_RAMP_MS)));
    if (vonWand) {
      up = rotateToward(up, UP, T.F_WR_RIGHT * D);
      nose = normOr(projectOnPlane(nose, up), nose);
      if (angleDeg(up, UP) < 2) vonWand = false;
    } else if (k !== 0) {
      const right = norm3(cross3(nose, up));
      const sign = rev ? -1 : 1;
      const a = k * sign * T.F_LEAN * DEG * D;
      nose = norm3(rotateAbout(nose, right, a));
      up = norm3(rotateAbout(up, right, a));
    } else if (aligning) alignAir(f);
    else {
      const u = rotateToward(up, UP, (righting ? 270 : 90) * DEG * D);
      nose = normOr(projectOnPlane(nose, u), nose);
      up = u;
    }
  };

  /** Keine Lippe erreichbar: Brett und Körper auf die Fläche einstellen, auf der er gleich landet, ob Rampe oder Boden. */
  const alignAir = (f: InputFrame): void => {
    let n = UP, dir = vel, left = T.F_ALIGN_LOOK_S;
    const dT = 0.07;
    let a = pos;
    for (let t = dT; t <= T.F_ALIGN_LOOK_S; t += dT) {
      const b = { x: pos.x + vel.x * t, y: pos.y + vel.y * t - (T.F_GRAV_AIR / 2) * t * t, z: pos.z + vel.z * t };
      const d = sub3(b, a);
      const hit = col.raycast(a, d, len3(d));
      if (hit) {
        if (hit.front && skatable(hit)) {
          n = hit.normal;
          dir = { x: vel.x, y: vel.y - T.F_GRAV_AIR * t, z: vel.z };
          left = t;
        }
        break;
      }
      a = b;
    }
    const rate = Math.max(T.F_ALIGN_TURN, (angleDeg(up, n) / Math.max(0.05, left)) * 1.3) * DEG * dt();
    const u = rotateToward(up, n, rate);
    nose = normOr(projectOnPlane(nose, u), nose);
    up = u;
    // Quer in der Luft: auf die nähere Seite drehen, vorwärts oder rückwärts. Eigene Drehungen haben Vorrang.
    if (f.held.spinL || f.held.spinR || has(f.dir, 'L') || has(f.dir, 'R')) return;
    const along = projectOnPlane(dir, up);
    if (len3(along) < 1) return;
    const off = signedAngleAbout(nose, dot3(nose, along) < 0 ? scale3(along, -1) : along, up);
    nose = rotateAbout(nose, up, Math.abs(off) < rate ? off : Math.sign(off) * rate);
  };

  /** Lage während Transfer und Acid Drop: kopfüber in die Zielrampe rollen. */
  const poseFlight = (fl: Flight): void => {
    const k = Math.max(0, Math.min(1, (tick - fl.start) / Math.max(1, fl.end - fl.start)));
    const s = k * k * (3 - 2 * k);
    const h2 = fl.target.at.lip.n;
    let u: Vec3, n: Vec3;
    if (fl.h && s < 0.5) {
      const a = (s / 0.5) * (Math.PI / 2);
      u = add3(scale3(fl.h, Math.cos(a)), scale3(UP, Math.sin(a)));
      n = add3(scale3(UP, Math.cos(a)), scale3(fl.dir, Math.sin(a)));
    } else {
      const a = (fl.h ? (s - 0.5) / 0.5 : s) * (Math.PI / 2);
      u = add3(scale3(UP, Math.cos(a)), scale3(h2, Math.sin(a)));
      n = add3(scale3(fl.dir, Math.cos(a)), scale3(UP, -Math.sin(a)));
    }
    up = normOr(u, UP);
    n = normOr(projectOnPlane(n, up), fl.dir);
    nose = rotateAbout(n, up, fl.yaw0 + spinDeg * DEG);
  };

  const tryTransfer = (f: InputFrame): void => {
    if (flight && !flight.seit) return;
    // Einmal gedrückt richtet er sich bis zur Landung aus. Gehalten gilt die Taste auch im nächsten Sprung wieder.
    if (f.held.revert || f.held.nollie || (!triggerUsed && within(triggerPress, T.F_TRIGGER_BUFFER_MS))) aligning = true;
    if (!aligning || (transferTick >= airTick && !flight)) return;
    if (vert) {
      const t = findTransfer(lips, col, pos, vel, vert.h, vert.railId, launchSpeed);
      const wunsch = (has(f.dir, 'R') ? 1 : 0) - (has(f.dir, 'L') ? 1 : 0);
      if (flight) {
        if (!t) return;
      } else if (!t || wunsch !== 0) {
        // Nichts hinter der Wand, oder er drückt zur Seite: die nächste Rampe in der Reihe. Von der Wand aus gesehen, also beim Hochfahren rechts oder links.
        const r = findRampe(lips, col, pos, vel, vert.h, vert.railId, wunsch, Math.max(T.F_RAMPE_KORR, T.F_TRANSFER_VH_MIN, launchSpeed * T.F_TRANSFER_VH_FACTOR), false);
        if (r) {
          triggerUsed = true;
          rampenFlug(r);
          return;
        }
      }
      // Nichts dahinter: Er bleibt an seiner eigenen Rampe, spinAir dreht die Nase zurück.
      if (!t) return;
      // Noch unter der eigenen Lippe: erst darüber losfliegen, sonst streift man bei wenig Tempo die Kante.
      const own = nearestLip(lips, pos, vert.h, 0.6, 3, 40);
      if (own && pos.y < own.point.y) return;
      triggerUsed = true;
      const dir = normOr({ x: t.vx, y: 0, z: t.vz }, scale3(vert.h, -1));
      const base = UP;
      const yaw0 = signedAngleAbout(base, nose, vert.h);
      flight = { target: t, start: tick, end: tick + Math.max(1, Math.round(t.timeS / dt())), h: vert.h, dir, yaw0: Math.abs(yaw0) < 30 * DEG ? 0 : yaw0, acid: false };
      vel = { x: t.vx, y: vel.y, z: t.vz };
      addTrick(t.hip ? 'hip_transfer' : 'spine_transfer');
      emit({ type: 'transfer', tick, railId: t.at.lip.rail.id, pos: plain(pos) });
      feed({ kind: 'transfer', railId: vert.railId ?? t.at.lip.rail.id });
      transferTick = tick;
      crossDir = dir;
      spinDeg = 0;
      vert = null;
      seitFlug = false;
    } else {
      const t = findAcidDrop(lips, col, pos, vel, fwd);
      if (!t) return;
      triggerUsed = true;
      const dir = normOr({ x: t.vx, y: 0, z: t.vz }, fwd);
      nose = normOr({ x: nose.x, y: 0, z: nose.z }, dir);
      flight = { target: t, start: tick, end: tick + Math.max(1, Math.round(t.timeS / dt())), h: null, dir, yaw0: signedAngleAbout(dir, nose, UP), acid: true };
      vel = { x: t.vx, y: t.vy, z: t.vz };
      acidLand = true;
      seitFlug = false;
      addTrick('acid_drop');
      emit({ type: 'transfer', tick, railId: t.at.lip.rail.id, pos: plain(pos) });
      transferTick = tick;
      crossDir = dir;
      spinDeg = 0;
    }
  };

  /** Hinüber in die Rampe daneben. Er bleibt in der Ebene der Wand, nur das Seittempo reicht jetzt bis dorthin. */
  const rampenFlug = (t: TransferTarget): void => {
    if (!vert) return;
    flight = { target: t, start: tick, end: tick + Math.max(1, Math.round(t.timeS / dt())), h: vert.h, dir: normOr({ x: t.vx, y: 0, z: t.vz }, fwd), yaw0: 0, acid: false, seit: true };
    vel = { x: t.vx, y: t.vy, z: t.vz };
    addTrick('ramp_transfer');
    emit({ type: 'transfer', tick, railId: t.at.lip.rail.id, pos: plain(pos) });
    feed({ kind: 'transfer', railId: vert.railId ?? t.at.lip.rail.id });
    transferTick = tick;
    seitFlug = true;
  };
  /** Führt der Flug über das Ende der eigenen Kante hinaus, nimmt ihn die nächste erreichbare Rampe in der Reihe auf. */
  const rampeDaneben = (): boolean => {
    if (!vert || flight || transferTick >= airTick || (vert.railId !== null && bandLippen.has(vert.railId))) return false;
    const r = findRampe(lips, col, pos, vel, vert.h, vert.railId, 0, T.F_RAMPE_KORR, true);
    if (r) rampenFlug(r);
    return r !== null;
  };

  const trackVert = (): void => {
    if (!vert) return;
    let best: ReturnType<typeof onLip> | null = null;
    for (const l of lips) {
      if (l.rail.id !== vert.railId || l.n.x * vert.h.x + l.n.z * vert.h.z < 0.5) continue;
      const c = onLip(l, pos, T.F_LIP_OVERRUN);
      if (!best || c.dist < best.dist) best = c;
    }
    if (!best || best.dist > 0.3 || best.over > 0) {
      // Über das Ende der Lippe hinaus: Nachbarlippe ohne Lücke übernehmen.
      const next = nearestLip(lips, pos, vert.h, 0.6, 3, 40);
      if (next && (!best || best.dist > 0.3 || next.lip.rail.id !== vert.railId)) {
        best = next;
        vert.railId = next.lip.rail.id;
      } else if (!best || best.over > T.F_LIP_OVERRUN) {
        // Sonst über die Lücke zur nächsten Rampe, oder frei hinaus, wenn daneben Boden liegt. Über dem Leeren hält ihn die eigene Rampe.
        if (rampeDaneben()) return;
        const quer = { x: vel.x, y: 0, z: vel.z }, v = len3(quer);
        const unten = v > T.F_RAMPE_MIN_V ? col.raycast(add3(pos, scale3(quer, 1.2 / v)), { x: 0, y: -1, z: 0 }, T.F_RAMPE_FALL_M) : null;
        if (!best || (unten && skatable(unten) && unten.point.y > (regel?.wasser(tick) ?? -Infinity) + 0.2)) {
          vert = null;
          righting = true;
          aligning = true;
          return;
        }
      } else if (best.dist > 0.3) return;
    }
    const h = best.lip.n;
    if (dot3(h, vert.h) < 0.9999) {
      vel = turnInto(vel, h);
      const a = signedAngleAbout(vert.h, h, UP);
      nose = rotateAbout(nose, UP, a);
      up = h;
      vert.h = h;
    }
    pos = { x: best.point.x + h.x * T.F_VERT_PUSH, y: pos.y, z: best.point.z + h.z * T.F_VERT_PUSH };
  };

  /** Laufrichtung der Bahn am nächsten Punkt ihrer Mitte. */
  /** Höhe des Bahnbodens unter der letzten Abfrage. */
  let bandHoehe = 0;
  const bandRichtung = (m: readonly Vec3[], p: Vec3): Vec3 => {
    let k = 0, best = Infinity;
    for (let i = 0; i + 1 < m.length; i++) {
      const c = m[i]!, d = (c.x - p.x) ** 2 + 4 * (c.y - p.y) ** 2 + (c.z - p.z) ** 2;
      if (d < best) { best = d; k = i; }
    }
    bandHoehe = m[k]!.y;
    return norm3(sub3(m[Math.min(m.length - 1, k + 2)]!, m[Math.max(0, k - 1)]!));
  };

  const airStep = (f: InputFrame): void => {
    const D = dt();
    const boneHoch = boneFlug && vert !== null && (level.def.hinueber ?? []).some((e) => e.rails.includes(vert?.railId ?? ''));
    if (vert && canBreak && !flight && since(airTick) < ticks(boneHoch ? T.F_HINUEBER_MS : T.F_BREAK_WINDOW_MS) && since(airTick) > 0 && f.dir === 'U' && upHeld >= (boneHoch ? 1 : ticks(T.F_BREAK_HOLD_MS)) && !f.held.flip && !f.held.grab && !f.held.grind && pos.y > 0) {
      breakVert(1);
    }
    tryTransfer(f);
    spinAir(f);
    leanAir(f);
    if (vert && !flight && since(airTick) >= ticks(T.F_BREAK_WINDOW_MS) && tick % 4 === 0) rampeDaneben();
    if (vert && flight?.seit) {
      // Steht die nächste Rampe etwas anders, dreht er sich auf dem Weg mit.
      const a = signedAngleAbout(vert.h, flight.target.at.lip.n, UP) / Math.max(1, flight.end - tick);
      if (Math.abs(a) > 1e-6) {
        vert.h = rotateAbout(vert.h, UP, a);
        nose = rotateAbout(nose, UP, a);
      }
    }
    if (vert && (!flight || flight.seit)) up = vert.h;
    if (flight && !flight.seit) poseFlight(flight);

    const g = wurf ? T.F_SCHLEUDER_G : flight ? T.F_GRAV_VERT : (vert ? T.F_GRAV_VERT : T.F_GRAV_AIR) * (platz.hat('mond') ? T.F_MOND_G : regel?.fahrt?.schwerkraft??1);
    if (wurf?.steil && pos.y > wurf.steil.hoehe) {
      const z = wurf.steil.ziel, t = (vel.y + Math.sqrt(Math.max(0, vel.y * vel.y + 2 * g * (pos.y - z.y)))) / g;
      vel = { x: (z.x - pos.x) / t, y: vel.y, z: (z.z - pos.z) / t };
      wurf = { id: wurf.id };
    }
    const fr = wurf?.ringe;
    if (wurf && fr && fr.nr < fr.n && tick - fr.seit >= ringAnteil(fr.nr, fr.n) * fr.dauer * T.SIM_HZ) {
      emit({ type: 'flugring', tick, id: wurf.id, nr: fr.nr, von: fr.n, pos: plain(pos) });
      fr.nr++;
    }
    const from = pos;
    // Über der Windinsel trägt die Luft: unten schnell hinauf, oben schwebt er. Mit Runter sinkt er wieder.
    const luft = inseln.length && !wurf && !has(f.dir, 'D') ? inselBei(pos, T.F_WIND_HOCH) : undefined, bremst = 1 - T.F_WIND_BREMST * D;
    if (luft?.art === 'wind') vel = { x: vel.x * bremst, y: vel.y + g * D + (T.F_WIND_V * (1 - (pos.y - luft.y) / T.F_WIND_HOCH) - vel.y) * Math.min(1, T.F_WIND_ZIEHT * D), z: vel.z * bremst };
    let to = { x: pos.x + vel.x * D, y: pos.y + vel.y * D - (g / 2) * D * D, z: pos.z + vel.z * D };
    vel = { x: vel.x, y: vel.y - g * D, z: vel.z };
    if (!wurf && !flight?.seit) limitSpeed();

    if (flight && tick + 1 >= flight.end) {
      // Angekommen: weiter in der Ebene der Zielrampe.
      const at = flight.target.at;
      const h = at.lip.n;
      const along = projectOnPlane({ x: vel.x, y: 0, z: vel.z }, h);
      vel = { x: along.x, y: vel.y, z: along.z };
      up = h;
      vert = { h, railId: at.lip.rail.id, autoturn: flight.seit && vert ? vert.autoturn : true };
      flight = null;
      const c = onLip(at.lip, to, T.F_LIP_OVERRUN);
      snapTo({ x: c.point.x + h.x * T.F_VERT_PUSH, y: to.y, z: c.point.z + h.z * T.F_VERT_PUSH });
      nose = normOr(projectOnPlane(nose, h), { x: 0, y: -1, z: 0 });
      overspeed = Math.max(overspeed, Math.min(T.F_OVERSPEED_MAX, len3(vel) / T.F_VMAX_SOFT));
      return;
    }

    // Ein Wurf steigt ungestört auf: Erst auf dem Weg nach unten fängt eine Rail.
    if (f.held.grind && !(wurf && vel.y > 0) && (catchPost(f, from, to) || catchRail(f, from, to))) return;

    const deck=dach(to);
    const fall = -vel.y;
    if(deck && from.y>=deck.point.y-.03 && to.y<=deck.point.y && vel.y<0){
      land(deck,f);
      return;
    }
    // Landung: der ganze Weg der Füße in diesem Schritt.
    const d = sub3(to, from);
    const len = len3(d);
    // Gerade erst von einer Kante gerollt: nicht rückwärts nach Boden suchen, sonst klebt man an ihr.
    const back = since(airTick) < 4 ? 0 : 0.06;
    const start = sub3(from, scale3(d, back / Math.max(len, 1e-6)));
    const hit = len > 1e-7 ? col.raycast(start, d, len + back + 0.01) : null;
    // Aus den Wolken geht es von unten durch alles hindurch, bis man oben schwebt.
    if (hit && hit.front && !(wurf && vel.y > 0)) {
      if (skatable(hit)) {
        land(hit, f);
        if ((mode as Mode) === 'ground') federn(fall, f);
        return;
      }
      if (isWall(hit)) {
        const top = snapUp(hit, to);
        if (top) {
          pos = plain(top.point);
          land(top, f);
          return;
        }
        const n = normOr({ x: hit.normal.x, y: 0, z: hit.normal.z }, UP);
        if (hitWall(n, hit)) return;
        to = { x: hit.point.x + n.x * T.F_BODY_R * 0.5, y: to.y, z: hit.point.z + n.z * T.F_BODY_R * 0.5 };
      } else if (hit.normal.y < -0.1) {
        vel = { x: vel.x, y: Math.min(vel.y, 0), z: vel.z };
        to = { x: to.x, y: hit.point.y - 0.02, z: to.z };
      }
    }
    pos = to;
    if (vert && !flight) trackVert();
    if (!flight && !(wurf && vel.y > 0)) sideWalls();
    if (mode !== 'air') return;
    railLuft(from, f);
    reachWall(f);
    if ((mode as Mode) !== 'air') return;
    feed({ kind: 'airSample', pos: plain(pos) });
    airTricks(f);
    bonedAir(f);
  };

  /** Kante knapp über den Füßen: hinaufsteigen statt anstoßen. */
  const snapUp = (hit: SurfaceHit, to: Vec3): SurfaceHit | null => {
    const n = hit.normal;
    const y = Math.max(pos.y, to.y);
    const o = { x: hit.point.x - n.x * 0.06, y: y + T.F_AIR_SNAP_UP, z: hit.point.z - n.z * 0.06 };
    const top = col.raycast(o, { x: 0, y: -1, z: 0 }, T.F_AIR_SNAP_UP + 0.05);
    return top && skatable(top) && top.normal.y > 0.5 ? top : null;
  };

  /** Räder an die Wand: der Schwung läuft in ihrer Ebene weiter. */
  const rideWall = (n: Vec3, hit: SurfaceHit): void => {
    settleAir();
    vel = turnInto(vel, n);
    // Die Rollen greifen: Ein Fall wird an der Wand abgefangen.
    vel = { x: vel.x, y: Math.max(vel.y, -T.F_WR_FALL), z: vel.z };
    wall = { n, id: hit.surfaceId };
    snapTo({ x: hit.point.x + n.x * 0.03, y: pos.y, z: hit.point.z + n.z * 0.03 });
    up = n;
    rev = dot3(nose, vel) < 0;
    nose = normOr(projectOnPlane(scale3(vel, rev ? -1 : 1), n), nose);
    setMode('wallride');
    addTrick('wallride', T.F_HOLD_GRIND);
  };

  /** Fliegt er mit gehaltener Grind-Taste gleich auf ein Rail, bleibt die Wand daneben außen vor. */
  const railVoraus = (): boolean => {
    for (const r of fahrRails()) for (const g of r.segments) {
      const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, l2 = ux * ux + uz * uz;
      if (l2 < 1e-6) continue;
      for (let t = 0; t <= 0.7; t += 0.05) {
        const x = pos.x + vel.x * t, z = pos.z + vel.z * t, k = Math.max(0, Math.min(1, ((x - g.a.x) * ux + (z - g.a.z) * uz) / l2));
        if (Math.hypot(g.a.x + ux * k - x, g.a.z + uz * k - z) > T.F_RAIL_SNAP) continue;
        const y = pos.y + vel.y * t - (T.F_GRAV_AIR / 2) * t * t;
        if (Math.abs(g.a.y + (g.b.y - g.a.y) * k - y) < T.F_RAIL_SNAP + 0.3) return true;
      }
    }
    return false;
  };

  /** Rollt er auf ein Rail zu, das ein Sprung erreicht? */
  const railImSprung = (): boolean => {
    for (const r of fahrRails()) for (const g of r.segments) {
      const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, l2 = ux * ux + uz * uz;
      if (l2 < 1e-6) continue;
      for (let t = 0; t <= T.F_WR_RAIL_S; t += 0.05) {
        const x = pos.x + vel.x * t, z = pos.z + vel.z * t, k = Math.max(0, Math.min(1, ((x - g.a.x) * ux + (z - g.a.z) * uz) / l2));
        if (Math.hypot(g.a.x + ux * k - x, g.a.z + uz * k - z) > T.F_RAIL_SNAP) continue;
        const h = g.a.y + (g.b.y - g.a.y) * k - pos.y - vel.y * t;
        if (h > 0 && h < T.F_WR_RAIL_HOCH) return true;
      }
    }
    return false;
  };

  /** Nächste Wand neben dem Fahrer, an der er ungefähr entlangfährt. Sie muss von den Rollen bis zur Höhe `hoch` reichen, sonst ist es nur eine Kante. */
  const wandNeben = (reach: number, hoch: number): { n: Vec3; hit: SurfaceHit } | null => {
    const s = Math.hypot(vel.x, vel.z);
    let best: { n: Vec3; hit: SurfaceHit } | null = null, dist = reach;
    for (const h of col.sphereContacts(add3(pos, { x: 0, y: 0.41, z: 0 }), reach)) {
      if (!isWall(h) || Math.abs(h.normal.y) > 0.25) continue;
      const n = normOr({ x: h.normal.x, y: 0, z: h.normal.z }, UP);
      const weg = dot3(vel, n);
      // Nicht, wenn er frontal hineinfährt oder deutlich weg will.
      if (s > 0.5 && (weg > s * Math.sin(T.F_WR_AWAY_DEG * DEG) || -weg > s * Math.sin(T.F_WR_MAX_DEG * DEG))) continue;
      const an = col.raycast(add3(pos, { x: 0, y: 0.06, z: 0 }), scale3(n, -1), reach + 0.05);
      const ab = col.raycast(add3(pos, { x: 0, y: hoch, z: 0 }), scale3(n, -1), reach + 0.05);
      if (!an || !ab || !wandartig(an) || !wandartig(ab) || an.distance >= dist || Math.abs(an.distance - ab.distance) > T.F_WR_EBEN) continue;
      best = { n, hit: an };
      dist = an.distance;
    }
    return best;
  };

  /** Geht die Wand voraus weiter? Pfosten, Stämme und Wandenden zählen nicht. */
  const wandWeiter = (w: { n: Vec3; hit: SurfaceHit }): boolean => {
    const v = entlang(w.n);
    if (!v) return false;
    const vor = Math.max(T.F_WR_LANG_M, len3(v) * T.F_WR_LANG_S), d = norm3(v);
    return [0.5, 1].every((k) => {
      const h = col.raycast(add3(add3(w.hit.point, scale3(w.n, 0.3)), { x: d.x * vor * k, y: 0.6, z: d.z * vor * k }), scale3(w.n, -1), 0.6);
      return h !== null && wandartig(h) && angleDeg(h.normal, w.n) < 35;
    });
  };

  /** Schwung längs der Wand. Aus dem Stand oder ganz langsam stößt er sich in Blickrichtung an ihr entlang ab. */
  const entlang = (n: Vec3): Vec3 | null => {
    const vh = projectOnPlane({ x: vel.x, y: 0, z: vel.z }, n), v = len3(vh);
    if (v >= T.F_WR_START) return vh;
    if (v >= T.F_WR_MIN) return scale3(norm3(vh), T.F_WR_START);
    const t = projectOnPlane(normOr({ x: nose.x, y: 0, z: nose.z }, fwd), n);
    return len3(t) < Math.cos(T.F_WR_MAX_DEG * DEG) ? null : scale3(norm3(t), T.F_WR_START * (rev ? -1 : 1));
  };

  /**
   * Wand neben dem Fahrer in der Luft: Wie im Original tastet er zur Seite und greift sie auch ohne Aufprall,
   * also wenn er schon an ihr entlangrollt oder direkt neben ihr steht.
   */
  const reachWall = (f: InputFrame): void => {
    if (vert || flight || wurf || since(wallTick) <= ticks(T.F_WR_RELOCK_MS) || !(f.held.grind || within(grindPress, T.F_WR_WINDOW_MS)) || unfinished()) return;
    const w = wandNeben(T.F_WR_REACH, 0.9);
    if (!w) return;
    // Knapp über dem Boden nur im Steigen, sonst wäre die Fahrt sofort wieder vorbei.
    if (vel.y < 1 && col.raycast(add3(pos, { x: 0, y: 0.1, z: 0 }), { x: 0, y: -1, z: 0 }, T.F_WR_LOW + 0.1)) return;
    const v = entlang(w.n);
    if (!v || railVoraus()) return;
    vel = { x: v.x, y: vel.y, z: v.z };
    rideWall(w.n, w.hit);
  };

  /** Wandkontakt in der Luft. true = der Zustand hat gewechselt. */
  const hitWall = (n: Vec3, hit: SurfaceHit): boolean => {
    const vh = { x: vel.x, y: 0, z: vel.z };
    const s = Math.hypot(vel.x, vel.z);
    const into = -dot3(vh, n);
    if (into <= 0) return false;
    const deg = Math.asin(Math.min(1, into / Math.max(1e-6, s))) * RAD;
    const f = I;
    const zuGong = reiseWand.get(hit.surfaceId);
    if (zuGong && !flight && !vert && deg >= T.F_GONG_MIN_DEG && into >= T.F_GONG_MIN_V) {
      settleAir();
      plantOut = { x: 0, y: 0, z: 0 };
      plantTick = tick;
      snapTo({ x: hit.point.x + n.x * 0.12, y: pos.y, z: hit.point.z + n.z * 0.12 });
      vel = { x: 0, y: 0, z: 0 };
      up = n;
      nose = UP;
      rev = false;
      tense = null;
      olliePress = NEVER;
      setMode('wallplant');
      gongReise = zuGong;
      addTrick('wallplant');
      return true;
    }
    const under = col.raycast(add3(pos, { x: 0, y: 0.1, z: 0 }), { x: 0, y: -1, z: 0 }, 60);
    const height = under ? under.distance - 0.1 : 60;
    if (f && !flight && !vert && since(wallTick) > ticks(T.F_WR_RELOCK_MS)) {
      const wants = f.held.grind || within(grindPress, T.F_WR_WINDOW_MS);
      const along = Math.sqrt(Math.max(0, s * s - into * into));
      if (wants && deg < T.F_WR_MAX_DEG && along >= T.F_WR_MIN) {
        rideWall(n, hit);
        return true;
      }
    }
    if (f && !flight && !vert && since(plantTick) > ticks(T.F_WP_RELOCK_MS) && deg >= T.F_WP_MIN_DEG && height >= T.F_WP_MIN_H && within(olliePress, T.F_WP_WINDOW_MS)) {
      settleAir();
      const refl = add3(vh, scale3(n, 2 * into));
      const out = Math.max(T.F_WP_EXIT, s - T.F_WP_LOSS);
      plantOut = { ...scale3(normOr(refl, n), out), y: T.F_WP_UP };
      plantTick = tick;
      snapTo({ x: hit.point.x + n.x * 0.12, y: pos.y, z: hit.point.z + n.z * 0.12 });
      vel = { x: 0, y: 0, z: 0 };
      up = n;
      nose = UP;
      rev = false;
      tense = null;
      olliePress = NEVER;
      setMode('wallplant');
      addTrick('wallplant');
      return true;
    }
    const slide = projectOnPlane(vh, n);
    vel = { x: slide.x + n.x * 0.5, y: vel.y, z: slide.z + n.z * 0.5 };
    const dn = (pos.x - hit.point.x) * n.x + (pos.z - hit.point.z) * n.z;
    if (dn < T.F_BODY_R) pos = add3(pos, scale3(n, T.F_BODY_R - dn));
    return false;
  };

  const land = (hit: SurfaceHit, f: InputFrame): void => {
    const g = groundOf(hit);
    const n = g.n;
    const wasVert = vert !== null || acidLand;
    const viaTransfer = transferTick >= airTick;
    const impact = vel;
    let v = projectOnPlane(vel, n);
    if (acidLand && len3(v) < T.F_ACID_LAND && v.y < 0) v = scale3(normOr(v, fwd), T.F_ACID_LAND);
    if (len3(v) < 0.25) v = { x: 0, y: 0, z: 0 };
    const speed = len3(v);
    const t = speed > 0.3 ? norm3(v) : normOr(projectOnPlane(nose, n), fwd);
    const nt = normOr(projectOnPlane(nose, n), t);
    const off = angleDeg(nt, t);
    const right = cross3(nt, n);
    const pitch = Math.abs(Math.atan2(dot3(up, nt), dot3(up, n))) * RAD;
    const roll = Math.abs(Math.atan2(dot3(up, right), dot3(up, n))) * RAD;
    const offAxis = Math.min(off, 180 - off);
    // Nur über eine Stufe oder Kante gerollt, ohne Sprung: Das Lenken von eben darf ihn nicht stürzen lassen.
    const gerollt = !jumped && flight === null && !wasVert && !viaTransfer && since(airTick) < ticks(T.F_ROLL_LAND_MS);
    let why: BailReason | null = null;
    if (regel?.fahrt?.weicheLandung) why = null;
    else if (unfinished()) why = 'midTrick';
    else if (gerollt) why = null;
    else if (wasVert || viaTransfer ? speed > T.F_BAIL_YAW_VERT_SPEED && offAxis > T.F_BAIL_YAW_VERT_DEG : speed > T.F_BAIL_YAW_SPEED && offAxis > T.F_BAIL_YAW_DEG) why = 'landing';
    // Von der Wand gerollt richtet er sich noch auf: Das ist kein Sturz.
    else if (!viaTransfer && !wasVert && !vonWand && (pitch > T.F_BAIL_PITCH_DEG || roll > T.F_BAIL_ROLL_DEG)) why = 'tilt';
    pos = plain(hit.point);
    if (why) {
      ground = g;
      lastGround = g;
      vel = v;
      up = n;
      fwd = t;
      nose = nt;
      bail(why);
      return;
    }
    settleAir();
    landStraight = offAxis < 15;
    const quick = { quality: landStraight ? 'clean' as const : 'ok' as const, tick, final: 0 };
    lastLand = quick;
    setMode('ground');
    ground = g;
    lastGround = g;
    fwd = t;
    vel = scale3(t, speed);
    rev = off > 90;
    up = n;
    nose = rev ? scale3(t, -1) : t;
    vert = null;
    flight = null;
    acidLand = false;
    landTick = tick;
    landVert = wasVert || (g.tag === 'transition' && slopeOf(n) >= 30);
    graceOpen = true;
    lockRail = null;
    emit({ type: 'land', tick, quality: quick.quality, offAxisDeg: offAxis, tiltDeg: Math.max(pitch, roll), vert: landVert, speed: len3(impact), pos: plain(pos), linker: tense !== null ? 'crouch' : 'none' });
    feed({ kind: 'land', pos: plain(pos), surfaceId: g.id, tag: g.tag });
    groundLinks(f);
  };

  // ------------------------------------------------------------------ Rails

  interface Snap {
    rail: BuiltRail;
    seg: RailSegment;
    s: number;
    point: Vec3;
    dist: number;
    score: number;
  }

  /** Prüft den ganzen Flugweg a -> b gegen alle Rails. Parallele Rails haben klaren Vorrang. */
  const searchRail = (a: Vec3, b: Vec3, reach: number, skip: string | null, minDot: number): Snap | null => {
    const mx = b.x - a.x, my = b.y - a.y, mz = b.z - a.z;
    const ml2 = mx * mx + my * my + mz * mz;
    const mh = Math.hypot(mx, mz);
    let best: Snap | null = null;
    for (const r of fahrRails()) {
      if (r.id === skip) continue;
      for (const seg of r.segments) {
        const A = seg.a, B = seg.b;
        if (Math.min(A.x, B.x) - reach > Math.max(a.x, b.x) || Math.max(A.x, B.x) + reach < Math.min(a.x, b.x)) continue;
        if (Math.min(A.z, B.z) - reach > Math.max(a.z, b.z) || Math.max(A.z, B.z) + reach < Math.min(a.z, b.z)) continue;
        if (Math.min(A.y, B.y) - reach > Math.max(a.y, b.y) || Math.max(A.y, B.y) + reach < Math.min(a.y, b.y)) continue;
        const u = seg.tangent;
        // Nächste Punkte zweier Strecken.
        const wx = a.x - A.x, wy = a.y - A.y, wz = a.z - A.z;
        const bb = mx * u.x + my * u.y + mz * u.z;
        const dd = mx * wx + my * wy + mz * wz;
        const ee = u.x * wx + u.y * wy + u.z * wz;
        const den = ml2 - bb * bb;
        let tm = den > 1e-9 ? Math.max(0, Math.min(1, (bb * ee - dd) / den)) : 1;
        let tr = Math.max(0, Math.min(seg.length, ee + bb * tm));
        tm = ml2 > 1e-12 ? Math.max(0, Math.min(1, (bb * tr - dd) / ml2)) : 0;
        tr = Math.max(0, Math.min(seg.length, ee + bb * tm));
        const px = A.x + u.x * tr, py = A.y + u.y * tr, pz = A.z + u.z * tr;
        const dist = Math.hypot(a.x + mx * tm - px, a.y + my * tm - py, a.z + mz * tm - pz);
        if (dist > reach) continue;
        const uh = Math.hypot(u.x, u.z);
        const dot = mh < 1e-6 || uh < 1e-6 ? 1 : Math.abs(mx * u.x + mz * u.z) / (mh * uh);
        if (dot < minDot || dist * (2 - dot) > reach) continue;
        const sc = dist * (T.F_RAIL_PARALLEL_W + 1 - dot);
        if (!best || sc < best.score) best = { rail: r, seg, s: seg.start + tr, point: { x: px, y: py, z: pz }, dist, score: sc };
      }
    }
    return best;
  };

  const catchRail = (f: InputFrame, a: Vec3, b: Vec3): boolean => {
    if (flight) return false;
    const locked = lockRail && tick < lockRail.until ? lockRail.id : null;
    const c = searchRail(a, b, T.F_RAIL_SNAP, locked, 0);
    if (!c) return false;
    if (since(plantTick) < ticks(300)) return false;
    // Nichts Festes zwischen Füßen und Rail.
    const eye = add3(a, { x: 0, y: 0.12, z: 0 });
    const aim = { x: c.point.x - eye.x, y: c.point.y + 0.06 - eye.y, z: c.point.z - eye.z };
    if (len3(aim) > 0.25 && col.raycast(eye, aim, len3(aim) - 0.18)) return false;
    if (unfinished()) {
      bailOnRail(c);
      return true;
    }
    const tan = c.seg.tangent;
    if (vert && c.rail.id === vert.railId) {
      const steep = angleDeg(vel, UP);
      if (vel.y > 0 && steep < T.F_LIP_TOL_DEG) {
        startLip(f, c.point, vert.h, c.rail);
        return true;
      }
      if (vel.y <= 0 && steep > 180 - T.F_LIP_TOL_DEG) return false;
    }
    // Das Tempo wird waagerecht, dann zählt der Anteil längs des Rails.
    // Aus dem Fall wird nur ein Teil der Energie zu Vorwärtstempo.
    const vh = Math.hypot(vel.x, vel.z);
    const got = Math.sqrt(vh * vh + T.F_RAIL_FALL * vel.y * vel.y);
    const v = scale3(normOr(vh > 0.25 ? { x: vel.x, y: 0, z: vel.z } : { x: nose.x, y: 0, z: nose.z }, fwd), got);
    let along = dot3(v, tan);
    const dir: 1 | -1 = along >= 0 ? 1 : -1;
    along = Math.abs(along);
    const ahead = c.rail.closed ? Infinity : dir === 1 ? c.rail.length - c.s : c.s;
    if (ahead < 0.15) return false;
    const travel = scale3(tan, dir);
    settleAir();
    const boost = T.F_RAIL_BOOST;
    vel = scale3(travel, Math.min(hardMax(), along + boost));
    const flat = normOr({ x: nose.x, y: 0, z: nose.z }, travel);
    const cross = Math.abs(dot3(flat, normOr({ x: travel.x, y: 0, z: travel.z }, flat)));
    rev = dot3(flat, travel) < 0;
    const right = norm3(cross3(travel, UP));
    const from = lastGround ? lastGround.point : a;
    const toe = railOnToeSide(c.point, from, right, rev ? 'switch' : 'regular', false);
    // Quer angesprungen rutscht man auf dem Brett, längs drückt links oder rechts Nose oder Tail auf die Schiene.
    const quer = cross < 0.5, seite = f.dir === 'L' || f.dir === 'R';
    let type: GrindTypeId = grindTypeFromDir(f.dir, toe);
    if (quer && (f.dir === 'N' || seite)) type = toe ? 'boardslide' : 'lipslide';
    else if (seite) type = noseOderTail(f.dir === 'L', dot3(sub3(c.point, from), right) < 0);
    type = doppelt(f) ?? type;
    const sp = specialInput(f, 'grind', 'Grind');
    if (sp && within(grindPress, 300)) type = sp as GrindTypeId;
    rail = { rail: c.rail, s: c.s, dir, type, travelled: 0, since: tick };
    fwd = travel;
    vert = null;
    ground = null;
    lockRail = null;
    railEl = addTrick(type, T.F_HOLD_GRIND, c.rail.id);
    if (sp && type === sp) emit({ type: 'specialUsed', tick, specialId: sp });
    bal.start('grind', 0, c.rail.id);
    grindPress = NEVER;
    setMode('rail');
    snapTo(plain(c.point));
    railPose();
    emit({ type: 'grindStart', tick, railId: c.rail.id, railKind: c.rail.kind, grindType: type, pos: plain(pos), speed: len3(vel) });
    feed({ kind: 'grindStart', railId: c.rail.id, pos: plain(pos) });
    return true;
  };

  /** Mitten im Trick aufs Rail: Sturz, wie auf dem Boden. */
  const bailOnRail = (c: Snap): void => {
    snapTo(plain(c.point));
    bail('midTrick');
  };

  const railPose = (): void => {
    if (!rail) return;
    const t = scale3(railPointAt(rail.rail, rail.s).tangent, rail.dir);
    fwd = t;
    const right = norm3(cross3(t, UP));
    up = norm3(cross3(right, t));
    nose = rev ? scale3(t, -1) : t;
  };

  /** Die gedrückte Seite legt an: liegt die Schiene dort, ist es die Nose, sonst das Tail. */
  const noseOderTail = (links: boolean, schieneLinks: boolean): GrindTypeId => (links === schieneLinks ? 'noseslide' : 'tailslide');

  /** Zweimal schnell dieselbe Richtung, dann Grind. */
  const doppelt = (f: InputFrame): GrindTypeId | null => {
    // Schräg gedrückt liegen oft einzelne Richtungen dazwischen (hoch, dann hoch rechts): nur die gemeinte zählt.
    const d = f.dir !== 'N' ? f.dir : f.dirHistory[f.dirHistory.length - 1]?.dir;
    const h = f.dirHistory.filter((e) => e.dir === d), b = h[h.length - 1], a = h[h.length - 2];
    if (!a || !b || b.id === doppeltUsed || tick - b.tEnter > ticks(T.F_DOPPELT_MS) || b.tEnter - a.tEnter > ticks(T.F_DOPPELT_MS)) return null;
    const t = GRIND_DOPPELT[b.dir] ?? null;
    if (t) doppeltUsed = b.id;
    return t;
  };

  const wechsle = (type: GrindTypeId, sp: SpecialId | null): void => {
    if (!rail || type === rail.type) return;
    emit({ type: 'grindSwitch', tick, railId: rail.rail.id, railKind: rail.rail.kind, from: rail.type, to: type, pos: plain(pos) });
    rail.type = type;
    folge = null;
    folgeTick = tick;
    railEl = addTrick(type, T.F_HOLD_GRIND, rail.rail.id);
    if (sp) emit({ type: 'specialUsed', tick, specialId: sp });
  };

  /** Mitten im Grind die Art wechseln: Richtung und Grind, oder zwei Tasten schnell nacheinander. */
  const grindTasten = (f: InputFrame): void => {
    if (!rail || since(rail.since) <= 6) return;
    for (const b of f.pressed) {
      if (b !== 'flip' && b !== 'grab' && b !== 'grind') continue;
      if (b === 'grind') {
        const sp = specialInput(f, 'grind', 'Grind');
        if (sp) { wechsle(sp as GrindTypeId, sp); continue; }
        if (f.dir !== 'N' && (folge === null || tick - folge.tick > ticks(T.F_FOLGE_MS))) {
          const seite = f.dir === 'L' || f.dir === 'R';
          // Die Taste ist zugleich die erste einer Folge.
          const t = doppelt(f) ?? (seite ? noseOderTail(f.dir === 'L', true) : grindTypeFromDir(f.dir, true));
          if (t !== rail.type && since(folgeTick) >= ticks(T.F_FOLGE_PAUSE_MS)) wechsle(t, null);
          folge = { taste: b, tick };
          continue;
        }
      }
      if (folge && tick - folge.tick <= ticks(T.F_FOLGE_MS) && since(folgeTick) >= ticks(T.F_FOLGE_PAUSE_MS)) wechsle(grindFolge(folge.taste, b, rail.type), null);
      else folge = { taste: b, tick };
    }
  };

  /** Bogen um die Ecke oder Rohr zur nächsten Schiene: Wo der Weg zwischen s0 und s1 abzweigt, geht er dort weiter. */
  const abzweig = (r: RailRun, s0: number, s1: number, ende: boolean): boolean => {
    const v = len3(vel);
    const auf = (ziel: BuiltRail, s: number, dir: 1 | -1, k: number): boolean => {
      feed({ kind: 'grindEnd', railId: r.rail.id, pos: plain(pos), travelledM: r.travelled - (r.davor ?? 0) });
      rail = { ...r, rail: ziel, s, dir, davor: r.travelled };
      const g = railPointAt(ziel, s);
      feed({ kind: 'grindStart', railId: ziel.id, pos: plain(g.point) });
      vel = scale3(g.tangent, dir * v * k);
      snapTo(plain(g.point));
      railPose();
      return true;
    };
    const br = brueckeVon.get(r.rail.id);
    if (br) {
      if (!ende) return false;
      const z = r.dir === 1 ? br.b : br.a, ziel = level.rails.find((e) => e.id === z.rail);
      return ziel ? auf(ziel, z.s, z.dir === 1 ? -1 : 1, br.art === 'ecke' ? T.F_ECKE_TEMPO : 1) : false;
    }
    for (const z of abzweige.get(r.rail.id) ?? []) {
      if (z.dir !== r.dir) continue;
      const durch = r.dir === 1 ? s0 < z.s && s1 >= z.s : s0 > z.s && s1 <= z.s;
      if (durch || (ende && Math.abs(z.s - s1) < 0.02)) return auf(z.br.rail, z.anfang ? 0 : z.br.rail.length, z.anfang ? 1 : -1, 1);
      if (ende) {
        // Hinter dem Bogenansatz aufgesprungen: scharf um die Ecke.
        const y = z.anfang ? z.br.b : z.br.a, ziel = level.rails.find((e) => e.id === y.rail);
        if (z.br.art === 'ecke' && ziel && ziel !== r.rail) return auf(ziel, y.dir === 1 ? ziel.length - 0.05 : 0.05, y.dir === 1 ? -1 : 1, T.F_ECKE_TEMPO);
      }
    }
    return false;
  };

  const railStep = (f: InputFrame): void => {
    if (!rail) return;
    const D = dt();
    const r = rail;
    grindTasten(f);
    const here = railPointAt(r.rail, r.s);
    const tan = scale3(here.tangent, r.dir);
    let v = dot3(vel, tan);
    if (v <= 0) v = len3(vel);
    // Unter Strom steht eine Schiene von sich aus oder im Großereignis „Alles unter Strom“, dann auch bergab.
    const zug = r.rail.zug, alles = platz.strom, strom = Math.max(r.rail.strom ?? 0, alles ?? 0);
    if (zug !== undefined && (alles === undefined || zug > alles)) {
      const rest = r.dir === 1 ? r.rail.length - r.s : r.s;
      const soll = rest < T.F_ZUG_END_M ? Math.min(zug, T.F_ZUG_END_V) : zug;
      v = v < soll ? Math.min(soll, v + T.F_ZUG_ACC * D) : Math.max(soll, v - T.F_ZUG_ACC * D);
    } else if (strom > 0 && (tan.y > -0.02 || (alles !== undefined && v < alles))) v = Math.max(v, Math.min(strom, v + (T.F_STROM_ACC + T.F_STROM_STEIG * Math.max(0, tan.y)) * D));
    else v -= T.F_GRAV_RAIL * tan.y * D;
    if (v < 0) {
      // Rückwärts den Hang hinunter.
      r.dir = r.dir === 1 ? -1 : 1;
      rev = !rev;
      v = -v;
    }
    v = Math.min(v, Math.max(zug ?? 0, strom, hardMax()));
    let left = v * D;
    let s = r.s;
    let seg = here.segment;
    const segs = r.rail.segments;
    let off: 'railEnd' | 'corner' | null = null;
    for (let i = 0; i < 8 && left > 0; i++) {
      const cur = segs[seg] as RailSegment;
      const end = r.dir === 1 ? cur.start + cur.length : cur.start;
      const room = Math.abs(end - s);
      if (left < room) {
        s += r.dir * left;
        left = 0;
        break;
      }
      left -= room;
      s = end;
      let next = seg + r.dir;
      if (next < 0 || next >= segs.length) {
        if (!r.rail.closed) {
          off = 'railEnd';
          break;
        }
        next = (next + segs.length) % segs.length;
        s = r.dir === 1 ? 0 : r.rail.length;
      }
      const nseg = segs[next] as RailSegment;
      if (angleDeg(cur.tangent, nseg.tangent) > T.F_RAIL_BEND) {
        off = 'corner';
        break;
      }
      seg = next;
    }
    r.travelled += v * D - left;
    const s0 = r.s;
    r.s = s;
    pos = plain(railPointAt(r.rail, s).point);
    const t2 = scale3((segs[seg] as RailSegment).tangent, r.dir);
    vel = scale3(t2, v);
    const ab = reiseAb.get(`${r.rail.id} ${r.dir === 1 ? 'ende' : 'anfang'}`);
    if (ab && 'rail' in ab.start && (r.dir === 1 ? r.rail.length - s : s) <= (ab.start.vor ?? 0) + 0.01 && reiseAn(ab)) return;
    if (off === 'railEnd' && randDurch(r)) return;
    if ((abzweige.has(r.rail.id) || off) && abzweig(r, s0, s, off !== null)) return;
    railPose();
    feed({ kind: 'grindSample', railId: r.rail.id, pos: plain(pos), travelledM: r.travelled - (r.davor ?? 0) });
    // Wand quer über dem Rail.
    const wallAhead = col.raycast(add3(pos, { x: 0, y: 0.5, z: 0 }), t2, v * D + 0.3);
    if (wallAhead && wallAhead.tag !== 'boundary' && isWall(wallAhead) && -dot3(wallAhead.normal, t2) > 0.5) off = 'corner';
    if (off) leaveRail(off);
  };

  const leaveRail = (why: 'railEnd' | 'corner'): void => {
    if (!rail) return;
    const r = rail;
    const v = len3(vel);
    const dir = normOr(vel, fwd);
    if (why === 'railEnd') {
      // Nahtloser Anschluss an das nächste Rail.
      const b = add3(pos, scale3(dir, 0.3));
      const c = searchRail(sub3(pos, scale3(dir, 0.1)), b, T.F_RAIL_JOIN, r.rail.id, Math.cos(T.F_RAIL_BEND * DEG));
      if (c) {
        const d: 1 | -1 = dot3(c.seg.tangent, dir) >= 0 ? 1 : -1;
        const ahead = c.rail.closed ? Infinity : d === 1 ? c.rail.length - c.s : c.s;
        if (ahead > 0.4) {
          feed({ kind: 'grindEnd', railId: r.rail.id, pos: plain(pos), travelledM: r.travelled - (r.davor ?? 0) });
          rail = { ...r, rail: c.rail, s: c.s, dir: d, davor: r.travelled };
          feed({ kind: 'grindStart', railId: c.rail.id, pos: plain(c.point) });
          vel = scale3(c.seg.tangent, d * v);
          snapTo(plain(c.point));
          railPose();
          return;
        }
      }
    }
    endHolds(why);
    const id = r.rail.id;
    rail = null;
    const edge = why === 'corner' && r.rail.kind === 'coping' ? lips.find((l) => l.rail.id === id && onLip(l, pos).dist < 0.3) : undefined;
    if (edge) {
      // Rampenkante läuft gegen eine Wand: zurück in die Rampe statt ins Mauerwerk.
      lockRail = { id, until: tick + ticks(T.F_RAIL_RELOCK_MS) };
      leaveInto(false);
      vert = { h: edge.n, railId: id, autoturn: true };
      up = edge.n;
      nose = { x: 0, y: rev ? 1 : -1, z: 0 };
      snapTo({ x: pos.x + edge.n.x * T.F_VERT_PUSH, y: pos.y - 0.05, z: pos.z + edge.n.z * T.F_VERT_PUSH });
      vel = { x: -dir.x * 1.5, y: -v * 0.5, z: -dir.z * 1.5 };
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: id, tag: 'transition' });
      return;
    }
    lockRail = { id, until: tick + ticks(T.F_RAIL_RELOCK_MS) };
    pos = add3(pos, { x: 0, y: 0.03, z: 0 });
    leaveInto(false);
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: id, tag: 'solid' });
  };

  // ------------------------------------------------------------------ Lippe

  /** Grind-Taste dicht über einem Hydranten oder Pfosten: stehen bleiben. Mit Ausrichten dazu dreht man sich darauf. */
  const catchPost = (f: InputFrame, a: Vec3, b: Vec3): boolean => {
    if (flight || vert || unfinished()) return false;
    for (const p of level.def.posts ?? []) {
      if (lockRail && tick < lockRail.until && lockRail.id === p.id) continue;
      const top = { x: p.pos.x, y: p.pos.y + p.h, z: p.pos.z };
      const d = sub3(b, a), l2 = Math.max(1e-9, dot3(d, d));
      const k = Math.max(0, Math.min(1, dot3(sub3(top, a), d) / l2));
      const q = add3(a, scale3(d, k));
      if (len3(sub3(top, q)) > T.F_POST_SNAP || q.y < top.y - 0.5) continue;
      const s = Math.hypot(vel.x, vel.z);
      const dir = normOr({ x: vel.x, y: 0, z: vel.z }, fwd);
      const spin = f.held.nollie || f.held.revert || f.held.spinL || f.held.spinR;
      settleAir();
      const el = addTrick(spin ? 'post_spin' : 'post_stall', spin ? T.F_HOLD_SPIN : T.F_HOLD_LIP);
      const side = has(f.dir, 'R') || (spinDeg < 0 && !has(f.dir, 'L')) ? -1 : 1;
      lip = { at: top, n: scale3(dir, -1), railId: p.id, id: spin ? 'post_spin' : 'post_stall', back: pos, el, post: { dir, speed: s, spin, side, w: 0 } };
      vel = { x: 0, y: 0, z: 0 };
      snapTo(top);
      up = UP;
      nose = normOr({ x: nose.x, y: 0, z: nose.z }, dir);
      fwd = dir;
      setMode('lip');
      // Wie im Original die ruhigere Balance des Grinds: Hier oben wechselt man mehrmals den Trick.
      bal.start('grind', 0, p.id);
      grindPress = NEVER;
      folge = null;
      triggerUsed = true;
      emit({ type: 'lipStart', tick, railId: p.id, lipId: lip.id, pos: plain(pos) });
      return true;
    }
    return false;
  };

  /** Nächster Trick auf dem Pfosten. Aus dem Stand kommt er damit auch in die Drehung. */
  const postTrick = (f: InputFrame, id: LipId): void => {
    const p = lip?.post;
    if (!lip || !p) return;
    if (!p.spin) p.side = has(f.dir, 'R') ? -1 : 1;
    p.spin = true;
    lip.el.open = false;
    lip.id = id;
    lip.el = addTrick(id, T.F_HOLD_SPIN);
  };

  /** Mitten im Liptrick wechseln: Richtung und Grind, oder zwei Tasten schnell nacheinander. */
  const lipTasten = (f: InputFrame): void => {
    if (!lip || since(modeTick) <= 6) return;
    const auf = (id: LipId): void => {
      if (!lip || id === lip.id) return;
      lip.el.open = false;
      lip.id = id;
      lip.el = addTrick(id, T.F_HOLD_LIP);
      folgeTick = tick;
      emit({ type: 'lipStart', tick, railId: lip.railId, lipId: id, pos: plain(pos) });
    };
    for (const b of f.pressed) {
      if (b !== 'flip' && b !== 'grab' && b !== 'grind') continue;
      const bereit = since(folgeTick) >= ticks(T.F_FOLGE_PAUSE_MS), zweite = folge !== null && tick - folge.tick <= ticks(T.F_FOLGE_MS);
      if (b === 'grind' && f.dir !== 'N' && !zweite) {
        if (bereit) auf(lipFromDir(f.dir));
        folge = { taste: b, tick };
      } else if (zweite && bereit) {
        auf(lipFolge(folge!.taste, b, lip.id));
        folge = null;
      } else folge = { taste: b, tick };
    }
  };

  const postStep = (f: InputFrame): void => {
    if (lip && !lip.post) lipTasten(f);
    const p = lip?.post;
    if (!lip || !p) return;
    if (!p.spin && f.pressed.some((b) => b === 'nollie' || b === 'revert' || b === 'spinL' || b === 'spinR')) {
      postTrick(f, 'post_spin');
      triggerUsed = true;
    }
    // Zweimal dieselbe Taste: Handstand, ein Fuß oder L-Sitz. Noch einmal dieselbe führt zurück auf die Füße.
    for (const b of f.pressed) {
      if (b !== 'flip' && b !== 'grab' && b !== 'grind') continue;
      if (folge?.taste === b && tick - folge.tick <= ticks(T.F_POST_DOPPELT_MS) && since(folgeTick) >= ticks(T.F_FOLGE_PAUSE_MS)) {
        postTrick(f, lip.id === POST_DOPPELT[b] ? 'post_spin' : POST_DOPPELT[b]);
        emit({ type: 'lipStart', tick, railId: lip.railId, lipId: lip.id, pos: plain(pos) });
        folge = null;
        folgeTick = tick;
      } else folge = { taste: b, tick };
    }
    if (!p.spin) return;
    p.w = Math.min(T.F_POST_SPIN, p.w + T.F_POST_SPIN_UP * dt());
    nose = rotateAbout(nose, UP, p.side * p.w * DEG * dt());
  };

  const startLip = (f: InputFrame, at: Vec3, n: Vec3, r: BuiltRail): void => {
    settleAir();
    const id = lipFromDir(f.dir);
    const el = addTrick(id, T.F_HOLD_LIP);
    lip = { at: plain(at), n, railId: r.id, id, back: pos, el };
    vert = null;
    vel = { x: 0, y: 0, z: 0 };
    snapTo(plain(at));
    // Aufrecht auf der Kante, die Zehenseite zur Rampe. So sind alle Liptricks gezeichnet.
    up = UP;
    nose = norm3(cross3(UP, n));
    folge = null;
    setMode('lip');
    bal.start('lip', 0, null);
    grindPress = NEVER;
    emit({ type: 'lipStart', tick, railId: r.id, lipId: id, pos: plain(pos) });
  };

  // ------------------------------------------------------------------ Wand

  const offWall = (): void => {
    endHolds('stop');
    wallTick = tick;
    wall = null;
    leaveInto(false);
  };

  /** Absprung von der Wand: Liegt ein Rail in Reichweite des Flugs, trifft der Sprung es. Grind drücken muss man selbst. */
  const wandZiel = (v0: Vec3): Vec3 | null => {
    const s = Math.hypot(v0.x, v0.z);
    if (s < 1 || !wall) return null;
    let best: { v: Vec3; kosten: number } | null = null;
    for (let t = 0.24; t <= 0.95; t += 0.06) {
      const q = { x: pos.x + v0.x * t, y: 0, z: pos.z + v0.z * t };
      for (const r of fahrRails()) for (const g of r.segments) {
        const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, l2 = ux * ux + uz * uz;
        if (l2 < 1e-6) continue;
        const k = Math.max(0, Math.min(1, ((q.x - g.a.x) * ux + (q.z - g.a.z) * uz) / l2));
        const p = { x: g.a.x + ux * k, y: g.a.y + (g.b.y - g.a.y) * k, z: g.a.z + uz * k };
        const dx = p.x - q.x, dz = p.z - q.z, weg = Math.hypot(dx, dz);
        if (weg > T.F_WR_ZIEL_M) continue;
        // Etwas über dem Rail ankommen, im Fallen.
        const vy = (p.y + 0.12 - pos.y) / t + (T.F_GRAV_AIR / 2) * t;
        if (vy > Math.max(v0.y, T.F_WR_ZIEL_UP) || vy < 1 || vy - T.F_GRAV_AIR * t > 0.5) continue;
        const v = { x: v0.x + dx / t, y: vy, z: v0.z + dz / t };
        const laengs = Math.abs(v.x * ux + v.z * uz) / (Math.hypot(v.x, v.z) * Math.sqrt(l2));
        const kosten = weg + Math.abs(vy - v0.y) * 0.35 + (1 - laengs) * 1.5 + t * 0.4;
        if (best && kosten >= best.kosten) continue;
        // Freie Bahn: die Flugkurve in drei Stücken abtasten.
        const n = wall.n, ab = add3(pos, scale3(n, 0.3));
        let vor = ab, zu = false;
        for (let i = 1; i <= 3 && !zu; i++) {
          const e = (t * i) / 3, nach = { x: ab.x + v.x * e, y: ab.y + v.y * e - (T.F_GRAV_AIR / 2) * e * e + 0.1, z: ab.z + v.z * e }, d = sub3(nach, vor);
          zu = col.raycast(vor, d, Math.max(0.05, len3(d) - (i === 3 ? 0.35 : 0))) !== null;
          vor = nach;
        }
        if (!zu) best = { v, kosten };
      }
    }
    return best ? best.v : null;
  };

  const wallStep = (f: InputFrame): void => {
    if (!wall) return;
    const D = dt();
    const n = wall.n;
    vel = add3(vel, scale3(projectOnPlane({ x: 0, y: -T.F_GRAV_WALL, z: 0 }, n), D));
    // Der ganze Weg dieses Schritts, mit Körperradius voraus: Boden und Querwände nie durchfahren.
    const sp = len3(vel);
    const ahead = sp > 1e-3 ? col.raycast(add3(pos, scale3(n, 0.15)), vel, sp * D + T.F_BODY_R) : null;
    if (ahead && ahead.front && skatable(ahead) && vel.y < 0 && ahead.distance <= sp * D + 0.1) {
      offWall();
      vel = turnInto(vel, ahead.normal);
      nose = normOr(projectOnPlane(scale3(vel, rev ? -1 : 1), ahead.normal), nose);
      up = ahead.normal;
      land(ahead, f);
      return;
    }
    if (ahead && isWall(ahead) && angleDeg(ahead.normal, n) >= 35) {
      const m = normOr({ x: ahead.normal.x, y: 0, z: ahead.normal.z }, n);
      pos = add3(add3(pos, scale3(norm3(vel), Math.max(0, ahead.distance - T.F_BODY_R))), scale3(n, 0.25));
      const s = projectOnPlane(vel, m);
      const keep = nose;
      offWall();
      vonWand = true;
      vel = { x: s.x + n.x + m.x, y: s.y, z: s.z + n.z + m.z };
      nose = normOr({ x: vel.x * (rev ? -1 : 1), y: 0, z: vel.z * (rev ? -1 : 1) }, keep);
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: '', tag: 'solid' });
      return;
    }
    pos = add3(pos, scale3(vel, D));
    const h = col.raycast(add3(pos, scale3(n, 0.4)), scale3(n, -1), 0.8);
    const low = col.raycast(add3(pos, scale3(n, 0.15)), { x: 0, y: -1, z: 0 }, Math.max(0.12, -vel.y * D + 0.08));
    if (low && skatable(low) && vel.y < 0) {
      offWall();
      vel = turnInto(vel, low.normal);
      nose = normOr(projectOnPlane(scale3(vel, rev ? -1 : 1), low.normal), nose);
      up = low.normal;
      land(low, f);
      return;
    }
    if (h && wandartig(h) && angleDeg(h.normal, n) < 35) {
      const m = normOr({ x: h.normal.x, y: 0, z: h.normal.z }, n);
      wall.n = m;
      vel = turnInto(vel, m);
      pos = { x: h.point.x + m.x * 0.03, y: pos.y, z: h.point.z + m.z * 0.03 };
      up = m;
      nose = normOr(projectOnPlane(scale3(vel, rev ? -1 : 1), m), nose);
      return;
    }
    endHolds('stop');
    wallTick = tick;
    wall = null;
    vel = add3(vel, scale3(n, 1));
    snapTo(add3(pos, scale3(n, 0.25)));
    const keep = nose;
    leaveInto(false);
    vonWand = true;
    nose = normOr({ x: keep.x, y: 0, z: keep.z }, fwd);
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: '', tag: 'solid' });
  };

  const plantStep = (): void => {
    if (since(modeTick) < ticks(T.F_WP_HOLD_MS)) return;
    if (gongReise) {
      up = UP;
      fwd = nose = normOr({ x: -fwd.x, y: 0, z: -fwd.z }, fwd);
      if (reiseAn(gongReise)) return;
    }
    vel = plantOut;
    leaveInto(true);
    popTick = tick;
    up = UP;
    nose = normOr({ x: vel.x, y: 0, z: vel.z }, fwd);
    fwd = nose;
    emit({ type: 'pop', tick, heightM: (T.F_WP_UP * T.F_WP_UP) / (2 * T.F_GRAV_AIR), charge: 1, from: 'Wallplant', pos: plain(pos) });
    feed({ kind: 'airStart', pos: plain(pos), surfaceId: '', tag: 'solid' });
  };

  // ------------------------------------------------------------------ Zu Fuß

  const onFoot = (): boolean => mode === 'walk' || mode === 'walkAir' || mode === 'climb' || mode === 'hang' || mode === 'wand';

  /** Übernimmt den Stand des Läufers. */
  const syncWalker = (): void => {
    if (mode !== walker.mode) setMode(walker.mode);
    pos = walker.pos;
    vel = walker.vel;
    fwd = walker.fwd;
    nose = fwd;
    up = walker.up;
    ground = mode === 'walk' && walker.ground ? groundOf(walker.ground) : null;
    if (ground) lastGround = ground;
    if (walker.hop !== 0) {
      const y = Math.max(-0.6, Math.min(0.6, vis.y - walker.hop));
      vis = { x: vis.x, y, z: vis.z };
    }
  };

  /** Absteigen: das Brett kommt in die Hand, der Schwung und die Kombo laufen weiter. */
  const dismount = (): void => {
    if (unfinished()) return;
    let v = vel;
    let at = pos;
    if (mode === 'air') settleAir();
    endHolds('exit');
    if (mode === 'lip' && lip) {
      // Von der Kante mit einem Schritt aufs Deck.
      v = { x: -lip.n.x * 3, y: 4.5, z: -lip.n.z * 3 };
    } else if (mode === 'wallride' && wall) {
      v = add3(vel, scale3(wall.n, 1.5));
      at = add3(pos, scale3(wall.n, T.F_BODY_R));
    } else if (mode === 'rail') {
      at = add3(pos, { x: 0, y: 0.03, z: 0 });
      v = { x: vel.x, y: Math.max(vel.y, 0) + 2.5, z: vel.z };
    }
    const floor = mode === 'ground' ? col.raycast(add3(pos, { x: 0, y: 0.4, z: 0 }), { x: 0, y: -1, z: 0 }, 0.9) : null;
    const facing = rev ? scale3(nose, -1) : nose;
    manual = null;
    rail = null;
    railEl = null;
    lip = null;
    wall = null;
    vert = null;
    flight = null;
    acidLand = false;
    righting = false;
    rev = false;
    graceOpen = false;
    pushTick = null;
    braking = false;
    overspeed = 1;
    imSchub = false;
    schubTick = NEVER;
    tense = null;
    ollieReq = null;
    spinDeg = 0;
    walkTick = tick;
    schlag = null;
    schlagPress = wurfDruck = NEVER;
    walker.start(at, v, facing, floor && skatable(floor) && floor.normal.y > 0.4 ? floor : null);
    setMode(walker.mode);
    syncWalker();
    feed({ kind: 'groundContact', surfaceId: '' });
    emit({ type: 'walk', tick, on: 'foot', pos: plain(pos) });
  };

  /** Das Brett kommt aus der Hand unter die Füße. */
  const aufsBrett = (): void => {
    rev = false;
    walkTick = mountTick = tick;
    lockRail = null;
    landStraight = true;
    // Mitten im Wurf aufgestiegen: Das neue Brett ist sofort da.
    brettDa();
    neuesBrett = null;
  };

  /** Aufsteigen. Am Boden rollt man los, im Sprung landet das Brett unter den Füßen und zählt als Trick. */
  const mount = (f: InputFrame): boolean => {
    if (mode === 'climb' || since(walkTick) < ticks(T.F_WALK_REMOUNT_MS)) return false;
    const g = mode === 'walk' ? ground : null;
    const h = Math.hypot(vel.x, vel.z);
    aufsBrett();
    if (f.held.ollie) tense = tick;
    if (g) {
      setMode('ground');
      vel = scale3(h > 1 ? scale3(flatOf(vel), 1 / h) : fwd, Math.max(3, h));
      fwd = normOr(vel, fwd);
      stickTo(g);
      landTick = tick;
      landVert = false;
      graceOpen = score.alive;
    } else {
      const k = h > 0.5 ? Math.max(1, Math.min(T.F_WALK_MOUNT_BOOST, 14 / h)) : 1;
      vel = { x: vel.x * k, y: vel.y, z: vel.z * k };
      leaveInto(true);
      if (h > 0.5) fwd = normOr(flatOf(vel), fwd);
      nose = fwd;
      feed({ kind: 'airStart', pos: plain(pos), surfaceId: '', tag: 'solid' });
      // Nur wer zwischendurch gelaufen ist, bekommt den Trick; Ab- und Aufsteigen im selben Sprung zählt nicht.
      if (walker.touched) spinEl = addTrick('caveman');
    }
    emit({ type: 'walk', tick, on: 'board', pos: plain(pos) });
    return true;
  };
  const flatOf = (v: Vec3): Vec3 => ({ x: v.x, y: 0, z: v.z });

  /** Im Sprung zu Fuß, die Transfer-Taste ist gedrückt: Liegt eine Rampe in Reichweite, über deren Kante oder in die er ohnehin fällt? */
  const rampeZuFuss = (): boolean => {
    const h = Math.hypot(vel.x, vel.z), k = h > 0.5 ? Math.max(1, Math.min(T.F_WALK_MOUNT_BOOST, 14 / h)) : 1;
    const v = { x: vel.x * k, y: vel.y, z: vel.z * k };
    if (findAcidDrop(lips, col, pos, v, h > 0.5 ? norm3(flatOf(vel)) : fwd)) return true;
    let a = pos;
    for (let t = 0.07; t <= T.F_ALIGN_LOOK_S; t += 0.07) {
      const b = { x: pos.x + v.x * t, y: pos.y + v.y * t - (T.F_GRAV_AIR / 2) * t * t, z: pos.z + v.z * t }, d = sub3(b, a), hit = col.raycast(a, d, len3(d));
      if (hit) return hit.front === true && skatable(hit) && hit.tag === 'transition' && slopeOf(hit.normal) > 15;
      a = b;
    }
    return false;
  };

  /** Schlag mit dem Brett: ab = Beginn, saust = ausgeholt, traf = der Moment des Treffers ist vorbei. */
  let schlag: { ab: number; saust: boolean; traf: boolean } | null = null;
  let schlagPress = NEVER;

  /** Brettwurf: ab = Beginn, los = das alte ist aus der Hand, gefangen = das neue Brett ist in der Hand. brettNr zählt die neuen Bretter dieses Laufs. */
  let neuesBrett: { ab: number; los: boolean; gefangen: boolean } | null = null;
  let wurfDruck = NEVER, brettNr = 0;
  const brettLos = (): void => {
    if (!neuesBrett || neuesBrett.los) return;
    neuesBrett.los = true;
    emit({ type: 'wurf', tick, teil: 'weg', nr: brettNr, pos: plain(pos) });
  };
  const brettDa = (): void => {
    if (!neuesBrett || neuesBrett.gefangen) return;
    brettLos();
    neuesBrett.gefangen = true;
    emit({ type: 'wurf', tick, teil: 'fang', nr: brettNr, pos: plain(pos) });
  };

  /** Flip zu Fuß: Er wirft das Brett weg und fängt ein neues. Er läuft dabei weiter, mit Trickrichtung im Sprung führt Flip wie immer aufs Brett. */
  const brettStep = (f: InputFrame): void => {
    if (f.pressed.includes('flip')) wurfDruck = tick;
    if (neuesBrett && since(neuesBrett.ab) >= ticks(T.F_WURF_LOS_MS)) brettLos();
    if (neuesBrett && since(neuesBrett.ab) >= ticks(T.F_WURF_FANG_MS)) brettDa();
    if (neuesBrett && since(neuesBrett.ab) >= ticks(T.F_WURF_MS)) neuesBrett = null;
    if (mode !== 'walk' && mode !== 'walkAir') { brettDa(); neuesBrett = null; return; }
    if (neuesBrett || schlag || !within(wurfDruck, T.F_SCHLAG_PUFFER_MS)) return;
    neuesBrett = { ab: tick, los: false, gefangen: false };
    wurfDruck = NEVER;
    brettNr += 1;
  };

  /** Grab zu Fuß: Er schlägt mit dem Brett zu und läuft dabei weiter. Krempel fliegt davon, an Wänden klackt es, Leute trifft das Bild (mengeSchubs.ts). */
  const schlagStep = (f: InputFrame): void => {
    if (f.pressed.includes('grab')) schlagPress = tick;
    if (schlag && since(schlag.ab) >= ticks(T.F_SCHLAG_MS)) schlag = null;
    if (mode !== 'walk' && mode !== 'walkAir') { schlag = null; return; }
    if (!schlag && !neuesBrett && mode === 'walk' && within(schlagPress, T.F_SCHLAG_PUFFER_MS)) {
      schlag = { ab: tick, saust: false, traf: false };
      schlagPress = NEVER;
    }
    if (schlag && !schlag.saust && since(schlag.ab) >= ticks(T.F_SCHLAG_SCHWUNG_MS)) {
      schlag.saust = true;
      emit({ type: 'schlag', tick, teil: 'schwung', was: 'luft', dir: plain(fwd), pos: plain(pos) });
    }
    if (!schlag || schlag.traf || since(schlag.ab) < ticks(T.F_SCHLAG_TREFFER_MS)) return;
    schlag.traf = true;
    const flog = platz.schlage(tick, T.SIM_HZ, pos, fwd), wand = flog ? null : col.raycast(add3(pos, { x: 0, y: 1, z: 0 }), fwd, T.F_SCHLAG_M * 0.7);
    emit({ type: 'schlag', tick, teil: 'treffer', was: flog ? 'krempel' : wand && wand.tag !== 'boundary' ? 'wand' : 'luft', dir: plain(fwd), pos: plain(wand ? wand.point : pos) });
  };

  const footStep = (f: InputFrame): void => {
    tense = null;
    ollieReq = null;
    olliePress = NEVER;
    walker.step(f, dt());
    syncWalker();
    if (tore.length > 0) torDurch();
    brettStep(f);
    schlagStep(f);
    for (const e of walker.events) {
      emit({ type: 'foot', tick, kind: e.kind, strength: e.strength, pos: plain(pos) });
      if (e.kind === 'doppel') addTrick(walker.saltoArt);
    }
    // Hochgezogen: Brett drunter und los, als wäre er aufgesprungen.
    if (walker.aufRail && walker.climb >= 1) {
      const { rail: r, s, dir } = walker.aufRail, p = punktAn(r, s), t = scale3(railPointAt(r, s).tangent, dir);
      walker.aufRail = walker.griff = null;
      walkTick = NEVER;
      mode = 'walkAir';
      vel = scale3(t, Math.max(T.F_HANG_GRIND, r.zug ?? 0));
      pos = { x: p.x, y: p.y + 0.04, z: p.z };
      mount(f);
      nose = fwd = normOr(flatOf(t), fwd);
      catchRail(f, pos, { x: pos.x + vel.x * dt(), y: pos.y - 0.04, z: pos.z + vel.z * dt() });
      return;
    }
    if (mode === 'walkAir' && (f.held.nollie || f.held.revert) && since(walkTick) >= ticks(T.F_WALK_REMOUNT_MS) && (f.held.revert || !walker.railUeberIhm()) && rampeZuFuss()) {
      mount(f);
      triggerUsed = false;
      triggerPress = tick;
      tryTransfer(f);
      return;
    }
    // Zu Fuß bleibt der Kombo nur eine begrenzte Zeit, über alle Fußwege der Kombo zusammen.
    if (score.alive) {
      footUsed += 1;
      if (footUsed >= ticks(T.F_WALK_COMBO_S * 1000)) {
        landStraight = true;
        landTick = tick;
        bank();
      }
    }
    if (mode === 'walkAir' && since(modeTick) > ticks(6000)) {
      toSafe();
      walker.start(pos, { x: 0, y: 0, z: 0 }, fwd, null);
    }
  };

  // ------------------------------------------------------------------ Sturz

  /** Auf der Straße rollt der Verkehr: Wer dort aufkommt, stürzt. */
  const strassen = new Set(level.def.strassen ?? []);

  const bailStep = (): void => {
    const D = dt();
    if (mode === 'getup') {
      if (since(modeTick) >= ticks(T.F_GETUP_S * 1000)) {
        setMode('ground');
        rev = false;
        nose = fwd;
        landTick = NEVER;
      }
      return;
    }
    if (ground) {
      const s = Math.max(0, len3(vel) - T.F_BAIL_FRICTION * D);
      vel = scale3(normOr(vel, fwd), s);
      const to = add3(pos, scale3(vel, D));
      const ahead = s > 0.1 ? col.raycast(add3(pos, scale3(up, 0.3)), vel, s * D + 0.35) : null;
      if (ahead && isWall(ahead)) vel = scale3(vel, 0.2);
      else {
        fwd = normOr(vel, fwd);
        if (!snapGround(to, s * D)) {
          ground = null;
          pos = to;
        }
      }
    } else {
      const from = pos;
      vel = { x: vel.x, y: vel.y - T.F_GRAV_AIR * D, z: vel.z };
      const d = scale3(vel, D);
      const h = col.raycast(add3(from, { x: 0, y: 0.05, z: 0 }), d, len3(d) + 0.06);
      if (h && skatable(h)) {
        pos = plain(h.point);
        vel = scale3(projectOnPlane(vel, h.normal), 0.7);
        ground = groundOf(h);
        lastGround = ground;
        up = h.normal;
        fwd = normOr(projectOnPlane(vel, h.normal), normOr(projectOnPlane(fwd, h.normal), { x: 1, y: 0, z: 0 }));
      } else if (h && h.front) {
        const n = normOr({ x: h.normal.x, y: 0, z: h.normal.z }, UP);
        vel = { ...scale3(projectOnPlane(vel, n), 0.4), y: vel.y };
        pos = add3(from, { x: n.x * 0.1, y: vel.y * D, z: n.z * 0.1 });
      } else pos = add3(from, d);
    }
    if (since(modeTick) >= ticks(T.F_BAIL_S * 1000) && ground && (len3(vel) < 5 || since(modeTick) > ticks(1600))) {
      vel = { x: 0, y: 0, z: 0 };
      if (strassen.has(ground.id)) vonDerStrasse(); else if (slopeOf(ground.n) > 35) vonDerSchraege();
      nose = fwd;
      setMode('getup');
    } else if (since(modeTick) > ticks(3000)) {
      toSafe();
      setMode('getup');
    }
  };

  /** Genug Boden in Fahrtrichtung, um nach dem Zurücksetzen nicht gleich wieder hinunterzurollen? */
  const vorneBoden = (): boolean => {
    for (let m = T.F_SICHER_M; m > 0; m -= 2.5) { const h = col.raycast(add3(pos, { x: fwd.x * m, y: 1.2, z: fwd.z * m }), { x: 0, y: -1, z: 0 }, 3); if (!h || strassen.has(h.surfaceId)) return false; }
    return true;
  };

  /** Nach einem Sturz ins Leere: Blick dorthin, wo es weit genug weitergeht, möglichst nah an der alten Richtung. Sonst rollt man gleich wieder hinein. */
  const wegVomAbgrund = (): void => {
    const boden = level.def.welt?.boden ?? -Infinity, a0 = Math.atan2(fwd.z, fwd.x), weite = (x: number, z: number): number => {
      const wand = col.raycast(add3(pos, { x: 0, y: 1, z: 0 }), { x, y: 0, z }, T.F_WEG_M), bis = wand ? Math.hypot(wand.point.x - pos.x, wand.point.z - pos.z) : T.F_WEG_M;
      // Dem Gelände nach: ein Hang ist kein Abgrund.
      let y = pos.y;
      for (let m = 1.5; m < bis; m += 1.5) {
        const h = col.raycast({ x: pos.x + x * m, y: y + 1.2, z: pos.z + z * m }, { x: 0, y: -1, z: 0 }, 4);
        if (!h || h.point.y < boden || strassen.has(h.surfaceId)) return m;
        y = h.point.y;
      }
      return bis;
    };
    let best = -1;
    for (const w of [0, 45, -45, 90, -90, 135, -135, 180]) {
      const x = Math.cos(a0 + w * DEG), z = Math.sin(a0 + w * DEG), m = weite(x, z);
      if (m > best + 1) { best = m; fwd = { x, y: 0, z }; }
      if (best >= T.F_WEG_M) break;
    }
    nose = fwd;
  };

  /** Aus dem Verkehr zurück in den Park: auf die nächste ebene Stelle hinter der Kante, Blick hinein. Der letzte sichere Ort kann nach einer langen Schiene weit weg sein. */
  const vonDerStrasse = (): void => {
    const { x: gx, z: gz } = level.def.size, von = pos;
    for (let m = 6; m <= 22; m += 2) {
      const x = Math.max(m, Math.min(gx - m, von.x)), z = Math.max(m, Math.min(gz - m, von.z)), h = col.raycast({ x, y: von.y + 4, z }, { x: 0, y: -1, z: 0 }, 6);
      if (!h || !skatable(h) || slopeOf(h.normal) > 5 || strassen.has(h.surfaceId) || col.raycast(add3(h.point, { x: 0, y: 0.1, z: 0 }), UP, 2.2)) continue;
      safe = { pos: plain(h.point), fwd: normOr({ x: x - von.x, y: 0, z: z - von.z }, fwd) };
      break;
    }
    toSafe();
    wegVomAbgrund();
  };

  /** Auf einer steilen Rampe liegen geblieben: auf die nächste ebene Stelle. Nach langen Schienen, Portalen und Flügen läge der letzte sichere Ort am anderen Ende der Karte. */
  const vonDerSchraege = (): void => {
    const von = pos, a0 = Math.atan2(fwd.z, fwd.x);
    if (len3(sub3(safe.pos, von)) > T.F_SICHER_NAH_M) for (let m = 1.5; m <= 12; m += 1.5) for (const w of [0, 45, -45, 90, -90, 135, -135, 180]) {
      const c = Math.cos(a0 + w * DEG), q = Math.sin(a0 + w * DEG), h = col.raycast({ x: von.x + c * m, y: von.y + 3, z: von.z + q * m }, { x: 0, y: -1, z: 0 }, 9);
      if (!h || !skatable(h) || slopeOf(h.normal) > 5 || h.tag !== 'solid' || strassen.has(h.surfaceId) || col.raycast(add3(h.point, { x: 0, y: 0.1, z: 0 }), UP, 2.2)) continue;
      safe = { pos: plain(h.point), fwd };
      toSafe();
      return wegVomAbgrund();
    }
    toSafe();
  };

  const toSafe = (): void => {
    pos = safe.pos;
    fwd = safe.fwd;
    vel = { x: 0, y: 0, z: 0 };
    vis = { x: 0, y: 0, z: 0 };
    const h = col.raycast(add3(pos, { x: 0, y: 0.5, z: 0 }), { x: 0, y: -1, z: 0 }, 2);
    ground = h ? groundOf(h) : { n: UP, point: pos, tag: 'solid', id: '' };
    lastGround = ground;
    up = ground.n;
    nose = fwd;
    rev = false;
  };

  // ------------------------------------------------------------------ Eingaben

  const readInput = (f: InputFrame): void => {
    if (f.pressed.includes('ollie')) {
      olliePress = tick;
      if (tense === null) tense = tick;
    }
    if (f.pressed.includes('ollie') && (mode === 'wallride' || (mode === 'air' && vonWand && !jumped && !flight && since(wallTick) < ticks(T.F_LATE_OLLIE_MS)))) {
      // An der Wand bleibt keine Zeit zum Laden: Schon der Druck springt, sofort und mit voller Kraft, damit danach noch ein Grind passt.
      ollieReq = 1;
      tense = null;
    } else if (f.released.includes('ollie') && tense !== null) {
      ollieReq = chargeOf();
      tense = null;
    } else if (tense !== null && !f.held.ollie) tense = null;
    if (tense === null) {
      if (ollieReq === null) boneArmed = false;
    } else if (mode === 'ground' && isBoneless(f)) boneArmed = true;
    if (f.pressed.includes('revert') || f.pressed.includes('nollie')) {
      triggerPress = tick;
      triggerUsed = false;
    }
    if (f.pressed.includes('grind')) grindPress = tick;
    if (f.dir !== 'U') upBalance = false;
    else if (upHeld === 0 && manual) upBalance = true;
    upHeld = f.dir === 'U' && !upBalance ? upHeld + 1 : 0;
  };

  const tryJump = (f: InputFrame): void => {
    if (ollieReq === null) return;
    const c = ollieReq;
    ollieReq = null;
    // Ein Sprung aus dem Rollen beendet die Kombo. Nur Manual, Rail, Lippe und Wand tragen sie weiter.
    if (mode === 'ground' && !manual && score.alive) {
      graceOpen = false;
      bank();
    }
    if (mode === 'ground' || mode === 'rail' || mode === 'wallride' || mode === 'lip') jump(f, c);
    else if (mode === 'air' && !jumped && !flight && since(airTick) < ticks(T.F_LATE_OLLIE_MS)) jump(f, c);
  };

  const balanceStep = (f: InputFrame): void => {
    if (!bal.active) return;
    const lr = has(f.dir, 'L') ? 1 : has(f.dir, 'R') ? -1 : 0;
    if (lr !== pressSide) {
      pressSide = lr;
      pressNeedle = bal.needle;
    }
    if (tick % 2 !== 0) return;
    let p: -1 | 0 | 1;
    if (bal.active === 'manual') p = has(f.dir, 'U') ? -1 : has(f.dir, 'D') ? 1 : 0;
    else p = has(f.dir, 'L') ? -1 : has(f.dir, 'R') ? 1 : 0;
    if (regel?.sicher) return;
    if (kino().blick > 0.3 || since(nachReise) < ticks(T.F_REISE_RUHE_MS)) return bal.beruhige();
    if (bal.frame(p, rail && (rail.rail.zug ?? rail.rail.strom ?? platz.strom) !== undefined ? T.F_ZUG_BAL : 1)) bail('balance');
  };

  // ------------------------------------------------------------------ Schritt

  const statics = (f: InputFrame): void => {
    // Special-Leiste: füllt sich mit dem Zuwachs der Kombo.
    const D = dt();
    if (mode !== 'bail' && mode !== 'getup') meter = Math.min(T.F_METER_FULL, meter + score.takeGrowth());
    if (rushUntil > NEVER) {
      if (tick < rushUntil) meter = T.F_METER_FULL;
      else {
        rushUntil = NEVER;
        // In der freien Fahrt kommen die Buchstaben wieder.
        if (run.mode !== 'career') run = { ...run, letters: Object.fromEntries((Object.keys(run.letters) as LetterId[]).map((l) => [l, false])) as typeof run.letters };
        emit({ type: 'rushEnd', tick });
      }
    }
    meter = Math.max(0, meter - (glowing ? T.F_METER_DRAIN_ON : T.F_METER_DRAIN) * D);
    if (!glowing && meter >= T.F_METER_FULL - 1) {
      glowing = true;
      emit({ type: 'specialReady', tick });
    } else if (glowing && meter <= 0) {
      glowing = false;
      emit({ type: 'specialEmptied', tick, reason: 'drain' });
    }
    score.accrue(D);
    if (manual) {
      feed({ kind: 'manualSample', pos: plain(pos) });
      const id = manual.special ?? manual.flat?.id, takt = ticks(T.F_FLAT_TAKT_MS);
      if (id && HUEPFT.has(id) && !manual.dreh && tick > manual.ab && (tick - manual.ab) % takt === 0) emit({ type: 'flatHop', tick, clown: id === 'clown_pogo', pos: plain(pos) });
    }
    // Einsammeln.
    for (const t of triggersHit(level.triggers, pos)) {
      if (t.kind !== 'letter') continue;
      const id = t.ref as LetterId;
      if (run.letters[id]) continue;
      run = { ...run, letters: { ...run.letters, [id]: true } };
      emit({ type: 'letter', tick, letter: id, collected: (Object.keys(run.letters) as LetterId[]).filter((l) => run.letters[l]), pos: plain(t.center) });
      emit({ type: 'pickup', tick, kind: 'letter', id, pos: plain(t.center) });
      if (Object.values(run.letters).every(Boolean)) {
        rushUntil = tick + ticks(T.F_RUSH_S * 1000);
        slowUntil = tick + ticks(T.F_RUSH_SLOWMO_MS);
        score.bonus(T.F_RUSH_BONUS);
        run = { ...run, score: score.total };
        emit({ type: 'skateComplete', tick, bonus: T.F_RUSH_BONUS, durationS: T.F_RUSH_S, pos: plain(t.center) });
      } else slowUntil = tick + ticks(T.F_LETTER_SLOWMO_MS);
      checkGoals({});
    }
    platz.step(tick, T.SIM_HZ, pos, len3(vel), mode !== 'bail' && mode !== 'getup', mode === 'air' ? 'luft' : mode === 'rail' ? 'schiene' : null);
    if (run.score !== score.total) run = { ...run, score: score.total };
    // Uhr. Eine laufende Kombo darf zu Ende gefahren werden.
    const c = stepClock(run, D, false, score.alive);
    run = c.run;
    if (c.secondTick !== null) emit({ type: 'runTick', tick, secondsLeft: c.secondTick });
    if (run.clockS <= 0 && !score.alive && (mode === 'ground' || mode === 'walk') && !run.ended) {
      run = { ...run, ended: true };
      setMode('end');
      vel = { x: 0, y: 0, z: 0 };
      checkGoals({ runEnded: true });
      emit({
        type: 'runEnd', tick, levelId: level.def.id, mode: run.mode, score: run.score, bestCombo: run.bestCombo, goalsCompleted: [...run.goalsCompleted],
        letters: (Object.keys(run.letters) as LetterId[]).filter((l) => run.letters[l]), macguffin: false,
      });
    }
    const welt = level.def.welt;
    if (ground && strassen.has(ground.id) && (mode === 'ground' || mode === 'walk')) bail('landing');
    const draussen = welt !== undefined && mode !== 'rail' && !reise && pos.y < welt.boden && (pos.x < -0.5 || pos.z < -0.5 || pos.x > level.def.size.x + 0.5 || pos.z > level.def.size.z + 0.5);
    if (draussen) emit({ type: 'draussen', tick, pos: plain(pos) });
    if (draussen || pos.y < level.bounds.min.y - 4 || !Number.isFinite(pos.x + pos.y + pos.z)) {
      toSafe();
      wegVomAbgrund();
      bail('landing');
      setMode('getup');
    }
    const wasser = regel?.wasser(tick) ?? null;
    if (regel && wasser !== null && pos.y < wasser - regel.watenM && mode !== 'end') {
      emit({ type: 'platsch', tick, pos: { x: pos.x, y: wasser, z: pos.z } });
      const platzDa = regel.trocken(tick, pos);
      safe = { pos: platzDa.pos, fwd: platzDa.dir };
      if (mode === 'getup') setMode('ground');
      bail('landing');
      toSafe();
      setMode('getup');
    }
    if ((mode === 'ground' || mode === 'walk') && ground && ground.tag === 'solid' && slopeOf(ground.n) < 5 && tick % 30 === 0 && (wasser === null || pos.y > wasser + 0.3) && vorneBoden()) safe = { pos, fwd };
  };

  const step = (f: InputFrame): WorldStepResult => {
    events = [];
    I = f;
    if(werk)col=werk.schritt(tick,pos,regel?.werk);
    score.zaehlt = regel?.zaehlt(tick, pos) ?? true;
    if (!started) {
      started = true;
      emit({ type: 'runStart', tick, levelId: level.def.id, mode: run.mode, lengthS: run.clockS });
    }
    if (stoss) {
      stoss = false;
      if (!reise) bail('balance');
    }
    if (mode !== 'end') {
      regel?.fahrt?.eingabe?.(f);
      if (mode === 'ground') {
        for (const button of ['flip', 'grab'] as const) if (f.pressed.includes(button)) vorgemerkt = { button, dir: f.dir, tick };
        if (vorgemerkt && vorgemerkt.dir === 'N') vorgemerkt.dir = f.dir;
        if (vorgemerkt && !regel?.fahrt?.vormerken && tick - vorgemerkt.tick >= ticks(T.F_TRICK_BUFFER_MS)) vorgemerkt = null;
      }
      const traeger = mode === 'ground' ? regel?.fahrt?.tragen?.(f) : null;
      if (traeger) {
        pos = plain(traeger.pos);
        fwd = nose = traeger.dir;
        vel = scale3(fwd, traeger.tempo);
        up = UP;
        rev = false;
        tense = f.held.ollie ? tense ?? tick : null;
        if (ground) ground = { ...ground, point: pos };
        if (traeger.sprung) {
          leaveGround(true, T.F_OLLIE_MAX, T.F_OLLIE_MAX);
          emit({ type: 'pop', tick, pos: plain(pos), charge: 1, from: 'Grounded', heightM: T.F_OLLIE_MAX ** 2 / (2 * T.F_GRAV_AIR) });
        }
      } else if (mode === 'bail' || mode === 'getup') bailStep();
      else {
        readInput(f);
        if (f.pressed.includes('walk')) {
          if (onFoot()) mount(f);
          // Wer beim Wurf aus Gewohnheit noch aufsteigen will, verliert das Brett nicht gleich wieder.
          else if (mode !== 'wallplant' && !flight && !reise && !(wurf && since(mountTick) < ticks(T.F_MOUNT_ANIM_MS))) dismount();
        } else if (mode === 'walkAir' && (f.pressed.includes('grind') || (f.dir !== 'N' && f.pressed.includes('flip')) || f.pressed.includes('grab'))) {
          // Im Sprung führt jede Tricktaste direkt aufs Brett und in den Trick.
          mount(f);
        }
        if (!score.alive) footUsed = 0;
        if (!onFoot()) tryJump(f);
        balanceStep(f);
        switch (mode as Mode) {
          case 'ground':
            if (reiseTor()) {
              reiseStep(f);
              break;
            }
            if (schleudern() || (ringe.length > 0 && torDurch())) {
              airStep(f);
              break;
            }
            if (inseln.length) inselBoden();
            groundLinks(f);
            if (platz.hat('turbo') && ground && !braking && !manual && len3(vel) > 1 && len3(vel) < softMax()) vel = add3(vel, scale3(vel, (T.F_TURBO_ACC * dt()) / len3(vel)));
            groundStep(f);
            break;
          case 'air':
            if (reise || reiseTor()) {
              reiseStep(f);
              break;
            }
            if (!ringe.length || !torDurch()) schleudern();
            airStep(f);
            break;
          case 'rail':
            railStep(f);
            break;
          case 'lip':
            postStep(f);
            break;
          case 'wallride':
            if (reiseTor()) {
              reiseStep(f);
              break;
            }
            wallStep(f);
            break;
          case 'wallplant':
            plantStep();
            break;
          case 'walk':
          case 'walkAir':
            if (schleudern()) {
              airStep(f);
              break;
            }
            footStep(f);
            break;
          case 'climb':
          case 'hang':
          case 'wand':
            footStep(f);
            break;
          default:
            break;
        }
      }
      statics(f);
    }
    ease();
    snapshot = build();
    if (snapshot.skater.state !== stateShown) {
      emit({ type: 'stateChanged', tick, from: stateShown, to: snapshot.skater.state, row: 'flow' });
      stateShown = snapshot.skater.state;
      stateTick = tick;
    }
    if (snapshot.skater.speedTier !== tier) {
      emit({ type: 'speedTier', tick, tier: snapshot.skater.speedTier, prev: tier });
      tier = snapshot.skater.speedTier;
    }
    tick += 1;
    return { snapshot, events };
  };

  /** Das Bild zieht Einrasten und Kanten weich nach, die Physik nicht. */
  const ease = (): void => {
    const D = dt();
    vis = scale3(vis, Math.exp(-D / T.F_VIS_TAU));
    slideAmt = Math.max(0, Math.min(1, slideAmt + (slide ? 1 : -1) * (D * 1000) / T.F_SLIDE_EASE_MS));
    const want = basisQuat(slideAmt > 0 && mode === 'ground' ? rotateAbout(nose, up, slideSide * slideAmt * T.F_SLIDE_YAW * DEG) : nose, up);
    const tau = (lip && !lip.post) || (mode === 'air' && since(lipAb) < ticks(T.F_LIP_AB_MS)) ? T.F_LIP_AB_TAU : (mode === 'air' && (!flight || flight.seit)) || lip?.post ? 0.012 : T.F_VIS_ROT_TAU;
    shown = slerpQuat(shown, want, 1 - Math.exp(-D / tau));
  };

  // ------------------------------------------------------------------ Bild

  const stateName = (): SkaterStateName => {
    if (mode !== 'ground') return NAME[mode];
    if (manual) return 'Manual';
    if (since(revertTick) < ticks(T.F_REVERT_LEN_MS)) return 'RevertWindow';
    if (graceOpen && score.alive) return 'LandWindow';
    return tense !== null ? 'Crouch' : 'Grounded';
  };

  const tierOf = (r: number): SpeedTier => {
    const h = T.SIM_SPEED_TIER_HYST;
    if (r >= T.CAM_FOV_KICK_SPEED + (tier === 'fast' ? 0 : h)) return 'fast';
    if (r >= T.SPEED_TIER_CRUISE_RATIO + (tier === 'slow' ? h : 0)) return 'cruise';
    return 'slow';
  };

  const buildSkater = (): SkaterSnapshot => {
    const st = stateName();
    const speed = len3(vel);
    const ratio = Math.min(1.3, speed / T.F_VMAX_SOFT);
    const n = tick - (st === stateShown ? stateTick : tick);
    let pose: PoseId = 'roll';
    let variant: BaseTrickId | null = null;
    let phase = 0;
    let griffPhase: number | null = null;
    const needle = (bal.needle + 1) / 2;
    let flipId: FlipId | EnhancedFlipId | null = null;
    let flipPhase = 0;
    let grabId: GrabId | TweakedGrabId | null = null;
    let trickId: BaseTrickId | null = null;
    let salto: SkaterSnapshot['salto'] = null;
    let boardRel: Quat = { x: 0, y: 0, z: 0, w: 1 };
    const cyc = Math.max(1, ticks(T.PUSH_CYCLE_S * 1000));
    switch (st) {
      case 'Bail': pose = 'bail'; phase = Math.min(1, since(modeTick) / ticks(T.F_BAIL_S * 1000)); break;
      case 'GetUp': pose = 'getup'; phase = Math.min(1, since(modeTick) / ticks(T.F_GETUP_S * 1000)); break;
      case 'Grind': pose = 'grind'; variant = rail?.type ?? 'fifty_fifty'; phase = needle; trickId = variant; break;
      case 'Lip': pose = 'lip'; variant = lip?.id ?? 'axle_stall'; phase = needle; trickId = variant; break;
      case 'Manual': pose = manual?.id === 'nose_manual' ? 'noseManual' : 'manual'; variant = manual?.special ?? manual?.flat?.id ?? manual?.id ?? 'manual'; phase = needle; trickId = variant;
        // Das Brett dreht sich dabei wie im Fliptrick.
        if (manual?.flat && manual.flat.bis !== null && (manual.flat.id === 'flat_fingerflip' || manual.flat.id === 'flat_halfcab')) {
          flipId = manual.flat.id === 'flat_halfcab' ? 'impossible' : 'fingerflip';
          flipPhase = Math.min(1, since(manual.ab) / (manual.flat.bis - manual.ab));
        } else if (manual?.dreh) {
          flipId = manual.dreh.brett;
          flipPhase = Math.min(1, since(manual.dreh.ab) / (manual.dreh.bis - manual.dreh.ab));
        }
        break;
      case 'Wallride': pose = 'wallride'; variant = 'wallride'; trickId = variant; break;
      case 'Wallplant': pose = 'wallplant'; variant = 'wallplant'; trickId = variant; phase = Math.min(1, since(modeTick) / ticks(T.F_WP_HOLD_MS)); break;
      case 'RevertWindow': {
        pose = 'revert';
        phase = Math.min(1, since(revertTick) / ticks(T.F_REVERT_LEN_MS * 0.6));
        const a = Math.PI * (1 - phase * phase * (3 - 2 * phase));
        boardRel = { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) };
        break;
      }
      case 'Crouch': pose = 'crouch'; phase = chargeOf(); if (boneArmed) variant = 'boneless'; break;
      case 'Walk': pose = 'walk'; phase = walker.stride; break;
      case 'WalkAir':
        pose = 'walkJump';
        if (walker.salto !== null) {
          variant = walker.saltoArt;
          phase = walker.salto;
        }
        break;
      case 'Climb':
        // Wandlauf: dieselben Schritte wie am Boden, nur gekippt. An der Kante hängt er wie zu Beginn des Kletterns.
        if (mode === 'wand') { pose = 'walk'; phase = walker.stride; } else if (walker.kante) { pose = 'kante'; phase = speed > 0.2 ? walker.stride : 0; } else if (mode === 'hang') { pose = 'hang'; phase = walker.stride; } else { pose = 'climb'; phase = walker.climb; }
        break;
      case 'Air': {
        const cur = [...tricks].reverse().find((t) => t.kind !== 'salto' && (t.end === null || tick < t.end));
        const dreh = tricks.find((t) => t.kind === 'salto' && t.end !== null && tick < t.end);
        const steigtAuf = since(mountTick) < ticks(T.F_MOUNT_ANIM_MS * 0.75);
        if (dreh) {
          const p = Math.min(1, (tick - dreh.start) / Math.max(1, dreh.len)), z = dreh.sinn ?? 1;
          const id = dreh.id as SaltoId;
          salto = { id, phase: p, ueber: id === 'body_backflip' ? z : id === 'body_frontflip' ? -z : 0, rolle: id === 'body_roll_l' ? z : id === 'body_roll_r' ? -z : 0 };
        }
        if (flight && !flight.seit && !cur && !steigtAuf) {
          pose = 'transfer';
          phase = Math.min(1, (tick - flight.start) / Math.max(1, flight.end - flight.start));
        } else if (cur) {
          trickId = cur.id;
          if (cur.kind === 'flip') {
            pose = 'flip';
            variant = cur.id;
            phase = Math.min(1, (tick - cur.start) / Math.max(1, cur.len));
          } else if (cur.kind === 'grab') {
            pose = 'grab';
            variant = cur.id;
            phase = cur.released === null ? 0.5 * Math.min(1, (tick - cur.start) / Math.max(1, ticks(120)))
              : 0.5 + 0.5 * Math.min(1, (tick - cur.released) / Math.max(1, ticks(T.GRAB_RELEASE_BEFORE_LAND_MS)));
            grabId = cur.id as GrabId;
          } else {
            pose = 'special';
            variant = cur.id;
            phase = Math.min(1, (tick - cur.start) / Math.max(1, cur.len));
            if (getTrick(cur.id).holdable) griffPhase = specialGriff(tick - cur.start, cur.released === null ? null : cur.released - cur.start, cur.len);
          }
        } else if (bonePop && since(popTick) < ticks(T.F_BONELESS_ANIM_MS)) {
          pose = 'pop';
          variant = 'boneless';
          phase = since(popTick) / ticks(T.F_BONELESS_ANIM_MS);
        } else if (since(popTick) < ticks(T.POP_POSE_MS)) {
          pose = 'pop';
          phase = since(popTick) / ticks(T.POP_POSE_MS);
        } else {
          pose = 'air';
          if (dreh) {
            variant = dreh.id;
            phase = salto?.phase ?? 0;
          } else if (boned && boned.amt > 0) {
            variant = 'boned_ollie';
            phase = boned.amt;
          } else if (steigtAuf) {
            variant = 'caveman';
            phase = since(mountTick) / ticks(T.F_MOUNT_ANIM_MS * 0.75);
          }
        }
        const fl = tricks.find((t) => (t.kind === 'flip' || t.id === 'token_overflow' || t.id === 'backflip') && t.end !== null && tick < t.end);
        if (fl) {
          flipId = fl.id === 'token_overflow' ? 'double_kickflip' : fl.id === 'backflip' ? 'kickflip' : (fl.id as FlipId);
          flipPhase = Math.min(1, (tick - fl.start) / Math.max(1, fl.len));
        }
        break;
      }
      default:
        if (slideAmt > 0 && mode === 'ground') {
          // 0 = Hand auf der Fersenseite, 1 = auf der Zehenseite, 0,5 = steht.
          variant = 'layback_slide';
          phase = 0.5 + 0.5 * slideAmt * slideSide * (rev ? 1 : -1);
        } else if (since(mountTick) < ticks(T.F_MOUNT_ANIM_MS) && mode === 'ground') {
          variant = 'caveman';
          phase = since(mountTick) / ticks(T.F_MOUNT_ANIM_MS);
        } else if (braking && speed > 0.5) pose = 'brake';
        else if (pushTick !== null && mode === 'ground') {
          pose = 'push';
          phase = Math.min(1, (tick - pushTick) / cyc);
        } else phase = (n % cyc) / cyc;
    }
    // Über flache Rohre hebt es ihn weich hinweg.
    const buckel = mode === 'ground' ? railBuckel(stangen, pos, T.F_RAIL_BUCKEL_M, T.F_RAIL_WAND_TIEF) : 0;
    const at = add3(pos, { x: vis.x, y: vis.y + buckel, z: vis.z });
    return {
      pos: plain(at), rot: { ...shown }, vel: plain(vel), speed, speedRatio: ratio, speedTier: tierOf(ratio),
      forward: plain(normOr({ x: fwd.x, y: 0, z: fwd.z }, normOr({ x: nose.x, y: 0, z: nose.z }, { x: 0, y: 0, z: -1 }))),
      up: plain(rotate3(shown, UP)), state: st, stateTicks: n, stance: 'regular', fakie: rev, pumping: false, crouchCharge: chargeOf(), boardRel,
      trickId: trickId as SkaterSnapshot['trickId'], flipId, flipPhase, grabId, pose, poseVariant: variant, posePhase: Math.max(0, Math.min(1, phase)), ...(griffPhase === null ? {} : { griffPhase }), ...(schlag && onFoot() ? { schlag: Math.min(1, since(schlag.ab) / ticks(T.F_SCHLAG_MS)) } : {}),
      ...(neuesBrett && onFoot() ? { wurf: Math.min(1, since(neuesBrett.ab) / ticks(T.F_WURF_MS)) } : {}), ...(brettNr > 0 ? { brettNr } : {}),
      ...(salto ? { salto } : {}), airYawDeg: mode === 'air' ? spinDeg : 0,
      grind: rail && mode === 'rail' ? { type: rail.type, railId: rail.rail.id, railKind: rail.rail.kind, contact: plain(at), tangent: plain(fwd), distanceM: rail.travelled, ...((rail.rail.strom ?? platz.strom) !== undefined ? { strom: true as const } : {}) } : null,
      contactPoint: mode === 'air' || mode === 'walkAir' ? null : plain(at),
      surface: ground && mode !== 'air' ? { surfaceId: ground.id, normal: plain(ground.n), flags: flagsOf(ground) } : null,
      bail: mode === 'bail' ? { phase: 'tumble', t: phase } : mode === 'getup' ? { phase: 'getup', t: phase } : null,
    };
  };

  /** Zeitlupe des Raums, in dem der Fahrer gerade ist: Lauf der Zeit und wie weit der Kinoblick schon da ist. */
  const kino = (): { zeit: number; blick: number } => {
    for (const r of level.def.zeitlupen ?? []) {
      if (pos.y < r.y[0] || pos.y > r.y[1] || pos.z < r.z[0] || pos.z > r.z[1]) continue;
      const rand = Math.min(pos.x - r.x[0], r.x[1] - pos.x), speed = len3(vel);
      if (rand <= 0 || speed <= r.tempo) continue;
      const u = Math.min(1, rand / T.F_KINO_RAND_M), a = u * u * (3 - 2 * u), ziel = Math.max(T.F_KINO_MIN, r.tempo / speed);
      return { zeit: 1 + (ziel - 1) * a, blick: a * Math.min(1, (1 - ziel) / 0.4) };
    }
    return { zeit: 1, blick: 0 };
  };

  /** Kamera in der Rutsche: auf derselben Bahn ein Stück hinter ihm, damit die Rinne ihn nie verdeckt. */
  const rinnenBlick = (t: number): Pick<NonNullable<SimSnapshot['camera']['reise']>, 'rinne'> => {
    const r = reise, fenster = r?.def.rutsche;
    if (!r || !fenster || t < fenster[0]) return {};
    // Hinten herausgeschossen richtet sich der Blick auf, sonst käme die Landung schräg.
    const auf = Math.max(0, Math.min(1, (t - fenster[1] + 0.25) / 0.4)), gerade = (v: Vec3): Vec3 => norm3(add3(scale3(v, 1 - auf), scale3(UP, auf)));
    const q = t - T.F_RUTSCHE_CAM_S * (1 + auf), o = r.bahn.ort(q), u = gerade(rutschLage(r.bahn, Math.max(0, q)).up), vorn = rutschLage(r.bahn, t);
    return { rinne: { ab: sub3(add3(o, scale3(u, T.F_RUTSCHE_CAM_M)), r.bahn.ort(t)), up: gerade(vorn.up), vor: vorn.vor } };
  };

  const build = (): SimSnapshot => {
    const lupe = kino();
    const sk = buildSkater();
    const h = Math.hypot(vel.x, vel.z);
    const rs = reise ? (tick - reise.seit) * dt() : 0, reiseBlick = reise ? sub3(reise.bahn.ort(rs + T.F_REISE_VOR_S), reise.bahn.ort(rs - 0.25)) : null, zuschauer = reise?.def.kamera?.find((e) => rs >= e.von && rs < e.bis);
    const heading = reiseBlick ? normOr({ x: reiseBlick.x, y: 0, z: reiseBlick.z }, fwd) : onFoot() ? walker.cam : lip?.post ? lip.post.dir : h > 0.3 ? { x: vel.x / h, y: 0, z: vel.z / h } : sk.forward;
    const inVert = (mode === 'lip' && !lip?.post) || (mode === 'air' && vert !== null && since(airTick) >= ticks(T.F_BREAK_WINDOW_MS) * 0.5);
    const crossing = mode === 'air' && !seitFlug && (flight !== null || (vert !== null && transferTick >= airTick));
    const active = tricks.find((t) => t.kind === 'special' && (t.end === null || tick < t.end));
    return {
      tick, simTime: tick / T.SIM_HZ, timeScale: tick < slowUntil ? Math.min(T.F_SLOWMO, lupe.zeit) : lupe.zeit, ...(lupe.blick > 0 ? { kino: lupe.blick } : {}), levelId: level.def.id, skater: sk, combo: score.view(),
      special: { meter: meter / T.F_METER_FULL, glowing, activeId: active ? (active.id as SpecialId) : manual?.special ? manual.special : rail && getTrick(rail.type).category === 'special' ? (rail.type as SpecialId) : null, heldS: specialHeld },
      balance: bal.active ? { needle: bal.needle, axis: bal.active === 'manual' ? 'v' : 'h' } : null,
      onFoot: onFoot() ? { combo: score.alive ? Math.max(0, 1 - footUsed / ticks(T.F_WALK_COMBO_S * 1000)) : null } : null,
      run: runView(run),
      camera: { ...(mode === 'ground' && ground && baender.has(ground.id) ? { bahn: true } : {}), vertAir: inVert && !crossing, transfer: crossing ? { phase: flight ? Math.min(1, (tick - flight.start) / Math.max(1, flight.end - flight.start)) : 1, dir: plain(crossDir) } : null, rampNormal: vert ? plain(vert.h) : lip && !lip.post ? plain(lip.n) : null, lookAhead: plain(add3(pos, scale3(heading, 6))), heading: plain(heading), ...(reise ? { reise: { ort: zuschauer ? { x: zuschauer.ort[0], y: zuschauer.ort[2], z: zuschauer.ort[1] } : null, ...(zuschauer?.mitte ? { mitte: { x: zuschauer.mitte[0], y: zuschauer.mitte[2], z: zuschauer.mitte[1] } } : {}), ...(zuschauer?.fest ? { fest: true as const } : {}), ...(zuschauer ? {} : rinnenBlick(rs)) } } : {}) },
      ...(reise ? { reise: { id: reise.def.id, art: reise.def.art, t: rs, dauer: reise.bahn.dauer, verdeckt: reise.def.verdeckt !== undefined && rs >= reise.def.verdeckt[0] && rs < reise.def.verdeckt[1] } } : {}),
      lastLand, npc: null, ...(wurf || reise || (mode === 'rail' && rail?.rail.zug !== undefined) ? { weit: true } : {}), ...(tick < rushUntil ? { rush: (rushUntil - tick) / ticks(T.F_RUSH_S * 1000) } : {}),
      ...platz.view(tick, T.SIM_HZ),
    };
  };

  // Aufstellen.
  toSafe();
  ground = lastGround;
  pos = plain((lastGround as Ground | null)?.point ?? pos);
  shown = basisQuat(nose, up);
  let snapshot: SimSnapshot = build();

  const world: SkaterWorld = {
    get werk(){return werk?.stand;},
    get levelId() {
      return level.def.id;
    },
    get tick() {
      return tick;
    },
    get snapshot() {
      return snapshot;
    },
    step,
    teleport(p, dir, speed) {
      if(werk){werk.reset(tick,regel?.werk);col=werk.schritt(tick,p);}
      if (score.alive) score.lose();
      if (regel?.fahrt?.eigeneWertung) {
        score.neueRunde();
        run = { ...run, score: 0, bestCombo: 0 };
        meter = 0;
        glowing = false;
      }
      bal.reset();
      manual = null;
      rail = null;
      lip = null;
      wall = null;
      lockRail = null;
      tense = null;
      ollieReq = null;
      slide = null;
      ringZu = null;
      zwickel = null;
      wurf = null;
      reise = gongReise = null;
      mountTick = NEVER;
      triggerUsed = true;
      graceOpen = false;
      landTick = NEVER;
      revertTick = NEVER;
      vis = { x: 0, y: 0, z: 0 };
      rev = false;
      pos = plain(p);
      fwd = normOr({ x: dir.x, y: 0, z: dir.z }, fwd);
      nose = fwd;
      const deck=dach(p);
      const h = deck && Math.abs(deck.point.y-p.y)<.25?deck:col.raycast(add3(p, { x: 0, y: 0.5, z: 0 }), { x: 0, y: -1, z: 0 }, 1.0);
      if (h && skatable(h)) {
        pos = plain(h.point);
        ground = groundOf(h);
        lastGround = ground;
        setMode('ground');
        fwd = normOr(projectOnPlane(fwd, h.normal), fwd);
        up = h.normal;
        nose = fwd;
        vel = scale3(fwd, speed);
      } else {
        ground = null;
        lastGround = { n: UP, point: plain(p), tag: 'solid', id: '' };
        up = UP;
        vel = scale3(fwd, speed);
        leaveInto(true);
      }
      feed({ kind: 'comboEnd' });
      shown = basisQuat(nose, up);
      snapshot = build();
    },
    get lastBanked() {
      return score.last;
    },
  };
  DEBUG.set(world, () => ({ mode, vert: vert !== null, transfer: flight !== null, surfaceId: ground?.id ?? null, manual: manual?.id ?? null, charge: chargeOf(), meter, railId: rail?.rail.id ?? null, zielId, sperreId }));
  WAHN.set(world, (koenig) => platz.voll(koenig));
  PUNKTE.set(world, (n) => { score.total += n; });
  EINGRIFF.set(world, { umwerfen: () => { stoss = true; }, neueRunde: () => { score.neueRunde(); run = { ...run, score: 0, bestCombo: 0 }; }, tempo: (f) => { last = f; } });
  METER.set(world, (v) => {
    meter = v;
    if (v >= T.F_METER_FULL) glowing = true;
    else if (v <= 0) glowing = false;
  });
  void bailReason;
  return world;
}

export type { Lip };
