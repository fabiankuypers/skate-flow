/** src/look/posten.ts: die sichtbaren Hydranten, Poller und Pfähle. Kräftige Farben, damit man sie aus der Fahrt erkennt. */
import { CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Vector2, type BufferGeometry } from 'three';
import type { PostDef } from '../levels/types';

interface Teil {
  readonly geo: BufferGeometry;
  readonly farbe: string;
  readonly rau?: number;
  readonly metall?: number;
  /** Lage im Pfosten, dessen Oberkante bei y = 1 liegt. */
  readonly m?: Matrix4;
}

const dreh = (p: readonly (readonly [number, number])[]): BufferGeometry => new LatheGeometry(p.map(([r, y]) => new Vector2(r, y)), 20);
const quer = (x: number, y: number, r: number, l: number, z = 0): BufferGeometry => {
  const g = new CylinderGeometry(r, r, l, 14);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
};
const laengs = (y: number, z: number, r: number, l: number): BufferGeometry => {
  const g = new CylinderGeometry(r, r, l, 14);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, z);
  return g;
};

/** Höhen in Anteilen der Pfostenhöhe, Radien in Metern. */
const TEILE: Readonly<Record<PostDef['kind'], () => readonly Teil[]>> = {
  hydrant: () => [
    { geo: dreh([[0, 0], [0.24, 0], [0.24, 0.06], [0.17, 0.09], [0.155, 0.12], [0.155, 0.62], [0.2, 0.64], [0.2, 0.69], [0.16, 0.71]]), farbe: '#d8281c', rau: 0.45 },
    { geo: dreh([[0.165, 0.7], [0.16, 0.8], [0.12, 0.9], [0.06, 0.95], [0.06, 1], [0, 1]]), farbe: '#f6c21f', rau: 0.4 },
    { geo: quer(0, 0.5, 0.075, 0.46), farbe: '#f6c21f', rau: 0.4 },
    { geo: laengs(0.46, 0.13, 0.095, 0.2), farbe: '#e9e2d2', rau: 0.5 },
  ],
  poller: () => [
    { geo: dreh([[0, 0], [0.26, 0], [0.26, 0.05], [0.15, 0.09], [0.135, 0.68], [0.24, 0.82], [0.25, 0.93], [0.18, 1], [0, 1]]), farbe: '#20262b', rau: 0.55, metall: 0.35 },
    { geo: dreh([[0.142, 0.28], [0.15, 0.29], [0.147, 0.44], [0.14, 0.45]]), farbe: '#ffc52e', rau: 0.5 },
    { geo: dreh([[0.141, 0.5], [0.149, 0.51], [0.146, 0.66], [0.139, 0.67]]), farbe: '#ff5a1f', rau: 0.5 },
  ],
  pfahl: () => [
    { geo: dreh([[0, 0], [0.17, 0], [0.155, 0.1], [0.145, 0.95], [0.12, 1], [0, 1]]), farbe: '#8a5b34', rau: 0.85 },
    { geo: dreh([[0.158, 0.66], [0.168, 0.67], [0.164, 0.78], [0.154, 0.79]]), farbe: '#18b7a6', rau: 0.6 },
    { geo: dreh([[0.155, 0.81], [0.165, 0.82], [0.161, 0.92], [0.151, 0.93]]), farbe: '#ff5a1f', rau: 0.6 },
    { geo: dreh([[0.17, 0.3], [0.2, 0.32], [0.2, 0.36], [0.17, 0.38], [0.2, 0.4], [0.2, 0.44], [0.17, 0.46]]), farbe: '#d9c08c', rau: 0.95 },
  ],
};

export function createPosten(posts: readonly PostDef[]): { readonly group: Group; dispose(): void } {
  const group = new Group();
  group.name = 'posten';
  const weg: (() => void)[] = [];
  for (const kind of ['hydrant', 'poller', 'pfahl'] as const) {
    const list = posts.filter((p) => p.kind === kind);
    if (list.length === 0) continue;
    for (const t of TEILE[kind]()) {
      const mat = new MeshStandardMaterial({ color: t.farbe, roughness: t.rau ?? 0.6, metalness: t.metall ?? 0 });
      const mesh = new InstancedMesh(t.geo, mat, list.length);
      list.forEach((p, i) => mesh.setMatrixAt(i, new Matrix4().makeScale(1, p.h, 1).setPosition(p.pos.x, p.pos.y, p.pos.z)));
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      group.add(mesh);
      weg.push(() => {
        t.geo.dispose();
        mat.dispose();
        mesh.dispose();
      });
    }
  }
  return { group, dispose: () => weg.forEach((f) => f()) };
}
