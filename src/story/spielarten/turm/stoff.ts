import { DataTexture, LinearFilter, MeshStandardMaterial, RGFormat } from 'three';

const RAUSCH = /* glsl */ `
float tWurf( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float tKorn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( tWurf( i ), tWurf( i + vec2( 1, 0 ) ), f.x ), mix( tWurf( i + vec2( 0, 1 ) ), tWurf( i + 1.0 ), f.x ), f.y ); }`;

/**
 * Hochhaus für den Dachflug: Fassade mit Bändern aus Beton, Rahmen und einzelnen beleuchteten Büros, oben Dachpappe mit Nähten und
 * Pfützen. Erwartet je Haus einen Quader (14,4 × 29,4 × 14,4) als InstancedMesh.
 */
export function hochhaus(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHaus; varying vec3 vArt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vArt = vec3( normal.y, fract( dot( instanceMatrix[ 3 ].xz, vec2( 0.137, 0.271 ) ) ) * 40.0, abs( normal.x ) * 7.0 + normal.z * 3.0 );
vHaus = normal.y > 0.5 ? position.xz : vec2( ( uv.x - 0.5 ) * 14.4, ( 1.0 - uv.y ) * 29.4 );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vHaus; varying vec3 vArt;${RAUSCH}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  float tRauh = 0.85; vec3 tLicht = vec3( 0.0 ), tTon;
  float tNah = 1.0 - smoothstep( 0.01, 0.06, length( fwidth( vHaus ) ) );
  if ( vArt.x > 0.5 ) {
    float bahn = abs( fract( vHaus.x / 1.44 + 0.5 ) - 0.5 ) * 1.44, naht = smoothstep( 0.03, 0.012, bahn );
    float fleck = tKorn( vHaus * 0.33 + vArt.y ) * 0.65 + tKorn( vHaus * 1.4 ) * 0.35;
    tTon = mix( vec3( 0.062, 0.071, 0.088 ), vec3( 0.135, 0.14, 0.15 ), fleck );
    tTon *= 0.72 + 0.56 * mix( 0.5, tKorn( vHaus * 42.0 ), tNah );
    tTon *= 0.88 + 0.24 * tWurf( vec2( floor( vHaus.x / 1.44 + 0.5 ), vArt.y ) );
    tTon *= 1.0 - 0.5 * naht;
    float pfuetze = smoothstep( 0.6, 0.67, tKorn( vHaus * 0.29 + vArt.y * 3.0 ) );
    tTon *= 1.0 - 0.45 * pfuetze; tRauh = mix( 0.9, 0.09, pfuetze );
  } else {
    // 1,93 m breite Achsen, 3,42 m hohe Geschosse
    vec2 zelle = vec2( floor( vHaus.x / 1.93 + 0.5 ), floor( ( vHaus.y - 0.3 ) / 3.42 ) );
    vec2 q = vec2( vHaus.x - zelle.x * 1.93, vHaus.y - 0.3 - zelle.y * 3.42 );
    float saum = 0.012 + length( fwidth( vHaus ) ) * 0.5;
    float glas = smoothstep( 0.84 + saum, 0.84 - saum, abs( q.x ) ) * smoothstep( 0.92 + saum, 0.92 - saum, abs( q.y - 1.72 ) ) * step( abs( zelle.x ), 3.5 );
    float rahmen = 1.0 - smoothstep( 0.78 + saum, 0.78 - saum, abs( q.x ) ) * smoothstep( 0.86 + saum, 0.86 - saum, abs( q.y - 1.72 ) ) * smoothstep( 0.02 - saum, 0.02 + saum, abs( q.x - 0.22 ) );
    float w = tWurf( zelle + vArt.yz * 3.7 ), v = tWurf( zelle * 1.7 + vArt.zy + 9.0 );
    float lauf = tKorn( vec2( vHaus.x * 2.6, vHaus.y * 0.22 ) + vArt.y );
    tTon = vec3( 0.2, 0.195, 0.19 ) * ( 0.55 + 0.5 * lauf + 0.25 * mix( 0.5, tKorn( vHaus * 19.0 ), tNah ) );
    tTon *= 1.0 - 0.4 * smoothstep( 0.08, 0.0, abs( abs( q.y - 1.71 ) - 1.68 ) );
    vec3 scheibe = mix( vec3( 0.012, 0.018, 0.03 ), vec3( 0.045, 0.06, 0.085 ), tKorn( vHaus * vec2( 0.4, 0.8 ) ) );
    if ( w > 0.52 ) {
      // Büro mit Deckenlicht, Rollo und den Umrissen der Möbel
      vec3 lampe = v < 0.68 ? vec3( 1.0, 0.68, 0.36 ) : vec3( 0.55, 0.78, 1.0 );
      float hell = 0.2 + 0.8 * fract( w * 17.0 ), hoch = ( q.y - 0.8 ) / 1.84;
      float rollo = step( hoch, fract( v * 13.0 ) * 0.55 );
      float moebel = step( 0.66 + 0.2 * tWurf( vec2( floor( q.x * 3.2 ), w * 90.0 ) ), hoch );
      tLicht = lampe * hell * ( 0.9 - 0.62 * hoch ) * ( 1.0 - 0.8 * moebel ) * mix( 1.0, 0.42 + 0.12 * step( 0.5, fract( q.y * 11.0 ) ), rollo );
      tLicht *= glas * ( 1.0 - rahmen );
    }
    tTon = mix( tTon, mix( scheibe, vec3( 0.05, 0.055, 0.062 ), rahmen ), glas );
    tRauh = mix( 0.88, mix( 0.08, 0.5, rahmen ), glas );
  }
  diffuseColor.rgb = tTon;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tRauh;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += tLicht * 0.62;');
  };
  m.customProgramCacheKey = () => 'auftrag:hochhaus';
  return m;
}

/**
 * Weiße Farbe auf der Glasfläche. Eine Maske (Rot: Farbe, Grün: gewischt) wird weich abgetastet, so läuft der Rand glatt statt in
 * Treppen. Erwartet uv von 0 bis 1 über die Maske.
 */
export function glasfarbe(breit: number, hoch: number) {
  const daten = new Uint8Array(breit * hoch * 2);
  const maske = new DataTexture(daten, breit, hoch, RGFormat);
  maske.magFilter = maske.minFilter = LinearFilter;
  maske.unpackAlignment = 1;
  const m = new MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.gMaske = { value: maske };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFeld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeld = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vFeld; uniform sampler2D gMaske;${RAUSCH}
const vec2 G_FELD = vec2( ${breit.toFixed(1)}, ${hoch.toFixed(1)} );
vec2 gLies( vec2 p ) {
  vec2 e = 0.8 / G_FELD, u = p / G_FELD;
  return 0.25 * ( texture2D( gMaske, u + e ).rg + texture2D( gMaske, u - e ).rg + texture2D( gMaske, u + vec2( e.x, - e.y ) ).rg + texture2D( gMaske, u + vec2( - e.x, e.y ) ).rg );
}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  vec2 gP = vFeld * G_FELD;
  vec2 gZug = gP + 0.35 * ( vec2( tKorn( gP * 1.3 ), tKorn( gP * 1.3 + 31.0 ) ) - 0.5 );
  vec2 gWert = gLies( gZug );
  float gRand = 0.02 + length( fwidth( gP ) ) * 0.4;
  // Rollenspuren: lange Bahnen, an wenigen Stellen dünner aufgetragen
  float gBahn = tKorn( vec2( gP.x * 0.55, gP.y * 7.0 ) ) * 0.6 + tKorn( vec2( gP.x * 1.3, gP.y * 19.0 ) ) * 0.4;
  float gFarbe = smoothstep( 0.44 - gRand, 0.44 + gRand, gWert.r );
  float gSeife = ( 1.0 - gFarbe ) * smoothstep( 0.2, 0.6, gWert.g );
  float gSchlier = smoothstep( 0.5, 0.8, tKorn( vec2( gP.x * 2.6 + gP.y * 0.8, gP.y * 0.5 ) ) );
  diffuseColor.rgb = mix( vec3( 0.05, 0.3, 0.42 ), vec3( 0.86, 0.84, 0.79 ) * ( 0.78 + 0.3 * gBahn ), gFarbe );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.88, 0.92 ), gSeife * gSchlier * 0.7 );
  diffuseColor.a = max( gFarbe * ( 0.93 + 0.07 * gBahn ), gSeife * ( 0.3 + 0.35 * gSchlier ) );
  if ( diffuseColor.a < 0.01 ) discard;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.06, 0.5 + 0.3 * gBahn, gFarbe );')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  {
    // Dicker Farbrand und feine Rillen der Rolle fangen das Licht
    vec2 g = vec2( gLies( gZug + vec2( 0.3, 0.0 ) ).r, gLies( gZug + vec2( 0.0, 0.3 ) ).r ) - gWert.r;
    float rille = tKorn( vec2( gP.x * 0.55, gP.y * 7.0 + 0.4 ) ) - tKorn( vec2( gP.x * 0.55, gP.y * 7.0 ) );
    normal = normalize( normal + mat3( viewMatrix ) * vec3( - g.x * 1.6, 0.0, - g.y * 1.6 - 0.25 * rille ) * gFarbe );
  }`);
  };
  m.customProgramCacheKey = () => `auftrag:glasfarbe:${breit}`;
  const weg = m.dispose.bind(m);
  m.dispose = () => { maske.dispose(); weg(); };
  return { stoff: m, daten, neu: () => { maske.needsUpdate = true; } };
}
