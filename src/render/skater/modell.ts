/**
 * src/render/skater/modell.ts: Das sichtbare Modell der Spielfigur. Zwei Netze (Stoff, Haut mit Haar und Augen) aus
 * public/figur/figur.glb am eigenen Skelett. Bis die Datei da ist, und in Umgebungen ohne Bilddaten, steht an denselben
 * Knochen eine einfache Figur aus Kapseln.
 */

import {
  Bone, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CustomBlending, DoubleSide, type IUniform, Matrix4, MeshStandardMaterial, NoColorSpace, Object3D,
  OneFactor, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3, ZeroFactor,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GELENKE, KNOCHEN, type Knochen } from './masse';
import type { Skelett } from './loeser';

const pfad = (): string => `${import.meta.env?.BASE_URL ?? './'}figur/`;

interface Daten {
  readonly stoff: BufferGeometry;
  readonly haut: BufferGeometry;
  /** Knochennamen in der Reihenfolge der Hautgewichte. */
  readonly namen: readonly string[];
  readonly tex: Readonly<Record<string, Texture>>;
}

let laden: Promise<Daten> | null = null;
/** Einmal je Seite laden; alle Ansichten teilen Netz und Bilder. */
export function ladeFigur(): Promise<Daten> | null {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return null;
  laden ??= (async () => {
    const basis = pfad();
    const tl = new TextureLoader();
    const bild = async (n: string, srgb: boolean): Promise<[string, Texture]> => {
      const t = await tl.loadAsync(`${basis}${n}.webp`);
      t.flipY = false;
      t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
      t.anisotropy = 8;
      return [n, t];
    };
    const [gltf, ...paare] = await Promise.all([
      new GLTFLoader().loadAsync(`${basis}figur.glb`),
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
    return { stoff: stoff.geometry, haut: haut.geometry, namen: stoff.skeleton.bones.map((b) => b.name), tex: Object.fromEntries(paare) };
  })();
  return laden;
}

/** Hosenfalten: zweite Normalkarte je Seite nach Beugung einblenden, dazu Flaum am streifenden Licht. */
function stoffMaterial(d: Daten, uHocke: IUniform<Vector2>, uMuster: IUniform<number>, kleid: string | null): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    name: 'figur:stoff', map: d.tex.stoff_farbe as Texture, normalMap: d.tex.stoff_normal as Texture, aoMap: d.tex.stoff_orm as Texture, roughnessMap: d.tex.stoff_orm as Texture,
    roughness: 1, metalness: 0, normalScale: new Vector2(1.15, 1.15), aoMapIntensity: 1, side: DoubleSide,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHocke = uHocke;
    sh.uniforms.uMuster = uMuster;
    sh.uniforms.tHocke = { value: d.tex.stoff_normal_hocke };
    if (kleid) sh.uniforms.uKleid = { value: new Color(kleid) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _teil; uniform vec2 uHocke; varying float vHocke; varying vec3 vRuhe;')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          // Hose und Unterhemd liegen unter dem Hemd: nur ihre Tiefe rückt nach hinten, damit nichts durchsticht.
          float tief = _teil < 1.5 ? 0.10 * smoothstep( mix( 0.80, 0.70, vHocke ), mix( 0.90, 0.82, vHocke ), position.y ) : ( _teil > 2.5 && _teil < 3.5 ? 0.022 : 0.0 );
          vec4 hp = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, tief, 0.0 ) );
          gl_Position.z = hp.z / hp.w * gl_Position.w;
        }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuhe = position; vHocke = mix( uHocke.x, uHocke.y, smoothstep( -0.05, 0.05, position.x ) );');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tHocke; uniform float uMuster; varying float vHocke; varying vec3 vRuhe;')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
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
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 mapN = mix( texture2D( normalMap, vNormalMapUv ).xyz, texture2D( tHocke, vNormalMapUv ).xyz, clamp( vHocke, 0.0, 1.0 ) ) * 2.0 - 1.0;
        mapN.xy *= normalScale;
        normal = normalize( tbn * mapN );`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        {
          // Flaum: Baumwolle hellt am Rand im Licht der Umgebung leicht auf.
          float fz = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 3.5 );
          outgoingLight += diffuseColor.rgb * reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.04 ) ) * fz * 0.22;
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
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      {
        // Haut streut Licht: Schattenseiten werden wärmer statt grau. Haar (Maske in Blau) bleibt außen vor.
        float hr = texture2D( roughnessMap, vRoughnessMapUv ).b;
        float hell = dot( reflectedLight.directDiffuse, vec3( 0.333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.333 ) ), 0.02 );
        outgoingLight += diffuseColor.rgb * vec3( 0.15, 0.04, 0.02 ) * reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.05 ) ) * ( 1.0 - hr ) * ( 1.0 - smoothstep( 0.0, 0.7, hell ) );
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
    binde(d.haut, hautMaterial(d), sk, 'figur:haut');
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
    },
  };
}

