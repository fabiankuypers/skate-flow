/** Kapitel 2. Die Entscheidung am Gitter, die Fahne und der erste Streifen. */
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  TorusGeometry,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  CylinderGeometry,
} from 'three';
import { aufBrett,inHand,nachwuchs,saum,verbot } from './spielende';
import { LOOK } from '../look/shared';
import { block, brett, kurier, nah, papier, tor, v } from './kurier';
import { mast, schwamm } from './schwamm';
import { HAND, type P3 } from './puppe';
import type { Film, Regie, Einstellung } from './regie';

const ding = (r: Regie, name: string) => r.welt.getObjectByName(name)!;
const schuss = (von: P3, auf: P3, brenn: number, dauer: number, los?: Einstellung['los']): Einstellung => ({ kam: { von, auf, brenn, tiefe: 0 }, dauer, los });
function beweg(r: Regie, dauer: number, fn: (u: number) => void) {
  const ab = r.t;
  const takt = () => {
    const u = Math.min(1, (r.t - ab) / dauer);
    fn(u * u * (3 - 2 * u));
  };
  r.takte.push(takt);
  r.bei(dauer, () => {
    r.takte.splice(r.takte.indexOf(takt), 1);
    fn(1);
  });
}
function kinder(r: Regie, offen = false) {
  const g = tor(r);
  g.name = 'gate';
  const schild=verbot();
  saum(r,r.p('kaiser'),true);saum(r,r.p('wanda'),false);
  schild.name = 'schild';
  r.gib(schild,g,[0,1.91,-0.08],[0,Math.PI,0]);
  if (offen) g.position.x = 44;
  for (const [i, n] of ['eins', 'zwei'].entries()) {
    const p = r
      .p(n)
      .stell(39.39 + i * 1.22, 65.48, 0,-0.13)
      .hand('lr', 'locker');
    nachwuchs(r,p,i);
    const b = brett();
    b.name = 'kind' + i;
    r.gib(b, r.welt, [39.39 + i * 1.22, 0.11, 65.13]);
  }
  r.gib(new PointLight('#ffd18c', 13, 5), r.welt, [40, 2.4, 64]);
}
function ventil(r: Regie) {
  const rad = new Group();
  rad.name = 'rad';
  r.gib(block('#adbebf', 0.15, 1.1, 0.15), r.welt, [41.7, 0.55, 38.32]);
  r.gib(block('#99aeaf', 0.15, 0.15, 1.03), r.welt, [41.7, 1.05, 37.88]);
  rad.add(new Mesh(new TorusGeometry(0.19, 0.029, 8, 36), new MeshStandardMaterial({ color: '#ff4419' })));
  for (let i = 0; i < 3; i++) r.gib(block('#ef4a26', 0.38, 0.025, 0.03), rad, [0, 0, 0], [0, 0, (i * Math.PI) / 3]);
  r.gib(rad, r.welt, [41.7, 1.05, 38.46]);
  const wasser = new Mesh(
    new CylinderGeometry(0.049, 0.067, 2.5, 12),
    new MeshStandardMaterial({ color: '#52ddea', emissive: '#078fbd', transparent: true, opacity: 0.8 }),
  );
  wasser.name = 'strahl';
  r.gib(wasser, r.welt, [41.7, -0.21, 37.42]);
  wasser.visible = false;
  const pool = new Mesh(new PlaneGeometry(31.98,23.98),new MeshStandardMaterial({
    color:'#13c0d3',emissive:'#00627b',roughness:0.21,transparent:true,opacity:0.84,
  }));
  pool.name='wasser';
  r.gib(pool,r.welt,[40,-3.18,26],[-Math.PI/2,0,0]);
  for(let i=0;i<6;i++){
    const ring=new Mesh(new TorusGeometry(0.7,0.012,6,40),new MeshBasicMaterial({color:'#a6fffd',transparent:true,opacity:0.48}));
    r.gib(ring,pool,[i<3?1.7:-5, i<3?-7:3,0.009]);
    r.takte.push(()=>{
      const u=(r.t*0.49+i/3)%1;
      ring.scale.setScalar(0.3+3.1*u);
      ring.material.opacity=0.62*(1-u);
    });
  }
}
const rollen = { sub: 'sub', kaiser: 'kaiser', wanda: 'wanda', eins: 'kunde2', zwei: 'kunde3' } as const;
function amRand(r: Regie) {
  r.p('sub').stell(39.25, 39.6, -40).blick(r.p('kaiser')).hand('lr', 'locker');
  r.p('kaiser').stell(40.9, 39.62, 43).blick(r.p('sub')).hand('lr', 'huefte');
  r.p('wanda').stell(38.1, 39.48, -30).blick(r.p('sub'));
}
export const K2_S01: Film = {
  id: 'K2_S01',
  ort: 'northside',
  besetzung: rollen,
  aufbau(r) {
    kinder(r, true);
    ventil(r);
    kurier(r, false)
      .stell(38.52, 63.9, -80)
      .blick(v(40, 1.1, 65.45));
    r.p('kaiser').stell(41.55, 64.22, 55).hand('l', 'huefte').blick(r.p('sub'));
    r.p('wanda').stell(41.15, 62.2, 130).blick(r.p('kaiser'));
  },
  bilder: [
    { kam: { von: [40, 3.8, 46], nach: [40, 2.3, 56], auf: [40, 1.88, 64], brenn: 35, tiefe: 0 }, dauer: 3 },
    nah(
      'sub',
      [39.72, 1.57, 63.46],
      'K2_S01_SUB_01',
      (r) => {
        r.p('sub').hand('r', 'offen').mienen('froh');
      },
      34,
    ),
    schuss([40, 1.39, 61.25], [40, 1.46, 65], 41, 2.4, (r) => {
      r.p('kaiser').hand('l', 'reicht');
      beweg(r, 1.6, (u) => (ding(r, 'gate').position.x = 44 - 4 * u));
    }),
    nah(
      'kaiser',
      [40.55, 1.62, 63.17],
      'K2_S01_KAISER_01',
      (r) => {
        r.p('kaiser').mienen('genervt').hand('l', {...HAND.zeigAussen,o:0.43,f:0.48});
      },
      32,
    ),
    nah(
      'wanda',
      [40.15, 1.58, 63.26],
      'K2_S01_WANDA_01',
      (r) => {
        r.p('wanda').mienen('genervt').hand('r', 'zeigVorn');
      },
      32,
    ),
    schuss([40.8, 1.86, 35.1], [40.35, 1.1, 39.3], 43, 2.5, (r) => {
      amRand(r);
      r.gib(brett(), r.welt, [40.47, 0.11, 39.28], [0, 1.57, 0]);
    }),
    nah(
      'kaiser',
      [40.06, 1.53, 38.51],
      'K2_S01_KAISER_02',
      (r) => {
        r.p('kaiser')
          .hand('l', 'offen')
          .mienen('froh')
          .blick(v(41.7, 1, 38));
      },
      36,
    ),
    schuss([42.37, 1.39, 39.12], [41.7, 1.03, 38.36], 34, 2, (r) => {
      beweg(r, 1.2, (u) => (ding(r, 'rad').rotation.z = 3 * u));
      ding(r, 'strahl').visible = true;
    }),
    {kam:{von:[35,5,39.6],nach:[35,4,38.6],auf:[40,-1.7,26],brenn:48,tiefe:0},dauer:3.85,
      los(r){beweg(r,3.55,u=>ding(r,'wasser').position.y=-3.03+u*2.39)} },
    nah(
      'sub',
      [40.31, 1.58, 38.46],
      'K2_S01_SUB_02',
      (r) => {
        r.p('sub').mienen('sorge').hand('r', 'zucken');
      },
      30,
    ),
    nah(
      'wanda',
      [39.07, 1.57, 38.28],
      'K2_S01_WANDA_02',
      (r) => {
        r.p('wanda').hand('l', 'zeigAussen');
      },
      31,
    ),
    schuss([40, 1.37, 61.43], [40, 1.42, 65.4], 40, 2),
    nah(
      'sub',
      [39.2, 1.46, 41.02],
      'K2_S01_SUB_03',
      (r) => {
        r.p('sub')
          .stell(39.25, 39.6, 180)
          .blick(v(40, 1, 65))
          .hand('r', 'abwinken')
          .mienen('freundlich');
      },
      31,
    ),
    nah(
      'wanda',
      [39.37, 1.58, 38.04],
      'K2_S01_WANDA_03',
      (r) => {
        r.p('wanda')
          .blick(v(40, -2, 26))
          .hand('r', 'zeigVorn');
        ding(r, 'strahl').visible = false;
        beweg(r, 1, (u) => (ding(r, 'rad').rotation.z = 3 - 3 * u));
      },
      29,
    ),
    schuss([40, 4.7, 40.5], [40, -2, 27], 42, 2.6, (r) => {
      beweg(r,1.8,u=>ding(r,'wasser').position.y=-0.64-2.56*u);
      for (const x of [38, 40, 42]) r.gib(block('#ffc230', 0.5, 0.03, 0.24), r.welt, [x, -2.97, 26]);
    }),
  ],
};

export const K2_S02: Film = {
  id: 'K2_S02',
  ort: 'northside',
  besetzung: { sub: 'sub', pitt: 'pitt', wanda: 'wanda', kaiser: 'kaiser' },
  aufbau(r) {
    saum(r,r.p('kaiser'),true);saum(r,r.p('wanda'),false);
    const s = kurier(r, false).stell(6.7, 6, 205),
      p = r.p('pitt').stell(7.86, 6, 150).hand('r', 'tasche');
    s.blick(p);
    p.blick(s);
    r.p('wanda').stell(9, 6.32, 126).blick(p);
    const k = r.p('kaiser').stell(5.42, 6.4, 222).blick(s).hand('r', 'traegt');
    const t = block('#00cabc', 0.36, 0.075, 0.22);
    r.gib(t, k.griff.r, [0, 0.063, 0]);
    r.gib(block('#fffadc', 0.045, 0.078, 0.223), t, [-0.1, 0, 0]);
    r.gib(mast(), r.welt, [40, 9.7, 2.5]);
    r.gib(papier(2.4, 0.87, 'SUB   ⚐   KAISER', 'BLOCK 9   /   THE TILES'), r.welt, [7.45, 2.96, 5.25]);
    r.gib(block('#ffce16', 27.75, 0.036, 0.15), r.welt, [23, 4.89, 5], [0, 0, Math.atan2(9.7, 26)]);
  },
  bilder: [
    schuss([7.47, 2.92, 8.98], [7.45, 2.96, 5.25], 24, 2.6),
    schuss([7.35, 1.68, 8.82], [7.34, 1.15, 6.2], 53, 1.9),
    nah(
      'kaiser',
      [6.26, 1.64, 7.56],
      'K2_S02_KAISER_01',
      (r) => {
        r.p('kaiser').hand('l', {...HAND.zeigAussen,o:0.48,f:0.46}).mienen('kuehl');
      },
      34,
    ),
    { kam: { von: [10, 1.3, 5], nach: [25, 7, 5], auf: [40, 11, 3], brenn: 34, brennNach: 24, tiefe: 0 }, dauer: 2.5 },
    nah(
      'sub',
      [7.41, 1.6, 7.14],
      'K2_S02_SUB_01',
      (r) => {
        r.p('kaiser').hand('l', 'locker');
        r.p('sub').hand('l', 'offen').mienen('staunen');
      },
      32,
    ),
    schuss([7.48, 1.18, 7.3], [7.63, 1.14, 6.36], 36, 2.5, (r) => {
      const p = r.p('pitt').hand('r', 'traegt');
      const bon = papier(0.17, 0.22, 'SUB', '$14.50');
      p.hand('r', { ...HAND.reicht, welt: v(7.71, 1.03, 6.34) }).sofort();
      const los=inHand(r,bon,p,'r',[0,0.126,0.038]);
      bon.rotation.y=-0.2;
      r.bei(2.49,()=>{los();bon.visible=false});
    }),
    nah(
      'pitt',
      [7.1, 1.53, 7.59],
      'K2_S02_PITT_01',
      (r) => {
        const p = r.p('pitt').mienen('sorge').hand('r', {...HAND.faustHoch,u:0.09,f:0.64});
        const g = schwamm();
        g.name = 'schwamm';
        const los=inHand(r,g,p,'r',[0,0.094,-0.006]);
        g.userData.los=los;
      },
      41,
    ),
    {
      ...schuss([7.35, 1.55, 7.66], [7.69, 1.5, 6.52], 34, 3.1, (r) => {
        r.p('wanda').hand('l', 'zeigVorn');

        r.p('pitt')
          .hand('r', { ...HAND.reicht, welt: v(7.69, 1.42, 6.57) })
          .sofort();
      }),
      zeile: 'K2_S02_WANDA_01',
    },
    nah(
      'sub',
      [6.05, 1.56, 7.32],
      'K2_S02_SUB_02',
      (r) => {
        r.p('sub').blick(r.p('kaiser')).hand('r', 'offen');
        ding(r,'schwamm').userData.los();
        r.gib(ding(r, 'schwamm'), ding(r, 'lieferung'), [0, -0.04, 0.31]);
      },
      31,
    ),
    nah(
      'kaiser',
      [6.38, 1.56, 7.63],
      'K2_S02_KAISER_02',
      (r) => {
        r.p('kaiser').mienen('staunen').hand('r', 'brust');
      },
      35,
    ),
    nah(
      'sub',
      [7.27, 1.55, 7.37],
      'K2_S02_SUB_03',
      (r) => {
        r.p('sub')
          .blick(v(40, 10, 5))
          .mienen('froh');
      },
      29,
    ),
    schuss([39.3, 11.54, 4.5], [40, 11.46, 2.6], 32, 2),
  ],
};

function schluessel() {
  const g = new Group(),
    ring = new Mesh(new TorusGeometry(0.043, 0.011, 8, 26), new MeshStandardMaterial({ color: '#ffd044' }));
  g.add(ring);
  const stiel = block('#ffbd24', 0.021, 0.15, 0.02);
  stiel.position.y = -0.11;
  g.add(stiel);
  for (const y of [-0.145, -0.175]) {
    const z = block('#ffd044', 0.052, 0.014, 0.019);
    z.position.set(0.02, y, 0);
    g.add(z);
  }
  return g;
}
function telefon(r:Regie) {
  const w=r.p('wanda');
  w.gruppe.visible=true;
  w.stell(40.2,39.82,160).hand('r',{...HAND.reicht,faust:0.72,welt:v(39.94,1.15,40.13)}).sofort();
  const handy=block('#111621',0.146,0.245,0.014);
  handy.name='handy';
  inHand(r,handy,w,'r',[0.075,0.054,0.032]);
  r.gib(block('#ff5497',0.135,0.226,0.004),handy,[0,0,0.009]);
  r.gib(ding(r,'valFoto'),handy,[-0.032,0.081,0.012]);
  r.gib(papier(0.059,0.05,'VAL','GALLERIA'),handy,[0.033,0.081,0.012]);
  // Die kleinen Darsteller im Bild behalten ihre eigenen Kleider und Helme.
  const bild=new Group();
  r.gib(bild,handy,[0,-0.103,0.022]);
  bild.scale.setScalar(0.073);
  r.gib(block('#486179',1.8,2.01,0.02),bild,[0,0.97,-0.135]);
  for(const [i,n] of ['eins','zwei'].entries()){
    const k=r.p(n),x=i?0.36:-0.36;
    bild.add(k.gruppe);
    k.stell(x,0,180,-0.08).halt({hocke:0,dreh:0,beuge:0,gewicht:0}).hand('lr','locker').mienen('sorge').blick(null).sofort();
    r.gib(ding(r,'kind'+i),bild,[x*1.73,0.46,0.07],[1.57,0,0.12]);
  }
  for(const x of [-0.76,0.76])r.gib(block('#ffd577',0.052,0.8,0.052),bild,[x,0.39,0.23]);
  r.gib(block('#cf1535',1.56,0.077,0.04),bild,[0,0.69,0.23]);
}
export const K2_S03: Film = {
  id: 'K2_S03',
  ort: 'northside',
  besetzung: { ...rollen, rudi: 'kunde1' },
  aufbau(r) {
    kinder(r);
    ventil(r);
    kurier(r, false);
    amRand(r);
    const val=new TextureLoader().load(import.meta.env.BASE_URL+'turnier/val.webp');
    val.colorSpace=SRGBColorSpace;
    const foto=new Mesh(new PlaneGeometry(0.06,0.06),new MeshBasicMaterial({map:val,toneMapped:false}));
    foto.name='valFoto';
    foto.visible=false;
    r.welt.add(foto);
    r.p('rudi').stell(68.9, 25, 90, 1.1).halt({ hocke: 0.58 });
    const b = brett();
    b.name = 'sieg';
    r.gib(b, r.welt, [40, 0.11, 39], [0, 1.57, 0]);
    ding(r,'wasser').position.y=-0.78;
  },
  bilder: [
    { kam: { von: [29, 6, 31], nach: [35, 3, 33], auf: [40, 0.8, 39], brenn: 33, tiefe: 0 }, dauer: 4 },
    schuss([40, 0.29, 37.83], [40, 0.09, 39], 29, 2.3),
    schuss([40,1.51,36.57],[40,1.38,39.5],41,2.65,(r)=>{
      // Das Holz zeigt zur Kamera. Der Abstand der beiden Handballen bestimmt die Neigung.
      const k=r.p('kaiser').stell(40.71,39.55,65).hand('l',{...HAND.reicht,welt:v(40.39,1.29,39.26)}).sofort();
      const sub=r.p('sub').stell(39.39,39.55,-69).hand('r',{...HAND.reicht,welt:v(39.62,1.21,39.26)}).sofort();
      const b=ding(r,'sieg');
      const l=v(0,0,0),q=v(0,0,0);
      const h=()=>{
        k.griff.l.getWorldPosition(l);sub.griff.r.getWorldPosition(q);
        b.position.lerpVectors(l,q,0.5);b.position.z+=0.019;b.position.y+=0.041;
        b.rotation.set(Math.PI/2,0,0);
        b.rotateY(Math.PI/2);
        b.rotateOnWorldAxis(v(0,0,1),Math.atan2(l.y-q.y,l.x-q.x));
      };
      r.nachPose.add(h);b.userData.los=()=>r.nachPose.delete(h);
    }),
    schuss([40,1.89,40.07],[40,1.12,39.24],33,3.2,(r)=>{
      const b=ding(r,'sieg');b.userData.los();
      const sub=r.p('sub').stell(39.43,39.49,-72);
      sub.hand('r',{...HAND.traegt,welt:v(39.62,0.953,39.36)}).sofort();
      r.gib(b,r.welt,[40,1.09,39.25],[Math.PI,1.57,0]);
      const strich=block('#05e6d3',0.076,0.008,0.204);
      strich.name='farbe';
      r.gib(strich,r.welt,[40,1.117,39.15]);
      const k=r.p('kaiser').stell(40.58,39.52,60);
      const ort=v(40.17,1.34,39.14);
      k.hand('l',{...HAND.reicht,welt:ort,faust:0.93,n:[0,-1,0]}).sofort();
      const pinsel=block('#dd7a21',0.033,0.32,0.03);
      r.gib(pinsel,r.welt);
      r.gib(block('#607476',0.075,0.043,0.025),pinsel,[0,-0.13,0]);
      r.gib(block('#139e95',0.077,0.059,0.02),pinsel,[0,-0.177,0]);
      const griff=v(0,0,0),spitze=v(40,1.12,39.15);
      const folge=()=>{
        k.griff.l.getWorldPosition(griff);
        pinsel.position.lerpVectors(spitze,griff,0.77);
        pinsel.scale.y=griff.distanceTo(spitze)*0.77/0.207;
        pinsel.quaternion.setFromUnitVectors(v(0,1,0),griff.sub(spitze).normalize());
      };
      r.nachPose.add(folge);
      beweg(r,2.35,u=>{
        ort.z=39.16+u*0.2;spitze.z=39.15+u*0.2;
        spitze.x=40+Math.sin(25*u)*0.004;
        strich.scale.z=u;strich.position.z=39.15+u*0.1;
      });
      r.bei(2.85,()=>{pinsel.visible=false;r.nachPose.delete(folge)});
    }),
    nah(
      'kaiser',
      [39.91, 1.65, 38.5],
      'K2_S03_KAISER_01',
      (r) => {
        amRand(r);
        ding(r, 'sieg').visible = false;
        ding(r, 'farbe').visible = false;
        r.p('kaiser').hand('lr', 'locker').mienen('muede');
        r.gib(schluessel(), r.p('kaiser').griff.r, [0, -0.04, 0]);
      },
      32,
    ),
    nah(
      'sub',
      [40.27, 1.58, 38.44],
      'K2_S03_SUB_01',
      (r) => {
        r.p('sub').hand('lr', 'offen').mienen('froh');
      },
      29,
    ),
    schuss([40, 1.37, 61.43], [40, 1.42, 65.36], 40, 2.4),
    nah(
      'kaiser',
      [40, 1.62, 38.53],
      'K2_S03_KAISER_02',
      (r) => {
        r.p('kaiser').hand('r', 'reicht').mienen('staunen');
      },
      32,
    ),
    nah(
      'sub',
      [40.24, 1.6, 38.48],
      'K2_S03_SUB_02',
      (r) => {
        r.p('sub').hand('l', 'zeigAussen');
      },
      32,
    ),
    schuss([39.3,1.42,60.3],[40.46,1.21,64.9],41,4.9,r=>{
      const k=r.p('kaiser').stell(40.82,64.28,137).blick(v(40,1.9,64.9));
      const schild=ding(r,'schild'),arm=v(40.5,1.79,64.69);
      k.hand('l',{...HAND.reicht,welt:arm}).hand('r','locker').sofort();
      r.bei(0.44,()=>{
        r.welt.attach(schild);
        // Beim Tragen zeigt die freie Ecke nach vorn, am Mantel vorbei.
        const griff=v(0,0,0);
        const tragen=()=>{
          k.griff.l.getWorldPosition(schild.position);
          schild.position.add(griff.set(0.43,0.04,0.04).applyQuaternion(schild.quaternion));
        };
        r.nachPose.add(tragen);
        r.bei(3.82,()=>{
          r.nachPose.delete(tragen);
          const los=schild.position.clone();
          beweg(r,0.63,u=>schild.position.lerpVectors(los,v(42.97,0.53,63.74),u));
        });
        beweg(r,1.52,u=>{
          schild.rotation.set(0,Math.PI-0.44*u,-0.32*u);
          arm.set(40.5+0.73*u,1.79-0.73*u,64.69-0.86*u);
        });
      });
      r.bei(1.95,()=>{
        k.hand('r','reicht').blick(v(39.4,1.1,65.4));
        beweg(r,2.66,u=>{
          ding(r,'gate').position.x=40+8.8*u;
          k.stell(40.82+1.93*u,64.28,137);
          arm.set(41.23+1.93*u,1.06-0.64*u,63.83);
        });
        r.p('eins').hand('r','zeigVorn');
      });
    }),
    nah(
      'kaiser',
      [41.15, 1.62, 38.18],
      'K2_S03_KAISER_03',
      (r) => {
        r.p('kaiser')
          .stell(40.91, 39.62, -40)
          .blick(v(41.7, 1, 38))
          .mienen('sorge')
          .hand('l', 'reicht');
        beweg(r, 1.6, (u) => {
          ding(r, 'rad').rotation.z = -5 * u;
          ding(r, 'wasser').position.y = -0.78 - u * 2.7;
        });
      },
      36,
    ),
    {kam:{von:[40,1.08,61.03],nach:[40,0.84,56.9],auf:[40,0.84,65.3],aufNach:[40,0.8,60.95],brenn:33,tiefe:0},dauer:3.6,los(r){
      for (const n of ['kaiser', 'sub', 'wanda']) r.p(n).gruppe.visible = false;
      for (const n of ['sieg']) ding(r, n).visible = false;
      LOOK.lookSkyZenith.value.set('#669aba');
      LOOK.lookSkyMid.value.set('#ffc6a3');
      LOOK.lookSkyHorizon.value.set('#ffddaf');
      r.gib(new PointLight('#fff0cb', 132, 60, 1.35), r.welt, [40, 9, 47]);
      for (const i of [0, 1]) {
        const b = ding(r, 'kind' + i);
        const p=r.p(i?'zwei':'eins');
        p.blick(v(40,1,57));
        beweg(r,3.5,u=>{
          b.position.z=65.3-u*4.29+i*0.45;
          aufBrett(p,b,i,i?-79:78,u);
        });
      }
    }},
    {kam:{von:[42,-2.16,22.12],nach:[38.6,-2.06,22.12],auf:[41.5,-2.29,26.75],aufNach:[38.5,-2.29,26.75],brenn:33,tiefe:0},dauer:3.2,los(r){
      for(const i of [0,1]){
        const b=ding(r,'kind'+i),p=r.p(i?'zwei':'eins');
        p.blick(v(39.2,-1.55,22));
        b.rotation.y=1.57;
        beweg(r,3.2,u=>{
          b.position.set(41.16-u*3.1+i*1.1,-2.89,26+i*1.36);
          aufBrett(p,b,i,12,u);
        });
      }
    }},
    nah(
      'rudi',
      [67.55, 2.45, 25.32],
      'K2_S03_RUDI_01',
      (r) => {
        r.p('rudi').mienen('froh').hand('r', 'offen');
      },
      34,
    ),
    { ...schuss([39.79,1.25,40.97],[39.96,1.232,40.19],31,4.1,telefon), zeile: 'K2_S03_WANDA_01' },
    nah(
      'sub',
      [40.2, 1.6, 38.43],
      'K2_S03_SUB_03',
      (r) => {
        ding(r, 'handy').visible = false;
        amRand(r);
        const s = r.p('sub');
        s.gruppe.visible = true;
        s.blick(r.p('wanda')).hand('lr', 'locker').mienen('skeptisch');
      },
      32,
    ),
    nah(
      'wanda',
      [39.6, 1.56, 37.91],
      'K2_S03_WANDA_02',
      (r) => {
        const w = r.p('wanda');
        w.gruppe.visible = true;
        w.hand('r', {...HAND.faustHoch,u:0.06,f:0.53}).mienen('froh');
        const g=schwamm();inHand(r,g,w,'r',[0,0.092,0.014]);g.rotation.y=Math.PI;
      },
      36,
    ),
  ],
};
