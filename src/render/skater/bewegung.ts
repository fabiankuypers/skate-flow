/**
 * src/render/skater/bewegung.ts: Übergänge, Gewicht und Trägheit. Das Ziel kommt je Bild frisch aus haltung.ts; beim
 * Wechsel der Haltung bleibt der Abstand zum alten Stand als Rest stehen und klingt ab (Beine schnell, Arme zuletzt).
 * Darüber liegen Federn: Landestauchung, Kurvenneigung, Armnachlauf, Vorlauf der Schultern beim Drehen.
 * Nichts hier wartet: jede neue Haltung verändert schon das erste Bild.
 */

import { Quaternion, Vector3 } from 'three';
import type { SkaterSnapshot } from '../../core/types';
import { FLAT_FLIP } from '../../data/tricks';
import { wegZwischen, zielHaltung, type Weg } from './haltung';
import { K, KANAELE, klemme, N_KANAL, spur, stufe, vektor, type Vektor } from './kanal';

const DEG = Math.PI / 180;

/** Abklingrate je Kanalgruppe (1/s). */
const RATE = new Float32Array(N_KANAL);
KANAELE.forEach((k, i) => {
  RATE[i] = /^(ff|fb|b[TNHP]|bYaw|bRoll|g[fb])/.test(k) && k !== 'bend' ? 46
    : /^(knee|hip)/.test(k) ? 32
      : /^(bend|side|twist|lean)/.test(k) ? 27
        : /^(hf|hb)/.test(k) ? 20 : 17;
});
/** Anstoß: so viel vom Rest ist schon als Geschwindigkeit unterwegs, der Wechsel zeigt sich im ersten Bild. */
const ANSTOSS = 0.75;

/** Gedämpfte Feder, unabhängig von der Bildrate (Teilschritte höchstens 1/240 s). */
class Feder {
  x = 0;
  v = 0;
  private readonly w: number;
  private readonly z: number;
  constructor(w: number, z: number) {
    this.w = w;
    this.z = z;
  }
  schritt(ziel: number, dt: number): number {
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.w * this.w * (ziel - this.x) - 2 * this.z * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  leer(): void {
    this.x = 0;
    this.v = 0;
  }
}

export interface Bewegung {
  readonly v: Vektor;
  /** Blickwinkel im Figurrahmen (rad um y, 0 = Nose). */
  blick: number;
  /** Deckneigung durch Lenken in Grad. */
  lenk: number;
  /** Weltoben im Figurrahmen. */
  readonly oben: Vector3;
  readonly luftS: number;
  /** Haltung samt Übergang, ohne Federn. */
  schritt(k: SkaterSnapshot, wurzel: Quaternion, dt: number): Vektor;
  /** Dasselbe mit Federn in out. */
  federn(k: SkaterSnapshot, out: Vektor, dt: number): Vektor;
  zurueck(): void;
}

export function createBewegung(): Bewegung {
  const ziel = vektor();
  const aus = vektor();
  const rest = new Float32Array(N_KANAL);
  const tempo = new Float32Array(N_KANAL);
  const tauch = new Feder(15.5, 0.52);
  const neig = new Feder(13, 0.85);
  const armH = new Feder(13, 0.32);
  const armT = new Feder(12, 0.4);
  const armN = new Feder(12, 0.4);
  const vorlauf = new Feder(20, 0.75);
  const blick = new Feder(15, 1);
  const last = new Feder(18, 0.9);
  const oben = new Vector3(0, 1, 0);
  const velAlt = new Vector3();
  const vel = new Vector3();
  const acc = new Vector3();
  const tmp = new Vector3();
  const inv = new Quaternion();
  const rotAlt = new Quaternion();
  const dq = new Quaternion();
  const normalAlt = new Vector3(0, 1, 0);
  let schluessel = '';
  /** Sichtbarer Weg zwischen weit entfernten Haltungen (in den Handstand und zurück). */
  let weg: Weg | null = null;
  let wegS = 0;
  const wegStart = vektor();
  const wegZiel = vektor();
  let varianteAlt: string | null = null;
  let seit = 0;
  let luftS = 0;
  let zeit = 0;
  let erst = true;
  let drehrate = 0;
  let inLuft = false;

  const m = {
    v: aus as Vektor,
    blick: 0,
    lenk: 0,
    oben,
    get luftS() {
      return luftS;
    },
    zurueck(): void {
      erst = true;
      rest.fill(0);
      tempo.fill(0);
      for (const f of [tauch, neig, armH, armT, armN, vorlauf, blick, last]) f.leer();
      schluessel = '';
      weg = null;
    },
    schritt(k: SkaterSnapshot, wurzel: Quaternion, dt: number): Vektor {
      zeit += dt;
      seit += dt;
      vel.set(k.vel.x, k.vel.y, k.vel.z);
      const s = k.stance === 'switch' ? -1 : 1;
      const luft = k.contactPoint === null;
      const sturz = k.pose === 'bail';
      inv.copy(wurzel).invert();
      oben.set(0, 1, 0).applyQuaternion(inv);
      if (k.surface) normalAlt.set(k.surface.normal.x, k.surface.normal.y, k.surface.normal.z);

      // --- Beschleunigung und Drehung im Figurrahmen
      if (erst) {
        velAlt.copy(vel);
        rotAlt.copy(wurzel);
      }
      if (dt > 0) {
        acc.copy(vel).sub(velAlt).divideScalar(dt);
        const landung = inLuft && !luft && !erst;
        if (landung && !sturz) {
          // Aufprall: Geschwindigkeit gegen die Fläche geht in die Knie.
          const n = k.surface ? normalAlt : tmp.set(0, 1, 0);
          const vn = Math.max(0, -(velAlt.dot(n) - vel.dot(n)));
          const wucht = klemme(vn, 1.1, 9.5);
          tauch.v -= wucht * 0.62;
          armH.v -= wucht * 0.9;
        }
        if (landung || acc.lengthSq() > 120 * 120) acc.set(0, 0, 0);
        acc.applyQuaternion(inv);
        velAlt.copy(vel);
        dq.copy(rotAlt).invert().multiply(wurzel);
        if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
        const rate = klemme((2 * dq.y) / dt, -16, 16);
        drehrate += (rate - drehrate) * (1 - Math.exp(-dt * 26));
        rotAlt.copy(wurzel);
      }
      luftS = luft ? (inLuft ? luftS + dt : 0) : 0;
      inLuft = luft;

      // --- Ziel aus dem Snapshot
      const variante = k.pose === 'grab' && k.grabId ? k.grabId : k.poseVariant;
      const neu = `${k.pose}|${variante ?? ''}|${k.stance}`;
      if (neu !== schluessel) seit = 0;
      const imStand = k.flipId !== null && (k.pose === 'manual' || k.pose === 'noseManual') && variante !== null && FLAT_FLIP[variante] !== undefined;
      zielHaltung({
        pose: k.pose, variant: variante, phase: k.posePhase, ...(k.griffPhase === undefined ? {} : { griff: k.griffPhase }), charge: klemme(k.crouchCharge, 0, 1), seit, luftS, steig: k.vel.y, zeit,
        obenT: oben.x * s, obenN: -oben.z, tempo: k.pose === 'walk' && k.state === 'Climb' ? Math.abs(k.vel.y) : Math.hypot(k.vel.x, k.vel.z), rueck: k.fakie,
        ...(imStand ? { dreh: k.flipPhase } : {}), ...(k.schlag === undefined ? {} : { schlag: k.schlag }), ...(k.wurf === undefined ? {} : { wurf: k.wurf }),
      }, ziel);
      // Läuft unter einem Grab noch ein Flip, warten Füße und Hand auf das Brett.
      if (k.flipId && k.pose !== 'flip' && !imStand) {
        const frei = stufe(0, 0.12, k.flipPhase) * (1 - stufe(0.78, 0.98, k.flipPhase));
        for (const c of ['ffLock', 'fbLock', 'gfW', 'gbW'] as const) ziel[K[c]] = (ziel[K[c]] as number) * (1 - frei);
        for (const c of ['ffH', 'fbH'] as const) ziel[K[c]] = (ziel[K[c]] as number) + (0.34 - (ziel[K[c]] as number)) * frei;
      }

      // --- Wechsel der Haltung: Rest merken und mit Anstoß abbauen
      if (neu !== schluessel) {
        const neuerWeg = erst || sturz || k.pose === 'getup' ? null : wegZwischen(varianteAlt, variante, ziel);
        weg = neuerWeg;
        varianteAlt = variante;
        if (neuerWeg) {
          wegS = 0;
          wegStart.set(aus);
          rest.fill(0);
          tempo.fill(0);
        } else if (!erst) {
          for (let i = 0; i < N_KANAL; i++) {
            // aus enthält noch das letzte Bild ohne Federn.
            const r = (aus[i] as number) - (ziel[i] as number);
            rest[i] = r;
            tempo[i] = -(RATE[i] as number) * ANSTOSS * r + 0.25 * (tempo[i] as number);
          }
          if (k.pose === 'grind' || k.pose === 'manual' || k.pose === 'noseManual' || k.pose === 'lip') tauch.v -= 0.7;
          if (k.pose === 'pop') {
            tauch.v += 0.9;
            armH.v += 3.2;
          }
        }
        schluessel = neu;
      }
      if (dt > 0) {
        for (let i = 0; i < N_KANAL; i++) {
          const x = rest[i] as number;
          if (x === 0 && tempo[i] === 0) continue;
          const w = RATE[i] as number;
          const j = (tempo[i] as number) + w * x;
          const e = Math.exp(-w * dt);
          rest[i] = Math.abs(x) < 1e-5 && Math.abs(j) < 1e-4 ? 0 : e * (x + j * dt);
          tempo[i] = rest[i] === 0 ? 0 : e * ((tempo[i] as number) - j * w * dt);
        }
      }
      if (weg) {
        wegS += dt;
        if (wegS >= weg.dauer) weg = null;
        else {
          wegZiel.set(ziel);
          spur(wegS / weg.dauer, [[0, wegStart], ...weg.ueber, [1, wegZiel]], ziel);
        }
      }
      for (let i = 0; i < N_KANAL; i++) aus[i] = (ziel[i] as number) + (rest[i] as number);
      erst = false;
      m.v = aus;

      // --- Blick: Fahrtrichtung im Figurrahmen, beim Drehen in der Luft voraus
      const lokal = tmp.copy(vel).applyQuaternion(inv);
      const eben = Math.hypot(lokal.x, lokal.z);
      let bl = eben > 0.8 ? Math.atan2(-lokal.x, -lokal.z) : k.fakie ? Math.PI * s : 0;
      // Der Kopf kommt über die Zehenseite, nie hintenherum.
      const mitte = -s * 60 * DEG;
      bl = mitte + (bl - mitte - Math.round((bl - mitte) / (Math.PI * 2)) * Math.PI * 2);
      if (luft && Math.abs(drehrate) > 1.5) bl = -s * 42 * DEG + Math.sign(drehrate) * 75 * DEG;
      m.blick = blick.schritt(bl, dt);

      return aus;
    },
    /** Federn obenauf; getrennt, damit sie nie in den Übergangsrest geraten. */
    federn(k: SkaterSnapshot, out: Vektor, dt: number): Vektor {
      out.set(aus);
      const s = k.stance === 'switch' ? -1 : 1;
      const luft = k.contactPoint === null;
      const rollt = !luft && !k.grind && k.pose !== 'lip' && k.pose !== 'wallplant' && k.pose !== 'bail' && k.pose !== 'getup';
      const zuFuss = k.pose === 'walk' || k.pose === 'walkJump' || k.pose === 'climb' || k.pose === 'hang' || k.pose === 'kante';
      const add = (c: keyof typeof K, w: number): void => { out[K[c]] = (out[K[c]] as number) + w; };
      // Kurve: Querbeschleunigung zur Zehenseite.
      const quer = rollt ? klemme(acc.x * s, -22, 22) : 0;
      const balance = k.pose === 'manual' || k.pose === 'noseManual';
      const n = neig.schritt(Math.atan2(quer, 17) / DEG * (balance ? 0.3 : zuFuss ? 0 : 0.48), dt);
      add('leanT', n);
      add('hipT', n * 0.0022);
      add('hipH', -Math.abs(n) * 0.0032);
      add('bend', n * 0.35);
      add('twist', Math.abs(n) * 0.35);
      add('hfO', Math.abs(n) * 0.006);
      add('hbO', Math.abs(n) * 0.007);
      add('hfU', Math.abs(n) * 0.007 - n * 0.004);
      add('hbU', Math.abs(n) * 0.008 - n * 0.003);
      m.lenk = klemme(-n * 0.42, -9, 9);
      // Druck in Senken und Quarterpipes, Entlastung über Kuppen.
      const druck = rollt && !zuFuss ? klemme(acc.y, -14, 26) : 0;
      const l = last.schritt(-druck * 0.0052, dt);
      const t = klemme(tauch.schritt(0, dt), -0.31, 0.055) + klemme(l, -0.14, 0.04);
      // Was schon tief ist, geht nicht noch einmal so tief.
      const raum = klemme(((out[K.hipH] as number) - 0.40) / 0.36, 0.12, 1.1);
      const d = t * raum;
      add('hipH', d);
      add('bend', -d * 92);
      add('hipPitch', -d * 30);
      add('hipT', d * 0.24);
      add('headPitch', d * 40);
      add('kneeF', -d * 26);
      add('kneeB', -d * 26);
      // Arme laufen nach.
      const g = luft ? 0 : 1;
      const ah = klemme(armH.schritt(klemme(-acc.y * 0.008, -0.2, 0.2) * g, dt), -0.55, 0.5);
      const at = klemme(armT.schritt(klemme(-acc.x * s * 0.007, -0.16, 0.16), dt), -0.3, 0.3);
      const an = klemme(armN.schritt(klemme(acc.z * 0.008, -0.2, 0.2), dt), -0.3, 0.3);
      add('hfU', ah);
      add('hbU', ah * 0.9);
      add('hfO', -an * 0.5 + Math.abs(ah) * 0.2);
      add('hbO', an * 0.5 + Math.abs(ah) * 0.2);
      add('hfF', at);
      add('hbF', at);
      // Schultern drehen voraus.
      const vo = vorlauf.schritt(klemme(drehrate * 4.6, -38, 38) * s * (k.pose === 'revert' ? 0.4 : zuFuss ? 0.35 : 1), dt);
      add('twist', vo);
      add('side', vo * 0.12);
      add('hfF', vo * 0.006);
      add('hbF', -vo * 0.006);
      return out;
    },
  };
  return m;
}
