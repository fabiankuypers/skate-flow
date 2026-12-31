/**
 * src/story/bild.ts: was die Aufträge der Geschichte zusätzlich zeichnen: schwebende Zutaten und Tore, eine leuchtende Linie an der Stelle, um
 * die es geht, wartende Kunden mit ihrem Sandwich und die Liefertasche auf Subs Rücken. Liest nur den Stand aus auftrag.ts.
 */
import { PlatzBild } from './spielarten/platz/bild';
import { TurmBild } from './spielarten/turm/bild';
import { UntenBild } from './spielarten/unten/bild';
import { Haeppchen } from './haeppchen';
import { mast, schwamm } from '../film/schwamm';
import {
  BoxGeometry,
  CustomBlending,
  DstColorFactor,
  Group,
  LineCurve3,
  CurvePath,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OneFactor,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Vec3 } from '../core/types';
import { hole, raeumeBesetzung, type Darsteller } from '../film/besetzung';
import { HAND } from '../film/puppe';
import { liefertasche, sandwich, TASCHE_AM_RUECKEN } from '../film/requisiten';
import type { AuftragStand } from './auftrag';
import { AUFTRAEGE, TOUR_KUNDEN, type Kunde, type Ort } from './kapitel';

const FARBE = '#ffb52e',
  FERN_M = 60,
  NAH_M = 9;

interface Gast {
  readonly kunde: Kunde;
  readonly nr: number;
  readonly d: Darsteller;
  readonly brot: Object3D;
  satt: number;
}

export const RUDI_KAMERA = new Vector3(66.77, 2.13, 26.19);

import {OperBild} from './spielarten/oper/bild';
import {SpielBild} from './spielarten/bild';
export class AuftragBild {
  private readonly oper:OperBild;
  private readonly west:SpielBild;
  readonly group = new Group();
  readonly bereit: Promise<void>;
  readonly teile = new Haeppchen();
  private halt = -1;
  private linien: Mesh<TubeGeometry | BoxGeometry, MeshBasicMaterial>[] = [];
  private readonly strichRand = new MeshBasicMaterial({ color: '#14121c', transparent: true, depthWrite: false });
  private readonly linienFarbe = new MeshBasicMaterial({
    name: 'auftrag:linie',
    color: FARBE,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  });
  private nr = -1;
  readonly platz=new PlatzBild();
  private turm:TurmBild;
  private unten:UntenBild;
  private t = 0;
  private stark = 0;
  private gaeste: Gast[] = [];
  private readonly spot = new Mesh(
    new RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.8, depthWrite: false }),
  );
  /** Verfolgerlicht am Boden: hellt den Belag auf, statt ihn zu überdecken. Innen zart, zum Rand hin ein weicher Saum. */
  private readonly licht = new Mesh(
    new PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: OneFactor,
      vertexShader: 'varying vec2 v;void main(){v=(uv-.5)*2.3;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;void main(){float r=length(v),k=(1.-smoothstep(.93,1.02,r))*(.85+.5*smoothstep(.5,.96,r));gl_FragColor=vec4(vec3(1.5,1.2,.74)*k,1.);}',
    }),
  );
  private readonly mast = mast();
  private readonly fahne = schwamm();
  private hakt = 0;
  private readonly tasche = liefertasche(false);
  private weg = false;
  private readonly fahrer = new Vector3();

  constructor(skater: Object3D, auftrag: string) {
    this.turm=new TurmBild(skater);this.group.add(this.turm.group,this.platz.group);
    this.unten=new UntenBild(skater);
    this.group.add(this.unten.group);
    this.oper=new OperBild(skater);
    this.group.add(this.oper.group);
    this.west=new SpielBild(skater.getObjectByName('head')??skater);
    this.group.name = 'auftrag';
    this.tasche.gruppe.visible = auftrag !== 'K4_M05';
    this.group.add(this.west.group,this.mast, this.spot, this.licht);
    this.mast.visible = false;
    this.group.add(this.teile.gruppe);
    this.tasche.gruppe.add(this.fahne);
    this.fahne.position.set(0, -0.05, 0.315);
    this.fahne.visible = false;
    const ruecken = skater.getObjectByName('spine_03');
    if (ruecken) {
      this.tasche.gruppe.position.set(...TASCHE_AM_RUECKEN);
      ruecken.add(this.tasche.gruppe);
    }
    const alle = [
      ...AUFTRAEGE.flatMap((a, nr) => (a.kunde ? [{ kunde: a.kunde, nr }] : [])),
      ...TOUR_KUNDEN.map((kunde) => ({ kunde, nr: AUFTRAEGE.findIndex((a) => a.ist.art === 'touren') })),
    ];
    const rudi = AUFTRAEGE.findIndex((a) => a.id === 'K4_M05');
    if (!auftrag.startsWith('K1')) alle.length = 0;
    if (auftrag === 'K4_M05') alle.push({ nr: rudi, kunde: { rolle: 'kunde1', ort: [68.27, 0.65, 25.97], yaw: 90 } });
    this.bereit = Promise.all(
      alle.map(async ({ kunde, nr }, i) => {
        const d = await hole(kunde.rolle, `gast${i}`),
          p = d.puppe,
          brot = sandwich();
        if (this.weg) {
          d.dispose();
          return;
        }
        p.stell(kunde.ort[0], kunde.ort[2], kunde.yaw, kunde.ort[1]).hand('lr', 'haengt').mienen('neutral').sofort();
        if (nr === rudi) {
          p.blick(RUDI_KAMERA)
            .halt({ hocke: 0.92, beuge: -17, neige: -10 })
            .hand('l', 'locker')
            .hand('r', { ...HAND.offen, o: 0.76, u: -0.5, f: 0.18 })
            .mienen('froh')
            .sofort();
        }
        brot.visible = false;
        p.griff.r.add(brot);
        brot.position.set(0, 0.035, -0.01);
        p.update(0);
        this.group.add(p.gruppe);
        this.gaeste.push({ kunde, nr, d, brot, satt: -1 });
      }),
    ).then(() => undefined);
  }

  /** Der Gast dieses Auftrags (bei der Tour: dieses Halts) nimmt sein Sandwich. */
  liefere(nr: number, halt?: number): void {
    for (const g of this.gaeste) if (g.nr === nr && g.kunde.halt === halt && g.satt < 0) g.satt = 0;
  }

  private zeichneLinie(punkte: readonly Ort[] | undefined): void {
    if (!punkte || punkte.length < 2) return;
    const weg = new CurvePath<Vector3>();
    for (let i = 0; i + 1 < punkte.length; i++) weg.add(new LineCurve3(new Vector3(...punkte[i]!), new Vector3(...punkte[i + 1]!)));
    const linie = new Mesh(new TubeGeometry(weg, (punkte.length - 1) * 8, 0.045, 8), this.linienFarbe);
    linie.renderOrder = 4;
    this.group.add(linie);
    this.linien.push(linie);
  }

  /** Ein Absprungstrich: breit, gelb und dunkel eingefasst, damit er auch auf dem leuchtenden Band auffällt. */
  private zeichneStrich(a: Ort, b: Ort): void {
    const lang = Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.6;
    for (const [breit, hoch, farbe] of [[0.74, 0.02, this.strichRand], [0.42, 0.035, this.linienFarbe]] as const) {
      const m = new Mesh(new BoxGeometry(lang, 0.02, breit), farbe);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05 + hoch, (a[2] + b[2]) / 2);
      m.rotation.set(0, -Math.atan2(b[2] - a[2], b[0] - a[0]), 0);
      m.renderOrder = 4;
      this.group.add(m);
      this.linien.push(m);
    }
  }

  /** Zeige nur den nächsten Bogen. So kreuzen sich Hinweg und Rückweg nie im Bild. */
  private spur(s: AuftragStand): void {
    this.leereLinien();
    const teile = s.weg.teile;
    const punkt = (i: number): Ort => {
      const t = teile[i];
      const [x, y, z] = t?.ort ?? s.auftrag.start.pos;
      const sprung = t?.aktion === 'flip' || t?.aktion === 'sprung';
      return [x, (sprung ? 0 : y) + 0.07, z];
    };
    const linie: Ort[] = [punkt(s.halt - 1)];
    for (let i = s.halt; i < Math.min(teile.length, s.halt + 4); i++) {
      const t = teile[i]!;
      const [x, y, z] = punkt(i),
        [a, h, b] = punkt(i - 1);
      const d = Math.hypot(x - a, z - b),
        dx = (x - a) / d,
        dz = (z - b) / d;
      if (t.aktion === 'boden' && y < 0) {
        // Am Beckenrand endet der obere Strich. Die Kamera fährt zwischen den beiden Höhen durch.
        linie.push([x, h, 38]);
        this.zeichneLinie(linie);
        linie.length = 0;
        linie.push([x, y, 31]);
      }
      if (t.strich) {
        const u = x - dx * t.strich,
          v = z - dz * t.strich,
          absprung = teile[i - 1]?.aktion === 'rampe' ? 0.07 : h;
        this.zeichneStrich([u - dz * 1.6, absprung, v + dx * 1.6], [u + dz * 1.6, absprung, v - dx * 1.6]);
        linie.push([u, absprung, v]);
      }
      if (t.aktion === 'rampe') linie.push([84, 0.07, z]);
      if (teile[i - 1]?.aktion === 'rampe') linie.splice(linie.length - 1, 0, [96, 0.07, z]);
      if (s.auftrag.ist.art === 'fahne') {
        // In der Luft führt kein Strich: Dort zeigen die Flugringe den Bogen.
        if (t.aktion === 'flug' || t.aktion === 'deck') break;
      }
      linie.push([x, y, z]);
    }
    this.zeichneLinie(linie);
    const b = s.auftrag.ist;
    if (b.art === 'schiene' && b.marken && !s.fertig)
      for (const x of b.marken)
        this.zeichneLinie([
          [x, 0.58, 45.55],
          [x, 0.58, 46.45],
        ]);
  }

  private leereLinien(): void {
    for (const l of this.linien) {
      this.group.remove(l);
      l.geometry.dispose();
    }
    this.linien.length = 0;
  }

  update(s: AuftragStand, fahrer: Vec3, dt: number, beiRudi = false): void {
    if(s.platz){
      this.leereLinien();
      this.fahne.visible=this.teile.gruppe.visible=this.spot.visible=this.licht.visible=false;
      this.platz.update(s.platz,fahrer,dt,s.fertig,this.tasche.gruppe);return;
    }
    if(this.platz.group.children.length)this.platz.dispose();
    if(s.turm){
      this.fahne.visible=this.teile.gruppe.visible=this.spot.visible=this.licht.visible=false;
      this.turm.update(s.turm,fahrer,dt,s.fertig);return;
    }
    if(s.unten){
      this.fahne.visible=this.teile.gruppe.visible=this.spot.visible=this.licht.visible=false;
      this.unten.update(s.unten,fahrer,dt,s.fertig);return;
    }
    if(s.oper){
      this.fahne.visible=false;this.teile.gruppe.visible=false;
      this.spot.visible=this.licht.visible=false;
      this.oper.update(s.oper,fahrer,dt,s.fertig);return;
    }
    if(s.spiel){
      this.fahne.visible=s.spiel.art==='fahne'&&!s.fertig;
      this.teile.gruppe.visible=false;
      this.spot.visible=this.licht.visible=false;
      this.west.update(s.spiel,fahrer,dt,s.fertig);
      return;
    }
    this.t += dt;
    if (beiRudi) this.fahrer.copy(RUDI_KAMERA);
    else this.fahrer.set(fahrer.x, fahrer.y + 1.5, fahrer.z);
    if (s.nr !== this.nr) {
      this.halt = -1;
      this.nr = s.nr;
      if (s.weg.teile[0]?.aktion) this.stark = 1;
      this.leereLinien();
      const b = s.auftrag.ist;
      if (!s.weg.teile[0]?.aktion) {
        if (b.art === 'manual')
          this.zeichneLinie([s.auftrag.start.pos, ...s.weg.teile.map((t) => t.ort)].map(([x, y, z]) => [x, y + 0.07, z]));
        else this.zeichneLinie(s.auftrag.linie);
        const m = s.auftrag.marke;
        if (m?.length === 2) this.zeichneStrich(m[0]!, m[1]!);
        else this.zeichneLinie(m);
      }
      if (b.art === 'fahne') this.mast.position.set(...b.mast);
      for (const g of this.gaeste)
        if (g.nr >= s.nr) {
          g.satt = -1;
          g.brot.visible = false;
        }
    }
    if (s.weg.teile[0]?.aktion && this.halt !== s.halt) {
      this.halt = s.halt;
      this.spur(s);
    }
    for (const m of [this.spot, this.licht]) {
      m.visible = !!s.licht && !s.fertig;
      if (s.licht) {
        m.position.set(s.licht.x, m === this.licht ? 0.035 : 0.055, s.licht.z);
        m.scale.setScalar(s.licht.r);
      }
    }
    this.teile.update(s, fahrer, dt);
    this.mast.visible = this.fahne.visible = s.auftrag.ist.art === 'fahne';
    if (this.mast.visible && s.fertig) {
      this.hakt = Math.min(1, this.hakt + dt * 1.1);
      this.mast.add(this.fahne);
      this.fahne.position.set(0, 1.64 + 0.26 * (1 - this.hakt), 0.14 + 0.22 * (1 - this.hakt));
      this.fahne.rotation.z = 0.12 * Math.sin(this.t * 5);
    }
    this.stark += ((s.fertig ? 0 : 1) - this.stark) * (1 - Math.exp(-6 * dt));
    this.linienFarbe.opacity = this.stark * 0.88;
    this.strichRand.opacity = this.stark * 0.8;
    for (const g of this.gaeste) this.gast(g, dt, s);
  }

  private gast(g: Gast, dt: number, s: AuftragStand): void {
    const p = g.d.puppe,
      d = Math.hypot(p.pos.x - this.fahrer.x, p.pos.z - this.fahrer.z),
      da = s.auftrag.id === 'K4_M05' ? g.nr === s.nr : s.auftrag.id.startsWith('K1') && g.nr >= s.nr - 1 && g.nr < 10 && d < FERN_M;
    p.gruppe.visible = da;
    if (!da) return;
    if (s.auftrag.id === 'K4_M05') {
      p.blick(this.fahrer);
      p.update(dt);
      return;
    }
    if (g.satt < 0) {
      // Wartet: sieht dem Fahrer entgegen, winkt ihn heran und streckt dann die Hand aus.
      const dran = g.nr === s.nr;
      p.blick(d < 30 ? () => this.fahrer : null);
      if (dran && d < NAH_M) p.hand('r', 'reicht').mienen('freundlich');
      else if (dran && d < 28)
        p.hand('r', { ...HAND.faustHoch, faust: 0.1, o: 0.22 + 0.2 * Math.sin(this.t * 7) }, 14).mienen('freundlich');
      else p.hand('r', 'haengt').mienen('neutral');
    } else {
      const vorher = g.satt;
      g.satt += dt;
      const ab = (t: number): boolean => vorher <= t && g.satt > t;
      if (ab(0)) {
        g.brot.visible = true;
        p.mienen('froh', 10)
          .hand('r', { ...HAND.traegt, faust: 0.6 }, 9)
          .zu(this.fahrer.x, this.fahrer.z);
      }
      if (ab(0.7)) {
        p.hand('l', { ...HAND.faustHoch, o: 0.2, u: 0.35 }, 10);
        const o = new Vector3();
        p.blick(() => g.brot.getWorldPosition(o));
      }
      if (ab(1.9)) p.hand('l', 'haengt').hand('r', { ...HAND.mund, faust: 0.6 }, 8);
      if (ab(3.2))
        p.hand('r', { ...HAND.traegt, faust: 0.6 })
          .mienen('freundlich')
          .blick(() => this.fahrer);
    }
    p.update(dt);
  }

  dispose(): void {
    this.platz.dispose();this.turm.dispose();this.unten.dispose();this.oper.dispose();this.west.dispose();
    this.weg = true;
    this.leereLinien();
    for (const m of [this.spot, this.licht]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.teile.dispose();
    this.linienFarbe.dispose();
    this.strichRand.dispose();
    for (const obj of [this.fahne, this.mast])
      obj.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    this.tasche.gruppe.removeFromParent();
    this.tasche.dispose();
    for (const g of this.gaeste) g.d.dispose();
    this.gaeste = [];
    raeumeBesetzung();
  }
}
