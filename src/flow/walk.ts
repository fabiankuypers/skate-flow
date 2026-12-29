/**
 * src/flow/walk.ts: zu Fuß, mit dem Brett in der Hand. Laufen, springen, an Kanten hochklettern.
 *
 * Anders als auf dem Brett zählt hier nicht der Schwung, sondern sofortige Kontrolle: Man läuft in die Richtung, in die
 * man drückt, gesehen von der Kamera. Die Blickrichtung der Kamera (`cam`) führt deshalb dieser Kern und nicht die
 * Anzeige; sonst hinge die Steuerung an der Bildrate. Stufen bis Kniehöhe nimmt man im Lauf, höhere Kanten im Sprung.
 * An Rails hält er sich mit Strg fest (hang): hangeln, loslassen oder hochziehen und oben gleich grinden.
 * An Wänden läuft er mit Strg hinauf (wand), greift oben die Kante und hängt daran; Springen an der Wand ist der Wallflip.
 */
import { DEG, add3, len3, scale3 } from '../core/math';
import { TUNING as T, ticks } from '../core/tuning';
import type { InputFrame, Vec3 } from '../core/types';
import type { CollisionWorld, SurfaceHit } from '../sim/collision';
import type { BuiltRail } from '../levels/types';
import { punktAn } from '../levels/lib/bruecken';
import { railImWeg } from './railWand';
import { normOr, plain, projectOnPlane, rotateAbout, signedAngleAbout, UP } from '../sim/physics/vec';

export type WalkMode = 'walk' | 'walkAir' | 'climb' | 'hang' | 'wand';
/** Salto zu Fuß, zugleich der Trick, der dafür zählt. */
export type FussSalto = 'double_jump' | 'back_tuck' | 'wallflip';
export type FootKind = 'schritt' | 'sprung' | 'doppel' | 'landung' | 'griff';

export interface FootEvent {
  readonly kind: FootKind;
  readonly strength: number;
}

const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
/** Steiler als das trägt keinen Fuß. */
const STAND_NY = 0.36;
/** Ab hier zieht der Hang nach unten, hinauf kommt man nur noch mit Schwung. */
const STEEP_NY = 0.68;
const NEVER = -1_000_000;
/** Körper im Wandlauf: so weit lehnt er sich von der Wand weg. */
const WAND_LEHNE = 0.62;
/** Bis zu diesem Anteil des Wallflips fliegt er frei: Die noch gehaltene Taste zieht ihn nicht zurück an die Wand. */
const FLIP_FREI = 0.6;

const flat = (v: Vec3): Vec3 => ({ x: v.x, y: 0, z: v.z });

/** Schiebt a auf b zu, höchstens um step. */
function toward(a: Vec3, b: Vec3, step: number): Vec3 {
  const d = { x: b.x - a.x, y: 0, z: b.z - a.z };
  const l = Math.hypot(d.x, d.z);
  if (l <= step || l < 1e-9) return { x: b.x, y: 0, z: b.z };
  return { x: a.x + (d.x / l) * step, y: 0, z: a.z + (d.z / l) * step };
}

/** Eine Kante zum Hochklettern: Standpunkt oben, Punkt auf der Kante, Richtung hinein, Höhe über den Füßen, Platz davor. */
interface Ledge {
  readonly top: Vec3;
  readonly edge: Vec3;
  readonly dir: Vec3;
  readonly h: number;
  readonly hang: Vec3;
}

/** Länge eines Doppelschritts bei diesem Tempo. */
export const strideLength = (speed: number): number => 0.7 + 0.53 * speed;

export class Walker {
  mode: WalkMode = 'walk';
  pos: Vec3 = { x: 0, y: 0, z: 0 };
  vel: Vec3 = { x: 0, y: 0, z: 0 };
  /** Blickrichtung der Figur, waagerecht. */
  fwd: Vec3 = { x: 0, y: 0, z: -1 };
  /** Blickrichtung der Kamera, waagerecht. */
  cam: Vec3 = { x: 0, y: 0, z: -1 };
  ground: SurfaceHit | null = null;
  /** Schrittphase 0..1 über zwei Schritte: 0 = linker Fuß setzt auf, 0,5 = rechter. */
  stride = 0;
  /** Fortschritt beim Klettern 0..1. */
  climb = 0;
  /** Seit dem Absteigen schon einmal mit den Füßen aufgekommen. */
  touched = false;
  /** Höhensprung dieses Schritts durch eine Stufe; das Bild zieht ihn weich nach. */
  hop = 0;
  events: FootEvent[] = [];
  /** Kamera schwenkt auf Tastendruck in diese Richtung, sonst null. */
  private center: Vec3 | null = null;
  /** Solange die Richtungstaste seit dem Schwenk unverändert gehalten wird, gilt sie noch aus der alten Sicht. */
  private oldView: { cam: Vec3; dir: InputFrame['dir'] } | null = null;
  /** Fortschritt des Saltos beim zweiten Sprung 0..1, sonst null. */
  salto: number | null = null;
  saltoArt: FussSalto = 'double_jump';
  /** Hängt mit den Händen an dieser Mauerkante: Punkt auf der Kante und Richtung in die Wand. */
  kante: { top: Vec3; dir: Vec3; seit: number; frei: boolean } | null = null;
  /** Körperachse: aufrecht, nur im Wandlauf zurückgelehnt. */
  up: Vec3 = UP;

  /** Hängt mit einer Hand an dieser Rail, an Bogenlänge s, mit Tempo v längs. */
  griff: { readonly rail: BuiltRail; s: number; v: number } | null = null;
  /** Hochgezogen und bereit zum Grinden: world.ts steigt hier auf und räumt es ab. */
  aufRail: { readonly rail: BuiltRail; readonly s: number; readonly dir: 1 | -1 } | null = null;

  private tick = 0;
  private losTick = NEVER;
  private schwung = 0;
  private airSince = 0;
  private jumped = false;
  /** Aus eigenem Sprung: früh loslassen kürzt ihn. Nach dem Absteigen im Flug nicht. */
  private own = false;
  private doubled = false;
  private jumpPress = NEVER;
  /** Wandläufe, die ohne Boden dazwischen noch gehen. */
  private waende: number = T.F_WAND_MAL;
  private dirAlt: InputFrame['dir'] = 'N';
  private dirNeu = false;
  private from: Vec3 = this.pos;
  /** Vor der Wand hängen, mit Abstand: Fels und Putz stehen vor der gerechneten Fläche. */
  private hang: Vec3 = this.pos;
  private to: Vec3 = this.pos;
  private climbDir: Vec3 = this.fwd;
  private climbLen = 1;
  private readonly col: CollisionWorld;
  private readonly rails: readonly BuiltRail[];

  constructor(col: CollisionWorld, rails: readonly BuiltRail[] = []) {
    this.col = col;
    this.rails = rails;
  }

  start(pos: Vec3, vel: Vec3, facing: Vec3, ground: SurfaceHit | null): void {
    this.pos = plain(pos);
    this.fwd = normOr(flat(vel), normOr(flat(facing), { x: 0, y: 0, z: -1 }));
    this.cam = this.fwd;
    this.center = null;
    this.oldView = null;
    this.ground = ground;
    this.vel = ground ? flat(vel) : plain(vel);
    this.mode = ground ? 'walk' : 'walkAir';
    this.touched = ground !== null;
    this.stride = 0;
    this.climb = 0;
    this.hop = 0;
    this.airSince = this.tick;
    this.jumped = true;
    this.own = false;
    this.doubled = false;
    this.salto = null;
    this.jumpPress = NEVER;
    this.griff = null;
    this.aufRail = null;
    this.kante = null;
    this.up = UP;
    this.waende = T.F_WAND_MAL;
    this.losTick = NEVER;
  }

  /** Durch ein Himmelstor: am anderen Ende weiter, Blick und Kamera nach vorn. */
  versetze(pos: Vec3, vel: Vec3): void {
    this.start(pos, vel, vel, null);
    this.touched = true;
  }

  step(f: InputFrame, D: number): void {
    this.tick += 1;
    this.hop = 0;
    this.events = [];
    if (f.pressed.includes('ollie')) this.jumpPress = this.tick;
    this.dirNeu = f.dir !== this.dirAlt;
    this.dirAlt = f.dir;
    if (this.oldView && f.dir !== this.oldView.dir) this.oldView = null;
    if (f.pressed.includes('nollie') || f.pressed.includes('revert')) {
      this.center = this.fwd;
      if (f.dir !== 'N') this.oldView = { cam: this.oldView?.cam ?? this.cam, dir: f.dir };
    }
    this.turnCamera(f, D);
    const wish = this.wish(f);
    if (this.mode !== 'climb' && this.mode !== 'hang' && f.held.nollie && !this.imFlip() && !this.anDieWand(f, wish) && this.mode !== 'wand') this.greife(f);
    this.up = UP;
    if (this.mode === 'climb') this.climbStep(wish);
    else if (this.mode === 'wand') this.wandStep(f, D);
    else if (this.mode === 'hang' && this.kante) this.kanteStep(f, wish, D);
    else if (this.mode === 'hang') this.hangStep(f, wish, D);
    else if (this.mode === 'walk') this.walkStep(wish, D);
    else this.airStep(f, wish, D);
    if (this.mode === 'walk' || this.mode === 'hang') this.waende = T.F_WAND_MAL;
    if (this.mode !== 'walkAir') {
      this.doubled = false;
      this.salto = null;
    }
  }

  /** Zweiter Sprung in der Luft, einmal je Flug. Dicht über dem Boden gilt der Druck dem nächsten Absprung. */
  private doubleJump(wish: Vec3): boolean {
    if (this.doubled || !this.jumped || this.jumpPress !== this.tick) return false;
    if (this.vel.y < 0) {
      const soon = 0.1 - this.vel.y * (T.F_WALK_JUMP_BUFFER_MS / 1000) * 0.6;
      const hit = this.col.raycast(add3(this.pos, { x: 0, y: 0.1, z: 0 }), DOWN, soon);
      if (hit && hit.front === true && hit.normal.y >= STAND_NY) return false;
    }
    const s = Math.hypot(this.vel.x, this.vel.z);
    // Aus dem Stand oder gegen die Blickrichtung gezogen geht es rückwärts herum, er behält dabei den Blick.
    const w = Math.hypot(wish.x, wish.z), zurueck = w > 0.15 ? wish.x * this.fwd.x + wish.z * this.fwd.z < -0.3 * w : s < 1.5;
    // Der zweite Absprung darf die Richtung ganz neu setzen.
    const h = Math.hypot(wish.x, wish.z) > 0.15 ? scale3(wish, Math.max(T.F_WALK_SPEED, s)) : flat(this.vel);
    this.vel = { x: h.x, y: Math.max(T.F_WALK_DOUBLE, this.vel.y), z: h.z };
    if (!zurueck) this.fwd = normOr(h, this.fwd);
    this.doubled = true;
    this.own = true;
    this.jumpPress = NEVER;
    this.airSince = this.tick;
    this.salto = 0;
    this.saltoArt = zurueck ? 'back_tuck' : 'double_jump';
    this.events.push({ kind: 'doppel', strength: 0.9 });
    return true;
  }

  /** Gerade frisch von der Wand abgesprungen. */
  private imFlip(): boolean {
    return this.salto !== null && this.saltoArt === 'wallflip' && this.salto < FLIP_FREI;
  }

  /** Eine Wand vor ihm, hoch genug zum Hinauflaufen. */
  private wandVor(dir: Vec3, y: number): SurfaceHit | null {
    const w = this.col.raycast({ x: this.pos.x, y: this.pos.y + y, z: this.pos.z }, dir, T.F_WALK_R + 0.45);
    if (!w || w.front !== true || w.tag === 'boundary' || Math.abs(w.normal.y) > 0.3) return null;
    return -(w.normal.x * dir.x + w.normal.z * dir.z) > 0.7 ? w : null;
  }

  /** Strg an einer Wand: Ist die Kante in Reichweite, hängt er sich daran, sonst läuft er die Wand hinauf. */
  private anDieWand(f: InputFrame, wish: Vec3): boolean {
    const w = Math.hypot(wish.x, wish.z);
    if (this.mode === 'wand') return this.greifeKante(this.fwd);
    if ((w < 0.15 && !f.pressed.includes('nollie')) || this.tick - this.losTick < ticks(T.F_HANG_RELOCK_MS)) return false;
    const dir = w < 0.15 ? this.fwd : normOr(wish, this.fwd);
    if (this.greifeKante(dir)) return true;
    const an = this.waende > 0 && this.vel.y > -T.F_WAND_LAUF ? this.wandVor(dir, 1.4) : null;
    if (!an || !this.wandVor(dir, 0.6)) return false;
    this.waende -= 1;
    this.fwd = normOr({ x: -an.normal.x, y: 0, z: -an.normal.z }, dir);
    this.vel = { x: 0, y: Math.max(T.F_WAND_LAUF, this.vel.y), z: 0 };
    this.ground = null;
    this.mode = 'wand';
    this.jumpPress = NEVER;
    this.touched = true;
    this.events.push({ kind: 'schritt', strength: 1 });
    return true;
  }

  private greifeKante(dir: Vec3): boolean {
    const l = this.findLedge(dir, T.F_KANTE_MEHR);
    if (!l || l.h < T.F_KANTE_MIN) return false;
    // Reicht der Platz darunter nicht zum Hängen, geht es gleich hinauf.
    const vor = { x: l.edge.x - l.dir.x * T.F_KANTE_AB, y: l.edge.y - 0.1, z: l.edge.z - l.dir.z * T.F_KANTE_AB };
    if (this.col.raycast(vor, DOWN, T.F_KANTE_M)) {
      this.ground = null;
      this.jumpPress = NEVER;
      this.touched = true;
      this.klettere(l);
      return true;
    }
    this.kante = { top: l.edge, dir: l.dir, seit: 0, frei: false };
    this.fwd = l.dir;
    this.griff = null;
    this.ground = null;
    this.vel = { x: 0, y: 0, z: 0 };
    this.mode = 'hang';
    this.jumpPress = NEVER;
    this.touched = true;
    this.stride = 0;
    this.events.push({ kind: 'griff', strength: 0.8 });
    return true;
  }

  private wandStep(f: InputFrame, D: number): void {
    const dir = this.fwd;
    if (this.jumpPress === this.tick) {
      // Wallflip: rückwärts von der Wand weg, der Blick bleibt an ihr.
      this.ab({ x: -dir.x * T.F_WAND_AB, y: T.F_WAND_FLIP, z: -dir.z * T.F_WAND_AB });
      this.salto = 0;
      this.saltoArt = 'wallflip';
      this.events.push({ kind: 'doppel', strength: 1 });
      return;
    }
    const vy = this.vel.y - T.F_WAND_GRAV * D, w = this.wandVor(dir, 0.9) ?? this.wandVor(dir, 0.3);
    const dach = this.col.raycast({ x: this.pos.x, y: this.pos.y + 1.1, z: this.pos.z }, UP, 0.75 + vy * D);
    if (!f.held.nollie || !w || vy <= 0 || dach) {
      // Der Schwung ist aus: Erst Boden, eine Kante oder ein Rail geben den nächsten Anlauf frei.
      this.waende = 0;
      this.ab({ x: w ? -dir.x : dir.x * 2, y: dach ? 0 : Math.min(vy, w ? 2 : vy), z: w ? -dir.z : dir.z * 2 });
      return;
    }
    const k = 1 - Math.exp(-D * 30), ab = T.F_WALK_R * 0.55;
    const zu = { x: w.point.x - dir.x * ab - this.pos.x, z: w.point.z - dir.z * ab - this.pos.z };
    this.pos = { x: this.pos.x + zu.x * k, y: this.pos.y + vy * D, z: this.pos.z + zu.z * k };
    this.vel = { x: 0, y: vy, z: 0 };
    this.up = normOr({ x: -dir.x * WAND_LEHNE, y: 1, z: -dir.z * WAND_LEHNE }, UP);
    const next = this.stride + (vy * D) / strideLength(vy);
    if ((this.stride < 0.5 && next >= 0.5) || next >= 1) this.events.push({ kind: 'schritt', strength: 0.9 });
    this.stride = next % 1;
  }

  /** Weg von Wand, Kante oder Rail in die Luft; danach geht noch ein Doppelsprung. */
  private ab(v: Vec3): void {
    this.vel = v;
    this.griff = this.kante = null;
    this.mode = 'walkAir';
    this.jumped = true;
    this.own = false;
    this.airSince = this.tick;
    this.jumpPress = NEVER;
  }

  /** An der Mauerkante: seitlich weiterhangeln, hochziehen oder loslassen. */
  private kanteStep(f: InputFrame, wish: Vec3, D: number): void {
    const k = this.kante!, rein = wish.x * k.dir.x + wish.z * k.dir.z;
    k.seit += D;
    if (rein < 0.3) k.frei = true;
    if (f.pressed.includes('nollie') || (this.dirNeu && rein < -0.7)) {
      this.losTick = this.tick;
      this.ab({ x: -k.dir.x, y: 0, z: -k.dir.z });
      return;
    }
    if (this.jumpPress === this.tick || (rein > 0.6 && (k.frei || k.seit * 1000 > T.F_KANTE_ZUG_MS))) {
      const l = this.findLedge(k.dir, T.F_KANTE_MEHR);
      if (l) { this.klettere(l); return; }
    }
    const t = { x: -k.dir.z, z: k.dir.x }, seit = wish.x * t.x + wish.z * t.z, v = Math.abs(seit) > 0.3 && rein < 0.6 ? Math.sign(seit) * T.F_HANG_SPEED : 0;
    this.vel = { x: 0, y: 0, z: 0 };
    if (v !== 0) {
      // Nur weiter, wo die Kante auf gleicher Höhe weitergeht; der Wand folgt er auch um Rundungen.
      const alt = this.pos, probe = { x: k.top.x - k.dir.x * T.F_KANTE_AB + t.x * v * D, y: k.top.y - T.F_KANTE_M, z: k.top.z - k.dir.z * T.F_KANTE_AB + t.z * v * D };
      this.pos = { x: probe.x + t.x * Math.sign(v) * 0.25, y: probe.y, z: probe.z + t.z * Math.sign(v) * 0.25 };
      const vor = this.findLedge(k.dir, T.F_KANTE_MEHR);
      this.pos = probe;
      const hier = vor && this.findLedge(k.dir, T.F_KANTE_MEHR);
      this.pos = alt;
      if (hier && Math.abs(hier.edge.y - k.top.y) < 0.25) {
        k.top = hier.edge;
        k.dir = this.fwd = hier.dir;
        this.vel = { x: t.x * v, y: 0, z: t.z * v };
        const next = this.stride + D * 1.9;
        if ((this.stride < 0.5 && next >= 0.5) || next >= 1) this.events.push({ kind: 'griff', strength: 0.3 });
        this.stride = next % 1;
      }
    }
    const z = { x: k.top.x - k.dir.x * T.F_KANTE_AB, y: k.top.y - T.F_KANTE_M, z: k.top.z - k.dir.z * T.F_KANTE_AB }, e = 1 - Math.exp(-D * 24), a = this.pos;
    this.pos = { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e, z: a.z + (z.z - a.z) * e };
  }

  private klettere(l: Ledge): void {
    this.kante = null;
    this.griff = null;
    this.from = this.pos;
    this.hang = l.hang;
    this.to = add3(l.top, scale3(l.dir, 0.12));
    this.climbDir = l.dir;
    this.climbLen = Math.max(1, ticks(T.F_CLIMB_MS + T.F_CLIMB_MS_PER_M * l.h));
    this.climb = 0;
    this.fwd = l.dir;
    this.vel = { x: 0, y: 0, z: 0 };
    this.mode = 'climb';
    this.events.push({ kind: 'griff', strength: Math.min(1, 0.4 + l.h * 0.3) });
  }

  /** Wo eine Kante in Reichweite ist: Standpunkt oben und Richtung hinein. */
  private findLedge(dir: Vec3, mehr = 0): Ledge | null {
    const reach = T.F_WALK_R + 0.35;
    for (const y of [0.3, 0.9, 1.5, 2.05]) {
      const wall = this.col.raycast({ x: this.pos.x, y: this.pos.y + y, z: this.pos.z }, dir, reach);
      if (!wall || wall.front !== true) continue;
      if (wall.tag === 'boundary' || Math.abs(wall.normal.y) > 0.5) return null;
      const into = normOr({ x: -wall.normal.x, y: 0, z: -wall.normal.z }, dir);
      if (into.x * dir.x + into.z * dir.z < 0.45) return null;
      for (const deep of [0.3, 0.14]) {
        const over = T.F_WALK_REACH + 0.1 + mehr;
        const o = { x: wall.point.x + into.x * deep, y: this.pos.y + over, z: wall.point.z + into.z * deep };
        const top = this.col.raycast(o, DOWN, over - 0.25);
        if (!top || top.front !== true || top.tag === 'boundary' || top.normal.y < 0.75) continue;
        const h = top.point.y - this.pos.y;
        // Platz zum Stehen, und der Weg über die Kante ist frei.
        if (this.col.raycast(add3(top.point, { x: 0, y: 0.1, z: 0 }), UP, 1.5)) continue;
        const gap = this.col.raycast({ x: this.pos.x, y: top.point.y + 0.3, z: this.pos.z }, into, reach + deep);
        if (gap && gap.front) continue;
        return { top: plain(top.point), edge: { x: wall.point.x, y: top.point.y, z: wall.point.z }, dir: into, h, hang: { x: wall.point.x - into.x * 0.8, y: this.pos.y, z: wall.point.z - into.z * 0.8 } };
      }
      return null;
    }
    return null;
  }

  /** Eine Rail über ihm, die er gleich greifen kann. Dann heißt Strg Festhalten und nicht Aufsteigen. */
  railUeberIhm(): boolean {
    const x = this.pos.x + this.vel.x * 0.15, y = this.pos.y, z = this.pos.z + this.vel.z * 0.15;
    return this.rails.some((rail) => rail.segments.some((g) => {
      const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, l2 = ux * ux + uz * uz;
      if (l2 < 1e-6) return false;
      const k = Math.max(0, Math.min(1, ((x - g.a.x) * ux + (z - g.a.z) * uz) / l2)), h = g.a.y + (g.b.y - g.a.y) * k - y;
      return h > 0.25 && h < T.F_WALK_REACH + 0.6 && Math.hypot(g.a.x + ux * k - x, g.a.z + uz * k - z) < T.F_HANG_R + 0.4;
    }));
  }

  /** Strg in Reichweite einer Rail: zugreifen. Niedrige Rails nimmt er gleich als Stütze und steht oben. */
  private greife(f: InputFrame): void {
    if (this.tick - this.losTick < ticks(T.F_HANG_RELOCK_MS)) return;
    let best: { rail: BuiltRail; s: number; p: Vec3; d: number } | null = null;
    const { x, y, z } = this.pos;
    for (const rail of this.rails) for (const g of rail.segments) {
      const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, l2 = ux * ux + uz * uz;
      if (l2 < 1e-6) continue;
      const k = Math.max(0, Math.min(1, ((x - g.a.x) * ux + (z - g.a.z) * uz) / l2));
      const p = { x: g.a.x + ux * k, y: g.a.y + (g.b.y - g.a.y) * k, z: g.a.z + uz * k }, d = Math.hypot(p.x - x, p.z - z), h = p.y - y;
      if (d > T.F_HANG_R || h < 0.25 || h > T.F_WALK_REACH + 0.1 || (best && d >= best.d)) continue;
      const o = { x, y: y + Math.min(1.2, h), z }, v = { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z }, l = len3(v);
      if (l > 0.3 && this.col.raycast(o, v, l - 0.12)) continue;
      best = { rail, s: g.start + g.length * k, p, d };
    }
    if (!best) return;
    const t = this.tangente(best.rail, best.s), quer = { x: -t.z, y: 0, z: t.x }, l = Math.hypot(quer.x, quer.z) || 1;
    // Er schaut quer zur Rail, dorthin, woher er kam.
    const zu = quer.x * this.fwd.x + quer.z * this.fwd.z >= 0 ? 1 / l : -1 / l;
    this.fwd = { x: quer.x * zu, y: 0, z: quer.z * zu };
    this.griff = { rail: best.rail, s: best.s, v: this.vel.x * t.x + this.vel.z * t.z };
    this.center = null;
    this.ground = null;
    this.jumpPress = NEVER;
    this.schwung = 0;
    this.touched = true;
    this.events.push({ kind: 'griff', strength: 0.8 });
    const boden = this.col.raycast({ x: best.p.x, y: best.p.y - 0.12, z: best.p.z }, DOWN, T.F_HANG_M);
    if (boden && boden.distance < T.F_HANG_M - 0.35) { this.hoch(f, this.fwd); return; }
    this.mode = 'hang';
    this.vel = { x: 0, y: 0, z: 0 };
  }

  private tangente(rail: BuiltRail, s: number): Vec3 {
    return (rail.segments.find((g) => s <= g.start + g.length) ?? rail.segments[rail.segments.length - 1]!).tangent;
  }

  /** Hochziehen, bis er auf der Rail steht. Danach geht es grindend weiter, in Richtung der Taste, sonst dorthin, wohin die Kamera schaut. */
  private hoch(f: InputFrame, wish: Vec3): void {
    const g = this.griff;
    if (!g) return;
    const p = punktAn(g.rail, g.s), t = this.tangente(g.rail, g.s);
    if (this.col.raycast({ x: p.x, y: p.y + 0.12, z: p.z }, UP, 1.5)) { this.lass(); return; }
    const w = wish.x * t.x + wish.z * t.z, c = this.cam.x * t.x + this.cam.z * t.z, rest = g.rail.length - g.s;
    let dir: 1 | -1 = (f.dir !== 'N' && Math.abs(w) > 0.3 ? w : c) >= 0 ? 1 : -1;
    if (g.rail.zug !== undefined || g.rail.tags?.includes('einweg')) dir = 1;
    else if (!g.rail.closed && (dir === 1 ? rest : g.s) < 1.2) dir = dir === 1 ? -1 : 1;
    this.aufRail = { rail: g.rail, s: g.s, dir };
    this.from = this.hang = this.pos;
    this.to = p;
    this.climbDir = this.fwd;
    this.climbLen = Math.max(1, ticks(T.F_CLIMB_MS + T.F_CLIMB_MS_PER_M * Math.max(0, p.y - this.pos.y)));
    this.climb = 0;
    this.vel = { x: 0, y: 0, z: 0 };
    this.mode = 'climb';
  }

  /** Ist unter diesem Punkt der Rail etwas im Weg? */
  private belegt(p: Vec3): boolean {
    return [0.35, 1.05].some((h) => this.col.sphereContacts({ x: p.x, y: p.y - T.F_HANG_M + h, z: p.z }, 0.25).some((c) => c.front === true));
  }

  private lass(): void {
    this.griff = null;
    this.losTick = this.tick;
    this.mode = 'walkAir';
    this.jumped = true;
    this.own = false;
    this.airSince = this.tick;
  }

  private hangStep(f: InputFrame, wish: Vec3, D: number): void {
    const g = this.griff;
    if (!g) { this.lass(); return; }
    const t = this.tangente(g.rail, g.s), zug = g.rail.zug;
    if (f.pressed.includes('nollie')) { this.vel = scale3(t, g.v); this.lass(); return; }
    if (this.jumpPress === this.tick || f.pressed.includes('grind')) { this.hoch(f, wish); return; }
    // Neu gedrücktes Hoch: auf die Mauer dahinter, ohne Mauer hoch auf die Rail.
    if (zug === undefined && this.dirNeu && f.dir === 'U' && Math.abs(wish.x * t.x + wish.z * t.z) < 0.5) {
      const l = this.findLedge(this.fwd, T.F_KANTE_MEHR);
      if (l) this.klettere(l);
      else this.hoch(f, wish);
      return;
    }
    // An Seilen mit Gefälle gleitet er von selbst, sonst hangelt er sich in Tastenrichtung.
    const will = zug !== undefined ? zug * T.F_HANG_ZUG : (wish.x * t.x + wish.z * t.z) * T.F_HANG_SPEED;
    g.v += Math.max(-9 * D, Math.min(9 * D, will - g.v));
    // Vor dem Dach am Ende des Seils zieht er sich von selbst hoch, sonst prallt er dagegen.
    if (zug !== undefined) {
      const vor = punktAn(g.rail, Math.min(g.rail.length, g.s + 1 + g.v * 0.3));
      if (g.rail.length - g.s < 1.5 || this.belegt(vor)) { this.hoch(f, this.fwd); return; }
    }
    let s = g.s + g.v * D;
    if (g.rail.closed) s = (s + g.rail.length) % g.rail.length;
    else if (s <= 0.1 || s >= g.rail.length - 0.1) {
      s = Math.max(0.1, Math.min(g.rail.length - 0.1, s));
      g.v = 0;
    }
    const p = punktAn(g.rail, s), ziel = { x: p.x, y: p.y - T.F_HANG_M, z: p.z };
    // Der Körper hängt gerade herunter; wo dafür kein Platz ist, geht es nicht weiter.
    if (zug === undefined && this.schwung > 0.3 && this.belegt(p)) {
      g.v = 0;
      return;
    }
    this.schwung += D;
    g.s = s;
    if (zug !== undefined) this.fwd = normOr(flat(t), this.fwd);
    const k = 1 - Math.exp(-D * (6 + this.schwung * 60)), alt = this.pos;
    this.pos = { x: alt.x + (ziel.x - alt.x) * k, y: alt.y + (ziel.y - alt.y) * k, z: alt.z + (ziel.z - alt.z) * k };
    this.vel = scale3(t, g.v);
    this.stride = (this.stride + D * (0.45 + Math.abs(g.v) * 0.35)) % 1;
  }

  private turnCamera(f: InputFrame, D: number): void {
    if (this.center) {
      if (Math.abs(f.look.x) > 0.15 || f.lookDelta.x !== 0) this.center = null;
      else {
        const off = signedAngleAbout(this.cam, this.center, UP), step = T.F_WALK_CAM_CENTER * DEG * D;
        this.cam = Math.abs(off) <= step ? this.center : normOr(flat(rotateAbout(this.cam, UP, Math.sign(off) * step)), this.cam);
        if (Math.abs(off) <= step) this.center = null;
        return;
      }
    }
    const look = Math.abs(f.look.x) > 0.15 ? f.look.x : 0;
    let a = -look * 2.6 * D - f.lookDelta.x * T.CAM_MOUSE_DEG_PER_PX * DEG;
    const s = Math.hypot(this.vel.x, this.vel.z);
    if (look === 0 && f.lookDelta.x === 0 && s > 0.8 && this.mode !== 'climb' && (this.mode !== 'hang' || this.griff?.rail.zug !== undefined)) {
      // Seitlich gelaufen schwenkt die Kamera nach, auf sie zu gelaufen bleibt sie stehen.
      const off = signedAngleAbout(this.cam, scale3(flat(this.vel), 1 / s), UP);
      a += Math.sin(off) * T.F_WALK_CAM_RATE * DEG * Math.min(1, s / T.F_WALK_SPEED) * D;
    }
    if (a !== 0) this.cam = normOr(flat(rotateAbout(this.cam, UP, a)), this.cam);
  }

  private wish(f: InputFrame): Vec3 {
    const { x, y } = f.dirAxis;
    const c = this.oldView?.cam ?? this.cam;
    // Rechts von der Kamera = cam x oben.
    const w = { x: c.x * y - c.z * x, y: 0, z: c.z * y + c.x * x };
    const l = Math.hypot(w.x, w.z);
    return l > 1 ? scale3(w, 1 / l) : w;
  }

  private face(wish: Vec3, D: number, rate = T.F_WALK_TURN): void {
    if (Math.hypot(wish.x, wish.z) < 0.15) return;
    // Um die Hochachse drehen: Bei genau 180 Grad fände rotateToward keine waagerechte Achse, und er liefe rückwärts.
    const off = signedAngleAbout(this.fwd, normOr(wish, this.fwd), UP), step = rate * DEG * D;
    this.fwd = normOr(flat(rotateAbout(this.fwd, UP, Math.abs(off) < step ? off : Math.sign(off) * step)), this.fwd);
  }

  /** Hält den Körper aus Wänden heraus; nimmt dem Tempo nur den Anteil in die Wand. */
  private pushOut(p: Vec3, heights: readonly number[]): Vec3 {
    let q = p;
    const r = T.F_WALK_R;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const y of heights) {
        for (const h of this.col.sphereContacts({ x: q.x, y: q.y + y, z: q.z }, r)) {
          if (h.front !== true || (h.tag !== 'boundary' && Math.abs(h.normal.y) > STAND_NY)) continue;
          const l = Math.hypot(h.normal.x, h.normal.z);
          if (l < 0.3) continue;
          const nx = h.normal.x / l, nz = h.normal.z / l;
          const pen = r - ((q.x - h.point.x) * nx + (q.z - h.point.z) * nz);
          if (pen <= 1e-4) continue;
          q = { x: q.x + nx * pen, y: q.y, z: q.z + nz * pen };
          const into = this.vel.x * nx + this.vel.z * nz;
          if (into < 0) this.vel = { x: this.vel.x - nx * into, y: this.vel.y, z: this.vel.z - nz * into };
          moved = true;
        }
      }
      if (!moved) break;
    }
    // Rails von Knie- bis Brusthöhe halten auf: außen herum oder darüber springen.
    const w = railImWeg(this.rails, q, this.vel, T.F_RAIL_WAND_R, this.mode === 'walk' ? T.F_RAIL_WAND_TIEF : 0.15, T.F_RAIL_WAND_HOCH);
    if (w) {
      const into = this.vel.x * w.n.x + this.vel.z * w.n.z, k = Math.min(w.tief, 0.09);
      this.vel = { x: this.vel.x - w.n.x * into, y: this.vel.y, z: this.vel.z - w.n.z * into };
      q = { x: q.x + w.n.x * k, y: q.y, z: q.z + w.n.z * k };
    }
    return q;
  }

  private takeOff(): void {
    this.vel = { x: this.vel.x, y: T.F_WALK_JUMP, z: this.vel.z };
    this.jumpPress = NEVER;
    this.jumped = true;
    this.own = true;
    this.airSince = this.tick;
    this.ground = null;
    this.mode = 'walkAir';
    this.events.push({ kind: 'sprung', strength: 0.6 });
  }

  private wantsJump(): boolean {
    return this.tick - this.jumpPress < ticks(T.F_WALK_JUMP_BUFFER_MS);
  }

  private walkStep(wish: Vec3, D: number): void {
    const n = this.ground?.normal ?? UP;
    let goal = scale3(wish, T.F_WALK_SPEED);
    if (n.y < STEEP_NY) {
      const l = Math.hypot(n.x, n.z);
      const up = -(goal.x * n.x + goal.z * n.z) / l;
      if (up > 0) goal = { x: goal.x + (n.x / l) * up, y: 0, z: goal.z + (n.z / l) * up };
    }
    // Schwung vom Brett läuft aus, statt abzureißen; sonst folgt der Lauf der Hand sofort.
    const s = Math.hypot(this.vel.x, this.vel.z);
    const fast = s > T.F_WALK_SPEED * 1.05;
    const idle = goal.x === 0 && goal.z === 0;
    let v = toward(this.vel, goal, (fast ? T.F_WALK_SLOW : idle ? T.F_WALK_STOP : T.F_WALK_ACC) * D);
    if (n.y < STEEP_NY) v = add3(v, scale3(flat(n), T.F_GRAV_GROUND * n.y * D));
    this.vel = v;
    this.face(wish, D);
    if (this.wantsJump()) {
      this.takeOff();
      return;
    }
    const move = Math.hypot(v.x, v.z) * D;
    const p = this.pushOut({ x: this.pos.x + v.x * D, y: this.pos.y, z: this.pos.z + v.z * D }, [T.F_WALK_STEP + T.F_WALK_R + 0.02, 1.4]);
    const o = { x: p.x, y: this.pos.y + T.F_WALK_STEP, z: p.z };
    const hit = this.col.raycast(o, DOWN, T.F_WALK_STEP + 0.32 + move * 1.5);
    if (!hit) {
      this.pos = p;
      this.ground = null;
      this.mode = 'walkAir';
      this.jumped = false;
      this.airSince = this.tick;
      this.vel = { x: this.vel.x, y: 0, z: this.vel.z };
      return;
    }
    if (hit.front !== true || hit.normal.y < STAND_NY) {
      // Mitten in einer Stufe oder an zu steilem Hang: stehen bleiben.
      this.vel = scale3(this.vel, 0.5);
      return;
    }
    const dy = hit.point.y - this.pos.y;
    if (Math.abs(dy) > move * 1.6 + 0.02) this.hop = dy;
    this.pos = plain(hit.point);
    this.ground = hit;
    this.walkCycle(D);
  }

  private walkCycle(D: number): void {
    const s = Math.hypot(this.vel.x, this.vel.z);
    if (s < 0.3) {
      this.stride = 0.25;
      return;
    }
    const next = this.stride + (s * D) / strideLength(s);
    if ((this.stride < 0.5 && next >= 0.5) || next >= 1) this.events.push({ kind: 'schritt', strength: Math.min(1, s / T.F_WALK_SPEED) });
    this.stride = next % 1;
  }

  private airStep(f: InputFrame, wish: Vec3, D: number): void {
    if (!this.jumped && this.wantsJump() && this.tick - this.airSince < ticks(T.F_WALK_COYOTE_MS)) this.takeOff();
    else {
      // Von der Kante gelaufen: Der erste Druck in der Luft ist schon der zweite Sprung.
      if (this.tick - this.airSince >= ticks(T.F_WALK_COYOTE_MS)) this.jumped = true;
      if (!this.doubleJump(wish) && this.salto !== null) {
        this.salto += 1 / ticks(this.saltoArt === 'wallflip' ? T.F_WAND_FLIP_MS : T.F_WALK_DOUBLE_MS);
        if (this.salto >= 1) this.salto = null;
      }
    }
    const cut = this.own && this.vel.y > 2 && !f.held.ollie ? 2.4 : 1;
    const s = Math.hypot(this.vel.x, this.vel.z);
    const pushing = Math.hypot(wish.x, wish.z) > 0.15 && !this.imFlip();
    if (pushing) {
      const h = toward(this.vel, scale3(wish, Math.max(T.F_WALK_SPEED, Math.min(s, 14))), T.F_WALK_AIR_ACC * D);
      this.vel = { x: h.x, y: this.vel.y, z: h.z };
    }
    // Rückwärts herum bleibt der Blick, wo er war.
    if (this.salto === null || this.saltoArt === 'double_jump') this.face(wish, D, T.F_WALK_TURN * 0.6);

    // Hochklettern: wer auf eine Kante zuspringt, die er nicht überspringt, greift zu.
    const dir = this.imFlip() ? null : pushing ? normOr(wish, this.fwd) : s > 1.5 ? normOr(flat(this.vel), this.fwd) : null;
    if (dir && this.tick - this.airSince > 3) {
      const l = this.findLedge(dir);
      const rise = this.vel.y > 0 ? (this.vel.y * this.vel.y) / (2 * T.F_WALK_GRAV) : 0;
      if (l && l.h > rise - 0.05) {
        this.klettere(l);
        return;
      }
    }

    this.vel = { x: this.vel.x, y: Math.max(-40, this.vel.y - T.F_WALK_GRAV * cut * D), z: this.vel.z };
    const from = this.pos;
    let p = this.pushOut(add3(from, scale3(this.vel, D)), [T.F_WALK_R + 0.04, 0.95, 1.4]);
    if (this.vel.y > 0) {
      const roof = this.col.raycast({ x: p.x, y: from.y + 1.1, z: p.z }, UP, 0.75 + this.vel.y * D);
      if (roof) {
        this.vel = { x: this.vel.x, y: 0, z: this.vel.z };
        p = { x: p.x, y: from.y, z: p.z };
      }
    } else {
      const top = 0.34;
      const hit = this.col.raycast({ x: p.x, y: from.y + top, z: p.z }, DOWN, top + from.y - p.y + 0.02);
      if (hit && hit.front === true && hit.tag !== 'boundary') {
        if (hit.normal.y >= STAND_NY) {
          const fall = -this.vel.y;
          this.pos = plain(hit.point);
          this.ground = hit;
          this.mode = 'walk';
          this.vel = flat(this.vel);
          this.touched = true;
          this.stride = 0.02;
          this.events.push({ kind: 'landung', strength: Math.min(1, fall / 18) });
          return;
        }
        // Zu steil zum Stehen: daran hinunterrutschen.
        const out = normOr(flat(hit.normal), UP);
        this.vel = projectOnPlane(this.vel, hit.normal);
        p = { x: p.x + out.x * 0.03, y: Math.max(p.y, hit.point.y), z: p.z + out.z * 0.03 };
      }
    }
    this.pos = p;
  }

  private climbStep(wish: Vec3): void {
    this.climb = Math.min(1, this.climb + 1 / this.climbLen);
    const k = this.climb;
    const back = Math.min(1, k / 0.15), up = Math.min(1, k / 0.72), over = Math.max(0, (k - 0.56) / 0.44);
    const y = up * up * (3 - 2 * up), xz = over * over * (3 - 2 * over);
    const at = (a: number, h: number, b: number): number => (a + (h - a) * back) * (1 - xz) + b * xz;
    this.pos = { x: at(this.from.x, this.hang.x, this.to.x), y: this.from.y + (this.to.y - this.from.y) * y, z: at(this.from.z, this.hang.z, this.to.z) };
    if (k < 1) return;
    // Oben auf der Rail: world.ts übernimmt noch in diesem Schritt.
    if (this.aufRail) return;
    const hit = this.col.raycast({ x: this.to.x, y: this.to.y + 0.4, z: this.to.z }, DOWN, 0.8);
    this.touched = true;
    this.vel = len3(wish) > 0.15 ? scale3(this.climbDir, T.F_WALK_SPEED * 0.7) : { x: 0, y: 0, z: 0 };
    this.stride = 0.02;
    if (hit && hit.front && hit.normal.y >= STAND_NY) {
      this.pos = plain(hit.point);
      this.ground = hit;
      this.mode = 'walk';
    } else {
      this.ground = null;
      this.jumped = true;
      this.airSince = this.tick;
      this.mode = 'walkAir';
    }
  }
}
