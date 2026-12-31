/**
 * src/render/skater/loeser.ts: Vom Kanalvektor zum Skelett. Becken und Rumpf vorwärts, Beine und Arme mit
 * Zwei-Knochen-Rechnung, Füße auf dem (bewegten) Deck, Hände an der Kante. Rechnet im Figurrahmen: -z = Nose,
 * +y = weg von der Fläche, y = 0 am Rollenkontakt. Alle Knochen haben in Bindehaltung die Drehung Null.
 */

import { Bone, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { DECK, DECK_STACK_HEIGHT, deckSurfaceAt } from './deckGeometry';
import { K, klemme, type Vektor } from './kanal';
import { FUSS_VOR, GELENKE, KNOCHEN, SOHLE_Y, type Knochen } from './masse';

const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

export type Seite = 'l' | 'r';
export type Skelett = Record<Knochen, Bone>;

export const anfang = (k: Knochen): Vector3 => new Vector3(GELENKE[k][1], GELENKE[k][2], GELENKE[k][3]);

/** Knochenbaum mit den Gelenken aus masse.ts. */
export function baueSkelett(): { wurzel: Object3D; knochen: Skelett } {
  const wurzel = new Object3D();
  wurzel.name = 'figur';
  const knochen = {} as Skelett;
  for (const name of KNOCHEN) {
    const b = new Bone();
    b.name = name;
    knochen[name] = b;
    const eltern = GELENKE[name][0] as Knochen | '';
    b.position.copy(anfang(name));
    if (eltern) {
      b.position.sub(anfang(eltern));
      knochen[eltern].add(b);
    } else wurzel.add(b);
  }
  return { wurzel, knochen };
}

export interface Zusatz {
  /** +1 = linker Fuß vorn, -1 = rechter Fuß vorn. */
  s: 1 | -1;
  /** Blickrichtung im Figurrahmen: Drehung um y, 0 = zur Nose. */
  blick: number;
  /** Flip- und Revertdrehung des Bretts im Figurrahmen. */
  flip: Quaternion;
  /** Deckneigung durch Lenken (Grad, + = Zehenkante hoch). Die Rollen bleiben am Boden. */
  lenk: number;
  /** Weltoben im Figurrahmen. */
  oben: Vector3;
}

/** Lage eines Gelenks in Bindehaltung. Ohne Angabe die Spielfigur, sonst eine Figur der Besetzung (film/puppe.ts). */
export type Lage = (k: Knochen) => Vector3;

export interface Glied {
  readonly ober: Knochen;
  readonly unter: Knochen;
  readonly ende: Knochen;
  readonly l1: number;
  readonly l2: number;
  /** Inverse Bindebasen (Richtung, Scharnier). */
  readonly b1: Quaternion;
  readonly b2: Quaternion;
}

const mt = new Matrix4();
const bx = new Vector3();
const bz = new Vector3();
/** Drehung, die y auf dir legt und x möglichst auf hinge. */
export function basis(dir: Vector3, hinge: Vector3, out: Quaternion): Quaternion {
  bx.copy(hinge).addScaledVector(dir, -hinge.dot(dir)).normalize();
  bz.crossVectors(bx, dir);
  return out.setFromRotationMatrix(mt.makeBasis(bx, dir, bz));
}

function glied(ober: Knochen, unter: Knochen, ende: Knochen, pol: Vector3, von: Lage = anfang): Glied {
  const a = von(ober);
  const b = von(unter);
  const c = von(ende);
  const l1 = a.distanceTo(b);
  const l2 = b.distanceTo(c);
  const h = new Vector3().crossVectors(pol, c.clone().sub(a)).normalize();
  const d1 = b.clone().sub(a).normalize();
  const d2 = c.clone().sub(b).normalize();
  return { ober, unter, ende, l1, l2, b1: basis(d1, h, new Quaternion()).invert(), b2: basis(d2, h, new Quaternion()).invert() };
}

export const beinGlied = (e: Seite, von: Lage = anfang): Glied => glied(`thigh_${e}`, `calf_${e}`, `foot_${e}`, new Vector3(0, 0, -1), von);
const BEINE: Record<Seite, Glied> = { l: beinGlied('l'), r: beinGlied('r') };
export function armGlied(e: Seite, von: Lage = anfang): Glied {
  // Der Arm ist in Bindehaltung gebeugt: der Ellbogen selbst gibt die Polrichtung vor.
  const s = von(`upperarm_${e}`);
  const h = von(`hand_${e}`).sub(s).normalize();
  const el = von(`lowerarm_${e}`).sub(s);
  el.addScaledVector(h, -el.dot(h));
  return glied(`upperarm_${e}`, `lowerarm_${e}`, `hand_${e}`, el.normalize(), von);
}
const ARME: Record<Seite, Glied> = { l: armGlied('l'), r: armGlied('r') };
export const ARM = ARME.l.l1 + ARME.l.l2;
export const BEIN = BEINE.l.l1 + BEINE.l.l2;
export const GLIEDER = { BEINE, ARME };

const HUEFTE = new Vector3(0, GELENKE.thigh_l[2], GELENKE.thigh_l[3]);
const BECKEN_REL = anfang('pelvis').sub(HUEFTE);
const KNOECHEL = GELENKE.foot_l[2] - SOHLE_Y;

/** Fingerachsen aus der Bindehaltung: Drehung um die eigene Beugeachse, + = zur Handfläche. */
export interface Finger { readonly k: Knochen; readonly achse: Vector3; readonly grad: number; readonly offen: number }
const spitzeVon = (k: Knochen): Vector3 => new Vector3(GELENKE[k][4], GELENKE[k][5], GELENKE[k][6]);
export function fingerListe(e: Seite, von: Lage = anfang, spitze: Lage = spitzeVon): Finger[] {
  const out: Finger[] = [];
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb'] as const) {
    const g = (i: number): Knochen => `${f}_0${i}_${e}` as Knochen;
    const d = (k: Knochen): Vector3 => spitze(k).sub(von(k)).normalize();
    const d1 = d(g(1));
    const d3 = d(g(3));
    let a = new Vector3().crossVectors(d1, d3);
    if (f !== 'thumb') {
      const quer = von(`pinky_01_${e}`).sub(von(`index_01_${e}`)).normalize();
      if (a.dot(quer) < 0) quer.negate();
      a = quer;
    }
    a.normalize();
    const w = f === 'thumb' ? [18, 30, 38] : [62, 78, 52];
    // Entspannte Hand: Zeigefinger fast gerade, nach außen hin mehr gebeugt
    const n = ['index', 'middle', 'ring', 'pinky'].indexOf(f), o = f === 'thumb' ? [4, 6, 8] : [-2 + 6 * n, 8 + 4 * n, 6 + 2 * n];
    for (let i = 0; i < 3; i++) out.push({ k: g(i + 1), achse: a, grad: w[i] as number, offen: o[i] as number });
  }
  return out;
}
const FINGER: Record<Seite, Finger[]> = { l: fingerListe('l'), r: fingerListe('r') };
const HANDACHSE: Record<Seite, Vector3> = { l: (FINGER.l[0] as Finger).achse, r: (FINGER.r[0] as Finger).achse };
const HANDRICHTUNG: Record<Seite, Vector3> = {
  l: anfang('middle_01_l').sub(anfang('hand_l')).normalize(),
  r: anfang('middle_01_r').sub(anfang('hand_r')).normalize(),
};

export interface Loeser {
  readonly wurzel: Object3D;
  readonly knochen: Skelett;
  /** Brettlage im Figurrahmen (Deckoberseite Mitte). */
  readonly brettPos: Vector3;
  readonly brettRot: Quaternion;
  /** Drehungen im Figurrahmen je Knochen, nach loese() aktuell. */
  readonly rahmen: Record<Knochen, Quaternion>;
  /** Gelenklagen im Figurrahmen. */
  readonly lage: Record<Knochen, Vector3>;
  /** Beugung je Bein 0..1 für die Hosenfalten: links, rechts. */
  readonly hocke: [number, number];
  /** Letzter Fehlbetrag der Füße zum Ziel in Metern (Prüfung). */
  readonly fehl: [number, number];
  loese(v: Vektor, z: Zusatz): void;
  /** Setzt eine Drehung im Figurrahmen und rechnet Lage und lokale Drehung nach. */
  setze(k: Knochen, q: Quaternion): void;
  /** Glied aus Gelenkpunkten setzen (Ragdoll). */
  setzeGlied(art: 'bein' | 'arm', e: Seite, knie: Vector3, ende: Vector3, scharnier: Vector3): void;
  setzeBecken(pos: Vector3, q: Quaternion): void;
}

export function createLoeser(): Loeser {
  const { wurzel, knochen } = baueSkelett();
  const rahmen = {} as Record<Knochen, Quaternion>;
  const lage = {} as Record<Knochen, Vector3>;
  const rel = {} as Record<Knochen, Vector3>;
  for (const k of KNOCHEN) {
    rahmen[k] = new Quaternion();
    lage[k] = anfang(k);
    rel[k] = knochen[k].position.clone();
  }
  const brettPos = new Vector3(0, DECK_STACK_HEIGHT, 0);
  const brettRot = new Quaternion();
  const deckRot = new Quaternion();
  const hocke: [number, number] = [0, 0];
  const fehl: [number, number] = [0, 0];

  const q0 = new Quaternion();
  const q1 = new Quaternion();
  const q2 = new Quaternion();
  const q3 = new Quaternion();
  const qLean = new Quaternion();
  const qBecken = new Quaternion();
  const qBrust = new Quaternion();
  const qKopf = new Quaternion();
  const v0 = new Vector3();
  const v1 = new Vector3();
  const v2 = new Vector3();
  const v3 = new Vector3();
  const hueft = new Vector3();
  const pol = new Vector3();
  const dir = new Vector3();
  const hinge = new Vector3();
  const knieP = new Vector3();
  const u1 = new Vector3();
  const u2 = new Vector3();
  const fussZiel: Record<'f' | 'b', Vector3> = { f: new Vector3(), b: new Vector3() };
  const fussRot: Record<'f' | 'b', Quaternion> = { f: new Quaternion(), b: new Quaternion() };
  const handZiel = new Vector3();
  const griff = new Vector3();

  const elternVon = (k: Knochen): Knochen | '' => GELENKE[k][0] as Knochen | '';

  const setzeQ = (k: Knochen, q: Quaternion): void => {
    const e = elternVon(k);
    rahmen[k].copy(q);
    if (e) {
      knochen[k].quaternion.copy(rahmen[e]).invert().multiply(q);
      lage[k].copy(rel[k]).applyQuaternion(rahmen[e]).add(lage[e]);
    } else {
      knochen[k].quaternion.copy(q);
      lage[k].copy(knochen[k].position);
    }
  };
  const dreh = (k: Knochen, lokal: Quaternion): void => {
    const e = elternVon(k) as Knochen;
    setzeQ(k, q3.copy(rahmen[e]).multiply(lokal));
  };
  const euler = (out: Quaternion, yaw: number, pitch: number, roll: number): Quaternion => {
    out.setFromAxisAngle(Y, yaw * DEG);
    out.multiply(q0.setFromAxisAngle(X, -pitch * DEG));
    return out.multiply(q0.setFromAxisAngle(Z, roll * DEG));
  };

  const setzeBecken = (pos: Vector3, q: Quaternion): void => {
    knochen.pelvis.position.copy(pos);
    setzeQ('pelvis', q);
  };
  const beckenAusHuefte = (): void => {
    setzeBecken(v0.copy(BECKEN_REL).applyQuaternion(qBecken).add(hueft), qBecken);
  };

  const setzeGlied = (art: 'bein' | 'arm', e: Seite, knie: Vector3, ende: Vector3, scharnier: Vector3): void => {
    const g = art === 'bein' ? BEINE[e] : ARME[e];
    // Lage des Oberglieds kommt vom Elternknochen.
    const el = elternVon(g.ober) as Knochen;
    lage[g.ober].copy(rel[g.ober]).applyQuaternion(rahmen[el]).add(lage[el]);
    u1.copy(knie).sub(lage[g.ober]).normalize();
    u2.copy(ende).sub(knie).normalize();
    setzeQ(g.ober, basis(u1, scharnier, q1).multiply(g.b1));
    setzeQ(g.unter, basis(u2, scharnier, q1).multiply(g.b2));
    setzeQ(g.ende, rahmen[g.unter]);
  };

  /** Zwei-Knochen-Rechnung zum Ziel; gibt den Fehlbetrag zurück. */
  const greife = (art: 'bein' | 'arm', e: Seite, ziel: Vector3, p: Vector3): number => {
    const g = art === 'bein' ? BEINE[e] : ARME[e];
    const el = elternVon(g.ober) as Knochen;
    const start = v1.copy(rel[g.ober]).applyQuaternion(rahmen[el]).add(lage[el]);
    dir.copy(ziel).sub(start);
    const d = dir.length();
    const max = (g.l1 + g.l2) * 0.997;
    const r = klemme(d, 0.12, max);
    dir.divideScalar(d || 1);
    hinge.crossVectors(p, dir);
    if (hinge.lengthSq() < 1e-6) hinge.crossVectors(Y, dir);
    if (hinge.lengthSq() < 1e-6) hinge.copy(X);
    hinge.normalize();
    const cosA = klemme((g.l1 * g.l1 + r * r - g.l2 * g.l2) / (2 * g.l1 * r), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    // Senkrechte zum Ziel in Polrichtung.
    v2.crossVectors(dir, hinge);
    knieP.copy(start).addScaledVector(dir, g.l1 * cosA).addScaledVector(v2, g.l1 * sinA);
    v3.copy(start).addScaledVector(dir, r);
    setzeGlied(art, e, knieP, v3, hinge);
    return Math.max(0, d - max);
  };

  const loese = (v: Vektor, z: Zusatz): void => {
    const c = (k: keyof typeof K): number => v[K[k]] as number;
    const s = z.s;
    const vorn: Seite = s > 0 ? 'l' : 'r';
    const hint: Seite = s > 0 ? 'r' : 'l';

    // --- Brett
    const piv = c('bPivot');
    const pivY = -(DECK.thickness + DECK.truckHeight) * Math.min(1, Math.abs(piv) / 0.1);
    q1.setFromAxisAngle(Y, s * c('bYaw') * DEG);
    q1.multiply(q0.setFromAxisAngle(X, c('bPitch') * DEG));
    q1.multiply(q0.setFromAxisAngle(Z, s * c('bRoll') * DEG));
    v0.set(0, pivY, -piv);
    brettPos.copy(v0).applyQuaternion(q1).negate().add(v0);
    brettPos.x += s * c('bT');
    brettPos.y += DECK_STACK_HEIGHT + c('bH');
    brettPos.z -= c('bN');
    brettRot.copy(q1).multiply(z.flip);
    deckRot.copy(brettRot).multiply(q0.setFromAxisAngle(Z, s * z.lenk * DEG));

    // Nach einer halben Schaufeldrehung stehen die Füße auf dem vertauschten Brett: vorn bleibt vorn.
    v0.set(0, 0, -1).applyQuaternion(z.flip);
    v1.set(0, 1, 0).applyQuaternion(z.flip);
    const wende = v0.z > 0 && v1.y > 0 ? -1 : 1;
    if (wende < 0) deckRot.multiply(q0.setFromAxisAngle(Y, Math.PI));

    // --- Füße: Ziel und Drehung
    for (const f of ['f', 'b'] as const) {
      const lock = klemme(c(`f${f}Lock`), 0, 1);
      const T = s * c(`f${f}T`);
      const N = -c(`f${f}N`);
      const H = c(`f${f}H`);
      const pitch = c(`f${f}Pitch`);
      const deck = deckSurfaceAt(wende * T, wende * N);
      const ziel = fussZiel[f];
      const heb = H + Math.sin(Math.min(60, Math.abs(pitch)) * DEG) * 0.07;
      ziel.set(T, DECK_STACK_HEIGHT + heb, N);
      if (lock > 0) {
        v0.set(wende * deck.x, deck.y + heb, wende * deck.z).applyQuaternion(deckRot).add(brettPos);
        ziel.lerp(v0, lock);
      }
      const q = fussRot[f];
      q.identity();
      if (lock > 0) q.slerp(deckRot, lock);
      // Die Sohle folgt der Wölbung an Nose und Tail.
      if (lock > 0) {
        const vor = deckSurfaceAt(wende * T, wende * (N - 0.05)).y;
        const zur = deckSurfaceAt(wende * T, wende * (N + 0.05)).y;
        q.multiply(q0.setFromAxisAngle(X, Math.atan2(vor - zur, 0.1) * lock));
      }
      q.multiply(q0.setFromAxisAngle(Y, -s * 90 * DEG));
      q.multiply(euler(q2, s * c(`f${f}Yaw`), pitch, s * c(`f${f}Roll`)));
      // Von der Schuhmitte zum Knöchel.
      ziel.add(v0.set(0, KNOECHEL, FUSS_VOR).applyQuaternion(q));
    }

    // --- Becken
    qLean.setFromAxisAngle(Z, -s * c('leanT') * DEG);
    qLean.multiply(q0.setFromAxisAngle(X, -c('leanN') * DEG));
    hueft.set(s * c('hipT'), c('hipH'), -c('hipN')).applyQuaternion(qLean);
    hueft.y += DECK_STACK_HEIGHT;
    qBecken.copy(qLean).multiply(q0.setFromAxisAngle(Y, -s * 90 * DEG));
    qBecken.multiply(euler(q2, s * c('hipYaw'), c('hipPitch'), s * c('hipRoll')));

    // Greifpunkt vorab: Hüfte kommt zum Brett, wenn der Arm nicht reicht.
    const gf = klemme(c('gfW'), 0, 1);
    const gb = klemme(c('gbW'), 0, 1);
    const punkt = (f: 'f' | 'b', out: Vector3): Vector3 => {
      const T = s * c(`g${f}T`);
      const N = -c(`g${f}N`);
      const deck = deckSurfaceAt(wende * T, wende * N);
      out.set(wende * deck.x, deck.y - 0.008, wende * deck.z).applyQuaternion(deckRot).add(brettPos);
      const fest = klemme(c(`g${f}P`), 0, 1);
      return fest > 0 ? out.lerp(v3.set(T, 0, N), fest) : out;
    };

    const rumpf = (): void => {
      beckenAusHuefte();
      const b = c('bend');
      const sd = s * c('side');
      const tw = s * c('twist');
      dreh('spine_01', euler(q2, tw * 0.22, b * 0.3, sd * 0.3));
      dreh('spine_02', euler(q2, tw * 0.33, b * 0.36, sd * 0.35));
      dreh('spine_03', euler(q2, tw * 0.45, b * 0.34, sd * 0.35));
      qBrust.copy(rahmen.spine_03);
    };
    rumpf();

    for (let i = 0; i < 2; i++) {
      // Füße, die am Brett haften, ziehen das Becken heran, wenn das Bein zu kurz ist.
      let geaendert = false;
      for (const f of ['f', 'b'] as const) {
        const e = f === 'f' ? vorn : hint;
        v0.copy(rel[`thigh_${e}`]).applyQuaternion(qBecken).add(lage.pelvis);
        v1.copy(fussZiel[f]).sub(v0);
        const zuviel = v1.length() - BEIN * 0.985;
        if (zuviel > 0) {
          hueft.addScaledVector(v1.normalize(), zuviel * 1.02);
          geaendert = true;
        }
      }
      for (const f of ['f', 'b'] as const) {
        const w = f === 'f' ? gf : gb;
        if (w <= 0) continue;
        const e = f === 'f' ? vorn : hint;
        punkt(f, griff);
        v0.copy(rel[`clavicle_${e}`]).add(rel[`upperarm_${e}`]).applyQuaternion(qBrust).add(lage.spine_03);
        v1.copy(griff).sub(v0);
        const zuviel = v1.length() - (ARM + 0.04);
        if (zuviel > 0) {
          hueft.addScaledVector(v1.normalize(), zuviel * w);
          geaendert = true;
        }
      }
      if (!geaendert) break;
      rumpf();
    }

    // --- Kopf: schaut in Fahrtrichtung, so weit der Hals es zulässt
    v0.set(0, 0, -1).applyQuaternion(qBrust);
    if (v0.y * v0.y > 0.8) v0.set(0, 0, -1).applyQuaternion(qBecken);
    const brustYaw = Math.atan2(-v0.x, -v0.z);
    let d = z.blick - brustYaw;
    d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    const kopfYaw = klemme(d * klemme(c('look'), 0, 1) + s * c('headYaw') * DEG, -78 * DEG, 78 * DEG);
    // Oben für den Kopf: zwischen Figur und Welt, dazu etwas Brustneigung.
    v1.copy(Y).addScaledVector(z.oben, 0.45).normalize();
    qKopf.setFromUnitVectors(Y, v1);
    qKopf.multiply(q0.setFromAxisAngle(Y, brustYaw + kopfYaw));
    q1.copy(qBrust).multiply(q0.setFromAxisAngle(Y, kopfYaw));
    qKopf.slerp(q1, 0.26);
    // Liegt der Körper oder steht er Kopf, folgt der Kopf der Brust statt der Welt.
    v2.copy(Y).applyQuaternion(qBecken);
    const liegt = 1 - klemme((v2.y - 0.15) / 0.3, 0, 1);
    if (liegt > 0) qKopf.slerp(q1, liegt);
    qKopf.multiply(euler(q2, 0, c('headPitch'), s * c('headRoll')));
    q1.copy(qBrust).invert().multiply(qKopf); // Kopf gegen Brust
    q2.identity().slerp(q1, 0.46);
    dreh('neck_01', q2);
    setzeQ('head', qKopf);

    // --- Beine
    for (const f of ['f', 'b'] as const) {
      const e = f === 'f' ? vorn : hint;
      const w = 0.5 * c(`f${f}Yaw`) + 0.3 * c('hipYaw') + (f === 'f' ? c('kneeF') : -c('kneeB'));
      pol.set(0, 0, -1).applyQuaternion(q0.setFromAxisAngle(Y, (-s * 90 + s * w) * DEG)).applyQuaternion(qLean);
      // Kippt der Körper über oder streckt sich das Bein nach vorn, gibt es kein „vorn“ mehr für das Knie. Dann beugt es um die
      // Querachse des Beckens und kippt nicht um, wenn der Fuß an der Hüfte vorbeischwingt.
      v0.copy(rel[`thigh_${e}`]).applyQuaternion(qBecken).add(lage.pelvis);
      v1.copy(fussZiel[f]).sub(v0).normalize();
      const quer = Math.max(liegt, klemme((pol.dot(v1) - 0.55) / 0.35, 0, 1));
      if (quer > 0) pol.lerp(v0.set(-1, 0, 0).applyQuaternion(qBecken).crossVectors(v1, v0), quer).normalize();
      const zu = greife('bein', e, fussZiel[f], pol);
      fehl[f === 'f' ? 0 : 1] = zu;
      setzeQ(`foot_${e}`, fussRot[f]);
      const lock = klemme(c(`f${f}Lock`), 0, 1);
      const auf = c(`f${f}Pitch`);
      dreh(`ball_${e}`, q2.setFromAxisAngle(X, klemme(auf, 0, 45) * (0.55 + 0.35 * lock) * DEG));
      // Beugung für die Stofffalten.
      const t = rahmen[`thigh_${e}`];
      u1.set(0, -1, 0).applyQuaternion(t);
      u2.set(0, -1, 0).applyQuaternion(rahmen[`calf_${e}`]);
      const knie = Math.acos(klemme(u1.dot(u2), -1, 1)) / DEG;
      v0.set(0, -1, 0).applyQuaternion(qBecken);
      const huefte = Math.acos(klemme(u1.dot(v0), -1, 1)) / DEG;
      hocke[e === 'l' ? 0 : 1] = klemme((huefte / 78 + knie / 104) / 2, 0, 1.08);
    }

    // --- Arme
    v0.set(0, 0, -1).applyQuaternion(qBrust);
    const by = Math.atan2(-v0.x, -v0.z);
    q1.setFromAxisAngle(Y, by).premultiply(q0.identity().slerp(qLean, 0.8));
    // Je weiter die Brust kippt, desto mehr zählt nur noch sie: Kopfüber gibt es kein „vorn“ in der Ebene, die Ellenbogen sprängen.
    const auf = klemme((v1.copy(Y).applyQuaternion(qBrust).y - 0.3) / 0.35, 0, 1);
    const qArm = qKopf.copy(q1).slerp(qBrust, 1 - 0.5 * auf * auf * (3 - 2 * auf)); // qKopf wird nicht mehr gebraucht
    for (const f of ['f', 'b'] as const) {
      const e = f === 'f' ? vorn : hint;
      const aussen = e === 'l' ? -1 : 1;
      const O = c(`h${f}O`);
      const U = c(`h${f}U`);
      const F = c(`h${f}F`);
      const w = f === 'f' ? gf : gb;
      // Schlüsselbein folgt der Hand ein wenig.
      const hoch = klemme(U + 0.55, -0.1, 1.3) * 15;
      const vor = klemme(F, -0.6, 0.9) * 13;
      q2.setFromAxisAngle(Z, aussen * hoch * DEG).multiply(q0.setFromAxisAngle(Y, aussen * vor * DEG));
      dreh(`clavicle_${e}`, q2);
      v0.copy(rel[`upperarm_${e}`]).applyQuaternion(rahmen[`clavicle_${e}`]).add(lage[`clavicle_${e}`]);
      handZiel.set(aussen * O, U, -F).multiplyScalar(ARM).applyQuaternion(qArm).add(v0);
      if (w > 0) {
        punkt(f, griff);
        // Handgelenk über und außerhalb der Kante, die Finger greifen herum.
        const T = s * c(`g${f}T`);
        const N = -c(`g${f}N`);
        const ende = Math.abs(N) > 0.3;
        v1.set(ende ? 0 : Math.sign(T) * 0.055, 0.075, ende ? Math.sign(N) * 0.055 : 0).applyQuaternion(deckRot);
        const fest = klemme(c(`g${f}P`), 0, 1);
        if (fest > 0) v1.lerp(v3.set(0, 0.075, 0), fest);
        v2.copy(griff).add(v1);
        handZiel.lerp(v2, w);
      }
      pol.set(aussen * 0.34, -0.62, 0.62).applyQuaternion(qArm);
      v1.copy(handZiel).sub(v0).normalize();
      pol.applyQuaternion(q0.setFromAxisAngle(v1, aussen * c(`h${f}E`) * DEG));
      // Kopfüber beginnt das früher, dort läuft der Arm auf dem Weg in die Hocke durch die Polrichtung hindurch.
      const ab = 0.8 - 0.05 * (1 - auf);
      // Zeigt der Arm genau in Polrichtung, wüsste der Ellenbogen nicht wohin: Dann geht er nach außen.
      const laengs = klemme((Math.abs(pol.normalize().dot(v1)) - ab) / 0.18, 0, 1);
      if (laengs > 0) pol.lerp(v2.set(aussen, 0, 0).applyQuaternion(qBrust), laengs);
      greife('arm', e, handZiel, pol);
      // Hand: leicht gebeugt, beim Greifen auf den Griffpunkt gerichtet.
      q1.copy(rahmen[`lowerarm_${e}`]).multiply(q0.setFromAxisAngle(HANDACHSE[e], c(`h${f}W`) * DEG));
      if (w > 0) {
        v1.copy(HANDRICHTUNG[e]).applyQuaternion(q1);
        v2.copy(griff).sub(lage[`hand_${e}`]).normalize();
        q2.setFromUnitVectors(v1, v2);
        q0.identity().slerp(q2, w);
        q1.premultiply(q0);
      }
      setzeQ(`hand_${e}`, q1);
      // Negativ heißt: Die Hand ist auch am Griffpunkt offen, weil das Brett gerade fliegt.
      const zu = c(`h${f}C`), curl = klemme(zu + (0.62 + Math.min(0, zu) - zu) * w, 0, 1);
      for (const fi of FINGER[e]) dreh(fi.k, q2.setFromAxisAngle(fi.achse, (fi.offen + (fi.grad - fi.offen) * curl) * DEG));
    }
  };

  return { wurzel, knochen, brettPos, brettRot, rahmen, lage, hocke, fehl, loese, setze: setzeQ, setzeGlied, setzeBecken };
}
