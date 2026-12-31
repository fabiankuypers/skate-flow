/**
 * Freibad: Arschbombe im Trockenen. Jede Landung schlägt auf den leeren Fliesen ein wie ein Sprung vom Zehner: Wasserkrone, Ringwellen,
 * hüpfende Bälle, Reifen und Enten. Nach einem Riesenflug taucht eine Jury aus drei Synchronschwimmern auf und hält Noten hoch; der Dritte
 * gibt immer eine 2,5. Zeigen alle drei die 10, springen sie selbst. Im Becken rennt ein Schwall in Fahrtrichtung die Wand hoch zum Bademeister.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { badeente } from '../entenrutsche';
import type { BuiltLevel } from '../../../levels/types';
import { NORTHSIDE } from '../../../levels/northside';
import type { Buehne } from '../leben';
import { BADWELLEN } from './badwellen';
import { eigenheit, feder, gischt, glied, klang, misch, Netz, riesenhaut, RUMMEL, schein, stelle, TAU, viele, Vielfach, weich, wuerfel, type Form, type Ort, type Werkbank } from './basis';

const ROSA = '#ff4f93', WEISS = '#fff6ea', GELB = '#ffc93c', TUERKIS = '#35d6d0', ROT = '#ff4a3d', BLAU = '#2f7bff', SCHWARZ = '#1c1a2a', HOLZ = '#d9a05a';
const LACK = '#e6e1d4', HEMD = '#f0ece0';
const HAUT = ['#e8b48c', '#8a5638', '#f2c9a4'] as const;

// --- Wasser ---------------------------------------------------------------------------------------------------------------------

/** Wasserkronen: bis zu acht zugleich, jede ein ausgefranster Kelch, der hochschießt und zusammenfällt. */
function kronen(w: Werkbank): (o: Ort, kraft: number) => void {
  const N = 8, ort = new Float32Array(N * 4).fill(-99), art = new Float32Array(N * 2);
  const g = viele(new Netz().gitter(14, 132, (u, v, o) => { o.x = Math.sin(v * TAU); o.z = Math.cos(v * TAU); o.y = u; o.a = u; o.b = v; o.c.set('#ffffff'); }, true), N, { aOrt: [4, ort], aArt: [2, art] });
  // Dünne Wasserhaut, die sich nach außen legt; am Rand reißen schmale Finger mit runden Kuppen aus.
  const uT = { value: 0 }, m = schein('wasserkrone', { uT }, /* glsl */ `
    attribute vec4 akt; attribute vec4 aOrt; attribute vec2 aArt; uniform float uT; varying float vU; varying float vA; varying float vV; varying float vF; varying vec3 vP;
    void main() {
      float a = uT - aOrt.w, k = aArt.x, d = 0.55 + 0.4 * k, u = akt.x, w = akt.y * 6.28318;
      float f = 0.5 + 0.5 * sin( w * 15.0 + aArt.y + 1.1 * sin( w * 4.0 + aArt.y ) ), q = clamp( a / d, 0.0, 1.0 );
      vF = f * f * f;
      float zack = 0.56 + 0.1 * sin( w * 3.0 + aArt.y * 2.0 ) + ( 0.2 + 0.3 * q ) * vF;
      float hoch = k * 2.7 * 4.0 * q * ( 1.0 - q ) * zack, r = ( 0.4 + k * 2.0 * ( 1.0 - exp( - a * 4.0 ) ) ) * ( 0.75 + 0.35 * u + 0.75 * u * u * u );
      vP = aOrt.xyz + vec3( position.x * r, 0.03 + hoch * ( u - 0.22 * q * u * u * u ), position.z * r );
      vU = u; vV = akt.y; vA = a < 0.0 || a > d ? 0.0 : ( 1.0 - smoothstep( 0.5, 1.0, q ) );
      gl_Position = vA <= 0.0 ? vec4( 0.0, 0.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( vP, 1.0 );
    }`, /* glsl */ `
    uniform sampler2D lookNoise; uniform float uT; varying float vU; varying float vA; varying float vV; varying float vF; varying vec3 vP;
    void main() {
      float n = texture2D( lookNoise, vec2( vV * 9.0, vU * 0.16 - uT * 0.5 ) ).g, streif = smoothstep( 0.42, 0.72, n );
      float rand = smoothstep( 0.8, 0.93, vU ), loch = smoothstep( 0.1, 0.4, vF + 1.15 - vU * 1.1 ) * smoothstep( 1.0, 0.965, vU );
      float nah = smoothstep( 1.8, 4.2, distance( vP, cameraPosition ) );
      float a = vA * nah * loch * ( 0.16 + 0.34 * streif * vU + 0.5 * rand + 0.35 * smoothstep( 0.2, 0.0, vU ) );
      vec3 c = mix( vec3( 0.02, 0.5, 0.8 ), vec3( 0.75, 1.06, 1.12 ), clamp( streif * 0.6 + rand, 0.0, 1.0 ) );
      gl_FragColor = vec4( c * a, a );
    }`);
  stelle(w.b, g, m, w.g, 4);
  const T = gischt(w.b, 4, 90, '#e4fdff', 77, 13, [1.6, 4]);
  let i = 0, j = 0, welle = 0;
  w.jeBild((t) => { uT.value = t; for (const o of T.ort) if (o.w >= 0) o.w = o.w > 5 ? -1 : o.w + w.dt; });
  return (o, kraft) => {
    ort.set([o.x, o.y, o.z, RUMMEL.t], i * 4); art.set([kraft, RUMMEL.t * 7], i * 2);
    for (const k of ['aOrt', 'aArt']) (g.getAttribute(k) as InstancedBufferAttribute).needsUpdate = true;
    i = (i + 1) % N;
    T.ort[j]!.set(o.x, o.y + 0.1, o.z, 0); T.art[j]!.set(4 + 6 * kraft, 1.8 + 3 * kraft, 0.13 + 0.12 * kraft, 1);
    j = (j + 1) % 4;
    BADWELLEN[welle]!.set(o.x, o.z, RUMMEL.t % 3600, 0.35 + 0.65 * kraft);
    welle = (welle + 1) % 6;
  };
}

// --- Schwimmzeug ------------------------------------------------------------------------------------------------------------------

const imBecken = (x: number, z: number, rand = 1.4): boolean => [NORTHSIDE.becken, NORTHSIDE.kinder].some((r) => x > r.x0 - rand && x < r.x1 + rand && z > r.z0 - rand && z < r.z1 + rand);

/** Bälle, Reifen und Enten liegen überall herum, hüpfen mit jeder Welle und lassen sich wegschubsen. */
function schwimmzeug(w: Werkbank): (o: Ort, kraft: number) => void {
  const je = 15, arten = [
    { r: 0.42, n: new Vielfach(w.g, je, (f) => f.kugel(0, 0, 0, 0.42, 0.42, 0.42, (u, v) => (u < 0.07 || u > 0.93 ? WEISS : [ROT, WEISS, BLAU, GELB, WEISS, TUERKIS][Math.floor(v * 5.999)]!), 0.3, 12, 24)) },
    { r: 0.2, n: new Vielfach(w.g, je, (f) => f.lage(0, 0, 0, Math.PI / 2).reif(0, 0, 0, 0.5, 0.2, (u) => (Math.floor(u * 8) % 2 ? ROSA : WEISS), 0.3, 24, 10)) },
    { r: 0.3, n: new Vielfach(w.g, je, (f) => { f.lage(0, -0.3, 0); badeente(f); f.lage(); }, 0.6) },
  ];
  interface Ding { x: number; y: number; z: number; vx: number; vy: number; vz: number; hx: number; hz: number; dreh: number; w: number; roll: number; art: number }
  const D: Ding[] = [];
  for (let i = 0, k = 0; D.length < je * 3 && i < 900; i++) {
    const x = 9 + 65 * wuerfel(i), z = 10.5 + 49 * wuerfel(i, 1), y = w.boden(x, 8, z);
    if (imBecken(x, z) || y === null || Math.abs(y) > 0.05) continue;
    D.push({ x, y: 0, z, vx: 0, vy: 0, vz: 0, hx: x, hz: z, dreh: wuerfel(i, 2) * TAU, w: 0, roll: 0, art: k++ % 3 });
  }
  const p = new Vector3(), q = new Quaternion(), roll = new Quaternion(), achse = new Vector3(), HOCH = new Vector3(0, 1, 0);
  w.jeBild((t) => {
    const dt = w.dt, z = [0, 0, 0];
    for (const [i, d] of D.entries()) {
      const a = arten[d.art]!, dx = d.x - RUMMEL.x, dz = d.z - RUMMEL.z, ab = Math.hypot(dx, dz);
      if (RUMMEL.auftrag && ab < 2.6 && RUMMEL.tempo > 2) {
        // In einer Mission weicht alles zur Seite aus, sonst hüpft es vor dem Fahrer her und verdeckt das Ziel.
        const seit = Math.sign(dx * -RUMMEL.dz + dz * RUMMEL.dx) || 1;
        d.vx = -RUMMEL.dz * seit * 8; d.vz = RUMMEL.dx * seit * 8; d.w = 6 * seit;
      } else if (ab < 1.05 && Math.abs(d.y - RUMMEL.y) < 1.2 && RUMMEL.tempo > 2) {
        const s = 0.75 * RUMMEL.tempo, seit = Math.sign(dx * -RUMMEL.dz + dz * RUMMEL.dx) || 1;
        d.vx = RUMMEL.dx * s - RUMMEL.dz * seit * 3.4; d.vz = RUMMEL.dz * s + RUMMEL.dx * seit * 3.4; d.vy = 3.2 + 2.4 * wuerfel(i, t); d.w = 9 * seit;
        klang(d.art === 2 ? 'quietsch' : 'plopp', d, 0.7, (i * 5) % 12);
      }
      const rueck = ab > 26 ? 2 : 0;
      d.vx += (d.hx - d.x) * rueck * dt; d.vz += (d.hz - d.z) * rueck * dt;
      d.x += d.vx * dt; d.z += d.vz * dt; d.vy -= 13 * dt; d.y += d.vy * dt;
      if (imBecken(d.x, d.z, 0.4) || d.x < 7 || d.x > 75 || d.z < 9.5 || d.z > 60.5) { d.x -= d.vx * dt * 2; d.z -= d.vz * dt * 2; d.vx *= -0.6; d.vz *= -0.6; }
      if (d.y < 0) { d.y = 0; d.vy = d.vy < -1.6 ? -0.52 * d.vy : 0; const b = Math.exp(-dt * 2.2); d.vx *= b; d.vz *= b; d.w *= b; }
      d.dreh += d.w * dt;
      const v = Math.hypot(d.vx, d.vz);
      d.roll += (v * dt) / a.r;
      p.set(d.x, d.y + a.r * 0.96 + 0.008 * Math.sin(t * 1.7 + i), d.z);
      q.setFromAxisAngle(HOCH, d.dreh);
      if (d.art === 0) { if (v > 0.05) achse.set(d.vz / v, 0, -d.vx / v); else achse.set(1, 0, 0); q.premultiply(roll.setFromAxisAngle(achse, d.roll)); } else q.multiply(roll.setFromAxisAngle(achse.set(1, 0, 0), 0.02 * Math.sin(t * 1.4 + i) + 0.5 * Math.min(1, d.y)));
      a.n.setze(z[d.art]!++, p, q);
    }
    for (const a of arten) a.n.fertig();
  });
  return (o, kraft) => {
    for (const [i, d] of D.entries()) {
      const dx = d.x - o.x, dz = d.z - o.z, r = Math.hypot(dx, dz) || 1, weit = 5 + 13 * kraft;
      if (r > weit) continue;
      const s = (1 - r / weit) * (0.4 + kraft);
      d.vy = Math.max(d.vy, 9.5 * s * (0.7 + 0.5 * wuerfel(i, o.x))); d.vx += (dx / r) * 6 * s; d.vz += (dz / r) * 6 * s; d.w += 10 * s * (i % 2 ? 1 : -1);
    }
  };
}

// --- Jury -------------------------------------------------------------------------------------------------------------------------

function schwimmer(f: Form, i: number): void {
  const h = HAUT[i]!, kappe = [ROSA, GELB, '#26304a'][i]!, bade = [TUERKIS, ROSA, '#26304a'][i]!;
  f.lage(0, 0.02, 0, Math.PI / 2).reif(0, 0, 0, 1.15, 0.16, WEISS, 0.5, 30, 8, 0.5).lage();
  f.kugel(0, 0.25, 0, 0.62, 0.62, 0.42, bade, 0.22).kugel(0, 0.85, 0, 0.27, 0.22, 0.24, h, 0.14);
  f.kugel(0, 1.42, 0, 0.55, 0.6, 0.52, h, 0.16).kugel(0, 1.6, -0.03, 0.6, 0.52, 0.58, kappe, 0.34);
  // Blütenkappe, der Dritte trägt schlichtes Marineblau
  if (i < 2) for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, y = k % 3; f.kugel(Math.sin(a) * 0.52, 1.72 + 0.16 * y, -0.03 + Math.cos(a) * 0.5, 0.17, 0.17, 0.17, k % 2 ? WEISS : i ? ROSA : GELB, 0.5, 8, 10); }
  for (const s of [-1, 1]) {
    f.kugel(s * 0.22, 1.42, 0.47, 0.17, 0.15, 0.1, i === 2 ? WEISS : TUERKIS, 0.6, 8, 12).kugel(s * 0.22, 1.42, 0.55, 0.07, 0.09, 0.05, SCHWARZ, 0, 8, 10);
    f.rohr([[s * 0.55, 0.62, 0, 0.17], [s * 0.95, 1.2, 0.05, 0.15], [s * 0.88, 2.1, 0.08, 0.13]], h, 0.14, { n: 10, m: 10 });
  }
  if (i === 2) f.quader(0, 1.17, 0.5, 0.3, 0.08, 0.1, '#5a3a22').quader(-0.22, 1.6, 0.52, 0.19, 0.04, 0.06, '#5a3a22').quader(0.22, 1.6, 0.52, 0.19, 0.04, 0.06, '#5a3a22');
  else f.kugel(0, 1.27, 0.53, 0.1, 0.13, 0.12, '#ff8fb8', 0.2, 8, 10).rohr([[-0.2, 1.13, 0.44, 0.05], [0, 1.06, 0.49, 0.06], [0.2, 1.13, 0.44, 0.05]], ROT, 0.4, { n: 8, m: 6 });
}

interface Tafel { readonly m: Mesh; zeige(note: number): void }
function tafel(i: number): Tafel {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 176;
  const x = c.getContext('2d')!, T = new CanvasTexture(c);
  T.colorSpace = SRGBColorSpace;
  const M = new MeshBasicMaterial({ name: 'spektakel:note', map: T, side: DoubleSide }), m = new Mesh(new PlaneGeometry(2.5, 1.72), M);
  M.addEventListener('dispose', () => T.dispose());
  return { m, zeige: (note) => {
    x.fillStyle = note >= 10 ? '#ffd23f' : '#fffdf6'; x.fillRect(0, 0, 256, 176);
    x.strokeStyle = [ROSA, TUERKIS, '#26304a'][i]!; x.lineWidth = 16; x.strokeRect(8, 8, 240, 160);
    x.fillStyle = note < 3 ? '#e0322c' : '#17203a'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 128px "Arial Black", Impact, sans-serif';
    x.fillText(note % 1 ? note.toFixed(1).replace('.', ',') : String(note), 128, 96, 208);
    T.needsUpdate = true;
  } };
}

function jury(w: Werkbank, haut: ReturnType<typeof riesenhaut>, platsch: (o: Ort, kraft: number) => void): (noten: readonly [number, number, number]) => void {
  const L = [0, 1, 2].map((i) => {
    const G = glied(w.b, haut, w.g, (f) => schwimmer(f, i)), T = tafel(i);
    T.m.position.set(0, 2.75, 0.14);
    G.add(T.m);
    G.visible = false;
    return { G, T, seit: 99, o: { x: 0, y: 0, z: 0 } as Ort, note: 0, i, springt: false, nass: false };
  });
  const SEITE = [-3.5, 3.5, 6.6], VOR = [0, 1.5, 4], DAUER = 2.7;
  w.jeBild((t) => {
    for (const s of L) {
      if (s.seit > 9) continue;
      const alt = s.seit;
      s.seit += w.dt;
      const a = s.seit - s.i * 0.09;
      let y = -3.9 + 3.9 * Math.min(1.12, feder(a, 0.42, 6)), dreh = 0;
      if (s.springt && a > 0.85) {
        // Drei Zehner: Alle drei springen selbst, mit Salto, und landen im trockenen Boden.
        const u = (a - 0.85 - s.i * 0.14) / 0.95;
        if (u > 0) { y = 6.4 * 4 * u * (1 - u) * 0.62; dreh = u * TAU; }
        if (u >= 1) { y = -5; if (!s.nass) { s.nass = true; platsch(s.o, 1); klang('platsch', s.o, 1); } }
      } else if (a > DAUER) y = -4.4 * weich(DAUER, DAUER + 0.45, a);
      if (alt - s.i * 0.09 < 0.12 && a >= 0.12) klang('tafel', s.o, 0.9, s.i);
      s.G.visible = a > 0 && y > -4.2;
      s.G.position.set(s.o.x, s.o.y + y + 0.05 * Math.sin(t * 5 + s.i), s.o.z);
      s.G.rotation.set(dreh, Math.atan2(RUMMEL.x - s.o.x, RUMMEL.z - s.o.z), 0.05 * Math.sin(t * 3.1 + s.i * 2));
      if (a > (s.springt ? 2.4 : DAUER + 0.5)) { s.seit = 99; s.G.visible = false; }
    }
  });
  return (noten) => {
    const vor = Math.min(34, 12 + RUMMEL.tempo * 1.25), alle = noten.every((n) => n >= 10);
    for (const s of L) {
      const o = w.voraus(vor + VOR[s.i]!, SEITE[s.i]!, 7) ?? w.voraus(vor, SEITE[s.i]! * 0.5, 7);
      if (!o) { s.seit = 99; s.G.visible = false; continue; }
      s.o = o; s.seit = 0; s.nass = false; s.springt = alle; s.note = noten[s.i]!;
      s.T.zeige(s.note);
    }
    if (alle) klang('jubel', RUMMEL, 1);
  };
}

// --- Schwall und Bademeister ------------------------------------------------------------------------------------------------------

function bademeister(w: Werkbank, haut: ReturnType<typeof riesenhaut>, platsch: (o: Ort, kraft: number) => void): (staerke: number) => void {
  const B = NORTHSIDE.becken, mx = (B.x0 + B.x1) / 2, mz = (B.z0 + B.z1) / 2;
  const L = ([[33, 40.2], [40.3, 11.4], [22.5, 27.5], [59.6, 29.5]] as const).map(([x, z], i) => {
    const G = glied(w.b, haut, w.g, (f) => {
      // Hochstuhl
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { f.rohr([[sx * 0.62, 0, sz * 0.55, 0.05], [sx * 0.45, 2.1, sz * 0.4, 0.05]], LACK, 0, { n: 3, m: 4 }); f.quader(sx * 0.62, 0.03, sz * 0.55, 0.08, 0.03, 0.08, '#3a3d40'); }
      for (const y of [0.35, 0.75, 1.15, 1.55, 1.9]) f.quader(0, y, 0.55 - y * 0.071, 0.62 - y * 0.08, 0.035, 0.05, LACK);
      for (const sx of [-1, 1]) { f.rohr([[sx * 0.6, 0.25, 0.5, 0.025], [sx * 0.47, 1.85, -0.38, 0.025]], LACK, 0, { n: 2, m: 4 }); f.rohr([[sx * 0.6, 0.25, -0.5, 0.025], [sx * 0.47, 1.85, 0.38, 0.025]], LACK, 0, { n: 2, m: 4 }); f.quader(sx * 0.55, 2.5, 0.02, 0.045, 0.03, 0.5, LACK).quader(sx * 0.55, 2.3, 0.45, 0.03, 0.2, 0.03, LACK); }
      for (let q = 0; q < 6; q++) f.quader(0, 2.12, -0.42 + q * 0.17, 0.58, 0.025, 0.072, q % 3 ? LACK : ROT);
      for (let q = 0; q < 6; q++) f.quader(-0.46 + q * 0.184, 2.72, -0.52, 0.075, 0.56, 0.022, q % 5 ? LACK : ROT);
      f.quader(0, 3.2, -0.52, 0.6, 0.045, 0.035, LACK);
    }, x, 0, z);
    G.rotation.y = Math.atan2(mx - x, mz - z);
    const mann = glied(w.b, haut, G, (f) => {
      const h = HAUT[i % 3]!;
      f.rohr([[0, 0.2, 0, 0.165, 0.11], [0, 0.4, 0, 0.17, 0.115], [0, 0.72, 0.01, 0.2, 0.13], [0, 0.98, 0, 0.215, 0.115], [0, 1.1, 0, 0.12, 0.09]], HEMD, 0, { n: 26, m: 24, bezug: [1, 0, 0] }).rohr([[0, 0.04, 0.02, 0.19, 0.15], [0, 0.26, 0, 0.19, 0.14]], ROT, 0, { n: 6, m: 20, bezug: [1, 0, 0] }).rohr([[0, 1.04, 0, 0.075], [0, 1.26, 0.02, 0.06]], h, 0, { n: 3, m: 8 }).kugel(0, 1.4, 0.04, 0.105, 0.15, 0.125, h).kugel(0, 1.33, 0.07, 0.08, 0.09, 0.09, h);
      f.kugel(0, 1.475, 0.03, 0.118, 0.1, 0.14, ROT).quader(0, 1.468, 0.19, 0.09, 0.008, 0.07, ROT).quader(0, 1.42, 0.155, 0.09, 0.024, 0.016, SCHWARZ).kugel(0, 1.385, 0.168, 0.018, 0.028, 0.022, h);
      for (const s of [-1, 1]) f.rohr([[s * 0.1, 0.1, 0.06, 0.1], [s * 0.13, 0.1, 0.34, 0.088]], ROT, 0, { n: 5, m: 10 }).rohr([[s * 0.13, 0.1, 0.32, 0.07], [s * 0.15, 0.08, 0.5, 0.058], [s * 0.15, -0.08, 0.56, 0.058], [s * 0.15, -0.2, 0.55, 0.06], [s * 0.15, -0.42, 0.53, 0.038]], h, 0, { n: 14, m: 10 }).kugel(s * 0.15, -0.47, 0.6, 0.045, 0.035, 0.12, h);
      f.rohr([[-0.2, 0.98, 0, 0.066], [-0.28, 0.78, 0.03, 0.06]], HEMD, 0, { n: 4, m: 8 }).rohr([[-0.27, 0.8, 0.03, 0.045], [-0.33, 0.52, 0.08, 0.038], [-0.18, 0.24, 0.3, 0.028]], h, 0, { n: 10, m: 8 }).kugel(-0.16, 0.22, 0.35, 0.036, 0.022, 0.055, h);
      f.rohr([[0.2, 0.98, 0, 0.066], [0.32, 0.88, 0.06, 0.06]], HEMD, 0, { n: 4, m: 8 }).rohr([[0.31, 0.89, 0.06, 0.045], [0.42, 0.96, 0.24, 0.038], [0.2, 1.38, 0.24, 0.028]], h, 0, { n: 10, m: 8 }).kugel(0.13, 1.46, 0.2, 0.04, 0.022, 0.05, h);
      f.kugel(0, 0.82, 0.145, 0.018, 0.028, 0.018, GELB, 0, 6, 8);
    }, 0, 2.2, 0.09);
    const schirm = glied(w.b, haut, mann, (f) => {
      f.rohr([[0, 0, 0, 0.035], [0, 1.35, 0, 0.035]], HOLZ, 0.1, { n: 3, m: 6 });
      f.netz.gitter(8, 32, (u, v, o) => { const a = v * TAU, r = 1.55 * u; o.x = Math.sin(a) * r; o.z = Math.cos(a) * r; o.y = 1.35 - 0.62 * u * u; o.c.set(Math.floor(v * 8) % 2 ? ROSA : WEISS); o.a = 0.34; });
    }, 0.6, 1.65, 0.45);
    const brille = glied(w.b, haut, mann, (f) => { f.quader(0, 1.42, 0.24, 0.17, 0.095, 0.07, TUERKIS, 0.55).quader(0, 1.42, 0.2, 0.21, 0.12, 0.06, SCHWARZ, 0.05).rohr([[0.18, 1.3, 0.2, 0.024], [0.24, 1.42, 0.1, 0.024], [0.24, 1.9, 0.03, 0.024]], ROT, 0.2, { n: 8, m: 8 }); });
    schirm.scale.setScalar(0.001); brille.visible = false;
    return { x, y: 2, z, G, mann, schirm, brille, wie: 0, seit: 99, zuletzt: -99, aus: 0, ziel: 0, sx: 0, sz: 0 };
  });
  // Schwall: ein Buckel aus Wasser läuft über den Beckenboden, die Wand hinauf und zum Bademeister hinüber.
  const nU = 22, nV = 22, V = (nU + 1) * (nV + 1), pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), idx: number[] = [], geo = new BufferGeometry(), aP = new BufferAttribute(pos, 3);
  for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { uv.set([i / nU, j / nV], (i * (nV + 1) + j) * 2); if (i < nU && j < nV) { const q = i * (nV + 1) + j; idx.push(q, q + 1, q + nV + 1, q + 1, q + nV + 2, q + nV + 1); } }
  aP.setUsage(DynamicDrawUsage);
  geo.setAttribute('position', aP); geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(idx);
  const uT = { value: 0 }, uA = { value: 0 };
  const netz = stelle(w.b, geo, schein('schwall', { uT, uA }, 'varying vec2 vQ; varying vec3 vP; void main() { vQ = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
    uniform sampler2D lookNoise; uniform float uT; uniform float uA; varying vec2 vQ; varying vec3 vP;
    void main() {
      // vQ.x: 0 hinten flach, 0.72 Kamm, 1 Fuß der Stirnseite
      float n = texture2D( lookNoise, vec2( vQ.y * 1.7, vQ.x * 0.9 + uT * 0.55 ) ).g, fein = texture2D( lookNoise, vec2( vQ.y * 5.0, vQ.x * 1.4 + uT * 0.8 ) ).r;
      float kamm = smoothstep( 0.2, 0.02, abs( vQ.x - 0.74 ) + ( n - 0.5 ) * 0.22 ), schaum = smoothstep( 0.6, 0.74, fein * 0.55 + n * 0.5 ) * smoothstep( 0.2, 0.7, vQ.x );
      float seite = smoothstep( 0.0, 0.2, vQ.y + ( n - 0.5 ) * 0.16 ) * smoothstep( 1.0, 0.8, vQ.y + ( n - 0.5 ) * 0.16 ), w = clamp( kamm + schaum * 0.8, 0.0, 1.0 );
      vec3 c = mix( mix( vec3( 0.02, 0.3, 0.62 ), vec3( 0.05, 0.72, 0.86 ), smoothstep( 0.35, 0.8, vQ.x ) ), vec3( 0.92, 1.08, 1.12 ), w );
      float a = uA * seite * smoothstep( 0.0, 0.3, vQ.x ) * ( 0.62 + 0.36 * w );
      gl_FragColor = vec4( c * a, a );
    }`), w.g, 4);
  netz.visible = false;
  const G = gischt(w.b, 5, 44, '#effeff', 91, 11, [2, 5]);
  let spritz = 0, spritzT = 0;
  const S = 44, weg: Vector3[] = Array.from({ length: S + 1 }, () => new Vector3()), q = new Vector3();
  let s = 99, lang = 1, ziel = 0, kraft = 1, dx = 1, dz = 0, getroffen = true;
  const punkt = (m: number, o: Vector3): Vector3 => { const f = Math.max(0, Math.min(S - 0.001, (m / lang) * S)), i = Math.floor(f); return o.lerpVectors(weg[i]!, weg[i + 1]!, f - i); };
  // Wer auf einen Hochstuhl zufährt, bekommt Platz: Der Bademeister hüpft mitsamt Stuhl von der Linie und danach wieder zurück.
  const PLATZ = 2.4;
  w.jeBild(() => {
    for (const M of L) {
      const x = M.x - RUMMEL.x, z = M.z - RUMMEL.z, vor = x * RUMMEL.dx + z * RUMMEL.dz, quer = z * RUMMEL.dx - x * RUMMEL.dz;
      if (!M.ziel && vor > -1 && vor < 16 && Math.abs(quer) < 1.9 && Math.abs(RUMMEL.y) < 3) {
        for (const seite of quer < 0 ? [-1, 1] : [1, -1]) {
          const sx = -RUMMEL.dz * seite, sz = RUMMEL.dx * seite, nx = M.x + sx * PLATZ, nz = M.z + sz * PLATZ, y = imBecken(nx, nz, 0.3) ? null : w.boden(nx, 3, nz);
          if (y === null || Math.abs(y) > 0.15) continue;
          M.ziel = 1; M.sx = sx; M.sz = sz;
          klang('quietsch', M, 0.6);
          break;
        }
      } else if (M.ziel && Math.hypot(x, z) > 18) M.ziel = 0;
      if (M.aus === M.ziel) continue;
      M.aus = M.ziel ? Math.min(1, M.aus + w.dt / 0.4) : Math.max(0, M.aus - w.dt / 0.4);
      const k = weich(0, 1, M.aus) * PLATZ, hopp = Math.sin(M.aus * Math.PI);
      M.G.position.set(M.x + M.sx * k, 0.9 * hopp, M.z + M.sz * k);
      M.G.rotation.z = 0.18 * hopp;
    }
  });
  w.jeBild((t) => {
    uT.value = t;
    for (const o of G.ort) if (o.w >= 0) o.w = o.w > 3 ? -1 : o.w + w.dt;
    if (s < lang + 3) {
      s += w.dt * (13 + 5 * kraft);
      netz.visible = true;
      uA.value = weich(0, 2, s) * (1 - weich(lang - 1.5, lang + 2, s));
      const hoch = (1.2 + 1.1 * kraft) * weich(0, 5, s);
      for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) {
        // Langer Rücken, Kamm, dann rollt die Stirn nach vorn über und fällt steil ab
        const u = i / nU, y = (j / nV) * 2 - 1, o = (i * (nV + 1) + j) * 3, k = Math.max(0, (u - 0.72) / 0.28);
        const h = hoch * (u < 0.72 ? weich(0, 1, u / 0.72) ** 1.5 : Math.cos(k * 1.5708)) * (1 - 0.6 * y * y) * (0.92 + 0.08 * Math.sin(y * 8 + t * 9));
        punkt(s - 3.6 + 3.6 * Math.min(1, u / 0.72) + 0.95 * Math.sin(k * Math.PI) * (0.5 + 0.5 * kraft) - 0.9 * y * y, q);
        pos[o] = q.x - dz * y * 3.1; pos[o + 1] = q.y + 0.06 + h; pos[o + 2] = q.z + dx * y * 3.1;
      }
      aP.needsUpdate = true;
      if ((spritzT -= w.dt) < 0 && s > 3 && s < lang + 1) { spritzT = 0.11; punkt(s + 0.4, q); G.ort[spritz]!.set(q.x, q.y + hoch * 0.85, q.z, 0); G.art[spritz]!.set(3.4 + 2 * kraft, 3.4, 0.15, 0.95); spritz = (spritz + 1) % 5; }
      const M = L[ziel]!;
      if (!getroffen && s > lang - 5) {
        getroffen = true;
        M.wie = RUMMEL.t - M.zuletzt < 30 ? (M.wie + 1) % 3 : 0;
        M.zuletzt = RUMMEL.t; M.seit = 0;
        klang(M.wie === 0 ? 'schirm' : M.wie === 1 ? 'pfiff' : 'schnorchel', M, 1);
      }
    } else netz.visible = false;
    for (const M of L) {
      if (M.seit > 8) continue;
      const alt = M.seit;
      M.seit += w.dt;
      const a = M.seit, treffer = 0.32;
      if (alt < treffer && a >= treffer) { platsch({ x: M.x, y: 2.2, z: M.z }, 0.9); klang('platsch', M, 0.8); }
      // Erst schützt der Schirm, beim zweiten Mal klappt er um, danach sitzt der Mann mit Taucherbrille da.
      const auf = M.wie < 2 ? Math.max(0.001, feder(a, 0.35, 7)) * (1 - weich(4.6, 5, a)) : 0.001, um = M.wie === 1 ? weich(treffer, treffer + 0.12, a) : 0;
      M.schirm.scale.set(auf, auf * misch(1, -0.75, um), auf);
      M.schirm.position.y = 1.65 + um * 1.5;
      M.brille.visible = M.wie === 2;
      const z = a > treffer ? Math.exp(-(a - treffer) * 1.6) : 0;
      M.mann.rotation.set(-0.25 * z, 0, 0.16 * z * Math.sin(a * 24));
      M.mann.position.y = 2.2 + 0.25 * z * Math.abs(Math.sin(a * 13));
      if (a > 7.9) { M.schirm.scale.setScalar(0.001); M.seit = 99; }
    }
  });
  return (staerke) => {
    if (s < lang * 0.55) return;
    let gut = -9;
    L.forEach((M, i) => { const x = M.x - RUMMEL.x, z = M.z - RUMMEL.z, k = (x * RUMMEL.dx + z * RUMMEL.dz) / (Math.hypot(x, z) || 1); if (k > gut) { gut = k; ziel = i; } });
    const M = L[ziel]!, x0 = RUMMEL.x, z0 = RUMMEL.z;
    lang = Math.hypot(M.x - x0, M.z - z0); dx = (M.x - x0) / lang; dz = (M.z - z0) / lang;
    for (let i = 0; i <= S; i++) { const x = x0 + dx * lang * (i / S), z = z0 + dz * lang * (i / S); weg[i]!.set(x, w.boden(x, 1.2, z, 6) ?? 0, z); }
    // Oben löst sich der Schwall von der Kante und fliegt das letzte Stück
    for (let i = 0; i <= S; i++) { const r = (1 - i / S) * lang; if (r < 4.5) weg[i]!.y = Math.max(weg[i]!.y, 0) + 2.4 * Math.sin((1 - r / 4.5) * Math.PI * 0.62); }
    s = 0; kraft = staerke; getroffen = false;
    klang('schwall', RUMMEL, 0.5 + 0.5 * staerke);
  };
}

export function eigenheitNorthside(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const haut = riesenhaut(b), krone = kronen(w), zeug = schwimmzeug(w), platsch = (o: Ort, k: number): void => { krone(o, k); zeug(o, k); };
    const noten = jury(w, haut, platsch), schwall = bademeister(w, haut, platsch);
    let juryT = -99, tief = false, oben = -9;
    w.beiLandung((l) => {
      if (l.luftS < 0.3 && l.fall < 0.5) return;
      const kraft = Math.min(1, 0.16 + l.fall / 8 + l.luftS / 5 + l.tricks.length * 0.06), innen = l.y < -0.5;
      platsch(l, kraft);
      klang('platsch', l, 0.35 + 0.65 * kraft);
      if (innen) schwall(kraft);
      // Im Becken gehört die Bühne dem Bademeister. Die Jury kommt nur nach einem Riesenflug, sonst liefen zwei Witze gegeneinander.
      if (innen || RUMMEL.auftrag || RUMMEL.t - juryT < 12 || (l.fall < 4.5 && l.luftS < 1.7)) return;
      const note = Math.max(4, Math.min(10, Math.round((1 + l.fall * 0.5 + l.luftS * 1.2 + l.tricks.length * 1.6 + (l.grab ? 1 : 0)) * 2) / 2));
      juryT = RUMMEL.t;
      noten([note, Math.min(10, note + (note >= 9.5 ? 0.5 : wuerfel(l.n) > 0.5 ? 0.5 : -0.5)), note >= 9.5 ? 10 : 2.5]);
    });
    w.jeBild(() => {
      // Hineinrollen zählt auch: Sobald es unten flach wird, läuft der Schwall los.
      if (RUMMEL.y > -0.3) oben = RUMMEL.t;
      const unten = RUMMEL.y < -2.3 && !RUMMEL.luft;
      if (unten && !tief && RUMMEL.t - oben < 2.5 && RUMMEL.tempo > 4) { platsch({ x: RUMMEL.x + RUMMEL.dx * 1.5, y: RUMMEL.y, z: RUMMEL.z + RUMMEL.dz * 1.5 }, 0.45); klang('platsch', RUMMEL, 0.6); schwall(Math.min(1, RUMMEL.tempo / 18)); }
      tief = unten;
    });
  });
}
