/**
 * src/mehr/sicht.ts: was über dem Bild eines Spielers von den anderen zu sehen ist: Pfeil zu jedem Gegner, Schein vom Rand, wenn Feuer
 * kommt, und die Zahl nach einem Treffer. Online gibt es davon eine über das ganze Bild, an einem Bildschirm eine je Fenster.
 */
import { Vector3, type Camera } from 'three';
import { sprache, t } from '../core/sprache';
import type { Vec3 } from '../core/types';
import { el, setClass, setText } from '../ui/dom';
import { formatScore } from '../ui/format';
import type { Spiel } from './krone';
import { M } from './werte';

/** Ein Ball, der auf mich zukommt, und seine Farbe. */
export interface Gefahr { readonly ort: Vec3; readonly farbe: string }
interface Zeichen { readonly node: HTMLElement; readonly weit: HTMLElement; readonly pfeil: HTMLElement }

/** Ein Punktestand. In der Kronenjagd sind es Zehntelsekunden. */
export const wert = (n: number, spiel: Spiel): string => (spiel === 'krone' ? t('{n} s', { n: (n / 10).toFixed(1).replace('.', sprache() === 'de' ? ',' : '.') }) : formatScore(n));
/** Säulen am Ende einer Runde. */
export function saeulen(spiel: Spiel, werte: readonly { readonly n: number; readonly farbe: string; readonly krone: boolean; readonly name?: string }[]): HTMLElement {
  const hoch = Math.max(1, ...werte.map((w) => w.n));
  return el('div', 'zwei__saeulen', ...werte.map((w) => {
    const b = el('div', 'zwei__balken'), s = el('div', 'zwei__saeule', w.krone ? el('span', 'zwei__krone', '♛') : null, el('span', '', wert(w.n, spiel)), b, w.name ? el('span', 'zwei__platz', w.name) : null);
    b.style.height = `${(62 * w.n) / hoch}%`;
    s.style.setProperty('--farbe', w.farbe);
    return s;
  }));
}
export const minuten = (s: number): string => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

export class Sicht {
  readonly wurzel: HTMLElement;
  private readonly rand = el('div', 'zwei__rand');
  private readonly treffer = el('div', 'zwei__treffer');
  private readonly zeichen: readonly Zeichen[];
  private readonly v = new Vector3();
  private randAn = 0;
  private readonly krone: Zeichen;

  /** farben = je Gegner eine. */
  constructor(farben: readonly string[]) {
    const zeichen = (f: string, dazu: HTMLElement | null = null): Zeichen => {
      const weit = el('span', ''), pfeil = el('div', 'zwei__pfeil'), node = el('div', `zwei__marke${dazu ? ' zwei__marke--krone' : ''}`, dazu, weit, pfeil);
      node.style.setProperty('--farbe', f);
      node.hidden = true;
      return { node, weit, pfeil };
    };
    this.zeichen = farben.map((f) => zeichen(f));
    this.krone = zeichen('var(--gelb)', el('b', '', '♛'));
    this.wurzel = el('div', 'zwei__sicht', this.rand, this.treffer, ...this.zeichen.map((z) => z.node), this.krone.node);
  }

  /** Wo die Krone ist, wenn ich sie nicht habe. Im Bild sieht man sie selbst, darum zeigt das Zeichen nur vom Rand zu ihr. */
  kroneBei(cam: Camera, b: number, h: number, ich: Vec3, ort: Vec3 | null, farbe: string | null): void {
    const z = this.krone;
    this.zeige(z, cam, b, h, ich, ort);
    if (ort) z.node.style.setProperty('--farbe', farbe ?? 'var(--gelb)');
  }
  /** b, h = Größe in den Einheiten dieses Kastens. Bewegt wird nur mit transform und opacity. */
  bild(cam: Camera, b: number, h: number, dt: number, ich: Vec3, gegner: readonly (Vec3 | null)[], feuer: Gefahr | null): void {
    this.zeichen.forEach((z, i) => this.zeige(z, cam, b, h, ich, gegner[i] ?? null));
    const { v } = this;
    let ziel = 0;
    if (feuer) {
      const ball = feuer.ort;
      v.set(ball.x, ball.y, ball.z).applyMatrix4(cam.matrixWorldInverse);
      // Links, rechts oder hinten (unten im Bild). Was vorn schon zu sehen ist, braucht kaum Schein.
      const w = Math.atan2(v.x, -v.z), nah = Math.hypot(ball.x - ich.x, ball.z - ich.z), x = Math.sin(w), y = Math.max(0, -Math.cos(w));
      const k = Math.max(Math.abs(x), y, 1e-3);
      this.rand.style.transform = `translate(${(((x / k + 1) / 2) * b).toFixed(0)}px, ${(((y / k + 1) / 2) * h).toFixed(0)}px)`;
      this.rand.style.setProperty('--farbe', feuer.farbe);
      ziel = Math.max(0, 1 - nah / M.WARN_M) * (Math.abs(w) < 0.6 ? 0.25 : 0.85);
    }
    const neu = this.randAn + (ziel - this.randAn) * (1 - Math.exp(-dt * (ziel > this.randAn ? 12 : 5)));
    if (neu > 0.004 || this.randAn > 0.004) { this.randAn = neu < 0.004 ? 0 : neu; this.rand.style.opacity = this.randAn.toFixed(3); }
  }
  private zeige({ node, weit, pfeil }: Zeichen, cam: Camera, b: number, h: number, ich: Vec3, er: Vec3 | null): void {
    if (node.hidden !== (er === null)) node.hidden = er === null;
    if (!er) return;
    const { v } = this;
    v.set(er.x, er.y + 2.25, er.z).applyMatrix4(cam.matrixWorldInverse);
    const hinten = v.z > 0;
    v.applyMatrix4(cam.projectionMatrix);
    let x = hinten ? -v.x : v.x, y = hinten ? -1 : v.y;
    const rand = hinten || Math.abs(x) > 0.94 || y > 0.9 || y < -0.9;
    let dreh = 0;
    if (rand) {
      // Auf den Bildrand schieben, der Pfeil zeigt nach draußen.
      // Unten ganz an den Rand, denn darüber steht die Kombo.
      const k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / (y < 0 ? 0.97 : 0.72), 1e-3);
      x /= k; y /= k;
      dreh = (Math.atan2(x * b, -y * h) * -180) / Math.PI;
    }
    const m = Math.round(Math.hypot(er.x - ich.x, er.y - ich.y, er.z - ich.z));
    setText(weit, m >= 15 && !(rand && y < -0.9) ? t('{n} m', { n: m }) : '');
    setClass(node, 'is-rand', rand);
    node.style.transform = `translate(${(((x + 1) / 2) * b).toFixed(1)}px, ${(((1 - y) / 2) * h).toFixed(1)}px)`;
    pfeil.style.transform = rand ? `rotate(${dreh.toFixed(0)}deg)` : '';
  }
  /** Verlust als Zahl in der Farbe des Schützen: bei mir in der Bildmitte (wo = null), beim Gegner über seinem Kopf. */
  verlust(n: number, wo: { x: number; y: number } | null, farbe: string): void {
    const p = el('div', 'zwei__plus', n > 0 ? `-${formatScore(n)}` : '✸');
    p.style.setProperty('--farbe', farbe);
    if (wo) { p.style.left = `${wo.x.toFixed(0)}px`; p.style.top = `${wo.y.toFixed(0)}px`; } else p.classList.add('is-mitte');
    this.wurzel.append(p);
    setTimeout(() => p.remove(), 1500);
    if (wo) return;
    this.treffer.style.setProperty('--farbe', farbe);
    this.treffer.classList.remove('is-an');
    void this.treffer.offsetWidth;
    this.treffer.classList.add('is-an');
  }
  ort(cam: Camera, p: Vec3, b: number, h: number): { x: number; y: number } {
    const { v } = this;
    v.set(p.x, p.y + 2, p.z).project(cam);
    return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? { x: ((v.x + 1) / 2) * b, y: ((1 - v.y) / 2) * h } : { x: b / 2, y: h * 0.3 };
  }
}
/** Der nächste fremde Ball, der näher kommt. */
export function naechsterBall<B extends { nr: number; x: number; y: number; z: number; rx: number; rz: number }>(baelle: readonly B[], ich: Vec3, fremd: (b: B) => boolean): B | null {
  let nah: B | null = null, weit: number = M.WARN_M;
  for (const e of baelle) {
    if (e.nr < 0 || !fremd(e)) continue;
    const d = Math.hypot(e.x - ich.x, e.z - ich.z);
    if (d < weit && (ich.x - e.x) * e.rx + (ich.z - e.z) * e.rz > 0) { weit = d; nah = e; }
  }
  return nah;
}
