import type { BuiltLevel } from '../../../levels/types';
import type { P3 } from '../../kit';
import type { Buehne } from '../leben';
import { RUMMEL as r } from '../rummel';
import { TURMKRONE } from '../eigenheit/kronenturm';
import { flugringe } from './flugringe';
import { laune, wahrzeichen } from './werkzeug';
const gold = '#d9a95a',
  weiss = '#ffefbc',
  eis = '#1fa9b8';
export function turm(b: Buehne, built: BuiltLevel) {
  const l = laune(b);
  wahrzeichen(b, (g) => {
    flugringe(b, g, l, built, [gold, eis]);
    const krone = b.stueck((k) => {
      const p = (i: number, h: number, rad: number): P3 => [
        Math.sin((i * Math.PI) / 12) * rad,
        h,
        Math.cos((i * Math.PI) / 12) * rad,
      ];
      for (const y of [0, 1.6, 3.2, 5])
        k.tube(
          y === 1.6 ? 'glow' : 'steel',
          Array.from({ length: 49 }, (_, i) => p(i / 2, y, 23)),
          1,
          10,
          y === 1.6 ? weiss : gold,
        );
      for (let j = 0; j < 24; j++) {
        const h = j % 2 ? 7 : 19;
        k.tube('steel', [p(j, 4, 23), p(j, h, 27), p(j + 1, j % 2 ? 19 : 7, 27)], 1.2, 9, gold);
        k.tube('dunkelglas', [p(j, h - 1.6, 27), p(j, h - 0.6, 27), p(j, h + 0.6, 27), p(j, h + 1.9, 27)], [0.5, 2.1, 2.1, 0.3], 8, j % 2 ? '#a3172b' : '#1f7f8a');
        k.halo(p(j, h, 28), 5, gold, 0.67);
      }
    }, g);
    krone.position.set(84, 52, -2);
    const tuer = b.stueck((k) => {
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2,
          x = 3.6 * Math.cos(a),
          z = 3.6 * Math.sin(a);
        for (const h of [0, 5.6])
          k.tube(
            'steel',
            [
              [0, h, 0],
              [x, h, z],
            ],
            0.16,
            8,
            gold,
          );
        k.tube('steel', [[x, 0, z], [x, 5.6, z]], 0.13, 10, '#2b3038');
        k.tube('glow', [[x * 0.957, 0.1, z * 0.957], [x * 0.957, 5.5, z * 0.957]], 0.022, 6, eis);
        // Zwei schlanke Sprossen und eine Griffstange, damit die Ringe dahinter frei stehen
        for (const i of [1 / 3, 2 / 3]) k.tube('steel', [[x * i, 0, z * i], [x * i, 5.6, z * i]], 0.028, 5, '#8f8a7e');
        k.tube('steel', [[x * 0.06, 1.15, z * 0.06], [x * 0.94, 1.15, z * 0.94]], 0.04, 8, gold);
      }
    }, g);
    tuer.position.set(84, 0, 280);
    b.jeBild((t) => {
      krone.rotation.y = 0.12 * t + l.freude * 0.21;
      // Trägt der Fahrer sie (eigenheit/kronenturm.ts), fehlt sie auf dem Dach
      krone.visible = TURMKRONE.dach > 0.01 && !r.kroneWeg;
      krone.scale.setScalar(Math.max(0.01, TURMKRONE.dach));
      tuer.visible = !r.ohneSchwung;
      tuer.rotation.y = t * 1.6 + Math.max(0, 1 - Math.hypot(r.x - 84, r.z - 280) / 9) * 3;
    });
    // Bei jedem Ollie sausen die Gegengewichte hinunter. Mit Grab hebt der
    // nächste Landestoß die ganze Putzkolonne samt Eimern über die Dachkante.
    let n = -1,
      ab = -10;
    // Papierflieger steigen bei jeder Grab-Landung neben den Rollen auf.
    const post = b.stueck((k) => {
      for (let i = 0; i < 12; i++) {
        const d = i % 2 ? 1 : -1,
          z = -Math.floor(i / 2) * 1.17,
          x = d * (2.1 + Math.sin(i) * 0.78),
          y = 0.63 + (i % 3) * 0.51;
        for (const j of [-1, 1]) {
          k.quad(
            'paint',
            [
              [x, y, z - 0.87],
              [x + j * 0.64, y + 0.16, z + 0.68],
              [x + j * 0.09, y + 0.04, z + 0.4],
              [x, y, z + 0.42],
            ],
            j < 0 ? gold : weiss,
            [0, 0],
            { shadow: false },
          );
          k.tube(
            'glow',
            [
              [x, y, z - 0.87],
              [x + j * 0.64, y + 0.16, z + 0.68],
            ],
            0.027,
            4,
            eis,
          );
        }
        k.tube(
          'paint',
          [
            [x, y, z - 0.87],
            [x, y - 0.16, z + 0.48],
          ],
          [0.025, 0.136],
          4,
          weiss,
        );
      }
    }, g);
    b.jeBild((t) => {
      const u = t - ab;
      post.visible = u >= 0 && u < 2.8 && !r.eigenRuhe;
      if (post.visible) {
        post.position.set(r.x + u * u * 3 * r.dx, r.y + u * u * 0.86, r.z + u * u * 3 * r.dz);
        post.rotation.set(0.16 * Math.sin(u * 4), Math.atan2(-r.dx, -r.dz), 0.13 * Math.sin(u * 6));
        post.scale.setScalar(Math.min(1, 0.12 + u * 5));
      }
    });
    for (const d of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const z = 24 + i * 52;
        const seil = b.stueck((k) => {
          k.tube(
            'steel',
            [
              [0, -45, 0],
              [0, 55, 0],
            ],
            0.09,
            6,
            weiss,
          );
          for (let j = 0; j < 5; j++) k.block('paint', 0, j * 0.57, 0, 2.8, 0.53, 1.6, j % 2 ? gold : '#28385c');
          k.block('glow', 0, 2.85, 0, 2.8, 0.16, 1.7, eis);
        }, g);
        const wagen = b.stueck((k) => {
          k.block('paint', 0, 0, 0, 2, 0.56, 6, gold);
          for (const s of [-1, 1])
            k.tube(
              'steel',
              [
                [0, 0, s * 2.6],
                [0, 42, s * 2.6],
              ],
              0.052,
              6,
              weiss,
            );
          for (const s of [-1, 1])
            k.tube(
              'steel',
              [
                [s, 0, -3],
                [s, 1.24, -3],
                [s, 1.24, 3],
                [s, 0, 3],
              ],
              0.06,
              5,
              weiss,
            );
          for (const s of [-1, 1])
            k.tube(
              'paint',
              [
                [0, 0.54, s * 1.5],
                [0, 1.36, s * 1.5],
              ],
              [0.38, 0.54],
              10,
              s < 0 ? eis : weiss,
            );
        }, g);
        b.jeBild((t) => {
          if (r.flug.n !== n) {
            n = r.flug.n;
            if (r.flug.grab && !r.eigenRuhe) {
              ab = t;
              r.klaenge.push({ was: 'turmSeil', x: r.x, y: r.y, z: r.z, kraft: 0.76 });
            }
          }
          const h =
            12 +
            9 * Math.sin(t * 0.6 + i) +
            Math.min(14, Math.max(0, r.y - 4)) +
            (r.luft ? 3 : 0) +
            13 * Math.max(0, 1 - Math.abs(t - ab - 0.6));
          const y = Math.min(36, Math.max(0, 36 - (z - 64) * 0.23));
          wagen.position.set(84 + d * 83.1, y + Math.max(5, h), z);
          seil.position.set(84 + d * 85, y + 39 - h, z);
          wagen.visible = seil.visible = !r.eigenRuhe;
        });
      }
  });
}
