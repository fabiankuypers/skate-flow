/**
 * src/look/weit/eigenheit/basis.ts: Handwerk für die Karteneigenheiten. Eine Eigenheit ist eine kleine Spielregel aus dem Ort heraus:
 * Der Fahrer tut etwas, sofort antwortet die Karte in seiner Blickrichtung. Nur Bild und Ton, keine Kollision, kein Blitzen.
 */
import { BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Group } from 'three';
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

/** Viele gleiche Kleinteile aus einer Form; setze() je Bild, danach fertig(). Eigenlicht aus der Form. */
export class Vielfach {
  readonly netz: InstancedMesh;
  private readonly M = new Matrix4();
  private readonly S = new Vector3();
  constructor(g: Group, n: number, bau: (f: Form) => void, rauh = 0.45) {
    const f = new Form(), m = new MeshStandardMaterial({ name: 'spektakel:vielfach', vertexColors: true, roughness: rauh });
    bau(f);
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 akt; varying float vGlut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlut = akt.x;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlut;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlut;');
    };
    m.customProgramCacheKey = () => 'eigen:vielfach';
    this.netz = new InstancedMesh(f.netz.geo(new BufferGeometry()), m, n);
    this.netz.instanceMatrix.setUsage(DynamicDrawUsage);
    this.netz.frustumCulled = false;
    this.netz.name = 'eigenheit:vielfach';
    this.netz.geometry.addEventListener('dispose', () => this.netz.dispose());
    for (let i = 0; i < n; i++) this.weg(i);
    g.add(this.netz);
  }

  setze(i: number, p: Vector3, q: Quaternion, s = 1, sy = s, sz = s): void { this.netz.setMatrixAt(i, this.M.compose(p, q, this.S.set(s, sy, sz))); }
  weg(i: number): void { this.netz.setMatrixAt(i, this.M.makeScale(0, 0, 0)); }
  farbe(i: number, c: Color): void { this.netz.setColorAt(i, c); if (this.netz.instanceColor) this.netz.instanceColor.needsUpdate = true; }
  fertig(): void { this.netz.instanceMatrix.needsUpdate = true; }
}

/** Fester Zufall je Nummer, 0 bis 1. */
export const wuerfel = (i: number, k = 0): number => { const a = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return a - Math.floor(a); };
