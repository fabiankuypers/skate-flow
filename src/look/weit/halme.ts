/**
 * src/look/weit/halme.ts: echte Halme auf allen Rasenflächen nahe der Kamera. Die Halme tragen denselben Stoff wie der Rasen darunter
 * (Farbe am selben Ort), unten dunkel, zur Spitze hell. Felder von 9 m Kante, weit weg abgeschaltet, dazwischen wachsen sie weich ein.
 */
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type Camera, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import type { Boden } from '../kontakt';
import { rng } from '../noise';
import { LOOK } from '../shared';

const FELD = 9, DICHTE = 30, HOECHSTENS = 170_000, WEITE = 21;
const HOCH = new Vector3(0, 1, 0);

/** Wuchs an einer Stelle: 0 = kurz getreten, 1 = hohes Büschel. Flecken von einem halben bis anderthalb Metern, darüber lange Züge. */
const wuchs = (x: number, z: number): number => { const a = Math.sin(x * 2.1 + 1.4 * Math.sin(z * 1.3 + 0.7)) * Math.sin(z * 2.6 + 1.2 * Math.sin(x * 1.1)), b = Math.sin(x * 0.41 + 0.9 * Math.sin(z * 0.23)) * Math.sin(z * 0.37 + 2.1); return Math.max(0, Math.min(1, 0.5 + 0.36 * a + 0.28 * b)); };

/** Ein Büschel: neun Halme, jeder zwei Stücke hoch und leicht geknickt, von beiden Seiten sichtbar. */
function bueschel(seed: number): BufferGeometry {
  const r = rng(seed), pos: number[] = [], nrm: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.283, d = 0.19 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d, w = r() * 6.283, b = 0.004 + r() * 0.003, h = 0.035 + r() * 0.05, kx = Math.cos(w + 1.57), kz = Math.sin(w + 1.57), bx = Math.cos(w) * b, bz = Math.sin(w) * b, n0 = h * (0.15 + r() * 0.2), n1 = h * (0.45 + r() * 0.6), t = 0.85 + r() * 0.4, o = pos.length / 3;
    const punkt = (px: number, py: number, pz: number, hell: number, warm: number): void => { pos.push(px, py, pz); nrm.push(kx * 0.28, 0.96, kz * 0.28); uv.push(0, 0); col.push(hell * t * (1 + warm), hell * t, hell * t * (1 - warm)); };
    punkt(x - bx, -0.01, z - bz, 0.42, 0); punkt(x + bx, -0.01, z + bz, 0.42, 0);
    punkt(x + kx * n0 - bx * 0.8, h * 0.58, z + kz * n0 - bz * 0.8, 1.05, 0.02); punkt(x + kx * n0 + bx * 0.8, h * 0.58, z + kz * n0 + bz * 0.8, 1.05, 0.02);
    punkt(x + kx * n1, h, z + kz * n1, 1.6, 0.1);
    for (const [p, q, s] of [[0, 1, 3], [0, 3, 2], [2, 3, 4]] as const) idx.push(o + p, o + q, o + s, o + p, o + s, o + q);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
  return g;
}

/** Rasenstoff, dessen Punkte im Wind schwanken, vor dem Brett flach liegen und in der Ferne im Boden verschwinden. */
function halmStoff(rasen: MeshStandardMaterial): MeshStandardMaterial {
  const m = rasen.clone();
  m.name = `${rasen.name}:halme`;
  m.onBeforeCompile = (s, gl) => {
    rasen.onBeforeCompile(s, gl);
    s.uniforms.halmFigur = LOOK.lookFigur; s.uniforms.halmZeit = LOOK.lookTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 halmFigur;\nuniform float halmZeit;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
    {
      vec3 o = instanceMatrix[ 3 ].xyz;
      float da = 1.0 - smoothstep( ${(WEITE * 0.55).toFixed(1)}, ${WEITE.toFixed(1)}, distance( o.xz, cameraPosition.xz ) );
      float platt = halmFigur.w * ( 1.0 - smoothstep( 0.18, 0.5, distance( o.xz, halmFigur.xz ) ) ) * step( abs( o.y - halmFigur.y ), 0.4 );
      transformed.y = transformed.y * da * ( 1.0 - 0.85 * platt ) - 0.02 * ( 1.0 - da );
      transformed.xz += position.y * 0.22 * vec2( sin( halmZeit * 1.9 + o.x * 0.7 + o.z * 0.4 ), sin( halmZeit * 1.4 + o.z * 0.8 ) );
    }`);
  };
  m.customProgramCacheKey = () => `${rasen.customProgramCacheKey()}:halme`;
  return m;
}

export interface Halme { readonly netze: readonly InstancedMesh[]; zeige(camera: Camera, an: boolean): void }

/** Aus den fertigen Rasennetzen gleichmäßig streuen, nur im Park und nur dort, wo nichts über dem Rasen liegt. */
export function halme(group: Group, rasen: readonly Mesh[], boden: Boden, size: { readonly x: number; readonly z: number }, own: { geometries: BufferGeometry[] }): Halme | null {
  const felder = new Map<string, number[]>(), farben = new Map<string, number[]>(), r = rng(4711), A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3();
  let n = 0;
  for (const m of rasen) {
    const p = m.geometry.getAttribute('position'), farb = m.geometry.getAttribute('color'), ix = m.geometry.index;
    for (let i = 0, c = ix?.count ?? p.count; i + 2 < c; i += 3) {
      const [a, b, d] = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)) as [number, number, number];
      A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b).sub(A); C.fromBufferAttribute(p, d).sub(A);
      N.crossVectors(B, C);
      const l = N.length(), F = l / 2;
      if (l < 1e-5 || N.y / l < 0.86 || F > 900) continue;
      const soll = F * DICHTE, zahl = Math.floor(soll) + (r() < soll % 1 ? 1 : 0);
      for (let q = 0; q < zahl && n < HOECHSTENS; q++) {
        let u = r(), v = r();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const x = A.x + B.x * u + C.x * v, y = A.y + B.y * u + C.y * v, z = A.z + B.z * u + C.z * v;
        if (x < -4 || z < -4 || x > size.x + 4 || z > size.z + 4) continue;
        // Auch eine Handbreit daneben muss Rasen liegen, sonst wachsen die Büschel über die Einfassung
        if (([[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]] as const).some(([a, b]) => { const h = boden.hoehe(x + a, y, z + b); return h !== null && h > y + 0.002; })) continue;
        // Wo oft gelaufen wird, steht weniger
        if (wuchs(x, z) < 0.3 && r() < 0.42) continue;
        const k = `${Math.floor(x / FELD)},${Math.floor(z / FELD)},${Math.floor(y / 6)}`, f = felder.get(k);
        if (f) f.push(x, y, z); else felder.set(k, [x, y, z]);
        // Farbe des Rasens an dieser Stelle: gefärbter Rasen bekommt gefärbte Halme
        const e = farben.get(k) ?? []; farben.set(k, e);
        // Vier Sorten: sattgrün, oliv, dunkel und strohig, dieselbe Sorte steht beisammen
        const w = wuchs(z + 31, x - 17), t = w < 0.26 ? [1.42, 1.1, 0.66] : w < 0.45 ? [1.1, 1.04, 0.8] : w > 0.76 ? [0.68, 0.82, 0.72] : [0.98, 1, 0.94], v0 = 0.88 + r() * 0.24;
        e.push(farb.getX(a) * t[0]! * v0, farb.getY(a) * t[1]! * v0, farb.getZ(a) * t[2]! * v0);
        n++;
      }
    }
  }
  if (n === 0) return null;
  const stoff = halmStoff(rasen[0]!.material as MeshStandardMaterial), quelle = rasen[0]!.material as MeshStandardMaterial, formen = [bueschel(3), bueschel(8), bueschel(21)];
  own.geometries.push(...formen);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3();
  const netze = [...felder].map(([k, f], i) => {
    const m = new InstancedMesh(formen[i % 3]!, stoff, f.length / 3);
    for (let j = 0; j < f.length; j += 3) { const s = 0.75 + r() * 0.65, w = wuchs(f[j]!, f[j + 2]!), h = w < 0.4 ? 0.62 : w > 0.78 ? 1.25 + 3 * (w - 0.78) : 0.95; m.setMatrixAt(j / 3, M.compose(P.set(f[j]!, f[j + 1]!, f[j + 2]!), Q.setFromAxisAngle(HOCH, r() * 6.283), S.set(s, s * h * (0.8 + r() * 0.5), s))); }
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(farben.get(k)!), 3);
    m.name = 'halme'; m.receiveShadow = true; m.castShadow = false; m.visible = false; m.userData.noVolume = true;
    m.computeBoundingSphere();
    m.onBeforeRender = () => { if (stoff.envMap !== quelle.envMap) { stoff.envMap = quelle.envMap; stoff.needsUpdate = true; } stoff.envMapIntensity = quelle.envMapIntensity; };
    m.geometry.addEventListener('dispose', () => m.dispose());
    group.add(m);
    return m;
  });
  const O = new Vector3();
  return { netze, zeige(camera, an) { camera.getWorldPosition(O); for (const m of netze) { const s = m.boundingSphere!; m.visible = an && Math.hypot(s.center.x - O.x, s.center.z - O.z) < WEITE + s.radius && Math.abs(s.center.y - O.y) < 26; } } };
}
