/**
 * Lichtbahnen in Hallen: Staub macht das Sonnenlicht unter den Oberlichtern sichtbar. Jede Bahn ist ein weiches Band vom Dach zum Boden,
 * genau in Sonnenrichtung und immer zur Kamera gedreht. Sie steht still und atmet nur langsam, kein Flackern.
 */
import { DstColorFactor, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, OneFactor } from 'three';
import type { Buehne } from './leben';
import { schein, stelle } from './spektakel/kohPhangan';
import { istNacht } from '../theme';

/** Ort am Dach, Breite in m. */
export type Bahn = readonly [x: number, y: number, z: number, breite: number];

export function lichtbahnen(b: Buehne, bahnen: readonly Bahn[], farbe: readonly [number, number, number], boden = 0): void {
  const g = streifen(bahnen.length);
  g.setAttribute('ort', new InstancedBufferAttribute(new Float32Array(bahnen.flat()), 4));
  const m = bahnStoff(farbe, boden, false), netz = stelle(b, g, m.m, b.group, 3);
  netz.name = 'lichtbahnen';
  b.jeBild((t) => { m.uT.value = t; });
}

/** Ein Scheinwerfer: Lampe, Punkt, auf den er zeigt, und Öffnung am Ende in m. */
export type Kegel = readonly [von: readonly [number, number, number], bis: readonly [number, number, number], breite: number];

/**
 * Lichtkegel von Lampen und Scheinwerfern im Dunst: an der Lampe schmal und hell, am Ende breit und blass.
 * fleck = Stärke des Lichtflecks, wo der Kegel auf den Boden trifft (0 = keiner, etwa bei Strahlern in den Himmel).
 */
export function lichtkegel(b: Buehne, kegel: readonly Kegel[], farbe: readonly [number, number, number], fleck = 1): void {
  if (fleck > 0) lichtflecken(b, kegel, farbe, fleck);
  const g = streifen(kegel.length);
  g.setAttribute('ort', new InstancedBufferAttribute(new Float32Array(kegel.flatMap(([v, , w]) => [...v, w])), 4));
  g.setAttribute('ziel', new InstancedBufferAttribute(new Float32Array(kegel.flatMap(([, z]) => [...z])), 3));
  // Am hellen Tag sieht man vom Kegel kaum etwas, sonst stehen davon Dutzende vor den Häusern
  const q = istNacht() ? 0.9 : 0.5, m = bahnStoff([farbe[0] * q, farbe[1] * q, farbe[2] * q], 0, true), netz = stelle(b, g, m.m, b.group, 3);
  netz.name = 'lichtkegel';
  b.jeBild((t) => { m.uT.value = t; });
}

/** Der Fleck vervielfacht, was am Boden schon zu sehen ist: Fugen, Kratzer und Schatten bleiben darin lesbar. */
function lichtflecken(b: Buehne, kegel: readonly Kegel[], farbe: readonly [number, number, number], fleck: number): void {
  const g = new InstancedBufferGeometry(), hell = Math.max(...farbe);
  g.setAttribute('position', new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  g.instanceCount = kegel.length;
  g.setAttribute('ort', new InstancedBufferAttribute(new Float32Array(kegel.flatMap(([, z, w]) => [...z, w])), 4));
  // Schräg getroffener Boden: Der Fleck wird in Strahlrichtung länger
  g.setAttribute('lage', new InstancedBufferAttribute(new Float32Array(kegel.flatMap(([v, z]) => { const dx = z[0] - v[0], dz = z[2] - v[2], q = Math.hypot(dx, dz), l = Math.hypot(q, z[1] - v[1]); return q < 0.01 ? [1, 0, 1] : [dx / q, dz / q, Math.min(1.8, l / Math.max(0.1, Math.abs(z[1] - v[1])))]; })), 3));
  const m = schein('lichtfleck', { uFarbe: { value: farbe.map((c) => (c / hell) * fleck) } }, /* glsl */ `
    attribute vec4 ort; attribute vec3 lage; varying vec2 vQ; varying float vNah;
    void main() {
      vQ = position.xz * 1.5; vec2 q = vQ * ort.w * vec2( lage.z, 1.0 );
      vec4 v = viewMatrix * vec4( ort.xyz + vec3( q.x * lage.x - q.y * lage.y, 0.03, q.x * lage.y + q.y * lage.x ), 1.0 );
      vNah = - v.z; gl_Position = projectionMatrix * v;
    }`, /* glsl */ `
    uniform vec3 uFarbe; varying vec2 vQ; varying float vNah;
    void main() {
      float d = dot( vQ, vQ ), a = exp( - d * 1.9 ) - 0.0139;
      if ( a <= 0.0 ) discard;
      gl_FragColor = vec4( uFarbe * a * ( 1.0 - smoothstep( 90.0, 160.0, vNah ) ), 0.0 );
    }`);
  m.blendSrc = DstColorFactor;
  m.blendDst = OneFactor;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -4;
  stelle(b, g, m, b.group, 2).name = 'lichtflecken';
}

function streifen(n: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), S = 6, p: number[] = [], idx: number[] = [];
  for (let i = 0; i <= S; i++) for (const u of [-1, 1]) p.push(u, i / S, 0);
  for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(idx);
  g.instanceCount = n;
  return g;
}

function bahnStoff(farbe: readonly [number, number, number], boden: number, kegel: boolean): { m: ReturnType<typeof schein>; uT: { value: number } } {
  const uT = { value: 0 };
  const m = schein(kegel ? 'lichtkegel' : 'lichtbahn', { uT, uFarbe: { value: farbe }, uBoden: { value: boden } }, /* glsl */ `
    ${kegel ? '#define KEGEL\n    attribute vec3 ziel;' : ''}
    uniform vec3 lookSunDir; uniform float uBoden; attribute vec4 ort; varying vec2 vQ; varying vec3 vP; varying float vNah;
    void main() {
      vec3 a = ort.xyz;
      #ifdef KEGEL
      vec3 c = ziel, s = normalize( a - c );
      #else
      vec3 s = normalize( lookSunDir ), c = a - s * ( ( a.y - uBoden ) / max( s.y, 0.12 ) );
      #endif
      vec3 q = mix( a, c, position.y );
      vec3 quer = normalize( cross( s, q - cameraPosition ) );
      // Die Sonne ist eine Scheibe: nach unten wird die Bahn breiter und blasser
      #ifdef KEGEL
      q += quer * position.x * ort.w * ( 0.05 + 0.95 * position.y );
      #else
      q += quer * position.x * ort.w * ( 0.55 + 0.3 * position.y );
      #endif
      vQ = position.xy; vP = q; vec4 v = viewMatrix * vec4( q, 1.0 ); vNah = - v.z; gl_Position = projectionMatrix * v;
    }`, /* glsl */ `
    uniform sampler2D lookNoise; uniform float uT; uniform vec3 uFarbe; varying vec2 vQ; varying vec3 vP; varying float vNah;
    void main() {
      float rand = 1.0 - vQ.x * vQ.x, staub = texture2D( lookNoise, vP.xy / 23.0 + vec2( uT * 0.004, - uT * 0.002 ) ).g * 0.7 + texture2D( lookNoise, vP.zy / 7.0 + uT * 0.003 ).r * 0.3;
      float streif = 0.72 + 0.28 * texture2D( lookNoise, vec2( vQ.x * 0.21 + vP.x * 0.003, 0.37 ) ).a;
      float a = rand * rand * streif * ( 0.45 + 0.95 * staub ) * ${kegel ? '1.5 / ( 1.0 + 9.0 * vQ.y )' : 'mix( 1.0, 0.32, vQ.y )'} * smoothstep( 0.0, ${kegel ? '0.01' : '0.05'}, vQ.y ) * ( 1.0 - smoothstep( 0.8, 1.0, vQ.y ) ) * smoothstep( 2.0, 14.0, vNah );
      gl_FragColor = vec4( uFarbe * a, 0.0 );
    }`);
  return { m, uT };
}
