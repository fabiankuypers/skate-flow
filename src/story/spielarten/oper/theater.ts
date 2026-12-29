import {
  Group,
  InstancedMesh,
  Matrix4,
  SphereGeometry,
  Mesh,
  MeshStandardMaterial,
  RingGeometry,
  BufferAttribute,
  Color,
  TorusGeometry,
  DoubleSide,
  Vector3,
} from 'three';
import { Form, gelb, mint } from '../modelle';
import { messing, wein, gastBild, torte } from './figuren';
import { stern, kulisse, farben } from './requisiten';
import { kreis, type Zeichnen } from './saalbild';
import { akt, krater, sternOrt, woge } from './buehne';
import { kellner, lift, liftY, maestro, tuer, vorhaenge } from './konditorei';

export function szeneBild(g: Group): Zeichnen {
  const himmel = farben.map((_, i) => {
    const a = kulisse(i);
    g.add(a);
    return a;
  });
  const scheibe = new RingGeometry(0, 20, 120, 60).rotateX(-Math.PI / 2);
  const stoff = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.7, vertexColors: true });
  const boden = new Mesh(scheibe, stoff);
  const vertex = scheibe.attributes.position;
  const nuancen = new BufferAttribute(new Float32Array(vertex.count * 3), 3);
  scheibe.setAttribute('color', nuancen);
  const sand = new Color('#c8691f'),
    hell = new Color('#ffcf6e'),
    wasser = new Color('#0d3f9c'),
    welle = new Color('#38a5ea'),
    schaum = new Color('#eafcff'),
    lichtton = new Color();
  boden.position.set(112, 5.087, 34);
  g.add(boden);
  // Schaumkronen auf den Wellenkämmen, wie bei der Kulisse dahinter.
  const kronen = new InstancedMesh(
    new SphereGeometry(0.62, 10, 7),
    new MeshStandardMaterial({ color: '#f4fdff', roughness: 0.6 }),
    96,
  );
  kronen.frustumCulled = false;
  const ballen = new Matrix4();
  g.add(kronen);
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
    stoff.color.set(['#ffffff', '#ffffff', '#b9acdf', '#96edf9', '#ffe4ab'][ende ? 4 : akt(l)]);
    for (let j = 0; j < vertex.count; j++) {
      const h = akt(l) < 2 ? woge(l, 112 + vertex.getX(j), 34 + vertex.getZ(j)) : 0;
      vertex.setY(j, h);
      // Höhenstreifen machen Täler und Kämme lesbar.
      const stufe = akt(l) === 0 ? h / 1.24 : h / 1.75,
        linie = (stufe * 5) % 1 < 0.22 ? 0.82 : 1;
      if (akt(l) === 0) lichtton.copy(sand).lerp(hell, stufe).multiplyScalar(linie);
      else if (akt(l) === 1) {
        lichtton.copy(wasser).lerp(welle, stufe).multiplyScalar(linie);
        lichtton.lerp(schaum, Math.min(1, Math.max(0, (stufe - 0.82) / 0.16)));
      }
      else lichtton.set(0xffffff);
      nuancen.setXYZ(j, lichtton.r, lichtton.g, lichtton.b);
    }
    nuancen.needsUpdate = true;
    vertex.needsUpdate = true;
    scheibe.computeVertexNormals();
    kronen.visible = akt(l) === 1 && !ende && !alarm;
    if (kronen.visible) {
      const lauf = 3 * (l.zeit - b.seit),
        abstand = (2 * Math.PI) / 0.56,
        erste = Math.ceil((14 * 0.56 + lauf) / (2 * Math.PI)) * abstand - lauf / 0.56;
      for (let i = 0; i < 96; i++) {
        const z = erste + Math.floor(i / 24) * abstand,
          x = 112 + ((i % 24) - 11.5) * 1.62,
          hoch = woge(l, x, z),
          gross = hoch > 1 ? 0.75 + 0.3 * Math.sin(i * 2.4 + t * 3) : 0;
        ballen.makeScale(gross, gross * 0.55, gross).setPosition(x, 5.05 + hoch, z);
        kronen.setMatrixAt(i, ballen);
      }
      kronen.instanceMatrix.needsUpdate = true;
    }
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
  const leute = Array.from({ length: 4 }, () => gastBild(false));
  const hub = kreis(mint, 4.2);
  g.add(stapel, f.bau(), ...leute, ...blatt, hub);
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
    leute.forEach((o, i) => {
      o.position.copy(kellner(i, t));
      o.rotation.y = Math.cos(t * 1.43 + i) > 0 ? Math.PI : 0;
    });
    blatt.forEach((o, i) => o.position.set(43 + (i ? 1 : -1) * (3 + tuer(l.zeit)), 10, 80));
    hub.position.set(lift.x, l.kueche.fahrt < 0 ? 5.08 : liftY(l) + 0.08, lift.z);
  };
}
