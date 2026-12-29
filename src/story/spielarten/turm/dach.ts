import { BoxGeometry, Group, TorusGeometry, type Object3D } from "three";
import {
  Form,
  gelb,
  leder,
  mint,
  weiss,
  rot,
  stulle,
  taxi,
  kugel,
} from "../modelle";
import { ente, type akteur } from "../oper/figuren";
import { schild } from "../../../look/themes/northside";
import type { Bild } from "./bild";
import { paare } from "./staffel";
import { boeen, daecher, first, heli } from "./wind";
import { freunde, rudi } from "./parade";
import { person, hund, orange, rosa, wein, blau } from "./personal";
import { fest } from "./fest";
import { KRONENTURM, stock } from "../../../levels/kronenturm";
// Die Begleiter fahren über dieselben Tische, Rampen und Podeste wie Sub.
function untergrund(x: number, z: number) {
  let y = stock(z);
  for (const b of KRONENTURM.primitives) {
    if (b.kind !== "box" && b.kind !== "bank" && b.kind !== "stairs") continue;
    // Die Himmelswelt schwebt weit darüber.
    if (b.kind === "box" && (b.y0 ?? 0) > 45) continue;
    const { x0, x1, z0, z1 } = b.rect;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    if (b.kind === "box") y = Math.max(y, (b.y0 ?? 0) + b.height);
    else if (b.kind === "stairs")
      y = Math.max(y, b.topY - (b.drop * (z - z0)) / (z1 - z0));
    else {
      const u = (x - x0) / (x1 - x0);
      y = Math.max(
        y,
        b.yLow + (b.yHigh - b.yLow) * (b.downhill === "west" ? u : 1 - u),
      );
    }
  }
  return y;
}
const farben = [mint, rosa, orange, wein];
export function staffelBild(g: Group, kopf: Group): Bild {
  const huete = farben.map((c, i) => {
    const f = new Form();
    f.kugel(c, 0, 0.197, -0.012, 0.186, 0.148, 0.192);
    f.stab(c, [0, 0.14, 0], [0, 0.2, 0], 0.195);
    if (i === 2) f.kugel(gelb, 0, 0.157, 0.052, 0.23, 0.04, 0.26);
    for (const d of [-1, 1]) {
      if (i === 1) f.kugel(rosa, d * 0.17, 0.25, 0, 0.106);
      if (i === 0)
        f.stab(gelb, [d * 0.12, 0.09, 0.121], [d * 0.023, 0.09, 0.18], 0.05);
      if (i === 3)
        for (let j = 0; j < 4; j++)
          f.kugel(weiss, d * 0.156, 0.059 + j * 0.05, -0.012, 0.083);
    }
    const o = f.bau();
    kopf.add(o);
    return o;
  });
  const ziele = paare.flatMap((paar, i) =>
    paar.map((a, j) => {
      const s = new Form(),
        c = farben[i];
      s.stab(weiss, [0, -1.34, 0], [0, 1.34, 0], 0.24, true);
      for (const d of [-1, 1])
        s.stab(c, [0, d * 0.56, 0], [0, d * 1.6, 0], 0.33);
      s.teil(
        new TorusGeometry(j ? 1.69 : 2.41, 0.097, 8, 36),
        j ? gelb : c,
        0,
        0,
        0,
        true,
      );
      const stab = s.bau(),
        boss = person(farben[(i + 1) % 4], i === 3 ? 7 : i + 2);
      boss.position.set(a.x + 3.4, a.y + 0.15, a.z);
      boss.rotation.y = -1.24;
      stab.position.set(a.x, a.y + 2.35, a.z);
      g.add(stab, boss);
      return { stab, boss, i };
    }),
  );
  const welle = new Form(),
    schranke = new Form(),
    rampe = new Form(),
    licht = new Form();
  for (let j = 0; j < 23; j++) {
    const z = (j - 11) * 0.32;
    welle.kugel("#00a8cb", 1, 0.07, z, 0.91, 0.53, z % 2 ? 0.46 : 0.34);
    welle.kugel(weiss, 0.67, 0.4 + Math.sin(j) * 0.085, z, 0.51, 0.28, 0.32);
  }
  for (const [a, b] of paare.slice(1, 2))
    for (const ziel of [a, b]) {
      for (const d of [-1, 1]) {
        licht.stab(
          rosa,
          [ziel.x + d * 3, ziel.y + 0.08, ziel.z],
          [ziel.x + d * 3, 12.08, 144],
          0.13,
          true,
        );
        licht.stab(
          rosa,
          [ziel.x + d * 3, 12.08, 144],
          [ziel.x + d * 3, 12.08, 156],
          0.13,
          true,
        );
      }
    }
  for (const a of paare[2])
    for (let j = 0; j < 10; j++)
      rampe.box(
        j % 2 ? orange : gelb,
        a.x,
        stock(96 - j * 0.5) + 0.095 * j,
        96 - j * 0.5,
        4,
        0.27,
        0.54,
      );
  for (let j = 0; j < 28; j++)
    schranke.box(j % 2 ? wein : weiss, 57 + j * 2, 0.75, 0, 2, 0.56, 0.47);
  const wasser = welle.bau(),
    tor = schranke.bau(),
    bau = rampe.bau(),
    strahl = licht.bau();
  g.add(wasser, tor, bau, strahl);
  return (l, p, t, ende, alarm) => {
    huete.forEach((o, i) => (o.visible = l.n === i));
    ziele.forEach(({ stab, boss, i }) => {
      stab.visible = l.n === i;
      stab.rotation.z = Math.sin(t * 3) * 0.33;
      boss.visible = l.n === i || !!ende;
      if (ende) {
        const n = ziele.findIndex((v) => v.boss === boss);
        boss.position.set(
          p.x + (i - 1.5) * 2,
          p.y + 0.5 + Math.sin(ende * 4),
          p.z - 2.8,
        );
        boss.visible = n % 2 === 0;
      }
      if (alarm) boss.rotation.z = Math.sin(t * 9) * 0.3;
    });
    wasser.visible = !!ende;
    wasser.position.set(p.x, p.y - 0.15, p.z + 0.41);
    wasser.rotation.y = 1.57;
    tor.position.set(
      0,
      36 + (l.n === 3 && p.z < 66 ? 6 : 1.55),
      51,
    );
    bau.visible = l.n === 2;
    strahl.visible = l.n <= 1;
  };
}
export function windBild(g: Group): Bild {
  const haeuser = new Form();
  for (const [i, a] of daecher.entries()) {
    const farbe = [mint, orange, rosa, gelb, blau][i % 5];
    haeuser.box("#102544", a.x, first - 15, a.z, 14.4, 29.4, 14.4);
    haeuser.box("#25537a", a.x, first - 0.37, a.z, 15, 0.71, 15);
    haeuser.box(
      i % 2 ? "#305875" : "#416991",
      a.x,
      first - 0.03,
      a.z,
      14.7,
      0.06,
      14.7,
    );
    for (const d of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const h = first - 2 - j * 3.42;
        haeuser.box("#33608b", a.x, h, a.z, 14.59, 2, 14.59);
        for (let l = -3; l <= 3; l++) {
          if ((i * 3 + j + l + 9) % 5 === 0) continue;
          const c = (l + j) % 3 === 0 ? "#ffe3ad" : "#82e1f4";
          haeuser.box(
            c,
            a.x + l * 1.93,
            h,
            a.z + d * 7.31,
            1.53,
            1.31,
            0.04,
            0,
            true,
          );
          haeuser.box(
            c,
            a.x + d * 7.31,
            h,
            a.z + l * 1.93,
            0.04,
            1.31,
            1.53,
            0,
            true,
          );
        }
      }
      for (const j of [0, 1]) {
        const breite = j ? 6.96 : 7.39;
        haeuser.box(
          j ? weiss : farbe,
          a.x + breite * d,
          first,
          a.z,
          0.17,
          0.12,
          14.8,
          0,
          true,
        );
        haeuser.box(
          j ? weiss : farbe,
          a.x,
          first,
          a.z + breite * d,
          14.8,
          0.12,
          0.17,
          0,
          true,
        );
      }
      for (const e of [-1, 1]) {
        haeuser.stab(
          leder,
          [a.x + d * 7, first, a.z + e * 7],
          [a.x + d * 7, first + 0.86, a.z + e * 7],
          0.11,
        );
        haeuser.kugel(
          rot,
          a.x + d * 7,
          first + 0.95,
          a.z + e * 7,
          0.23,
          0.22,
          0.23,
          true,
        );
      }
    }
  }
  g.add(haeuser.bau());
  const mannschaft = boeen.map((a, i) => {
    const f = new Form(),
      s = new Form();
    for (let j = 0; j < 9; j++)
      f.teil(
        new BoxGeometry(2.61, 0.12, 0.87).rotateY(j * 0.698),
        blau,
        Math.cos(j * 0.698) * 1.5,
        0.12,
        Math.sin(-j * 0.698) * 1.5,
      );
    f.stab(gelb, [0, 0.01, 0], [0, 0.35, 0], 0.68);
    f.teil(
      new TorusGeometry(3.43, 0.16, 9, 46).rotateX(Math.PI / 2),
      i % 2 ? orange : mint,
      0,
      0.2,
      0,
      true,
    );
    for (let j = 0; j < 27; j++) {
      const a = j * 0.45,
        b = a + 0.33,
        r = 2 + j * 0.034;
      s.stab(
        j % 2 ? mint : weiss,
        [Math.sin(a) * r, j * 0.18, Math.cos(a) * r],
        [Math.sin(b) * r, j * 0.18 + 0.14, Math.cos(b) * r],
        0.057,
        true,
      );
    }
    const basis = f.bau(),
      luft = s.bau();
    basis.position.copy(a);
    luft.position.copy(a);
    g.add(basis, luft);
    return { basis, luft };
  });
  const f = new Form(),
    r = new Form(),
    jacke = new Form();
  f.kugel(orange, 0, 5.1, 0, 2.4, 1.24, 1.35);
  f.kugel("#133254", -1.21, 5.2, 0, 1.47, 1.06, 1.32);
  f.stab(leder, [0, 5, 0], [0, 6.96, 0], 0.14);
  f.stab(orange, [1.15, 5, 0], [6.76, 6, 0], 0.35);
  f.teil(new TorusGeometry(0.83, 0.19, 7, 24), weiss, 6.6, 6, 0);
  for (const d of [-1, 1]) {
    f.stab(leder, [-1.85, 3.54, d], [1.83, 3.54, d], 0.084);
    f.stab(leder, [d, 3.55, d], [d, 4.52, d], 0.102);
    f.stab(weiss, [d * 1.85, 3.54, 0], [d * 2.83, 1.53, 0], 0.031);
    f.box(rot, d * 6, 0, 0, 6.43, 3.77, 0.12);
    jacke.kugel(rot, 0, 0.56, d * 0.84, 0.51, 0.12, 1.08);
    jacke.stab(weiss, [0, 0.54, d * 0.38], [0, 0.56, d * 1.92], 0.056);
  }
  f.teil(new TorusGeometry(2.47, 0.31, 12, 56), gelb, 0, 0, 0, true);
  r.box(leder, 0, 0, 0, 11.02, 0.08, 0.23);
  r.box(leder, 0, 0, 0, 0.24, 0.08, 11.02);
  const rumpf = f.bau(),
    rotor = r.bau(),
    segel = jacke.bau();
  for (const d of [-1, 1]) {
    const text = schild([d < 0 ? "R" : "TH"], 5.7, 3.5, {
      grund: rot,
      farbe: weiss,
      leuchtet: true,
    });
    text.position.set(6 * d, 0, 0.075);
    rumpf.add(text);
  }
  rumpf.scale.setScalar(1.38);
  rotor.scale.setScalar(1.38);
  g.add(rumpf, rotor, segel);
  return (l, p, t, ende, alarm) => {
    mannschaft.forEach(({ basis, luft }, i) => {
      basis.rotation.y = t * (3 + Math.sin(t * 2 + i));
      luft.visible = !l.wind.includes(i) && l.n < 5;
      luft.rotation.y = -t * 3;
      luft.scale.y = 1 + 0.22 * Math.sin(t * 4 + i);
    });
    const a = heli(l.zeit);
    if (l.n <= 5) {
      const anflug = l.n ? Math.max(0, 1 - (t - l.treffer) / 1.2) : 0;
      // Nördlich der Fluglinie bleiben, bis der letzte Aufwind erreicht ist.
      const r = l.n < 5 ? 1 : anflug;
      a.x += r * (47 - 9 * (Math.min(l.n, 4) - (l.n < 5 ? anflug : 0)));
      a.z -= r * 32;
      a.y += r * 3;
    }
    rumpf.position.set(a.x, a.y, a.z);
    rotor.position.set(a.x, a.y + 9.55, a.z);
    rotor.rotation.y = t * 27;
    const winkel = Math.atan2(l.pos.x - a.x, l.pos.z - a.z);
    rumpf.rotation.y = winkel;
    segel.visible = (l.greifen && l.luft) || !!alarm || !!ende;
    segel.position.set(p.x, p.y + 0.55 + (alarm ? 1.5 : 0), p.z);
    segel.rotation.y = -Math.atan2(l.blick.z, l.blick.x);
    segel.rotation.x = alarm ? 1.5 : 0.17 * Math.sin(10 * t);
  };
}
export function paradeBild(g: Group): Bild {
  const feier = fest(g);
  const alle = [
    person(mint, 1),
    person(rosa, 2),
    person(orange, 3),
    person(wein, 4),
    ente(),
    taxi(),
    person(blau, 5, true),
    kugel(),
    person(weiss, 6),
    hund(),
    person(rot, 7),
  ];
  const reihe = [
    person(gelb, 8),
    person(blau, 4, true),
    ente(true),
    person(rot, 5),
    taxi(),
    hund(),
    person(wein, 7),
    person(mint, 6),
  ];
  for (const o of [...alle, ...reihe]) o.scale.multiplyScalar(0.94);
  for (const o of [alle[5], reihe[4]]) o.scale.setScalar(0.54);
  g.add(...reihe);
  const gruppe = person(orange, 9),
    brot = stulle();
  gruppe.position.copy(rudi);
  brot.scale.setScalar(0.43);
  brot.position.set(0.56, 1.38, 0);
  gruppe.add(brot);
  g.add(gruppe, ...alle);
  const schildchen = freunde.map((a, i) => {
    const f = new Form();
    f.kugel(i % 2 ? mint : gelb, 0, 0, 0, 0.61, 0.8, 0.61, true);
    f.stab(weiss, [0, -2.36, 0], [0, -0.8, 0], 0.021);
    const o = f.bau();
    o.position.set(a.x, 3.2, a.z);
    g.add(o);
    return o;
  });
  return (l, p, t, ende) => {
    feier(l, p, t, ende);
    alle.forEach((o, i) => {
      o.visible = true;
      const j = l.reihe.indexOf(i),
        q =
          j < 0
            ? freunde[i]
            : (l.spur[
                Math.max(0, l.spur.length - 1 - 4 * (1 + Math.floor(j / 2)))
              ] ?? p);
      const v =
        l.spur[Math.max(0, l.spur.length - 4 * (1 + Math.floor(j / 2)))] ?? p;
      const seite = j < 0 ? 0 : (j % 2 ? -1 : 1) * 2.85;
      schildchen[i].visible = j < 0;
      schildchen[i].position.y = 3.45 + 0.32 * Math.sin(i + t * 4);
      o.position.set(
        q.x - seite * l.blick.z,
        q.y +
          0.12 +
          (i === 7 ? 1.8 : 0) +
          (ende ? Math.sin(ende * 3.1) * 2.1 : 0),
        q.z + seite * l.blick.x,
      );
      o.rotation.y =
        i === 7
          ? t * 3
          : j < 0
            ? Math.atan2(q.z - p.z, p.x - q.x)
            : Math.atan2(q.z - v.z, v.x - q.x);
    });
    reihe.forEach((o, i) => {
      o.visible = l.n > i + 2;
      const h = l.spur[Math.max(0, l.spur.length - 5 * (i + 2))] ?? p;
      const d = i % 2 ? 1 : -1;
      o.position.set(
        h.x - d * l.blick.z * 4.65,
        h.y + 0.12 + (ende ? 2.16 * Math.sin(ende * 3.1) : 0),
        h.z + d * l.blick.x * 4.65,
      );
      o.rotation.y = -Math.atan2(l.blick.z, l.blick.x);
    });
    // Erst zum Schlusssprung wechselt der Blick auf die ganze Gruppe.
    const alleDabei = [...alle, ...reihe];
    if (ende)
      alleDabei.forEach((o, i) => {
        const r = i < 11 ? i - 5 : i - 14.5;
        const sprung =
          Math.max(0, Math.sin(Math.min(1, ende / 1.24) * Math.PI)) * 2.45;
        o.position.set(
          p.x + r * (i < 11 ? 1.52 : 2.08),
          0.13 + sprung + (i === 7 ? 1.68 : 0),
          p.z - (i < 11 ? 3.9 : 7.3) + 0.04 * r * r,
        );
        o.rotation.y = -Math.PI * 0.5;
      });
    else
      alleDabei.forEach((o, i) => {
        if (!o.visible && i >= 11) return;
        o.position.y = Math.max(
          o.position.y,
          untergrund(o.position.x, o.position.z) + 0.12,
        );
        const hinten =
          (o.position.x - p.x) * l.blick.x + (o.position.z - p.z) * l.blick.z;
        const quer =
          (o.position.z - p.z) * l.blick.x - (o.position.x - p.x) * l.blick.z;
        o.visible = !(hinten < -0.4 && hinten > -9 && Math.abs(quer) < 1.24);
      });
    brot.rotation.z = 0.13 * Math.sin(t * 5);
  };
}
export function gegnerBild(g: Group, cass?: ReturnType<typeof akteur>): Bild {
  const paar = cass ? [] : [person(blau, 5), person(wein, 4)];
  const pokal = new Form();
  pokal.stab(gelb, [0, 0, 0], [0, 1.45, 0], 0.21);
  pokal.kugel(gelb, 0, 1.63, 0, 0.87, 0.94, 0.87);
  pokal.stab(weiss, [0, 0, 0], [0, 0.26, 0], 0.81, true);
  for (const d of [-1, 1])
    pokal.teil(new TorusGeometry(0.57, 0.094, 8, 24), gelb, d * 0.78, 1.57, 0);
  const cup = pokal.bau();
  g.add(...paar, cup);
  let alt = 0;
  return (l, p, t, ende, alarm) => {
    const d = l.blick,
      s = 6 + 2 * Math.sin(t * 1.7),
      v = 3.1 * Math.cos(0.92 * t);
    const x = p.x + d.x * s - v * d.z,
      z = p.z + d.z * s + v * d.x;
    const y = untergrund(x, z) + 0.18 + Math.max(0, 1.69 * Math.sin(t * 3));
    const sichtbar =
      !ende &&
      !alarm &&
      x > 3 &&
      x < 165 &&
      z > 3 &&
      z < 317 &&
      Math.abs(p.y - y) < 6;
    if (cass) {
      cass.update({ x, y, z }, d, t, Math.max(0, Math.min(0.06, t - alt)));
      cass.group.visible = sichtbar;
    }
    alt = t;
    paar.forEach((o, j) => {
      o.visible = sichtbar;
      const x1 = x + (j - 0.5) * d.z * 2.7,
        z1 = z - (j - 0.5) * d.x * 2.7;
      o.position.set(x1, y + untergrund(x1, z1) - untergrund(x, z), z1);
      o.rotation.y = -Math.atan2(d.z, d.x);
    });
    cup.visible = !!(alarm || ende);
    cup.position.set(
      p.x + 2.8 * d.x - 2.5 * d.z,
      p.y + 0.15,
      p.z + 2.8 * d.z + 2.5 * d.x,
    );
    cup.rotation.y = t * 3;
    cup.rotation.z = alarm ? 1.36 : 0;
  };
}
export function kopfgruppe(sub: Object3D, gruppe: Group) {
  sub.getObjectByName("head")?.add(gruppe);
}
