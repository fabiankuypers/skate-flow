/** Eine Datei pro Teil, Zeiten in Sekunden ab Dateianfang. Pfade relativ zu public/film/.
 * Beispiel: K3_S01: [{ datei:'K3_S01.mp4', zeilen:[{start:1, ende:3, id:'K3_S01_VAL_01'}] }]
 */
import { TUNING } from '../core/tuning';
import type { Stage } from '../app/stage';
import type { FilmTon } from '../audio/filmTon';
import { ZEILEN } from '../story/drehbuch';
import { GESPRAECH_SAETZE } from '../story/gespraeche';
import type { FilmId } from './filme';
import type { FilmAnzeige, FilmLauf } from './regie';

export interface Teil {
  readonly datei: string;
  readonly zeilen: readonly { readonly start: number; readonly ende: number; readonly id: string }[];
  /** Danach spielen die Spielfiguren weiter (kurz.json, Feld ab). */
  readonly weiter?: 1;
}
/** Stationen ab Kapitel 5: Ihr Video spricht die Sätze aus story/gespraeche.ts. Fehlt es, kommt das Gespräch mit Porträts. In Kapitel 8 laufen auch vor Aufträgen und Turnieren Filme. */
export type StationsFilm = 'K5_S01' | 'K5_S02' | 'K5_S03' | 'K6_S01' | 'K6_S02' | 'K6_S03' | 'K7_S01' | 'K7_S02' | 'K8_S01' | 'K8_S02' | 'K8_S03' | `K8_${'M02' | 'M03' | 'M04' | 'M05' | 'M06' | 'TH' | 'TF1' | 'TF2'}`;
export type VideoId = FilmId | StationsFilm;
export const stationsFilm = (id: string): StationsFilm | null => (/^K[5-8]_/.test(id) && VIDEOS[id as StationsFilm]?.length ? (id as StationsFilm) : null);
const SAETZE = { ...ZEILEN, ...Object.fromEntries(GESPRAECH_SAETZE.map((s) => [s.id, s])) };

let geladen: Promise<void> | null = null;
/** Die Filme ab Kapitel 5 stehen in public/film/stationen.json, nicht im Code (Größenlimit). Leer oder nicht ladbar: Es bleibt beim Gespräch mit Porträts. */
export const ladeStationsfilme = (): Promise<void> => (geladen ??= fetch(`${import.meta.env.BASE_URL}film/stationen.json`, { cache: 'no-cache', signal: AbortSignal.timeout(6000) })
  .then(async (r) => { if (r.ok) Object.assign(VIDEOS, await r.json()); })
  .catch((err: unknown) => { geladen = null; console.warn('Skate Flow: Filmliste', err); }));

export const VIDEOS: Partial<Record<VideoId, readonly Teil[]>> = {
  K2_S03: [
    {
      datei: 'K2_S03-f.mp4',
      zeilen: [
        { start: 6.27, ende: 9.13, id: 'K2_S03_KAISER_01' },
        { start: 9.84, ende: 11.49, id: 'K2_S03_SUB_01' },
        { start: 12.62, ende: 14.09, id: 'K2_S03_KAISER_02' },
        { start: 14.91, ende: 16.48, id: 'K2_S03_SUB_02' },
        { start: 20.75, ende: 23.89, id: 'K2_S03_KAISER_03' },
        { start: 28.19, ende: 31.72, id: 'K2_S03_RUDI_01' },
        { start: 34.80, ende: 37.82, id: 'K2_S03_WANDA_01' },
        { start: 38.75, ende: 40.30, id: 'K2_S03_SUB_03' },
        { start: 41.76, ende: 44.29, id: 'K2_S03_WANDA_02' },
      ],
    },
  ],
  K2_S02: [
    {
      datei: 'K2_S02-f.mp4',
      zeilen: [
        { start: 2.18, ende: 7.08, id: 'K2_S02_KAISER_01' },
        { start: 9.02, ende: 11.10, id: 'K2_S02_SUB_01' },
        { start: 11.92, ende: 16.56, id: 'K2_S02_PITT_01' },
        { start: 17.47, ende: 19.59, id: 'K2_S02_WANDA_01' },
        { start: 20.23, ende: 22.06, id: 'K2_S02_SUB_02' },
        { start: 22.08, ende: 24.23, id: 'K2_S02_KAISER_02' },
        { start: 24.54, ende: 26.02, id: 'K2_S02_SUB_03' },
      ],
    },
  ],
  K2_S01: [
    {
      datei: 'K2_S01-f.mp4',
      zeilen: [
        { start: 2.57, ende: 4.42, id: 'K2_S01_SUB_01' },
        { start: 5.13, ende: 10.23, id: 'K2_S01_KAISER_01' },
        { start: 10.85, ende: 14.75, id: 'K2_S01_WANDA_01' },
        { start: 16.67, ende: 19.97, id: 'K2_S01_KAISER_02' },
        { start: 24.91, ende: 26.86, id: 'K2_S01_SUB_02' },
        { start: 27.80, ende: 30.57, id: 'K2_S01_WANDA_02' },
        { start: 32.85, ende: 33.95, id: 'K2_S01_SUB_03' },
        { start: 38.63, ende: 43.40, id: 'K2_S01_WANDA_03' },
      ],
    },
  ],
  K1_S04: [
    {
      datei: 'K1_S04-f.mp4',
      zeilen: [
        { start: 2.98, ende: 6.88, id: 'K1_S04_WANDA_01' },
        { start: 7.07, ende: 13.02, id: 'K1_S04_PITT_01' },
        { start: 13.40, ende: 15.60, id: 'K1_S04_SUB_01' },
        { start: 19.30, ende: 23.20, id: 'K1_S04_WANDA_02' },
        { start: 27.50, ende: 28.75, id: 'K1_S04_SUB_02' },
        { start: 29.42, ende: 30.80, id: 'K1_S04_WANDA_03' },
        { start: 31.77, ende: 33.44, id: 'K1_S04_PITT_02' },
        { start: 34.24, ende: 36.19, id: 'K1_S04_SUB_03' },
        { start: 38.31, ende: 40.30, id: 'K1_S04_SUB_04' },
        { start: 40.33, ende: 44.36, id: 'K1_S04_PITT_03' },
        { start: 46.84, ende: 50.37, id: 'K1_S04_WANDA_04' },
        { start: 50.58, ende: 52.90, id: 'K1_S04_PITT_04' },
        { start: 53.76, ende: 56.64, id: 'K1_S04_SUB_05' },
      ],
    },
  ],
  K4_S04: [
    {
      datei: 'K4_S04-d.mp4',
      zeilen: [
        { start: 3.10, ende: 4.58, id: 'K4_S04_MIKA_01' },
        { start: 5.20, ende: 6.33, id: 'K4_S04_SUB_01' },
        { start: 7.12, ende: 11.38, id: 'K4_S04_MIKA_02' },
        { start: 11.52, ende: 15.28, id: 'K4_S04_SUB_02' },
        { start: 15.77, ende: 17.78, id: 'K4_S04_MIKA_03' },
        { start: 18.75, ende: 21.73, id: 'K4_S04_MIKA_04' },
        { start: 25.79, ende: 28.53, id: 'K4_S04_SUB_03' },
        { start: 29.19, ende: 30.68, id: 'K4_S04_MIKA_05' },
        { start: 33.49, ende: 35.78, id: 'K4_S04_SUB_04' },
        { start: 36.83, ende: 40.18, id: 'K4_S04_PITT_01' },
        { start: 40.67, ende: 42.08, id: 'K4_S04_CASS_01' },
        { start: 43.23, ende: 45.68, id: 'K4_S04_SUB_05' },
        { start: 48.80, ende: 52.59, id: 'K4_S04_RUDI_01' },
        { start: 53.79, ende: 57.23, id: 'K4_S04_SUB_06' },
      ],
    },
  ],
  K4_S03: [
    {
      datei: 'K4_S03-d.mp4',
      zeilen: [
        { start: 2.86, ende: 4.31, id: 'K4_S03_SUB_01' },
        { start: 10.08, ende: 11.81, id: 'K4_S03_SUB_02' },
        { start: 12.74, ende: 13.57, id: 'K4_S03_BREAKER_01' },
        { start: 14.52, ende: 15.57, id: 'K4_S03_WANDA_01' },
        { start: 16.64, ende: 18.17, id: 'K4_S03_SUB_03' },
        { start: 19.12, ende: 22.59, id: 'K4_S03_PITT_01' },
        { start: 23.19, ende: 25.08, id: 'K4_S03_BREAKER_02' },
        { start: 25.63, ende: 29.36, id: 'K4_S03_SUB_05' },
        { start: 30.03, ende: 32.22, id: 'K4_S03_SUB_04' },
      ],
    },
  ],
  K4_S02: [
    {
      datei: 'K4_S02-d.mp4',
      zeilen: [
        { start: 3.08, ende: 4.71, id: 'K4_S02_PITT_01' },
        { start: 5.26, ende: 8.71, id: 'K4_S02_WANDA_01' },
        { start: 11.12, ende: 12.89, id: 'K4_S02_SUB_01' },
        { start: 13.30, ende: 15.31, id: 'K4_S02_PITT_02' },
        { start: 15.80, ende: 17.45, id: 'K4_S02_SUB_02' },
        { start: 18.78, ende: 20.95, id: 'K4_S02_PITT_03' },
      ],
    },
  ],
  K4_S01: [
    {
      datei: 'K4_S01-d.mp4',
      zeilen: [
        { start: 1.42, ende: 3.21, id: 'K4_S01_SUB_01' },
        { start: 10.65, ende: 12.74, id: 'K4_S01_SUB_02' },
        { start: 13.23, ende: 17.08, id: 'K4_S01_WANDA_01' },
        { start: 17.85, ende: 19.72, id: 'K4_S01_SUB_03' },
        { start: 20.13, ende: 23.34, id: 'K4_S01_WANDA_02' },
        { start: 26.33, ende: 28.12, id: 'K4_S01_SUB_04' },
        { start: 28.61, ende: 30.42, id: 'K4_S01_WANDA_03' },
      ],
    },
  ],
  K3_S05: [
    {
      datei: 'K3_S05-d.mp4',
      zeilen: [
        { start: 1.73, ende: 5.49, id: 'K3_S05_PITT_01' },
        { start: 5.61, ende: 8.80, id: 'K3_S05_CASS_01' },
        { start: 9.20, ende: 10.68, id: 'K3_S05_SUB_01' },
        { start: 11.10, ende: 13.87, id: 'K3_S05_CASS_02' },
        { start: 17.98, ende: 21.46, id: 'K3_S05_PITT_02' },
        { start: 21.61, ende: 23.33, id: 'K3_S05_SUB_02' },
        { start: 27.08, ende: 30.95, id: 'K3_S05_PITT_03' },
        { start: 31.24, ende: 32.79, id: 'K3_S05_SUB_03' },
      ],
    },
  ],
  K3_S04: [
    {
      datei: 'K3_S04-d.mp4',
      zeilen: [
        { start: 0.68, ende: 3.07, id: 'K3_S04_MIKA_01' },
        { start: 3.91, ende: 4.80, id: 'K3_S04_SUB_01' },
        { start: 5.61, ende: 8.12, id: 'K3_S04_MIKA_02' },
        { start: 9.08, ende: 11.70, id: 'K3_S04_SUB_02' },
        { start: 12.43, ende: 13.91, id: 'K3_S04_MIKA_03' },
        { start: 14.84, ende: 16.14, id: 'K3_S04_SUB_03' },
        { start: 19.04, ende: 21.77, id: 'K3_S04_MIKA_04' },
        { start: 21.92, ende: 23.18, id: 'K3_S04_SUB_04' },
        { start: 25.51, ende: 28.00, id: 'K3_S04_MIKA_05' },
        { start: 28.93, ende: 32.18, id: 'K3_S04_SUB_05' },
        { start: 32.63, ende: 35.08, id: 'K3_S04_MIKA_06' },
      ],
    },
  ],
  K3_S03: [
    {
      datei: 'K3_S03-e.mp4',
      zeilen: [
        { start: 0.70, ende: 3.60, id: 'K3_S03_VAL_01' },
        { start: 4.08, ende: 5.68, id: 'K3_S03_SUB_01' },
        { start: 6.34, ende: 7.38, id: 'K3_S03_VAL_02' },
        { start: 7.78, ende: 9.40, id: 'K3_S03_VAL_03' },
        { start: 9.57, ende: 12.17, id: 'K3_S03_SUB_02' },
        { start: 19.49, ende: 21.82, id: 'K3_S03_WANDA_01' },
        { start: 22.43, ende: 24.97, id: 'K3_S03_VAL_04' },
        { start: 27.88, ende: 29.36, id: 'K3_S03_SUB_03' },
      ],
    },
  ],
  K3_S02: [
    {
      datei: 'K3_S02-d.mp4',
      zeilen: [
        { start: 1.03, ende: 2.98, id: 'K3_S02_VAL_01' },
        { start: 3.42, ende: 5.38, id: 'K3_S02_SUB_01' },
        { start: 5.90, ende: 8.18, id: 'K3_S02_VAL_02' },
        { start: 8.45, ende: 12.01, id: 'K3_S02_WANDA_01' },
        { start: 12.62, ende: 14.63, id: 'K3_S02_VAL_03' },
        { start: 15.04, ende: 16.63, id: 'K3_S02_SUB_02' },
      ],
    },
  ],
  K3_S01: [
    {
      datei: 'K3_S01-d.mp4',
      zeilen: [
        { start: 0.33, ende: 2.43, id: 'K3_S01_VAL_01' },
        { start: 3.51, ende: 6.63, id: 'K3_S01_VAL_02' },
        { start: 7.36, ende: 9.73, id: 'K3_S01_SUB_01' },
        { start: 10.07, ende: 13.44, id: 'K3_S01_VAL_03' },
        { start: 17.17, ende: 19.96, id: 'K3_S01_WANDA_01' },
        { start: 20.42, ende: 23.79, id: 'K3_S01_VAL_04' },
        { start: 24.16, ende: 25.95, id: 'K3_S01_SUB_02' },
        { start: 26.70, ende: 28.79, id: 'K3_S01_WANDA_02' },
      ],
    },
  ],
  K1_S01: [
    {
      datei: 'K1_S01-c.mp4',
      zeilen: [
        { start: 5.90, ende: 8.60, id: 'K1_S01_SUB_01' },
        { start: 9.45, ende: 13.48, id: 'K1_S01_MIKA_01' },
        { start: 13.50, ende: 17.59, id: 'K1_S01_MIKA_02' },
        { start: 18.24, ende: 20.34, id: 'K1_S01_SUB_02' },
        { start: 23.85, ende: 26.30, id: 'K1_S01_SUB_03' },
      ],
    },
  ],
  K1_S02: [
    {
      datei: 'K1_S02-c.mp4',
      zeilen: [
        { start: 2.56, ende: 4.54, id: 'K1_S02_RUDI_01' },
        { start: 5.46, ende: 7.76, id: 'K1_S02_SUB_01' },
        { start: 10.45, ende: 12.80, id: 'K1_S02_RUDI_02' },
        { start: 13.10, ende: 16.40, id: 'K1_S02_SUB_02' },
        { start: 16.46, ende: 19.21, id: 'K1_S02_RUDI_03' },
        { start: 19.50, ende: 23.85, id: 'K1_S02_SUB_03' },
        { start: 24.03, ende: 25.78, id: 'K1_S02_RUDI_04' },
      ],
    },
  ],
  K1_S03: [
    {
      datei: 'K1_S03-c.mp4',
      zeilen: [
        { start: 4.25, ende: 6.65, id: 'K1_S03_RUDI_01' },
        { start: 7.87, ende: 10.07, id: 'K1_S03_RUDI_02' },
        { start: 10.29, ende: 13.19, id: 'K1_S03_SUB_01' },
        { start: 13.46, ende: 17.16, id: 'K1_S03_RUDI_03' },
        { start: 19.71, ende: 21.41, id: 'K1_S03_SUB_02' },
        { start: 23.05, ende: 26.25, id: 'K1_S03_RUDI_04' },
      ],
    },
  ],
};
interface Station {
  /** Ein Video, ein Film aus filme.ts oder eine Station mit kurzem Gespräch (kurz.ts). */
  readonly id: string;
  readonly stage: Stage;
  readonly anzeige: FilmAnzeige & { bild(element: HTMLElement | null): void };
  readonly ton: FilmTon | null;
}
const pfad = (s: string) => new URL(import.meta.env.BASE_URL + s, document.baseURI).href;

async function ersatz(opts: Station): Promise<FilmLauf> {
  const [{ FILME }, { createFilm }] = await Promise.all([import('./filme'), import('./regie')]);
  const film = opts.id in FILME ? FILME[opts.id as FilmId] : await (await import('./kurz')).ladeKurzfilm(opts.id);
  if (!film) throw new Error(`Film ${opts.id} fehlt`);
  return createFilm({ ...opts, film });
}

/** Nur die aktuelle Station lädt Medien. Auch während play() oder eines Stalls bleibt Skip bedienbar. */
export async function filmStation(opts: Station): Promise<FilmLauf> {
  const { anzeige, ton, id } = opts,
    teile = VIDEOS[id as VideoId];
  if (!teile?.length) return ersatz(opts);
  const v = document.createElement('video');
  v.playsInline = true;
  let trenne: (() => void) | undefined;
  try {
    trenne = ton?.video(v);
  } catch {
    return ersatz(opts);
  }
  if (!ton) v.muted = true;
  let n = -1,
    schwarz = 1,
    weg = false,
    ende = false,
    wechselt = false,
    still = 0,
    alt = -1;
  let lauf: FilmLauf | null = null;
  let fertigMelden!: () => void;
  let abbruch!: (e: unknown) => void;
  const fertig = new Promise<void>((ok, fehler) => {
    fertigMelden = ok;
    abbruch = fehler;
  });
  const stopp = () => {
    v.onerror = v.onended = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    anzeige.bild(null);
    anzeige.zeile(null);
    trenne?.();
  };
  // Die Fortsetzung lädt, während das Video läuft.
  let folge: Promise<FilmLauf> | null = null,
    wartet = false;
  const fehler = () => {
    if (teile[teile.length - 1]!.weiter) abbruch(new Error('Video ' + id));
    else uebernimm(() => ersatz(opts));
  };
  function uebernimm(film: () => Promise<FilmLauf>) {
    if (weg || ende || wechselt) return;
    wechselt = true;
    stopp();
    anzeige.blende(1);
    void film()
      .then((f) => {
        if (weg || ende) {
          f.dispose();
          return;
        }
        lauf = f;
        void f.fertig.then(fertigMelden);
      })
      .catch(abbruch);
  }
  function naechster() {
    if (weg || ende || wechselt) return;
    const i = ++n,
      teil = teile?.[i];
    anzeige.zeile(null);
    const f = folge;
    if (!teil && f) {
      uebernimm(() => f);
      return;
    }
    if (!teil) {
      ende = true;
      v.pause();
      return;
    }
    still = 0;
    alt = -1;
    v.onerror = fehler;
    v.onended = naechster;
    v.src = pfad('film/' + teil.datei);
    void v.play().catch(() => {
      if (i === n) fehler();
    });
  }
  return {
    fertig,
    bilder: teile.length,
    resize(w, h) {
      lauf?.resize(w, h);
    },
    setQuality(q) {
      lauf?.setQuality(q);
    },
    zuBild() {},
    render(dt) {
      if (lauf) {
        lauf.render(dt);
        return;
      }
      if (ende) {
        schwarz = Math.min(1, schwarz + dt / TUNING.STORY_FILMBLENDE_S);
        anzeige.blende(schwarz);
        if (schwarz < 1) return;
        // Übersprungen, während die Fortsetzung noch lädt: Erst danach darf das Spiel seine eigene Karte aufbauen.
        const f = folge;
        folge = null;
        if (f) void f.then((q) => q.dispose(), () => undefined).then(fertigMelden);
        else if (!wartet) fertigMelden();
        wartet = !!f || wartet;
        return;
      }
      if (wechselt) return;
      if (!v.isConnected) anzeige.bild(v);
      if (n < 0) naechster();
      const t = v.currentTime;
      still = t === alt ? still + dt : 0;
      alt = t;
      if (still > TUNING.STORY_VIDEOWARTE_S) {
        fehler();
        return;
      }
      if (v.readyState < 2) return;
      schwarz = Math.max(0, schwarz - dt / TUNING.STORY_FILMBLENDE_S);
      if (!folge && !schwarz && teile[teile.length - 1]!.weiter) {
        folge = ersatz(opts);
        folge.catch(() => undefined);
      }
      anzeige.blende(schwarz);
      const z = teile[n]?.zeilen.find((q) => q.start <= t && t < q.ende);
      anzeige.zeile(z ? (SAETZE[z.id] ?? null) : null);
    },
    weiter() {
      if (ende || (wechselt && !lauf)) return;
      if (lauf) {
        lauf.weiter();
        return;
      }
      const z = teile[n]?.zeilen.find((q) => q.start > v.currentTime + 0.05);
      if (z) v.currentTime = z.start;
      else naechster();
    },
    ueberspringen() {
      if (lauf) lauf.ueberspringen();
      else {
        ende = true;
        v.pause();
        anzeige.zeile(null);
      }
    },
    dispose() {
      weg = true;
      lauf?.dispose();
      if (!wechselt) void folge?.then((f) => f.dispose(), () => undefined);
      stopp();
      fertigMelden();
    },
  };
}
