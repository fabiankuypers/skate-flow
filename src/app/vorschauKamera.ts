/** Kamerafahrt der Vorführung: im Zeitraffer hoch über der Strecke, bei jeder Erklärung seitlich nah am Fahrer, zu Beginn am Ziel. */
import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../core/types';
import type { CameraRaycast } from '../render/types';
import type { Ort } from '../story/kapitel';

const OBEN = new Vector3(0, 1, 0);
const weich = (u: number): number => u * u * (3 - 2 * u);

export class VorschauKamera {
  private readonly richtung = new Vector3();
  private readonly pos = new Vector3();
  private readonly blick = new Vector3();
  private readonly soll = new Vector3();
  private readonly auge = new Vector3();
  private nah = 0;
  private seite = 0;
  private neu = true;
  private winkel: number | null = null;
  private readonly strahl: CameraRaycast;

  constructor(strahl: CameraRaycast) {
    this.strahl = strahl;
  }
  /** Freie Strecke vom Blickpunkt zur Kamera: Vor einer Wand bleibt sie davor stehen. */
  private frei(von: Vector3, nach: Vector3): void {
    const d = nach.clone().sub(von), l = d.length();
    const wand = this.strahl(von, d, l + 0.4);
    if (wand !== null) nach.copy(von).addScaledVector(d, Math.max(1.6, wand - 0.4) / l);
  }
  /** Das Ziel im Bild. Liegt es am Start oder bewegt es sich, zeigt das Bild den Fahrer und was gleich vor ihm kommt. */
  ziel(cam: PerspectiveCamera, ziel: Ort, start: Ort, dir: readonly [number, number], u: number): void {
    const amStart = Math.hypot(ziel[0] - start[0], ziel[2] - start[2]) < 3, vor = amStart ? 3.5 : 0;
    const z = new Vector3(ziel[0] + dir[0] * vor, ziel[1] + 1.4, ziel[2] + dir[1] * vor), k = weich(Math.min(1, u));
    const zurueck = amStart ? new Vector3(-dir[0], 0, -dir[1]) : new Vector3(start[0] - ziel[0], 0, start[2] - ziel[2]).normalize();
    const platz = (w: number, l: number): Vector3 => {
      const p = zurueck.clone().applyAxisAngle(OBEN, w).multiplyScalar(l).add(z);
      p.y += 0.36 * l;
      return p;
    };
    if (this.neu || this.winkel === null) {
      // Die Seite mit freier Sicht. Je weiter weg von der Fahrtrichtung, desto mehr Platz muss sie dafür bieten.
      let gut = -Infinity;
      for (const w of [0.6, -0.6, 0.2, 1.3, -1.3, 2.1, -2.1, 3]) {
        const frei = Math.min(...[w, w + 0.35, w - 0.35].map((q) => {
          const d = platz(q, 13).sub(z);
          return Math.min(13, this.strahl(z, d, 13.5) ?? 13);
        }));
        const wert = frei - Math.abs(w) * 1.5;
        if (wert > gut + 0.01) { gut = wert; this.winkel = w; }
      }
      this.neu = false;
    }
    this.auge.copy(platz(this.winkel! + 0.3 - 0.6 * k, 13 - 4 * k));
    this.frei(z, this.auge);
    cam.up.set(0, 1, 0);
    cam.position.copy(this.auge);
    cam.lookAt(z);
    cam.updateMatrixWorld();
  }
  /** Nach dem Zielbild springt die Kamera zum Fahrer. */
  schnitt(): void {
    if (this.winkel !== null) this.neu = true;
    this.winkel = null;
  }
  folge(cam: PerspectiveCamera, p: Vec3, v: Vec3, nah: boolean, dt: number): void {
    const eile = Math.hypot(v.x, v.z);
    if (eile > 1) this.soll.set(v.x / eile, 0, v.z / eile);
    if (this.neu) this.richtung.copy(this.soll);
    this.richtung.lerp(this.soll, 1 - Math.exp(-dt * 5)).normalize();
    const kopf = new Vector3(p.x, p.y + 1.1, p.z), d = this.richtung, quer = new Vector3(-d.z, 0, d.x);
    if (!nah && this.nah < 0.05) this.seite = 0;
    if (nah && !this.seite) {
      // Auf die Seite mit mehr Platz. Bei Gleichstand rechts neben den Fahrer.
      const platz = [1, -1].map((s) => this.strahl(kopf, quer.clone().multiplyScalar(s), 9) ?? 9);
      this.seite = platz[1]! > platz[0]! + 1 ? -1 : 1;
    }
    this.nah = this.neu ? (nah ? 1 : 0) : this.nah + ((nah ? 1 : 0) - this.nah) * (1 - Math.exp(-dt * 6));
    const k = weich(this.nah), s = this.seite || 1;
    this.auge.copy(kopf).addScaledVector(d, -11 + 6.2 * k).addScaledVector(quer, s * 4.4 * k);
    this.auge.y += 6.4 - 4.9 * k;
    this.frei(kopf, this.auge);
    const ziel = kopf.clone().addScaledVector(d, 7 - 2.5 * k);
    ziel.y -= 0.9 * (1 - k);
    const f = this.neu ? 1 : 1 - Math.exp(-dt * 9);
    this.pos.lerp(this.auge, f);
    this.blick.lerp(ziel, f);
    this.neu = false;
    cam.up.set(0, 1, 0);
    cam.position.copy(this.pos);
    cam.lookAt(this.blick);
    cam.updateMatrixWorld();
  }
}
