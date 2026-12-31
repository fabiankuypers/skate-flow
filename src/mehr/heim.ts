/**
 * src/mehr/heim.ts: zwei bis vier an einem Bildschirm. Alle fahren in derselben Szene, aber jeder mit eigenem Fahrkern, eigener Kamera,
 * eigener Anzeige und eigenem Ton. Spieler 1 ist die gewöhnliche Fahrt (app/session.ts), die übrigen fahren hier mit. Kein Netz.
 */
import { Group, Quaternion, Vector3, Vector4, type Camera, type PerspectiveCamera } from 'three';
import { TonMaschine } from '../audio/engine';
import { mehrKlaenge } from '../audio/eigen';
import { gerundet } from '../app/spur';
import type { SimEvent } from '../core/events';
import { lerpSnapshot } from '../core/interp';
import { mehrWoerter, t } from '../core/sprache';
import { TUNING } from '../core/tuning';
import { DEFAULT_BOARD, type MapId, type NavInput, type SimSnapshot, type Vec3 } from '../core/types';
import { createFlowCamera } from '../flow/camera';
import { cameraRaycast } from '../flow/cameraRay';
import { createWorld, EINGRIFF, setMeter, setPunkte } from '../flow/world';
import { createFrameBuilder } from '../input/frameBuilder';
import { rumbleForEvent } from '../input/rumble';
import { createSchulter } from '../input/schulter';
import { createLevelRaycaster } from '../levels/lib/bvh';
import { LOOK } from '../look/shared';
import { createFxSystem } from '../render/fx/fxSystem';
import { markBloom } from '../render/lib/bloomLayer';
import { setViewportSize, TEIL, VIEWPORT } from '../render/lib/viewport';
import { createSkaterView, type SkaterViewExtras } from '../render/skater/skaterView';
import { durchblick } from '../render/skater/durchblick';
import type { CameraRig, FxSystem, PostChain } from '../render/types';
import type { SkaterWorld } from '../sim/types';
import type { HudExt } from '../ui/hud';
import { FARBEN, FeuerBild, imWeg } from './feuerbild';
import { Beitritt, Geraete, type Geraet } from './geraete';
import { HeimAnzeige, Wahltafel, type Feld, type Fenster } from './heimanzeige';
import { HEIM_BAELLE, HeimPartie, type HeimFahrt, type HeimMeldung } from './heimpartie';
import { MEHR_KLAENGE } from './klang';
import { NIEMAND, type Spiel } from './krone';
import { KronenBild } from './kronenbild';
import { REGELN } from './anzeige';
import { naechsterBall } from './sicht';
import type { FahrtHaken, MehrLauf, MehrSitzung, MehrWirt, PausenPunkt, Zweier } from './typen';
import { M, REGEL } from './werte';
import { MEHR_WOERTER } from './woerter';

/** Ab dieser Ebene liegt, was nur ein Spieler sehen soll. */
const EBENE = 20;
/** Sind alle bereit, bleibt so lange Zeit, damit noch jemand dazukommen kann. */
const LOS_MS = 1200;
const BREIT_ZOOM = 1.2;
const ohneNav = (g: Geraet): void => { g.eingabe.nav(); };

export class Heim implements Zweier {
  readonly online = false;
  private readonly w: MehrWirt;
  private readonly amEnde: () => void;
  private readonly geraete: Geraete;
  private readonly bekannt = new Set<Geraet>();
  private tafel: { readonly bild: Wahltafel; readonly wer: Beitritt<Geraet>; los: number; laedt: boolean; readonly inPause: boolean } | null = null;
  private spieler: Geraet[] = [];
  private lauf: HeimLauf | null = null;
  private karte: MapId = 'arroyo';
  private spiel: Spiel = 'punkte';
  /** Zu zweit liegen die Fenster übereinander. Wer sie lieber nebeneinander hat, stellt es in der Pause um. */
  private neben = false;
  private zu = false;

  constructor(wirt: MehrWirt, amEnde: () => void) {
    this.w = wirt;
    this.amEnde = amEnde;
    mehrWoerter(MEHR_WOERTER);
    mehrKlaenge(MEHR_KLAENGE);
    this.geraete = new Geraete(() => [...navigator.getGamepads()], window, wirt.canvas);
    window.addEventListener('keydown', this.taste);
    wirt.canvas.addEventListener('click', this.maus);
  }

  neu(karte: MapId): void {
    this.karte = karte;
    this.geraete.suche();
    // Wer die Karte gewählt hat, ist schon dabei.
    const { kind, index } = this.w.input.activeDevice, g = this.geraete.alle.find((e) => e.nr === (kind === 'gamepad' ? index : null));
    this.oeffne(g ? [g] : []);
  }
  private oeffne(dabei: readonly Geraet[]): void {
    const wer = new Beitritt<Geraet>();
    for (const g of dabei) wer.druck(g);
    this.tafel?.bild.dispose();
    this.tafel = { bild: new Wahltafel(this.w.wurzel, () => this.abbruch(), (s) => this.nimmSpiel(s)), wer, los: 0, laedt: false, inPause: this.w.imLauf() };
    this.bekannt.clear();
  }
  private abbruch(): void {
    if (!this.tafel || this.tafel.laedt) return;
    this.w.audio.uiSound('back');
    if (this.tafel.inPause) this.schliesse(); else this.ende();
  }
  private nimmSpiel(s: Spiel): void { if (s === this.spiel || this.tafel?.laedt) return; this.spiel = s; this.w.audio.uiSound('move'); }
  private schliesse(): void { this.tafel?.bild.dispose(); this.tafel = null; }

  /** Einmal je Bild, vor der Fahrt: Hier werden die Geräte aller Spieler gelesen. */
  nav(n: NavInput): boolean {
    void n;
    const jetzt = performance.now(), T = this.tafel;
    // Die gemeinsame Eingabe bedient nur Menüs.
    this.w.input.nextTick();
    if (T && !T.laedt) this.geraete.suche();
    for (const g of this.geraete.alle) g.eingabe.sample(jetzt);
    if (!T) { this.geraete.alle.forEach(ohneNav); return false; }
    if (T.inPause && !T.laedt && this.w.wurzel.dataset.seite === 'hud') { this.schliesse(); this.geraete.alle.forEach(ohneNav); return false; }
    for (const g of this.geraete.alle) {
      const e = g.eingabe.nav();
      g.eingabe.nextTick();
      // Was beim Öffnen noch gedrückt war, zählt nicht.
      if (!this.bekannt.has(g)) { this.bekannt.add(g); continue; }
      if (T.laedt) continue;
      if (e.left) this.nimmSpiel('punkte'); else if (e.right) this.nimmSpiel('krone');
      if (e.confirm) { T.wer.druck(g); this.w.audio.uiSound('confirm'); }
      else if (e.back) { if (T.wer.zurueck(g)) this.w.audio.uiSound('back'); else { this.abbruch(); return true; } }
    }
    if (!T.wer.los) T.los = 0;
    else if (!T.los) T.los = jetzt + LOS_MS;
    else if (!T.laedt && jetzt > T.los) {
      T.laedt = true;
      this.spieler = T.wer.plaetze.map((p) => p.geraet);
      this.geraete.behalte(this.spieler);
      this.fahre(this.karte);
    }
    T.bild.zeige(T.wer, this.geraete.controller, T.laedt, this.spiel, this.geraete.fremd);
    return true;
  }

  private fahre(karte: MapId): void {
    this.karte = karte;
    const { rumble } = this.w.optionen(), { spieler } = this;
    for (const g of spieler) g.eingabe.setRumbleEnabled(rumble);
    const a = new HeimAnzeige(this.w.wurzel, spieler.map((g) => (g.nr === null ? 'keyboard' : g.eingabe.activeDevice.glyphs)), spieler.some((g) => g.nr === null), () => this.druck());
    a.neben = this.neben;
    const sitzung: MehrSitzung = {
      regel: REGEL,
      eingabe: spieler[0]!.eingabe,
      hud: this.hud(a.fenster[0]!),
      kleid: FARBEN[0],
      beginne: (h) => {
        const l: HeimLauf = new HeimLauf(h, this.w, spieler, a, this.spiel, () => { if (this.tafel?.laedt) this.schliesse(); }, () => { if (this.lauf === l) this.lauf = null; });
        this.lauf = l;
        if (import.meta.env.DEV) (window as { __heim?: unknown }).__heim = { heim: this, lauf: l, werte: { M } };
        return l;
      },
    };
    void this.w.fahre(karte, sitzung).catch((e: unknown) => {
      console.error('Skate Flow: Fahrt an einem Bildschirm', e);
      a.dispose();
      this.w.zumMenue();
      this.ende();
    });
  }
  /** Die Fahrt füttert die Anzeige im Fenster von Spieler 1. Die große bleibt für Hinweise und die Pause im Takt. */
  private hud(f: Fenster): HudExt {
    return { ...f.hud, update: (s, dt) => { f.hud.update(s, dt); this.w.hud.update(s, dt); }, setProjector: () => undefined };
  }

  private readonly taste = (e: KeyboardEvent): void => {
    if ((e.code !== 'Enter' && e.code !== 'NumpadEnter') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.lauf || this.tafel || this.w.wurzel.dataset.seite !== 'hud') return;
    e.preventDefault();
    this.druck();
  };
  /** Die Maus gehört dem, der mit der Tastatur fährt. */
  private readonly maus = (): void => { if (this.lauf && this.w.wurzel.dataset.seite === 'hud') this.spieler.find((g) => g.nr === null)?.eingabe.requestPointerLock(); };
  private druck(s = this.spiel): void { this.spiel = s; if (this.lauf?.starte(s)) this.w.audio.uiSound('confirm'); }

  waehle(karte: MapId): void { this.fahre(karte); }
  punkte(kartenwahl: () => void): readonly PausenPunkt[] {
    const l = this.lauf;
    if (!l) return [];
    const anderes: Spiel = this.spiel === 'krone' ? 'punkte' : 'krone', start = (s: Spiel): string => (s === 'krone' ? 'Kronenjagd starten' : 'Turnier starten');
    return [
      ...(l.frei ? [{ text: l.phase === 'ergebnis' ? 'Revanche' : start(this.spiel), note: REGELN[this.spiel], weiter: true, los: () => this.druck() }, { text: start(anderes), note: REGELN[anderes], weiter: true, los: () => this.druck(anderes) }]
        : [{ text: 'Runde abbrechen', weiter: true, los: () => l.brichAb() }]),
      ...(this.spieler.length === 2 && window.innerWidth >= window.innerHeight ? [{ text: this.neben ? 'Fenster übereinander' : 'Fenster nebeneinander', weiter: true, los: () => { this.neben = !this.neben; l.teileUm(this.neben); } }] : []),
      { text: 'Andere Karte', los: kartenwahl },
      { text: 'Andere Spieler', los: () => this.oeffne(this.spieler) },
    ];
  }
  ende(): void {
    if (this.zu) return;
    this.zu = true;
    this.schliesse();
    window.removeEventListener('keydown', this.taste);
    this.w.canvas.removeEventListener('click', this.maus);
    this.geraete.dispose();
    this.amEnde();
  }
}

/** Was die Oberflächen von der Figur eines Spielers wissen: für ihren Schatten und ihr Spiegelbild. */
interface Abbild { readonly fuss: Vector4; readonly kopf: Vector3 }
const merkeFigur = (a: Abbild): void => { a.fuss.copy(LOOK.lookFigur.value); a.kopf.copy(LOOK.lookFigurK.value); };

/** Ein weiterer Fahrer in der Szene der laufenden Fahrt. */
class Mitfahrer implements HeimFahrt {
  readonly world: SkaterWorld;
  readonly figur: SkaterViewExtras;
  readonly rig: CameraRig;
  readonly fx: FxSystem;
  readonly ton: TonMaschine | null;
  view: SimSnapshot;
  private readonly g: Geraet;
  private readonly f: Fenster;
  private readonly bau = createFrameBuilder();
  private readonly schulter = createSchulter();
  private readonly look = { stick: { x: 0, y: 0 }, mouseDeltaPx: { x: 0, y: 0 } };
  private prev: SimSnapshot | null = null;
  private curr: SimSnapshot;

  constructor(i: number, h: FahrtHaken, g: Geraet, f: Fenster, p1: TonMaschine | null) {
    const { built } = h;
    this.g = g; this.f = f;
    this.world = createWorld({ level: built, mode: 'free', seed: 1, crazy: false, krone: false, trophaeen: 0, regel: REGEL, runLengthS: TUNING.INT_FREE_SKATE_LENGTH_S });
    this.view = this.curr = this.world.snapshot;
    this.figur = createSkaterView({ ...DEFAULT_BOARD, deckGraphic: i }, false, FARBEN[i]);
    this.rig = createFlowCamera(cameraRaycast(built));
    this.fx = createFxSystem(this.rig.camera, 1 + i, { freeze: () => undefined, viewportHeightPx: () => VIEWPORT.heightPx, ...(built.def.posts ? { posts: built.def.posts } : {}), level: built });
    markBloom(this.fx.group);
    this.ton = p1?.kontext ? new TonMaschine(p1.bank, p1.rummel, true) : null;
    if (this.ton && p1?.kontext) void this.ton.init(p1.kontext);
  }
  stand(): SimSnapshot { return this.curr; }
  punkte(n: number): void { setPunkte(this.world, n); }
  umwerfen(): void { EINGRIFF.get(this.world)?.umwerfen(); }
  tempo(f: number): void { EINGRIFF.get(this.world)?.tempo(f); }
  neueRunde(): void { EINGRIFF.get(this.world)?.neueRunde(); setMeter(this.world, 0); }
  stelle(pos: Vec3, dir: Vec3): void {
    this.bau.reset();
    this.world.teleport(pos, dir, TUNING.STORY_TEMPO);
    this.prev = null;
    this.view = this.curr = this.world.snapshot;
    this.rig.snapTo(this.curr);
  }
  schritt(): readonly SimEvent[] {
    const e = this.bau.next(this.schulter(gerundet(this.g.eingabe.nextTick()), this.curr.skater.state), this.world.tick), { look } = this;
    look.stick = e.look;
    look.mouseDeltaPx.x += e.lookDelta.x; look.mouseDeltaPx.y += e.lookDelta.y;
    const { snapshot, events } = this.world.step(e);
    this.prev = this.curr;
    this.curr = snapshot;
    for (const ev of events) this.ereignis(ev);
    return events;
  }
  private ereignis(e: SimEvent): void {
    const { eingabe } = this.g;
    this.f.hud.onEvent(e); this.fx.onEvent(e); this.rig.onEvent(e); this.ton?.onEvent(e);
    if (e.type === 'grindStart') { eingabe.setRumbleLoop('grindPulse'); return; }
    if (e.type === 'grindEnd' || e.type === 'bail' || e.type === 'runEnd') eingabe.setRumbleLoop(null);
    const r = rumbleForEvent(e);
    if (r) eingabe.rumble(r);
  }
  zeige(dt: number, alpha: number): void { this.view = lerpSnapshot(this.prev, this.curr, alpha); this.figur.update(this.view, dt); }
  nach(dt: number, pause: boolean): void {
    this.fx.update(this.view, pause ? 0 : dt);
    this.rig.update(this.view, this.look, dt);
    this.look.mouseDeltaPx.x = this.look.mouseDeltaPx.y = 0;
    this.f.hud.update(this.view, dt);
    this.ton?.update(pause ? null : this.view, dt);
  }
  dispose(): void { this.fx.dispose(); this.figur.dispose(); this.ton?.dispose(); this.g.eingabe.setRumbleLoop(null); }
}

/** Zu wem die Einteilung des Bildes gerade gehört. Beim Kartenwechsel überlappen sich zwei Fahrten kurz. */
let geteiltVon: object | null = null;

class HeimLauf implements MehrLauf {
  readonly group = new Group();
  readonly bereit: Promise<unknown>;
  private readonly h: FahrtHaken;
  private readonly w: MehrWirt;
  private readonly spieler: readonly Geraet[];
  private readonly a: HeimAnzeige;
  private readonly p: HeimPartie;
  readonly start: { readonly pos: Vec3; readonly dir: Vec3 };
  private readonly mit: readonly Mitfahrer[];
  private readonly feuer: FeuerBild;
  private readonly krone = new KronenBild();
  private readonly abbild: readonly Abbild[];
  private readonly erstesBild: () => void;
  private readonly weg: () => void;
  private felder: readonly Feld[] = [];
  private hoehe = 1;
  private pausiert = false;
  private ich: SimSnapshot;
  private readonly alt = { ort: new Vector3(), dreh: new Quaternion(), fov: 60 };

  constructor(h: FahrtHaken, w: MehrWirt, spieler: readonly Geraet[], a: HeimAnzeige, spiel: Spiel, erstesBild: () => void, weg: () => void) {
    this.h = h; this.w = w; this.a = a; this.spieler = spieler; this.erstesBild = erstesBild; this.weg = weg;
    this.ich = h.stand();
    const p1 = w.audio instanceof TonMaschine ? w.audio : null, e = EINGRIFF.get(h.world), { pos, forward } = this.ich.skater;
    this.mit = spieler.slice(1).map((g, i) => new Mitfahrer(i + 1, h, g, a.fenster[i + 1]!, p1));
    this.feuer = new FeuerBild(HEIM_BAELLE, spieler.length);
    this.abbild = spieler.map(() => ({ fuss: new Vector4(0, -999, 0, 0), kopf: new Vector3(0, -998, 0) }));
    this.group.name = 'heim';
    this.group.add(this.feuer.group, this.krone.group, ...this.mit.flatMap((m) => [m.figur.group, m.fx.group]));
    this.bereit = Promise.all(this.mit.map((m) => m.figur.bereit.then(() => durchblick(m.figur.rahmen))));
    this.start = { pos, dir: forward };
    this.p = new HeimPartie([{ stand: h.stand, punkte: (n) => setPunkte(h.world, n), umwerfen: () => e?.umwerfen(), tempo: (f) => e?.tempo(f), neueRunde: () => { e?.neueRunde(); setMeter(h.world, 0); }, stelle: h.stelle }, ...this.mit], createLevelRaycaster(h.built.collider), this.start);
    a.fenster.forEach((f, i) => {
      const v = new Vector3(), cam = this.kamera(i);
      f.hud.setProjector((q) => { v.set(q.x, q.y, q.z).project(cam); return { x: ((v.x + 1) / 2) * f.b, y: ((1 - v.y) / 2) * f.h, visible: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 }; });
    });
    this.lautstaerke();
    this.p.starte(spiel);
  }
  get phase(): HeimPartie['phase'] { return this.p.phase; }
  get frei(): boolean { return this.phase === 'frei' || this.phase === 'ergebnis'; }
  get steht(): boolean { return this.p.steht; }
  starte(spiel: Spiel): boolean { return this.p.starte(spiel); }
  /** Wer die Krone hat und wo sie schwebt, solange darum gespielt wird. */
  private kroneJetzt(): { readonly auf: Vec3; readonly wer: number } | null {
    const { p } = this, k = p.krone;
    return !p.umKrone || p.phase === 'ergebnis' ? null : { auf: k.wer === NIEMAND ? k.ort : this.bild(k.wer).skater.pos, wer: k.wer };
  }
  brichAb(): void { this.p.brichAb(); for (const f of this.a.fenster) f.hud.vorlauf(0); }
  private kamera(i: number): PerspectiveCamera { return i ? this.mit[i - 1]!.rig.camera : this.h.rig.camera; }
  private bild(i: number): SimSnapshot { return i ? this.mit[i - 1]!.view : this.ich; }
  private lautstaerke(): void { const sfx = this.w.optionen().sfxVolume; for (const m of this.mit) m.ton?.setVolumes({ music: 0, sfx }); }

  nachTick(events: readonly SimEvent[]): void { this.p.nachTick([events, ...this.mit.map((m) => m.schritt())]); }
  vorFigur(view: SimSnapshot, dt: number, alpha: number): void {
    const { p, feuer } = this;
    this.ich = view;
    // Steht die Welt, sammeln sich sonst alte Tastendrücke.
    if (this.pausiert || p.steht) for (const g of this.spieler.slice(1)) g.eingabe.nextTick();
    if (!this.pausiert) p.bild(dt);
    for (const m of p.meldungen.splice(0)) this.melde(m);
    this.mit.forEach((m, i) => { m.zeige(dt, p.steht ? 1 : alpha); merkeFigur(this.abbild[i + 1]!); });
    const krone = this.kroneJetzt();
    this.krone.zeige(krone?.auf ?? null, krone?.wer ?? NIEMAND, this.pausiert ? 0 : dt);
    feuer.jagd = krone !== null;
    feuer.beginne();
    for (const b of p.baelle) feuer.ball(b, b.von);
    for (let i = 0; i < p.n; i++) feuer.huelle(i, this.bild(i).skater.pos, p.darfBrennen && p.geschuetzt(i) && this.bild(i).skater.state !== 'Bail', dt);
    feuer.fertig(this.pausiert ? 0 : dt);
  }
  /** Ein Geräusch in der Welt hört man so laut wie der Spieler, der am nächsten dran ist. */
  private klang(was: string, ort: Vec3, kraft: number): void {
    let ohr = this.ich.skater, weit = Infinity;
    for (let i = 0; i < this.p.n; i++) { const s = this.bild(i).skater, d = Math.hypot(s.pos.x - ort.x, s.pos.y - ort.y, s.pos.z - ort.z); if (d < weit) { weit = d; ohr = s; } }
    this.w.audio.eigen?.({ was, ...ort, kraft, ton: 0 }, { ...ohr.pos, dx: ohr.forward.x, dz: ohr.forward.z });
  }
  private melde(m: HeimMeldung): void {
    const { a, w, p } = this, { fenster } = a;
    if (m.art === 'schuss') this.klang('mehrSchuss', m.ort, m.kraft);
    else if (m.art === 'verpufft') { this.feuer.knall(m.ort, m.kraft, m.von, false); this.klang('mehrPuff', m.ort, m.kraft); }
    else if (m.art === 'treffer') {
      const farbe = FARBEN[m.von]!;
      this.feuer.knall(m.ort, m.kraft, m.von, true);
      this.klang('mehrKnall', m.ort, m.kraft);
      fenster[m.wen]!.verlust(this.kamera(m.wen), m.verlust, null, farbe);
      fenster[m.von]!.verlust(this.kamera(m.von), m.verlust, m.ort, farbe);
      this.spieler[m.wen]!.eingabe.rumble('bail');
    } else if (m.art === 'krone') {
      this.klang(m.wer === NIEMAND ? 'kroneFaellt' : 'kroneDa', m.ort, 1);
      if (m.wer !== NIEMAND) this.spieler[m.wer]!.eingabe.rumble('gap');
      if (m.von !== NIEMAND) this.spieler[m.von]!.eingabe.rumble('bail');
    } else if (m.art === 'zaehlt') {
      a.ohneErgebnis();
      for (const f of fenster) f.hud.vorlauf(m.n);
      w.audio.uiSound(m.n > 0 ? 'move' : 'confirm');
    } else if (m.art === 'aus') fenster.forEach((f, i) => { if (this.p.ende[i] === null && this.bild(i).combo) f.hud.toast(t('Zeit um! Lande deine Kombo.'), 3); });
    else if (m.art === 'ergebnis') { a.zeigeErgebnis(m.punkte, m.sieger, p.spiel); w.audio.uiSound('confirm'); }
  }
  nachKamera(_cam: Camera, _b: number, _h: number, dt: number): void {
    const { p, a } = this;
    merkeFigur(this.abbild[0]!);
    for (const m of this.mit) m.nach(dt, this.pausiert);
    this.erstesBild();
    a.bild(p);
    const krone = this.kroneJetzt();
    a.fenster.forEach((f, i) => {
      const ich = this.bild(i).skater.pos, ball = naechsterBall(p.baelle, ich, (b) => b.von !== i);
      f.sicht.bild(this.kamera(i), f.b, f.h, dt, ich, Array.from({ length: p.n }, (_, k) => k).filter((k) => k !== i).map((k) => (krone?.wer === k ? null : this.bild(k).skater.pos)), ball && { ort: ball, farbe: FARBEN[ball.von]! });
      f.sicht.kroneBei(this.kamera(i), f.b, f.h, ich, krone && krone.wer !== i ? krone.auf : null, krone && krone.wer !== NIEMAND ? FARBEN[krone.wer]! : null);
    });
  }

  /** Die Fenster neu einteilen: derselbe Weg wie beim Ändern der Fenstergröße. */
  teileUm(neben: boolean): void { this.a.neben = neben; window.dispatchEvent(new Event('resize')); }
  format(breite: number, hoehe: number): number {
    const { stage } = this.h, felder = this.a.teile(breite, hoehe), { b, h } = felder[0]!, gl = stage.renderer.renderer, innen = stage.quality.innen ?? 1, dpr = gl.getPixelRatio();
    geteiltVon = this.p;
    this.felder = felder;
    this.hoehe = hoehe;
    TEIL.x = b / breite;
    TEIL.y = h / hoehe;
    setViewportSize(b * dpr * innen, h * dpr * innen);
    // Ein sehr breites Fenster zeigte sonst links und rechts verzerrte Ränder und kleine Figuren: etwas näher heran.
    for (let i = 0; i < this.p.n; i++) this.kamera(i).zoom = b / h > 2.4 ? BREIT_ZOOM : 1;
    for (const m of this.mit) { m.rig.setAspect(b / h); m.fx.setQuality(stage.quality); }
    return b / h;
  }
  /** Dieselbe Szene je Fenster einmal, nacheinander mit der Kamera jedes Spielers. Die Bildkette davor gibt es nur einmal. */
  zeichne(post: PostChain, dt: number): void {
    const { h, alt, felder } = this, cam = h.rig.camera, gl = h.stage.renderer.renderer, figuren = [h.skaterView.group, ...this.mit.map((m) => m.figur.group)];
    alt.ort.copy(cam.position); alt.dreh.copy(cam.quaternion); alt.fov = cam.fov;
    gl.setScissorTest(true);
    felder.forEach((f, i) => {
      const a = this.abbild[i]!;
      if (i) {
        const { position, quaternion, fov } = this.kamera(i), s = this.bild(i);
        this.blick(position, quaternion, fov);
        h.lighting.update(s.skater.pos);
        h.lighting.group.updateMatrixWorld();
        h.levelView.update(s, 0);
      }
      cam.layers.mask = 1 | (1 << (EBENE + i));
      LOOK.lookFigur.value.copy(a.fuss);
      LOOK.lookFigurK.value.copy(a.kopf);
      // Das vorige Bild gehört dem anderen Fenster: Daraus darf sich nichts spiegeln.
      LOOK.lookVorAn.value.x = 0;
      gl.setViewport(f.x, this.hoehe - f.y - f.h, f.b, f.h);
      gl.setScissor(f.x, this.hoehe - f.y - f.h, f.b, f.h);
      figuren.forEach((g, k) => { g.visible = k === i || !imWeg(cam, this.bild(k).skater.pos); });
      // Zwischen den Fenstern bewegt sich nur das Licht: Die Lage aller übrigen Teile steht seit dem ersten fest.
      h.scene.matrixWorldAutoUpdate = i === 0;
      post.render(i ? 0 : dt);
    });
    h.scene.matrixWorldAutoUpdate = true;
    for (const g of figuren) g.visible = true;
    gl.setScissorTest(false);
    gl.setViewport(0, 0, h.stage.width, h.stage.height);
    this.blick(alt.ort, alt.dreh, alt.fov);
  }
  private blick(ort: Vector3, dreh: Quaternion, fov: number): void {
    const cam = this.h.rig.camera;
    cam.position.copy(ort);
    cam.quaternion.copy(dreh);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  pause(an: boolean): void {
    this.pausiert = an;
    for (const m of this.mit) m.ton?.setPaused(an);
    if (an) { for (const g of this.spieler) g.eingabe.setRumbleLoop(null); return; }
    // In der Pause lassen sich Sprache und Lautstärke ändern.
    this.lautstaerke();
    for (const f of this.a.fenster) f.hud.beschrifte();
  }
  probe(s: SimSnapshot): void {
    const { h } = this, nur = (o: Group['children'][number], i: number): void => o.traverse((e) => e.layers.set(EBENE + i));
    [h.fx.group, ...this.mit.map((m) => m.fx.group)].forEach((g, i) => { for (const o of g.children) if (o.userData.nurEigen) nur(o, i); });
    // Den Umriss hinter einer Wand sieht jeder nur von sich selbst. Sonst verriete er, wo die anderen stecken.
    [h.skaterView.rahmen, ...this.mit.map((m) => m.figur.rahmen)].forEach((r, i) => r.traverse((o) => { if (o.name === 'durchblick') o.layers.set(EBENE + i); }));
    h.rig.camera.layers.enableAll();
    for (const m of this.mit) m.figur.update(m.view, 0);
    this.feuer.probe(s.skater.pos);
    this.krone.probe(s.skater.pos);
  }
  ruhe(): void { this.feuer.ruhe(); this.krone.ruhe(); this.h.rig.camera.layers.mask = 1 | (1 << EBENE); }
  dispose(): void {
    this.weg();
    if (geteiltVon === this.p) {
      geteiltVon = null;
      TEIL.x = TEIL.y = 1;
      this.h.stage.renderer.resize(this.h.stage.width, this.h.stage.height);
    }
    for (const m of this.mit) m.dispose();
    this.feuer.dispose();
    this.krone.dispose();
    this.a.dispose();
  }
}
