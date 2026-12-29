import type { Group } from "three";
import {
  Form,
  gelb,
  rot,
  leder,
  weiss,
  mint,
  kugel,
  taxi,
  rad,
  stulle,
  pylone,
} from "../modelle";
import { ente } from "../oper/figuren";
import { stock } from "../../../levels/kronenturm";
import { kurven } from "./finale";
import type { Stand } from "./regel";

// Die Krone reißt die Souvenirs der sieben Viertel in umgekehrter Reihenfolge
// von den Sockeln. Sie fliegen nach außen, weg von Sub und Cass.
export function rueckblick(g: Group) {
  const radio = new Form(),
    piano = new Form();
  radio.box(leder, 0, 1.2, 0, 3.8, 2.4, 0.84, 0.22);
  radio.box(mint, 0, 1.6, 0, 1, 0.47, 0.86, 0, true);
  for (const d of [-1, 1]) {
    radio.stab(weiss, [d * 1.14, 1.1, -0.49], [d * 1.14, 1.1, -0.39], 0.66);
    radio.stab(leder, [d * 1.14, 1.1, -0.51], [d * 1.14, 1.1, -0.48], 0.53);
    radio.stab(gelb, [d * 0.24, 2.29, 0], [d * 1.67, 4.32, 0], 0.06);
  }
  piano.box(rot, 0, 1.47, 0, 4.68, 2.6, 0.89, 0.12);
  for (let j = 0; j < 12; j++) {
    piano.box(weiss, (j - 5.5) * 0.38, 1.34, -0.6, 0.36, 0.25, 1.34);
    if (j % 3)
      piano.box(leder, (j - 5.5) * 0.38 - 0.19, 1.5, -0.51, 0.18, 0.24, 0.89);
  }
  const objekte = [
    radio.bau(),
    piano.bau(),
    taxi(),
    kugel(),
    rad(),
    ente(),
    stulle(),
    pylone(),
  ];
  const sockel = new Form();
  for (const [i, o] of objekte.entries()) {
    const [x, z] = kurven[i],
      d = i % 2 ? -1 : 1;
    sockel.stab(
      leder,
      [x + d * 6, stock(z) - 0.72, z],
      [x + d * 6, stock(z) + 0.54, z],
      2.2,
    );
    sockel.stab(
      gelb,
      [x + d * 6, stock(z) + 0.54, z],
      [x + d * 6, stock(z) + 0.69, z],
      2.22,
      true,
    );
    g.add(o);
  }
  g.add(sockel.bau());
  return (l: Stand, t: number, h: number) =>
    objekte.forEach((o, i) => {
      const [x, z] = kurven[i],
        d = i % 2 ? -1 : 1,
        u = i >= l.n ? 0 : Math.min(1, t - l.treffer);
      o.visible = i >= l.n - 1 && u < 1 && Math.abs(z - h) < 59;
      o.position.set(
        x + d * (6 + 8 * u),
        stock(z) + 0.78 + ([3, 4].includes(i) ? 2 : 0) + 10 * u * (2 - u),
        z + u * 5,
      );
      o.rotation.z = d * u * 6;
      o.rotation.y = -1.52 + 0.22 * Math.sin(t * 2 + i);
      o.scale.setScalar([1.2, 1.12, 1, 1.2, 2, 2.8, 2.3, 3][i]);
    });
}
