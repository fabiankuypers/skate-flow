/**
 * src/flow/camera.ts: die Verfolgerkamera (recherche/03-physikwerte.md, Kamera).
 *
 * Drei Dinge machen das Tempo spürbar: der Standpunkt zieht dem Fahrer nach (waagerecht träger als
 * senkrecht), gezielt wird trotzdem immer auf den echten Fahrer, und gedreht wird langsam. Die Blickrichtung
 * folgt der Fahrtrichtung, nicht dem Brett. In der Vert-Ebene schaut die Kamera von oben und steht nach der
 * Landung schon richtig herum. Alle Lerp-Werte gelten je 1/60 s und werden auf die Bildzeit umgerechnet.
 */
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { SimEvent } from '../core/events';
import { DEG } from '../core/math';
import { TUNING as T } from '../core/tuning';
import type { SimSnapshot } from '../core/types';
import type { CameraRaycast, CameraRig } from '../render/types';

const UP = new Vector3(0, 1, 0);

/** Anteil je 1/60 s auf eine beliebige Bildzeit umgerechnet (gleiches Nachziehen bei jeder Bildrate). */
export function timeLerp(l: number, dtS: number): number {
  if (l >= 1) return 1;
  const t = dtS * 60;
  return (t * l) / (1 - l + t * l);
}

export function createFlowCamera(raycast: CameraRaycast | null): CameraRig {
  const camera = new PerspectiveCamera(45, 16 / 9, 0.05, 2200);
  const q = new Quaternion();
  const want = new Quaternion();
  const flip = new Quaternion();
  const tripod = new Vector3();
  const upS = new Vector3(0, 1, 0);
  const f = new Vector3(0, 0, -1);
  const u = new Vector3(0, 1, 0);
  const r = new Vector3();
  const zAxis = new Vector3();
  const yAxis = new Vector3();
  const xAxis = new Vector3();
  const aim = new Vector3();
  const eye = new Vector3();
  const dir = new Vector3();
  const p = new Vector3();
  const m = new Matrix4();
  const yawQ = new Quaternion();
  let zoom = 1;
  let airTilt = 0;
  let lean = 0;
  let landed = 0;
  let orbitYaw = 0;
  let orbitPitch = 0;
  let orbitWait = 0;
  let cut = 1;
  let shake = 0;
  let time = 0;
  let wasVert = false;
  /** Restzeit des Transferblicks (s) und sein weicher Anteil 0..1. */
  let crossHold = 0;
  let cross = 0;
  /** Geglättete Drehrate der Fahrtrichtung (rad/s). */
  let turning = 0;
  let heading = 0;
  let snapped = false;
  /** Zusätzliche Neigung (rad), mit der die Kamera über eine Kante schaut, die den Fahrer verdeckt. */
  let lift = 0;
  let held = 0;
  let holdLeft = 0;
  /** So lange (s) steht schon etwas Großes im Weg. */
  let blocked = 0;
  /** Seitliches Ausweichen vor Wänden (rad): Ziel und weicher Stand. */
  let dodgeGoal = 0;
  let dodge = 0;
  /** Kurzer Schub im Bildwinkel (Grad) nach großen Momenten. */
  let kick = 0;
  /** Weiter Blick auf Fernleinen und im Schleuderflug, 0..1. */
  let weit = 0;
  let riese = 0;
  /** Kinoblick in der Zeitlupe eines Raums, 0..1, und seit wann (s): Die Kamera schwenkt einmal quer durchs Zimmer. */
  let kino = 0, kinoT = 0;
  /** Wallride: Richtung weg von der Wand und wie weit die Kamera schon zur Seite gerückt ist, 0..1. */
  const wandN = new Vector3();
  let wandAb = 0;
  /** Verrückter Flug (levels/reisen.ts): Kamera steht beim Zuschauer (Ort) oder fliegt weich hinterher. */
  let zuschauer: string | null = null;
  const blick = new Vector3();
  const side = new Vector3();
  const probe = new Vector3();
  const ahead = new Vector3();
  const from = new Vector3();
  const vorher = new Vector3();

  /** Freier Anteil 0..1 der Strecke vom Fahrer zur Kamera. */
  const free = (from: Vector3, to: Vector3): number => {
    if (!raycast) return 1;
    dir.subVectors(to, from);
    const len = dir.length();
    if (len < 1e-3) return 1;
    const hit = raycast(from, dir.multiplyScalar(1 / len), len + 0.25);
    return hit === null ? 1 : Math.max(0, Math.min(1, (hit - 0.25) / len));
  };

  /** Wie free, aber mit Breite: Auch die Bildecken dürfen nicht hinter eine Wand geraten. */
  const freeFat = (a: Vector3, b: Vector3): number => {
    let g = free(a, b);
    if (g <= 0) return 0;
    side.subVectors(b, a).cross(UP).normalize().multiplyScalar(T.F_CAM_FAT);
    for (const k of [1, -1]) g = Math.min(g, free(a, probe.copy(b).addScaledVector(side, k)));
    return Math.min(g, free(a, probe.copy(b).addScaledVector(UP, T.F_CAM_FAT)));
  };

  /** Gewünschte Blickrichtung f und Oben u aus der Bewegung. Lässt beide stehen, wenn nichts Neues da ist. */
  const goal = (s: SimSnapshot): void => {
    const k = s.skater;
    if (s.camera.reise) {
      // Überschläge und Schlingern machen nur Figur und Bahn, der Blick bleibt ruhig hinter ihm.
      const v = k.vel, hv = Math.hypot(v.x, v.z);
      f.set(s.camera.heading.x, Math.max(-0.45, Math.min(0.25, (hv > 1 ? v.y / hv : 0) * 0.35)), s.camera.heading.z).normalize();
      u.copy(UP);
      return;
    }
    if (k.state === 'Bail' || k.state === 'GetUp') {
      u.copy(UP);
      f.y = 0;
      if (f.lengthSq() < 0.01) f.set(k.forward.x, 0, k.forward.z);
      f.normalize();
      return;
    }
    if (s.onFoot) {
      // Zu Fuß führt der Kern den Blick, weil die Laufrichtung davon abhängt.
      f.set(s.camera.heading.x, 0, s.camera.heading.z).normalize();
      u.copy(UP);
      return;
    }
    const n = s.camera.rampNormal;
    const x = s.camera.transfer;
    if (x) {
      // Hinter dem Fahrer bleiben und immer steiler in die Zielrampe schauen.
      const k2 = x.phase * x.phase * (3 - 2 * x.phase);
      const pitch = (8 + 47 * k2) * DEG;
      f.set(x.dir.x * Math.cos(pitch), -Math.sin(pitch), x.dir.z * Math.cos(pitch));
      u.copy(UP);
      return;
    }
    if (k.state === 'Lip' && n) {
      // Liptrick: aus der Rampe schräg auf die Kante schauen, damit man die ganze Figur aufrecht sieht.
      const w = 32 * DEG, c = Math.cos(w), q2 = Math.sin(w), x2 = -n.x * c - n.z * q2, z2 = -n.z * c + n.x * q2;
      f.set(x2, -0.12, z2).normalize();
      u.copy(UP);
      return;
    }
    if (s.camera.vertAir && n) {
      f.set(0, -1, 0);
      u.set(n.x, n.y, n.z);
      return;
    }
    const v = k.vel;
    const h = Math.hypot(v.x, v.z);
    if (k.state === 'Air' || k.state === 'Wallplant') {
      // Kurz nach dem Lip ist noch nichts entschieden: Blick stehen lassen.
      if (n) return;
      if (h > 0.1) f.set(v.x, k.pose === 'transfer' && v.y < 0 ? v.y * 0.3 : 0, v.z).normalize();
      u.copy(UP);
      return;
    }
    if (k.state === 'Wallride') {
      if (h > 0.1) f.set(v.x, 0, v.z).normalize();
      u.copy(UP);
      return;
    }
    if (k.speed > 0.4) {
      // Auf steilen Schienen bergab schaut die Kamera an der Schiene entlang. Sonst stünde sie unter dem, was der Fahrer gerade hinunterrutscht.
      const steil = k.state === 'Grind' ? Math.max(0, Math.min(1, (-v.y / k.speed - 0.3) / 0.25)) : 0;
      f.set(v.x, v.y * (1 - T.F_CAM_FLATTEN * (1 - steil)), v.z).normalize();
      u.set(k.up.x, k.up.y, k.up.z);
      if (k.state === 'Grind') u.copy(UP);
      // Seitliches Kippen auf Schrägen nur zum Teil mitmachen.
      r.crossVectors(f, UP);
      if (r.lengthSq() > 0.02) {
        r.normalize();
        const quer = u.dot(r);
        u.addScaledVector(r, -quer * (1 - T.F_CAM_ROLL)).normalize();
        if (s.camera.bahn) {
          // Eine lange Kurve hoch an der Wand soll den Horizont nicht auf die Seite legen.
          const w = Math.atan2(u.dot(r), u.y), max = T.F_CAM_ROLL_BAHN * DEG;
          if (Math.abs(w) > max) u.copy(UP).multiplyScalar(Math.cos(max)).addScaledVector(r, Math.sin(max) * Math.sign(w));
        }
      }
    } else {
      f.set(k.forward.x, 0, k.forward.z);
      if (f.lengthSq() < 0.01) f.set(0, 0, -1);
      f.normalize();
      u.copy(UP);
    }
  };

  const basis = (out: Quaternion): void => {
    zAxis.copy(f).negate();
    yAxis.copy(u).addScaledVector(zAxis, -u.dot(zAxis));
    if (yAxis.lengthSq() < 1e-4) yAxis.set(0, 1, 0).addScaledVector(zAxis, -zAxis.y);
    if (yAxis.lengthSq() < 1e-4) yAxis.set(1, 0, 0);
    yAxis.normalize();
    xAxis.crossVectors(yAxis, zAxis);
    m.makeBasis(xAxis, yAxis, zAxis);
    out.setFromRotationMatrix(m);
  };

  const place = (s: SimSnapshot, dt: number, hard: boolean): void => {
    const k = s.skater;
    p.set(k.pos.x, k.pos.y, k.pos.z);
    goal(s);
    basis(want);
    const vert = s.camera.vertAir;
    const crossing = !!s.camera.transfer;
    if (crossing) crossHold = T.F_CAM_CROSS_HOLD_MS / 1000;
    else if (k.state !== 'Air') crossHold = Math.max(0, crossHold - dt);
    const a = Math.atan2(k.vel.x, -k.vel.z);
    if (dt > 0 && k.state !== 'Air' && k.speed > 2) {
      let d = a - heading;
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      turning += (Math.min(4, Math.abs(d) / dt) - turning) * (1 - Math.exp(-dt / 0.15));
    } else turning *= Math.exp(-dt / 0.3);
    heading = a;
    if (wasVert && !vert && !crossing && k.state !== 'Air') landed = T.F_CAM_LANDED_MS / 1000;
    wasVert = vert || (wasVert && k.state === 'Air');
    if (hard) {
      q.copy(want);
      tripod.copy(p);
      upS.copy(u);
      zoom = 1;
      airTilt = 0;
      lean = 0;
      cut = 1;
      crossHold = 0;
      cross = 0;
      turning = 0;
      lift = 0;
      held = 0;
      blocked = 0;
    } else {
      // Bei fast 180 Grad entscheidet die Seite, zu der man treibt, nicht das Rauschen.
      if (Math.abs(q.dot(want)) < 0.05) {
        flip.setFromAxisAngle(UP, (xAxis.dot(p) - xAxis.dot(tripod) >= 0 ? -1 : 1) * 0.1);
        q.premultiply(flip);
      }
      // In langen Kurven schneller folgen, sonst sieht man den Ausgang zu spät.
      const curve = Math.max(0, Math.min(1, (turning - 0.5) / 0.9));
      const l = s.camera.reise ? T.F_REISE_CAM_SLERP : s.onFoot ? T.F_WALK_CAM_SLERP : crossHold > 0 ? T.F_CAM_CROSS_SLERP : landed > 0 ? T.F_CAM_SLERP_LANDED : T.F_CAM_SLERP + (T.F_CAM_SLERP_CURVE - T.F_CAM_SLERP) * curve;
      cross += ((crossHold > 0 ? 1 : 0) - cross) * timeLerp(crossHold > 0 ? 0.12 : 0.06, dt);
      landed = Math.max(0, landed - dt);
      q.slerp(want, timeLerp(l, dt));
      const xz = timeLerp(vert ? 1 : T.F_CAM_LERP_XZ, dt), y = timeLerp(vert ? 1 : T.F_CAM_LERP_Y, dt);
      tripod.x += (p.x - tripod.x) * xz;
      tripod.y += (p.y - tripod.y) * y;
      tripod.z += (p.z - tripod.z) * xz;
      upS.lerp(u, timeLerp(0.12, dt)).normalize();
      const tricking = vert && (k.pose === 'grab' || k.pose === 'flip' || k.pose === 'special');
      const zGoal = tricking || (vert && zoom < 0.98) ? T.F_CAM_BIGAIR_ZOOM : s.onFoot ? T.F_WALK_CAM_BACK : 1;
      zoom += (zGoal - zoom) * timeLerp(T.F_CAM_ZOOM_LERP, dt);
      if (k.state === 'Air' && !vert && !crossing && k.vel.y < 0) airTilt = Math.min(T.F_CAM_AIR_TILT, airTilt + T.F_CAM_AIR_TILT_RATE * dt);
      else airTilt = Math.max(0, airTilt - 4 * T.F_CAM_AIR_TILT_RATE * dt);
      const leanGoal = k.state === 'Grind' && s.balance ? -s.balance.needle * T.F_CAM_LEAN : 0;
      lean += (leanGoal - lean) * timeLerp(0.1, dt);
    }

    // Standpunkt: hinter dem nachziehenden Punkt, gezielt auf den echten Fahrer.
    yawQ.copy(q);
    kino += ((s.kino ?? 0) - kino) * (hard ? 1 : timeLerp(0.05, dt));
    kinoT = kino < 0.01 ? 0 : kinoT + dt;
    const turn = orbitYaw + dodge + kino * T.F_KINO_SCHWENK * DEG * Math.cos(Math.PI * Math.min(1, kinoT / T.F_KINO_SCHWENK_S));
    if (turn !== 0) yawQ.multiply(flip.setFromAxisAngle(yAxis.set(0, 1, 0), turn));
    const tilt = vert ? orbitPitch : (T.F_CAM_TILT + airTilt) * (1 - cross) * DEG + orbitPitch;
    // Im Transfer rückt der Fahrer in die Bildmitte und die Zielrampe darunter ins Bild.
    const rise = T.F_CAM_UP + (0.75 - T.F_CAM_UP) * cross + 1.2 * riese;
    weit += ((s.weit ? 1 : 0) - weit) * (hard ? 1 : timeLerp(s.weit ? 0.05 : 0.04, dt));
    riese += ((s.effekt?.id === 'riese' ? 1 : 0) - riese) * (hard ? 1 : timeLerp(0.06, dt));
    const far = (T.F_CAM_BACK * zoom + (T.F_CAM_CROSS_BACK - T.F_CAM_BACK * zoom) * cross) * (1 + (T.F_CAM_WEIT - 1) * weit) * (1 + 0.75 * riese) * (1 - (1 - T.F_KINO_NAH) * kino);
    // An der Wand rückt die Kamera zur offenen Seite. Sonst klebte sie in der Mauer und müsste über sie hinweg schauen.
    if (k.state === 'Wallride') wandN.set(k.up.x, 0, k.up.z).normalize();
    wandAb += ((k.state === 'Wallride' ? 1 : 0) - wandAb) * (hard ? 1 : timeLerp(k.state === 'Wallride' ? T.F_CAM_WAND_AN : T.F_CAM_WAND_AUS, dt));
    aim.copy(p).addScaledVector(upS, rise - 0.5 * T.F_CAM_WAND_TIEF * wandAb).addScaledVector(wandN, T.F_CAM_WAND_ZIEL * wandAb);
    /** Standpunkt bei zusätzlicher Neigung, von einem um d verschobenen Fahrer aus. */
    const stand = (extra: number, d: Vector3 | null): void => {
      flip.copy(yawQ).multiply(want.setFromAxisAngle(xAxis.set(1, 0, 0), -tilt - extra));
      zAxis.set(0, 0, 1).applyQuaternion(flip);
      yAxis.set(0, 1, 0).applyQuaternion(flip);
      eye.copy(tripod).addScaledVector(zAxis, far).addScaledVector(upS, rise - T.F_CAM_WAND_TIEF * wandAb).addScaledVector(wandN, T.F_CAM_WAND_M * wandAb);
      if (d) eye.add(d);
    };

    // Dicht an einer Wand rückt die Kamera nicht in den Rücken, sondern schwenkt zur Seite, wo Platz ist.
    if (raycast && dt > 0) {
      const can = !vert && !crossing && k.state !== 'Air' && k.state !== 'Bail' && (s.onFoot !== null || k.speed < T.F_CAM_DODGE_SPEED);
      if (can) {
        const at = (yaw: number): number => {
          yawQ.copy(q).multiply(flip.setFromAxisAngle(yAxis.set(0, 1, 0), orbitYaw + yaw));
          stand(lift, null);
          return freeFat(aim, eye);
        };
        const now = at(dodgeGoal), straight = dodgeGoal === 0 ? now : at(0);
        if (straight > T.F_CAM_DODGE_CUT + 0.12) dodgeGoal = 0;
        else if (now < T.F_CAM_DODGE_CUT) {
          let best = now + 0.12;
          for (const d of [30, -30, 60, -60, 90, -90]) {
            const g = at(d * DEG) - Math.abs(d) * 0.0015;
            if (g > best) {
              best = g;
              dodgeGoal = d * DEG;
            }
          }
        }
        yawQ.copy(q).multiply(flip.setFromAxisAngle(yAxis.set(0, 1, 0), turn));
      } else dodgeGoal = 0;
      dodge += (dodgeGoal - dodge) * timeLerp(0.09, dt);
      if (Math.abs(dodge) < 1e-3 && dodgeGoal === 0) dodge = 0;
    } else if (hard) dodge = dodgeGoal = 0;

    // Verdeckt eine Kante den Fahrer, steigt die Kamera darüber, statt in ihn hineinzufahren.
    // Der Blick kurz voraus sorgt dafür, dass sie schon oben ist, wenn die Kante kommt.
    if (raycast && !vert && dt > 0) {
      const max = T.F_CAM_LIFT_MAX * DEG, step = Math.max(1 * DEG, max / 6);
      let need = 0;
      for (const t of [0, 0.5, 1]) {
        ahead.set(k.vel.x, k.vel.y, k.vel.z).multiplyScalar((T.F_CAM_LIFT_AHEAD_MS / 1000) * t);
        // Nur so weit voraus, wie der Weg selbst frei ist.
        if (t > 0) {
          const len = ahead.length();
          if (len < 1e-3) continue;
          zAxis.copy(ahead).multiplyScalar(1 / len);
          const hit = raycast(aim, zAxis, len);
          if (hit !== null) ahead.multiplyScalar(Math.max(0, hit - 0.3) / len);
        }
        // Von den Knien aus geprüft, damit auch das Brett zu sehen bleibt.
        from.copy(p).addScaledVector(upS, 0.4).addScaledVector(wandN, T.F_CAM_WAND_ZIEL * wandAb).add(ahead);
        let best = need, bestFree = -1;
        for (let e = need; e <= max + 1e-6; e += step) {
          stand(e, ahead);
          const g = free(from, eye);
          if (g > bestFree + 0.05) {
            best = e;
            bestFree = g;
          }
          if (g > 0.95) break;
        }
        need = best;
      }
      // Oben bleiben, bis die Kante sicher vorbei ist.
      if (need >= held) {
        held = need;
        holdLeft = T.F_CAM_LIFT_HOLD_MS / 1000;
      } else if ((holdLeft -= dt) <= 0) held = need;
      need = held;
      // Nach Vert-Landung und Transfer schwenkt die Kamera hinter die Kante: dort gleich über die Lippe schauen.
      lift += (need - lift) * timeLerp(need > lift ? (landed > 0 ? T.F_CAM_SLERP_LANDED : crossHold > 0 ? T.F_CAM_LIFT_CROSS : T.F_CAM_LIFT_UP) : T.F_CAM_LIFT_DOWN, dt);
    } else lift *= 1 - timeLerp(T.F_CAM_LIFT_DOWN, dt);
    stand(lift, null);

    // Was dann noch im Weg ist: Wände hinter der Kamera schieben sie sofort heran. Schießt plötzlich etwas
    // Großes dazwischen (Rampenkante bei der Landung), kurz abwarten; meist ist es gleich vorbei. Kein Bildsprung.
    if (raycast) {
      const g = Math.max(T.F_CAM_MIN_CUT, (s.onFoot || k.speed < T.F_CAM_DODGE_SPEED) && !vert ? freeFat(aim, eye) : free(aim, eye));
      blocked = g < cut - 0.08 ? blocked + dt : 0;
      if (hard || (g < cut && (blocked === 0 || s.onFoot))) cut = g;
      else if (g >= cut) cut += (g - cut) * timeLerp(0.08, dt);
      else if (blocked > T.F_CAM_BLOCK_MS / 1000) cut = Math.max(g, cut - T.F_CAM_CUT_RATE * dt);
      eye.sub(aim).multiplyScalar(cut).add(aim);
    }
    if (shake > 0) {
      time += dt;
      const a = shake * shake * 0.09;
      eye.x += Math.sin(time * 71) * a;
      eye.y += Math.sin(time * 83 + 1) * a;
      eye.z += Math.sin(time * 67 + 2) * a;
      shake = Math.max(0, shake - dt * 2.2);
    }
    camera.position.copy(eye);
    camera.up.copy(yAxis);
    camera.lookAt(aim);
    if (lean !== 0) camera.rotateZ(lean * DEG);
    // Das Original rechnet für 4:3. Bildhöhe übernehmen, Breitbild zeigt seitlich mehr (16:9 = 88°).
    const fov = (2 * Math.atan(Math.tan((T.F_CAM_FOV * DEG) / 2) * (3 / 4))) / DEG;
    kick += ((s.rush !== undefined ? 5 : 0) - kick) * timeLerp(0.05, dt);
    if (camera.fov !== fov + kick + T.F_CAM_WEIT_FOV * weit) camera.fov = fov + kick + T.F_CAM_WEIT_FOV * weit;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  /** Feste Kamera eines Zuschauers: steht still und schaut dem Fahrer weich nach. */
  const zusehen = (s: SimSnapshot, dt: number): boolean => {
    const r = s.camera.reise, ort = r?.ort;
    if (!r || !ort) return false;
    const k = s.skater, schluessel = `${ort.x},${ort.y},${ort.z}`, neu = zuschauer !== schluessel;
    p.set(k.pos.x, k.pos.y + 0.9, k.pos.z);
    if (r.mitte) p.lerp(probe.set(r.mitte.x, r.mitte.y, r.mitte.z), r.fest ? 1 : 0.5);
    if (neu) blick.copy(p); else blick.lerp(p, timeLerp(r.fest ? 0.1 : 0.16, dt));
    zuschauer = schluessel;
    camera.position.set(ort.x, ort.y, ort.z);
    camera.up.copy(UP);
    camera.lookAt(blick);
    camera.fov = (2 * Math.atan(Math.tan((T.F_CAM_FOV * DEG) / 2) * (3 / 4))) / DEG;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return true;
  };

  /** Mit in der Rutsche: hinter ihm auf derselben Bahn, sie legt sich mit in jede Kurve. */
  const mitrutschen = (s: SimSnapshot, dt: number): boolean => {
    const r = s.camera.reise?.rinne;
    if (!r) return false;
    const { pos } = s.skater, neu = rinneRest < T.F_RUTSCHE_CAM_AUS_S, w = neu ? 1 : timeLerp(0.35, dt);
    rinneAb.lerp(probe.set(r.ab.x, r.ab.y, r.ab.z), w);
    rinneUp.lerp(probe.set(r.up.x, r.up.y, r.up.z), neu ? 1 : timeLerp(0.2, dt)).normalize();
    rinneZiel.lerp(probe.set(r.up.x * 1.05 + r.vor.x * 2.2, r.up.y * 1.05 + r.vor.y * 2.2, r.up.z * 1.05 + r.vor.z * 2.2), w);
    rinneRest = T.F_RUTSCHE_CAM_AUS_S;
    camera.position.set(pos.x, pos.y, pos.z).add(rinneAb);
    camera.up.copy(rinneUp);
    camera.lookAt(probe.set(pos.x, pos.y, pos.z).add(rinneZiel));
    camera.fov = (2 * Math.atan(Math.tan((T.F_CAM_FOV * DEG) / 2) * (3 / 4))) / DEG + T.F_CAM_WEIT_FOV;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return true;
  };
  const rinneAb = new Vector3(), rinneUp = new Vector3(0, 1, 0), rinneZiel = new Vector3(), rinneOrt = new Vector3(), rinneBlick = new Quaternion();
  let rinneRest = 0;
  /** Nach der Rutsche gleitet sie weich in die normale Lage zurück. */
  const ausgleiten = (s: SimSnapshot, dt: number): void => {
    rinneRest = Math.max(0, rinneRest - dt);
    if (rinneRest <= 0) return;
    const u = rinneRest / T.F_RUTSCHE_CAM_AUS_S, w = u * u * (3 - 2 * u), { pos } = s.skater;
    rinneOrt.set(pos.x, pos.y, pos.z).add(rinneAb);
    camera.position.lerp(rinneOrt, w);
    camera.quaternion.slerp(rinneBlick, w);
    camera.updateMatrixWorld();
  };

  const rig: CameraRig = {
    camera,
    update(s, look, dtS) {
      const dt = Math.max(0, Math.min(0.1, dtS));
      if (mitrutschen(s, dt)) {
        rinneBlick.copy(camera.quaternion);
        vorher.set(s.skater.pos.x, s.skater.pos.y, s.skater.pos.z);
        zuschauer = 'rinne';
        return;
      }
      if (zusehen(s, dt)) {
        rinneRest = 0;
        vorher.set(s.skater.pos.x, s.skater.pos.y, s.skater.pos.z);
        return;
      }
      if (zuschauer !== null) {
        // Zurück zum Fahrer mit einem klaren Schnitt.
        zuschauer = null;
        rig.snapTo(s);
      }
      // Neu gesetzter Fahrer (nach einem Sturz ins Leere): mitspringen statt durch den Fels zu gleiten.
      const ort = s.skater.pos;
      if (!snapped || Math.hypot(ort.x - vorher.x, ort.y - vorher.y, ort.z - vorher.z) > T.F_CAM_SPRUNG_M) rig.snapTo(s);
      vorher.set(ort.x, ort.y, ort.z);
      // Zu Fuß dreht der Kern selbst seitlich, hier bleibt nur hoch und runter.
      const side = s.onFoot ? 0 : 1;
      const sx = Math.abs(look.stick.x) > 0.15 ? look.stick.x * side : 0;
      const sy = Math.abs(look.stick.y) > 0.15 ? look.stick.y : 0;
      if (sx !== 0 || sy !== 0 || look.mouseDeltaPx.x !== 0 || look.mouseDeltaPx.y !== 0) {
        orbitYaw -= sx * 2.6 * dt + look.mouseDeltaPx.x * side * T.CAM_MOUSE_DEG_PER_PX * DEG;
        orbitPitch = Math.max(-0.5, Math.min(0.9, orbitPitch + sy * 1.5 * dt + look.mouseDeltaPx.y * T.CAM_MOUSE_DEG_PER_PX * DEG));
        orbitWait = 0.6;
      } else if ((orbitWait -= dt) <= 0) {
        const k = timeLerp(0.08, dt);
        orbitYaw = Math.abs(orbitYaw) < 1e-3 ? 0 : orbitYaw * (1 - k);
        orbitPitch = Math.abs(orbitPitch) < 1e-3 ? 0 : orbitPitch * (1 - k);
      }
      if (dt > 0) place(s, dt, false);
      ausgleiten(s, dt);
    },
    onEvent(e: SimEvent) {
      if (e.type === 'bail') shake = 1;
      else if (e.type === 'skateComplete') {
        shake = Math.max(shake, 0.7);
        kick = 16;
      } else if (e.type === 'comboBanked' && e.final >= 10000) {
        shake = Math.max(shake, Math.min(0.6, 0.25 + e.final / 250000));
        kick = Math.max(kick, Math.min(10, 3 + e.final / 20000));
      } else if (e.type === 'letter' || e.type === 'specialUsed') kick = Math.max(kick, 5);
      else if (e.type === 'land' && !e.vert && e.speed > 14) shake = Math.max(shake, 0.25);
    },
    snapTo(s) {
      snapped = true;
      vorher.set(s.skater.pos.x, s.skater.pos.y, s.skater.pos.z);
      orbitYaw = orbitPitch = orbitWait = 0;
      dodge = dodgeGoal = kick = 0;
      shake = 0;
      landed = 0;
      wasVert = false;
      f.set(s.skater.forward.x, 0, s.skater.forward.z).normalize();
      place(s, 0, true);
    },
    setAspect(a) {
      if (a > 0 && Number.isFinite(a)) camera.aspect = a;
      camera.updateProjectionMatrix();
    },
  };
  return rig;
}
