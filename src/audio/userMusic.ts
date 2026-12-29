import type { Stueck } from './playlist';

/**
 * src/audio/userMusic.ts (audio track): the player's own music folder (REQ-AUD-02, SPEC §15).
 * The player picks a folder (file input with webkitdirectory); the playable audio files become a
 * shuffled playlist played through one <audio> element routed into the music bus, so the Options
 * music slider still applies. Seine Dateien werden nie hochgeladen: files stay local object URLs.
 * Die mitgelieferte Playlist (playlist.ts) läuft über dieselbe Wiedergabe.
 */

const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba|webm)$/i;

export interface FileLike {
  readonly name: string;
  readonly type: string;
}

/** An audio file by MIME type, or by extension when the browser leaves the type empty. */
export function isPlayableAudioFile(f: FileLike): boolean {
  if (f.type) return f.type.startsWith('audio/');
  return AUDIO_EXT.test(f.name);
}

/** Fisher-Yates shuffle into a new array (rnd defaults to Math.random: this is not the sim). */
export function shuffled<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/**
 * Open the folder picker and resolve with the chosen files (empty when cancelled). Must be called
 * from a user gesture (a click or a confirm press handler). The ui track's Options screen and the
 * dev harness use it; pass the result to AudioEngine.loadUserMusic.
 */
export function pickMusicFolder(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'audio/*,.mp3';
    input.setAttribute('webkitdirectory', '');
    input.style.display = 'none';
    const done = (files: File[]): void => {
      input.remove();
      resolve(files);
    };
    input.addEventListener('change', () => done(Array.from(input.files ?? [])));
    input.addEventListener('cancel', () => done([]));
    document.body.append(input);
    input.click();
  });
}

/**
 * Gemischte Wiedergabeliste auf einem Media-Element. Jedes Stück kommt einmal dran, dann wird neu gemischt,
 * ohne dass dasselbe Stück zweimal hintereinander läuft.
 */
abstract class Wiedergabe<T> {
  protected items: readonly T[] = [];
  private order: T[] = [];
  private index = -1;
  private el: HTMLAudioElement | null = null;
  private failures = 0;
  private playing = false;
  /** Neues Stück läuft an. */
  onTitel: ((item: T) => void) | null = null;
  /** Kein einziges Stück ließ sich abspielen. */
  onAusfall: (() => void) | null = null;

  /** Adresse eines Stücks; frei() gibt sie wieder her. */
  protected abstract adresse(item: T): string;
  protected frei(): void {}

  get count(): number {
    return this.items.length;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get aktuell(): T | null {
    return this.order[this.index] ?? null;
  }

  protected setze(items: readonly T[]): void {
    this.stop();
    this.items = items;
    this.order = [];
    this.index = -1;
    this.failures = 0;
  }

  /** Start or resume playing into `out` (the music bus). */
  play(ctx: AudioContext, out: AudioNode): void {
    if (this.items.length === 0) return;
    if (!this.el) {
      const el = new Audio();
      el.preload = 'auto';
      el.addEventListener('ended', () => this.next());
      el.addEventListener('error', () => this.onError());
      el.addEventListener('playing', () => {
        this.failures = 0;
      });
      ctx.createMediaElementSource(el).connect(out);
      this.el = el;
    }
    if (this.playing) return;
    this.playing = true;
    if (this.index < 0) this.next();
    else void this.el.play().catch(() => undefined);
  }

  pause(): void {
    this.playing = false;
    this.el?.pause();
  }

  /** Advance to the next track (reshuffling after a full pass). */
  next(): void {
    if (!this.el || this.items.length === 0) return;
    const vorher = this.aktuell;
    this.index += 1;
    if (this.index >= this.order.length) {
      this.order = mischeOhneWiederholung(this.items, vorher);
      this.index = 0;
    }
    const item = this.aktuell;
    if (item === null) return;
    this.frei();
    this.el.src = this.adresse(item);
    if (!this.playing) return;
    void this.el.play().catch(() => undefined);
    this.onTitel?.(item);
  }

  stop(): void {
    this.pause();
    if (this.el) {
      this.el.removeAttribute('src');
      this.el.load();
    }
    this.frei();
    this.index = -1;
  }

  /** Skip unplayable files; give up after every file failed in a row. */
  private onError(): void {
    if (!this.playing) return;
    this.failures += 1;
    if (this.failures >= this.items.length) {
      this.pause();
      this.onAusfall?.();
      return;
    }
    this.next();
  }
}

/** Neu gemischt; das zuletzt gespielte Stück steht nie vorn. */
export function mischeOhneWiederholung<T>(items: readonly T[], letztes: T | null, rnd: () => number = Math.random): T[] {
  const out = shuffled(items, rnd);
  if (out.length > 1 && letztes !== null && out[0] === letztes) out.push(out.shift() as T);
  return out;
}

/** Die eigenen Dateien des Spielers. */
export class UserPlaylist extends Wiedergabe<File> {
  private url: string | null = null;

  /** Replace the playlist with the playable files; returns how many there are. */
  load(files: readonly File[]): number {
    this.setze(files.filter(isPlayableAudioFile));
    return this.count;
  }

  protected adresse(file: File): string {
    this.url = URL.createObjectURL(file);
    return this.url;
  }

  protected override frei(): void {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }
}

/** Die mitgelieferten Stücke aus public/ton. */
export class SpielPlaylist extends Wiedergabe<Stueck> {
  private readonly basis: string;

  constructor(basis: string, stuecke: readonly Stueck[]) {
    super();
    this.basis = basis;
    this.items = stuecke;
  }

  protected adresse(s: Stueck): string {
    return this.basis + s.datei;
  }
}
