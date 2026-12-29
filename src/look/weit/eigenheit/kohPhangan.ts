/** Koh Phangan. Beim zweiten Anflug ist auf der Plane noch Platz für einen zweiten Abdruck. */
import { Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { brettLage } from './abguss';
import { eigenheit, klang, RUMMEL, Vielfach, weich, wuerfel, type Form, type Werkbank } from './basis';

const N = 6, Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const UV = ['#ff20b0', '#25fff1', '#e1ff10'].map((s) => new Color(s)), NACHT = '#211645', HAUT = '#d67545', HELL = '#fff5c3';

/** Zwei Farbfelder mit derselben ausgesparten Tanzpose wie der Gast davor. */
function planen(w: Werkbank) {
  const geo = new PlaneGeometry(5.1, 3.14), farbe = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  geo.setAttribute('druck', farbe);
  const m = new ShaderMaterial({
    name: 'spektakel:partyplane', side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 druck;
      varying vec4 vD;
      varying vec2 vP;
      void main() {
        vP = position.xy + vec2(0., 1.57);
        vD = druck;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying vec4 vD;
      float strecke(vec2 p, vec2 a, vec2 b) {
        vec2 d = b - a;
        return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.));
      }
      float gast(vec2 p) {
        p.x = abs(p.x);
        float d = length(p - vec2(0., 2.03)) - 0.398;
        d = min(d, strecke(p, vec2(0., 0.96), vec2(0., 1.39)) - 0.39);
        d = min(d, strecke(p, vec2(0.23, 1.45), vec2(0.71, 2.19)) - 0.121);
        d = min(d, length(p - vec2(0.71, 2.2)) - 0.149);
        d = min(d, strecke(p, vec2(0.18, 0.83), vec2(0.36, 0.17)) - 0.14);
        return min(d, length(p - vec2(0.4, 0.12)) - 0.155);
      }
      vec3 wurf(vec3 alt, vec2 p, float nr, float zeit) {
        if (nr < 0. || zeit < 0.) return alt;
        vec3 c = nr < 0.5 ? vec3(1.,0.014,0.46) : nr < 1.5 ? vec3(0.014,1.,0.89) : vec3(0.78,1.,0.012);
        vec2 h = (p - vec2(0.,1.24)) * vec2(1., 0.8);
        float a = atan(h.y, h.x + 0.00001);
        float r = length(h) * (1. + 0.103*sin(11.*a) + 0.058*cos(19.*a + nr) + 0.066*sin(29.*a));
        float nass = smoothstep(0., 0.26, zeit);
        float rand = 1.46*nass - r;
        vec2 g = p * 3.6;
        float tropfen = length(fract(g) - 0.5) + 0.24 * sin(dot(floor(g), vec2(7.84, 36.2)));
        float deckung = max(smoothstep(-0.02,0.02,rand), smoothstep(-0.62,0.0,rand) * (1.-smoothstep(0.12,0.16,tropfen)));
        float d = gast(p);
        vec3 bild = mix(vec3(1.,0.91,0.69), c * (0.78 + 0.18 * cos(4.*r)), smoothstep(-0.01,0.014,d));
        return mix(alt, bild, deckung);
      }
      void main() {
        vec3 c = vec3(0.026,0.015,0.116) * (1. + 0.15*sin(8.*vP.x));
        c = wurf(c, vP + vec2(vD.w,0.), vD.x, 1.);
        c = wurf(c, vP - vec2(vD.w,0.), vD.y, vD.z);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const netz = new InstancedMesh(geo, m, N);
  geo.addEventListener('dispose', () => netz.dispose());
  netz.frustumCulled = false; w.g.add(netz);
  return { netz, farbe };
}

function gast(f: Form): void {
  f.kugel(0, 1.17, 0, 0.38, 0.55, 0.256, '#ff397c', 0.35, 10, 14, 0.56);
  f.kugel(0, 0.85, 0, 0.41, 0.19, 0.26, NACHT, 0.18, 8, 12, 0.45);
  f.kugel(0, 2.03, 0, 0.398, 0.403, 0.37, HAUT, 0.3);
  f.kugel(0, 2.263, -0.02, 0.42, 0.19, 0.39, '#61234c', 0.14, 8, 12);
  for (const d of [-1, 1]) {
    f.rohr([[d * 0.19, 0.83, 0, 0.137], [d * 0.36, 0.17, 0, 0.119]], HAUT, 0.25, { n: 4, m: 8 });
    f.kugel(d * 0.4, 0.12, 0.06, 0.176, 0.116, 0.24, HELL, 0.44, 7, 10);
    f.rohr([[d * 0.25, 1.45, 0, 0.121], [d * 0.71, 2.19, 0.07, 0.11]], HAUT, 0.28, { n: 5, m: 8 });
    f.kugel(d * 0.71, 2.2, 0.07, 0.149, 0.153, 0.125, HAUT, 0.3, 7, 10);
    f.kugel(d * 0.635, 2.07, 0.065, 0.149, 0.072, 0.14, '#82ff35', 0.7, 6, 8);
    f.kugel(d * 0.172, 2.067, 0.341, 0.172, 0.128, 0.065, NACHT, 0.06, 7, 10, 0.52);
    f.kugel(d * 0.19, 2.105, 0.406, 0.064, 0.023, 0.018, HELL, 0.58, 5, 6);
  }
  f.quader(0, 2.08, 0.338, 0.09, 0.038, 0.043, NACHT);
  f.kugel(0, 1.887, 0.344, 0.128, 0.045, 0.026, HELL, 0.39, 6, 9);
}

export function eigenheitKohPhangan(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const R = RUMMEL, p = new Vector3(), q = new Quaternion(), kipp = new Quaternion(), m = new Matrix4(), s = new Vector3();
    const plane = planen(w), leute = new Vielfach(w.g, N, gast);
    const lack = new Vielfach(w.g, N, (f) => {
      f.kugel(0, 1.24, 0.22, 0.343, 0.37, 0.061, '#ffffff', 0.68, 8, 10);
      for (const d of [-1, 1]) {
        f.kugel(d * 0.18, 1.946, 0.312, 0.156, 0.052, 0.052, '#ffffff', 0.65, 6, 9);
        f.kugel(d * 0.178, 2.206, 0.305, 0.18, 0.05, 0.048, '#ffffff', 0.66, 6, 8);
      }
    });
    const markise = new Vielfach(w.g, N, (f) => {
      for (const d of [-1, 1]) f.kugel(2.56 * d, 1.61, 0, 0.064, 1.67, 0.076, HELL, 0.32, 6, 9, 0.33);
      for (let i = -4; i <= 4; i++) f.kugel(i * 0.578, 3.19, 0.18, 0.3, 0.145, 0.48, i % 2 ? '#f32784' : HELL, 0.39, 7, 10, 0.42);
    });
    const rumpf = new Vielfach(w.g, N, (f) => {
      f.quader(0, 0.13, 0, 2.67, 0.136, 0.13, '#1abec5', 0.47).quader(0, 3.22, 0, 2.66, 0.136, 0.13, HELL, 0.33);
      for (const d of [-1, 1]) f.quader(2.59 * d, 1.55, 0, 0.09, 1.57, 0.13, '#1abec5', 0.37)
        .reif(2.23 * d, 2.77, 0.04, 0.214, 0.047, HELL, 0.46, 16, 6);
    });
    const tropfen = new Vielfach(w.g, 38, (f) => f.kugel(0, 0, 0, 1, 1, 1, '#ffffff', 0.76, 6, 8));
    const rollen = new Vielfach(w.g, 1, (f) => {
      f.kugel(0, -0.032, 0, 0.125, 0.024, 0.413, '#ffffff', 0.89, 8, 14, 0.38);
      for (const z of [-0.18, 0.18]) for (const x of [-0.089, 0.089]) f.kugel(x, -0.073, z, 0.045, 0.056, 0.056, '#ffffff', 0.88, 6, 8);
    });
    // Schon bei der Generalprobe mit Instanzfarben zeichnen.
    for (const netz of [lack, tropfen, rollen]) netz.farbe(0, UV[0]!);
    const orte = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, winkel: 0, ab: -99, alt: -1, neu: -1, seite: 1, wasser: false, laut: false }));
    const wurf = new Vector3(), ziel = new Vector3();
    const zufall = Array.from({ length: 38 }, (_, j) => ({ ab: wuerfel(j, 1) * 0.14, quer: wuerfel(j, 2) - 0.5, hoehe: wuerfel(j, 3), hoch: wuerfel(j, 4), r: 0.058 + 0.111 * wuerfel(j) }));
    let farbe = 0, nr = 0, zuletzt = -99, frische = -99, aktiv = -1;
    w.beiTat((e) => {
      if (e.art === 'start') {
        for (const o of orte) o.ab = -99;
        zuletzt = frische = -99; aktiv = -1; nr = farbe = 0;
      }
    });
    function planeVor(weg: number, bisLandung = 0): number {
      let gefunden = -1, best = 12;
      for (let i = 0; i < N; i++) {
        const o = orte[i]!, x = o.x - R.x, z = o.z - R.z, vor = x * R.dx + z * R.dz, quer = Math.abs(z * R.dx - x * R.dz);
        const wert = Math.abs(vor - weg - bisLandung) + Math.abs(quer - 5);
        if (o.ab > -90 && vor > 6 && quer > 3.8 && quer < 9 && Math.abs(o.y - R.y) < 3.2 && wert < best) { gefunden = i; best = wert; }
      }
      return gefunden;
    }
    w.beiLandung((l) => {
      if (l.luftS < 0.21 || R.t - zuletzt < 0.63) return;
      const weg = 7 + Math.min(19, R.tempo * 0.94);
      let gefunden = planeVor(weg);
      if (gefunden < 0) {
        const ort = w.voraus(weg, 5.35) ?? w.voraus(weg, -5.35);
        if (!ort) return;
        gefunden = nr; nr = (nr + 1) % N;
        const o = orte[gefunden]!;
        o.x = ort.x; o.y = ort.y; o.z = ort.z; o.winkel = Math.atan2(-R.dx, -R.dz);
        o.wasser = o.x < 54 && o.y < 17 || o.z > 97;
        o.neu = -1; o.seite = 1;
      }
      const o = orte[gefunden]!;
      // Von der Rückseite aus wechseln links und rechts. Der alte Abdruck bleibt am Ort.
      if ((R.x - o.x) * Math.sin(o.winkel) + (R.z - o.z) * Math.cos(o.winkel) < 0) {
        o.winkel += Math.PI; o.seite *= -1;
      }
      o.alt = o.neu; o.neu = R.t - frische < 5 ? farbe : (o.neu + 1) % 3;
      o.seite *= -1; o.ab = zuletzt = R.t; o.laut = false; aktiv = gefunden;
      wurf.set(R.x, R.y + 0.15, R.z);
      ziel.set(o.x + Math.cos(o.winkel) * o.seite, o.y + 1.34, o.z - Math.sin(o.winkel) * o.seite);
      for (let j = 0; j < 38; j++) tropfen.farbe(j, UV[o.neu]!);
      klang('kohPhanganStrahl', R, 0.74);
    });
    w.jeBild((t) => {
      if (R.probe) return;
      const rail = R.fahrt.schiene;
      if (rail) {
        farbe = rail === 'K-MONDSEIL' ? 0 : rail === 'K-FAEHRSEIL' || rail.startsWith('K-P') ? 1 : 2;
        frische = t;
      }
      rollen.netz.count = 0;
      if ((rail || R.luft) && brettLage(m)) {
        const i = t - frische < 5 ? -1 : planeVor(7 + Math.min(19, R.tempo * 0.94), R.tempo * 0.45);
        const ton = t - frische < 5 ? farbe : i < 0 ? 0 : (orte[i]!.neu + 1) % 3;
        rollen.netz.count = 1; rollen.netz.setMatrixAt(0, m); rollen.farbe(0, UV[ton]!); rollen.fertig();
      }
      let n = 0;
      markise.netz.count = rumpf.netz.count = tropfen.netz.count = 0;
      for (let i = 0; i < N; i++) {
        const o = orte[i]!;
        if (o.ab < -90) continue;
        const a = t - o.ab, x = o.x - R.x, z = o.z - R.z, vor = x * R.dx + z * R.dz;
        const quer = Math.abs(x * R.dz - z * R.dx);
        const k = (R.auftrag || R.wahn > 0.1 ? 0.77 : 1.08) * weich(2.3, 4.65, quer) * (1 - weich(38, 50, vor)) * (o.alt < 0 ? weich(0, 0.19, a) : 1);
        if (vor < -5 || k < 0.01) continue;
        const dx = Math.cos(o.winkel), dz = -Math.sin(o.winkel), rand = o.wasser ? rumpf : markise;
        p.set(o.x, o.y, o.z); q.setFromAxisAngle(Y, o.winkel);
        rand.setze(rand.netz.count++, p, q, k);
        p.y += 1.57 * k;
        plane.netz.setMatrixAt(n, m.compose(p, q, s.setScalar(k)));
        plane.farbe.setXYZW(n, o.alt, o.neu, a - 0.22, o.seite);
        const weg = weich(0.41, 0.82, a), seit = o.seite * k * (1 + 1.91 * weg);
        p.set(o.x + dx * seit - dz * 0.47, o.y + 0.34 * Math.sin(Math.PI * weg), o.z + dz * seit + dx * 0.47);
        q.setFromAxisAngle(Y, o.winkel - o.seite * weg * 0.39).multiply(kipp.setFromAxisAngle(Z, -o.seite * 0.26 * Math.sin(Math.PI * weg)));
        leute.setze(n, p, q, k);
        lack.setze(n, p, q, k * weich(0.22, 0.42, a)); lack.farbe(n, UV[o.neu]!);
        n++;
        if (i !== aktiv || a > 0.86) continue;
        if (!o.laut && a >= 0.24) { klang('kohPhanganKlecks', o, 0.89); o.laut = true; }
        for (const tr of zufall) {
          const u = Math.max(0, Math.min(1, (a - tr.ab) * 4.3)), h = Math.max(0, a - 0.29);
          if (!u) continue;
          const seit = tr.quer * (1.28 * u + 6.5 * h), r = tr.r * weich(0.01, 0.21, u) * (1 - weich(0.34, 0.75, a));
          p.lerpVectors(wurf, ziel, u);
          p.x += dx * seit - dz * h * 2; p.z += dz * seit + dx * h * 2;
          p.y += Math.sin(Math.PI * u) * (0.54 + 1.36 * tr.hoehe) + h * (8.5 * tr.hoch - 1.8) - 13 * h * h;
          if (p.y > o.y && r > 0) tropfen.setze(tropfen.netz.count++, p, q, r, r * 1.27, r);
        }
      }
      leute.netz.count = lack.netz.count = plane.netz.count = n;
      plane.netz.instanceMatrix.needsUpdate = plane.farbe.needsUpdate = true;
      markise.fertig(); rumpf.fertig(); leute.fertig(); lack.fertig(); tropfen.fertig();
    });
  });
}
