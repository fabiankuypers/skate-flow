/**
 * src/look/lighting.ts: die Sonne einer Bildwelt als Schattenpaar (siehe chunks.ts). `sun` trägt das einmal gerenderte
 * Schattenbild der ganzen Map, `mover` ein kleines scharfes Schattenbild um den Fahrer und kein eigenes Licht.
 */

import { Color, DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { TUNING } from '../core/tuning';
import type { Vec3 } from '../core/types';
import { snapShadowFocus } from '../render/lib/shadowSnap';
import type { QualitySettings } from '../render/types';
import { installLookChunks } from './chunks';
import { themeSunDir, type LookTheme } from './theme';

installLookChunks();

const MOVER_BOX_M = 7;
const MOVER_MAP = 1024;
const MOVER_DIST_M = 24;

export interface LookLightRig {
  readonly sun: DirectionalLight;
  readonly mover: DirectionalLight;
  readonly sunDir: Vector3;
  /** Sonnenkamera auf diesen Quader einpassen. */
  fit(min: Vector3, max: Vector3): void;
}

export interface LookLighting {
  readonly group: Group;
  readonly sun: DirectionalLight;
  readonly sunDir: Vector3;
  update(focus: Vec3): void;
  setQuality(q: QualitySettings): void;
  dispose(): void;
}

export function createLookLighting(theme: LookTheme, quality: QualitySettings): LookLighting {
  const group = new Group();
  group.name = `lighting:${theme.id}`;
  const sunDir = themeSunDir(theme);
  const color = new Color(theme.sun.color);

  const sun = new DirectionalLight(color, theme.sun.intensity);
  sun.name = 'sun';
  sun.castShadow = true;
  const size = quality.id === 'low' ? 2048 : quality.id === 'ultra' ? 8192 : 4096;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.radius = size > 4096 ? 1.7 : 1.05;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.035;

  const mover = new DirectionalLight(color, 0);
  mover.name = 'moverShadow';
  mover.castShadow = true;
  mover.shadow.mapSize.set(MOVER_MAP, MOVER_MAP);
  mover.shadow.radius = 1.6;
  mover.shadow.bias = -0.0004;
  mover.shadow.normalBias = 0.012;
  const mc = mover.shadow.camera;
  mc.left = mc.bottom = -MOVER_BOX_M / 2;
  mc.right = mc.top = MOVER_BOX_M / 2;
  mc.near = 0.5;
  mc.far = 110;
  mc.updateProjectionMatrix();

  // Die Reihenfolge zählt: chunks.ts liest Licht 0 als Sonne.
  group.add(sun, sun.target, mover, mover.target);
  // Kaltes Oberlicht und warmer Reflex der Öfen, auch im Schatten der Kranträger.
  const parklicht=(theme.id==='westside'||theme.id==='oper')?new HemisphereLight('#d1e4ff','#ffdbb0',TUNING.CAB_FUELLUNG):null;
  if(parklicht){
    parklicht.layers.enableAll();
    group.add(parklicht);
  }
  if (theme.id === 'stahlwerk' && theme.sky.sterne) {
    const fuellung = new HemisphereLight('#b8d9ff', '#ffd4ab', TUNING.WERK_NACHTLICHT);
    fuellung.layers.enableAll();
    group.add(fuellung);
  }
  for (const l of [sun, mover]) l.layers.enableAll();

  const snap = { target: new Vector3(), position: new Vector3() };
  const focus = new Vector3();
  const fit = (min: Vector3, max: Vector3): void => {
    const c = min.clone().add(max).multiplyScalar(0.5);
    const right = new Vector3(0, 1, 0).cross(sunDir).normalize();
    const up = sunDir.clone().cross(right).normalize();
    let w = 0, h = 0, d = 0;
    for (let i = 0; i < 8; i++) {
      const p = new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).sub(c);
      w = Math.max(w, Math.abs(p.dot(right)));
      h = Math.max(h, Math.abs(p.dot(up)));
      d = Math.max(d, Math.abs(p.dot(sunDir)));
    }
    const cam = sun.shadow.camera;
    cam.left = -w;
    cam.right = w;
    cam.top = h;
    cam.bottom = -h;
    cam.near = 1;
    cam.far = 2 * d + 42;
    cam.updateProjectionMatrix();
    sun.target.position.copy(c);
    sun.position.copy(c).addScaledVector(sunDir, d + 40);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  };
  fit(new Vector3(0, 0, 0), new Vector3(150, 20, 100));

  const rig: LookLightRig = { sun, mover, sunDir, fit };
  group.userData.lookLight = rig;

  const update = (at: Vec3): void => {
    if(parklicht)parklicht.intensity=TUNING.CAB_FUELLUNG;
    focus.set(at.x, at.y + 0.8, at.z);
    snapShadowFocus(focus, sunDir, MOVER_BOX_M, MOVER_MAP, MOVER_DIST_M, snap);
    mover.position.copy(snap.position);
    mover.target.position.copy(snap.target);
    mover.target.updateMatrixWorld();
  };
  update({ x: 0, y: 0, z: 0 });
  return {
    group,
    sun,
    sunDir,
    update,
    // Das feste Schattenbild gehört zur Map, nicht zur Stufe: ein Wechsel mitten im Lauf lässt es stehen.
    setQuality: () => undefined,
    dispose() {
      sun.shadow.dispose();
      mover.shadow.dispose();
      group.clear();
    },
  };
}
