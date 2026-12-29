/** src/look/weit/mengeBlase.ts: kleine Comic-Blasen über Leuten, die der Fahrer geschubst hat. Ein Zeichenaufruf, die Bilder sind gemalt und brauchen keine Übersetzung. */
import { CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { BLASE } from './mengeSchubs';
import { RUMMEL } from './rummel';

const MAX = 24, B = 256;
export interface Blasen { leer(): void; dazu(x: number, y: number, z: number, bild: number, alter: number, gross?: number): void; fertig(): void }

function bilder(): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = B * 3; c.height = B * 2;
  if (!g) return c;
  const feld = (i: number, rand: string, mal: () => void): void => {
    g.save(); g.translate((i % 3) * B + B / 2, Math.floor(i / 3) * B + B / 2 - 14);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, 0, 108, 82, 0, Math.PI * 0.62, Math.PI * 2.44); g.lineTo(-6, 126); g.closePath();
    g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 13; g.strokeStyle = rand; g.stroke();
    mal(); g.restore();
  };
  const wort = (w: string, farbe: string, px: number): void => { g.rotate(-0.07); g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${px}px "Arial Black", "Arial Rounded MT Bold", sans-serif`; g.fillText(w, 0, 4, 186); };
  feld(BLASE.hey, '#1c2430', () => wort('HEY!', '#d8262c', 78));
  feld(BLASE.fluch, '#d8262c', () => wort('#@*!', '#1c2430', 80));
  feld(BLASE.wolke, '#d8262c', () => {
    g.fillStyle = '#4a5361'; g.beginPath(); for (const [x, y, r] of [[-34, -14, 28], [0, -28, 34], [36, -14, 28], [2, -4, 34]] as const) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill();
    g.fillStyle = '#ffc81e'; g.beginPath(); for (const [i, [x, y]] of ([[8, 14], [-18, 48], [0, 46], [-10, 74], [26, 36], [8, 38], [22, 14]] as const).entries()) { if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill();
  });
  feld(BLASE.herz, '#ff5f8f', () => { g.fillStyle = '#ff3d73'; g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-92, -8, -44, -66, 0, -24); g.bezierCurveTo(44, -66, 92, -8, 0, 50); g.fill(); });
  feld(BLASE.haha, '#1c2430', () => wort('HA HA!', '#1b7f4b', 66));
  // Puh: grinst mit Schweißtropfen
  feld(BLASE.puh, '#1c2430', () => {
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill();
    g.strokeStyle = '#1c2430'; g.lineWidth = 9; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * 21, -8, 10, Math.PI, 0); g.stroke(); }
    g.beginPath(); g.arc(0, 8, 28, 0.25, Math.PI - 0.25); g.stroke();
    g.fillStyle = '#3da9e8'; g.beginPath(); g.moveTo(50, -62); g.quadraticCurveTo(76, -26, 50, -24); g.quadraticCurveTo(26, -26, 50, -62); g.fill();
  });
  return c;
}

export function blasen(own: { geometries: { dispose(): void }[] }): Blasen & { readonly mesh: Mesh } {
  const g = new InstancedBufferGeometry(), pl = new PlaneGeometry(1, 1), ort = new Float32Array(MAX * 4), bild = new Float32Array(MAX), a = new InstancedBufferAttribute(ort, 4), b = new InstancedBufferAttribute(bild, 1), karte = new CanvasTexture(bilder());
  karte.colorSpace = SRGBColorSpace; karte.anisotropy = 4;
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pl.getAttribute(k));
  g.setIndex(pl.index);
  a.setUsage(DynamicDrawUsage); b.setUsage(DynamicDrawUsage);
  g.setAttribute('iOrt', a); g.setAttribute('iBild', b);
  g.instanceCount = 0;
  own.geometries.push(g, karte);
  const m = new MeshBasicMaterial({ name: 'menge:blase', map: karte, transparent: true, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iOrt;\nattribute float iBild;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = ( vec2( mod( iBild, 3.0 ), 1.0 - floor( iBild / 3.0 ) ) + uv ) / vec2( 3.0, 2.0 );')
      .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4( iOrt.xyz, 1.0 );\nmvPosition.xy += vec2( position.x, position.y + 0.5 ) * iOrt.w * clamp( -mvPosition.z * 0.15, 0.3, 1.25 );\ngl_Position = projectionMatrix * mvPosition;');
  };
  m.customProgramCacheKey = () => 'menge-blase';
  const mesh = new Mesh(g, m);
  mesh.name = 'menge:blase'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  let n = 0;
  return {
    mesh,
    leer() { n = 0; },
    dazu(x, y, z, welches, alter, gross = 0.8) {
      if (n >= MAX || welches < 0 || alter <= 0) return;
      // Ploppt auf und federt nach
      const s = gross * (1 - Math.exp(-alter * 13) * Math.cos(alter * 19));
      ort.set([x, y + 0.03 * Math.sin(alter * 5), z, s], n * 4); bild[n++] = welches;
    },
    fertig() {
      if (RUMMEL.probe && n === 0) { ort.set([RUMMEL.x, RUMMEL.y + 2, RUMMEL.z, 0.01], 0); bild[0] = 0; n = 1; }
      g.instanceCount = n; mesh.visible = n > 0;
      if (n > 0) { a.needsUpdate = true; b.needsUpdate = true; }
    },
  };
}
