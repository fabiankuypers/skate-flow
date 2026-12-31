/** src/mehr/lage.ts: Übersetzt den eigenen Stand in ein Lagepaket und ein Lagepaket in den Stand, den die Figur des anderen braucht. */
import { restSnapshot } from '../core/mock';
import type { BaseTrickId, LevelId, SimSnapshot, SkaterSnapshot, Vec3 } from '../core/types';
import { TRICK_LIST } from '../data/tricks';
import { BODEN, FAKIE, GEGEN, GLUEHT, GRIFF, KONTAKT, POSE_LISTE, SALTOS, SCHIENEN, VERDECKT, Z_LISTE, type Lage } from './protokoll';

const nummern = (l: readonly string[], ab: number): ReadonlyMap<string, number> => new Map(l.map((n, i) => [n, i + ab]));
const TRICK = nummern(TRICK_LIST.map((t) => t.id), 1), ZUSTAND = nummern(Z_LISTE, 0), POSE = nummern(POSE_LISTE, 0), SALTO = nummern(SALTOS, 1), SCHIENE = nummern(SCHIENEN, 1);
const nr = (m: ReadonlyMap<string, number>, id: string | null | undefined): number => (id ? m.get(id) ?? 0 : 0);

/** Schreibt den eigenen Stand in l. Nummer, Zeit und Runde setzt der Aufrufer. */
export function ausStand(s: SimSnapshot, l: Lage): void {
  const k = s.skater;
  l.x = k.pos.x; l.y = k.pos.y; l.z = k.pos.z; l.vx = k.vel.x; l.vy = k.vel.y; l.vz = k.vel.z;
  l.qx = k.rot.x; l.qy = k.rot.y; l.qz = k.rot.z; l.qw = k.rot.w; l.bx = k.boardRel.x; l.by = k.boardRel.y; l.bz = k.boardRel.z; l.bw = k.boardRel.w;
  l.blick = Math.atan2(k.forward.x, -k.forward.z);
  l.zustand = ZUSTAND.get(k.state) ?? 0; l.haltung = POSE.get(k.pose) ?? 0; l.art = nr(TRICK, k.poseVariant); l.flip = nr(TRICK, k.flipId); l.griff = nr(TRICK, k.grabId);
  l.phase = k.posePhase; l.flipPhase = k.flipPhase; l.griffPhase = k.griffPhase ?? 0; l.hocke = k.crouchCharge;
  l.salto = nr(SALTO, k.salto?.id); l.saltoPhase = k.salto?.phase ?? 0; l.luftdreh = k.airYawDeg;
  l.merk = (k.fakie ? FAKIE : 0) | (k.contactPoint ? KONTAKT : 0) | (k.surface ? BODEN : 0) | (s.reise?.verdeckt ? VERDECKT : 0) | (k.griffPhase !== undefined ? GRIFF : 0) | (s.special.glowing ? GLUEHT : 0)
    | (k.salto && (k.salto.ueber || k.salto.rolle) !== sinn(l.salto) ? GEGEN : 0);
  const n = k.surface?.normal ?? k.up;
  l.nx = n.x; l.ny = n.y; l.nz = n.z;
  l.grind = nr(TRICK, k.grind?.type); l.schiene = nr(SCHIENE, k.grind?.railKind);
  l.mal = s.combo?.multiplier ?? 0; l.kombo = s.combo?.final ?? 0; l.punkte = Math.max(0, Math.round(s.run.score));
}
/** Drehsinn eines Saltos bei Fahrt vorwärts (Fahrkern: buildSkater). */
const sinn = (salto: number): number => (salto === 2 || salto === 3 ? 1 : -1);

type Offen<T> = { -readonly [K in keyof T]: T[K] };
type V = Offen<Vec3>;
/** Ein Stand für die Figur des anderen. Immer dieselben Objekte: Je Bild wird nichts angelegt. */
export class FremderStand {
  readonly stand: SimSnapshot;
  private readonly s: Offen<SimSnapshot>;
  private readonly k: Offen<SkaterSnapshot>;
  private readonly pos: V = { x: 0, y: 0, z: 0 };
  private readonly vel: V = { x: 0, y: 0, z: 0 };
  private readonly vorn: V = { x: 0, y: 0, z: -1 };
  private readonly oben: V = { x: 0, y: 1, z: 0 };
  private readonly normale: V = { x: 0, y: 1, z: 0 };
  private readonly rot = { x: 0, y: 0, z: 0, w: 1 };
  private readonly brett = { x: 0, y: 0, z: 0, w: 1 };
  private readonly boden;
  private readonly schiene: Offen<NonNullable<SkaterSnapshot['grind']>>;
  private readonly salto: Offen<NonNullable<SkaterSnapshot['salto']>> = { id: 'body_frontflip', phase: 0, ueber: 0, rolle: 0 };
  private readonly reise = { id: 'fern', art: 'rutsche' as const, t: 0, dauer: 1, verdeckt: true };
  private readonly sturz: { phase: 'tumble' | 'getup'; t: number } = { phase: 'tumble', t: 0 };

  constructor(karte: LevelId) {
    const r = restSnapshot(karte);
    this.k = { ...r.skater, pos: this.pos, vel: this.vel, forward: this.vorn, up: this.oben, rot: this.rot, boardRel: this.brett };
    this.stand = this.s = { ...r, skater: this.k };
    this.boden = { surfaceId: 'fern', normal: this.normale, flags: (r.skater.surface ?? { flags: {} }).flags as NonNullable<SkaterSnapshot['surface']>['flags'] };
    this.schiene = { type: 'fifty_fifty', railId: 'fern', railKind: 'rail', contact: this.pos, tangent: this.vorn, distanceM: 0 };
  }

  zeige(l: Lage): SimSnapshot {
    const { k, s, pos, vel, rot, oben } = this, id = (n: number): BaseTrickId | null => (n > 0 ? (TRICK_LIST[n - 1]!.id as BaseTrickId) : null);
    s.tick = Math.max(0, Math.round(l.zeit * 0.12));
    s.simTime = l.zeit / 1000;
    pos.x = l.x; pos.y = l.y; pos.z = l.z; vel.x = l.vx; vel.y = l.vy; vel.z = l.vz;
    rot.x = l.qx; rot.y = l.qy; rot.z = l.qz; rot.w = l.qw;
    this.brett.x = l.bx; this.brett.y = l.by; this.brett.z = l.bz; this.brett.w = l.bw;
    this.vorn.x = Math.sin(l.blick); this.vorn.z = -Math.cos(l.blick);
    // Hochachse aus der Drehung: (0, 1, 0) gedreht.
    oben.x = 2 * (l.qx * l.qy - l.qw * l.qz); oben.y = 1 - 2 * (l.qx * l.qx + l.qz * l.qz); oben.z = 2 * (l.qy * l.qz + l.qw * l.qx);
    this.normale.x = l.nx; this.normale.y = l.ny; this.normale.z = l.nz;
    k.speed = Math.hypot(l.vx, l.vy, l.vz); k.speedRatio = Math.min(1.3, k.speed / 14);
    k.state = Z_LISTE[l.zustand]!; k.pose = POSE_LISTE[l.haltung]!; k.poseVariant = id(l.art); k.posePhase = l.phase;
    k.flipId = id(l.flip) as SkaterSnapshot['flipId']; k.flipPhase = l.flipPhase; k.grabId = id(l.griff) as SkaterSnapshot['grabId'];
    k.trickId = (k.poseVariant ?? null) as SkaterSnapshot['trickId'];
    k.crouchCharge = l.hocke; k.fakie = (l.merk & FAKIE) !== 0; k.airYawDeg = l.luftdreh;
    if (l.merk & GRIFF) k.griffPhase = l.griffPhase; else delete k.griffPhase;
    k.contactPoint = l.merk & KONTAKT ? pos : null;
    k.surface = l.merk & BODEN ? this.boden : null;
    if (l.salto > 0) {
      const d = this.salto, z = sinn(l.salto) * (l.merk & GEGEN ? -1 : 1);
      d.id = SALTOS[l.salto - 1]!; d.phase = l.saltoPhase; d.ueber = l.salto <= 2 ? z : 0; d.rolle = l.salto > 2 ? z : 0;
      k.salto = d;
    } else k.salto = null;
    if (l.grind > 0 && l.schiene > 0) {
      this.schiene.type = id(l.grind) as typeof this.schiene.type; this.schiene.railKind = SCHIENEN[l.schiene - 1]!;
      k.grind = this.schiene;
    } else k.grind = null;
    if (k.pose === 'bail' || k.pose === 'getup') { this.sturz.phase = k.pose === 'bail' ? 'tumble' : 'getup'; this.sturz.t = l.phase; k.bail = this.sturz; } else k.bail = null;
    if (l.merk & VERDECKT) s.reise = this.reise; else delete s.reise;
    return this.stand;
  }
}
