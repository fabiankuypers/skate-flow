import {spielOper} from './oper';
/**
 * src/audio/engine.ts (audio track): the audio engine (REQ-AUD-01..03).
 * Graph: Geräusche + Signale + Stadt -> gameBus -> sfxBus (+ UI) -> master; Musik -> musicBus -> Pausentor -> master;
 * master -> Begrenzer -> Lautsprecher. Der Begrenzer ist eine weiche Kappung statt eines DynamicsCompressors:
 * der verzögert in Chrome alles um 6 ms (der Pop käme zu spät) und ließe die Musik unter jedem Pop pumpen.
 * Rummel: Publikum (publikum.ts), Großereignisse (wahn.ts) und Dauerklänge der Kisten (dauer.ts) laufen über eigene Wege in gameBus;
 * der Taktgeber (puls.ts) hört am Musikweg mit, vor dem Ducken.
 * Einzelgeräusche: eventMap.ts -> schlaege.ts (Aufnahmen aus bank.ts), Rückfall voices.ts (Synthese). Rollen,
 * Grind, Stadt: fahrschleifen.ts, Rückfall loops.ts; Wind immer loops.ts. Musik: Playlist (playlist.ts) oder
 * eigene Dateien (userMusic.ts), Rückfall das synthetische Lied (songs.ts, music.ts). Before init() every method is a silent no-op (node tests, ?autostart).
 */

import type { Klang, Rempler } from '../look/weit/rummel';
import type { SimEvent } from '../core/events';
import { TUNING } from '../core/tuning';
import { UHR_ENG_S, uhrSchlag } from '../core/uhr';
import { DEFAULT_OPTIONS, type LevelId, type SimSnapshot, type SkaterStateName } from '../core/types';
import { TonBank, type AtmoName } from './bank';
import { atmoVon } from './atmo';
import { fallStaerke, voicesForEvent } from './eventMap';
import { EFFEKT_DAUER, Halter } from './dauer';
import { GrindTon, ROLL_KLANG, RollTon, StadtTon } from './fahrschleifen';
import { GrindLoop, RollLoop, StromLoop, WindLoop } from './loops';
import { BONELESS_FANG_PHASE } from '../render/skater/poses';
import { MusicPlayer } from './music';
import { STUECKE } from './playlist';
import { FilmTon } from './filmTon';
import { Publikum } from './publikum';
import { Musikohr, Taktgeber, type Puls } from './puls';
import { RummelBank, rummelOrt } from './rummelBank';
import { Eigenklang } from './eigen';
import { Remplerstimmen } from './rempler';
import { OrtsRufe, nass } from './rufe';
import { spielSchlag } from './schlaege';
import { SONGS } from './songs';
import { Stimmen } from './stimmen';
import { SILENT, clamp01, finite, gain, glide } from './synth';
import type { AudioEngine, AudioVolumes, MusicTrack, MusikTitel, UiSound } from './types';
import { Flaechen, type Untergrund } from './untergrund';
import { SpielPlaylist, UserPlaylist } from './userMusic';
import { WAHN_EINSCHLAG_S, playVoice, type VoiceId, type VoiceParams } from './voices';
import { Wahnsinn } from './wahn';

/** States in which the wheels are on the ground and roll. */
const ROLL_STATES: readonly SkaterStateName[] = ['Grounded', 'Crouch', 'LandWindow', 'Manual', 'RevertWindow'];
/** A manual rides on two wheels: quieter roll. */
const MANUAL_ROLL_SCALE = 0.55;
/** Abstand der Achsen: so weit liegen die beiden Klicks einer Fuge auseinander. */
const ACHSEN_M = 0.4;
/** Endet die Kombo zu Fuß mit so wenig Rest, war die Zeit um. */
const UHR_AUS_S = 0.1;
const GAP_NACH_LANDUNG_S = 0.045;
const SPECIAL_VORRANG_S = 0.12;
/** Beginnt der Wahnsinn so kurz nach einer geschafften Runde, gehört ihm die Fanfare. */
const MIT_FANFARE_S = 0.5;
/** Kommt Special kurz nach einem Gap, wartet nur sein Ton, damit man beide einzeln hört. */
const SPECIAL_NACH_GAP_S = 0.1;
/** −4 dB. */
const GAP_LEISER = 0.63;
const UI_VOICE: Readonly<Record<UiSound, VoiceId>> = {
  move: 'uiMove', confirm: 'uiConfirm', back: 'uiBack', error: 'uiError', toast: 'uiToast',
};
/** Small offset so a voice never starts in the past of the audio clock. */
const START_PAD_S = 0.001;
const PAUSE_FADE_S = 0.03;
const MUSIC_START_PAD_S = 0.06;

interface Graph {
  readonly master: GainNode;
  readonly limiter: WaveShaperNode;
  readonly musicBus: GainNode;
  /** Geht beim Einschlag des Wahnsinns kurz zurück. */
  readonly musicDuck: GainNode;
  /** Tiefpass für die Zeitlupe: offen, solange kein Kinoblick läuft. */
  readonly musicKino: BiquadFilterNode;
  readonly musicGate: GainNode;
  readonly userGain: GainNode;
  readonly sfxBus: GainNode;
  readonly gameBus: GainNode;
  readonly signalBus: GainNode;
  readonly atmoBus: GainNode;
  readonly wahnBus: GainNode;
  readonly publikumBus: GainNode;
  readonly uiBus: GainNode;
  readonly synthGain: GainNode;
}

/** Kennlinie des Begrenzers für Eingänge bis ±2: unter der Schwelle unverändert, darüber weich gegen 0,98. */
function kappung(schwelleDb: number): Float32Array<ArrayBuffer> {
  const n = 8193;
  const c = new Float32Array(new ArrayBuffer(n * 4));
  const s = Math.min(0.95, Math.pow(10, finite(schwelleDb, -3) / 20));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 4 - 2;
    const a = Math.abs(x);
    c[i] = a <= s ? x : Math.sign(x) * (s + (0.98 - s) * Math.tanh((a - s) / (0.98 - s)));
  }
  return c;
}

/** Eigene Dateien: der Dateiname ohne Endung. */
function dateiTitel(f: File): MusikTitel {
  return { titel: f.name.replace(/\.[^.]+$/, ''), kuenstler: '' };
}

/** Ort der Tondateien, oder null ohne Browser (Tests in node). */
function tonBasis(): string | null {
  return typeof document === 'undefined' ? null : new URL(`${import.meta.env?.BASE_URL ?? './'}ton/`, document.baseURI).href;
}

function curve(v: number): number {
  return Math.pow(clamp01(finite(v, 0)), TUNING.AUDIO_VOLUME_CURVE);
}

export class TonMaschine implements AudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private graph: Graph | null = null;
  private initPromise: Promise<void> | null = null;
  private volumes: AudioVolumes = { music: DEFAULT_OPTIONS.musicVolume, sfx: DEFAULT_OPTIONS.sfxVolume };
  private paused = false;
  private track: MusicTrack | null = null;
  private player: MusicPlayer | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly playlist = new UserPlaylist();
  private userMode = false;
  /** Mitgelieferte Stücke; null ohne Browser oder wenn keins abspielbar war. */
  private stuecke: SpielPlaylist | null = null;
  private readonly titelHoerer = new Set<(t: MusikTitel) => void>();
  readonly bank: TonBank;
  private readonly stimmen = new Stimmen();
  readonly flaechen = new Flaechen();
  private roll: RollLoop | RollTon | null = null;
  private grind: GrindLoop | GrindTon | null = null;
  private wind: WindLoop | null = null;
  private stadt: StadtTon | null = null;
  private stadtName: AtmoName | null = null;
  private crackDistM = 0;
  /** Höchster Punkt seit dem Abheben, für die Fallhöhe. */
  private scheitelY = 0;
  private flugS = 0;
  /** Stoppuhr zu Fuß: letzter Schlag und letzter Rest in Sekunden, null = läuft nicht. */
  private uhr: { schlag: number; restS: number } | null = null;
  private flipLief = false;
  /** Der Boneless läuft und der Fuß ist noch nicht wieder auf dem Brett. */
  private bonelessOffen = false;
  private strom: StromLoop | null = null;
  /** Uhrzeit der letzten Landung und des letzten Special-Tons, damit sich Signale nicht verdecken. */
  private landungT = -1;
  private specialT = -1;
  private gapT = -1;
  /** Letzte waagerechte Fahrtrichtung, für die Querbeschleunigung. */
  private kurs: number | null = null;
  private querMs2 = 0;
  private boden: Untergrund = 'beton';
  /** Gaps der laufenden Kombo: jeder klingt eine Stufe höher. */
  private gaps = 0;
  private removeUnlock: (() => void) | null = null;
  private lastMix = '';
  private rufe: OrtsRufe | null = null;
  private karte: LevelId | null = null;
  private schwelle: number | null = null;
  private readonly taktgeber = new Taktgeber();
  private ohr: Musikohr | null = null;
  readonly rummel: RummelBank;
  private readonly publikum: Publikum;
  private readonly eigenklang = new Eigenklang();
  private imKino = false;
  private readonly remplerstimmen: Remplerstimmen;
  private readonly wahn: Wahnsinn;
  private readonly effektTon = new Halter();
  /** Stimmen und Filmszenen der Geschichte. */
  readonly film: FilmTon;
  /** Wie dicht die Beute gerade kommt: je dichter, desto leiser jedes Stück. */
  private beuteDichte = 0;
  private beuteT = 0;
  private rundeT = -9;

  /** Nur die Geräusche eines Fahrers, ohne Musik, Umgebung und Publikum: für weitere Spieler an einem Bildschirm. */
  private readonly beiwagen: boolean;

  constructor(bank: TonBank, rummel: RummelBank = new RummelBank(tonBasis() ?? ''), beiwagen = false) {
    this.beiwagen = beiwagen;
    this.bank = bank;
    this.rummel = rummel;
    this.publikum = new Publikum(rummel);
    this.film = new FilmTon(rummel, () => (this.ctx && this.graph ? { ctx: this.ctx, out: this.graph.sfxBus, musik: this.graph.musicDuck.gain } : null));
    this.remplerstimmen = new Remplerstimmen(rummel.zufall);
    this.wahn = new Wahnsinn(rummel);
    this.playlist.onTitel = (f) => {
      this.taktgeber.neu();
      for (const cb of this.titelHoerer) cb(dateiTitel(f));
    };
  }

  /** Eingang des Musikwegs (Hörproben spielen hier eine Datei ein). */
  get musikEingang(): AudioNode | null {
    return this.graph?.musicBus ?? null;
  }

  /** Takt für das Bild. */
  get puls(): Puls {
    return this.taktgeber;
  }

  get kontext(): AudioContext | null {
    return this.ctx;
  }

  get ready(): boolean {
    return this.graph !== null;
  }

  get suspended(): boolean {
    return this.ctx !== null && this.ctx.state === 'suspended';
  }

  init(context?: AudioContext): Promise<void> {
    if (!this.initPromise) this.initPromise = this.doInit(context);
    return this.initPromise;
  }

  private async doInit(context?: AudioContext): Promise<void> {
    let ctx: AudioContext;
    try {
      ctx = context ?? new AudioContext({ latencyHint: 'interactive' });
    } catch {
      this.initPromise = null;
      return;
    }
    this.ctx = ctx;
    this.ownsContext = !context;
    this.graph = this.buildGraph(ctx);
    this.applyMix();
    this.ohr = Musikohr.an(ctx, this.graph.musicBus);
    const basis = this.beiwagen ? null : tonBasis();
    if (basis !== null) {
      this.rufe = new OrtsRufe(basis);
      void this.rufe.lade();
      if (!this.rummel.bereit) void this.rummel.lade();
      if (!this.bank.bereit) void this.bank.lade(ctx, basis);
      if (typeof ctx.createMediaElementSource === 'function') this.stuecke = this.baueStuecke(basis);
    }
    if (ctx.state !== 'running') {
      // Listen for a real gesture first: a resume() without user activation (a pad-only start, or
      // ?autostart) may stay pending until one comes, and awaiting it here would hang the init.
      this.waitForGesture(ctx);
      void ctx.resume().catch(() => undefined);
    }
    if (this.track !== null) this.startMusic();
    this.scheduleTick();
  }

  /** ?autostart: the context was made outside a gesture; resume on the first real one (REQ-AUD-03). */
  private waitForGesture(ctx: AudioContext): void {
    if (typeof window === 'undefined') return;
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const remove = (): void => {
      for (const ev of events) window.removeEventListener(ev, unlock, true);
      this.removeUnlock = null;
    };
    const unlock = (): void => {
      void ctx.resume().then(() => {
        if (ctx.state === 'running') remove();
      }, () => undefined);
    };
    for (const ev of events) window.addEventListener(ev, unlock, true);
    this.removeUnlock = remove;
  }

  private buildGraph(ctx: AudioContext): Graph {
    const master = gain(ctx, TUNING.AUDIO_MASTER_GAIN);
    const limiter = ctx.createWaveShaper();
    // Die Kennlinie reicht von −2 bis 2, der Knoten selbst nur von −1 bis 1.
    master.connect(gain(ctx, 0.5)).connect(limiter).connect(ctx.destination);
    const musicGate = gain(ctx, 1);
    const musicBus = gain(ctx, 1);
    const musicDuck = gain(ctx, 1);
    const musicKino = ctx.createBiquadFilter();
    musicKino.type = 'lowpass'; musicKino.frequency.value = 20000; musicKino.Q.value = 0.8;
    musicBus.connect(musicDuck).connect(musicKino).connect(musicGate).connect(master);
    const userGain = gain(ctx, TUNING.AUDIO_USER_MUSIC_GAIN);
    userGain.connect(musicBus);
    const synthGain = gain(ctx, TUNING.AUDIO_SYNTH_MUSIC_GAIN);
    synthGain.connect(musicBus);
    const sfxBus = gain(ctx, 1);
    sfxBus.connect(master);
    const bus = (nach: AudioNode, v: number): GainNode => {
      const g = gain(ctx, v);
      g.connect(nach);
      return g;
    };
    const gameBus = bus(sfxBus, 1);
    return {
      master, limiter, musicBus, musicDuck, musicKino, musicGate, userGain, synthGain, sfxBus, gameBus,
      signalBus: bus(gameBus, TUNING.AUDIO_SIGNAL_GAIN), atmoBus: bus(gameBus, TUNING.AUDIO_ATMO_GAIN), uiBus: bus(sfxBus, 1),
      wahnBus: bus(gameBus, TUNING.AUDIO_WAHN_GAIN), publikumBus: bus(gameBus, TUNING.AUDIO_PUBLIKUM_GAIN),
    };
  }

  /** Push the live TUNING mix levels and the Options volumes into the graph. */
  private applyMix(): void {
    const g = this.graph;
    const ctx = this.ctx;
    if (!g || !ctx) return;
    const key = `${TUNING.AUDIO_MASTER_GAIN}|${TUNING.AUDIO_MUSIC_BUS_GAIN}|${TUNING.AUDIO_SFX_BUS_GAIN}|${TUNING.AUDIO_USER_MUSIC_GAIN}|${TUNING.AUDIO_VOLUME_CURVE}|${TUNING.AUDIO_LIMITER_THRESHOLD_DB}|${TUNING.AUDIO_SYNTH_MUSIC_GAIN}|${TUNING.AUDIO_SIGNAL_GAIN}|${TUNING.AUDIO_ATMO_GAIN}|${TUNING.AUDIO_WAHN_GAIN}|${TUNING.AUDIO_PUBLIKUM_GAIN}|${this.volumes.music}|${this.volumes.sfx}`;
    if (key === this.lastMix) return;
    this.lastMix = key;
    const now = ctx.currentTime;
    glide(g.master.gain, TUNING.AUDIO_MASTER_GAIN, now);
    glide(g.musicBus.gain, TUNING.AUDIO_MUSIC_BUS_GAIN * curve(this.volumes.music), now);
    glide(g.sfxBus.gain, TUNING.AUDIO_SFX_BUS_GAIN * curve(this.volumes.sfx), now);
    glide(g.userGain.gain, TUNING.AUDIO_USER_MUSIC_GAIN, now);
    glide(g.synthGain.gain, TUNING.AUDIO_SYNTH_MUSIC_GAIN, now);
    glide(g.signalBus.gain, TUNING.AUDIO_SIGNAL_GAIN, now);
    glide(g.atmoBus.gain, TUNING.AUDIO_ATMO_GAIN, now);
    glide(g.wahnBus.gain, TUNING.AUDIO_WAHN_GAIN, now);
    glide(g.publikumBus.gain, TUNING.AUDIO_PUBLIKUM_GAIN, now);
    if (this.schwelle !== TUNING.AUDIO_LIMITER_THRESHOLD_DB) {
      this.schwelle = TUNING.AUDIO_LIMITER_THRESHOLD_DB;
      g.limiter.curve = kappung(this.schwelle);
    }
  }

  // --- music ---------------------------------------------------------------------------------

  private scheduleTick(): void {
    if (this.timer !== null || !this.ctx) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pumpMusic();
      if (this.ctx) this.scheduleTick();
    }, TUNING.AUDIO_SCHEDULER_MS);
  }

  private pumpMusic(): void {
    const ctx = this.ctx;
    if (!ctx || this.paused || !this.player || ctx.state !== 'running') return;
    this.player.pump(ctx.currentTime + TUNING.AUDIO_LOOKAHEAD_S);
  }

  private baueStuecke(basis: string): SpielPlaylist {
    const l = new SpielPlaylist(basis, STUECKE);
    l.onTitel = (t) => {
      this.taktgeber.neu();
      for (const cb of this.titelHoerer) cb({ titel: t.titel, kuenstler: t.kuenstler });
    };
    l.onAusfall = () => {
      this.stuecke = null;
      this.startMusic();
    };
    return l;
  }

  get nowPlaying(): MusikTitel | null {
    const t = this.stuecke?.isPlaying ? this.stuecke.aktuell : null;
    if (t) return { titel: t.titel, kuenstler: t.kuenstler };
    const f = this.playlist.isPlaying ? this.playlist.aktuell : null;
    return f ? dateiTitel(f) : null;
  }

  onNowPlaying(cb: (t: MusikTitel) => void): () => void {
    this.titelHoerer.add(cb);
    return () => this.titelHoerer.delete(cb);
  }

  nextTrack(): void {
    if (this.playlist.isPlaying) this.playlist.next();
    else if (this.stuecke?.isPlaying) this.stuecke.next();
  }

  private startMusic(): void {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return;
    // Regler auf null heißt aus: nichts dekodieren, was niemand hört.
    const an = this.track !== null && this.volumes.music > 0;
    const wantUser = this.userMode && this.playlist.count > 0 && an;
    if (wantUser) {
      this.stopSynth();
      this.stuecke?.pause();
      if (!this.paused) this.playlist.play(ctx, g.userGain);
      return;
    }
    this.playlist.pause();
    if (!an || this.track === null) {
      this.stopSynth();
      this.stuecke?.pause();
      return;
    }
    if (this.stuecke) {
      this.stopSynth();
      if (!this.paused) this.stuecke.play(ctx, g.musicBus);
      return;
    }
    if (this.player && this.player.song.id === this.track && this.player.isRunning) return;
    this.stopSynth();
    this.player = new MusicPlayer(ctx, g.synthGain, SONGS[this.track]);
    this.player.start(ctx.currentTime + MUSIC_START_PAD_S);
    this.pumpMusic();
  }

  private stopSynth(): void {
    if (this.player && this.ctx) this.player.stop(this.ctx.currentTime);
    this.player = null;
  }

  playMusic(track: MusicTrack | null): void {
    this.track = track;
    this.startMusic();
  }

  loadUserMusic(files: readonly File[]): Promise<number> {
    const n = this.playlist.load(files);
    if (this.userMode) this.startMusic();
    return Promise.resolve(n);
  }

  useUserMusic(on: boolean): void {
    this.userMode = on;
    if (!on) this.playlist.stop();
    this.startMusic();
  }

  setVolumes(v: AudioVolumes): void {
    this.volumes = { music: clamp01(finite(v.music, 0)), sfx: clamp01(finite(v.sfx, 0)) };
    this.applyMix();
    if (this.track !== null) this.startMusic();
  }

  // --- SFX -----------------------------------------------------------------------------------

  onEvent(e: SimEvent): void {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return;
    if (e.type === 'comboBanked' || e.type === 'comboLost' || e.type === 'runStart') this.gaps = 0;
    if (!this.beiwagen) this.publikum.onEvent(ctx, g.publikumBus, e);
    if (e.type === 'wahnStart') this.ducke();
    else if (e.type === 'runde') this.rundeT = ctx.currentTime;
    for (const call of voicesForEvent(e)) {
      const out = call.bus === 'ui' ? g.uiBus : call.bus === 'signal' ? g.signalBus : g.gameBus;
      let params: VoiceParams | undefined = call.params;
      let nachS = 0;
      // Eine geschaffte Runde löst das laufende Ereignis ab: Der Ausklang fiele mitten in die Fanfare.
      if (e.type === 'wahnEnde' && ctx.currentTime - this.rundeT < MIT_FANFARE_S) continue;
      // Wer ins Trockene fällt, macht keinen Platscher.
      if (e.type === 'draussen' && call.voice === 'platsch' && !(this.karte && nass(this.karte, e.pos))) continue;
      // Die Aufnahme der Schleuder ist nur der Schlag der Feder; der Flugwind kommt aus der Synthese dazu.
      if ((call.voice === 'schleuder' || call.voice === 'platsch') && this.rufe?.einzeln(ctx, out, call.voice, TUNING.AUDIO_SPIELRUF_GAIN) && call.voice === 'platsch') continue;
      if (e.type === 'land') params = { ...params, intensity: fallStaerke(this.scheitelY - finite(e.pos.y, 0), e.vert) };
      else if (e.type === 'gap') {
        // Der Aufsatz zuerst, das Signal kurz dahinter; ein Special hat Vorrang.
        if (ctx.currentTime - this.landungT < 0.02) nachS = GAP_NACH_LANDUNG_S;
        params = { index: this.gaps++, intensity: ctx.currentTime - this.specialT < SPECIAL_VORRANG_S ? GAP_LEISER : 1 };
        this.gapT = ctx.currentTime + nachS;
      } else if (e.type === 'specialReady') nachS = Math.max(0, Math.min(SPECIAL_NACH_GAP_S + GAP_NACH_LANDUNG_S, this.gapT + SPECIAL_NACH_GAP_S - ctx.currentTime));
      else if (e.type === 'wahnStart' && ctx.currentTime - this.rundeT < MIT_FANFARE_S) params = { variant: 'runde' };
      else if (call.voice === 'stueck') params = { ...params, intensity: this.beutePegel(ctx.currentTime) };
      else if (call.voice === 'krempel' && this.krempel(g.gameBus, clamp01(finite(params?.intensity ?? 0.6, 0.6)))) continue;
      this.spiele(call.voice, out, params, nachS);
    }
    if (e.type === 'land') this.landungT = ctx.currentTime;
    if (e.type === 'specialReady') {
      this.specialT = ctx.currentTime;
      this.stimmen.senke('gap', GAP_LEISER, SPECIAL_VORRANG_S, ctx.currentTime);
    }
    if (e.type === 'pop') this.scheitelY = finite(e.pos.y, 0);
    if (e.type === 'grindStart' || e.type === 'grindSwitch') this.ensureGrind(e.railKind);
    else if (e.type === 'grindEnd' || e.type === 'bail') this.stopGrind();
  }

  /** Geräusch einer Karteneigenheit. */
  eigen(k: Klang, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }): void {
    if (this.ctx && this.graph && !this.paused) this.eigenklang.spiele(this.ctx, this.graph.gameBus, k, ohr, TUNING.AUDIO_EIGEN_GAIN);
  }

  /** Jemand wurde geschubst, schimpft oder freut sich wieder (look/weit/mengeSchubs.ts). */
  rempler(r: Rempler, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }): void {
    if (this.ctx && this.graph && !this.paused) this.remplerstimmen.spiele(this.ctx, this.graph.gameBus, r, ohr, TUNING.AUDIO_REMPLER_GAIN);
  }

  /** Zeitlupe im Raum: Die Musik klingt wie durch eine Wand, ein Rauschen zieht hinein und wieder hinaus. */
  private kinoTon(ctx: AudioContext, g: Graph, kino: number): void {
    const an = kino > 0.15;
    if (an === this.imKino) return;
    this.imKino = an;
    g.musicKino.frequency.cancelScheduledValues(ctx.currentTime);
    g.musicKino.frequency.setTargetAtTime(an ? TUNING.F_KINO_MUSIK_HZ : 20000, ctx.currentTime, an ? 0.07 : 0.16);
    if (!this.paused) this.eigenklang.spiele(ctx, g.gameBus, { was: an ? 'cangguLupeAn' : 'cangguLupeAus', x: 0, y: 0, z: 0, kraft: 1 }, { x: 0, y: 0, z: 0, dx: 0, dz: -1 }, TUNING.AUDIO_EIGEN_GAIN);
  }

  /** Musik kurz zurück, wenn der Wahnsinn einschlägt, danach weich wieder nach vorn. */
  private ducke(): void {
    if (!this.ctx || !this.graph) return;
    const p = this.graph.musicDuck.gain, t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(TUNING.AUDIO_WAHN_DUCK, t + 0.15, 0.16);
    p.setTargetAtTime(1, t + WAHN_EINSCHLAG_S + 0.7, 0.45);
  }

  /** Acht Stück je Sekunde sollen klingeln, nicht nerven: Bei dichter Folge wird jedes leiser. */
  private beutePegel(t: number): number {
    this.beuteDichte = this.beuteDichte * Math.exp(-Math.max(0, t - this.beuteT) / 0.5) + 1;
    this.beuteT = t;
    return 1 / Math.sqrt(1 + 0.45 * Math.max(0, this.beuteDichte - 1));
  }

  /** Umgefahrener Krempel aus den Aufnahmen der Karte; false = keine da. */
  private krempel(out: AudioNode, tempo: number): boolean {
    const ctx = this.ctx, ort = rummelOrt(this.karte ?? 'arroyo');
    if (!ctx || !this.rummel.hol(ctx, ort)) return false;
    const platz = this.stimmen.platz(ctx, 'krempel', ctx.currentTime, out);
    if (!platz) return true;
    const z = this.rummel.zufall, pegel = TUNING.AUDIO_KREMPEL_GAIN * (0.35 + 0.65 * Math.pow(tempo, 0.8));
    platz.fertig(this.rummel.spiele(ctx, platz.out, ort, 'krempel', { pegel, rate: 0.9 + 0.12 * tempo + 0.14 * (z() - 0.5), seite: (z() - 0.5) * 0.5, tief: Math.min(ort === 'uluwatu' ? 4200 : 20000, 3500 + 9500 * tempo) }));
    return true;
  }

  /** Ein Einzelgeräusch: Aufnahme, sonst Synthese, unter der Stimmenbegrenzung. */
  spiele(voice: VoiceId, out: AudioNode, params: VoiceParams = {}, nachS = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + START_PAD_S + nachS;
    const platz = this.stimmen.platz(ctx, voice, t, out);
    if (!platz) return;
    const d = { ctx, out: platz.out, t };
    platz.fertig(spielSchlag(voice, d, params, this.bank) ?? playVoice(voice, d, params));
  }

  /** Kurzer Plopp und weiche Sinusglocken auf dem regelbaren Effektbus. */
  oper(art:string,n:number,signal:Parameters<NonNullable<import('./types').AudioEngine['oper']>>[2]):void{
    const ctx=this.ctx,bus=this.graph?.signalBus;
    if(ctx&&bus&&!this.paused)spielOper(ctx,bus,art,n,signal);
  }

  cab(art:string,n:number):void {
    const ctx=this.ctx,bus=this.graph?.signalBus;
    if(!ctx||!bus||this.paused)return;
    const ton=(ab:number,hz:number,ziel:number,dauer:number,pegel:number,typ:OscillatorType='triangle')=>{
      const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+ab;
      o.type=typ;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(ziel,t+dauer*.72);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(pegel,t+.012);
      g.gain.exponentialRampToValueAtTime(.0001,t+dauer);
      o.connect(g).connect(bus);o.start(t);o.stop(t+dauer);
    };
    if(n<0){
      for(let j=0;j<4;j++)ton(j*.16,art==='daecher'?680:270,j%2?370:155,.28,.09,'square');
      return;
    }
    if(art==='kugel'||art==='reifen'){
      ton(0,art==='kugel'?180:104,37,.45,.37);
      for(let i=0;i<5;i++)ton(i*.039,210+i*123,60,.13,.09,'sawtooth');
    }else if(art==='fahne')ton(0,120,1250,.64,.26);
    else if(art==='rennen'){ton(0,940,470,.28,.17);ton(.12,600,1700,.29,.12);}
    else if(art==='daecher'){
      // Ein Hupen pro Dach. Auf den Bussen klingt der Doppelton im Manual nach.
      const hz=255*2**(([0,5,9,2,7,10,14,12,7,11,16,19][n-1]??0)/12);
      const dauer=n===2||n===8?1.56:.49;
      for(const h of [hz,hz*1.25])ton(0,h,h*.98,dauer,.08,'sawtooth');
      if(n>8)ton(.12,hz*.5,hz,.36,.076,'triangle');
      if(n===12)ton(.25,hz,hz*2,.77,.09);
    }else{
      const hz=art==='taxi'?235:390;
      for(const h of [hz,hz*1.25]){ton(0,h,h*.98,.34,.082,'sawtooth');ton(.165,h,h*1.25,.25,.058,'square');}
    }
  }

  zutat(nr:number, fertig:boolean):void {
    const ctx=this.ctx, bus=this.graph?.signalBus;
    if(!ctx || !bus || this.paused)return;
    const jetzt=ctx.currentTime;
    const ton=(ab:number,hz:number,ziel:number,dauer:number,pegel:number)=>{
      const o=ctx.createOscillator(), g=ctx.createGain(), t=jetzt+ab;
      o.frequency.setValueAtTime(hz,t);
      o.frequency.exponentialRampToValueAtTime(ziel,t+dauer*0.55);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(pegel,t+0.009);
      g.gain.exponentialRampToValueAtTime(0.0001,t+dauer);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t+dauer);
    };
    ton(0,315,78,0.16,0.24);
    const f=440*2**(nr<=6?nr/6:1+Math.log2(nr/6)*0.55);
    ton(0.025,f,f,0.49,0.095);
    ton(0.026,f*2.01,f*2.01,0.22,0.027);
    if(fertig)for(const k of [1.25,1.5,2])ton(0.06,440*k,440*k,0.85,0.063);
  }

  uiSound(kind: UiSound): void {
    const g = this.graph;
    if (g) this.spiele(UI_VOICE[kind], g.uiBus);
  }

  private stopStrom(): void {
    this.strom?.stop();
    this.strom = null;
  }

  private ensureGrind(kind: GrindLoop['kind']): GrindLoop | GrindTon | null {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return null;
    if (this.grind && this.grind.kind === kind) return this.grind;
    this.stopGrind();
    const s = this.bank.schleife(kind === 'rail' ? 'schiene' : kind === 'ledge' ? 'kante' : 'coping');
    this.grind = s ? new GrindTon(ctx, g.gameBus, this.bank, s, kind) : new GrindLoop(ctx, g.gameBus, kind);
    if (this.grind instanceof GrindTon) this.grind.reibe(TUNING.AUDIO_GRIND_GAIN, 0.6, 0, 0);
    else this.grind.set(TUNING.AUDIO_GRIND_GAIN * 0.3, 0.5);
    return this.grind;
  }

  private stopGrind(): void {
    this.grind?.stop();
    this.grind = null;
  }

  /** Brett in der Hand, Kombo lebt: Die Uhr tickt mit jedem Zeigersprung und klingelt, wenn die Zeit um ist. */
  private stoppuhr(snapshot: SimSnapshot, out: AudioNode): void {
    const rest = snapshot.onFoot?.combo ?? null;
    if (rest === null) {
      if (this.uhr && this.uhr.restS < UHR_AUS_S && snapshot.onFoot) this.spiele('uhrAus', out);
      this.uhr = null;
      return;
    }
    const restS = rest * TUNING.F_WALK_COMBO_S, schlag = uhrSchlag(restS, TUNING.F_WALK_COMBO_S);
    if (this.uhr?.schlag !== schlag) this.spiele('uhrTick', out, { index: schlag, variant: restS <= UHR_ENG_S ? 'eng' : 'ruhig', intensity: 0.71 + 0.29 * (1 - rest) });
    this.uhr = { schlag, restS };
  }

  update(snapshot: SimSnapshot | null, dtS: number): void {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return;
    this.applyMix();
    // Der Verzug bis zum Lautsprecher gehört ins Bild, nicht in die Trommeln.
    if (this.paused) this.taktgeber.halt(ctx.currentTime);
    else if (this.ohr) this.ohr.hoere(this.taktgeber, ctx.currentTime, finite(ctx.outputLatency ?? 0, 0));
    else this.taktgeber.messe(0, 0, ctx.currentTime);
    this.kinoTon(ctx, g, snapshot?.kino ?? 0);
    if (!snapshot) {
      // In der Pause ist gameBus zu: Alles bleibt stehen und geht danach weiter. Im Menü ist wirklich Schluss.
      if (!this.paused) {
        this.publikum.stop();
        this.wahn.stop();
        this.effektTon.stop();
      }
      this.roll?.set(0, 0);
      this.wind?.set(0, 0);
      this.stadt?.set(0, 0, 0.4);
      this.stopGrind();
      this.stopStrom();
      return;
    }
    const sk = snapshot.skater;
    const ratio = clamp01(finite(sk.speedRatio, 0));
    const speed = Math.max(0, finite(sk.speed, 0));

    const dt = Math.max(0, finite(dtS, 0));
    const inDerLuft = sk.state === 'Air';
    this.stoppuhr(snapshot, g.signalBus);

    // Fallhöhe: höchster Punkt des Flugs; am Boden und auf der Schiene zählt der Ort selbst.
    this.scheitelY = inDerLuft ? Math.max(this.scheitelY, finite(sk.pos.y, 0)) : finite(sk.pos.y, 0);

    // Querbeschleunigung aus der Drehung der Fahrtrichtung, leicht geglättet.
    const vx = finite(sk.vel.x, 0), vz = finite(sk.vel.z, 0);
    const kurs = !inDerLuft && Math.hypot(vx, vz) > 1 ? Math.atan2(vz, vx) : null;
    if (kurs !== null && this.kurs !== null && dt > 0) {
      const dreh = Math.atan2(Math.sin(kurs - this.kurs), Math.cos(kurs - this.kurs)) / dt;
      this.querMs2 += (Math.min(40, Math.abs(dreh) * Math.hypot(vx, vz)) - this.querMs2) * Math.min(1, dt * 30);
    } else this.querMs2 = 0;
    this.kurs = kurs;

    // Rollen: Aufnahme nach Untergrund, an der Wand ein raues Reiben.
    const wand = sk.state === 'Wallride';
    const manual = sk.state === 'Manual';
    const rolling = wand || (ROLL_STATES.includes(sk.state) && sk.contactPoint !== null && speed >= TUNING.AUDIO_ROLL_MIN_SPEED);
    // In der Luft bleibt der letzte Untergrund stehen, sonst wechselte die Schleife bei jedem Sprung.
    const boden: Untergrund = wand ? 'wand' : rolling ? this.flaechen.finde(snapshot.levelId, sk.surface?.surfaceId) : this.boden;
    this.boden = boden;
    const leise = snapshot.levelId==='oper'&&['O-piano','O-leise','O-takt'].includes(sk.surface?.surfaceId??'');
    const pegel = rolling ? (leise?.38:1)*TUNING.AUDIO_ROLL_GAIN * (0.22 + 0.78 * Math.pow(ratio, 0.8)) : 0;
    const schleife = this.bank.schleife(ROLL_KLANG[boden].aus);
    if (schleife) {
      if (!(this.roll instanceof RollTon) || this.roll.untergrund !== boden) {
        this.roll?.stop();
        this.roll = new RollTon(ctx, g.gameBus, this.bank, schleife, boden);
      }
      this.roll.fahre(pegel, ratio, manual, this.querMs2);
    } else {
      const surface = boden === 'holz' || boden === 'metall' ? 'wood' : 'concrete';
      if (!(this.roll instanceof RollLoop) || this.roll.surface !== surface) {
        this.roll?.stop();
        this.roll = new RollLoop(ctx, g.gameBus, surface);
      }
      this.roll.set(pegel * 0.12 * (manual ? MANUAL_ROLL_SCALE : 1), ratio);
    }

    // Fugen: Klick-Klack der beiden Achsen im Takt des Tempos, im Manual nur eine Achse.
    const [vielfach, laut] = ROLL_KLANG[boden].fuge;
    if (rolling && vielfach > 0 && TUNING.AUDIO_CRACK_LEVEL > 0) {
      this.crackDistM += speed * dt;
      const spacing = Math.max(0.1, TUNING.AUDIO_CRACK_SPACING_M * vielfach);
      if (this.crackDistM >= spacing) {
        this.crackDistM %= spacing;
        const intensity = TUNING.AUDIO_CRACK_LEVEL * laut * (0.35 + 0.65 * ratio) * (manual ? 0.7 : 1);
        this.spiele('crack', g.gameBus, { intensity });
        if (!manual && speed > 1) this.spiele('crack', g.gameBus, { intensity: intensity * 0.7 }, Math.min(0.12, ACHSEN_M / speed));
      }
    }

    // Grind: Tonhöhe nach Tempo, Helligkeit nach Balance.
    if (sk.state === 'Grind' && sk.grind) {
      const gr = this.ensureGrind(sk.grind.railKind);
      if (gr instanceof GrindTon) gr.reibe(TUNING.AUDIO_GRIND_GAIN, ratio, snapshot.balance?.needle ?? 0, dt);
      else gr?.set(TUNING.AUDIO_GRIND_GAIN * 0.42 * (0.5 + 0.5 * ratio), ratio);
    } else if (this.grind) {
      this.stopGrind();
    }
    if (sk.state === 'Grind' && sk.grind?.strom) (this.strom ??= new StromLoop(ctx, g.gameBus)).set(TUNING.AUDIO_STROM_GAIN * (0.6 + 0.4 * ratio), clamp01(speed / 30), 0.03);
    else this.stopStrom();

    // Flug: Rollen weg, nach und nach Wind; ein kurzes Tippen, wenn die Füße das Brett fangen.
    if (!this.wind) this.wind = new WindLoop(ctx, g.gameBus);
    this.flugS = inDerLuft ? this.flugS + dt : 0;
    // Auf den schnellen Fernleinen pfeift der Wind auch im Grind.
    const leine = sk.state === 'Grind' ? clamp01((speed - 17) / 7) : 0;
    this.wind.set(inDerLuft ? TUNING.AUDIO_WIND_GAIN * (0.3 + 0.7 * ratio) * clamp01((this.flugS - 0.1) / 0.4) : TUNING.AUDIO_WIND_GAIN * 1.25 * leine, ratio, inDerLuft || leine > 0 ? 0.1 : 0.03);
    const flip = sk.flipId !== null;
    if (this.flipLief && !flip && inDerLuft) this.spiele('fang', g.gameBus, { intensity: 0.6 });
    this.flipLief = flip;
    const bone = sk.pose === 'pop' && sk.poseVariant === 'boneless';
    if (this.bonelessOffen && inDerLuft && (!bone || sk.posePhase >= BONELESS_FANG_PHASE)) this.spiele('fang', g.gameBus, { intensity: 1, variant: 'boneless' });
    this.bonelessOffen = bone && inDerLuft && sk.posePhase < BONELESS_FANG_PHASE;

    // Umgebung der Karte; fehlt sie, die Stadt. Darüber die Rufe des Ortes.
    this.karte = snapshot.levelId;
    if (this.beiwagen) return;
    this.rufe?.update(ctx, g.gameBus, snapshot.levelId, dt, TUNING.AUDIO_RUF_GAIN);
    let name = atmoVon(snapshot.levelId);
    let atmo = this.bank.fordere(name);
    if (atmo === 'fehlt') atmo = this.bank.fordere((name = 'stadt'));
    if (typeof atmo !== 'string' && this.stadtName !== name) {
      this.stadt?.stop();
      this.stadt = new StadtTon(ctx, g.atmoBus, this.bank, atmo);
      this.stadtName = name;
    }
    this.stadt?.set(1, 0, 0.8);

    // Rummel: Zuschauer, Großereignis und der laufende Effekt der Wunderkiste.
    this.rummel.hol(ctx, rummelOrt(snapshot.levelId));
    const { innen, dauer } = this.taktgeber;
    this.publikum.update(ctx, g.publikumBus, snapshot, dt, innen, dauer);
    this.wahn.update(ctx, g.wahnBus, snapshot.levelId, snapshot.wahn, dt, innen, dauer);
    const id = snapshot.effekt?.id ?? null, Bau = id ? EFFEKT_DAUER[id] : undefined;
    this.effektTon.halte(Bau ? id : null, () => (Bau ? new Bau(ctx, g.gameBus) : null), TUNING.AUDIO_EFFEKT_GAIN, ratio, dt);
  }

  // --- lifecycle -----------------------------------------------------------------------------

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return;
    const now = ctx.currentTime;
    const level = paused ? SILENT : 1;
    g.musicGate.gain.setTargetAtTime(level, now, PAUSE_FADE_S);
    g.gameBus.gain.setTargetAtTime(level, now, PAUSE_FADE_S);
    if (paused) {
      this.playlist.pause();
      this.stuecke?.pause();
    } else {
      this.player?.resync(now + MUSIC_START_PAD_S);
      this.startMusic();
    }
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.stopSynth();
    this.stopGrind();
    this.stopStrom();
    this.roll?.stop();
    this.wind?.stop();
    this.publikum.stop();
    this.wahn.stop();
    this.effektTon.stop();
    this.ohr = null;
    this.stadt?.stop();
    this.stadt = null;
    this.stadtName = null;
    this.roll = null;
    this.wind = null;
    this.playlist.stop();
    this.stuecke?.stop();
    this.titelHoerer.clear();
    this.removeUnlock?.();
    this.graph?.master.disconnect();
    this.schwelle = null;
    this.graph = null;
    if (this.ownsContext) void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.initPromise = null;
  }
}

export function createAudioEngine(bank: TonBank = new TonBank()): AudioEngine {
  return new TonMaschine(bank);
}
