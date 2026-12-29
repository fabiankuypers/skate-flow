import { Group, Mesh, type PerspectiveCamera } from 'three';
import { DEFAULT_BOARD } from '../../core/types';
import { restSnapshot } from '../../core/mock';
import { createSkaterView } from '../../render/skater/skaterView';
import { basisQuat, UP } from '../../sim/physics/vec';
import { Form, gelb, leder, muetze, rot, stulle, taxi, weiss } from './modelle';

// Die Karte läuft wie im Menü weiter. Die beiden kurzen Westside-Ansichten
// benutzen dieselben Figuren und dieselbe Ladung wie der folgende Auftrag.
export function tafelBild(id: string, cam: PerspectiveCamera) {
  const group = new Group();
  let zeit = 0;
  const start = restSnapshot('westside');
  const wagen = id === 'K5_S02' ? taxi() : null;
  if (wagen) {
    const f = new Form();
    f.box(rot, 0, 1.88, 0, 1.76, 0.7, 2.1, 0.08);
    f.box(weiss, 0, 2.19, 0, 1.85, 0.1, 2.22, 0, true);
    const brot = stulle();
    brot.position.y = 2.23;
    wagen.add(brot, f.bau());
    group.add(wagen);
  }
  const tor = new Group();
  const brueder =
    id === 'K5_S03'
      ? [0, 1].map((i) => {
          const fahrer = createSkaterView({ ...DEFAULT_BOARD, deckGraphic: 3 + i }, false, i ? '#ffb300' : '#ffdf17');
          const hut = muetze(i);
          fahrer.loeser.knochen.head.add(hut);
          group.add(fahrer.group);
          return { fahrer, hut };
        })
      : [];
  if (brueder.length) {
    const f = new Form(),
      s = new Form();
    for (const v of [-1, 1]) {
      f.box(leder, 0, 2, v * 4, 0.62, 4, 0.63, 0.1);
      f.box(gelb, 0, 2.2, v * 4, 0.7, 3.2, 0.7, 0.08);
      f.box(weiss, 0, 4, v * 4, 0.58, 0.35, 0.58, 0.04, true);
    }
    for (let j = 0; j < 20; j++) s.box(j % 2 ? weiss : rot, 0, 0, 0.2 + j * 0.4, 0.26, 0.26, 0.4, 0, true);
    const pfosten = f.bau();
    pfosten.position.set(105, 0, 84);
    tor.position.set(105, 1.25, 80);
    tor.add(s.bau());
    group.add(pfosten, tor);
  }
  function update(dt: number) {
    zeit += dt;
    const pan = Math.sin(zeit * 0.33);
    if (wagen) {
      const x = 41 + 7 * pan;
      wagen.position.set(x, 0, 151);
      cam.position.set(x - 6, 3.7, 145 + pan);
      cam.lookAt(x, 1.3, 151);
    } else if (brueder.length) {
      tor.rotation.x = -1.42 * Math.min(1, zeit * 0.56);
      brueder.forEach(({ fahrer }, i) => {
        const pos = { x: 103 - Math.min(2, zeit * 0.7), y: 0, z: i ? 85.3 : 82.7 },
          dir = { x: -1, y: 0, z: 0 };
        fahrer.group.visible = fahrer.fertig;
        fahrer.update(
          {
            ...start,
            tick: Math.floor(zeit * 120),
            simTime: zeit,
            skater: { ...start.skater, pos, forward: dir, rot: basisQuat(dir, UP), contactPoint: pos },
          },
          dt,
        );
      });
      cam.position.set(96, 1.55, 83.5 + pan);
      cam.lookAt(103, 0.91, 84);
    } else {
      cam.position.set(57 + 2 * pan, 9, 47);
      cam.lookAt(40, 2, 17);
    }
    cam.fov = 52;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  update(0);
  return {
    group,
    update,
    dispose() {
      for (const { fahrer, hut } of brueder) {
        group.add(hut);
        fahrer.group.removeFromParent();
        fahrer.dispose();
      }
      group.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      group.removeFromParent();
    },
  };
}
