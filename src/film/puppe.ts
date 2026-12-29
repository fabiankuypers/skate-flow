/**
 * src/film/puppe.ts: eine Figur in den Filmszenen. Steht, geht, dreht sich, sieht jemanden an, gestikuliert, hält Dinge und spricht.
 * Alle Bewegungen sind gerechnet: Beine und Arme mit Zwei-Knochen-Rechnung wie bei der Spielfigur (render/skater/loeser.ts), Kopf und Augen
 * folgen einem Blickziel, der Mund den Lautzeiten der Aufnahme. Figurrahmen: Blick nach -z, +x rechts der Figur, y oben, Boden y = 0.
 */
import { Bone, Matrix4, Object3D, Quaternion, Skeleton, Vector3, type SkinnedMesh } from 'three';
import { armGlied, basis, beinGlied, fingerListe, type Finger, type Glied, type Lage, type Seite, type Skelett } from '../render/skater/loeser';
import { GELENKE, KNOCHEN, type Knochen } from '../render/skater/masse';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const klemme = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const weich = (t: number): number => { const u = klemme(t, 0, 1); return u * u * (3 - 2 * u); };
const misch = (a: number, b: number, t: number): number => a + (b - a) * t;
const winkel = (a: number): number => a - Math.round(a / TAU) * TAU;
const SEITEN: readonly Seite[] = ['l', 'r'];

export type P3 = readonly [x: number, y: number, z: number];
export type Ziel = Vector3 | (() => Vector3);
/** Handhaltung in Armlängen von der Schulter aus: außen, oben, vorn. n: wohin die Handfläche zeigt (außen, oben, vorn). finger: wohin die Finger zeigen, sonst in Verlängerung des Unterarms. */
export interface Hand {
  readonly o: number; readonly u: number; readonly f: number;
  readonly n: P3;
  readonly finger?: P3;
  /** 0 = offene Hand, 1 = Faust. */
  readonly faust: number;
  /** Zeigefinger ausgestreckt. */
  readonly zeigt?: boolean;
  /** Ellenbogen nach außen, 0 bis 1. */
  readonly ell?: number;
  /** Wie viel Armschwung beim Gehen bleibt. */
  readonly schwung?: number;
  /** Fester Ort in der Welt für das Handgelenk statt o, u, f. */
  readonly welt?: Ziel;
}
const hand = (o: number, u: number, f: number, n: P3, faust = 0.25, mehr: Partial<Hand> = {}): Hand => ({ o, u, f, n, faust, ...mehr });
/** Wiederkehrende Handhaltungen. */
export const HAND = {
  haengt: hand(0.16, -0.94, 0.08, [-1, 0, -0.25], 0.32, { schwung: 1 }),
  locker: hand(0.14, -0.82, 0.3, [-0.9, 0, -0.1], 0.35, { schwung: 0.6 }),
  huefte: hand(0.1, -0.6, 0.06, [-0.9, -0.1, -0.3], 0.35, { ell: 1, finger: [-0.45, -0.5, 0.75] }),
  tasche: hand(-0.05, -0.8, 0.09, [-1, 0, 0], 0.5, { ell: 0.4, finger: [-0.12, -0.96, 0.25] }),
  offen: hand(0.3, -0.42, 0.55, [-0.2, 1, 0.05], 0.12, { finger: [0.35, 0.05, 1] }),
  zucken: hand(0.5, -0.5, 0.42, [-0.1, 1, 0.1], 0.08, { finger: [0.8, 0.05, 0.6] }),
  brust: hand(-0.18, -0.24, 0.38, [-0.1, 0, -1], 0.15, { ell: 0.5, finger: [-1, 0.25, 0.1] }),
  zeigVorn: hand(0.05, -0.08, 0.93, [-0.6, -0.8, 0], 0.9, { zeigt: true }),
  zeigAussen: hand(0.7, -0.05, 0.6, [-0.3, -0.9, 0.2], 0.9, { zeigt: true }),
  abwinken: hand(0.36, -0.12, 0.62, [0, -0.3, 1], 0.08, { finger: [0.1, 1, 0.3] }),
  kopf: hand(0.2, 0.36, 0.16, [-0.8, 0, -0.5], 0.3, { ell: 1, finger: [-0.6, 0.7, -0.3] }),
  mund: hand(-0.22, 0.16, 0.36, [-0.2, 0.1, -1], 0.6, { ell: 0.6, finger: [-0.8, 0.5, 0.2] }),
  reicht: hand(0.02, -0.3, 0.82, [-0.6, 0.75, 0], 0.55, { finger: [0, 0.05, 1] }),
  traegt: hand(-0.02, -0.52, 0.42, [-0.35, 0.94, 0], 0.4, { ell: 0.2, finger: [-0.55, 0.05, 0.85] }),
  arm: hand(0.02, -0.5, 0.5, [0, 1, 0], 0.4, { finger: [-0.25, 0, 1] }),
  faustHoch: hand(0.25, 0.55, 0.35, [-0.4, 0, 1], 1, { finger: [0, 1, 0] }),
  verschraenktU: hand(-0.42, -0.34, 0.26, [-0.2, -0.1, -1], 0.35, { ell: 0.7, finger: [-1, 0.1, 0.1] }),
  verschraenktO: hand(-0.48, -0.27, 0.36, [0, -0.2, -1], 0.35, { ell: 0.8, finger: [-1, 0.25, 0.05] }),
} as const satisfies Record<string, Hand>;
export type HandName = keyof typeof HAND;

/** Mienen als Gewichte der Formziele. */
const MIENE = {
  neutral: {}, freundlich: { laecheln: 0.5 }, froh: { laecheln: 0.95, braueauf: 0.3 }, jubel: { laecheln: 1, auf: 0.21, braueauf: 0.47 }, genervt: { braueab: 0.7, traurig: 0.35 }, sorge: { sorge: 0.95, traurig: 0.3 },
  wut: { braueab: 0.95, breit: 0.15 }, staunen: { braueauf: 0.95, auf: 0.12 }, kuehl: { braueab: 0.1, zu: 0.14, laecheln: 0.12 }, muede: { zu: 0.34, traurig: 0.25 }, skeptisch: { braueauf: 0.45, traurig: 0.3, zu: 0.12 },
} as const;
export type Miene = keyof typeof MIENE;
const FORMEN = ['auf', 'laecheln', 'spitz', 'breit', 'traurig', 'zu', 'braueauf', 'braueab', 'sorge'] as const;
type Form = (typeof FORMEN)[number];
/** Mundform je Lautklasse (tools/stimmen.mjs). */
const LAUT: Readonly<Record<string, Partial<Record<Form, number>>>> = {
  A: { auf: 0.72, breit: 0.12 }, E: { auf: 0.26, breit: 0.5 }, O: { auf: 0.46, spitz: 0.55 }, U: { auf: 0.16, spitz: 0.9 }, M: {}, F: { auf: 0.05, breit: 0.2 }, L: { auf: 0.2, breit: 0.14 }, _: {},
};

/** Kritisch gedämpfte Feder: erreicht ihr Ziel zügig und ohne Überschwingen. */
class Feder {
  v = 0;
  x: number;
  ziel: number;
  private readonly k: number;
  constructor(x: number, k: number) { this.x = this.ziel = x; this.k = k; }
  schritt(dt: number, k = this.k): number {
    const d = this.x - this.ziel, e = Math.exp(-k * dt), t = (this.v + k * d) * dt;
    this.x = this.ziel + (d + t) * e;
    this.v = (this.v - k * t) * e;
    return this.x;
  }
  setz(x: number): void { this.x = this.ziel = x; this.v = 0; }
}

/** Maße einer Figur: Gelenklagen in Bindehaltung und die Höhe der Schuhsohle. */
export interface Mass { readonly lage: Lage; readonly sohle: number; readonly spitze?: Lage }

export interface Bau {
  readonly mass: Mass;
  /** Hängt die Netze an das Skelett; auge: zwei Zusatzknochen in den Augenmitten. */
  binde(p: Puppe): void;
  readonly augen: { readonly l: Vector3; readonly r: Vector3 };
}

interface ArmStand { readonly f: readonly Feder[]; pose: Hand; readonly faust: Feder; readonly zeigt: Feder; readonly ell: Feder; readonly schwung: Feder; readonly welt: Feder; weltZiel: Ziel | null }
interface Haltung { beuge: number; seit: number; dreh: number; neige: number; hocke: number; gewicht: number; schultern: number; kopf: number }
/** Halb liegen: Beckenhöhe, Rückenlage in Grad und die Füße im Figurrahmen. */
export interface Liege { readonly y: number; readonly neige: number; readonly fuesse: Readonly<Record<Seite, P3>> }

const HALTUNG: Haltung = { beuge: 0, seit: 0, dreh: 0, neige: 0, hocke: 0, gewicht: 0, schultern: 0, kopf: 0 };
const KNICK_ACHSE = 0.5;

export class Puppe {
  readonly gruppe = new Object3D();
  readonly knochen = {} as Skelett;
  readonly augeKnochen: Readonly<Record<Seite, Bone>>;
  readonly netze: SkinnedMesh[] = [];
  /** Punkt in der Handfläche: y zeigt aus der Hand heraus, -z in Fingerrichtung. Hier hängen Requisiten. */
  readonly griff: Readonly<Record<Seite, Object3D>> = { l: new Object3D(), r: new Object3D() };
  readonly pos = new Vector3();
  yaw = 0;
  blickZiel: Ziel | null = null;
  liege: Liege | null = null;
  /** Lage folgt etwas anderem (Träger der Luftmatratze): setzt je Bild pos und yaw. */
  folgt: ((p: Puppe) => void) | null = null;
  /** Wie viel sich die Figur von allein bewegt. */
  leben = 1;

  private readonly rahmen = {} as Record<Knochen, Quaternion>;
  private readonly lage = {} as Record<Knochen, Vector3>;
  private readonly rel = {} as Record<Knochen, Vector3>;
  private readonly bein: Readonly<Record<Seite, Glied>>;
  private readonly arm: Readonly<Record<Seite, Glied>>;
  private readonly finger: Readonly<Record<Seite, Finger[]>>;
  private readonly handRuhe: Readonly<Record<Seite, Quaternion>>;
  private readonly arme: Readonly<Record<Seite, ArmStand>>;
  private readonly armLang: number;
  private readonly beinLang: number;
  private readonly hueftHoehe: number;
  private readonly knoechel: number;
  private readonly huefteRel: Vector3;
  private readonly haltung = Object.fromEntries(Object.entries(HALTUNG).map(([k, v]) => [k, new Feder(v, 6)])) as unknown as Record<keyof Haltung, Feder>;
  private readonly kopfYaw = new Feder(0, 9);
  private readonly kopfPitch = new Feder(0, 9);
  private augYaw = 0;
  private augPitch = 0;
  private readonly liegt = new Feder(0, 3);
  private liegeAlt: Liege | null = null;
  private t: number;
  private phase = 0;
  private tempo = 0;
  private drehTempo = 0;
  private readonly hueftY = new Feder(0, 18);
  private weg: { punkte: Vector3[]; i: number; tempo: number; ende: number | null } | null = null;
  private drehZiel: number | null = null;
  private readonly vorPos = new Vector3();
  private vorYaw = 0;
  private readonly form = Object.fromEntries(FORMEN.map((f) => [f, 0])) as Record<Form, number>;
  private miene: Partial<Record<Form, number>> = {};
  private mieneK = 6;
  private blinzelt = 1.5;
  private rede: { laute: readonly (readonly [number, string])[]; zeit: () => number; ende: number } | null = null;
  private redet = 0;
  private readonly saat: number;

  readonly name: string;

  constructor(name: string, bau: Bau) {
    this.name = name;
    const { lage: von, sohle } = bau.mass;
    this.saat = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) / 997;
    this.t = this.saat * 40;
    this.gruppe.name = `puppe:${name}`;
    for (const k of KNOCHEN) {
      const b = new Bone(), eltern = GELENKE[k][0] as Knochen | '';
      b.name = k;
      b.position.copy(von(k));
      this.knochen[k] = b;
      if (eltern) { b.position.sub(von(eltern)); this.knochen[eltern].add(b); } else this.gruppe.add(b);
      this.rahmen[k] = new Quaternion();
      this.lage[k] = von(k);
      this.rel[k] = b.position.clone();
    }
    this.bein = { l: beinGlied('l', von), r: beinGlied('r', von) };
    this.arm = { l: armGlied('l', von), r: armGlied('r', von) };
    const spitze = bau.mass.spitze ?? ((k: Knochen): Vector3 => { const e = GELENKE[k][0] as Knochen, kind = KNOCHEN.find((q) => GELENKE[q][0] === k); return kind ? von(kind) : von(k).multiplyScalar(2).sub(von(e)); });
    this.finger = { l: fingerListe('l', von, spitze), r: fingerListe('r', von, spitze) };
    this.armLang = this.arm.l.l1 + this.arm.l.l2;
    this.beinLang = this.bein.l.l1 + this.bein.l.l2;
    this.knoechel = von('foot_l').y - sohle;
    this.hueftHoehe = von('thigh_l').y - sohle;
    this.huefteRel = von('pelvis').sub(new Vector3(0, von('thigh_l').y, von('thigh_l').z));
    this.hueftY.setz(this.hueftHoehe);
    const ruhe = (e: Seite): Quaternion => {
      const f = von(`middle_01_${e}`).sub(von(`hand_${e}`)).normalize(), a = this.finger[e][0]!.achse, n = new Vector3().crossVectors(a, f).normalize();
      const q = this.handBasis(f, n, new Quaternion()), g = this.griff[e];
      g.position.copy(f).multiplyScalar(von(`middle_01_${e}`).distanceTo(von(`hand_${e}`)) * 0.92).addScaledVector(n, 0.028);
      g.quaternion.copy(q);
      this.knochen[`hand_${e}`].add(g);
      return q.clone().invert();
    };
    this.handRuhe = { l: ruhe('l'), r: ruhe('r') };
    const stand = (): ArmStand => { const h = HAND.haengt; return { f: [h.o, h.u, h.f, ...h.n, 0, 0, 0].map((x) => new Feder(x, 7)), pose: h, faust: new Feder(h.faust, 9), zeigt: new Feder(0, 12), ell: new Feder(0, 7), schwung: new Feder(1, 7), welt: new Feder(0, 6), weltZiel: null }; };
    this.arme = { l: stand(), r: stand() };
    const auge = (e: Seite): Bone => { const b = new Bone(); b.name = `auge_${e}`; b.position.copy(bau.augen[e]).sub(von('head')); this.knochen.head.add(b); return b; };
    this.augeKnochen = { l: auge('l'), r: auge('r') };
    bau.binde(this);
  }

  // --- Anweisungen ---------------------------------------------------------------------------------
  stell(x: number, z: number, yawGrad: number, y = 0): this {
    this.pos.set(x, y, z);
    this.yaw = yawGrad * DEG;
    this.vorPos.copy(this.pos); this.vorYaw = this.yaw;
    this.weg = null; this.drehZiel = null; this.tempo = 0;
    return this;
  }
  /** Zu Fuß über die Punkte, danach auf Wunsch in eine Richtung drehen. */
  geh(punkte: readonly (readonly [number, number])[], tempo = 1.25, endYawGrad: number | null = null): this {
    this.weg = { punkte: punkte.map(([x, z]) => new Vector3(x, this.pos.y, z)), i: 0, tempo, ende: endYawGrad === null ? null : endYawGrad * DEG };
    this.drehZiel = null;
    return this;
  }
  get geht(): boolean { return this.weg !== null; }
  dreh(yawGrad: number): this { this.drehZiel = yawGrad * DEG; return this; }
  /** Sich jemandem zuwenden. */
  zu(x: number, z: number): this { this.drehZiel = Math.atan2(this.pos.x - x, this.pos.z - z); return this; }
  blick(z: Ziel | Puppe | null): this { this.blickZiel = z instanceof Puppe ? (): Vector3 => z.gesicht(new Vector3()) : z; return this; }
  hand(e: Seite | 'lr', h: HandName | Hand, tempo = 7): this {
    for (const s of e === 'lr' ? SEITEN : [e]) {
      const a = this.arme[s], q: Hand = typeof h === 'string' ? HAND[h] : h, fi = q.finger ?? [0, 0, 0];
      a.pose = q;
      [q.o, q.u, q.f, ...q.n, ...fi].forEach((v, i) => { a.f[i]!.ziel = v; });
      a.faust.ziel = q.faust; a.zeigt.ziel = q.zeigt ? 1 : 0; a.ell.ziel = q.ell ?? 0; a.schwung.ziel = q.schwung ?? 0;
      if (q.welt) a.weltZiel = q.welt;
      a.welt.ziel = q.welt ? 1 : 0;
      this.handTempo[s] = tempo;
    }
    return this;
  }
  private readonly handTempo: Record<Seite, number> = { l: 7, r: 7 };
  halt(h: Partial<Haltung>): this { for (const [k, v] of Object.entries(h)) this.haltung[k as keyof Haltung].ziel = v; return this; }
  mienen(m: Miene, tempo = 6): this { this.miene = MIENE[m]; this.mieneK = tempo; return this; }
  leg(l: Liege | null): this { if (l) this.liegeAlt = l; this.liege = l; this.liegt.ziel = l ? 1 : 0; return this; }
  /** Sprechen: Lautfolge aus film/lippen.json, zeit liefert die Sekunden seit Beginn der Aufnahme. */
  sprich(laute: string, ende: number, zeit: () => number): void {
    this.rede = { laute: laute.split(' ').map((q) => [Number(q.slice(0, -1)) / 1000, q.slice(-1)] as const), zeit, ende };
  }
  schweig(): void { this.rede = null; }
  get spricht(): boolean { return this.rede !== null; }
  /** Alles sofort am Ziel, für Schnitte und zum Überspringen. */
  sofort(): this {
    if (this.weg) { const p = this.weg.punkte.at(-1)!, v = this.weg.punkte.at(-2) ?? this.pos; this.yaw = this.weg.ende ?? Math.atan2(v.x - p.x, v.z - p.z); this.pos.copy(p); this.weg = null; }
    if (this.drehZiel !== null) { this.yaw = this.drehZiel; this.drehZiel = null; }
    this.tempo = 0; this.vorPos.copy(this.pos); this.vorYaw = this.yaw;
    for (const f of Object.values(this.haltung)) f.setz(f.ziel);
    for (const e of SEITEN) { const a = this.arme[e]; for (const f of [...a.f, a.faust, a.zeigt, a.ell, a.schwung, a.welt]) f.setz(f.ziel); }
    this.liegt.setz(this.liegt.ziel);
    this.mieneSofort = this.blickSofort = true;
    return this;
  }
  private mieneSofort = true;
  private blickSofort = true;

  /** Punkt zwischen den Augen in der Welt. */
  gesicht(out: Vector3): Vector3 {
    out.copy(this.augeKnochen.l.position).add(this.augeKnochen.r.position).multiplyScalar(0.5);
    return this.knochen.head.localToWorld(out);
  }
  /** Punkt der Welt im Figurrahmen und zurück. */
  private hin(p: Vector3): Vector3 { return p.sub(this.pos).applyQuaternion(qA.setFromAxisAngle(Y, -this.yaw)); }
  weltPunkt(x: number, y: number, z: number): Vector3 { return new Vector3(x, y, z).applyQuaternion(qA.setFromAxisAngle(Y, this.yaw)).add(this.pos); }

  // --- je Bild -------------------------------------------------------------------------------------
  update(dt: number): void {
    this.t += dt;
    this.bewege(dt);
    const g = this.gang(dt);
    this.koerper(dt, g);
    this.gesichtszuege(dt);
    this.gruppe.position.copy(this.pos);
    this.gruppe.rotation.y = this.yaw;
  }

  private bewege(dt: number): void {
    if (this.folgt) this.folgt(this);
    else if (this.weg) {
      const w = this.weg, p = w.punkte[w.i]!, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), letzter = w.i === w.punkte.length - 1;
      const rest = d + w.punkte.slice(w.i + 1).reduce((s, q, i) => s + q.distanceTo(w.punkte[w.i + i]!), 0);
      // Anlaufen in einer halben Sekunde, vor dem Ziel weich abbremsen.
      const soll = Math.min(w.tempo, Math.sqrt(2 * 1.6 * Math.max(0, rest)) + 0.08);
      this.tempo += klemme(soll - this.tempo, -6 * dt, 2.6 * dt);
      const s = Math.min(d, this.tempo * dt), r = winkel(Math.atan2(-dx, -dz) - this.yaw);
      this.yaw += r * (1 - Math.exp(-7 * dt));
      if (d > 1e-5) { this.pos.x += (dx / d) * s; this.pos.z += (dz / d) * s; }
      if (d < (letzter ? 0.012 : 0.18)) { if (letzter) { this.weg = null; this.drehZiel = w.ende ?? null; } else w.i += 1; }
    } else if (this.drehZiel !== null) {
      const r = winkel(this.drehZiel - this.yaw), s = klemme(r * 5, -3, 3) * dt;
      this.yaw += Math.abs(s) > Math.abs(r) ? r : s;
      if (Math.abs(r) < 0.01) this.drehZiel = null;
    }
    if (dt > 0) {
      const v = Math.hypot(this.pos.x - this.vorPos.x, this.pos.z - this.vorPos.z) / dt, k = 1 - Math.exp(-14 * dt);
      this.tempo = this.weg ? this.tempo : misch(this.tempo, Math.min(v, 3), k);
      this.drehTempo = misch(this.drehTempo, Math.abs(winkel(this.yaw - this.vorYaw)) / dt, k);
    }
    this.vorPos.copy(this.pos); this.vorYaw = this.yaw;
  }

  /** Fußziele aus dem Gangbild: 60 % eines Doppelschritts am Boden, dabei ohne Rutschen. */
  private gang(dt: number): { w: number; schritt: number } {
    const v = this.tempo, w = weich(v / 0.9), schritt = misch(0.8, 1.42, klemme(v / 1.5, 0, 1)), dreht = klemme(this.drehTempo / 1.6, 0, 1) * (1 - w);
    this.phase = (this.phase + (v / schritt) * dt + dreht * 1.5 * dt) % 1;
    for (const e of SEITEN) {
      const ph = (this.phase + (e === 'l' ? 0 : 0.5)) % 1, z = fuss[e], rel = this.rel[`thigh_${e}`];
      let vor: number, hoch = 0, pitch: number;
      if (ph < 0.6) { const u = ph / 0.6; vor = misch(0.26, -0.34, u); pitch = 17 * (1 - weich(u / 0.16)) - 30 * weich((u - 0.62) / 0.38); }
      else { const u = (ph - 0.6) / 0.4; vor = misch(-0.34, 0.26, weich(u) * 0.55 + u * 0.45); hoch = 0.075 * Math.sin(Math.PI * Math.min(1, u * 1.15)); pitch = misch(-30, 17, weich(u * 1.25)); }
      const l = Math.max(0, Math.sin(ph * TAU)) * dreht * 0.05;
      z.vor = vor * schritt * w; z.hoch = hoch * w + l; z.pitch = pitch * w;
      z.x = rel.x + (e === 'l' ? -1 : 1) * misch(0.025, -0.03, w);
    }
    return { w, schritt };
  }

  private koerper(dt: number, g: { w: number }): void {
    const h = this.haltung, t = this.t, L = this.leben, w = g.w, s2 = Math.sin(this.phase * TAU), c2 = Math.cos(this.phase * TAU);
    for (const f of Object.values(h)) f.schritt(dt);
    const liegt = weich(this.liegt.schritt(dt)), lg = this.liege ?? this.liegeAlt;
    this.redet += ((this.rede ? 1 : 0) - this.redet) * (1 - Math.exp(-6 * dt));
    const atem = Math.sin(t * 1.55), wiege = Math.sin(t * 0.43 + this.saat * 9) * 0.6 + Math.sin(t * 0.71) * 0.4;

    // Hüfte: so hoch, wie die Beine reichen
    const seite = (h.gewicht.x * 0.045 + wiege * 0.008 * L) * (1 - w) + Math.sin(this.phase * TAU + 0.6) * 0.018 * w;
    let hoch = this.hueftHoehe - 0.012 - h.hocke.x * 0.4;
    for (const e of SEITEN) {
      const z = fuss[e], p = z.pitch * DEG, y = this.knoechel + z.hoch + (p < 0 ? Math.sin(-p) * 0.13 : Math.sin(p) * 0.045), dx = z.x - this.rel[`thigh_${e}`].x - seite, dz = z.vor;
      hoch = Math.min(hoch, y + Math.sqrt(Math.max(0.05, (this.beinLang * 0.996) ** 2 - dx * dx - dz * dz)));
    }
    this.hueftY.ziel = hoch;
    const hy = dt > 0 ? this.hueftY.schritt(dt) : hoch;
    const neige = h.neige.x + w * 3 + h.hocke.x * 14;
    qB.setFromAxisAngle(Y, -s2 * 5 * w * DEG).multiply(qA.setFromAxisAngle(X, -neige * DEG)).multiply(qA.setFromAxisAngle(Z, (-h.gewicht.x * 4 * (1 - w) + c2 * 2.2 * w) * DEG));
    vA.set(seite, hy, 0);
    if (liegt > 0 && lg) { vA.lerp(vB.set(0, lg.y, 0), liegt); qB.slerp(qA.setFromAxisAngle(X, lg.neige * DEG), liegt); }
    this.knochen.pelvis.position.copy(this.huefteRel).applyQuaternion(qB).add(vA);
    this.setze('pelvis', qB);

    // Blick: erst die Augen, dann der Kopf, dann der Rumpf
    let by = 0, bp = 0;
    if (this.blickZiel) {
      const p = this.hin(vA.copy(typeof this.blickZiel === 'function' ? this.blickZiel() : this.blickZiel)).sub(vB.copy(this.lage.head).add(vC.set(0, 0.06, -0.05)));
      by = Math.atan2(-p.x, -p.z); bp = Math.atan2(p.y, Math.hypot(p.x, p.z));
    }
    if (this.blickSofort) { this.kopfYaw.setz(by); this.kopfPitch.setz(bp); }
    this.kopfYaw.ziel = klemme(by * 0.88, -1.25, 1.25); this.kopfPitch.ziel = klemme(bp * 0.8, -0.65, 0.5);
    const ky = this.kopfYaw.schritt(dt), kp = this.kopfPitch.schritt(dt), ruck = Math.floor(t * 1.3 + this.saat * 5), sak = (n: number): number => (Math.sin(ruck * 12.9898 * n + this.saat * 78) % 1) * 0.035 * L;
    const ak = this.blickSofort ? 1 : 1 - Math.exp(-26 * dt);
    this.augYaw += (klemme(winkel(by - ky) + sak(1), -0.5, 0.5) - this.augYaw) * ak; this.augPitch += (klemme(bp - kp + sak(2) * 0.5, -0.3, 0.28) - this.augPitch) * ak;
    this.blickSofort = false;

    // Rumpf
    const nick = this.redet * (Math.sin(t * 5.1) * 0.5 + Math.sin(t * 3.3 + 1) * 0.5);
    const beuge = h.beuge.x + h.hocke.x * 26 + atem * 0.5 * L + this.redet * 1.2 * Math.sin(t * 2.1) - w * 1, seit = h.seit.x + h.gewicht.x * 3.5 * (1 - w) - wiege * 0.7 * L, dreh = h.dreh.x + ky / DEG * 0.24 + s2 * 9 * w;
    const kr = lg ? misch(beuge, 26, liegt) : beuge;
    this.lokal('spine_01', dreh * 0.2, kr * 0.3, seit * 0.3); this.lokal('spine_02', dreh * 0.33, kr * 0.36, seit * 0.35); this.lokal('spine_03', dreh * 0.47, kr * 0.34, seit * 0.35);
    qB.setFromAxisAngle(Y, ky).multiply(qA.setFromAxisAngle(X, kp + (nick * 2.4 - h.kopf.x) * DEG)).multiply(qA.setFromAxisAngle(Z, (Math.sin(t * 0.9 + this.saat * 3) * 1.6 * L + this.redet * Math.sin(t * 1.7) * 2.2) * DEG));
    qC.copy(this.rahmen.spine_03).invert().multiply(qB);
    this.setze('neck_01', qD.copy(this.rahmen.spine_03).multiply(qA.identity().slerp(qC, 0.45)));
    this.setze('head', qB);
    for (const e of SEITEN) this.augeKnochen[e].quaternion.setFromAxisAngle(Y, this.augYaw).multiply(qA.setFromAxisAngle(X, this.augPitch));

    // Beine
    for (const e of SEITEN) {
      const z = fuss[e], aussen = e === 'l' ? 1 : -1, p = z.pitch * DEG, yaw = aussen * misch(9, 4, w) * DEG;
      vA.set(z.x, this.knoechel + z.hoch + (p < 0 ? Math.sin(-p) * 0.13 : Math.sin(p) * 0.045), -z.vor - (p < 0 ? Math.sin(-p) * 0.03 : 0));
      if (liegt > 0 && lg) vA.lerp(vB.set(...lg.fuesse[e]), liegt);
      pol.set(-aussen * 0.12, 0.25 * liegt, -1).normalize();
      if (liegt > 0.5) pol.set(-aussen * 0.15, 1, -0.4).normalize();
      this.greife(this.bein[e], vA, pol);
      qB.setFromAxisAngle(Y, yaw).multiply(qA.setFromAxisAngle(X, p + liegt * 62 * DEG));
      this.setze(`foot_${e}`, qB);
      this.setze(`ball_${e}`, qD.copy(qB).multiply(qA.setFromAxisAngle(X, Math.max(0, -p) * 0.85)));
    }

    // Arme
    const brust = this.rahmen.spine_03;
    for (const e of SEITEN) {
      const a = this.arme[e], aussen = e === 'l' ? -1 : 1, k = this.handTempo[e], v = a.f.map((f) => f.schritt(dt, k)), ell = a.ell.schritt(dt), sw = a.schwung.schritt(dt) * w, z = (e === 'l' ? -1 : 1) * s2;
      const o = v[0]!, u = v[1]! + Math.abs(z) * 0.03 * sw + atem * 0.004, f = v[2]! + z * 0.3 * sw + 0.05 * sw + this.redet * Math.sin(t * 2.6 + aussen) * 0.018;
      this.setze(`clavicle_${e}`, qD.copy(brust).multiply(qA.setFromAxisAngle(Z, aussen * (h.schultern.x * 13 + atem * 0.6 * L + klemme(u + 0.5, 0, 1.2) * 14) * DEG)).multiply(qA.setFromAxisAngle(Y, aussen * klemme(f, -0.4, 0.9) * 11 * DEG)));
      vS.copy(this.rel[`upperarm_${e}`]).applyQuaternion(this.rahmen[`clavicle_${e}`]).add(this.lage[`clavicle_${e}`]);
      vA.set(aussen * o, u, -f).multiplyScalar(this.armLang).applyQuaternion(brust).add(vS);
      const fest = weich(a.welt.schritt(dt, k * 0.8));
      if (fest > 0 && a.weltZiel) vA.lerp(this.hin(vB.copy(typeof a.weltZiel === 'function' ? a.weltZiel() : a.weltZiel)), fest);
      pol.set(aussen * misch(0.32, 1.1, ell), misch(-0.6, -0.12, ell), 0.6).applyQuaternion(brust).normalize();
      this.greife(this.arm[e], vA, pol);
      // Hand: Handfläche in die gewünschte Richtung, die halbe Drehung übernimmt schon der Unterarm
      const lage = this.lage, unter = vC.copy(lage[`hand_${e}`]).sub(lage[`lowerarm_${e}`]).normalize(), fingerW = Math.min(1, Math.hypot(v[6]!, v[7]!, v[8]!));
      vN.set(aussen * v[3]!, v[4]!, -v[5]!).applyQuaternion(brust).normalize();
      vF.set(aussen * v[6]!, v[7]!, -v[8]!).applyQuaternion(brust);
      vF.addScaledVector(unter, 1.02 - fingerW).normalize();
      // Das Handgelenk knickt höchstens etwa 60 Grad
      const knick = vF.angleTo(unter);
      if (knick > 1.05) vF.lerp(unter, 1 - 1.05 / knick).normalize();
      this.handBasis(vF, vN, qB).multiply(this.handRuhe[e]);
      const u0 = this.rahmen[`lowerarm_${e}`];
      qC.copy(qB).multiply(qA.copy(u0).invert());
      const rolle = winkel(2 * Math.atan2(qC.x * unter.x + qC.y * unter.y + qC.z * unter.z, qC.w));
      this.setze(`lowerarm_${e}`, qD.setFromAxisAngle(unter, rolle * KNICK_ACHSE).multiply(u0));
      this.setze(`hand_${e}`, qB);
      const faust = a.faust.schritt(dt), zeigt = a.zeigt.schritt(dt);
      this.finger[e].forEach((fi, i) => {
        const c = klemme(i < 3 ? faust * (1 - zeigt) : i >= 12 ? faust * 0.8 : faust, 0, 1), locker = i < 12 ? (i / 3 | 0) * 0.035 : 0;
        const q = this.rahmen[GELENKE[fi.k][0] as Knochen];
        this.setze(fi.k, qD.copy(q).multiply(qA.setFromAxisAngle(fi.achse, (fi.offen + (fi.grad - fi.offen) * Math.min(1, c + locker)) * DEG)));
      });
    }
  }

  private gesichtszuege(dt: number): void {
    const ziel: Partial<Record<Form, number>> = { ...this.miene }, r = this.rede, k = this.mieneSofort ? 1 : 1 - Math.exp(-this.mieneK * dt);
    let mund: Partial<Record<Form, number>> | null = null;
    if (r) {
      const s = r.zeit() + 0.045;
      if (s > r.ende + 0.15) this.rede = null;
      else if (s >= 0) { let i = -1; for (const [a] of r.laute) { if (a > s) break; i++; } mund = i < 0 ? {} : LAUT[r.laute[i]![1]] ?? {}; }
    }
    this.blinzelt -= dt;
    const lid = this.blinzelt < 0 ? 1 - Math.abs(this.blinzelt / -0.075 - 1) : 0;
    if (this.blinzelt < -0.15) { const z = Math.sin(this.t * 91.7 + this.saat * 40) * 0.5 + 0.5; this.blinzelt = 0.25 + z * z * 4.6; }
    for (const f of FORMEN) {
      const imMund = f === 'auf' || f === 'spitz' || f === 'breit';
      if (mund && imMund) this.form[f] += ((mund[f] ?? 0) - this.form[f]) * (1 - Math.exp(-30 * dt));
      else this.form[f] += ((ziel[f] ?? 0) * (mund && f === 'laecheln' ? 0.6 : 1) - this.form[f]) * (imMund ? Math.max(k, 1 - Math.exp(-16 * dt)) : k);
    }
    this.mieneSofort = false;
    for (const n of this.netze) {
      const d = n.morphTargetDictionary, m = n.morphTargetInfluences;
      if (!d || !m) continue;
      for (const f of FORMEN) { const i = d[f]; if (i !== undefined) m[i] = f === 'zu' ? Math.max(this.form.zu, klemme(lid, 0, 1)) : f === 'braueauf' ? this.form[f] + this.redet * 0.16 * Math.max(0, Math.sin(this.t * 2.9)) : this.form[f]; }
    }
  }

  // --- Skelett -------------------------------------------------------------------------------------
  private setze(k: Knochen, q: Quaternion): void {
    const e = GELENKE[k][0] as Knochen | '';
    this.rahmen[k].copy(q);
    if (e) {
      this.knochen[k].quaternion.copy(this.rahmen[e]).invert().multiply(this.rahmen[k]);
      this.lage[k].copy(this.rel[k]).applyQuaternion(this.rahmen[e]).add(this.lage[e]);
    } else { this.knochen[k].quaternion.copy(q); this.lage[k].copy(this.knochen[k].position); }
  }
  private lokal(k: Knochen, yaw: number, beuge: number, seit: number): void {
    qD.copy(this.rahmen[GELENKE[k][0] as Knochen]).multiply(qA.setFromAxisAngle(Y, yaw * DEG)).multiply(qA.setFromAxisAngle(X, -beuge * DEG)).multiply(qA.setFromAxisAngle(Z, seit * DEG));
    this.setze(k, qE.copy(qD));
  }
  /** Drehung mit -z in Fingerrichtung und y aus der Handfläche heraus. */
  private handBasis(f: Vector3, n: Vector3, out: Quaternion): Quaternion {
    bz.copy(f).negate(); by3.copy(n).addScaledVector(bz, -n.dot(bz));
    if (by3.lengthSq() < 1e-6) by3.set(0, 1, 0).addScaledVector(bz, -bz.y);
    by3.normalize();
    return out.setFromRotationMatrix(mt.makeBasis(bx.crossVectors(by3, bz), by3, bz));
  }
  private greife(g: Glied, ziel: Vector3, p: Vector3): void {
    const el = GELENKE[g.ober][0] as Knochen, start = k1.copy(this.rel[g.ober]).applyQuaternion(this.rahmen[el]).add(this.lage[el]);
    dir.copy(ziel).sub(start);
    const d = dir.length(), r = klemme(d, 0.12, (g.l1 + g.l2) * 0.998);
    dir.divideScalar(d || 1);
    hinge.crossVectors(p, dir);
    if (hinge.lengthSq() < 1e-6) hinge.copy(X);
    hinge.normalize();
    const cos = klemme((g.l1 * g.l1 + r * r - g.l2 * g.l2) / (2 * g.l1 * r), -1, 1);
    knie.copy(start).addScaledVector(dir, g.l1 * cos).addScaledVector(k2.crossVectors(dir, hinge), g.l1 * Math.sqrt(1 - cos * cos));
    ende.copy(start).addScaledVector(dir, r);
    this.setze(g.ober, basis(k2.copy(knie).sub(start).normalize(), hinge, qE).multiply(g.b1));
    this.setze(g.unter, basis(k2.copy(ende).sub(knie).normalize(), hinge, qE).multiply(g.b2));
    this.setze(g.ende, qE.copy(this.rahmen[g.unter]));
  }

  /** Skelett für die Hautgewichte eines Netzes; unbekannte Knochen (Root) bleiben am Boden stehen. */
  skelett(namen: readonly string[], lage: Lage): Skeleton {
    const grund = new Bone();
    this.gruppe.add(grund);
    return new Skeleton(namen.map((n) => this.knochen[n as Knochen] ?? grund), namen.map((n) => { if (!this.knochen[n as Knochen]) return new Matrix4(); const p = lage(n as Knochen); return new Matrix4().makeTranslation(-p.x, -p.y, -p.z); }));
  }
  dispose(): void {
    this.gruppe.removeFromParent();
    for (const n of this.netze) n.skeleton.dispose();
  }
}

// Rechenpuffer
const mt = new Matrix4(), qA = new Quaternion(), qB = new Quaternion(), qC = new Quaternion(), qD = new Quaternion(), qE = new Quaternion();
const vA = new Vector3(), vB = new Vector3(), vC = new Vector3(), vS = new Vector3(), vN = new Vector3(), vF = new Vector3(), pol = new Vector3(), dir = new Vector3(), hinge = new Vector3(), knie = new Vector3(), ende = new Vector3(), k1 = new Vector3(), k2 = new Vector3();
const bx = new Vector3(), by3 = new Vector3(), bz = new Vector3();
const fuss: Record<Seite, { x: number; vor: number; hoch: number; pitch: number }> = { l: { x: 0, vor: 0, hoch: 0, pitch: 0 }, r: { x: 0, vor: 0, hoch: 0, pitch: 0 } };
