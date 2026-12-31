import {
  Quaternion,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { markBloom } from '../../render/lib/bloomLayer';
export const gelb = '#ffbc00',
  leder = '#171729',
  mint = '#33ffba',
  rot = '#ff285d',
  haut = '#c07240',
  weiss = '#fff8e4';
type P = [number, number, number];

/** So hell leuchten Lampen, Ziele und Neonteile der Aufträge aus sich heraus. */
export const LEUCHTEN = 0.62;
const KORN = /* glsl */ `
varying vec3 vStueck;
float stueckWurf( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float stueckKorn( vec3 x ) {
  vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( stueckWurf( i ), stueckWurf( i + vec3( 1, 0, 0 ) ), f.x ), mix( stueckWurf( i + vec3( 0, 1, 0 ) ), stueckWurf( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( stueckWurf( i + vec3( 0, 0, 1 ) ), stueckWurf( i + vec3( 1, 0, 1 ) ), f.x ), mix( stueckWurf( i + vec3( 0, 1, 1 ) ), stueckWurf( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`;
/**
 * Lack mit Gebrauchsspuren für alle Requisiten der Aufträge: Wolken im Ton, matte Wischer, feine Kratzer. Sonst wirkten sie
 * zwischen den Karten wie glattes Plastik. Alle teilen sich ein Programm.
 */
export function lack(leuchtet = 0): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.42 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStueck;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStueck = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${KORN}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  float stWolke = stueckKorn( vStueck * 1.7 ) * 0.6 + stueckKorn( vStueck * 6.1 ) * 0.4;
  float stNah = 1.0 - smoothstep( 0.004, 0.02, length( fwidth( vStueck ) ) );
  float stRiss = stNah * smoothstep( 0.8, 0.95, stueckKorn( vStueck * vec3( 9.0, 70.0, 23.0 ) ) ) * smoothstep( 0.45, 0.7, stWolke );
  // Graue Flächen sind Asphalt, Gummi oder Beton: rau und körnig. Bunte bleiben lackiert.
  float stGrau = 1.0 - smoothstep( 0.02, 0.09, max( vColor.r, max( vColor.g, vColor.b ) ) - min( vColor.r, min( vColor.g, vColor.b ) ) );
  float stFein = mix( 0.5, stueckKorn( vStueck * 46.0 ), stNah );
  diffuseColor.rgb *= 0.8 + 0.32 * stWolke;
  diffuseColor.rgb *= mix( 1.0, 0.62 + 0.76 * stFein, stGrau );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.55 + 0.03, 0.55 * stRiss );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + ( stWolke - 0.45 ) * 0.42 + stRiss * 0.3 + 0.42 * stGrau, 0.12, 1.0 );')
      // Eigenes Leuchten zusätzlich zum Licht der Karte: Ziele bleiben nachts sichtbar und behalten trotzdem Form und Schatten
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${leuchtet ? `totalEmissiveRadiance += vColor.rgb * ${leuchtet.toFixed(2)};` : ''}`);
  };
  m.customProgramCacheKey = () => `auftrag:lack:${leuchtet}`;
  return m;
}

/** Pro beweglichem Teil je ein Netz für Lack und Leuchtflächen. Vorne ist +X. */
export class Form {
  private teile: [BufferGeometry[], BufferGeometry[]] = [[], []];
  teil(g: BufferGeometry, c: string, x: number, y: number, z: number, licht = false) {
    const a = g.index ? g.toNonIndexed() : g;
    a.translate(x, y, z);
    const farbe = new Color(c),
      n = a.getAttribute('position').count,
      b = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) farbe.toArray(b, i * 3);
    a.setAttribute('color', new Float32BufferAttribute(b, 3));
    this.teile[licht ? 1 : 0].push(a);
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, r = 0, licht = false) {
    this.teil(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d), c, x, y, z, licht);
  }
  kugel(c: string, x: number, y: number, z: number, w: number, h = w, d = w, licht = false) {
    this.teil(new SphereGeometry(1, 14, 10).scale(w, h, d), c, x, y, z, licht);
  }
  stab(c: string, a: P, b: P, r: number, licht = false) {
    const v = new Vector3(...a),
      d = new Vector3(...b).sub(v),
      g = new CylinderGeometry(r, r, d.length(), 10);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
    this.teil(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, licht);
  }
  bau() {
    const o = new Group();
    this.teile.forEach((liste, i) => {
      if (!liste.length) return;
      const geo = mergeGeometries(liste)!;
      const m = new Mesh(
        geo,
        i
          ? lack(LEUCHTEN)
          : lack(),
      );
      if (i) markBloom(m);
      o.add(m);
    });
    return o;
  }
}
export function taxi(lang = false, fahrer = 0) {
  const f = new Form(),
    a = lang ? 6.25 : 2.7,
    b = lang ? 1.98 : 1.26,
    h = lang ? 1.5 : 1.35;
  f.kugel('#242238', 0, 0.08, 0, a, 0.05, b);
  f.box(gelb, 0, 0.61, 0, a * 2, 0.77, 2 * b, 0.22);
  f.box(leder, 0, 0.34, 0, a * 2 + 0.05, 0.2, 2 * b + 0.03, 0.07);
  f.box('#25395c', -0.22, 1.04, 0, 2 * a - 1.6, 0.68, 2 * b - 0.33, 0.26);
  f.box(lang ? gelb : '#ffd334', -0.22, h - 0.04, 0, 2 * a - 2.1, 0.16, 2 * b - 0.38, 0.08);
  if (!lang) {
    f.box(leder, 0, h + 0.14, 0, 0.52, 0.33, 1.14, 0.08);
    f.box(weiss, 0, h + 0.15, 0, 0.55, 0.25, 1.03, 0.04, true);
  }
  for (const v of [-1, 1]) {
    f.box(rot, -a, 0.72, v * b * 0.67, 0.095, 0.23, b * 0.5, 0.035, true);
    f.box(weiss, a, 0.76, v * b * 0.65, 0.095, 0.23, b * 0.54, 0.035, true);
    f.box(leder, 0, 0.76, v * b, 2 * a - 0.22, 0.18, 0.04);
    for (let x = -a + 0.32; x < a - 0.14; x += 0.42) f.box(weiss, x, 0.76, v * (b + 0.026), 0.21, 0.17, 0.025);
    for (let x = -a + 1.5; x < a - 1; x += 1.55) f.box(gelb, x, 1.09, v * (b - 0.14), 0.09, 0.54, 0.11);
    for (const x of [1 - a, a - 1]) {
      f.stab(leder, [x, 0.4, (b - 0.22) * v], [x, 0.4, (b + 0.1) * v], 0.41);
      f.stab('#afbcca', [x, 0.4, (b + 0.08) * v], [x, 0.4, (b + 0.13) * v], 0.23);
      f.stab(leder, [x, 0.4, (b + 0.12) * v], [x, 0.4, (b + 0.14) * v], 0.12);
    }
    f.box('#b9c9dc', a * v, 0.44, 0, 0.12, 0.1, b * 1.95, 0.04);
  }
  f.box(weiss, -a - 0.04, 0.57, 0, 0.07, 0.27, 0.68, 0.02);
  const wagen = f.bau();
  if (fahrer) {
    const f = new Form();
    const d = fahrer * b;
    f.kugel('#dc2d55', 0.42, 1.14, d, 0.31, 0.39, 0.33);
    f.kugel(haut, 0.42, 1.65, d, 0.29, 0.34, 0.29);
    f.kugel(leder, 0.42, 1.83, d, 0.32, 0.2, 0.34);
    f.box(gelb, 0.26, 1.84, d, 0.65, 0.085, 0.65, 0.04);
    for (const z of [-0.135, 0.135]) f.kugel(weiss, 0.15, 1.65, d + z, 0.05, 0.09, 0.07);
    f.stab('#dc2d55', [0.23, 1.22, d], [-0.38, 1.56, 1.5 * d], 0.18);
    f.stab(haut, [-0.38, 1.56, 1.5 * d], [-0.49, 2.38, 1.7 * d], 0.15);
    f.kugel('#ffe363', -0.51, 2.52, 1.7 * d, 0.19, 0.36, 0.38, true);
    for (let i = -1; i < 3; i++)
      f.stab('#ffd44e', [-0.5, 2.66, 1.7 * d + 0.15 * i], [-0.52, 3.06 - 0.07 * Math.abs(i), 1.7 * d + 0.22 * i], 0.085, true);
    f.stab('#ffd44e', [-0.52, 2.49, 1.7 * d], [-0.57, 2.53, 2.16 * d], 0.115, true);
    const person = f.bau();
    person.name = 'gast';
    wagen.add(person);
  }
  return wagen;
}
export function stulle() {
  const f = new Form();
  f.box('#de8c28', 0, 0.12, 0, 1, 0.26, 2.5, 0.12);
  f.box('#8ee531', 0, 0.31, 0, 1.16, 0.14, 2.58, 0.06);
  f.box('#ef3532', 0, 0.47, 0, 1.08, 0.21, 2.42, 0.09);
  f.box('#ffeb69', 0, 0.62, 0, 1.16, 0.1, 2.53);
  f.box('#ffad39', 0, 0.85, 0, 1.12, 0.45, 2.57, 0.22);
  for (let i = 0; i < 17; i++) f.kugel('#fff4ab', Math.sin(i * 17) * 0.45, 1.06, Math.sin(i * 41) * 1.12, 0.04, 0.034, 0.07);
  return f.bau();
}
export function keil() {
  const f = new Form();
  for (let i = 0; i < 16; i++) {
    const d = i * 0.4;
    f.box(i % 4 === 0 ? '#99ff5d' : '#16b499', d - 3.1, d * 0.32, 0, 0.44, 0.17, 3.9, 0.04, i % 4 === 0);
  }
  for (const v of [-1, 1]) f.stab(mint, [-3.4, 0.09, 1.93 * v], [3, 2.14, 1.93 * v], 0.08, true);
  return f.bau();
}
export function pylone(farbe = '#ff5509') {
  const f = new Form();
  f.box(leder, 0, 0.09, 0, 1.05, 0.17, 1.05, 0.07);
  f.teil(new CylinderGeometry(0.11, 0.49, 1.61, 18), farbe, 0, 0.95, 0, farbe === mint);
  f.teil(new CylinderGeometry(0.183, 0.24, 0.23, 18), weiss, 0, 1.34, 0, true);
  for (const d of [-1, 1]) {
    f.kugel(weiss, -0.34, 0.79, 0.155 * d, 0.15, 0.22, 0.155);
    f.kugel(leder, -0.47, 0.82, 0.16 * d, 0.05, 0.094, 0.066);
  }
  f.kugel(leder, -0.429, 0.46, 0, 0.06, 0.12, 0.16);
  return f.bau();
}
export function rad() {
  const f = new Form();
  f.teil(new TorusGeometry(1.02, 0.52, 12, 40), leder, 0, 0, 0);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    f.teil(
      new BoxGeometry(0.18, 0.26, 1.05).rotateY(i % 2 ? 0.28 : -0.28).rotateZ(a),
      '#373444',
      1.51 * Math.sin(-a),
      1.51 * Math.cos(a),
      0,
    );
  }
  for (const z of [-0.51, 0.51]) f.teil(new TorusGeometry(1, 0.057, 6, 32), gelb, 0, 0, z, true);
  return f.bau();
}
export function kugel() {
  const f = new Form();
  for (let j = 0; j < 18; j++)
    for (let i = 0; i < 32; i++) {
      const g = new SphereGeometry(1.55, 3, 2, (i * Math.PI) / 16, 0.19, (j * Math.PI) / 18, 0.169);
      f.teil(g, [mint, pink, '#7f83ff', weiss, '#852db1', '#52cdfd'][(i * 7 + j * j) % 6]!, 0, 0, 0, (j + i) % 3 === 0);
    }
  f.kugel(leder, 0, 0, 0, 1.54);
  return f.bau();
}
const pink = '#ff4ed9';
export function muetze(i: number) {
  const f = new Form();
  // Flacher Schirm, zweireihiges Band und ein kleiner Druckknopf in der Naht.
  f.teil(new SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.154, 0.108, 0.157), gelb, 0, 0.224, 0);
  f.teil(new CylinderGeometry(0.154, 0.155, 0.05, 28), leder, 0, 0.208, 0);
  for (let j = 0; j < 28; j++) {
    const a = (j * Math.PI) / 14;
    f.teil(new CylinderGeometry(0.157, 0.157, 0.025, 1, 1, true, a, Math.PI / 14), weiss, 0, 0.196 + (j % 2) * 0.025, 0);
  }
  const v = i ? -1 : 1;
  f.kugel(leder, 0, 0.178, v * 0.182, 0.15, 0.014, 0.134);
  f.kugel(gelb, 0, 0.187, v * 0.182, 0.15, 0.014, 0.134);
  f.kugel(gelb, 0, 0.336, 0, 0.019, 0.01, 0.019);
  return f.bau();
}
