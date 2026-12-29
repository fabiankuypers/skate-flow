/**
 * src/render/fx/show.ts: die Belohnungen in der Welt. Feuerwerk und Konfetti nach großen Kombos, Lichtsäule je Buchstabe,
 * Dauerfeuerwerk im SKATE-Rausch, eine Spur am Brett, die mit der Kombo heißer wird, Wasser aus dem Hydranten.
 */
import { SCHLEUDERN } from '../../levels/schleudern';
import { Group } from 'three';
import type { SimEvent } from '../../core/events';
import type { Rng } from '../../core/rng';
import type { SimSnapshot } from '../../core/types';
import type { PostDef } from '../../levels/types';
import { RUMMEL } from '../../look/weit/rummel';
import { ParticlePool } from './particles';

type Rgb = readonly [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const BUNT = ['#ff3d5e', '#ffc52e', '#3de1ff', '#7dff3d', '#ff3dd1', '#8f7bff', '#ff7a1f'].map(hex);
const GOLD = hex('#ffd54a');
const WASSER = hex('#bfe8ff');
/** Ab so vielen Tricks wird die Kombo heißer. */
export const STUFEN = [4, 8, 14, 22] as const;
export const stufeVon = (tricks: number): number => STUFEN.filter((s) => tricks >= s).length;
const HITZE = ['#ffffff', '#ffc52e', '#ff7a1f', '#ff3dd1', '#3de1ff'].map(hex);

export class Show {
  readonly group = new Group();
  private readonly sterne = new ParticlePool({ capacity: 4096, shape: 'star', additive: true, renderOrder: 12 });
  private readonly regen = new ParticlePool({ capacity: 900, shape: 'star', additive: true, renderOrder: 12 });
  private readonly konfetti = new ParticlePool({ capacity: 1200, shape: 'sticker', additive: false, renderOrder: 13 });
  private x = 0;
  private y = 0;
  private z = 0;
  private fx = 0;
  private fz = -1;
  private spur = 0;
  private rakete = 0;
  private schauer = 0;
  private wasser = 0;
  private post: PostDef | null = null;
  quality = 1;

  private readonly rng: Rng;
  private readonly posts: readonly PostDef[];

  constructor(rng: Rng, posts: readonly PostDef[]) {
    this.rng = rng;
    this.posts = posts;
    this.group.name = 'show';
    this.group.add(this.sterne.points, this.regen.points, this.konfetti.points);
  }

  /** Storykarten feiern auch im normalen Modus mit Feuerwerk. */
  private fest = false;

  private bunt(): Rgb {
    return BUNT[this.rng.int(BUNT.length)] as Rgb;
  }

  /** Eine Rakete vor dem Fahrer: Aufstieg, dann eine Kugel aus zwei Farben. */
  private feuerwerk(inS = 0): void {
    if (RUMMEL.ruhig && !this.fest) return;
    const r = this.rng, t0 = this.sterne.clock + inS;
    const a = Math.atan2(this.fx, this.fz) + (r.next() - 0.5) * 1.7;
    const d = 34 + r.next() * 34;
    const x = this.x + Math.sin(a) * d, z = this.z + Math.cos(a) * d, h = this.y + 17 + r.next() * 17;
    const auf = 0.7;
    for (let i = 0; i < 16; i++) {
      const k = i / 16;
      this.sterne.spawn(x + (r.next() - 0.5) * 0.3, this.y + (h - this.y) * k, z, 0, 2, 0, 0.35, 0.3, 1, 0.8, 0.5, 0, t0 + auf * k);
    }
    const c1 = this.bunt(), c2 = this.bunt(), n = Math.round(150 * this.quality), v = 9 + r.next() * 5;
    for (let i = 0; i < n; i++) {
      const u = r.next() * 2 - 1, b = r.next() * Math.PI * 2, q = Math.sqrt(1 - u * u), s = v * (0.86 + r.next() * 0.14) * (i % 3 === 0 ? 0.55 : 1);
      const c = i % 3 === 0 ? c2 : c1;
      this.sterne.spawn(x, h, z, Math.cos(b) * q * s, u * s + 1.5, Math.sin(b) * q * s, 1.2 + r.next() * 0.8, 0.42 + r.next() * 0.3, c[0], c[1], c[2], 0, t0 + auf);
    }
  }

  private wurf(n: number, kraft: number): void {
    const r = this.rng, m = Math.round(n * this.quality * (RUMMEL.ruhig ? 0.35 : 1));
    for (let i = 0; i < m; i++) {
      const a = r.next() * Math.PI * 2, s = kraft * (0.3 + r.next() * 0.7), c = this.bunt();
      this.konfetti.spawn(this.x, this.y + 0.9, this.z, Math.cos(a) * s * 0.7 + this.fx * 2, kraft * (0.7 + r.next() * 0.8), Math.sin(a) * s * 0.7 + this.fz * 2,
        1.6 + r.next() * 1.2, 0.07 + r.next() * 0.07, c[0], c[1], c[2], (r.next() - 0.5) * 24, this.konfetti.clock, r.int(4));
    }
  }

  private saeule(x: number, y: number, z: number, n: number, hoch: number): void {
    const r = this.rng;
    for (let i = 0; i < Math.round(n * this.quality); i++) {
      const a = i * 0.7, h = (i / n) * hoch, d = 0.5 + 0.25 * Math.sin(i);
      this.sterne.spawn(x + Math.cos(a) * d, y - 1 + h, z + Math.sin(a) * d, Math.cos(a) * 1.4, 3 + r.next() * 4, Math.sin(a) * 1.4, 0.7 + r.next() * 0.6, 0.1 + r.next() * 0.14, GOLD[0], GOLD[1], GOLD[2], 0, this.sterne.clock + h * 0.03);
    }
  }

  onEvent(e: SimEvent): void {
    switch (e.type) {
      case 'letter':
        this.saeule(e.pos.x, e.pos.y, e.pos.z, 90, 7);
        this.wurf(30, 5);
        break;
      case 'skateComplete':
        this.saeule(e.pos.x, e.pos.y, e.pos.z, 260, 16);
        this.wurf(260, 9);
        for (let i = 0; i < 7; i++) this.feuerwerk(0.1 + i * 0.16);
        this.rakete = 1.6;
        break;
      case 'comboBanked':
        if (e.final >= 3000) this.wurf(Math.min(220, 24 + e.final / 350), 4.5 + Math.min(4, e.final / 25000));
        if (e.final >= 25000) for (let i = 0; i < Math.min(8, 1 + Math.floor(e.final / 25000)); i++) this.feuerwerk(i * 0.18);
        break;
      case 'schleuder':
        this.wurf(90, 7);
        if (this.fest) for (let i = 0; i < 4; i++) this.feuerwerk(0.35 + i * 0.4);
        break;
      case 'gap':
        this.wurf(18, 5);
        break;
      case 'goalCompleted':
        this.wurf(120, 7);
        for (let i = 0; i < 3; i++) this.feuerwerk(i * 0.25);
        break;
      case 'lipStart':
        this.post = this.posts.find((p) => p.id === e.railId) ?? null;
        break;
      case 'lipEnd':
        this.post = null;
        break;
      case 'runStart':
        this.fest = e.levelId in SCHLEUDERN;
        this.clear();
        break;
      default:
        break;
    }
  }

  update(s: SimSnapshot, dt: number, pixelScale: number, aspect: number): void {
    const k = s.skater, r = this.rng;
    this.x = k.pos.x;
    this.y = k.pos.y;
    this.z = k.pos.z;
    const l = Math.hypot(k.forward.x, k.forward.z);
    if (l > 1e-3) {
      this.fx = k.forward.x / l;
      this.fz = k.forward.z / l;
    }
    const rausch = s.rush !== undefined;
    // Die Spur: je mehr Tricks in der Kombo, desto dichter und heißer. Im Rausch bunt.
    const heiss = s.combo ? stufeVon(s.combo.multiplier) : 0;
    if ((heiss > 0 || rausch) && k.speed > 3 && k.state !== 'Bail') {
      this.spur += (rausch ? 90 : 14 + 16 * heiss) * this.quality * dt;
      while (this.spur >= 1) {
        this.spur -= 1;
        const c = rausch ? this.bunt() : (HITZE[heiss] as Rgb), b = r.next();
        this.sterne.spawn(k.pos.x - k.vel.x * dt * b + (r.next() - 0.5) * 0.3, k.pos.y + 0.05 + r.next() * 0.15, k.pos.z - k.vel.z * dt * b + (r.next() - 0.5) * 0.3,
          (r.next() - 0.5) * 0.8, 0.5 + r.next() * 1.1, (r.next() - 0.5) * 0.8, 0.45 + r.next() * 0.45, 0.05 + r.next() * 0.09, c[0], c[1], c[2]);
      }
    } else this.spur = 0;
    if (rausch) {
      this.rakete -= dt;
      if (this.rakete <= 0) {
        this.feuerwerk();
        this.rakete = 0.5 + r.next() * 0.5;
      }
      this.schauer += 26 * this.quality * dt;
      while (this.schauer >= 1) {
        this.schauer -= 1;
        const c = this.bunt();
        this.konfetti.spawn(k.pos.x + this.fx * 5 + (r.next() - 0.5) * 14, k.pos.y + 6 + r.next() * 3, k.pos.z + this.fz * 5 + (r.next() - 0.5) * 14, k.vel.x * 0.5, -0.5, k.vel.z * 0.5,
          1.8, 0.08 + r.next() * 0.06, c[0], c[1], c[2], (r.next() - 0.5) * 20, this.konfetti.clock, r.int(4));
      }
    }
    if (this.post && k.state === 'Lip') this.drehung(k.poseVariant !== 'post_stall', dt, k.pos.y);
    this.sterne.setLook(1, 2.2, 1);
    this.regen.setLook(1, 1.1, 0.8);
    this.konfetti.setLook(1, 1, 1);
    this.sterne.update(dt, 3.2, pixelScale, aspect);
    this.regen.update(dt, 13, pixelScale, aspect);
    this.konfetti.update(dt, 5.5, pixelScale, aspect);
  }

  /** Der Hydrant spritzt im Kreis, andere Pfosten sprühen bunte Funken. */
  private drehung(spin: boolean, dt: number, y: number): void {
    const nass = this.post?.kind === 'hydrant', r = this.rng;
    if (!nass && !spin) return;
    this.wasser += (spin ? 420 : 130) * this.quality * dt;
    const pool = nass ? this.regen : this.sterne;
    while (this.wasser >= 1) {
      this.wasser -= 1;
      const arm = r.int(4), a = pool.clock * (spin ? 9 : 1.2) + (arm * Math.PI) / 2 + (r.next() - 0.5) * 0.25, v = spin ? 5.5 + r.next() * 2 : 3 + r.next();
      const c = nass ? WASSER : this.bunt();
      pool.spawn(this.x + Math.cos(a) * 0.2, y - (nass ? 0.25 : 0.02), this.z + Math.sin(a) * 0.2, Math.cos(a) * v, (nass ? 5 : 2.5) + r.next() * 2, Math.sin(a) * v, nass ? 1 : 0.7, nass ? 0.1 + r.next() * 0.12 : 0.07 + r.next() * 0.08, c[0], c[1], c[2]);
    }
  }

  clear(): void {
    this.sterne.clear();
    this.regen.clear();
    this.konfetti.clear();
    this.post = null;
    this.spur = this.schauer = this.wasser = this.rakete = 0;
  }

  dispose(): void {
    this.sterne.dispose();
    this.regen.dispose();
    this.konfetti.dispose();
    this.group.clear();
  }
}
