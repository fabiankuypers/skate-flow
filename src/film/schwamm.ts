import { Group, Mesh, MeshStandardMaterial, TorusGeometry, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { block } from './kurier';

export function schwamm(): Group {
  const g = new Group(),
    gelb = new MeshStandardMaterial({ color: '#ffdc08', emissive: '#684100', roughness: 1 });
  g.add(new Mesh(new RoundedBoxGeometry(0.26, 0.16, 0.09, 3, 0.025), gelb));
  const poren = new MeshStandardMaterial({ color: '#cd8006' }),
    form = new SphereGeometry(0.008, 6, 4);
  for (let i = 0; i < 18; i++) {
    const p = new Mesh(form, poren);
    p.position.set(Math.sin(39 * i) * 0.103, Math.cos(14 * i) * 0.058, 0.04);
    g.add(p);
  }
  const band = new Mesh(new TorusGeometry(0.058, 0.009, 8, 32), new MeshStandardMaterial({ color: '#fff8ca' }));
  band.position.y = 0.107;
  g.add(band);
  return g;
}

export function mast(): Group {
  const m = new Group();
  const stab = block('#e7ecec', 0.085, 2.4, 0.085);
  stab.position.y = 1.2;
  m.add(stab);
  const h = block('#e26520', 0.045, 0.045, 0.27);
  h.position.set(0, 1.81, 0.11);
  m.add(h);
  const knopf = block('#ffa20d', 0.055, 0.12, 0.05);
  knopf.position.set(0, 1.85, 0.24);
  m.add(knopf);
  return m;
}
