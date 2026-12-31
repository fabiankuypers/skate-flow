/** src/look/weit/reisenTeile.ts: gemeinsames Handwerk der verrückten Flüge: Tafeln, Sprechblasen und Wölkchen. */
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';
import { onSprache, t as text } from '../../core/sprache';
import { Vielfach } from './eigenheit/basis';
import type { Buehne } from './leben';

export const klemm = (x: number): number => Math.max(0, Math.min(1, x));

// ------------------------------------------------------------------ Schrift

/** Tafel oder Sprechblase, die sich mit der Sprache neu malt. */
export function gemalt(b: Buehne, w: number, h: number, mal: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d'), tx = new CanvasTexture(c);
  c.width = w; c.height = h;
  tx.colorSpace = SRGBColorSpace; tx.anisotropy = 4;
  const neu = (): void => { if (!g) return; g.clearRect(0, 0, w, h); g.save(); mal(g); g.restore(); tx.needsUpdate = true; };
  neu();
  const ab = onSprache(neu), weg = tx.dispose.bind(tx);
  tx.dispose = () => { ab(); weg(); };
  (b as unknown as { own: { geometries: { dispose(): void }[] } }).own.geometries.push(tx);
  return tx;
}

export interface Blase { zeig(x: number, y: number, z: number, alter: number, dauer: number, gross?: number): void }
/** Große Comic-Blase mit einem Wort. */
export function wortblase(b: Buehne, in_: Group, wort: string, farbe: string): Blase {
  const tx = gemalt(b, 512, 320, (g) => {
    g.lineJoin = 'round';
    g.beginPath(); g.ellipse(256, 138, 238, 118, 0, Math.PI * 0.6, Math.PI * 2.45); g.lineTo(230, 306); g.closePath();
    g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 15; g.strokeStyle = farbe; g.stroke();
    const teile = text(wort).split('\n');
    g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${teile.length > 1 ? 74 : 104}px "Arial Black", "Arial Rounded MT Bold", sans-serif`;
    teile.forEach((z, i) => g.fillText(z, 256, 144 + (i - (teile.length - 1) / 2) * 78, 372));
  });
  const m = new SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }), s = new Sprite(m);
  s.name = 'spektakel:wortblase'; s.visible = false; s.renderOrder = 6; s.center.set(0.45, 0);
  tx.addEventListener('dispose', () => m.dispose());
  in_.add(s);
  return {
    zeig(x, y, z, a, dauer, gross = 3) {
      s.visible = a > 0 && a < dauer;
      if (!s.visible) return;
      const q = gross * (1 - Math.exp(-a * 11) * Math.cos(a * 16)) * klemm((dauer - a) / 0.2);
      s.position.set(x, y, z); s.scale.set(q * 1.6, q, 1);
    },
  };
}

/** Wölkchen Luft: kurze weiße Bälle, die wachsen, treiben und schrumpfen. */
export class Luft {
  private readonly v: Vielfach;
  private readonly p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; d: number; r: number }[] = [];
  private i = 0;
  private readonly o = new Vector3();
  private readonly q = new Quaternion();
  private readonly n: number;
  constructor(g: Group, n: number, farbe = '#ffffff', licht = 0.35) { this.n = n; this.v = new Vielfach(g, n, (f) => { f.kugel(0, 0, 0, 1, 1, 1, farbe, licht, 8, 12); }, 0.9); }
  dazu(x: number, y: number, z: number, vx: number, vy: number, vz: number, d: number, r: number): void { this.p[this.i] = { x, y, z, vx, vy, vz, a: 0, d, r }; this.i = (this.i + 1) % this.n; }
  schritt(dt: number, fall = 0): void {
    this.p.forEach((e, i) => {
      e.a += dt;
      const u = e.a / e.d;
      if (u >= 1) { this.v.weg(i); return; }
      e.vy -= fall * dt;
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      this.v.setze(i, this.o.set(e.x, e.y, e.z), this.q, e.r * (fall > 0 ? 1 - u * u : Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * u))));
    });
    this.v.fertig();
  }
}

/** Ein Buchstabe ohne Blase, dunkel umrandet. */
export function wortfrei(b: Buehne, in_: Group, wort: string, farbe: string): Sprite {
  const tx = gemalt(b, 128, 128, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "Arial Black", Arial, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a1a3a'; g.strokeText(wort, 64, 68); g.fillStyle = farbe; g.fillText(wort, 64, 68); });
  const m = new SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }), s = new Sprite(m);
  tx.addEventListener('dispose', () => m.dispose());
  s.renderOrder = 5;
  in_.add(s);
  return s;
}

export function flaeche(tx: CanvasTexture, w: number, h: number): Mesh {
  const m = new MeshStandardMaterial({ name: 'spektakel:tafel', map: tx, roughness: 0.85 }), e = new PlaneGeometry(w, h), n = new Mesh(e, m);
  n.position.z = 0.012;
  return n;
}

