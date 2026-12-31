/**
 * src/turnier/bild.ts: was das Turnier zusätzlich zeichnet: der Gegner in den Farben seiner Crew, das steigende Wasser und der wandernde
 * Scheinwerfer mit Lichtkegel und einem Ring, der auf dem Boden der Karte aufliegt. Liest nur den Stand aus duell.ts.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, SpotLight } from 'three';
import { TUNING } from '../core/tuning';
import { mast, schwamm } from '../film/schwamm';
import { lerpSnapshot } from '../core/interp';
import { DEFAULT_BOARD, type SimSnapshot, type Vec3 } from '../core/types';
import { createLevelRaycaster } from '../levels/lib/bvh';
import type { BuiltLevel } from '../levels/types';
import { LOOK, SKY_GLSL } from '../look/shared';
import { createSkaterView, type SkaterViewExtras } from '../render/skater/skaterView';
import { muetze } from '../story/spielarten/modelle';
import { CREWS } from './fahrer';
import type { DuellLauf, DuellStand } from './duell';

const LAMPE_M = 26, ECKEN = 72, RING_BREIT = 0.32;

export function wasserFlaeche(built: BuiltLevel): Mesh<PlaneGeometry,ShaderMaterial> {
  const s = built.def.size, m = new ShaderMaterial({
    name: 'turnier:wasser', transparent: true, depthWrite: false, side: DoubleSide, uniforms: LOOK,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      uniform sampler2D lookNoise;
      uniform float lookTime;
      ${SKY_GLSL}
      void main() {
        vec3 v = vP - cameraPosition;
        float dist = length( v ), t = lookTime;
        vec3 dir = v / max( dist, 1e-3 );
        vec4 a = texture2D( lookNoise, vP.xz / 7.0 + vec2( t * 0.021, t * 0.013 ) ), b = texture2D( lookNoise, vP.xz / 2.3 - vec2( t * 0.034, t * 0.027 ) );
        float fern = exp( - dist * 0.03 );
        vec3 n = normalize( vec3( ( a.r + b.g - 1.0 ) * 0.34 * fern, 1.0, ( a.g + b.r - 1.0 ) * 0.34 * fern ) );
        vec3 r = reflect( dir, n );
        r.y = abs( r.y );
        float fres = 0.05 + 0.95 * pow( 1.0 - clamp( - dot( n, dir ), 0.0, 1.0 ), 4.0 );
        vec3 grund = vec3( 0.004, 0.075, 0.1 ) + vec3( 0.03, 0.17, 0.18 ) * pow( smoothstep( 0.48, 0.74, a.g * 0.5 + b.r * 0.5 ), 1.6 ) * ( 0.35 + 0.65 * fern );
        vec3 col = mix( grund, lookSky( normalize( r ) ), fres );
        col += vec3( 0.75, 0.85, 1.0 ) * pow( max( dot( normalize( r ), lookSunDir ), 0.0 ), 240.0 ) * 1.4;
        col = mix( lookHaze( dir ), col, exp( - ( lookFogDensity * lookFogDensity * dist * dist + 0.00045 * max( dist - 120.0, 0.0 ) ) ) );
        gl_FragColor = vec4( col, mix( 0.8, 0.97, fres ) );
      }`,
  });
  m.userData.look = true;
  const g = built.def.id==='northside' ? new PlaneGeometry(s.x,s.z) : new PlaneGeometry(900,900);
  g.rotateX(-Math.PI / 2);
  const netz = new Mesh(g, m);
  netz.position.set(s.x / 2, -50, s.z / 2);
  netz.renderOrder = 3;
  netz.frustumCulled = false;
  return netz;
}

export class TurnierBild {
  readonly group = new Group();
  private readonly duell: DuellLauf;
  private readonly gegner: SkaterViewExtras | null;
  private readonly wasser: Mesh | null;
  private readonly kappe?:Group;
  private readonly voraus=new Group();
  private readonly pfeil=new Group();
  private readonly rand = new Group();
  private readonly fahne = new Group();
  private readonly lampe: { readonly spot: SpotLight; readonly kegel: Mesh; readonly ring: Mesh; readonly lage: BufferAttribute } | null;
  private readonly boden;
  private vorher: SimSnapshot | null = null;
  private jetzt: SimSnapshot | null = null;

  constructor(duell: DuellLauf, built: BuiltLevel) {
    this.duell = duell;
    this.group.name = 'turnier';
    this.boden = createLevelRaycaster(built.collider);
    const g = duell.gegner;
    this.gegner = g ? createSkaterView({ ...DEFAULT_BOARD, deckGraphic: 1 + (g.fahrer.name.length % 5) }, false, CREWS[g.fahrer.crew].farbe) : null;
    if (this.gegner) this.group.add(this.gegner.group);
    if(this.gegner && (g?.fahrer.id==='ferro1'||g?.fahrer.id==='ferro2')){
      this.kappe=muetze(g.fahrer.id==='ferro2'?1:0);
      this.kappe.scale.setScalar(1.25);
      this.gegner.loeser.knochen.head.add(this.kappe);
    }
    this.wasser = duell.regel.art === 'wasser' ? wasserFlaeche(built) : null;
    if (this.wasser) this.group.add(this.wasser);
    if(duell.plan.runde.mast) {
      const m=mast(),s=schwamm();
      m.position.set(...duell.plan.runde.mast);s.position.set(0,1.64,0.14);
      m.add(s);this.fahne.add(m);this.group.add(this.fahne);
    }
    if(this.wasser && built.def.id==='northside'){
      const geo=new PlaneGeometry(1.05,0.16).rotateX(-Math.PI/2),mat=new MeshBasicMaterial({color:'#fff060',toneMapped:false});
      for (const z of [11.9,40.1])for(let x=28;x<=52;x+=2){
        const m=new Mesh(geo,mat);m.position.set(x,0.042,z);this.rand.add(m);
      }
      for(const x of [19,58.8])for(let z=18;z<=34;z+=2){
        const m=new Mesh(geo,mat);m.position.set(x,0.042,z);m.rotation.y=Math.PI/2;this.rand.add(m);
      }
      this.group.add(this.rand);
    }
    if(duell.plan.runde.lichtfahrt){
      const m=new MeshBasicMaterial({color:'#fff399',side:DoubleSide,toneMapped:false});
      for(let j=0;j<12;j++){
        this.voraus.add(new Mesh(new RingGeometry(0.984,1,7,1,j*Math.PI/6,0.31).rotateX(-Math.PI/2),m));
      }
      for(const s of [-1,1])for(let i=0;i<2;i++){
        const a=new Mesh(new PlaneGeometry(1.05,0.17).rotateX(-Math.PI/2),m);
        a.position.set(s*0.4,0,i*0.91);a.rotation.y=-s*0.68;this.pfeil.add(a);
      }
      this.fahne.add(this.voraus,this.pfeil);
    }
    const l = duell.regel.licht(0);
    if (l) {
      const spot = new SpotLight('#fff0cf', TUNING.TURNIER_LICHT, 0, Math.atan(l.r / LAMPE_M), 0.22, 0);
      spot.layers.enableAll();
      const kegelGeo = new CylinderGeometry(0.5, l.r, LAMPE_M, 48, 1, true);
      const kegel = new Mesh(kegelGeo, new ShaderMaterial({
        name: 'turnier:kegel', transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { farbe: { value: new Color('#ffe9b8') } },
        vertexShader: 'varying float vH; varying vec3 vN; varying vec3 vV; void main() { vH = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform vec3 farbe; varying float vH; varying vec3 vN; varying vec3 vV; void main() { float r = abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( farbe * 0.075 * r * smoothstep( 0.0, 0.25, vH ) * ( 0.35 + 0.65 * vH ), 1.0 ); }',
      }));
      const ringGeo = new BufferGeometry(), lage = new BufferAttribute(new Float32Array(ECKEN * 2 * 3), 3), idx: number[] = [];
      lage.setUsage(DynamicDrawUsage);
      for (let i = 0; i < ECKEN; i++) { const a = i * 2, b = ((i + 1) % ECKEN) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      ringGeo.setAttribute('position', lage);
      ringGeo.setIndex(idx);
      const ring = new Mesh(ringGeo, new MeshBasicMaterial({ name: 'turnier:ring', color: '#ffd45a', side: DoubleSide, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }));
      ring.renderOrder = 4;
      for (const m of [kegel, ring]) m.frustumCulled = false;
      this.group.add(spot, spot.target, kegel, ring);
      this.lampe = { spot, kegel, ring, lage };
    } else this.lampe = null;
    this.takt();
  }

  get bereit(): Promise<void> {
    return this.gegner?.bereit ?? Promise.resolve();
  }

  /** Nach jedem Tick: der Gegner fährt mit derselben Zwischenbildrechnung wie der Spieler. */
  takt(): void {
    this.vorher = this.jetzt;
    this.jetzt = this.duell.gegner?.bild() ?? null;
  }

  update(stand: DuellStand, alpha: number, dt: number, spieler?:Vec3): void {
    const g = this.duell.gegner;
    if (g && this.gegner && this.jetzt) {
      this.gegner.group.visible = g.sichtbar;
      if (g.sichtbar) this.gegner.update(lerpSnapshot(this.vorher, this.jetzt, alpha), dt);
    }
    this.rand.visible=stand.wasser!==null && stand.wasser>=-1.47;
    if (this.wasser && stand.wasser !== null) this.wasser.position.y = stand.wasser;
    const l = stand.licht, L = this.lampe;
    if (!l || !L) return;
    if(stand.vorschau && spieler){
      const v=stand.vorschau;
      this.voraus.scale.setScalar(v.r);
      this.voraus.position.set(v.x,0.069,v.z);
      this.pfeil.visible=!stand.zaehlt;
      const q=stand.lenkziel??v;
      const a=Math.atan2(q.x-spieler.x,q.z-spieler.z);
      this.pfeil.position.set(spieler.x+Math.sin(a)*3,spieler.y+0.12,spieler.z+Math.cos(a)*3);
      this.pfeil.rotation.y=a+Math.PI;
    }
    L.spot.position.set(l.x, l.y + LAMPE_M, l.z);
    L.spot.target.position.set(l.x, l.y, l.z);
    L.spot.target.updateMatrixWorld();
    L.kegel.position.set(l.x, l.y + LAMPE_M / 2, l.z);
    for (let i = 0; i < ECKEN; i++) {
      const w = (i / ECKEN) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), x = l.x + c * l.r, z = l.z + s * l.r;
      const h = this.boden.raycast({ x, y: l.y + 3.2, z }, { x: 0, y: -1, z: 0 }, 12), y = (h ? h.point.y : l.y) + 0.04;
      L.lage.setXYZ(i * 2, x, y, z);
      L.lage.setXYZ(i * 2 + 1, l.x + c * (l.r - RING_BREIT), y, l.z + s * (l.r - RING_BREIT));
    }
    L.lage.needsUpdate = true;
    (L.ring.material as MeshBasicMaterial).opacity = stand.zaehlt ? 0.9 : 0.55 + 0.35 * Math.sin(LOOK.lookTime.value * 9);
  }

  /** Kopfhöhe des Gegners fürs Namensschild, null = nicht da. */
  schild(alpha: number): Vec3 | null {
    if (!this.duell.gegner?.sichtbar || !this.jetzt) return null;
    const p = lerpSnapshot(this.vorher, this.jetzt, alpha).skater.pos;
    return { x: p.x, y: p.y + 2.15, z: p.z };
  }

  dispose(): void {
    const m=this.rand.children[0];if(m instanceof Mesh){m.geometry.dispose();m.material.dispose();}
    this.fahne.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose();}});
    this.kappe?.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose();}});
    this.gegner?.dispose();
    for (const m of [this.wasser, this.lampe?.kegel, this.lampe?.ring]) if (m) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }
    this.lampe?.spot.dispose();
  }
}
