/** Mobiliar für befahrbare Plätze. Maße kommen aus den Kollisionskörpern der Karte. */
import { kasse, kuehlschrank, siebtraeger } from './gastro';
import { Frame, type Kit, type P3 } from './kit';
import { sail } from './ortBau';
import { clump } from './tropenFlora';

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
  const tief=(quer?b-z:a-x)/2-0.24;
  // Nachts streift ein warmes Bodenlicht die Blüten
  if(k.nacht)for(let i=1;i<l;i+=2.6)k.lamp([quer?x+i:(x+a)/2,h+0.75,quer?(z+b)/2:z+i],'#ffc488',9,3.4);
  for(let i=0.35,n=0;i<l-0.2;i+=0.44,n++)for(const s of tief>0.35?[-1,1]:[0]){
    const q=s*tief*0.6+Math.sin(i*11)*0.05,p:P3=[quer?x+i:(x+a)/2+q,h-0.04,quer?(b+z)/2+q:z+i];
    k.fundus((['busch_d','bodendecker_a','busch_b','calathea_a','busch_a','bodendecker_b','anthurium_a'] as const)[(n*3+(s>0?2:0))%7]!,p,{dreh:n*83+s*40,mass:[0.52,0.62,0.44,1,0.46,0.6,0.8][(n*3+(s>0?2:0))%7]!,farbe:'#f4ffdc'});
    // Dazwischen blüht es: Büsche mit pinken Blüten, abwechselnd auf beiden Seiten
    if(n%3===(s>0?0:1))clump(k,p[0],h+0.02,p[2],0.62+0.16*((n*5)%3)*0.5,n*7+s,'bougain');
  }
}
export function kiosk(k:Kit,x:number,z:number,a:number,b:number,h:number){
  const len=b-z,m=(z+b)/2;
  k.block('tileWall',x-0.02,0,m,0.045,h,len,'#22858b');
  k.block('dark',x-0.06,1.01,m,0.07,1.5,len-0.6,'#392c25');
  // Nachts brennt in der Ausgabe warmes Licht und fällt auf den Boden davor
  if(k.nacht)for(const s of [-len/4,len/4]){k.lamp([x-0.7,2.3,m+s],'#ffb870',58,8);k.block('glow',x-0.2,2.42,m+s,0.1,0.07,0.9,'#ffb866');k.halo([x-0.3,2.4,m+s],0.9,'#ffb866',0.22);}
  // Rückwand der Ausgabe: Kühlschrank, Bord mit Bechern und Tüten, Preistafel, Fritteuse
  const f=new Frame([x-0.09,0,m],[-1,0,0]);
  for(const s of [-len/2+0.3,len/2-0.38])k.box('paint',f,s,s+0.08,1.01,2.5,0,0.3,'#f9deb6');
  kuehlschrank(k,f,-2.5,1.03,0.3,1.15,1.44,'#c8372c');
  k.box('planks',f,-1.15,2.55,1.78,1.82,0,0.28,'#98634a');
  for(let i=0,a=-1;a<2.45;i++,a+=0.13+(i%5===4?0.2:0)){const h=0.13+(i*7%4)*0.03,c=(['#ff7b32','#50d3d9','#fff0c9','#e34226'] as const)[Math.floor(i/5)%4]!;if(i%10<5)k.tube('paint',[f.p(a,1.82,0.14),f.p(a,1.82+h,0.14)],[0.036,0.05],8,c,{shadow:false});else k.box('paint',f,a-0.05,a+0.05,1.82,1.86+h,0.08,0.19,c);}
  k.box('dark',f,-1.05,1.1,2.02,2.46,0.02,0.05,'#16211f');
  for(let i=0;i<8;i++){const s=-0.95+(i>>2)*1.04,v=2.38-(i%4)*0.09;k.box('paint',f,s,s+0.45+(i*5%3)*0.09,v-0.03,v,0.05,0.054,i%4?'#efe8d4':'#ffb347','blrtu');k.box('paint',f,s+0.78,s+0.9,v-0.03,v,0.05,0.054,'#efe8d4','blrtu');}
  for(const s of [1.3,1.95]){k.box('steel',f,s,s+0.55,1.03,1.38,0,0.29,'#b9bec1');k.box('dark',f,s+0.06,s+0.49,1.38,1.385,0.03,0.26,'#2a1a0c');k.tube('wire',[f.p(s+0.27,1.4,0.12),f.p(s+0.27,1.55,0.34)],0.012,5,'#8d9296',{cap:false});}
  siebtraeger(k,f,0.1,1.03,0.3,'#0c777e');kasse(k,f,-0.7,1.03,0.18);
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
