import { Group, Mesh, RingGeometry, TorusGeometry, Vector3 } from 'three';
import { Form, gelb, mint } from '../modelle';
import { takt } from '../gaenger';
import { messing, wein, gastLaeufer, torte } from './figuren';
import { stern, kulisse, farben } from './requisiten';
import { kreis, type Zeichnen } from './saalbild';
import { buehnenstoff } from './stoff';
import { akt, krater, sternOrt, woge } from './buehne';
import { kellner, lift, liftY, maestro, tuer, vorhaenge } from './konditorei';

export function szeneBild(g: Group): Zeichnen {
  const himmel = farben.map((_, i) => {
    const a = kulisse(i);
    g.add(a);
    return a;
  });
  const scheibe = new RingGeometry(0, 20, 120, 60).rotateX(-Math.PI / 2);
  const stoff = buehnenstoff();
  const boden = new Mesh(scheibe, stoff);
  const vertex = scheibe.attributes.position;
  boden.position.set(112, 5.087, 34);
  g.add(boden);
  const orte = krater.map((c) => {
    const a = new Form();
    a.teil(new TorusGeometry(4, 0.48, 8, 36).rotateX(Math.PI / 2), '#8474ab', 0, 0, 0);
    const o = a.bau(),
      licht = kreis(mint, 3.8),
      splitter = stern();
    o.add(licht, splitter);
    licht.position.y = 0.36;
    splitter.position.y = 2.6;
    splitter.scale.setScalar(1.46);
    o.position.set(c.x, 5.2, c.z);
    g.add(o);
    return { o, licht, splitter };
  });
  const preis = stern(),
    licht = kreis(gelb, 2.7),
    wirbel = kreis(mint, 11);
  g.add(preis, licht, wirbel);
  return (l, p, t, ende, alarm) => {
    const b = l.buehne;
    stoff.akt.value = ende ? 4 : akt(l);
    for (let j = 0; j < vertex.count; j++) vertex.setY(j, akt(l) < 2 ? woge(l, 112 + vertex.getX(j), 34 + vertex.getZ(j)) : 0);
    vertex.needsUpdate = true;
    scheibe.computeVertexNormals();
    himmel.forEach((o, i) => {
      const u = Math.min(1, Math.max(0, (t - b.seit) * 2)),
        auf = i === akt(l);
      o.visible = !!ende || auf || (i === akt(l) - 1 && u < 1) || (!!alarm && i === 0);
      const a = ende ? (i * Math.PI) / 2 : Math.PI / 2;
      o.rotation.set(0, -a, (Math.PI / 2) * (ende ? Math.min(1, ende * 1.35) : auf ? 1 - u : u), 'YXZ');
      o.position.set(112 - 21 * Math.cos(a), 6, 34 - 21 * Math.sin(a));
      o.scale.setScalar(1.47);
      if (alarm && i === 0) {
        o.position.set(p.x, p.y + 0.2, p.z);
        o.rotation.set(0, Math.PI * 0.5, 0);
        o.scale.setScalar(0.42);
      }
    });
    orte.forEach(({ o, licht, splitter }, i) => {
      o.visible = akt(l) === 2;
      licht.visible = splitter.visible = false;
      splitter.rotation.set(t * 1.6, Math.PI / 2, 0, 'YXZ');
      splitter.position.y = 2.3 + 0.38 * Math.cos(4 * t + i);
    });
    const z = sternOrt(l);
    preis.position.copy(z);
    preis.position.y += 0.36 * Math.sin(5 * t);
    preis.rotation.set(t * 1.5, Math.PI / 2 + 0.5 * Math.sin(t), 0, 'YXZ');
    preis.scale.setScalar(ende ? 3.5 : 1.85);
    preis.visible = !alarm;
    licht.position.set(z.x, 5.16 + woge(l, z.x, z.z) * Number(akt(l) < 2), z.z);
    licht.visible = preis.visible;
    wirbel.visible = akt(l) === 3;
    wirbel.position.set(112, 5.14, 34);
    wirbel.scale.setScalar(1);
  };
}
export function torteBild(g: Group): Zeichnen {
  const ebenen = torte(),
    stapel = new Group(),
    kerze = new Form(),
    feuer = new Form();
  for (let j = 0; j < 5; j++) {
    const a = j * 1.257,
      x = Math.sin(a) * 0.37,
      z = Math.cos(a) * 0.37;
    kerze.stab(mint, [x, 0, z], [x, 0.55, z], 0.05);
    feuer.kugel(gelb, x, 0.69, z, 0.1, 0.23, 0.1, true);
  }
  const flamme = feuer.bau(),
    docht = kerze.bau();
  docht.add(flamme);
  stapel.add(...ebenen, docht);
  const f = new Form();
  f.stab(messing, [48, 10, 69], [48, 19, 69], 0.31);
  for (let i = 0; i < 4; i++) f.stab(gelb, [46.8 + 0.8 * i, 18, 69], [46.8 + 0.8 * i, 22, 69], 0.18, true);
  f.box(gelb, 48, 18, 69, 2.75, 0.9, 0.4, 0.19, true);
  for (const { x, z, breite } of vorhaenge) {
    const y = x === 43 ? 10 : 5;
    for (let j = 0; j < breite; j++) {
      f.box(j % 2 ? wein : '#690d31', x - breite / 2 + j + 0.5, y + 7.7, z, 1.08, 5, 0.9, 0.2);
      f.kugel(messing, x - breite / 2 + j + 0.5, y + 5.23, z, 0.59, 0.22, 0.52);
    }
  }
  const tuerblatt = new Form();
  tuerblatt.box(wein, 0, 2, 0, 6, 4, 0.34, 0.12);
  tuerblatt.box(messing, 0, 2.5, 0, 5.4, 1.21, 0.38, 0.09);
  const blatt = [tuerblatt.bau(), tuerblatt.bau()];
  const leute = Array.from({ length: 4 }, (_, i) => gastLaeufer(false, i * 0.23)),
    uhr = takt();
  const hub = kreis(mint, 4.2);
  g.add(stapel, f.bau(), ...leute.map((v) => v.o), ...blatt, hub);
  const ziel = new Vector3(maestro.x, 12.76, maestro.z);
  return (l, p, t, ende, alarm) => {
    stapel.position.set(p.x, p.y + 1.83, p.z);
    if (ende) stapel.position.lerp(ziel, Math.min(1, ende * 1.64));
    stapel.position.y += Math.sin(Math.min(1, ende * 1.64) * Math.PI) * 3 - alarm * 2.88;
    stapel.rotation.set(0, -Math.atan2(l.blick.z, l.blick.x), 0, 'YXZ');
    stapel.rotation.x = l.kipp + ende * 2.15;
    stapel.scale.setScalar(alarm ? 1.52 : 1);
    ebenen.forEach((o, i) => {
      o.visible = i < l.stock || !!alarm;
      o.position.set(0, i * 0.47, Math.sin(l.kipp) * i * 0.12);
    });
    docht.position.y = l.stock * 0.47;
    flamme.visible = !ende;
    flamme.scale.y = 1 + 0.14 * Math.sin(t * 21);
    const dt = uhr(t);
    leute.forEach((o, i) => o.zu(kellner(i, t), dt));
    blatt.forEach((o, i) => o.position.set(43 + (i ? 1 : -1) * (3 + tuer(l.zeit)), 10, 80));
    hub.position.set(lift.x, l.kueche.fahrt < 0 ? 5.08 : liftY(l) + 0.08, lift.z);
  };
}
