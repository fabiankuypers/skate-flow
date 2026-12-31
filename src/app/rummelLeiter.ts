/**
 * src/app/rummelLeiter.ts: übersetzt den Stand des Fahrkerns und die Musik in die Lage des Rummels (look/weit/rummel.ts), je Bild einmal
 * vor allem anderen. Kein Weg zurück in den Fahrkern.
 */
import type { SimEvent } from '../core/events';
import type { SimSnapshot, Vec3 } from '../core/types';
import { TUNING } from '../core/tuning';
import { LOOK } from '../look/shared';
import { HIMMEL_FARBEN } from '../look/weit/himmel';
import { RUMMEL, spurWeiter, type Tat } from '../look/weit/rummel';
import { stufeVon } from '../render/fx/show';

/** Ohne Musik: 110 Schläge je Minute. */
const GRUND_TAKT = 110 / 60;
const AN_S = 1.5, AUS_S = 2.5;
/** Normaler Modus: höchstens so aufgeregt sind die Leute. */
const RUHIG_WILD = 0.3;

export class RummelLeiter {
  private takt = 0;
  private wahnSeit = -1;
  private wahnDauer = 26;
  private welle = { x: 0, z: 0, alter: 9, kraft: 0 };
  private puls = { x: 0, z: 0, alter: 9, kraft: 0 };
  private vier = 0;
  private reisen = 0;
  private flugS = 0;
  private flugGrab = false;
  private flugTricks: string[] = [];
  private letzteSchiene: string | null = null;
  private readonly alt = { x: 0, z: 0 };

  onEvent(e: SimEvent): void {
    const tat = (art: Tat['art'], p: Vec3, kraft: number): void => {
      RUMMEL.tat = { n: RUMMEL.tat.n + 1, art, t: RUMMEL.t, x: p.x, y: p.y, z: p.z, kraft: Math.max(0, Math.min(1, kraft)) };
    };
    const hier = { x: RUMMEL.x, y: RUMMEL.y, z: RUMMEL.z };
    const stoss = (p: Vec3, kraft: number): void => { if (!RUMMEL.ruhig) this.welle = { x: p.x, z: p.z, alter: 0, kraft: Math.min(1, kraft) }; };
    switch (e.type) {
      case 'runStart': LOOK.lookWelleC.value.set((HIMMEL_FARBEN[e.levelId] ?? HIMMEL_FARBEN.arroyo!)[1]); this.wahnSeit = -1; RUMMEL.krone = false; RUMMEL.wild = RUMMEL.wahn = 0; tat('start', hier, 0); break;
      case 'land':
        tat('landung', e.pos, e.speed / 26);
        RUMMEL.flug = { n: RUMMEL.flug.n + 1, ...e.pos, fall: Math.max(0, RUMMEL.fahrt.hoch - e.pos.y), luftS: this.flugS, grab: this.flugGrab, rueck: RUMMEL.fahrt.rueck, tricks: this.flugTricks };
        this.flugTricks = [];
        break;
      case 'trickStart': this.flugTricks.push(e.trickId); break;
      case 'pop': this.flugTricks = []; break;
      case 'comboBanked': {
        const k = Math.log10(Math.max(1, e.final / 1500)) / 2;
        RUMMEL.abzug = { n: RUMMEL.abzug.n + 1, punkte: e.final };
        if (e.final >= 5000) tat('bank', hier, k);
        if (e.final >= 15000) stoss(hier, 0.35 + k * 0.65);
        break;
      }
      case 'bail': tat('sturz', e.pos, e.speed / 26); break;
      case 'gap': tat('gap', hier, Math.min(1, e.base / 3000)); break;
      case 'schleuder': tat('schleuder', e.pos, 1); stoss(e.pos, 0.6); break;
      case 'flugring': tat('gap', e.pos, 0.4 + (0.6 * (e.nr + 1)) / e.von); break;
      case 'schub': tat('schleuder', e.pos, 0.7); stoss(e.pos, 0.6); break;
      case 'schlag': {
        const l = Math.hypot(e.dir.x, e.dir.z) || 1;
        if (e.teil === 'treffer') RUMMEL.hieb = { n: RUMMEL.hieb.n + 1, x: RUMMEL.x, y: RUMMEL.y, z: RUMMEL.z, dx: e.dir.x / l, dz: e.dir.z / l };
        break;
      }
      case 'beute': if (e.art === 'krempel') tat('krach', e.pos, e.speed / 26); break;
      case 'station': tat('bank', e.pos, 0.6); break;
      case 'runde': tat('bank', e.pos, 1); stoss(e.pos, 1); break;
      case 'skateComplete': tat('bank', e.pos, 1); stoss(e.pos, 1); break;
      case 'wahnStart':
        this.wahnSeit = 0;
        this.wahnDauer = e.dauerS;
        RUMMEL.nr = e.nr;
        RUMMEL.krone = false;
        RUMMEL.dauer = e.dauerS;
        tat('bank', e.pos, 1);
        stoss(e.pos, 1);
        break;
      case 'aufgabe':
        // Geschafft: Das Spektakel bleibt noch so lange, wie der Fahrkern sagt.
        if (e.stand === 'sieg' && this.wahnSeit >= 0) this.wahnDauer = this.wahnSeit + e.restS;
        if (e.stand !== 'weg') { tat('bank', e.pos, 1); stoss(e.pos, 1); }
        break;
      case 'koenig':
        // Krone weg: Er staunt noch einen Moment und taucht dann ab.
        if (e.stand === 'sieg' && this.wahnSeit >= 0) {
          RUMMEL.dauer = this.wahnDauer = this.wahnSeit + TUNING.F_KOENIG_ABGANG_S;
          RUMMEL.krone = true;
        }
        if (e.stand !== 'weg') { tat('bank', e.pos, 1); stoss(e.pos, 1); }
        break;
      default: break;
    }
  }

  update(s: SimSnapshot, dt: number, puls: { readonly takt: number; readonly schlag: number } | undefined): void {
    const k = s.skater, R = RUMMEL, l = Math.hypot(k.forward.x, k.forward.z);
    // jeBild(t) bekommt gleich die Uhr der Bildwelt, die der Zeichenweg um dt weiterstellt.
    R.t = LOOK.lookTime.value + dt;
    this.takt += dt * GRUND_TAKT;
    R.takt = puls ? puls.takt : this.takt;
    const f = this.takt % 1;
    R.schlag = puls ? puls.schlag : Math.min(1, f / 0.06) * (1 - f) ** 1.6;
    R.stufe = s.combo ? stufeVon(s.combo.multiplier) : 0;
    [R.x, R.y, R.z] = [k.pos.x, k.pos.y, k.pos.z];
    if (l > 1e-3) { R.dx = k.forward.x / l; R.dz = k.forward.z / l; }
    R.tempo = k.speed;
    R.lupe = s.timeScale;
    R.luft = k.state === 'Air';
    if (s.reise && !R.reise) this.reisen++;
    R.reise = s.reise ? { n: this.reisen, ...s.reise } : null;
    const F = R.fahrt, m = Math.hypot(k.pos.x - this.alt.x, k.pos.z - this.alt.z), schiene = k.grind?.railId ?? null;
    this.alt.x = k.pos.x; this.alt.z = k.pos.z;
    if (R.luft) {
      if (F.zustand !== 'Air') { F.hoch = k.pos.y; this.flugS = 0; this.flugGrab = false; }
      F.hoch = Math.max(F.hoch, k.pos.y);
      this.flugS += dt;
      this.flugGrab ||= k.grabId !== null;
    }
    F.schieneM = schiene !== null && schiene === this.letzteSchiene ? F.schieneM + (m < 6 ? m : 0) : 0;
    F.schiene = this.letzteSchiene = schiene;
    F.zustand = k.state;
    F.manualS = k.state === 'Manual' ? F.manualS + dt : 0;
    F.nadel = s.balance?.needle ?? 0;
    F.trick = k.trickId;
    F.grab = k.grabId !== null;
    F.rueck = k.fakie;
    F.teile = s.combo?.elements.length ?? 0;
    F.faktor = s.combo?.multiplier ?? 0;
    if (this.wahnSeit >= 0) {
      this.wahnSeit += dt;
      R.seit = this.wahnSeit;
      // Verlängert wird weich, damit ein schon begonnener Abgang nicht zurückspringt.
      R.dauer = R.dauer < this.wahnDauer ? Math.min(this.wahnDauer, R.dauer + dt * 12) : this.wahnDauer;
      R.wahn = Math.max(0, Math.min(1, this.wahnSeit / AN_S, (R.dauer - this.wahnSeit) / AUS_S));
      if (this.wahnSeit > this.wahnDauer) this.wahnSeit = -1;
    } else R.wahn = 0;
    const auf = s.aufgabe;
    if (auf) R.fortschritt = auf.geschafft ? 1 : Math.min(1, auf.ist / Math.max(1, auf.soll));
    else if (R.wahn === 0) R.fortschritt = 0;
    R.eindruck = s.koenig?.eindruck ?? 0;
    R.runden = s.runde?.nr ?? 0;
    R.stationen = s.runde?.maske ?? 0;
    const alles = Math.max(R.wahn, Math.min(0.55, R.runden * 0.2), s.rush !== undefined ? 1 : 0, Math.min(1, R.stufe / 4 + (R.stufe > 0 && s.special.glowing ? 0.12 : 0)));
    if (R.fans) R.fans.hitze += (Math.max(0.12, alles) - R.fans.hitze) * (1 - Math.exp(-dt * 2.2));
    const will = R.ruhig ? Math.min(RUHIG_WILD, alles) : alles;
    R.wild += (will - R.wild) * (1 - Math.exp(-dt * (will > R.wild ? 2.2 : 0.7)));
    spurWeiter();
    // Lichtwellen (surfaces.ts): bei großen Taten, im Großereignis dazu leise alle vier Schläge.
    const vier = Math.floor(R.takt / 4);
    if (vier !== this.vier && R.wahn > 0.5 && !R.ruhig) this.puls = { x: R.x, z: R.z, alter: 0, kraft: 0.45 };
    this.vier = vier;
    for (const [w, u] of [[this.welle, LOOK.lookWelle], [this.puls, LOOK.lookPuls]] as const) {
      w.alter += dt;
      u.value.set(w.x, w.z, w.alter, w.alter < 6 ? w.kraft : 0);
    }
  }

  /** Für die Generalprobe vor dem Lauf: so tun, als liefe Großereignis nr seit so vielen Sekunden. Danach ruhe(). */
  probe(nr: 0 | 1, seit: number): void {
    Object.assign(RUMMEL, { nr, seit, wahn: 1, wild: 1, stufe: 4, probe: true, dauer: this.wahnDauer });
  }

  /** Alles auf Alltag (nach der Generalprobe und am Ende der Sitzung). `fans` bleibt: Das Turnier beginnt danach erst. */
  ruhe(): void {
    RUMMEL.nr = 0;
    RUMMEL.probe = RUMMEL.krone = false;
    RUMMEL.seit = RUMMEL.wahn = RUMMEL.wild = RUMMEL.stufe = RUMMEL.runden = RUMMEL.stationen = 0;
    this.welle.kraft = this.puls.kraft = 0;
    RUMMEL.reise = null;
    RUMMEL.rempler.length = RUMMEL.klaenge.length = 0;
    LOOK.lookWelle.value.set(0, 0, 9, 0);
    LOOK.lookPuls.value.set(0, 0, 9, 0);
  }
}
