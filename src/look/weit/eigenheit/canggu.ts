/**
 * Canggu: Die Welle abholen. Sobald man unten im Dorf fährt, rollt eine kleine Welle vom Meer herauf und kommt auf dem trockenen
 * Pflaster mit wie ein Hund. Auf ihr surft eine Badeschlappe. Jede gelandete Kombo macht die Welle größer, und noch jemand steigt auf:
 * ein Huhn mit Sonnenbrille, eine Kokosnuss mit Schirmchen, ein Rettungsring mit Katze. Springt der Fahrer, springen alle mit. Stürzt
 * er, bricht die Welle und alle purzeln heraus.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3, type Group } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, gischt, glied, klang, riesenhaut, RUMMEL, schein, stelle, TAU, weich, type Form } from './basis';

const ROSA = '#ff4f93', GELB = '#ffc93c', WEISS = '#fff6ea', TUERKIS = '#35d6d0', ROT = '#ff5a3d', SCHWARZ = '#1c1a2a', KOKOS = '#7a4a2a';
/** Kleines Surfbrett unter den Füßen. */
const brett = (f: Form, c: string): Form => f.kugel(0, 0, 0, 0.3, 0.05, 0.85, c, 0.3, 8, 16).kugel(0, 0.02, 0, 0.05, 0.05, 0.8, WEISS, 0.4, 6, 8);
const GAESTE: readonly ((f: Form) => void)[] = [
  // Badeschlappe, groß genug zum Erkennen, mit Augen vorn auf dem Riemen
  (f) => { f.kugel(0, 0, 0, 0.36, 0.09, 0.85, TUERKIS, 0.3, 8, 20).kugel(0, 0.07, 0, 0.31, 0.05, 0.78, WEISS, 0.3, 8, 20); for (const s of [-1, 1]) f.rohr([[0, 0.1, 0.5, 0.06], [s * 0.2, 0.34, 0.22, 0.075], [s * 0.33, 0.06, -0.18, 0.06]], ROSA, 0.4, { n: 8, m: 8 }).kugel(s * 0.12, 0.4, 0.32, 0.11, 0.13, 0.09, WEISS, 0.6, 8, 10).kugel(s * 0.12, 0.4, 0.41, 0.05, 0.065, 0.03, SCHWARZ, 0, 6, 8); },
  // Huhn mit Sonnenbrille
  (f) => {
    brett(f, ROSA).kugel(0, 0.52, -0.05, 0.27, 0.27, 0.36, WEISS, 0.25, 10, 14).kugel(0, 0.62, -0.42, 0.1, 0.2, 0.16, WEISS, 0.25, 8, 10).kugel(0, 0.92, 0.18, 0.18, 0.2, 0.18, WEISS, 0.25, 10, 12);
    f.rohr([[0, 0.9, 0.34, 0.07], [0, 0.88, 0.5, 0.02]], '#ff9a2e', 0.4, { n: 4, m: 8 }).quader(0, 0.97, 0.34, 0.2, 0.065, 0.05, SCHWARZ, 0);
    for (const z of [0.08, 0.18, 0.28]) f.kugel(0, 1.13 - Math.abs(z - 0.18) * 0.5, z, 0.05, 0.09, 0.06, ROT, 0.4, 6, 8);
    for (const s of [-1, 1]) f.rohr([[s * 0.1, 0.32, 0, 0.03], [s * 0.12, 0.05, s * 0.12, 0.03]], '#ff9a2e', 0.3, { n: 3, m: 6 }).rohr([[s * 0.24, 0.6, 0, 0.1], [s * 0.5, 0.72, -0.05, 0.09], [s * 0.68, 0.66, -0.08, 0.03]], WEISS, 0.25, { n: 8, m: 8 });
  },
  // Kokosnuss mit Strohhalm und Schirmchen
  (f) => {
    brett(f, GELB).kugel(0, 0.46, 0, 0.38, 0.38, 0.38, (u) => (u < 0.2 ? WEISS : KOKOS), 0.2, 14, 16).rohr([[0.1, 0.75, -0.05, 0.03], [0.22, 1.12, -0.12, 0.03], [0.4, 1.2, -0.14, 0.03]], ROSA, 0.4, { n: 6, m: 6 });
    f.rohr([[-0.12, 0.72, 0, 0.02], [-0.26, 1.2, 0, 0.02]], GELB, 0.3, { n: 2, m: 5 }).netz.gitter(3, 16, (u, v, o) => { const a = v * TAU; o.x = -0.27 + Math.sin(a) * 0.42 * u; o.z = Math.cos(a) * 0.42 * u; o.y = 1.28 - 0.2 * u * u - 0.06 * Math.sin(a) * u; o.c.set(Math.floor(v * 8) % 2 ? ROT : GELB); o.a = 0.4; });
    for (const s of [-1, 1]) f.kugel(s * 0.13, 0.52, 0.33, 0.09, 0.1, 0.07, WEISS, 0.6, 8, 10).kugel(s * 0.13, 0.52, 0.4, 0.04, 0.05, 0.025, SCHWARZ, 0, 6, 8);
    f.kugel(0, 0.34, 0.36, 0.11, 0.06, 0.04, SCHWARZ, 0, 6, 10);
  },
  // Rettungsring mit Katze
  (f) => {
    f.lage(0, 0.08, 0, Math.PI / 2).reif(0, 0, 0, 0.48, 0.18, (u) => (Math.floor(u * 8) % 2 ? ROT : WEISS), 0.35, 24, 10).lage();
    f.kugel(0, 0.36, 0, 0.27, 0.32, 0.25, '#ffa044', 0.2, 10, 14).kugel(0, 0.82, 0.08, 0.26, 0.23, 0.22, '#ffa044', 0.2, 10, 14).kugel(0, 0.76, 0.27, 0.11, 0.08, 0.06, WEISS, 0.3, 8, 10);
    for (const s of [-1, 1]) f.rohr([[s * 0.15, 0.98, 0.06, 0.08], [s * 0.2, 1.18, 0.06, 0.01]], '#ffa044', 0.2, { n: 3, m: 6 }).kugel(s * 0.1, 0.86, 0.27, 0.065, 0.075, 0.04, WEISS, 0.6, 6, 8).kugel(s * 0.1, 0.86, 0.305, 0.022, 0.055, 0.02, SCHWARZ, 0, 6, 6).rohr([[s * 0.22, 0.5, 0.08, 0.07], [s * 0.42, 0.66, 0.2, 0.06]], '#ffa044', 0.2, { n: 3, m: 6 });
    f.rohr([[0, 0.3, -0.25, 0.06], [0.1, 0.6, -0.5, 0.055], [-0.1, 1, -0.55, 0.05]], '#ffa044', 0.2, { n: 8, m: 7 });
  },
];

/** Buden, Tische und Kübel ohne Kollision und das Strandhaus (ins Wohnzimmer gehört keine Welle), durch die die Welle sonst hindurchliefe: x0, z0, x1, z1. Die Breite der Welle kommt beim Suchen dazu. */
const BUDEN: readonly (readonly [number, number, number, number])[] = [[143.6, 81.6, 149.2, 86], [50, 18, 113.8, 21.7], [125, 18, 134, 21.7], [25, 62.9, 29.2, 66.3], [140, 34, 158, 52]];

export function eigenheitCanggu(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const haut = riesenhaut(b), nU = 22, nV = 18, V = (nU + 1) * (nV + 1), pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), idx: number[] = [], geo = new BufferGeometry(), aP = new BufferAttribute(pos, 3);
    for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { uv.set([i / nU, j / nV], (i * (nV + 1) + j) * 2); if (i < nU && j < nV) { const q = i * (nV + 1) + j; idx.push(q, q + 1, q + nV + 1, q + 1, q + nV + 2, q + nV + 1); } }
    aP.setUsage(DynamicDrawUsage);
    geo.setAttribute('position', aP); geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(idx);
    const uT = { value: 0 }, uA = { value: 0 }, uS = { value: 0 };
    const netz = stelle(w.b, geo, schein('begleitwelle', { uT, uA, uS }, 'varying vec2 vQ; varying vec3 vP; void main() { vQ = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
      uniform sampler2D lookNoise; uniform float uT, uA, uS; varying vec2 vQ; varying vec3 vP;
      void main() {
        // vQ.x: 0 hinten flach, 0.7 Kamm, 1 Fuß der Stirnseite. uS = gefahrene Meter, damit der Schaum mitläuft.
        float n = texture2D( lookNoise, vec2( vQ.y * 1.3, vQ.x * 0.8 + uS * 0.09 ) ).g, fein = texture2D( lookNoise, vec2( vQ.y * 4.0, vQ.x * 1.3 + uS * 0.13 ) ).r;
        float kamm = smoothstep( 0.17, 0.02, abs( vQ.x - 0.72 ) + ( n - 0.5 ) * 0.2 ), schaum = smoothstep( 0.6, 0.74, fein * 0.55 + n * 0.5 ) * smoothstep( 0.15, 0.6, vQ.x ), fuss = smoothstep( 0.93, 1.0, vQ.x );
        float w = clamp( kamm + schaum * 0.7 + fuss, 0.0, 1.0 ), seite = smoothstep( 0.0, 0.14, vQ.y + ( n - 0.5 ) * 0.12 ) * smoothstep( 1.0, 0.86, vQ.y + ( n - 0.5 ) * 0.12 );
        vec3 c = mix( mix( vec3( 0.0, 0.34, 0.52 ), vec3( 0.06, 0.8, 0.78 ), smoothstep( 0.4, 0.85, vQ.x ) ), vec3( 0.96, 1.08, 1.06 ), w );
        float a = uA * seite * smoothstep( 0.0, 0.22, vQ.x ) * ( 0.7 + 0.3 * w );
        gl_FragColor = vec4( c * a, a );
      }`), w.g, 4);
    netz.visible = false;

    // Nasse Spur mit Schaumresten, die hinter der Welle trocknet
    const sN = 48, sp = new Float32Array((sN + 1) * 2 * 4), sg = new BufferGeometry(), sA = new BufferAttribute(sp, 4), si: number[] = [], sq = new Float32Array((sN + 1) * 2);
    for (let i = 0; i <= sN; i++) { sq[i * 2] = 0; sq[i * 2 + 1] = 1; if (i < sN) si.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    sA.setUsage(DynamicDrawUsage);
    sg.setAttribute('punkt', sA); sg.setAttribute('quer', new BufferAttribute(sq, 1)); sg.setAttribute('position', new BufferAttribute(new Float32Array((sN + 1) * 2 * 3), 3)); sg.setIndex(si);
    const spur = stelle(w.b, sg, schein('nassspur', { uT }, 'attribute vec4 punkt; attribute float quer; varying vec3 vQ; varying vec3 vP; void main() { vP = punkt.xyz; vQ = vec3( quer, punkt.w, 0.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( punkt.xyz, 1.0 ); }', /* glsl */ `
      uniform sampler2D lookNoise; uniform float uT; varying vec3 vQ; varying vec3 vP;
      void main() {
        float alt = clamp( ( uT - vQ.y ) / 3.2, 0.0, 1.0 ), n = texture2D( lookNoise, vP.xz * 0.3 ).g, rand = smoothstep( 0.0, 0.2, vQ.x + ( n - 0.5 ) * 0.2 ) * smoothstep( 1.0, 0.8, vQ.x + ( n - 0.5 ) * 0.2 );
        float schaum = smoothstep( 0.5 + 0.3 * alt, 0.62 + 0.3 * alt, n ) * ( 1.0 - alt );
        float a = rand * ( 1.0 - alt ) * ( 0.34 + 0.5 * schaum );
        gl_FragColor = vec4( mix( vec3( 0.02, 0.12, 0.17 ), vec3( 0.9, 1.0, 1.0 ), schaum ) * a, a );
      }`), w.g, 2);
    let sm = 0;
    const T = gischt(w.b, 4, 54, '#f0ffff', 71, 11, [1.8, 4.5]);
    let ti = 0, tT = 0;
    const spritz = (x: number, y: number, z: number, wurf: number, breit: number): void => { T.ort[ti]!.set(x, y, z, 0); T.art[ti]!.set(wurf, breit, 0.14, 0.95); ti = (ti + 1) % 4; };

    const gaeste = GAESTE.map((bau, i) => { const g: Group = glied(w.b, haut, w.g, bau); g.visible = false; return { g, i, da: 0, wurf: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hops: 0 }; });
    const P = new Vector3();
    let da = 0, dx = 1, dz = 0, seite: 1 | -1 = 1, stufe = 0, hoch = 0, frei = 0, meter = 0, pause = 0, gross = 0, luft = 0, sprung = 0;

    const LAENGS = [-3.2, -1.6, 0, 0.9] as const, relief = new Float32Array(8);
    /** Boden unter der Welle gegenüber ihrer Mitte: f Meter voraus, q quer von -1 bis 1. */
    const unter = (f: number, q: number): number => {
      let a = 0;
      while (a < 2 && f > LAENGS[a + 1]!) a++;
      const u = Math.max(0, Math.min(1, (f - LAENGS[a]!) / (LAENGS[a + 1]! - LAENGS[a]!))), v = Math.max(0, Math.min(1, q * 0.67 + 0.5));
      return (relief[a * 2]! * (1 - v) + relief[a * 2 + 1]! * v) * (1 - u) + (relief[a * 2 + 2]! * (1 - v) + relief[a * 2 + 3]! * v) * u;
    };

    const bricht = (): void => {
      klang('cangguBruch', P, 1);
      spritz(P.x, P.y + 0.3, P.z, 7, 5); spritz(P.x + dx, P.y + 0.2, P.z + dz, 5, 6);
      for (const s of gaeste) if (s.da > 0.3) { s.wurf = 0; s.x = s.g.position.x; s.y = s.g.position.y; s.z = s.g.position.z; s.vx = dx * 5 + (s.i - 1.5) * 2 * -dz; s.vz = dz * 5 + (s.i - 1.5) * 2 * dx; s.vy = 5 + s.i; }
      da = 0; stufe = 0; pause = 2.6; netz.visible = false;
    };
    w.beiTat((e) => { if (e.art === 'sturz' && da > 0.3) bricht(); });
    let nK = RUMMEL.abzug.n;
    const waechst = (): void => {
      const vor = stufe;
      stufe = Math.min(3, stufe + 1); gross = 1;
      spritz(P.x, P.y + hoch * 0.8, P.z, 5 + stufe, 3.5);
      klang(stufe > vor ? 'cangguMehr' : 'cangguRausch', P, 1, stufe);
      for (const s of gaeste) s.hops = 1;
    };

    w.jeBild((t) => {
      const dt = w.dt;
      uT.value = t;
      for (const o of T.ort) if (o.w >= 0) o.w = o.w > 3 ? -1 : o.w + dt;
      pause -= dt;
      if (RUMMEL.abzug.n !== nK) { nK = RUMMEL.abzug.n; if (da > 0.3) waechst(); }
      luft = RUMMEL.luft ? luft + dt : 0;
      // Eigener, träger Kurs und mal vorn, mal hinten: Sie rollt mit, klebt aber nicht an der Blickrichtung des Fahrers.
      if (da <= 0) { dx = RUMMEL.dx; dz = RUMMEL.dz; }
      const vor = 0.6 + 3 * Math.sin(t * 0.7), quer = 3.3 + 0.35 * stufe, rand = 1.2 + 0.3 * stufe;
      const frage = (s: 1 | -1, weit: number): number | null => { const x = RUMMEL.x + dx * weit - dz * s * quer, z = RUMMEL.z + dz * weit + dx * s * quer; return BUDEN.some((b2) => x > b2[0] - rand && x < b2[2] + rand && z > b2[1] - rand && z < b2[3] + rand) ? null : w.platz(x, z); };
      // Auch ein Stück voraus muss Platz sein, sonst läuft sie aus und kommt auf der anderen Seite neu, nie quer durch den Fahrer.
      const such = (s: 1 | -1): number | null => (frage(s, vor + 1.5 + RUMMEL.tempo * 0.3) === null ? null : frage(s, vor));
      let y = such(seite);
      if (y === null && da <= 0) { const o = such(-seite as 1 | -1); if (o !== null) { seite = -seite as 1 | -1; y = o; } }
      frei = y !== null && RUMMEL.tempo > 1.5 && dx * RUMMEL.dx + dz * RUMMEL.dz > 0 ? Math.min(1, frei + dt) : Math.max(-0.5, Math.min(0, frei - dt * 2));
      if (da <= 0 && frei > 0.25 && pause < 0 && y !== null) {
        // Sie holt den Fahrer von hinten ein, mit einem Satz aus dem Boden.
        P.set(RUMMEL.x - RUMMEL.dx * 5 - RUMMEL.dz * seite * quer, y, RUMMEL.z - RUMMEL.dz * 5 + RUMMEL.dx * seite * quer); da = 0.01;
        klang('cangguDa', P, 1);
      }
      if (da > 0) {
        da = Math.max(0, Math.min(1, da + dt * (frei < 0 ? -3.4 : 2)));
        const k = 1 - Math.exp(-dt * 4.2), m = 1 - Math.exp(-dt * 1.5), l = Math.hypot(dx + (RUMMEL.dx - dx) * m, dz + (RUMMEL.dz - dz) * m) || 1;
        dx = (dx + (RUMMEL.dx - dx) * m) / l; dz = (dz + (RUMMEL.dz - dz) * m) / l;
        P.x += RUMMEL.dx * RUMMEL.tempo * dt; P.z += RUMMEL.dz * RUMMEL.tempo * dt;
        if (y !== null) { P.x += (RUMMEL.x + dx * vor - dz * seite * quer - P.x) * k; P.z += (RUMMEL.z + dz * vor + dx * seite * quer - P.z) * k; P.y += (y - P.y) * (1 - Math.exp(-dt * 11)); }
        meter += RUMMEL.tempo * dt;
        gross *= Math.exp(-dt * 2.4);
        const will = (0.85 + 0.42 * stufe + 0.05 * Math.min(8, RUMMEL.fahrt.teile) + 0.5 * gross) * weich(0, 1, da) * (0.55 + 0.45 * weich(1, 8, RUMMEL.tempo));
        hoch += (will - hoch) * (1 - Math.exp(-dt * 7));
        // Springt der Fahrer, hebt die Welle ab wie eine Zunge.
        const huepf = luft > 0.08 ? Math.min(1.5, Math.max(0, RUMMEL.y - P.y) * 0.55) : 0;
        sprung += (huepf - sprung) * (1 - Math.exp(-dt * 9));
        const breit = 1.35 + 0.3 * stufe;
        // Höhe des Bodens an vier Stellen längs und zwei quer: Auf Rampen und an Stufen liegt die Welle überall auf.
        for (let a = 0; a < 4; a++) for (let q = 0; q < 2; q++) {
          const f = LAENGS[a]!, s = (q * 2 - 1) * breit * 0.75, h = w.boden(P.x + dx * f - dz * s, P.y + 1.5, P.z + dz * f + dx * s, 3.2), n = a * 2 + q;
          relief[n] = relief[n]! + ((h === null ? 0 : Math.max(-1.6, Math.min(1.3, h - P.y))) - relief[n]!) * (1 - Math.exp(-dt * 16));
        }
        for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) {
          const u = i / nU, q = (j / nV) * 2 - 1, o = (i * (nV + 1) + j) * 3, s = Math.max(0, (u - 0.7) / 0.3), voll = 1 - 0.55 * q * q;
          const h = (hoch + 0.7 * sprung) * (u < 0.7 ? weich(0, 1, u / 0.7) ** 1.5 : Math.cos(s * 1.5708)) * voll * (0.94 + 0.06 * Math.sin(q * 5 + t * 8));
          const f = -2.6 - 0.5 * hoch + (2.6 + 0.5 * hoch) * Math.min(1, u / 0.7) + 0.62 * hoch * Math.sin(s * Math.PI) - 0.7 * q * q;
          pos[o] = P.x + dx * f - dz * q * breit; pos[o + 1] = P.y + 0.04 + unter(f, q) + h + sprung * 0.5 * u; pos[o + 2] = P.z + dz * f + dx * q * breit;
        }
        aP.needsUpdate = true;
        netz.visible = true;
        uA.value = weich(0, 0.5, da); uS.value = meter;
        if ((tT -= dt) < 0 && hoch > 0.5) { tT = 0.16; spritz(P.x + dx * 0.3 - dz * 0.6 * Math.sin(t * 9), P.y + hoch * 0.85 + sprung, P.z + dz * 0.3 + dx * 0.6 * Math.sin(t * 9), 1.8 + hoch, 1.6 + 0.4 * stufe); }
        if (meter - sm > 0.8) {
          sm = meter;
          const r = breit * 0.92;
          // Neueste Stelle vorn, alle anderen rücken eine weiter.
          sp.copyWithin(8, 0, sN * 8);
          sp.set([P.x - dx * 1.4 + dz * r, P.y + unter(-1.4, -1) + 0.025, P.z - dz * 1.4 - dx * r, t, P.x - dx * 1.4 - dz * r, P.y + unter(-1.4, 1) + 0.025, P.z - dz * 1.4 + dx * r, t]);
          sA.needsUpdate = true;
        }
        if (da <= 0) { netz.visible = false; hoch = 0; klang('cangguWeg', P, 0.7); }
      } else {
        // Ohne Welle keine Spur ziehen, sonst spannt sich beim nächsten Mal ein Band quer über die Karte
        sm = meter - 0.8;
      }
      spur.visible = t - sp[3]! < 3.4;

      for (const s of gaeste) {
        if (s.wurf < 1.6) {
          s.wurf += dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
          if (s.y < P.y + 0.1 && s.vy < 0) { s.y = P.y + 0.1; s.vy *= -0.45; s.vx *= 0.6; s.vz *= 0.6; if (s.vy > 1) klang('cangguPlopp', s, 0.6, s.i * 3); }
          s.g.visible = true; s.g.position.set(s.x, s.y, s.z); s.g.rotation.x += dt * 9; s.g.rotation.z += dt * 5; s.g.scale.setScalar(1.15 * (1 - weich(1.3, 1.6, s.wurf))); s.da = 0;
          continue;
        }
        const drauf = da > 0.5 && s.i <= stufe;
        s.da = Math.max(0, Math.min(1, s.da + dt * (drauf ? 2.4 : -6)));
        s.g.visible = s.da > 0.01;
        if (!s.g.visible) continue;
        s.hops = Math.max(0, s.hops - dt * 1.7);
        const reihe = [0.1, -0.75, 0.85, -0.2][s.i]!, tief = [0.42, 0.3, 0.3, -0.7][s.i]!, wieg = Math.sin(t * 3.1 + s.i * 1.7), breitP = (1.35 + 0.3 * stufe) * 0.92, q = Math.max(-0.85, Math.min(0.85, reihe + 0.12 * Math.sin(t * 1.3 + s.i * 2)));
        const h = hoch * (tief > 0 ? 0.86 : 0.72) * (1 - 0.55 * q * q), auf = (1 - s.da) ** 2 * 1.6, hopp = 1.1 * Math.sin(Math.PI * s.hops) + sprung * 1.25;
        s.g.position.set(P.x + dx * tief - dz * q * breitP, P.y + 0.12 + unter(tief, q) + h + hopp + auf, P.z + dz * tief + dx * q * breitP);
        s.g.rotation.set(tief > 0 ? 0.24 - 0.5 * sprung : -0.2, Math.atan2(dx, dz) + 0.35 * wieg + (luft > 0.3 ? (luft - 0.3) * 8 : 0) + TAU * weich(0, 1, s.hops), 0.2 * wieg, 'YXZ');
        s.g.scale.setScalar(1.15 * weich(0, 0.7, s.da));
      }
    });
  });
}
