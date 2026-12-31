/**
 * src/render/skater/haar.ts: Haar der Spielfigur aus gebogenen Bändern. Jedes Band trägt ein paar Strähnen, wächst aus der Kopfhaut
 * (Maske in Blau), liegt über dem Kopf und fällt mit der Schwerkraft. Gerechnet einmal beim Laden, danach ruht es am Kopfknochen.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, MeshStandardMaterial, OneFactor, type Texture, Vector3, ZeroFactor } from 'three';

/** Zahl der Bänder, Glieder je Band, Strähnen je Band. */
const BAENDER = 1900, GLIEDER = 6, STRAEHNEN = 6;
/** Kopfmitte in Ruhelage und Richtung zum Wirbel am Hinterkopf. Das Gesicht schaut nach -z. */
const MITTE = new Vector3(0, 1.72, -0.03), WIRBEL = new Vector3(0.12, 0.8575, 0.5).normalize();
/** Raster der Kopfform: rund um den Kopf mal von oben nach unten. */
const RUND = 32, HOCH = 20;
/** Unter dieser Höhe hängt vor dem Gesicht kein Haar (Augenbrauen). */
const BRAUE = 1.744;

type Zufall = () => number;
const wuerfel = (s: number): Zufall => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Abstand der Kopfhaut von der Mitte je Richtung. */
function kopfform(g: BufferGeometry): (d: Vector3) => number {
  const p = g.getAttribute('position'), v = new Vector3(), r = new Float32Array(RUND * HOCH);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(MITTE);
    const l = v.length();
    if (l > 0.135 || v.y < -0.12) continue;
    const a = Math.floor(((Math.atan2(v.x, v.z) / 6.28319 + 1) % 1) * RUND) % RUND, h = Math.min(HOCH - 1, Math.floor((Math.acos(v.y / l) / Math.PI) * HOCH));
    r[h * RUND + a] = Math.max(r[h * RUND + a]!, l);
  }
  for (let n = 0; n < 12; n++) for (let h = 0; h < HOCH; h++) for (let a = 0; a < RUND; a++) {
    if (r[h * RUND + a]! > 0) continue;
    const u = [r[h * RUND + (a + 1) % RUND]!, r[h * RUND + (a + RUND - 1) % RUND]!, r[Math.max(0, h - 1) * RUND + a]!, r[Math.min(HOCH - 1, h + 1) * RUND + a]!].filter((x) => x > 0);
    if (u.length) r[h * RUND + a] = u.reduce((s, x) => s + x, 0) / u.length;
  }
  const an = (a: number, h: number): number => r[Math.min(HOCH - 1, Math.max(0, h)) * RUND + ((a % RUND) + RUND) % RUND]!;
  return (d) => {
    const x = ((Math.atan2(d.x, d.z) / 6.28319 + 1) % 1) * RUND - 0.5, y = (Math.acos(Math.min(1, Math.max(-1, d.y))) / Math.PI) * HOCH - 0.5;
    const a = Math.floor(x), h = Math.floor(y), u = x - a, w = y - h;
    return (an(a, h) * (1 - u) + an(a + 1, h) * u) * (1 - w) + (an(a, h + 1) * (1 - u) + an(a + 1, h + 1) * u) * w;
  };
}

export function haarNetz(g: BufferGeometry, orm: Texture): BufferGeometry | null {
  const bild = orm.image as CanvasImageSource | null, N = 256, uv = g.getAttribute('uv'), pos = g.getAttribute('position');
  if (!bild || !uv) return null;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return null;
  x.drawImage(bild, 0, 0, N, N);
  const px = x.getImageData(0, 0, N, N).data, alle = g.index ? Array.from(g.index.array) : Array.from({ length: uv.count }, (_, i) => i);
  const kl = (v: number): number => Math.min(N - 1, Math.max(0, Math.floor(v * N)));
  const A = new Vector3(), B = new Vector3(), C = new Vector3(), ecken: number[] = [], summe: number[] = [];
  let ganz = 0, scheitel = 0, farbort = 0;
  for (let i = 0; i < alle.length; i += 3) {
    const [a, b, e] = [alle[i]!, alle[i + 1]!, alle[i + 2]!];
    if (px[(kl((uv.getY(a) + uv.getY(b) + uv.getY(e)) / 3) * N + kl((uv.getX(a) + uv.getX(b) + uv.getX(e)) / 3)) * 4 + 2]! <= 128) continue;
    A.fromBufferAttribute(pos, a); B.fromBufferAttribute(pos, b); C.fromBufferAttribute(pos, e);
    // Brauen und der gemalte Ansatz vor der Stirn zählen nicht als Kopfhaut
    if (A.y < 1.6 || (A.z < -0.085 && A.y < 1.775 && Math.abs(A.x) < 0.07)) continue;
    if (A.y > scheitel) { scheitel = A.y; farbort = a; }
    // Am Haaransatz über der Stirn wächst es dichter, sonst klafft dort eine Lücke
    ganz += B.sub(A).cross(C.sub(A)).length() * (1 + 1.6 * Math.min(1, Math.max(0, (-0.07 - A.z) / 0.03)));
    ecken.push(a, b, e);
    summe.push(ganz);
  }
  if (!summe.length) return null;
  const form = kopfform(g), z = wuerfel(20261229), R = GLIEDER + 1, n = BAENDER * R * 2;
  const P = new Float32Array(n * 3), NO = new Float32Array(n * 3), T = new Float32Array(n * 3), U = new Float32Array(n * 2), H = new Float32Array(n * 4);
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), nr = new Uint16Array(BAENDER * GLIEDER * 6);
  const p = new Vector3(), k = new Vector3(), t = new Vector3(), s = new Vector3(), w = new Vector3(), m = new Vector3(), wurzel = new Vector3(), t0 = new Vector3();
  const punkte = Array.from({ length: R }, () => ({ p: new Vector3(), t: new Vector3() }));
  let o = 0;
  for (let b = 0; b < BAENDER; b++) {
    const ziel = z() * ganz;
    let lo = 0, hi = summe.length - 1;
    while (lo < hi) { const q = (lo + hi) >> 1; if (summe[q]! < ziel) lo = q + 1; else hi = q; }
    const ei = [ecken[lo * 3]!, ecken[lo * 3 + 1]!, ecken[lo * 3 + 2]!];
    let u = z(), v = z();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    wurzel.set(0, 0, 0).addScaledVector(A.fromBufferAttribute(pos, ei[0]!), 1 - u - v).addScaledVector(B.fromBufferAttribute(pos, ei[1]!), u).addScaledVector(C.fromBufferAttribute(pos, ei[2]!), v);
    k.copy(wurzel).sub(MITTE).normalize();
    // Vom Wirbel weg gekämmt, leicht im Kreis; Büschel stehen gemeinsam etwas anders
    const welle = Math.sin(wurzel.x * 71 + wurzel.y * 43) * Math.sin(wurzel.z * 59 - wurzel.y * 37), bueschel = Math.sin(wurzel.x * 113 - wurzel.z * 87 + 1.3);
    t0.copy(k).addScaledVector(WIRBEL, -k.dot(WIRBEL));
    if (t0.lengthSq() < 1e-4) t0.set(z() - 0.5, 0, z() - 0.5);
    t0.normalize();
    t0.addScaledVector(s.crossVectors(WIRBEL, t0), 0.28 + 0.42 * welle + 0.3 * (z() - 0.5)).normalize();
    const oben = Math.min(1, Math.max(0, (k.y - 0.15) / 0.6)), hinten = Math.min(1, Math.max(0, k.z * 1.4)) * (1 - oben), tief = z();
    let lang = (0.046 + 0.016 * Math.min(1, Math.max(0, -k.z * 1.5)) + 0.03 * oben - 0.006 * hinten) * (0.72 + 0.5 * z() + 0.16 * bueschel);
    const hub = (0.003 + 0.013 * tief) * (0.75 + 0.5 * oben - 0.3 * hinten) * (1 + 0.45 * welle), ab = (z() - 0.35) * 0.011 * (0.35 + 1.1 * oben);
    for (let versuch = 0; versuch < 7; versuch++) {
      p.copy(wurzel); t.copy(t0);
      let gut = true;
      for (let j = 0; j < R; j++) {
        const f = j / GLIEDER;
        if (j) p.addScaledVector(t, lang / GLIEDER);
        k.copy(p).sub(MITTE).normalize();
        p.copy(k).multiplyScalar(form(k) + hub * (1 - Math.exp(-5 * f)) + ab * f * f - 0.002 * (1 - f)).add(MITTE);
        t.y -= 0.16 + 0.16 * f; t.x += 0.1 * bueschel * f; t.addScaledVector(k, -t.dot(k)).normalize();
        punkte[j]!.p.copy(p); punkte[j]!.t.copy(t);
        if (p.z < -0.07 && Math.abs(p.x) < 0.068 && p.y < BRAUE + 0.012 * bueschel - 0.2 * Math.max(0, Math.abs(p.x) - 0.045)) gut = false;
      }
      if (gut) break;
      lang *= 0.86;
    }
    const breit = (0.0042 + 0.0034 * z()) * (0.8 + 0.4 * oben), dreh = (z() - 0.5) * 1.1, saat = z(), start = b * R * 2;
    for (let j = 0; j < R; j++) {
      const q = punkte[j]!, f = j / GLIEDER;
      k.copy(q.p).sub(MITTE).normalize();
      s.crossVectors(k, q.t).normalize();
      w.copy(s).multiplyScalar(Math.cos(dreh * f)).addScaledVector(k, Math.sin(dreh * f));
      for (const seite of [-1, 1]) {
        m.copy(q.p).addScaledVector(w, seite * breit * (1 - 0.72 * f * f)).toArray(P, o * 3);
        m.copy(k).addScaledVector(s, seite * 0.32 + dreh * 0.3).addScaledVector(q.t, 0.25 * f).normalize().toArray(NO, o * 3);
        q.t.toArray(T, o * 3);
        U[o * 2] = uv.getX(farbort); U[o * 2 + 1] = uv.getY(farbort);
        H.set([seite * 0.5 + 0.5, f, saat, tief], o * 4);
        for (let e = 0; e < 4; e++) { SI[o * 4 + e] = si.getComponent(ei[0]!, e); SW[o * 4 + e] = sw.getComponent(ei[0]!, e); }
        o++;
      }
      if (j < GLIEDER) nr.set([0, 1, 2, 2, 1, 3].map((e) => start + j * 2 + e), (b * GLIEDER + j) * 6);
    }
  }
  const aus = new BufferGeometry();
  aus.setAttribute('position', new BufferAttribute(P, 3));
  aus.setAttribute('normal', new BufferAttribute(NO, 3));
  aus.setAttribute('uv', new BufferAttribute(U, 2));
  aus.setAttribute('_zug', new BufferAttribute(T, 3));
  aus.setAttribute('_haar', new BufferAttribute(H, 4));
  aus.setAttribute('skinIndex', new BufferAttribute(SI, 4));
  aus.setAttribute('skinWeight', new BufferAttribute(SW, 4));
  aus.setIndex(new BufferAttribute(nr, 1));
  return aus;
}

/** Strähnen im Band: Wurzeln dunkel, Spitzen heller und dünner, dazu der Glanzstreifen quer zum Haar. */
export function haarMaterial(farbe: Texture): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ name: 'figur:haar', map: farbe, roughness: 0.82, metalness: 0, side: DoubleSide });
  m.alphaToCoverage = true;
  m.blending = CustomBlending;
  m.blendSrc = OneFactor;
  m.blendDst = ZeroFactor;
  m.blendSrcAlpha = ZeroFactor;
  m.blendDstAlpha = OneFactor;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 _haar; attribute vec3 _zug; varying vec4 vHaar; varying vec3 vZug;')
      .replace('#include <skinnormal_vertex>', /* glsl */ `#include <skinnormal_vertex>
        vHaar = _haar; vZug = _zug;
        #ifdef USE_SKINNING
          vZug = ( skinMatrix * vec4( vZug, 0.0 ) ).xyz;
        #endif
        vZug = ( modelViewMatrix * vec4( vZug, 0.0 ) ).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec4 vHaar; varying vec3 vZug; float haarTon;
        float haarH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        {
          float f = vHaar.y, x = vHaar.x * ${STRAEHNEN}.0 + 0.5 * f * sin( f * 5.0 + vHaar.z * 40.0 ), i = floor( x ), lang = 0.5 + 0.5 * haarH( vec2( i, vHaar.z * 91.0 ) );
          haarTon = haarH( vec2( i + 7.0, vHaar.z * 57.0 ) );
          float breit = 1.25 * sqrt( max( 0.0, 1.0 - f / lang ) ), px = max( 0.02, fwidth( vHaar.x ) * ${STRAEHNEN}.0 * 1.4 );
          float a = clamp( ( breit - abs( x - i - 0.5 ) * 2.0 ) / px + 0.5, 0.0, 1.0 );
          a = mix( a, min( breit, 1.0 ), smoothstep( 0.8, 2.0, px ) );
          a *= smoothstep( 0.0, 0.08, 0.5 - abs( vHaar.x - 0.5 ) + 0.06 * ( 1.0 - f ) );
          // Wurzeln setzen einzeln an, nicht als gerade Kante
          a *= smoothstep( 0.0, 0.05, f - 0.16 * haarH( vec2( i + 3.0, vHaar.z * 33.0 ) ) );
          if ( a < 0.12 ) discard;
          diffuseColor.a = a;
          diffuseColor.rgb *= mix( 0.5, 1.3, pow( f, 0.7 ) ) * ( 0.68 + 0.64 * haarTon ) * ( 0.74 + 0.5 * vHaar.z ) * mix( 0.62, 1.1, vHaar.w );
        }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
      .replace('#include <opaque_fragment>', /* glsl */ `
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 zug = normalize( normalize( vZug ) + normal * ( haarTon - 0.35 ) * 0.4 ), H = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) );
          float q = dot( zug, H ), g = sqrt( max( 0.0, 1.0 - q * q ) );
          outgoingLight += reflectedLight.directDiffuse * ( 0.9 * pow( g, 26.0 ) + vec3( 1.3 ) * pow( g, 110.0 ) ) * vHaar.w;
        }
        #endif
        outgoingLight += reflectedLight.indirectDiffuse * 0.6;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'figur:haar';
  return m;
}
