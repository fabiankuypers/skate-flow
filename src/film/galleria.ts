import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  MeshBasicMaterial,
  RingGeometry,
  CircleGeometry,
} from 'three';
import { gespraech, krone } from './gespraech';
import { block, brett, papier, v } from './kurier';
import { MAST_GALLERIA } from '../story/kapitel';
import { mast, schwamm } from './schwamm';
import { HAND } from './puppe';
import type { Regie } from './regie';

function eingang() {
  const { bild, kamera, satz, film, gib } = gespraech('K3_S01', 'galleria', [64, 0, 84], 0, {
    sub: [-0.54, 0, 'val', -153],
    val: [0.54, 0, 'sub', 148],
    wanda: [-5.22, 0.07, 'sub'],
  });
  const rahmen = kamera([0, 1.66, 3.55], [0, 1.03, 0], 34);
  const links = (x: number) => (r: Regie) => r.bei(0.86, () => r.p('sub').geh([[64 + x, 84]], 1.18, -122));
  const aus = [-2.94, 0, 'val'] as const;
  return film(
    (r) => {
      const ring = new Mesh(new RingGeometry(1.34, 1.4, 80), new MeshBasicMaterial({ color: '#fff5af', toneMapped: false }));
      r.gib(ring, r.welt, [64, 0.023, 84], [-Math.PI / 2, 0, 0]);
      // Auf dem Boden ein Lichtfleck ohne zusätzliche Lichtquelle und Shader-Variante.
      const licht = new Mesh(
        new CircleGeometry(1.34, 80),
        new MeshBasicMaterial({ color: '#fff4bc', transparent: true, opacity: 0.34, depthWrite: false }),
      );
      r.gib(licht, r.welt, [64, 0.022, 84], [-Math.PI / 2, 0, 0]);
      const deck = brett();
      deck.name = 'flip';
      r.gib(deck, r.welt, [61.06, 0.11, 84], [0, -Math.PI / 2, 0]);
      gib(r, block('#1a1b29', 0.69, 1.6, 0.16), -4.16, 0.8, -0.6);
      gib(r, papier(0.64, 0.37, '0'), -4.16, 1.33, -0.51);
      gib(r, papier(0.64, 0.26, 'SUB'), -4.16, 0.94, -0.51);
    },
    bild([0, 2.7, 4.5], [0, 0.82, 0], 37),
    satz('VAL_01', 'sub', 'freundlich', 'zeigAussen', { kam: rahmen, los: links(-1.32) }),
    satz('VAL_02', 'sub', 'froh', 'abwinken', { kam: rahmen, los: links(-2.94), nach: 0.74 }),
    satz('SUB_01', 'val', 'skeptisch', 'zucken', { platz: aus }),
    satz('VAL_03', 'sub', 'froh', 'brust'),
    bild([-2.94, 0.53, 1.48], [-2.94, 0.35, 0], 43, (r) => {
      const p = r.p('sub'),
        deck = r.welt.getObjectByName('flip')!,
        start = r.t;
      p.stell(61.06, 84, 180, 0.11).halt({ hocke: 0.55 }).sofort();
      r.bei(0.16, () => p.halt({ hocke: 0.04 }));
      r.bei(0.85, () => p.halt({ hocke: 0.4 }));
      r.bei(1.48, () => p.halt({ hocke: 0 }));
      const sprung = () => {
        const u = Math.min(1, Math.max(0, (r.t - start - 0.2) / 0.7)),
          h = 4 * u * (1 - u);
        deck.position.y = 0.11 + 0.29 * h;
        deck.rotation.z = 2 * Math.PI * u;
        p.stell(61.06, 84, 180, 0.11 + 0.44 * h);
        if (u === 1) r.takte.splice(r.takte.indexOf(sprung), 1);
      };
      r.takte.push(sprung);
    }),
    satz('WANDA_01', 'sub', 'skeptisch', 'zeigVorn', { kam: kamera([-4.49, 1.54, 2.52], [-4.56, 1.39, -0.24], 28) }),
    satz('VAL_04', 'sub', 'kuehl', 'offen'),
    satz('SUB_02', 'val', 'freundlich', 'offen', {
      platz: aus,
      los: (r) => {
        r.p('sub').dreh(-128);
      },
    }),
    satz('WANDA_02', 'sub', 'froh', 'abwinken'),
  );
}

function plakat() {
  const { bild, kamera, film, satz } = gespraech('K3_S02', 'galleria', [66, 9, 11.67], 0, {
    sub: [-0.84, 0, 'val'],
    val: [0.84, 0, 'sub'],
    wanda: [-4.8, 0.46, 'val'],
  });
  return film(
    (r) => {
      r.gib(mast(), r.welt, MAST_GALLERIA);
      const fahne = schwamm();
      r.gib(fahne, r.p('sub').griff.r, [0, -0.13, 0]);
      r.p('sub').hand('r', 'traegt');
    },
    bild([0, 4.14, 2.5], [0.96, 4.22, -5.9], 69),
    satz('VAL_01', 'sub', 'freundlich', 'zeigAussen'),
    satz('SUB_01', 'val', 'skeptisch', 'zeigVorn', {
      links: true,
      kam: kamera([0.6, 1.53, 1.43], [-0.84, 1.42, 0], 40),
      los: (r) => {
        r.p('sub').hand('r', { ...HAND.traegt, u: 0.02, f: 0.63 });
      },
    }),
    satz('VAL_02', 'sub', 'sorge', 'zucken'),
    satz('WANDA_01', 'val', 'froh', 'zeigVorn'),
    satz('VAL_03', 'sub', 'sorge', 'kopf'),
    satz('SUB_02', 'val', 'froh', 'offen', { links: true }),
    bild([0.37, 4.88, 0.42], [0.23, 5.15, -5.9], 41),
  );
}

function kordel() {
  const { bild, film, satz, gib } = gespraech('K3_S03', 'galleria', [64, 0, 84], 0, {
    sub: [-0.83, 0, 'val'],
    val: [0.83, 0, 'sub'],
    wanda: [-3.7, 0.18, 'sub'],
    mika: [-62.03, -7.16, 'sub', -35],
  });
  return film(
    (r) => {
      r.p('mika')
        .blick(v(6, 1.6, 76))
        .hand('r', 'abwinken')
        .mienen('froh');
      for (const x of [-1.25, 1.25]) gib(r, block('#d4a044', 0.086, 1.12, 0.086), x, 0.56, -1.15);
      const seil = block('#f62672', 2.5, 0.06, 0.055);
      seil.name = 'seil';
      gib(r, seil, 0, 1, -1.15);
    },
    bild([0, 1.72, 3.5], [0, 1.01, 0], 36),
    satz('VAL_01', 'sub', 'sorge', 'zucken'),
    satz('SUB_01', 'val', 'froh', 'zeigAussen'),
    satz('VAL_02', 'sub', 'froh', 'brust'),
    satz('VAL_03', 'sub', 'freundlich', 'offen'),
    satz('SUB_02', 'val', 'froh', 'abwinken'),
    bild(
      [0, 1.45, -0.22],
      [0, 0.95, -1.13],
      78,
      (r) => {
        const seil = r.welt.getObjectByName('seil')!,
          start = r.t;
        r.p('val').dreh(32).hand('r', 'reicht');
        r.bei(1.8, () => r.p('val').hand('r', 'locker').dreh(125));
        r.takte.push(() => {
          const u = Math.min(1, Math.max(0, (r.t - start - 0.65) * 1.25));
          seil.scale.x = 1 - 0.98 * u;
          seil.position.x = 64 - 1.225 * u;
        });
      },
      3,
    ),
    satz('WANDA_01', 'sub', 'neutral', 'zeigAussen'),
    satz('VAL_04', 'sub', 'staunen', 'offen'),
    {
      kam: { von: [4.1, 1.54, 76.12], auf: { wer: 'mika', plus: [0, -0.13, 0] }, brenn: 32 },
      dauer: 2.6,
      los: (r) => {
        r.p('mika').hand('r', { ...HAND.abwinken, u: 0.33 });
        r.bei(1.72, () => r.p('mika').hand('r', 'locker'));
      },
    },
    satz('SUB_03', 'val', 'freundlich', 'zucken'),
  );
}

function kiosk() {
  const { film, bild, satz, gib } = gespraech('K3_S04', 'galleria', [1.97, 0, 76], 90, {
    mika: [-0.84, 0, 'sub'],
    sub: [0.84, 0, 'mika'],
  });
  return film(
    (r) => {
      const mikro = new Group();
      const stiel = new Mesh(new CylinderGeometry(0.026, 0.019, 0.27, 16), new MeshStandardMaterial({ color: '#202031' }));
      stiel.rotation.x = Math.PI / 2;
      const kopf = new Mesh(new SphereGeometry(0.055, 24, 16), new MeshStandardMaterial({ color: '#e64828' }));
      kopf.position.z = 0.12;
      mikro.add(stiel, kopf);
      gib(r, mikro, 0, 1.234, -1);
      mikro.rotation.set(-0.09, 2.9, 0);
      r.p('mika').mienen('sorge');
    },
    bild([0, 1.66, 3.7], [0, 1.24, -0.46], 34),
    satz('MIKA_01', 'sub', 'freundlich', 'offen'),
    satz('SUB_01', 'mika', 'staunen', 'brust'),
    satz('MIKA_02', 'sub', 'froh', 'brust'),
    satz('SUB_02', 'mika', 'freundlich', 'zeigVorn'),
    satz('MIKA_03', 'sub', 'skeptisch', 'kopf'),
    satz('SUB_03', 'mika', 'freundlich', 'offen'),
    bild([0, 1.96, 0.28], [0, 1.27, -1.13], 38),
    satz('MIKA_04', 'sub', 'freundlich', 'zucken'),
    satz('SUB_04', 'mika', 'froh', 'brust'),
    satz('MIKA_05', 'sub', 'freundlich', 'offen'),
    satz('SUB_05', 'mika', 'kuehl', 'zucken', { los: (r) => r.bei(2, () => r.p('sub').mienen('froh')) }),
    satz('MIKA_06', 'sub', 'froh', 'abwinken'),
  );
}

function kroneAmTor() {
  const { film, bild, satz, gib } = gespraech('K3_S05', 'galleria', [7, 0, 76], 90, {
    sub: [-0.92, 0, 'cass'],
    cass: [0.92, 0, 'sub'],
    pitt: [-3.61, 0.22, 'cass'],
    breaker: [3.76, 0.17, 'sub', 139],
  });
  const zuPitt = { von: [8.25, 1.59, 77.85], auf: { wer: 'sub', plus: [0, -0.1, 0] }, brenn: 27 } as const;
  return film(
    (r) => {
      gib(r, block('#193d44', 7.2, 3.5, 0.14), 0, 1.75, -1.9);
      for (let i = 0; i < 18; i++) gib(r, block('#39646a', 7.1, 0.025, 0.04), 0, 0.16 + i * 0.19, -1.81);
      gib(r, papier(1, 1, '9', '', false, true), 0, 1.45, -1.74);
      const weiss = krone();
      weiss.name = 'krone';
      gib(r, weiss, 0, 2.04, -1.74);
      weiss.scale.setScalar(0.001);
      r.p('breaker').hand('r', 'faustHoch').mienen('kuehl');
      r.p('cass').mienen('kuehl');
    },
    bild([0, 1.9, 3.6], [0, 1.38, -0.6], 37),
    satz('PITT_01', 'sub', 'sorge', 'brust'),
    satz('CASS_01', 'sub', 'kuehl', 'zeigAussen'),
    satz('SUB_01', 'cass', 'freundlich', 'offen'),
    satz('CASS_02', 'sub', 'kuehl', 'zeigVorn'),
    bild([0, 2.08, -0.32], [0, 1.86, -1.8], 82, (r) => {
      const k = r.welt.getObjectByName('krone')!,
        start = r.t;
      r.p('cass')
        .blick(v(5.2, 2, 76))
        .hand('r', 'zeigVorn');
      r.bei(1.8, () => r.p('cass').hand('r', 'locker'));
      r.takte.push(() => k.scale.setScalar(Math.max(0.001, Math.min(1, r.t - start - 0.34))));
    }),
    satz('PITT_02', 'sub', 'sorge', 'zeigVorn'),
    satz('SUB_02', 'pitt', 'skeptisch', 'zucken', {
      kam: zuPitt,
      los: (r) => {
        r.p('sub').dreh(215).sofort();
        r.p('cass').hand('r', 'locker').sofort();
      },
    }),
    bild([2.35, 1.74, 1.46], [3.58, 1.63, 0.17], 33, (r) => {
      r.p('breaker').hand('r', { ...HAND.faustHoch, u: 0.48 });
    }),
    satz('PITT_03', 'breaker', 'sorge', 'zeigVorn'),
    satz('SUB_03', 'pitt', 'freundlich', 'offen', { kam: zuPitt }),
  );
}
export const GALLERIA = { K3_S01: eingang(), K3_S02: plakat(), K3_S03: kordel(), K3_S04: kiosk(), K3_S05: kroneAmTor() };
