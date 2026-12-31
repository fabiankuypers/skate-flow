/**
 * src/render/fx/rummelView.ts: Beute, Krempel und Wunderkisten im Bild. Sammelstücke drehen sich und hüpfen im Takt, fliegen beim
 * Einsammeln in den Fahrer und platzen dort; Krempel wirbelt davon, prallt ab, dazu ein Comicwort; Kisten leuchten regenbogenbunt.
 */
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, ShaderMaterial,
  MeshStandardMaterial, Quaternion, SRGBColorSpace, Sprite, SpriteMaterial, Vector3, type BufferGeometry,
} from 'three';
import type { SimEvent } from '../../core/events';
import type { Rng } from '../../core/rng';
import { onSprache, t } from '../../core/sprache';
import { TUNING } from '../../core/tuning';
import type { SimSnapshot } from '../../core/types';
import type { BuiltLevel } from '../../levels/types';
import { beutezug, type Beute } from '../../levels/weit/beute';
import { RUMMEL } from '../../look/weit/rummel';
import { krempelFormen, stueckForm } from './krempelFormen';
import { ParticlePool } from './particles';

type Rgb = readonly [number, number, number];
export const WORTE = ['KRACH!', 'WUMMS!', 'ZACK!', 'BÄM!', 'RUMMS!', 'PENG!', 'SCHEPPER!', 'BOING!'] as const;
const WORT_FARBE = ['#ffd23f', '#ff5a3d', '#3de1ff', '#ff6fc8', '#c8ff3d'] as const;
const GLANZ: Readonly<Record<string, string>> = {
  arroyo: '#ff8fbf', kohPhangan: '#5ff0ff', canggu: '#b6ff6a', sriThanu: '#ffd7a0', laternenbucht: '#ffc06a', ubud: '#ffe14a', uluwatu: '#ffd9c4', regenbogen: '#fff3d9',
  kronenturm: '#ffd86a', oper: '#ffc24d', westside: '#2ff9fb', stahlwerk: '#ff8a3a', galleria: '#ff6fc8', northside: '#ffe14a',
};
/** Flugzeit zum Fahrer, Verfall der Trümmer, Anwachsen beim Wiederkommen (s). */
const HOL_S = 0.16, TRUEMMER_S = 2.6, WACHS_S = 0.5, WORT_S = 0.75, WORT_PAUSE_S = 0.16;
/** Weiter weg ist ein Sammelstück nur noch ein Punkt (Quadrat der Entfernung in m). */
const SICHT_M2 = 115 ** 2;
const TAU = Math.PI * 2;

interface Flug { x: number; y: number; z: number; vx: number; vy: number; vz: number; w: number; ax: number; az: number; dreh: number; alter: number; boden: number }

function wortBild(text: string, farbe: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.translate(256, 128);
  x.rotate(-0.09);
  // Zackenstern hinter dem Wort
  x.beginPath();
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, r = i % 2 ? 0.72 : 1; x.lineTo(Math.cos(a) * 238 * r, Math.sin(a) * 112 * r); }
  x.closePath();
  x.fillStyle = farbe;
  x.fill();
  x.lineWidth = 9;
  x.strokeStyle = '#17140f';
  x.stroke();
  x.font = `900 ${text.length > 7 ? 66 : 86}px Impact, 'Arial Black', sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 16;
  x.lineJoin = 'round';
  x.strokeText(text, 0, 4);
  x.fillStyle = '#ffffff';
  x.fillText(text, 0, 4);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function kistenBild(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!, v = x.createLinearGradient(0, 0, 256, 256);
  ['#ff3d6e', '#ffa82e', '#ffe14a', '#4ae08a', '#3dc8ff', '#a86bff'].forEach((f, i) => v.addColorStop(i / 5, f));
  x.fillStyle = v;
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#ffffff';
  x.lineWidth = 18;
  x.strokeRect(14, 14, 228, 228);
  x.font = "900 190px Impact, 'Arial Black', sans-serif";
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 20;
  x.strokeStyle = '#17140f';
  x.strokeText('?', 128, 138);
  x.fillStyle = '#ffffff';
  x.fillText('?', 128, 138);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const saeule = (): ShaderMaterial => new ShaderMaterial({
  uniforms: { farbe: { value: new Color('#ffd23f') } }, transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending,
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vH; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; vH = uv.y; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 farbe; varying vec3 vN; varying vec3 vV; varying float vH; void main() { float r = abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( farbe * r * r * r * 0.6 * smoothstep( 0.0, 0.05, vH ) * ( 1.0 - 0.75 * smoothstep( 0.14, 0.2, vH ) * ( 1.0 - smoothstep( 0.31, 0.38, vH ) ) ) * ( 1.0 - vH ), 1.0 ); }',
});

export class RummelView {
  readonly group = new Group();
  private readonly weg: (() => void)[] = [];
  private readonly zug;
  private readonly rng: Rng;
  private readonly stuecke: { readonly mesh: InstancedMesh; readonly liste: readonly { readonly b: Beute; readonly i: number }[] } | null = null;
  private readonly krempel: { readonly mesh: InstancedMesh; readonly liste: readonly { readonly b: Beute; readonly i: number }[] }[] = [];
  private readonly kisten: Group[] = [];
  private readonly saeulen: Mesh[] = [];
  /** Je Beutestück: Zeit seit dem Einsammeln (Stücke) oder seit dem Wiederkommen. */
  private readonly geholt: Float32Array;
  private readonly da: Float32Array;
  private readonly fluege = new Map<number, Flug>();
  private readonly funken = new ParticlePool({ capacity: 1600, shape: 'star', additive: true, renderOrder: 12 });
  private readonly fetzen = new ParticlePool({ capacity: 700, shape: 'sticker', additive: false, renderOrder: 13 });
  private readonly worte: { readonly s: Sprite; alter: number; x: number; y: number; z: number; dreh: number }[] = [];
  private wortNr = 0;
  private wortWarte = 0;
  private zeit = 0;
  private readonly glanz: Rgb;
  quality = 1;

  constructor(built: BuiltLevel, rng: Rng) {
    this.zug = beutezug(built, RUMMEL.fans || RUMMEL.auftrag ? 'leer' : !RUMMEL.ruhig);
    this.rng = rng;
    this.group.name = 'rummel';
    const id = built.def.id, n = this.zug.stuecke.length, c = new Color(GLANZ[id] ?? '#ffe14a');
    this.glanz = [c.r, c.g, c.b];
    this.geholt = new Float32Array(n).fill(9);
    this.da = new Float32Array(n).fill(9);
    this.group.add(this.funken.points, this.fetzen.points);
    if (n === 0) return;
    const mesh = (g: BufferGeometry, zahl: number, glueh: number): InstancedMesh => {
      const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0, emissive: '#ffffff', emissiveIntensity: glueh });
      // Das Leuchten nimmt die Vertexfarbe an.
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
      m.customProgramCacheKey = () => 'rummel-stueck';
      const e = new InstancedMesh(g, m, zahl);
      e.frustumCulled = false;
      this.group.add(e);
      this.weg.push(() => { g.dispose(); m.dispose(); e.dispose(); });
      return e;
    };
    const alle = this.zug.stuecke.map((b, i) => ({ b, i })), st = alle.filter((e) => e.b.art === 'stueck');
    this.stuecke = { mesh: mesh(stueckForm(id), st.length, id === 'kohPhangan' ? 1.6 : 0.4), liste: st };
    krempelFormen(id).forEach((g, s) => {
      const liste = alle.filter((e) => e.b.art === 'krempel' && e.b.sorte === s);
      if (liste.length === 0) { g.dispose(); return; }
      const m = mesh(g, liste.length, id === 'kohPhangan' ? 0.55 : 0.06);
      m.castShadow = true;
      m.receiveShadow = true;
      this.krempel.push({ mesh: m, liste });
    });
    const bild = kistenBild(), kg = new BoxGeometry(0.95, 0.95, 0.95), km = new MeshStandardMaterial({ map: bild, emissiveMap: bild, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.35 });
    // Lichtsäule: am Rand und nach oben weich, unten bleibt die Kiste frei.
    const lg = new CylinderGeometry(0.55, 0.7, 11, 24, 1, true);
    this.weg.push(() => { bild.dispose(); kg.dispose(); km.dispose(); lg.dispose(); });
    for (const p of this.zug.kisten) {
      const g = new Group(), w = new Mesh(kg, km), lm = saeule(), s = new Mesh(lg, lm);
      w.castShadow = true;
      s.position.y = 5.5;
      s.renderOrder = 7;
      g.add(w, s);
      g.position.set(p.x, p.y, p.z);
      this.group.add(g);
      this.kisten.push(g);
      this.saeulen.push(s);
      this.weg.push(() => lm.dispose());
    }
    for (let i = 0; i < 8; i++) {
      const male = (): CanvasTexture => wortBild(t(WORTE[i]!), WORT_FARBE[i % WORT_FARBE.length]!), m = new SpriteMaterial({ map: male(), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }), s = new Sprite(m);
      s.visible = false;
      s.renderOrder = 30;
      this.group.add(s);
      this.worte.push({ s, alter: 9, x: 0, y: 0, z: 0, dreh: 0 });
      this.weg.push(onSprache(() => { m.map?.dispose(); m.map = male(); }), () => { m.map?.dispose(); m.dispose(); });
    }
  }

  private wort(x: number, y: number, z: number): void {
    if (this.wortWarte > 0) return;
    this.wortWarte = WORT_PAUSE_S;
    const w = this.worte[this.wortNr % this.worte.length];
    if (!w) return;
    this.wortNr += 1 + this.rng.int(2);
    Object.assign(w, { alter: 0, x: x + (this.rng.next() - 0.5) * 1.4, y: y + 1.7 + this.rng.next() * 0.7, z: z + (this.rng.next() - 0.5) * 1.4, dreh: (this.rng.next() - 0.5) * 0.5 });
  }

  onEvent(e: SimEvent): void {
    const r = this.rng;
    if (e.type === 'runStart') {
      this.fluege.clear();
      this.geholt.fill(9);
      this.da.fill(9);
      return;
    }
    if (e.type === 'kiste') {
      for (let i = 0; i < Math.round(130 * this.quality); i++) {
        const a = r.next() * TAU, h = r.next(), v = 5 + r.next() * 7, c = new Color().setHSL(r.next(), 1, 0.6);
        (i % 2 ? this.funken : this.fetzen).spawn(e.pos.x, e.pos.y + TUNING.F_KISTE_HOCH, e.pos.z, Math.cos(a) * v * (1 - h * 0.6), 3 + h * 9, Math.sin(a) * v * (1 - h * 0.6), 0.9 + r.next() * 0.9, i % 2 ? 0.2 + r.next() * 0.25 : 0.12, c.r, c.g, c.b, i % 2 ? 0 : 14, undefined, r.int(4));
      }
      return;
    }
    if (e.type !== 'beute') return;
    const { x, y, z } = e.pos;
    this.da[e.index] = -1;
    if (e.art === 'stueck') {
      this.geholt[e.index] = 0;
      return;
    }
    const b = this.zug.stuecke[e.index]!, v = Math.min(26, e.speed), dx = RUMMEL.dx, dz = RUMMEL.dz, seit = (x - RUMMEL.x) * -dz + (z - RUMMEL.z) * dx, s = (seit < 0 ? -1 : 1) * (2 + r.next() * 5);
    this.fluege.set(e.index, {
      x, y, z, vx: dx * v * (0.75 + r.next() * 0.5) - dz * s, vy: 5.5 + r.next() * 5 + v * 0.18, vz: dz * v * (0.75 + r.next() * 0.5) + dx * s, w: (7 + r.next() * 12) * (r.next() < 0.5 ? -1 : 1),
      ax: r.next() - 0.5, az: r.next() - 0.5, dreh: b.yaw, alter: 0, boden: y,
    });
    for (let i = 0; i < Math.round(14 * this.quality); i++) {
      const c = new Color(WORT_FARBE[r.int(WORT_FARBE.length)]!);
      this.fetzen.spawn(x, y + 0.5, z, dx * v * 0.6 + (r.next() - 0.5) * 8, 3 + r.next() * 6, dz * v * 0.6 + (r.next() - 0.5) * 8, 0.8 + r.next() * 0.8, 0.07 + r.next() * 0.1, c.r, c.g, c.b, (r.next() - 0.5) * 24, undefined, r.int(4));
    }
    this.wort(x + dx * 3, y, z + dz * 3);
  }

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly g = new Vector3();
  private readonly a = new Vector3();

  update(s: SimSnapshot, dt: number, pixelScale: number, aspect: number): void {
    this.zeit += dt;
    const { m, q, p, g, a } = this, puls = RUMMEL.schlag, k = s.skater.pos, wegListe = s.beute, takt = RUMMEL.takt * Math.PI;
    /** 0 = weg, sonst Größe: kommt mit einem Hopser zurück. */
    const groesse = (i: number): number => {
      if (wegListe && wegListe[i]! > s.tick) return 0;
      if (this.da[i]! < 0) this.da[i] = 0;
      const t = (this.da[i]! += dt) / WACHS_S;
      return t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
    };
    // Nur zeichnen, was da und nah genug ist: Die übrigen Stücke kosteten sonst jedes Bild ihre Dreiecke.
    const fern = (o: { x: number; y: number; z: number }): boolean => (o.x - k.x) ** 2 + (o.y - k.y) ** 2 + (o.z - k.z) ** 2 > SICHT_M2;
    if (this.stuecke) {
      const { mesh, liste } = this.stuecke;
      let j = 0;
      liste.forEach(({ b, i }) => {
        let e = groesse(i), x = b.pos.x, y = b.pos.y, z = b.pos.z;
        if (e === 0 && this.geholt[i]! < 1) {
          const t = (this.geholt[i]! += dt / HOL_S);
          const w = Math.min(1, t) ** 2;
          x += (k.x - x) * w;
          y += (k.y + 0.9 - y) * w;
          z += (k.z - z) * w;
          e = 1.25 - 0.9 * w;
          if (t >= 1) this.platze(k.x, k.y + 0.9, k.z);
        } else if (e > 0) {
          y += Math.sin(this.zeit * 2.6 + i * 0.7) * 0.09;
          e *= 1.12 + 0.3 * puls;
        }
        if (e <= 0 || fern(b.pos)) return;
        q.setFromAxisAngle(a.set(0, 1, 0), this.zeit * 2.6 + i * 0.35);
        mesh.setMatrixAt(j++, m.compose(p.set(x, y, z), q, g.setScalar(e)));
      });
      mesh.count = j;
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { mesh, liste } of this.krempel) {
      let j = 0;
      liste.forEach(({ b, i }) => {
        const f = this.fluege.get(i);
        if (f && f.alter < TRUEMMER_S) {
          f.alter += dt;
          f.vy -= 24 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.z += f.vz * dt;
          if (f.y < f.boden && f.vy < 0 && f.alter < 1.6) {
            f.y = f.boden;
            f.vy *= -0.5;
            f.vx *= 0.65;
            f.vz *= 0.65;
            f.w *= 0.7;
          }
          f.dreh += f.w * dt;
          q.setFromAxisAngle(a.set(f.ax, 0.35, f.az).normalize(), f.dreh);
          const e = Math.min(1, (TRUEMMER_S - f.alter) / 0.4);
          mesh.setMatrixAt(j++, m.compose(p.set(f.x, f.y, f.z), q, g.setScalar(Math.max(0, e))));
          return;
        }
        const e = groesse(i);
        if (e <= 0 || fern(b.pos)) return;
        const wild = RUMMEL.wild, hops = wild > 0.2 ? Math.abs(Math.sin(takt + i)) * 0.35 * wild : 0;
        // Im Rummel hüpft auch der Krempel im Takt, gestaucht beim Aufsetzen.
        const st = 1 + (hops > 0 ? 0.12 * wild * Math.cos(2 * (takt + i)) * -1 : 0);
        q.setFromAxisAngle(a.set(0, 1, 0), b.yaw);
        mesh.setMatrixAt(j++, m.compose(p.set(b.pos.x, b.pos.y + hops, b.pos.z), q, g.set(1.15 * e / Math.sqrt(st), 1.15 * e * st, 1.15 * e / Math.sqrt(st))));
      });
      mesh.count = j;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.kisten.forEach((o, i) => {
      o.visible = !(s.kisten && s.kisten[i]! > s.tick);
      const w = o.children[0]!;
      w.position.y = TUNING.F_KISTE_HOCH + Math.sin(this.zeit * 2.2 + i) * 0.14 + 0.1 * puls;
      w.rotation.set(0.35, this.zeit * 1.7 + i, 0.2);
      w.scale.setScalar(1 + 0.12 * puls);
      ((this.saeulen[i]!.material as ShaderMaterial).uniforms.farbe!.value as Color).setHSL((this.zeit * 0.12 + i * 0.17) % 1, 0.9, 0.55);
    });
    this.wortWarte -= dt;
    this.worte.forEach((w) => {
      w.alter += dt;
      const t = w.alter / WORT_S;
      w.s.visible = t < 1;
      if (t >= 1) return;
      const auf = Math.min(1, t / 0.16), e = (auf < 1 ? 1.35 * auf : 1.35 - 0.35 * Math.min(1, (t - 0.16) / 0.12)) * 1.25;
      w.s.position.set(w.x, w.y + t * 0.9, w.z);
      w.s.scale.set(2 * e, e, 1);
      w.s.material.rotation = w.dreh;
      w.s.material.opacity = t > 0.7 ? (1 - t) / 0.3 : 1;
    });
    this.funken.setLook(1, 2, 1);
    this.fetzen.setLook(1, 1, 1);
    this.funken.update(dt, 4, pixelScale, aspect);
    this.fetzen.update(dt, 9, pixelScale, aspect);
  }

  private platze(x: number, y: number, z: number): void {
    const r = this.rng, c = this.glanz;
    for (let i = 0; i < Math.round(7 * this.quality); i++) {
      const u = r.next() * 2 - 1, b = r.next() * TAU, w = Math.sqrt(1 - u * u), v = 2.5 + r.next() * 3;
      this.funken.spawn(x, y, z, Math.cos(b) * w * v + RUMMEL.dx * RUMMEL.tempo * 0.8, u * v + 1, Math.sin(b) * w * v + RUMMEL.dz * RUMMEL.tempo * 0.8, 0.35 + r.next() * 0.3, 0.12 + r.next() * 0.16, c[0], c[1], c[2]);
    }
  }

  dispose(): void {
    for (const f of this.weg) f();
    this.funken.dispose();
    this.fetzen.dispose();
    this.group.clear();
  }
}
