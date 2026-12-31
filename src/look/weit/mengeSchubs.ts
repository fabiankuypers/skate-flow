/**
 * src/look/weit/mengeSchubs.ts: wen der Fahrer umfährt, den schubst er aus dem Weg. Ohne Bild und ohne three, rechnet nur Lage und Laune.
 * Ablauf: Er dreht sich im Kreis und stolpert zur Seite, schüttelt die Faust und schimpft, beruhigt sich und geht zurück an seinen Platz.
 * Landet der Fahrer in der Nähe eine Kombo, ist sofort alles vergeben. Stürzt er, lacht der Geschubste ihn aus und ist quitt. Wer schlau ist,
 * springt beim nächsten Mal rechtzeitig zur Seite. Schlägt er zu Fuß mit dem Brett zu, trifft es alle vor ihm auf einmal. Gestellt wird sich nur auf Boden, den es gibt (boden), sonst bleibt es beim Drehen.
 */
import { TUNING } from '../../core/tuning';
import type { Rempler, Rummel } from './rummel';

/** Bodenhöhe an (x, z), falls man vom ersten Punkt aus gerade dorthin kommt, sonst null. */
export type Boden = (vx: number, vy: number, vz: number, x: number, z: number) => number | null;
export interface Fussgaenger { readonly x: number; readonly y: number; readonly z: number; readonly ph: number; readonly art?: Rempler['wer'] }

/** Berührung: Abstand der Mitten in m, waagerecht. */
export const TREFFER_M = 0.85;
/** Rechtzeitig zur Seite: so viele Sekunden vor der Berührung. */
const SCHLAU_S = 0.42;
const TEMPO_MIN = 0.8, HEIMWEG_MS = 1.35, HOERWEITE = 34, SAUER_S = [2.3, 1.7] as const;
/** Bilder der Sprechblase. */
export const BLASE = { keine: -1, hey: 0, fluch: 1, wolke: 2, herz: 3, haha: 4, puh: 5 } as const;
type Phase = 'ruhe' | 'flug' | 'sauer' | 'froh' | 'heim';

export class Geschubst {
  phase: Phase = 'ruhe';
  /** Versatz zum eigenen Platz in m; dy enthält den Hüpfer. */
  dx = 0; dy = 0; dz = 0;
  /** Zusätzliche Drehung um die Hochachse, seitliches Schwanken (beides rad). */
  spin = 0; kipp = 0;
  /** 2 = rudert mit den Armen, 1 = schimpft, 0 = gut gelaunt. */
  laune = 0;
  /** 0..1: geht gerade; dahin schaut er dabei. */
  geht = 0; heim = 0;
  blase: number = BLASE.keine;
  blaseAlter = 0;
  /** Sekunden seit Beginn der Phase, seit dem Schubs. */
  a = 0; seit = 99;
  /** Wurde in diesem Schritt geschubst. */
  gestossen = false;
  /** Freut sich in diesem Schritt (für den Jubel im Publikum). */
  freut = false;
  schlau = false;
  hoch = 0;
  vonX = 0; vonY = 0; vonZ = 0; nachX = 0; nachY = 0; nachZ = 0; kraft = 0; drehung = 0; flugS = 0.5; sauerS = 3; gesagt = false; seite = 1; weicht = false; angestossen = false;
}

export class Schubser {
  readonly wer: readonly Geschubst[];
  /** Jemand ist gerade nicht an seinem Platz. */
  rege = false;
  private readonly orte: readonly Fussgaenger[];
  private readonly boden: Boden;
  private x = Number.NaN; private y = 0; private z = 0; private t = Number.NaN; private tatN = -1; private hiebN = -1;

  constructor(orte: readonly Fussgaenger[], boden: Boden) {
    this.orte = orte;
    this.boden = boden;
    this.wer = orte.map(() => new Geschubst());
  }

  schritt(R: Rummel): void {
    const neu = !(Math.abs(R.t - this.t) < 1), dt = neu ? 0 : Math.min(0.1, Math.max(0, R.t - this.t));
    this.t = R.t;
    if (neu) { for (const g of this.wer) Object.assign(g, new Geschubst()); this.tatN = R.tat.n; this.hiebN = R.hieb.n; }
    const vx = R.x - this.x, vz = R.z - this.z, weg = Math.hypot(vx, R.y - this.y, vz), faehrt = !neu && weg < 4 && R.tempo > TEMPO_MIN && !R.probe;
    // Eine gelungene Tat versöhnt, ein Sturz bringt sie zum Lachen
    let gut = false, sturz = false;
    if (R.tat.n !== this.tatN) { gut = (R.tat.art === 'bank' || R.tat.art === 'gap') && R.tat.kraft > 0.05; sturz = R.tat.art === 'sturz'; this.tatN = R.tat.n; }
    const hieb = R.hieb.n !== this.hiebN && !R.probe;
    this.hiebN = R.hieb.n;
    this.rege = false;
    for (let i = 0; i < this.orte.length; i++) {
      const p = this.orte[i]!, g = this.wer[i]!;
      g.freut = g.gestossen = false;
      if (faehrt && (g.phase === 'ruhe' || g.phase === 'heim' || g.phase === 'froh' || (g.phase === 'sauer' && g.seit > 1.1))) this.pruefe(p, g, R, vx, vz, dt);
      if (hieb && g.phase !== 'flug') this.hiebe(p, g, R);
      if (g.phase === 'ruhe') continue;
      this.rege = true;
      g.seit += dt; g.a += dt; g.blaseAlter += dt;
      if (g.phase === 'sauer' && (gut || sturz) && Math.hypot(R.x - p.x, R.y - p.y, R.z - p.z) < 60) this.beruhige(p, g, R, sturz ? 'lacht' : 'versoehnt');
      this.bewege(p, g, R, dt, i);
    }
    this.x = R.x; this.y = R.y; this.z = R.z;
  }

  private pruefe(p: Fussgaenger, g: Geschubst, R: Rummel, vx: number, vz: number, dt: number): void {
    const px = p.x + g.dx, py = p.y + g.dy, pz = p.z + g.dz;
    if (R.y > py + 1.7 || R.y + 1.6 < py) return;
    // Nächster Punkt auf dem Weg seit dem letzten Bild: Bei vollem Tempo springt der Fahrer sonst über Leute hinweg
    const l2 = vx * vx + vz * vz, q = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - this.x) * vx + (pz - this.z) * vz) / l2)) : 1;
    const ex = px - (this.x + vx * q), ez = pz - (this.z + vz * q), l = Math.sqrt(l2), fx = l > 1e-4 ? vx / l : R.dx, fz = l > 1e-4 ? vz / l : R.dz;
    if (Math.hypot(ex, ez) < TREFFER_M) { this.stosse(p, g, R, ex * -fz + ez * fx, fx, fz, Math.min(1, 0.25 + R.tempo / 18), false); return; }
    if (!g.schlau || g.phase !== 'ruhe' || dt <= 0 || R.luft) return;
    const rx = px - R.x, rz = pz - R.z, vorn = rx * fx + rz * fz, quer = rx * -fz + rz * fx;
    if (vorn > 0 && vorn < R.tempo * SCHLAU_S + TREFFER_M && Math.abs(quer) < TREFFER_M) this.stosse(p, g, R, quer, fx, fz, 0.2, true);
  }

  /** Steht er im Schwung des Bretts? Es kommt von rechts, also fliegt er mit voller Wucht nach vorn und links davon. */
  private hiebe(p: Fussgaenger, g: Geschubst, R: Rummel): void {
    const h = R.hieb, dx = p.x + g.dx - h.x, dz = p.z + g.dz - h.z, d = Math.hypot(dx, dz);
    if (d > TUNING.F_SCHLAG_M || Math.abs(p.y + g.dy - g.hoch - h.y) > 1.2) return;
    if (d > 0.4 && dx * h.dx + dz * h.dz < d * Math.cos((TUNING.F_SCHLAG_GRAD * Math.PI) / 180)) return;
    // Quer zur Richtung (fx, fz) = rechts neben ihm heißt „links“ genau weg vom Schläger.
    this.stosse(p, g, R, 1, h.dz, -h.dx, 1, false);
  }

  /** quer: auf welcher Seite der Fahrt er steht (plus = rechts von (fx, fz)). */
  private stosse(p: Fussgaenger, g: Geschubst, R: Rummel, quer: number, fx: number, fz: number, kraft: number, weicht: boolean): void {
    const hier = { x: p.x + g.dx, y: p.y + g.dy - g.hoch, z: p.z + g.dz }, s = Math.abs(quer) > 0.04 ? Math.sign(quer) : p.ph > 0.5 ? 1 : -1, weit = weicht ? 1.5 : 1.35 + 0.95 * kraft;
    let nach: { x: number; y: number; z: number } | null = null, seite = s;
    // Erst schräg nach vorn auf seine Seite, sonst kürzer, sonst auf die andere
    for (const [e, w, v] of [[s, weit, 0.5], [s, weit * 0.65, 0.2], [-s, weit * 1.15, 0.5], [-s, weit * 0.8, 0], [s, 0.45, 0]] as const) {
      const l = Math.hypot(1, v), x = hier.x + ((-fz * e + fx * v) / l) * w, z = hier.z + ((fx * e + fz * v) / l) * w, y = this.boden(hier.x, hier.y, hier.z, x, z);
      if (y === null || Math.abs(y - hier.y) > 0.45) continue;
      nach = { x, y, z }; seite = e;
      break;
    }
    const zu = nach ?? hier;
    Object.assign(g, {
      phase: 'flug', gestossen: true, a: 0, seit: 0, kraft, weicht, seite, gesagt: false, angestossen: false, vonX: hier.x - p.x, vonY: hier.y - p.y, vonZ: hier.z - p.z, nachX: zu.x - p.x, nachY: zu.y - p.y, nachZ: zu.z - p.z,
      drehung: weicht ? 0 : -seite * Math.PI * 2 * (kraft > 0.75 ? 2 : 1), flugS: weicht ? 0.36 : 0.5 + 0.28 * kraft, sauerS: SAUER_S[0] + SAUER_S[1] * p.ph, geht: 0,
      blase: weicht ? BLASE.keine : BLASE.hey, blaseAlter: 0, schlau: g.schlau || p.ph < 0.45,
    });
    this.sag(p, g, R, weicht ? 'weicht' : 'schubs');
  }

  private bewege(p: Fussgaenger, g: Geschubst, R: Rummel, dt: number, nr: number): void {
    if (g.phase === 'flug') {
      const q = Math.min(1, g.a / g.flugS), e = 1 - (1 - q) ** 2;
      g.hoch = 4 * (0.16 + 0.3 * g.kraft) * q * (1 - q);
      g.dx = g.vonX + (g.nachX - g.vonX) * e; g.dz = g.vonZ + (g.nachZ - g.vonZ) * e; g.dy = g.vonY + (g.nachY - g.vonY) * e + g.hoch;
      g.spin = g.drehung * e; g.kipp = -g.seite * 0.3 * Math.sin(q * Math.PI); g.laune = g.weicht ? 0 : 2;
      if (q < 1) return;
      g.hoch = 0; g.spin = 0;
      if (g.weicht) { this.beruhige(p, g, R, 'weicht'); return; }
      if (!g.angestossen) this.weiter(nr, R);
      g.phase = 'sauer'; g.a = 0; g.blase = (p.ph * 7.7) % 1 > 0.5 ? BLASE.fluch : BLASE.wolke; g.blaseAlter = -0.35;
    } else if (g.phase === 'sauer') {
      // Noch schwindlig, dann stampft er mit
      g.kipp = 0.26 * Math.sin(g.a * 11) * Math.exp(-g.a * 3.4);
      g.laune = 1 + Math.max(0, 1 - g.a / 0.4);
      g.hoch = g.a > 0.7 ? 0.06 * Math.max(0, Math.sin(g.a * 12)) : 0;
      g.dy = g.nachY + g.hoch;
      if (!g.gesagt && g.a > 0.3 + 0.3 * p.ph) { g.gesagt = true; this.sag(p, g, R, 'schimpf'); }
      if (g.a > g.sauerS) this.beruhige(p, g, R, 'versoehnt');
    } else if (g.phase === 'froh') {
      g.kipp *= Math.exp(-dt * 8); g.laune = Math.max(0, g.laune - dt * 3); g.hoch = 0; g.dy = g.nachY;
      // Zurück erst, wenn der Fahrer dort nicht mehr steht
      if (g.a > 1.7 && Math.hypot(R.x - p.x, R.y - p.y, R.z - p.z) > 2.6) { g.phase = 'heim'; g.a = 0; g.blase = BLASE.keine; }
    } else {
      const l = Math.hypot(g.dx, g.dz), s = HEIMWEG_MS * dt;
      g.laune = 0; g.kipp = 0; g.hoch = 0;
      g.heim = l > 0.02 ? Math.atan2(-g.dx, -g.dz) : g.heim;
      g.geht += ((l > 0.25 ? 1 : 0) - g.geht) * (1 - Math.exp(-dt * 8));
      if (l <= s) { g.dx = g.dz = g.dy = 0; if (g.geht < 0.04) { g.geht = 0; g.phase = 'ruhe'; } return; }
      g.dx -= (g.dx / l) * s; g.dz -= (g.dz / l) * s; g.dy *= (l - s) / l;
    }
  }

  private beruhige(p: Fussgaenger, g: Geschubst, R: Rummel, wie: 'versoehnt' | 'lacht' | 'weicht'): void {
    g.phase = 'froh'; g.a = 0; g.freut = true;
    g.blase = wie === 'lacht' ? BLASE.haha : wie === 'weicht' ? BLASE.puh : BLASE.herz; g.blaseAlter = 0;
    if (wie !== 'weicht') this.sag(p, g, R, wie);
  }

  /** Wer in einem Grüppchen landet, rempelt den Nächsten an. Der stolpert auch, aber die Kette endet dort. */
  private weiter(nr: number, R: Rummel): void {
    const a = this.orte[nr]!, g = this.wer[nr]!, x = a.x + g.dx, z = a.z + g.dz;
    for (let i = 0; i < this.orte.length; i++) {
      const p = this.orte[i]!, h = this.wer[i]!, dx = p.x + h.dx - x, dz = p.z + h.dz - z, l = Math.hypot(dx, dz);
      if (i === nr || h.phase !== 'ruhe' || l > 0.62 || Math.abs(p.y - a.y - g.dy) > 0.5) continue;
      const fx = l > 0.01 ? dx / l : 1, fz = l > 0.01 ? dz / l : 0;
      // Als käme der Stoß von der Seite: quer dazu weicht er genau vom Ersten weg
      this.stosse(p, h, R, 1, fz, -fx, 0.12, false);
      h.angestossen = true;
      return;
    }
  }

  private sag(p: Fussgaenger, g: Geschubst, R: Rummel, was: Rempler['was']): void {
    if (Math.hypot(R.x - p.x, R.y - p.y, R.z - p.z) > HOERWEITE || R.rempler.length > 11) return;
    R.rempler.push({ was, wer: p.art ?? 'mensch', x: p.x + g.dx, y: p.y + g.dy, z: p.z + g.dz, kraft: g.kraft, stimme: p.ph });
  }
}
