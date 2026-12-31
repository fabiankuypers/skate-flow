import { BoxGeometry, Group, Mesh, Vector3, type Object3D } from 'three';
import { DEFAULT_BOARD, type Vec3 } from '../../core/types';
import { Fahrkunst, STILE } from './mitfahrer';
import { createSkaterView } from '../../render/skater/skaterView';
import { ort, R, richtung, TAL } from '../../levels/spirale';
import { mast, schwamm } from '../../film/schwamm';
import { Form, gelb, leder, mint, weiss, rot, taxi, muetze, rad, pylone, kugel, keil, stulle } from './modelle';
import { dach, daecher, slalom, taxiSpur } from './taxi';
import { schranke, SCHRANKEN } from './kugel';
import { kunde } from './essen';
import { pins, reifen, linie, zielReifen } from './reifen';
import { rampe } from './fahne';
import { ferro, huerden } from './rennen';
import { wege, steg, stege, ende, zusatz } from './wege';
import { DECK } from '../../levels/spirale';
import type { Art } from './daten';
import type { Lage, West } from './west';

type Bild = (l: Lage, t: number, p: Vec3, dt: number, ende: number, alarm: number) => void;
function auf(art: Art) {
  const b = wege[art];
  return (o: Object3D, s: number, q = 0, h = 0) => {
    const d = b.richtung(s);
    o.position.copy(b.ort(s, q, h));
    o.rotation.set(0, -Math.atan2(d.z, d.x), Math.atan2(b.ort(s + 1).y - b.ort(s - 1).y, 2), 'YXZ');
  };
}
const stelle = auf('kugel');
function strasse(g: Group, art: Art, von: number, bis: number, breite: number, y: number, spur = (s: number) => 0) {
  const f = new Form(),
    bahn = wege[art];
  for (let s = von; s < bis; s += 1) {
    const q = spur(s),
      a = bahn.ort(s, q, y),
      b = bahn.ort(Math.min(s + 1, bis), spur(Math.min(s + 1, bis)), y);
    // Identische Randpunkte für benachbarte Segmente, auch in Steigung und Kurve.
    const platte = new BoxGeometry(1, 0.34, breite),
      pos = platte.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = Math.min(s + (pos.getX(i) > 0 ? 1 : 0), bis);
      const p = bahn.ort(x, spur(x) - pos.getZ(i), y + pos.getY(i) - 0.17 + (art === 'fahne' ? 0.018 : 0));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    platte.computeVertexNormals();
    f.teil(platte, Math.floor(s/6)%2?'#47494c':'#434548', 0, 0, 0);
    if(art!=='kugel'){
      const d=bahn.richtung(s+.5);
      const farbe=(ab:number,lang:number,breit:number,c:string)=>{
        const m=bahn.ort(s+.5,ab,y+(art==='fahne'?.028:.014));
        f.teil(new BoxGeometry(lang,.007,breit).rotateZ(Math.atan(b.y-a.y)).rotateY(-Math.atan2(d.z,d.x)),c,m.x,m.y,m.z);
      };
      if(s%6===0)farbe(0,.035,breite,'#26272a');
      for(const v of [-1,1]){
        farbe(v*(breite*.5-.7),1.03,.13,gelb);
        if(s%4!==0)farbe(v*2.9,1.02,.09,weiss);
        for(let i=0;i<5;i++)farbe(v*(.4+Math.abs(Math.sin(s*26+i*7))*(breite/2-.6)),.14+i*.07,.038,i%2?'#5d5f61':'#2f3133');
      }
    }
    if (art !== 'kugel' && s % 24 === 0 && a.y > 4 && y === 0) {
      for (const v of [-1, 1]) {
        const p = bahn.ort(s, v * (breite / 2 - 0.65));
        f.box(leder, p.x, p.y * 0.5 - 0.19, p.z, 0.8, p.y, 0.8);
        f.box(gelb, p.x, p.y - 1, p.z, 0.88, 0.44, 0.88);
      }
    }
    for (const v of [-1, 1]) {
      const p = bahn.ort(s, q + v * (breite / 2 - 0.16), y + 0.025),
        r = bahn.ort(Math.min(s + 1, bis), spur(Math.min(s + 1, bis)) + v * (breite / 2 - 0.16), y + 0.025);
      f.stab('#38edff', [p.x, p.y, p.z], [r.x, r.y, r.z], 0.065, true);
    }
    if (s % 9 === 0) {
      const d = bahn.richtung(s + 0.5);
      const linie = new BoxGeometry(1, 0.008, 0.11).rotateZ(Math.atan(b.y - a.y)).rotateY(-Math.atan2(d.z, d.x));
      f.teil(linie, weiss, (a.x + b.x) / 2, (a.y + b.y) / 2 + (art === 'fahne' ? 0.027 : 0.009), (a.z + b.z) / 2, true);
    }
  }
  g.add(f.bau());
}
function innenwege(g: Group) {
  for (const s of stege) strasse(g, 'kugel', s, s + DECK, 5.2, 0, (x) => steg(x) ?? -8.8);
}
function latte(b: number, h: number, c = rot) {
  const f = new Form();
  const n = Math.ceil(b / 0.62);
  for (let j = 0; j < n; j++) f.box(j % 2 ? weiss : c, 0, h, ((j + 0.5 - n / 2) * b) / n, 0.24, 0.4, b / n + 0.01, 0, true);
  for (const v of [-1, 1]) f.box(leder, 0, h / 2, v * (b / 2 - 0.14), 0.21, h, 0.23);
  return f.bau();
}
function serie(g: Group, n: number, bau: (i: number) => Group) {
  return Array.from({ length: n }, (_, i) => {
    const a = bau(i);
    g.add(a);
    return a;
  });
}
function pfeile(b: number, c = mint) {
  const f = new Form();
  for (const v of [-1, 1]) f.stab(c, [-0.78, 0.09, v * b], [0.25, 0.09, 0], 0.113, true);
  f.box(c, -1.23, 0.09, 0, 0.18, 0.1, b * 2, 0, true);
  return f.bau();
}
function jagd(g: Group): Bild {
  const stelle = auf('taxi'),
    pin = pylone(),
    rand = pylone(mint);
  for (const [s, q] of slalom) {
    for (const v of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const o = (j ? pin : rand).clone();
        g.add(o);
        stelle(o, s, q + v * (3.1 + j * 1.25));
      }
    const p = pfeile(1.85);
    g.add(p);
    stelle(p, s - 5, q);
  }
  const wagen = taxi(),
    ladung = stulle(),
    kiste = new Form(),
    zug = new Form();
  kiste.box(rot, 0, 1.88, 0, 1.76, 0.7, 2.1, 0.08);
  kiste.box(weiss, 0, 2.19, 0, 1.85, 0.1, 2.22, 0, true);
  zug.box(mint, -2.77, 0.62, 0, 0.17, 0.22, 2.24, 0.07, true);
  const seil = new Form();
  seil.stab(mint, [0, 0, 0], [0, 0, 1], 0.045, true);
  const haken = seil.bau(),
    gruen = pfeile(1.1);
  gruen.position.set(-2.2, 1.65, 0);
  gruen.rotation.z = 0.95;
  const paket = kiste.bau(),
    ziel = new Vector3();
  ladung.position.y = 2.23;
  paket.add(ladung);
  wagen.add(zug.bau(), gruen);
  const gurte = new Form();
  for (const z of [-1, 1]) gurte.stab(mint, [0, 0.26, 0.18 * z], [0, 1.56, 0.94 * z], 0.031, true);
  const segel = gurte.bau();
  paket.add(segel);
  g.add(wagen, paket, haken);
  return (l, t, p, __, ende, alarm) => {
    stelle(wagen, l.auto + alarm * 12, taxiSpur(l.auto));
    gruen.visible = l.s >= 326 && !ende;
    haken.visible = !alarm && l.halt > 0 && l.s < 326;
    if (haken.visible) {
      haken.position.copy(p);
      haken.position.y += 0.76;
      ziel.set(-2.77, 0.62, 0).applyQuaternion(wagen.quaternion).add(wagen.position);
      haken.lookAt(ziel);
      haken.scale.z = ziel.distanceTo(haken.position);
    }
    segel.visible = ende >= 0.18;
    paket.position.copy(wagen.position);
    paket.rotation.copy(wagen.rotation);
    if (ende) {
      paket.position.lerp(ziel.copy(p), Math.min(1, ende * 5));
      paket.position.y += 0.85 + Math.sin(ende * 4) * 0.26;
    }
    ladung.position.y = 2.25 + Math.sin(t * 4) * 0.1 + alarm * 5;
    ladung.rotation.y = ende * 3 + alarm * 9;
  };
}
function laufsteg(g: Group): Bild {
  const stelle = auf('daecher');
  strasse(g, 'daecher', -7, 254, 15, 0);
  strasse(g, 'daecher', 95, 151, 12, 1.5);
  const a = taxi(true);
  const reihe = serie(g, daecher.length, (i) => {
    const f = dach(i, 0),
      o = a.clone();
    o.scale.set(f.lang / 6.25, 1, f.breit / 1.98);
    const p = pfeile(1.45, i > 8 ? gelb : mint);
    p.position.set(4.8, 1.55, 0);
    o.add(p);
    if (f.typ === 'bus') {
      const band = new Form();
      band.box('#fe4091', -1, 1.56, 0, 6, 0.05, 2.4, 0, true);
      o.add(band.bau());
    }
    return o;
  });
  const warn = serie(g, daecher.length, () => {
    const f = new Form();
    for (const v of [-1, 1]) f.kugel(rot, 0, 0, 2 * v, 0.34, 0.34, 0.34, true);
    return f.bau();
  });
  const quer=serie(g,2,()=>taxi());
  const noten = serie(g, 8, (i) => {
    const f = new Form(),
      c = i % 2 ? mint : gelb;
    f.kugel(c, 0, 0, 0, 0.24, 0.18, 0.2, true);
    f.box(c, 0.16, 0.38, 0, 0.09, 0.8, 0.09, 0, true);
    f.box(c, 0.34, 0.76, 0, 0.42, 0.15, 0.12, 0, true);
    return f.bau();
  });
  return (l, t, p, __, _ende, alarm) => {
    const u = t - l.treffer;
    quer.forEach((o,i)=>{
      const x=117+21*i;
      o.visible=Math.abs(l.s-x)<22;
      stelle(o,x,(i?1:-1)*Math.max(-8,Math.min(8,(x-l.s-8)*.72)),1.52);
      o.rotation.y+=i?-Math.PI/2:Math.PI/2;
    });
    noten.forEach((o, i) => {
      o.visible = l.halt > 0 && u < 1.3 && i < (l.halt > 8 ? 8 : 2);
      o.position.copy(p);
      o.position.x += Math.cos(i * 2.4) * (1.6 + u * 2);
      o.position.z += Math.sin(i * 2.4) * (1.6 + u * 2);
      o.position.y += 1.3 + u * (2 + (i % 3));
      o.rotation.y = t * 4 + i;
    });
    reihe.forEach((o, i) => {
      const a = dach(i, t);
      o.visible = a.typ !== 'kurve' && i >= l.halt - 2 && i <= l.halt + 6;
      stelle(o, a.s + (i > l.halt ? 1 : -1) * Math.min(alarm * 15, 3.8), a.q, a.h - 1.5);
      warn[i].visible = o.visible && alarm > 0 && Math.sin(alarm * 12 + i) > -0.35;
      stelle(warn[i], a.s, a.q, a.h + 0.42);
      o.rotation.x = Math.sin(alarm * 16) * 0.21;
      if (i === l.halt) o.position.y += Math.sin(Math.min(0.4, t - l.treffer) * Math.PI * 5) * 0.11;
    });
  };
}
function disco(g: Group): Bild {
  innenwege(g);
  const ball = kugel(),
    pin = pylone();
  const arme = serie(g, SCHRANKEN, () => {
    const o = latte(12.9, 0.48);
    for (const v of [-1, 1]) {
      const p = pin.clone();
      p.position.z = v * 5.7;
      o.add(p);
    }
    return o;
  });
  const linien = serie(g, 8, () => pfeile(2.2));
  const wasser = serie(g, 144, (i) => {
    const f = new Form();
    f.kugel([mint, weiss, '#47ceff'][i % 3], 0, 0, 0, 0.13, i % 3 ? 0.18 : 0.61, 0.13, true);
    return f.bau();
  });
  g.add(ball);
  return (l, t, p, __, ende, alarm) => {
    const u = Math.min(1, ende / 0.89);
    stelle(ball, l.ball, Math.max(0, 1 - t) * 2.25, 1.55);
    if (alarm) {
      const d = wege.kugel.richtung(l.s),
        s = Math.max(0, alarm - 0.24) * 13;
      ball.position.lerp(new Vector3(p.x + s * d.x, p.y + 1.55, p.z + s * d.z), Math.min(1, alarm * 5));
    }
    ball.position.lerp(new Vector3(99, .53, 48), u);
    ball.position.y += Math.sin(Math.PI * u) * 3.7;
    ball.rotation.z = -l.ball / 1.55 - ende * 16;
    ball.rotation.x = t * 3;
    arme.forEach((o, i) => {
      const s = schranke(i),
        j = Math.max(0, (l.ball - s + 2) / 11);
      o.visible = j < 1.4;
      stelle(o, s + j * 5, j * 7, Math.max(0, 11 * j - 7 * j * j));
      o.rotation.x = j * 9;
      stelle(linien[i]!, s - 5.8);
    });
    wasser.forEach((o, i) => {
      const j = ende - 0.78 - (i % 4) * 0.026;
      o.visible = j > 0;
      o.position.set(99 + Math.sin(i * 12) * j * (9+i%22), 0.45 + j * (12 + (i % 9) - 16 * j), 48 + Math.cos(i * 12) * j * (9+i%22));
      o.rotation.z = j * i;
    });
  };
}
function hunger(g: Group): Bild {
  const stelle = auf('essen');
  const wagen = serie(g, 8, (i) => {
      const a = kunde(i, 0);
      return taxi(false, Math.sign(a.q) * a.richtung);
    }),
    brot = stulle(),
    pfeil = serie(g, 8, () => pfeile(1.6));
  g.add(brot);
  return (l, t, p, __, ende, alarm) => {
    const u = (t - l.treffer) / 0.43;
    wagen.forEach((o, i) => {
      const a = kunde(i, t),
        tanzt = i === l.halt - 1 && u < 4;
      stelle(o, a.s, a.q, tanzt ? Math.abs(Math.sin(u * 5)) * 1.12 : 0);
      if (a.richtung < 0) o.rotation.y += Math.PI;
      const gast = o.getObjectByName('gast')!;
      gast.position.y = a.art === 'dach' ? 0.75 : 0;
      if (a.art === 'dach') gast.position.z = -Math.sign(a.q) * a.richtung * 1.12;
      stelle(pfeil[i], a.s - 4.6, a.q * 0.7);
      pfeil[i].visible = i >= l.halt;
      if (alarm && l.halt === i) gast.rotation.x = alarm * 1.4;
      if (tanzt || alarm) {
        o.rotation.x = Math.sin((alarm || u) * 6) * 0.52;
        o.rotation.z += Math.sin((alarm || u) * 7) * 0.21;
      }
    });
    if (alarm) {
      const k = kunde(l.halt, t);
      brot.visible = true;
      stelle(brot, k.s, k.q * 0.68, 1.6);
      brot.position.lerp(new Vector3(p.x, p.y + 1.46, p.z), Math.min(1, alarm * 3));
      brot.position.y += Math.sin(Math.min(1, alarm * 3) * Math.PI) * 1.6;
      brot.rotation.z += alarm * 11;
      brot.scale.setScalar(0.75);
      return;
    }
    brot.visible = u < 1 && l.halt > 0;
    if (brot.visible) {
      const k = kunde(l.halt - 1, t);
      brot.position.copy(l.wurf).lerp(new Vector3().copy(wege.essen.ort(k.s, k.q * 0.55, 1.6)), u);
      brot.position.y += 1 + Math.sin(u * Math.PI) * 1.3;
      brot.scale.setScalar(0.42);
      brot.rotation.set(0, t * 8, u * 6);
    }
  };
}
function kegelbahn(g: Group): Bild {
  const stelle = auf('reifen');
  const rin = new Form();
  for (const v of [-1, 1]) {
    rin.box(leder, 61, 0.05, v * 7.75, 119, 0.1, 1.1);
    rin.box(mint, 61, 0.17, v * 8.15, 119, 0.13, 0.12, 0, true);
  }
  rin.box(rot, linie, 0.1, 0, 0.4, 0.19, 14.4, 0, true);
  const bande = rin.bau(),
    rampe = keil();
  g.add(bande, rampe);
  stelle(bande, 0);
  stelle(rampe, 93, zielReifen(2).q);
  const r = rad(),
    pin = pylone(),
    kegel = serie(g, 30, () => pin.clone());
  // Kein grüner Sprungpfeil: In diesen Reifen fährt man hinein. Ein Ring am Boden zeigt die Stelle.
  const ring = new Form();
  for (let i = 0; i < 20; i++) ring.box(gelb, Math.cos((i * Math.PI) / 10) * 1.7, 0.05, Math.sin((i * Math.PI) / 10) * 1.7, 0.34, 0.06, 0.34, 0, true);
  const marke = ring.bau();
  // Die Kontur der entfernten Pylonen ist schon vom Anlauf aus lesbar.
  const tor = new Form();
  for (const v of [-1, 1]) {
    tor.box(leder, 0, 3.8, v * 4.6, 0.38, 7.6, 0.38);
    tor.box(gelb, 0, 3.8, v * 4.6, 0.42, 4, 0.42);
    tor.stab(mint, [-0.3, 7.6, v * 4.6], [-0.3, 6.1, v * 0.5], 0.15, true);
  }
  tor.box(leder, 0, 7.6, 0, 0.4, 0.45, 9.5);
  const anzeige = tor.bau();
  g.add(r, marke, anzeige);
  return (l, t, _p, _dt, _ende, alarm) => {
    const w = reifen(l);
    rampe.visible = l.halt >= 2;
    stelle(anzeige, 112, zielReifen(Math.min(l.halt, 2)).q);
    // Bei zu wenig Schwung prallt der Reifen hoch und kippt auf die Seite.
    const kipp = Math.min(1, alarm * 3);
    stelle(r, w.s + kipp * 3, w.q, w.h + 1.62 + Math.sin(kipp * Math.PI) * 1.8 - kipp);
    r.rotation.x = (kipp * Math.PI) / 2;
    r.rotation.z = -w.s / 1.51;
    stelle(marke, w.s, w.q);
    marke.visible = !l.rad;
    kegel.forEach((o) => (o.visible = false));
    pins(Math.min(l.halt, 2)).forEach(({ s, q, h }, i) => {
      const u = l.pins[i] ? t - l.pins[i]! : 0,
        o = kegel[i]!;
      stelle(o, s + u * 5, q + u * (i % 2 ? 5 : -5), Math.max(0, h + u * (9 + (i % 3) - 9 * u)));
      o.rotation.x += u * (i % 2 ? 8 : -9) + Math.sin(alarm * 15) * (i % 2 ? 0.42 : -0.42);
      o.visible = u < 1.3;
    });
  };
}
function berg(g: Group): Bild {
  const stelle = auf('fahne');
  strasse(g, 'fahne', 0, 364, 12.8, 0);
  const lifte = serie(g, 8, () => {
    const f = new Form();
    f.box('#39bdff', 0, 0, 0, 7, 0.28, 4.4, 0, true);
    return f.bau();
  });
  const absprung = pfeile(2.5);
  stelle(absprung, ende.fahne - 4.25);
  g.add(absprung);
  const auto = taxi(),
    r = keil();
  r.rotation.y = Math.PI;
  r.position.x = 1.6;
  auto.add(r);
  const stoss = new Form();
  for (const v of [-1, 1]) {
    stoss.box(gelb, 0, 0.68, v * 2, 5.3, 0.54, 0.36, 0.15);
    stoss.box(weiss, 2.6, 0.72, v * 2, 0.18, 0.3, 0.34, 0.06, true);
    stoss.box(leder, 0.3, 0.69, v * 2.18, 4.4, 0.15, 0.035);
  }
  auto.add(stoss.bau());
  const wagen = serie(g, 8, (i) => {
    const o = auto.clone(),
      v = i % 2 ? 1 : -1;
    const kopf = new Form();
    kopf.kugel(i % 2 ? '#ff8b27' : gelb, 0, 1.22, 0, 0.46, 0.58, 0.4);
    kopf.kugel('#c07240', 0, 1.94, 0, 0.34, 0.39, 0.33);
    for (const z of [-0.135, 0.135]) {
      kopf.kugel(weiss, 0.31, 1.98, z, 0.05, 0.101, 0.079);
      kopf.kugel(leder, 0.35, 1.97, z, 0.025, 0.054, 0.04);
      kopf.stab(leder, [0.35, 2.06, z * 0.5], [0.32, 2.15, 1.7 * z], 0.034);
    }
    kopf.kugel(leder, 0.306, 1.77, 0, 0.05, 0.083, 0.115);
    kopf.stab(gelb, [0, 1.22, v * 0.24], [0.24, 1.8, v * 0.69], 0.14);
    kopf.kugel('#c07240', 0.24, 1.91, v * 0.69, 0.172);
    const hut = muetze(i % 2);
    hut.rotation.y = (v * Math.PI) / 2;
    hut.position.y = 1.77;
    hut.scale.setScalar(2.33);
    const fahrer = kopf.bau();
    fahrer.add(hut);
    fahrer.name = 'ferro';
    fahrer.position.set(0.5, 0.03, v * 2.08);
    o.add(fahrer);
    const ruf = new Form();
    for (const d of [-1, 0, 1]) ruf.stab(d ? gelb : rot, [0, 2.89, d * 0.26], [0, 3.55, d * 0.65], 0.086, true);
    const striche = ruf.bau();
    striche.name = 'ruf';
    fahrer.add(striche);
    return o;
  });
  const haken = mast(),
    f = schwamm();
  haken.scale.setScalar(1.6);
  f.scale.setScalar(4.5);
  stelle(haken, ende.fahne + 2);
  g.add(haken, f);
  return (l, t, _p, _, ende, alarm) => {
    wagen.forEach((o, i) => {
      const a = rampe(i, l.s);
      lifte[i].visible = a.lift;
      stelle(lifte[i], a.s - 1.5, -a.q, 1);
      lifte[i].rotation.z += 0.26;
      stelle(o, a.s - alarm * 9, a.q + Math.sign(a.q) * Math.min(3, alarm * 10));
      o.rotation.y += Math.PI;
      o.rotation.z *= -1;
      const fahrer = o.getObjectByName('ferro')!;
      const ruft = l.s > a.s - 24 && l.s < a.s + 3;
      fahrer.rotation.z = ruft ? Math.sin(t * 13) * 0.11 : 0;
      fahrer.getObjectByName('ruf')!.visible = ruft;
    });
    stelle(f, 350, -1.2, 3.55 + Math.min(1, ende) * 2);
    f.rotation.y += Math.PI / 2;
    f.scale.setScalar(ende ? 4.5 : 2.8 + 0.3 * Math.sin(t * 6));
  };
}
function finale(g: Group, weg: (fn: () => void) => void, sub: Object3D): Bild {
  innenwege(g);
  for (const s of huerden) {
    const o = latte(12, 0.53),
      p = pfeile(2.5);
    g.add(o, p);
    stelle(o, s);
    stelle(p, s - 5.8);
  }
  const brueder = [0, 1].map((i) => {
    const fahrer = createSkaterView({ ...DEFAULT_BOARD, deckGraphic: 3 + i }, false, i ? '#ffb300' : '#ffdf17');
    const hut = muetze(i),
      kopf = fahrer.loeser.knochen.head;
    kopf.add(hut);
    g.add(fahrer.group);
    weg(() => {
      g.add(hut);
      fahrer.group.removeFromParent();
      fahrer.dispose();
    });
    return { fahrer, hut, kopf, kunst: new Fahrkunst({ ...STILE.ferro, seed: 37 + 20 * i }, 'westside'), s: 0, v: 13 };
  });
  const tor = new Form();
  tor.box(rot, 0, 0, 6, 0.25, 0.35, 12);
  for (let i = 0; i < 12; i++) tor.box(weiss, 0, 0, i + 0.26, 0.27, 0.39, 0.45, 0, true);
  const sperre = tor.bau();
  g.add(sperre);
  const ziel = new Form();
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 3; j++) ziel.box((i + j) % 2 ? leder : weiss, j * 0.52, 0.06, i * 0.52 - 6, 0.53, 0.04, 0.53);
  const linie = ziel.bau();
  g.add(linie);
  stelle(linie, TAL - 4);
  return (l, t, p, dt, ende, alarm) => {
    stelle(sperre, TAL, -6, 1);
    sperre.visible = !!l.runde;
    sperre.rotation.x = -Math.min(1, Math.max(0, (l.s - TAL + 23) / 18) + ende) * (l.muetzen.every(Boolean) ? 1 : 0) * 1.57;
    brueder.forEach((bruder, i) => {
      const { fahrer, hut, kopf, kunst } = bruder;
      const f = ferro(l, i),
        pos = ort(f.s, f.q),
        dir = richtung(f.s);
      if (dt > 0) bruder.v += (Math.min(24, Math.max(5, (f.s - bruder.s) / dt)) - bruder.v) * (1 - Math.exp(-dt * 6));
      bruder.s = f.s;
      // Über jede Schranke springen sie so, dass der höchste Punkt genau darüber liegt.
      const huerde = huerden.find((h) => h > f.s + 0.2),
        absprung = huerde === undefined ? Infinity : Math.max(0, (huerde - f.s) / bruder.v - 0.28);
      fahrer.update(kunst.schritt({ ort: pos, dir, absprung }, dt), dt);
      const ab = l.muetzen[i]!;
      if (alarm) {
        if (hut.parent !== g) g.attach(hut);
        hut.position.copy(p);
        hut.position.y += 1.4 + Math.sin(alarm * 6) * 1.35;
        hut.position.x += (i ? 1 : -1) * alarm * 5;
        hut.rotation.set(i, alarm * 16, alarm * 9);
        hut.scale.setScalar(2.1);
      } else if (ab) {
        const u = Math.min(1, (t - ab) * 2);
        if (u < 1) {
          if (hut.parent !== g) g.attach(hut);
          hut.position.copy(pos).lerp(new Vector3().copy(p), u);
          hut.position.y += 1.75 + i * 0.26 + Math.sin(u * Math.PI) * 1.45;
          hut.rotation.set(0, -l.s / R, u * Math.PI * 2);
        } else {
          if (hut.parent !== sub) sub.add(hut);
          hut.scale.setScalar(1.15);
          hut.position.set(0, 0.15 * i, 0);
          hut.rotation.set(0, 0, i ? 0.18 : 0);
        }
      } else {
        if (hut.parent !== kopf) kopf.add(hut);
        hut.position.set(0, 0, 0);
        hut.rotation.set(0, 0, i ? 0.23 : -0.12);
        hut.scale.setScalar(l.runde ? 1.13 : 1.06);
      }
    });
  };
}
const bilder = { taxi: jagd, daecher: laufsteg, kugel: disco, essen: hunger, reifen: kegelbahn, fahne: berg, rennen: finale };
export class SpielBild {
  readonly group = new Group();
  private readonly sub: Object3D;
  constructor(sub: Object3D) {
    this.sub = sub;
  }
  private art?: Art;
  private bild?: Bild;
  private ende = 0;
  private alarm = 0;
  private weg: (() => void)[] = [];
  private funken: Group[] = [];
  private von = new Vector3();
  private zuletzt = -1;
  update(w: West, p: Vec3, dt: number, fertig: boolean) {
    if (w.art !== this.art) {
      this.dispose();
      this.art = w.art;
      if (w.art === 'daecher' || w.art === 'essen') {
        const f = new Form();
        for (const rail of zusatz[w.art])
          for (const { a, b } of rail.segments) {
            f.stab(mint, [a.x, a.y, a.z], [b.x, b.y, b.z], 0.066, true);
            for (const p of [a, b]) f.stab(leder, [p.x, p.y - 0.56, p.z], [p.x, p.y, p.z], 0.075);
          }
        this.group.add(f.bau());
      }
      this.bild = bilder[w.art](this.group, (f) => this.weg.push(f), this.sub);
      this.funken = serie(this.group, 28, (i) => {
        const f = new Form();
        f.box([mint, gelb, rot, weiss][i % 4]!, 0, 0, 0, 0.08, 0.28, 0.09, 0, true);
        return f.bau();
      });
    }
    this.ende = fertig ? this.ende + dt : 0;
    const l = w.unfall ?? w.l;
    this.alarm = w.unfall ? this.alarm + dt : 0;
    const t = l.zeit + this.ende + this.alarm;
    this.bild!(l, t, p, dt, this.ende, this.alarm);
    const an = fertig || w.unfall ? l.zeit : l.treffer,
      u = t - an;
    if (an !== this.zuletzt) {
      this.von.copy(p);
      this.zuletzt = an;
    }
    this.funken.forEach((o, i) => {
      o.visible = !w.unfall && u < 0.85;
      if (!o.visible) return;
      o.position.copy(this.von);
      o.position.y += 0.8 + u * (5 + (i % 6) - u * 11);
      o.position.x += Math.cos(i * 2.4) * u * 6;
      o.position.z += Math.sin(i * 2.4) * u * 6;
      o.rotation.set(i * u, i, u * 9);
      o.scale.setScalar((1 - u) * 0.74);
    });
  }
  dispose() {
    for (const f of this.weg.splice(0)) f();
    this.group.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.group.clear();
    this.art = undefined;
  }
}
