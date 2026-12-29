/**
 * src/look/weit/wohnzimmer.ts: Canggu, Strandhaus, Obergeschoss. Eine Familie sitzt vor dem Fernseher, isst, strickt und liest Zeitung, und
 * jedes Mal, wenn der Fahrer auf der Drachenleine durchs offene Fenster kommt, erschrecken alle: Popcorn, Nudeln, Zeitung und Katze fliegen,
 * danach wird geschimpft. Nur einer merkt nichts: der mit den Kopfhörern. Alles läuft auf einer eigenen Uhr, die in der Zeitlupe des
 * Fahrkerns (LevelDef.zeitlupen) mit langsamer geht. Das Zimmer selbst baut look/themes/cangguWohnung.ts. Nur Bild und Ton.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Euler, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type Group } from 'three';
import { MOEBEL, WOHNUNG as H } from '../../levels/weit/canggu';
import { klang, Vielfach, wuerfel } from './eigenheit/basis';
import type { Buehne } from './leben';
import { blasen } from './mengeBlase';
import { Dinge, schriftBild } from './mengeDinge';
import { packen, type Ding, type Person } from './mengeLeute';
import { FEST_T, HALT, koerper, menschMaterial, MERKMAL, textur, WANDEL_T, type MenschUniforms } from './mengeMensch';
import { dreh, weich } from './mengeNetz';
import { BLASE } from './mengeSchubs';
import { RUMMEL } from './rummel';
import { glied, riesenhaut, wahrzeichen, type Form } from './wahrzeichen/werkzeug';

const B = H.boden, SITZ = MOEBEL.sofa[4], W = WANDEL_T * 4;
/** Ab hier (m) zeichnet das Zimmer seine Bewohner. */
const SICHT = 75;
/** kopf = Hände an den Kopf, rudert = Arme rudern, jubelt = reißt die Arme hoch, nichts = merkt nichts. */
type Art = 'kopf' | 'rudert' | 'jubelt' | 'nichts';
interface Bewohner extends Person { readonly art: Art; /** Sitzhöhe über dem Boden, 0 = steht. */ readonly sitzH: number; /** So hoch springt er auf. */ readonly satz: number; readonly danach: number }
const wer = (x: number, z: number, yaw: number, art: Art, o: Partial<Bewohner> & { dinge?: readonly Ding[] }): Bewohner => ({
  x, y: B, z, yaw, art, ph: wuerfel(x * 3.1, z), sitzt: (o.sitzH ?? 0) > 0, rennt: false, gross: 1, breit: 1, merkmale: 0, hemd: '#f4efe2', hose: '#2f4560', haut: '#b87f58', haar: '#1a1412', schuh: '#6a4a3a', halt: HALT.haengt, tanz: 1, muster: 0, dinge: [], sitzH: 0, satz: 0.45, danach: BLASE.hey, ...o,
});
const S = Math.PI, M = MERKMAL;
const LEUTE: readonly Bewohner[] = [
  // Sofa, Blick zum Fernseher: Mutter, Vater mit Popcorn, Kind
  wer(146.6, 39.95, 0.1, 'kopf', { sitzH: SITZ, hemd: '#e06a8a', hose: '#efe6d2', merkmale: M.langhaar | M.barfuss, muster: 3, gross: 0.96, danach: BLASE.fluch }),
  wer(147.9, 39.9, 0, 'rudert', { sitzH: SITZ, hemd: '#f2b632', hose: '#2f4560', merkmale: M.barfuss | M.kurz, breit: 1.2, satz: 0.6, halt: HALT.haelt }),
  wer(149.2, 39.95, -0.1, 'rudert', { sitzH: SITZ, hemd: '#3f6fc4', hose: '#c9b48c', merkmale: M.barfuss | M.kurz, gross: 0.7, satz: 0.75, danach: BLASE.haha }),
  // Oma im Ohrensessel mit Strickzeug
  wer(143.1, 40.0, 0.35, 'kopf', { sitzH: SITZ, hemd: '#7a4a9a', hose: '#5b5470', haar: '#d8d2c8', merkmale: M.langhaar | M.lang, gross: 0.9, breit: 1.12, satz: 0.35, danach: BLASE.fluch, dinge: [{ name: 'brille', c: '#2a2320' }] }),
  // Kommt gerade aus dem Bad: Handtuch um die Hüfte, Badehaube
  wer(152.9, 39.5, -0.35, 'rudert', { hemd: '#f4efe2', hose: '#6fc3d8', merkmale: M.obenohne | M.rock | M.barfuss | M.kurz | M.hut, breit: 1.16, satz: 0.5, danach: BLASE.hey, dinge: [{ name: 'kappe', c: '#ff8fb4' }] }),
  // Kopfhörer auf, Laptop auf dem Schoß: merkt nichts
  wer(155.9, 40.1, 0.1, 'nichts', { sitzH: 0.3, halt: HALT.tippt, hemd: '#26364a', hose: '#c9b48c', haut: '#eebd9a', haar: '#a8763c', merkmale: M.barfuss | M.kurz, dinge: [{ name: 'laptop', c: '#b9bcc2' }, { name: 'kopfhoerer', c: '#e8503a' }] }),
  // Esstisch: Onkel, Tante, Opa an der Stirnseite
  wer(152.7, 48.0, S, 'rudert', { sitzH: SITZ, hemd: '#e8503a', hose: '#20242a', merkmale: M.barfuss, breit: 1.1, danach: BLASE.fluch, satz: 0.5 }),
  wer(154.2, 48.05, S, 'kopf', { sitzH: SITZ, hemd: '#2f8f94', hose: '#efe6d2', merkmale: M.langhaar | M.barfuss, muster: 2, gross: 0.95, danach: BLASE.hey }),
  // Opa hinter der Zeitung
  wer(143.4, 46.5, S - 0.3, 'kopf', { sitzH: SITZ, hemd: '#c9dfe6', hose: '#6a4a3a', haar: '#e8e4dc', merkmale: M.lang, gross: 0.94, breit: 1.1, satz: 0.55, halt: HALT.tippt, danach: BLASE.fluch, dinge: [{ name: 'brille', c: '#1a1a1d' }] }),
  // Enkelin steht neben dem Fernseher und findet es großartig
  wer(150.8, 46.6, S + 0.2, 'jubelt', { hemd: '#5fae5a', hose: '#e06a8a', merkmale: M.langhaar | M.rock | M.kurz | M.barfuss, gross: 0.78, danach: BLASE.haha, dinge: [{ name: 'becher', c: '#ffd23f', o: { wurf: true } }] }),
];

/** Alles Weiche und Runde im Zimmer, in Weltkoordinaten. */
function moebel(f: Form): void {
  const [sx0, sz0, sx1, sz1, sh] = MOEBEL.sofa, sm = (sx0 + sx1) / 2, sz = (sz0 + sz1) / 2, ROT = '#d9503c', ROT2 = '#e8674f', bein = '#5a3a22';
  f.quader(sm, B + 0.24, sz, (sx1 - sx0) / 2, 0.17, (sz1 - sz0) / 2, ROT, 0, 0.2).quader(sm, B + 0.62, sz0 + 0.12, (sx1 - sx0) / 2, 0.42, 0.2, ROT, 0, 0.25);
  for (const e of [-1, 1]) f.quader(sm + e * ((sx1 - sx0) / 2 + 0.06), B + 0.42, sz, 0.17, 0.3, (sz1 - sz0) / 2, ROT, 0, 0.3);
  for (let i = 0; i < 3; i++) { const x = sx0 + ((i + 0.5) * (sx1 - sx0)) / 3; f.quader(x, B + sh - 0.06, sz + 0.1, 0.72, 0.1, 0.52, ROT2, 0, 0.3).quader(x, B + 0.74, sz0 + 0.34, 0.68, 0.28, 0.12, ROT2, 0, 0.35); }
  for (const x of [sx0 + 0.2, sx1 - 0.2]) for (const z of [sz0 + 0.15, sz1 - 0.15]) f.rohr([[x, B, z, 0.035], [x, B + 0.12, z, 0.045]], bein, 0, { n: 2, m: 6 });
  // Ohrensessel (Oma, grün) und Ledersessel (Opa)
  for (const [x, z, a, c, d] of [[143.1, 39.95, 0.35, '#5f9a63', '#79b57a'], [143.4, 46.55, S - 0.3, '#8a4b2a', '#a5633a']] as const) {
    f.lage(x, B, z, 0, a);
    f.quader(0, 0.24, 0, 0.5, 0.17, 0.5, c, 0, 0.25).quader(0, 0.68, -0.44, 0.48, 0.52, 0.16, c, 0, 0.35).quader(0, sh - 0.05, 0.08, 0.36, 0.09, 0.42, d, 0, 0.35);
    for (const e of [-1, 1]) f.quader(e * 0.5, 0.42, 0, 0.13, 0.26, 0.46, c, 0, 0.35).kugel(e * 0.42, 1.0, -0.32, 0.1, 0.24, 0.18, c, 0, 8, 12);
    f.lage();
  }
  // Sitzsack des Mannes mit den Kopfhörern
  f.kugel(155.9, B + 0.16, 40.02, 0.62, 0.24, 0.62, '#2fa39b', 0, 12, 20).kugel(155.88, B + 0.44, 39.6, 0.52, 0.42, 0.3, '#2fa39b', 0, 12, 20);
  // Fernseher auf dem Sideboard, der Schirm selbst kommt extra
  const [tx0, tz0, tx1, tz1, th] = MOEBEL.fernseher, tm = (tx0 + tx1) / 2, tz = (tz0 + tz1) / 2;
  f.quader(tm, B + th / 2, tz, (tx1 - tx0) / 2, th / 2, (tz1 - tz0) / 2, '#a56a3c', 0, 0.12).quader(tm, B + th + 0.62, tz, 1.12, 0.62, 0.09, '#17181c', 0, 0.12).quader(tm, B + th + 0.02, tz, 0.4, 0.04, 0.18, '#17181c', 0, 0.2);
  for (const x of [tx0 + 0.4, tm - 0.42, tm + 0.42, tx1 - 0.4]) f.quader(x, B + th / 2, tz0 + 0.01, 0.34, th / 2 - 0.09, 0.02, '#c08550', 0, 0.12);
  f.kugel(tx1 - 0.25, B + th + 0.16, tz, 0.12, 0.18, 0.12, '#2f8f94', 0, 10, 12).kugel(tx1 - 0.25, B + th + 0.44, tz, 0.17, 0.17, 0.17, '#5fae5a', 0, 8, 10);
  // Esstisch mit Stühlen
  const [ex0, ez0, ex1, ez1, eh] = MOEBEL.tisch, em = (ex0 + ex1) / 2, ez = (ez0 + ez1) / 2;
  f.quader(em, B + eh - 0.035, ez, (ex1 - ex0) / 2, 0.045, (ez1 - ez0) / 2, '#c98f56', 0, 0.12);
  for (const x of [ex0 + 0.16, ex1 - 0.16]) for (const z of [ez0 + 0.14, ez1 - 0.14]) f.rohr([[x, B, z, 0.045], [x, B + eh - 0.06, z, 0.05]], '#9a6636', 0, { n: 2, m: 8 });
  for (const x of [152.7, 154.2]) { f.quader(x, B + sh - 0.05, 48.05, 0.28, 0.05, 0.28, '#e2b33a', 0, 0.25).quader(x, B + 0.78, 48.33, 0.27, 0.32, 0.04, '#e2b33a', 0, 0.3); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) f.rohr([[x + a * 0.22, B, 48.05 + c * 0.22, 0.025], [x + a * 0.2, B + sh - 0.08, 48.05 + c * 0.2, 0.025]], '#b98a2a', 0, { n: 2, m: 6 }); }
  // Suppentopf und Karaffe bleiben stehen
  f.kugel(em, B + eh + 0.13, ez, 0.24, 0.15, 0.24, '#d8e2e6', 0, 10, 18, 0.6).kugel(em, B + eh + 0.25, ez, 0.2, 0.04, 0.2, '#f2b04a', 0, 8, 14);
  // Beistelltisch mit Tee bei Oma
  f.quader(144.1, B + 0.42, 40.3, 0.24, 0.03, 0.24, '#c98f56', 0, 0.8).rohr([[144.1, B, 40.3, 0.12], [144.1, B + 0.08, 40.3, 0.04], [144.1, B + 0.4, 40.3, 0.035]], '#9a6636', 0, { n: 6, m: 8 }).kugel(144.1, B + 0.51, 40.3, 0.09, 0.07, 0.09, '#f6f1e6', 0, 8, 12);
}

/** Orange Katze, Pfoten bei y = 0, Blick nach +z. */
function katze(f: Form): void {
  const F = '#f0913c', D = '#c96a22', H2 = '#fff3df';
  f.kugel(0, 0.24, 0, 0.13, 0.13, 0.25, (u, v) => (Math.sin(v * 40) > 0.6 ? D : F), 0.05, 14, 28).kugel(0, 0.4, 0.27, 0.13, 0.115, 0.115, F, 0.05, 12, 16).kugel(0, 0.36, 0.37, 0.055, 0.04, 0.03, H2, 0.1, 8, 10);
  for (const s of [-1, 1]) f.rohr([[s * 0.075, 0.48, 0.26, 0.04], [s * 0.1, 0.6, 0.26, 0.006]], F, 0.05, { n: 3, m: 6 }).kugel(s * 0.05, 0.42, 0.365, 0.034, 0.042, 0.02, '#e9ff9a', 0.4, 8, 10).kugel(s * 0.05, 0.42, 0.383, 0.012, 0.03, 0.01, '#121212', 0, 6, 6).rohr([[s * 0.08, 0.2, 0.16, 0.045], [s * 0.2, 0.02, 0.3, 0.035]], F, 0.05, { n: 4, m: 8 }).rohr([[s * 0.08, 0.2, -0.16, 0.05], [s * 0.2, 0.02, -0.3, 0.035]], F, 0.05, { n: 4, m: 8 });
  f.rohr([[0, 0.28, -0.22, 0.045], [0, 0.5, -0.36, 0.06], [0, 0.78, -0.34, 0.05]], (u) => (Math.sin(u * 18) > 0.4 ? D : F), 0.05, { n: 12, m: 8 });
}

/** Fußball im Fernsehen: grün, weiße Linien, zwei Mannschaften. */
function schirm(): CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 288;
  if (g) {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3f9a45' : '#4cad50'; g.fillRect(i * 64, 0, 64, 288); }
    g.strokeStyle = '#f4fff0'; g.lineWidth = 5; g.strokeRect(24, 40, 464, 226); g.beginPath(); g.moveTo(256, 40); g.lineTo(256, 266); g.stroke(); g.beginPath(); g.ellipse(256, 153, 58, 42, 0, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const x = 60 + wuerfel(i, 3) * 390, y = 70 + wuerfel(i, 5) * 160; g.fillStyle = i % 2 ? '#e83a30' : '#2b58d8'; g.fillRect(x, y, 13, 20); g.fillStyle = '#5a3a26'; g.beginPath(); g.arc(x + 6, y - 5, 6, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(290, 175, 7, 0, 7); g.fill();
    g.fillStyle = '#14202e'; g.fillRect(26, 10, 150, 26); g.fillStyle = '#ffffff'; g.font = '900 20px Arial'; g.fillText('2 : 1   89\'', 44, 30);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Ein Ding, das beim Schreck losfliegt: Ausgangsort, Wurf, Drehung; danach bleibt es liegen. */
interface Flug { x: number; y: number; z: number; vx: number; vy: number; vz: number; ab: number; dreh: number; luft: number; boden: number }
const fliegt = (f: Flug, a: number, p: Vector3): number => {
  const t = Math.max(0, a - f.ab), k = f.luft > 0 ? (1 - Math.exp(-t * f.luft)) / f.luft : t, g = f.luft > 0 ? 9.8 / f.luft : 0;
  // Mit Luftwiderstand sinkt es gleichmäßig, ohne fällt es frei
  const y = f.luft > 0 ? f.y + (f.vy + g) * k - g * t : f.y + f.vy * t - 4.9 * t * t;
  p.set(f.x + f.vx * k, Math.max(f.boden, y), f.z + f.vz * k);
  return y <= f.boden ? -1 : t;
};

export function wohnzimmer(b: Buehne): void {
  wahrzeichen(b, (g: Group) => {
    g.name = 'wohnzimmer';
    const own = (b as unknown as { own: { geometries: { dispose(): void }[] } }).own, haut = riesenhaut(b, 0.6), n = LEUTE.length;
    glied(b, haut, g, moebel);
    const [tx0, tz0, tx1, , th] = MOEBEL.fernseher, bild = schirm(), tv = new Mesh(new PlaneGeometry(2.1, 1.08), new MeshBasicMaterial({ name: 'spektakel:fernseher', map: bild }));
    tv.position.set((tx0 + tx1) / 2, B + th + 0.63, tz0 + 0.18); tv.rotation.y = Math.PI;
    own.geometries.push(bild);
    g.add(tv);

    // Bewohner: derselbe Körper wie das Publikum, eigene Texturen
    const wandel = new Float32Array(n * W), tW = textur(wandel, WANDEL_T, n), u: MenschUniforms = { tFest: { value: textur(packen(LEUTE), FEST_T, n) }, tWandel: { value: tW }, uT: { value: 0 }, uTakt: { value: 0 }, uSchlag: { value: 0 }, tSchrift: { value: schriftBild() } };
    if (u.tSchrift.value) own.geometries.push(u.tSchrift.value);
    const q = koerper(false), kg = new InstancedBufferGeometry();
    for (const [k, v] of Object.entries(q.attributes)) kg.setAttribute(k, v);
    kg.setIndex(q.index); kg.setAttribute('aWer', new InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1)); kg.instanceCount = n;
    const d = new Dinge();
    LEUTE.forEach((p, i) => { for (const e of p.dinge) d.dazu(i, e.name, e.c, e.o); });
    const dg = d.netz.fertig();
    dg.deleteAttribute('aLeer');
    const leute = [new Mesh(kg, menschMaterial(u, false)), new Mesh(dg, menschMaterial(u, true))];
    for (const m of leute) { m.name = 'wohnzimmer:leute'; m.frustumCulled = false; m.receiveShadow = true; g.add(m); }
    const sprech = blasen(own);
    g.add(sprech.mesh);

    // Deckenventilator, Katze, Wollknäuel
    const fan = glied(b, haut, g, (f) => { f.rohr([[0, 0.15, 0, 0.05], [0, 1.9, 0, 0.04]], '#6b4527', 0, { n: 2, m: 8 }).kugel(0, 0.1, 0, 0.2, 0.12, 0.2, '#6b4527', 0, 8, 14); for (let i = 0; i < 4; i++) f.lage(0, 0.08, 0, 0, (i * Math.PI) / 2).quader(0.95, 0, 0, 0.8, 0.02, 0.15, '#c08550', 0, 0.3).lage(); }, 149, 12.6, 43.0);
    const mieze = glied(b, haut, g, katze), knaeuel = glied(b, haut, g, (f) => { f.kugel(0, 0, 0, 0.16, 0.16, 0.16, (_, v) => (Math.sin(v * 60) > 0 ? '#ff8fc8' : '#e86aa8'), 0.05, 12, 30); });

    // Was fliegt: Popcorn, Teller mit Nudeln, Zeitungsblätter, Kissen
    const fl = (i: number, x: number, y: number, z: number, hoch: number, breit: number, ab: number, luft = 0, boden = B + 0.03): Flug => { const a = wuerfel(i, 1) * 6.283, r = breit * (0.3 + 0.7 * wuerfel(i, 2)); return { x, y, z, vx: Math.cos(a) * r, vy: hoch * (0.65 + 0.35 * wuerfel(i, 3)), vz: Math.sin(a) * r, ab: ab + 0.08 * wuerfel(i, 4), dreh: 4 + 9 * wuerfel(i, 5), luft, boden }; };
    const NP = 110, NZ = 9, pop = new Vielfach(g, NP, (f) => { f.kugel(0, 0, 0, 0.05, 0.045, 0.05, '#fff3cf', 0.25, 6, 8).kugel(0.04, 0.02, 0.01, 0.035, 0.035, 0.035, '#ffe29a', 0.25, 5, 7).kugel(-0.02, 0.03, 0.03, 0.035, 0.03, 0.035, '#fffaf0', 0.25, 5, 7); }, 0.8);
    const eimer = new Vielfach(g, 1, (f) => { f.netz.gitter(6, 20, (a, v, o) => { const w = v * 6.283, r = 0.13 + 0.05 * a; o.x = Math.sin(w) * r; o.z = Math.cos(w) * r; o.y = a * 0.3; o.c.set(Math.floor(v * 10) % 2 ? '#e8382e' : '#fffaf0'); o.a = 0.1; }); f.kugel(0, 0.27, 0, 0.165, 0.05, 0.165, '#ffe9b0', 0.15, 8, 14); });
    const NT = 4, teller = new Vielfach(g, NT, (f) => { f.kugel(0, 0.02, 0, 0.2, 0.035, 0.2, '#f6f6f2', 0.1, 8, 20, 0.7); for (let i = 0; i < 7; i++) f.reif((wuerfel(i, 7) - 0.5) * 0.14, 0.08 + 0.01 * i, (wuerfel(i, 8) - 0.5) * 0.14, 0.07, 0.013, '#ffd56a', 0.1, 14, 5); f.kugel(0.05, 0.12, 0, 0.045, 0.03, 0.045, '#e0452e', 0.1, 6, 8); });
    const blatt = new Vielfach(g, NZ, (f) => { f.quader(0, 0, 0, 0.3, 0.2, 0.006, '#f3eee0', 0.1, 0.1); for (let i = 0; i < 5; i++) f.quader(-0.12 + 0.24 * (i % 2), 0.12 - 0.055 * i, 0, 0.1, 0.014, 0.0085, '#55524c', 0, 0.1); f.quader(0.0, 0.165, 0, 0.25, 0.022, 0.0088, '#1c1b1a', 0, 0.1); }, 0.9);
    const kissen = new Vielfach(g, 2, (f) => { f.quader(0, 0, 0, 0.27, 0.27, 0.1, '#ffd23f', 0.05, 0.45); }, 0.9);
    const FP = Array.from({ length: NP }, (_, i) => fl(i, 147.9 + (wuerfel(i, 6) - 0.5) * 0.25, B + 1.0, 40.3, 5.4, 2.6, 0.1, 1.1)), FZ = Array.from({ length: NZ }, (_, i) => fl(i + 200, 143.35, B + 1.0, 46.1, 4.6, 1.9, 0.08, 2.4));
    const TELLER = [[152.6, 47.1], [154.2, 47.1], [153.4, 46.7], [152.2, 46.75]] as const, FT = TELLER.map(([x, z], i) => fl(i + 300, x, B + MOEBEL.tisch[4] + 0.03, z, 4.6, 1.3, 0.12)), FK = [0, 1].map((i) => fl(i + 320, i ? 150 : 145.9, B + 0.62, 39.85, 4.2, 1.2, 0.1));
    const FE = fl(330, 147.9, B + 0.62, 40.28, 4.4, 0.8, 0.12);

    // Vorhänge an beiden Fenstern: hängen seitlich, wehen im Fahrtwind in Fahrtrichtung
    const NX = 7, NY = 9, vN = 4, vp = new Float32Array(vN * (NX + 1) * (NY + 1) * 3), vi: number[] = [], vg = new BufferGeometry(), vA = new BufferAttribute(vp, 3);
    for (let v = 0; v < vN; v++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = v * (NX + 1) * (NY + 1) + j * (NX + 1) + i; vi.push(o, o + 1, o + NX + 2, o, o + NX + 2, o + NX + 1); }
    vg.setAttribute('position', vA); vg.setIndex(vi);
    const stoff = new Mesh(vg, new MeshStandardMaterial({ name: 'spektakel:vorhang', color: '#fff1d6', emissive: new Color('#3a2a18'), roughness: 0.95, side: DoubleSide }));
    stoff.frustumCulled = false; stoff.name = 'wohnzimmer:vorhang';
    g.add(stoff);
    let wind = 0, windR = 1;
    const wehe = (t: number): void => {
      let o = 0;
      for (let v = 0; v < vN; v++) {
        const west = v < 2, x0 = west ? H.x0 + H.wand + 0.2 : H.x1 - H.wand - 0.2, e = v % 2 ? 1 : -1, innen = west ? 1 : -1;
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
          const h = j / NY, s = i / NX, weit = h * h * (0.12 + 0.05 * Math.sin(t * 1.3 + v * 2) + 1.7 * Math.abs(wind)), falte = 0.07 * Math.sin(s * 15 + v + t * (1 + 5 * Math.abs(wind)) + h * 2);
          const y = H.fOben + 0.3 - h * 3.55 + 0.3 * weit * h * h, z = e * (3.65 - s * (0.95 - 0.12 * h) - Math.min(1, weit * 3) * (0.8 - 0.45 * s)) + 0.04 * Math.sin(t * 2 + h * 4);
          // Nach draußen weht der Stoff nur in der Öffnung; vor Wand, Rahmen und Sturz bleibt er innen.
          const tief = innen * (falte + weit * (Math.abs(wind) > 0.05 ? windR : innen) * (0.6 + 0.4 * Math.sin(t * 3 + s * 3 + v))), raus = 4 * Math.max(0, Math.min(2.9 - Math.abs(z), H.fOben - 0.2 - y));
          vp[o++] = x0 + innen * Math.max(tief, -0.05 - raus);
          vp[o++] = y;
          vp[o++] = H.rail + z;
        }
      }
      vA.needsUpdate = true; vg.computeVertexNormals();
    };

    const P = new Vector3(), Q = new Quaternion(), E = new Euler(), blick = LEUTE.map((p) => p.yaw), schreck = LEUTE.map(() => -1), kopf = LEUTE.map(() => 0), ruhe = LEUTE.map(() => 1);
    let uhr = 0, vorher = 0, alter = -1, heim = 1, besuch = 0, laut = 0;
    /** Zurück auf Anfang: Alle sitzen wieder, alles liegt an seinem Platz. */
    const aufraeumen = (): void => { alter = -1; schreck.fill(-1); LEUTE.forEach((p, i) => { blick[i] = p.yaw; ruhe[i] = 1; }); };

    b.jeBild((t) => {
      const echt = Math.min(0.1, Math.max(0, t - vorher));
      vorher = t;
      const dx = RUMMEL.x < H.x0 ? H.x0 - RUMMEL.x : RUMMEL.x > H.x1 ? RUMMEL.x - H.x1 : 0, dz = Math.max(0, Math.abs(RUMMEL.z - H.rail) - 4), weg = Math.hypot(dx, dz, Math.max(0, B - 0.5 - RUMMEL.y, RUMMEL.y - H.first));
      const da = RUMMEL.probe || weg < SICHT;
      for (const m of leute) m.visible = da;
      for (const o of [pop, eimer, teller, blatt, kissen]) o.netz.visible = da;
      fan.visible = mieze.visible = knaeuel.visible = stoff.visible = tv.visible = da;
      if (!da) { if (alter >= 0) aufraeumen(); sprech.leer(); sprech.fertig(); return; }
      // Eigene Uhr: In der Zeitlupe schwebt alles, aber etwas weniger langsam als der Fahrer, damit man den Schreck ganz sieht
      const dt = echt * Math.pow(Math.max(0.05, RUMMEL.lupe), 0.62);
      uhr += dt;
      const drin = weg <= 0 && RUMMEL.y > B - 0.5;
      if (alter < 0 && weg < 2.5 + RUMMEL.tempo * 0.16 && RUMMEL.y > B - 1 && RUMMEL.y < H.first + 1 && dz <= 0) { alter = 0; besuch++; laut = 0; windR = RUMMEL.dx >= 0 ? 1 : -1; }
      if (alter >= 0) {
        alter += dt;
        // Wieder von vorn, sobald der Besuch weit genug weg ist
        if (alter > 2.2 && weg > 26) aufraeumen();
      }
      heim += ((alter < 0 ? 1 : 0) - heim) * (1 - Math.exp(-dt * 9));
      wind += ((drin ? Math.min(1, RUMMEL.tempo / 14) : 0) - wind) * (1 - Math.exp(-dt * (drin ? 7 : 1.6)));
      wehe(uhr);
      fan.rotation.y = uhr * 5;
      u.uT.value = uhr % 3600; u.uTakt.value = RUMMEL.takt % 1024;

      sprech.leer();
      LEUTE.forEach((p, i) => {
        const o = i * W, zu = Math.atan2(RUMMEL.x - p.x, RUMMEL.z - p.z), nah = Math.hypot(RUMMEL.x - p.x, RUMMEL.z - p.z);
        // Die Welle des Schreckens läuft mit dem Fahrer durchs Zimmer
        if (alter >= 0 && schreck[i]! < 0 && p.art !== 'nichts' && (nah < 5 + RUMMEL.tempo * 0.2 || alter > 1)) schreck[i] = 0;
        const a = schreck[i]!, los = a >= 0;
        if (los) schreck[i] = a + dt;
        ruhe[i]! += ((los ? 0 : 1) - ruhe[i]!) * (1 - Math.exp(-dt * 16));
        const r = ruhe[i]!, hops = los ? p.satz * Math.max(0, 4 * (a / 0.62) * (1 - a / 0.62)) + 0.4 * p.satz * Math.max(0, 4 * ((a - 0.66) / 0.4) * (1 - (a - 0.66) / 0.4)) * (a > 0.66 ? 1 : 0) : 0;
        if (los && nah < 30) blick[i]! += dreh(zu - blick[i]!) * (1 - Math.exp(-dt * 5)) * (a > 0.15 ? 1 : 0);
        // Vor dem Schreck schaut die Familie fern, danach dem Fahrer nach
        const ziel = los && nah < 40 ? Math.max(-1.1, Math.min(1.1, dreh(zu - blick[i]!))) : 0.12 * Math.sin(uhr * 0.4 + p.ph * 20);
        kopf[i]! += (ziel - kopf[i]!) * (1 - Math.exp(-dt * 14));
        const rudern = los && p.art === 'rudert' ? 2 * weich(0.02, 0.1, a) * (1 - weich(1.5, 1.8, a)) : 0, faust = los && p.art !== 'jubelt' ? weich(p.art === 'kopf' ? 2.3 : 1.7, p.art === 'kopf' ? 2.8 : 2.1, a) * (1 - weich(6.5, 7.2, a)) : 0;
        wandel[o] = blick[i]!; wandel[o + 1] = kopf[i]!; wandel[o + 2] = p.halt === HALT.tippt && !los ? 0.35 : 0; wandel[o + 3] = 0;
        wandel[o + 4] = los ? a : 9; wandel[o + 5] = !los ? 0 : p.art === 'kopf' ? -1 : p.art === 'jubelt' ? 1 : -0.02; wandel[o + 6] = 0; wandel[o + 7] = p.sitzt ? r : 0;
        wandel[o + 8] = 0; wandel[o + 9] = 0; wandel[o + 10] = 1; wandel[o + 11] = p.sitzH + hops; wandel[o + 12] = 0; wandel[o + 13] = los ? 0.16 * Math.sin(a * 11 + p.ph * 6) * Math.exp(-a * 1.6) : 0; wandel[o + 14] = Math.max(rudern, faust); wandel[o + 15] = 0;
        const ab = p.art === 'jubelt' ? 0.5 : p.art === 'kopf' ? 2.3 : 1.7;
        if (los && a > ab && a < ab + 3.2 && (i + besuch) % 3 !== 0) sprech.dazu(p.x, B + p.sitzH + 1.9 * p.gross, p.z, p.danach, a - ab, 0.75);
      });
      sprech.fertig();
      tW.needsUpdate = true;

      // Ton: ein gemeinsamer Aufschrei, Geschirr, dann schimpfen zwei hinterher
      if (alter >= 0) {
        const ort = { x: (H.x0 + H.x1) / 2, y: B + 1.5, z: H.rail }, stimme = (i: number, was: 'schubs' | 'schimpf' | 'lacht', kraft: number): void => { const p = LEUTE[i]!; RUMMEL.rempler.push({ was, wer: 'mensch', x: p.x, y: B + 1.5, z: p.z, kraft, stimme: p.ph }); };
        const plan: readonly (readonly [number, () => void])[] = [
          [0.02, () => { klang('cangguSchreck', ort, 1); stimme(besuch % 2 ? 1 : 6, 'schubs', 0.9); }], [0.12, () => stimme(0, 'schubs', 0.8)], [0.2, () => klang('cangguPopcorn', LEUTE[1]!, 0.9)], [0.3, () => klang('cangguMiau', LEUTE[3]!, 0.9)],
          [0.95, () => klang('cangguTeller', LEUTE[6]!, 1)], [1.3, () => stimme(9, 'lacht', 0.8)], [1.9, () => stimme(besuch % 2 ? 4 : 1, 'schimpf', 1)], [2.9, () => stimme(besuch % 2 ? 8 : 3, 'schimpf', 1)],
        ];
        while (laut < plan.length && alter > plan[laut]![0]) plan[laut++]![1]();
      }

      // Fliegendes. Vor dem Schreck liegt alles bereit, beim Aufräumen ploppt es klein wieder hinein.
      const A = Math.max(0, alter), gr = alter >= 0 ? 1 : weich(0.4, 1, heim);
      const lege = (v: Vielfach, i: number, f: Flug, s: number, flach: boolean): void => {
        const k = fliegt(f, A, P), t2 = Math.max(0, A - f.ab), w = k < 0 || t2 <= 0 ? (t2 <= 0 ? 0 : flach ? 0 : f.dreh) : t2 * f.dreh;
        v.setze(i, P, Q.setFromEuler(E.set(w, t2 > 0 ? f.dreh : 0, w * 0.6)), s);
      };
      FP.forEach((f, i) => { if (alter >= 0 && A > f.ab) lege(pop, i, f, 1, true); else pop.weg(i); });
      lege(eimer, 0, FE, gr, false);
      FT.forEach((f, i) => lege(teller, i, f, gr, true));
      FK.forEach((f, i) => lege(kissen, i, f, gr, false));
      FZ.forEach((f, i) => {
        if (alter < 0 || A <= f.ab) { if (i > 1) blatt.weg(i); else blatt.setze(i, P.set(143.35 + (i ? 0.27 : -0.27), B + 1.02, 45.98 + 0.05), Q.setFromEuler(E.set(-0.15, Math.PI - 0.3 + (i ? 0.25 : -0.25), 0)), gr); return; }
        const k = fliegt(f, A, P), s = A * 3 + i;
        // Papier segelt hin und her
        if (k >= 0) { P.x += 0.25 * Math.sin(s); Q.setFromEuler(E.set(1.2 + 0.7 * Math.sin(s * 1.3), i, 0.6 * Math.cos(s))); } else { P.x += 0.25 * Math.sin(f.ab + i); Q.setFromEuler(E.set(Math.PI / 2, 0, i)); }
        blatt.setze(i, P, Q, 1.15);
      });
      for (const v of [pop, eimer, teller, blatt, kissen]) v.fertig();
      // Katze: sitzt vor Oma, schießt mit gesträubtem Fell senkrecht hoch, landet und flitzt unter den Tisch
      const ka = A - 0.16, ks = ka > 0 && alter >= 0, kh = ks ? Math.max(0, 6.4 * ka - 4.9 * ka * ka) : 0, lauf = ks ? weich(1.4, 2.4, ka) : 0;
      mieze.position.set(144.6 + lauf * 0.3, B + 0.02 + kh, 40.75 - lauf * 1.6);
      mieze.rotation.set(ks && kh > 0 ? 0.5 * Math.sin(ka * 7) : 0, 0.4 + (ks && kh > 0 ? ka * 7 : 0) + lauf * 2.6, 0);
      mieze.scale.setScalar(gr * 1.25 * (ks && kh > 0 ? 1.22 : 1));
      // Omas Wolle rollt quer durchs Zimmer
      const kn = Math.max(0, A - 0.2), kw = 2.6 * (1 - Math.exp(-kn * 0.9));
      knaeuel.position.set(143.3 + kw * 0.9, B + 0.16 + (kn > 0 ? 0.7 * Math.abs(Math.sin(kn * 4.4)) * Math.exp(-kn * 1.5) : 0), 40.85 + kw * 0.12);
      knaeuel.rotation.set(0, 0, -kw / 0.16); knaeuel.scale.setScalar(gr);
    });
  });
}
