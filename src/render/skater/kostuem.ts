/**
 * src/render/skater/kostuem.ts: Verkleidungen und Dinge zu den Specials im Manual. Clown: Perücke, Nase, Kragen, große Schuhe und drei
 * Bälle. Disco: Spiegelkugel mit Lichtflecken und Sonnenbrille. Sessel: Ohrensessel, Stehlampe und Tasse. Alles entsteht erst beim ersten
 * Mal und springt mit einem kleinen Überschwung ins Bild.
 */
import { AdditiveBlending, type BufferGeometry, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import type { BaseTrickId } from '../../core/types';
import { JONGLIER_S } from './haltung';
import { klemme } from './kanal';
import type { Skelett } from './loeser';

export type KostuemArt = 'clown' | 'disco' | 'sessel';
const ART: Readonly<Partial<Record<BaseTrickId, KostuemArt>>> = { clown_pogo: 'clown', disco_headspin: 'disco', armchair: 'sessel' };
/** Farbe des Stoffs: 0 = wie gemalt, 1 = Clown, 2 = Disco. */
const STOFF: Readonly<Record<KostuemArt, number>> = { clown: 1, disco: 2, sessel: 0 };
const BUNT = ['#ff3b4e', '#ff9d1e', '#ffe23d', '#36c96a', '#2f8dff', '#b04dff'], BAELLE = 3;

export interface Kostueme {
  /** Stoffmuster für das Modell. */
  readonly stoff: number;
  /** variante: laufender Trick, s: +1 = linker Fuß vorn. */
  update(variante: BaseTrickId | null, s: 1 | -1, dt: number): void;
  dispose(): void;
}

/** rahmen: Figurrahmen (Nose = -z), brett: folgt dem Brett, knochen: Kopf, Hals und Füße. */
export function createKostueme(rahmen: Object3D, brett: Object3D, knochen: Skelett): Kostueme {
  const weg: { dispose(): void }[] = [], gruppen: Partial<Record<KostuemArt, Group[]>> = {};
  const stoff = (color: string, roughness = 0.7, extra: { metalness?: number; emissive?: string; emissiveIntensity?: number } = {}): MeshStandardMaterial => {
    const m = new MeshStandardMaterial({ name: `kostuem:${color}`, color, roughness, ...extra });
    weg.push(m);
    return m;
  };
  const teil = (an: Object3D, g: BufferGeometry, m: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0): Mesh => {
    weg.push(g);
    const e = new Mesh(g, m);
    e.position.set(x, y, z);
    e.castShadow = m instanceof MeshStandardMaterial;
    an.add(e);
    return e;
  };
  const gruppe = (an: Object3D, name: string): Group => {
    const g = new Group();
    g.name = `kostuem:${name}`;
    an.add(g);
    return g;
  };

  const baelle: Mesh[] = [], flecken: Mesh[] = [];
  let kugel: Object3D | null = null;
  const baue: Record<KostuemArt, () => Group[]> = {
    clown() {
      const kopf = gruppe(knochen.head, 'kopf'), hals = gruppe(knochen.spine_03, 'hals'), l = gruppe(knochen.foot_l, 'schuh_l'), r = gruppe(knochen.foot_r, 'schuh_r'), luft = gruppe(rahmen, 'baelle');
      const farben = BUNT.map((c) => stoff(c, 0.95)), rot = stoff('#ff1f33', 0.3, { emissive: '#ff1f33', emissiveIntensity: 0.35 }), weiss = stoff('#fff6ea', 0.8);
      const locke = new SphereGeometry(0.062, 12, 9), klein = new SphereGeometry(0.03, 12, 9);
      weg.push(locke, klein);
      // Lockenperücke: außen herum dichte Büschel, vorn bleibt das Gesicht frei.
      for (let i = 0; i < 46; i++) {
        const h = 1 - ((i + 0.5) / 46) * 1.45, a = i * 2.39996, q = Math.sqrt(1 - h * h), x = Math.cos(a) * q, z = Math.sin(a) * q;
        if (z < -0.45 && h < 0.62) continue;
        const e = new Mesh(locke, farben[Math.floor(((a / (Math.PI * 2)) % 1) * BUNT.length)] as MeshStandardMaterial);
        e.position.set(x * 0.155, 0.085 + h * 0.145, z * 0.155 + 0.02);
        e.castShadow = true;
        kopf.add(e);
      }
      teil(kopf, new SphereGeometry(0.031, 16, 12), rot, 0, 0.045, -0.135);
      const hut = gruppe(kopf, 'hut');
      hut.position.set(0.06, 0.245, 0);
      hut.rotation.set(0, 0, -0.35);
      teil(hut, new ConeGeometry(0.058, 0.15, 20), farben[4] as MeshStandardMaterial, 0, 0.07);
      teil(hut, new SphereGeometry(0.024, 10, 8), weiss, 0, 0.15);
      // Halskrause: zwei Ringe aus Falten.
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        const e = teil(hals, new CapsuleGeometry(0.02, 0.075, 3, 8), i % 2 ? weiss : (farben[2] as MeshStandardMaterial), Math.sin(a) * 0.105, 0.325 + (i % 2) * 0.012, Math.cos(a) * 0.105 - 0.03);
        e.rotation.set(Math.PI / 2, 0, 0);
        e.rotation.order = 'YXZ';
        e.rotation.y = a;
      }
      for (const [i, y] of [[0, 0.2], [3, 0.09]] as const) { const e = new Mesh(klein, farben[i] as MeshStandardMaterial); e.position.set(0, y, -0.165); hals.add(e); }
      for (const [g, i] of [[l, 0], [r, 4]] as const) {
        const schuh = teil(g, new SphereGeometry(1, 20, 14), farben[i] as MeshStandardMaterial, 0, -0.022, -0.145);
        schuh.scale.set(0.074, 0.056, 0.205);
        const kappe = teil(g, new SphereGeometry(1, 16, 12), weiss, 0, -0.02, -0.30);
        kappe.scale.set(0.071, 0.054, 0.066);
        teil(g, new SphereGeometry(0.022, 10, 8), farben[2] as MeshStandardMaterial, 0, 0.032, -0.12);
      }
      for (let i = 0; i < BAELLE; i++) baelle.push(teil(luft, new SphereGeometry(0.052, 18, 14), stoff(BUNT[[0, 2, 4][i] as number] as string, 0.35, { emissive: BUNT[[0, 2, 4][i] as number] as string, emissiveIntensity: 0.18 })));
      return [kopf, hals, l, r, luft];
    },
    disco() {
      const kopf = gruppe(knochen.head, 'brille'), oben = gruppe(rahmen, 'kugel'), licht = gruppe(rahmen, 'flecken');
      const schwarz = stoff('#111018', 0.15, { metalness: 0.4 }), silber = stoff('#dfe4f2', 0.12, { metalness: 0.9, emissive: '#8a7dff', emissiveIntensity: 0.18 }), faden = stoff('#30303a', 0.8);
      for (const x of [-0.034, 0.034]) { const e = teil(kopf, new SphereGeometry(1, 16, 10), schwarz, x, 0.072, -0.108); e.scale.set(0.031, 0.026, 0.012); }
      teil(kopf, new CapsuleGeometry(0.005, 0.12, 3, 6), schwarz, 0, 0.08, -0.105).rotation.z = Math.PI / 2;
      // Spiegelkugel mit wenigen, flachen Facetten.
      silber.flatShading = true;
      oben.position.set(0, 2.28, 0);
      kugel = teil(oben, new SphereGeometry(0.17, 18, 12), silber);
      teil(oben, new CylinderGeometry(0.006, 0.006, 0.5, 6), faden, 0, 0.42);
      const kreis = new CircleGeometry(0.13, 18);
      weg.push(kreis);
      for (let i = 0; i < 14; i++) {
        const m = new MeshBasicMaterial({ color: BUNT[i % BUNT.length] as string, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false });
        weg.push(m);
        const e = new Mesh(kreis, m);
        e.rotation.x = -Math.PI / 2;
        flecken.push(e);
        licht.add(e);
      }
      return [kopf, oben, licht];
    },
    sessel() {
      const g = gruppe(brett, 'sessel'), hand = gruppe(knochen.hand_r, 'tasse_r'), hand2 = gruppe(knochen.hand_l, 'tasse_l');
      const leder = stoff('#9c3b2a', 0.55), dunkel = stoff('#6f2619', 0.6), holz = stoff('#4a2c17', 0.6), messing = stoff('#c99a3c', 0.3, { metalness: 0.8 }), porzellan = stoff('#f7f3ea', 0.25);
      const schirm = stoff('#ffd58a', 0.9, { emissive: '#ffb84a', emissiveIntensity: 1.1 });
      schirm.side = DoubleSide;
      const kissen = (x: number, y: number, z: number, b: number, h: number, t: number, m = leder): Mesh => { const e = teil(g, new CapsuleGeometry(0.5, 0.6, 6, 14), m, x, y, z); e.scale.set(b, h / 1.6, t); return e; };
      kissen(0, 0.235, 0.12, 0.44, 0.24, 0.42, dunkel);
      kissen(0, 0.31, 0.10, 0.40, 0.13, 0.42);
      const lehne = kissen(0, 0.58, 0.345, 0.46, 0.78, 0.15);
      lehne.rotation.x = 0.2;
      for (const x of [-1, 1]) {
        kissen(x * 0.235, 0.36, 0.13, 0.115, 0.36, 0.44, dunkel);
        const ohr = kissen(x * 0.215, 0.80, 0.30, 0.09, 0.34, 0.22);
        ohr.rotation.x = 0.2;
        for (const z of [-0.04, 0.28]) teil(g, new CylinderGeometry(0.02, 0.013, 0.13, 8), holz, x * 0.17, 0.065, z);
      }
      // Stehlampe hinter dem Sessel, auf dem Tail festgeschraubt.
      teil(g, new CylinderGeometry(0.06, 0.07, 0.02, 20), messing, 0, 0.075, 0.375);
      teil(g, new CylinderGeometry(0.009, 0.009, 1.42, 8), messing, 0.27, 0.78, 0.42);
      teil(g, new TorusGeometry(0.02, 0.006, 6, 14), messing, 0.27, 0.1, 0.42);
      teil(g, new CapsuleGeometry(0.009, 0.26, 3, 6), messing, 0.135, 0.085, 0.4).rotation.z = Math.PI / 2;
      teil(g, new CylinderGeometry(0.085, 0.17, 0.2, 24, 1, true), schirm, 0.27, 1.5, 0.42);
      for (const h of [hand, hand2]) {
        teil(h, new CylinderGeometry(0.036, 0.028, 0.072, 16), porzellan, 0, -0.07, -0.055);
        teil(h, new TorusGeometry(0.02, 0.006, 6, 14), porzellan, 0.045, -0.07, -0.055);
      }
      return [g, hand, hand2];
    },
  };

  let art: KostuemArt | null = null, seit = 0, zeit = 0;
  return {
    get stoff() { return art ? STOFF[art] : 0; },
    update(variante, s, dt) {
      const neu = (variante && ART[variante]) || null;
      zeit += dt;
      seit = neu === art ? seit + dt : 0;
      if (neu !== art) {
        for (const g of (art && gruppen[art]) || []) g.visible = false;
        art = neu;
        if (art) for (const g of (gruppen[art] ??= baue[art]())) g.visible = true;
      }
      if (!art) return;
      // Aufploppen: schnell groß, einmal darüber hinaus, dann ruhig.
      const p = klemme(seit / 0.34, 0, 1), gross = Math.max(0.001, 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
      for (const g of gruppen[art] as Group[]) if (g.name !== 'kostuem:flecken' && g.name !== 'kostuem:baelle') g.scale.setScalar(gross);
      if (art === 'clown') {
        // Kaskade: Jeder Ball fliegt im Bogen von einer Hand zur anderen. Die Hände bestimmen, wo sie abfliegen und landen.
        const h = knochen.pelvis.position;
        baelle.forEach((b, i) => {
          const u = (seit / JONGLIER_S + i / BAELLE) * 2, x = u % 1, hin = Math.floor(u) % 2 === 0 ? 1 : -1;
          b.position.set(hin * (0.2 - 0.4 * x), h.y + 0.18 + 1.95 * x * (1 - x) * gross, h.z - 0.40);
          b.scale.setScalar(gross);
        });
      } else if (art === 'disco') {
        if (kugel) kugel.rotation.y = zeit * 1.6;
        flecken.forEach((f, i) => {
          const a = i * 2.39996 + zeit * 0.9, r = 0.55 + 1.7 * ((i * 0.618) % 1);
          f.position.set(Math.sin(a) * r, 0.012, Math.cos(a) * r);
          f.scale.setScalar(gross * (0.7 + 0.5 * Math.sin(zeit * 3 + i)));
        });
      } else {
        const [, r, l] = gruppen.sessel as [Group, Group, Group];
        // Die Tasse hält immer die hintere Hand.
        r.visible = s > 0;
        l.visible = s < 0;
      }
    },
    dispose() {
      for (const e of weg) e.dispose();
      for (const gs of Object.values(gruppen)) for (const g of gs) g.removeFromParent();
    },
  };
}
