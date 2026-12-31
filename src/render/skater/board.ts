/**
 * src/render/skater/board.ts: Brettmodell in zwei Zeichenaufrufen. Deck (Griptape, Unterseite mit Grafik und Stickern,
 * Sperrholzkante) mit einem gemeinsamen Bild, Fahrwerk (Achsen, Schrauben, Rollen) mit Farben im Vertex. Rollen drehen und
 * Achsen lenken im Vertexshader. Ursprung = Mitte der Deckoberseite, Nose = -z, Rollen berühren y = -DECK_STACK_HEIGHT.
 */

import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DataTexture, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh,
  MeshStandardMaterial, Shape, SRGBColorSpace, Vector2, type Texture,
} from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { TUNING } from '../../core/tuning';
import type { BoardConfig, TruckColorId, WheelId } from '../../core/types';
import type { BoardModel } from '../types';
import { makeCanvas, renderBlueScreen, renderDeckBottom, renderDeckTop, renderPlies, renderWheelCap } from './boardArt';
import { createDeckGeometry, DECK, DECK_STACK_HEIGHT } from './deckGeometry';

export const TRUCK_COLORS: Readonly<Record<TruckColorId, { color: string; metalness: number; roughness: number; label: string }>> = {
  raw: { color: '#b4b8bd', metalness: 0.85, roughness: 0.42, label: 'Raw' },
  black: { color: '#1f2023', metalness: 0.4, roughness: 0.5, label: 'Black' },
  gold: { color: '#c99a35', metalness: 0.95, roughness: 0.36, label: 'Gold' },
  red: { color: '#b3372a', metalness: 0.35, roughness: 0.45, label: 'Red' },
};

export const WHEEL_STYLES: Readonly<Record<WheelId, { color: string; durometer: string; label: string }>> = {
  white99a: { color: '#efe9da', durometer: '99A', label: 'White 99A' },
  blue101a: { color: '#2f6df6', durometer: '101A', label: 'Blue 101A' },
  green97a: { color: '#3ec46d', durometer: '97A', label: 'Green 97A' },
  orange99a: { color: '#ff8a2a', durometer: '99A', label: 'Orange 99A' },
};

/** Local y (below the deck top) of the part that touches a rail: trucks for truck grinds, the deck bottom for slides. */
export const BOARD_CONTACT_Y = {
  truck: -(DECK.thickness + DECK.truckHeight - 0.012),
  deck: -DECK.thickness,
  wheel: -DECK_STACK_HEIGHT,
} as const;

const AXLE_Y = -(DECK.thickness + DECK.truckHeight);
const DEG = Math.PI / 180;
const BLUE_SCREEN_GLOW = 1.2;

/** Gemeinsames Deckbild: oben Grip, Mitte Unterseite, unten die Lagen. */
const AW = 2048;
const AH = 1024;
const FELD = { oben: [0, 480], unten: [480, 960], kante: [964, 1020] } as const;

export interface BoardModelExtras extends BoardModel {
  /** Spin the wheels for a rolled distance (metres). */
  roll(distanceM: number): void;
  /** Deck neigen und Achsen einlenken, Grad um die Längsachse. */
  lenke(grad: number): void;
  readonly wheelAngle: number;
  /** Achsen und Rollen, auch für die verrückten Bretter. */
  readonly fahrwerk: Mesh;
  readonly triangles: number;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d');
  if (!x) throw new Error('board: no 2d context');
  return x;
}

function zufall(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** Farbbild und Rauheitsbild des Decks samt Gebrauchsspuren. */
function deckBilder(config: BoardConfig): { farbe: HTMLCanvasElement; rau: HTMLCanvasElement } {
  const farbe = makeCanvas(AW, AH);
  const c = ctx2d(farbe);
  const [o0, o1] = FELD.oben;
  const [u0, u1] = FELD.unten;
  c.drawImage(renderDeckTop(config.grip), 0, o0, AW, o1 - o0);
  if(config.streifen===undefined)c.drawImage(renderDeckBottom(config), 0, u0, AW, u1 - u0);
  else {
    c.fillStyle='#dca770'; c.fillRect(0,u0,AW,u1-u0);
    for(let i=0;i<config.streifen;i++) {
      c.fillStyle=['#08c7bb','#ff2f92','#ff6a13','#ffce12','#9b123e','#fffcee'][i] ?? '#dca770';
      c.fillRect(0,u0+(u1-u0)*(0.36+i*0.1),AW,(u1-u0)*0.08);
    }
  }
  c.drawImage(renderPlies(1024, 64), 0, FELD.kante[0] - 4, AW, AH - FELD.kante[0] + 4);
  const r = zufall(4711);

  // Grip: feines Korn, abgetretene Stellen unter den Schuhen, Staub, helle Kanten.
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(255,250,240,0.055)' : 'rgba(0,0,0,0.13)';
    c.fillRect(r() * AW, o0 + r() * (o1 - o0), 1.6, 1.6);
  }
  const fleck = (x: number, y: number, rx: number, ry: number, farb: string, a: number): void => {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${farb},${a})`);
    g.addColorStop(0.6, `rgba(${farb},${a * 0.55})`);
    g.addColorStop(1, `rgba(${farb},0)`);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  c.save();
  c.beginPath();
  c.rect(0, o0, AW, o1 - o0);
  c.clip();
  fleck(AW * 0.73, o0 + 230, 190, 210, '120,117,110', 0.16);
  fleck(AW * 0.10, o0 + 240, 170, 200, '126,122,114', 0.18);
  fleck(AW * 0.80, o0 + 90, 150, 110, '150,145,136', 0.15);
  for (let i = 0; i < 26; i++) fleck(r() * AW, o0 + r() * 480, 30 + r() * 90, 20 + r() * 50, '140,136,128', 0.04 + r() * 0.05);
  // Acht Schrauben
  for (const z of [-1, 1]) for (const dz of [-1, 1]) for (const dx of [-1, 1]) {
    const x = AW * (0.5 + (z * DECK.truckZ + dz * 0.021) / DECK.length);
    const y = o0 + 240 + dx * 47;
    c.fillStyle = '#0d0d0e';
    c.beginPath();
    c.arc(x, y, 11, 0, 7);
    c.fill();
    c.fillStyle = '#a8adb1';
    c.beginPath();
    c.arc(x, y, 8, 0, 7);
    c.fill();
    c.strokeStyle = '#3a3c3e';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(x - 5, y - 5);
    c.lineTo(x + 5, y + 5);
    c.moveTo(x + 5, y - 5);
    c.lineTo(x - 5, y + 5);
    c.stroke();
  }
  c.restore();

  // Unterseite: Rutschspuren quer in der Mitte, Kratzer längs, abgeschliffene Enden bis aufs Holz.
  c.save();
  c.beginPath();
  c.rect(0, u0, AW, u1 - u0);
  c.clip();
  for (let i = 0; i < 120; i++) {
    const x = AW * (0.5 + (r() + r() - 1) * 0.17);
    const y = u0 + r() * 480;
    const l = 40 + r() * 260;
    c.strokeStyle = r() < 0.62 ? `rgba(226,196,150,${(0.10 + r() * 0.34).toFixed(3)})` : `rgba(58,50,44,${(0.08 + r() * 0.2).toFixed(3)})`;
    c.lineWidth = 0.8 + r() * 3.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 36, y + l);
    c.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const x = r() * AW;
    const y = u0 + r() * 480;
    c.strokeStyle = `rgba(232,208,168,${(0.07 + r() * 0.2).toFixed(3)})`;
    c.lineWidth = 0.7 + r() * 1.6;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 320, y + (r() - 0.5) * 40);
    c.stroke();
  }
  for (const [x, w] of [[0, 1], [AW, -1]] as const) {
    for (let i = 0; i < 170; i++) {
      const t = r() * r();
      c.fillStyle = `rgba(${200 + r() * 26},${164 + r() * 22},${112 + r() * 22},${(0.75 * (1 - t)).toFixed(3)})`;
      const px = x + w * t * 190;
      c.fillRect(px - 14, u0 + 90 + r() * 300, 8 + r() * 34, 2 + r() * 12);
    }
  }
  c.restore();
  // Kante: Macken
  for (let i = 0; i < 150; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(70,48,28,0.28)' : 'rgba(250,232,200,0.3)';
    c.fillRect(r() * AW, FELD.kante[0] + r() * 50, 4 + r() * 30, 2 + r() * 8);
  }

  const rau = makeCanvas(AW / 4, AH / 4);
  const g = ctx2d(rau);
  g.fillStyle = 'rgb(0,240,0)';
  g.fillRect(0, 0, AW / 4, AH / 4);
  g.fillStyle = 'rgb(0,104,0)';
  g.fillRect(0, u0 / 4, AW / 4, 120);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(0,${150 + r() * 70},0,0.35)`;
    g.fillRect(r() * 512, u0 / 4 + r() * 120, 1 + r() * 26, 1 + r() * 2);
  }
  g.fillStyle = 'rgb(0,175,0)';
  g.fillRect(0, u1 / 4, AW / 4, 16);
  return { farbe, rau };
}

const feldV = (f: readonly [number, number], v: number): number => 1 - (f[1] - v * (f[1] - f[0])) / AH;

/** Deck mit einem Material: die drei Gruppen auf ihr Feld im gemeinsamen Bild legen. */
function deckGeometrie(): BufferGeometry {
  const g = createDeckGeometry();
  const uv = g.getAttribute('uv');
  const idx = g.index as BufferAttribute;
  const fertig = new Uint8Array(uv.count);
  for (const gr of g.groups) {
    const f = gr.materialIndex === 0 ? FELD.oben : gr.materialIndex === 1 ? FELD.unten : FELD.kante;
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      const v = idx.getX(i);
      if (fertig[v]) continue;
      fertig[v] = 1;
      uv.setXY(v, gr.materialIndex === 2 ? uv.getX(v) / 6 : uv.getX(v), feldV(f, uv.getY(v)));
    }
  }
  g.clearGroups();
  return g;
}

type Teilart = 'achse' | 'stahl' | 'gummi' | 'rolle' | 'schraube';
const FARBE: Record<Teilart, readonly [string, number, number]> = {
  achse: ['#ffffff', 0.85, 0.42], // Farbe kommt aus der Einstellung
  stahl: ['#9a9fa5', 0.9, 0.34],
  gummi: ['#c9512c', 0, 0.7],
  rolle: ['#ffffff', 0, 0.52],
  schraube: ['#4b4e52', 0.8, 0.45],
};

/** Achsen, Lenkgummis, Schrauben und Rollen in einem Netz. aTeil: Achse (±1, ±2 = lenkt mit), Rolle, Metall, Rauheit. */
function fahrwerkGeometrie(): { geo: BufferGeometry; achsen: Uint8Array } {
  const teile: BufferGeometry[] = [];
  const art: Teilart[] = [];
  const add = (g0: BufferGeometry, a: Teilart, z: number, lenkt: boolean, m?: Matrix4): void => {
    let g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (m) g.applyMatrix4(m);
    if (a !== 'rolle') g = toCreasedNormals(g, 0.7);
    const n = g.getAttribute('position').count;
    const p = g.getAttribute('position');
    const uv = new Float32Array(n * 2);
    const teil = new Float32Array(n * 4);
    const [, metall, rau] = FARBE[a];
    for (let i = 0; i < n; i++) {
      if (a === 'rolle') {
        const y = (p.getY(i) - AXLE_Y) / DECK.wheelRadius;
        const zz = (p.getZ(i) - z) / DECK.wheelRadius;
        const sp = p.getX(i) > 0 ? 1 : -1;
        uv[i * 2] = 0.5 + 0.478 * zz * sp;
        uv[i * 2 + 1] = 0.5 + 0.478 * y;
      } else uv.set([0.004, 0.004], i * 2);
      teil.set([Math.sign(z) * (lenkt ? 2 : 1), a === 'rolle' ? 1 : 0, metall, rau], i * 4);
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('aTeil', new BufferAttribute(teil, 4));
    teile.push(g);
    art.push(a);
  };
  const T = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
  const quer = new Matrix4().makeRotationZ(Math.PI / 2);
  const w = DECK.wheelWidth / 2;
  const R = DECK.wheelRadius;
  const profil = [[0.0105, 0.42], [0.0135, 0.5], [0.0145, 0.8], [0.021, 0.93], [0.0275, 0.93], [0.0312, 0.78], [0.033, 0.5], [0.033, 0]] as const;
  const punkte = [...profil.map(([r, h]) => new Vector2((r / 0.033) * R, h * w)), ...profil.slice(0, -1).reverse().map(([r, h]) => new Vector2((r / 0.033) * R, -h * w))].reverse();
  for (const s of [-1, 1]) {
    const z = s * DECK.truckZ;
    // Grundplatte, zur Achse hin schmaler
    const pl = new Shape([new Vector2(-0.028, -0.041), new Vector2(0.028, -0.041), new Vector2(0.031, -0.036), new Vector2(0.031, 0.036), new Vector2(0.028, 0.041), new Vector2(-0.028, 0.041), new Vector2(-0.031, 0.036), new Vector2(-0.031, -0.036)]);
    add(new ExtrudeGeometry(pl, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0025, bevelSegments: 1 }), 'achse', z, false, T(0, -DECK.thickness - 0.002, z).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    add(new CylinderGeometry(0.016, 0.022, 0.014, 10), 'achse', z, false, T(0, -DECK.thickness - 0.013, z - s * 0.014));
    // Lenkgummis und Königszapfen, schräg zur Mitte
    const kipp = T(0, -DECK.thickness - 0.032, z - s * 0.012).multiply(new Matrix4().makeRotationX(s * 0.42));
    add(new CylinderGeometry(0.0135, 0.0135, 0.011, 12), 'gummi', z, false, kipp.clone().multiply(T(0, 0.009, 0)));
    add(new CylinderGeometry(0.0125, 0.0105, 0.010, 12), 'gummi', z, false, kipp.clone().multiply(T(0, -0.013, 0)));
    add(new CylinderGeometry(0.0052, 0.0052, 0.05, 8), 'stahl', z, false, kipp.clone().multiply(T(0, -0.006, 0)));
    add(new CylinderGeometry(0.0085, 0.0085, 0.007, 6), 'stahl', z, false, kipp.clone().multiply(T(0, -0.025, 0)));
    // Achskörper: dicker Balken mit Dreieck zum Zapfen und Drehpunkt
    const hx = DECK.axleHalf - w - 0.002;
    const balken = [[0.0095, -hx], [0.0118, -hx + 0.004], [0.0125, -0.03], [0.0155, -0.012], [0.0155, 0.012], [0.0125, 0.03], [0.0118, hx - 0.004], [0.0095, hx]].map(([r, h]) => new Vector2(r, h));
    add(new LatheGeometry(balken, 12), 'achse', z, true, T(0, AXLE_Y, z).multiply(quer));
    const drei = new Shape([new Vector2(-0.036, 0), new Vector2(0.036, 0), new Vector2(0.014, 0.027), new Vector2(-0.014, 0.027)]);
    add(new ExtrudeGeometry(drei, { depth: 0.013, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.002, bevelSegments: 1 }), 'achse', z, true, T(0, AXLE_Y + 0.003, z - 0.0065));
    add(new CapsuleGeometry(0.0065, 0.018, 3, 8), 'achse', z, true, T(0, AXLE_Y + 0.018, z + s * 0.017).multiply(new Matrix4().makeRotationX(-s * 0.8)));
    add(new CylinderGeometry(0.004, 0.004, DECK.axleHalf * 2 + DECK.wheelWidth - 0.004, 8), 'stahl', z, true, T(0, AXLE_Y, z).multiply(quer));
    for (const e of [-1, 1]) {
      add(new CylinderGeometry(0.0072, 0.0072, 0.006, 6), 'stahl', z, true, T(e * (DECK.axleHalf + w * 0.58), AXLE_Y, z).multiply(quer));
      add(new LatheGeometry(punkte, 22), 'rolle', z, true, T(e * DECK.axleHalf, AXLE_Y, z).multiply(quer));
      for (const dz of [-1, 1]) add(new CylinderGeometry(0.0048, 0.0048, 0.007, 6), 'schraube', z, false, T(e * 0.0205, -DECK.thickness - 0.010, z + dz * 0.031));
    }
  }
  const geo = mergeGeometries(teile, false);
  const n = geo.getAttribute('position').count;
  const farben = new Float32Array(n * 3);
  const achsen = new Uint8Array(n);
  const f = new Color();
  let o = 0;
  teile.forEach((t, i) => {
    const a = art[i] as Teilart;
    const c = t.getAttribute('position').count;
    f.set(FARBE[a][0]);
    for (let k = 0; k < c; k++, o++) {
      farben.set([f.r, f.g, f.b], o * 3);
      achsen[o] = a === 'achse' ? 1 : 0;
    }
    t.dispose();
  });
  geo.setAttribute('color', new BufferAttribute(farben, 3));
  return { geo, achsen };
}

function bild(c: HTMLCanvasElement, srgb = true): CanvasTexture {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Belohnung für alle Trophäen (levels/weit/aufgaben.ts): Das ganze Brett ist aus Gold. */
const GOLD = '#ffb521';

export function createBoardModel(config: BoardConfig, gold = false): BoardModelExtras {
  const group = new Group();
  group.name = 'board';

  const schwarz = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  schwarz.needsUpdate = true;
  const deckMat = new MeshStandardMaterial({ name: 'brett:deck', roughness: gold ? 0.42 : 1, metalness: gold ? 0.72 : 0, emissive: new Color('#ffffff'), emissiveMap: schwarz, emissiveIntensity: BLUE_SCREEN_GLOW });
  const deckGeo = deckGeometrie();
  const deck = new Mesh(deckGeo, deckMat);
  deck.name = 'board:deck';
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const uRoll = { value: 0 };
  const uLenk = { value: 0 };
  const fahrMat = new MeshStandardMaterial({ name: 'brett:fahrwerk', vertexColors: true, roughness: 1, metalness: 1 });
  fahrMat.onBeforeCompile = (sh) => {
    sh.uniforms.uRoll = uRoll;
    sh.uniforms.uLenk = uLenk;
    const dreh = /* glsl */ `
      float brR = uRoll * aTeil.y;
      float brL = abs( aTeil.x ) > 1.5 ? uLenk * -sign( aTeil.x ) : 0.0;
      mat3 brM = mat3( cos( brL ), 0.0, - sin( brL ), 0.0, 1.0, 0.0, sin( brL ), 0.0, cos( brL ) )
        * mat3( 1.0, 0.0, 0.0, 0.0, cos( brR ), sin( brR ), 0.0, - sin( brR ), cos( brR ) );`;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTeil; varying vec2 vMR; uniform float uRoll; uniform float uLenk;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${dreh}\nobjectNormal = brM * objectNormal; vMR = aTeil.zw;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 brO = vec3( 0.0, ${AXLE_Y.toFixed(5)}, sign( aTeil.x ) * ${DECK.truckZ.toFixed(5)} );
        transformed = brM * ( transformed - brO ) + brO;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMR;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;');
  };
  const { geo: fahrGeo, achsen } = fahrwerkGeometrie();
  const fahrwerk = new Mesh(fahrGeo, fahrMat);
  fahrwerk.name = 'board:fahrwerk';
  fahrwerk.castShadow = true;
  fahrwerk.receiveShadow = true;
  group.add(fahrwerk);

  const tris = (g: BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  const triangles = tris(deckGeo) + tris(fahrGeo);

  let deckTex: Texture | null = null;
  let rauTex: Texture | null = null;
  let rollTex: Texture | null = null;
  let blau: Texture | null = null;
  let wheelAngle = 0;

  const setConfig = (next: BoardConfig): void => {
    const max = Math.max(0, Math.floor(TUNING.MAX_STICKERS));
    const cfg = next.stickers.length > max ? { ...next, stickers: next.stickers.slice(0, max) } : next;
    deckTex?.dispose();
    rauTex?.dispose();
    rollTex?.dispose();
    const b = deckBilder(cfg);
    if (gold) {
      const x = ctx2d(b.farbe);
      x.globalAlpha = 0.86;
      x.fillStyle = GOLD;
      x.fillRect(0, 0, b.farbe.width, b.farbe.height);
      x.globalAlpha = 1;
    }
    deckTex = bild(b.farbe);
    rauTex = bild(b.rau, false);
    const neu = deckMat.map === null;
    deckMat.map = deckTex;
    deckMat.roughnessMap = rauTex;
    if (neu) deckMat.needsUpdate = true;
    const t = TRUCK_COLORS[gold ? 'gold' : cfg.trucks] ?? TRUCK_COLORS.raw;
    const f = new Color(t.color);
    const col = fahrGeo.getAttribute('color') as BufferAttribute;
    const teil = fahrGeo.getAttribute('aTeil') as BufferAttribute;
    for (let i = 0; i < achsen.length; i++) {
      if (!achsen[i]) continue;
      col.setXYZ(i, f.r, f.g, f.b);
      teil.setZ(i, t.metalness);
      teil.setW(i, t.roughness);
    }
    col.needsUpdate = true;
    teil.needsUpdate = true;
    const w = WHEEL_STYLES[cfg.wheels] ?? WHEEL_STYLES.white99a;
    rollTex = bild(renderWheelCap(w.color, w.durometer));
    const erst = fahrMat.map === null;
    fahrMat.map = rollTex;
    if (erst) fahrMat.needsUpdate = true;
  };
  setConfig(config);

  return {
    group,
    fahrwerk,
    triangles,
    setConfig,
    setDeckOverride(mode) {
      if (mode === 'blueScreen' && !blau) {
        const c = makeCanvas(AW / 2, AH / 2);
        const x = ctx2d(c);
        x.fillStyle = '#000';
        x.fillRect(0, 0, AW / 2, AH / 2);
        x.drawImage(renderBlueScreen(), 0, FELD.unten[0] / 2, AW / 2, 240);
        blau = bild(c);
      }
      deckMat.emissiveMap = mode === 'blueScreen' && blau ? blau : schwarz;
    },
    roll(distanceM) {
      if (!Number.isFinite(distanceM)) return;
      wheelAngle = (wheelAngle - distanceM / DECK.wheelRadius) % (Math.PI * 2);
      uRoll.value = wheelAngle;
    },
    lenke(grad) {
      deck.rotation.z = grad * DEG;
      uLenk.value = grad * 1.25 * DEG;
    },
    get wheelAngle() {
      return wheelAngle;
    },
    dispose() {
      deckGeo.dispose();
      fahrGeo.dispose();
      deckMat.dispose();
      fahrMat.dispose();
      for (const t of [deckTex, rauTex, rollTex, blau, schwarz]) t?.dispose();
    },
  };
}
