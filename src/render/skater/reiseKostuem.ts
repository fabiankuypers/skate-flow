/**
 * src/render/skater/reiseKostuem.ts: was die verrückten Flüge (levels/reisen.ts) mit der Figur machen. Gong: Der Schlag bläst ihn zum
 * Luftballon auf, unterwegs geht ihm die Luft aus. Padel: Er steckt in einem Padelball. Wal: Er kommt mit einem Tintenfisch auf dem Kopf
 * wieder heraus und behält ihn eine Weile. Rutsche: Er steckt in einem Schwimmreifen mit Entenkopf. Alles entsteht erst beim ersten Mal.
 */
import { type BufferGeometry, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { SimSnapshot } from '../../core/types';
import { klemme } from './kanal';
import type { Skelett } from './loeser';

type Reise = NonNullable<SimSnapshot['reise']>;
/** So lange pumpt der Gong ihn auf (s), in so vielen Stößen; danach geht die Luft aus. */
export const AUFPUMPEN_S = 1.1;
const STOESSE = 4, BAUCH_M = 0.66, SCHLAPP_M = 0.3, BALL_M = 0.6, FISCH_S = 14;

/** Halbmesser des Bauchs in Metern zur Zeit t. */
export function bauch(t: number, dauer: number): number {
  if (t < AUFPUMPEN_S) {
    const q = (t / AUFPUMPEN_S) * STOESSE, n = Math.min(STOESSE - 1, Math.floor(q)), u = klemme((q - n) / 0.55, 0, 1);
    return 0.16 + ((BAUCH_M - 0.16) * (n + u * u * (3 - 2 * u) + 0.18 * Math.sin(Math.PI * u))) / STOESSE;
  }
  const u = klemme((t - AUFPUMPEN_S) / Math.max(0.1, dauer - AUFPUMPEN_S), 0, 1);
  return BAUCH_M + (SCHLAPP_M - BAUCH_M) * u ** 0.8;
}

export interface ReiseKostuem {
  update(reise: Reise | undefined, dt: number): void;
  dispose(): void;
}

export function createReiseKostuem(k: Skelett): ReiseKostuem {
  const weg: { dispose(): void }[] = [], gruppen: Group[] = [];
  const stoff = (color: string, roughness: number, emissive?: string, emissiveIntensity = 0.25): MeshStandardMaterial => {
    const m = new MeshStandardMaterial({ name: `reise:${color}`, color, roughness, ...(emissive ? { emissive, emissiveIntensity } : {}) });
    weg.push(m);
    return m;
  };
  const teil = (an: Object3D, g: BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0): Mesh => {
    weg.push(g);
    const e = new Mesh(g, m);
    e.position.set(x, y, z);
    e.castShadow = true;
    an.add(e);
    return e;
  };
  const gruppe = (an: Object3D, name: string): Group => {
    const g = new Group();
    g.name = `kostuem:${name}`;
    an.add(g);
    gruppen.push(g);
    return g;
  };
  let ballon: { bauch: Group; backen: Group } | null = null, ball: Group | null = null, ente: { ganz: Group; kopf: Group } | null = null, fisch: { ganz: Group; arme: Mesh[] } | null = null;

  const baueBallon = (): NonNullable<typeof ballon> => {
    const g = gruppe(k.spine_03, 'bauch'), b = gruppe(k.head, 'backen'), rot = stoff('#ff2f4f', 0.16, '#ff2f4f', 0.12), dunkel = stoff('#c9152f', 0.35), glanz = stoff('#ffffff', 0.1, '#ffffff', 0.7), haut = stoff('#e08a6d', 0.55);
    teil(g, new SphereGeometry(1, 40, 28), rot);
    // Glanzfleck und Tülle: Daran erkennt man den Luftballon sofort. Aus der Tülle hinten pfeift die Luft.
    const fleck = teil(g, new SphereGeometry(1, 16, 12), glanz, -0.5, 0.62, 0.55);
    fleck.scale.set(0.16, 0.22, 0.1);
    fleck.lookAt(0, 0, 0);
    const hals = teil(g, new ConeGeometry(0.16, 0.26, 18, 1, true), rot, 0, -0.35, 0.99);
    hals.rotation.x = -1.92;
    teil(g, new TorusGeometry(0.1, 0.04, 10, 20), dunkel, 0, -0.41, 1.13).rotation.x = -0.35;
    for (const x of [-1, 1]) teil(b, new SphereGeometry(0.05, 16, 12), haut, x * 0.058, 0.03, -0.078);
    return { bauch: g, backen: b };
  };
  const baueBall = (): Group => {
    const g = gruppe(k.spine_03, 'ball');
    teil(g, new SphereGeometry(1, 40, 28), stoff('#d5f52a', 0.92, '#b9e000', 0.35));
    // Naht wie beim echten Ball: eine geschlossene Welle um die Kugel.
    const p: Vector3[] = [];
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, h = 0.62 * Math.sin(2 * a), q = Math.sqrt(1 - h * h); p.push(new Vector3(Math.cos(a) * q, h, Math.sin(a) * q).multiplyScalar(1.005)); }
    teil(g, new TubeGeometry(new CatmullRomCurve3(p, true), 140, 0.035, 8, true), stoff('#ffffff', 0.8, '#ffffff', 0.25));
    return g;
  };
  const baueEnte = (): NonNullable<typeof ente> => {
    const g = gruppe(k.pelvis, 'ente'), gelb = stoff('#ffd21f', 0.3, '#ffb400', 0.22), orange = stoff('#ff7a1a', 0.4, '#ff5a00', 0.2), weiss = stoff('#ffffff', 0.25), schwarz = stoff('#15101c', 0.2), kopf = new Group();
    const reif = teil(g, new TorusGeometry(0.36, 0.17, 18, 40), gelb);
    reif.rotation.x = Math.PI / 2;
    // Schwanz hinten, Flügel seitlich, Kopf vorn
    const schwanz = teil(g, new ConeGeometry(0.1, 0.26, 14), gelb, 0, 0.13, 0.55);
    schwanz.rotation.x = 0.75;
    for (const x of [-1, 1]) { const f = teil(g, new SphereGeometry(1, 16, 12), gelb, x * 0.52, 0.04, 0.05); f.scale.set(0.06, 0.12, 0.21); f.rotation.x = 0.35; }
    kopf.position.set(0, 0.12, -0.46);
    g.add(kopf);
    teil(kopf, new CapsuleGeometry(0.1, 0.12, 6, 16), gelb, 0, 0.04, 0);
    teil(kopf, new SphereGeometry(0.165, 24, 18), gelb, 0, 0.22, -0.03);
    for (const y of [0.012, -0.022]) { const s = teil(kopf, new SphereGeometry(1, 18, 12), orange, 0, 0.19 + y, -0.21); s.scale.set(0.1, 0.022, 0.1); }
    for (const x of [-1, 1]) { teil(kopf, new SphereGeometry(0.04, 14, 10), weiss, x * 0.085, 0.28, -0.145); teil(kopf, new SphereGeometry(0.021, 10, 8), schwarz, x * 0.09, 0.283, -0.176); }
    return { ganz: g, kopf };
  };
  const baueFisch = (): NonNullable<typeof fisch> => {
    const g = gruppe(k.head, 'fisch'), lila = stoff('#b04de0', 0.32, '#7a1fb0', 0.3), hell = stoff('#ff9ad8', 0.5), weiss = stoff('#ffffff', 0.25), schwarz = stoff('#15101c', 0.2);
    const kopf = teil(g, new SphereGeometry(1, 24, 18), lila, 0, 0.33, 0.02);
    kopf.scale.set(0.135, 0.155, 0.14);
    kopf.rotation.x = 0.25;
    for (const x of [-1, 1]) {
      teil(g, new SphereGeometry(0.045, 16, 12), weiss, x * 0.056, 0.33, -0.12);
      teil(g, new SphereGeometry(0.021, 12, 10), schwarz, x * 0.05, 0.325, -0.158);
    }
    const arme: Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), vorn = z < -0.5 ? 0.06 : 0;
      const kurve = new CatmullRomCurve3([[0.05, 0.27], [0.135, 0.24], [0.155, 0.13 + vorn], [0.15, 0.03 + vorn], [0.2, -0.02 + vorn]].map(([r, y]) => new Vector3(x * r!, y, z * r! + 0.01)));
      arme.push(teil(g, new TubeGeometry(kurve, 14, 0.02, 8), i % 2 ? lila : hell));
      arme.push(teil(g, new CapsuleGeometry(0.018, 0.01, 3, 8), i % 2 ? lila : hell, x * 0.2, -0.02 + vorn, z * 0.2 + 0.01));
    }
    return { ganz: g, arme };
  };

  let zeit = 0, fischT = 99, war: Reise['art'] | null = null, ballAus = 0, enteAn = 0;
  return {
    update(r, dt) {
      zeit += dt;
      const gong = r?.art === 'gong', padel = r?.art === 'padel';
      if (gong) {
        ballon ??= baueBallon();
        const m = bauch(r.t, r.dauer), platt = r.t > AUFPUMPEN_S ? 0.07 * Math.sin(zeit * 31) : 0.05 * Math.sin(zeit * 19);
        ballon.bauch.scale.set(1.14 * m * (1 + platt), m * (1 - platt), 1.1 * m * (1 + 0.6 * platt));
        // Kopf und Arme schauen oben heraus, die Füße unten.
        ballon.bauch.position.set(0, 0.06 - 0.78 * m, -0.02 - 0.12 * m);
        ballon.backen.scale.setScalar(klemme(r.t / 0.4, 0.01, 1) * (0.8 + 0.5 * (m / BAUCH_M)));
      }
      if (ballon) ballon.bauch.visible = ballon.backen.visible = gong;
      if (padel) {
        ball ??= baueBall();
        // Beim ersten Schlag steckt er drin, bei jedem Treffer drückt es den Ball kurz platt.
        ballAus = klemme((r.t - 0.12) / 0.16, 0, 1) * klemme((r.dauer - r.t) / 0.25, 0, 1);
        // Solange die Krabben spielen, ist er ein Riesenball, damit man ihn von der Seite gut sieht.
        const riesig = 1 + 1.3 * klemme((3.6 - r.t) / 0.3, 0, 1);
        ball.scale.setScalar(Math.max(0.001, BALL_M * ballAus * riesig * (1 + 0.12 * Math.sin(ballAus * Math.PI))));
        ball.position.set(0, -0.32, -0.05);
      }
      if (ball) ball.visible = padel && ballAus > 0.01;
      // Den Entenreifen bekommt er am Schnabel übergezogen, nach der Landung platzt er weg.
      const rutscht = r?.art === 'rutsche';
      enteAn = klemme(enteAn + (rutscht && r.t > 0.12 ? dt / 0.18 : -dt / 0.12), 0, 1);
      if (enteAn > 0) {
        ente ??= baueEnte();
        ente.ganz.scale.setScalar(Math.max(0.001, enteAn * (1 + 0.35 * Math.sin(enteAn * Math.PI)) * (1 + 0.03 * Math.sin(zeit * 23))));
        ente.ganz.position.set(0, 0.05, 0);
        ente.kopf.rotation.set(0.12 * Math.sin(zeit * 17), 0.25 * Math.sin(zeit * 5.3), 0.12 * Math.sin(zeit * 11));
      }
      if (ente) ente.ganz.visible = enteAn > 0;
      if (war === 'wal' && !r) fischT = 0;
      if (r?.art === 'wal') fischT = r.verdeckt || r.t < 1 ? 99 : 0;
      else fischT += dt;
      if (fischT < FISCH_S) {
        fisch ??= baueFisch();
        const zu = klemme((FISCH_S - fischT) / 0.3, 0, 1);
        fisch.ganz.scale.set(zu * (1 + 0.05 * Math.sin(zeit * 7)), zu * (1 - 0.06 * Math.sin(zeit * 7)), zu);
        fisch.ganz.rotation.z = 0.08 * Math.sin(zeit * 3.1);
      }
      if (fisch) fisch.ganz.visible = fischT < FISCH_S;
      war = r?.art ?? null;
    },
    dispose() {
      for (const e of weg) e.dispose();
      for (const g of gruppen) g.removeFromParent();
    },
  };
}
