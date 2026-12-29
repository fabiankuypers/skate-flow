/** Wiederkehrende Filmrollen und Griffe. Ein Einsatz gehört auch bei einem Kameraschnitt zur Hand. */
import { CanvasTexture, Float32BufferAttribute, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, type Object3D } from 'three';
import { block, v } from './kurier';
import type { Puppe, P3 } from './puppe';
import type { Regie } from './regie';

/** Folgt dem Handballen, behält die für die Kamera lesbare Ausrichtung bei. */
export function inHand(r:Regie, ding:Object3D, p:Puppe, seite:'l'|'r', versatz:P3=[0,0,0]){
  const griff=p.griff[seite], d=v(...versatz);
  r.gib(ding,r.welt);
  const folge=()=>{griff.getWorldPosition(ding.position).add(d)};
  r.nachPose.add(folge);
  return ()=>r.nachPose.delete(folge);
}

/** Umschlag über dem offenen Stoffrand. Lokale Achse aus dem echten Armknochen. */
export function saum(r:Regie,p:Puppe,mantel:boolean){
  for(const s of ['l','r'] as const){
    const an=mantel?p.knochen[`lowerarm_${s}`]:p.knochen[`upperarm_${s}`];
    const achse=(mantel?p.knochen[`hand_${s}`]:p.knochen[`lowerarm_${s}`]).position.clone();
    const rad=mantel?0.082:0.051;
    const ring=new Mesh(new CylinderGeometry(rad*0.98,rad,mantel?0.065:0.034,32),new MeshStandardMaterial({color:mantel?'#ffebc1':'#df8213',side:DoubleSide}));
    r.gib(ring,an); r.eigen.add(ring.geometry);r.eigen.add(ring.material);
    ring.position.copy(achse).multiplyScalar(mantel?0.661:0.424);
    ring.quaternion.setFromUnitVectors(v(0,1,0),achse.normalize());
  }
}

/** Fahrhaltung seitlich auf dem Brett. Kürzere Gliedmaßen, größerer Kopf, eigene Helme und Ringelshirts. */
export function nachwuchs(r:Regie,p:Puppe,i:number) {
  const scale=i?0.84:0.82;
  p.gruppe.scale.setScalar(scale);
  p.knochen.head.scale.setScalar(1.34);
  for(const e of ['l','r'] as const){
    p.knochen[`upperarm_${e}`].scale.setScalar(0.86);
    p.knochen[`thigh_${e}`].scale.setScalar(0.81);
  }
  for(const teil of p.netze){
    const alt=teil.material as MeshStandardMaterial;
    if(!alt.name.includes('t-shirt')&&!alt.name.includes('pants'))continue;
    const shirt=alt.name.includes('t-shirt');
    const mat=new MeshStandardMaterial({color:shirt?i?'#ffad18':'#e13a37':i?'#263367':'#205961',roughness:0.84,side:DoubleSide});
    if(shirt){
      // Weites Trikot mit geradem Saum. Die ursprünglichen Hautgewichte bleiben erhalten.
      const geo=teil.geometry.clone(), pos=geo.getAttribute('position'), uv=[];
      const band=document.createElement('canvas');
      band.width=8;band.height=256;
      const zeichner=band.getContext('2d')!;
      zeichner.fillStyle=i?'#ffad18':'#e13a37';zeichner.fillRect(0,0,8,256);
      zeichner.fillStyle='#ffebc1';zeichner.fillRect(0,39,8,12);zeichner.fillRect(0,68,8,5);
      const stoff=new CanvasTexture(band);stoff.colorSpace=SRGBColorSpace;
      mat.map=stoff;r.eigen.add(stoff);
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j),h=y/(i?1.32:1.2);
        if(h<0.948 && Math.abs(x)<0.207){
          const u=Math.min(1,Math.max(0,(0.948-h)*17));
          const rad=Math.max(1,1/Math.hypot(x/(i?0.198:0.17),z/(i?0.175:0.145)));
          pos.setXYZ(j,x*(1+(rad-1)*u),y-(i?0.068:0)*u,Math.max(-0.175,z*(1+(rad-1)*u)));
        }
        uv.push(0.5,h);
      }
      geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      teil.geometry=geo;r.eigen.add(geo);
      mat.color.set('#ffffff');
    }
    teil.material=mat;
    r.eigen.add(mat);
  }
  const helm=new Mesh(new SphereGeometry(0.111,32,14,0,2*Math.PI,0,1.52),new MeshStandardMaterial({color:i?'#ffab10':'#eb3225'}));
  helm.scale.set(1,1.04,1.21);
  r.gib(helm,p.knochen.head,[0,0.073,0.018]);
  r.gib(block('#fff3c9',0.114,0.008,0.046),helm,[0,0.009,-0.092]);
  helm.traverse(o=>{if(o instanceof Mesh){r.eigen.add(o.geometry);r.eigen.add(o.material);}});
}
export function aufBrett(p:Puppe,b:Object3D,i:number,richtung:number,u:number){
  const w=Math.sin(u*Math.PI*2+i);
  p.stell(b.position.x,b.position.z,richtung+3*w,b.position.y+0.026-(i?0.129:0.112))
    .halt({hocke:0.19+w*0.075,beuge:9,gewicht:w*0.36,dreh:16})
    .mienen('jubel').hand('l',{o:0.65,u:-0.21+w*0.16,f:0.35,n:[0,-1,0],faust:0.16})
    .hand('r',i?'faustHoch':{o:0.71,u:0.57-w*0.15,f:-0.23,n:[0,1,0],faust:0.2});
}
export function verbot():Group{
  const c=document.createElement('canvas');c.width=768;c.height=480;
  const g=c.getContext('2d')!;
  g.fillStyle='#ffefd0';g.fillRect(0,0,768,480);
  g.fillStyle='#0a3540';g.font='900 110px system-ui';g.textAlign='center';g.fillText('TILES ONLY',384,118,704);
  g.beginPath();g.roundRect(231,268,306,33,16);g.fill();
  for(const x of [295,473]){g.beginPath();g.arc(x,324,23,0,2*Math.PI);g.fill()}
  g.strokeStyle='#e33021';g.lineWidth=28;g.beginPath();g.arc(384,303,145,0,Math.PI*2);g.stroke();
  g.beginPath();g.moveTo(283,202);g.lineTo(485,404);g.stroke();
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;
  const a=new Group(),druck=new Mesh(new PlaneGeometry(1.06,0.67),new MeshBasicMaterial({map,toneMapped:false}));
  druck.position.z=0.034;a.add(block('#046b71',1.14,0.75,0.06),druck);
  return a;
}
