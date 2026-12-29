/** Wiederkehrende Gegenstände und Einstellungen der Kuriernacht. */
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { DEFAULT_BOARD } from '../core/types';
import { createBoardModel } from '../render/skater/board';
import type { P3 } from './puppe';
import type { Einstellung, Regie } from './regie';
import { liefertasche, sandwich, TASCHE_AM_RUECKEN } from './requisiten';

export const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const hand = [0, 0.042, -0.01] as const;
export const brett = (): Group => createBoardModel({...DEFAULT_BOARD,streifen:0}).group;
export const block = (farbe: string, ...mass: P3): Mesh => new Mesh(new BoxGeometry(...mass), new MeshStandardMaterial({ color: farbe }));
export const nah = (wer: string, von: P3, zeile: string, los: (r: Regie) => void, brenn = 28): Einstellung =>
  ({ kam: { von, auf: { wer, plus: [0, -0.11, 0] }, brenn, brennNach: brenn - 2 }, zeile, vor: 0.38, nach: 0.55, los });

export function kurier(r: Regie, mitBrett = true) {
  const sub = r.p('sub');
  const lieferung = liefertasche(mitBrett);
  r.eigen.add(lieferung);
  const tasche = lieferung.gruppe;
  tasche.name = 'lieferung';
  r.gib(tasche, sub.knochen.spine_03, TASCHE_AM_RUECKEN);
  return sub.hand('lr', 'locker');
}

export function tor(r: Regie): Group {
  const g = new Group();
  for (let i = -10; i < 10; i++) r.gib(block('#19555c', 0.043, 3.2, 0.045), g, [(i + 0.5) * 0.44, 1.6, 0]);
  for (const y of [0.2, 0.85, 2.45, 3.15]) r.gib(block('#24727b', 8.8, 0.065, 0.055), g, [0, y, 0]);
  r.gib(g, r.welt, [40, 0, 64.9]);
  return g;
}

/** Nur Eigennamen, Zahlen und Piktogramme auf den Requisiten. */
export function papier(b: number, h: number, text: string, zweite = '', foto = false, gelb = false): Mesh {
  const c = document.createElement('canvas');
  c.width = 768; c.height = Math.round(768 * h / b);
  const k = c.getContext('2d')!, H = c.height;
  k.fillStyle = gelb ? '#ffd015' : '#fff4d8'; k.fillRect(0, 0, 768, H);
  k.fillStyle = '#dc4226'; k.fillRect(0, 0, 768, 14); k.fillRect(0, H - 14, 768, 14);
  if (foto) {
    k.fillStyle = '#18494d'; k.fillRect(30, 30, 708, H * 0.45);
    k.fillStyle = '#6bd6d6'; k.beginPath(); k.roundRect(69, H * 0.18, 630, H * 0.27, 60); k.fill();
    k.fillStyle = '#ffeac5'; k.fillRect(365, H * 0.07, 32, H * 0.2); k.fillRect(365, H * 0.07, 105, 20);
    for (let i = 0; i < 4; i++) k.fillRect(150, H * (0.28 + i * 0.042), 460, 7);
  }
  k.textAlign = 'center'; k.textBaseline = 'middle';
  k.font = '900 ' + Math.floor(gelb ? H * 0.74 : Math.min(174, H * (zweite ? 0.33 : 0.56))) + 'px system-ui';
  k.fillStyle = '#18333c'; k.fillText(text, 384, H * (foto ? 0.62 : zweite ? 0.31 : 0.5), 685);
  k.fillStyle = '#bd3422'; k.fillText(zweite, 384, H * (foto ? 0.86 : 0.72), 674);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(b, h), new MeshBasicMaterial({ map, toneMapped: false }));
}

export function vier(r: Regie, x: number, y: number, z: number): Group {
  const g = new Group();
  for (let i = 0; i < 4; i++) {
    const brot = sandwich();
    r.gib(brot, g, [0, 0.041, (i - 1.5) * 0.098], [0, i * 0.025, 0]);
    r.gib(papier(0.094, 0.046, 'SUB'), brot, [0, 0.038, 0], [-Math.PI / 2, 0, 0]);
  }
  r.gib(g, r.welt, [x, y, z]);
  return g;
}

export function marken(r: Regie): void {
  for (const x of [34, 42]) {
    r.gib(block('#ffd339', 0.24, 0.105, 0.12), r.welt, [x, 0.5, 46]);
    r.gib(block('#fff5cc', 0.11, 0.02, 2), r.welt, [x, 0.02, 46]);
  }
}
