/**
 * src/audio/bank.ts: die geladenen Aufnahmen (public/ton, alle CC0, siehe public/CREDITS.md).
 * Alle Einzelschläge stecken in einer FLAC-Datei (probengenau, kein Codec-Vorlauf: der Pop sitzt), ton.json sagt,
 * wo jeder liegt. Die Schleifen sind AAC mit periodischem Rand: zwischen loopStart und loopEnd liegt genau eine
 * Periode, deshalb bleibt die Naht lückenlos, egal wie viel Vorlauf der Browser beim Dekodieren stehen lässt.
 * Solange nichts geladen ist (oder das Laden scheitert), spielt die Tonmaschine ihre synthetischen Fassungen.
 */

export const SCHLAG_ARTEN = ['pop', 'land', 'schiene', 'kante', 'coping', 'ab', 'fuge', 'sturzbrett', 'koerper', 'revert'] as const;
export type SchlagArt = (typeof SCHLAG_ARTEN)[number];
/** Schleifen fürs Fahren: gleich beim Start geladen. */
export const FAHR_SCHLEIFEN = ['beton', 'platten', 'rampe', 'asphalt', 'dach', 'holz', 'metall', 'schiene', 'kante', 'coping'] as const;
/** Umgebungen: erst geladen, wenn eine Karte sie braucht (atmo.ts). */
export const ATMO_SCHLEIFEN = ['stadt', 'strand', 'hafen', 'tal', 'klippe', 'druckerei'] as const;
export const SCHLEIFEN = [...FAHR_SCHLEIFEN, ...ATMO_SCHLEIFEN] as const;
export type AtmoName = (typeof ATMO_SCHLEIFEN)[number];
export type SchleifenName = (typeof SCHLEIFEN)[number];

/** Beginn und Dauer in Sekunden. */
export type Stelle = readonly [number, number];
export interface TonListe {
  readonly schlaege: { readonly datei: string; readonly lage: Readonly<Record<SchlagArt, readonly Stelle[]>> };
  readonly schleifen: Readonly<Record<SchleifenName, { readonly datei: string; readonly von: number; readonly bis: number }>>;
}

export interface Schlag {
  readonly buffer: AudioBuffer;
  readonly von: number;
  readonly dauer: number;
  readonly nummer: number;
}
export interface Schleife {
  readonly buffer: AudioBuffer;
  readonly von: number;
  readonly bis: number;
}

/** Zieht Nummern wie aus einem Beutel: alle Varianten kommen dran, nie zweimal dieselbe hintereinander. */
export class Beutel {
  private rest: number[] = [];
  private letzte = -1;
  private readonly anzahl: number;
  private readonly zufall: () => number;

  constructor(anzahl: number, zufall: () => number = Math.random) {
    this.anzahl = anzahl;
    this.zufall = zufall;
  }

  zieh(): number {
    if (this.anzahl <= 1) return 0;
    if (this.rest.length === 0) this.rest = Array.from({ length: this.anzahl }, (_, i) => i);
    let k = Math.min(this.rest.length - 1, Math.floor(this.zufall() * this.rest.length));
    if (this.rest[k] === this.letzte) k = (k + 1) % this.rest.length;
    const n = this.rest.splice(k, 1)[0] as number;
    this.letzte = n;
    return n;
  }
}

export class TonBank {
  private liste: TonListe | null = null;
  private schlaege: AudioBuffer | null = null;
  private readonly schleifen = new Map<SchleifenName, AudioBuffer>();
  private readonly beutel = new Map<SchlagArt, Beutel>();
  private readonly zufall: () => number;
  /** Holt eine Datei; steht, sobald lade() lief. */
  private hol: ((datei: string) => Promise<AudioBuffer>) | null = null;
  private readonly bestellt = new Map<SchleifenName, 'laeuft' | 'fehlt'>();

  constructor(zufall: () => number = Math.random) {
    this.zufall = zufall;
  }

  get bereit(): boolean {
    return this.liste !== null && this.schlaege !== null;
  }

  /** Lädt und dekodiert alles im Voraus. Wirft nie: was fehlt, bleibt synthetisch. */
  async lade(ctx: BaseAudioContext, basis: string): Promise<void> {
    const hol = async (datei: string): Promise<AudioBuffer> => {
      const r = await fetch(basis + datei);
      if (!r.ok) throw new Error(`${datei}: ${r.status}`);
      return ctx.decodeAudioData(await r.arrayBuffer());
    };
    this.hol = hol;
    try {
      const r = await fetch(`${basis}ton.json`);
      if (!r.ok) throw new Error(`ton.json: ${r.status}`);
      const liste = (await r.json()) as TonListe;
      const warte = FAHR_SCHLEIFEN.map(async (n) => {
        const s = liste.schleifen[n];
        if (s) this.schleifen.set(n, await hol(s.datei));
      });
      const schlaege = hol(liste.schlaege.datei).then((b) => {
        this.setze(liste, b);
      });
      for (const e of await Promise.allSettled([schlaege, ...warte])) if (e.status === 'rejected') console.warn('Ton fehlt, spiele synthetisch:', e.reason);
    } catch (e) {
      console.warn('Töne nicht geladen, spiele synthetisch:', e);
    }
  }

  /** Fertige Daten einsetzen (nach dem Laden und in Tests). */
  setze(liste: TonListe, schlaege: AudioBuffer, schleifen?: ReadonlyMap<SchleifenName, AudioBuffer>): void {
    this.liste = liste;
    this.schlaege = schlaege;
    for (const [n, b] of schleifen ?? []) this.schleifen.set(n, b);
  }

  /** Nächste Variante eines Schlags, oder null ohne Aufnahme. */
  schlag(art: SchlagArt): Schlag | null {
    const orte = this.liste?.schlaege.lage[art];
    if (!this.schlaege || !orte || orte.length === 0) return null;
    let b = this.beutel.get(art);
    if (!b) this.beutel.set(art, (b = new Beutel(orte.length, this.zufall)));
    const nummer = b.zieh();
    const [von, dauer] = orte[nummer] as Stelle;
    return { buffer: this.schlaege, von, dauer, nummer };
  }

  schleife(name: SchleifenName): Schleife | null {
    const s = this.liste?.schleifen[name];
    const buffer = this.schleifen.get(name);
    return s && buffer ? { buffer, von: s.von, bis: s.bis } : null;
  }

  /** Umgebung holen: die Schleife, 'laeuft' beim Laden oder 'fehlt', wenn es sie nicht gibt. */
  fordere(name: SchleifenName): Schleife | 'laeuft' | 'fehlt' {
    const da = this.schleife(name);
    if (da) return da;
    const stand = this.bestellt.get(name);
    if (stand) return stand;
    if (!this.liste) return 'laeuft';
    const s = this.liste.schleifen[name];
    if (!s || !this.hol) return 'fehlt';
    this.bestellt.set(name, 'laeuft');
    this.hol(s.datei).then((b) => {
      this.schleifen.set(name, b);
    }, (e: unknown) => {
      this.bestellt.set(name, 'fehlt');
      console.warn('Umgebung fehlt:', e);
    });
    return 'laeuft';
  }

  /** Zufallszahl um 1 mit Streuung ± s, für Tonhöhe und Pegel. */
  streu(s: number): number {
    return 1 + (this.zufall() * 2 - 1) * s;
  }

  /** 0 bis 1. */
  wurf(): number {
    return this.zufall();
  }
}
