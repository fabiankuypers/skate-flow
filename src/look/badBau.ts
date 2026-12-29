/** Mobiliar für befahrbare Plätze. Maße kommen aus den Kollisionskörpern der Karte. */
import { type Kit, type P3 } from './kit';
import { ball, sail } from './ortBau';

export function sitzbank(k:Kit,x:number,z:number,a:number,b:number,h:number,farbe:string){
  const quer=a-x>b-z, l=quer?a-x:b-z, d=quer?b-z:a-x;
  for(let i=0;i<5;i++){
    const u=d*(i+0.5)/5;
    k.block('planks',quer?(a+x)/2:x+u,h+0.003,quer?z+u:(b+z)/2,quer?l:d/5-0.017,0.038,quer?d/5-0.017:l,farbe);
  }
  for(const s of [-1,1]){
    k.block('paint',(a+x)/2+(quer?0:s*d/2),0.14,(b+z)/2+(quer?s*d/2:0),quer?l:0.03,h-0.21,quer?0.03:l,'#146064');
    for(let i=0.25;i<l;i+=1.8)k.block('steel',quer?x+i:(a+x)/2+s*d/2,0,quer?(b+z)/2+s*d/2:z+i,quer?0.075:0.06,h,quer?0.06:0.075,'#364446');
  }
}
export function pflanzkasten(k:Kit,x:number,z:number,a:number,b:number,h:number){
  const quer=a-x>b-z,l=quer?a-x:b-z;
  k.block('grass',(x+a)/2,h+0.004,(z+b)/2,a-x-0.22,0.03,b-z-0.22,'#425821');
  for(let i=0.4;i<l;i+=0.36){
    const p:P3=[quer?x+i:(x+a)/2,h+0.12+Math.sin(i*11)*0.07,quer?(b+z)/2:z+i];
    ball(k,p,0.31,['#457d37','#6c953b','#2d572f'][Math.floor(i*5)%3]!,'grass',6,1.15);
    if(Math.sin(7*i)>0.42)ball(k,[p[0],p[1]+0.3,p[2]],0.08,'#ff8154');
  }
}
export function kiosk(k:Kit,x:number,z:number,a:number,b:number,h:number){
  const len=b-z,m=(z+b)/2;
  k.block('tileWall',x-0.02,0,m,0.045,h,len,'#22858b');
  k.block('dark',x-0.06,1.01,m,0.07,1.5,len-0.6,'#392c25');
  for(const dz of [-1.6,0,1.6]){
    k.block('paint',x-0.12,1.01,m+dz,0.18,1.55,0.08,'#f9deb6');
    k.block('planks',x-0.2,1.52,m+dz,0.31,0.055,1.54,'#98634a');
    for(let i=0;i<5;i++)k.block('paint',x-0.22,1.58,m+dz-0.54+i*0.24,0.12,0.19+i%2*0.08,0.13,i%2?'#ff7b32':'#50d3d9');
  }
  for(let i=0;i<14;i++){
    const farbe=i%2?'#e34226':'#ffeecc',p=z+(i+0.5)*len/14;
    k.block('cloth',x-0.63,2.52,p,1.45,0.1,len/14,farbe);
    k.block('cloth',x-1.3,2.29,p,0.08,0.27,len/14,farbe);
  }
  k.block('paint',(x+a)/2,h-0.44,z-0.02,a-x,0.42,0.09,'#f45029');
  k.block('tileWall',(x+a)/2,0,z-0.02,a-x,h-0.44,0.06,'#0c777e');
  for(let i=0;i<5;i++)k.block('paint',x+0.3+i*0.82,0.2,z-0.07,0.11,2.3,0.08,'#fff0c9');
  k.lamp([x-0.8,2.3,m],'#ffc584',4);
}
export function sonnensegel(k:Kit,x:number,z:number,a:number,b:number,farbe:string){
  const ecken:[P3,P3,P3,P3]=[[x,5.3,z],[a,6.6,z],[a,5.3,b],[x,6.6,b]];
  for(const [u,h,w] of ecken){
    k.tube('steel',[[u,0,w],[u,h+0.3,w]],0.065,8,'#143c50');
    k.tube('paint',[[u,0,w],[u,1.25,w]],0.098,8,'#eda43f');
  }
  sail(k,ecken,0.7,farbe);
}
