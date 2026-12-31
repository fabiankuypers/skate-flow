/**
 * src/look/weit/eigenheit/basis.ts: Handwerk für die Karteneigenheiten. Eine Eigenheit ist eine kleine Spielregel aus dem Ort heraus:
 * Der Fahrer tut etwas, sofort antwortet die Karte in seiner Blickrichtung. Nur Bild und Ton, keine Kollision, kein Blitzen.
 */
import { BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, OrthographicCamera, Matrix4, Quaternion, Vector3, type Group } from 'three';
import { kleinteil, UMGEBUNG } from '../../surfaces';
import type { BuiltLevel } from '../../../levels/types';
import { createLevelRaycaster } from '../../../levels/lib/bvh';
import type { Buehne } from '../leben';
import { platzSucher } from '../begleiter';
import { RUMMEL, type Landung, type Tat } from '../rummel';
import { Form, wahrzeichen } from '../wahrzeichen/werkzeug';

export { abgang, feder, gischt, schein, stelle } from '../spektakel/kohPhangan';
export { Form, glied, misch, mod, Netz, riesenhaut, TAU, viele, weich, type Glied, type Riesenhaut } from '../wahrzeichen/werkzeug';
export { RUMMEL } from '../rummel';

export interface Ort { x: number; y: number; z: number }

/** Ein Geräusch dieser Karte an einem Ort (audio/eigen/). */
export function klang(was: string, o: Ort, kraft = 1, ton = 0): void {
  if (RUMMEL.klaenge.length < 12) RUMMEL.klaenge.push({ was, x: o.x, y: o.y, z: o.z, kraft, ton });
}

export interface Werkbank {
  readonly b: Buehne;
  readonly g: Group;
  readonly built: BuiltLevel;
  /** Sekunden seit dem letzten Bild, höchstens 0,1. */
  dt: number;
  /** Bodenhöhe an (x, z), wenn man vom Fahrer aus frei dorthin käme, sonst null. */
  platz(x: number, z: number): number | null;
  /** Bodenhöhe senkrecht unter (x, y, z), sonst null. */
  boden(x: number, y: number, z: number, tief?: number): number | null;
  /** Freier Ort vor dem Fahrer: vor = Meter voraus, seit = nach rechts. Rückt bis auf `min` heran, wenn etwas im Weg steht. */
  voraus(vor: number, seit: number, min?: number): Ort | null;
  /** Einmal je sauberer Landung. */
  beiLandung(f: (l: Landung) => void): void;
  /** Einmal je Tat (Kombo gelandet, Sturz, Gap …). */
  beiTat(f: (t: Tat) => void): void;
  /** Je Bild, nur solange die Eigenheit nicht ruht. */
  jeBild(f: (t: number) => void): void;
}

/**
 * Baut eine Eigenheit auf und räumt sie beim Kartenwechsel wieder ab. In Aufträgen mit eigener Bühne (Flut, Kapitel 7, Oper) ruht
 * sie: RUMMEL.eigenRuhe, dann ohne Rechenzeit und unsichtbar. bleibt = true: Die Dinge stehen dann still da.
 */
export function eigenheit(b: Buehne, built: BuiltLevel, bau: (w: Werkbank) => void, bleibt = false): void {
  const schritte: ((t: number) => void)[] = [], landung: ((l: Landung) => void)[] = [], taten: ((t: Tat) => void)[] = [], ray = createLevelRaycaster(built.collider), sucher = platzSucher(built);
  wahrzeichen(b, (g) => {
    g.name = 'eigenheit';
    const w: Werkbank = {
      b, g, built, dt: 0,
      platz: (x, z) => sucher(RUMMEL.x, RUMMEL.y, RUMMEL.z, x, z),
      boden: (x, y, z, tief = 12) => ray.raycast({ x, y, z }, { x: 0, y: -1, z: 0 }, tief)?.point.y ?? null,
      voraus: (vor, seit, min = 5) => {
        for (let d = vor; d >= min; d -= 2.5) {
          const x = RUMMEL.x + RUMMEL.dx * d - RUMMEL.dz * seit, z = RUMMEL.z + RUMMEL.dz * d + RUMMEL.dx * seit, y = sucher(RUMMEL.x, RUMMEL.y, RUMMEL.z, x, z);
          if (y !== null) return { x, y, z };
        }
        return null;
      },
      beiLandung: (f) => { landung.push(f); }, beiTat: (f) => { taten.push(f); }, jeBild: (f) => { schritte.push(f); },
    };
    bau(w);
    let vorher = 0, nL = RUMMEL.flug.n, nT = RUMMEL.tat.n;
    b.jeBild((t) => {
      w.dt = Math.min(0.1, Math.max(0, t - vorher));
      vorher = t;
      g.visible = (bleibt && !RUMMEL.auftrag) || !RUMMEL.eigenRuhe;
      const l = RUMMEL.flug, T = RUMMEL.tat, neuL = l.n !== nL, neuT = T.n !== nT;
      nL = l.n; nT = T.n;
      if (RUMMEL.eigenRuhe) return;
      if (neuT) for (const f of taten) f(T);
      if (neuL) for (const f of landung) f(l);
      for (const f of schritte) f(t);
    });
  });
}

/** Rauschen von drei Seiten im Ruhemaß des Teils: klebt am Körper und kennt keine Nähte. */
const KORN = /* glsl */ `
float vfRauh = 0.0, vfHoehe = 0.0;
vec4 vfKorn( float s ) {
  vec3 w = pow( abs( normalize( vRuheN ) ), vec3( 4.0 ) ); w /= w.x + w.y + w.z;
  return texture2D( lookNoise, vRuhe.zy / s ) * w.x + texture2D( lookNoise, vRuhe.xz / s ) * w.y + texture2D( lookNoise, vRuhe.xy / s ) * w.z;
}`;
/** Lack und Kunststoff im Freien: matte Stellen, Staub oben, Schmutz unten. */
const GLATTHAUT = /* glsl */ `{
  vec4 a = vfKorn( 1.7 ), b = vfKorn( 0.37 );
  diffuseColor.rgb *= ( 0.84 + 0.26 * a.g ) * ( 0.94 + 0.12 * b.r ) * mix( 0.78, 1.0, smoothstep( -0.9, 0.2, vRuheN.y ) );
  // Draußen gelagert: oben ausgeblichen und staubig, unten ein Schmutzrand
  float staub = smoothstep( 0.2, 0.95, vRuheN.y ) * smoothstep( 0.32, 0.68, a.b * 0.6 + b.r * 0.4 ), rand = smoothstep( 0.0, -0.75, vRuheN.y ) * ( 0.4 + 0.6 * b.a );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.33 ) ) ) * 1.15 + 0.07, 0.2 * staub ) * mix( vec3( 1.0 ), vec3( 0.7, 0.64, 0.54 ), 0.65 * rand );
  vfRauh = 0.3 * ( a.r - 0.45 ) + 0.12 * b.g + 0.16 * staub; vfHoehe = 0.0015 * b.r;
}`;
/** Behauener Lavastein: Poren, helle Flechten, Moos auf allem, was nach oben zeigt, schwarze Regenspuren. */
const STEINHAUT = /* glsl */ `{
  vec4 a = vfKorn( 0.9 ), b = vfKorn( 0.23 ), c = vfKorn( 0.075 );
  float pore = smoothstep( 0.36, 0.2, c.r ), flechte = smoothstep( 0.6, 0.72, a.a * 0.6 + b.g * 0.45 );
  float moos = smoothstep( 0.42, 0.72, a.g * 0.75 + b.r * 0.25 + 0.34 * vRuheN.y );
  diffuseColor.rgb *= ( 0.55 + 0.62 * a.r ) * ( 0.78 + 0.4 * b.g ) * ( 1.0 - 0.5 * pore ) * mix( 0.55, 1.0, smoothstep( -0.9, 0.3, vRuheN.y ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.37, 0.3 ) * ( 0.7 + 0.5 * b.r ), 0.45 * flechte );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.05, 0.075, 0.018 ), vec3( 0.14, 0.18, 0.04 ), b.a ), 0.86 * moos );
  vfRauh = 0.06; vfHoehe = 0.03 * b.r + 0.016 * c.r * ( 1.0 - 0.5 * moos ) + 0.012 * moos;
}`;
/** Leinen und Baumwolle: feines Gewebe, weiche Falten. */
const TUCHHAUT = /* glsl */ `{
  vec4 a = vfKorn( 1.1 ), b = vfKorn( 0.3 );
  float falte = sin( ( vRuhe.x + vRuhe.z ) * 21.0 + a.g * 14.0 + vRuhe.y * 5.0 );
  diffuseColor.rgb *= ( 0.92 + 0.12 * a.r ) * ( 0.96 + 0.04 * falte ) * mix( 0.68, 1.0, smoothstep( -0.9, 0.3, vRuheN.y ) );
  vfRauh = 0.1; vfHoehe = 0.002 * falte + 0.004 * b.r;
}`;
/** Höhe des Rauschens als Neigung der Oberfläche. */
const NARBE = /* glsl */ `{
  vec3 vx = dFdx( - vViewPosition ), vy = dFdy( - vViewPosition ), r1 = cross( vy, normal ), r2 = cross( normal, vx );
  float det = dot( vx, r1 );
  vec3 g = sign( det ) * ( dFdx( vfHoehe ) * r1 + dFdy( vfHoehe ) * r2 );
  normal = normalize( mix( normal, normalize( abs( det ) * normal - g ), 0.85 ) );
}`;

/** Viele gleiche Kleinteile aus einer Form; setze() je Bild, danach fertig(). Eigenlicht aus der Form. */
export class Vielfach {
  readonly netz: InstancedMesh;
  private readonly M = new Matrix4();
  private readonly S = new Vector3();
  constructor(g: Group, n: number, bau: (f: Form) => void, rauh = 0.45, art: 'glatt' | 'stein' | 'tuch' = 'glatt') {
    const f = new Form();
    bau(f);
    const m = kleinteil(art, ['attribute vec4 akt; varying float vGlut; varying vec3 vRuhe; varying vec3 vRuheN;', 'vGlut = akt.x; vRuhe = position; vRuheN = normal;'],
      `varying float vGlut; varying vec3 vRuhe; varying vec3 vRuheN;\nuniform float vfGrund;\n${KORN}`, `${art === 'stein' ? STEINHAUT : art === 'tuch' ? TUCHHAUT : GLATTHAUT}\nlkRough = clamp( vfGrund + vfRauh, 0.12, 1.0 );`, NARBE,
      'totalEmissiveRadiance += diffuseColor.rgb * vGlut * smoothstep( 0.3, 0.8, vGlut );', { vfGrund: { value: rauh } });
    this.netz = new InstancedMesh(f.netz.geo(new BufferGeometry()), m, n);
    this.netz.instanceMatrix.setUsage(DynamicDrawUsage);
    this.netz.frustumCulled = false;
    this.netz.onBeforeRender = () => { if (m.envMap !== UMGEBUNG.env) { m.envMap = UMGEBUNG.env; m.needsUpdate = true; } m.envMapIntensity = UMGEBUNG.kraft; };
    // Schatten aus dem zweiten Schattenbild rund um den Fahrer: ohne ihn schwebt alles über dem Boden.
    this.netz.castShadow = true;
    // Es ist nur wenige Meter groß: Steht nichts davon darin, entfällt das ganze Netz für diesen Durchgang.
    let voll = 0;
    this.netz.onBeforeShadow = (_r, _o, _k, licht) => { voll = this.netz.count; if (licht instanceof OrthographicCamera && licht.right < 20 && !this.imBild(licht)) this.netz.count = 0; };
    this.netz.onAfterShadow = () => { this.netz.count = voll; };
    this.netz.name = 'eigenheit:vielfach';
    this.netz.geometry.addEventListener('dispose', () => this.netz.dispose());
    for (let i = 0; i < n; i++) this.weg(i);
    g.add(this.netz);
  }

  /** Berührt eines der Teile den Kasten des Schattenbilds? */
  private imBild(licht: OrthographicCamera): boolean {
    const g = this.netz.geometry, a = this.netz.instanceMatrix.array, V = this.M.multiplyMatrices(licht.matrixWorldInverse, this.netz.matrixWorld).elements;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const k = g.boundingSphere!, R = k.radius + k.center.length();
    for (let i = 0; i < this.netz.count; i++) {
      const o = i * 16, x = a[o + 12]!, y = a[o + 13]!, z = a[o + 14]!, r = licht.right + R * Math.max(Math.hypot(a[o]!, a[o + 1]!, a[o + 2]!), Math.hypot(a[o + 4]!, a[o + 5]!, a[o + 6]!), Math.hypot(a[o + 8]!, a[o + 9]!, a[o + 10]!));
      if (Math.abs(V[0]! * x + V[4]! * y + V[8]! * z + V[12]!) < r && Math.abs(V[1]! * x + V[5]! * y + V[9]! * z + V[13]!) < r) return true;
    }
    return false;
  }

  setze(i: number, p: Vector3, q: Quaternion, s = 1, sy = s, sz = s): void { this.netz.setMatrixAt(i, this.M.compose(p, q, this.S.set(s, sy, sz))); }
  weg(i: number): void { this.netz.setMatrixAt(i, this.M.makeScale(0, 0, 0)); }
  farbe(i: number, c: Color): void { this.netz.setColorAt(i, c); if (this.netz.instanceColor) this.netz.instanceColor.needsUpdate = true; }
  fertig(): void { this.netz.instanceMatrix.needsUpdate = true; }
}

/** Fester Zufall je Nummer, 0 bis 1. */
export const wuerfel = (i: number, k = 0): number => { const a = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return a - Math.floor(a); };
