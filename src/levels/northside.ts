/**
 * src/levels/northside.ts: „Northside Pool“, das leere Freibad aus der Geschichte. Im Süden das Eingangstor, im Westen
 * die Duschen, in der Mitte das tiefe Becken, im Norden der Zehnmeterturm, im Osten die Ränge und das Kinderbecken.
 * Trainingsplatz und Turnierrunden mit zwei Becken, Außenbahn und Turm.
 */
import { ENTENRUTSCHE } from './entenrutsche';
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { SCHLEUDERN } from './schleudern';
import { NORTHSIDE_HIMMEL } from './himmelOrte';
import { xzy } from '../core/math';
import type { GoalDef } from '../data/goals';
import type { GapDef, LevelDef, Primitive, RailDef } from './types';

const boden = (id: string, x0: number, z0: number, x1: number, z1: number): Primitive => ({
  kind: 'ground',
  id,
  rect: { x0, z0, x1, z1 },
  y: 0,
  material: 'plazaTile',
});

/** Feste Orte, die auch Bildwelt und Filmszenen brauchen. */
export const NORTHSIDE = {
  becken: { x0: 24, z0: 14, x1: 56, z1: 38 },
  kinder: { x0: 60, z0: 44, x1: 72, z1: 56 },
  tor: { x0: 35, x1: 45, z: 64 },
  turm: { x0: 38, x1: 42, z0: 4, z1: 8 },
  /** Das Geländer, an dem Cass' Jackett hängen bleibt. */
  gelaender: { x0: 44, x1: 51, z: 56, y: 0.95 },
  duschen: { x: 6, z0: 40, z1: 54 },
  tisch: { x: 20, z: 60.6 },
  tafel: { x: 20, y: 2.1, z: 63.94 },
} as const;
const N = NORTHSIDE;

const primitives: Primitive[] = [
  boden('N-PLATZ', 0, 0, 80, 72),
  { kind: 'bowl', id: 'N-BECKEN', rect: N.becken, depth: 3, wallRadius: 6.7, cornerRadius: 6, copingRailId: 'N-BECKEN-C', material: 'slopeConcrete' },
  { kind: 'bowl', id: 'N-PLANSCH', rect: N.kinder, depth: 1.1, wallRadius: 2.9, cornerRadius: 3.5, copingRailId: 'N-PLANSCH-C', material: 'slopeConcrete' },
  { kind: 'building', id: 'N-HAUSW', rect: { x0: 0, z0: 64, x1: N.tor.x0, z1: 72 }, height: 4.6, walkableRoof: true, style: 'block', material: 'concrete' },
  { kind: 'building', id: 'N-HAUSO', rect: { x0: N.tor.x1, z0: 64, x1: 80, z1: 72 }, height: 4.6, walkableRoof: true, style: 'block', material: 'concrete' },
  {
    kind: 'building',
    id: 'N-DUSCHWAND',
    rect: { x0: 0, z0: N.duschen.z0, x1: N.duschen.x, z1: N.duschen.z1 },
    height: 2.8, walkableRoof: true,
    style: 'block',
    material: 'concrete',
  },
  { kind: 'box', id: 'N-TURM', rect: { x0: 36, x1: 44, z0: 2, z1: 8 }, height: 9.7, y0: 0, material: 'concrete' },
  ...(['west', 'east'] as const).map((downhill, i): Primitive => ({
    kind: 'bank',
    id: 'N-RAMPE' + i,
    downhill,
    rect: { x0: i ? 44 : 10, x1: i ? 70 : 36, z0: 2, z1: 8 },
    yHigh: 9.7,
    yLow: 0,
    material: 'slopeConcrete',
  })),
  ...[0, 1, 2, 3].flatMap((i): Primitive[] => {
    const x0 = 66 + i * 2,
      x1 = i === 3 ? 78 : x0 + 2,
      height = 0.55 * (i + 1),
      id = 'N-RANG' + i;
    return [
      { kind: 'box', id, rect: { x0, x1, z0: 22, z1: 30 }, height, y0: 0, material: 'concrete' },
      { kind: 'bank', id: id + 'N', rect: { x0, x1, z0: 12, z1: 22 }, downhill: 'north', yHigh: height, yLow: 0, material: 'concrete' },
      { kind: 'bank', id: id + 'S', rect: { x0, x1: i === 3 ? 76 : x1, z0: 30, z1: 40 }, downhill: 'south', yHigh: height, yLow: 0, material: 'concrete' },
    ];
  }),
  {
    kind: 'quarterPipe',
    id: 'N-WENDE',
    facing: 'east',
    footLine: 6,
    copingLine: 3,
    span: [19, 29],
    copingHeight: 3,
    radius: 3,
    deckDepth: 3,
    copingRailId: 'N-WENDE-C',
    material: 'slopeConcrete',
  },
  {
    kind: 'quarterPipe',
    id: 'N-BRAUSE',
    facing: 'north',
    footLine: 61,
    copingLine: 63,
    span: [23, 34],
    copingHeight: 2,
    radius: 2,
    deckDepth: 1,
    copingRailId: 'N-BRAUSE-C',
    material: 'slopeConcrete',
  },
];

const rail = (id: string, name: string, x: number, z: number, x1: number, z1: number, y = 0.71): RailDef => ({
  id,
  kind: 'rail',
  name,
  points: [xzy(x, z, y), xzy(x1, z1, y)],
  tags: ['offen'],
});
// Das Geländer biegt vor den Rängen ab. Im Westen bleibt ein Sprung zum Fliesenbogen.
function viertel(x: number, z: number, r: number, start: 0 | 2 | 3, y = 0.71) {
  return Array.from({ length: 13 }, (_, i) => {
    const a = (start + i / 12) * Math.PI / 2;
    // Am Durchgang zu den Duschen sinkt der Handlauf in die Überlaufrinne.
    const h = start === 3 ? y : start === 0 ? Math.max(0.13, y - 0.26 * (12 - i))
      : Math.max(0.13, y - 0.35 * Math.min(i, 12 - i));
    return xzy(x + r * Math.cos(a), z + r * Math.sin(a), h);
  });
}
const rails: RailDef[] = [
  rail('N-SÜD', 'Südrand', 28, 42, 37.75, 42),
  { id: 'N-SÜD2', kind: 'rail', name: 'Startreihe', tags: ['offen'], points: [xzy(42.5, 42, 0.71), ...viertel(49, 33, 9, 0).reverse()] },
  { id: 'N-WEST', kind: 'rail', name: 'Westkurve', tags: ['offen'], points: [xzy(18.5, 19, 0.71), xzy(18.5, 22, 0.71), xzy(18.5, 24, 0.13), xzy(18.5, 30.5, 0.13)] },
  { id: 'N-OST', kind: 'rail', name: 'Ostseite', tags: ['offen'], points: [...viertel(56.5, 11, 1.5, 3), xzy(58, 22, 0.71), xzy(58, 24, 0.13), xzy(58, 33, 0.13)] },
  { id: 'N-NORD', kind: 'rail', name: 'Nordseite', tags: ['offen'], points: [xzy(18.5, 19, 0.71), ...viertel(25, 16, 6.5, 2), xzy(38, 9.5, 0.71)] },
  {
    id: 'N-BOGEN',
    kind: 'rail',
    name: 'Fliesenbogen',
    points: Array.from({ length: 17 }, (_, i) => xzy(26.5 - 8 * Math.cos((i * Math.PI) / 32), 34 + 8 * Math.sin((i * Math.PI) / 32), 0.71)),
  },
  {
    id: 'N-GEL',
    kind: 'rail',
    points: [xzy(N.gelaender.x0, N.gelaender.z, N.gelaender.y), xzy(N.gelaender.x1, N.gelaender.z, N.gelaender.y)],
    name: 'Geländer am Eingang',
  },
];

// Zwei verbundene Dachwege. Die Unterführung im Tor bleibt frei.
function bank(id:string,x0:number,z0:number,x1:number,z1:number,downhill:'north'|'south'|'east'|'west',yHigh:number,yLow=0) {
  primitives.push({kind:'bank',id,rect:{x0,z0,x1,z1},downhill,yHigh,yLow,material:'slopeConcrete'});
}
function podest(id:string,x0:number,z0:number,x1:number,z1:number,height:number,y0=0) {
  primitives.push({kind:'box',id,rect:{x0,z0,x1,z1},height,y0,material:'concrete'});
}
function kante(id:string,name:string,weg:number[][],kind:RailDef['kind']='rail',closed=false){
  rails.push({id:'N-'+id,name,kind,closed,points:weg.map(([x,z,y])=>xzy(x!,z!,y!)),tags:['offen']});
}
podest('N-PORTAL',35,64,45,72,0.42,4.18);
bank('N-ZUMDACH',0,30,6,40,'north',2.8);
bank('N-ZUMTOR',0,54,6,64,'north',4.6,2.8);
bank('N-SKY',76,30,80,64,'north',4.6,2.2);
bank('N-KASSE',62,57,72,64,'north',4.6);
for(const [i,z] of [64.12,71.75].entries()) kante('HAUS'+i,'Umkleiden',[[1,z,4.65],[79,z,4.65]],'coping');
for(const [i,x] of [0.24,5.75].entries()) kante('DACH'+i,'Duschdach',[[x,30,0.68],[x,40,3.48],[x,54,3.48],[x,64,5.28]]);
for(const [i,x] of [76.16,79.7].entries()) kante('SKY'+i,'Höhenweg',[[x,30,2.85],[x,64,5.25]]);
for(const x of [62.2,71.8]) kante('KASSE'+x,'Kassenaufgang',[[x,57,0.65],[x,64,5.25]]);
for(const [i,z] of [2.2,7.8].entries()) kante('TURM'+i,'Turmgeländer',[[10,z,0.7],[36,z,10.4],[44,z,10.4],[70,z,0.7]]);
for(let i=0;i<4;i++){
  const x=66.1+2*i,y=0.55*(i+1);
  kante('RANG'+i,'Tribüne',[[x,12,0.05],[x,22,y+0.05],[x,30,y+0.05],[x,40,0.05]],'coping');
}
kante('LEHNE','Brüstung',[[77.82,12,0.76],[77.82,22,2.96],[77.82,30,2.96]]);
rails.push(rail('N-NORD2', 'Nordufer', 43, 9.5, 56.5, 9.5, 0.74));
// Zwei flache Einfassungen der Liegeflächen laufen um die Bänke und weisen zurück zum Wasser.
for (const [seite, x, z, breite] of [[-1, 21, 14, 1.5], [1, 63.3, 13, 2.5]] as const) {
  const rand = (winkel: number, mitte: number) => [x + breite * Math.cos(winkel), mitte + breite * Math.sin(winkel), 0.14];
  kante('SAUM' + seite, 'Überlauf', [
    ...Array.from({ length: 17 }, (_, i) => rand(Math.PI + Math.PI * i / 16, z)),
    ...Array.from({ length: 17 }, (_, i) => rand(Math.PI * i / 16, 23)),
    [x - breite, z, 0.14],
  ], 'rail', true);
}
// Die südliche Rinne fasst den Pflanzkasten zwischen Sonnenbank und Treppe ein.
kante('SUEDRINNE', 'Überlauf', [
  ...Array.from({ length: 17 }, (_, i) => [36 + 2.5 * Math.sin(i * Math.PI / 16), 46.75 - 2.5 * Math.cos(i * Math.PI / 16), 0.12]),
  ...Array.from({ length: 17 }, (_, i) => [29 - 1.8 * Math.sin(i * Math.PI / 16), 46.75 + 2.5 * Math.cos(i * Math.PI / 16), 0.12]),
  [36, 44.25, 0.12],
], 'rail', true);
// Lange gewundene Wasserrutsche. Die Stützen sitzen außen am Rand der Westkehre.
export const RUTSCHE = Array.from({length:41},(_,i)=>{
 const t=i/40;
 return [9.5-6.7*Math.sin(t*Math.PI), 8+t*22, 0.8+3.1*t+2.6*Math.sin(Math.PI*t)];
});
kante('RUTSCHE','Wasserrutsche',RUTSCHE,'coping');
// Schwimmleinen und Rinnen folgen dem Beckenboden. Die mittlere Bahn bleibt frei.
for(const x of [33,36,44,47])kante('BAHN'+x,'Schwimmleine',[[x,21,-2.91],[x,31,-2.91]],'coping');
for(const z of [22,30])kante('RINNE'+z,'Überlauf',[[30.8,z,-2.94],[49.2,z,-2.94]],'coping');
for(const x of [31,35,45,49]){
  podest('N-BLOCK'+x,x-0.56,12.58,x+0.56,13.7,0.64);
  rails.push(rail('N-START'+x,'Startblock',x-0.56,13.64,x+0.56,13.64,0.72));
}
// Liegewiese, Bänke und Kiosk. Sitzkanten und Theke sind echte Fahrflächen.
export const MOEBEL = [
 ['BANK1',20.5,15,21.5,22,0.53],['BANK2',62.8,14,63.8,22,0.53],
 ['BANK3',20,56,29,56.9,0.53],['BANK4',48,60.9,54,61.8,0.53],
 ['GRUEN1',8.5,19,9.5,30,0.63],['GRUEN2',64,29,65,37,0.63],
 ['GRUEN3',29,46,36,47.5,0.63],['LIEGE',48,49.8,53,51,0.51],
 ['KIOSK',57.8,57.8,61.8,63.9,3.2],['THEKE',57,57.8,57.8,63,1.03],
] as const;
for(const [id,x,z,a,b,h] of MOEBEL){
 podest('N-'+id,x,z,a,b,h);
 const l=a-x>b-z;
 for(const [i,d] of [0,l?b-z:a-x].entries()){
   if(i && id==='THEKE')continue;
   const X=x+(l?0:d),Z=z+(l?d:0);
   kante(id+i,id==='KIOSK'?'Kioskdach':id==='THEKE'?'Theke':id.startsWith('GRUEN')?'Blumenkübel':'Liegewiese',[[X,Z,h+0.04],[l?a:X,l?Z:b,h+0.04]],'coping');
 }
}
// Funbox mit seitlichem Hip, Kicker und Stufensatz.
bank('N-POP',15,45,19,51,'west',1.03);
podest('N-BOX',19,45,23,51,1.03);
bank('N-AB',23,45,27,51,'east',1.03);
bank('N-HIP',19,51,23,53.7,'south',1.03);
kante('BOX','Sonnenbank',[[15,45.2,0.6],[19,45.2,1.63],[23,45.2,1.63],[27,45.2,0.6]]);
kante('HIP','Hüfte',[[15,50.9,0.04],[19,50.9,1.07],[23,50.9,1.07],[27,50.9,0.04]],'coping');
bank('N-KICK',43,46,47,49,'west',1.05);
podest('N-STEP',47,46,49,49,1.05);
primitives.push({kind:'stairs',id:'N-TREPPE',rect:{x0:49,z0:46,x1:53,z1:49},topY:1.05,drop:1.05,steps:6,down:'east'});
for(const z of [46.1,48.9])kante('STUFE'+z,'Treppengeländer',[[43,z,0.66],[47,z,1.71],[49,z,1.71],[53,z,0.66]]);
for(const x of [35.8,37,43,44.2])rails.push(rail('N-TOR'+x,'Einlass',x,60.7,x,63.25,0.93));

const gaps: GapDef[] = [];
function gap(name: string, base: number, rule: GapDef['rule']): void {
  gaps.push({ id: 'N-G' + String(gaps.length + 1).padStart(2, '0'), name, base, rule });
}
gap('AM TIEFEN ENDE', 450, {
  kind: 'grindSpan',
  rails: ['N-SÜD'],
  axis: 'x',
  from: { op: '<=', value: 31 },
  to: { op: '>=', value: 35 },
  eitherDirection: true,
});
gap('BADEMEISTER', 600, { kind: 'grindSequence', steps: [['N-BOGEN'], ['N-SÜD']], noGroundContact: true });
gap('TROCKENE FÜSSE', 500, {
  kind: 'manualSpan',
  axis: 'x',
  from: { op: '<=', value: 26 },
  to: { op: '>=', value: 48 },
  within: { z: [52.7, 55.8] },
  eitherDirection: true,
});
gap('VOM DREIER', 700, { kind: 'airBoxToBox', start: { x: [24, 56], z: [14, 38], y: [-4, -0.01] }, land: { x: [30, 50], z: [38, 45], y: [0, 0.6] } });
gap('ZURÜCK ZUM BOGEN', 600, { kind: 'grindSequence', steps: [['N-SÜD'], ['N-BOGEN']], noGroundContact: true });
for (const [id, m, name] of [
  ['WEST', 10, 'WESTKURVE'],
  ['OST', 9, 'AN DEN RÄNGEN'],
  ['NORD', 14, 'UNTERM TURM'],
  ['GEL', 4, 'EINTRITTSKARTE'],
  ['BOGEN', 7, 'FLIESENBOGEN'],
  ['BECKEN-C', 25, 'ERSTE BAHN'],
  ['BECKEN-C', 85, 'MARATHON'],
  ['PLANSCH-C', 20, 'SEEPFERDCHEN'],
  ['WENDE-C', 10, 'WESTWENDE'],
  ['BRAUSE-C', 6, 'KALTE DUSCHE'],
  ['HAUS0', 20, 'ÜBERM EINGANG'],
  ['DACH1', 12, 'DUSCHDACH'],
  ['SKY0', 18, 'HÖHENWEG'],
  ['RUTSCHE', 12, 'WASSERRUTSCHE'],
  ['BOX', 7, 'SONNENBANK'],
  ['TURM0', 24, 'OBEN LANG'],
  ['STUFE46.1', 6, 'SECHS STUFEN'],
  ['BAHN36', 6, 'SCHWIMMLEINE'],
  ['THEKE0', 3, 'EINMAL POMMES'],
  ['GRUEN10', 6, 'IM GRÜNEN'],
] as const)
  gap(name, m * 20 + 200, { kind: 'grindDistance', rails: ['N-' + id], minM: m });
for (const [name, x, z, y] of [
  ['STARTBLOCK', 40, 60, 1],
  ['ZUM HIMMEL', 40, 5, 10.6],
  ['BILLIGE PLÄTZE', 74, 26, 3],
  ['TURMSPRUNG', 40, 11, 6],
  ['ÜBER DEN DUSCHEN', 28, 62, 4],
  ['WASSERBALL', 4, 28, 5],
  ['IM TIEFEN', 40, 26, -1.7],
  ['KINDERBAD', 66, 50, 1],
  ['OSTWENDE', 55, 41, 1.3],
  ['NORDKURVE', 19, 14, 1.3],
] as const)
  gap(name, 300, { kind: 'airApexIn', within: { x: [x - 6, x + 6], z: [z - 5, z + 5] }, minApexY: y });
const goals: GoalDef[] = [];
function goal(name: string, condition: GoalDef['condition']): void {
  const index = goals.length + 1;
  goals.push({ id: 'N-Z' + index, levelId: 'northside', index, name, condition });
}
goal('Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 });
goal('Sammle S-K-A-T-E.', { kind: 'letters' });
goal('Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 });
goal('Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 });
goal('Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 });
for (const [i, name] of [
  [1, 'Grinde am Südrand von der ersten bis zur letzten Markierung.'],
  [2, 'Spring vom Fliesenbogen auf den Südrand und grinde weiter.'],
  [3, 'Fahr südlich des Beckens 22 Meter im Manual.'],
  [6, 'Grinde zehn Meter auf der Westschiene.'],
  [7, 'Grinde neun Meter vor der Tribüne.'],
  [8, 'Grinde 14 Meter unter dem Turm.'],
  [16, 'Grinde 20 Meter auf dem Dach über dem Eingang.'],
  [19, 'Grinde zwölf Meter auf der Wasserrutsche.'],
  [11, 'Grinde 25 Meter am Rand des großen Beckens.'],
  [18, 'Grinde 18 Meter zwischen Tribüne und Dach.'],
] as const)
  goal(name, { kind: 'gapsInCombo', gapIds: [gaps[i - 1]!.id] });

export const NORTHSIDE_POOL: LevelDef = mitParkinseln(mitAnschluss({
  id: 'northside',
  name: 'Northside Pool',
  size: { x: 80, z: 72 },
  boundaryHeight: 34,
  welt: { rect: { x0: 0, z0: 0, x1: 80, z1: 72 }, hoehe: 40, boden: -4 },
  inseln: NORTHSIDE_HIMMEL.inseln,
  tore: NORTHSIDE_HIMMEL.tore,
  environment: 'northside',
  spawn: { pos: xzy(16, 41, 0), facing: 'east' },
  spawnArea: { x0: 14, z0: 39, x1: 18, z1: 43 },
  bahnen: NORTHSIDE_HIMMEL.bahnen,
  primitives: [...primitives, ...NORTHSIDE_HIMMEL.primitives],
  rails: [...rails, ...NORTHSIDE_HIMMEL.rails],
  gaps: [...gaps, ...NORTHSIDE_HIMMEL.gaps],
  letters: [
    { letter: 'S', pos: xzy(32, 42, 1.2) },
    { letter: 'K', pos: xzy(20, 48, 2.2) },
    { letter: 'A', pos: xzy(40, 5, 10.9) },
    { letter: 'T', pos: xzy(68, 66, 5.9) },
    { letter: 'E', pos: xzy(40, 26, -1.8) },
  ],
  launchers: SCHLEUDERN.northside,
  reisen: [ENTENRUTSCHE],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
}));
