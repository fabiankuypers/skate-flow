/** Nachgebaute Leitung und Fahrt für die Tests zu zweit. */
import { restSnapshot } from '../../src/core/mock';
import type { LevelId, SimSnapshot, SkaterSnapshot, Vec3 } from '../../src/core/types';
import { TRICK_LIST } from '../../src/data/tricks';
import type { LevelRaycaster } from '../../src/levels/lib/bvh';
import type { Weg } from '../../src/mehr/funk';
import type { Fahrt, Leitung } from '../../src/mehr/partie';

export const BASE_TRICK_IDS_PRUEFUNG = TRICK_LIST;
/** Ein ebener Boden bei y = 0, sonst nichts. */
export const EBENE: LevelRaycaster = {
  triangleCount: 2,
  raycast: (o, d, max) => { if (d.y >= -1e-6) return null; const t = -o.y / d.y; return t >= 0 && t <= max ? ({ point: { x: o.x + d.x * t, y: 0, z: o.z + d.z * t }, normal: { x: 0, y: 1, z: 0 }, distance: t } as never) : null; },
};
type S = { -readonly [K in keyof SimSnapshot]: SimSnapshot[K] };

export class TestFahrt implements Fahrt {
  readonly karte: LevelId;
  ray = EBENE;
  start = { pos: { x: 50, y: 0, z: 50 }, dir: { x: 0, y: 0, z: -1 } };
  s: S = restSnapshot('arroyo');
  umgeworfen = 0;
  runden = 0;
  constructor(karte: LevelId = 'arroyo') { this.karte = karte; }
  stand(): SimSnapshot { return this.s; }
  setzePunkte(n: number): void { this.s = { ...this.s, run: { ...this.s.run, score: n } }; }
  /** Wie der echte Fahrkern: Geschenkte und verbrannte Punkte stehen erst nach dem nächsten Schritt im Stand. */
  private offen = 0;
  punkte(n: number): void { this.offen += n; }
  schritt(): void { if (this.offen !== 0) this.setzePunkte(this.s.run.score + this.offen); this.offen = 0; }
  umwerfen(): void { this.umgeworfen++; }
  tempo_ = 1;
  tempo(f: number): void { this.tempo_ = f; }
  neueRunde(): void { this.offen = 0; this.runden++; this.setzePunkte(0); }
  stelle(pos: Vec3): void { this.figur({ pos }); }
  figur(p: Partial<SkaterSnapshot>): void { this.s = { ...this.s, skater: { ...this.s.skater, ...p } }; }
  kombo(final: number | null): void { this.s = { ...this.s, combo: final === null ? null : { elements: [], names: [], base: final, multiplier: 1, spin180s: 0, final } }; }
}

/** Leitung mit Laufzeit, Schwankung und Verlust auf dem schnellen Kanal. Der sichere Kanal ist langsamer, aber vollständig. */
export class TestLeitung implements Leitung {
  weg: Weg = 'direkt';
  still = 0;
  gehoert = 0;
  verlorenZahl = 0;
  an!: (v: DataView) => void;
  private readonly fach: { um: number; b: Uint8Array }[] = [];
  private sicherUm = 0;
  private readonly ms: number;
  private readonly schwank: number;
  private readonly verlust: number;
  private readonly wuerfel: () => number;
  constructor(ms = 40, schwank = 0, verlust = 0, wuerfel: () => number = () => 0.5) { this.ms = ms; this.schwank = schwank; this.verlust = verlust; this.wuerfel = wuerfel; }
  private rein(b: Uint8Array, um: number): void { this.fach.push({ um, b: b.slice() }); }
  sendeLage(b: Uint8Array): void { if (this.weg && this.wuerfel() >= this.verlust) this.rein(b, performance.now() + this.ms + this.wuerfel() * this.schwank); }
  sende(b: Uint8Array): void { if (!this.weg) return; this.sicherUm = Math.max(this.sicherUm, performance.now() + this.ms + (this.wuerfel() < this.verlust ? this.ms * 3 : 0)); this.rein(b, this.sicherUm); }
  takt(): void { if (this.weg) this.gehoert = performance.now(); }
  verloren(): void { this.verlorenZahl++; }
  /** Zustellen, was fällig ist. */
  trage(): void {
    const jetzt = performance.now(), da = this.fach.filter((e) => e.um <= jetzt).sort((a, b) => a.um - b.um);
    for (const e of da) { this.fach.splice(this.fach.indexOf(e), 1); if (this.weg) this.an(new DataView(e.b.buffer, 0, e.b.byteLength)); }
  }
}
