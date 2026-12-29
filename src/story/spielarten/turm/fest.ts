import { BoxGeometry, Group } from "three";
import { Form, gelb, haut, leder, mint, rot, weiss } from "../modelle";
import { blau, orange, rosa, wein } from "./personal";
import { schild } from "../../../look/themes/northside";
import type { Stand } from "./regel";
import type { Vec3 } from "../../../core/types";

// Vier Tribünen außerhalb der Sammelstrecke. Die Reihe am Mikrofon hebt die
// Arme als Erste. Mit jedem abgeholten Freund jubelt der nächste Block mit.
export function fest(g: Group) {
  const farben = [gelb, wein, mint, rosa, blau, orange, rot, weiss];
  const zuschauer = Array.from({ length: 12 }, (_, i) => {
    const f = new Form();
    for (let j = 0; j < 13; j++) {
      const c = farben[(i + j * 3) % 8],
        x = (j - 6) * 1.25,
        y = (j % 3) * 0.116;
      f.box(c, x, 0.84 + y, 0, 0.53, 0.74, 0.36, 0.09);
      f.kugel(haut, x, 1.43 + y, 0, 0.243, 0.29, 0.26);
      f.kugel(j % 3 ? leder : c, x, 1.62 + y, 0, 0.26, 0.139, 0.29);
      for (const d of [-1, 1]) {
        f.kugel(leder, x + 0.096 * d, 1.44 + y, 0.226, 0.029);
        f.stab(
          leder,
          [x + 0.13 * d, 0.59 + y, 0],
          [x + 0.16 * d, 0, 0.03],
          0.102,
        );
        f.stab(
          c,
          [x + 0.17 * d, 1 + y, 0],
          [x + 0.46 * d, 1.41 + y, 0.08],
          0.092,
        );
        f.stab(
          haut,
          [x + 0.46 * d, 1.41 + y, 0.08],
          [x + 0.45 * d, 1.84 + y, 0.12],
          0.069,
        );
      }
    }
    const gruppe = f.bau();
    const a = i % 4,
      x = i < 4 ? 34 : i < 8 ? 139 : 55 + 19 * a,
      z = i < 8 ? 260 + 15 * a : 311;
    gruppe.position.set(x, 0, z);
    gruppe.rotation.y = i < 4 ? Math.PI / 2 : i < 8 ? -Math.PI / 2 : Math.PI;
    g.add(gruppe);
    return gruppe;
  });
  const girlanden = new Form();
  for (const z of [252, 308]) {
    for (const x of [37, 137]) {
      girlanden.stab(leder, [x, 0, z], [x, 13, z], 0.13);
      girlanden.kugel(gelb, x, 13, z, 0.44);
    }
    for (let j = 0; j < 50; j++) {
      const x = 37 + 2 * j,
        y = 12.8 - 3.85 * Math.sin((j * Math.PI) / 50);
      girlanden.stab(
        weiss,
        [x, y, z],
        [x + 2, 12.8 - 3.85 * Math.sin(((j + 1) * Math.PI) / 50), z],
        0.053,
      );
      girlanden.box(farben[j % 7], x + 1, y - 0.72, z, 1.7, 1.36, 0.1);
    }
  }
  g.add(girlanden.bau());
  for (const d of [-1, 1]) {
    const band = schild(["BLOCK 9"], 17, 2.4, {
      grund: wein,
      farbe: weiss,
      leuchtet: true,
    });
    band.rotation.y = d > 0 ? Math.PI : 0;
    band.position.set(86, 7.92, d > 0 ? 308 : 252);
    g.add(band);
  }
  const papier = Array.from({ length: 6 }, (_, i) => {
    const f = new Form();
    for (let j = 0; j < 54; j++) {
      const w = j * 7.9 + i * 3;
      f.teil(
        new BoxGeometry(0.085, 0.29, 0.02).rotateZ(w).rotateY(w * 0.4),
        farben[j % 8],
        Math.sin(w) * (3 + (j % 9)),
        (j % 11) * 0.87,
        Math.cos(w) * (3 + (j % 9)),
        true,
      );
    }
    const o = f.bau();
    g.add(o);
    return o;
  });
  return (l: Stand, p: Vec3, t: number, ende: number) => {
    zuschauer.forEach((o, i) => {
      o.position.y =
        Math.max(0, Math.sin(t * 7.3 - i * 0.84)) * (i <= l.n ? 0.54 : 0.06);
    });
    papier.forEach((o, i) => {
      o.visible = i <= l.n / 2 || !!ende;
      o.position.set(
        p.x,
        (ende ? -0.8 : -1.6) + Math.sin(t * 2 + i) * 1.08,
        p.z,
      );
      o.rotation.y = 0.5 * t * (i % 2 ? -1 : 1) + i;
    });
  };
}
