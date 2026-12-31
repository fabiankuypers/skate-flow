/**
 * src/render/skater/brettWurf.ts: Flip zu Fuß. Das alte Brett fliegt in hohem Bogen davon, bis es am Himmel nur noch aufblitzt, und von irgendwo
 * außerhalb des Bildes saust das nächste verrückte Brett (data/bretter.ts) in die Hand. Wer es wirft, sieht man nie.
 * Rechnet nur mit dem Snapshot (wurf, brettNr); was in der Hand liegt, hängt am Knoten `brett` und macht jede Bewegung des echten Bretts mit.
 */
import { DoubleSide, Euler, type Group, Mesh, MeshBasicMaterial, type Object3D, Quaternion, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import { TUNING as TU } from '../../core/tuning';
import type { SkaterSnapshot } from '../../core/types';
import { brettRunde, wildesBrett, type BrettId } from '../../data/bretter';
import { markBloom } from '../lib/bloomLayer';
import { klemme, stufe } from './kanal';
import { baueWildesBrett, type WildesModell } from './wildeBretter';

/** Woher das neue kommt, je Wurf anders: [voraus, rechts, hoch] in m. Von vorn oder von der Seite und flach, damit man den Anflug sieht. */
const HERKUNFT = [[10, 9, 2], [9, -9, 1.5], [24, 3, 3], [6, 8, 0.6], [21, -6, 2.5], [6, -7, 2.6]] as const;
/** Flug des alten: [voraus, hoch, rechts] in m/s, Schwerkraft, Sekunden bis zum Aufblitzen und danach. */
const WEG = { voraus: 15, hoch: 8, quer: 2.6, g: 3.6, dauer: 2.3, blitz: 0.28 } as const;

interface Fliegt { readonly was: Object3D; readonly nr: number; readonly vel: Vector3; readonly achse: Vector3; seit: number }

export interface BrettWurf {
  /** Nach dem Setzen von brett aufrufen, die Weltlage des Rahmens muss stimmen. neige = Schräglage des Decks (rad). */
  update(k: SkaterSnapshot, zuFuss: boolean, neige: number, dt: number): void;
  readonly triangles: number;
  dispose(): void;
}

export function createBrettWurf(welt: Group, brett: Object3D, eigenes: Group, fahrwerk: Mesh): BrettWurf {
  const modelle = new Map<BrettId, WildesModell>();
  const fliegend: Fliegt[] = [];
  let inHand = 0, zeit = 0, trag = 0, gleichBauen = false;
  /** Hängt am Brett und trägt das verrückte Modell samt Griffversatz. */
  let sitz: Object3D = eigenes;
  let her: { nr: number; was: Object3D } | null = null;
  const a = new Vector3(), b = new Vector3(), vor = new Vector3(), q = new Quaternion(), dreh = new Quaternion(), e = new Euler();
  const laengs = new Vector3(0, 0, 1);

  const stern = new Mesh(new ShapeGeometry(new Shape(Array.from({ length: 8 }, (_, i) => { const w = (i / 8) * Math.PI * 2, r = i % 2 ? 0.13 : 1; return new Vector2(Math.sin(w) * r, Math.cos(w) * r); }))), new MeshBasicMaterial({ name: 'brett:stern', color: '#fff6c8', side: DoubleSide, fog: false }));
  stern.name = 'brett:stern';
  stern.visible = false;
  // Immer der Kamera zugewandt.
  stern.onBeforeRender = (_r, _s, kamera) => { stern.quaternion.copy(kamera.quaternion); stern.updateMatrixWorld(true); };
  markBloom(stern);
  welt.add(stern);
  let sternSeit = 9;

  const modell = (nr: number): WildesModell | null => {
    const w = wildesBrett(nr);
    if (!w) return null;
    let m = modelle.get(w.id);
    if (!m) {
      m = baueWildesBrett(w.id);
      if (m.rollen) {
        const f = new Mesh(fahrwerk.geometry, fahrwerk.material);
        f.name = 'brett:fahrwerk';
        f.castShadow = f.receiveShadow = true;
        f.renderOrder = 2;
        m.group.add(f);
      }
      modelle.set(w.id, m);
    }
    return m;
  };
  const koerper = (nr: number): Object3D => modell(nr)?.group ?? eigenes;
  const umriss = (o: Object3D, an: boolean): void => o.traverse((n) => { if (n.name === 'durchblick') n.visible = an; });

  const nimm = (nr: number): void => {
    inHand = nr;
    sitz = koerper(nr);
    brett.add(sitz);
    sitz.visible = true;
    sitz.scale.setScalar(1);
    umriss(sitz, true);
  };
  /** In die Welt hängen, ohne dass es springt. */
  const loesen = (o: Object3D): void => {
    o.updateWorldMatrix(true, false);
    o.matrixWorld.decompose(a, q, b);
    welt.add(o);
    o.position.copy(a);
    o.quaternion.copy(q);
    o.scale.copy(b);
    umriss(o, false);
  };
  const wirf = (k: SkaterSnapshot): void => {
    const was = sitz, rechts = b.set(-k.forward.z, 0, k.forward.x).clone(), s = inHand % 2 ? 1 : -1;
    loesen(was);
    const vel = new Vector3(k.forward.x, 0, k.forward.z).multiplyScalar(WEG.voraus).addScaledVector(rechts, s * WEG.quer).add(a.set(k.vel.x, 0, k.vel.z));
    vel.y = WEG.hoch;
    fliegend.push({ was, nr: inHand, vel, achse: new Vector3(rechts.x, 0.55 * s, rechts.z).normalize(), seit: 0 });
  };
  const weg = (o: Object3D): void => { o.removeFromParent(); o.visible = false; };
  const vonVorn = (nr: number): void => {
    for (const f of fliegend) weg(f.was);
    fliegend.length = 0;
    if (her) weg(her.was);
    her = null;
    if (inHand !== nr) weg(sitz);
    nimm(nr);
  };
  nimm(0);
  // Das erste hängt unsichtbar schon in der Szene: So sind seine Shader beim Laden fertig, und der erste Wurf ruckt nicht.
  const erstes = modell(1);
  if (erstes) { erstes.group.visible = false; welt.add(erstes.group); }

  return {
    get triangles() {
      let n = 0;
      for (const m of modelle.values()) if (m.group.visible) n += m.triangles;
      return n;
    },
    update(k, zuFuss, neige, dt) {
      zeit += dt;
      const nr = k.brettNr ?? 0, p = k.wurf, los = TU.F_WURF_LOS_MS / TU.F_WURF_MS, fang = TU.F_WURF_FANG_MS / TU.F_WURF_MS;
      const alt = inHand;
      if (nr < inHand || nr > inHand + 1) vonVorn(p !== undefined && p < los ? nr - 1 : nr);
      const fliegtNoch = p !== undefined && p < fang;
      if (nr === inHand + 1 && !her && (p === undefined || p >= los)) {
        // Dieselbe Form kann noch vom letzten Durchgang unterwegs sein.
        const schon = fliegend.findIndex((f) => f.was === koerper(nr));
        if (schon >= 0) fliegend.splice(schon, 1);
        wirf(k);
        her = { nr, was: koerper(nr) };
        welt.add(her.was);
        her.was.visible = true;
        modell(nr)?.boden(false);
        umriss(her.was, false);
      }
      if (her && !fliegtNoch) {
        nimm(her.nr);
        her = null;
        // In Ruhe das nächste bauen, damit es beim Wurf nicht ruckt.
        gleichBauen = true;
      } else if (gleichBauen && !her && p === undefined) {
        gleichBauen = false;
        modell(nr + 1);
      }
      if (alt !== inHand) trag = zuFuss ? 1 : 0;

      // Getragen dreht sich Hohes nach außen, unter den Füßen liegt es gerade.
      trag += ((zuFuss ? 1 : 0) - trag) * (1 - Math.exp(-dt * 16));
      const m = her ? null : modell(inHand);
      if (m) {
        m.boden(!zuFuss && k.contactPoint !== null && k.pose !== 'bail' && k.pose !== 'getup' && k.grind === null);
        const w = trag < 0.002 ? 0 : trag;
        m.group.position.set(m.tragX * w, 0, 0);
        m.group.quaternion.setFromAxisAngle(laengs, m.tragDreh * w + neige * (1 - w));
      } else if (!her) { eigenes.position.set(0, 0, 0); eigenes.quaternion.identity(); }

      if (her && p !== undefined) {
        // Ziel ist die Hand, wie sie sich gerade bewegt. Es kommt schnell und dreht sich, bis es passt.
        const u = klemme((p - los) / (fang - los), 0, 1), rest = 1 - u, h = HERKUNFT[(her.nr - 1) % HERKUNFT.length]!, ziel = modell(her.nr);
        brett.updateWorldMatrix(true, false);
        brett.matrixWorld.decompose(a, q, b);
        her.was.scale.copy(b);
        if (ziel) { a.add(vor.set(ziel.tragX * b.x, 0, 0).applyQuaternion(q)); q.multiply(dreh.setFromAxisAngle(laengs, ziel.tragDreh)); }
        const f = rest ** 0.9;
        a.x += (k.forward.x * h[0] - k.forward.z * h[1]) * f;
        a.z += (k.forward.z * h[0] + k.forward.x * h[1]) * f;
        a.y += h[2] * f + 0.7 * Math.sin(Math.PI * u);
        her.was.position.copy(a);
        const umdrehung = Math.PI * 2 * rest;
        her.was.quaternion.copy(q).multiply(dreh.setFromEuler(e.set(umdrehung * (her.nr % 3 === 0 ? 2 : 1), umdrehung * (her.nr % 3 === 1 ? 2 : 0), umdrehung * (her.nr % 3 === 2 ? 2 : 0))));
      }

      for (let i = fliegend.length - 1; i >= 0; i--) {
        const f = fliegend[i]!;
        f.seit += dt;
        f.vel.y -= WEG.g * dt;
        f.was.position.addScaledVector(f.vel, dt);
        f.was.quaternion.premultiply(dreh.setFromAxisAngle(f.achse, -11 * dt));
        f.was.scale.setScalar(Math.max(0.01, 1 - stufe(WEG.dauer * 0.55, WEG.dauer, f.seit)));
        if (f.seit < WEG.dauer) continue;
        stern.position.copy(f.was.position);
        sternSeit = 0;
        weg(f.was);
        fliegend.splice(i, 1);
      }
      sternSeit += dt;
      stern.visible = sternSeit < WEG.blitz;
      if (stern.visible) stern.scale.setScalar(Math.max(0.01, 2.2 * Math.sin((Math.PI * sternSeit) / WEG.blitz)));

      if (m) m.takt(zeit, dt, Math.min(1, brettRunde(inHand)));
      if (her) modell(her.nr)?.takt(zeit, dt, Math.min(1, brettRunde(her.nr)));
      for (const f of fliegend) modell(f.nr)?.takt(zeit, dt, Math.min(1, brettRunde(f.nr)));
    },
    dispose() {
      for (const m of modelle.values()) m.dispose();
      stern.geometry.dispose();
      (stern.material as MeshBasicMaterial).dispose();
    },
  };
}
