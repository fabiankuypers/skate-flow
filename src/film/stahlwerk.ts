import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { kran } from '../flow/werk';
import { WerkBild } from '../render/werk';
import { MAST_WERK } from '../story/kapitel';
import { gespraech, krone, tisch } from './gespraech';
import { block, papier, v } from './kurier';
import { HAND } from './puppe';
import type { Einstellung, Regie } from './regie';
import { becher } from './requisiten';
import { mast, schwamm } from './schwamm';

function wechsel() {
  const { film, bild, satz } = gespraech('K4_S01', 'stahlwerk', [10, 0, 60], -90, {
    sub: [-0.88, 0, 'wanda'],
    wanda: [0.88, 0, 'sub'],
    breaker: [3.8, 0.3, 'sub', 141],
  });
  const signal: Einstellung = {
    kam: { von: [8.93, 1.77, 62.52], auf: [9.72, 1.64, 63.58], brenn: 43 },
    dauer: 2.55,
    los: (r) => {
      r.p('breaker').hand('r', HAND.faustHoch);
      r.p('wanda').blick(r.p('breaker'));
    },
  };
  return film(
    (r) => {
      const werk = new WerkBild();
      r.gib(werk.group, r.welt);
      r.p('breaker').mienen('kuehl');
      const be = becher();
      be.scale.setScalar(1.65);
      be.name = 'becher';
      r.gib(be, r.welt, [48, 0.035, 60]);
      const eimer = new Mesh(
        new CylinderGeometry(0.48, 0.38, 0.77, 24, 1, true),
        new MeshStandardMaterial({ color: '#be4c23', side: DoubleSide }),
      );
      r.gib(eimer, r.welt, [54.4, 0.39, 60]);
      // Der Bilderwechsel löst dieselbe Kranbewegung aus wie die Übung.
      werk.group.name = 'kran';
      let zeit = 0;
      r.takte.push((dt) => {
        if (werk.group.userData.wechsel) zeit += dt;
        const stand = zeit > 0 ? kran('wechsel', zeit) : kran('still', 0);
        werk.update({ ...stand, zeit: r.t }, false);
      });
    },
    bild([0, 1.6, 4], [0, 1.19, 0], 33),
    satz('SUB_01', 'wanda', 'freundlich', 'zeigAussen'),
    signal,
    {
      kam: { von: [58, 10, 60], auf: [89, 4.4, 60], brenn: 42, tiefe: 0 },
      dauer: 3.3,
      los: (r) => {
        r.welt.getObjectByName('kran')!.userData.wechsel = true;
        r.p('breaker').hand('r', 'locker');
      },
    },
    satz('SUB_02', 'wanda', 'skeptisch', 'zucken'),
    satz('WANDA_01', 'sub', 'freundlich', 'faustHoch'),
    satz('SUB_03', 'wanda', 'skeptisch', 'faustHoch'),
    satz('WANDA_02', 'sub', 'froh', 'zeigAussen'),
    {
      kam: { von: [51.8, 2.1, 65], auf: [51.8, 0.49, 60], brenn: 43 },
      dauer: 2.8,
      los: (r) => {
        const b = r.welt.getObjectByName('becher')!,
          start = r.t;
        r.takte.push(() => {
          const u = Math.min(1, Math.max(0, (r.t - start - 0.15) / 1.95));
          const sprung = Math.max(0, (u - 0.72) / 0.28);
          b.position.set(48 + 6.4 * u, 0.035 + 4.4 * sprung * (1 - sprung), 60);
          b.rotation.z = -sprung * Math.PI;
        });
      },
    },
    satz('SUB_04', 'wanda', 'skeptisch', 'offen'),
    satz('WANDA_03', 'sub', 'froh', 'abwinken'),
  );
}

function bon() {
  const { film, bild, satz, gib } = gespraech('K4_S02', 'stahlwerk', [24, 0, 10], -90, {
    pitt: [-0.92, 0, 'sub'],
    sub: [0.92, 0, 'pitt'],
    wanda: [3.8, 0.12, 'pitt'],
    breaker: [-3.8, 0.2, 'wanda'],
  });
  return film(
    (r) => {
      const wagen = tisch(1.1, 1.1, 0.6);
      gib(r, wagen, 0, 0, -0.45);
      for (const x of [-0.48, 0.48])
        for (const z of [-0.23, 0.23]) {
          const rad = new Mesh(new CylinderGeometry(0.083, 0.083, 0.051, 16), new MeshStandardMaterial({ color: '#171822' }));
          r.gib(rad, wagen, [x, 0.084, z], [Math.PI / 2, 0, 0]);
        }
      r.gib(block('#b5311c', 1.06, 0.65, 0.54), wagen, [0, 0.705, 0]);
      r.gib(block('#ffa244', 0.028, 0.04, 0.18), wagen, [-0.22, 0.96, 0.33]);
      r.gib(schwamm(), wagen, [-0.22, 0.8, 0.365]);
      r.gib(papier(0.34, 0.21, 'PITT', '$14.50'), wagen, [0.19, 0.8, 0.29]);
      r.gib(mast(), r.welt, MAST_WERK);
      r.p('breaker').hand('l', 'zeigVorn').mienen('kuehl');
    },
    bild([0, 1.67, 4], [0, 1.03, -0.24], 37),
    satz('PITT_01', 'sub', 'freundlich', 'offen'),
    satz('WANDA_01', 'pitt', 'skeptisch', 'zeigAussen'),
    bild([0, 0.93, 0.96], [0, 0.82, -0.14], 27),
    satz('SUB_01', 'pitt', 'staunen', 'zeigVorn'),
    satz('PITT_02', 'sub', 'froh', 'brust'),
    satz('SUB_02', 'pitt', 'freundlich', 'zucken'),
    satz('PITT_03', 'sub', 'sorge', 'zeigVorn'),
    bild([-2.95, 1.64, 2.1], [-3.53, 1.7, 0.2], 44, (r) => {
      r.p('breaker')
        .blick(v(76, 9, 7))
        .hand('l', { ...HAND.zeigAussen, u: 0.38 });
    }),
    { kam: { von: [69, 9.3, 10], auf: [76, 9.35, 7], brenn: 33, tiefe: 0 }, dauer: 2.5 },
  );
}

function schicht() {
  const { film, bild, satz, gib } = gespraech('K4_S03', 'stahlwerk', [10, 0, 60], -90, {
    sub: [-0.92, 0, 'breaker'],
    breaker: [0.92, 0, 'sub', 140],
    wanda: [-3.87, 0.14, 'breaker'],
    pitt: [3.9, 0.21, 'sub'],
  });
  const nah = { von: [8.65, 1.64, 59.72], auf: { wer: 'breaker', plus: [0, -0.1, 0] }, brenn: 29, licht: 1.75 } as const;
  return film(
    (r) => {
      r.p('breaker')
        .hand('r', { ...HAND.faustHoch, u: 0.37 })
        .mienen('kuehl');
      gib(r, block('#10434c', 1.26, 2.08, 0.12), 0, 1.04, -1.26);
      gib(r, papier(0.68, 0.65, '9', '', false, true), 0, 1.09, -1.18);
      gib(r, krone(), 0, 1.46, -1.14);
      for (const [i, farbe] of ['#32cbba', '#ef4d81', '#ff8a10'].entries()) {
        const streifen = block(farbe, 0.93, 0.081, 0.045);
        gib(r, streifen, 0, 0.62 - i * 0.14, -1.16);
        if (i === 2) {
          streifen.name = 'drei';
          streifen.scale.x = 0;
        }
      }
    },
    bild([0, 1.73, 3.8], [0, 1.32, -0.17], 34),
    satz('SUB_01', 'breaker', 'skeptisch', 'zucken'),
    bild([0.14, 1.81, 1.65], [0.84, 1.64, 0], 39, (r) => {
      r.p('breaker').mienen('froh');
      r.bei(0.6, () => r.p('breaker').hand('r', { ...HAND.abwinken, u: 0.33, faust: 0 }));
      r.bei(1.75, () => r.p('breaker').hand('r', 'locker'));
    }),
    satz('SUB_02', 'breaker', 'freundlich', 'zeigAussen'),
    satz('BREAKER_01', 'sub', 'froh', 'offen', { nach: 0.95, kam: nah }),
    satz('WANDA_01', 'breaker', 'froh', 'zucken'),
    satz('SUB_03', 'breaker', 'froh', 'abwinken'),
    bild([0, 1.14, 0.16], [0, 1.14, -1.2], 88, (r) => {
      const st = r.welt.getObjectByName('drei')!,
        start = r.t;
      r.takte.push(() => {
        st.scale.x = Math.max(0, Math.min(1, r.t - start - 0.4));
        st.position.z = 60 - 0.465 * (1 - st.scale.x);
      });
    }),
    satz('PITT_01', 'sub', 'froh', 'faustHoch'),
    satz('BREAKER_02', 'sub', 'freundlich', 'brust', { kam: nah }),
    satz('SUB_05', 'breaker', 'freundlich', 'offen'),
    satz('SUB_04', 'breaker', 'froh', 'brust', { los: (r) => r.bei(0.83, () => r.p('sub').blick(v(-3, 1.5, 68))) }),
  );
}

/** Kleine Zeichnung auf dem Erinnerungsfoto, mit der weißen Pappkrone und Mikas Kopfhörern. */
function foto() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 460;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffefcf';
  g.fillRect(0, 0, 640, 460);
  g.fillStyle = '#70beba';
  g.fillRect(20, 20, 600, 346);
  const rund = (x: number, y: number, r: number, farbe: string) => {
    g.fillStyle = farbe;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  };
  for (const x of [205, 435]) {
    for (const d of [-1, 1]) {
      g.fillStyle = '#192e43';
      g.fillRect(x + 32 * d - 15, 240, 30, 64);
      g.fillRect(x + 32 * d - 20, 294, 53, 19);
    }
    g.fillStyle = x === 205 ? '#43803b' : '#c53b22';
    g.fillRect(x - 54, 148, 108, 109);
    rund(x, 110, 66, '#26232a');
    rund(x, 122, 53, '#eda56e');
    for (const d of [-1, 1]) {
      rund(x + d * 21, 116, 6, '#291d14');
      if (x === 205) {
        rund(x + d * 62, 116, 23, '#201e2e');
        rund(x + d * 62, 116, 13, '#ffb828');
      }
    }
    g.strokeStyle = '#642817';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, 133, 18, 0.22, Math.PI - 0.22);
    g.stroke();
  }
  g.fillStyle = '#fffef1';
  g.beginPath();
  g.moveTo(386, 96);
  g.lineTo(370, 30);
  g.lineTo(412, 64);
  g.lineTo(434, 24);
  g.lineTo(462, 60);
  g.lineTo(495, 28);
  g.lineTo(488, 88);
  g.fill();
  g.fillStyle = '#c74224';
  g.fillRect(104, 310, 432, 18);
  for (const x of [158, 482]) rund(x, 342, 17, '#222734');
  g.font = 'bold 54px sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#3d2927';
  g.fillText('MIKA + CASS', 320, 431);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(0.34, 0.244), new MeshBasicMaterial({ map, toneMapped: false }));
}

function fruehstueck() {
  const { film, bild, satz, gib } = gespraech('K4_S04', 'stahlwerk', [-2, 0, 68], 90, {
    mika: [-0.9, 0, 'sub'],
    sub: [0.9, 0, 'mika'],
    pitt: [-2.94, 1.03, 'sub'],
    cass: [3.52, 0.34, 'sub'],
  });
  const telefon = (r: Regie) => {
    const sub = r.p('sub');
    const ziel = v(0, 0, 0);
    sub
      .blick(v(-1, 1.23, 68))
      .hand('l', {
        ...HAND.kopf,
        finger: [0, 1, 0],
        ell: 0.18,
        welt: () => sub.knochen.head.localToWorld(ziel.set(-0.129, -0.039, -0.001)),
      })
      .sofort();
    r.gib(block('#14232f', 0.018, 0.156, 0.073), sub.knochen.head, [-0.098, 0.046, -0.033], [-0.38, 0, 0]);
  };
  return film(
    (r) => {
      const t = tisch(1.38, 0.95, 0.83);
      gib(r, t, 0, 0, 0.12);
      for (const x of [-0.51, -0.34, 0.36, 0.53]) {
        const b = becher();
        b.scale.setScalar(1.28);
        r.gib(b, t, [x, 0.95, -0.03]);
      }
      r.gib(foto(), t, [0, 0.954, 0.16], [-Math.PI / 2, 0, -0.08]);
      r.gib(papier(0.26, 0.15, 'PITT', '$14.50'), t, [0, 0.954, -0.14], [-Math.PI / 2, 0, 0]);
      const muenze = new Mesh(new CylinderGeometry(0.024, 0.024, 0.005, 32), new MeshStandardMaterial({ color: '#e4e6d9' }));
      muenze.name = 'viertel';
      r.gib(muenze, t, [0.5, 0.955, -0.19]);
      r.p('cass').mienen('kuehl');
    },
    bild([0, 1.86, 3.3], [0, 1.21, 0], 37),
    satz('MIKA_01', 'sub', 'froh', 'offen'),
    satz('SUB_01', 'mika', 'froh', 'brust'),
    satz('MIKA_02', 'sub', 'skeptisch', 'zucken'),
    satz('SUB_02', 'mika', 'freundlich', 'offen'),
    satz('MIKA_03', 'sub', 'froh', 'brust'),
    satz('MIKA_04', 'sub', 'sorge', 'zeigVorn', { los: (r) => r.bei(1.38, () => r.p('mika').blick(v(-1.72, 0.95, 68))) }),
    bild([0, 1.63, 0.54], [0, 0.95, 0.28], 32),
    satz('SUB_03', 'mika', 'skeptisch', 'offen'),
    satz('MIKA_05', 'sub', 'freundlich', 'brust', { nach: 0.92 }),
    satz('SUB_04', 'mika', 'freundlich', 'reicht'),
    satz('PITT_01', 'sub', 'sorge', 'offen'),
    satz('CASS_01', 'mika', 'freundlich', 'zeigVorn'),
    bild([0, 1.45, 0.17], [0, 0.95, -0.02], 32, (r) => {
      const m = r.welt.getObjectByName('viertel')!,
        start = r.t;
      r.takte.push(() => {
        m.position.x = Math.max(0.159, 0.5 - 0.28 * (r.t - start));
      });
    }),
    satz('SUB_05', 'pitt', 'froh', 'zucken'),
    satz('RUDI_01', 'mika', 'freundlich', 'locker', { telefon: true, los: telefon }),
    satz('SUB_06', 'mika', 'froh', 'offen', {
      nach: 1.28,
      los: (r) => {
        r.p('sub').blick(v(-1, 1.22, 68));
      },
    }),
  );
}
export const STAHLWERK = { K4_S01: wechsel(), K4_S02: bon(), K4_S03: schicht(), K4_S04: fruehstueck() };
