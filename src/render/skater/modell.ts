/**
 * src/render/skater/modell.ts: Das sichtbare Modell der Spielfigur. Zwei Netze (Stoff, Haut mit Haar und Augen) aus
 * public/figur/figur.glb am eigenen Skelett. Bis die Datei da ist, und in Umgebungen ohne Bilddaten, steht an denselben
 * Knochen eine einfache Figur aus Kapseln.
 */

import { LOOK } from '../../look/shared';
import {
  Bone, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CustomBlending, DoubleSide, type IUniform, Matrix4, MeshStandardMaterial, NoColorSpace, Object3D,
  OneFactor, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, ZeroFactor,
} from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GELENKE, KNOCHEN, type Knochen } from './masse';
import type { Skelett } from './loeser';
import { haarMaterial, haarNetz } from './haar';
import { runde } from './rund';
import { holeBild, holePuffer } from '../holen';

const pfad = (): string => `${import.meta.env?.BASE_URL ?? './'}figur/`;

interface Daten {
  readonly stoff: BufferGeometry;
  readonly haut: BufferGeometry;
  /** Knochennamen in der Reihenfolge der Hautgewichte. */
  readonly namen: readonly string[];
  readonly tex: Readonly<Record<string, Texture>>;
}

export const holeGltf = async (url: string): Promise<GLTF> => new GLTFLoader().parseAsync(await holePuffer(url), '');

let laden: Promise<Daten> | null = null;
/** Einmal je Seite laden; alle Ansichten teilen Netz und Bilder. */
export function ladeFigur(): Promise<Daten> | null {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return null;
  laden ??= (async () => {
    const basis = pfad();
    const bild = async (n: string, srgb: boolean): Promise<[string, Texture]> => {
      const t = new Texture(await holeBild(`${basis}${n}.webp`));
      t.needsUpdate = true;
      t.flipY = false;
      t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
      t.anisotropy = 8;
      return [n, t];
    };
    const [gltf, ...paare] = await Promise.all([
      holeGltf(`${basis}figur.glb`),
      bild('stoff_farbe', true), bild('stoff_normal', false), bild('stoff_normal_hocke', false), bild('stoff_orm', false),
      bild('haut_farbe', true), bild('haut_normal', false), bild('haut_orm', false),
    ]);
    const netz = (n: string): SkinnedMesh => {
      const o = gltf.scene.getObjectByName(n);
      if (!(o instanceof SkinnedMesh)) throw new Error(`Figur: Netz ${n} fehlt`);
      return o;
    };
    const stoff = netz('stoff');
    const haut = netz('haut');
    return { stoff: runde(runde(stoff.geometry, 2), 1), haut: haut.geometry, namen: stoff.skeleton.bones.map((b) => b.name), tex: Object.fromEntries(paare) };
  })();
  return laden;
}

/** Der Umschlag stand wie ein Reif vom Arm ab: Zum Saum hin liegt der Ärmel enger an, unten hängt er etwas durch. */
const AERMEL = /* glsl */ `if ( _teil > 1.5 && _teil < 2.5 ) {
  vec3 q = vec3( abs( position.x ), position.yz ) - vec3( 0.2029, 1.4358, -0.019 ), d = vec3( 0.6564, -0.7544, 0.0015 );
  float t = dot( q, d ) / 0.2613;
  vec3 r = q - d * t * 0.2613;
  if ( abs( position.x ) > 0.21 && t > 0.3 && length( r ) < 0.13 ) { r *= - smoothstep( 0.4, 0.95, t ) * mix( 0.27, 0.16, smoothstep( 0.2, 0.9, - r.y / max( length( r ), 0.001 ) ) ); r.x *= sign( position.x ); transformed += r; }
}`;

/** Hosenfalten: zweite Normalkarte je Seite nach Beugung einblenden, dazu Flaum am streifenden Licht. */
function stoffMaterial(d: Daten, uHocke: IUniform<Vector2>, uMuster: IUniform<number>, kleid: string | null): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    name: 'figur:stoff', map: d.tex.stoff_farbe as Texture, normalMap: d.tex.stoff_normal as Texture, aoMap: d.tex.stoff_orm as Texture, roughnessMap: d.tex.stoff_orm as Texture,
    roughness: 1, metalness: 0, normalScale: new Vector2(1.05, 1.05), aoMapIntensity: 1, side: DoubleSide,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHocke = uHocke;
    sh.uniforms.uMuster = uMuster;
    sh.uniforms.lookSunDir = LOOK.lookSunDir;
    sh.uniforms.lookFenster = LOOK.lookFenster;
    sh.uniforms.tKorn = LOOK.lookNoise;
    sh.uniforms.tHocke = { value: d.tex.stoff_normal_hocke };
    if (kleid) sh.uniforms.uKleid = { value: new Color(kleid) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _teil; uniform vec2 uHocke; varying float vHocke; varying vec3 vRuhe; varying float vTeilF; varying vec3 vRuheN;')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          // Hose und Unterhemd liegen unter dem Hemd, die Ferse unter dem Hosensaum: nur ihre Tiefe rückt nach hinten, damit nichts durchsticht.
          float tief = _teil < 1.5 ? 0.10 * smoothstep( mix( 0.80, 0.70, vHocke ), mix( 0.90, 0.82, vHocke ), position.y ) : ( _teil < 2.5 ? 0.0 : _teil < 3.5 ? 0.022 : 0.085 * smoothstep( 0.026, 0.038, position.y ) );
          vec4 hp = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, tief, 0.0 ) );
          gl_Position.z = hp.z / hp.w * gl_Position.w;
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${AERMEL}\nvRuhe = position; vRuheN = normal; vTeilF = _teil; vHocke = mix( uHocke.x, uHocke.y, smoothstep( -0.05, 0.05, position.x ) );`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
uniform sampler2D tHocke, tKorn; uniform vec3 lookSunDir; uniform vec2 lookFenster; uniform float uMuster; varying float vHocke; varying vec3 vRuhe; varying float vTeilF; varying vec3 vRuheN; float lkGarn, lkFalte;
        // Weiches Rauschen aus einer groben Stufe der Körnung: lange Züge ohne Grieß
        float zug( vec2 q ) { const float n = 16.0; vec2 u = q * n + 0.5, i = floor( u ), f = u - i; f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); return textureLod( tKorn, ( i + f - 0.5 ) / n, log2( float( textureSize( tKorn, 0 ).x ) / n ) ).r; }
        // Runder Faltenrücken: Eine scharfe Kante im Rauschen lag wie eine helle Ader auf dem Stoff
        float ruecken( float a, float eng ) { a -= 0.5; return exp( - a * a * eng ); }
        // Schnitt am Rücken. Hemd: Die Schulterpasse liegt doppelt, darunter springt eine Quetschfalte auf. x = Höhe in Metern, y = Abstand zur nächsten Naht
        vec2 naht( vec3 p ) {
          if ( abs( vTeilF - 2.0 ) > 0.5 || vRuheN.z > - 0.12 || abs( p.x ) > 0.2 ) return vec2( 0.0, 1.0 );
          float l = p.y - ( 1.325 - 0.35 * p.x * p.x ), px = abs( p.x ), auf = smoothstep( 0.94, 1.27, p.y );
          return vec2( 0.0022 * smoothstep( - 0.002, 0.002, l ) + 0.0036 * auf * step( l, 0.0 ) * smoothstep( 0.021, 0.014, px ), min( abs( l ), l < 0.0 ? abs( px - 0.0185 ) + 0.05 * ( 1.0 - auf ) : 1.0 ) );
        }
        // Falten in Metern Höhe: am Hemd schräg von der Achsel zur Taille gezogen, an der Hose quer um Knie, Schritt und Saum gestaucht
        float knitter( vec3 p ) {
          float hose = step( vTeilF, 1.5 ), u = p.x * 0.9 + p.z * 1.15, r = 0.0, ort;
          if ( hose > 0.5 ) {
            float quer = max( smoothstep( 0.2, 0.06, abs( p.y - 0.5 ) ), max( smoothstep( 0.15, 0.04, abs( p.y - 0.88 ) ), smoothstep( 0.26, 0.1, p.y ) ) );
            float a = zug( vec2( u * 0.4 + 0.1, p.y * 1.5 + abs( p.x ) * 0.7 ) * 1.05 ), b = zug( vec2( u * 1.3, p.y * 0.32 ) * 0.9 + 0.37 );
            r = mix( 0.45 * ruecken( b, 34.0 ), 0.8 * ruecken( a, 13.0 ), 0.25 + 0.75 * quer ); ort = 0.5 + 0.5 * quer;
          } else {
            float s = p.x < 0.0 ? -1.0 : 1.0, a = zug( vec2( ( p.x * s + p.z * 0.4 ) * 0.5 + p.y * 0.42, p.y * 1.0 - ( p.x * s ) * 1.5 ) * 1.1 ), b = zug( vec2( u * 1.5 + p.y * 0.2, p.y * 0.36 ) + 0.61 );
            r = 1.0 - ( 1.0 - ruecken( a, 26.0 ) ) * ( 1.0 - 0.6 * ruecken( b, 34.0 ) ); r *= smoothstep( 0.0, 0.05, abs( p.x ) ); ort = 0.55 + 0.45 * smoothstep( 1.3, 1.02, p.y );
          }
          return ( hose > 0.5 ? 0.0115 : 0.0072 ) * r * ort * step( vTeilF, 3.5 ) + naht( p ).x;
        }`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        {
          // Getragener Stoff: unregelmäßiges Garn, von Sonne und Waschen ausgeblichen, blanke Knie, Staub am Saum. In der Ferne läuft das Garn aus.
          vec2 su = vMapUv; float weg = length( fwidth( su ) );
          float g1 = texture2D( tKorn, su * vec2( 74.0, 9.0 ) ).r + texture2D( tKorn, su.yx * vec2( 74.0, 9.0 ) + 0.4 ).g - 1.0;
          lkGarn = g1 * ( 1.0 - smoothstep( 0.0006, 0.0022, weg ) );
          // Gröbere Noppen und Köperzüge tragen den Stoff bis in die Spielkamera, wo das feine Garn schon ausgelaufen ist
          // (kaum gestreckt und an der Hose schwach: lange Züge lasen sich wie Fell)
          float noppen = ( texture2D( tKorn, vec2( su.x + su.y * 0.6, su.y - su.x * 0.6 ) * vec2( 52.0, 27.0 ) ).a - 0.5 ) * ( 1.0 - smoothstep( 0.002, 0.007, weg ) );
          lkGarn += noppen * mix( 0.75, 0.2, step( vTeilF, 1.5 ) );
          float wolke = texture2D( tKorn, su * 2.3 ).g * 0.6 + texture2D( tKorn, su * 7.1 + 0.2 ).b * 0.4 - 0.5;
          float hose = step( vTeilF, 1.5 ), oben = smoothstep( 0.1, 0.9, vRuheN.y );
          float knie = hose * smoothstep( 0.13, 0.03, abs( vRuhe.y - 0.5 ) ) * smoothstep( 0.0, 0.8, vRuheN.z );
          // Nur ein Hauch Waschspuren: Hell und Dunkel machen die Falten, nicht aufgemalte Wolken
          diffuseColor.rgb *= ( 1.0 + 0.5 * lkGarn + 0.06 * wolke ) * mix( 1.0, max( texture2D( aoMap, vMapUv ).r, texture2D( aoMap, vMapUv, 3.0 + hose ).r ), mix( 0.35, 0.68, hose ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), 0.16 * hose );
          // Nähte sind eingezogener Stoff, kein schwarzer Strich
          diffuseColor.rgb *= 1.0 + 0.95 * hose * ( 1.0 - smoothstep( 0.02, 0.13, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) );
          // Schuhe: Schmutz auf der hellen Sohle und in den Kanten
          if ( vTeilF > 3.5 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.54, 0.5, 0.43 ) * ( 0.9 + 0.9 * wolke ), smoothstep( 0.35, 0.7, min( diffuseColor.g, diffuseColor.b ) ) );
          // Leinenkappe vom Griffband angerauht, stumpfer und heller an der Spitze
          if ( vTeilF > 3.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.22, 0.075, 0.045 ), 0.55 * smoothstep( 0.05, 0.4, wolke + 0.28 * oben + 0.1 ) * smoothstep( 0.03, 0.12, diffuseColor.r - diffuseColor.g ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.012, max( 0.35 * oben * ( 1.0 - hose ), knie ) * ( 0.6 + 0.3 * wolke ) );
          {
            // Naht als schmaler Schatten, daneben die Steppstiche; in der Ferne bleibt nur der Schatten
            vec2 na = naht( vRuhe ); float br = max( 0.0022, length( fwidth( vRuhe ) ) * 0.8 );
            diffuseColor.rgb *= 1.0 - 0.6 * min( 1.0, 0.0034 / br ) * ( 1.0 - smoothstep( br * 0.4, br * 1.5, na.y ) );
            float st = ( 1.0 - smoothstep( 0.0007, 0.0014, abs( na.y - 0.0065 ) ) ) * step( 0.4, fract( ( vRuhe.x + vRuhe.y ) * 260.0 ) );
            diffuseColor.rgb *= 1.0 + 0.55 * st * ( 1.0 - smoothstep( 0.0008, 0.002, br * 0.6 ) );
          }
          // Das Hemd bleibt auch im Gegenlicht als Farbe lesbar
          diffuseColor.rgb *= 1.0 + 0.3 * step( 1.5, vTeilF ) * step( vTeilF, 2.5 );
          // Der Saum liegt im eigenen Schatten: etwas mehr Farbe, damit er nicht schwarz abreißt
          if ( vTeilF > 1.5 && vTeilF < 2.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.75 + vec3( 0.006, 0.016, 0.019 ), smoothstep( 1.08, 0.9, vRuhe.y ) );
          float saum = hose * ( 1.0 - smoothstep( 0.06, 0.3, vRuhe.y + wolke * 0.24 ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.17, 0.135, 0.095 ), 0.5 * saum );
          // Unter dem Hemdsaum liegt der Bund im Schatten
          diffuseColor.rgb *= 1.0 - 0.34 * hose * smoothstep( 0.84, 0.97, vRuhe.y );
        }
        if ( uMuster > 0.5 ) {
          // Verkleidung (kostuem.ts): Falten bleiben als Helligkeit stehen. 1 = Clown, links rot, rechts gelb, mit Punkten. 2 = Disco, silbern mit Pailletten.
          float falte = clamp( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) * 2.6 + 0.45, 0.55, 1.15 );
          if ( uMuster < 1.5 ) {
            bool links = vRuhe.x < 0.0;
            vec2 pk = fract( vec2( atan( vRuhe.z, abs( vRuhe.x ) ) * 1.6, vRuhe.y * 8.0 ) + vec2( step( 0.5, fract( vRuhe.y * 4.0 ) ) * 0.5, 0.0 ) ) - 0.5;
            float punkt = 1.0 - smoothstep( 0.24, 0.29, length( pk ) );
            diffuseColor.rgb = mix( links ? vec3( 0.86, 0.05, 0.09 ) : vec3( 1.0, 0.72, 0.03 ), links ? vec3( 1.0, 0.92, 0.75 ) : vec3( 0.05, 0.24, 0.85 ), punkt ) * falte;
          } else {
            vec3 zelle = floor( vRuhe * 70.0 );
            float funkel = fract( sin( dot( zelle, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 );
            diffuseColor.rgb = mix( vec3( 0.48, 0.42, 0.72 ), vec3( 1.0, 0.98, 1.0 ), funkel * funkel ) * falte;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( vTeilF < 3.5 ) roughnessFactor = max( roughnessFactor, 0.93 );')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 mapN = mix( texture2D( normalMap, vNormalMapUv ).xyz, texture2D( tHocke, vNormalMapUv ).xyz, clamp( vHocke, 0.0, 1.0 ) ) * 2.0 - 1.0;
        mapN.xy = mapN.xy * normalScale * mix( 0.8, 1.0, step( vTeilF, 1.5 ) ) + lkGarn * 0.7;
        normal = normalize( tbn * mapN );
        {
          vec3 px = dFdx( vRuhe ), py = dFdy( vRuhe ), sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
          float h0 = knitter( vRuhe ), hx = knitter( vRuhe + px ) - h0, hy = knitter( vRuhe + py ) - h0;
          lkFalte = step( vTeilF, 3.5 ) * h0 / ( vTeilF < 1.5 ? 0.0115 : 0.0072 );
          vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 );
          normal = normalize( abs( det ) * normal - sign( det ) * ( hx * r1 + hy * r2 ) * ( vTeilF < 1.5 ? 0.82 : 0.95 ) );
          // In tiefen Falten kippt die gestörte Normale vom Betrachter weg und das Randlicht zeichnet dort einen hellen Keil
          vec3 zu = normalize( vViewPosition ); float nv = dot( normal, zu );
          normal = normalize( normal + zu * max( 0.0, 0.16 - nv ) );
        }`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        {
          // In den Tälern zwischen den Falten bleibt das Licht hängen, die Grate fangen es
          // Baumwolle glänzt nicht: der Schimmer an Knien und Kanten ließ die Hose wie Leder aussehen
          if ( vTeilF < 3.5 ) outgoingLight = max( outgoingLight - ( reflectedLight.directSpecular + reflectedLight.indirectSpecular ), vec3( 0.0 ) );
          if ( vTeilF < 3.5 ) outgoingLight *= mix( 0.8, 1.07, smoothstep( 0.02, 0.8, lkFalte ) );
          // Das Hemd fällt auch im eigenen Schatten nie ins Schwarze: ein Rest Himmelslicht bleibt in der Farbe des Stoffs
          if ( vTeilF > 1.5 && vTeilF < 2.5 ) { vec3 rest = ( diffuseColor.rgb + 0.012 ) * mix( 0.3, 0.17, smoothstep( 1.0, 1.15, lookFenster.y ) ) * mix( 0.72, 1.12, smoothstep( 0.05, 0.85, lkFalte ) ); outgoingLight = 1.14 * sqrt( outgoingLight * outgoingLight + rest * rest ); }
          // Flaum: Baumwolle hellt am Rand im Licht der Umgebung leicht auf.
          float fz = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 3.5 );
          outgoingLight += diffuseColor.rgb * reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.04 ) ) * fz * 0.1;
          // Führungslicht wie im Film: Im Schatten hebt sich der Fahrer vom Boden ab, in der Sonne fällt es nicht auf.
          // Nachts und im tiefen Schatten bleibt es klein, sonst leuchtet er heller als der Boden.
          float um = dot( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.04 ) ), vec3( 0.3, 0.55, 0.15 ) );
          outgoingLight += reflectedLight.indirectDiffuse * ( 0.46 + 0.8 * fz ) * smoothstep( 0.035, 0.17, um ) * mix( 0.25, 1.0, smoothstep( 0.24, 0.35, lookSunDir.y ) ) * mix( 1.0, 0.4, smoothstep( 1.0, 1.15, lookFenster.y ) );
          // Nachts zwischen den Laternen: ein Hauch Mondlicht von oben, damit der Fahrer nie im Boden verschwindet
          outgoingLight += diffuseColor.rgb * vec3( 0.085, 0.105, 0.15 ) * smoothstep( 1.0, 1.15, lookFenster.y ) * ( 0.45 + 0.55 * smoothstep( -0.3, 0.9, vRuheN.y ) + fz ) * ( 1.0 - smoothstep( 0.06, 0.25, um ) );
        }
        #include <opaque_fragment>`);
  };
  if (kleid) {
    // Hemd (Teil 2) in der Farbe der Crew: Falten und Nähte bleiben als Helligkeit stehen.
    const grund = m.onBeforeCompile;
    m.onBeforeCompile = (sh, gl) => {
      grund.call(m, sh, gl);
      sh.vertexShader = sh.vertexShader.replace('varying float vHocke;', 'varying float vHocke; varying float vTeil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeil = _teil;');
      sh.fragmentShader = sh.fragmentShader.replace('varying float vHocke;', 'varying float vHocke; varying float vTeil; uniform vec3 uKleid;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float hemd = 1.0 - smoothstep( 0.3, 0.5, abs( vTeil - 2.0 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uKleid * clamp( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) * 12.0, 0.35, 1.15 ), hemd ); }');
    };
  }
  m.customProgramCacheKey = () => (kleid ? 'figur:stoff:kleid' : 'figur:stoff');
  return m;
}

function hautMaterial(d: Daten): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    name: 'figur:haut', map: d.tex.haut_farbe as Texture, normalMap: d.tex.haut_normal as Texture, aoMap: d.tex.haut_orm as Texture, roughnessMap: d.tex.haut_orm as Texture,
    roughness: 1, metalness: 0, side: DoubleSide, alphaTest: 0.42,
  });
  // Haarränder über MSAA; im Puffer bleibt Alpha 1.
  m.alphaToCoverage = true;
  m.blending = CustomBlending;
  m.blendSrc = OneFactor;
  m.blendDst = ZeroFactor;
  m.blendSrcAlpha = ZeroFactor;
  m.blendDstAlpha = OneFactor;
  m.onBeforeCompile = (sh) => {
    // Echte Haut ist nie einfarbig: durchblutete und blasse Stellen, Sommersprossen, Poren, Härchen am Arm, mal matt, mal leicht glänzend
    sh.uniforms.tKorn = LOOK.lookNoise;
    sh.uniforms.lookFenster = LOOK.lookFenster;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tKorn; uniform vec2 lookFenster; vec2 lkPore;')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
      {
        vec2 hu = vMapUv; float fern = 1.0 - smoothstep( 0.0008, 0.0035, length( fwidth( hu ) ) );
        vec4 g1 = texture2D( tKorn, hu * 5.0 ), g2 = texture2D( tKorn, hu * 19.0 + 0.3 ), g3 = texture2D( tKorn, hu * vec2( 95.0, 60.0 ) );
        diffuseColor.rgb *= mix( vec3( 1.09, 0.87, 0.82 ), vec3( 0.97, 1.05, 1.04 ), smoothstep( 0.35, 0.65, g1.g * 0.6 + g2.r * 0.4 ) );
        diffuseColor.rgb *= 1.0 - 0.07 * fern * smoothstep( 0.68, 0.8, g2.b ) * vec3( 0.6, 1.0, 1.1 );
        diffuseColor.rgb *= 1.0 + ( g3.r - 0.5 ) * 0.12 * fern;
        // Haut ist blasser, als die Vorlage gemalt ist
        diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), diffuseColor.rgb, 0.8 ) * 0.93;
        // Poren fein, darüber Sehnen und Adern als flaches Relief
        lkPore = ( g3.gb - 0.5 ) * 0.3 * fern + ( texture2D( tKorn, hu * vec2( 13.0, 4.0 ) ).rg - 0.5 ) * 0.24;
      }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize( normal + tbn * vec3( lkPore, 0.0 ) );');
    // Unter dem Haar liegt eine dunkle, matte Kappe: Zwischen den Strähnen blitzt keine helle Haut durch
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
      #ifdef HAARKAPPE
      { float kappe = smoothstep( 0.2, 0.6, texture2D( roughnessMap, vRoughnessMapUv ).b ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.028, 0.016, 0.01 ), kappe * 0.85 ); roughnessFactor = mix( roughnessFactor, 0.95, kappe ); }
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      {
        // Haut streut Licht: Schattenseiten werden wärmer statt grau. Haar (Maske in Blau) bleibt außen vor.
        float hr = texture2D( roughnessMap, vRoughnessMapUv ).b;
        float hell = dot( reflectedLight.directDiffuse, vec3( 0.333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.333 ) ), 0.02 );
        outgoingLight += diffuseColor.rgb * vec3( 0.09, 0.03, 0.018 ) * reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.05 ) ) * ( 1.0 - hr ) * ( 1.0 - smoothstep( 0.0, 0.7, hell ) );
        outgoingLight += reflectedLight.indirectDiffuse * 0.45;
        // An der Grenze zwischen Licht und Schatten scheint das Blut durch: ein schmaler rötlicher Saum
        float kante = smoothstep( 0.02, 0.22, hell ) * ( 1.0 - smoothstep( 0.22, 0.75, hell ) );
        outgoingLight *= mix( vec3( 1.0 ), vec3( 1.16, 0.96, 0.9 ), kante * ( 1.0 - hr ) );
        // Nachts derselbe Hauch Mondlicht wie auf dem Stoff
        outgoingLight += diffuseColor.rgb * vec3( 0.075, 0.09, 0.125 ) * smoothstep( 1.0, 1.15, lookFenster.y ) * ( 1.0 - smoothstep( 0.06, 0.25, dot( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.04 ) ), vec3( 0.3, 0.55, 0.15 ) ) ) );
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'figur:haut';
  return m;
}

/** Skelett für die Hautgewichte: gleiche Knochen, Bindelage nur verschoben. */
function skelettFuer(namen: readonly string[], knochen: Skelett, wurzel: Object3D): Skeleton {
  let grund: Bone | null = null;
  const bones: Bone[] = [];
  const inv: Matrix4[] = [];
  for (const n of namen) {
    const g = GELENKE[n as Knochen] as (typeof GELENKE)[Knochen] | undefined;
    if (g) {
      bones.push(knochen[n as Knochen]);
      inv.push(new Matrix4().makeTranslation(-g[1], -g[2], -g[3]));
    } else {
      if (!grund) {
        grund = new Bone();
        grund.name = 'grund';
        wurzel.add(grund);
      }
      bones.push(grund);
      inv.push(new Matrix4());
    }
  }
  return new Skeleton(bones, inv);
}

/** Einfache Figur an denselben Knochen, in den Farben der fertigen. */
function kapselFigur(): { geo: BufferGeometry; namen: string[] } {
  const namen: string[] = [...KNOCHEN];
  const teile: BufferGeometry[] = [];
  const von = new Vector3();
  const nach = new Vector3();
  const q = new Quaternion();
  const farbe = new Color();
  const teil = (k: Knochen, r: number, f: string, bis?: Knochen, kugel = false): void => {
    const g = GELENKE[k];
    von.set(g[1], g[2], g[3]);
    if (bis) nach.set(GELENKE[bis][1], GELENKE[bis][2], GELENKE[bis][3]);
    else nach.set(g[4], g[5], g[6]);
    const l = von.distanceTo(nach);
    const geo = kugel ? new SphereGeometry(r, 14, 10) : new CapsuleGeometry(r, l, 4, 10);
    q.setFromUnitVectors(new Vector3(0, 1, 0), nach.clone().sub(von).normalize());
    geo.applyMatrix4(new Matrix4().compose(von.clone().add(nach).multiplyScalar(0.5), q, new Vector3(1, 1, 1)));
    const n = geo.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    farbe.set(f);
    for (let i = 0; i < n; i++) c.set([farbe.r, farbe.g, farbe.b], i * 3);
    geo.setAttribute('color', new BufferAttribute(c, 3));
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = namen.indexOf(k);
      sw[i * 4] = 1;
    }
    geo.setAttribute('skinIndex', new BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new BufferAttribute(sw, 4));
    geo.deleteAttribute('uv');
    teile.push(geo);
  };
  const HEMD = '#1e444c';
  const HOSE = '#a8936a';
  const HAUT = '#c08a68';
  teil('pelvis', 0.145, HOSE);
  teil('spine_01', 0.145, HEMD);
  teil('spine_02', 0.15, HEMD);
  teil('spine_03', 0.165, HEMD);
  teil('neck_01', 0.055, HAUT);
  teil('head', 0.095, HAUT);
  for (const e of ['l', 'r'] as const) {
    teil(`clavicle_${e}`, 0.07, HEMD);
    teil(`upperarm_${e}`, 0.058, HEMD, `lowerarm_${e}`);
    teil(`lowerarm_${e}`, 0.038, HAUT, `hand_${e}`);
    teil(`hand_${e}`, 0.04, HAUT, `middle_01_${e}`);
    teil(`thigh_${e}`, 0.095, HOSE, `calf_${e}`);
    teil(`calf_${e}`, 0.075, HOSE, `foot_${e}`);
    teil(`foot_${e}`, 0.045, '#9a3b22');
  }
  const geo = mergeGeometries(teile, false);
  for (const t of teile) t.dispose();
  return { geo, namen };
}

export interface Modell {
  readonly triangles: number;
  /** true, sobald die fertige Figur steht. */
  readonly fertig: boolean;
  readonly bereit: Promise<void>;
  hocke(links: number, rechts: number): void;
  /** Stoffmuster der Verkleidung, 0 = wie gemalt. */
  muster(nr: number): void;
  dispose(): void;
}

/** kleid: Farbe von Hemd und Mütze (Gegner im Turnier), null = wie gemalt. */
export function createModell(wurzel: Object3D, knochen: Skelett, kleid: string | null = null): Modell {
  const uHocke = { value: new Vector2(0, 0) }, uMuster = { value: 0 };
  const netze: SkinnedMesh[] = [];
  const mats: MeshStandardMaterial[] = [];
  let tot = false;
  let fertig = false;
  let stoff: SkinnedMesh | null = null;
  let haarGeo: BufferGeometry | null = null;
  const tris = (g: BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

  const binde = (geo: BufferGeometry, mat: MeshStandardMaterial, sk: Skeleton, name: string): SkinnedMesh => {
    const n = new SkinnedMesh(geo, mat);
    n.name = name;
    n.castShadow = true;
    n.receiveShadow = true;
    n.frustumCulled = false;
    wurzel.add(n);
    n.bind(sk, new Matrix4());
    netze.push(n);
    mats.push(mat);
    return n;
  };

  const { geo: kapselGeo, namen } = kapselFigur();
  const kapselMat = new MeshStandardMaterial({ name: 'figur:einfach', vertexColors: true, roughness: 0.85 });
  const kapsel = binde(kapselGeo, kapselMat, skelettFuer(namen, knochen, wurzel), 'figur:einfach');

  const p = ladeFigur();
  const bereit = !p ? Promise.resolve() : p.then((d) => {
    if (tot) return;
    const sk = skelettFuer(d.namen, knochen, wurzel);
    stoff = binde(d.stoff, stoffMaterial(d, uHocke, uMuster, kleid), sk, 'figur:stoff');
    stoff.morphTargetInfluences = [0, 0];
    const haar = haarNetz(d.haut, d.tex.haut_orm as Texture), haut = hautMaterial(d);
    if (haar) haut.defines = { ...haut.defines, HAARKAPPE: '' };
    binde(d.haut, haut, sk, 'figur:haut');
    if (haar) {
      haarGeo = haar;
      binde(haar, haarMaterial(d.tex.haut_farbe as Texture), sk, 'figur:haar').castShadow = false;
    }
    kapsel.removeFromParent();
    kapselGeo.dispose();
    kapselMat.dispose();
    netze.shift();
    mats.shift();
    fertig = true;
  }).catch((e: unknown) => {
    console.warn(`Figur nicht geladen, einfache Figur bleibt: ${String(e)}`);
  });

  return {
    get triangles() {
      return netze.reduce((s, n) => s + tris(n.geometry), 0);
    },
    get fertig() {
      return fertig;
    },
    bereit,
    hocke(l, r) {
      uHocke.value.set(l, r);
      if (stoff?.morphTargetInfluences) {
        stoff.morphTargetInfluences[0] = l;
        stoff.morphTargetInfluences[1] = r;
      }
    },
    muster(nr) {
      uMuster.value = nr;
    },
    dispose() {
      tot = true;
      for (const n of netze) {
        n.removeFromParent();
        n.skeleton.dispose();
      }
      for (const m of mats) m.dispose();
      if (!fertig) kapselGeo.dispose();
      haarGeo?.dispose();
    },
  };
}

