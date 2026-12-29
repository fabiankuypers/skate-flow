/** Kapitel 1. Kamera und Figuren in Metern. Null Grad zeigt nach Norden, 90 nach Westen. */
import { Mesh, MeshBasicMaterial, PointLight, RingGeometry } from 'three';
import { block, brett, hand, kurier, marken, nah, papier, tor, v, vier } from './kurier';
import { HAND } from './puppe';
import type { Film, Regie } from './regie';
import { kreide, sandwich, tafel } from './requisiten';

const blickInsBad = { von: [40, 1.58, 65.5], auf: [40, 2, 35], brenn: 36, tiefe: 0 } as const;
const zeig = (r: Regie, wer: string): void => { r.p(wer).hand('r', 'zeigAussen'); r.bei(1.7, () => r.p(wer).hand('r', 'locker')); };

const K1_S01: Film = {
  id: 'K1_S01', ort: 'northside', besetzung: { sub: 'sub', gast: 'fliese1', springerin: 'kunde2', rudi: 'kunde1' },
  aufbau(r) {
    tor(r);
    r.p('springerin').gruppe.visible = false;
    const s = kurier(r, false).stell(40.13, 65.48, 0), g = r.p('gast').stell(39.87, 64.32, 180);
    const ort = v(40, 1.24, 64.9);
    s.hand('r', { ...HAND.reicht, welt: v(40, 1.19, 65.03) }).blick(ort);
    g.hand('r', { ...HAND.reicht, welt: v(40, 1.19, 64.77) }).blick(ort);
    const deck = brett(); deck.name = 'deck';
    r.gib(deck, s.griff.l, [0.06, 0.03, 0], [0, 0, 1.57]);
    r.gib(sandwich(), s.griff.r, hand);
    r.p('rudi').stell(31.2, 39.2, 115).hand('r', { ...HAND.faustHoch, faust: 0.1 });
  },
  bilder: [
    { kam: { von: [40.94, 1.34, 65.23], auf: [40, 1.23, 64.93], brenn: 34 }, dauer: 2.8, los(r) {
      const s = r.p('sub'), g = r.p('gast');
      r.bei(1.35, () => { r.gib(s.griff.r.children[0]!, g.griff.r, hand); g.hand('r', 'traegt'); s.hand('r', 'locker'); r.ton?.geraeusch('papier'); });
    } },
    { kam: { von: [40.06, 1.6, 64.29], auf: { wer: 'sub' }, brenn: 21, brennNach: 17 }, dauer: 2.6, los(r) {
      r.p('gast').gruppe.visible = false; r.p('sub').blick(v(40, 3, 35)).mienen('staunen').hand('l', 'traegt');
    } },
    { kam: blickInsBad, dauer: 2.4 },
    { kam: { von: [40, 2.2, 41.5], auf: [40, 2.34, 37], brenn: 54, nach: [40.1, 2.2, 41.6] }, dauer: 2.3, los(r) {
      const b = brett(); r.gib(b, r.welt); const t0 = r.t;
      const fahrer = r.p('springerin'); fahrer.gruppe.visible = true;
      fahrer.hand('lr', 'zucken').halt({ hocke: 0.6 }).blick(null);
      r.takte.push(() => { const u = Math.min(1, (r.t - t0) / 2.3); b.position.set(38.45 + 3.1 * u, 2.3 - 10 * (u - 0.5) ** 2, 37); b.rotation.set(0, -Math.PI / 2, u * 2 * Math.PI);
        fahrer.stell(b.position.x, 37, 180, b.position.y + 0.22 * Math.sin(u * Math.PI));
        if (u >= 1) { b.visible = false; fahrer.gruppe.visible = false; } });
    } },
    nah('sub', [40.02, 1.58, 64.28], 'K1_S01_SUB_01', (r) => { r.p('sub').mienen('freundlich'); }, 34),
    { wechsel: 'arroyo', kam: { von: [12, 1.5, 51.3], auf: [12, 1.17, 50.37], brenn: 31 }, quelle: 'funk', zeile: 'K1_S01_MIKA_01', vor: 0.65, los(r) {
      r.welt.getObjectByName('deck')!.visible = false;
      const s = r.p('sub').stell(12, 50, 0).hand('l', 'locker').blick(null).sofort();
      const tasche = s.gruppe.getObjectByName('lieferung')!;
      r.gib(block('#192028', 0.085, 0.15, 0.04), tasche, [0.14, 0, 0.28]);
      r.gib(papier(0.068, 0.045, '99.9'), tasche, [0.14, 0.03, 0.302]);
      r.gib(papier(0.21, 0.24, 'Northside', 'Pool', true), tasche, [-0.05, -0.024, 0.27], [0, 0, 0.11]);
    } },
    { wechsel: 'arroyo', kam: { von: [10.5, 1.77, 51], nach: [10.95, 1.77, 50.75], auf: [17, 1.42, 47.15], brenn: 34, tiefe: 0 }, quelle: 'funk', zeile: 'K1_S01_MIKA_02', los(r) {
      r.p('sub').zu(31, 39).blick(r.p('rudi'));
      const k = block('#a22f26', 0.68, 0.38, 0.49); r.gib(k, r.welt, [12.87, 0.2, 49.65]);
      vier(r, 12.74, 0.39, 49.65); r.gib(sandwich(), r.welt, [13.04, 0.43, 49.67], [0, 1.57, 0]);
    } },
    { wechsel: 'arroyo', kam: { von: [12.9, 1.34, 49.99], auf: [12.9, 0.46, 49.65], brenn: 39 }, zeile: 'K1_S01_SUB_02', vor: 1.85, los(r) {
      r.gib(papier(0.26, 0.16, 'Northside', '× 4'), r.welt, [13.04, 0.49, 49.63], [-1.57, 0, 0]);
      const bon = papier(0.27, 0.16, '⚯  Rudi', '× 1'); r.gib(bon, r.welt, [13.04, 0.5, 49.63], [-1.57, 0, 0.05]);
      const t = r.t; r.takte.push(() => { bon.position.z = 49.63 + 0.22 * Math.min(1, Math.max(0, (r.t - t - 1.1) * 2)); });
      r.bei(1.2, () => r.ton?.geraeusch('papier'));
    } },
    { ...nah('sub', [13.62, 1.6, 49.85], 'K1_S01_SUB_03', (r) => { r.p('sub').mienen('froh').hand('r', 'abwinken'); }), wechsel: 'arroyo' },
    { wechsel: 'arroyo', kam: { von: [26, 1.45, 42], auf: [31.2, 0.95, 39.2], brenn: 31, brennNach: 29 }, dauer: 3, los(r) {
      const ring = new Mesh(new RingGeometry(0.86, 0.96, 48), new MeshBasicMaterial({ color: '#ffb52e', toneMapped: false }));
      r.gib(ring, r.welt, [31.2, 0.04, 39.2], [-Math.PI / 2, 0, 0]);
      const t = r.t; r.takte.push(() => ring.scale.setScalar(1 + Math.max(0, 1 - (r.t - t) / 2)));
    } },
  ],
};

const K1_S02: Film = {
  id: 'K1_S02', ort: 'arroyo', besetzung: { sub: 'sub', rudi: 'kunde1' },
  aufbau(r) {
    const s = kurier(r).stell(29.3, 40, -126), p = r.p('rudi').stell(30.7, 40, 126);
    s.blick(p).hand('r', 'reicht'); p.blick(s).hand('r', 'traegt').hand('l', 'haengt').mienen('freundlich');
    r.gib(sandwich(), p.griff.r, hand); r.gib(kreide(), p.griff.l);
  },
  bilder: [
    { kam: { von: [29.9, 1.45, 43.8], nach: [30, 1.4, 43.25], auf: [30, 1.17, 40], brenn: 34 }, dauer: 3.3, los(r) {
      r.bei(1.35, () => r.p('sub').hand('r', 'locker').blick(v(42, 1.5, 20)));
    } },
    { kam: { von: [35, 1.4, 18], auf: [42, 1.4, 19.8], brenn: 37, tiefe: 0 }, dauer: 2.2 },
    nah('rudi', [29.45, 1.54, 41.45], 'K1_S02_RUDI_01', (r) => { r.p('rudi').hand('l', 'zeigAussen'); }),
    nah('sub', [30.59, 1.58, 41.52], 'K1_S02_SUB_01', (r) => { r.p('sub').blick(r.p('rudi')).mienen('freundlich'); zeig(r, 'sub'); }),
    { kam: { von: [33.6, 1.38, 21.67], auf: [34.16, 0.97, 18], brenn: 40 }, zeile: 'K1_S02_RUDI_02', vor: 1, los(r) {
      const p = r.p('rudi').stell(34.85, 17.55, 124).hand('l', 'zeigVorn').halt({ beuge: 25 }).blick(v(34, 0, 18)).sofort();
      r.p('sub').stell(33.3, 18.2, -96).blick(p).sofort();
      r.gib(block('#fffad3', 0.068, 0.014, 5), r.welt, [34, 0.018, 18]);
      r.ton?.geraeusch('kreide'); r.bei(1, () => p.halt({ beuge: 0 }).hand('l', 'haengt'));
    } },
    { kam: { von: [34, 0.52, 19.37], auf: [34.32, 0.12, 18], brenn: 33 }, dauer: 3.9, los(r) {
      const p = r.p('rudi'), k = p.griff.l.children[0]!;
      r.gib(k, r.welt, [34.55, 0.03, 18], [1.57, 0, 0]); k.scale.setScalar(2.5);
      const t = r.t;
      r.p('sub').geh([[34.27, 18.18]], 0.92, -90).blick(v(34.5, 0, 18));
      r.bei(1.6, () => p.geh([[34.59, 17.75]], 0.8, 110));
      r.takte.push(() => { const u = r.t - t; k.position.x = 34.55 - 0.42 * Math.min(1, Math.max(0, (u - 0.92) * 2), Math.max(0, (2.9 - u) * 2)); });
    } },
    nah('sub', [34.2, 1.66, 19.66], 'K1_S02_SUB_02', (r) => {
      const p = r.p('rudi').stell(34.93, 18, 123); r.p('sub').stell(33.23, 18, -124).blick(p).mienen('froh').sofort();
      p.blick(r.p('sub')).hand('r', 'traegt').sofort();
    }),
    nah('rudi', [33.7, 1.55, 19.4], 'K1_S02_RUDI_03', (r) => { r.p('rudi').mienen('skeptisch').hand('l', 'zucken'); }),
    nah('sub', [34.6, 1.52, 19.28], 'K1_S02_SUB_03', (r) => {
      const s = r.p('sub'); s.blick(v(42, 2, 16)).hand('r', 'zeigAussen');
      r.bei(2.3, () => s.blick(r.p('rudi')).hand('r', 'offen').mienen('froh'));
    }),
    nah('rudi', [33.7, 1.55, 19.4], 'K1_S02_RUDI_04', (r) => {
      const p = r.p('rudi').mienen('froh').hand('l', 'huefte');
      r.bei(2.1, () => p.hand('r', 'mund'));
      r.bei(2.7, () => { p.griff.r.children[0]!.visible = false; r.gib(sandwich(true), p.griff.r, hand); p.hand('r', 'traegt'); r.ton?.geraeusch('biss'); });
    }, 34),
    { kam: { von: [29, 0.95, 18], auf: [34, 0.26, 18], brenn: 29, tiefe: 0 }, dauer: 2.4, los(r) {
      r.p('sub').gruppe.visible = false; r.p('rudi').geh([[35, 15]], 1.5);
    } },
  ],
};

const K1_S03: Film = {
  id: 'K1_S03', ort: 'arroyo', besetzung: { sub: 'sub', rudi: 'kunde1', wanda: 'wanda' },
  aufbau(r) {
    const s = kurier(r, false).stell(15.27, 50.1, -122), p = r.p('rudi').stell(16.73, 50, 124);
    p.hand('r', 'offen').hand('l', 'haengt').blick(s).mienen('froh'); s.blick(p);
    const rest = sandwich(true); rest.scale.x = 0.52; r.gib(rest, p.griff.r, hand);
    r.p('wanda').stell(18.9, 47.15, 0).hand('lr', 'huefte').gruppe.visible = false;
    marken(r);
  },
  bilder: [
    { kam: { von: [15.72, 1.26, 51.05], auf: [16.27, 1.19, 50.1], brenn: 24, brennNach: 19 }, dauer: 2.5, los(r) {
      const p = r.p('rudi'); p.hand('r', { ...HAND.offen, welt: v(16.26, 1.16, 50.1) }).sofort();
    } },
    { kam: { von: [16, 0.41, 52.75], auf: [15.31, 0.23, 50.1], brenn: 26, brennNach: 21 }, dauer: 2.45, los(r) {
      const s = r.p('sub').halt({ hocke: 0.32 }), b = brett(), t = r.t;
      r.gib(b, r.welt, [14, 0.14, 50.1], [0, -Math.PI / 2, 0]);
      const rollen = () => {
        const u = Math.min(1, (r.t - t) / 2);
        b.position.x = 15.27 - 1.5 * (1 - u) ** 2;
        b.rotation.x = Math.min(0.16, (1 - u) * 0.7);
        b.position.y = 0.108 + b.rotation.x * 0.27;
        s.stell(b.position.x, 50.1, 180, b.position.y);
      };
      r.takte.push(rollen);
      r.bei(2.42, () => { r.takte.splice(r.takte.indexOf(rollen), 1); s.stell(15.27, 50.1, -122).halt({ hocke: 0 }).sofort(); b.visible = false; });
    } },
    { kam: { von: [16, 1.3, 53.8], auf: [16, 1.16, 50], brenn: 33 }, dauer: 3, los(r) {
      const p = r.p('rudi'); p.hand('r', 'mund'); r.bei(0.7, () => { p.griff.r.children[0]!.visible = false; r.ton?.geraeusch('biss'); });
      r.bei(1.2, () => p.hand('r', 'locker').blick(r.p('sub')));
    } },
    nah('rudi', [15.37, 1.6, 51.21], 'K1_S03_RUDI_01', (r) => { r.p('rudi').mienen('freundlich').hand('l', 'zucken'); }),
    { kam: { von: [15.29, 1.48, 51.55], auf: { wer: 'rudi', plus: [-0.11, -0.22, 0] }, brenn: 37 }, zeile: 'K1_S03_RUDI_02', vor: 0.7, nach: 0.8, los(r) {
      const p = r.p('rudi'), tuete = block('#efcea1', 0.23, 0.032, 0.12);
      p.hand('r', { ...HAND.traegt, u: -0.18 }).hand('l', 'huefte').mienen('skeptisch');
      r.gib(tuete, p.griff.r, [0, 0.065, 0]); r.gib(papier(0.18, 0.085, 'SUB'), tuete, [0, 0.018, 0], [-1.57, 0, 0]);
      const t = r.t; r.takte.push(() => { tuete.rotation.x = Math.min(1, Math.max(0, r.t - t - 1.1)) * 2 * Math.PI; });
      r.bei(1.1, () => r.ton?.geraeusch('papier'));
    } },
    nah('sub', [16.42, 1.58, 51.55], 'K1_S03_SUB_01', (r) => { const s = r.p('sub').mienen('freundlich'); s.halt({ schultern: 0.6 }); r.bei(1.25, () => s.halt({ schultern: 0 }).hand('r', 'zeigAussen')); }),
    { kam: { von: [38, 1.52, 29.5], auf: [28, 0.45, 29.5], brenn: 32, tiefe: 0 }, dauer: 1.8 },
    { kam: { von: [31, 1.6, 49.5], nach: [35.1, 1.2, 49], auf: [35.2, 0.58, 46], aufNach: [41.3, 0.6, 46], brenn: 30, tiefe: 0 }, zeile: 'K1_S03_RUDI_03', vor: 0.45, nach: 0.65 },
    nah('sub', [16.44, 1.62, 51.45], 'K1_S03_SUB_02', (r) => { r.p('sub').hand('r', 'locker').mienen('froh'); }),
    { kam: { von: [15.75, 1.74, 50.89], auf: [15.815, 1.247, 50.47], brenn: 25 }, dauer: 3.3, los(r) {
      const s = r.p('sub'), telefon = block('#1e2128', 0.115, 0.195, 0.018);
      r.gib(telefon, r.welt, [15.815, 1.247, 50.47], [-0.78, 0, 0]); r.gib(papier(0.103, 0.176, 'Block 9', 'SUB × 4', true), telefon, [0, 0, 0.01]);
      s.hand('l', { ...HAND.traegt, welt: v(15.73, 1.1, 50.38) }).blick(telefon.position).sofort();
      r.ton?.geraeusch('stoff');
      r.bei(3.2, () => { telefon.visible = false; s.hand('l', 'locker'); });
    } },
    { kam: { von: [15.87, 0.98, 50.8], auf: [15.9, 0.37, 50.5], brenn: 41 }, dauer: 1.95, los(r) {
      r.gib(block('#b53424', 0.42, 0.33, 0.51), r.welt, [15.9, 0.17, 50.5]);
      vier(r, 15.9, 0.34, 50.5); r.p('sub').blick(v(15.9, 0.4, 50.5));
    } },
    nah('rudi', [15.4, 1.55, 51.35], 'K1_S03_RUDI_04', (r) => {
      const p = r.p('rudi').hand('r', 'haengt').mienen('sorge').blick(v(21, 2, 50));
      r.bei(1.4, () => p.blick(r.p('sub')).hand('l', 'abwinken').mienen('freundlich'));
    }),
    { kam: { von: [15.68, 1.58, 51.2], auf: [18.9, 1.36, 47.15], brenn: 32, brennNach: 19 }, dauer: 4.3, los(r) {
      r.p('rudi').gruppe.visible = false; r.p('wanda').gruppe.visible = true;
      r.gib(block('#243643', 2, 1.35, 0.05), r.welt, [18.9, 0.69, 47.56]);
      for (const x of [18, 19.8]) r.gib(block('#41626b', 0.06, 2.3, 0.06), r.welt, [x, 1.15, 47.55]);
      r.gib(block('#208e94', 2, 0.12, 1.3), r.welt, [18.9, 2.3, 47.25]);
      const bus = block('#e8ad41', 8, 2.3, 1.8); r.gib(bus, r.welt, [18.9, 1.42, 48.8]);
      for (let i = -3; i <= 3; i++) r.gib(block('#153244', 0.86, 0.89, 0.035), bus, [i, 0.48, 0.91]);
      r.gib(block('#934531', 8, 0.21, 0.02), bus, [0, -0.18, 0.91]);
      const t = r.t; r.takte.push(() => { bus.position.x = 18.9 - 1.9 * (r.t - t) ** 2; });
    } },
  ],
};

const K1_S04: Film = {
  id: 'K1_S04', ort: 'northside', besetzung: { sub: 'sub', wanda: 'wanda', pitt: 'pitt', neun: 'prime' },
  aufbau(r) {
    const p = r.p('pitt').stell(19.25, 61.53, -49), w = r.p('wanda').stell(20.8, 61.5, 48);
    p.blick(w).hand('lr', 'haengt').mienen('sorge'); w.blick(p).hand('l', 'huefte').hand('r', 'reicht');
    const s = kurier(r, false).stell(20.05, 59.72, 180).blick(p); s.gruppe.visible = false;
    const liste = papier(0.4, 0.32, 'BLOCK 9', '✓  ✓  ✓  □'); liste.name = 'liste';
    r.gib(liste, r.welt, [20, 0.795, 60.55], [-Math.PI / 2, 0, Math.PI]);
    const n = r.p('neun').stell(39.1, 39.25, 0).hand('lr', 'huefte');
    r.gib(papier(0.23, 0.23, '9', '', false, true), n.knochen.spine_03, [0, 0.04, 0.121]);
    const g = tor(r); g.name = 'tor';
    const licht = new PointLight('#51f2ff', 240, 20, 1.7); licht.name = 'beckenlicht';
    r.gib(licht, r.welt, [40, 2, 28]);
    const rang = papier(1.48, 0.55, 'BLOCK 9', '7/7   7/7   7/7   7/7   7/7   7/7');
    r.gib(rang, r.welt, [22.25, 2.12, 63.79], [0, Math.PI, 0]);
    const t = tafel(); r.gib(t.gruppe, r.welt, [20, 2, 63.84], [0, Math.PI, 0]);
    r.welt.userData.tafel = t;
    marken(r);
  },
  bilder: [
    { kam: { von: [20, 1.65, 60.18], auf: [20, 0.79, 60.55], brenn: 34 }, dauer: 2.9 },
    nah('wanda', [19.42, 1.57, 60.1], 'K1_S04_WANDA_01', (r) => {
      r.ton?.menge(0.25); r.p('wanda').mienen('sorge').hand('r', 'abwinken'); r.bei(2, () => r.p('wanda').blick(v(20, 0.8, 60.6)));
    }),
    nah('pitt', [20.48, 1.61, 60.28], 'K1_S04_PITT_01', (r) => {
      const p = r.p('pitt').hand('lr', 'zucken'); r.bei(2.4, () => p.hand('r', 'kopf').blick(v(20, 0.8, 60.6))); r.bei(4.4, () => p.hand('lr', 'haengt'));
    }, 34),
    { kam: { von: [22.28, 2.12, 62.03], auf: [22.25, 2.12, 63.79], brenn: 34 }, dauer: 2 },
    { kam: { von: [38.1, 1.59, 41.5], auf: [39.1, 1.4, 39.25], brenn: 30 }, dauer: 2.1 },
    nah('sub', [19.62, 1.62, 61.72], 'K1_S04_SUB_01', (r) => {
      const s = r.p('sub'); s.gruppe.visible = true; s.mienen('freundlich').hand('lr', 'traegt');
      for (const e of ['l', 'r'] as const) for (const z of [-0.05, 0.05]) r.gib(sandwich(), s.griff[e], [0, 0.04, z]);
      for (const n of ['pitt', 'wanda']) r.p(n).blick(s).hand('lr', 'haengt');
    }, 39),
    { kam: { von: [20, 1.75, 61.12], auf: [20, 0.8, 60.62], brenn: 37, brennNach: 32 }, dauer: 3.6, los(r) {
      const s = r.p('sub'); for (const e of ['l', 'r'] as const) for (const o of s.griff[e].children) o.visible = false;
      s.hand('lr', 'locker');
      r.welt.getObjectByName('liste')!.rotation.z = 0;
      vier(r, 19.65, 0.78, 60.64);
      const bon = papier(0.248, 0.34, 'BLOCK 9', '$14.50'); bon.name = 'bon';
      r.gib(bon, r.welt, [20.37, 0.79, 60.6], [-Math.PI / 2, 0, 0]);
      r.ton?.geraeusch('papier');
    } },
    nah('wanda', [19.8, 1.58, 60.04], 'K1_S04_WANDA_02', (r) => { r.p('wanda').hand('r', 'zeigVorn').mienen('freundlich').blick(r.p('pitt')); }),
    { wechsel: 'arroyo', kam: { von: [41.68, 0.91, 48.1], nach: [44.3, 0.55, 48.1], auf: [41.68, 0.62, 46], aufNach: [44.9, 0.18, 46], brenn: 29 }, dauer: 3.2, los(r) {
      r.p('neun').gruppe.visible = false;
      r.welt.getObjectByName('beckenlicht')!.visible = false;
      const b = brett(); r.gib(b, r.welt, [41, 0.63, 46], [0, -Math.PI / 2, 0]);
      const s = r.p('sub').stell(41, 46, 180, 0.63).halt({ hocke: 0.35 }).hand('lr', 'zucken').sofort();
      const t = r.t;
      const fahrt = (): void => {
        const u = Math.min(1, (r.t - t) / 3.2), x = 41.05 + 4.05 * u;
        b.position.x = x; b.position.y = 0.63 - 0.52 * Math.min(1, 2 * Math.max(0, x - 44.1) ** 2);
        s.stell(x, 46, 180, b.position.y);
      };
      r.takte.push(fahrt);
      r.bei(3.19, () => { r.takte.splice(r.takte.indexOf(fahrt), 1); b.visible = false; });
    } },
    nah('sub', [20.55, 1.63, 61.44], 'K1_S04_SUB_02', (r) => {
      r.p('neun').gruppe.visible = true;
      r.welt.getObjectByName('beckenlicht')!.visible = true;
      r.p('sub').stell(20.05, 59.72, 180).halt({ hocke: 0 }).hand('lr', 'locker').blick(r.p('wanda')).mienen('staunen').sofort();
    }),
    nah('wanda', [19.8, 1.58, 60.04], 'K1_S04_WANDA_03', (r) => { r.p('wanda').hand('r', 'huefte').mienen('froh').blick(r.p('sub')); }),
    { kam: { von: [19.82, 1.52, 59.85], auf: [20, 1.46, 61.55], brenn: 53 }, zeile: 'K1_S04_PITT_02', vor: 0.7, nach: 0.85, los(r) {
      r.p('pitt').mienen('freundlich').hand('l', 'offen').blick(r.p('sub'));
    } },
    { kam: blickInsBad, dauer: 3.3, los(r) {
      const g = r.welt.getObjectByName('tor')!, t = r.t; r.takte.push(() => { g.position.x = 40 + Math.min(9, (r.t - t) * 2.5); });
    } },
    nah('sub', [19.68, 1.61, 61.45], 'K1_S04_SUB_03', (r) => { const s = r.p('sub').mienen('staunen').blick(v(40, 2, 38)); r.bei(1.2, () => s.blick(r.p('pitt')).mienen('froh')); }),
    nah('sub', [19.04, 1.55, 61.1], 'K1_S04_SUB_04', (r) => { r.p('sub').mienen('kuehl').hand('r', 'offen'); }),
    nah('pitt', [20.38, 1.58, 60.09], 'K1_S04_PITT_03', (r) => { const p = r.p('pitt').hand('r', 'brust'), bon = r.welt.getObjectByName('bon')!;
      bon.scale.setScalar(0.48);
      r.gib(bon, p.griff.r, [0, 0.05, 0.03], [0, 0, 0.04]);
      r.bei(1.15, () => {
        r.ton?.geraeusch('papier');
        r.gib(bon, p.knochen.spine_03, [0.02, 0.02, -0.248], [0, Math.PI, 0.2]);
        bon.scale.y = 0.16;
        p.blick(v(19.65, 0.82, 60.6)).hand('r', 'reicht');
      });
    }),
    { kam: { von: [20.78, 1.79, 60.09], nach: [20.08, 1.75, 60.93], auf: [19.58, 1.67, 63.8], brenn: 27, brennNach: 24 }, dauer: 5.2, los(r) {
      const p = r.p('pitt'), t = r.welt.userData.tafel as ReturnType<typeof tafel>, ort = v(0, 0, 0), start = r.t + 0.6;
      r.p('wanda').gruppe.visible = false;
      const fort = (): number => Math.min(1, Math.max(0, (r.t - start) / 2.85));
      const stelle = () => { const q = t.spitze(fort()); return ort.set(20 - q.x + 0.03, 2 + q.y - 0.02, 63.7); };
      r.gib(kreide(), p.griff.r, [0, 0.02, -0.05], [1.2, 0, 0]);
      p.stell(19.98, 63.24, 180).blick(stelle).hand('r', { ...HAND.zeigVorn, faust: 0.85, zeigt: false, n: [0.2, -0.6, 0.3], finger: [0, 0.3, 1], welt: stelle }, 14).hand('l', 'haengt').sofort();
      let laut = -1;
      r.takte.push(() => { const u = fort(); if (u > 0 && laut < 9) { t.schreibe(u); const q = Math.floor(u * 9); if (q !== laut) { laut = q; r.ton?.geraeusch('kreide'); } } });
      r.bei(2, () => p.geh([[19.61, 63.24]], 0.5, 180)); r.bei(3.7, () => p.hand('r', 'haengt').geh([[20.82, 62.55]], 1.2));
    } },
    { kam: { von: [19.37, 1.6, 61.95], auf: [19.45, 1.5, 63.83], brenn: 26 }, dauer: 2.2 },
    nah('wanda', [19.85, 1.56, 60.13], 'K1_S04_WANDA_04', (r) => {
      const w = r.p('wanda'), p = r.p('pitt').stell(19.22, 61.53, -49).blick(w).sofort();
      w.gruppe.visible = true; w.mienen('froh').blick(p).hand('l', 'zucken'); r.bei(1.9, () => w.hand('r', 'zeigVorn').blick(v(19.65, 0.82, 60.6)));
    }),
    nah('pitt', [20.38, 1.62, 60.22], 'K1_S04_PITT_04', (r) => { r.p('pitt').hand('lr', 'zucken').mienen('skeptisch'); }),
    nah('sub', [19.64, 1.61, 61.52], 'K1_S04_SUB_05', (r) => { const s = r.p('sub').mienen('froh').hand('r', 'locker'); r.bei(1.65, () => s.blick(v(40, 2, 38)).hand('l', 'zeigAussen')); }),
    { kam: { von: [40, 4.1, 41], nach: [40, 5.3, 37], auf: [40, -1.5, 26], brenn: 46, tiefe: 0 }, dauer: 3.6, los(r) { r.ton?.ruf('jubelKlein', 0.45); } },
  ],
};
import { K2_S01, K2_S02, K2_S03 } from './freibad';
import { GALLERIA } from './galleria';
import { STAHLWERK } from './stahlwerk';
export const FILME = { ...GALLERIA, ...STAHLWERK, K1_S01, K1_S02, K1_S03, K1_S04, K2_S01, K2_S02, K2_S03 } as const;
export type FilmId = keyof typeof FILME;
