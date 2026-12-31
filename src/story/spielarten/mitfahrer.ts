/**
 * Fahrkunst für alle, die in der Story neben Sub fahren (Cass, der Maestro, die Zwillinge). Das Spiel sagt nur, wo jemand
 * fährt. Hier wird daraus ein vollständiger Fahrerzustand: anschieben, rollen, in die Hocke gehen, abspringen, Flips, Grabs
 * und Drehungen, landen, Manuals. Es sind dieselben Haltungen und dieselbe Schwerkraft wie bei Sub.
 */
import { restSnapshot } from '../../core/mock';
import { createRng } from '../../core/rng';
import { TUNING as T } from '../../core/tuning';
import type { FlipId, GrabId, PoseId, SimSnapshot, SkaterStateName, Vec3 } from '../../core/types';
import type { Primitive } from '../../levels/types';
import { basisQuat, UP } from '../../sim/physics/vec';

const klemm = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const winkel = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const HOCKE_S = 0.26;
const FLIP_S = 0.38;
/** Ab dieser Höhe muss er springen, darunter rollt das Brett hinüber. */
const KANTE = 0.22;

export interface Stil {
  readonly seed: number;
  readonly flips: readonly FlipId[];
  readonly grabs: readonly GrabId[];
  /** Sekunden auf dem Brett zwischen zwei Tricks. */
  readonly pause: readonly [number, number];
}
export const STILE = {
  cass: { seed: 11, flips: ['heelflip', 'varial_heelflip', 'hardflip', 'impossible', 'inward_heelflip'], grabs: ['madonna', 'japan', 'indy'], pause: [0.7, 1.5] },
  maestro: { seed: 23, flips: ['ollie_north', 'pop_shove_it', 'fingerflip', 'impossible'], grabs: ['airwalk', 'benihana', 'tailgrab'], pause: [0.9, 1.8] },
  ferro: { seed: 37, flips: ['kickflip', 'heelflip', 'varial_kickflip', 'sal_flip'], grabs: ['melon', 'nosegrab', 'indy'], pause: [0.8, 1.6] },
  sub: { seed: 5, flips: ['kickflip', 'pop_shove_it'], grabs: ['indy', 'melon'], pause: [1, 2] },
} satisfies Record<string, Stil>;

export interface Fahrt {
  /** Boden unter dem Fahrer. */
  readonly ort: Vec3;
  /** Blick im Stand, oder immer, wenn die Fahrt fest nach vorn zeigt. */
  readonly dir: Vec3;
  readonly fest?: boolean;
  /** Sekunden bis zu einem Absprung, der sein muss (Hürde, Stufe). */
  readonly absprung?: number;
  /** Die Bahn selbst fliegt oder liegt auf einem Geländer. */
  readonly bahn?: 'luft' | 'schiene';
  /** Ohne Tricks, etwa beim Ausrollen. */
  readonly ruhig?: boolean;
  /** Gestürzt: Er liegt, bis das wieder wegfällt, und steht dann auf. */
  readonly liegt?: boolean;
}
type Trick = { flip?: FlipId; grab?: GrabId; dreh: number };

export class Fahrkunst {
  private readonly basis: SimSnapshot;
  private readonly stil: Stil;
  private rng;
  private zeit = 0;
  private alt?: Vec3;
  private y = 0;
  private vx = 0;
  private vz = 0;
  /** Steigen und Fallen des Bodens in Fahrtrichtung. */
  private hang = 0;
  private vy = 0;
  private luft = false;
  private seit = 0;
  private hocke = 0;
  private naechster = 0.5;
  private schub = 0;
  private manual = 0;
  private nase = false;
  private trick: Trick = { dreh: 0 };
  private flipAb = 0;
  private flipS = FLIP_S;
  private griff = 0;
  private los = 0;
  private flug = 0.6;
  private gier = 0;
  private lagenAlt = '';
  private lageSeit = 0;
  /** Sekunden seit dem Sturz, danach seit dem Aufstehen (negativ gezählt). */
  private sturz = 0;

  constructor(stil: Stil, karte = 'kronenturm') {
    this.stil = stil;
    this.basis = restSnapshot(karte as SimSnapshot['levelId']);
    this.rng = createRng(stil.seed);
    this.neu();
  }
  neu(): void {
    this.rng = createRng(this.stil.seed);
    this.alt = undefined;
    this.vx = this.vz = this.vy = this.hang = this.hocke = this.manual = this.seit = this.gier = this.sturz = 0;
    this.luft = false;
    this.naechster = 0.45 + this.rng.next() * 0.7;
    this.schub = 2;
  }
  get inLuft() {
    return this.luft;
  }
  private eins<A>(l: readonly A[]): A {
    return l[Math.floor(this.rng.next() * l.length) % l.length]!;
  }
  private abheben(kraft: number, pflicht: boolean): void {
    this.luft = true;
    this.seit = this.los = this.griff = 0;
    this.manual = this.hocke = 0;
    this.vy = Math.max(0, this.hang) + kraft;
    this.flug = (2 * kraft) / T.F_GRAV_AIR;
    const w = this.rng.next();
    this.trick = { dreh: 0 };
    if (pflicht ? w < 0.62 : w < 0.5) this.trick.flip = this.eins(this.stil.flips);
    else this.trick.grab = this.eins(this.stil.grabs);
    if (!pflicht && kraft > 10 && this.rng.next() < 0.5) this.trick.dreh = this.rng.next() < 0.5 ? -1 : 1;
    this.flipAb = 0.06;
    this.flipS = Math.min(FLIP_S, this.flug - 0.14);
  }
  private aufsetzen(): void {
    this.luft = false;
    this.seit = 0;
    this.trick = { dreh: 0 };
    this.naechster = this.rng.range(this.stil.pause[0], this.stil.pause[1]);
    if (this.rng.next() < 0.36) {
      this.manual = this.rng.range(0.7, 1.15);
      this.nase = this.rng.next() < 0.4;
      this.naechster = this.manual + 0.1;
    } else this.schub = this.naechster > 1.1 ? 1 : 0;
  }

  /** Ein Bild. dt ist 0, wenn das Spiel steht. */
  schritt(f: Fahrt, dt: number): SimSnapshot {
    const o = f.ort;
    if (!this.alt || Math.hypot(o.x - this.alt.x, o.z - this.alt.z) > 3.5) {
      this.neu();
      this.alt = { ...o };
      this.y = o.y;
    }
    this.zeit += dt;
    if (dt > 0) {
      const u = 1 - Math.exp(-dt * 16),
        a = this.alt;
      this.vx += ((o.x - a.x) / dt - this.vx) * (this.vx || this.vz ? u : 1);
      this.vz += ((o.z - a.z) / dt - this.vz) * (this.vx || this.vz ? u : 1);
      const steig = (o.y - a.y) / dt;
      // Eine Kante ist keine Rampe: Sprünge im Boden zählen nicht als Hang.
      if (Math.abs(steig) < 16) this.hang += (steig - this.hang) * u;
      this.alt = { ...o };
      this.bewege(f, dt, o.y);
    }
    return this.bild(f);
  }
  private bewege(f: Fahrt, dt: number, boden: number): void {
    const tempo = Math.hypot(this.vx, this.vz);
    this.seit += dt;
    if (f.liegt) this.sturz = Math.max(0, this.sturz) + dt;
    else if (this.sturz > 0) this.sturz = -T.F_GETUP_S;
    else if (this.sturz < 0) this.sturz = Math.min(0, this.sturz + dt);
    if (this.sturz) {
      this.y = boden;
      this.luft = false;
      this.manual = this.hocke = this.schub = 0;
      this.naechster = 0.8;
      return;
    }
    if (f.bahn) {
      // Höhe und Flug stehen schon in der Bahn.
      const luft = f.bahn === 'luft';
      if (luft && !this.luft) {
        this.abheben(9, true);
        this.trick = { grab: this.eins(this.stil.grabs), dreh: 0 };
        this.flug = 0.9;
      } else if (!luft && this.luft) this.aufsetzen();
      this.y = boden;
      this.vy = this.hang;
      if (luft) this.greife(dt, Math.max(0, this.flug - this.seit));
      return;
    }
    if (this.luft) {
      this.vy -= T.F_GRAV_AIR * dt;
      this.y += this.vy * dt;
      const h = Math.max(0, this.y - boden),
        rest = (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * T.F_GRAV_AIR * h))) / T.F_GRAV_AIR;
      this.greife(dt, rest);
      if (this.y <= boden && this.vy < 4) {
        this.y = boden;
        this.aufsetzen();
      }
      return;
    }
    // Der Boden bricht weg: Er fliegt mit seinem Schwung weiter.
    if (this.y - boden > 0.4 && tempo > 2) {
      this.abheben(3.2, true);
      const h = this.y - boden;
      this.flug = (3.2 + Math.sqrt(10 + 2 * T.F_GRAV_AIR * h)) / T.F_GRAV_AIR;
      this.flipS = Math.min(FLIP_S, this.flug - 0.14);
      if (this.flipS < 0.2) this.trick = { dreh: 0 };
      return;
    }
    // Kleine Höcker weich hinauf, sonst genau am Boden.
    this.y = boden > this.y ? Math.min(boden, this.y + Math.max(6, this.hang * 2 + 6) * dt) : boden;
    this.manual = Math.max(0, this.manual - dt);
    const ab = f.absprung ?? Infinity;
    if (tempo < 2.5 || (f.ruhig && ab === Infinity)) {
      this.hocke = 0;
      this.naechster = Math.max(this.naechster, 0.7);
      return;
    }
    this.naechster -= dt;
    const pflicht = ab < 1.25,
      bis = pflicht ? ab : this.naechster;
    if (bis <= HOCKE_S) {
      this.manual = 0;
      this.hocke = klemm(1 - Math.max(0, bis) / HOCKE_S, this.hocke, 1);
    } else this.hocke = 0;
    if (bis <= 0) this.abheben(pflicht ? 9.6 : this.rng.range(T.F_OLLIE_MIN, T.F_OLLIE_MAX), pflicht);
  }
  /** Grab: hinlangen, halten, vor der Landung lösen. */
  private greife(dt: number, rest: number): void {
    if (!this.trick.grab || this.seit < 0.07) return;
    if (rest < 0.15) this.los = Math.min(1, this.los + dt / 0.14);
    else this.griff = Math.min(1, this.griff + dt / 0.15);
  }

  private bild(f: Fahrt): SimSnapshot {
    const tempo = Math.hypot(this.vx, this.vz),
      rollt = tempo > 0.7,
      { trick } = this;
    const vorn = f.fest || !rollt ? f.dir : { x: this.vx / tempo, y: 0, z: this.vz / tempo };
    const kurs = Math.atan2(-vorn.x, -vorn.z);
    let pose: PoseId = 'roll',
      state: SkaterStateName = 'Grounded',
      variante: SimSnapshot['skater']['poseVariant'] = null,
      phase = (this.zeit / T.PUSH_CYCLE_S) % 1,
      flipPhase = 0,
      drehung = 0;
    const flipU = trick.flip ? (this.seit - this.flipAb) / this.flipS : 2;
    if (this.sturz) {
      state = this.sturz > 0 ? 'Bail' : 'GetUp';
      pose = this.sturz > 0 ? 'bail' : 'getup';
      phase = this.sturz > 0 ? this.sturz / 1.1 : 1 + this.sturz / T.F_GETUP_S;
    } else if (this.luft) {
      state = 'Air';
      pose = 'air';
      phase = 0;
      if (trick.dreh) {
        const u = klemm(this.seit / Math.max(0.3, this.flug), 0, 1);
        drehung = trick.dreh * 360 * u * u * (3 - 2 * u);
      }
      if (flipU >= 0 && flipU < 1) {
        pose = 'flip';
        variante = trick.flip!;
        phase = flipPhase = flipU;
      } else if (trick.grab && this.griff > 0 && this.los < 1) {
        pose = 'grab';
        variante = trick.grab;
        phase = 0.5 * this.griff + 0.5 * this.los;
      } else if (this.seit < T.POP_POSE_MS / 1000) {
        pose = 'pop';
        phase = this.seit / (T.POP_POSE_MS / 1000);
      }
    } else if (f.bahn === 'schiene') {
      state = 'Grind';
      pose = 'grind';
      variante = 'fifty_fifty';
      phase = 0.5 + 0.16 * Math.sin(this.zeit * 5);
    } else if (this.hocke > 0) {
      state = 'Crouch';
      pose = 'crouch';
      phase = this.hocke;
    } else if (this.manual > 0) {
      state = 'Manual';
      pose = this.nase ? 'noseManual' : 'manual';
      variante = this.nase ? 'nose_manual' : 'manual';
      phase = 0.5 + 0.2 * Math.sin(this.zeit * 6.3);
    } else if (rollt && this.schub > 0 && this.seit < this.schub * T.PUSH_CYCLE_S) {
      pose = 'push';
      phase = (this.seit / T.PUSH_CYCLE_S) % 1;
    }
    const lage = pose + (variante ?? '');
    if (lage !== this.lagenAlt) {
      this.lagenAlt = lage;
      this.lageSeit = this.zeit;
    }
    const luft = state === 'Air',
      steil = luft ? 0 : klemm(this.hang / Math.max(3, tempo), -0.9, 0.9);
    this.gier = drehung;
    const grad = kurs + (drehung * Math.PI) / 180,
      nase = { x: -Math.sin(grad), y: 0, z: -Math.cos(grad) };
    const l = Math.hypot(1, steil),
      normal = { x: (-vorn.x * steil) / l, y: 1 / l, z: (-vorn.z * steil) / l };
    const pos = { x: f.ort.x, y: this.y, z: f.ort.z },
      vel = { x: this.vx, y: luft ? this.vy : this.hang, z: this.vz },
      speed = Math.hypot(vel.x, vel.y, vel.z);
    return {
      ...this.basis,
      tick: Math.floor(this.zeit * T.SIM_HZ),
      simTime: this.zeit,
      skater: {
        ...this.basis.skater,
        pos,
        vel,
        speed,
        speedRatio: speed / T.F_VMAX_SOFT,
        forward: nase,
        up: luft ? UP : normal,
        rot: basisQuat(nase, luft ? UP : normal),
        state,
        stateTicks: Math.floor((this.zeit - this.lageSeit) * T.SIM_HZ),
        crouchCharge: this.hocke,
        flipId: pose === 'flip' ? trick.flip! : null,
        flipPhase,
        grabId: pose === 'grab' ? trick.grab! : null,
        pose,
        poseVariant: variante,
        posePhase: klemm(phase, 0, 1),
        airYawDeg: this.gier,
        contactPoint: luft ? null : pos,
        surface: luft || state === 'Grind' ? null : { surfaceId: '', normal, flags: { slopeDeg: 0 } as never },
        bail: this.sturz ? { phase: this.sturz > 0 ? 'tumble' : 'getup', t: klemm(phase, 0, 1) } : null,
        grind: state === 'Grind' ? { type: 'fifty_fifty', railId: '', railKind: 'rail', contact: pos, tangent: vorn, distanceM: 0 } : null,
      },
    };
  }
}

/** Bodenhöhe einer Karte aus ihren Kisten, Rampen und Treppen. Was über hoch schwebt, zählt nicht. */
export function bodenKarte(grund: (z: number) => number, teile: readonly Primitive[], hoch: number) {
  return (x: number, z: number) => {
    let y = grund(z);
    for (const b of teile) {
      if (b.kind !== 'box' && b.kind !== 'bank' && b.kind !== 'stairs') continue;
      if (b.kind === 'box' && (b.y0 ?? 0) > hoch) continue;
      const { x0, x1, z0, z1 } = b.rect;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      if (b.kind === 'box') y = Math.max(y, (b.y0 ?? 0) + b.height);
      else if (b.kind === 'stairs') y = Math.max(y, b.topY - (b.drop * (z - z0)) / (z1 - z0));
      else {
        const u = (x - x0) / (x1 - x0);
        y = Math.max(y, b.yLow + (b.yHigh - b.yLow) * (b.downhill === 'west' ? u : 1 - u));
      }
    }
    return y;
  };
}

/** Fährt aus eigener Kraft neben Sub her: eigene Kurven, eigenes Tempo, springt über Stufen und auf Tische. */
export class Begleiter {
  readonly pos = { x: 0, y: 0, z: 0 };
  private vx = 0;
  private vz = 0;
  private p?: Vec3;
  private px = 0;
  private pz = 0;
  private t = 0;
  /** Eigene Richtung: Lenkt Sub um, zieht er im Bogen nach. */
  private kx = 0;
  private kz = 0;
  private readonly boden: (x: number, z: number) => number;
  private readonly nr: number;
  private readonly bx: number;
  private readonly bz: number;
  constructor(boden: (x: number, z: number) => number, nr: number, breit: number, lang: number) {
    this.boden = boden;
    this.nr = nr;
    this.bx = breit - 3;
    this.bz = lang - 3;
  }
  get dir(): Vec3 {
    const v = Math.hypot(this.vx, this.vz);
    return v > 0.05 ? { x: this.vx / v, y: 0, z: this.vz / v } : { x: 0, y: 0, z: 1 };
  }
  private setz(p: Vec3, d: Vec3, vor: number): void {
    const quer = this.nr % 2 ? -3.5 : 3.5;
    this.pos.x = klemm(p.x + d.x * vor + d.z * quer, 3, this.bx);
    this.pos.z = klemm(p.z + d.z * vor - d.x * quer, 3, this.bz);
    const v = Math.max(5, Math.hypot(this.px, this.pz));
    this.vx = d.x * v;
    this.vz = d.z * v;
  }
  /** Bis wohin er in dieser Richtung kommt, ohne gegen eine Wand zu fahren. */
  private frei(wx: number, wz: number, y: number): number {
    for (let m = 0.6; m <= 5; m += 0.55) {
      const x = this.pos.x + wx * m,
        z = this.pos.z + wz * m;
      if (x < 3 || x > this.bx || z < 3 || z > this.bz) return m;
      const h = this.boden(x, z);
      if (h - y > 1.35) return m;
      y = Math.min(y, h) + 0.001;
    }
    return 9;
  }
  /** Sekunden bis zum Absprung vor der nächsten Stufe nach oben. */
  get absprung(): number {
    const y = this.boden(this.pos.x, this.pos.z);
    let alt = y;
    for (let s = 0.04; s < 1; s += 0.04) {
      const h = this.boden(this.pos.x + this.vx * s, this.pos.z + this.vz * s);
      if (h - alt > KANTE) return Math.max(0, s - 0.17);
      alt = h;
    }
    return Infinity;
  }
  schritt(p: Vec3, d: Vec3, dt: number): void {
    if (dt <= 0 && this.p) return;
    const alt = this.p ?? p,
      weit = Math.hypot(p.x - alt.x, p.z - alt.z);
    if (!this.p || weit > 4) {
      this.px = this.pz = 0;
      this.p = { ...p };
      this.kx = d.x;
      this.kz = d.z;
      this.setz(p, d, 4 + this.nr * 1.6);
    }
    if (dt > 0 && weit <= 4) {
      const u = 1 - Math.exp(-dt * 6);
      this.px += ((p.x - alt.x) / dt - this.px) * u;
      this.pz += ((p.z - alt.z) / dt - this.pz) * u;
    }
    this.p = { ...p };
    this.t += dt;
    const lenk = 1 - Math.exp(-dt * 1.6);
    this.kx += (d.x - this.kx) * lenk;
    this.kz += (d.z - this.kz) * lenk;
    // Unterwegs seitlich neben Sub, mal vorn, mal gleichauf, nie genau vor ihm. Steht Sub, ziehen sie Kreise um ihn.
    const tempo = Math.hypot(this.px, this.pz),
      w = klemm((tempo - 2) / 3, 0, 1),
      n = this.nr,
      a = this.t * 1.15 + n * Math.PI,
      vor = 3.9 + n * 0.9 + 2.3 * Math.sin(this.t * 0.6 + n * 2.1),
      quer = (n % 2 ? -1 : 1) * (3.7 + 0.9 * Math.sin(this.t * 1.15 + n * 2.6));
    const zx = p.x + (this.kx * vor + this.kz * quer) * w + Math.cos(a) * 6 * (1 - w),
      zz = p.z + (this.kz * vor - this.kx * quer) * w + Math.sin(a) * 6 * (1 - w);
    let sx = this.px * w + (zx - this.pos.x) * 1.7,
      sz = this.pz * w + (zz - this.pos.z) * 1.7;
    // Nicht durch Sub hindurch.
    const nx = this.pos.x - p.x,
      nz = this.pos.z - p.z,
      nah = Math.hypot(nx, nz) || 1;
    if (nah > 21) this.setz(p, d, -9);
    if (nah < 2.4) {
      sx += (nx / nah) * (2.4 - nah) * 9;
      sz += (nz / nah) * (2.4 - nah) * 9;
    }
    const hoechst = Math.max(9, tempo + 6),
      soll = Math.hypot(sx, sz) || 1,
      ist = Math.hypot(this.vx, this.vz);
    const v = ist + klemm(klemm(soll, 3.4, hoechst) - ist, -15 * dt, 13 * dt);
    let kurs = Math.atan2(sx, sz);
    const y = this.boden(this.pos.x, this.pos.z);
    // Wand voraus: der freie Weg, der dem Ziel am nächsten liegt.
    if (this.frei(Math.sin(kurs), Math.cos(kurs), y) < 4)
      kurs += [0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].find((o) => this.frei(Math.sin(kurs + o), Math.cos(kurs + o), y) > 4) ?? 0;
    const jetzt = Math.atan2(this.vx, this.vz),
      rate = klemm(26 / Math.max(3, v), 2.2, 5.5),
      neu = jetzt + klemm(winkel(kurs - jetzt), -rate * dt, rate * dt);
    this.vx = Math.sin(neu) * v;
    this.vz = Math.cos(neu) * v;
    const x = klemm(this.pos.x + this.vx * dt, 3, this.bx),
      z = klemm(this.pos.z + this.vz * dt, 3, this.bz);
    // Vor der Wand bleibt er stehen und dreht, statt hineinzufahren.
    if (this.boden(x, z) - y > 1.9) {
      this.vx *= 0.5;
      this.vz *= 0.5;
    } else {
      this.pos.x = x;
      this.pos.z = z;
    }
    this.pos.y = this.boden(this.pos.x, this.pos.z);
  }
}
