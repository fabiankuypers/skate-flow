/**
 * src/audio/wahn.ts: der Klang des Wahnsinns, solange snapshot.wahn.rest läuft. Trommeln im Takt der Musik, Anläufe vor jedem neuen
 * Abschnitt und je Karte und nr die Stimme des Großereignisses. Die Trommeln haben keine Tonhöhe, die sich mit der Musik beißt.
 * Aufnahmen aus rummelBank.ts, tiefer und langsamer gespielt; der Rest ist Synthese.
 */

import { BETT, Halter, type BettName } from './dauer';
import { rummelOrt, schwenk, type RummelBank } from './rummelBank';
import { SILENT, ahr, filter, gain, noise, perc, tone } from './synth';
import { WAHN_EINSCHLAG_S } from './voices';

/** Womit eine Stimme arbeitet. */
interface Ort {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  readonly t: number;
  readonly bank: RummelBank;
  readonly ort: string;
  /** Dauer eines Schlags in Sekunden. */
  readonly schlagS: number;
}
interface Spur {
  /** Erster Einsatz in Sekunden nach Beginn. */
  readonly ab: number;
  /** Spielt und sagt, wie viele Sekunden bis zum nächsten Mal. */
  readonly los: (o: Ort) => number;
}
export interface Ereignis {
  readonly bett?: readonly [BettName, number];
  readonly spuren: readonly Spur[];
  /** Auf jedem Schlag der Musik; n zählt ab Beginn. */
  readonly schlag?: (o: Ort, n: number) => void;
}

const VORAUS_S = 0.1;
const zw = (o: Ort, a: number, b: number): number => a + (b - a) * o.bank.zufall();
const seite = (o: Ort, weit = 0.8): number => zw(o, -weit, weit);

// --- Bausteine -----------------------------------------------------------------------------------

/** Trommelschlag: Fell, das nachgibt, und das Klatschen darauf. */
function trommel(o: Ort, hz: number, pegel: number, lang: number, pan = 0, nach = 0): void {
  const { ctx } = o, t = o.t + nach, aus = schwenk(ctx, pan, o.out), g = gain(ctx, SILENT), n = gain(ctx, SILENT), f = filter(ctx, 'bandpass', hz * 9, 0.8);
  g.connect(aus);
  perc(g.gain, t, pegel, 0.003, lang);
  tone(ctx, 'sine', hz * 2.1, t, lang + 0.05, g).frequency.exponentialRampToValueAtTime(hz, t + 0.07);
  f.connect(n).connect(aus);
  perc(n.gain, t, pegel * 0.5, 0.001, 0.05);
  noise(ctx, t, 0.08, f, o.bank.zufall() * 1.8);
}

/** Rauschen, das durch ein Band wandert. */
function wisch(o: Ort, von: number, bis: number, dauer: number, pegel: number, guete = 1.2, pan = 0, nach = 0): void {
  const { ctx } = o, t = o.t + nach, f = filter(ctx, 'bandpass', von, guete), g = gain(ctx, SILENT);
  f.connect(g).connect(schwenk(ctx, pan, o.out));
  f.frequency.setValueAtTime(von, t);
  f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  ahr(g.gain, t, pegel, dauer * 0.55, dauer * 0.1, dauer * 0.35);
  noise(ctx, t, dauer + 0.05, f, o.bank.zufall() * 1.8);
}

/** Ein Ton, der gleitet: Blase, Plopp, Strahl. */
function gleit(o: Ort, art: OscillatorType, von: number, bis: number, dauer: number, pegel: number, pan = 0, nach = 0): void {
  const { ctx } = o, t = o.t + nach, g = gain(ctx, SILENT);
  g.connect(schwenk(ctx, pan, o.out));
  ahr(g.gain, t, pegel, Math.min(0.02, dauer * 0.2), dauer * 0.35, dauer * 0.6);
  tone(ctx, art, von, t, dauer + 0.05, g).frequency.exponentialRampToValueAtTime(bis, t + dauer);
}

/** Glasklare Splitter: zu hoch und zu schief für eine Tonart. */
function glitzer(o: Ort, anzahl: number, spanneS: number, pegel: number): void {
  for (let k = 0; k < anzahl; k++) {
    const g = gain(o.ctx, SILENT), t = o.t + (k / anzahl) * spanneS, f = zw(o, 2600, 6800);
    g.connect(schwenk(o.ctx, seite(o, 0.95), o.out));
    perc(g.gain, t, pegel * zw(o, 0.4, 1), 0.002, zw(o, 0.08, 0.3));
    tone(o.ctx, 'sine', f, t, 0.4, g);
  }
}

/** Blasen steigen auf. */
function blasen(o: Ort, anzahl: number, spanneS: number, pegel: number, tief = 1): void {
  const pan = seite(o);
  for (let k = 0; k < anzahl; k++) {
    const f = zw(o, 260, 1100) * tief;
    gleit(o, 'sine', f, f * zw(o, 1.5, 2.4), zw(o, 0.04, 0.12), pegel * zw(o, 0.35, 1), pan, zw(o, 0, spanneS));
  }
}

const ruf = (o: Ort, name: string, pegel: number, rate: readonly [number, number], w: { pan?: number; tief?: number; hoch?: number; nach?: number } = {}): number =>
  o.bank.spiele(o.ctx, o.out, o.ort, name, { pegel, rate: zw(o, rate[0], rate[1]), seite: w.pan ?? seite(o, 0.5), t: o.t + (w.nach ?? 0), ...(w.tief ? { tief: w.tief } : {}), ...(w.hoch ? { hoch: w.hoch } : {}) });

/** Riesenschritt: Der Boden gibt nach, Steinchen rieseln. */
function stampfer(o: Ort, pegel: number): void {
  const p = seite(o, 0.35);
  trommel(o, 34, pegel, 0.5, p);
  trommel(o, 52, pegel * 0.55, 0.2, p, 0.03);
  wisch(o, 900, 260, 0.45, pegel * 0.22, 0.7, p, 0.05);
}

// --- Großereignisse je Karte (Reihenfolge wie GROSSEREIGNISSE in look/weit/rummel.ts) ---------------

/** Alles steht unter Strom: Es brummt leise, Funken springen über, ab und zu schlägt ein großer Bogen ein. */
const STROM: Ereignis = {
  spuren: [
    { ab: 0.5, los: (o) => {
      const p = seite(o, 0.95);
      for (let k = 0; k < 4; k++) wisch(o, zw(o, 2600, 5200), zw(o, 1800, 7000), 0.035, zw(o, 0.1, 0.26), 1.4, p, k * zw(o, 0.03, 0.07));
      return zw(o, 0.25, 0.9);
    } },
    { ab: WAHN_EINSCHLAG_S + 0.1, los: (o) => {
      const p = seite(o, 0.6);
      gleit(o, 'sawtooth', 1900, 130, 0.28, 0.14, p);
      wisch(o, 6400, 900, 0.4, 0.4, 0.9, p);
      trommel(o, 48, 0.4, 0.3, p, 0.03);
      return zw(o, 2.6, 5);
    } },
  ],
  schlag: (o, n) => { if (n % 2 === 0) gleit(o, 'triangle', 100, 100, o.schlagS * 0.7, 0.12, 0); },
};

export const EREIGNISSE: Readonly<Record<string, readonly [Ereignis, Ereignis]>> = {
  arroyo: [
    { // Die Riesenechse ist los: brüllt tief über das Viertel, stampft auf jeden zweiten Schlag.
      spuren: [{ ab: WAHN_EINSCHLAG_S + 0.15, los: (o) => ruf(o, 'bruell', 0.95, [0.52, 0.68]) + zw(o, 1.8, 3.6) }],
      schlag: (o, n) => { if (n % 2 === 0) stampfer(o, 0.75); },
    },
    { // Sie sind gelandet: Sirren, dazwischen fährt der Traktorstrahl aus und zieht etwas hoch.
      bett: ['untertasse', 0.5],
      spuren: [
        { ab: 1.6, los: (o) => {
          const p = seite(o, 0.5);
          for (let k = 0; k < 9; k++) gleit(o, 'sawtooth', 980 - 60 * k, 300 - 16 * k, 0.15, 0.085, p, k * 0.14);
          gleit(o, 'sine', 110, 420, 1.5, 0.22, p);
          wisch(o, 600, 3800, 1.5, 0.12, 3, p);
          return zw(o, 4.2, 6.5);
        } },
        { ab: 3.2, los: (o) => {
          const p = seite(o, 0.9);
          for (let k = 0; k < 5; k++) gleit(o, 'square', zw(o, 500, 1900), zw(o, 500, 1900), 0.06, 0.04, p, k * 0.085);
          return zw(o, 1.6, 3.4);
        } },
      ],
    },
  ],
  kohPhangan: [
    { // Der Krake erwacht: es blubbert aus der Tiefe, die Arme klatschen aufs Wasser.
      bett: ['unterwasser', 0.35],
      spuren: [
        { ab: 1, los: (o) => ruf(o, 'blubb', 0.8, [0.6, 1.15]) * 0.6 + zw(o, 0.3, 1.3) },
        { ab: WAHN_EINSCHLAG_S + 0.1, los: (o) => {
          const p = seite(o);
          trommel(o, 46, 0.55, 0.35, p);
          return ruf(o, 'klatsch', 0.85, [0.6, 0.85], { pan: p }) + zw(o, 0.7, 2.2);
        } },
        { ab: 2.4, los: (o) => {
          gleit(o, 'sawtooth', zw(o, 70, 95), 44, 1.5, 0.12, seite(o, 0.4));
          blasen(o, 16, 1.4, 0.16, 0.6);
          return zw(o, 4, 6.5);
        } },
      ],
    },
    { // Der Mond legt auf: Discokugel glitzert, der Bass pumpt zwischen den Schlägen.
      spuren: [{ ab: WAHN_EINSCHLAG_S, los: (o) => {
        glitzer(o, 9, 0.8, 0.09);
        return zw(o, 0.7, 1.4);
      } }],
      schlag: (o, n) => {
        gleit(o, 'sine', 62, 41, o.schlagS * 0.42, 0.62, 0, o.schlagS * 0.5);
        gleit(o, 'triangle', 124, 82, o.schlagS * 0.3, 0.16, 0, o.schlagS * 0.5);
        for (let k = 0; k < 4; k++) wisch(o, 7600, 6800, 0.05, 0.07, 1.5, k % 2 === 0 ? 0.3 : -0.3, (k * o.schlagS) / 4);
        if (n % 8 === 7) glitzer(o, 14, o.schlagS, 0.12);
      },
    },
  ],
  sriThanu: [STROM, STROM],
  /** Der Festdrache faucht wie der Drache von Canggu. */
  get laternenbucht(): readonly [Ereignis, Ereignis] { const d = (EREIGNISSE.canggu as readonly [Ereignis, Ereignis])[0]; return [d, d]; },
  canggu: [
    { // Der Drache lebt: Stoff knattert und schlägt, dazu ein langes Fauchen.
      bett: ['drachenwind', 0.55],
      spuren: [
        { ab: 0.9, los: (o) => ruf(o, 'tuch', 0.8, [0.5, 0.85]) * 0.75 + zw(o, 0.1, 0.7) },
        { ab: WAHN_EINSCHLAG_S + 0.2, los: (o) => {
          const p = seite(o, 0.4);
          wisch(o, 700, 4600, 1.7, 0.42, 0.8, p);
          return ruf(o, 'fauch', 0.75, [0.55, 0.7], { pan: p }) + zw(o, 1.5, 3.5);
        } },
      ],
    },
    { // Entenalarm: von überall quakt es durcheinander, und einmal quakt etwas Riesengroßes.
      spuren: [
        { ab: 0.6, los: (o) => {
          ruf(o, 'quak', zw(o, 0.14, 0.4), [0.8, 1.45], { pan: seite(o, 1) });
          return zw(o, 0.04, 0.17);
        } },
        { ab: WAHN_EINSCHLAG_S + 0.1, los: (o) => {
          stampfer(o, 0.5);
          ruf(o, 'quak', 0.8, [0.44, 0.46], { pan: 0, tief: 3800 });
          return ruf(o, 'quak', 1, [0.28, 0.31], { pan: 0, tief: 3000 }) + zw(o, 4, 6.5);
        } },
      ],
    },
  ],
  ubud: [
    { // König der Affen: Er trommelt auf der Brust und ruft, die Bande antwortet.
      spuren: [
        { ab: WAHN_EINSCHLAG_S + 0.15, los: (o) => ruf(o, 'bruell', 0.95, [0.6, 0.78], { pan: seite(o, 0.3) }) + zw(o, 2, 3.8) },
        { ab: 1.9, los: (o) => ruf(o, 'schimpanse', 0.6, [0.85, 1.2], { pan: seite(o, 0.95) }) + zw(o, 1.4, 3.6) },
      ],
      schlag: (o, n) => {
        const v = n % 8;
        if (v === 3 || v === 7) for (let k = 0; k < 8; k++) trommel(o, k % 2 === 0 ? 92 : 104, 0.24 + 0.02 * k, 0.09, k % 2 === 0 ? -0.25 : 0.25, (k * o.schlagS) / 8);
      },
    },
    { // Der Dschungel platzt: Es ploppt auf, neben und zwischen den Schlägen, Flügel flattern vorbei.
      spuren: [
        { ab: 0.9, los: (o) => {
          const f = zw(o, 170, 420);
          gleit(o, 'sine', f, f * zw(o, 2.4, 3.6), 0.07, zw(o, 0.16, 0.34), seite(o, 0.95));
          return zw(o, 0.35, 0.8);
        } },
        { ab: 1.4, los: (o) => ruf(o, 'fluegel', 0.68, [1.3, 1.9], { pan: seite(o, 0.95), hoch: 160 }) + zw(o, 0.3, 1.2) },
        { ab: 1.8, los: (o) => {
          const p = seite(o, 0.9), n = 10;
          for (let k = 0; k < n; k++) wisch(o, 3600, 4600, 0.035, 0.09, 1.2, p, k * 0.055);
          return zw(o, 0.8, 2);
        } },
      ],
      schlag: (o, n) => {
        const f = [260, 330, 390, 520][n % 4] as number;
        gleit(o, 'sine', f, f * 3, 0.09, 0.34, n % 2 === 0 ? -0.3 : 0.3);
      },
    },
  ],
  uluwatu: [
    { // Der Himmel ist ein Meer: Wale singen langgezogen, Blasen steigen auf.
      bett: ['unterwasser', 0.6],
      spuren: [
        { ab: WAHN_EINSCHLAG_S, los: (o) => ruf(o, 'wal', 0.95, [0.8, 1.25], { pan: seite(o, 0.7) }) * 0.7 + zw(o, 0.3, 1.8) },
        { ab: 2.2, los: (o) => {
          gleit(o, 'sine', zw(o, 420, 620), zw(o, 700, 1050), 1.6, 0.1, seite(o));
          gleit(o, 'sine', zw(o, 900, 1050), zw(o, 460, 620), 1.3, 0.08, seite(o), 1.4);
          return zw(o, 4, 7);
        } },
        { ab: 1.2, los: (o) => {
          blasen(o, 14, 0.9, 0.14);
          return zw(o, 0.7, 2);
        } },
      ],
    },
    { // Die Insel schwimmt weg: Es grollt und bricht, das Wasser stürzt.
      bett: ['inselbeben', 0.4],
      spuren: [
        { ab: WAHN_EINSCHLAG_S + 0.3, los: (o) => {
          const p = seite(o, 0.6);
          for (let k = 0; k < 7; k++) trommel(o, zw(o, 38, 105), zw(o, 0.15, 0.5), zw(o, 0.1, 0.35), p, zw(o, 0, 0.9));
          return zw(o, 2.2, 4.6);
        } },
        { ab: 2, los: (o) => {
          wisch(o, 2300, 420, 1.4, 0.26, 0.8, seite(o, 0.7));
          return zw(o, 2.6, 5);
        } },
      ],
    },
  ],
  regenbogen: [
    { // Die Druckerei hat Schluckauf: Auf jedem zweiten Schlag hickst die Presse und klappert nach, dazu flattern riesige Flügel.
      spuren: [
        { ab: WAHN_EINSCHLAG_S + 0.4, los: (o) => ruf(o, 'flattern', 0.7, [0.5, 0.7], { pan: seite(o, 0.6) }) + zw(o, 0.4, 1.4) },
        { ab: 2.6, los: (o) => {
          const p = seite(o, 0.8);
          for (let k = 0; k < 7; k++) wisch(o, 2400, 3400, 0.03, 0.1, 1.4, p, k * 0.07);
          return zw(o, 2.4, 4.4);
        } },
      ],
      schlag: (o, n) => {
        // Dreimal zur Begrüßung, danach seltener, sonst nervt es. Der dumpfe Schlag bleibt bei jedem Hüpfer im Bild.
        if (n < 6 ? n % 2 === 0 : n % 4 === 0) ruf(o, 'hick', 0.54, [0.72, 1.12], { pan: n % 8 < 4 ? -0.25 : 0.25 });
        if (n % 2 === 0) trommel(o, 62, 0.34, 0.2, 0, 0.09);
      },
    },
    { // Die Rechnung kommt: Der Bondrucker rattert, der Zettel ruckt weiter, ab und zu klingelt die Kasse.
      spuren: [
        { ab: 0.9, los: (o) => ruf(o, 'drucker', 0.7, [0.86, 1.1], { pan: seite(o, 0.4) }) + zw(o, 0.25, 0.9) },
        { ab: WAHN_EINSCHLAG_S + 1.2, los: (o) => ruf(o, 'kasse', 0.75, [0.94, 1.04], { pan: seite(o, 0.5) }) + zw(o, 4.5, 7.5) },
        { ab: 3.4, los: (o) => ruf(o, 'riss', 0.62, [0.6, 0.9], { pan: seite(o, 0.7) }) + zw(o, 3, 5.5) },
      ],
      schlag: (o, n) => { if (n % 2 === 0) wisch(o, 500, 2100, 0.16, 0.3, 0.8, 0); },
    },
  ],
  kronenturm: [
    { // Der Sternenregen: Sternschnuppen pfeifen vorbei, Kristalle glitzern hoch über den Inseln.
      spuren: [
        { ab: WAHN_EINSCHLAG_S, los: (o) => { glitzer(o, 12, 0.9, 0.11); return zw(o, 0.8, 1.6); } },
        { ab: 1.4, los: (o) => { const p = seite(o, 0.9); gleit(o, 'sine', zw(o, 1400, 2600), zw(o, 320, 620), 0.75, 0.14, p); wisch(o, 4200, 900, 0.65, 0.18, 1.8, p); return zw(o, 1.6, 3.2); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) trommel(o, 58, 0.36, 0.24, 0); },
    },
    { // Die Krone geht auf Reisen: Fanfarenglanz und tiefer Puls über der Stadt.
      spuren: [{ ab: WAHN_EINSCHLAG_S + 0.1, los: (o) => { glitzer(o, 10, 0.7, 0.1); gleit(o, 'triangle', 440, 880, 0.45, 0.12, seite(o, 0.6)); return zw(o, 1.4, 2.8); } }],
      schlag: (o, n) => { gleit(o, 'sine', 66, 44, o.schlagS * 0.4, 0.5, 0); if (n % 4 === 3) glitzer(o, 14, o.schlagS, 0.12); },
    },
  ],
  oper: [
    { // Große Arie: Glockenklare Obertöne und Pauken im Takt.
      spuren: [
        { ab: WAHN_EINSCHLAG_S, los: (o) => { const p = seite(o, 0.7), f = [523, 659, 784, 1046][Math.floor(o.bank.zufall() * 4)]!; gleit(o, 'sine', f, f * 1.03, 1.2, 0.15, p); gleit(o, 'triangle', f * 2, f * 2.02, 0.9, 0.06, p); return zw(o, 1.5, 2.8); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) trommel(o, 54, 0.48, 0.32, n % 4 === 0 ? -0.25 : 0.25); },
    },
    { // Vorhang auf: Rauschender Samt und schimmernde Harfenläufe.
      spuren: [
        { ab: 0.8, los: (o) => { glitzer(o, 14, 0.65, 0.1); return zw(o, 1.1, 2.1); } },
        { ab: WAHN_EINSCHLAG_S + 0.2, los: (o) => { wisch(o, 420, 2600, 0.9, 0.24, 1.1, seite(o, 0.6)); return zw(o, 2.4, 4.4); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) trommel(o, 64, 0.36, 0.2, 0); },
    },
  ],
  westside: [
    { // Taxi-Wirbelsturm: Sturmwind pfeift durch die Spirale, Hupen schwirren vorbei.
      spuren: [
        { ab: 0.7, los: (o) => { wisch(o, 320, 1900, 1.2, 0.28, 1.5, seite(o, 0.8)); return zw(o, 1.4, 2.8); } },
        { ab: WAHN_EINSCHLAG_S, los: (o) => { const p = seite(o, 0.85); gleit(o, 'sawtooth', 420, 390, 0.22, 0.09, p); gleit(o, 'sawtooth', 520, 490, 0.22, 0.08, p); return zw(o, 1.8, 3.6); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) stampfer(o, 0.45); },
    },
    { // Nachtschicht in Neon: Pumpender Synth-Bass und Neon-Zischen.
      spuren: [{ ab: WAHN_EINSCHLAG_S, los: (o) => { glitzer(o, 8, 0.6, 0.09); return zw(o, 0.9, 1.8); } }],
      schlag: (o, n) => { gleit(o, 'sine', 68, 42, o.schlagS * 0.4, 0.56, 0, o.schlagS * 0.5); if (n % 4 === 0) wisch(o, 5200, 1800, 0.09, 0.14, 1.4, 0); },
    },
  ],
  stahlwerk: [STROM, STROM],
  galleria: [
    { // Donut-Regen: Verspielte Arcade-Plopps und Glitzerregen.
      spuren: [
        { ab: 0.7, los: (o) => { const f = zw(o, 320, 740); gleit(o, 'sine', f, f * 2.1, 0.09, 0.2, seite(o, 0.9)); return zw(o, 0.25, 0.65); } },
        { ab: WAHN_EINSCHLAG_S, los: (o) => { glitzer(o, 10, 0.7, 0.1); return zw(o, 1.2, 2.2); } },
      ],
      schlag: (o, n) => { gleit(o, 'triangle', 74, 48, o.schlagS * 0.35, 0.42, 0); if (n % 4 === 2) wisch(o, 3200, 6400, 0.08, 0.12, 1.2, 0); },
    },
    { // Schlussverkauf: Kassenklingeln und Discopuls unter Glas.
      spuren: [{ ab: WAHN_EINSCHLAG_S, los: (o) => { glitzer(o, 12, 0.5, 0.11); gleit(o, 'sine', 1600, 2400, 0.14, 0.12, seite(o, 0.8)); return zw(o, 1.1, 2.2); } }],
      schlag: (o, n) => { gleit(o, 'sine', 64, 42, o.schlagS * 0.4, 0.52, 0, o.schlagS * 0.5); if (n % 2 === 0) trommel(o, 72, 0.3, 0.14, 0); },
    },
  ],
  northside: [
    { // Flamingo-Parade: Spritziges Blubbern und Sommer-Glitzer über dem Becken.
      spuren: [
        { ab: 0.9, los: (o) => { blasen(o, 12, 0.85, 0.16); return zw(o, 0.7, 1.6); } },
        { ab: WAHN_EINSCHLAG_S, los: (o) => { glitzer(o, 9, 0.7, 0.09); return zw(o, 1.3, 2.4); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) trommel(o, 56, 0.42, 0.22, 0); },
    },
    { // Arschbombe des Jahres: Mächtige Platscher und Blasenfontänen.
      spuren: [
        { ab: WAHN_EINSCHLAG_S, los: (o) => { const p = seite(o, 0.6); trommel(o, 44, 0.55, 0.35, p); wisch(o, 2600, 420, 0.7, 0.32, 0.9, p, 0.04); blasen(o, 14, 0.9, 0.16, 0.8); return zw(o, 2.2, 4.0); } },
      ],
      schlag: (o, n) => { if (n % 2 === 0) trommel(o, 62, 0.35, 0.18, 0); },
    },
  ],
};

// --- Ablauf ----------------------------------------------------------------------------------------

export class Wahnsinn {
  private readonly bank: RummelBank;
  private readonly bett = new Halter();
  private an = false;
  private nr: 0 | 1 = 0;
  private seitS = 0;
  private naechste: number[] = [];
  private erster = 0;
  private gespielt = 0;

  constructor(bank: RummelBank) {
    this.bank = bank;
  }

  get laeuft(): boolean {
    return this.an;
  }

  /**
   * Je Bild. rest = Restzeit 0..1 oder null; takt und schlagS vom Taktgeber (unverzögerte Uhr).
   */
  update(ctx: BaseAudioContext, out: AudioNode, karte: string, wahn: { readonly nr: 0 | 1; readonly rest: number | null; readonly dauerS: number } | undefined, dtS: number, takt: number, schlagS: number): void {
    const rest = wahn?.rest ?? null;
    if (!wahn || rest === null) {
      this.an = false;
      this.bett.halte(null, () => null, 0, 0, dtS, 1.6);
      return;
    }
    const ort = rummelOrt(karte), e = (EREIGNISSE[ort] as readonly [Ereignis, Ereignis])[karte === 'sriThanu' || karte === 'laternenbucht' ? 0 : wahn.nr]; // Sri Thanu: immer nur der ruhige Walgesang
    // Eine geschaffte Runde wirft das laufende Ereignis ohne Pause in das nächste.
    if (!this.an || wahn.nr !== this.nr) {
      this.nr = wahn.nr;
      this.an = true;
      this.seitS = 0;
      this.naechste = e.spuren.map((s) => s.ab);
      this.gespielt = this.erster = Math.ceil(takt + WAHN_EINSCHLAG_S / schlagS);
    }
    this.seitS += dtS;
    const jetzt = ctx.currentTime, o = { ctx, out, t: jetzt + 0.005, bank: this.bank, ort, schlagS };
    this.bett.halte(e.bett ? `${ort}${wahn.nr}` : null, () => (e.bett ? new BETT[e.bett[0]](ctx, out) : null), (e.bett?.[1] ?? 0) * Math.min(1, this.seitS / 1.5), 0.5, dtS, 1.6);
    // Die letzte Sekunde gehört dem Ausklang.
    const restS = rest * Math.max(1, wahn.dauerS);
    for (let k = 0; k < e.spuren.length && restS > 1; k++) {
      if (this.seitS >= (this.naechste[k] as number)) this.naechste[k] = this.seitS + Math.max(0.03, (e.spuren[k] as Spur).los(o));
    }
    // Nach einem Hänger nicht nachholen, was vorbei ist.
    this.gespielt = Math.max(this.gespielt, Math.ceil(takt - 0.05));
    while ((this.gespielt - takt) * schlagS < VORAUS_S) {
      const n = this.gespielt - this.erster, q = { ...o, t: Math.max(jetzt, jetzt + (this.gespielt - takt) * schlagS) };
      this.treibe(q, n, 1 - rest, restS);
      e.schlag?.(q, n);
      this.gespielt += 1;
    }
  }

  /** Trommeln: Grundschlag, Antwort dazwischen, alle acht Schläge ein Wirbel; gegen Ende dichter. */
  private treibe(o: Ort, n: number, weit: number, restS: number): void {
    const v = n % 8, h = o.schlagS / 2, kraft = 0.75 + 0.25 * weit;
    trommel(o, v % 4 === 0 ? 48 : 56, (v % 4 === 0 ? 0.62 : 0.36) * kraft, 0.26);
    if (v % 2 === 1 || weit > 0.6) trommel(o, 98, 0.26 * kraft, 0.13, v % 4 === 1 ? -0.45 : 0.45, h);
    if (v === 2 || v === 5) trommel(o, 130, 0.2 * kraft, 0.1, 0.5, h * 1.5);
    if (v === 7 || restS < 4) for (let k = 0; k < 4; k++) trommel(o, 150 - 14 * k, (0.14 + 0.05 * k) * kraft, 0.09, -0.4 + 0.27 * k, (k * h) / 2);
    // Anlauf über vier Schläge in den nächsten Abschnitt.
    if (n % 16 === 12) wisch(o, 380, 6800, o.schlagS * 4, 0.2, 1);
  }

  stop(): void {
    this.an = false;
    this.bett.stop();
  }
}
