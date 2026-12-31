/** Ein gebackenes Netz je Motiv, auch für Sesam und Poren. Kein zusätzliches Szenenlicht. */
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lack, LEUCHTEN } from './spielarten/modelle';
import type { AuftragStand } from './auftrag';
import type { Motiv, Strecke } from './strecke';
import type { Vec3 } from '../core/types';

function backe(m: Motiv): BufferGeometry {
  const formen: BufferGeometry[] = [];
  function farbe(g: BufferGeometry, hex: string) {
    const f = new Color(hex),
      n = g.getAttribute('normal'),
      werte = [];
    for (let i = 0; i < n.count; i++) {
      const l = 0.76 + 0.27 * n.getY(i) + 0.13 * n.getZ(i) - 0.07 * n.getX(i);
      werte.push(f.r * l, f.g * l, f.b * l);
    }
    g.setAttribute('color', new Float32BufferAttribute(werte, 3));
    formen.push(g.index ? g.toNonIndexed() : g);
  }
  function rund(x: number, y: number, z: number, w: number, h: number, d: number, c: string, a = 0) {
    farbe(new SphereGeometry(1, 14, 9).scale(w, h, d).rotateZ(a).translate(x, y, z), c);
  }
  function scheibe(y: number, w: number, h: number, d: number, c: string, winkel = 0) {
    farbe(new RoundedBoxGeometry(w, h, d, 2, Math.min(h * 0.45, 0.19)).rotateY(winkel).translate(0, y, 0), c);
  }
  function sesam(x: number, y: number, w: number, d: number) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 16);
      rund(x + w * r * Math.cos(a), y - 0.09 * r * r, d * r * Math.sin(a), 0.047, 0.018, 0.026, '#fff6bb', a * 0.2);
    }
  }
  if (m === 'ring') {
    farbe(new TorusGeometry(1, 0.065, 8, 56), '#ff9912');
    farbe(new TorusGeometry(0.957, 0.035, 8, 56), '#fffebb');
    farbe(new TorusGeometry(1.11, 0.014, 5, 56), '#fff079');
  } else if (m === 'schwamm') {
    scheibe(0, 1.78, 1.02, 0.68, '#ffde12');
    for (const s of [-1, 1])
      for (let i = 0; i < 19; i++) {
        const r = 0.037 + 0.026 * Math.cos(i * 13);
        rund(0.68 * Math.sin(23 * i), 0.32 * Math.cos(21 * i), s * 0.338, r, r, 0.014, '#dc8305');
      }
    farbe(new TorusGeometry(0.28, 0.05, 8, 28).translate(0, 0.63, 0), '#fffadb');
  } else if (m === 'broetchen') {
    for (const s of [-1, 1]) {
      rund(s * 0.5, 0, 0, 0.51, 0.68, 0.51, '#e47817', -s * 0.24);
      rund(s * 0.5, 0.08, 0, 0.48, 0.63, 0.53, '#ffb541', -s * 0.24);
      rund(s * 0.5, 0.24, 0.47, 0.09, 0.32, 0.065, '#fff1b1', -s * 0.5);
      sesam(s * 0.61, 0.695, 0.24, 0.26);
    }
  } else {
    const ganz = m === 'sandwich',
      y = (h: number) => (ganz ? h : 0);
    if (ganz || m === 'brot') {
      if (ganz) {
        scheibe(-0.49, 1.83, 0.28, 1.2, '#d96f15');
        scheibe(-0.39, 1.84, 0.14, 1.21, '#ffe095');
      }
      scheibe(y(0.39), 1.85, 0.21, 1.22, '#ffdd8a');
      scheibe(y(0.5), 1.87, 0.27, 1.24, '#ed841d');
      rund(0, y(0.55) + 0.06, 0, 0.92, 0.21, 0.61, '#ffad38');
      sesam(0, y(0.55) + 0.275, 0.7, 0.46);
    }
    if (ganz || m === 'salat') {
      scheibe(y(-0.26), 1.85, 0.12, 1.26, '#449612');
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI) / 9;
        rund(Math.sin(a) * 0.84, y(-0.24), Math.cos(a) * 0.57, 0.24, 0.11, 0.19, i % 2 ? '#87e717' : '#b4fa29', 0.42 * Math.cos(i * 4));
      }
    }
    if (ganz || m === 'schinken')
      for (let i = -1; i < 2; i++) {
        rund(i * 0.54, y(-0.09), 0, 0.48, 0.145, 0.69, '#ce3359', 0.08 * i);
        rund(i * 0.54, y(-0.09) + 0.035, 0, 0.47, 0.117, 0.7, '#ff93a1', 0.08 * i);
      }
    if (ganz || m === 'kaese') {
      scheibe(y(0.057), 1.89, 0.11, 1.37, '#ffb300', 0.18);
      scheibe(y(0.1), 1.89, 0.075, 1.37, '#fff13b', 0.18);
    }
    if (ganz || m === 'tomate')
      for (const s of [-1, 1]) {
        rund(0.44 * s, y(0.22), 0, 0.55, 0.139, 0.68, '#fb2911');
        rund(0.44 * s, y(0.22) + 0.047, 0, 0.49, 0.116, 0.61, '#ff6640');
      }
  }
  return mergeGeometries(formen);
}

function schein(boden: boolean) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;varying float t;void main(){v=uv;vec4 q=modelViewMatrix*vec4(position,1.);t=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader:
      'varying vec2 v;varying float t;void main(){float a=' +
      // Der Kegel verblasst vor der Kamera, sonst liegt er beim Durchfahren gelb über dem ganzen Bild
      (boden ? 'pow(max(0.,1.-length(v-.5)*2.),2.)' : '0.22*pow(max(0.,1.-v.y),1.6)*smoothstep(3.2,7.5,t)') +
      ';gl_FragColor=vec4(1.,.51,.055,a);}',
  });
}

export class Haeppchen {
  readonly gruppe = new Group();
  readonly ziel = new Vector3();
  private readonly netze = new Map<Motiv, BufferGeometry>();
  private readonly farbe = lack(LEUCHTEN);
  private readonly vorschau = [0.58, 0.34, 0.19].map(
    (opacity) =>
      new MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
  );
  private readonly halo = new Mesh(new TorusGeometry(0.67, 0.049, 8, 48), new MeshBasicMaterial({ color: 0xffe43d, toneMapped: false }));
  private readonly saum = new Mesh(
    new TorusGeometry(0.67, 0.095, 8, 48),
    new MeshBasicMaterial({ color: 0xffb521, transparent: true, opacity: 0.31, depthWrite: false, blending: AdditiveBlending }),
  );
  private readonly fleck = new Mesh(new PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), schein(true));
  private readonly kegel = new Mesh(new CylinderGeometry(1.15, 0.4, 1, 24, 1, true).translate(0, 0.5, 0), schein(false));
  private readonly funken = new InstancedMesh(new OctahedronGeometry(1), new MeshBasicMaterial({ toneMapped: false }), 92);
  private readonly punkt = new Object3D();
  private readonly stuecke: Mesh[] = [];
  private weg?: Strecke;
  private zeit = 0;
  private halt = 0;
  private wurf = 1;
  private readonly von = new Vector3();
  private gross = false;
  private bonus = 0;
  private versuch = 0;
  private readonly konfetti = new InstancedMesh(
    new RoundedBoxGeometry(0.25, 0.07, 0.18, 1, 0.03),
    new MeshBasicMaterial({ toneMapped: false }),
    32,
  );
  constructor() {
    this.halo.add(this.saum);
    this.gruppe.add(this.konfetti);
    this.konfetti.frustumCulled = false;
    for (let i = 0; i < 32; i++) this.konfetti.setColorAt(i, new Color(['#ffce48', '#a3e840', '#ff4936', '#ffabbb'][i % 4]!));
    this.funken.frustumCulled = false;
    this.gruppe.add(this.halo, this.kegel, this.fleck, this.funken);
    const farben = ['#fffcd4', '#ffcb2f', '#ffc15b', '#fd552b', '#baff32', '#ff8a98'];
    for (let i = 0; i < this.funken.count; i++) this.funken.setColorAt(i, new Color(farben[i < 12 ? i % 2 : i % farben.length]));
  }
  update(s: AuftragStand, p: Vec3, dt: number) {
    const teile = s.weg.teile;
    if (s.fehler !== this.versuch || s.halt < this.halt) {
      this.versuch = s.fehler;
      this.zeit = 0;
      this.halt = s.halt;
      this.wurf = 1;
    }
    if (s.weg !== this.weg) {
      this.weg = s.weg;
      this.zeit = 0;
      this.halt = s.halt;
      this.wurf = 1;
      for (const m of this.stuecke) this.gruppe.remove(m);
      this.stuecke.length = 0;
      for (const t of teile) {
        if (!this.netze.has(t.motiv)) this.netze.set(t.motiv, backe(t.motiv));
        const obj = new Mesh(this.netze.get(t.motiv), this.farbe);
        this.gruppe.add(obj);
        this.stuecke.push(obj);
      }
    }
    this.zeit += dt;
    this.wurf += dt;
    if (this.halt < s.halt || (s.fertig && !this.gross)) {
      this.wurf = teile[this.halt]?.aktion === 'bonus' && !s.fertig && s.bonus === this.bonus ? 1 : 0;
      this.von.copy(this.ziel);
      if (s.fertig) this.von.set(p.x, p.y + 1.15, p.z);
      this.halt = s.halt;
    }
    this.gross = s.fertig;
    this.bonus = s.bonus;
    const aktiv = teile[s.halt];
    this.halo.visible = !!aktiv && aktiv.motiv !== 'ring';
    this.fleck.visible = this.kegel.visible = !!aktiv;
    for (const [i, t] of teile.entries()) {
      const obj = this.stuecke[i]!,
        dran = i === s.halt,
        pop = i === s.halt - 1 && this.wurf < 0.115;
      obj.visible = pop || (i >= s.halt && i <= s.halt + (t.aktion ? 3 : 2));
      obj.material = t.aktion ? (this.vorschau[i - s.halt - 1] ?? this.farbe) : this.farbe;
      if (!obj.visible) continue;
      const [x, y, z] = t.ort,
        d = Math.hypot(p.x - x, p.z - z),
        tor = t.motiv === 'ring';
      const zeit = this.zeit,
        w = zeit * 2.6 + i * 0.62,
        start = zeit < 2 ? Math.sin((zeit * Math.PI) / 2) : 0;
      const klein = !['sandwich', 'broetchen', 'schwamm'].includes(t.motiv);
      const skala = tor ? Math.min(1.84, t.r + 0.16) : klein ? (s.auftrag.ist.art === 'wand' ? 0.38 : 0.54) : 0.99;
      const fern = s.auftrag.ist.art === 'wand' ? 1 : 1 + Math.min(1.25, Math.max(0, d - 15) * 0.033);
      const k = skala * (tor ? 1 : fern) * (dran ? 1 + start * (tor ? 0.07 : 0.2) : 1);
      const h = tor ? 1.13 * k + 0.08 : (klein ? 0.92 : 1.32) * fern + 0.09 * Math.sin(w);
      const sprung = t.aktion === 'sprung' || t.aktion === 'flip' || s.auftrag.ist.art === 'sprung';
      const boden = sprung ? (s.auftrag.id === 'K1_M07' ? 0.52 : 0) : s.auftrag.ist.art === 'wand' ? 1.5 : y;
      obj.position.set(x, y + h, z);
      const vor = teile[i - 1]?.ort ?? s.auftrag.start.pos;
      obj.rotation.set(
        tor ? 0 : 0.17,
        tor ? Math.atan2(x - vor[0], z - vor[2]) : Math.atan2(p.x - x, p.z - z) + 0.61 * Math.sin(zeit * 0.94 + i * 0.4),
        tor ? zeit * 0.3 : 0.08 * Math.sin(w),
      );
      obj.scale.setScalar(k * (pop ? (1 + 0.24 * Math.sin((Math.PI * this.wurf) / 0.115)) * Math.min(1, (0.115 - this.wurf) * 20) : 1));
      if (dran) {
        this.ziel.copy(obj.position);
        this.halo.position.set(x, y + h + (klein ? 0.79 : 1.22) * k, z);
        this.halo.rotation.set(1.39, 0.19 * Math.sin(w), zeit * 0.5);
        this.halo.scale.setScalar(k);
        this.fleck.position.set(x, boden + 0.04, z);
        this.kegel.position.set(x, boden + 0.04, z);
        this.kegel.scale.set(k, h + 0.5 + y - boden, k);
      }
    }
    const life = this.wurf / (this.gross ? 0.85 : 0.45),
      teilchen = this.gross ? 50 : 24;
    let n = 0;
    if (aktiv)
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + this.zeit,
          u = (this.zeit * 0.54 + i / 12) % 1,
          r = 0.82 + 0.26 * Math.sin(i);
        this.punkt.rotation.set(0, 0, 0);
        this.punkt.position.set(this.ziel.x + r * Math.sin(a), aktiv.ort[1] + u * 2.5, this.ziel.z + r * Math.cos(a));
        const b = 0.046 * Math.sin(u * Math.PI);
        this.punkt.scale.set(b, b * 2, b);
        this.funken.setMatrixAt(n++, this.matrix());
      }
    if (life < 1)
      for (let i = 0; i < teilchen; i++) {
        const a = i * 2.4,
          r = (this.gross ? 3.7 : 1.9) * life * (0.6 + 0.4 * Math.cos(3 * i));
        this.punkt.position.copy(this.von);
        this.punkt.position.x += r * Math.cos(a);
        this.punkt.position.z += r * Math.sin(a);
        this.punkt.position.y += life * ((this.gross ? 8 : 4) * (0.71 + 0.29 * Math.sin(i)) - life * (this.gross ? 8 : 4));
        const b = (1 - life) * (this.gross ? 0.072 : 0.065);
        this.punkt.scale.set(b * 1.4, b, b * 0.55);
        this.punkt.rotation.set(a, life * 6, a + life * 3);
        this.funken.setMatrixAt(n++, this.matrix());
      }
    this.konfetti.visible = this.gross && life < 1;
    if (this.konfetti.visible)
      for (let i = 0; i < 32; i++) {
        const a = i * 2.4,
          r = life * (3.2 + 1.45 * Math.sin(i * 12));
        this.punkt.position.set(
          this.von.x + r * Math.sin(a),
          this.von.y + life * (8 + 3 * Math.sin(i) - 10 * life),
          this.von.z + r * Math.cos(a),
        );
        this.punkt.rotation.set(a + life * 9, life * 7, i);
        this.punkt.scale.setScalar(0.65 * Math.min(1, (1 - life) * 3));
        this.konfetti.setMatrixAt(i, this.matrix());
      }
    if (this.konfetti.visible) this.konfetti.instanceMatrix.needsUpdate = true;
    this.funken.count = n;
    this.funken.instanceMatrix.needsUpdate = true;
  }
  /** Dicht vor der Kamera füllte ein Sandwich das ganze Bild. */
  freieSicht(kamera: Vec3) {
    for (const o of this.stuecke) if (o.visible && o.position.distanceTo(kamera as Vector3) < 3.4) o.visible = false;
  }
  private matrix() {
    this.punkt.updateMatrix();
    return this.punkt.matrix;
  }
  dispose() {
    for (const g of this.netze.values()) g.dispose();
    this.farbe.dispose();
    for (const m of this.vorschau) m.dispose();
    for (const m of [this.halo, this.saum, this.kegel, this.fleck, this.funken, this.konfetti]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.funken.dispose();
    this.konfetti.dispose();
  }
}
