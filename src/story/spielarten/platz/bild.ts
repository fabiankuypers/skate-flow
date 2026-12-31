import {
  SpotLight,
  PointLight,
  Vector3,
  Group,
  Mesh,
  PlaneGeometry,
  type PerspectiveCamera,
} from 'three';
import type { Vec3 } from '../../../core/types';
import { Form, gelb, leder, mint, rot, weiss } from '../modelle';
import { springbrunnen, wasserflaeche } from '../nass';
import { aufraeumen, ente } from '../oper/figuren';
import { schauer } from '../oper/saalbild';
import { laeufer, person } from '../turm/personal';
import { Nachlauf, takt } from '../gaenger';
import { type Stand, type Platz, ziele, tier, pegel, puppe, fall, kran, magnet } from './regel';
import {
  auto,
  schrott,
  kreis,
  blitz,
  bolzen,
  cyan,
  haken,
  insel,
  kamera,
  orange,
  puppeBild,
  rahmen,
  ring,
  roboter,
  rosa,
  schein,
  staffel,
} from './modelle';

type Bild = (l: Stand, p: Vec3, t: number, ende: number, alarm: number) => void;
function bad(g: Group): Bild {
  const meister = laeufer(rot, 7),
    uhr = takt(),
    reif = ring(),
    f = new Form();
  // Trillerpfeife und Kreuz auf dem Rücken
  f.stab(gelb, [0.32, 1.52, 0], [0.68, 1.52, 0], 0.082, true);
  f.box(weiss, -0.29, 1, 0, 0.06, 0.5, 0.16);
  f.box(weiss, -0.29, 1, 0, 0.06, 0.16, 0.5);
  meister.rumpf.add(f.bau());
  g.add(meister.o, reif);
  const wasser = staffel(g, 2, springbrunnen);
  return (l, p, t, ende, alarm) => {
    const k = l.wache;
    meister.zu({ x: k.x, y: 0.02, z: k.z }, uhr(t), { tempo: 9, straff: 9, blick: p });
    const a = l.n && !alarm ? p : k;
    reif.position.set(a.x, a.y + (a === p ? 0.87 : 1.55 + 0.18 * Math.sin(t * 4)), a.z);
    reif.rotation.set(a === p ? 1.57 : 0, a === p ? 0 : 1.57, a === p ? 0 : t);
    reif.scale.setScalar(a === p ? 0.48 : 1);
    const z = ziele(l);
    wasser.forEach((o, i) => {
      o.visible = !!l.n;
      if (!o.visible) return;
      o.position.copy(z[i]);
      o.rotation.y = t * 1.35;
      o.scale.y = (1.04 + Math.sin(7 * t + i) * 0.25) * (1 + ende * 2);
    });
  };
}
function flut(g: Group): Bild {
  const wasser = new Mesh(
    new PlaneGeometry(61, 47),
    wasserflaeche(),
  );
  wasser.rotation.x = -Math.PI / 2;
  const riesig = ente(),
    bojen = staffel(g, 8, insel);
  g.add(wasser, riesig);
  return (l, p, t, ende) => {
    const y = pegel(l);
    wasser.position.set(40, y - 0.49, 28);
    riesig.position.set(40, y - 0.87 + Math.sin(t * 3) * 0.16 + Math.min(1, ende) * 3, 28);
    riesig.rotation.set(0, Math.atan2(28 - p.z, p.x - 40), Math.sin(t * 3) * 0.08);
    riesig.scale.setScalar(2.6 + l.n * 0.25 + Math.max(0, 1 - (t - l.treffer) * 3) * 0.66);
    bojen.forEach((o, i) => {
      o.scale.x = o.scale.z = 0.87;
      o.position.copy(tier(i, l));
      o.rotation.y = (i * Math.PI) / 4;
      o.scale.y = 1 + 0.07 * Math.sin(t * 4 + i);
    });
  };
}
// Der Verfolger bleibt knapp hinter dem Fahrer. So bleiben Gesicht, Brett und Rucksack im Licht.
function laufsteg(g: Group) {
  const spot = new SpotLight(0xfff6de, 245, 13, 0.42, 0.54, 2);
  g.add(spot, spot.target);
  return (l: Stand, p: Vec3) => {
    spot.position.set(p.x - l.blick.x * 2.7, p.y + 5.25, p.z - l.blick.z * 2.7);
    spot.target.position.copy(p);
  };
}
function foto(g: Group): Bild {
  const bilder = staffel(g, 2, rahmen),
    val = person(rosa, 2);
  const licht = laufsteg(g),
    star = new PointLight(0xffebcd, 42, 6, 2);
  const gold = new Form();
  for (const d of [-1, 1]) {
    gold.kugel(gelb, 0.31, 1.71, 0.15 * d, 0.05, 0.1, 0.135, true);
    gold.kugel(weiss, 0.37, 1.75, 0.17 * d, 0.02, 0.025, 0.04, true);
    gold.stab(gelb, [0.23, 1.38, d * 0.23], [0.32, 1.04, 0], 0.032, true);
    gold.stab(weiss, [0.42, 1.37, d * 0.49], [0.42, 1.48, d * 0.49], 0.097, true);
    gold.stab('#fbb692', [0.42, 1.46, d * 0.49], [0.4, 1.81, d * 0.68], 0.083);
    for (const s of [-1, 1]) gold.stab('#fbb692', [0.4, 1.81, d * 0.68], [0.4, 2.01, d * 0.68 + s * 0.085], 0.041);
  }
  gold.kugel(gelb, 0.32, 1.02, 0, 0.074, 0.1, 0.1, true);
  val.add(gold.bau());
  g.add(val, star);
  // Schwebende Kameras: hoch genug, dass sie nie im Weg stehen.
  const drohnen = staffel(g, 3, (i) => {
    const o = new Group(),
      f = new Form();
    f.box([cyan, rosa, gelb][i], 0, 0.42, 0, 0.5, 0.16, 0.5, 0.07);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        f.stab(leder, [0.14 * a, 0.44, 0.14 * b], [0.52 * a, 0.56, 0.52 * b], 0.045);
        f.kugel(weiss, 0.52 * a, 0.64, 0.52 * b, 0.34, 0.025, 0.34, true);
      }
    const k = kamera();
    k.rotation.y = Math.PI / 2;
    k.scale.setScalar(0.62);
    o.add(f.bau(), k);
    return o;
  });
  const blitze = staffel(g, 3, () => {
    const f = new Form();
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      f.stab(weiss, [0, 0, 0], [Math.cos(a), Math.sin(a), 0], 0.064, true);
    }
    return f.bau();
  });
  const uhr = takt(),
    fahrt = new Nachlauf(),
    flug = drohnen.map(() => new Nachlauf()),
    // Seite des Rahmens, an der Val wartet: steht fest, solange der Rahmen derselbe ist.
    platz = { x: NaN, z: NaN, w: 0 };
  return (l, p, t) => {
    const dt = uhr(t),
      z = ziele(l);
    bilder.forEach((o, i) => {
      o.visible = !!z[i] && l.n < 30;
      if (!o.visible) return;
      o.position.copy(z[i]);
      o.position.y = 2.26 + Math.sin(3 * t) * 0.13;
      // Beim Durchfahren säße das Kameragehäuse oben am Rahmen genau vor der Spielkamera.
      o.children[o.children.length - 1]!.visible = Math.hypot(p.x - z[i].x, p.z - z[i].z) > 7;
      o.rotation.y = Math.atan2(p.x - z[i].x, p.z - z[i].z);
    });
    const a = z[0];
    licht(l, p);
    const pose = t - l.treffer < 0.42 || l.n === 30;
    const bild = pose ? l.motiv : a;
    if (platz.x !== bild.x || platz.z !== bild.z) Object.assign(platz, { x: bild.x, z: bild.z, w: Math.atan2(bild.z - p.z, p.x - bild.x) });
    fahrt.zu({ x: bild.x + Math.sin(platz.w) * 1.24, y: 0.12, z: bild.z + Math.cos(platz.w) * 1.24 }, dt, { tempo: 13, straff: 5, blick: p });
    const winkel = fahrt.yaw;
    val.position.copy(fahrt.pos);
    val.rotation.set(0.06 * Math.sin(t * 2.2), winkel, -0.03 * fahrt.v);
    star.position.set(val.position.x + Math.cos(winkel) * 1.65, 2.55, val.position.z - Math.sin(winkel) * 1.65);
    // Die Kameras warten rund um den Rahmen, blitzen beim Sprung und fliegen dann zum nächsten vor.
    const quer = { x: Math.sin(platz.w), z: Math.cos(platz.w) };
    drohnen.forEach((o, i) => {
      const q = [-3.5, 3.5, 0.6][i],
        s = [0.7, 0.7, -2.4][i];
      flug[i].zu({ x: bild.x + quer.x * q + quer.z * s, y: i === 2 ? 4.5 : 2.9, z: bild.z + quer.z * q - quer.x * s }, dt, { tempo: 17 - i * 2, straff: 2.6 });
      o.position.copy(flug[i].pos);
      o.position.y += 0.16 * Math.sin(t * 2.6 + 2 * i);
      o.rotation.y = Math.atan2(o.position.z - p.z, p.x - o.position.x);
      const b = blitze[i],
        u = t - l.treffer - i * 0.08;
      b.position.copy(o.position);
      b.rotation.y = o.rotation.y + Math.PI / 2;
      b.visible = u >= 0 && u < 0.28;
      b.scale.setScalar(Math.max(0, 1.6 - 5 * u));
    });
  };
}
function domino(g: Group): Bild {
  const licht = laufsteg(g);
  const leuchten = staffel(g, 4, () => schein(1.05));
  const funken = staffel(g, 4, () => {
    const f = new Form();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      f.stab(
        i % 2 ? weiss : rosa,
        [0.28 * Math.cos(a), 0.28 * Math.sin(a), 0],
        [0.9 * Math.cos(a), 0.9 * Math.sin(a), 0],
        0.07,
        true,
      );
    }
    return f.bau();
  });
  const strich = staffel(g, 80, () => {
    const f = new Form();
    f.box(rosa, 0, 0, 0, 0.38, 0.07, 1.95, 0.025, true);
    return f.bau();
  });
  const muster = Array.from({ length: 4 }, (_, i) => puppeBild(i));
  const figuren = staffel(g, 80, (i) => muster[i % 4].clone());
  const schalter = staffel(g, 2, blitz);
  return (l, p, t, ende, alarm) => {
    licht(l, p);
    leuchten.forEach((kreis, j) => {
      const seit = (t - l.kette[j]) / l.hilfe,
        i = seit / 0.4;
      const b = funken[j];
      b.visible = kreis.visible = i >= 0 && i < 20;
      if (!b.visible) return;
      const a = puppe(j * 20 + i);
      kreis.position.set(a.x, 0.24, a.z);
      b.position.set(a.x, 1.25, a.z);
      b.rotation.y = Math.atan2(p.x - a.x, p.z - a.z);
      b.rotation.z = t * 5;
      b.scale.setScalar(1 + 0.4 * Math.sin(t * 15));
    });
    figuren.forEach((o, i) => {
      const a = puppe(i),
        b = puppe(i + 1);
      o.position.copy(a);
      o.rotation.order = 'YXZ';
      o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      const u = Math.min(1, Math.max(0, (fall(l, i) + ende + alarm) * 2.65));
      o.rotation.x = u * u * 1.5;
      o.position.y = 0.04 + u * 0.14;
      if (i >= 70) o.position.y -= 2 * Math.min(1, Math.max(0, 1 - (t - 2) * 1.5));
      const band = strich[i];
      band.visible = u > 0;
      band.rotation.y = o.rotation.y;
      band.position.set(
        (a.x + b.x) * 0.5 + 0.65 * Math.cos(o.rotation.y),
        0.16,
        (a.z + b.z) * 0.5 - 0.65 * Math.sin(o.rotation.y),
      );
      band.scale.z = Math.hypot(a.x - b.x, a.z - b.z) / 1.9;
      band.scale.x = 1 + Math.max(0, 1 - (t - l.kette[Math.floor(i / 20)] - (i % 20) * 0.4 * l.hilfe)) * 2;
      if (i === 0) o.scale.setScalar(l.kette.length ? 1 : 1.13);
    });
    const z = ziele(l);
    schalter.forEach((o, i) => {
      o.visible = !!z[i] && l.landung < 0;
      if (!o.visible) return;
      o.position.copy(z[i]);
      o.position.y = (l.kette.length ? 2.05 : 3.47) + 0.22 * Math.sin(4 * t);
      o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z);
      o.scale.setScalar((l.kette.length ? 1 : 1.02) + 0.12 * Math.sin(8 * t));
    });
  };
}
function spielen(g: Group): Bild {
  const { o, schwanz } = roboter(),
    teil = bolzen();
  g.add(o, teil);
  const herzen = staffel(g, 3, () => {
    const f = new Form();
    for (const d of [-1, 1]) f.stab(rosa, [d * 0.18, 0.18, 0], [0, -0.12, 0], 0.18, true);
    return f.bau();
  });
  return (l, p, t, ende, alarm) => {
    const h = l.hund,
      u = l.flug < 0 ? 0 : Math.min(1, (t - l.flug) / 0.68);
    o.position.set(h.x, 0.04 + 0.06 * Math.sin(t * 12) + Math.max(0, 1 - (t - l.treffer) * 1.6), h.z);
    o.rotation.y = Math.atan2(h.z - p.z, p.x - h.x);
    schwanz.rotation.y = Math.sin(t * 17) * 0.8;
    const a = l.n % 2 ? p : ziele(l)[0];
    teil.position.copy(a);
    teil.position.y += l.n % 2 ? 2.16 : 2 + Math.sin(t * 3) * 0.35;
    teil.scale.setScalar(l.n % 2 ? 0.54 : 1.21);
    teil.rotation.set(0.16, t * 2, l.n % 2 ? 1.57 : 0.58);
    if (l.flug >= 0) {
      teil.position.copy(l.abwurf).lerp(o.position, u);
      teil.position.y += 1.38 + Math.sin(u * Math.PI) * 4;
      teil.rotation.z += 6 * u;
    }
    teil.visible = !ende;
    herzen.forEach((b, i) => {
      b.visible = (l.n > 0 && l.n % 2 === 0 && t - l.treffer < 1.38) || !!alarm;
      b.position.set(h.x + i - 1, 2.2 + i * 0.34 + Math.sin(5 * t) * 0.3, h.z);
      b.rotation.y = o.rotation.y + Math.PI / 2;
    });
  };
}
function halle(g: Group, tasche?: Group): Bild {
  const buegel = haken(),
    f = new Form();
  for (const x of [30, 122]) {
    for (const z of [38, 83]) {
      f.box(leder, x, 8, z, 1.4, 16, 1.4);
      for (let i = 0; i < 9; i++) f.box(gelb, x, i * 1.65, z, 1.5, 0.58, 1.5);
    }
    f.box(orange, x, 16, 60, 2, 1.42, 48);
  }
  for (const z of [39, 82]) {
    f.box(orange, 76, 15, z, 96, 1.1, 1.2);
    for (let j = 0; j < 23; j++) f.box(weiss, 32 + j * 4, 14.4, z, 2.6, 0.12, 0.43, 0, true);
  }
  const seil = new Form(),
    bruecke = new Form();
  seil.box(leder, 0, 0.5, 0, 0.15, 1, 0.15);
  bruecke.box(gelb, 0, 0, 0, 1.45, 0.78, 43);
  bruecke.box(leder, 0, -0.52, 0, 2.55, 0.64, 2.1);
  const kabel = seil.bau(),
    wagen = bruecke.bau();
  g.add(f.bau(), kabel, wagen, buegel);
  const splitter = staffel(g, 14, (i) => schrott(i % 7, i < 7 ? rot : cyan));
  const funken = staffel(g, 2, () => {
    const r = new Form();
    for (let i = 0; i < 28; i++) {
      const a = i * 2.39,
        b = 0.4 + (i % 4) * 0.2;
      r.stab(
        i % 2 ? weiss : gelb,
        [b * Math.cos(a), 0.2, b * Math.sin(a)],
        [1.8 * Math.cos(a), 1.2 + (i % 6) * 0.45, 1.8 * Math.sin(a)],
        0.05,
        true,
      );
    }
    return r.bau();
  });
  const glanz = new PointLight(0xffcd83, 0, 9);
  const anker = new Vector3();
  const feld = staffel(g, 3, () => {
    const r = new Form();
    kreis(r, 0.42, 0.019, cyan);
    return r.bau();
  });
  g.add(glanz);
  const autos = staffel(g, 6, (i) => auto(i % 2 ? cyan : rot));
  const spur = staffel(g, 2, () => {
    const r = new Form();
    for (let j = 0; j < 6; j++) r.box(mint, j - 2.5, 0, 0, 0.38, 0.07, 5.6, 0, true);
    return r.bau();
  });
  return (l, p, t, ende) => {
    const n = Math.min(2, l.n),
      k = kran(n),
      m = magnet({ ...l, n });
    const eingehakt = l.zug && tasche;
    const mass = eingehakt ? 0.62 : 1;
    buegel.scale.setScalar(mass);
    if (eingehakt) {
      tasche.localToWorld(anker.set(0, 0.115, 0.15));
      buegel.position.set(anker.x, anker.y + 1.6 * mass, anker.z - 1.42 * mass * k.d);
    } else buegel.position.set(m.x, l.start >= 0 ? m.y + 3.82 : 3.85 + 0.22 * Math.sin(t * 4), m.z);
    buegel.rotation.y = Math.PI / 2;
    const hoch = buegel.position.y + 2 * mass;
    kabel.position.set(buegel.position.x, hoch, buegel.position.z);
    kabel.scale.y = 16 - hoch;
    wagen.position.set(buegel.position.x, 16, 60);
    feld.forEach((f, i) => {
      f.visible = !!eingehakt;
      const u = (t * 1.6 + i / 3) % 1;
      f.position.copy(anker);
      f.position.y += 0.16 + u * 0.88;
      f.scale.setScalar(1.2 - u * 0.52);
      f.rotation.y = t * 4;
    });
    const seit = t - l.treffer,
      treffer = kran(Math.max(0, l.n - 1)),
      seite = l.folge[l.n - 1];
    const x = treffer.ende,
      z = treffer.z + (seite ? 4 : -4);
    glanz.intensity = l.n ? Math.max(0, 1 - seit * 3) * 155 : 0;
    glanz.position.set(x, 2, z);
    funken.forEach((f, i) => {
      f.visible = !!l.n && seit < 0.39;
      f.position.set(x + 2 * i - 1, 0.21, z);
      f.scale.setScalar(0.25 + Math.min(0.9, seit * 6) * Math.max(0, 1 - seit * 2.5));
    });
    splitter.forEach((o, i) => {
      const j = i % 7,
        s = j % 2 ? 1 : -1;
      o.visible = !!l.n && Math.floor(i / 7) === seite && seit < 1.46;
      if (!o.visible) return;
      const u = Math.min(1, seit / 1.46);
      const weg = j === 6 ? 1.6 + seit * 3.2 : j < 4 ? (j < 2 ? 1 : -1) * (1.3 + seit * 2.6) : 0.4 + seit * 0.86;
      o.position.set(
        x + weg * treffer.d,
        (j < 4 ? 0.45 : 1.22) * (1 - u) + (j === 6 ? 16 : 11 + (j % 4) * 2) * u * (1 - u),
        z + (j === 6 ? 0 : s * (1 + seit * (j < 4 ? 5 : 3))),
      );
      o.rotation.set(u * 13 * s, 1.57 + u * 5, u * (j === 6 ? 10 : 17) * s);
      o.scale.setScalar(Math.min(1, 6 * (1 - u)));
    });
    autos.forEach((o, i) => {
      const j = Math.floor(i / 2),
        a = kran(j),
        seite = i % 2;
      o.visible = j === n || l.folge[j] === seite;
      o.position.set(a.ende, 0.02, a.z + (seite ? 4 : -4));
      o.rotation.y = (-a.d * Math.PI) / 2;
      o.scale.setScalar(1);
      if (j < l.n && l.folge[j] === seite) {
        const u = j === l.n - 1 ? Math.min(1, (t - l.treffer) * 5.2) : 1;
        o.scale.set(1 + u * 0.5, 1 - u * 0.92, 1 + u * 0.12);
      }
    });
    spur.forEach((o, i) => {
      o.visible = l.zug && !ende;
      o.position.set(k.x + k.d * 71, 6.52, k.z + (i ? 4 : -4));
    });
  };
}
const kranBahn = kran;
const bilder = { wache: bad, ente: flut, foto, domino, hund: spielen, magnet: halle };
export class PlatzBild {
  readonly group = new Group();
  private bild?: Bild;
  private effekt?: ReturnType<typeof schauer>;
  private ziele: Group[] = [];
  private ende = 0;
  get auslauf() {
    return this.ende;
  }
  private alarm = 0;
  private foto?: HTMLCanvasElement;
  private zuletzt = -1;
  // Ein Ausschnitt aus dem gerade gerenderten Spielbild, lokal und nur bis zum nächsten Sprung.
  abzug(w: Platz, canvas: HTMLCanvasElement, cam: PerspectiveCamera) {
    const l = w.l,
      t = l.zeit + this.ende - l.treffer;
    if (w.unfall || !l.n || t > 1.12) {
      this.foto?.remove();
      this.zuletzt = -1;
      return;
    }
    if (t < 0.11) return;
    const bild = (this.foto ??= document.createElement('canvas'));
    if (this.zuletzt !== l.treffer) {
      this.zuletzt = l.treffer;
      const c = new Vector3(l.pos.x, l.pos.y + 1, l.pos.z).project(cam);
      const b = new Vector3(l.motiv.x, 1.1, l.motiv.z).project(cam);
      const x = canvas.width * (0.5 + (c.x + b.x) / 4),
        y = canvas.height * (0.5 - (c.y + b.y) / 4);
      const h = canvas.height * 0.36;
      bild.className = 'sofortbild';
      bild.width = 420;
      bild.height = 360;
      bild.getContext('2d')?.drawImage(canvas, x - h * 0.6, y - h * 0.51, h * 1.2, h, 0, 0, 420, 360);
      bild.style.cssText =
        'position:fixed;right:4%;bottom:11%;width:min(24vw,37vh);height:auto;padding:.65vw .65vw 2.1vw;background:#fff9ea;box-shadow:0 .6vw 1.6vw #0c092788;pointer-events:none;z-index:4';
      document.body.append(bild);
    }
    bild.style.transform = 'rotate(7deg) scale(' + Math.min(1, 0.6 + (t - 0.11) * 5) + ')';
    bild.style.opacity = String(Math.min(1, (1.12 - t) * 6));
  }
  update(w: Platz, p: Vec3, dt: number, fertig: boolean, tasche?: Group) {
    if (!this.bild) {
      this.bild = bilder[w.art](this.group, tasche);
      this.effekt = schauer(this.group, [weiss, gelb, w.art === 'ente' || w.art === 'wache' ? cyan : mint, rosa]);
      this.ziele = staffel(this.group, 2, () => schein(w.art === 'ente' ? 3.95 : w.art === 'foto' ? 3.19 : 2.16));
    }
    this.ende = fertig ? this.ende + dt : 0;
    this.alarm = w.unfall ? this.alarm + dt : 0;
    const l = w.unfall ?? w.l,
      t = l.zeit + this.ende + this.alarm,
      z = ziele(l);
    this.ziele.forEach((o, i) => {
      o.visible = !!z[i] && !fertig && !(l.art === 'domino' && l.landung >= 0);
      if (!o.visible) return;
      o.position.copy(z[i]);
      o.position.y += 0.21 + Math.sin(t * 4) * 0.1;
      o.rotation.y = t;
    });
    this.bild(l, p, t, this.ende, this.alarm);
    this.effekt?.(l, p, t, this.ende, this.alarm);
  }
  dispose() {
    this.foto?.remove();
    this.ende = 0;
    this.zuletzt = -1;
    aufraeumen(this.group);
    this.bild = undefined;
    this.effekt = undefined;
    this.ziele = [];
  }
}
export function blickPlatz(cam: PerspectiveCamera, w: Platz, p: Vec3, fertig: boolean) {
  const l = w.unfall ?? w.l,
    { x, z } = l.blick;
  const wasser = w.art === 'ente',
    kran = w.art === 'magnet',
    domino = w.art === 'domino',
    // Weiter weg, damit man den Bademeister hinter sich ganz rennen sieht.
    jagd = w.art === 'wache';
  const ab = domino ? 7.8 : kran ? 8.8 : jagd ? 11 : 7.6,
    seite = domino ? -3.2 : kran ? 3.5 : jagd ? 3.4 : 1.75;
  const h = wasser ? pegel(l) : kran ? p.y : 0;
  const ruck = Math.max(0, 0.27 - (l.zeit - l.treffer)) * 0.36 * Math.sin(l.zeit * 78);
  cam.position.set(
    p.x - x * ab - z * seite,
    h + (wasser ? 7.8 : domino ? 6.3 : kran ? 5.3 : jagd ? 5.7 : 4.7) + ruck,
    p.z - z * ab + x * seite,
  );
  // Auf dem schmalen Nordsteg bleibt die Kamera auf der Beckenseite des Flamingoturms.
  if (w.art === 'wache' || wasser) {
    const abstandTurm = Math.abs(cam.position.x - 40);
    cam.position.z = Math.max(cam.position.z, (wasser ? 16 : 13) - Math.max(0, abstandTurm - 6) * 0.75);
  }
  cam.lookAt(p.x + 3.3 * x, h + (wasser ? 0.32 : 1.04), p.z + 3.3 * z);
  if (domino && !l.kette.length) cam.lookAt(p.x + 3.3 * x, 1.94, p.z + 3.3 * z);
  if (domino && l.kette.length) {
    // Mit der fallenden Reihe im Vordergrund bleibt die Welle neben dem Brett sichtbar.
    const a = Math.atan2(64 - p.x, p.z - 50);
    const u = Math.min(1, (l.zeit - l.kette[0]) * 2);
    const q = Math.sin(a),
      v = Math.cos(a);
    cam.position.lerp(new Vector3(p.x + v * 3.8 - q * 7.1, 5.4, p.z + q * 3.8 + v * 7.1), u);
    cam.lookAt(p.x + (1 - u) * 3.3 * x + u * (q * 0.7 - v * 1.4), 1, p.z + (1 - u) * 3.3 * z - u * (v * 0.7 + q * 1.4));
    if (fertig) {
      cam.up.set(0, 0, -1);
      cam.position.set(64, 49, 50);
      cam.lookAt(64, 0, 50);
      cam.up.set(0, 1, 0);
    }
  }
  if (kran) {
    cam.up.set(0, 1, 0);
    const seit = l.zeit - l.treffer;
    const flug = l.start >= 0 && !l.zug;
    const nach = l.n > 0 && (seit < 1.25 || fertig);
    if (flug || nach) {
      const k = kranBahn(l.n - (nach ? 1 : 0));
      const anteil = nach ? (fertig ? 1 : Math.min(1, (1.25 - seit) * 2.5)) : Math.min(1, (l.zeit - l.flug) * 1.85);
      const u = anteil * anteil * (3 - 2 * anteil);
      const z0 = k.z + (nach ? (l.folge[l.n - 1] ? 4 : -4) : p.z > k.z ? 4 : -4);
      const schlag = nach ? Math.max(0, 0.29 - seit) * Math.sin(75 * seit) : 0;
      const hoehe = flug ? Math.max(0, p.y) : 0;
      cam.position.lerp(new Vector3(k.ende - 3.7 * k.d, 4.35 + hoehe * 0.77 + schlag, z0 + 8.65 * k.d), u);
      cam.lookAt(
        (1 - u) * (p.x + 3.3 * x) + u * (k.ende + (nach ? 1 : -0.7) * k.d),
        (1 - u) * (h + 1.04) + u * (1.15 + hoehe * 0.55),
        (1 - u) * (p.z + 3.3 * z) + u * z0,
      );
    } else if (l.zug) {
      const u = Math.min(1, (l.zeit - l.start) * 2);
      cam.position.lerp(new Vector3(p.x - x * 4.6, h + 3.6, p.z + x * 5.8), u);
      cam.lookAt(p.x + x * 2.2, h + 1.4, p.z);
    }
  }
  if (fertig && wasser) {
    cam.position.set(46, h + 7, 49);
    cam.lookAt(40, h + 3, 31);
  }
  cam.updateMatrixWorld();
}
