import type { AudioEngine } from './types';
import {tonhoehen} from '../story/spielarten/oper/klavier';
export function spielOper(c: AudioContext, out: AudioNode, r: string, n: number, signal: Parameters<NonNullable<AudioEngine['oper']>>[2]) {
  const t = c.currentTime;
  // Die Töne tragen hier die Eingabe. Neben den Landungen müssen besonders die Vorzeichen hörbar bleiben.
  if (r === 'piano' || r === 'leise' || r === 'takt') {
    const mix = c.createGain();
    mix.gain.value = signal === 'klick' ? 3.25 : signal === 'vor' ? 3.1 : signal === 'ziel' ? 1.5 : 2.08;
    mix.connect(out);
    out = mix;
  }
  function ton(hz: number, d: number, v: number, ab = 0, ziel = hz, typ: OscillatorType = 'sine') {
    const o = c.createOscillator(),
      g = c.createGain(),
      a = t + ab;
    o.type = typ;
    o.frequency.setValueAtTime(hz, a);
    o.frequency.exponentialRampToValueAtTime(ziel, a + d * 0.72);
    g.gain.setValueAtTime(0.00001, a);
    g.gain.linearRampToValueAtTime(v, a + 0.004);
    // Bass und Bläser der Parade halten die Note über dem Rollgeräusch.
    if (r === 'zug' && signal === 'klick' && typ === 'triangle')
      g.gain.linearRampToValueAtTime(v * 0.72, a + d * 0.66);
    g.gain.exponentialRampToValueAtTime(0.00001, a + d);
    o.connect(g).connect(out);
    o.start(a);
    o.stop(a + d + 0.01);
  }
  function luft(hz: number, d: number, v: number, ab = 0) {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate),
      x = b.getChannelData(0);
    let seed = 127;
    for (let i = 0; i < x.length; i++) {
      seed = (seed * 16807) % 2147483647;
      x[i] = (seed / 1073741824 - 1) * Math.exp((-5 * i) / x.length);
    }
    const q = c.createBiquadFilter(),
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    q.type = 'highpass';
    q.frequency.value = hz;
    g.gain.value = v;
    s.connect(q).connect(g).connect(out);
    s.start(t + ab);
  }
  function piano(note: number, ab = 0, v = 0.23) {
    const h = 261.63 * 2 ** (note / 12);
    for (const [m, d, a] of [
      [1, 1.66, 1],
      [1.002, 1.24, 0.36],
      [2.003, 1.28, 0.49],
      [3.012, 0.62, 0.22],
      [4.02, 0.37, 0.11],
      [6.06, 0.22, 0.07],
    ])
      ton(h * m, d, v * a, ab);
    luft(1800, 0.059, v * 0.22, ab);
  }
  if(['wache','ente','foto','domino','hund','magnet'].includes(r)){
    const klang=c.createGain();
    klang.gain.value=r==='magnet'&&signal!=='klick'?1.08:signal==='ziel'?1.25:r==='wache'?2.7:1.75;
    klang.connect(out);
    out=klang;
    if(signal==='patzer'){ton(360,.52,.24,0,66,'triangle');luft(400,.35,.28);return;}
    if(r==='wache'){
      ton(1520,.17,.1,0,1730);ton(1640,.21,.08,.14,1520);luft(1100,.44,.28);
    }else if(r==='ente'){
      ton(425,.24,.13,0,228,'sawtooth');ton(820,.16,.09,.06,475);luft(700,.28,.23);
    }else if(r==='foto'){
      for(const a of [0,.08,.16]){luft(2300,.048,.42,a);ton(740,.055,.16,a,162,'triangle');}
    }else if(r==='domino'){
      luft(400,.12,.19);ton(240+n%4*30,.12,.2,0,78,'triangle');
    }else if(r==='hund'){
      ton(210,.17,.22,0,490,'triangle');ton(450,.26,.18,.13,195,'triangle');
    }else{
      if(signal==='klick'){
        luft(450,.38,.38);ton(63,.65,.26,0,142,'triangle');ton(1750,.33,.06,0,980);
      }else{
        luft(830,.47,.54);luft(4900,.29,.26,.065);ton(137,.48,.42,0,34,'triangle');
        for(const h of [347,434])ton(h,.52,.082,.08,h*.92,'sawtooth');
        for(let i=0;i<6;i++){luft(1700+i*320,.105,.23,.22+i*.087);ton(690+i*156,.17,.055,.23+i*.087,211);}
      }
    }
    if(signal==='ziel'){luft(80,.72,.44);ton(160,.64,.28,0,41);}
    return;
  }
  if(['buero','glas','lift','staffel','haus','wind','cass','krone','zug'].includes(r)){
    const mix=c.createGain();
    mix.gain.value=(r==='wind'||r==='buero'||r==='glas')?2.45:1.75;
    mix.connect(out);
    out=mix;
    const hit=signal==='treffer',ende=signal==='ziel',aus=signal==='patzer';
    if(r==='buero'){luft(2450,.35,.32);for(let i=0;i<4;i++)ton(230+i*54,.11,.21,i*.052,88,'triangle');}
    if(r==='glas'){luft(6100,.21,.23);ton(775,.18,.081,0,1240,'triangle');ton(1090,.15,.046,.11,610);}
    if(r==='lift'){ton(798,.84,.21);ton(1598,.33,.06);ton(605,.89,.16,.16);}
    if(r==='staffel'){luft(140+n*360,.46,.25);ton(127+n*67,.35,.18,0,232+n*102,'triangle');}
    if(r==='haus'||r==='cass'){ton(r==='haus'?478:377,.28,.14,0,638);luft(2200,.13,.16);}
    if(r==='wind'){luft(440,.68,.31);for(let j=0;j<7;j++)ton(86,.12,.12,j*.069,51);}
    if(r==='krone'){ton(332,.45,.16);ton(857,.36,.076);ton(1328,.29,.055);luft(1280,.13,.18);}
    if(r==='zug' && signal==='klick'){
      // Ein eigenes Blasorchester in vier Schichten. n enthält den Achteltakt und die Zahl der Gäste.
      const schlag=n%32, gaeste=Math.floor(n/32), laut=.46+.048*gaeste;
      const grund=[146.83,196,164.81,220][Math.floor(schlag/8)]!;
      if(schlag%4===0)ton(124,.224,.28*laut,0,45);
      if(schlag%4===2){luft(1600,.16,.15*laut);ton(188,.12,.1*laut,0,143);}
      if(gaeste>=2)luft(6100,.083,.086*laut);
      if(schlag%2===0)ton(grund*(schlag%8===4?.75:.5),.32,.125*laut,0,grund*(schlag%8===4?.75:.5),'triangle');
      if(gaeste>=4&&[1,4,5,7].includes(schlag%8)){
        for(const m of [1,1.5,2])ton(grund*m,.163,.069*laut,0,grund*m*1.005,'triangle');
      }
      if(gaeste>=7){
        const linie=[0,5,7,0,9,0,4,5, 7,0,0,11,7,0,2,0, 0,4,9,0,12,11,0,7, 5,0,4,7,0,2,0,0];
        const f=293.66*2**(linie[schlag]!/12);
        if(linie[schlag])ton(f,.28,.164*laut,0,f*1.006,'triangle');
      }
      if(gaeste>=10&&schlag%8===0)luft(4200,.62,.23*laut);
      return;
    }
    if(r==='zug'){ton(435,.24,.14,0,736);ton(698,.26,.1,.086,542);}
    if(aus)ton(338,.68,.22,.11,63,'triangle');
    if(ende){luft(1500,.72,.24);ton(398,.81,.21,.06,806);ton(1204,.71,.12,.17);}
    if(hit)ton(165,.09,.13,0,75);
    return;
  }
  // Ganz unten. Die Störgeräusche werden mit jeder angeschlossenen Antenne kürzer.
  if (['brett','teig','jagd','bad','stapel','funk','blitz'].includes(r)){
    const aus=signal==='patzer',ende=signal==='ziel',hit=signal==='treffer';
    if(r==='brett'){
      luft(aus?470:2450,aus?.67:.28,.27);
      ton(152,.27,.15,0,aus?51:82,'triangle');
    }else if(r==='teig'){
      ton(124+n*18,.29,.27,0,aus?48:670+n*31);
      ton(650,.13,.16,.08,128);
    }else if(r==='jagd'){
      for(const ab of [0,.16])ton(aus?974:1460,.21,.096,ab,aus?527:812,'triangle');
      if(hit)ton(395,.35,.17,.22,1270);
    }else if(r==='bad'){
      luft(1180,.4,.32);
      for(let j=0;j<5;j++)ton(212+j*76,.18,.12,j*.048,aus?69:847+j*82);
    }else if(r==='stapel'){
      ton(87,.24,.28,0,43,'triangle');luft(1600,.082,.28);
      ton(aus?221:592+n*4,.36,.15,.092,aus?64:362+n*9);
    }else if(r==='funk'){
      luft(1100,aus?.68:.33/(n+1),.23);
      for(let i=0;i<Math.min(n+1,4);i++)ton([110,220,330,440][i],.46,.1,i*.054,aus?50:[110,220,330,440][i],'triangle');
    }else{
      ton(aus||!hit&&!ende?300:790,.18,.19,0,aus||!hit&&!ende?78:1170,'square');
      if(n===7||ende)for(const ab of [.1,.24])ton(178,.115,.2,ab,48,'triangle');
    }
    if(ende)for(let j=0;j<4;j++)ton(311+157*j,.38,.16,.17+j*.069);
    return;
  }
  if (signal === 'klick') {
    ton(n % 4 === 3 ? 1750 : 1175, 0.18, 0.27);
    ton(622, 0.11, 0.21);
    luft(1600, 0.046, 0.16);
    return;
  }
  if (signal === 'vor') {
    piano(tonhoehen[n]+12,0,.148);
    return;
  }
  if (signal === 'husten') {
    for (const a of [0, 0.23]) {
      luft(540, 0.3, 0.28, a);
      ton(177, 0.23, 0.15, a, 93, 'triangle');
    }
    return;
  }
  if (signal === 'kerze') {
    luft(430, 0.68, 0.34);
    ton(160, 1, 0.23, 0, 1800);
    return;
  }
  if (signal === 'patzer') {
    if (r === 'leise') {
      luft(2800, 1.36, 0.51);
      return;
    }
    if (r === 'piano') {
      for (const i of [1, 2, 6]) piano(i);
      return;
    }
    for (let i = 0; i < 4; i++) ton((r === 'enten' ? 720 : 330) - i * 42, 0.21, 0.11, 0.14 * i, 112, 'triangle');
    return;
  }
  if (r === 'leise') {
    if (signal === 'ziel') {
      luft(2400, 2.4, 0.48);
      luft(630, 1.55, 0.18);
      for (const h of [399, 714, 1049, 1685, 2223, 2887, 3311, 4789, 6190]) ton(h, 1.65, 0.054, 0, h * 0.986);
    } else ton(270 + n * 25, 0.26, 0.054);
  } else if (r === 'piano') {
    piano(tonhoehen[n] ?? 0);
    if (signal === 'ziel') for (const i of [-12, 3, 7, 12, 19]) piano(i, (0.024 * (i + 12)) / 4, 0.14);
  } else if (r === 'enten') {
    for (let i = 0; i < (signal === 'ziel' ? 7 : 2); i++) {
      ton(492 + i * 39, 0.195, 0.13, i * 0.136, 283, 'triangle');
      ton(903, 0.163, 0.037, i * 0.136, 642, 'sawtooth');
    }
  } else if (r === 'torte') {
    ton(230, 0.28, 0.16, 0, 753);
    ton(505, 0.22, 0.12, 0.08, 952);
    if (signal === 'ziel') luft(980, 1.1, 0.42);
  } else if (r === 'licht') {
    for (const h of [624, 1291, 1827, 2775]) ton(h * 2 ** (n / 12), 1.85, 0.084);
  } else if (r === 'szene') {
    luft(n < 4 ? 300 : 1800, 0.58, 0.21);
    ton(129 + n * 27, 0.56, 0.14, 0, n > 5 ? 1250 : 89);
  } else if (r === 'cass') {
    luft(1100, 0.29, 0.12);
    ton(219, 0.35, 0.17, 0, signal === 'ziel' ? 67 : 413);
  } else {
    piano([0, 5, 7, 12, 10, 3][n % 6] + 12);
    if (signal === 'ziel') for (const [i, h] of [0, 7, 10, 15, 19].entries()) piano(h, 0.072 * i);
  }
}
