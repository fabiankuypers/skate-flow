/**
 * src/render/skater/sturz.ts: Kleine Ragdoll für den Sturz, nur Ansicht. 14 Punkte mit festen Abständen (Verlet) in
 * Weltkoordinaten, eine Bodenebene aus dem Snapshot, das Becken weich an die Snapshot-Position gebunden, damit Figur,
 * Kamera und Wiedereinstieg zusammenbleiben. Das Brett fliegt frei weg und liegt beim Aufstehen wieder unter den Füßen.
 */

import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { SkaterSnapshot } from '../../core/types';
import { DECK, DECK_STACK_HEIGHT } from './deckGeometry';
import { klemme } from './kanal';
import { createLoeser, type Loeser } from './loeser';
import { KNOCHEN, type Knochen } from './masse';

const PUNKTE = ['pelvis', 'thigh_l', 'thigh_r', 'spine_03', 'upperarm_l', 'upperarm_r', 'head', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'] as const;
type P = (typeof PUNKTE)[number];
const I = Object.fromEntries(PUNKTE.map((p, i) => [p, i])) as Record<P, number>;
/** Körperradius am Punkt: so weit bleibt er über dem Boden. */
const DICKE: Record<P, number> = {
  pelvis: 0.13, thigh_l: 0.12, thigh_r: 0.12, spine_03: 0.13, upperarm_l: 0.09, upperarm_r: 0.09, head: 0.10,
  lowerarm_l: 0.055, lowerarm_r: 0.055, hand_l: 0.04, hand_r: 0.04, calf_l: 0.075, calf_r: 0.075, foot_l: 0.07, foot_r: 0.07,
};
/** Feste Abstände: Rumpf als steifes Gerüst, Glieder als Ketten. */
const STAEBE: readonly (readonly [P, P])[] = [
  ['pelvis', 'thigh_l'], ['pelvis', 'thigh_r'], ['thigh_l', 'thigh_r'], ['pelvis', 'spine_03'], ['thigh_l', 'spine_03'], ['thigh_r', 'spine_03'],
  ['spine_03', 'upperarm_l'], ['spine_03', 'upperarm_r'], ['upperarm_l', 'upperarm_r'], ['spine_03', 'head'], ['upperarm_l', 'head'], ['upperarm_r', 'head'],
  ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'],
  ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r'],
];
/** Mindest- und Höchstabstände (Anteil der Bindelänge): Gelenke klappen nicht durch, der Rumpf knickt nur begrenzt. */
const GRENZEN: readonly (readonly [P, P, number, number])[] = [
  ['thigh_l', 'foot_l', 0.42, 1.0], ['thigh_r', 'foot_r', 0.42, 1.0], ['upperarm_l', 'hand_l', 0.4, 1.12], ['upperarm_r', 'hand_r', 0.4, 1.12],
  ['calf_l', 'calf_r', 0.55, 3.2], ['foot_l', 'foot_r', 0.4, 2.6], ['spine_03', 'calf_l', 0.42, 1.02], ['spine_03', 'calf_r', 0.42, 1.02],
  ['thigh_l', 'upperarm_l', 0.72, 1.08], ['thigh_r', 'upperarm_r', 0.72, 1.08], ['thigh_l', 'upperarm_r', 0.8, 1.08], ['thigh_r', 'upperarm_l', 0.8, 1.08],
  ['pelvis', 'head', 0.72, 1.02], ['hand_l', 'pelvis', 0.5, 3], ['hand_r', 'pelvis', 0.5, 3],
];
const MASSE: Partial<Record<P, number>> = { pelvis: 0.35, spine_03: 0.4, thigh_l: 0.6, thigh_r: 0.6, head: 0.9 };

export interface Sturz {
  readonly aktiv: boolean;
  /** Gibt es eine Haltung, aus der er aufsteht? Nach dem Zurücksetzen nicht: Da steht er gleich an der neuen Stelle auf. */
  readonly gemerkt: boolean;
  start(k: SkaterSnapshot, gruppe: Object3D, l: Loeser, brett: Object3D): void;
  schritt(k: SkaterSnapshot, dt: number): void;
  /** Ragdoll in den Löser schreiben (Figurrahmen von gruppe). */
  zeige(gruppe: Object3D, l: Loeser): void;
  /** Weltlage des fliegenden Bretts. */
  readonly brettPos: Vector3;
  readonly brettRot: Quaternion;
  /** Haltung am Sturzende festhalten, um daraus aufzustehen. */
  merke(gruppe: Object3D, l: Loeser): void;
  /** Aufstehen: gemerkte Haltung (Anteil w) über die gelöste legen. */
  mische(gruppe: Object3D, l: Loeser, w: number): void;
  ende(): void;
}

export function createSturz(): Sturz {
  const n = PUNKTE.length;
  const pos = PUNKTE.map(() => new Vector3());
  const alt = PUNKTE.map(() => new Vector3());
  const inv = PUNKTE.map((p) => MASSE[p] ?? 1);
  const mess = createLoeser(); // Bindelage als Maßstab
  const lang = (a: P, b: P): number => mess.lage[a].distanceTo(mess.lage[b]);
  const staebe = STAEBE.map(([a, b]) => [I[a], I[b], lang(a, b)] as const);
  const grenzen = GRENZEN.map(([a, b, lo, hi]) => [I[a], I[b], lang(a, b) * lo, lang(a, b) * hi] as const);

  const normal = new Vector3(0, 1, 0);
  const boden = new Vector3();
  const vel = new Vector3();
  const d = new Vector3();
  const d2 = new Vector3();
  const m = new Matrix4();
  const q = new Quaternion();
  const inQ = new Quaternion();
  const bx = new Vector3();
  const by = new Vector3();
  const bz = new Vector3();
  const L: Vector3[] = PUNKTE.map(() => new Vector3());
  let aktiv = false;
  let gemerkt = false;
  let rest = 0;
  let saat = 1;

  const brettPos = new Vector3();
  const brettRot = new Quaternion();
  const brettVel = new Vector3();
  const brettDreh = new Vector3();
  const merkPos = new Vector3();
  const merkQ = {} as Record<Knochen, Quaternion>;
  for (const k of KNOCHEN) merkQ[k] = new Quaternion();

  const ebene = (k: SkaterSnapshot): void => {
    if (k.surface) normal.set(k.surface.normal.x, k.surface.normal.y, k.surface.normal.z);
    else normal.lerp(d.set(0, 1, 0), 0.2).normalize();
    boden.set(k.pos.x, k.pos.y, k.pos.z);
  };
  const zufall = (): number => {
    saat = (saat * 16807) % 2147483647;
    return saat / 2147483647 - 0.5;
  };

  const teilschritt = (k: SkaterSnapshot, h: number): void => {
    vel.set(k.vel.x, k.vel.y, k.vel.z);
    const luft = k.contactPoint === null;
    // Schutzspannung am Anfang (Arme fangen ab), dann schlaff.
    for (let i = 0; i < n; i++) {
      const p = pos[i] as Vector3;
      const a = alt[i] as Vector3;
      d.copy(p).sub(a).multiplyScalar(0.998);
      const hoehe = d2.copy(p).sub(boden).dot(normal) - DICKE[PUNKTE[i] as P];
      if (hoehe < 0.012) {
        // Reibung: Gleiten gegen die Geschwindigkeit des Snapshots abbremsen.
        const vn = d.dot(normal);
        d.addScaledVector(normal, -vn);
        d2.copy(vel).multiplyScalar(h);
        d2.addScaledVector(normal, -d2.dot(normal));
        d.lerp(d2, 1 - Math.exp(-h * 17));
        d.addScaledVector(normal, Math.max(vn, 0) * 0.6);
      }
      a.copy(p);
      p.add(d);
      p.y -= 9.81 * 1.5 * h * h * (luft ? 0.75 : 1);
    }
    // Weiche Bindung an die Snapshot-Position.
    const becken = pos[I.pelvis] as Vector3;
    d.copy(boden).addScaledVector(normal, 0.22).sub(becken);
    const hn = d.dot(normal);
    d.addScaledVector(normal, -hn * (luft ? 0 : 0.86));
    d.multiplyScalar(1 - Math.exp(-h * (luft ? 16 : 11)));
    for (const i of [I.pelvis, I.thigh_l, I.thigh_r, I.spine_03]) {
      (pos[i] as Vector3).add(d);
      (alt[i] as Vector3).addScaledVector(d, 0.8);
    }
    for (let it = 0; it < 7; it++) {
      for (const [a, b, l0] of staebe) stab(a, b, l0);
      for (const [a, b, lo, hi] of grenzen) {
        const l = (pos[a] as Vector3).distanceTo(pos[b] as Vector3);
        if (l < lo) stab(a, b, lo, 0.6);
        else if (l > hi) stab(a, b, hi, 0.6);
      }
      for (let i = 0; i < n; i++) {
        const p = pos[i] as Vector3;
        const tief = d2.copy(p).sub(boden).dot(normal) - DICKE[PUNKTE[i] as P];
        if (tief < 0) p.addScaledVector(normal, -tief);
      }
    }
    // Knie und Ellbogen knicken in die richtige Richtung.
    by.copy(pos[I.spine_03] as Vector3).sub(becken).normalize();
    bx.copy(pos[I.thigh_r] as Vector3).sub(pos[I.thigh_l] as Vector3).normalize();
    bz.crossVectors(bx, by).normalize(); // hinten
    for (const e of ['l', 'r'] as const) {
      const knie = pos[I[`calf_${e}`]] as Vector3;
      d.copy(pos[I[`thigh_${e}`]] as Vector3).add(pos[I[`foot_${e}`]] as Vector3).multiplyScalar(0.5);
      const vor = -d2.copy(knie).sub(d).dot(bz);
      if (vor < 0.05) knie.addScaledVector(bz, -(0.05 - vor) * 0.35);
    }

    // Brett
    brettVel.y -= 9.81 * 1.25 * h;
    brettPos.addScaledVector(brettVel, h);
    const w = brettDreh.length();
    if (w > 1e-4) brettRot.premultiply(q.setFromAxisAngle(d.copy(brettDreh).divideScalar(w), w * h)).normalize();
    const oben = d.set(0, 1, 0).applyQuaternion(brettRot);
    const auf = oben.dot(normal);
    // Höhe der Unterkante je nach Lage: Rollen, Griffseite oder Kante.
    const halb = auf > 0.6 ? DECK_STACK_HEIGHT : auf < -0.6 ? 0.05 : DECK.width * 0.42;
    const hb = d2.copy(brettPos).sub(boden).dot(normal) - halb;
    if (hb < 0) {
      brettPos.addScaledVector(normal, -hb);
      const vn = brettVel.dot(normal);
      if (vn < 0) brettVel.addScaledVector(normal, -vn * (vn < -1 ? 1.32 : 1));
      brettVel.multiplyScalar(Math.exp(-h * (auf > 0.6 ? 1.6 : 7)));
      // In die nächste stabile Lage kippen.
      const zielO = auf >= -0.1 ? 1 : -1;
      d.crossVectors(oben, d2.copy(normal).multiplyScalar(zielO));
      brettDreh.addScaledVector(d, h * 240);
      brettDreh.multiplyScalar(Math.exp(-h * 13));
    }
  };

  const stab = (a: number, b: number, l0: number, haerte = 1): void => {
    const pa = pos[a] as Vector3;
    const pb = pos[b] as Vector3;
    d.copy(pb).sub(pa);
    const l = d.length() || 1e-6;
    const wa = inv[a] as number;
    const wb = inv[b] as number;
    d.multiplyScalar(((l - l0) / l / (wa + wb)) * haerte);
    pa.addScaledVector(d, wa);
    pb.addScaledVector(d, -wb);
  };

  return {
    get aktiv() {
      return aktiv;
    },
    get gemerkt() {
      return gemerkt;
    },
    brettPos,
    brettRot,
    start(k, gruppe, l, brett) {
      aktiv = true;
      gemerkt = false;
      rest = 0;
      saat = 1 + (Math.abs(Math.round(k.pos.x * 97 + k.pos.z * 131)) % 100000);
      gruppe.updateMatrixWorld(true);
      ebene(k);
      vel.set(k.vel.x, k.vel.y, k.vel.z);
      // Der Körper kippt in Fahrtrichtung über die Füße: oben schneller als unten.
      const h = 1 / 120;
      const flach = d.copy(vel).addScaledVector(normal, -vel.dot(normal));
      const v = flach.length();
      if (v > 0.5) flach.divideScalar(v);
      else flach.set(-1, 0, 0).applyQuaternion(gruppe.quaternion);
      const vor = new Vector3().copy(flach);
      const quer = new Vector3().crossVectors(vor, normal).multiplyScalar(zufall() * 2.4);
      const schub = klemme(v * 0.32, 1.6, 4.2);
      for (let i = 0; i < n; i++) {
        const p = pos[i] as Vector3;
        p.copy(l.lage[PUNKTE[i] as P]);
        const hoch = klemme(p.y / 1.5, 0, 1.2);
        p.applyMatrix4(gruppe.matrixWorld);
        d2.copy(vel).addScaledVector(vor, schub * (hoch * 1.5 - 0.75)).addScaledVector(quer, hoch).addScaledVector(normal, 0.8 * (1 - hoch) + 0.5);
        d2.x += zufall() * 1.2;
        d2.z += zufall() * 1.2;
        (alt[i] as Vector3).copy(p).addScaledVector(d2, -h);
      }
      brett.updateWorldMatrix(true, false);
      brett.matrixWorld.decompose(brettPos, brettRot, d2);
      // Das Brett schießt weg: meist nach vorn, sonst bleibt es zurück.
      const vorn = zufall() > -0.2;
      brettVel.copy(vel).multiplyScalar(vorn ? 1.12 : 0.35).addScaledVector(normal, 1.3 + zufall()).addScaledVector(quer, -1.1);
      brettVel.addScaledVector(vor, vorn ? 1.3 : -0.9);
      brettDreh.copy(vor).multiplyScalar(9 * Math.sign(zufall() || 1)).addScaledVector(normal, zufall() * 9);
    },
    schritt(k, dt) {
      if (!aktiv || dt <= 0) return;
      ebene(k);
      rest += dt;
      const h = 1 / 120;
      let i = 0;
      while (rest >= h && i++ < 16) {
        teilschritt(k, h);
        rest -= h;
      }
      if (i > 16) rest = 0;
    },
    zeige(gruppe, l) {
      gruppe.updateMatrixWorld(true);
      m.copy(gruppe.matrixWorld).invert();
      const u = rest * 120; // zwischen den Schritten weiterführen, sonst ruckelt es bei hoher Bildrate
      for (let i = 0; i < n; i++) (L[i] as Vector3).copy(pos[i] as Vector3).addScaledVector(d.copy(pos[i] as Vector3).sub(alt[i] as Vector3), u).applyMatrix4(m);
      const P0 = (p: P): Vector3 => L[I[p]] as Vector3;
      // Becken
      const rahmen = (r: Vector3, li: Vector3, u0: Vector3, o: Vector3, out: Quaternion): Quaternion => {
        by.copy(o).sub(u0).normalize();
        bx.copy(r).sub(li);
        bx.addScaledVector(by, -bx.dot(by)).normalize();
        bz.crossVectors(bx, by);
        return out.setFromRotationMatrix(m.makeBasis(bx, by, bz));
      };
      const qb = rahmen(P0('thigh_r'), P0('thigh_l'), P0('pelvis'), P0('spine_03'), new Quaternion());
      const qc = rahmen(P0('upperarm_r'), P0('upperarm_l'), P0('spine_03'), P0('head'), new Quaternion());
      l.setzeBecken(P0('pelvis'), qb);
      for (const [k, w] of [['spine_01', 0.3], ['spine_02', 0.66], ['spine_03', 1]] as const) l.setze(k, q.copy(qb).slerp(qc, w));
      l.setze('neck_01', qc);
      l.setze('head', qc);
      for (const e of ['l', 'r'] as const) {
        l.setze(`clavicle_${e}`, qc);
        for (const art of ['bein', 'arm'] as const) {
          const a = P0(art === 'bein' ? `thigh_${e}` : `upperarm_${e}`);
          const b = P0(art === 'bein' ? `calf_${e}` : `lowerarm_${e}`);
          const c = P0(art === 'bein' ? `foot_${e}` : `hand_${e}`);
          // Scharnier aus der Beugeebene, bei gestrecktem Glied aus dem Rumpf.
          d.copy(b).sub(a);
          d2.copy(c).sub(a);
          const pol = art === 'bein' ? bx.set(0, 0, -1).applyQuaternion(qb) : bx.set(e === 'l' ? -0.3 : 0.3, -0.5, 0.8).applyQuaternion(qc);
          by.crossVectors(d, d2);
          bz.crossVectors(pol, d2).normalize();
          const gut = by.length() / Math.max(1e-4, d.length() * d2.length());
          by.normalize();
          if (by.dot(bz) < 0) by.negate();
          bz.lerp(by, klemme(gut * 5, 0, 1)).normalize();
          l.setzeGlied(art, e, b, c, bz);
        }
        // Füße hängen locker, Sohlen nicht durch den Boden.
        inQ.setFromAxisAngle(d.set(1, 0, 0), -0.55);
        l.setze(`foot_${e}`, q.copy(l.rahmen[`calf_${e}`]).multiply(inQ));
        l.setze(`ball_${e}`, l.rahmen[`foot_${e}`]);
        l.setze(`hand_${e}`, l.rahmen[`lowerarm_${e}`]);
        for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb'] as const) for (const i of [1, 2, 3] as const) {
          const kn = `${f}_0${i}_${e}` as Knochen;
          l.setze(kn, l.rahmen[`hand_${e}`]);
        }
        const u1 = d.copy(P0(`calf_${e}`)).sub(P0(`thigh_${e}`)).normalize();
        const u2 = d2.copy(P0(`foot_${e}`)).sub(P0(`calf_${e}`)).normalize();
        const knie = Math.acos(klemme(u1.dot(u2), -1, 1));
        const huefte = Math.acos(klemme(-u1.dot(by.set(0, 1, 0).applyQuaternion(qb)), -1, 1));
        l.hocke[e === 'l' ? 0 : 1] = klemme((huefte / 1.36 + knie / 1.81) / 2, 0, 1);
      }
    },
    merke(gruppe, l) {
      // Welt, damit die Figur beim Aufstehen nicht mit dem Rahmen springt.
      gruppe.updateMatrixWorld(true);
      merkPos.copy(l.lage.pelvis).applyMatrix4(gruppe.matrixWorld);
      for (const k of KNOCHEN) merkQ[k].copy(gruppe.quaternion).multiply(l.rahmen[k]);
      aktiv = false;
      gemerkt = true;
    },
    mische(gruppe, l, w) {
      if (w <= 0) return;
      gruppe.updateMatrixWorld(true);
      inQ.copy(gruppe.quaternion).invert();
      d.copy(merkPos).applyMatrix4(m.copy(gruppe.matrixWorld).invert());
      d.lerpVectors(l.lage.pelvis, d, w);
      const neu = KNOCHEN.map((k) => new Quaternion().copy(l.rahmen[k]).slerp(q.copy(inQ).multiply(merkQ[k]), w));
      l.setzeBecken(d, neu[0] as Quaternion);
      for (let i = 1; i < KNOCHEN.length; i++) l.setze(KNOCHEN[i] as Knochen, neu[i] as Quaternion);
    },
    ende() {
      aktiv = false;
      gemerkt = false;
    },
  };
}
