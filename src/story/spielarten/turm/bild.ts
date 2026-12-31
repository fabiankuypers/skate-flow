import {
  staffelBild,
  windBild,
  paradeBild,
  gegnerBild,
  kopfgruppe,
} from "./dach";
import { person } from "./personal";
import { bueroBild, glasBild } from "./etage";
import {
  AmbientLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  BoxGeometry,
  TorusGeometry,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import type { Vec3 } from "../../../core/types";
import { Form, gelb, leder, mint, weiss, rot, stulle } from "../modelle";
import { akteur, aufraeumen, gastBild } from "../oper/figuren";
import { schauer } from "../oper/saalbild";
import { kabine, sperre } from "./aufzug";
import { rueckblick } from "./rueckblick";
import { kugel } from "./finale";
import type { Stand, Turm } from "./regel";
import { schild } from "../../../look/themes/northside";
import { stock } from "../../../levels/kronenturm";
import { Nachlauf, takt } from "../gaenger";
export type Bild = (
  l: Stand,
  p: Vec3,
  t: number,
  ende: number,
  alarm: number,
) => void;
const blau = "#114576",
  cyan = "#2be8ff";
export function reif(r: number, c: string) {
  const f = new Form();
  f.teil(
    new TorusGeometry(r, 0.085, 7, 48).rotateX(Math.PI / 2),
    c,
    0,
    0,
    0,
    true,
  );
  return f.bau();
}
function aufzug(g: Group): Bild {
  const schacht = new Form();
  for (let i = 0; i < 7; i++) {
    const x = 40 + 16 * i;
    for (const z of [267, 293]) {
      schacht.box(blau, x, 22, z, 0.51, 44, 0.68);
      schacht.box(cyan, x, 22, z + 0.38, 0.16, 44, 0.07, 0, true);
      schacht.box(leder, x, 44, 280, 0.7, 0.61, 27);
    }
    for (let j = 0; j <= 6; j++) {
      const y = j * 6;
      schacht.box(i % 2 ? weiss : blau, x + 8, y, 266.7, 16, 0.47, 1.3);
      schacht.box(gelb, x + 8, y + 0.23, 267.42, 16, 0.09, 0.04, 0, true);
      if (j > 0) schacht.stab(blau, [x, y - 6, 266], [x + 16, y, 266], 0.18);
    }
    if (i < 6) {
      const nr = schild([String((i + 1) * 6) + " m"], 5.4, 2.1, {
        grund: blau,
        farbe: weiss,
        leuchtet: true,
      });
      nr.position.set(x + 8, (i + 1) * 6 + 1.6, 267.8);
      g.add(nr);
    }
  }
  g.add(schacht.bau());
  const reihe = Array.from({ length: 6 }, (_, i) => {
    const f = new Form(),
      s = new Form();
    for (const d of [-1, 1]) {
      f.stab(weiss, [0, 0, d * 7.4], [0, 44, d * 7.4], 0.118);
      f.stab(leder, [0.35, 0, d * 7.4], [0.35, 44, d * 7.4], 0.08);
    }
    f.box(blau, 0, -0.34, 0, 14.9, 0.65, 14.9, 0.28);
    f.box(i % 2 ? "#3699ac" : "#5874b4", 0, -0.04, 0, 14.64, 0.12, 14.64);
    for (const d of [-1, 1]) {
      f.box(weiss, 7.27 * d, 0.015, 0, 0.26, 0.055, 14.68, 0, true);
      f.box(cyan, 0, 0.016, d * 7.26, 14.6, 0.06, 0.24, 0, true);
      for (const e of [-1, 1]) {
        f.stab(leder, [7 * d, -8, 7 * e], [7 * d, 0, 7 * e], 0.19);
        f.stab(cyan, [7 * d, -8, 7 * e], [7 * d, -0.53, 7 * e], 0.075, true);
      }
      for (let j = -5; j <= 5; j++)
        f.box(gelb, d * 6.7, 0.04, j, 0.49, 0.05, 0.62);
    }
    // Die Fahrgäste stehen vor der leuchtenden Kabinenrückwand.
    f.box("#284167", 0, -4.32, 0, 14.4, 7.4, 8.7);
    f.box(leder, 0, -4.36, 0, 8.7, 7.4, 14.4);
    for (const d of [-1, 1]) {
      f.box("#ffe7a7", d * 4.44, -2.16, 0, 0.12, 2.98, 14.25, 0, true);
      f.box("#ffcf89", 0, -2.16, d * 4.44, 14.25, 2.98, 0.12, 0, true);
      f.box(gelb, 0, -3.45, d * 7.37, 14.7, 0.11, 0.08, 0, true);
      for (let j = -5; j <= 5; j += 2) {
        f.box(leder, d * 7.19, -2.11, j, 0.15, 3.3, 0.14);
        f.box(leder, j, -2.11, d * 7.19, 0.15, 3.3, 0.14);
      }
    }
    f.box(weiss, 0, -3.8, 0, 14.45, 0.21, 14.45);
    f.box(leder, 0, -5.7, 0, 14.18, 3.68, 14.18);
    for (let v = 0; v < 4; v++)
      f.box(cyan, 0, -4.52 - v * 0.64, 0, 14.29, 0.12, 14.29, 0, true);
    f.box(weiss, 0, -3.85, 0, 14.76, 0.18, 14.76);
    f.box(gelb, 0, -0.5, 0, 14.96, 0.14, 14.96, 0, true);
    s.kugel(gelb, 0, 0, 0, 0.92, 1.04, 0.92);
    s.stab(gelb, [0, -0.81, 0], [0, -0.24, 0], 0.98);
    s.stab(weiss, [0, -0.93, 0], [0, -0.76, 0], 1.21, true);
    s.kugel(rot, 0, -1.09, 0, 0.32);
    s.kugel(gelb, 0, 1.1, 0, 0.26);
    const warnung = new Form();
    for (let j = 0; j < 20; j++)
      warnung.box(
        j % 2 ? leder : gelb,
        7.24,
        0.19,
        (j - 9.5) * 0.72,
        0.44,
        0.38,
        0.72,
      );
    warnung.box(rot, 7.24, 0.44, 0, 0.42, 0.13, 14.4, 0, true);
    const stop = warnung.bau();
    const not = reif(1.6, rot);
    not.position.set(0, 0.1, i % 2 ? -3 : 3);
    const o = f.bau(),
      gong = s.bau(),
      rand = reif(1.15, mint),
      gast = gastBild(i % 2 === 0);
    gast.position.set(-6.12, -3.61, -2.54);
    const glas = new Mesh(
      new BoxGeometry(14.55, 3.05, 14.55),
      new MeshBasicMaterial({
        color: 0x42c8ee,
        opacity: 0.22,
        transparent: true,
        depthWrite: false,
      }),
    );
    glas.position.y = -2.18;
    o.add(glas);
    for (let j = 0; j < 4; j++) {
      const mitfahrer = person([gelb, mint, rot, blau][j], j);
      mitfahrer.position.set(
        j < 2 ? -6.34 : (j - 2.5) * 4.5,
        -3.62,
        j < 2 ? j * 2.7 : 6.14,
      );
      mitfahrer.rotation.y = j < 2 ? Math.PI : -Math.PI / 2;
      o.add(mitfahrer);
    }
    o.add(gong, rand, stop, not, gast);
    g.add(o);
    return { o, gong, rand, stop, not };
  });
  const gaeste = [gastBild(true), gastBild(false)];
  g.add(...gaeste);
  return (l, p, t, ende, alarm) => {
    reihe.forEach(({ o, gong, rand, stop, not }, i) => {
      const a = kabine(l, i);
      o.position.set(a.x, a.y, a.z);
      o.children.at(-1)!.visible = a.y > 3.7;
      o.visible = !alarm || i > l.n;
      not.visible = i === l.n && l.weg && t - l.notruf < 5;
      stop.visible = sperre(l, i);
      stop.scale.y = 1 + 0.1 * Math.sin(t * 5);
      gong.visible = i >= l.n;
      gong.position.y = 2.24 + 0.24 * Math.sin(t * 4 + i);
      gong.rotation.z = 0.23 * Math.sin(t * 6);
      gong.scale.setScalar(i === l.n ? 1 : 0.64);
      rand.position.y = 0.12;
      rand.visible = i === l.n || !!ende;
    });
    gaeste.forEach((o, j) => {
      o.visible = !!alarm;
      o.scale.setScalar(0.57);
      o.position.set(p.x + 1.6 - alarm * 3, p.y, p.z + (j ? 2.45 : -2.45));
    });
  };
}
function rad() {
  const f = new Form();
  for (const x of [-0.49, 0.49])
    f.teil(
      new TorusGeometry(1.7, 0.19, 10, 46).rotateY(Math.PI / 2),
      gelb,
      x,
      0,
      0,
    );
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7,
      b = a + Math.PI / 14;
    const y = 1.69 * Math.cos(a),
      z = 1.69 * Math.sin(a);
    f.stab(gelb, [-0.5, y, z], [0.6, y, z], 0.17);
    f.stab(
      gelb,
      [0.45, y, z],
      [1.35, 1.83 * Math.cos(b), 1.83 * Math.sin(b)],
      0.13,
    );
    f.stab(
      gelb,
      [
        0.45,
        1.69 * Math.cos(a + Math.PI / 7),
        1.69 * Math.sin(a + Math.PI / 7),
      ],
      [1.35, 1.83 * Math.cos(b), 1.83 * Math.sin(b)],
      0.13,
    );
    f.kugel(
      i % 2 ? weiss : cyan,
      1.35,
      1.83 * Math.cos(b),
      1.83 * Math.sin(b),
      0.21,
      0.21,
      0.21,
      true,
    );
  }
  return f.bau();
}
function verfolgung(g: Group, cass: ReturnType<typeof akteur>): Bild {
  const runde = rueckblick(g);
  const pitt = person(gelb, 8);
  g.add(pitt);
  const krone = rad(),
    hilfe = new Form(),
    tuer = new Form();
  for (let i = 0; i < 4; i++)
    hilfe.stab(
      mint,
      [-0.48 + i * 0.31, 0.1, 0],
      [-0.52 + i * 0.36, 0.82 + 0.35 * Math.sin(i), 0],
      0.14,
      true,
    );
  hilfe.kugel(mint, 0, -0.14, 0, 0.66, 0.68, 0.26, true);
  hilfe.stab(mint, [0.45, -0.18, 0], [0.94, 0.37, 0], 0.16, true);
  const hand = hilfe.bau();
  hand.rotation.y = Math.PI / 2;
  hand.scale.setScalar(0.56);
  for (const d of [-1, 1]) {
    tuer.stab(gelb, [3 * d, 0, 0], [3 * d, 5, 0], 0.16);
    tuer.stab(cyan, [0, 0, 3 * d], [0, 5, 3 * d], 0.16, true);
  }
  tuer.stab(gelb, [-3, 5, 0], [3, 5, 0], 0.24);
  tuer.stab(gelb, [0, 5, -3], [0, 5, 3], 0.24);
  // Erst wenn Sub Cass aufhilft, geben die beiden Flügel den Platz frei.
  const tore = [-1, 1].map((d) => {
    const f = new Form();
    for (let i = 0; i < 14; i++) {
      f.stab(i % 3 ? blau : gelb, [d * i, 0.13, 0], [d * i, 5.6, 0], 0.115);
    }
    for (const y of [0.24, 5.5])
      f.stab(weiss, [0, y, 0], [d * 13, y, 0], 0.14, true);
    const tor = f.bau();
    g.add(tor);
    return { d, tor };
  });
  const kreuz = tuer.bau();
  kreuz.position.set(84, 0, 280);
  const name = sessionStorage.getItem("turmName")?.toUpperCase() || "SUB";
  const tafel = schild([name], 13, 3.8, {
    groesse: Math.min(0.72, 3.1 / name.length),
    grund: blau,
    farbe: "#ffe08c",
    leuchtet: true,
  });
  tafel.rotation.y = Math.PI;
  tafel.position.set(96, stock(43) + 4.2, 43);
  g.add(tafel, krone, hand, kreuz);
  const uhr = takt(),
    fahrt = new Nachlauf();
  return (l, p, t, ende, alarm) => {
    const k = kugel(l),
      sturz = l.n === 8;
    tafel.visible = l.q < 41;
    kreuz.rotation.y = t * (l.weg ? 4 : 1);
    for (const { tor, d } of tore) {
      tor.position.set(
        84 +
          d * (l.n < 9 ? 0 : l.n === 9 ? Math.min(14, (t - l.stoss) * 10) : 14),
        0,
        291,
      );
    }
    const z = sturz ? 255 : l.n >= 9 ? p.z + 0.4 : k.z + 2.2 * Math.sin(t * 1.3);
    const x = sturz
      ? 81
      : l.n >= 9
        ? p.x - 1.6
        : k.x - 3.1 + 0.9 * Math.sin(t * 1.1);
    const dt = uhr(t),
      { pos } = fahrt.zu({ x, y: 0, z }, dt, { tempo: 19, straff: 6 });
    cass.fahre(
      {
        ort: { x: pos.x, y: stock(pos.z) + 0.03, z: pos.z },
        dir: { x: 0, y: 0, z: 1 },
        ruhig: l.n >= 7,
        liegt: sturz && Math.hypot(pos.x - x, pos.z - z) < 2.5,
      },
      dt,
    );
    runde(l, t, k.z);
    hand.visible = sturz;
    hand.position.set(81, 1.88 + 0.12 * Math.sin(6 * t), 254.4);
    krone.rotation.x = k.z * 0.57;
    krone.position.set(k.x, k.y + 1.91, k.z);
    if (sturz) krone.position.set(84, 2, 280);
    if (ende) {
      krone.position.set(p.x - 0.8, p.y + 2.7, p.z);
      krone.rotation.set(0, 0, Math.PI / 2);
    }
    pitt.visible = !!alarm;
    pitt.rotation.y = Math.PI / 2;
    pitt.rotation.z = 0.04 * Math.sin(t * 7);
    pitt.position.set(p.x + 2, p.y, p.z + 2);
    krone.scale.setScalar(alarm ? 0.46 : 1);
    if (alarm) {
      krone.position.set(p.x + 2, p.y + 2.24, p.z + 2);
      krone.rotation.set(0, 0, Math.PI / 2);
    }
  };
}
export class TurmBild {
  readonly group = new Group();
  private art?: string;
  private kopf = new Group();
  private bild?: Bild;
  private effekt?: Bild;
  private cass?: ReturnType<typeof akteur>;
  private gegner: ReturnType<typeof akteur>[] = [];
  private ende = 0;
  private alarm = 0;
  readonly sub: Object3D;
  constructor(sub: Object3D) {
    this.sub = sub;
  }
  update(w: Turm, p: Vec3, dt: number, fertig: boolean) {
    const l = w.unfall ?? w.l,
      g = this.group;
    if (this.art !== l.art) {
      this.dispose();
      this.art = l.art;
      g.add(new AmbientLight(0xffe6d9, 1.24));
      this.effekt = schauer(g, [mint, weiss, gelb]);
      if (l.art === "staffel") {
        kopfgruppe(this.sub, this.kopf);
        this.bild = staffelBild(g, this.kopf);
      }
      if (l.art === "wind") this.bild = windBild(g);
      if (l.art === "zug") this.bild = paradeBild(g);
      if (w.punkte) {
        this.gegner = l.art === "cass" ? [akteur("cass")] : [akteur("ferro"), akteur("maestro")];
        g.add(...this.gegner.map((a) => a.group));
        this.bild = gegnerBild(g, this.gegner);
      }
      if (l.art === "buero") this.bild = bueroBild(g);
      if (l.art === "glas") this.bild = glasBild(g);
      if (l.art === "lift") this.bild = aufzug(g);
      if (l.art === "krone") {
        this.cass = akteur("cass");
        g.add(this.cass.group);
        this.bild = verfolgung(g, this.cass);
      }
    }
    this.ende = fertig ? this.ende + dt : 0;
    this.alarm = w.unfall ? this.alarm + dt : 0;
    const t = l.zeit + this.ende + this.alarm;
    this.bild?.(l, p, t, this.ende, this.alarm);
    this.effekt?.(l, p, t, this.ende, this.alarm);
  }
  dispose() {
    this.kopf.removeFromParent();
    aufraeumen(this.kopf);
    this.cass?.dispose();
    this.cass = undefined;
    for (const a of this.gegner) a.dispose();
    this.gegner = [];
    this.art = undefined;
    this.bild = undefined;
    this.group.traverse((o) => {
      if ("material" in o)
        (o.material as { map?: { dispose(): void } }).map?.dispose();
    });
    aufraeumen(this.group);
    this.ende = this.alarm = 0;
  }
}
export function blickTurm(
  cam: PerspectiveCamera,
  w: Turm,
  p: Vec3,
  fertig: boolean,
  vorstellen: boolean,
) {
  const l = w.unfall ?? w.l,
    d = l.blick;
  if (w.punkte) {
    // Über den Kanten des Pools und der Konferenztische bleiben.
    if (cam.position.y >= stock(p.z) + 3.35) return;
    cam.position.y = stock(p.z) + 3.35;
    cam.lookAt(p.x + d.x * 1.55, p.y + 1.24, p.z + d.z * 1.55);
    cam.updateMatrixWorld();
    return;
  }
  cam.up.set(0, 1, 0);
  cam.position.set(
    p.x - d.x * 6.6 - 1.4 * d.z,
    p.y + 4.3,
    p.z - d.z * 6.6 + 1.4 * d.x,
  );
  cam.lookAt(p.x + d.x * 3, p.y + 1.2, p.z + d.z * 3);
  if (l.art === "buero" && fertig) {
    cam.position.set(p.x - 2.7, p.y + 6, p.z + 6.5);
    cam.lookAt(p.x, p.y + 1.23, p.z);
  }
  if (l.art === "zug") {
    // Die Sammelstrecke bleibt rechts unten frei. Seitlich versetzte Verfolger
    // werden sichtbar, ohne den Fahrer zwischen Kamera und Schlange zu verlieren.
    cam.position.set(
      p.x - 7.35 * d.x - 3.34 * d.z,
      p.y + 7.3,
      p.z - 7.35 * d.z + 3.34 * d.x,
    );
    cam.lookAt(p.x + 0.55 * d.x, p.y + 0.8, p.z + 0.55 * d.z);
    if (fertig) {
      cam.position.set(p.x + 1, p.y + 5, p.z + 10);
      cam.lookAt(p.x, p.y + 0.48, p.z - 3.8);
    }
  }
  if (l.art === "wind") {
    cam.position.set(
      p.x - 6.7 * d.x,
      p.y + 5.2 + (l.luft ? 1 : 0),
      p.z - 6.7 * d.z,
    );
    cam.lookAt(p.x + 3 * d.x, p.y + (l.luft ? 0 : 1.55), p.z + 3 * d.z);
  }
  if (l.art === "wind" && fertig) {
    cam.position.set(l.pos.x - 14 * d.x, l.pos.y + 3.85, l.pos.z - 14 * d.z);
    cam.lookAt(l.pos.x, l.pos.y + 2.5, l.pos.z);
  }
  if (l.art === "glas") {
    cam.position.set(p.x - d.x * 5.2, p.y + 5.6, p.z - 3.68);
    cam.lookAt(p.x + d.x * 3.4, p.y + 0.23, p.z + 2.35);
    if (vorstellen) {
      cam.position.set(84, 58, 112);
      cam.lookAt(84, 25, 100);
    }
    if (w.unfall) {
      cam.position.set(p.x - 2, p.y + 3, p.z - 5);
      cam.lookAt(p.x + 0.7, p.y + 1, p.z);
    }
  }
  if (l.art === "lift") {
    cam.position.set(p.x - 6.8, p.y + 5.25, p.z + 3.1);
    cam.lookAt(p.x + 4, p.y + 1.28, p.z);
    if (l.gleich <= l.zeit || fertig) {
      const u = Math.min(1, (l.zeit - l.gleich) / 1.44);
      cam.position.set(
        p.x - 6.8 + u * 14,
        p.y + 5.25 + u * 1.35,
        p.z + 3.1 + u * 2.7,
      );
      cam.lookAt(p.x + 4 - u * 7, p.y + 1.28 - u * 1.55, p.z);
    }
    if (w.unfall) {
      cam.position.set(p.x - 5, p.y + 3, p.z + 2.7);
      cam.lookAt(p.x, p.y + 1, p.z);
    }
  }
  if (l.art === "staffel") {
    cam.position.set(p.x - d.x * 6.4, p.y + 4.5, p.z - d.z * 6.4);
    cam.lookAt(
      p.x + d.x * 3.8,
      p.y + 1.14 + stock(p.z + d.z * 4) - stock(p.z),
      p.z + d.z * 3.8,
    );
  }
  if (l.art === "krone") {
    cam.position.set(p.x - 2.6, p.y + 4.8, p.z - 7);
    cam.lookAt(
      p.x + (kugel(l).x - p.x) * 0.36,
      p.y + 1.34 + stock(p.z + 4) - stock(p.z),
      p.z + 4,
    );
    if (l.n === 8) {
      const u = Math.min(1, Math.hypot(p.x - 81, p.z - 255) / 10);
      cam.position.set(85 + u * 1.7, 3.1 + u * 1.3, 256 - u * 3.2);
      cam.lookAt(81, 1.02, 254.45 - u * 2.55);
      if (Math.hypot(p.x - 81, p.z - 255) > 12) {
        cam.position.set(p.x - 3, p.y + 4, p.z - 6);
        cam.lookAt(p.x, p.y + 1, p.z + 3);
      }
    }
    if (w.unfall) {
      cam.position.set(p.x - 2, p.y + 3.3, p.z - 5);
      cam.lookAt(p.x + 1.28, p.y + 1.3, p.z + 1.8);
    }
    if (fertig) {
      cam.position.set(p.x - 6, p.y + 3.4, p.z + 5.8);
      cam.lookAt(p.x - 0.8, p.y + 2, p.z);
    }
  }
  cam.updateMatrixWorld();
}
export function tafelTurm(id: string, cam: PerspectiveCamera) {
  const g = new Group(),
    schluss = id === "K8_S03",
    oben = id === "K8_S02";
  const cass = akteur("cass"),
    brot = stulle();
  g.add(cass.group, brot);
  brot.visible = schluss;
  brot.scale.setScalar(0.43);
  brot.rotation.y = 0.83;
  brot.position.set(85.66, 1.06, 290);
  const update = () => {
    cass.update({ x: 85, y: 0, z: 290 }, { x: 1, y: 0, z: 0 }, 0, 0);
    cass.group.visible = schluss && cass.group.visible;
    if (schluss) {
      cam.position.set(85, 1.61, 294);
      cam.lookAt(85.4, 0.69, 290);
    } else if (oben) {
      cam.position.set(77, 38, 38);
      cam.lookAt(84, 60, 0);
    } else {
      cam.position.set(84, 4, 303);
      cam.lookAt(84, 9, 260);
    }
    cam.fov = 52;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  update();
  return {
    group: g,
    update,
    dispose() {
      cass.dispose();
      aufraeumen(g);
      g.removeFromParent();
    },
  };
}
