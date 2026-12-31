import { schild } from "../../../look/themes/northside";
import {
  BoxGeometry,
  Group,
  Mesh,
  PlaneGeometry,
} from "three";
import { Form, gelb, leder, mint, rot, weiss } from "../modelle";
import { stock } from "../../../levels/kronenturm";
import type { Bild } from "./bild";
import { blau, laeufer, orange, person, rosa, stuhl } from "./personal";
import { Spur, takt } from "../gaenger";
import { schreibtische, stecker, reihen } from "./buero";
import { eimer, flecken, gondel } from "./glas";
import { glasfarbe } from "./stoff";
function moebel(typ: number) {
  const f = new Form();
  if (typ === 0) {
    f.box("#3182ac", 0, 1, 0, 0.24, 2, 2.9, 0.096);
    for (const d of [-1, 1]) f.box(weiss, 0, 1, d * 1.44, 0.37, 2.1, 0.14);
    for (let i = 0; i < 6; i++)
      f.box(
        i % 2 ? weiss : gelb,
        0,
        1.05 + (i % 2) * 0.51,
        (i % 3) * 0.65 - 0.67,
        0.266,
        0.41,
        0.4,
      );
  } else if (typ === 1) {
    f.box(weiss, 0, 0.77, 0, 1.31, 1.54, 2.37, 0.1);
    f.box(leder, 0, 1.36, 0, 1.42, 0.37, 2.46, 0.06);
    f.box(mint, 0, 1.64, 0, 1.23, 0.12, 2.4, 0.04, true);
    f.box(weiss, 0.16, 1.91, 0, 1.17, 0.23, 2.36, 0.09);
    for (let j = 0; j < 3; j++)
      f.box(blau, 0, 0.3 + j * 0.33, 0, 1.36, 0.065, 0.69);
  } else if (typ === 2) {
    f.box(blau, 0, 1.16, 0, 1.35, 2.32, 1.6, 0.07);
    for (let i = 0; i < 4; i++) {
      f.box(weiss, 0, 0.31 + 0.57 * i, 0, 1.4, 0.5, 1.38);
      f.box(leder, 0, 0.35 + 0.57 * i, 0, 1.46, 0.11, 0.44);
    }
  } else if (typ === 3) {
    f.box(weiss, 0, 0.64, 0, 0.67, 1.28, 0.72, 0.08);
    f.stab("#35b8ef", [0, 1.29, 0], [0, 2.15, 0], 0.32);
    for (const d of [-1, 1])
      f.kugel(d < 0 ? rot : blau, -0.34, 0.92, d * 0.12, 0.07);
  } else {
    f.box("#d49155", 0, 0.82, 0, 1.18, 0.1, 2.28, 0.04);
    for (const d of [-1, 1]) f.box(leder, 0, 0.397, d, 0.93, 0.8, 0.084);
    f.stab(leder, [0, 0.85, 0], [0, 1.42, 0], 0.071);
    f.box(leder, 0, 1.45, 0, 0.15, 0.69, 1.13, 0.061);
    f.box(mint, 0, 1.45, 0, 0.16, 0.56, 1, 0, true);
  }
  return f.bau();
}
export function bueroBild(g: Group): Bild {
  const raum = new Form();
  for (const z of [155, 168, 182, 196, 202]) {
    for (const x of [51, 73, 95, 117]) {
      raum.box(leder, x, 8.7, z, 16, 0.21, 0.87);
      raum.box("#ffe0a6", x, 8.55, z, 15.92, 0.1, 0.79, 0, true);
      for (const d of [-1, 1])
        raum.stab(leder, [x + d * 7, 8.7, z], [x + d * 7, 13, z], 0.05);
    }
    raum.box(leder, 84, 13, z, 102, 0.14, 0.18);
  }
  const decke = raum.bau();
  decke.position.y = 12;
  g.add(decke);
  const bausatz = [blau, "#475aaa", "#16746e"].map((farbe, i) => {
    const f = new Form();
    f.box("#cc985f", 0, 0.79, 0, 3.8, 0.12, 1.56);
    for (const d of [-1, 1]) {
      f.box("#465065", d * 1.72, 0.39, 0, 0.1, 0.78, 1.32);
      f.box("#f3f6f7", d * 1.37, 0.91, -0.21, 0.38, 0.16, 0.59);
    }
    f.box(farbe, 0, 0.88, 0.84, 3.88, 1.73, 0.11);
    f.box(weiss, 0, 1.72, 0.84, 3.88, 0.06, 0.12);
    f.box(leder, -0.37, 1.36, 0.18, 1.2, 0.73, 0.11);
    f.box(
      i === 2 ? "#ff9b50" : "#68dfeb",
      -0.37,
      1.36,
      0.11,
      1.09,
      0.61,
      0.04,
      0,
      true,
    );
    f.box(leder, -0.37, 0.95, 0.18, 0.13, 0.24, 0.1);
    f.box(leder, -0.37, 0.87, -0.47, 0.91, 0.05, 0.31);
    for (let n = 0; n < 5; n++)
      f.box(n % 2 ? weiss : rot, 0.51 + 0.13 * n, 1.18, 0.54, 0.11, 0.66, 0.33);
    f.box(leder, 0.3, 0.52, -1.23, 0.7, 0.13, 0.62);
    f.box(farbe, 0.3, 0.87, -1.51, 0.7, 0.76, 0.13);
    f.box(leder, 0.3, 0.24, -1.23, 0.12, 0.48, 0.12);
    f.box(leder, 0.3, 0.058, -1.23, 0.6, 0.1, 0.42);
    return f.bau();
  });
  const raumTeile = reihen.map(({ x, z, i, j }) => {
    const teil = bausatz[(i + j) % 3].clone();
    teil.position.set(x, 12, z);
    teil.rotation.y = i % 2 ? 0 : Math.PI;
    g.add(teil);
    return teil;
  });
  const muster = Array.from({ length: 5 }, (_, i) => moebel(i));
  const stationen = schreibtische.map(({ x, z, typ }, i) => {
    const s = new Group();
    s.position.set(x, 12, z);
    g.add(s);
    const objekte = [typ, 4, 2, 3, 0].map((j, n) => {
      const o = muster[j].clone();
      s.add(o);
      o.position.set(n ? 1.5 + 0.25 * n : 0, 0, n ? (n - 2.5) * 2.1 : 0);
      return o;
    });
    const f = new Form();
    for (let j = 0; j < 72; j++)
      f.teil(
        new BoxGeometry(0.38, 0.025, 0.56).rotateX(j * 0.61).rotateZ(j * 0.82),
        j % 5 ? weiss : gelb,
        Math.sin(j * 7) * 4,
        j % 7,
        Math.cos(j * 5) * 3,
      );
    const papier = f.bau();
    s.add(papier);
    const kollege = person(i % 2 ? rosa : orange, i % 4, true);
    // Fliegt der Schreibtisch um, springt der Kollege auf und rennt Sub nach. Sein Stuhl dreht sich allein weiter.
    const renner = laeufer(i % 2 ? rosa : orange, i % 4, false, (i * 0.37) % 1),
      leer = stuhl(i % 2 ? rosa : orange);
    leer.position.set(x + 3.3, 12, z - 1);
    kollege.position.copy(leer.position);
    kollege.rotation.y = Math.PI;
    g.add(kollege, renner.o, leer);
    const zeichen = schild(["!"], 1.6, 1.6, {
      grund: orange,
      farbe: weiss,
      leuchtet: true,
    });
    s.add(zeichen);
    return { objekte, papier, kollege, renner, leer, zeichen };
  });
  const lader = new Form();
  lader.box(rot, 0, 0, 0, 1.3, 1.82, 1.4, 0.24);
  for (const d of [-1, 1])
    lader.stab(gelb, [0, 0.87, d * 0.44], [0, 1.94, d * 0.44], 0.12, true);
  const plug = lader.bau(),
    wache = laeufer(blau, 6),
    spur = new Spur(),
    uhr = takt(),
    formular = new Form();
  formular.box(weiss, 0, 0, 0, 0.072, 2.2, 1.47);
  for (let j = 0; j < 7; j++)
    formular.box(
      j ? blau : rot,
      0,
      0.77 - j * 0.23,
      0,
      0.09,
      0.08,
      j % 2 ? 0.84 : 1.13,
    );
  const brief = formular.bau();
  g.add(plug, wache.o, brief);
  return (l, p, t, ende, alarm) => {
    const b = l.buero,
      dt = uhr(t);
    spur.merke(p);
    raumTeile.forEach((teil, i) => {
      const h = b.truemmer[i] < 0 ? ende || 0 : t - b.truemmer[i];
      const d = reihen[i];
      const u = Math.min(1, h * 2.35);
      teil.rotation.x = (i % 2 ? 1 : -1) * u * 1.4;
      teil.position.y = 12 + Math.sin(u * Math.PI) * 1.62 + u * 0.19;
      teil.scale.z = 1 - 0.78 * u;
      teil.visible =
        Math.abs(d.x - p.x) < 58 &&
        Math.abs(d.z - p.z) < 48 &&
        Math.hypot(d.x - p.x, d.z - p.z) > 1.47;
    });
    plug.visible = !l.weg;
    plug.position.set(stecker.x, 14 + 0.4 * Math.sin(t * 4), stecker.z);
    wache.o.visible = b.verfolger;
    wache.zu({ x: b.mann.x, y: 12, z: b.mann.z }, dt, { tempo: 12, straff: 14, blick: p });
    brief.visible = !!alarm;
    brief.rotation.y = -Math.atan2(l.blick.z, l.blick.x);
    brief.position.set(p.x - 1.6 * l.blick.z, p.y + 1.6, p.z + 1.6 * l.blick.x);
    stationen.forEach(({ objekte, papier, kollege, renner, leer, zeichen }, i) => {
      const a = schreibtische[i],
        u = b.zeiten[i] < 0 ? ende || -1 : t - b.zeiten[i];
      zeichen.visible = u < 0;
      zeichen.position.y = 3.63 + 0.32 * Math.sin(t * 3 + i);
      zeichen.rotation.y = Math.atan2(p.x - a.x, p.z - a.z);
      kollege.visible =
        u < 0 &&
        Math.hypot(kollege.position.x - p.x, kollege.position.z - p.z) > 2.7;
      papier.visible = u > 0 && u < 2.1;
      papier.scale.setScalar(Math.min(1, Math.max(0, u * 3)));
      papier.rotation.y = u;
      papier.position.y = Math.max(0, 7 * u - 5 * u * u);
      papier.position.x = Math.min(7, Math.max(0, u * 4)) * l.blick.x;
      papier.position.z = Math.min(7, Math.max(0, u * 4)) * l.blick.z;
      objekte.forEach((o, j) => {
        const h = Math.max(0, u - j * 0.095);
        o.rotation.z = u < 0 ? 0 : -Math.min(1.48, h * 5);
        o.position.y =
          h > 0
            ? Math.max(0.38, (j === 3 ? 17 : 6) * h - 8 * h * h)
            : j === 0
              ? 0.37 + 0.26 * Math.sin(t * 3 + i)
              : 0;
        // Kippende Schränke seitlich aus dem Blick auf die Landung schleudern.
        o.position.x =
          (j ? 1.5 + 0.25 * j : 0) + Math.min(1, h) * 7 * (a.x > p.x ? 1 : -1);
        o.visible =
          (!ende && h === 0) ||
          Math.hypot(a.x + o.position.x - p.x, a.z + o.position.z - p.z) >
            (ende ? 5.2 : 1.55);
        o.scale.x = 1 - 0.73 * Math.min(1, h);
      });
      leer.visible = renner.o.visible = u >= 0;
      if (u < 0) {
        renner.lauf.weg();
        return;
      }
      leer.rotation.y = Math.PI + 9 * (1 - Math.exp(-u * 1.4));
      // Platz in der Reihe: der wievielte ist losgerannt?
      const nr = b.zeiten.filter((v, k) => v >= 0 && (v < b.zeiten[i] || (v === b.zeiten[i] && k < i))).length,
        dran = !ende && u > 0.35,
        ort = dran
          ? spur.vor(1.7 + Math.floor(nr / 4) * 1.5 + 0.3 * Math.sin(t * 1.1 + i), [-1.45, 1.45, -2.9, 2.9][nr % 4] + 0.2 * Math.sin(t * 1.7 + i))
          : renner.o.position;
      if (u < 0.35) renner.lauf.weg();
      renner.zu(u < 0.35 ? { x: a.x + 3.3, y: 12, z: a.z - 1 } : { x: ort.x, y: 12, z: ort.z }, dt, { tempo: 8.2, straff: 6, blick: p });
      // Aufspringen vom Stuhl, beim Jubeln hüpfen
      renner.o.position.y += u < 0.35 ? 0.9 * Math.sin((u / 0.35) * Math.PI) : ende ? 0.5 * Math.abs(Math.sin(t * 6 + i)) : 0;
    });
  };
}
export function glasBild(g: Group): Bild {
  const { stoff, daten, neu } = glasfarbe(101, 65);
  const flaeche = new PlaneGeometry(50.5, 32.5, 1, 26).rotateX(-Math.PI / 2);
  const ort = flaeche.getAttribute("position"),
    feld = flaeche.getAttribute("uv");
  for (let i = 0; i < ort.count; i++) {
    const z = 101 + ort.getZ(i);
    ort.setXYZ(i, 84 + ort.getX(i), stock(z) + 0.07, z);
    feld.setY(i, 1 - feld.getY(i));
  }
  flaeche.computeVertexNormals();
  const farbe = new Mesh(flaeche, stoff);
  farbe.frustumCulled = false;
  farbe.receiveShadow = true;
  g.add(farbe);
  // Feld in der Maske zu jeder Zelle der Krone
  const plaetze = flecken.map((a) => 2 * (Math.round((a.z - 85) * 2) * 101 + Math.round((a.x - 84) * 2) + 50));
  let gezeigt = -1;
  const f = new Form();
  f.box(gelb, 0, 0.23, 0, 4, 0.46, 2.3, 0.22);
  f.box("#ec7924", 0, 0.073, 0, 4.02, 0.12, 2.32, 0.055);
  for (let i = 0; i < 27; i++)
    f.kugel(
      "#de8631",
      1.8 * Math.sin(i * 3.1),
      0.45,
      0.94 * Math.cos(i),
      0.079,
      0.024,
      0.094,
    );
  const schwamm = f.bau();
  g.add(schwamm);
  const e = new Form();
  e.stab("#18bfe1", [0, 0, 0], [0, 1.51, 0], 0.91);
  e.stab(weiss, [0, 1.48, 0], [0, 1.65, 0], 1.02);
  for (let i = 0; i < 15; i++)
    e.kugel(
      weiss,
      Math.sin(i) * 0.78,
      1.6 + Math.sin(i * 5) * 0.24,
      Math.cos(i) * 0.75,
      0.28,
    );
  const topf = e.bau();
  g.add(topf);
  const wagen = [0, 1].map(() => {
    const a = new Form();
    a.box(orange, 0, 0.51, 0, 6.1, 0.91, 1.86, 0.125);
    for (const d of [-1, 1]) {
      a.stab(leder, [d * 2.7, 0.1, 0], [d * 2.7, 28, 0], 0.058);
      a.stab(rot, [d * 2.91, 1, -0.81], [d * 2.91, 1.85, -0.81], 0.084);
    }
    a.stab(weiss, [-2.91, 1.85, -0.81], [2.91, 1.85, -0.81], 0.074);
    const o = a.bau(),
      mann = person(blau, 3);
    mann.position.y = 1.04;
    o.add(mann);
    g.add(o);
    return o;
  });
  // Rot-weißer Streifen dort, wo das Glas aufhört.
  const rand = new Form();
  const streifen = (x: number, z: number, i: number) =>
    rand.box(i % 2 ? rot : weiss, x, stock(z) + 0.16, z, 1.9, 0.3, 1.9);
  for (let x = 27, i = 0; x <= 141; x += 2, i++) {
    streifen(x, 62, i);
    streifen(x, 147, i);
  }
  for (let z = 64, i = 1; z < 147; z += 2, i++) {
    streifen(27, z, i);
    streifen(141, z, i);
  }
  g.add(rand.bau());
  const kind = person(rosa, 2);
  kind.scale.setScalar(0.68);
  g.add(kind);
  return (l, p, t, ende, alarm) => {
    const stand = ende ? flecken.length : l.geputzt;
    if (stand !== gezeigt) {
      gezeigt = stand;
      plaetze.forEach((q, i) => {
        const weg = !!ende || !!l.sauber[i];
        daten[q] = weg ? 0 : 255;
        daten[q + 1] = weg ? 255 : 0;
      });
      neu();
    }
    schwamm.position.set(p.x, p.y - 0.26, p.z);
    schwamm.visible = !alarm;
    schwamm.rotation.x = Math.atan(0.3);
    schwamm.scale.setScalar(l.greifen ? 1 : 0.57);
    topf.position.set(eimer.x, stock(eimer.z) + 0.42, eimer.z);
    topf.rotation.z = l.weg ? 1.67 : 0.1 * Math.sin(t * 5);
    wagen.forEach((o, i) => o.position.copy(gondel(l, i)));
    kind.visible = !!alarm;
    kind.position.set(p.x + 2, p.y, p.z);
    kind.rotation.y = Math.PI / 2;
  };
}
