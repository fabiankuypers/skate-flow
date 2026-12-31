/**
 * src/film/regie.ts: spielt eine Filmszene ab. Ein Film ist eine Liste von Einstellungen: Kamera, gesprochene Zeile und Anweisungen an die
 * Figuren. Weiter springt zur nächsten Einstellung, Überspringen beendet den ganzen Film. Läuft als eigene Szene auf der Bühne (app/stage.ts).
 */
import { Group, Mesh, PerspectiveCamera, PointLight, Scene, SkinnedMesh, Texture, Vector3, type DirectionalLight, type Object3D } from 'three';
import type { FilmTon, Sprechprobe } from '../audio/filmTon';
import { restSnapshot } from '../core/mock';
import type { LevelId } from '../core/types';
import type { Tiefe } from '../look/kette';
import { setNacht } from '../look/theme';
import { warmLook } from '../look/scene';
import { RUMMEL } from '../look/weit/rummel';
import { createLevelView } from '../render/levelView';
import { createLighting } from '../render/lighting';
import { createNpcFigure } from '../render/npc';
import { createPostChain } from '../render/post';
import { ZEILEN as DREHBUCH, type Sprecher, type Zeile } from '../story/drehbuch';
import { GESPRAECH_SAETZE } from '../story/gespraeche';
import { TUNING } from '../core/tuning';
import { warmScene, type Stage, type StageScene } from '../app/stage';
import { hole, raeumeBesetzung, type Darsteller, type Rolle } from './besetzung';
import lippen from './lippen.json';
import type { P3, Puppe } from './puppe';

const LIPPEN = lippen as Readonly<Record<string, { readonly dauer: number; readonly ende: number; readonly laute: string }>>;

/** Sätze aus dem Drehbuch und aus den kurzen Gesprächen, beide liegen als Aufnahme vor. */
const ZEILEN: Readonly<Record<string, Zeile>> = { ...DREHBUCH, ...Object.fromEntries(GESPRAECH_SAETZE.map((s) => [s.id, { ...s, ton: true }])) };

/** Wohin die Kamera sieht: ein Punkt oder das Gesicht einer Figur mit Versatz. */
export type Blickpunkt = P3 | { readonly wer: string; readonly plus?: P3 } | ((r: Regie) => Vector3);
export interface Kamera {
  readonly von: P3;
  readonly auf: Blickpunkt;
  /** Fahrt: Ort und Blickpunkt am Ende der Einstellung. */
  readonly nach?: P3;
  readonly aufNach?: Blickpunkt;
  /** Bildwinkel senkrecht in Grad. */
  readonly brenn: number;
  readonly brennNach?: number;
  /** Zerstreuungskreis, 0 = alles scharf. */
  readonly tiefe?: number;
  /** Licht auf die Figur im Blickpunkt: Stärke, 0 = nur die Lampen des Ortes. */
  readonly licht?: number;
  /** Licht von der anderen Seite. */
  readonly lichtSeite?: 1 | -1;
}
export const ROLLE_VON: Readonly<Record<Sprecher, readonly string[]>> = { SUB: ['sub'], RUDI: ['rudi'], KAISER: ['kaiser'], VAL: ['val'], CASS: ['cass2', 'cass'], PITT: ['pitt'], WANDA: ['wanda'], ANMELDUNG: ['anmeldung'], MIKA: ['mika'], BREAKER: ['breaker'], LIO: ['lio'], NINO: ['nino'], MAESTRO: ['maestro'] };

export interface Einstellung {
  readonly quelle?: 'funk' | 'telefon';
  readonly kam: Kamera;
  /** Schnitte innerhalb der Einstellung: ab dieser Sekunde gilt die nächste Kamera, die Zeile läuft weiter. */
  readonly dann?: readonly (readonly [ab: number, kam: Kamera])[];
  /** Gegenschnitt in eine zweite Karte, ohne Ladeblende mitten im Dialog. */
  readonly wechsel?: LevelId;
  readonly zeile?: string;
  /** Pause vor und nach der Zeile in Sekunden. */
  readonly vor?: number;
  readonly nach?: number;
  /** Länge ohne Zeile, oder Mindestlänge. */
  readonly dauer?: number;
  readonly los?: (r: Regie) => void;
}
export interface Film {
  readonly id: string;
  readonly ort: LevelId;
  /** Bei Tageslicht. Sonst spielt der Film nachts. */
  readonly tag?: boolean;
  readonly besetzung: Readonly<Record<string, Rolle>>;
  readonly aufbau: (r: Regie) => void;
  readonly bilder: readonly Einstellung[];
}
/** Was der Film auf den Bildschirm schreibt (ui/film.ts). */
export interface FilmAnzeige {
  zeile(z: Zeile | null): void;
  blende(schwarz: number): void;
}
export interface FilmLauf extends StageScene {
  readonly fertig: Promise<void>;
  /** Fahrplan zum Prüfen: springt an eine Stelle und zeichnet (dev/film). */
  readonly bilder: number;
  /** Länge der laufenden Einstellung, nur für die Prüfbilder. */
  readonly laenge?: number;
  weiter(): void;
  ueberspringen(): void;
  zuBild(i: number, t: number): void;
}

const BLENDE_S = 0.55, WORT_NACH_S = 0.28, WORT_VOR_S = 0.18, SCHATTEN_BOX_M = 9;

export class Regie {
  readonly welt = new Group();
  readonly nachPose = new Set<()=>void>();
  /** Läuft, wenn die Kamera steht: für Papier, das man lesen soll. */
  readonly nachKam = new Set<(k: PerspectiveCamera) => void>();
  readonly eigen = new Set<{dispose():void}>();
  readonly puppen: Record<string, Puppe> = {};
  readonly ton: FilmTon | null;
  /** Dinge, die je Bild mitlaufen (Matratze). */
  readonly takte: ((dt: number, t: number) => void)[] = [];
  t = 0;
  private plan: { bei: number; tu: () => void }[] = [];
  constructor(ton: FilmTon | null) { this.ton = ton; }
  p(n: string): Puppe { const q = this.puppen[n]; if (!q) throw new Error(`Film: Figur ${n} fehlt`); return q; }
  /** In s Sekunden ab Beginn der Einstellung. */
  bei(s: number, tu: () => void): void { this.plan.push({ bei: this.t + s, tu }); }
  /** Ein Ding hängt an etwas; Weltlage bleibt nur bei fest erhalten. */
  gib(ding: Object3D, an: Object3D, ort: P3 = [0, 0, 0], dreh: P3 = [0, 0, 0]): void { an.add(ding); ding.position.set(...ort); ding.rotation.set(...dreh); ding.visible = true; }
  takt(dt: number): void {
    this.t += dt;
    const faellig = this.plan.filter((q) => q.bei <= this.t);
    if (faellig.length) { this.plan = this.plan.filter((q) => q.bei > this.t); for (const q of faellig.sort((a, b) => a.bei - b.bei)) q.tu(); }
    for (const f of this.takte) f(dt, this.t);
  }
  /** Rest der Einstellung im Zeitraffer erledigen, damit nach dem Springen alles am richtigen Platz ist. */
  aufholen(): void {
    while (this.plan.length) { const n = Math.min(...this.plan.map((q) => q.bei)), d = Math.max(0, n - this.t); this.takt(d + 1e-4); for (const p of Object.values(this.puppen)) p.update(d); }
    for (const p of Object.values(this.puppen)) p.sofort();
  }
}

export async function createFilm(opts: { readonly stage: Stage; readonly film: Film; readonly ton: FilmTon | null; readonly anzeige: FilmAnzeige }): Promise<FilmLauf> {
  const { stage, film, ton, anzeige } = opts;
  const zeilen = film.bilder.flatMap((b) => (b.zeile ? [b.zeile] : []));
  const namen = Object.entries(film.besetzung), r = new Regie(ton);
  const [built, truppe] = await Promise.all([stage.level(film.ort), Promise.all(namen.map(([n, rolle]) => hole(rolle, n))), ton?.lade(zeilen.filter((id) => ZEILEN[id]?.ton))]) as [Awaited<ReturnType<Stage['level']>>, Darsteller[], void];
  RUMMEL.ruhig = true;
  RUMMEL.fans = { spieler: 1, gegner: 0, hitze: 0, hitzeG: 0, gx: 0, gy: 0, gz: 0, tat: { n: 0, art: 'start', t: -99, x: 0, y: 0, z: 0, kraft: 0 } };
  setNacht(!film.tag);
  const lassLos = stage.halte(built.def.id, built.def.environment), env = stage.environment(built.def.environment), scene = new Scene();
  scene.background = env.background; scene.environment = env.environment; scene.fog = env.fog;
  scene.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
  const tiefe: Tiefe = { fokus: 5, staerke: 0 };
  scene.userData.tiefe = tiefe;
  const lighting = createLighting(built.def.environment, stage.quality);
  scene.add(lighting.group);
  // Der bewegte Schatten deckt im Lauf nur den Fahrer ab, hier die ganze Gruppe.
  const mover = lighting.group.getObjectByName('moverShadow') as DirectionalLight | undefined;
  if (mover) { const c = mover.shadow.camera; c.left = c.bottom = -SCHATTEN_BOX_M / 2; c.right = c.top = SCHATTEN_BOX_M / 2; c.updateProjectionMatrix(); mover.shadow.mapSize.set(2048, 2048); }
  const view = createLevelView({ built, materials: stage.materials, createNpc: createNpcFigure });
  scene.add(view.group, r.welt);
  const andererOrt = film.bilder.find((b) => b.wechsel)?.wechsel;
  const ort = andererOrt && await stage.level(andererOrt);
  const frei = ort && stage.halte(ort.def.id, ort.def.environment);
  const zweite = ort && createLevelView({ built: ort, materials: stage.materials, createNpc: createNpcFigure });
  const andererStand = andererOrt && restSnapshot(andererOrt);
  if (zweite) scene.add(zweite.group);
  const haupt = new PointLight('#ffd9ab', 0, 14, 1.6), kante = new PointLight('#ffc48f', 0, 12, 1.6);
  scene.add(haupt, kante);
  namen.forEach(([n], i) => { const p = truppe[i]!.puppe; r.puppen[n] = p; r.welt.add(p.gruppe); });
  const kam = new PerspectiveCamera(30, stage.width / stage.height, 0.08, 2200);
  const post = createPostChain(stage.renderer, scene, kam), snap = restSnapshot(film.ort);

  // Keine schwebenden Sammelbuchstaben im Film.
  for(const bild of [snap,andererStand])if(bild)Object.assign(bild.run.letters,{S:true,K:true,A:true,T:true,E:true});
  let nr = -1, seit = 0, laenge = 0, stimme: Sprechprobe | null = null, spricht: Puppe | null = null, zeileAn = false, vorbei = false, tot = false, blende = 1, zeichen = 0;
  let fertigMelden: () => void = () => undefined;
  const fertig = new Promise<void>((ok) => { fertigMelden = ok; });
  const von = new Vector3(), auf = new Vector3(), aufB = new Vector3(), hilf = new Vector3(), seite = new Vector3();
  const punkt = (b: Blickpunkt, out: Vector3): Vector3 => {
    if (typeof b === 'function') return out.copy(b(r));
    if (!('wer' in b)) return out.set(...b);
    r.p(b.wer).gesicht(out);
    return b.plus ? out.add(hilf.set(...b.plus)) : out;
  };


  const still = (): void => { stimme?.stopp(); stimme = null; spricht?.schweig(); spricht = null; zeichen += 1; if (zeileAn) anzeige.zeile(null); zeileAn = false; };
  const sage = (id: string, quelle: Einstellung['quelle']): void => {
    const z = ZEILEN[id]!, l = LIPPEN[id], start = r.t, meins = ++zeichen;
    anzeige.zeile(z); zeileAn = true;
    const wer = quelle ? null : ROLLE_VON[z.sprecher].map((n) => r.puppen[n]).find((p) => p && p.gruppe.visible) ?? null;
    let zeit = (): number => r.t - start;
    if (wer && l) { wer.sprich(l.laute, l.ende, () => zeit()); spricht = wer; }
    if (z.ton) void ton?.sprich(id, quelle === 'funk').then((s) => { if (!s) return; if (meins !== zeichen || tot) { s.stopp(); return; } stimme = s; zeit = () => s.zeit(); });
  };
  const beginne = (i: number): void => {
    still();
    nr = i; seit = 0;
    const b = film.bilder[i];
    if (!b) { vorbei = true; laenge = 0; return; }
    const z = b.zeile ? LIPPEN[b.zeile]?.dauer ?? 1.5 + (ZEILEN[b.zeile]?.text.length ?? 0) * 0.06 : 0;
    laenge = Math.max(b.dauer ?? 0, b.zeile ? (b.vor ?? WORT_VOR_S) + z + (b.nach ?? WORT_NACH_S) : 0);
    view.group.visible = !b.wechsel;
    if (zweite) zweite.group.visible = !!b.wechsel;
    b.los?.(r);
    if (b.zeile) r.bei(b.vor ?? WORT_VOR_S, () => sage(b.zeile!, b.quelle));
  };
  const kamera = (): void => {
    const b = film.bilder[Math.min(nr, film.bilder.length - 1)]!, dann = b.dann ?? [], j = dann.filter(([q]) => seit >= q).length - 1, k = j < 0 ? b.kam : dann[j]![1], ab = j < 0 ? 0 : dann[j]![0];
    const u = Math.min(1, (seit - ab) / Math.max(0.01, (dann[j + 1]?.[0] ?? laenge) - ab)), e = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
    von.set(...k.von); if (k.nach) von.lerp(hilf.set(...k.nach), e);
    punkt(k.auf, auf); if (k.aufNach) auf.lerp(punkt(k.aufNach, aufB), e);
    // Handkamera: ganz leichte Unruhe
    const t = r.t + (nr + j) * 7;
    kam.position.copy(von).add(hilf.set(Math.sin(t * 0.7) + Math.sin(t * 1.3) * 0.5, Math.sin(t * 0.9 + 2) * 0.7, Math.sin(t * 0.6 + 4)).multiplyScalar(0.006));
    kam.lookAt(hilf.copy(auf).add(seite.set(Math.sin(t * 0.8 + 1), Math.sin(t * 1.1) * 0.7, 0).multiplyScalar(0.004)));
    const f = k.brenn + ((k.brennNach ?? k.brenn) - k.brenn) * e;
    if (Math.abs(kam.fov - f) > 1e-3) { kam.fov = f; kam.updateProjectionMatrix(); }
    const d = von.distanceTo(auf), l = k.licht ?? 1;
    tiefe.fokus = d; tiefe.staerke = k.tiefe ?? 0.009;
    // Führungslicht seitlich vor der Figur, Kantenlicht von hinten auf der anderen Seite
    hilf.copy(von).sub(auf).setY(0).normalize();
    seite.set(hilf.z, 0, -hilf.x).multiplyScalar(k.lichtSeite ?? 1);
    haupt.position.copy(auf).addScaledVector(hilf, 1.35).addScaledVector(seite, 1.25).setY(auf.y + 0.75);
    kante.position.copy(auf).addScaledVector(hilf, -1.7).addScaledVector(seite, -1.5).setY(auf.y + 1.3);
    haupt.intensity = 9 * l; kante.intensity = 8 * l;
    // Publikum sieht zur Handlung
    RUMMEL.x = auf.x; RUMMEL.y = 0; RUMMEL.z = auf.z;
    lighting.update({ x: auf.x, y: Math.max(0, auf.y - 1), z: auf.z });
  };
  const zeichne = (dt: number): void => {
    scene.environmentIntensity = TUNING.RSKY_ENV_INTENSITY;
    for (const p of Object.values(r.puppen)) p.update(dt);
    for(const f of r.nachPose)f();
    kamera();
    for (const f of r.nachKam) f(kam);
    RUMMEL.t += dt;
    if (zweite?.group.visible && andererStand) zweite.update(andererStand, dt);
    else view.update(snap, dt);
    post.render(dt);
  };

  film.aufbau(r);
  for (const p of Object.values(r.puppen)) p.sofort();
  beginne(0);
  await warmLook(scene, stage.renderer.renderer);
  r.welt.traverse((o) => { if (o.userData.warm === undefined) o.userData.warm = o.visible; o.visible = true; });
  for (const p of Object.values(r.puppen)) p.update(0);
  kamera();
  await warmScene(stage.renderer.renderer, scene, kam, post.ziel);
  post.render(0);
  r.welt.traverse((o) => { o.visible = o.userData.warm as boolean; delete o.userData.warm; });
  anzeige.blende(1);

  const schluss = (): void => { if (tot) return; still(); fertigMelden(); };
  return {
    fertig,
    bilder: film.bilder.length,
    get laenge() { return laenge; },
    render(dt) {
      if (tot) return;
      seit += dt;
      r.takt(dt);
      // Eine Zeile wird nie abgeschnitten: Hängt der Ton nach, wartet das Bild.
      const redet = stimme !== null && spricht?.spricht === true;
      if (!vorbei && seit >= laenge && !redet) beginne(nr + 1);
      blende += ((vorbei ? 1 : 0) - blende > 0 ? 1 : -1) * Math.min(Math.abs((vorbei ? 1 : 0) - blende), dt / BLENDE_S);
      anzeige.blende(blende);
      zeichne(dt);
      if (vorbei && blende >= 1) schluss();
    },
    weiter() { if (!vorbei) { r.aufholen(); beginne(nr + 1); } },
    ueberspringen() { vorbei = true; still(); schluss(); },
    zuBild(i, t) {
      if (i < nr) throw new Error('nur vorwärts');
      while (nr < i) { for (let q = 0; q < laenge * 60; q++) { seit += 1 / 60; r.takt(1 / 60); for (const p of Object.values(r.puppen)) p.update(1 / 60); } beginne(nr + 1); }
      while (seit < t) { seit += 1 / 60; r.takt(1 / 60); for (const p of Object.values(r.puppen)) p.update(1 / 60); }
      blende = 0; anzeige.blende(0);
      zeichne(1 / 60);
    },
    resize(w, h) { post.setSize(w, h); kam.aspect = w / h; kam.updateProjectionMatrix(); },
    setQuality(q) { lighting.setQuality(q); post.setQuality(q); },
    dispose() {
      if (tot) return;
      tot = true;
      still();
      ton?.ende();
      RUMMEL.fans = null;
      // Erst die Requisiten an Händen und Rücken erfassen. Beim Freigeben lösen
      // sich die Puppen aus der Welt, ihre eigenen Netze verwaltet die Besetzung.
      r.welt.traverse((o) => {
        if (!(o instanceof Mesh) || o instanceof SkinnedMesh) return;
        r.eigen.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          r.eigen.add(m);
          for (const wert of Object.values(m)) if (wert instanceof Texture) r.eigen.add(wert);
        }
      });
      for (const obj of r.eigen) obj.dispose();
      for (const d of truppe) d.dispose();
      raeumeBesetzung();
      post.dispose(); zweite?.dispose(); frei?.(); view.dispose(); lighting.dispose(); scene.clear(); lassLos();
    },
  };
}
