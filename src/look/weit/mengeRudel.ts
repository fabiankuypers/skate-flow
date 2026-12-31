/**
 * src/look/weit/mengeRudel.ts: wie ein Rudel dem Fahrer hinterherjagt, ohne Bild. Jedes Mitglied läuft auf der Spur des Fahrers (der Weg war gerade noch frei).
 * Wo neben dem Fahrer Platz ist (boden), schließen die Läufer im Bogen auf und rennen im Bild mit, vor Wänden und Kanten fallen sie zurück.
 * Niemand klebt vor dem Fahrer: Jeder hat eine eigene, träge Richtung und zieht nach, wenn der Fahrer lenkt. Flieger überholen seitlich, drehen ab und kommen wieder.
 * Alle halten mindestens ABSTAND Meter, auf der Spur federt jeder seitlich in seiner Reihe und purzelt bei einem Sturz weiter, bevor er sich trollt.
 */
import { rng } from '../noise';
import { dreh, weich } from './mengeNetz';
import { RUMMEL, spurVor } from './rummel';

export const ABSTAND = 3.05;
/** Seitlicher Versatz der Läufer auf der Spur. */
export const SEITE = 1.2;
/** So viele sind bei Stufe 0 bis 4 dabei, als Anteil des ganzen Rudels. */
const ANTEIL = [0, 0.3, 0.5, 0.75, 1] as const;

export interface Stil {
  readonly max: number;
  /** Flieger: Lage neben, über und vor dem Fahrer in m je Mitglied, spaet = so viele Sekunden hängt es nach (die Kamera sitzt nur gut 3 m hinter ihm: Flieger müssen neben oder vor ihm sein, um im Bild zu bleiben); ohne = Läufer auf der Spur. */
  readonly flug?: (i: number, r: () => number) => { seite: number; hoch: number; spaet: number; vor: number };
  /** Meter je Gangzyklus, bei Läufern im lockeren Lauf (4 m/s): darüber werden die Sprünge länger, siehe gangart. */
  readonly schritt: number;
  readonly seed: number;
}

/** Zyklen je Sekunde bei Tempo v (m/s). Steigt anfangs, bleibt dann fast stehen: Wer schneller will, springt weiter, statt schneller zu zappeln. */
export const gangart = (v: number, schritt: number): number => (2.35 - 1.8 / (1 + 0.8 * v)) * (2.05 / schritt);

/** Was ein sitzender Affe gerade tut. geste: 0 nichts, 1 kratzen, 2 fressen, 4 einen Arm baumeln lassen. */
export interface Ruhe { geste: number; kraft: number; kopf: number; nick: number; hoch: number; duck: number; sitz: number; streck: number }
const RUHE: Ruhe = { geste: 0, kraft: 0, kopf: 0, nick: 0, hoch: 0, duck: 0, sitz: 1, streck: 0 };
const wuerfel = (a: number, b: number): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Meist still, Kopf in kurzen Rucken, ab und zu kratzen oder fressen, selten ein Hüpfer mit Ducken und Landen. ph = feste Zahl 0..1 des Tiers, wild 0..1. */
export function affenRuhe(t: number, ph: number, wild: number): Ruhe {
  const o = RUHE, uhr = t * (0.82 + 0.36 * ph) + ph * 97, n = Math.floor(uhr / 7), f = uhr - n * 7, w = wuerfel(n, ph), huepf = 0.07 + 0.4 * wild;
  o.geste = 0; o.kraft = 0; o.hoch = 0; o.duck = 0; o.sitz = 1; o.streck = 0;
  if (w < huepf) {
    // Anlauf 0,45 s, Flug nach der Schwerkraft, Landung federt nach
    const wie = 1 + Math.floor(wild * 2.2), T = 1.55, k = Math.floor(f / T), a = f - k * T, h = 0.16 + 0.2 * wuerfel(n + 9, ph) + 0.12 * wild, flug = Math.sqrt((8 * h) / 9.8), auf = (a - 0.45) / flug;
    if (k < wie) {
      o.hoch = auf > 0 && auf < 1 ? 4 * h * auf * (1 - auf) : 0;
      o.streck = 0.4 * weich(0, 0.25, auf) * (1 - weich(0.5, 0.95, auf));
      o.duck = auf <= 0 ? 0.9 * weich(0, 0.36, a) * (1 - weich(0.38, 0.47, a)) : auf >= 1 ? Math.exp(-(a - 0.45 - flug) * 7) * weich(0, 0.05, a - 0.45 - flug) : 0;
      o.sitz = 1 - 0.9 * weich(0.3, 0.45, a) * (1 - weich(0.45 + flug, 0.95 + flug, a));
    }
  } else if (w < huepf + (1 - huepf) * 0.55) { o.geste = w < huepf + (1 - huepf) * 0.22 ? 1 : 2; o.kraft = weich(0.5, 1.2, f) * (1 - weich(5, 5.9, f)); }
  // Der Kopf springt zum nächsten Blick und bleibt dort stehen
  const b = uhr / 2.1 + ph * 5, m = Math.floor(b), q = weich(0, 0.16, b - m), blick = (i: number): number => { const r = wuerfel(i, ph + 0.37); return r < 0.3 ? 0 : (r - 0.65) * 2.3; };
  o.kopf = (blick(m - 1) + (blick(m) - blick(m - 1)) * q) * (1 - 0.6 * o.kraft);
  o.nick = 0.12 * Math.sin(uhr * 0.5 + ph * 9) + (o.geste === 2 ? 0.2 : o.geste === 1 ? 0.12 : 0) * o.kraft;
  return o;
}

export class Glied {
  x = 0; y = -90; z = 0; yaw = 0; nick = 0; roll = 0; phase: number; ausschlag = 0; streck = 0; gross = 0; tempo = 0; steig = 0; hang = 0;
  /** Sekunden seit dem Purzeln, sonst negativ. */
  purzel = -1;
  readonly ph: number;
  readonly seite: number; readonly hoch: number; readonly spaet: number; readonly reihe: number; readonly vor: number; readonly stufe: number;
  /** 1 = Boden unter den Füßen, 0 = Sprung oder Leine: nur dann wirft das Tier einen Fleck. */
  boden = 1;
  s = 3; da = 0; hx = 0; hy = 0; hz = 0; vx = 0; vz = 0; tx = 0; ty = -90; tz = 0; salto = 9; init = false; q = 0;
  /** Eigene Richtung, folgt der des Fahrers träge. */
  kurs = 0;
  /** Läufer: 0 = hinten auf der Spur, 1 = neben dem Fahrer im Bild. */
  neben = 0;
  /** Am Seil hängen sie einzeln hintereinander: so viele m Abstand kommen dazu. */
  reihum = 0;
  /** Vierbeiner: Weg je Zyklus in m, 0 gehen bis 1 galoppieren, 1 = hat sich gesetzt, Landung federt nach (0..1). */
  weite = 0; lauf = 0;
  /** Restschwung in m/s, wenn der Fahrer anhält; 1 = muss danach erst wieder aufschließen. */
  gleit = 0; holt = 0; sitz = 0; duck = 0; stoss = 0; ruhig = 0;
  constructor(ph: number, seite: number, hoch: number, spaet: number, reihe: number, vor: number, stufe: number) { this.stufe = stufe; this.vor = vor; this.ph = ph; this.phase = ph * 6.283; this.seite = seite; this.hoch = hoch; this.spaet = spaet; this.reihe = reihe; }
}

const P = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 };

export type Platz = (vonX: number, vonY: number, vonZ: number, x: number, z: number) => number | null;

export class Rudel {
  readonly glieder: readonly Glied[];
  private readonly stil: Stil;
  private t = Number.NaN;
  private tatN = -1;
  /** War der Fahrer an dieser Stelle der Spur in der Luft? Ein Eintrag je 0,05 s wie in rummel.ts. */
  private readonly luft = new Uint8Array(220);
  /** Seitwärts erlaubt? 0 auf Leinen. */
  private readonly aufLeine: (x: number, y: number, z: number) => boolean;

  /** Bodenhöhe an einer Stelle, falls man vom Fahrer aus gerade dorthin laufen kann, sonst null. */
  private readonly platz: Platz | null;

  constructor(stil: Stil, aufLeine: (x: number, y: number, z: number) => boolean = () => false, platz: Platz | null = null) {
    const r = rng(stil.seed);
    this.platz = platz;
    this.stil = stil;
    this.aufLeine = aufLeine;
    // Läufer in Dreierreihen, versetzt; Flieger nach Vorgabe
    this.glieder = Array.from({ length: stil.max }, (_, i) => {
      const f = stil.flug?.(i, r), reihe = Math.floor(i / 3);
      return new Glied(r(), f ? f.seite : ([-0.85, 0.85, 0][i % 3]! + (r() - 0.5) * 0.3) * (reihe % 2 ? -1 : 1), f ? f.hoch : 0, f ? f.spaet : 0.12 + 0.13 * reihe, reihe, f ? f.vor : 0, i % 3);
    });
  }

  schritt(): void {
    const R = RUMMEL, neu = !(Math.abs(R.t - this.t) < 1), dt = neu ? 0 : Math.min(0.1, Math.max(0, R.t - this.t)), flug = this.stil.flug !== undefined;
    this.t = R.t;
    const soll = Math.round(this.stil.max * ANTEIL[Math.max(0, Math.min(4, Math.round(Math.max(R.stufe, R.wahn > 0.5 ? 3 : 0))))]!);
    if (neu) this.luft.fill(0);
    this.luft[Math.floor(R.t * 20) % 220] = R.luft ? 1 : 0;
    let sturz = false, freude = false;
    if (R.tat.n !== this.tatN) { if (this.tatN >= 0 && Math.abs(R.t - R.tat.t) < 1) { sturz = R.tat.art === 'sturz'; freude = R.tat.art === 'bank' || R.tat.art === 'gap'; } this.tatN = R.tat.n; }
    for (let i = 0; i < this.glieder.length; i++) {
      const g = this.glieder[i]!;
      if (neu) { g.da = i < soll ? 1 : 0; g.purzel = -1; g.init = false; g.s = g.spaet; }
      if (sturz && g.da > 0.3 && g.purzel < 0) { g.purzel = 0; g.vx = Math.sin(g.yaw) * Math.min(9, g.tempo) * 0.55; g.vz = Math.cos(g.yaw) * Math.min(9, g.tempo) * 0.55; g.hx = g.x; g.hy = g.y; g.hz = g.z; }
      if (freude) g.salto = -0.12 - 0.35 * g.ph;
      g.salto += dt;
      if (g.purzel >= 0) { this.purzeln(g, dt, flug); continue; }
      const dabei = i < soll;
      g.da += Math.max(-dt * 1.4, Math.min(dt * 1.8, (dabei ? 1 : 0) - g.da));
      if (g.da <= 0) { g.gross = 0; g.init = false; g.neben = 0; g.s = g.spaet + 0.5; continue; }
      this.folgen(g, dt, flug);
    }
  }

  private folgen(g: Glied, dt: number, flug: boolean): void {
    const R = RUMMEL, kurs = Math.atan2(R.dx, R.dz);
    g.kurs = g.init ? g.kurs + dreh(kurs - g.kurs) * (1 - Math.exp(-dt * (flug ? 1 + 0.7 * g.ph : 1.5 + 0.5 * g.ph))) : kurs;
    const ex = Math.sin(g.kurs), ez = Math.cos(g.kurs), min = flug ? ABSTAND + 0.3 : ABSTAND + 0.35 + g.reihe * 1.15 + g.stufe * 0.36 + g.ph * 0.2 + g.reihum;
    let gx = 0, gy = 0, gz = 0, ok = false;
    if (flug) {
      // Eigene Runde neben dem Fahrer: von hinten vorbeiziehen, außen und oben abdrehen, zurückfallen. Vorn ist jeder weit außen, geradeaus bleibt frei.
      spurVor(g.spaet, P);
      const t = R.t, a = (t / (9 + 5 * g.ph) + g.ph * 7.3) * 6.2832, weg = 1 + Math.sin(a), s = Math.sign(g.seite) * (Math.abs(g.seite) + 2.4 * weg + 0.3 * Math.sin(t * 0.7 + g.ph * 20)), v = g.vor * 0.25 + 6.4 * Math.cos(a) + Math.min(24, R.tempo) / (5 + 3 * g.ph);
      gx = P.x - ez * s + ex * v; gz = P.z + ex * s + ez * v; gy = P.y + g.hoch + 0.7 * weg + 0.35 * Math.sin(t * 1.3 + g.ph * 12);
      ok = true;
    } else {
      // Erste Stelle der Spur, die weit genug weg ist
      g.reihum += Math.max(-dt * 2.5, Math.min(dt * 2.5, (g.hang > 0.5 ? g.reihe * 2.3 + g.stufe * 0.8 : 0) - g.reihum));
      const auf = g.spaet + 0.1 * Math.sin(R.t * 0.6 + g.ph * 20);
      for (let s = Math.max(0.05, auf); s < 9.8; s += 0.05) { spurVor(s, P); if (Math.hypot(P.x - R.x, P.y - R.y, P.z - R.z) >= min) { g.s = g.init ? g.s + Math.max(-dt * 2.5, Math.min(dt * 4, s - g.s)) : s; ok = true; break; } }
      if (ok) {
        spurVor(g.s, P); spurVor(g.s + 0.12, Q);
        gx = P.x; gy = P.y; gz = P.z;
        g.boden += ((this.luft[(Math.floor((R.t - g.s) * 20) % 220 + 220) % 220] || g.hang > 0.3 ? 0 : 1) - g.boden) * (1 - Math.exp(-dt * 18));
        const dx = P.x - Q.x, dz = P.z - Q.z, l = Math.hypot(dx, dz), leine = this.aufLeine(P.x, P.y, P.z), q = leine ? 0 : Math.max(0.12 - SEITE, Math.min(SEITE - 0.12, g.seite + 0.22 * Math.sin(R.t * 0.9 + g.ph * 17)));
        g.hang += ((leine ? 1 : 0) - g.hang) * (1 - Math.exp(-dt * 14));
        g.q = g.init ? g.q + (q - g.q) * (1 - Math.exp(-dt * 7)) : q;
        const yx = l > 0.05 ? dx / l : Math.sin(g.yaw), yz = l > 0.05 ? dz / l : Math.cos(g.yaw);
        gx -= yz * g.q; gz += yx * g.q;
        if (this.platz && !leine) {
          // Aufschließen auf einem Bogen um den Fahrer: nur so weit, wie dort Boden ist
          const seite = (g.stufe === 0 || (g.stufe === 2 && g.reihe % 2) ? -1 : 1) * (3.3 + 0.55 * g.reihe + 0.5 * g.ph), vorn = 0.2 + 0.5 * g.reihe + 2.4 * Math.sin(R.t * 0.45 + g.ph * 23), rad = Math.hypot(seite, vorn), ende = Math.atan2(seite, vorn);
          const ort = (w: number): number | null => {
            const a = Math.sign(seite) * Math.PI * (1 - w) + ende * w, r = min + (rad - min) * w, c = Math.cos(a) * r, q2 = Math.sin(a) * r;
            Q.x = R.x + ex * c - ez * q2; Q.z = R.z + ez * c + ex * q2;
            return this.platz!(R.x, R.y, R.z, Q.x, Q.z);
          };
          const w = Math.min(1, g.neben + dt * 0.75), y = R.tempo > 3 ? ort(w) : null;
          if (y !== null) { g.neben = w; const m = Math.min(1, w * 5); gx += (Q.x - gx) * m; gz += (Q.z - gz) * m; gy += (y - gy) * m; g.boden += (1 - g.boden) * m; }
          else {
            g.neben = Math.max(0, g.neben - dt * 3.5);
            const y2 = g.neben > 0 ? ort(g.neben) : null;
            if (y2 !== null) { const m = Math.min(1, g.neben * 5); gx += (Q.x - gx) * m; gz += (Q.z - gz) * m; gy += (y2 - gy) * m; }
          }
        } else g.neben = 0;
      } else if (g.init) { gx = g.x; gy = g.y; gz = g.z; ok = true; }
    }
    // Hält der Fahrer an, laufen sie an Ort und Stelle aus und warten dort. Fährt er weiter, holen sie mit begrenztem Tempo auf.
    let wartet = false;
    if (this.platz && g.init && R.tempo < 2.5 && g.hang < 0.1 && g.boden > 0.5) {
      const w = Math.hypot(g.x - R.x, g.y - R.y, g.z - R.z);
      if (w > ABSTAND + 0.2 && w < 11) {
        g.gleit *= Math.exp(-dt * 3.2);
        gx = g.x; gy = g.y; gz = g.z; g.holt = 1; wartet = true;
        if (g.gleit > 0.25) {
          const nx = g.x + Math.sin(g.yaw) * g.gleit * dt, nz = g.z + Math.cos(g.yaw) * g.gleit * dt, h = this.platz(g.x, g.y, g.z, nx, nz);
          if (h !== null && Math.abs(h - g.y) < 0.4 && Math.hypot(nx - R.x, g.y - R.y, nz - R.z) > ABSTAND + 0.4) { gx = nx; gz = nz; gy = h; } else g.gleit = 0;
        }
        ok = true;
      }
    } else g.gleit = g.tempo;
    if (!ok) { g.gross = 0; return; }
    if (!g.init) { g.x = gx; g.y = gy; g.z = gz; g.init = true; g.yaw = Math.atan2(R.dx, R.dz); }
    const vor = { x: g.x, y: g.y, z: g.z }, weit = Math.hypot(gx - g.x, gy - g.y, gz - g.z), k = weit > 14 ? 1 : flug ? 1 - Math.exp(-dt * (5 + 3 * g.ph)) : 1 - Math.exp(-dt * (26 - 14 * g.neben));
    if (weit > 14) { g.da = Math.min(g.da, 0.05); g.holt = 0; }
    if (g.holt > 0 && !wartet && weit < 0.6) g.holt = 0;
    // Kein Tier schießt quer durchs Bild: Aufschließen geht nur etwas schneller, als der Fahrer fährt, Ausweichen vor Wänden zügiger
    const hoechst = g.holt > 0 ? R.tempo * 1.25 + 3 : R.tempo * 1.1 + (g.neben > 0 ? 6 : 13), k2 = wartet ? 1 : this.platz && weit <= 14 ? Math.min(k, (hoechst * dt) / Math.max(0.01, weit)) : k;
    g.x += (gx - g.x) * k2; g.y += (gy - g.y) * k2; g.z += (gz - g.z) * k2;
    if (dt > 1e-4 && weit <= 14) {
      const vx = (g.x - vor.x) / dt, vz = (g.z - vor.z) / dt, vy = (g.y - vor.y) / dt, v = Math.hypot(vx, vz), gl = 1 - Math.exp(-dt * (flug ? 8 : 14));
      g.tempo += (v - g.tempo) * gl; g.steig += (vy - g.steig) * gl;
      const ziel = v > 0.7 ? Math.atan2(vx, vz) : Math.atan2(R.x - g.x, R.z - g.z), a = dreh(ziel - g.yaw), w = a * (1 - Math.exp(-dt * (v > 0.7 || flug ? 9 : 3)));
      g.yaw += w;
      g.roll += ((flug ? -1 : -0.35) * Math.max(-0.8, Math.min(0.8, (w / dt) * 0.3)) - g.roll) * (1 - Math.exp(-dt * 6));
      g.nick += (-Math.atan2(g.steig, Math.max(3, g.tempo)) * (flug ? 0.5 : 0.75) - g.nick) * (1 - Math.exp(-dt * 10));
      if (flug) g.phase += (g.tempo / this.stil.schritt) * 6.283 * dt * (0.92 + 0.16 * g.ph) + dt * 1.5; else this.gehen(g, dt);
    }
    g.ausschlag = Math.min(1, 0.12 + g.tempo / 9);
    g.gross = weich(0, 1, g.da);
    this.schutz(g);
  }

  /** Gangphase aus dem echten Weg: Weite mal Zyklen je Sekunde ist immer genau das Tempo, dann rutscht kein Fuß. */
  private gehen(g: Glied, dt: number): void {
    const v = Math.hypot(g.tempo, g.steig * g.boden), f = gangart(v, this.stil.schritt) * (0.94 + 0.12 * g.ph), glatt = (k: number): number => 1 - Math.exp(-dt * k), luft = (1 - g.boden) * (1 - g.hang) * weich(1, 4, g.tempo);
    // Am Seil zählt das Pendel: ein Griffpaar in 1,2 bis 1,55 s, egal wie schnell das Seil vorbeizieht. In der Luft ruhen die Beine fast.
    const takt = f * (1 - g.hang) * (1 - 0.8 * g.streck) + g.hang / (1.2 + 0.35 * g.ph);
    g.phase += takt * 6.2832 * dt;
    g.weite = v / f;
    g.lauf += (weich(1.5, 3.4, v) - g.lauf) * glatt(5);
    const vorher = g.streck;
    g.streck += (luft - g.streck) * glatt(luft > g.streck ? 12 : 16);
    // Aufkommen nach einem Sprung: tief in die Beine, dann wieder hoch
    if (vorher > 0.45 && g.streck <= 0.45) g.stoss = Math.min(1, 0.4 + Math.abs(g.steig) * 0.1);
    g.stoss *= Math.exp(-dt * 5);
    g.duck += (g.stoss - g.duck) * glatt(24);
    // Wer eine Weile steht, setzt sich hin
    g.ruhig = g.tempo < 0.4 && g.hang < 0.1 ? g.ruhig + dt : 0;
    g.sitz += ((g.ruhig > 0.8 + g.ph * 1.6 ? 1 : 0) - g.sitz) * glatt(g.ruhig > 0 ? 3 : 7);
  }

  /** Überschlag, liegen bleiben, umschauen, abziehen. */
  private purzeln(g: Glied, dt: number, flug: boolean): void {
    g.purzel += dt;
    // Jeder stolpert etwas später und verschieden schnell, manche schlagen zweimal um
    const p = Math.max(0, g.purzel - 0.3 * ((g.ph * 7.3) % 1)) * (0.82 + 0.4 * g.ph), dreher = flug || g.ph < 0.45 ? 1 : 2, br = Math.exp(-dt * 1.6);
    g.vx *= br; g.vz *= br;
    // Sie rutschen auf ihrer Bahn aus, aber nie über den Ort hinaus, an dem der Fahrer liegt
    const nx = g.x + g.vx * dt, nz = g.z + g.vz * dt;
    if (Math.hypot(nx - RUMMEL.x, g.y - RUMMEL.y, nz - RUMMEL.z) > ABSTAND + 0.3 && Math.hypot(nx - g.hx, nz - g.hz) < (flug ? 4 : 1.5)) { g.x = nx; g.z = nz; }
    const u = weich(0, 1.05, p);
    g.y = g.hy + (flug ? -0.5 * Math.sin(Math.min(1, p / 1.1) * 3.14) : 0.42 * Math.abs(Math.sin(Math.min(1, p / 1.05) * 6.283)) * (1 - 0.5 * u) + 0.22 * Math.abs(Math.sin(u * 6.283 * dreher)));
    g.nick = u * 6.283 * dreher; g.roll = Math.sin(u * 6.283) * 0.7 * (g.ph > 0.5 ? 1 : -1);
    g.streck = 0.5 * Math.sin(u * 3.14); g.tempo *= br;
    if (p > 1.05) { g.nick = 0; g.roll = 0.22 * Math.sin((p - 1.05) * 22) * Math.exp(-(p - 1.05) * 4); g.ausschlag = 0.12; }
    if (p > 1.9) { g.yaw += dt * 5 * (1 - weich(2.4, 2.6, p)) * (g.ph > 0.5 ? 1 : -1); g.ausschlag = 0.5; g.phase += dt * 6; }
    g.phase += dt * 3; g.weite = p > 1.9 ? 0.5 : 0.12; g.lauf *= br; g.sitz = 0; g.duck *= br; g.stoss = 0; g.ruhig = 0;
    g.gross = 1 - weich(2.5, 3.1, p);
    this.schutz(g);
    if (p > 3.1) { g.purzel = -1; g.da = 0; g.init = false; g.neben = 0; g.holt = 0; g.gross = 0; g.nick = 0; g.roll = 0; }
  }

  /** Harte Zusage: Wer dem Fahrer zu nahe käme (er dreht um und fährt zurück), ist weg. */
  private schutz(g: Glied): void {
    const w = Math.hypot(g.x - RUMMEL.x, g.y - RUMMEL.y, g.z - RUMMEL.z);
    if (w < ABSTAND) { g.gross = 0; g.da = 0; } else g.gross *= weich(ABSTAND - 0.25, ABSTAND + 0.3, w);
  }

  /** Vorwärtsrolle nach einer gebankten Kombo: 0..1..0 Höhe und Drehwinkel. */
  salto(g: Glied): { hoch: number; winkel: number } {
    const a = g.salto / 0.62;
    SALTO.hoch = a > 0 && a < 1 ? 4 * a * (1 - a) * 0.75 : 0; SALTO.winkel = a > 0 && a < 1 ? weich(0, 1, a) * 6.283 : 0;
    return SALTO;
  }
}
const SALTO = { hoch: 0, winkel: 0 };

/** Liegt ein Punkt auf einer Leine oder Schiene? Punkte alle 0,5 m in 2-m-Zellen. */
export function leinenSucher(rails: readonly { readonly kind: string; readonly points: readonly { readonly x: number; readonly y: number; readonly z: number }[] }[]): (x: number, y: number, z: number) => boolean {
  const zelle = new Map<number, number[]>(), key = (x: number, z: number): number => (Math.floor(x / 2) + 500) * 2000 + Math.floor(z / 2) + 500;
  for (const r of rails) for (let i = 0; i + 1 < r.points.length; i++) {
    const a = r.points[i]!, b = r.points[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.5));
    for (let j = 0; j <= n; j++) { const x = a.x + ((b.x - a.x) * j) / n, y = a.y + ((b.y - a.y) * j) / n, z = a.z + ((b.z - a.z) * j) / n, k = key(x, z); (zelle.get(k) ?? zelle.set(k, []).get(k)!).push(x, y, z); }
  }
  return (x, y, z) => {
    for (const ex of [-0.45, 0.45]) for (const ez of [-0.45, 0.45]) { const l = zelle.get(key(x + ex, z + ez)); if (l) for (let i = 0; i < l.length; i += 3) if (Math.abs(l[i + 1]! - y) < 0.45 && Math.hypot(l[i]! - x, l[i + 2]! - z) < 0.42) return true; }
    return false;
  };
}
