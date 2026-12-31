/**
 * Leute mit Gelenken für alle, die in der Story laufen oder auf dem Brett mitrollen. Der Schritt kommt aus dem echten Weg:
 * Wer steht, steht. Wer rennt, hebt die Knie. Auf dem Brett stoßen sie sich ab, rollen quer und springen.
 */
import { Group } from 'three';
import type { Vec3 } from '../../core/types';
import { Form, haut, leder, weiss } from './modelle';

const winkel = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const klemm = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Zeit seit dem letzten Bild aus der Missionsuhr. 0, wenn sie steht oder zurückgesprungen ist. */
export function takt() {
  let alt = Number.NaN;
  return (t: number) => {
    const dt = t - alt;
    alt = t;
    return dt > 0 && dt < 0.5 ? Math.min(0.06, dt) : 0;
  };
}

/** Der gefahrene Weg nach Metern. Wer hier folgt, gleitet ohne Stufen und schneidet keine Ecke. */
export class Spur {
  private punkte: { x: number; y: number; z: number; m: number }[] = [];
  private jetzt = { x: 0, y: 0, z: 0, m: 0 };
  merke(p: Vec3): void {
    const l = this.punkte.at(-1),
      d = l ? Math.hypot(p.x - l.x, p.z - l.z) : 0;
    if (!l || d > 5) this.punkte = [{ x: p.x, y: p.y, z: p.z, m: 0 }];
    else if (d > 0.14) this.punkte.push({ x: p.x, y: p.y, z: p.z, m: l.m + d });
    if (this.punkte.length > 420) this.punkte.shift();
    this.jetzt = { x: p.x, y: p.y, z: p.z, m: l && d <= 5 ? l.m + d : 0 };
  }
  /** Ort so viele Meter hinter dem Fahrer, seitlich versetzt, mit Fahrtrichtung an dieser Stelle. */
  vor(meter: number, seite = 0): Vec3 & { dx: number; dz: number } {
    const m = this.jetzt.m - meter,
      a = this.punkte;
    let j = a.length - 1;
    while (j > 0 && a[j]!.m > m) j--;
    const u = a[j]!,
      v = a[j + 1] ?? this.jetzt,
      f = v.m > u.m ? klemm((m - u.m) / (v.m - u.m), 0, 1) : 0;
    // Richtung über gut einen Meter, damit der Versatz in Kurven ruhig bleibt.
    const w = a[Math.max(0, j - 5)]!,
      n = a[Math.min(a.length - 1, j + 5)]!;
    let dx = n.x - w.x,
      dz = n.z - w.z;
    const l = Math.hypot(dx, dz);
    if (l > 0.01) {
      dx /= l;
      dz /= l;
    } else dx = 1;
    return { x: u.x + (v.x - u.x) * f - dz * seite, y: u.y + (v.y - u.y) * f, z: u.z + (v.z - u.z) * f + dx * seite, dx, dz };
  }
}

export interface Lauf {
  /** Höchstes Tempo in m/s. Ohne Angabe steht er genau am Ziel. */
  readonly tempo?: number;
  readonly straff?: number;
  /** Dorthin schaut er im Stand. */
  readonly blick?: Vec3;
}
/** Weicher Verfolger: eigenes Tempo, eigener Blick. */
export class Nachlauf {
  readonly pos = { x: 0, y: 0, z: 0 };
  yaw = 0;
  v = 0;
  private da = false;
  weg(): void {
    this.da = false;
  }
  zu(z: Vec3, dt: number, a: Lauf = {}): this {
    const p = this.pos,
      x = p.x,
      zz = p.z,
      weit = Math.hypot(z.x - x, z.z - zz);
    if (!this.da || weit > 45) {
      Object.assign(p, { x: z.x, y: z.y, z: z.z });
      this.v = 0;
      if (a.blick) this.yaw = Math.atan2(z.z - a.blick.z, a.blick.x - z.x);
      this.da = true;
      return this;
    }
    if (dt <= 0) return this;
    const k = a.tempo ? Math.min(1 - Math.exp(-dt * (a.straff ?? 7)), (a.tempo * dt) / Math.max(0.001, weit)) : 1;
    p.x += (z.x - p.x) * k;
    p.z += (z.z - p.z) * k;
    p.y += (z.y - p.y) * (a.tempo ? 1 - Math.exp(-dt * 16) : 1);
    const vx = (p.x - x) / dt,
      vz = (p.z - zz) / dt,
      v = Math.hypot(vx, vz);
    this.v += (Math.min(v, 14) - this.v) * (1 - Math.exp(-dt * 10));
    const ziel = v > 0.5 ? Math.atan2(-vz, vx) : a.blick ? Math.atan2(p.z - a.blick.z, a.blick.x - p.x) : this.yaw;
    this.yaw += winkel(ziel - this.yaw) * (1 - Math.exp(-dt * 10));
    return this;
  }
}

interface Mass {
  /** +1 schaut nach +x, −1 nach −x. */
  readonly vorn: 1 | -1;
  readonly huefte: readonly [number, number];
  readonly bein: number;
  readonly dick: number;
  readonly hose: string;
  readonly unten: string;
  readonly schuh: string;
  readonly schulter: readonly [number, number];
  readonly arm: number;
  readonly aermel: string;
}
const teil = (f: Form, eltern: Group, x: number, y: number, z: number) => {
  const o = f.bau();
  o.position.set(x, y, z);
  eltern.add(o);
  return o;
};
export class Gaenger {
  readonly o = new Group();
  readonly rumpf: Group;
  readonly lauf = new Nachlauf();
  /** Alles außer dem Brett. */
  private readonly koerper = new Group();
  private readonly brett?: Group;
  private readonly beine: { huefte: Group; knie: Group }[];
  private readonly arme: Group[];
  private readonly m: Mass;
  private phase: number;
  private t: number;
  private quer = 0;
  constructor(rumpf: Group, m: Mass, brett?: Group, ph = Math.random()) {
    this.m = m;
    this.rumpf = rumpf;
    this.phase = ph * 6.28;
    this.t = ph * 5;
    this.o.scale.copy(rumpf.scale);
    rumpf.scale.setScalar(1);
    this.koerper.add(rumpf);
    this.o.add(this.koerper);
    if (brett) this.o.add((this.brett = brett));
    const h = m.bein / 2,
      v = m.vorn;
    this.beine = [-1, 1].map((d) => {
      const a = new Form(),
        b = new Form();
      a.stab(m.hose, [0, 0.04, 0], [0, -h, 0], m.dick);
      a.kugel(m.hose, 0, -h, 0, m.dick);
      b.stab(m.unten, [0, 0, 0], [0, 0.07 - h, 0], m.dick * 0.88);
      b.kugel(m.schuh, v * 0.065, 0.02 - h, 0, 0.21, 0.1, 0.13);
      const huefte = teil(a, this.koerper, 0, m.huefte[0], d * m.huefte[1]);
      return { huefte, knie: teil(b, huefte, 0, -h, 0) };
    });
    this.arme = [-1, 1].map((d) => {
      const f = new Form(),
        l = m.arm;
      f.stab(m.aermel, [0, 0, 0], [0, -l, d * 0.09], 0.11);
      f.stab(haut, [0, -l, d * 0.09], [v * l, 0.08 - l, d * 0.05], 0.083);
      f.kugel(haut, v * l, 0.08 - l, d * 0.05, 0.11);
      return teil(f, rumpf, 0, m.schulter[0], d * m.schulter[1]);
    });
  }
  /** Zum Ziel laufen, Schritt passend zum zurückgelegten Weg. */
  zu(z: Vec3, dt: number, a?: Lauf): this {
    const l = this.lauf.zu(z, dt, a);
    this.o.position.copy(l.pos);
    this.o.rotation.y = l.yaw + (this.m.vorn < 0 ? Math.PI : 0);
    this.geh(l.v, dt);
    return this;
  }
  geh(v: number, dt: number): void {
    const n = this.m.vorn,
      w = klemm((v - 0.15) / 0.7, 0, 1),
      weite = Math.min(0.95, 0.3 + 0.15 * v) * w,
      heb = klemm(0.35 + 0.28 * v, 0, 1.45) * w;
    this.t += dt;
    this.phase += ((v * dt) / (0.95 + 0.27 * v)) * 6.283;
    this.beine.forEach(({ huefte, knie }, i) => {
      const p = this.phase + i * Math.PI;
      huefte.rotation.set(0, 0, n * (weite * Math.sin(p) + 0.12 * w));
      knie.rotation.z = -n * (heb * Math.max(0, Math.cos(p)) + 0.1 * w);
      this.arme[i]!.rotation.z = -n * (weite * 0.95 * Math.sin(p) + (1 - w) * 0.35);
    });
    this.koerper.position.y = Math.abs(Math.cos(this.phase)) * 0.02 * Math.min(4, v) * w;
    this.rumpf.rotation.z = -n * (0.05 * Math.min(5, v) * w + 0.015 * Math.sin(this.t * 2.2));
    this.rumpf.rotation.x = 0.05 * Math.sin(this.phase) * w;
  }
  /** Auf dem Brett: anschieben, quer rollen, hocken, springen. luft = Höhe über dem Boden, hocke 0 bis 1. */
  rolle(v: number, dt: number, luft = 0, hocke = 0): void {
    this.t += dt;
    const n = this.m.vorn,
      runde = this.t % 4.6,
      fliegt = luft > 0.08,
      schiebt = v > 0.6 && !fliegt && hocke < 0.05 && runde < 1.5,
      s = schiebt ? Math.sin((runde / 0.75) * 6.283) : 0,
      tief = fliegt ? 0.85 : Math.max(hocke, 0.16);
    this.quer += ((schiebt ? 0.3 : 1.12) - this.quer) * (1 - Math.exp(-dt * 9));
    this.koerper.rotation.y = -n * this.quer;
    const h = this.m.bein / 2,
      a = tief * 0.95,
      b = tief * 1.75;
    // Tief in den Knien rückt die Hüfte so weit herunter, dass die Füße auf dem Brett bleiben.
    this.koerper.position.y = -h * (2 - Math.cos(a) - Math.cos(b - a)) + (fliegt ? 0.12 : 0) + 0.03;
    this.beine.forEach(({ huefte, knie }, i) => {
      const hinten = i === 0 && schiebt;
      huefte.rotation.set((i ? -1 : 1) * (schiebt ? 0.08 : 0.3), 0, n * (a + (hinten ? 0.75 * s : 0)));
      knie.rotation.z = -n * (hinten ? 0.35 + 0.9 * Math.max(0, Math.cos((runde / 0.75) * 6.283)) : b);
      this.arme[i]!.rotation.set((i ? -1 : 1) * (fliegt ? 1.15 : 0.5), 0, n * (schiebt ? (i ? 0.7 : -0.7) * s : 0.1));
    });
    this.rumpf.rotation.set(0, n * this.quer * 0.55, -n * (0.12 + tief * 0.42));
    if (this.brett) {
      this.brett.position.y = fliegt ? 0.1 : 0;
      this.brett.rotation.z = fliegt ? 0.28 * Math.cos(Math.min(1, luft) * 2.4) : 0;
    }
  }
}
export const PERSON = (c: string, hose: string): Mass => ({ vorn: 1, huefte: [0.79, 0.16], bein: 0.71, dick: 0.143, hose: leder, unten: hose, schuh: weiss, schulter: [1.24, 0.31], arm: 0.24, aermel: c });
export const GAST = (c: string): Mass => ({ vorn: -1, huefte: [0.84, 0.21], bein: 0.76, dick: 0.155, hose: leder, unten: leder, schuh: leder, schulter: [1.47, 0.4], arm: 0.31, aermel: c });
