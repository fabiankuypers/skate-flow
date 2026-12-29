/** src/look/weit/spektakel/ubud.ts: die beiden Großereignisse dieser Karte: König der Affen, und der Dschungel platzt. */
import { BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { rng } from '../../noise';
import { strauch } from '../../ortBauBali';
import { farCoconut } from '../../tropenFlora';
import { affe, type Buehne } from '../leben';
import { RUMMEL, spurVor } from '../rummel';
import { abgang, buckel, ereignis, feder, gischt, haut, kugel, kurve, misch, mod, Netz, schein, stelle, TAU, viele, weich, type Ecke } from './kohPhangan';

// --- König der Affen --------------------------------------------------------------------------------------------------------------

/** Plätze hinter dem Talrand: Ort des Hockers, Blickrichtung, dahin fliegen die Bananen. */
const PLATZ: readonly (readonly [x: number, y: number, z: number, blick: number])[] = [[80, 27, 252, Math.PI], [-100, 17, 66, Math.PI / 2], [260, 17, 66, -Math.PI / 2], [80, 13, -114, 0]];
/** Größe: das Modell ist 10 hoch, der König mit Krone gut 75 m, davon stehen 40 über den Bäumen. */
const S = 7.6;
const FELL = new Color('#8f7650'), HELL = new Color('#cdb58c'), HAUTF = new Color('#d9a184'), DUNKEL = new Color('#5d452c');

/** Bein, Arm, Schwanz: Rohr entlang glatter Punkte, um z = 0 gebaut. */
function rohr(n: Netz, P: readonly (readonly [number, number, number, number])[], c: Color, c2: Color, fell: number, m = 16, schritte = 18): void {
  const T = P.map((p, i) => [i, ...p]);
  n.gitter(schritte, m, (u, v, o) => {
    const x = u * (P.length - 1), a = 0.01, h = (k: number): [number, number, number] => [kurve(T, k, 1), kurve(T, k, 2), kurve(T, k, 3)], p = h(x), q = h(Math.min(P.length - 1, x + a)), w = h(Math.max(0, x - a));
    const t = new Vector3(q[0] - w[0], q[1] - w[1], q[2] - w[2]).normalize(), s = new Vector3().crossVectors(t, Math.abs(t.z) > 0.9 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1)).normalize(), b = new Vector3().crossVectors(s, t), r = Math.max(0.001, kurve(T, x, 4)) * (u === 0 || u === 1 ? 0.02 : 1), g = v * TAU;
    s.multiplyScalar(Math.cos(g) * r).addScaledVector(b, Math.sin(g) * r);
    o.x = p[0] + s.x; o.y = p[1] + s.y; o.z = p[2] + s.z; o.c.copy(c).lerp(c2, u); o.a = o.b = 0; o.d = 0; o.e = fell;
  }, true);
}

function koenig(b: Buehne): () => void {
  const U = { uT: { value: 0 } };
  const fell = haut(b, 'fell', {
    einseitig: true, rauh: 0.92, korn: 2.2, uniforms: U, pars: 'uniform float uT;',
    farbe: /* glsl */ `
      float strich = 0.5 * texture2D( lookNoise, vec2( ( vRuhe.x + vRuhe.z ) * 0.9, vRuhe.y * 0.16 + vRuhe.x * 0.1 ) ).r + 0.5 * texture2D( lookNoise, vec2( ( vRuhe.x - vRuhe.z ) * 2.1, vRuhe.y * 0.3 ) ).g;
      float lage = texture2D( lookNoise, vRuhe.xy * 0.07 + vRuhe.z * 0.05 ).g;
      diffuseColor.rgb *= mix( 1.0, ( 0.35 + 1.3 * strich ) * ( 0.8 + 0.4 * lage ), step( 0.0001, vAkt.w + vAkt.z ) );
      lkRough = mix( 0.6, 0.95, step( 0.0001, vAkt.w + vAkt.z ) );`,
    // Gegenlicht im Fell
    leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( 0.1 + 0.55 * pow( 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 3.0 ) );',
  });
  const glatt = haut(b, 'glatt', { rauh: 0.22, korn: 2, leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( 0.1 + vAkt.x );' });
  const M = (n: Netz, m = fell, g?: Group): Mesh => stelle(b, n.geo(new BufferGeometry()), m, g);
  const pelz = (o: Ecke, l: number, c: Color): void => { o.e = l; o.d = l > 0 ? 1 : 0; o.c.copy(c); };

  const affe0 = new Group(), rumpf = new Group(), kopf = new Group(), kiefer = new Group();
  b.group.add(affe0);
  affe0.add(rumpf);
  rumpf.add(kopf);
  kopf.add(kiefer);
  affe0.scale.setScalar(S);

  // Rumpf: hockend, breiter Bauch, Schultern, Nacken; Knie stehen vorn hoch
  const n = new Netz();
  const T = [[0, 1.5, -0.35], [0.5, 2.05, -0.25], [1.5, 2.2, -0.1], [2.8, 1.95, -0.05], [4.1, 1.85, -0.1], [5.1, 1.75, -0.1], [5.8, 1.15, 0.1], [6.5, 0.8, 0.3]];
  n.gitter(34, 36, (u, v, o) => {
    const y = u * 6.5, a = v * TAU + Math.PI, r = kurve(T, y, 1) * (u === 0 ? 0.02 : 1), c = Math.cos(a), bauch = weich(0.35, 0.95, c) * weich(0.3, 1.6, y) * weich(6, 4.6, y);
    o.x = Math.sin(a) * r * (1.05 + 0.12 * weich(3.5, 5, y)); o.z = c * r * 0.86 + kurve(T, y, 2) + 0.35 * bauch * weich(4, 1.5, y); o.y = y;
    pelz(o, 0.34, FELL); o.c.lerp(HELL, bauch * 0.9).lerp(DUNKEL, 0.5 * weich(-0.4, -1, c));
  }, true).fell(0, 3600, 5, 0.85, 0.13);
  M(n, fell, rumpf);
  const beine = new Netz();
  for (const e of [-1, 1]) {
    const v0 = beine.ecken;
    rohr(beine, [[e * 1.1, 0.7, 0.2, 1.05], [e * 2.1, 1.9, 1.5, 0.95], [e * 2.5, 2.9, 2.5, 0.72], [e * 2.4, 1.7, 2.7, 0.56], [e * 2.1, 0.45, 2.5, 0.46], [e * 2.1, 0.15, 2.9, 0.42]], FELL, DUNKEL, 0.26);
    beine.fell(v0, 700, 7 + e, 0.7, 0.24);
    for (let i = 0; i < 5; i++) rohr(beine, [[e * 2.1, 0.22, 2.8, 0.3], [e * 2.1 + (i - 2) * 0.24, 0.3, 3.5, 0.2], [e * 2.1 + (i - 2) * 0.34, 0.1, 4.2 - Math.abs(i - 2) * 0.12, 0.13]], DUNKEL, HAUTF, 0, 8, 8);
  }
  M(beine, fell, affe0);

  // Schwanz: schwingt im Vertexshader, a = Stelle
  const sn = new Netz();
  rohr(sn, [[0, 0.8, -1.2, 0.42], [0.6, 0.5, -3.2, 0.36], [2.4, 1.6, -4.6, 0.32], [3.4, 4.2, -4.4, 0.28], [2.6, 6.8, -3.8, 0.24], [3.4, 8.6, -3.6, 0.22], [4.8, 8.4, -3.8, 0.26]], FELL, DUNKEL, 0.2, 12, 44);
  for (let i = 0; i <= 44; i++) for (let j = 0; j <= 12; j++) sn.akt[(i * 13 + j) * 4] = i / 44;
  sn.fell(0, 700, 12, 0.5, 0.3);
  const schweif = haut(b, 'schweif', { einseitig: true, rauh: 0.92, korn: 2.2, uniforms: U, pars: 'uniform float uT;', vertex: 'float w = akt.x * akt.x;\nhp.x += w * 1.5 * sin( uT * 1.5 - akt.x * 3.4 );\nhp.y += w * 0.6 * sin( uT * 1.1 - akt.x * 4.0 );\nhp.z += w * 0.7 * cos( uT * 1.3 - akt.x * 3.0 );', leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * 0.12;' });
  M(sn, schweif, affe0);

  // Kopf: Haube, Brauenwulst, enge Augen, Schnauze, Backenbart
  const kn = new Netz().gitter(52, 60, kugel((x, y, z, o) => {
    const B = (a: number, h: number, c: number, w: number): number => buckel(x, y, z, a, h, c, w), s = Math.abs(x);
    let r = 1.42 + 0.12 * y;
    r += 0.56 * B(0, -0.42, 1, 0.46) + 0.07 * B(0, -0.13, 1, 0.16) + 0.1 * (B(0.2, -0.42, 1, 0.22) + B(-0.2, -0.42, 1, 0.22));
    r += 0.2 * (B(0.26, 0.33, 0.93, 0.19) + B(-0.26, 0.33, 0.93, 0.19) + B(0, 0.32, 0.95, 0.15));
    r -= 0.2 * (B(0.27, 0.06, 0.96, 0.155) + B(-0.27, 0.06, 0.96, 0.155));
    r += 0.16 * (B(0.85, -0.3, 0.4, 0.42) + B(-0.85, -0.3, 0.4, 0.42)) + 0.3 * B(0, 1, -0.15, 0.4);
    // Nüstern und Maulfalte
    r -= 0.07 * (B(0.07, -0.17, 1, 0.045) + B(-0.07, -0.17, 1, 0.045)) + 0.08 * Math.exp(-(((y + 0.5 - 0.5 * s * s) / 0.035) ** 2)) * weich(0.55, 0.75, z);
    const gesicht = Math.max(B(0, -0.3, 1, 0.52), 0.95 * B(0.27, 0.06, 0.96, 0.22), 0.95 * B(-0.27, 0.06, 0.96, 0.22)), g = weich(0.36, 0.52, gesicht);
    pelz(o, g > 0.35 ? 0 : 0.3 + 0.28 * B(0.9, -0.4, 0.3, 0.5) + 0.28 * B(-0.9, -0.4, 0.3, 0.5) + 0.3 * B(0, 1, 0.1, 0.3), FELL);
    o.c.lerp(HELL, 0.75 * weich(0.15, 0.4, gesicht) + 0.5 * (B(0.9, -0.4, 0.3, 0.45) + B(-0.9, -0.4, 0.3, 0.45))).lerp(DUNKEL, 0.6 * B(0, 1, -0.2, 0.55)).lerp(HAUTF, g);
    if (g > 0.35) o.c.multiplyScalar(1 - 0.32 * (B(0.27, 0.06, 0.96, 0.15) + B(-0.27, 0.06, 0.96, 0.15)) - 0.55 * (B(0.07, -0.17, 1, 0.05) + B(-0.07, -0.17, 1, 0.05)));
    return r;
  }, 1, 1.02, 1.05), true).fell(0, 3000, 21, 0.35, 0.12);
  for (const e of [-1, 1]) {
    kn.ort = new Matrix4().makeRotationY(e * 0.35).setPosition(e * 1.52, 0.2, -0.1);
    kn.gitter(10, 20, (u, v, o) => { const a = v * TAU, r = Math.sin(u * Math.PI) * 0.6; o.x = Math.sin(a) * r * 0.8; o.y = Math.cos(a) * r; o.z = (u - 0.5) * 0.3 + 0.24 * (r * r - 0.2); pelz(o, 0, HAUTF); o.c.lerp(DUNKEL, u > 0.5 ? 0.15 : 0.45); }, true);
    kn.ort = null;
  }
  M(kn, fell, kopf);
  // Unterkiefer mit Zähnen und Rachen
  const kf = new Netz().gitter(14, 26, kugel((x, y, z, o) => { pelz(o, 0, HAUTF); o.c.lerp(HELL, 0.5 * weich(0.2, -0.8, y)); return 0.72 * (y > 0.1 ? 0.75 : 1) * (1 + 0.1 * z); }, 0.92, 0.5, 1.05), true);
  M(kf, fell, kiefer);
  const za = new Netz().gitter(8, 20, kugel((_x, _y, _z, o) => { o.c.set('#4a0f16'); o.a = 0; return 0.62; }, 0.85, 0.34, 1), true);
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const a = (i + 0.4) * 0.27 * e; za.ort = new Matrix4().makeTranslation(Math.sin(a) * 0.52, 0.24, Math.cos(a) * 0.62); za.gitter(4, 7, kugel((_x, _y, _z, o) => { o.c.set('#fff3d8'); o.a = 0.2; return i === 2 ? 0.13 : 0.085; }, 0.8, i === 2 ? 1.9 : 1.2, 0.8), true); }
  za.ort = null;
  M(za, glatt, kiefer);
  // Augen folgen dem Fahrer
  const an = new Netz().gitter(18, 24, kugel((_x, _y, z, o) => { const w = Math.acos(Math.min(1, z)); o.a = 0; o.c.set(w < 0.34 ? '#080403' : w < 0.8 ? '#e88a12' : w < 0.92 ? '#4a1c06' : '#f3e4cc'); if (w >= 0.34 && w < 0.8) o.a = 0.35; return 0.27; }), true).geo(new BufferGeometry());
  const ln = new Netz().gitter(8, 20, (u, v, o) => { const a = u * 1.6, w = v * TAU; o.x = Math.sin(a) * Math.sin(w) * 0.305; o.y = Math.cos(a) * 0.305; o.z = Math.sin(a) * Math.cos(w) * 0.305; pelz(o, 0, HAUTF); o.c.multiplyScalar(0.72); }, true).geo(new BufferGeometry());
  const augen = [-1, 1].map((e) => { const g = new Group(); g.position.set(e * 0.41, 0.13, 1.25); g.scale.setScalar(1.32); kopf.add(g); const i = stelle(b, an, glatt, g), l = stelle(b, ln, fell, g); return { g, i, l }; });

  // Krone: Goldreif, aufrechte Bananen als Zacken, Hibiskusblüten
  const kr = new Netz();
  kr.gitter(6, 48, (u, v, o) => { const a = v * TAU, r = 1.12 + 0.05 * Math.sin(u * Math.PI); o.x = Math.sin(a) * r; o.z = Math.cos(a) * r - 0.12; o.y = 1.32 + u * 0.36; o.c.set(u > 0.3 && u < 0.7 ? '#ffb21a' : '#d8800a'); o.a = 0.25; }, true);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    kr.ort = new Matrix4().makeRotationY(a).setPosition(Math.sin(a) * 1.12, 1.6, Math.cos(a) * 1.12 - 0.12);
    kr.gitter(12, 10, (u, v, o) => { const w = v * TAU, r = 0.2 * Math.sin(Math.min(1, u * 1.12 + 0.02) * Math.PI) ** 0.6 + 0.015, bogen = 0.34 * Math.sin(u * Math.PI); o.x = Math.sin(w) * r; o.z = Math.cos(w) * r + bogen; o.y = u * 1.35; o.c.set(u > 0.92 || u < 0.03 ? '#5d4a16' : '#ffd21f'); o.a = 0.18; }, true);
    kr.ort = new Matrix4().makeRotationY(a + TAU / 18).setPosition(Math.sin(a + TAU / 18) * 1.22, 1.5, Math.cos(a + TAU / 18) * 1.22 - 0.12);
    kr.gitter(5, 20, (u, v, o) => { const w = v * TAU, r = u * (0.2 + 0.09 * Math.abs(Math.cos(w * 2.5))); o.x = Math.sin(w) * r; o.y = Math.cos(w) * r; o.z = 0.06 + u * u * 0.09; o.c.set(u < 0.25 ? '#ffe27a' : i % 2 ? '#ff3f7a' : '#ff5a24'); o.a = 0.2; });
  }
  const krone = M(kr, glatt, kopf);
  kopf.position.set(0, 7.05, 0.75);
  kiefer.position.set(0, -0.72, 0.95);

  // Arme: Schulter, Ellbogen, Hand, zwei Knochen
  const L1 = 3.0, L2 = 3.2, ober = new Netz(), unter = new Netz();
  rohr(ober, [[0, 0.35, 0, 0.5], [0, 0, 0, 0.95], [0, -1.2, 0, 0.82], [0, -2.4, 0, 0.62], [0, -L1 - 0.25, 0, 0.5]], FELL, FELL, 0.34);
  ober.fell(0, 1100, 31, 0.6, 0.14);
  rohr(unter, [[0, 0.3, 0, 0.45], [0, 0, 0, 0.62], [0, -1, 0, 0.66], [0, -2.3, 0, 0.44], [0, -L2, 0, 0.4]], FELL, DUNKEL, 0.36);
  unter.fell(0, 1200, 32, 0.6, 0.14);
  unter.ort = new Matrix4().makeTranslation(0, -L2 - 0.25, 0.1);
  unter.gitter(12, 18, kugel((_x, _y, _z, o) => { pelz(o, 0, DUNKEL); o.c.lerp(HAUTF, 0.45); return 0.6; }, 0.95, 0.75, 0.62), true);
  unter.ort = null;
  for (let i = 0; i < 5; i++) { const d = i === 4, x = d ? 0.55 : (i - 1.5) * 0.3; rohr(unter, [[x * 0.9, -L2 - 0.45, 0.12, 0.2], [x * (d ? 1.9 : 1.15), -L2 - 0.95, 0.3, 0.17], [x * (d ? 2 : 1.2), -L2 - (d ? 1.2 : 1.45), 0.62, 0.1]], DUNKEL, HAUTF, 0, 8, 8); }
  const ob = ober.geo(new BufferGeometry()), un = unter.geo(new BufferGeometry());
  const arme = [-1, 1].map((e) => { const o = stelle(b, ob, fell, affe0), u = stelle(b, un, fell, affe0); return { e, o, u, ziel: new Vector3(), schulter: new Vector3() }; });

  // Bananen: Riesen im hohen Bogen, drehen sich, titschen einmal
  const BN = 7, ba = new Netz().gitter(20, 14, (u, v, o) => { const w = v * TAU, r = (1.05 * Math.sin(Math.min(1, u * 1.1 + 0.015) * Math.PI) ** 0.55 + 0.1) * (1 + 0.07 * Math.cos(w * 5)), a = (u - 0.5) * 2; o.x = Math.sin(w) * r; o.y = Math.sin(a) * 4.2 + Math.cos(w) * r * Math.sin(-a); o.z = Math.cos(a) * 4.2 - 4.2 + Math.cos(w) * r * Math.cos(a); o.c.set(u > 0.93 || u < 0.05 ? '#5b4715' : '#ffd21f').lerp(new Color('#b8c23a'), 0.35 * weich(0.75, 0.95, u) * (u > 0.93 ? 0 : 1)); o.a = 0.14; }, true);
  const bananen = new InstancedMesh(ba.geo(new BufferGeometry()), glatt, BN);
  bananen.frustumCulled = false;
  b.group.add(bananen);

  // Volk: kleine Affen auf Terrassen und Baumhauskanten springen zum Takt, jeder für sich, mit Anlauf und Landung
  const VOLK: [number, number, number, number, number][] = [], r = rng(404);
  for (let i = 0; i < 15; i++) { const st = 1 + Math.floor(r() * 7); VOLK.push([-6.5 - st * 4.4 + 2.2, 2.2 + st * 1.25, -14 + r() * 150, 90, 2.6 + r()]); VOLK.push([166.5 + st * 4.4 - 2.2, 2.2 + st * 1.25, -14 + r() * 150, 270, 2.6 + r()]); }
  for (const x of [-4, 18, 34, 122, 140, 158]) VOLK.push([x, 3.2, 141, 180, 2.8]);
  for (const x of [8, 24, 40, 118, 134, 150]) VOLK.push([x, 3.6, -18, 0, 2.8]);
  for (const [x, z, w] of [[-8.6, 93, 90], [-8.6, 123, 90], [-8.6, 51, 90], [168.6, 93, 270], [168.6, 81, 270], [168.6, 11, 270]] as const) VOLK.push([x, x < 0 ? 16 : 15, z, w, 1.7]);
  const vorlage = b.stueck((k) => affe(k, true), new Group()), schar = vorlage.children.map((c) => { const m = c as Mesh, i = new InstancedMesh(m.geometry, m.material, VOLK.length); i.frustumCulled = false; b.group.add(i); return i; });
  // Bäume am Trommelplatz: wackeln bei jedem Schlag
  const HAIN = 16, bv = b.stueck((k) => { farCoconut(k, 0, 0, 0, 13, 3); for (let i = 0; i < 10; i++) strauch(k, Math.sin(i * 2.4) * 1.6, 0.4 + (i % 3) * 0.9, Math.cos(i * 2.4) * 1.6, 2.6, i, 'broad'); }, new Group()), hain = bv.children.map((c) => { const m = c as Mesh, i = new InstancedMesh(m.geometry, m.material, HAIN); i.frustumCulled = false; b.group.add(i); return i; });
  const staub = gischt(b, 6, 120, '#b7a878', 61, 7), laub = gischt(b, 6, 70, '#5f8f2e', 62, 5);
  // Aufgescheuchte Vögel
  let sx = 0, sy = 0, sz = 0;
  b.schwarm(26, '#f7f5ee', 2.6, 3.4, (_t, o) => { const w = RUMMEL.seit * 0.42 + sx; o.set(misch(sx, 80 + Math.sin(w) * 95, weich(0, 7, RUMMEL.seit)), sy + 12 + Math.min(30, RUMMEL.seit * 7), misch(sz, 66 + Math.cos(w) * 80, weich(0, 7, RUMMEL.seit))); }, 41, 3.4);
  b.schwarm(18, '#d9432e', 1.9, 3, (_t, o) => { const w = -RUMMEL.seit * 0.5 + sz; o.set(misch(sx, 80 + Math.sin(w) * 70, weich(0, 5, RUMMEL.seit)), sy + 8 + Math.min(18, RUMMEL.seit * 6), misch(sz, 60 + Math.cos(w) * 60, weich(0, 5, RUMMEL.seit))); }, 42, 4.5);

  const p = new Vector3(), q = new Vector3(), d = new Vector3(), pol = new Vector3(), el = new Vector3(), Q = new Quaternion(), QI = new Quaternion(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), m4 = new Matrix4(), g3 = new Vector3(), blick = new Vector3(0, 0, 60);
  let platz = PLATZ[0]!, winkel = 0, tVor = Number.NaN;
  /** Ort im Affen (Modellmaß) in die Welt. */
  const welt = (v: Vector3): Vector3 => v.applyMatrix4(affe0.matrixWorld);
  // Ein Schlag je halben Takt, die Hände wechseln sich ab: So groß, wie er ist, holt er lange aus. Alle acht Schläge ein Wurf mit der rechten Hand
  const trommel = (f: number): number => { const x = f - Math.floor(f); return x < 0.12 ? 0 : x > 0.72 ? 1 - ((x - 0.72) / 0.28) ** 2 : Math.sin(((x - 0.12) / 0.6) * Math.PI * 0.5); };

  b.jeBild((t) => {
    const s = RUMMEL.seit, ab = abgang(3.6), k = RUMMEL.takt, puls = RUMMEL.schlag;
    const dt = Math.abs(t - tVor) < 1 ? Math.min(0.1, Math.max(0, t - tVor)) : 0;
    tVor = t;
    U.uT.value = t;
    // Auftritt: Hände greifen über den Rand, dann zieht er sich hoch und setzt sich mit Wucht
    const hoch = Math.min(1.05, feder(s - 0.15, 2.8, 3.4)) * ab, sitzt = weich(2.4, 3.4, s) * weich(0, 0.6, ab), wurf = mod(k, 8), wirft = sitzt * weich(4, 4.8, wurf) * (1 - weich(6.4, 7, wurf)), los = weich(5.55, 5.95, wurf);
    affe0.position.set(platz[0], platz[1] - (1 - hoch) * 88 + 0.5 * puls * sitzt, platz[2]);
    affe0.rotation.y = winkel;
    rumpf.rotation.set(misch(0.35, 0.05 + 0.05 * puls, sitzt) - 0.16 * wirft * (1 - 2 * los), 0.12 * Math.sin(k * Math.PI * 0.5 + 0.6) * sitzt - 0.35 * wirft * (1 - 2 * los), 0.055 * Math.sin(k * Math.PI * 0.5 + 0.2) * sitzt);
    rumpf.scale.set(1 + 0.02 * puls, 1 - 0.022 * puls + 0.012 * Math.sin(t * 1.6), 1 + 0.02 * puls);
    affe0.updateMatrixWorld(true);
    // Kopf und Augen folgen dem Fahrer
    p.set(RUMMEL.x, RUMMEL.y + 1, RUMMEL.z);
    blick.lerp(p, 1 - Math.exp(-dt * 3.2));
    p.copy(blick);
    rumpf.worldToLocal(p).sub(kopf.position);
    const ky = Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z))), kx = Math.max(-0.5, Math.min(0.75, -Math.atan2(p.y, Math.hypot(p.x, p.z)))), ruf = sitzt * Math.max(0, Math.sin((wurf - 6.2) * 1.9)) * (wurf > 6.2 && wurf < 7.8 ? 1 : 0);
    kopf.rotation.set(kx * 0.8 + 0.1 * puls - 0.35 * ruf, ky * 0.85, 0.08 * Math.sin(k * Math.PI * 0.5 - 0.5), 'YXZ');
    // Die Krone wackelt, je mehr er staunt, und ist weg, sobald sie dem Fahrer gehört
    krone.visible = !RUMMEL.krone;
    krone.rotation.set(0.16 * RUMMEL.eindruck * Math.sin(k * Math.PI), 0, 0.2 * RUMMEL.eindruck * Math.sin(k * Math.PI * 0.5 + 1));
    kiefer.rotation.x = 0.12 + 0.75 * ruf + 0.12 * puls;
    const bz = mod(t, 3.9), zu = bz < 0.32 ? Math.sin((bz / 0.32) * Math.PI) : 0;
    for (const { i, l } of augen) { i.rotation.set(kx * 0.35, ky * 0.3, 0); l.rotation.x = misch(-0.55, 0.75, zu) + 0.3 * wirft; }

    for (const a of arme) {
      const { e, o, u, ziel, schulter } = a, trom = trommel(k * 0.25 + (e > 0 ? 0 : 0.5));
      schulter.set(e * 1.85, 5.15, 0.1).applyEuler(rumpf.rotation);
      // Trommeln auf den Hügel vor sich; am Anfang klammern sich die Hände an den Rand
      ziel.set(e * 2.9, 0.95 + trom * 3.6, 4.1 - trom * 0.8);
      if (sitzt < 1) ziel.lerp(q.set(e * 3.1, 1.4 + (1 - hoch) * 11, 3.9), 1 - sitzt);
      if (e > 0 && wirft > 0) ziel.lerp(q.set(misch(3.9, 1.4, los), misch(8.6, 7.2, los) + Math.sin(los * Math.PI) * 2.2, misch(-2.2, 5.2, los)), wirft);
      d.subVectors(ziel, schulter);
      const l = Math.min(L1 + L2 + 0.35, Math.max(1.4, d.length()));
      d.normalize();
      // Ellbogen zeigt nach außen und etwas nach hinten
      const h = Math.max(-1, Math.min(1, (L1 * L1 + l * l - (L2 + 0.4) ** 2) / (2 * L1 * l))), x = Math.sqrt(1 - h * h);
      pol.set(e, 0.15, -0.5).addScaledVector(d, -pol.dot(d)).normalize();
      el.copy(schulter).addScaledVector(d, h * L1).addScaledVector(pol, x * L1);
      const richte = (m: Mesh, von: Vector3, nach: Vector3): void => { Y.subVectors(von, nach).normalize(); X.crossVectors(Y, Z.set(0, 0.2, 1)).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); m.position.copy(von); };
      richte(o, schulter, el);
      richte(u, el, q.copy(schulter).addScaledVector(d, l));
      u.scale.x = e;
      // Staub und Laub, wo die Hand aufschlägt
      const i = e > 0 ? 1 : 0, ph = mod(k * 0.25 + (e > 0 ? 0 : 0.5), 1) * 2.6;
      welt(q.set(e * 2.9, 0.6, 4.1));
      staub.ort[i]!.set(q.x, q.y, q.z, sitzt > 0.9 && wirft < 0.3 ? ph : -1); staub.art[i]!.set(9, 13, 3.6, 0.55);
      laub.ort[i]!.set(q.x, q.y + 3, q.z, sitzt > 0.9 && wirft < 0.3 ? ph : -1); laub.art[i]!.set(15, 14, 0.9, 1);
    }

    // Bananen: Nummer n fliegt bei Schlag 8n + 5,8 los
    for (let i = 0; i < BN; i++) {
      const c = Math.floor((k - 5.8) / 8) - Math.floor(i / 3), teil = i % 3, z = rng(c * 13 + teil * 5 + 3), beg = c * 8 + 5.8 + teil * 0.22, a = (k - beg) * 0.64, weit = 95 + z() * 80, zur = (z() - 0.5) * 0.9, T1 = 4.6;
      let gr = c < 0 || a < 0 || i >= 6 ? 0 : 1;
      if (i === 6) { gr = wirft * (1 - weich(0.5, 0.7, los)); welt(q.set(misch(3.9, 1.4, los), misch(8.9, 7.4, los), misch(-2.2, 5.6, los))); g3.copy(q); }
      else {
        welt(q.set(1.4, 7.5, 5.5));
        const vx = Math.sin(winkel + zur) * weit, vz = Math.cos(winkel + zur) * weit, f = a / T1, yz = 5, h0 = q.y, g = 9.4;
        const vy = (yz - h0) / T1 + 0.5 * g * T1;
        if (a < T1) g3.set(q.x + vx * f, h0 + vy * a - 0.5 * g * a * a, q.z + vz * f);
        else { const w = a - T1, h = Math.max(0, 9 * w - 0.5 * g * w * w); g3.set(q.x + vx * (1 + w * 0.05), yz + h, q.z + vz * (1 + w * 0.05)); gr *= 1 - weich(1.6, 2.4, w); }
        if (teil < 2 && i < 3) { const y = i + 2; staub.ort[y]!.set(q.x + vx, yz, q.z + vz, gr > 0 && a > T1 ? a - T1 : -1); staub.art[y]!.set(12, 8, 2.6, 0.6); laub.ort[y]!.set(q.x + vx, yz + 1, q.z + vz, gr > 0 && a > T1 ? a - T1 : -1); laub.art[y]!.set(17, 10, 0.9, 1); }
      }
      QI.setFromAxisAngle(X.set(Math.cos(winkel), 0.3, -Math.sin(winkel)).normalize(), i === 6 ? 0.6 : a * 3.1 + i);
      bananen.setMatrixAt(i, m4.compose(g3, QI, X.setScalar(Math.max(0.001, gr * ab * 1.6))));
    }
    bananen.instanceMatrix.needsUpdate = true;

    // Volk
    VOLK.forEach(([x, y, z, w, gr], i) => {
      // Alle 4 bis 8 Schläge ein Sprung: ducken, 1,5 Schläge Flug, weich landen; dazwischen sitzen und sich umsehen
      const f = mod(k + i * 1.7, 4 + 2 * (i % 3)), a = (f - 0.6) / 1.5, luft = a > 0 && a < 1, h = luft ? 4 * a * (1 - a) : 0, da = feder(s - 0.3 - (i % 9) * 0.22, 0.7, 7) * ab;
      const stauch = a <= 0 ? 0.2 * weich(0, 0.45, f) * (1 - weich(0.47, 0.6, f)) : a >= 1 ? 0.2 * Math.exp(-(f - 2.1) * 3.2) * weich(0, 0.12, f - 2.1) : 0;
      g3.set(x, y + h * 0.9 * gr, z);
      Q.setFromAxisAngle(Y.set(0, 1, 0), (w * Math.PI) / 180 + (i % 5 === 0 && luft ? weich(0, 1, a) * TAU : 0) + 0.45 * Math.sin(k * 0.22 + i));
      m4.compose(g3, Q, X.set(1 + 0.6 * stauch, 1 - stauch + 0.07 * h, 1 + 0.6 * stauch).multiplyScalar(Math.max(0.001, da * gr * 1.9)));
      for (const e of schar) e.setMatrixAt(i, m4);
    });
    for (const e of schar) e.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < HAIN; i++) {
      const a = (i / (HAIN - 1) - 0.5) * 2.1, rr = 5.6 + (i % 3) * 0.8;
      welt(g3.set(Math.sin(a) * rr * 1.25, 0, Math.cos(a) * rr));
      g3.y = platz[1] - 6 - (1 - weich(0, 0.35, ab)) * 25;
      // Druckwelle: kippt vom Schlag weg und pendelt aus
      const ph = mod(k, 2), beb = 0.26 * Math.exp(-ph * 2.6) * Math.cos(ph * 11) * sitzt + 0.4 * Math.exp(-Math.max(0, s - 2.6) * 1.6) * Math.sin((s - 2.6) * 8) * weich(2.5, 2.7, s);
      Q.setFromAxisAngle(X.set(Math.cos(winkel + a), 0, -Math.sin(winkel + a)), beb);
      m4.compose(g3, Q, Y.setScalar(1.05 + (i % 4) * 0.16));
      for (const e of hain) e.setMatrixAt(i, m4);
    }
    for (const e of hain) e.instanceMatrix.needsUpdate = true;
    // Aufprall beim Hinsetzen, Abgang im Staub
    staub.ort[5]!.set(platz[0], platz[1], platz[2], ab < 1 ? (1 - ab) * 2.5 : s - 2.5); staub.art[5]!.set(17, 34, 7, 0.7);
    laub.ort[5]!.set(platz[0], platz[1] + 4, platz[2], ab < 1 ? (1 - ab) * 2.5 : s - 0.5); laub.art[5]!.set(24, 30, 1.1, 1);
  });
  return () => {
    // Der Platz, auf den der Fahrer gerade schaut
    let best = -9;
    for (const e of PLATZ) { const x = e[0] - RUMMEL.x, z = e[2] - RUMMEL.z, l = Math.hypot(x, z), w = (x * RUMMEL.dx + z * RUMMEL.dz) / l; if (w > best) { best = w; platz = e; } }
    winkel = platz[3];
    blick.set(platz[0] + Math.sin(winkel) * 90, 5, platz[2] + Math.cos(winkel) * 90);
    sx = platz[0] + Math.sin(winkel) * 20; sy = platz[1] + 6; sz = platz[2] + Math.cos(winkel) * 20;
  };
}

// --- Der Dschungel platzt -----------------------------------------------------------------------------------------------------------

function bluete(b: Buehne): () => void {
  const U = { uT: { value: 0 }, uSeit: { value: 0 }, uAb: { value: 1 }, uPuls: { value: 0 }, uTakt: { value: 0 } };
  // akt: a = Länge am Blatt 0..1, b = Breite -1..1, d = Teil (0 äußere Blütenblätter, 1 innere, 2 Stempel, 3 Stiel, 4 Laub), e = Umlauf
  const n = new Netz(), BL = 6;
  for (const teil of [0, 1]) for (let i = 0; i < BL; i++) n.gitter(7, 5, (u, v, o) => { o.x = (v * 2 - 1) * 0.5; o.y = 0.001 * teil; o.z = u; o.a = u; o.b = v * 2 - 1; o.d = teil; o.e = ((i + teil * 0.5) / BL) * TAU; o.c.set('#ffffff'); });
  n.gitter(7, 8, (u, v, o) => { const w = v * TAU, r = 0.085 * Math.sin(Math.min(1, u * 1.05 + 0.03) * Math.PI) ** 0.5 + 0.01; o.x = Math.sin(w) * r; o.z = Math.cos(w) * r; o.y = u * 0.75; o.a = u; o.b = 0; o.d = 2; o.e = 0; }, true);
  for (let i = 0; i < 9; i++) { const w = (i / 9) * TAU, a = 0.5 + 0.18 * (i % 2); n.ort = new Matrix4().makeTranslation(Math.sin(w) * 0.26 * a * 1.4, 0.72 * a + 0.12, Math.cos(w) * 0.26 * a * 1.4); n.gitter(3, 5, kugel((_x, _y, _z, o) => { o.a = 1; o.b = 1; o.d = 2; o.e = 0; return 0.045; }), true); }
  n.ort = null;
  n.gitter(8, 8, (u, v, o) => { const w = v * TAU; o.x = Math.sin(w); o.z = Math.cos(w); o.y = u; o.a = u; o.b = 0; o.d = 3; o.e = 0; }, true);
  for (let i = 0; i < 4; i++) n.gitter(5, 2, (u, v, o) => { o.x = (v * 2 - 1) * 0.32; o.y = 0.001; o.z = u; o.a = u; o.b = v * 2 - 1; o.d = 4; o.e = (i / 4) * TAU + 0.5; });
  const F: number[][] = [], r = rng(909);
  const setze = (x: number, y: number, z: number, g: number, h: number, kippX: number, kippZ: number): void => { F.push([x, y, z, g, h, kippX, kippZ]); };
  // Hänge links und rechts, Reisfelder, Felsplateau, Wasserfall, Waldrand
  for (let i = 0; i < 11; i++) { const st = 1 + Math.floor(r() * 9); setze(-6.5 - st * 4.4 + 2, 2 + st * 1.25, -20 + i * 15 + r() * 6, 5 + r() * 5, 5 + r() * 9, 0.35, 0); }
  for (let i = 0; i < 11; i++) { const st = 1 + Math.floor(r() * 9); setze(166.5 + st * 4.4 - 2, 2 + st * 1.25, -20 + i * 15 + r() * 6, 5 + r() * 5, 5 + r() * 9, -0.35, 0); }
  for (const [x, z, g, h] of [[-2, 142, 7, 9], [22, 150, 9, 13], [38, 140, 6, 7], [122, 140, 6, 7], [138, 150, 9, 13], [162, 142, 7, 9]] as const) setze(x, 2, z, g, h, 0, -0.35);
  for (const [x, z, g, h] of [[6, -20, 7, 9], [28, -28, 9, 12], [46, -18, 6, 8], [114, -18, 6, 8], [132, -28, 9, 12], [154, -20, 7, 9]] as const) setze(x, 2, z, g, h, 0, 0.35);
  setze(66, 1, 140.5, 5, 13, 0.1, -0.5); setze(95, 1, 140.5, 5, 12, -0.1, -0.5);
  for (const [x, z, g, h] of [[20, 214, 17, 34], [140, 214, 17, 34], [80, 226, 21, 44], [-86, 20, 17, 30], [-90, 110, 20, 36], [246, 20, 17, 30], [250, 110, 20, 36], [30, -84, 17, 28], [128, -84, 18, 30]] as const) setze(x, 6, z, g, h, (80 - x) * 0.004, (66 - z) * 0.004);
  const N = F.length, ia = new Float32Array(N * 4), ib = new Float32Array(N * 4), ic = new Float32Array(N * 4);
  F.forEach(([x, y, z, g, h, kx, kz], i) => {
    ia.set([x!, y!, z!, g!], i * 4);
    // Auf die ersten Schläge verteilt, die Riesen zuerst
    ib.set([g! > 14 ? 0.15 + (i % 4) * 0.3 : 0.4 + (i % 11) * 0.45 + r() * 0.2, h!, i % 4, r()], i * 4);
    ic.set([kx! + (r() - 0.5) * 0.2, kz! + (r() - 0.5) * 0.2, r() * TAU, 0], i * 4);
  });
  const blueten = haut(b, 'blueten', {
    rauh: 0.5, korn: 0.5, uniforms: U,
    pars: 'uniform float uT;\nuniform float uSeit;\nuniform float uAb;\nuniform float uPuls;\nuniform float uTakt;\nvarying vec2 vArt;',
    vpars: 'attribute vec4 ia;\nattribute vec4 ib;\nattribute vec4 ic;\nfloat federn( float s, float d ) { return s <= 0.0 ? 0.0 : 1.0 - exp( - 3.0 * s / d ) * cos( 5.4 * s / d ); }',
    vertex: /* glsl */ `
      float s = uSeit - ib.x, wuchs = federn( s, 1.0 ) * uAb, takt = 0.5 + 0.5 * sin( uTakt * 3.14159 + ic.z );
      float auf = clamp( federn( s - 0.55, 1.1 ), 0.0, 1.25 ) * uAb * ( 0.9 + 0.12 * takt );
      vArt = vec2( ib.z, ib.w );
      float art = ib.z, G = ia.w, H = ib.y * wuchs;
      // Stängel biegt sich; oben sitzt die Blüte
      vec2 wind = ic.xy * 0.8 + 0.07 * vec2( sin( uT * 0.9 + ic.z ), cos( uT * 0.7 + ic.z * 2.0 ) );
      if ( akt.z > 2.5 && akt.z < 3.5 ) {
        float u = akt.x, rad = G * ( 0.05 + 0.05 * ( 1.0 - u ) + 0.05 * smoothstep( 0.86, 1.0, u ) ) * min( 1.0, wuchs * 2.0 );
        hp = vec3( position.x * rad, u * H, position.z * rad );
        hp.xz += wind * H * u * u;
      } else if ( akt.z > 3.5 ) {
        float l = G * 0.95 * wuchs, w = akt.w + ic.z, br = sin( min( 1.0, akt.x * 1.06 ) * 3.1416 ) * 0.9;
        vec3 q = vec3( position.x * br * l, l * ( 0.62 * akt.x - 0.62 * akt.x * akt.x ) + abs( akt.y ) * 0.1 * l * br, akt.x * l );
        hp = vec3( cos( w ) * q.x + sin( w ) * q.z, q.y + 0.12 * H, cos( w ) * q.z - sin( w ) * q.x );
        objectNormal = normalize( vec3( - 0.3 * akt.y * cos( w ), 1.0, 0.3 * akt.y * sin( w ) ) );
      } else {
        vec3 q; vec3 nn = normal;
        if ( akt.z < 1.5 ) {
          // Blütenblatt als Kreisbogen: Neigung a0 am Grund, Krümmung k zur Spitze
          float innen = akt.z, u = akt.x, breit = art < 0.5 ? 0.92 : art < 1.5 ? 0.72 : art < 2.5 ? 1.1 : 0.55;
          float a0 = mix( 0.08, ( innen > 0.5 ? 0.62 : 1.08 ) + ( art > 2.5 ? - 0.2 : 0.0 ), auf ), k = mix( - 0.35, art < 1.5 ? 0.75 : art < 2.5 ? 0.35 : 1.5, auf );
          float w0 = a0 + k * u * 0.5, l = G * ( innen > 0.5 ? 0.72 : 1.0 ) * mix( 0.42, 1.0, clamp( auf, 0.0, 1.1 ) ) * min( 1.0, wuchs * 1.6 );
          float welle = 0.05 * sin( u * 17.0 + akt.w * 3.0 ) * abs( akt.y ) * u;
          float form = breit * sin( pow( u, art < 1.5 ? 0.72 : 0.6 ) * 2.72 + 0.16 ) * ( art < 0.5 ? 1.0 + 0.1 * cos( akt.y * 9.0 ) * u : 1.0 );
          float x = position.x * form * mix( 0.62, 1.05, clamp( auf, 0.0, 1.0 ) ) * l, rad = 0.05 * G + sin( w0 ) * u * l, h = cos( w0 ) * u * l + ( 0.16 * akt.y * akt.y * form + welle ) * l;
          float t2 = a0 + k * u, ww = akt.w + ic.z;
          vec3 aus = vec3( sin( ww ), 0.0, cos( ww ) ), quer = vec3( cos( ww ), 0.0, - sin( ww ) );
          q = aus * rad + quer * x + vec3( 0.0, h, 0.0 );
          nn = normalize( vec3( 0.0, sin( t2 ), 0.0 ) - aus * cos( t2 ) - quer * akt.y * 0.42 );
        } else q = position * G * vec3( 0.95, 0.8 + 0.12 * uPuls, 0.95 ) * min( 1.0, wuchs * 1.5 ) * mix( 0.4, 1.0, clamp( auf, 0.0, 1.0 ) );
        // Blüte kippt mit dem Stängel zum Tal
        vec2 kp = wind * 1.35;
        vec3 ax = normalize( vec3( kp.y, 0.0, - kp.x ) + 1e-4 );
        float w = length( kp ), c = cos( w ), si = sin( w );
        q = q * c + cross( ax, q ) * si + ax * dot( ax, q ) * ( 1.0 - c );
        nn = nn * c + cross( ax, nn ) * si + ax * dot( ax, nn ) * ( 1.0 - c );
        hp = q + vec3( wind.x * H, H, wind.y * H );
        objectNormal = nn;
      }
      hp += ia.xyz - vec3( 0.0, 1.0, 0.0 );`,
    farbe: /* glsl */ `
      float art = vArt.x, u = vAkt.x, q = vAkt.y, teil = vAkt.z;
      vec3 a = art < 0.5 ? vec3( 0.9, 0.02, 0.1 ) : art < 1.5 ? vec3( 1.0, 0.95, 0.85 ) : art < 2.5 ? vec3( 0.75, 0.06, 0.02 ) : vec3( 0.5, 0.08, 0.85 );
      vec3 z = art < 0.5 ? vec3( 1.0, 0.35, 0.05 ) : art < 1.5 ? vec3( 1.0, 0.55, 0.0 ) : art < 2.5 ? vec3( 0.95, 0.5, 0.2 ) : vec3( 1.0, 0.25, 0.6 );
      a = mix( a, vec3( 1.0, 0.2, 0.55 ), art < 0.5 ? step( 0.5, vArt.y ) : art > 0.5 && art < 1.5 ? step( 0.6, vArt.y ) * 0.75 : 0.0 );
      float ader = smoothstep( 0.75, 1.0, abs( cos( q * ( 7.0 - 3.0 * u ) + 0.15 * sin( u * 20.0 ) ) ) );
      vec3 bl = mix( z, a, smoothstep( 0.05, art > 0.5 && art < 1.5 ? 0.62 : 0.4, u + 0.12 * ader ) );
      bl *= 1.0 - 0.28 * ader * ( 1.0 - 0.5 * u );
      if ( art > 1.5 && art < 2.5 ) { vec2 zp = vec2( u * 9.0, q * 3.2 + u * 2.0 ), zi = floor( zp ), h = vec2( lkHash( zi ), lkHash( zi + 3.1 ) ); bl = mix( bl, vec3( 1.0, 0.78, 0.55 ), smoothstep( 0.36, 0.24, distance( fract( zp ), 0.35 + 0.3 * h ) ) ); }
      vec3 grund = teil < 1.5 ? bl : teil < 2.5 ? mix( vec3( 1.0, 0.75, 0.1 ), vec3( 1.0, 0.35, 0.05 ), q ) : mix( vec3( 0.05, 0.13, 0.025 ), vec3( 0.13, 0.27, 0.05 ), teil < 3.5 ? u : 1.0 - abs( q ) * 0.7 );
      diffuseColor.rgb = grund;
      lkRough = teil < 2.5 ? 0.42 : 0.6;`,
    // Blütenblätter lassen Licht durch
    leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * ( vAkt.z < 2.5 ? ( vAkt.z > 1.5 ? 0.6 + 0.6 * uPuls : 0.3 + 0.12 * uPuls ) : 0.05 );',
  });
  stelle(b, viele(n, N, { ia: [4, ia], ib: [4, ib], ic: [4, ic] }), blueten);

  // Schmetterlinge: Vorder- und Hinterflügel mit Adern, Randband und Augenflecken
  const sn = new Netz(), W = 9;
  for (const e of [-1, 1]) {
    sn.gitter(12, 12, (u, v, o) => { const a = misch(1.42, 0.05, v), R = (1 - 0.18 * Math.sin(v * 7)) * (1.05 - 0.35 * v), l = u * R; o.x = e * (0.06 + Math.cos(misch(0.05, 1.1, v) - 0.12) * l * 1.05); o.z = Math.sin(a) * l * 0.92 + 0.1 - 0.05 * v; o.y = 0.02; o.a = u; o.b = e; o.d = v; o.e = 0; o.c.set('#ffffff'); });
    sn.gitter(12, 12, (u, v, o) => { const a = misch(-0.02, -1.35, v), R = 0.78 + 0.12 * Math.cos(v * 13) * 0.5 + 0.28 * Math.exp(-(((v - 0.72) / 0.09) ** 2)), l = u * R; o.x = e * (0.05 + Math.cos(a) * l); o.z = Math.sin(a) * l * 1.05 + 0.02; o.y = 0; o.a = u; o.b = e; o.d = v; o.e = 1; o.c.set('#ffffff'); });
    sn.gitter(8, 5, (u, v, o) => { const w = v * TAU, r = 0.009 + (u > 0.9 ? 0.012 : 0); o.x = e * (0.03 + u * 0.28) + Math.sin(w) * r; o.y = 0.05 + Math.sin(u * 2) * 0.1 + Math.cos(w) * r; o.z = 0.42 + u * 0.36; o.a = 0; o.b = 0; o.d = 0; o.e = 2; }, true);
  }
  sn.gitter(16, 10, (u, v, o) => { const w = v * TAU, r = 0.075 * Math.sin(Math.min(1, u * 1.02 + 0.01) * Math.PI) ** 0.45 * (u < 0.55 ? 0.72 : 1.15); o.x = Math.sin(w) * r; o.y = 0.03 + Math.cos(w) * r; o.z = misch(-0.62, 0.45, u); o.a = 0; o.b = 0; o.d = 0; o.e = 2; }, true);
  const FN = 15, fa = new Float32Array(FN * 2), falter = haut(b, 'falter', {
    rauh: 0.45, korn: 0.4, uniforms: U, pars: 'uniform float uT;\nvarying float vSorte;', vpars: 'attribute vec2 fa;',
    vertex: /* glsl */ `
      vSorte = fa.y;
      if ( akt.w < 1.5 ) {
        float sl = sin( uT * 5.2 + fa.x - 0.5 * akt.x - 0.35 * akt.w ), w = 0.35 + 0.85 * sl;
        float x = abs( hp.x );
        hp.x = akt.y * cos( w ) * x; hp.y += sin( w ) * x + 0.05 * sin( uT * 5.2 + fa.x - 2.2 * akt.x ) * akt.x;
        objectNormal = vec3( - akt.y * sin( w ), cos( w ), 0.0 );
      } else hp.y += 0.03 * sin( uT * 5.2 + fa.x + 3.0 );`,
    farbe: /* glsl */ `
      float u = vAkt.x, v = vAkt.z;
      vec3 a = vSorte < 0.5 ? vec3( 0.0, 0.32, 1.0 ) : vSorte < 1.5 ? vec3( 1.0, 0.36, 0.0 ) : vSorte < 2.5 ? vec3( 0.95, 0.75, 0.05 ) : vec3( 0.9, 0.08, 0.55 );
      vec3 h = vSorte < 0.5 ? vec3( 0.1, 0.9, 1.0 ) : vSorte < 1.5 ? vec3( 1.0, 0.75, 0.1 ) : vSorte < 2.5 ? vec3( 0.3, 0.85, 0.4 ) : vec3( 1.0, 0.6, 0.25 );
      vec3 c = mix( h, a, smoothstep( 0.05, 0.75, u ) );
      float ader = smoothstep( 0.86, 0.97, abs( cos( v * 14.0 ) ) ) * smoothstep( 0.1, 0.3, u ), rand = smoothstep( 0.78, 0.84, u + 0.045 * cos( v * 28.0 ) );
      float punkt = smoothstep( 0.3, 0.2, length( vec2( ( u - 0.91 ) * 9.0, fract( v * 8.0 ) - 0.5 ) ) );
      vec2 au = vec2( ( u - 0.56 ) * 1.6, v - ( vAkt.w < 0.5 ? 0.42 : 0.5 ) ) * 6.0;
      float ar = length( au );
      c = mix( c, vec3( 0.012, 0.008, 0.02 ), max( ader * 0.9, rand ) );
      c = mix( c, vec3( 1.0, 0.95, 0.85 ), punkt * rand );
      c = mix( c, vec3( 0.02 ), smoothstep( 0.95, 0.85, ar ) ); c = mix( c, h, smoothstep( 0.68, 0.58, ar ) ); c = mix( c, vec3( 1.0 ), smoothstep( 0.28, 0.18, ar ) );
      diffuseColor.rgb = vAkt.w > 1.5 ? vec3( 0.03, 0.025, 0.03 ) : c;`,
    leuchten: 'if ( vAkt.w < 1.5 ) totalEmissiveRadiance += diffuseColor.rgb * 0.42;',
  });
  for (let i = 0; i < FN; i++) fa.set([r() * TAU, i % 4], i * 2);
  const fg = viele(sn, FN, { fa: [2, fa] }), fm = new InstancedMesh(fg, falter, FN);
  fm.frustumCulled = false;
  b.group.add(fm);

  // Wasserfall in Regenbogenfarben, davor ein weicher Bogen übers Tal
  const wn = new Netz();
  for (const [x0, x1, y0, z0, h, wf] of [[76.6, 83.4, 26.8, 154.4, 26, 1.95], [72.1, 74.5, 17, 152.5, 16.6, 0.95]] as const) wn.gitter(26, 8, (u, v, o) => { const g = 0.5 + (v - 0.5) * (1 + 0.14 * u); o.x = misch(x0, x1, g); o.y = y0 - h * u + 0.1; o.z = z0 - wf * Math.sqrt(u) - 0.12; o.a = v; o.b = u * h; o.d = 0; o.e = 0; o.c.set('#ffffff'); });
  wn.gitter(64, 10, (u, v, o) => { const a = u * Math.PI, R = 74 + v * 11; o.x = 80 + Math.cos(a) * R * 1.12; o.y = -8 + Math.sin(a) * R; o.z = 148 - 20 * Math.sin(a); o.a = v; o.b = u; o.d = 1; o.e = 0; o.c.set('#ffffff'); });
  wn.gitter(8, 24, (u, v, o) => { const w = v * TAU; o.x = 80 + Math.sin(w) * u * 26; o.y = 6 + Math.cos(w) * u * 15; o.z = 146.5; o.a = v; o.b = u; o.d = 2; o.e = 0; o.c.set('#ffffff'); }, true);
  stelle(b, wn.geo(new BufferGeometry()), schein('regenbogen', { ...U }, 'attribute vec4 akt; varying vec4 vA; varying vec3 vP; void main() { vA = akt; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
    uniform sampler2D lookNoise;
    uniform float uT, uAb, uSeit, uPuls;
    varying vec4 vA;
    varying vec3 vP;
    vec3 bogen( float h ) { return clamp( abs( mod( h * 6.0 + vec3( 0.0, 4.0, 2.0 ), 6.0 ) - 3.0 ) - 1.0, 0.0, 1.0 ); }
    void main() {
      float an = uAb * smoothstep( 0.6, 3.0, uSeit );
      if ( vA.z < 0.5 ) {
        float a = texture2D( lookNoise, vec2( vP.x / 1.7, vA.y / 8.0 - uT * 0.42 ) ).g, b = texture2D( lookNoise, vec2( vP.x / 0.5, vA.y / 4.0 - uT * 0.85 ) ).r;
        vec3 c = bogen( vA.x * 0.86 + 0.02 * sin( vA.y * 0.6 - uT ) + uT * 0.03 );
        float d = smoothstep( 0.3, 0.7, a * 0.6 + b * 0.4 ) * smoothstep( 0.0, 0.08, vA.x ) * smoothstep( 1.0, 0.92, vA.x ) * an;
        gl_FragColor = vec4( ( c * 0.85 + 0.18 ) * d * ( 0.95 + 0.25 * uPuls ), d * 0.8 );
      } else if ( vA.z < 1.5 ) {
        float auf = smoothstep( 0.0, 0.12, uSeit * 0.45 - 0.5 - abs( vA.y - 0.0 ) );
        vec3 c = bogen( ( 1.0 - vA.x ) * 0.8 );
        gl_FragColor = vec4( c * smoothstep( 0.0, 0.25, vA.x ) * smoothstep( 1.0, 0.75, vA.x ) * auf * an * 0.4, 0.0 );
      } else {
        float r = 1.0 - vA.y;
        gl_FragColor = vec4( bogen( vA.x + uT * 0.05 ) * r * r * an * 0.3, 0.0 );
      }
    }`), undefined, 4);

  // Blütenblätter wehen durchs Tal, Glühwürmchen folgen der Spur des Fahrers
  const mitte = new Vector3(), PN = 460, pn = new Netz().gitter(3, 2, (u, v, o) => { const q = v * 2 - 1; o.x = q * 0.5 * Math.sin(u * 2.6 + 0.3); o.z = u - 0.5; o.y = 0.22 * q * q + 0.2 * u * u; o.a = u; o.c.set('#ffffff'); }), pa = new Float32Array(PN * 4);
  for (let i = 0; i < PN; i++) pa.set([r(), r(), r(), r()], i * 4);
  const blatt = haut(b, 'wehen', {
    rauh: 0.6, korn: 1, uniforms: { ...U, uMitte: { value: mitte } }, pars: 'uniform float uT;\nuniform float uSeit;\nuniform float uAb;\nuniform vec3 uMitte;\nvarying float vH;', vpars: 'attribute vec4 pa;',
    vertex: /* glsl */ `
      vH = pa.w;
      // Kasten von 110 m um den Fahrer, der Wind treibt alles nach Südosten
      vec3 o = pa.xyz * vec3( 110.0, 34.0, 110.0 ) + vec3( uT * ( 3.0 + 2.0 * pa.w ), - uT * ( 0.9 + pa.z ), uT * ( 1.5 + 1.5 * pa.x ) );
      o.x += 2.5 * sin( uT * 0.7 + pa.w * 40.0 ); o.y += 1.6 * sin( uT * 0.9 + pa.x * 40.0 );
      o = mod( o - uMitte + vec3( 55.0, 6.0, 55.0 ), vec3( 110.0, 34.0, 110.0 ) ) + uMitte - vec3( 55.0, 6.0, 55.0 );
      float a = uT * ( 1.0 + 2.0 * pa.y ) + pa.x * 40.0, c = cos( a ), s = sin( a ), c2 = cos( a * 0.7 ), s2 = sin( a * 0.7 );
      mat3 R = mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c ) * mat3( 1.0, 0.0, 0.0, 0.0, c2, s2, 0.0, - s2, c2 );
      float gr = ( 0.28 + 0.4 * pa.w ) * uAb * smoothstep( 0.3, 2.5, uSeit - pa.w ) * smoothstep( 3.0, 7.0, distance( o, cameraPosition ) );
      objectNormal = R * objectNormal; hp = o + R * hp * gr;`,
    farbe: 'diffuseColor.rgb = vH < 0.35 ? vec3( 1.0, 0.3, 0.55 ) : vH < 0.6 ? vec3( 1.0, 0.92, 0.85 ) : vH < 0.8 ? vec3( 1.0, 0.5, 0.08 ) : vec3( 0.62, 0.25, 0.95 );', leuchten: 'totalEmissiveRadiance += diffuseColor.rgb * 0.32;',
  });
  stelle(b, viele(pn, PN, { pa: [4, pa] }), blatt);
  const GN = 170, gp = b.punkte(GN, 0.26), K = Array.from({ length: GN }, () => ({ s: 0.35 + r() ** 1.5 * 5.5, a: r() * TAU, w: 0.6 + r() * 1.6, h: 0.3 + r() * 2.2, q: 0.5 + r() * 2.4 }));
  const pollen = gischt(b, 9, 60, '#ffd84a', 71, 3.2), o3 = { x: 0, y: 0, z: 0 }, m4 = new Matrix4(), p = new Vector3(), v = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), g3 = new Vector3();

  const bahn = (i: number, t: number, o: Vector3): Vector3 => {
    const w = t * (0.16 + (i % 3) * 0.03) * (i % 2 ? 1 : -1) + i * 1.7, rx = 48 + (i % 5) * 11, rz = 40 + (i % 4) * 14;
    // Der Flügelschlag hebt den Körper: runter beim Aufschlag
    return o.set(80 + Math.sin(w) * rx + 6 * Math.sin(t * 0.9 + i), 21 + (i % 5) * 5 + 4 * Math.sin(t * 0.6 + i * 2) - 1.5 * Math.sin(t * 5.2 + fa[i * 2]!), 62 + Math.cos(w * 1.3) * rz + 5 * Math.cos(t * 0.8 + i * 3));
  };
  b.jeBild((t) => {
    const s = RUMMEL.seit, ab = abgang(3.4);
    U.uT.value = t; U.uSeit.value = s; U.uAb.value = ab; U.uPuls.value = RUMMEL.schlag; U.uTakt.value = RUMMEL.takt;
    mitte.set(RUMMEL.x, RUMMEL.y, RUMMEL.z);
    for (let i = 0; i < FN; i++) {
      bahn(i, t, p); bahn(i, t + 0.35, v);
      const da = feder(s - 1 - i * 0.28, 1.1, 5) * weich(0, 0.5, ab);
      // Kommen aus den Blüten hoch, ziehen am Ende davon
      const j = (i * 5) % N;
      p.lerp(g3.set(F[j]![0]!, F[j]![1]! + F[j]![4]! + 3, F[j]![2]!), 1 - weich(1 + i * 0.28, 5 + i * 0.28, s));
      // Über dem Fahrer und seiner Kamera weichen sie nach oben aus
      p.y += (1 - ab) * 55 + 20 * weich(24, 8, Math.hypot(p.x - RUMMEL.x, p.y - RUMMEL.y, p.z - RUMMEL.z));
      Z.subVectors(v, p); Z.y *= 0.35; Z.normalize();
      X.crossVectors(Y.set(0, 1, 0), Z).normalize(); Y.crossVectors(Z, X);
      const gr = Math.max(0.001, da * W * (0.75 + (i % 4) * 0.14));
      fm.setMatrixAt(i, m4.makeBasis(X.multiplyScalar(gr), Y.multiplyScalar(gr), Z.multiplyScalar(gr)).setPosition(p));
    }
    fm.instanceMatrix.needsUpdate = true;
    const an = weich(1, 3, s) * ab;
    for (let i = 0; i < GN; i++) {
      const k = K[i]!, w = t * k.w + k.a, j = i * 3;
      spurVor(k.s, o3);
      gp.pos[j] = o3.x + Math.cos(w) * k.q * (0.5 + 0.18 * k.s); gp.pos[j + 1] = o3.y + k.h + 0.5 * Math.sin(w * 1.7); gp.pos[j + 2] = o3.z + Math.sin(w * 1.2) * k.q * (0.5 + 0.18 * k.s);
      const h = an * (0.55 + 0.45 * Math.sin(w * 1.4)) * (1 - k.s / 7);
      gp.col[j] = h * 1.6; gp.col[j + 1] = h * 1.5; gp.col[j + 2] = h * 0.35;
    }
    gp.fertig();
    for (let i = 0; i < 9; i++) { const j = (i * 5 + 2) % N, f = F[j]!, x = mod(RUMMEL.takt + i * 1.3, 8) * 0.64, e = s - ib[j * 4]!; pollen.ort[i]!.set(f[0]! + f[5]! * f[4]! * 0.8, f[1]! + f[4]!, f[2]! + f[6]! * f[4]! * 0.8, ab < 1 ? -1 : e < 5 ? e - 0.7 : x); pollen.art[i]!.set(9, 6, 1.1, 0.95); }
  });
  return () => undefined;
}

export function spektakelUbud(b: Buehne, _built: BuiltLevel): void {
  ereignis(b, 0, () => koenig(b));
  if (!RUMMEL.ruhig) ereignis(b, 1, () => bluete(b));
}
