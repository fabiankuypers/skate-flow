/** src/render/skater/krone.ts: die Krone des Affenkönigs auf dem Kopf des Fahrers. Goldreif mit Bananen als Zacken, sitzt etwas schräg. */
import { BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';

/** Halbmesser des Reifs und Höhe der Zacken in m, Kopf ist 0,155 breit. */
const R = 0.098, ZACKEN = 7, HOCH = 0.085;

export function createKrone(): { readonly group: Group; dispose(): void } {
  const group = new Group(), weg: { dispose(): void }[] = [];
  group.name = 'krone';
  const stoff = (name: string, color: string, roughness: number, metalness: number): MeshStandardMaterial => {
    const m = new MeshStandardMaterial({ name: `krone:${name}`, color, roughness, metalness, emissive: color, emissiveIntensity: 0.12 });
    weg.push(m);
    return m;
  };
  const gold = stoff('gold', '#f0a81c', 0.28, 0.75), gelb = stoff('banane', '#ffd21f', 0.5, 0), braun = stoff('stiel', '#5d4a16', 0.8, 0), rot = stoff('stein', '#ff3f7a', 0.25, 0.1);
  gold.side = DoubleSide;
  const dazu = (g: BufferGeometry, m: MeshStandardMaterial): Mesh => {
    weg.push(g);
    const e = new Mesh(g, m);
    e.castShadow = true;
    group.add(e);
    return e;
  };
  dazu(new CylinderGeometry(R * 1.04, R, 0.034, 32, 1, true), gold);
  for (const y of [-0.017, 0.017]) { const e = dazu(new TorusGeometry(R * (y > 0 ? 1.04 : 1), 0.0045, 8, 40), gold); e.rotation.x = Math.PI / 2; e.position.y = y; }
  for (let i = 0; i < ZACKEN; i++) {
    const a = (i / ZACKEN) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), p = (r: number, y: number): Vector3 => new Vector3(s * r, y, c * r);
    // Banane: gebogen nach außen, Spitze braun
    dazu(new TubeGeometry(new QuadraticBezierCurve3(p(R * 1.02, 0.012), p(R * 1.42, HOCH * 0.55), p(R * 1.12, HOCH)), 10, 0.0125, 8), gelb);
    dazu(new SphereGeometry(0.0125, 8, 6), braun).position.copy(p(R * 1.12, HOCH));
    const b = a + Math.PI / ZACKEN;
    dazu(new SphereGeometry(0.0095, 10, 8), rot).position.set(Math.sin(b) * R * 1.05, 0, Math.cos(b) * R * 1.05);
  }
  return { group, dispose: () => { for (const e of weg) e.dispose(); } };
}
