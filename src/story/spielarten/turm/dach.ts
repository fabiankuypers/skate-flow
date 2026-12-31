import { BoxGeometry, Group, InstancedMesh, Matrix4, TorusGeometry, type Object3D } from "three";
import { hochhaus } from "./stoff";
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
import { akteur, ente } from "../oper/figuren";
import { schild } from "../../../look/themes/northside";
import type { Bild } from "./bild";
import { paare } from "./staffel";
import { boeen, daecher, first, heli } from "./wind";
import { freunde, rudi } from "./parade";
import { person, laeufer, hund, orange, rosa, wein, blau } from "./personal";
import { Begleiter, bodenKarte } from "../mitfahrer";
import { Gaenger, Nachlauf, Spur, takt } from "../gaenger";
import { fest } from "./fest";
import { KRONENTURM, stock } from "../../../levels/kronenturm";
// Die Begleiter fahren über dieselben Tische, Rampen und Podeste wie Sub. Die Himmelswelt schwebt weit darüber.
const untergrund = bodenKarte(stock, KRONENTURM.primitives, 45);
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
  const haeuser = new Form(),
    ort = new Matrix4();
  const haus = new InstancedMesh(new BoxGeometry(14.4, 29.4, 14.4), hochhaus(), daecher.length);
  haus.frustumCulled = false;
  haus.receiveShadow = true;
  g.add(haus);
  for (const [i, a] of daecher.entries()) {
    const farbe = [mint, orange, rosa, gelb, blau][i % 5];
    haus.setMatrixAt(i, ort.makeTranslation(a.x, first - 14.7, a.z));
    haeuser.box("#6d747c", a.x, first - 0.42, a.z, 15, 0.7, 15);
    for (const d of [-1, 1]) {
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
/** Kleine Sprünge der Mitfahrer, jeder in seinem Takt: Hocke, dann eine halbe Sekunde Luft. */
function hopser(t: number, i: number) {
  const u = (t * (0.23 + 0.017 * (i % 4)) + i * 0.37) % 1;
  return { hoch: u < 0.13 ? 3.6 * (u / 0.13) * (1 - u / 0.13) * (0.8 + 0.1 * (i % 5)) : 0, hocke: Math.max(0, (u - 0.93) / 0.07) };
}
export function paradeBild(g: Group): Bild {
  const feier = fest(g);
  // Wer Beine hat, fährt auf dem eigenen Brett. Taxi, Enten und Hund rollen oder laufen mit.
  const fahrer = (c: string, hut: number, i: number) => laeufer(c, hut, true, (i * 0.31) % 1);
  const alle: (Group | Gaenger)[] = [
    fahrer(mint, 1, 0),
    fahrer(rosa, 2, 1),
    fahrer(orange, 3, 2),
    fahrer(wein, 4, 3),
    ente(),
    taxi(),
    person(blau, 5, true),
    kugel(),
    fahrer(weiss, 6, 8),
    hund(),
    fahrer(rot, 7, 10),
    fahrer(gelb, 8, 11),
    person(blau, 4, true),
    ente(true),
    fahrer(rot, 5, 14),
    taxi(),
    hund(),
    fahrer(wein, 7, 17),
    fahrer(mint, 6, 18),
  ];
  const schar = alle.map((a, i) => {
    const o = a instanceof Gaenger ? a.o : a;
    if (i === 5 || i === 15) o.scale.setScalar(0.54);
    else o.scale.multiplyScalar(0.94);
    g.add(o);
    return { o, gross: o.scale.clone(), figur: a instanceof Gaenger ? a : undefined, lauf: new Nachlauf(), da: 1 };
  });
  const spur = new Spur(),
    uhr = takt();
  const gruppe = person(orange, 9),
    brot = stulle();
  gruppe.position.copy(rudi);
  brot.scale.setScalar(0.43);
  brot.position.set(0.56, 1.38, 0);
  gruppe.add(brot);
  g.add(gruppe);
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
    const dt = uhr(t);
    spur.merke(p);
    schar.forEach(({ o, gross, figur, lauf, da }, i) => {
      const gast = i < 11,
        j = gast ? l.reihe.indexOf(i) : i - 11,
        wartet = gast && j < 0,
        kugelig = i === 7;
      if (gast) {
        schildchen[i].visible = wartet;
        schildchen[i].position.y = 3.45 + 0.32 * Math.sin(i + t * 4);
      }
      if (!gast && l.n <= j + 2) {
        o.visible = false;
        lauf.weg();
        return;
      }
      o.visible = true;
      let hoch = 0,
        hocke = 0;
      if (ende) {
        // Zum Schluss stehen alle in zwei Reihen und springen gemeinsam.
        const r = gast ? i - 5 : i - 14.5;
        lauf.weg();
        hoch = Math.max(0, Math.sin(Math.min(1, ende / 1.24) * Math.PI)) * 2.45;
        o.position.set(p.x + r * (gast ? 1.52 : 2.08), 0.13 + hoch + (kugelig ? 1.68 : 0), p.z - (gast ? 3.9 : 7.3) + 0.04 * r * r);
        o.rotation.y = -Math.PI * 0.5;
      } else {
        // Jeder rollt auf dem Weg, den Sub gefahren ist, in seiner Reihe und mit eigenen Schwüngen.
        const reihe = Math.floor(j / 2),
          seite = (j % 2 ? -1 : 1) * ((gast ? 1.75 : 3.5) + 0.35 * Math.sin(t * 1.3 + i * 1.7)),
          ort = wartet ? freunde[i] : spur.vor((gast ? 1.8 : 3) + reihe * 2.1 + 0.3 * Math.sin(t * 0.9 + i), seite);
        lauf.zu(ort, dt, { tempo: 15, straff: 9, blick: p });
        const boden = untergrund(lauf.pos.x, lauf.pos.z);
        if (figur && !wartet && lauf.v > 2) ({ hoch, hocke } = hopser(t, i));
        // Springt Sub, springen sie an derselben Stelle.
        hoch = Math.max(hoch, lauf.pos.y - boden);
        o.position.set(lauf.pos.x, boden + hoch + 0.12 + (kugelig ? 1.8 : 0), lauf.pos.z);
        o.rotation.y = kugelig ? t * 3 : lauf.yaw;
        if (!figur && !kugelig) o.rotation.z = 0.05 * Math.sin(t * 9 + i) * Math.min(1, lauf.v / 4);
      }
      figur?.rolle(ende ? 0 : lauf.v, dt, hoch, hocke);
      // Zwischen Kamera und Sub macht jeder weich Platz, statt zu blinken.
      const hinten = (o.position.x - p.x) * l.blick.x + (o.position.z - p.z) * l.blick.z,
        quer = (o.position.z - p.z) * l.blick.x - (o.position.x - p.x) * l.blick.z,
        frei = !!ende || !(hinten < -0.4 && hinten > -9 && Math.abs(quer) < 1.1);
      da += ((frei ? 1 : 0) - da) * (1 - Math.exp(-dt * 12));
      schar[i].da = ende ? 1 : da;
      o.visible = schar[i].da > 0.03;
      o.scale.copy(gross).multiplyScalar(Math.max(0.03, schar[i].da));
    });
    brot.rotation.z = 0.13 * Math.sin(t * 5);
  };
}
export function gegnerBild(g: Group, gegner: readonly ReturnType<typeof akteur>[]): Bild {
  const pokal = new Form();
  pokal.stab(gelb, [0, 0, 0], [0, 1.45, 0], 0.21);
  pokal.kugel(gelb, 0, 1.63, 0, 0.87, 0.94, 0.87);
  pokal.stab(weiss, [0, 0, 0], [0, 0.26, 0], 0.81, true);
  for (const d of [-1, 1])
    pokal.teil(new TorusGeometry(0.57, 0.094, 8, 24), gelb, d * 0.78, 1.57, 0);
  const cup = pokal.bau();
  g.add(cup);
  const uhr = takt(),
    wege = gegner.map((_, j) => new Begleiter(untergrund, j, 168, 320));
  return (l, p, t, ende, alarm) => {
    const d = l.blick,
      dt = uhr(t);
    gegner.forEach((o, j) => {
      const w = wege[j];
      w.schritt(p, d, dt);
      o.fahre({ ort: { ...w.pos, y: w.pos.y + 0.03 }, dir: w.dir, absprung: w.absprung }, dt);
      o.group.visible &&= !ende && !alarm && Math.abs(p.y - w.pos.y) < 7;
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
