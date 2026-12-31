/**
 * src/look/wasser.ts: fallendes Wasser und Dunstschwaden (Ubud, Uluwatu). Beide sind durchsichtig, liegen nicht im Licht-Bake und
 * rechnen ihre Helligkeit aus dem Himmel der Bildwelt.
 */

import { CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type MeshStandardMaterial } from 'three';
import type { Kit, P3, Tint } from './kit';
import { LOOK, SKY_GLSL } from './shared';

/** Wasservorhang: uv in Metern (v läuft nach unten), Vertexfarbe r = Helligkeit, g = Dichte (0 am Rand, 1 in der Mitte). */
export function createFall(): MeshStandardMaterial {
  const m = new ShaderMaterial({
    name: 'look:fall', vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, uniforms: LOOK,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      varying vec2 vU;
      varying vec3 vC;
      varying vec3 vP;
      void main() {
        vU = uv;
        vC = color;
        vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vU;
      varying vec3 vC;
      varying vec3 vP;
      uniform sampler2D lookNoise;
      uniform float lookTime;
      ${SKY_GLSL}
      void main() {
        float t = lookTime;
        float a = texture2D( lookNoise, vec2( vU.x / 1.7, vU.y / 8.0 - t * 0.42 ) ).g;
        float b = texture2D( lookNoise, vec2( vU.x / 0.43 + 0.3, vU.y / 3.4 - t * 0.9 ) ).r;
        float c = texture2D( lookNoise, vec2( vU.x / 5.0, vU.y / 17.0 - t * 0.2 ) ).a;
        float n = a * 0.5 + b * 0.3 + c * 0.2;
        float d = smoothstep( 0.34, 0.62, n * 0.62 + vC.g * 0.42 - 0.08 );
        vec3 light = ( lookSkyHorizon * 0.62 + lookSunGlow * 0.3 ) * vC.r;
        vec3 col = mix( vec3( 0.42, 0.56, 0.56 ), vec3( 0.98 ), smoothstep( 0.4, 0.62, n ) ) * light;
        vec3 v = vP - cameraPosition;
        float dist = length( v ), f = exp( - ( lookFogDensity * lookFogDensity * dist * dist + 0.00045 * max( dist - 120.0, 0.0 ) ) );
        col = mix( lookHaze( v / max( dist, 1e-3 ) ), col, f );
        gl_FragColor = vec4( col * d, d );
      }`,
  });
  m.userData.look = true;
  return m as unknown as MeshStandardMaterial;
}

/** Dunstschwade: alle vier Ecken im Mittelpunkt, der Shader zieht sie zur Kamera hin auf. normal = Breite, Höhe; Farbe r = Deckkraft. */
export function createDunst(): MeshStandardMaterial {
  const m = new ShaderMaterial({
    name: 'look:dunst', vertexColors: true, transparent: true, depthWrite: false, uniforms: LOOK,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      varying vec2 vQ;
      varying vec3 vP;
      varying float vA;
      void main() {
        vQ = uv;
        vP = position;
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        // Nah an der Kamera verschwindet die Schwade, sonst laeuft man durch eine Wand.
        vA = color.r * smoothstep( 8.0, 30.0, - p.z );
        p.xy += uv * normal.xy;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      varying vec3 vP;
      varying float vA;
      uniform sampler2D lookNoise;
      uniform float lookTime;
      ${SKY_GLSL}
      void main() {
        float r = max( 0.0, 1.0 - dot( vQ, vQ ) );
        float n = texture2D( lookNoise, vQ * vec2( 0.31, 0.17 ) + vP.xz * 0.013 + vec2( lookTime * 0.004, 0.0 ) ).g;
        float a = vA * r * r * smoothstep( 0.25, 0.7, n * 0.7 + r * 0.35 );
        vec3 c = lookHaze( normalize( vP - cameraPosition ) ) * 1.04;
        gl_FragColor = vec4( c * a, a );
      }`,
  });
  m.userData.look = true;
  return m as unknown as MeshStandardMaterial;
}

export function dunst(k: Kit, x: number, y: number, z: number, w: number, h: number, strength: number): void {
  const p: P3 = [x, y, z];
  k.poly('dunst', [p, p, p, p], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [strength, 0, 0], { normal: [w / 2, h / 2, 0], shadow: false });
}

/** Wasserfall von oben a..b (Kante) h Meter hinunter; out = Richtung, in die der Strahl springt, throw = Weite unten. */
export function fall(k: Kit, a: P3, b: P3, h: number, out: readonly [number, number], throw_: number, light = 1): void {
  const n = Math.max(4, Math.ceil(h / 1.2)), m = 4, len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const P = (i: number, j: number): P3 => {
    const t = j / n, s = i / m, d = throw_ * Math.sqrt(t), sp = 1 + 0.12 * t;
    const u = 0.5 + (s - 0.5) * sp;
    return [a[0] + (b[0] - a[0]) * u + out[0] * d, a[1] - h * t, a[2] + (b[2] - a[2]) * u + out[1] * d];
  };
  const C = (i: number): Tint => [light, i === 0 || i === m ? 0 : 1, 0];
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
    const U = (q: number): number => (q / m) * len, V = (q: number): number => (q / n) * h;
    k.poly('fall', [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], [[U(i), V(j + 1)], [U(i + 1), V(j + 1)], [U(i + 1), V(j)], [U(i), V(j)]], '#ffffff', { normal: [0, 0, 1], tints: [C(i), C(i + 1), C(i + 1), C(i)], shadow: false });
  }
}

// --- Brandung ------------------------------------------------------------------------------------------------------------------------

/**
 * Lange Dünung, die am Riff bricht. Das Gitter liegt auf dem Meer (brandung()), der Vertexshader hebt die Kämme an und schiebt sie
 * zur Küste. Farbe r = Abstand zum Ufer in m / 200, g = Deckkraft am Gitterrand, uv = Meter längs und quer zum Ufer.
 */
export function createWelle(): MeshStandardMaterial {
  const WELLE = /* glsl */ `
    const float L = 30.0;
    // Kammhöhe, Phase und Bruchgrad an der Stelle (längs, Abstand)
    vec3 welle( vec2 q, float t ) {
      float bend = 13.0 * sin( q.x * 0.017 + 0.7 ) + 4.0 * sin( q.x * 0.049 + 2.0 );
      float p = ( q.y + bend + t * 3.3 ) / L, id = floor( p ), w = fract( p );
      float set = 0.62 + 0.38 * sin( id * 2.4 + 1.0 );
      float lang = smoothstep( 0.12, 0.88, 0.5 + 0.42 * sin( q.x * 0.043 + id * 1.9 ) + 0.3 * sin( q.x * 0.137 + id * 4.1 ) + 0.16 * sin( q.x * 0.41 + id * 2.7 ) );
      float a = set * mix( 0.12, 1.0, lang ) * smoothstep( 150.0, 78.0, q.y ) * smoothstep( 4.0, 40.0, q.y );
      float h = smoothstep( 0.0, 0.1, w ) * pow( 1.0 - smoothstep( 0.1, 0.95, w ), 1.7 );
      float bruch = smoothstep( 16.0, -14.0, q.y - 46.0 - 44.0 * ( lang - 0.5 ) - 8.0 * set );
      return vec3( a * h, w, bruch );
    }`;
  const m = new ShaderMaterial({
    name: 'look:welle', vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, uniforms: LOOK,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      uniform float lookTime;
      varying vec2 vU;
      varying vec3 vP;
      varying float vR;
      ${WELLE}
      void main() {
        vU = uv;
        vR = color.g;
        vec3 w = welle( uv, lookTime );
        vP = position + vec3( 0.0, w.x * 2.3 * color.g * ( 1.0 - 0.45 * w.z ), 0.0 );
        gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vU;
      varying vec3 vP;
      varying float vR;
      uniform sampler2D lookNoise;
      uniform float lookTime;
      uniform vec3 lookSeaShallow;
      ${SKY_GLSL}
      ${WELLE}
      void main() {
        vec3 w = welle( vU, lookTime );
        float d = w.y, amp = w.x;
        vec4 a = texture2D( lookNoise, vU / vec2( 9.0, 13.0 ) + vec2( 0.0, lookTime * 0.03 ) );
        vec4 b = texture2D( lookNoise, vU / 2.7 + vec2( 0.02, 0.05 ) * lookTime );
        float n = a.g * 0.55 + b.r * 0.45;
        // Vorderseite: durchleuchtetes Türkis, Rücken: Himmel
        float face = smoothstep( 0.0, 0.05, d ) * ( 1.0 - smoothstep( 0.085, 0.13, d ) );
        vec3 v = vP - cameraPosition;
        float dist = length( v );
        vec3 dir = v / max( dist, 1e-3 );
        vec3 water = mix( lookSea.rgb * 1.5 + lookSkyHorizon * 0.12, lookSeaShallow * 1.15 + lookSunGlow * 0.1, face );
        // Schaum: Lippe am Kamm, geschlossene Walze nach dem Bruch, dahinter zerfallende Bahnen
        float lip = smoothstep( 0.075, 0.1, d ) * ( 1.0 - smoothstep( 0.1, 0.16, d ) ) * smoothstep( 0.3, 0.75, amp * 1.3 + n * 0.25 );
        float roll = w.z * smoothstep( 0.0, 0.03, d + ( n - 0.5 ) * 0.05 ) * ( 1.0 - smoothstep( 0.1, 0.24, d + ( n - 0.5 ) * 0.12 ) );
        float trail = w.z * ( 1.0 - smoothstep( 0.15, 0.95, d ) ) * smoothstep( 0.47, 0.6, n + 0.1 * ( 1.0 - d ) );
        float foam = clamp( max( lip * ( 0.35 + 0.65 * w.z ), max( roll, trail * 0.8 ) ), 0.0, 1.0 ) * smoothstep( 0.03, 0.16, amp + w.z * 0.2 );
        vec3 light = lookSkyHorizon * 0.55 + lookSunGlow * 0.38;
        light = mix( light, vec3( dot( light, vec3( 0.3, 0.5, 0.2 ) ) * 1.08 ), 0.75 );
        vec3 col = mix( water, vec3( 0.86, 0.9, 0.9 ) * light * ( 0.62 + 0.5 * b.g ), foam );
        float alpha = vR * max( foam, smoothstep( 0.04, 0.3, amp ) * max( face, 0.55 * ( 1.0 - smoothstep( 0.1, 0.4, d ) ) ) );
        float f = exp( - ( lookFogDensity * lookFogDensity * dist * dist + 0.00045 * max( dist - 120.0, 0.0 ) ) );
        col = mix( lookSeaFar( dir ), col, f );
        gl_FragColor = vec4( col * alpha, alpha );
      }`,
  });
  m.userData.look = true;
  return m as unknown as MeshStandardMaterial;
}

/** Wellengitter vor einer geraden Küste: a..b längs des Ufers, out aufs Meer. Reihen laufen von draußen nach innen (Malerreihenfolge). */
export function brandung(k: Kit, a: P3, b: P3, out: readonly [number, number], reach = 150): void {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(len / 7), step = 1.5, rows = Math.ceil(reach / step);
  const P = (i: number, j: number): P3 => [a[0] + ((b[0] - a[0]) * i) / n + out[0] * j * step, a[1] + 0.05, a[2] + ((b[2] - a[2]) * i) / n + out[1] * j * step];
  const C = (i: number, j: number): Tint => [(j * step) / 200, Math.min(1, Math.min(i, n - i) / 3) * Math.min(1, (rows - j) / 8), 0];
  for (let j = rows - 1; j >= 1; j--) for (let i = 0; i < n; i++) {
    const U = (q: number): number => (q / n) * len;
    k.poly('welle', [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [[U(i), j * step], [U(i + 1), j * step], [U(i + 1), (j + 1) * step], [U(i), (j + 1) * step]], '#ffffff', { normal: [0, 1, 0], tints: [C(i, j), C(i + 1, j), C(i + 1, j + 1), C(i, j + 1)], shadow: false });
  }
}

/** Meer mit freier Küste: d(x, z) = Abstand zum Ufer in m (negativ an Land). Farbe wie sea(): Tiefe, Abstand. */
export function meer(k: Kit, xs: readonly number[], zs: readonly number[], y: number, d: (x: number, z: number) => number, slope: number): void {
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const c = [[xs[i]!, zs[j + 1]!], [xs[i + 1]!, zs[j + 1]!], [xs[i + 1]!, zs[j]!], [xs[i]!, zs[j]!]] as const, v = c.map(([x, z]) => d(x, z));
    if (v.every((e) => e < -6)) continue;
    k.poly('sea', c.map(([x, z]): P3 => [x, y, z]), c.map(([x, z]): [number, number] => [x, -z]), '#ffffff', { normal: [0, 1, 0], tints: v.map((e): Tint => [Math.max(0, e) * slope, Math.max(0, e), 0]), shadow: false });
  }
}

// --- Riesenwelle -----------------------------------------------------------------------------------------------------------------

/**
 * Befahrbare Riesenwelle: Farbe allein aus der Höhe über dem Meer und der Zeit. Unten tiefes Blaugrün, oben durchleuchtetes Türkis,
 * am Kamm Gischt. Schaumstreifen ziehen die Wand hinauf und laufen langsam seitwärts.
 */
export function createWoge(): MeshStandardMaterial {
  const m = new ShaderMaterial({
    name: 'look:woge', vertexColors: true, side: DoubleSide, uniforms: LOOK,
    vertexShader: /* glsl */ `
      varying vec3 vP;
      varying vec3 vN;
      void main() {
        vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        vN = normalize( mat3( modelMatrix ) * normal );
        gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      varying vec3 vN;
      uniform sampler2D lookNoise;
      uniform float lookTime;
      uniform vec3 lookSeaShallow;
      uniform vec2 lookFenster;
      ${SKY_GLSL}
      void main() {
        float h = clamp( vP.y / 6.5, 0.0, 1.15 ), t = lookTime;
        // Über dem Kamm (Wellentor): wieder durchscheinend statt reiner Schaum
        h = mix( h, 0.7, smoothstep( 7.4, 8.6, vP.y ) );
        // Bahnen laufen schräg die Wand hinauf und schlingern, damit nichts wie ein Strichmuster aussieht
        float along = vP.x + vP.z * 0.6;
        along += ( texture2D( lookNoise, vec2( along / 53.0, vP.y * 0.045 + t * 0.012 ) ).r - 0.5 ) * 4.5 + vP.y * ( 1.5 * texture2D( lookNoise, vec2( along / 67.0 + 0.37, 0.21 ) ).b - 0.2 );
        vec3 v = vP - cameraPosition;
        float dist = length( v );
        vec3 dir = v / max( dist, 1e-3 );
        vec3 n = normalize( vN );
        if ( dot( n, dir ) > 0.0 ) n = - n;
        // Streifen: schmal entlang der Welle, lang den Hang hinauf; oben schneller
        float steig = vP.y * 0.16 - t * ( 0.32 + 0.2 * h );
        vec4 a = texture2D( lookNoise, vec2( along / 6.5 + t * 0.05, steig ) );
        vec4 b = texture2D( lookNoise, vec2( along / 2.1 + t * 0.09, steig * 2.3 + 0.4 ) );
        vec4 c = texture2D( lookNoise, vec2( along / 31.0 + t * 0.02, vP.y * 0.05 - t * 0.04 ) );
        float r = a.g * 0.55 + b.r * 0.45;
        // Flacher Auslauf am Fuß: eigenes Muster in der Ebene, sonst zögen sich lange Striche
        // (gedreht und langsam verzogen: Am schmalen Fuß stünde sonst alle paar Meter derselbe Schaumfleck)
        vec2 eo = mat2( 0.81, 0.59, - 0.59, 0.81 ) * vP.xz + ( c.rb - 0.5 ) * 8.0;
        float eben = texture2D( lookNoise, eo / vec2( 8.3, 5.2 ) + vec2( t * 0.012, - t * 0.035 ) ).g * 0.55 + texture2D( lookNoise, eo / vec2( 2.9, 2.1 ) + vec2( - t * 0.02, - t * 0.05 ) ).r * 0.45;
        n = normalize( n + vec3( ( b.r - 0.5 ) * 0.5, ( a.r - 0.5 ) * 0.3, ( b.g - 0.5 ) * 0.5 ) );
        // Kleine Kräuselung quer zur Wand, darauf bricht sich der Himmel in kurze Glanzstücke
        float nah = exp( - dist / 70.0 );
        vec2 kr = texture2D( lookNoise, vec2( along / 1.15 - t * 0.12, vP.y * 1.05 - t * 0.55 ) ).rg - 0.5, kr2 = texture2D( lookNoise, vec2( along / 0.37 + t * 0.2, vP.y * 2.9 - t * 1.1 ) ).gb - 0.5;
        n = normalize( n + vec3( kr.x * 0.7 + kr2.x * 0.4 * nah, kr.y * 0.7 + kr2.y * 0.4 * nah, kr.y * 0.4 ) );
        // Tiefer Bauch, durchleuchtetes Band unter dem Kamm, Eigenschatten der überhängenden Lippe
        vec3 tief = lookSea.rgb * 0.46, hell = mix( lookSeaShallow, vec3( dot( lookSeaShallow, vec3( 0.3, 0.55, 0.15 ) ) ), 0.22 );
        // Nachts trägt der Mond die Wand: Bauch blaugrün statt schwarz, der Kamm durchleuchtet, Gischt grau statt weiß
        float nacht = smoothstep( 1.0, 1.15, lookFenster.y );
        tief += nacht * vec3( 0.006, 0.022, 0.030 ); hell += nacht * vec3( 0.004, 0.045, 0.058 );
        float durch = smoothstep( 0.3, 0.86, h + ( c.g - 0.5 ) * 0.3 ) * ( 0.55 + 0.6 * c.g );
        vec3 col = mix( tief, hell * 0.86, durch ) * ( 0.8 + 0.5 * a.b );
        col += lookSunGlow * 0.13 * smoothstep( 0.5, 0.85, h ) * ( 0.3 + 0.9 * c.r );
        // Die Welle bricht nicht überall zugleich: Abschnitte von 8 bis 20 m, in denen der Kamm schon als Schaum herunterstürzt, dazwischen glatte Wand
        float lauf = vP.x + vP.z * 0.6 + 3.0 * sin( t * 0.23 + vP.x * 0.03 );
        float bruch = smoothstep( 0.05, 0.5, 0.6 * sin( lauf * 0.157 + 0.6 ) + 0.6 * sin( lauf * 0.089 + 2.1 ) + ( c.r - 0.5 ) * 0.7 );
        col *= 1.0 - 0.16 * bruch * smoothstep( 0.74, 0.9, h ) * ( 1.0 - smoothstep( 0.92, 1.02, h ) );
        // Himmel und Sonne auf der glatten Haut
        float fres = pow( 1.0 - clamp( dot( n, - dir ), 0.0, 1.0 ), 4.0 );
        vec3 ref = reflect( dir, n );
        ref.y = abs( ref.y );
        col = mix( col, lookSky( normalize( ref ) ), 0.1 + 0.68 * fres + 0.16 * smoothstep( 45.0, 130.0, dist ) );
        col += lookSunGlow * pow( max( dot( normalize( ref ), lookSunDir ), 0.0 ), 90.0 ) * 1.6;
        // Schaum: Kamm mit ausgefranster Unterkante, Bahnen in der Wand, Brodeln am Fuß
        float kamm = smoothstep( mix( 0.99, 0.8, bruch ), mix( 1.16, 0.97, bruch ), h + ( r - 0.5 ) * 0.34 + ( c.r - 0.5 ) * 0.42 );
        // Sturzschaum: hängt in Zungen unterschiedlich weit herunter, unten zerrissen
        float gruppe = texture2D( lookNoise, vec2( along / 9.7 + t * 0.03, 0.63 ) ).g - 0.5;
        float zunge = 0.72 - 0.42 * bruch * ( 0.45 + 0.9 * c.g ) + ( a.r - 0.5 ) * 0.3 - gruppe * 0.55;
        kamm = max( kamm, bruch * smoothstep( zunge - 0.05, zunge + 0.2, h + ( r - 0.5 ) * 0.3 ) * ( 0.5 + 0.5 * smoothstep( 0.38, 0.6, b.a * 0.5 + r * 0.5 ) ) );
        float stueck = smoothstep( 0.36, 0.6, texture2D( lookNoise, vec2( along / 17.0 - t * 0.03, vP.y * 0.13 - t * 0.21 ) ).g );
        // Schaumnetz: Stege zwischen dunklen Augen, in Streifen gezogen und immer wieder aufgerissen
        vec2 sq = vec2( along / 2.9 + ( a.r - 0.5 ) * 0.5, vP.y * 0.21 - t * 0.17 );
        float s1 = texture2D( lookNoise, sq ).g, s2 = texture2D( lookNoise, sq * 2.7 + 0.31 ).r, s3 = texture2D( lookNoise, sq * 7.3 + 0.7 ).a;
        float steg = 1.0 - smoothstep( 0.0, 0.075, abs( s1 * 0.62 + s2 * 0.38 - 0.5 ) ), fein = smoothstep( 0.32, 0.62, s3 * 0.6 + b.a * 0.5 );
        float bahn = max( steg * fein * 0.72, smoothstep( 0.62, 0.8, r + 0.12 * c.g - 0.05 ) * fein * 0.6 ) * smoothstep( 0.05, 0.36, h ) * ( 0.1 + 0.75 * stueck );
        // Aus der Ferne verschwimmen die Schaumstreifen zu Wasser, sonst wirkt die Wand wie gemalt
        bahn *= mix( 0.2, 1.3, bruch ) * mix( 1.0, 0.12, smoothstep( 40.0, 110.0, dist ) );
        float fuss = smoothstep( 0.17, 0.01, h - ( eben - 0.4 ) * 0.2 ) * smoothstep( 0.45, 0.6, eben + ( c.b - 0.5 ) * 0.16 ) * mix( 0.45, 0.9, bruch );
        float foam = clamp( max( kamm, max( bahn, fuss ) ), 0.0, 1.0 );
        vec3 light = mix( lookSkyHorizon * 0.55 + lookSunGlow * 0.38, vec3( 0.86 ), 0.35 * ( 1.0 - 0.55 * nacht ) );
        // Gischt ist keine Fläche: Blasen, Löcher und Schatten im Kleinen
        float blasen = texture2D( lookNoise, vec2( along / 0.62, vP.y * 1.9 - t * 0.5 ) ).a * 0.6 + texture2D( lookNoise, vec2( along / 0.23, vP.y * 4.6 - t * 0.8 ) ).r * 0.4;
        foam *= 0.72 + 0.28 * smoothstep( 0.35, 0.6, blasen );
        col = mix( col, vec3( 0.93, 0.965, 0.96 ) * light * ( 0.62 + 0.26 * b.g + 0.34 * ( blasen - 0.3 ) ), foam );
        float f = exp( - ( lookFogDensity * lookFogDensity * dist * dist + 0.00045 * max( dist - 120.0, 0.0 ) ) );
        col = mix( lookSeaFar( dir ), col, f );
        gl_FragColor = vec4( col, 1.0 );
      }`,
  });
  m.userData.look = true;
  return m as unknown as MeshStandardMaterial;
}
