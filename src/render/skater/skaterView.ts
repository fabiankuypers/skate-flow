/**
 * src/render/skater/skaterView.ts: Die Spielfigur mit Brett. Hängt nur am interpolierten Snapshot: Wurzel = pos und rot,
 * Haltung = haltung.ts nach (pose, poseVariant, posePhase), Übergänge und Federn = bewegung.ts, Skelett = loeser.ts,
 * Sturz = sturz.ts. Brett = boardFlipRotation(flipId, flipPhase), solange flipId gesetzt ist, auch unter einem Grab.
 *
 * Aufbau: group -> rahmen (pos, rot) -> figur (Knochen, Netze) und brett
 *               -> kontakt (Fleck auf der Fläche, Weltlage)
 */

import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { BoardConfig, SimSnapshot, SkaterSnapshot } from '../../core/types';
import type { SkaterView } from '../types';
import { createBewegung } from './bewegung';
import { createBrettWurf } from './brettWurf';
import { createBoardModel, type BoardModelExtras } from './board';
import { DECK_STACK_HEIGHT } from './deckGeometry';
import { specialDrehung } from './haltung';
import { klemme, stufe, vektor, type Vektor } from './kanal';
import { createKontakt } from './kontakt';
import { createKostueme } from './kostuem';
import { createReiseKostuem } from './reiseKostuem';
import { createKrone } from './krone';
import { BRETT, LOOK } from '../../look/shared';
import { createLoeser, type Loeser, type Zusatz } from './loeser';
import { createModell, ladeFigur } from './modell';
import { boardFlipRotation } from './poses';
import { createSturz } from './sturz';

// Früh anfordern: das Laden läuft neben dem Aufbau der Map.
void ladeFigur()?.catch(() => undefined);

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
/** Um diesen Punkt (Körperschwerpunkt in der Hocke, m über den Rollen) dreht ein Überschlag. */
const DREHPUNKT = 0.72;
const zuFuss = (k: SkaterSnapshot): boolean => k.pose === 'walk' || k.pose === 'walkJump' || k.pose === 'climb' || k.pose === 'hang' || k.pose === 'kante';

export interface SkaterViewExtras extends SkaterView {
  readonly board: BoardModelExtras;
  readonly loeser: Loeser;
  /** Zuletzt gezeigter Kanalvektor samt Federn (Prüfseite, Tests). */
  readonly haltung: Vektor;
  readonly rahmen: Object3D;
  readonly brett: Object3D;
  readonly triangles: number;
  readonly fertig: boolean;
  readonly bereit: Promise<void>;
}

/** Tempo des Kopfkreisels. */
const KREISEL_RAD_S = 9.5;
/** So groß macht die Wunderkiste. */
const RIESE = 2.4;
/** Sitz der Krone über dem Kopfgelenk. */
const KRONE_HOCH = 0.158, KRONE_VOR = 0.02;

export function createSkaterView(board: BoardConfig, gold = false, kleid: string | null = null): SkaterViewExtras {
  const group = new Group();
  group.name = 'skater';
  const rahmen = new Object3D();
  rahmen.name = 'rahmen';
  group.add(rahmen);
  const l = createLoeser();
  rahmen.add(l.wurzel);
  const modell = createModell(l.wurzel, l.knochen, kleid);
  const boardModel = createBoardModel(board, gold);
  const brett = new Object3D();
  brett.name = 'brett';
  brett.add(boardModel.group);
  rahmen.add(brett);
  const wurf = createBrettWurf(group, brett, boardModel.group, boardModel.fahrwerk);
  const krone = createKrone();
  krone.group.position.set(0, KRONE_HOCH, KRONE_VOR);
  krone.group.rotation.set(-0.1, 0, 0.13);
  krone.group.visible = false;
  l.knochen.head.add(krone.group);
  const kostueme = createKostueme(rahmen, brett, l.knochen);
  const reise = createReiseKostuem(l.knochen);
  const kontakt = createKontakt();
  group.add(kontakt.mesh);
  const beweg = createBewegung();
  const sturz = createSturz();

  const v = vektor();
  const z: Zusatz = { s: 1, blick: 0, flip: new Quaternion(), lenk: 0, oben: beweg.oben };
  const wurzelQ = new Quaternion();
  const m = new Matrix4();
  const q = new Quaternion();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const bPos = new Vector3();
  const bRot = new Quaternion();
  const posAlt = new Vector3();
  let tickAlt = -1;
  let poseAlt = '';
  let erst = true;
  let gross = 1, dehn = 0;
  /** Kopfkreisel und Impossible im Manual: Der Körper dreht sich, das Brett rollt geradeaus weiter. */
  let kreisel = 0;

  /** Wurzeldrehung; beim Revert drehen Körper und Brett gemeinsam und stetig um 180 Grad. */
  const wurzelDrehung = (k: SkaterSnapshot): void => {
    wurzelQ.set(k.rot.x, k.rot.y, k.rot.z, k.rot.w);
    if (k.pose !== 'revert') return;
    const n = k.surface ? a.set(k.surface.normal.x, k.surface.normal.y, k.surface.normal.z) : a.set(k.up.x, k.up.y, k.up.z);
    // Endlage: Nose gegen die Fahrt, wenn rückwärts gerollt wird. Die Fahrtrichtung kommt aus der Geschwindigkeit.
    b.set(k.vel.x, k.vel.y, k.vel.z);
    if (b.lengthSq() < 0.25) b.set(k.forward.x, k.forward.y, k.forward.z);
    if (k.fakie) b.negate();
    b.addScaledVector(n, -b.dot(n));
    if (b.lengthSq() < 1e-6) return;
    b.normalize();
    c.crossVectors(b, n).normalize(); // rechts
    wurzelQ.setFromRotationMatrix(m.makeBasis(c, n, b.negate()));
    const p = klemme(k.posePhase, 0, 1);
    const e = p * p * (3 - 2 * p);
    wurzelQ.multiply(q.setFromAxisAngle(Y, Math.PI * (1 - e)));
  };

  let drehsinn: 1 | -1 = 1;
  /** Salto und Schraube der Luft-Specials um den Körperschwerpunkt. */
  const ueberschlag = (k: SkaterSnapshot): void => {
    if (poseAlt !== 'special') drehsinn = k.airYawDeg < 0 ? -1 : 1;
    const [salto, schraube, schraeg] = specialDrehung(k.poseVariant, klemme(k.posePhase, 0, 1));
    if (salto === 0 && schraube === 0) return;
    const punkt = zuFuss(k) ? 0.98 : DREHPUNKT;
    a.set(0, punkt, 0).applyQuaternion(rahmen.quaternion).add(rahmen.position);
    rahmen.quaternion.multiply(q.setFromAxisAngle(Z, drehsinn * schraeg * (Math.PI / 180)));
    rahmen.quaternion.multiply(q.setFromAxisAngle(Y, drehsinn * schraube * Math.PI * 2));
    rahmen.quaternion.multiply(q.setFromAxisAngle(X, salto * Math.PI * 2));
    rahmen.position.copy(a).sub(b.set(0, punkt, 0).applyQuaternion(rahmen.quaternion));
  };

  /** Vorwärts, rückwärts oder seitlich um den Körperschwerpunkt, in einer ganzen Umdrehung zum laufenden Grab. */
  const koerperSalto = (d: NonNullable<SkaterSnapshot['salto']>): void => {
    const p = klemme(d.phase, 0, 1), e = 0.35 * p + 0.65 * p * p * (3 - 2 * p);
    a.set(0, DREHPUNKT, 0).applyQuaternion(rahmen.quaternion).add(rahmen.position);
    if (d.rolle !== 0) rahmen.quaternion.multiply(q.setFromAxisAngle(Z, d.rolle * e * Math.PI * 2));
    if (d.ueber !== 0) rahmen.quaternion.multiply(q.setFromAxisAngle(X, d.ueber * e * Math.PI * 2));
    rahmen.position.copy(a).sub(b.set(0, DREHPUNKT, 0).applyQuaternion(rahmen.quaternion));
  };

  const update = (snapshot: SimSnapshot, dtS: number): void => {
    const dt = Number.isFinite(dtS) ? klemme(dtS, 0, 0.1) : 0;
    const k = snapshot.skater;
    a.set(k.pos.x, k.pos.y, k.pos.z);
    // Versetzt oder neu gestartet: nichts nachziehen.
    if (!erst && (a.distanceTo(posAlt) > 4 || snapshot.tick < tickAlt)) {
      beweg.zurueck();
      sturz.ende();
      erst = true;
    }
    posAlt.copy(a);
    tickAlt = snapshot.tick;

    krone.group.visible = snapshot.koenig?.krone ?? false;
    const s: 1 | -1 = k.stance === 'switch' ? -1 : 1;
    const faellt = k.pose === 'bail';
    if (faellt && poseAlt !== 'bail' && !erst) sturz.start(k, rahmen, l, brett);

    wurzelDrehung(k);
    // Wunderkiste „Riesig“: weich wachsen und schrumpfen, mit Nachschwingen.
    const ziel = snapshot.effekt?.id === 'riese' ? RIESE : 1;
    dehn += ((ziel - gross) * 90 - dehn * 11) * dt;
    gross = klemme(gross + dehn * dt, 0.6, RIESE * 1.4);
    rahmen.scale.setScalar(gross);
    rahmen.position.set(k.pos.x, k.pos.y, k.pos.z);
    rahmen.quaternion.copy(wurzelQ);
    beweg.schritt(k, wurzelQ, dt);
    if (k.pose === 'special' || (k.pose === 'walkJump' && k.poseVariant !== null)) ueberschlag(k);
    if (k.salto) koerperSalto(k.salto);
    beweg.federn(k, v, dt);

    if (k.flipId) {
      const f = boardFlipRotation(k.flipId, k.flipPhase);
      z.flip.set(f.x, f.y, f.z, f.w);
    } else if (k.pose === 'revert') z.flip.identity();
    else z.flip.set(k.boardRel.x, k.boardRel.y, k.boardRel.z, k.boardRel.w);
    z.s = s;
    z.blick = beweg.blick;
    z.lenk = beweg.lenk;

    const istSturz = faellt && sturz.aktiv;
    l.loese(v, z);
    bPos.copy(l.brettPos);
    bRot.copy(l.brettRot);

    if (istSturz) {
      sturz.schritt(k, dt);
      sturz.zeige(rahmen, l);
      brettAusWelt(1);
    } else if (k.pose === 'getup') {
      if (sturz.aktiv) sturz.merke(rahmen, l0());
      const p = klemme(k.posePhase, 0, 1);
      if (sturz.gemerkt) {
        sturz.mische(rahmen, l, 1 - stufe(0, 0.62, p));
        brettAusWelt(1 - stufe(0.05, 0.6, p));
      }
    } else sturz.ende();

    brett.position.copy(bPos);
    brett.quaternion.copy(bRot);
    boardModel.lenke(istSturz ? 0 : s * z.lenk);
    if (zuFuss(k)) boardModel.roll(0.6 * dt);
    else if (k.contactPoint && !k.grind && !faellt) {
      // Rollen drehen mit der Fahrt, rückwärts rückwärts.
      a.set(k.vel.x, k.vel.y, k.vel.z);
      b.set(0, 0, -1).applyQuaternion(wurzelQ);
      boardModel.roll(a.dot(b) * dt);
    } else boardModel.roll(4 * dt);

    // Aus dem Kopfkreisel dreht er auf dem kürzesten Weg zurück nach vorn.
    if (k.pose !== 'bail' && k.poseVariant === 'disco_headspin') kreisel = (kreisel + s * KREISEL_RAD_S * dt) % (Math.PI * 2);
    else if (k.poseVariant === 'flat_halfcab' || (k.poseVariant === 'flat_onefoot' && k.flipId === 'impossible')) kreisel = s * Math.PI * 2 * stufe(0.05, 0.95, k.flipPhase);
    else kreisel = Math.abs(kreisel) < 1e-3 ? 0 : (kreisel - Math.round(kreisel / (Math.PI * 2)) * Math.PI * 2) * Math.exp(-dt * 7);
    l.wurzel.rotation.y = kreisel;
    kostueme.update(istSturz ? null : k.poseVariant, s, dt);
    reise.update(snapshot.reise, dt);
    rahmen.visible = snapshot.reise?.verdeckt !== true;
    modell.muster(kostueme.stoff);
    modell.hocke(l.hocke[0], l.hocke[1]);
    rahmen.updateMatrixWorld(true);
    wurf.update(k, zuFuss(k), istSturz ? 0 : s * z.lenk * (Math.PI / 180), dt);
    brett.updateMatrixWorld(true);
    brett.matrixWorld.decompose(a, q, b);
    if (zuFuss(k)) {
      a.set(k.pos.x, k.pos.y + DECK_STACK_HEIGHT, k.pos.z);
      q.copy(wurzelQ);
    }
    kontakt.update(k, a, q);
    LOOK.lookFigur.value.set(a.x, a.y, a.z, rahmen.visible && group.visible ? 1 : 0);
    l.knochen.head.getWorldPosition(LOOK.lookFigurK.value);
    BRETT.nose.set(0, 0, -1).applyQuaternion(q);
    BRETT.oben.set(0, 1, 0).applyQuaternion(q);
    poseAlt = k.pose;
    erst = false;
  };

  /** Ragdoll-Lage des letzten Bildes, bevor die gelöste Haltung sie überschreibt. */
  const l0 = (): Loeser => {
    sturz.zeige(rahmen, l);
    return l;
  };
  const brettAusWelt = (w: number): void => {
    if (w <= 0) return;
    rahmen.updateMatrixWorld(true);
    a.copy(sturz.brettPos).applyMatrix4(m.copy(rahmen.matrixWorld).invert());
    q.copy(rahmen.quaternion).invert().multiply(sturz.brettRot);
    bPos.lerp(a, w);
    bRot.slerp(q, w);
  };

  return {
    group,
    board: boardModel,
    loeser: l,
    haltung: v,
    rahmen,
    brett,
    get triangles() {
      return modell.triangles + boardModel.triangles + wurf.triangles;
    },
    get fertig() {
      return modell.fertig;
    },
    bereit: modell.bereit,
    update,
    setBoard(config) {
      boardModel.setConfig(config);
    },
    dispose() {
      modell.dispose();
      wurf.dispose();
      boardModel.dispose();
      kontakt.dispose();
      LOOK.lookFigur.value.w = 0;
      krone.dispose();
      kostueme.dispose();
      reise.dispose();
    },
  };
}

