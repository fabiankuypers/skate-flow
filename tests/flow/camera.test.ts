import { describe, expect, it } from 'vitest';
import { createFlowCamera } from '../../src/flow/camera';
import { cameraRaycast } from '../../src/flow/cameraRay';
import { buildLevel } from '../../src/levels/builder';
import { ARROYO } from '../../src/levels/arroyo';
import { TUNING as T } from '../../src/core/tuning';
import { LINES, rideLine } from './lines';

const built = buildLevel(ARROYO);
const ray = cameraRaycast(built);
const still = { stick: { x: 0, y: 0 }, mouseDeltaPx: { x: 0, y: 0 } };

/** Fährt die Kamera mit 60 Bildern je Sekunde hinter einer Linie her. */
function follow(i: number) {
  const { rider } = rideLine(LINES[i]!);
  const rig = createFlowCamera(ray);
  const out: { t: number; dist: number; hidden: boolean; turn: number; x: number; z: number; vert: boolean }[] = [];
  let last = rig.camera.quaternion.clone();
  rider.log.forEach((s, n) => {
    if (n % 2) return;
    rig.update(s, still, 1 / 60);
    const c = rig.camera.position, p = s.skater.pos, a = { x: p.x + s.skater.up.x * 0.4, y: p.y + s.skater.up.y * 0.4, z: p.z + s.skater.up.z * 0.4 };
    const d = { x: a.x - c.x, y: a.y - c.y, z: a.z - c.z }, len = Math.hypot(d.x, d.y, d.z);
    const hit = ray({ x: c.x, y: c.y, z: c.z }, d, len - 0.1);
    out.push({ t: n / 120, dist: len, hidden: hit !== null, turn: (rig.camera.quaternion.angleTo(last) * 180) / Math.PI, x: p.x, z: p.z, vert: s.camera.vertAir });
    last = rig.camera.quaternion.clone();
  });
  return out.slice(30); // die ersten Bilder nach dem Teleport zählen nicht
}

describe('Verfolgerkamera auf den Linien', () => {
  LINES.forEach((l, i) => {
    it(`${l.name}: Fahrer bleibt sichtbar, die Kamera kommt nie zu nah und springt nicht`, () => {
      const f = follow(i);
      const near = f.filter((x) => x.dist < 1.9), hidden = f.filter((x) => x.hidden), jump = f.filter((x) => x.turn > 7);
      // Bildmaßstab des Fahrers: höchstens 20 % Änderung in 50 ms.
      const zoom = Math.max(...f.slice(3).map((x, k) => { const a = f[k]!.dist / x.dist; return Math.max(a, 1 / a); }));
      let run = 0, longest = 0;
      for (const x of f) longest = Math.max(longest, (run = x.hidden ? run + 1 : 0));
      expect(zoom, 'Maßstab').toBeLessThan(1.2);
      expect(longest, 'am Stück verdeckt').toBeLessThanOrEqual(6);
      expect(near.length, 'zu nah').toBe(0);
      expect(hidden.length, 'verdeckt').toBeLessThan(9);
      expect(jump.length, 'Sprung').toBe(0);
    });
  });

  it('ohne das Steigen fiele die Prüfung durch', () => {
    const max = T.F_CAM_LIFT_MAX, cut = T.F_CAM_MIN_CUT;
    T.F_CAM_LIFT_MAX = 0;
    T.F_CAM_MIN_CUT = 0.12;
    const f = follow(LINES.findIndex((l) => l.name === 'Hinterhof'));
    T.F_CAM_LIFT_MAX = max;
    T.F_CAM_MIN_CUT = cut;
    expect(f.some((x) => x.dist < 1.9 || x.hidden)).toBe(true);
  });
});
