/**
 * src/render/skater/haltung.ts: Bibliothek der Haltungen. zielHaltung() liefert zu jeder Snapshot-Pose (PoseId-Tabelle in
 * src/core/types.ts) den Kanalvektor; Zahlen in Metern/Grad nach kanal.ts. Stil: lesbar und leicht überhöht wie in
 * klassischen Arcade-Skatespielen: tiefe Hocke, klarer Absprung, Knie an die Brust, Arme als Balancierstange.
 */

import type { BaseTrickId, EnhancedFlipId, FlatId, FlipId, GrabId, GrindTypeId, LipId, PoseId, TweakedGrabId } from '../../core/types';
import { TUNING } from '../../core/tuning';
import { getTrick } from '../../data/tricks';
import { DECK } from './deckGeometry';
import { haltung, K, KANAELE, klemme, misch, setze, spur, stufe, vektor, type Vektor, type Werte } from './kanal';
import { BONELESS_FANG_PHASE, ENHANCED_FLIP_AXES, FLIP_AXES, flipAxesOf, flipStandsUp } from './poses';

export interface Zielangaben {
  readonly pose: PoseId;
  readonly variant: BaseTrickId | null;
  readonly phase: number;
  /** Gehaltenes Luft-Special: Fortschritt der Haltung, bleibt beim Halten stehen. */
  readonly griff?: number;
  /** Ladung 0..1, auch während Grind, Manual, Lip. */
  readonly charge: number;
  /** Sekunden seit Beginn dieser Pose. */
  readonly seit: number;
  /** Sekunden in der Luft und Steiggeschwindigkeit (m/s, + = hoch). */
  readonly luftS: number;
  readonly steig: number;
  /** Laufende Zeit für Atmen und Wippen. */
  readonly zeit: number;
  /** Weltoben in Figurachsen: Zehenseite, Nose (für Wallride). */
  readonly obenT: number;
  readonly obenN: number;
  /** Waagerechtes Tempo in m/s (zu Fuß: Schrittweite). */
  readonly tempo?: number;
  /** Fährt rückwärts (Nose zeigt gegen die Fahrt). */
  readonly rueck?: boolean;
  /** Mitten in einer Haltung im Manual dreht sich das Brett einmal (FLAT_FLIP): Fortschritt 0..1. */
  readonly dreh?: number;
  /** Zu Fuß: Schlag mit dem Brett, Fortschritt 0..1. */
  readonly schlag?: number;
  /** Zu Fuß: altes Brett wegwerfen, neues fangen, Fortschritt 0..1. */
  readonly wurf?: number;
}

const TOE = DECK.width / 2;
const ARMKANAELE = KANAELE.flatMap((k, i) => (/^h[fb][OUFECW]$/.test(k) ? [i] : []));
const AXLE = DECK.truckZ;
/** Brett so absenken, dass die Achse bzw. die Deckunterseite auf der Kante liegt. */
const AUF_ACHSE = -0.021;
const AUF_DECK = -(DECK.wheelRadius + DECK.truckHeight) + 0.004;
const BODEN = -(DECK.wheelRadius + DECK.truckHeight + DECK.thickness);

// ------------------------------------------------------------------ Fahren

const ROLL = haltung();
const HOCKE = haltung({
  hipT: -0.135, hipH: 0.475, hipN: -0.02, hipYaw: 18, hipPitch: 34, bend: 46, twist: 26, headPitch: -6,
  hfO: 0.50, hfU: -0.62, hfF: 0.36, hfC: 0.5, hbO: 0.74, hbU: -0.58, hbF: 0.02, hbC: 0.42,
  ffN: 0.17, ffYaw: 28, fbN: -0.285, fbYaw: -2, kneeF: 18, kneeB: 14,
});
const PUMPE = haltung({
  hipT: -0.11, hipH: 0.56, hipPitch: 28, bend: 40, hfO: 0.7, hfU: -0.3, hfF: 0.35, hbO: 0.72, hbU: -0.25, hbF: -0.1, kneeF: 18, kneeB: 14,
});
const BREMSE = haltung({
  hipT: -0.05, hipH: 0.70, hipN: -0.15, hipYaw: 38, hipPitch: 4, bend: 12, side: -8, twist: 30, headPitch: 6,
  hfO: 0.72, hfU: 0.02, hfF: 0.42, hbO: 0.86, hbU: -0.18, hbF: -0.05, hfC: 0.2, hbC: 0.2,
  ffN: 0.2, fbN: -0.32, bPitch: 17, bPivot: -AXLE, kneeF: 6, kneeB: 24,
});

const PB: Werte = { hipYaw: 62, twist: 14, ffYaw: 52, hipPitch: 20, bend: 26 };
const SCHUB = [
  [0, ROLL],
  [0.13, haltung(PB, { hipH: 0.78, hipN: 0.03, fbT: 0.13, fbH: 0.16, fbN: -0.13, fbYaw: 50, fbPitch: 18, fbLock: 0, hfF: 0.1, hbF: 0.4 })],
  [0.30, haltung(PB, { hipH: 0.715, hipN: 0.07, hipT: 0.0, fbT: 0.245, fbH: BODEN + 0.012, fbN: 0.16, fbYaw: 80, fbPitch: -10, fbLock: 0, bend: 32, hfF: -0.35, hfU: -0.6, hbF: 0.62, hbU: -0.45 })],
  [0.52, haltung(PB, { hipH: 0.72, hipN: 0.12, hipT: 0.0, hipPitch: 28, fbT: 0.245, fbH: BODEN + 0.03, fbN: -0.38, fbYaw: 80, fbPitch: 24, fbLock: 0, bend: 34, hfF: 0.34, hfU: -0.6, hbF: -0.05 })],
  [0.68, haltung(PB, { hipH: 0.79, hipN: 0.09, hipPitch: 26, fbT: 0.20, fbH: 0.13, fbN: -0.66, fbYaw: 76, fbPitch: 62, fbLock: 0, hfF: 0.68, hfU: -0.35, hbF: -0.55, hbU: -0.4 })],
  [0.86, haltung(PB, { hipYaw: 40, hipH: 0.79, hipN: 0.02, fbT: 0.09, fbH: 0.10, fbN: -0.36, fbYaw: 24, fbPitch: 20, fbLock: 0.2, ffYaw: 34, hfF: 0.4, hbF: 0 })],
  [1, ROLL],
] as const;

/** Dieselbe Haltung für die andere Fahrtrichtung: vorn und hinten tauschen, längs des Bretts spiegeln. */
function gespiegelt(v: Vektor): Vektor {
  const o = v.slice() as Vektor;
  const minus = /^(hipN|hipYaw|side|hipRoll|twist|headYaw|headRoll|leanN|bN|bPitch|bYaw|bPivot|f[fb]N|f[fb]Yaw|f[fb]Roll|g[fb]N)$/;
  KANAELE.forEach((k, i) => {
    const partner = /^(h|f|g)[fb]/.test(k) ? `${k[0]}${k[1] === 'f' ? 'b' : 'f'}${k.slice(2)}` : k === 'kneeF' ? 'kneeB' : k === 'kneeB' ? 'kneeF' : k;
    const x = v[K[partner as keyof typeof K]] as number;
    o[i] = minus.test(k) ? -x : x;
  });
  return o;
}
/** Rollt er rückwärts, schiebt der andere Fuß. Sonst träte er gegen die Fahrt und sähe aus, als liefe er rückwärts. */
const SCHUB_RUECK = SCHUB.map(([t, v]) => [t, gespiegelt(v)] as const);

// ------------------------------------------------------------------ Luft

/** Absprung: Tail schlägt auf, hinteres Bein streckt, Arme reißen hoch. */
const ABDRUCK = haltung({
  hipT: -0.05, hipH: 0.90, hipN: -0.05, hipYaw: 30, hipPitch: 6, bend: 8, twist: 18, headPitch: 0,
  hfO: 0.78, hfU: 0.34, hfF: 0.36, hbO: 0.84, hbU: 0.10, hbF: 0.0, hfC: 0.25, hbC: 0.25,
  ffN: 0.17, ffYaw: 30, fbN: -0.33, fbPitch: 22, bPitch: 31, bPivot: -0.24, bH: 0.01,
});
/** Höchster Punkt: Knie an der Brust, Brett eng unter den Füßen. */
const TUCK = haltung({
  hipT: -0.10, hipH: 0.80, hipPitch: 24, bend: 38, twist: 22, headPitch: 10,
  hfO: 0.80, hfU: 0.02, hfF: 0.34, hfE: 8, hfC: 0.3, hbO: 0.86, hbU: 0.16, hbF: -0.06, hbC: 0.3,
  ffN: 0.2, fbN: -0.25, bH: 0.27, kneeF: 22, kneeB: 20,
});
/** Beine gehen der Landung entgegen. */
const LANDEN = haltung({
  hipT: -0.07, hipH: 0.82, hipPitch: 16, bend: 26, twist: 20, headPitch: 16,
  hfO: 0.74, hfU: -0.22, hfF: 0.38, hfC: 0.3, hbO: 0.80, hbU: -0.12, hbF: 0.0, hbC: 0.3, bH: 0.045, kneeF: 16, kneeB: 13,
});

// ------------------------------------------------------------------ Grabs

const GH: Werte = { hipT: -0.10, hipH: 0.72, hipPitch: 34, bend: 56, headPitch: 6, bH: 0.24, kneeF: 30, kneeB: 28, ffN: 0.2, fbN: -0.24, hfC: 0.2, hbC: 0.2 };
const HF_HOCH: Werte = { hfO: 0.72, hfU: 0.62, hfF: 0.10, hfC: 0.12 };
const HB_HOCH: Werte = { hbO: 0.76, hbU: 0.58, hbF: -0.14, hbC: 0.12 };
/** Belegung und Reihenfolge wie in src/data/tricks.ts: erst der einfache Grab, dann die Fassung mit dem zweiten Druck. */
const GRABS: Readonly<Record<GrabId | TweakedGrabId, Vektor>> = {
  // Vordere Hand an der Nose, Nose hochgezogen, hinterer Arm weit oben.
  nosegrab: haltung(GH, HB_HOCH, { gfW: 1, gfT: 0.01, gfN: 0.40, bPitch: 27, bRoll: 8, hipN: -0.03, side: 16, hipRoll: 6, twist: 10, bN: -0.04 }),
  // Rocket Air: beide Hände an der Nose, beide Füße hinten auf dem Tail, das Brett steht steil wie eine Rakete.
  rocket_air: haltung(GH, { gfW: 1, gfT: -0.04, gfN: 0.40, gbW: 1, gbT: 0.05, gbN: 0.38, bPitch: 62, bN: 0.16, bH: 0.36, hipN: -0.16, hipH: 0.74, hipYaw: 62, hipPitch: 34, bend: 40, twist: 8, side: 0, ffN: -0.10, fbN: -0.30, ffYaw: 60, fbYaw: 40, ffT: -0.03, fbT: 0.03, kneeF: 14, kneeB: 14, headPitch: -6 }),
  // Hintere Hand am Tail, Tail hoch, vorderer Arm nach vorn oben.
  tailgrab: haltung(GH, HF_HOCH, { gbW: 1, gbT: 0.01, gbN: -0.40, bPitch: -30, bRoll: 6, side: -18, hipRoll: -8, twist: 2, bN: 0.05 }),
  // One Foot Tailgrab: dazu tritt der vordere Fuß weit nach vorn weg.
  one_foot_tailgrab: haltung(GH, HF_HOCH, { gbW: 1, gbT: 0.01, gbN: -0.40, bPitch: -36, bRoll: 10, bH: 0.31, side: -20, hipRoll: -10, twist: 4, bN: 0.02, ffLock: 0, ffT: 0.10, ffH: 0.20, ffN: 0.74, ffYaw: 62, ffPitch: -26, kneeF: 0, hfU: 0.85, hipH: 0.76 }),
  // Vordere Hand an der Fersenkante, Knie zur Seite, hinterer Arm hoch.
  melon: haltung(GH, HB_HOCH, { gfW: 1, gfT: -TOE, gfN: 0.03, bRoll: -22, side: 16, hipRoll: 10, twist: 20, hipYaw: 10, bT: -0.03, bend: 48, hipH: 0.70, bPitch: 6 }),
  // Method: das Brett hinter den Rücken hochgezogen, Hohlkreuz, Knie nach unten.
  method: haltung(GH, HB_HOCH, { gfW: 1, gfT: -TOE, gfN: 0.05, hipPitch: -16, bend: -8, hipH: 0.86, hipT: 0.09, bT: -0.36, bH: 0.50, bRoll: 82, bYaw: -10, bPitch: 6, side: 18, hipRoll: 12, twist: 12, hipYaw: 8, headPitch: -14, hbO: 0.74, hbU: 0.72, hbF: 0.24, kneeF: 2, kneeB: 4 }),
  // Hintere Hand zwischen den Füßen an der Zehenkante, vorderer Arm hoch.
  indy: haltung(GH, HF_HOCH, { gbW: 1, gbT: TOE, gbN: -0.02, bRoll: 20, side: -12, hipRoll: -6, twist: 30, bT: 0.03, bPitch: -6 }),
  // Stiffy: beide Beine durchgestreckt, das Brett weit vor dem Körper, der Oberkörper klappt darüber.
  stiffy: haltung(GH, HF_HOCH, { gbW: 1, gbT: TOE, gbN: 0.0, hipT: -0.42, hipH: 0.70, hipPitch: 46, bend: 58, bT: 0.30, bH: 0.38, bRoll: 46, bPitch: -4, side: -4, hipRoll: 0, twist: 12, kneeF: 2, kneeB: 2, headPitch: -10, hfO: 0.9, hfU: 0.5, hfF: -0.1 }),
  // Knie nach unten, Brett hinter den Rücken gezogen, Hohlkreuz.
  japan: haltung(GH, HB_HOCH, { gfW: 1, gfT: TOE * 0.5, gfN: 0.27, hipPitch: -4, bend: 12, hipH: 0.80, hipT: 0.05, bT: -0.24, bH: 0.33, bRoll: 52, bYaw: -12, side: 14, hipRoll: 8, headPitch: -8, hbO: 0.7, hbU: 0.7, hbF: 0.1, kneeF: 4, kneeB: 6 }),
  // One Foot Japan: der hintere Fuß löst sich und streckt sich nach unten hinten.
  one_foot_japan: haltung(GH, HB_HOCH, { gfW: 1, gfT: TOE * 0.5, gfN: 0.27, hipPitch: -6, bend: 8, hipH: 0.84, hipT: 0.05, bT: -0.26, bH: 0.38, bRoll: 58, bYaw: -14, side: 16, hipRoll: 10, headPitch: -8, hbO: 0.74, hbU: 0.74, hbF: 0.1, kneeF: 4, kneeB: 0, fbLock: 0, fbT: 0.10, fbH: -0.04, fbN: -0.52, fbYaw: 0, fbPitch: 58 }),
  // Madonna: vordere Hand an der Nose, der vordere Fuß streckt sich hinter dem Brett gerade nach unten.
  madonna: haltung(GH, HB_HOCH, { gfW: 1, gfT: -0.05, gfN: 0.38, bPitch: 30, bRoll: 10, bT: 0.04, bN: -0.02, bH: 0.34, hipH: 0.80, hipPitch: 24, bend: 44, side: 16, hipRoll: 8, twist: 6, ffLock: 0, ffT: -0.26, ffH: -0.10, ffN: 0.26, ffYaw: 30, ffPitch: 56, kneeF: 0, hbO: 0.72, hbU: 0.76 }),
  // Judo: der vordere Fuß kickt waagerecht nach vorn, das Brett bleibt am hinteren Fuß zurück.
  judo: haltung(GH, HB_HOCH, { gfW: 1, gfT: -TOE, gfN: 0.02, bRoll: -14, bPitch: 10, bN: -0.16, bH: 0.32, hipH: 0.78, hipN: -0.06, hipYaw: 34, hipPitch: 14, bend: 34, side: 6, hipRoll: 4, twist: 8, ffLock: 0, ffT: 0.12, ffH: 0.40, ffN: 0.72, ffYaw: 66, ffPitch: -34, kneeF: 0, kneeB: 34, hbO: 0.86, hbU: 0.6, hbF: -0.2 }),
  // Hintere Hand am Tail, hinterer Fuß vom Brett nach unten gestreckt.
  benihana: haltung(GH, HF_HOCH, { gbW: 1, gbT: 0, gbN: -0.40, bPitch: -20, bRoll: 12, side: -12, hipRoll: -10, hipH: 0.78, bend: 44, fbLock: 0, fbT: 0.16, fbH: -0.10, fbN: -0.46, fbYaw: 10, fbPitch: 48, kneeB: 6, bH: 0.30 }),
  // Sacktap: Beine weit gegrätscht, beide Hände ziehen das Brett zwischen den Beinen hoch.
  sacktap: haltung(GH, { gfW: 1, gfT: -0.02, gfN: 0.34, gbW: 1, gbT: -0.02, gbN: -0.34, hipYaw: 0, twist: 0, hipPitch: 20, bend: 38, hipH: 0.72, hipT: -0.08, bT: 0.10, bH: 0.56, bRoll: 12, ffLock: 0, fbLock: 0, ffT: 0.16, fbT: 0.16, ffN: 0.68, fbN: -0.68, ffH: 0.22, fbH: 0.22, ffYaw: 48, fbYaw: -48, ffPitch: 26, fbPitch: 26, kneeF: 40, kneeB: 40, headPitch: 14 }),
  // Airwalk: vordere Hand an der Nose, die Beine gehen in der Luft einen großen Schritt.
  airwalk: haltung(GH, HB_HOCH, { gfW: 1, gfT: 0, gfN: 0.40, bPitch: 20, bRoll: -10, bN: 0.10, bT: -0.10, bH: 0.42, hipH: 0.86, hipYaw: 10, hipPitch: 10, bend: 28, side: 12, twist: 8, ffLock: 0, fbLock: 0, ffT: 0.10, ffH: 0.06, ffN: 0.56, ffYaw: 30, ffPitch: -14, fbT: 0.14, fbH: 0.10, fbN: -0.60, fbYaw: -10, fbPitch: 52, kneeF: 4, kneeB: 4, hbO: 0.86, hbU: 0.46 }),
  // Christ Air: der Körper ist lang gestreckt, die Arme liegen im Kreuz, das Brett hängt an der hinteren Hand.
  christ_air: haltung({ hipT: 0, hipN: 0, hipH: 0.98, hipYaw: 0, hipPitch: -6, bend: -4, side: 0, twist: 0, headPitch: -14, look: 0.2, ffLock: 0, fbLock: 0, ffT: 0.0, fbT: 0.0, ffN: 0.07, fbN: -0.07, ffH: 0.08, fbH: 0.08, ffYaw: 6, fbYaw: -6, ffPitch: 58, fbPitch: 58, kneeF: 0, kneeB: 0, hfO: 0.98, hfU: 0.10, hfF: 0, hfC: 0.05, hbO: 0.98, hbU: 0.10, hbF: 0, gbW: 1, gbT: TOE, gbN: 0, bN: -0.86, bH: 1.36, bT: 0.02, bRoll: 74, bYaw: 0, bPitch: 0 }),
};

// ------------------------------------------------------------------ Grinds

const G0: Werte = { hipT: -0.075, hipH: 0.68, hipPitch: 20, bend: 28, headPitch: 10, hfC: 0.18, hbC: 0.18, bH: AUF_ACHSE, kneeF: 16, kneeB: 14, twist: 20 };
/** Handstand: beide Hände auf dem Deck, Körper gestreckt, Beine leicht offen als Balancierstange. */
const HANDSTAND: Werte = {
  hipT: 0.05, hipN: 0, hipH: 1.10, hipYaw: 0, hipPitch: 176, bend: -10, side: 0, twist: 0, headPitch: -46, look: 0,
  ffLock: 0, fbLock: 0, ffT: 0.06, fbT: -0.06, ffH: 1.93, fbH: 1.95, ffN: 0.34, fbN: -0.28, ffYaw: 10, fbYaw: -10, ffPitch: 165, fbPitch: 165, kneeF: 0, kneeB: 0,
  gfW: 1, gbW: 1, gfT: TOE, gbT: TOE, gfN: 0.20, gbN: -0.20, hfO: 0.1, hfU: 0.95, hfF: 0.05, hbO: 0.1, hbU: 0.95, hbF: 0.05, hfC: 0.1, hbC: 0.1,
};
/** Coffin: auf dem Rücken liegen, Füße voraus, Arme auf der Brust gekreuzt, Blick über die Schuhe nach unten auf die Bahn. */
const COFFIN: Werte = {
  hipT: 0, hipN: 0.17, hipH: 0.115, hipYaw: 90, hipPitch: -86, bend: 6, side: 0, twist: 0, headPitch: 44, look: 0,
  ffLock: 0, fbLock: 0, ffT: 0.035, fbT: -0.05, ffH: 0.13, fbH: 0.05, ffN: 1.12, fbN: 1.10, ffYaw: 92, fbYaw: 88, ffPitch: -72, fbPitch: -72, kneeF: 0, kneeB: 0,
  gfW: 0, gbW: 0, hfO: -0.34, hfU: -0.38, hfF: 0.26, hbO: -0.34, hbU: -0.36, hbF: 0.36, hfE: 0, hbE: 0, hfC: 0.3, hbC: 0.3,
};
const SL: Werte = { hipT: 0, hipN: -0.085, hipYaw: 84, twist: 0, ffN: 0.215, fbN: -0.215, ffYaw: 10, fbYaw: -10, bH: AUF_DECK, kneeF: 20, kneeB: 20 };
const GRINDS: Readonly<Record<GrindTypeId, Vektor>> = {
  // 50-50: tief und mittig, beide Arme weit und niedrig.
  fifty_fifty: haltung(G0, { hfO: 0.86, hfU: -0.18, hfF: 0.22, hbO: 0.90, hbU: -0.12, hbF: -0.02 }),
  // 5-0: Gewicht hinten, Nose hoch, vorderer Arm steigt mit.
  five_o: haltung(G0, { hipN: -0.155, hipH: 0.66, side: -10, leanN: -3, bPitch: 23, bPivot: -AXLE, fbN: -0.27, ffN: 0.21, kneeB: 26, kneeF: 4, hfO: 0.78, hfU: 0.46, hfF: 0.22, hbO: 0.86, hbU: -0.24, hbF: -0.16, bend: 22 }),
  // Nosegrind: Spiegelbild, hinterer Arm hoch.
  nosegrind: haltung(G0, { hipN: 0.165, hipH: 0.66, side: 12, leanN: 3, bPitch: -23, bPivot: AXLE, ffN: 0.27, fbN: -0.19, kneeF: 26, kneeB: 4, hfO: 0.80, hfU: -0.26, hfF: 0.30, hbO: 0.78, hbU: 0.52, hbF: -0.12 }),
  // Boardslide: Brust in Fahrtrichtung, Brett quer, Arme wie eine Balancierstange.
  boardslide: haltung(G0, SL, { bYaw: 90, hipH: 0.60, hipPitch: 24, bend: 26, hfO: 0.93, hfU: -0.04, hfF: 0.24, hbO: 0.93, hbU: 0.0, hbF: 0.24 }),
  // Lipslide: Rücken voraus, Blick über die Schulter, Oberkörper aufgedreht.
  lipslide: haltung(G0, SL, { bYaw: -90, hipN: 0.085, hipYaw: -76, twist: 50, hipH: 0.60, hipPitch: 16, bend: 18, hfO: 0.88, hfU: 0.30, hfF: 0.05, hbO: 0.85, hbU: -0.22, hbF: 0.30 }),
  // Crooked: Nose auf die Kante gedrückt, Brett schräg, vorderes Knie tief.
  crooked: haltung(G0, { hipN: 0.15, hipH: 0.60, hipT: -0.03, side: 22, twist: 36, bPitch: -16, bYaw: 38, bRoll: 8, bPivot: AXLE, ffN: 0.27, fbN: -0.2, kneeF: 30, kneeB: 2, hfO: 0.62, hfU: -0.44, hfF: 0.56, hbO: 0.66, hbU: 0.70, hbF: -0.18, bend: 40 }),
  // Overcrook: Nose über die Kante hinaus gedreht, vorderer Arm oben, hinterer hinter dem Körper.
  overcrook: haltung(G0, { hipN: 0.14, hipH: 0.62, hipT: -0.11, side: 8, twist: -2, hipYaw: 8, bPitch: -16, bYaw: -33, bRoll: -8, bPivot: AXLE, ffN: 0.27, fbN: -0.2, kneeF: 24, kneeB: 4, hfO: 0.60, hfU: 0.68, hfF: 0.24, hbO: 0.84, hbU: -0.06, hbF: -0.42 }),
  // Feeble: hintere Achse liegt auf, Nose kreuzt und zeigt nach unten.
  feeble: haltung(G0, { hipN: -0.09, hipH: 0.64, side: -4, twist: 32, bPitch: -13, bYaw: -36, bRoll: 6, bPivot: -AXLE, fbN: -0.25, kneeB: 22, kneeF: 8, hfO: 0.52, hfU: -0.62, hfF: 0.44, hbO: 0.86, hbU: 0.42, hbF: -0.1 }),
  // Smith: hintere Achse oben, vorderes Bein lang nach unten, Nose hängt neben der Kante.
  smith: haltung(G0, { hipN: -0.17, hipH: 0.555, hipT: -0.11, side: -16, leanN: -4, bPitch: -24, bYaw: 30, bRoll: -13, bPivot: -AXLE, fbN: -0.26, ffN: 0.22, kneeB: 34, kneeF: 0, hfO: 0.90, hfU: 0.10, hfF: 0.24, hbO: 0.62, hbU: 0.70, hbF: -0.12 }),
  // Noseslide: Brett quer, nur die Nose liegt auf, der Körper hängt neben der Schiene.
  noseslide: haltung(G0, SL, { bYaw: 90, bT: 0.31, bH: AUF_DECK + 0.03, bPitch: -9, hipT: 0.20, hipN: -0.05, hipH: 0.60, side: 14, hipPitch: 18, bend: 24, hfO: 0.62, hfU: 0.30, hfF: 0.42, hbO: 0.92, hbU: 0.34, hbF: 0.05, kneeF: 28, kneeB: 6 }),
  // Tailslide: Spiegelbild, das Tail schleift.
  tailslide: haltung(G0, SL, { bYaw: 90, bT: -0.31, bH: AUF_DECK + 0.03, bPitch: 9, hipT: -0.22, hipN: -0.05, hipH: 0.60, side: -14, hipPitch: 22, bend: 28, hfO: 0.90, hfU: 0.40, hfF: 0.20, hbO: 0.70, hbU: -0.34, hbF: 0.36, kneeF: 6, kneeB: 28 }),
  // Bluntslide: Tail auf der Kante, Brett fast senkrecht, Gewicht weit darüber.
  bluntslide: haltung(G0, SL, { bYaw: 90, bPitch: 46, bT: -0.20, bH: 0.17, hipT: -0.10, hipN: -0.05, hipH: 0.74, side: -10, hipPitch: 24, bend: 34, hfO: 0.80, hfU: 0.66, hfF: 0.22, hbO: 0.88, hbU: -0.06, hbF: 0.16, kneeF: 30, kneeB: 10 }),
  // Nosebluntslide: dasselbe auf der Nose.
  nosebluntslide: haltung(G0, SL, { bYaw: 90, bPitch: -46, bT: 0.20, bH: 0.17, hipT: 0.10, hipN: -0.05, hipH: 0.74, side: 10, hipPitch: 24, bend: 34, hfO: 0.88, hfU: -0.06, hfF: 0.30, hbO: 0.78, hbU: 0.70, hbF: 0.10, kneeF: 10, kneeB: 30 }),
  // Darkslide: Brett liegt auf dem Griptape, die Füße stehen auf Nose und Tail der Unterseite.
  darkslide: haltung(G0, SL, { bYaw: 90, bRoll: 180, bH: 0.045, hipT: 0, hipN: -0.05, hipH: 0.66, hipPitch: 20, bend: 26, ffLock: 0, fbLock: 0, ffT: -0.30, fbT: 0.30, ffN: 0, fbN: 0, ffH: 0.02, fbH: 0.02, ffYaw: 84, fbYaw: 96, hfO: 0.98, hfU: 0.30, hfF: 0.12, hbO: 0.98, hbU: 0.30, hbF: 0.12, kneeF: 24, kneeB: 24 }),
  // Crail Slide: Tailslide, die hintere Hand hält die Nose.
  crail_slide: haltung(G0, SL, { bYaw: 90, bT: -0.31, bH: AUF_DECK + 0.03, bPitch: 12, hipT: -0.24, hipN: -0.10, hipH: 0.50, side: 16, twist: 34, hipPitch: 34, bend: 48, gbW: 1, gbT: 0.02, gbN: 0.38, hfO: 0.86, hfU: 0.72, hfF: 0.04, kneeF: 8, kneeB: 34 }),
  // Willy: vordere Achse auf der Schiene, das Tail hängt tief daneben.
  willy: haltung(G0, { hipN: 0.10, hipH: 0.60, hipT: -0.02, side: 12, twist: 30, bPitch: 17, bYaw: 26, bRoll: -10, bPivot: AXLE, ffN: 0.25, fbN: -0.23, kneeF: 34, kneeB: 0, hfO: 0.92, hfU: 0.44, hfF: 0.12, hbO: 0.56, hbU: -0.60, hbF: 0.30 }),
  // Salad: hintere Achse, Nose hoch und quer über die Schiene.
  salad: haltung(G0, { hipN: -0.16, hipH: 0.62, side: -12, twist: 10, hipYaw: 16, bPitch: 25, bYaw: -34, bRoll: 8, bPivot: -AXLE, fbN: -0.27, ffN: 0.21, kneeB: 30, kneeF: 2, hfO: 0.70, hfU: 0.74, hfF: 0.18, hbO: 0.92, hbU: -0.12, hbF: -0.2 }),
  // Hurricane: halb herumgedreht gelandet, hintere Achse hoch, Blick über die Schulter in Fahrtrichtung.
  hurricane: haltung(G0, { hipN: 0.12, hipH: 0.58, hipT: -0.04, side: 12, twist: -26, hipYaw: -34, bPitch: -18, bYaw: -152, bRoll: 10, bPivot: -AXLE, ffN: 0.23, fbN: -0.26, kneeF: 8, kneeB: 26, hfO: 0.94, hfU: 0.10, hfF: -0.10, hbO: 0.80, hbU: 0.62, hbF: 0.30 }),
  handstand_grind: haltung(HANDSTAND, { bH: AUF_ACHSE, hipH: 1.07 }),
  coffin_grind: haltung(COFFIN, { bH: AUF_ACHSE, hipH: 0.095 }),
  // Special: Boardslide weit zurückgelehnt, eine Hand schleift hinter dem Körper.
  gpu_slide: haltung(G0, SL, { bYaw: 90, hipH: 0.44, hipN: -0.27, hipPitch: -34, bend: 14, headPitch: -8, hfO: 0.62, hfU: 0.74, hfF: 0.20, hbO: 0.52, hbU: -0.62, hbF: -0.56 }),
};

const MANUAL = haltung({
  hipT: -0.06, hipH: 0.74, hipN: -0.17, hipPitch: 10, bend: 16, side: -6, twist: 26, headPitch: 6, bPitch: 21, bPivot: -AXLE,
  ffN: 0.215, fbN: -0.285, kneeF: 2, kneeB: 22, hfO: 0.88, hfU: 0.14, hfF: 0.26, hbO: 0.88, hbU: 0.02, hbF: -0.12, hfC: 0.15, hbC: 0.15,
});
const NOSE_MANUAL = haltung({
  hipT: -0.06, hipH: 0.73, hipN: 0.19, hipPitch: 14, bend: 22, side: 10, twist: 18, headPitch: 8, bPitch: -21, bPivot: AXLE,
  ffN: 0.285, fbN: -0.2, kneeF: 24, kneeB: 2, hfO: 0.86, hfU: -0.16, hfF: 0.34, hbO: 0.84, hbU: 0.40, hbF: -0.14, hfC: 0.15, hbC: 0.15,
});
/** Das Brett steht senkrecht auf der Nose, die hintere Achse ist oben. Gleiche Lage für Pogo und Truckstand. */
const SENKRECHT: Werte = { bPitch: -90, bH: DECK.length / 2 + BODEN, ffLock: 0, fbLock: 0, look: 0.4 };
/** Höhe der Rollenoberkante über dem Deck in Ruhe: untere und obere Achse am senkrechten Brett, Abstand der Achse von der Deckmitte. */
const TRITT_UNTEN = DECK.length / 2 - AXLE + DECK.wheelRadius + BODEN, TRITT_OBEN = DECK.length / 2 + AXLE + DECK.wheelRadius + BODEN, TRITT_N = -(DECK.truckHeight + DECK.thickness);
const POGO: Werte = {
  ...SENKRECHT, hipT: 0, hipN: -0.20, hipH: 0.86, hipYaw: 90, hipPitch: 22, bend: 22, twist: 0, headPitch: 2,
  ffT: -0.11, fbT: 0.11, ffN: TRITT_N, fbN: TRITT_N, ffH: TRITT_UNTEN, fbH: TRITT_UNTEN, ffYaw: 96, fbYaw: 84, kneeF: 18, kneeB: -18,
  gfW: 1, gbW: 1, gfT: -0.06, gbT: 0.06, gfN: -0.39, gbN: -0.39, hfC: 0.8, hbC: 0.8,
};
/** Das Brett liegt auf dem Rücken: ein Fuß drückt das Ende auf den Boden, der andere hält das hohe Ende von unten. */
const CASPER_WINKEL = 24;
const CASPER: Werte = {
  bRoll: 180, bPitch: CASPER_WINKEL, bH: 0.075, bN: 0.02, hipT: -0.07, hipN: -0.13, hipH: 0.70, hipYaw: 24, hipPitch: 20, bend: 26, twist: 20, headPitch: 12, look: 0.6,
  ffLock: 0, fbLock: 0, fbT: 0.0, fbN: -0.31, fbH: -0.045, fbPitch: 0, ffT: 0.05, ffN: 0.30, ffH: 0.085, ffYaw: 12, ffPitch: -14, kneeF: 10, kneeB: 22,
  hfO: 0.92, hfU: 0.20, hfF: 0.18, hbO: 0.92, hbU: 0.06, hbF: -0.06, hfC: 0.1, hbC: 0.1,
};
/** Auf den Händen, im Sessel, auf dem Kopf, auf einem Bein: alles, was mitten im Manual geht. */
const MANUAL_TRICKS: Partial<Record<BaseTrickId, Vektor>> = {
  coffin: haltung(COFFIN),
  flat_handstand: haltung(HANDSTAND),
  flat_pogo: haltung(POGO),
  // Switch Foot Pogo: steht nur auf einem Fuß, das andere Bein schwingt vor, eine Hand ist frei. Der Fuß wechselt mit jedem Hüpfer.
  flat_switch_pogo: haltung(POGO, { gbW: 0, hbO: 0.86, hbU: 0.52, hbF: 0.1, fbT: 0.24, fbN: 0.26, fbH: 0.36, fbPitch: -20, kneeB: -4, hipH: 0.92, bend: 14, hipPitch: 12 }),
  // Truckstand: seitlich auf der unteren Achse, der hintere Fuß kreuzt dahinter, eine Hand hält das Tail, die andere balanciert weit oben.
  flat_truckstand: haltung(SENKRECHT, {
    hipT: -0.04, hipN: -0.17, hipH: 0.92, hipYaw: 34, hipPitch: 12, bend: 16, side: -8, twist: 18, headPitch: 4, ffT: 0.01, ffN: TRITT_N - 0.01, ffH: TRITT_UNTEN, ffYaw: 26,
    fbT: -0.12, fbN: -0.30, fbH: 0.24, fbYaw: 20, fbPitch: 40, kneeF: 16, kneeB: 24, gfW: 1, gfT: 0, gfN: -0.39, hfC: 0.8, hbO: 0.82, hbU: 0.62, hbF: -0.1, hbC: 0.1,
  }),
  flat_casper: haltung(CASPER),
  flat_anti_casper: gespiegelt(haltung(CASPER, { hipYaw: -8, twist: -16, bRoll: 180 })),
  // To Rail: das Brett steht auf der Seitenkante, beide Füße auf den Rollen.
  flat_rail: haltung({
    bRoll: 90, bH: DECK.width / 2 + BODEN, hipT: 0.02, hipH: 0.84, hipPitch: 18, bend: 24, twist: 14, headPitch: 10, ffLock: 0, fbLock: 0,
    ffT: 0.05, fbT: 0.05, ffN: AXLE, fbN: -AXLE, ffH: DECK.width + BODEN, fbH: DECK.width + BODEN, ffYaw: 12, fbYaw: -8, kneeF: 16, kneeB: 16,
    hfO: 0.95, hfU: 0.26, hfF: 0.14, hbO: 0.95, hbU: 0.20, hbF: 0.0, hfC: 0.1, hbC: 0.1,
  }),
  // Clown Pogo: Das Brett steht auf der Nose, er balanciert oben auf den hinteren Rollen und jongliert.
  clown_pogo: haltung(SENKRECHT, {
    hipT: 0, hipN: -0.12, hipH: TRITT_OBEN + 0.60, hipYaw: 90, hipPitch: 10, bend: 10, twist: 0, headPitch: -12, look: 0,
    ffT: -0.12, fbT: 0.12, ffN: TRITT_N, fbN: TRITT_N, ffH: TRITT_OBEN, fbH: TRITT_OBEN, ffYaw: 112, fbYaw: 68, kneeF: 40, kneeB: -40,
    hfO: 0.30, hfU: -0.42, hfF: 0.50, hbO: 0.30, hbU: -0.42, hbF: 0.50, hfC: 0.3, hbC: 0.3,
  }),
  // Disco Headspin: der Kopf steht auf dem Deck, die Beine sind weit gegrätscht. Die Drehung macht skaterView.
  disco_headspin: haltung({
    hipT: 0, hipN: 0, hipH: 0.80, hipYaw: 0, hipPitch: 180, bend: 0, side: 0, twist: 0, headPitch: 0, look: 0,
    ffLock: 0, fbLock: 0, ffT: 0.02, fbT: -0.02, ffN: 0.62, fbN: -0.62, ffH: 1.32, fbH: 1.32, ffPitch: 165, fbPitch: 165, ffYaw: 0, fbYaw: 0, kneeF: 0, kneeB: 0,
    hfO: -0.30, hfU: -0.36, hfF: 0.34, hbO: -0.30, hbU: -0.30, hbF: 0.42, hfC: 0.3, hbC: 0.3,
  }),
  // Armchair Cruise: sitzt im Sessel, Beine übereinander, Tasse in der Hand.
  armchair: haltung({
    hipT: 0, hipN: -0.15, hipH: 0.44, hipYaw: 90, hipPitch: -16, bend: 10, side: 0, twist: 0, headPitch: 4, look: 0,
    ffLock: 0, fbLock: 0, ffT: -0.09, ffN: 0.33, ffH: 0.02, ffYaw: 94, ffPitch: 0, fbT: -0.02, fbN: 0.50, fbH: 0.34, fbYaw: 96, fbPitch: -30, kneeF: 10, kneeB: -6,
    hfO: 0.34, hfU: -0.60, hfF: 0.44, hbO: 0.22, hbU: -0.36, hbF: 0.52, hfC: 0.4, hbC: 0.8,
  }),
};
const EIN_FUSS_VORN: Werte = { ffLock: 0, ffT: 0.08, ffN: 0.66, ffH: 0.46, ffYaw: 64, ffPitch: -18, kneeF: 0, hipN: -0.20, hipPitch: 0, bend: 8, hfO: 0.92, hfU: 0.36, hfF: 0.2, hbO: 0.92, hbU: 0.24, hbF: -0.1 };
const EIN_FUSS_HINTEN: Werte = { fbLock: 0, fbT: 0.0, fbN: -0.80, fbH: 0.50, fbYaw: 58, fbPitch: 70, kneeB: 0, hipYaw: 54, hipN: 0.20, hipPitch: 32, bend: 8, headPitch: -14, hfO: 0.92, hfU: 0.2, hfF: 0.3, hbO: 0.92, hbU: 0.34, hbF: 0.0 };
/** Fortschritt eines Hüpfers: 0 beim Aufsetzen, 1 am höchsten Punkt, dazu wie tief er gerade federt. */
function huepfer(seit: number): readonly [hoch: number, tief: number, x: number, nr: number] {
  const takt = TUNING.F_FLAT_TAKT_MS / 1000, x = (seit / takt) % 1, hoch = 4 * x * (1 - x);
  return [hoch, (1 - hoch) ** 3, x, Math.floor(seit / takt)];
}

/** Zweimal Flip in einer Haltung: Er drückt sich kurz ab, das Brett dreht sich frei darunter, und er fängt es in derselben Haltung wieder auf. */
function flipImStand(id: BaseTrickId | null, p: number, out: Vektor): void {
  const plus = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + v; };
  const mal = (k: keyof typeof K, w: number): void => { out[K[k]] = (out[K[k]] as number) * w; };
  const mitte = Math.sin(Math.PI * p), frei = stufe(0.04, 0.16, p) * (1 - stufe(0.8, 0.96, p));
  // Vor dem Abdrücken und nach dem Fangen gibt er kurz nach.
  const tief = Math.sin(Math.PI * klemme(p / 0.16, 0, 1)) + Math.sin(Math.PI * klemme((p - 0.86) / 0.14, 0, 1));
  for (const k of ['gfW', 'gbW', 'ffLock', 'fbLock'] as const) mal(k, 1 - frei);
  if (id === 'flat_handstand') {
    // Der ganze Körper federt aus den Armen, die Hände bleiben dicht über dem Brett.
    for (const k of ['hipH', 'ffH', 'fbH'] as const) plus(k, 0.36 * mitte - 0.07 * tief);
    plus('bH', 0.07 * mitte); plus('ffN', 0.10 * mitte); plus('fbN', -0.10 * mitte); plus('headPitch', -6 * mitte);
    return;
  }
  if (id === 'flat_onefoot' || id === 'flat_onefoot_nose' || id === 'flat_spacewalk') {
    const steht = id === 'flat_onefoot' ? 'fbH' : id === 'flat_onefoot_nose' ? 'ffH' : null;
    plus('bH', 0.22 * mitte); plus('hipH', 0.34 * mitte - 0.06 * tief); mal('bPitch', 1 - mitte); mal('bYaw', 1 - mitte);
    for (const k of ['ffH', 'fbH'] as const) plus(k, (steht === null || steht === k ? 0.50 : 0.20) * mitte);
    plus('hfU', 0.2 * mitte); plus('hbU', 0.2 * mitte);
    return;
  }
  const pogo = id === 'flat_pogo' || id === 'flat_switch_pogo';
  // Pogo und Truckstand: Das Brett dreht sich um seine senkrechte Achse, die Beine machen ihm Platz. Casper und Rail: Es rollt unter ihm durch.
  const senkrecht = pogo || id === 'flat_truckstand';
  plus('bH', (pogo ? 0.20 : senkrecht ? 0.10 : 0.16) * mitte);
  for (const k of ['ffH', 'fbH'] as const) plus(k, (senkrecht ? 0.24 : 0.36) * mitte);
  plus('hipH', 0.30 * mitte - 0.07 * tief); plus('bend', 10 * tief);
  if (senkrecht) { plus('ffT', -0.20 * mitte); plus('fbT', 0.20 * mitte); plus('kneeF', 12 * mitte); plus('kneeB', -12 * mitte); }
  for (const k of ['hfU', 'hbU'] as const) out[K[k]] = (out[K[k]] as number) + (0.25 - (out[K[k]] as number)) * mitte;
  for (const k of ['hfO', 'hbO'] as const) out[K[k]] = (out[K[k]] as number) + (0.9 - (out[K[k]] as number)) * mitte;
}

/** Tricks mitten im Manual. false = gibt es nicht, dann gilt die Grundhaltung. */
function flatHaltung(z: Zielangaben, nadel: number, unruhe: number, out: Vektor): boolean {
  if (!flatGrund(z, nadel, unruhe, out)) return false;
  if (z.dreh !== undefined) flipImStand(z.variant, z.dreh, out);
  return true;
}
function flatGrund(z: Zielangaben, nadel: number, unruhe: number, out: Vektor): boolean {
  const id = z.variant as FlatId | null, nose = z.pose === 'noseManual';
  const setz = (k: keyof typeof K, v: number): void => { out[K[k]] = v; };
  const plus = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + v; };
  const grund = z.variant ? MANUAL_TRICKS[z.variant] : undefined;
  if (grund) {
    setze(out, grund);
    if (z.variant === 'coffin' || z.variant === 'flat_handstand') {
      spezialBalance(out, z.variant === 'coffin', nadel, unruhe);
      setz('bPitch', nadel * 7);
      return true;
    }
    // Die Hände greifen erst zu, wenn das Brett steht.
    const griff = stufe(0.05, 0.2, z.seit);
    setz('gfW', (out[K.gfW] as number) * griff);
    setz('gbW', (out[K.gbW] as number) * griff);
    if (z.variant === 'flat_pogo' || z.variant === 'flat_switch_pogo' || z.variant === 'clown_pogo') {
      const clown = z.variant === 'clown_pogo', [hoch, tief, x, nr] = huepfer(z.seit), auf = hoch * (clown ? 0.26 : 0.17);
      if (z.variant === 'flat_switch_pogo') {
        // Der Fuß wechselt in der Luft, nicht beim Aufsetzen.
        const andere = out.slice() as Vektor, um = stufe(0.15, 0.85, x);
        gespiegeltQuer(andere);
        const w = nr % 2 === 1 ? 1 - um : um;
        for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + ((andere[i] as number) - (out[i] as number)) * w;
      }
      for (const k of ['bH', 'hipH', 'ffH', 'fbH'] as const) plus(k, auf);
      plus('hipH', -0.13 * tief);
      plus('bend', 16 * tief);
      plus('kneeF', 10 * tief);
      plus('kneeB', -10 * tief);
      if (clown) {
        // Die Hände werfen abwechselnd.
        const w = Math.sin((z.seit / JONGLIER_S) * Math.PI * 2);
        plus('hfU', 0.16 * w); plus('hbU', -0.16 * w);
      } else if (z.variant === 'flat_switch_pogo') plus('hbU', 0.12 * unruhe);
      setz('leanN', nadel * 9);
      plus('side', unruhe * 2);
      return true;
    }
    if (z.variant === 'disco_headspin') {
      // Die Beine öffnen und schließen sich wie ein Scherenschlag.
      const s = Math.sin(z.seit * 3.1);
      plus('ffN', -0.16 * s); plus('fbN', 0.16 * s); plus('ffT', 0.34 * s); plus('fbT', -0.34 * s); plus('ffH', 0.14 * Math.abs(s)); plus('fbH', 0.14 * Math.abs(s));
      setz('leanN', nadel * 6);
      setz('bPitch', nadel * 4);
      return true;
    }
    if (z.variant === 'armchair') {
      // Alle paar Sekunden ein Schluck, der übergeschlagene Fuß wippt.
      const schluck = stufe(0.35, 0.95, Math.sin(z.seit * 1.7 - 0.9));
      plus('hbU', 0.42 * schluck); plus('hbF', -0.10 * schluck); plus('hbO', -0.10 * schluck); plus('headPitch', -9 * schluck);
      plus('fbPitch', 12 * Math.sin(z.zeit * 5)); plus('hipRoll', nadel * 5); setz('bPitch', nadel * 6);
      return true;
    }
    // Casper, Truckstand und To Rail: er balanciert mit Hüfte und Armen.
    schweben(out, nadel, 0.9);
    plus('side', nadel * 10 + unruhe * 1.6);
    plus('hipN', nadel * 0.04);
    setz('leanN', -nadel * 6);
    plus('hipH', -0.14 * z.charge);
    return true;
  }
  if (!id?.startsWith('flat_')) return false;
  setze(out, nose ? NOSE_MANUAL : MANUAL);
  setz('bPitch', (nose ? -21 : 21) + nadel * 9);
  plus('hipN', nadel * 0.045);
  setz('leanN', -nadel * 7);
  if (id === 'flat_onefoot' || id === 'flat_onefoot_nose') {
    const w = id === 'flat_onefoot' ? EIN_FUSS_VORN : EIN_FUSS_HINTEN;
    for (const k of Object.keys(w) as (keyof typeof w)[]) setz(k, w[k] as number);
    plus(id === 'flat_onefoot' ? 'ffH' : 'fbH', 0.05 * nadel + 0.02 * unruhe);
    schweben(out, nadel, 0.9);
    return true;
  }
  if (id === 'flat_spacewalk') {
    // Die freie Achse schwingt im Bogen von einer Seite zur anderen, Schultern und Arme gegen das Brett.
    const s = Math.sin(z.seit * 7.6);
    setz('bYaw', 34 * s);
    plus('hipYaw', -20 * s); plus('twist', -26 * s); plus('hipT', 0.05 * s); plus('hfF', 0.42 * s); plus('hbF', -0.42 * s); plus('hipH', -0.05);
    return true;
  }
  const p = klemme(z.seit / ((getTrick(id).animMs ?? 600) / 1000), 0, 1), mitte = Math.sin(Math.PI * p);
  if (id === 'flat_wrap') {
    // Der freie Fuß wickelt sich einmal ganz um das hohe Ende.
    const a = 2 * Math.PI * (p * p * (3 - 2 * p)), an = stufe(0, 0.12, p) * (1 - stufe(0.86, 1, p)), f = nose ? 'b' : 'f', n = nose ? -1 : 1;
    setz(`f${f}Lock`, 1 - an);
    setz(`f${f}T`, 0.27 * Math.sin(a) * an);
    setz(`f${f}N`, n * (0.38 - 0.27 * Math.cos(a)));
    setz(`f${f}H`, an * (0.20 + 0.12 * mitte));
    plus('hipH', -0.03 * mitte); plus('twist', 22 * Math.sin(a)); plus('hfU', 0.3 * mitte); plus('hbU', 0.3 * mitte);
    return true;
  }
  // Fingerflip und Impossible: kleiner Hüpfer, das Brett dreht sich unter ihm (flipId).
  plus('bH', 0.26 * mitte); plus('hipH', 0.30 * mitte); setz('bPitch', (out[K.bPitch] as number) * (1 - mitte));
  if (id === 'flat_fingerflip') {
    const hand = stufe(0, 0.14, p) * (1 - stufe(0.36, 0.6, p));
    plus('bend', 34 * hand); plus('hipPitch', 20 * hand); plus('hfU', -0.9 * hand); plus('hfF', 0.3 * hand); plus('hfO', -0.4 * hand);
  }
  return true;
}
/** So lange braucht ein Ball beim Jonglieren von einer Hand zur anderen und zurück. */
export const JONGLIER_S = 0.92;
/** Links und rechts tauschen, wenn er mit dem Gesicht nach vorn steht: der andere Fuß und die andere Hand sind dran. */
function gespiegeltQuer(v: Vektor): void {
  for (const k of ['T', 'N', 'H', 'Yaw', 'Pitch'] as const) {
    const f = v[K[`ff${k}`]] as number, b = v[K[`fb${k}`]] as number;
    v[K[`ff${k}`]] = k === 'T' ? -b : k === 'Yaw' ? 180 - b : b;
    v[K[`fb${k}`]] = k === 'T' ? -f : k === 'Yaw' ? 180 - f : f;
  }
  const w = v[K.gfW] as number;
  v[K.gfW] = v[K.gbW] as number;
  v[K.gbW] = w;
  for (const k of ['O', 'U', 'F'] as const) { const f = v[K[`hf${k}`]] as number; v[K[`hf${k}`]] = v[K[`hb${k}`]] as number; v[K[`hb${k}`]] = f; }
  const kf = v[K.kneeF] as number;
  v[K.kneeF] = -(v[K.kneeB] as number);
  v[K.kneeB] = -kf;
}
const FLIEGER: Werte = { hfO: 0.98, hfU: 0.16, hfF: 0.05, hbO: 0.98, hbU: 0.16, hbF: 0.05, bend: 6, headPitch: -8 };

const AXLE_STALL = haltung({ hipT: -0.04, hipH: 0.62, hipPitch: 22, bend: 30, hipYaw: 8, twist: 6, bH: AUF_ACHSE, look: 0, headPitch: 14, hfO: 0.84, hfU: 0.02, hfF: 0.30, hbO: 0.86, hbU: 0.10, hbF: 0.18, kneeF: 24, kneeB: 24, hfC: 0.15, hbC: 0.15 });
/**
 * Liptricks. Der Rahmen steht aufrecht auf der Kante: t zeigt in die Rampe, h nach oben, n an der Kante entlang.
 * Brett quer (bYaw 90): die Nose liegt über dem Deck, das Tail hängt in die Rampe.
 */
const KOPFUEBER: Werte = { hipT: 0, hipN: 0.02, hipYaw: 0, look: 0, headPitch: -30, hfC: 0.1, hbC: 0.2, ffYaw: 10, fbYaw: -10, ffPitch: 0, fbPitch: 0, bYaw: 0 };
const LIPS: Partial<Record<LipId, Vektor>> = {
  // Invert: die vordere Hand steht auf der Kante, die hintere hält das Brett unter den Füßen an der Zehenkante.
  invert: haltung(KOPFUEBER, { hipH: 0.92, hipPitch: 170, bend: 18, side: 6, gfW: 1, gfP: 1, gfT: 0, gfN: 0.10, gbW: 1, gbT: TOE, gbN: -0.02, bH: 1.36, bRoll: -174, bT: 0.06, bPitch: 8, ffN: 0.20, fbN: -0.22, kneeF: 26, kneeB: 26 }),
  // One Foot Invert: dazu streckt sich das vordere Bein frei in den Himmel.
  one_foot_invert: haltung(KOPFUEBER, { hipH: 0.92, hipPitch: 172, bend: 14, side: 8, gfW: 1, gfP: 1, gfT: 0, gfN: 0.10, gbW: 1, gbT: TOE, gbN: -0.06, bH: 1.34, bRoll: -172, bT: 0.06, bN: -0.10, bPitch: 14, fbN: -0.16, kneeF: 0, kneeB: 30, ffLock: 0, ffT: -0.02, ffN: 0.44, ffH: 1.68, ffPitch: 150, ffYaw: 10 }),
  // Gymnast Plant: der ganze Körper eine gerade Linie, Beine geschlossen, das Brett weit zur Seite gehalten.
  gymnast_plant: haltung(KOPFUEBER, { hipH: 0.98, hipPitch: 178, bend: -4, side: 0, headPitch: -40, gfW: 1, gfP: 1, gfT: 0, gfN: 0.05, gbW: 1, gbT: TOE, gbN: 0, bN: -0.74, bH: 0.62, bT: 0, bRoll: -276, bPitch: 0, ffLock: 0, fbLock: 0, ffT: 0.01, fbT: -0.01, ffN: 0.05, fbN: -0.05, ffH: 1.80, fbH: 1.80, ffPitch: 165, fbPitch: 165, kneeF: 0, kneeB: 0 }),
  // Varial Invert: die Hand greift das Brett hinter dem Rücken und hat es halb herumgedreht, der Körper liegt schräg.
  varial_invert: haltung(KOPFUEBER, { hipH: 0.90, hipPitch: 158, bend: 30, side: -10, twist: -18, gfW: 1, gfP: 1, gfT: 0, gfN: 0.12, gbW: 1, gbT: -TOE, gbN: -0.05, bYaw: 180, bRoll: -192, bH: 1.30, bT: 0.10, bPitch: -10, ffN: -0.21, fbN: 0.20, kneeF: 24, kneeB: 24 }),
  // Andrecht: Rücken zur Rampe, Hohlkreuz, die Hand hält die Fersenkante hinter dem Rücken.
  andrecht: haltung(KOPFUEBER, { hipH: 0.98, hipPitch: 196, bend: -18, side: 4, headPitch: -48, gfW: 1, gfP: 1, gfT: 0, gfN: 0.10, gbW: 1, gbT: -TOE, gbN: -0.02, bH: 1.30, bRoll: -146, bT: -0.20, bPitch: 4, ffN: 0.20, fbN: -0.20, kneeF: 6, kneeB: 6 }),
  // Eggplant: die Arme sind vertauscht, der Körper ist klein und zur Seite verdreht.
  eggplant: haltung(KOPFUEBER, { hipH: 0.84, hipPitch: 162, bend: 42, side: -14, twist: 34, hipYaw: -24, gbW: 1, gbP: 1, gbT: 0, gbN: -0.08, gfW: 1, gfT: TOE, gfN: 0.04, bH: 1.22, bRoll: -184, bT: 0.10, bYaw: -22, bPitch: -10, ffN: 0.20, fbN: -0.22, kneeF: 34, kneeB: 34 }),
  // BS Boneless: ein Fuß steht auf der Kante, das Brett klebt in der Hand unter dem anderen, der freie Arm hoch.
  bs_boneless: haltung({ hipT: 0.02, hipH: 0.70, hipN: 0.04, hipYaw: 26, hipPitch: 26, bend: 40, twist: 16, headPitch: 6, look: 0, gbW: 1, gbT: TOE, gbN: -0.02, hfO: 0.72, hfU: 0.62, hfF: 0.24, hfC: 0.2, ffLock: 0, ffT: 0.0, ffH: BODEN + 0.02, ffN: 0.16, ffYaw: 20, fbN: -0.20, bT: 0.16, bN: -0.18, bH: 0.24, bPitch: 18, bRoll: 30, kneeF: 6, kneeB: 34 }),
  // FS Noseblunt: die Nose liegt auf der Kante, die Rollen darüber, das Tail zeigt steil nach oben in die Rampe.
  fs_noseblunt: haltung({ hipT: 0.10, hipN: -0.03, hipH: 0.72, hipYaw: 84, twist: 0, hipPitch: 24, bend: 34, side: 10, headPitch: 12, look: 0, ffYaw: 10, fbYaw: -10, ffN: 0.22, fbN: -0.215, bYaw: 90, bPitch: -48, bT: 0.20, bH: 0.17, hfO: 0.90, hfU: 0.02, hfF: 0.26, hbO: 0.78, hbU: 0.72, hbF: 0.10, kneeF: 10, kneeB: 32 }),
  // FS Nosepick: vordere Achse auf der Kante, das Brett hängt steil in die Rampe, die vordere Hand hält die Kante.
  fs_nosepick: haltung({ hipT: 0.12, hipN: -0.03, hipH: 0.60, hipYaw: 70, twist: 6, hipPitch: 30, bend: 48, side: 10, headPitch: 14, look: 0, bYaw: 90, bPitch: 20, bPivot: AXLE, bH: AUF_ACHSE, bT: 0.18, ffN: 0.23, fbN: -0.22, gfW: 1, gfT: -TOE, gfN: 0.02, hbO: 0.86, hbU: 0.70, hbF: 0.04, kneeF: 30, kneeB: 16 }),
  // Blunt to Fakie: das Tail steht auf der Kante, die Nose ragt steil nach oben, das Gewicht liegt über dem Deck.
  blunt_to_fakie: haltung({ hipT: -0.16, hipN: -0.03, hipH: 0.76, hipYaw: 84, twist: 0, hipPitch: 26, bend: 36, side: -10, headPitch: 16, look: 0, ffYaw: 10, fbYaw: -10, ffN: 0.215, fbN: -0.23, bYaw: 90, bPitch: 50, bT: -0.20, bH: 0.17, hfO: 0.80, hfU: 0.66, hfF: 0.24, hbO: 0.90, hbU: -0.02, hbF: 0.16, kneeF: 32, kneeB: 10 }),
  // Disaster: quer aufgesetzt, die Brettmitte liegt auf der Kante, tief und mit weiten Armen.
  disaster: haltung({ hipT: 0.04, hipN: 0.06, hipH: 0.58, hipYaw: -72, twist: 40, hipPitch: 20, bend: 26, headPitch: 16, look: 0, ffYaw: 10, fbYaw: -10, ffN: 0.23, fbN: -0.23, bYaw: -90, bPitch: -10, bH: AUF_DECK, hfO: 0.96, hfU: 0.20, hfF: 0.10, hbO: 0.92, hbU: 0.10, hbF: 0.24, kneeF: 22, kneeB: 22 }),
  // Rock to Fakie: die Nose liegt drüben auf dem Deck, der Blick geht über die Schulter zurück in die Rampe.
  rock_to_fakie: haltung({ hipT: 0.03, hipN: -0.05, hipH: 0.66, hipYaw: 84, twist: -30, hipPitch: 16, bend: 26, headYaw: -60, headPitch: 12, look: 0, ffYaw: 14, fbYaw: -10, ffN: 0.26, fbN: -0.22, bYaw: 90, bPitch: 9, bH: AUF_DECK, hfO: 0.80, hfU: 0.36, hfF: 0.24, hbO: 0.84, hbU: -0.06, hbF: 0.25, kneeF: 8, kneeB: 22 }),
};
/** The Switcheroo: Er tauscht auf der Kante immer wieder die Hände, das Brett wandert mit. */
const SWITCHEROO = [haltung(KOPFUEBER, { hipH: 1.0, hipPitch: 176, bend: 4, side: 10, gfW: 1, gfP: 1, gfT: 0, gfN: 0.14, gbW: 1, gbT: TOE, gbN: 0.05, bN: -0.40, bH: 1.02, bT: 0.10, bRoll: -260, bPitch: 20, ffLock: 0, fbLock: 0, ffT: 0.02, fbT: 0.02, ffN: 0.50, fbN: -0.34, ffH: 1.66, fbH: 1.84, ffPitch: 160, fbPitch: 160, kneeF: 0, kneeB: 0 })];
SWITCHEROO.push(gespiegelt(SWITCHEROO[0] as Vektor));
const REVERT = haltung({ hipT: -0.09, hipH: 0.60, hipPitch: 26, bend: 36, hfO: 0.90, hfU: -0.10, hfF: 0.20, hbO: 0.92, hbU: -0.04, hbF: 0.0, hfC: 0.2, hbC: 0.2, kneeF: 20, kneeB: 18 });
const TRANSFER = haltung({ hipT: -0.11, hipH: 0.76, hipPitch: 30, bend: 50, headPitch: 24, bH: 0.27, bRoll: 10, hfO: 0.92, hfU: 0.24, hfF: 0.16, hbO: 0.94, hbU: 0.20, hbF: -0.1, kneeF: 24, kneeB: 22, hfC: 0.1, hbC: 0.1 });
const WALLRIDE = haltung({ hipT: -0.08, hipH: 0.60, hipPitch: 22, bend: 32, twist: 30, headPitch: 6, hfO: 0.86, hfU: 0.02, hfF: 0.34, hbO: 0.90, hbU: 0.12, hbF: -0.12, kneeF: 18, kneeB: 18, hfC: 0.15, hbC: 0.2 });
/** Wallplant: hinterer Fuß tritt gegen die Wand, vordere Hand hält das Brett. Nose zeigt zum Himmel. */
const WP_TRITT = haltung({
  hipT: -0.02, hipH: 0.50, hipN: 0.10, hipYaw: 40, hipPitch: 6, bend: 22, side: 26, twist: 10, leanN: 50, headYaw: 0, headPitch: 6, look: 0,
  fbLock: 0, fbT: 0.13, fbH: BODEN - 0.115, fbN: -0.16, fbYaw: 74, ffN: 0.2, bT: -0.20, bH: 0.12, bRoll: -16, bPitch: 10,
  gfW: 1, gfT: -TOE, gfN: 0.10, hbO: 0.78, hbU: 0.52, hbF: 0.2, kneeB: 10, kneeF: 26, hbC: 0.1,
});
const WP_STRECK = haltung({
  hipT: 0, hipH: 0.72, hipN: 0.20, hipYaw: 40, hipPitch: 0, bend: 12, side: 20, twist: 10, leanN: 60, headPitch: 0, look: 0,
  fbLock: 0, fbT: 0.13, fbH: BODEN - 0.10, fbN: -0.20, fbYaw: 74, fbPitch: 26, ffN: 0.2, bT: -0.16, bH: 0.26, bRoll: -14, bPitch: 12,
  gfW: 1, gfT: -TOE, gfN: 0.10, hbO: 0.70, hbU: 0.74, hbF: 0.1, kneeB: 6, kneeF: 26, hbC: 0.1,
});
// ------------------------------------------------------------------ Zu Fuß

/** Blick und Brust nach vorn, linker Fuß links, rechter rechts, das Brett hochkant in der rechten Hand. */
const FUSS: Werte = {
  hipT: 0, hipN: 0, hipH: 0.835, hipYaw: 90, hipPitch: 3, bend: 6, twist: 0, headPitch: 0,
  ffLock: 0, fbLock: 0, ffT: -0.115, fbT: 0.115, ffN: 0.02, fbN: -0.03, ffH: BODEN, fbH: BODEN, ffYaw: 96, fbYaw: 84, kneeF: 16, kneeB: -16,
  hfO: 0.24, hfU: -0.90, hfF: 0.12, hfC: 0.4,
  hbO: 0.26, hbU: -0.84, hbF: 0.06, gbW: 1, gbT: TOE, gbN: 0.03,
  bT: 0.335, bH: 0.60, bN: 0.03, bRoll: 90, bPitch: -4,
};
const STAND = haltung(FUSS);
/** Im Sprung: linkes Knie hoch, rechtes Bein streckt nach hinten, freier Arm oben. */
const FUSS_AUF = haltung(FUSS, {
  hipH: 0.86, hipPitch: 8, bend: 8, headPitch: -4, ffN: 0.30, ffH: 0.30, ffPitch: 16, fbN: -0.34, fbH: 0.06, fbPitch: 52,
  hfO: 0.52, hfU: 0.10, hfF: 0.52, bH: 0.70, bN: -0.06, bPitch: 14, hbF: -0.1,
});
/** Im Fall: beide Beine der Landung entgegen, freier Arm rudert. */
const FUSS_AB = haltung(FUSS, {
  hipH: 0.80, hipPitch: 16, bend: 16, headPitch: 14, ffN: 0.20, ffH: 0.02, ffPitch: -6, fbN: -0.10, fbH: 0.08, fbPitch: 20,
  hfO: 0.80, hfU: 0.06, hfF: 0.24, bT: 0.42, bH: 0.72, bPitch: 6, bRoll: 82,
});
/** Salto zu Fuß: klein machen, Knie an die Brust, das Brett bleibt in der Hand. */
const FUSS_SALTO = haltung(FUSS, {
  hipH: 0.86, hipPitch: 42, bend: 58, headPitch: 22, ffN: 0.24, ffH: 0.46, ffPitch: 30, fbN: 0.14, fbH: 0.42, fbPitch: 38,
  hfO: 0.30, hfU: -0.30, hfF: 0.46, bT: 0.40, bH: 0.74, bPitch: 10, bRoll: 80,
});
/** Klettern: freie Hand auf der Kante, Beine angezogen, dann ein Knie hinauf und aufrichten. */
const KLETTER_HANG = haltung(FUSS, {
  hipH: 0.84, hipN: -0.10, hipPitch: 6, bend: 4, headPitch: -22, ffN: 0.10, ffH: 0.12, ffPitch: 40, fbN: 0.02, fbH: 0.02, fbPitch: 46,
  hfO: 0.05, hfU: 0.80, hfF: 0.52, hfC: 0.25, bT: 0.36, bH: 0.86, bN: 0.10, bPitch: 24,
});
/** Eine Hand an der Rail, das Brett in der anderen, die Beine schwingen vor und zurück. */
const HAENGEN_VOR = haltung(FUSS, {
  hipH: 0.92, hipN: 0.08, hipPitch: -8, bend: -4, headPitch: -10, ffN: 0.34, ffH: 0.16, ffPitch: 20, fbN: 0.22, fbH: 0.06, fbPitch: 34,
  hfO: 0.05, hfU: 0.98, hfF: 0.06, hfC: 0.25, bT: 0.36, bH: 0.86, bN: 0.10, bPitch: 24,
});
const HAENGEN_RUECK = haltung(FUSS, {
  hipH: 0.92, hipN: -0.08, hipPitch: 10, bend: 6, headPitch: -16, ffN: -0.10, ffH: 0.10, ffPitch: 48, fbN: -0.30, fbH: 0.18, fbPitch: 58,
  hfO: 0.05, hfU: 0.98, hfF: 0.06, hfC: 0.25, bT: 0.36, bH: 0.86, bN: 0.02, bPitch: 30,
});
const KLETTER_DRUCK = haltung(FUSS, {
  hipH: 0.62, hipN: -0.06, hipPitch: 46, bend: 30, headPitch: 2, ffN: 0.20, ffH: 0.16, ffPitch: 10, fbN: -0.32, fbH: -0.02, fbPitch: 60,
  hfO: 0.16, hfU: -0.80, hfF: 0.42, hfC: 0.05, bT: 0.44, bH: 0.62, bN: 0.10, bPitch: 10, bRoll: 74,
});

/** Hängt an der Mauerkante, die Beine pendeln. Beim Hangeln greift die freie Hand um, und der Körper schwingt mit. */
function kantenHaltung(p: number, zeit: number, out: Vektor): Vektor {
  setze(out, KLETTER_HANG);
  const griff = Math.sin(p * Math.PI * 2), ruhe = p === 0 ? Math.sin(zeit * 2.1) : griff;
  out[K.hfU] = (out[K.hfU] as number) - 0.14 * Math.max(0, griff);
  out[K.hfO] = (out[K.hfO] as number) + 0.22 * griff;
  out[K.side] = (out[K.side] as number) + 7 * griff;
  out[K.ffN] = (out[K.ffN] as number) + 0.05 * ruhe;
  out[K.fbN] = (out[K.fbN] as number) - 0.05 * ruhe;
  return out;
}

/** Gehen bis Rennen aus der Schrittphase: Der Fuß am Boden wandert genau so schnell zurück, wie die Figur läuft. */
function laufHaltung(p: number, tempo: number, zeit: number, out: Vektor): Vektor {
  setze(out, STAND);
  const an = stufe(0.25, 1.3, tempo);
  const r = klemme((tempo - 1.4) / 4.8, 0, 1);
  const g = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + (v - (out[K[k]] as number)) * an; };
  const plus = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + v * an; };
  const weg = 0.7 + 0.53 * tempo; // wie strideLength() in src/flow/walk.ts
  const am = 0.60 - 0.36 * r; // Anteil am Boden
  const weit = Math.min(0.52, (weg * am) / 2);
  const hoch = 0.10 + 0.36 * r;
  const mitte = -0.05 * r;
  for (const [f, versatz] of [['f', 0], ['b', 0.5]] as const) {
    const u = (p + versatz) % 1;
    if (u < am) {
      const k = u / am;
      setzeFuss(f, mitte + weit * (1 - 2 * k), BODEN + 0.02 * stufe(0.7, 1, k), -10 * (1 - stufe(0, 0.18, k)) * (1 - r) + 34 * stufe(0.6, 1, k));
    } else {
      const k = (u - am) / (1 - am);
      const vor = k * k * (3 - 2 * k);
      // Ferse schwingt beim Rennen zum Gesäß, danach zieht das Knie nach vorn oben.
      const h = hoch * Math.sin(Math.PI * Math.min(1, k ** 0.8)) + 0.10 * r * Math.sin(Math.PI * k) * k;
      setzeFuss(f, mitte - weit + 2 * weit * vor + 0.10 * r * Math.sin(Math.PI * k), BODEN + h, (34 + 46 * r) * (1 - stufe(0.12, 0.72, k)) - 10 * stufe(0.75, 1, k) * (1 - r));
    }
  }
  function setzeFuss(f: 'f' | 'b', n: number, h: number, pitch: number): void {
    if (f === 'f') { g('ffN', n); g('ffH', h); g('ffPitch', pitch); g('ffT', -0.115 + 0.045 * r); }
    else { g('fbN', n); g('fbH', h); g('fbPitch', pitch); g('fbT', 0.115 - 0.045 * r); }
  }
  // cos = +1: linkes Bein vorn. Arme und Schultern gegengleich, Becken geht mit dem Bein.
  const c = Math.cos(2 * Math.PI * (p - 0.02));
  const auf = Math.cos(4 * Math.PI * (p - am / 2)); // +1 in der Mitte des Bodenkontakts
  g('hipH', 0.83 - 0.035 * r - 0.022 * auf * (0.5 + r));
  g('hipN', 0.02 * r);
  g('hipPitch', 4 + 9 * r);
  g('bend', 7 + 11 * r);
  g('headPitch', -2 * r);
  plus('hipYaw', -9 * c);
  plus('twist', 17 * c * (0.5 + 0.5 * r));
  plus('hipRoll', 0);
  g('hfO', 0.24 + 0.04 * r);
  g('hfU', -0.86 + 0.30 * r + 0.10 * r * Math.max(0, -c));
  g('hfF', 0.10 + 0.14 * r - (0.24 + 0.24 * r) * c);
  g('hfC', 0.4 + 0.25 * r);
  // Das Brett pendelt an der Hand mit.
  g('bN', 0.03 + (0.05 + 0.09 * r) * c);
  g('bH', 0.60 + 0.03 * r - 0.012 * auf);
  g('bPitch', -4 + (4 + 9 * r) * c);
  const atem = Math.sin(zeit * 1.9) * (1 - an);
  out[K.hipH] = (out[K.hipH] as number) + 0.004 * atem;
  out[K.bend] = (out[K.bend] as number) - 1.0 * atem;
  return out;
}

// ------------------------------------------------------------------ Zu Fuß: Schlag und Wurf mit dem Brett

/**
 * Ein Schlüsselbild ist um die Hand herum gebaut: hand = Griffpunkt auf der Mittellinie des Bretts, richtung = wohin es von dort zeigt
 * (yaw, pitch, roll). Zwischen den Bildern laufen Hand und Richtung getrennt, erst danach kommt die Brettmitte heraus. So schwingt das Brett
 * im Bogen um die Hände statt geradeaus. pitch 90 = senkrecht nach oben, über 90 = über den Kopf nach hinten.
 */
const handBild = (hand: readonly [t: number, h: number, n: number], richtung: readonly [yaw: number, pitch: number, roll: number], ...w: Werte[]): Vektor =>
  haltung(FUSS, { bT: hand[0], bH: hand[1], bN: hand[2], bYaw: richtung[0], bPitch: richtung[1], bRoll: richtung[2] }, ...w);
/** Rechnet zwischen Griffpunkt und Brettmitte um: seite = 1 zur Mitte, -1 zurück zur Hand. */
function umGriff(v: Vektor, seite: 1 | -1): void {
  const g = Math.PI / 180, yaw = (v[K.bYaw] as number) * g, pitch = (v[K.bPitch] as number) * g, l = -(v[K.gbN] as number) * seite;
  dazu(v, K.bT, -Math.sin(yaw) * Math.cos(pitch) * l);
  dazu(v, K.bN, Math.cos(yaw) * Math.cos(pitch) * l);
  dazu(v, K.bH, Math.sin(pitch) * l);
}
function dazu(v: Vektor, i: number, d: number): void { v[i] = (v[i] as number) + d; }
/** Rumpf, Arme und Brett gelten immer. Beine und Beckenhöhe nur im Stand, sonst liefe er nicht weiter. */
const OBEN_K = ['hipYaw', 'hipPitch', 'bend', 'side', 'twist', 'headYaw', 'headPitch', 'headRoll', 'look', 'hfO', 'hfU', 'hfF', 'hfE', 'hfC', 'hbO', 'hbU', 'hbF', 'hbE', 'hbC', 'gfW', 'gfT', 'gfN', 'gbW', 'gbT', 'gbN', 'bT', 'bH', 'bN', 'bPitch', 'bYaw', 'bRoll'] as const;
const STAND_K = ['hipT', 'hipH', 'hipN', 'ffT', 'ffH', 'ffN', 'ffPitch', 'ffYaw', 'fbT', 'fbH', 'fbN', 'fbPitch', 'fbYaw', 'kneeF', 'kneeB'] as const;
const handZiel = vektor();
/** Legt die Bewegung über Laufen oder Stehen. steh: 1 = steht, 0 = rennt. Wippen = Nachzittern in Grad (Brett, Kopf). */
function mitBrett(bilder: Parameters<typeof spur>[1], w: number, p: number, steh: number, wippen: number, out: Vektor): void {
  spur(p, bilder, handZiel);
  dazu(handZiel, K.bPitch, wippen);
  dazu(handZiel, K.headRoll, wippen * 0.45);
  dazu(handZiel, K.bend, wippen * -0.22);
  umGriff(out, -1);
  const huefte = out[K.hipH] as number;
  for (const k of OBEN_K) out[K[k]] = (out[K[k]] as number) + ((handZiel[K[k]] as number) - (out[K[k]] as number)) * w;
  for (const k of STAND_K) out[K[k]] = (out[K[k]] as number) + ((handZiel[K[k]] as number) - (out[K[k]] as number)) * w * steh;
  // Im Lauf federt das Becken nur halb mit, die Hände gehen mit ihm.
  out[K.hipH] = (out[K.hipH] as number) + ((handZiel[K.hipH] as number) - (FUSS.hipH as number)) * w * (1 - steh) * 0.5;
  dazu(out, K.bH, ((out[K.hipH] as number) - huefte - ((handZiel[K.hipH] as number) - (FUSS.hipH as number)) * w) * 0.8);
  umGriff(out, 1);
}
const steht = (z: Zielangaben): number => (z.pose === 'walk' ? 1 - stufe(0.4, 2.6, z.tempo ?? 0) : 0);

/** Beide Hände am Tail, links und rechts an den Kanten, wie an einem Vorschlaghammer. */
const HAMMER: Werte = { gbW: 1, gbT: TOE, gbN: -0.29, gfW: 1, gfT: -TOE, gfN: -0.27 };
/**
 * Schlag mit dem Brett: Beide Hände holen über die rechte Schulter weit hinter den Rücken aus, das linke Knie geht hoch, dann springt er hinein und
 * haut es mit dem ganzen Körper schräg von oben herunter, bis links neben das Knie. So sieht man das Brett auch von hinten. Unten zittert das Brett nach, und der Kopf wackelt mit. Treffer bei F_SCHLAG_TREFFER_MS (0,35).
 */
const SCHLAG = [
  [0, handBild([0.335, 0.60, 0.03], [0, -4, 90])],
  [0.06, handBild([0.28, 0.80, 0.30], [4, 24, 58], HAMMER, { hipH: 0.77, bend: 18, hipPitch: 8, twist: -6, gfW: 0.7 })],
  [0.12, handBild([0.16, 1.20, 0.48], [12, 88, 12], HAMMER, { hipH: 0.79, bend: 6, hipPitch: 2, twist: -14, ffN: 0.10, ffH: BODEN + 0.10, ffPitch: 14, hipN: -0.03 })],
  [0.185, handBild([0.10, 1.66, 0.12], [22, 178, 0], HAMMER, { hipH: 0.85, hipN: -0.07, hipT: 0.03, bend: -16, hipPitch: -9, side: 8, twist: -26, headPitch: 2, ffN: 0.24, ffH: BODEN + 0.34, ffPitch: 4, fbPitch: 8 })],
  [0.245, handBild([0.09, 1.72, 0.0], [26, 224, 0], HAMMER, { hipH: 0.87, hipN: -0.09, hipT: 0.03, bend: -22, hipPitch: -12, side: 10, twist: -30, headPitch: 0, ffN: 0.30, ffH: BODEN + 0.40, ffPitch: -6, fbPitch: 16 })],
  [0.295, handBild([0.06, 1.72, 0.32], [20, 128, 0], HAMMER, { hipH: 0.95, hipN: 0.04, bend: 2, hipPitch: 2, twist: -8, headPitch: -2, ffN: 0.32, ffH: BODEN + 0.30, ffPitch: -10, fbH: BODEN + 0.17, fbPitch: 46, fbN: -0.12 })],
  [0.35, handBild([-0.04, 1.00, 0.76], [24, 4, 0], HAMMER, { hipH: 0.74, hipN: 0.12, bend: 28, hipPitch: 14, twist: 18, headPitch: -16, ffN: 0.36, ffH: BODEN, fbN: -0.22, fbH: BODEN + 0.05, fbPitch: 48 })],
  [0.42, handBild([-0.26, 0.52, 0.62], [64, -22, 0], HAMMER, { hipH: 0.64, hipN: 0.14, bend: 48, hipPitch: 26, side: -8, twist: 34, headPitch: -26, ffN: 0.36, ffH: BODEN, fbN: -0.40, fbH: BODEN + 0.24, fbPitch: 66 })],
  [0.56, handBild([-0.24, 0.60, 0.62], [60, -12, 0], HAMMER, { hipH: 0.68, hipN: 0.12, bend: 40, hipPitch: 22, side: -6, twist: 30, headPitch: -20, ffN: 0.36, ffH: BODEN, fbN: -0.34, fbH: BODEN + 0.12, fbPitch: 52 })],
  [0.72, handBild([0.10, 0.88, 0.52], [14, 22, 24], HAMMER, { hipH: 0.78, hipN: 0.06, bend: 16, hipPitch: 8, twist: 2, headPitch: -6, ffN: 0.26, ffH: BODEN + 0.02, fbN: -0.12, fbH: BODEN + 0.04, fbPitch: 20, gfW: 0.8 })],
  // Fertig: Das Brett pendelt an die Seite zurück, die linke Faust sagt Ja.
  [0.86, handBild([0.38, 0.74, 0.20], [0, 14, 80], { gbN: -0.08, gfW: 0, hfO: 0.20, hfU: -0.30, hfF: 0.50, hfC: 1, hipH: 0.80, bend: 10, twist: -6, side: -3, ffN: 0.10, ffH: BODEN })],
  [1, handBild([0.335, 0.60, 0.03], [0, -4, 90], { hfO: 0.22, hfU: -0.55, hfF: 0.34, hfC: 0.9 })],
] as const;

/** Eine Hand hinten am Brett, der linke Arm hält das Gleichgewicht. LEER: Das Brett fliegt, der Arm ist frei. Negatives hbC = Hand offen am Griffpunkt. */
const WERFER: Werte = { gfW: 0, gbN: -0.16, hfC: 0.15 };
const LEER: Werte = { ...WERFER, gbW: 0, hbC: 0.12 };
const GREIFT: Werte = { ...WERFER, hbC: -0.55 };
/**
 * Brettwurf: Er geht in die Knie und holt nach hinten aus, schleudert das Brett aus den Beinen heraus nach vorn oben, schaut ihm nach, entdeckt das
 * neue, hüpft ihm mit langem Arm entgegen, wird vom Schwung nach hinten gezogen und fängt das Gewicht tief in den Knien ab.
 * Zeiten wie F_WURF_LOS_MS und F_WURF_FANG_MS: los bei 0,22, gefangen bei 0,73.
 */
const WURF = [
  [0, handBild([0.335, 0.60, 0.03], [0, -4, 90])],
  [0.07, handBild([0.40, 0.58, -0.20], [-4, -34, 90], WERFER, { hipH: 0.74, hipN: -0.02, bend: 24, hipPitch: 14, twist: -22, side: 3, headPitch: -6, hfO: 0.18, hfU: -0.35, hfF: 0.62, fbN: -0.16, fbH: BODEN + 0.02 })],
  [0.125, handBild([0.42, 0.68, -0.38], [-8, -58, 90], WERFER, { hipH: 0.68, hipN: -0.05, bend: 32, hipPitch: 20, twist: -34, side: 5, headPitch: -14, hfO: 0.12, hfU: -0.12, hfF: 0.82, ffN: 0.14, fbN: -0.24, fbH: BODEN, kneeF: 22, kneeB: -8 })],
  [0.18, handBild([0.40, 0.80, 0.36], [-2, 0, 90], WERFER, { hipH: 0.80, hipN: 0.06, bend: 16, hipPitch: 8, twist: -4, headPitch: -12, hfO: 0.42, hfU: -0.60, hfF: 0.10, ffN: 0.18, fbN: -0.22, fbPitch: 26, fbH: BODEN + 0.01 })],
  [0.225, handBild([0.32, 1.50, 0.50], [4, 58, 84], WERFER, { hipH: 0.90, hipN: 0.09, bend: -8, hipPitch: -2, twist: 22, side: 6, headPitch: -18, hfO: 0.62, hfU: -0.62, hfF: -0.34, ffN: 0.17, ffPitch: 30, fbN: -0.34, fbH: BODEN + 0.20, fbPitch: 58 })],
  [0.30, handBild([0.18, 1.80, 0.26], [10, 96, 70], LEER, { gbW: 0.25, hbO: 0.02, hbU: 0.90, hbF: 0.34, hipH: 0.92, hipN: 0.08, bend: -14, hipPitch: -4, twist: 30, side: 9, headPitch: -22, hfO: 0.80, hfU: -0.30, hfF: -0.38, ffN: 0.17, ffPitch: 34, fbN: -0.40, fbH: BODEN + 0.32, fbPitch: 66 })],
  // Hand an die Stirn: Wo fliegt es denn hin?
  [0.41, handBild([0.30, 1.50, 0.30], [0, 60, 80], LEER, { hbO: -0.24, hbU: 0.50, hbF: 0.33, hbE: 34, hbC: 0.18, hipH: 0.83, hipN: 0.05, bend: 4, hipPitch: 5, twist: 6, headPitch: -20, headRoll: 5, hfO: 0.40, hfU: -0.66, hfF: 0.02, hfC: 0.3, ffN: 0.12, ffPitch: 10, fbN: -0.12, fbH: BODEN, fbPitch: 10 })],
  [0.50, handBild([0.34, 1.50, 0.30], [0, 60, 80], LEER, { hbO: -0.20, hbU: 0.50, hbF: 0.36, hbE: 30, hbC: 0.18, hipH: 0.80, hipN: 0.04, bend: 8, hipPitch: 7, twist: -2, headPitch: -24, headRoll: -4, hfO: 0.42, hfU: -0.55, hfF: 0.20, hfC: 0.2, ffN: 0.12, fbN: -0.12, fbH: BODEN })],
  // Da kommt was: tief in die Knie, beide Arme gehen auf.
  [0.60, handBild([0.38, 1.60, 0.30], [0, 66, 80], LEER, { gbW: 0.2, hbO: 0.42, hbU: 0.30, hbF: 0.46, hbC: 0, hipH: 0.66, hipN: -0.02, bend: 18, hipPitch: 15, twist: -10, headPitch: -36, hfO: 0.55, hfU: 0.05, hfF: 0.50, hfC: 0, ffN: 0.10, fbN: -0.12, fbH: BODEN, kneeF: 26, kneeB: -26 })],
  [0.70, handBild([0.36, 1.98, 0.12], [0, 78, 80], GREIFT, { hbO: 0.16, hbU: 0.98, hbF: 0.16, hipH: 0.99, bend: -10, hipPitch: -4, twist: -10, side: 6, headPitch: -34, hfO: 0.70, hfU: 0.10, hfF: 0.24, ffN: 0.10, ffH: BODEN + 0.19, ffPitch: 34, fbN: -0.18, fbH: BODEN + 0.26, fbPitch: 56 })],
  [0.73, handBild([0.36, 1.98, 0.08], [0, 82, 80], WERFER, { hipH: 0.99, bend: -12, hipPitch: -5, twist: -14, side: 6, headPitch: -30, hfO: 0.76, hfU: 0.16, hfF: 0.20, ffN: 0.12, ffH: BODEN + 0.15, ffPitch: 30, fbN: -0.16, fbH: BODEN + 0.18, fbPitch: 48 })],
  // Der Schwung reißt ihn nach hinten, ein Bein fliegt hoch.
  [0.79, handBild([0.42, 1.74, -0.22], [-6, 118, 80], WERFER, { hipH: 0.84, hipN: -0.12, bend: -24, hipPitch: -14, twist: -32, side: 8, headPitch: -8, hfO: 0.95, hfU: 0.26, hfF: 0.30, ffN: 0.36, ffH: BODEN + 0.34, ffPitch: -16, fbN: -0.10, fbH: BODEN, fbPitch: 0 })],
  [0.85, handBild([0.46, 1.34, 0.42], [0, 40, 86], WERFER, { hipH: 0.76, hipN: 0.0, bend: 8, hipPitch: 6, twist: -10, headPitch: -2, hfO: 0.90, hfU: -0.10, hfF: 0.20, ffN: 0.28, ffH: BODEN + 0.08, fbN: -0.12, fbH: BODEN })],
  // Schwer! Das Gewicht zieht ihn nach unten.
  [0.90, handBild([0.42, 0.62, 0.34], [0, -14, 90], WERFER, { hipH: 0.67, hipN: 0.05, bend: 32, hipPitch: 18, twist: 8, side: 6, headPitch: -10, hfO: 0.80, hfU: -0.34, hfF: -0.10, ffN: 0.26, ffH: BODEN, fbN: -0.14, fbH: BODEN, fbPitch: 14 })],
  [1, handBild([0.335, 0.60, 0.03], [0, -4, 90])],
] as const;
/** Abklingendes Wackeln ab Phase ab: Ausschlag in Grad, Wellen je Bewegung. */
const nachwippen = (p: number, ab: number, grad: number, wellen: number): number => (p <= ab ? 0 : grad * Math.exp((ab - p) * 9) * Math.sin((p - ab) * wellen * 2 * Math.PI) * (1 - stufe(0.85, 1, p)));
const wurfUeber = (z: Zielangaben, p: number, out: Vektor): void => mitBrett(WURF, stufe(0, 0.07, p) * (1 - stufe(0.9, 1, p)), p, steht(z), nachwippen(p, 0.73, 10, 9), out);
const schlagUeber = (z: Zielangaben, p: number, out: Vektor): void => mitBrett(SCHLAG, stufe(0, 0.07, p) * (1 - stufe(0.84, 1, p)), p, steht(z), nachwippen(p, 0.36, 20, 8), out);

const AUFSTEHEN_TIEF = haltung({ hipT: -0.10, hipH: 0.36, hipYaw: 50, hipPitch: 40, bend: 50, twist: 10, look: 0.4, headPitch: 20, hfO: 0.3, hfU: -0.85, hfF: 0.42, hbO: 0.35, hbU: -0.8, hbF: 0.3, kneeF: 24, kneeB: 24, hfC: 0.1, hbC: 0.1 });
const LIEGEN = haltung({ hipH: 0.06, hipPitch: 80, bend: 10, look: 0 });

// ------------------------------------------------------------------ Auswahl

const a = vektor();
const b = vektor();
const c = vektor();

/** Neutrale Lufthaltung nach Flugzeit und Steigen/Fallen. */
export function luftHaltung(z: Zielangaben, out: Vektor): Vektor {
  const fall = stufe(1.5, -8.5, z.steig);
  misch(TUCK, LANDEN, fall, out);
  // Direkt nach dem Verlassen des Bodens (auch ohne Absprung) erst anziehen.
  const an = stufe(0, 0.16, z.luftS);
  if (an < 1) misch(ROLL, out, 0.25 + 0.75 * an, out);
  return out;
}

function flipHaltung(z: Zielangaben, p: number, out: Vektor): Vektor {
  const id = z.variant && (z.variant in FLIP_AXES || z.variant in ENHANCED_FLIP_AXES) ? (z.variant as FlipId | EnhancedFlipId) : 'kickflip';
  const ax = flipAxesOf(id);
  const hoch = flipStandsUp(ax);
  luftHaltung(z, out);
  // Füße vom Brett, dann auffangen; schnelle Doppeldrehungen brauchen länger Platz.
  const doppelt = Math.abs(ax.roll) > 1 || Math.abs(ax.pitch) > 1;
  const dreifach = Math.abs(ax.roll) > 2 || Math.abs(ax.pitch) > 2;
  const weg = stufe(0, dreifach ? 0.09 : 0.16, p) * (1 - (doppelt ? stufe(dreifach ? 0.91 : 0.86, 0.995, p) : stufe(0.74, 0.97, p)));
  const kick = Math.exp(-(((p - 0.2) / 0.15) ** 2));
  const heel = ax.roll < 0;
  const g = (k: keyof typeof K, v: number, w = weg): void => { out[K[k]] = (out[K[k]] as number) + (v - (out[K[k]] as number)) * w; };
  g('hipH', hoch ? 0.93 : 0.88);
  g('bH', hoch ? -0.03 : 0.07);
  g('ffLock', 0); g('fbLock', 0);
  g('ffH', hoch ? 0.42 : 0.27); g('fbH', hoch ? 0.40 : 0.25);
  g('ffN', 0.25); g('fbN', -0.28);
  g('ffPitch', 14); g('fbPitch', 16);
  g('kneeF', 26); g('kneeB', 24);
  g('hfO', 0.88); g('hfU', 0.12); g('hbO', 0.92); g('hbU', 0.22);
  g('bend', 34); g('headPitch', 26);
  // Der Wischer: Kickflip über die Fersenkante der Nose, Heelflip über die Zehenkante.
  if (ax.roll !== 0) {
    g('ffT', heel ? 0.23 : -0.21, kick);
    g('ffN', 0.36, kick);
    g('ffH', 0.19, kick);
    g('ffRoll', heel ? -24 : 30, kick);
    g('kneeF', heel ? 34 : 6, kick);
  }
  // Schaufeln mit dem hinteren Fuß.
  if (ax.yaw !== 0) {
    g('fbT', ax.yaw > 0 ? -0.20 : 0.22, kick);
    g('fbN', -0.40, kick);
    g('fbH', 0.14, kick);
    g('twist', (out[K.twist] as number) - 26 * Math.sign(ax.yaw), kick);
  }
  if (id === 'ollie_north' || id === 'north_back_foot') {
    // Der vordere Fuß tritt über die Nose hinaus nach vorn.
    const raus = stufe(0.05, 0.3, p) * (1 - stufe(id === 'ollie_north' ? 0.66 : 0.72, 0.94, p));
    g('ffT', 0.06, raus); g('ffN', 0.66, raus); g('ffH', 0.36, raus); g('ffYaw', 62, raus); g('ffPitch', -22, raus); g('kneeF', 0, raus);
    g('hfU', 0.6, raus); g('hbU', 0.5, raus);
    if (id === 'ollie_north') { g('fbLock', 1, raus); g('fbH', 0, raus); g('bH', 0.20, raus); }
  }
  if (id === 'ollie_airwalk' || id === 'airwalk_late_shove') {
    // Beide Füße ab vom Brett, ein großer Schritt in der Luft.
    const raus = stufe(0.04, 0.26, p) * (1 - stufe(0.7, 0.94, p));
    g('ffT', 0.14, raus); g('ffN', 0.60, raus); g('ffH', 0.24, raus); g('ffYaw', 40, raus); g('ffPitch', -12, raus);
    g('fbT', -0.14, raus); g('fbN', -0.62, raus); g('fbH', 0.26, raus); g('fbPitch', 46, raus);
    g('kneeF', 2, raus); g('kneeB', 2, raus); g('hfU', 0.5, raus); g('hbU', 0.4, raus);
  }
  if (id === 'sal_flip' || id === 'sal_flip_360' || id === 'fingerflip' || id === 'double_fingerflip') {
    // Eine Hand reißt das Brett an der Nose herum.
    const hand = stufe(0, 0.12, p) * (1 - stufe(0.3, 0.5, p));
    g('bend', 60, hand); g('hipPitch', 36, hand); g('hfO', 0.30, hand); g('hfU', -0.95, hand); g('hfF', 0.42, hand); g('side', 18, hand); g('hfC', 0.8, hand);
  }
  if (ax.pitch !== 0) { // Impossible: das Brett wickelt um den hinteren Fuß
    g('fbN', -0.10, weg); g('fbH', 0.44, weg); g('ffH', 0.50, weg); g('ffN', 0.40, weg); g('ffT', 0.12, weg);
  }
  return out;
}

function schweben(out: Vektor, needle: number, stark: number): void {
  // Balance: Oberkörper hält gegen, Arme rudern gegengleich, je weiter die Nadel, desto mehr.
  const w = needle * stark;
  out[K.hfU] = (out[K.hfU] as number) - w * 0.42;
  out[K.hbU] = (out[K.hbU] as number) + w * 0.42;
  out[K.hfF] = (out[K.hfF] as number) + Math.abs(w) * 0.1;
}

/** Zielvektor zur Snapshot-Pose. Für jede PoseId, jede Variante und jede Phase definiert. */
export function zielHaltung(z: Zielangaben, out: Vektor): Vektor {
  const p = Number.isFinite(z.phase) ? klemme(z.phase, 0, 1) : 0;
  // Rückwärts gefahren liegt die Nose hinten: Die Figur kippt trotzdem dorthin, wohin der Zeiger zeigt.
  const nadel = (p * 2 - 1) * (z.rueck ? -1 : 1);
  const unruhe = Math.sin(z.zeit * 7.3) * 0.6 + Math.sin(z.zeit * 11.9 + 1.7) * 0.4;
  switch (z.pose) {
    case 'roll': {
      if (z.variant === 'layback_slide') return misch(HOCKE, p < 0.5 ? SLIDE_FERSE : SLIDE_ZEHE, stufe(0, 1, Math.abs(p * 2 - 1)), out);
      if (z.variant === 'caveman') return spur(p, AUFSTEIGEN, out);
      setze(out, ROLL);
      const s = Math.sin(z.zeit * 1.9);
      out[K.hipH] = (out[K.hipH] as number) + 0.008 * s;
      out[K.bend] = (out[K.bend] as number) - 1.2 * s;
      out[K.hfU] = (out[K.hfU] as number) + 0.02 * Math.sin(z.zeit * 1.3);
      out[K.hbU] = (out[K.hbU] as number) + 0.02 * Math.sin(z.zeit * 1.1 + 2);
      if (z.charge > 0) misch(out, HOCKE, z.charge, out);
      return out;
    }
    case 'push': return spur(p, z.rueck ? SCHUB_RUECK : SCHUB, out);
    case 'brake': {
      setze(out, BREMSE);
      out[K.bPitch] = 17 + 1.5 * unruhe;
      out[K.twist] = 30 + Math.sin(p * Math.PI) * 25;
      return out;
    }
    case 'pump': return setze(out, PUMPE);
    case 'crouch': return misch(ROLL, z.variant === 'boneless' ? BONELESS_GRIFF : HOCKE, 1 - (1 - p) * (1 - p), out);
    case 'pop': {
      if (z.variant === 'boneless') return bonelessHaltung(z, p, out);
      luftHaltung({ ...z, luftS: 1, steig: 6 }, b);
      if (p < 0.34) misch(HOCKE, ABDRUCK, 0.45 + 0.55 * stufe(0, 0.34, p), out);
      else misch(ABDRUCK, b, stufe(0.34, 1, p), out);
      // Die Arme schwingen aus der Schulter nach, statt mit dem Pop zu zucken.
      const hoch = stufe(0.4, 1, p);
      const an = stufe(-0.2, 0.75, p);
      for (const i of ARMKANAELE) {
        const oben = (ABDRUCK[i] as number) + ((b[i] as number) - (ABDRUCK[i] as number)) * hoch;
        out[i] = (HOCKE[i] as number) + (oben - (HOCKE[i] as number)) * an;
      }
      return out;
    }
    case 'air':
      luftHaltung(z, out);
      // Salto ohne Griff: klein machen, die Arme ziehen an die Knie.
      if (z.variant?.startsWith('body_')) return misch(out, KUGEL, stufe(0, 0.22, p) * (1 - stufe(0.72, 1, p)), out);
      if (z.variant === 'caveman') {
        spur(p * 0.72, AUFSTEIGEN, a);
        return misch(a, out, stufe(0.7, 1, p), out);
      }
      return z.variant === 'boned_ollie' ? misch(out, BONED, stufe(0, 1, p), out) : out;
    case 'flip': return flipHaltung(z, p, out);
    case 'grab': {
      const ziel = GRABS[z.variant as GrabId] ?? GRABS.indy;
      luftHaltung({ ...z, luftS: 1 }, a);
      const w = p <= 0.5 ? 1 - (1 - p * 2) ** 2 : 1 - stufe(0.5, 1, p);
      misch(a, ziel, w, out);
      const g = p <= 0.5 ? stufe(0, 0.5, p) : 1 - stufe(0.5, 0.95, p); // Hand greift erst, wenn das Brett nah ist
      out[K.gfW] = (ziel[K.gfW] as number) * g;
      out[K.gbW] = (ziel[K.gbW] as number) * g;
      return out;
    }
    case 'special': return specialHaltung(z, z.griff ?? p, out);
    case 'grind': {
      setze(out, GRINDS[(z.variant ?? 'fifty_fifty') as GrindTypeId] ?? GRINDS.fifty_fifty);
      if (z.variant === 'handstand_grind' || z.variant === 'coffin_grind') {
        spezialBalance(out, z.variant === 'coffin_grind', nadel, unruhe);
        out[K.leanT] = nadel * 9;
        return out;
      }
      schweben(out, nadel, 1);
      out[K.leanT] = (out[K.leanT] as number) + nadel * 13;
      out[K.side] = (out[K.side] as number) + unruhe * 1.4;
      out[K.hipH] = (out[K.hipH] as number) - 0.17 * z.charge;
      out[K.bend] = (out[K.bend] as number) + 14 * z.charge;
      return out;
    }
    case 'manual':
    case 'noseManual': {
      if (flatHaltung(z, nadel, unruhe, out)) return out;
      const nose = z.pose === 'noseManual';
      setze(out, nose ? NOSE_MANUAL : MANUAL);
      if (z.variant === 'context_window') for (const k of Object.keys(FLIEGER) as (keyof typeof FLIEGER)[]) out[K[k]] = FLIEGER[k] as number;
      out[K.bPitch] = (nose ? -21 : 21) + nadel * 9;
      out[K.hipN] = (out[K.hipN] as number) + nadel * 0.045; // Hüfte hält gegen
      out[K.leanN] = -nadel * 7;
      out[K.side] = (out[K.side] as number) + nadel * 12 + unruhe * 1.5;
      schweben(out, nadel, 0.9);
      out[K.hipH] = (out[K.hipH] as number) - 0.16 * z.charge;
      out[K.bend] = (out[K.bend] as number) + 14 * z.charge;
      return out;
    }
    case 'lip': {
      if (z.variant === 'post_handstand') {
        setze(out, POST_HANDSTAND);
        spezialBalance(out, false, nadel, unruhe);
        out[K.leanT] = nadel * 9;
        out[K.hipH] = (out[K.hipH] as number) - 0.06 * z.charge;
        return out;
      }
      if (z.variant === 'post_lsit') {
        setze(out, POST_LSITZ);
        const wippe = 0.03 * unruhe + 0.05 * Math.abs(nadel);
        out[K.ffH] = (out[K.ffH] as number) + wippe;
        out[K.fbH] = (out[K.fbH] as number) - wippe;
        out[K.leanT] = nadel * 11;
        return out;
      }
      if (z.variant === 'switcheroo' || (z.variant && z.variant in LIPS)) {
        // Der Wechsel der Hände dauert je knapp eine halbe Sekunde.
        const w = z.seit < 0.55 ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (((z.seit - 0.55) / 0.8) % 1) / 0.45));
        const um = Math.floor(Math.max(0, z.seit - 0.55) / 0.8) % 2 === 1;
        if (z.variant === 'switcheroo') misch(SWITCHEROO[um ? 1 : 0] as Vektor, SWITCHEROO[um ? 0 : 1] as Vektor, w, out);
        else setze(out, LIPS[z.variant as LipId] as Vektor);
        const plus = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + v; };
        if (KOPF_LIPS.has(z.variant)) {
          // Kopfüber hält er mit den Beinen und dem Brett das Gleichgewicht.
          plus('side', -nadel * 8 + unruhe * 1.2);
          plus('hipN', nadel * 0.06);
          plus('bN', nadel * 0.10 + 0.01 * unruhe);
          if ((out[K.ffLock] as number) < 0.5) plus('ffN', nadel * 0.16 + 0.02 * unruhe);
          if ((out[K.fbLock] as number) < 0.5) plus('fbN', nadel * 0.16 - 0.02 * unruhe);
          out[K.leanN] = nadel * 9;
          return out;
        }
        schweben(out, nadel, 0.8);
        out[K.leanN] = nadel * 10;
        plus('hipH', -0.12 * z.charge);
        return out;
      }
      setze(out, z.variant === 'post_stall' ? POST_STAND : z.variant === 'post_spin' ? POST_DREH : z.variant === 'post_onefoot' ? POST_EIN_FUSS : AXLE_STALL);
      schweben(out, nadel, 0.8);
      out[K.leanT] = nadel * 11;
      out[K.hipH] = (out[K.hipH] as number) - 0.14 * z.charge;
      return out;
    }
    case 'revert': {
      // Das Brett dreht 180 Grad (Ansicht: skaterView). Schultern gehen voraus, Hüfte kommt nach.
      misch(REVERT, ROLL, stufe(0.55, 1, p), out);
      const s = Math.sin(p * Math.PI);
      out[K.twist] = (out[K.twist] as number) + 34 * s;
      out[K.hfF] = (out[K.hfF] as number) + 0.3 * s;
      out[K.hbF] = (out[K.hbF] as number) - 0.4 * s;
      return out;
    }
    case 'transfer': {
      luftHaltung({ ...z, luftS: 1, steig: 4 - 12 * p }, a);
      misch(a, TRANSFER, Math.sin(p * Math.PI) ** 0.6, out);
      return out;
    }
    case 'wallride': {
      setze(out, WALLRIDE);
      // Oberkörper richtet sich zum Himmel auf, der Arm auf dieser Seite geht hoch.
      out[K.leanT] = 34 * z.obenT;
      out[K.leanN] = 20 * z.obenN;
      out[K.bend] = (out[K.bend] as number) + 20 * z.obenT;
      out[K.hipPitch] = (out[K.hipPitch] as number) + 14 * z.obenT;
      out[K.side] = (out[K.side] as number) + 18 * z.obenN;
      out[K.hfU] = (out[K.hfU] as number) + unruhe * 0.05;
      out[K.hipH] = (out[K.hipH] as number) - 0.15 * z.charge;
      return out;
    }
    case 'wallplant': {
      if (p < 0.55) { // tief hinein, dann strecken
        misch(WP_STRECK, WP_TRITT, stufe(0, 0.5, p), out);
        out[K.hipH] = (out[K.hipH] as number) - 0.06 * Math.sin((p / 0.55) * Math.PI);
        return out;
      }
      return misch(WP_TRITT, WP_STRECK, stufe(0.55, 1, p), out);
    }
    case 'walk':
      laufHaltung(p >= 1 ? 0 : p, z.tempo ?? 0, z.zeit, out);
      if (z.schlag !== undefined) schlagUeber(z, z.schlag, out);
      if (z.wurf !== undefined) wurfUeber(z, z.wurf, out);
      return out;
    case 'walkJump':
      misch(FUSS_AUF, FUSS_AB, stufe(3, -6, z.steig), out);
      if (z.schlag !== undefined && !z.variant) schlagUeber(z, z.schlag, out);
      if (z.wurf !== undefined && !z.variant) wurfUeber(z, z.wurf, out);
      return z.variant ? misch(out, FUSS_SALTO, stufe(0, 0.22, p) * (1 - stufe(0.72, 1, p)), out) : out;
    case 'hang': return misch(HAENGEN_VOR, HAENGEN_RUECK, 0.5 - 0.5 * Math.cos(p * Math.PI * 2), out);
    case 'kante': return kantenHaltung(p, z.zeit, out);
    case 'climb': {
      if (p < 0.5) return misch(KLETTER_HANG, KLETTER_DRUCK, stufe(0.12, 0.5, p), out);
      return misch(KLETTER_DRUCK, STAND, stufe(0.62, 1, p), out);
    }
    case 'bail': return setze(out, LIEGEN);
    case 'getup': {
      misch(AUFSTEHEN_TIEF, HOCKE, stufe(0.35, 0.72, p), out);
      return misch(out, ROLL, stufe(0.7, 1, p), out);
    }
  }
}

/** Aufsteigen: Das Brett schwingt aus der Hand nach vorn unter die Füße, er springt hinterher und federt tief ab. */
const AUFSTEIGEN = [
  [0, haltung(FUSS, { hipH: 0.86, hipPitch: 14, bend: 14, ffN: 0.26, ffH: 0.10, fbN: -0.22, fbH: BODEN + 0.02, fbPitch: 34, hfO: 0.5, hfU: -0.2, hfF: 0.4, bT: 0.36, bH: 0.62, bN: -0.06, bPitch: 8 })],
  [0.24, haltung(FUSS, { hipYaw: 66, hipH: 0.98, hipPitch: 20, bend: 26, twist: 8, ffN: 0.24, ffH: 0.40, ffT: -0.04, ffYaw: 70, ffPitch: 10, fbN: -0.24, fbH: 0.34, fbT: 0.04, fbYaw: 40, fbPitch: 26, hfO: 0.8, hfU: 0.32, hfF: 0.3, bT: 0.16, bH: 0.24, bN: 0.10, bRoll: 46, bPitch: -10, gbW: 0.75 })],
  [0.46, haltung({ hipYaw: 34, hipH: 0.92, hipPitch: 18, bend: 28, ffH: 0.16, fbH: 0.20, ffLock: 0, fbLock: 0, hfO: 0.88, hfU: 0.42, hfF: 0.26, hbO: 0.84, hbU: 0.26, hbF: 0.1, bT: 0.02, bH: 0.02, bRoll: 6, bPitch: -3, gbW: 0, kneeF: 24, kneeB: 20 })],
  [0.66, haltung({ hipH: 0.50, hipPitch: 34, bend: 44, twist: 24, hfO: 0.82, hfU: 0.0, hfF: 0.34, hbO: 0.86, hbU: 0.10, hbF: -0.1, kneeF: 22, kneeB: 18 })],
  [1, ROLL],
] as const;
/** Layback Slide auf der Ferse: Hüfte tief über dem Boden, hintere Hand stützt hinter dem Rücken, vorderer Arm oben. */
const SLIDE_FERSE = haltung({
  hipT: -0.36, hipH: 0.40, hipN: -0.06, hipYaw: 30, hipPitch: -14, bend: 26, twist: 26, side: -14, headPitch: 6, look: 0.7,
  hbO: 0.62, hbU: -0.62, hbF: -0.42, hbC: 0, hfO: 0.72, hfU: 0.48, hfF: 0.34, hfC: 0.15, kneeF: 22, kneeB: 20,
});
/** Auf den Zehen: Brust über dem Boden, vordere Hand vor dem Brett aufgesetzt. */
const SLIDE_ZEHE = haltung({
  hipT: 0.06, hipH: 0.44, hipN: 0.0, hipYaw: 24, hipPitch: 52, bend: 48, twist: 20, headPitch: -18, look: 0.7,
  hfO: 0.34, hfU: -0.74, hfF: 0.54, hfC: 0, hbO: 0.78, hbU: 0.42, hbF: -0.22, hbC: 0.15, kneeF: 30, kneeB: 26,
});
/** Auf dem Pfosten: Deck liegt mittig auf, weite Arme. In der Drehung klein und eng. */
const POST_STAND = haltung({ hipT: -0.05, hipH: 0.66, hipPitch: 18, bend: 26, twist: 4, bH: AUF_DECK, look: 0, headPitch: 14, hfO: 0.92, hfU: 0.12, hfF: 0.16, hbO: 0.94, hbU: 0.16, hbF: 0.06, hfC: 0.1, hbC: 0.1, kneeF: 22, kneeB: 22 });
const POST_DREH = haltung({ hipT: -0.08, hipH: 0.54, hipPitch: 28, bend: 34, twist: 34, bH: AUF_DECK, look: 0, headPitch: 6, hfO: 0.60, hfU: 0.62, hfF: 0.30, hbO: 0.92, hbU: 0.06, hbF: -0.20, hfC: 0.1, hbC: 0.1, kneeF: 26, kneeB: 26 });
/** Handstand Spin: wie der Handstand im Manual, das Deck liegt auf dem Pfosten. */
const POST_HANDSTAND = haltung(HANDSTAND, { bH: AUF_DECK, hipH: 1.10 + AUF_DECK, ffH: 1.93 + AUF_DECK, fbH: 1.95 + AUF_DECK });
/** One Foot Spin: steht auf dem vorderen Fuß mitten auf dem Brett, das andere Bein ist weit nach hinten gestreckt, die Arme halten dagegen. */
const POST_EIN_FUSS = haltung({
  hipT: -0.02, hipN: 0, hipH: 0.76, hipYaw: 62, hipPitch: 34, bend: 6, twist: 0, look: 0, headPitch: -22, bH: AUF_DECK,
  ffN: 0.02, ffT: 0, ffYaw: 60, kneeF: 8, fbLock: 0, fbT: -0.05, fbN: -0.78, fbH: 0.66, fbYaw: 62, fbPitch: 78, kneeB: 0,
  hfO: 0.96, hfU: 0.22, hfF: 0.10, hbO: 0.96, hbU: 0.22, hbF: 0.10, hfC: 0.1, hbC: 0.1,
});
/** L Spin: stützt sich auf beide Hände, das Becken schwebt knapp über dem Brett, die Beine liegen gestreckt in der Luft. Der runde Rücken muss sein, sonst reichen die Arme nicht (dev/lsitz-probe.ts). */
const POST_LSITZ = haltung({
  hipT: 0, hipN: -0.08, hipH: 0.12, hipYaw: 90, hipPitch: 6, bend: 50, twist: 0, look: 0, headPitch: -8, bH: AUF_DECK,
  ffLock: 0, fbLock: 0, ffT: -0.05, fbT: 0.05, ffN: 0.90, fbN: 0.90, ffH: 0.16, fbH: 0.16, ffYaw: 90, fbYaw: 90, ffPitch: -50, fbPitch: -50, kneeF: 0, kneeB: 0,
  gfW: 1, gbW: 1, gfT: -TOE, gbT: TOE, gfN: 0, gbN: 0, hfO: 0.1, hfU: -0.95, hfF: 0.05, hbO: 0.1, hbU: -0.95, hbF: 0.05, hfC: 0.1, hbC: 0.1,
});
/** Zusammengekauert im Salto. */
const KUGEL = haltung({ hipT: -0.11, hipH: 0.66, hipPitch: 42, bend: 60, twist: 12, headPitch: 18, hfO: 0.34, hfU: -0.28, hfF: 0.56, hbO: 0.36, hbU: -0.30, hbF: 0.42, hfC: 0.4, hbC: 0.4, bH: 0.30, ffN: 0.19, fbN: -0.23, kneeF: 24, kneeB: 24 });
/** Boned Ollie: vorderes Bein durchgestreckt, Nose nach vorn unten geschoben, hinteres Knie an der Brust, Arme hoch. */
const BONED = haltung({
  hipT: -0.11, hipH: 0.66, hipN: -0.20, hipYaw: 26, hipPitch: 26, bend: 34, twist: 24, headPitch: 4,
  hfO: 0.78, hfU: 0.30, hfF: 0.46, hbO: 0.82, hbU: 0.52, hbF: -0.24, hfC: 0.2, hbC: 0.2,
  bH: 0.24, bN: 0.10, bPitch: -26, ffN: 0.22, fbN: -0.25, kneeF: 4, kneeB: 34,
});
/** Boneless geladen: Die hintere Hand hat das Brett schon an der Zehenkante. */
const BONELESS_GRIFF = haltung({
  hipT: -0.13, hipH: 0.50, hipN: -0.03, hipYaw: 24, hipPitch: 42, bend: 52, twist: 22, headPitch: -8,
  gbW: 1, gbT: TOE, gbN: -0.04, hfO: 0.72, hfU: 0.02, hfF: 0.42, hfC: 0.4, ffN: 0.15, ffYaw: 34, fbN: -0.27, kneeF: 20, kneeB: 16,
});
/** Der vordere Fuß stampft auf der Zehenseite neben dem Brett auf den Boden. */
const BONELESS_TRITT = haltung({
  hipT: 0.02, hipH: 0.60, hipN: 0.05, hipYaw: 40, hipPitch: 38, bend: 48, twist: 18, headPitch: -6,
  gbW: 1, gbT: TOE, gbN: -0.02, hfO: 0.72, hfU: -0.2, hfF: 0.5, hfC: 0.3,
  ffLock: 0, ffT: 0.30, ffH: BODEN + 0.02, ffN: 0.14, ffYaw: 44, fbN: -0.24, bPitch: 12, bRoll: 12, kneeF: 8, kneeB: 26,
});
/** Abdruck: Das Bein streckt sich ganz durch bis in die Zehen, das Brett reißt es schon mit hoch. */
const BONELESS_STOSS = haltung({
  hipT: -0.02, hipH: 0.80, hipN: 0.04, hipYaw: 38, hipPitch: 20, bend: 34, twist: 12, headPitch: -8,
  gbW: 1, gbT: TOE, gbN: 0, hfO: 0.7, hfU: 0.72, hfF: 0.24, hfC: 0.2,
  ffLock: 0, ffT: 0.28, ffH: -0.16, ffN: 0.10, ffYaw: 40, ffPitch: 52, fbN: -0.23, bH: 0.20, bPitch: 24, bRoll: 22, kneeF: 0, kneeB: 34,
});
/** Oben: Brett hoch an der Hüfte in der Hand, freies Bein lang, freier Arm in den Himmel. */
const BONELESS_ZUG = haltung({
  hipT: -0.10, hipH: 0.84, hipN: -0.01, hipYaw: 32, hipPitch: 24, bend: 42, twist: 10, headPitch: 0, side: -8,
  gbW: 1, gbT: TOE, gbN: 0.02, hfO: 0.60, hfU: 0.92, hfF: 0.10, hfC: 0.1,
  ffLock: 0, ffT: 0.26, ffH: -0.02, ffN: 0.34, ffYaw: 46, ffPitch: 30, fbN: -0.22, bH: 0.38, bT: 0.02, bPitch: 26, bRoll: 34, kneeF: 6, kneeB: 40,
});
/** Der Fuß klatscht wieder aufs Brett. */
const BONELESS_FANG = haltung({
  hipT: -0.12, hipH: 0.70, hipYaw: 26, hipPitch: 30, bend: 40, twist: 18, headPitch: 6,
  gbW: 0.4, gbT: TOE, gbN: 0, hfO: 0.88, hfU: 0.44, hfF: 0.2, hfC: 0.2, hbO: 0.72, hbU: -0.1, hbF: 0.2,
  ffN: 0.18, ffYaw: 26, fbN: -0.24, bH: 0.22, bPitch: 6, bRoll: 8, kneeF: 24, kneeB: 24,
});
const BONELESS = [[0, BONELESS_TRITT], [0.08, BONELESS_TRITT], [0.24, BONELESS_STOSS], [0.46, BONELESS_ZUG], [0.62, BONELESS_ZUG], [BONELESS_FANG_PHASE, BONELESS_FANG]] as const;
function bonelessHaltung(z: Zielangaben, p: number, out: Vektor): Vektor {
  if (p < BONELESS_FANG_PHASE) return spur(p, BONELESS, out);
  luftHaltung({ ...z, luftS: 1 }, b);
  return misch(BONELESS_FANG, b, stufe(BONELESS_FANG_PHASE, 1, p), out);
}

/** Handstand und Liegen: Die Beine halten das Gleichgewicht. */
function spezialBalance(out: Vektor, liegt: boolean, nadel: number, unruhe: number): void {
  const plus = (k: keyof typeof K, v: number): void => { out[K[k]] = (out[K[k]] as number) + v; };
  if (liegt) {
    plus('ffH', 0.05 * Math.abs(nadel) + 0.008 * unruhe);
    plus('fbH', 0.03 * Math.abs(nadel));
    plus('side', nadel * 7);
    return;
  }
  plus('ffN', nadel * 0.22 + 0.02 * unruhe);
  plus('fbN', nadel * 0.22 - 0.02 * unruhe);
  plus('ffH', -Math.abs(nadel) * 0.12);
  plus('fbH', -Math.abs(nadel) * 0.12);
  plus('side', -nadel * 10);
  plus('hipN', nadel * 0.05);
}

const MCTWIST = haltung(GH, HB_HOCH, { gfW: 1, gfT: -TOE, gfN: 0.05, bRoll: -26, side: 14, hipRoll: 8, twist: 26, hipYaw: 14, bT: -0.06, bend: 52, hipH: 0.66, bH: 0.27 });
const NEUNHUNDERT = haltung(GH, { gbW: 1, gbT: TOE, gbN: -0.02, bRoll: 22, bT: 0.04, bH: 0.31, hipH: 0.66, hipPitch: 40, bend: 62, twist: 34, side: -8, hfO: 0.30, hfU: 0.10, hfF: 0.62, hfC: 0.5, headPitch: 0 });
const SALTO = haltung(GH, { gbW: 1, gbT: TOE, gbN: -0.02, gfW: 1, gfT: TOE, gfN: 0.05, bRoll: 14, bH: 0.33, hipH: 0.64, hipPitch: 40, bend: 62, twist: 12, headPitch: -12 });
/** Superman: Der Körper liegt gestreckt in der Luft, beide Hände halten das Brett weit voraus. */
const SUPERMAN = haltung({
  hipT: 0, hipN: -0.48, hipH: 0.62, hipYaw: 90, hipPitch: 84, bend: -16, twist: 0, headPitch: -44, look: 0,
  ffLock: 0, fbLock: 0, ffT: -0.10, fbT: 0.12, ffH: 0.66, fbH: 0.56, ffN: -1.30, fbN: -1.30, ffYaw: 90, fbYaw: 90, ffPitch: 72, fbPitch: 72, kneeF: 0, kneeB: 0,
  bN: 0.78, bH: 0.66, bPitch: 8, gfW: 1, gfT: -TOE, gfN: -0.30, gbW: 1, gbT: TOE, gbN: -0.30, hfO: 0.2, hfU: 0.2, hfF: 0.95, hbO: 0.2, hbU: 0.2, hbF: 0.95,
});

function specialHaltung(z: Zielangaben, p: number, out: Vektor): Vektor {
  luftHaltung({ ...z, luftS: 1 }, a);
  if (z.variant === 'token_overflow') {
    // Doppelter Flip: Brust auf, Arme weit, die Füße warten oben auf das Brett.
    const e = Math.sin(Math.PI * p);
    setze(c, TUCK);
    const s = (w: Werte): void => { for (const k of Object.keys(w) as (keyof typeof w)[]) c[K[k]] = w[k] as number; };
    s({ hfO: 0.9, hfU: 0.62, hfF: -0.05, hbO: 0.9, hbU: 0.62, hbF: -0.08, hfC: 0, hbC: 0, bend: 8, hipPitch: 12, headPitch: 18, hipH: 0.92, bH: 0.06 });
    return misch(a, c, e, out);
  }
  const ziel = z.variant === 'kernel_panic' ? MCTWIST : z.variant === 'superman' ? SUPERMAN : z.variant === 'backflip' ? SALTO : NEUNHUNDERT;
  const w = stufe(0, 0.24, p) * (1 - stufe(0.74, 1, p));
  misch(a, ziel, w, out);
  const g = stufe(0.12, 0.3, p) * (1 - stufe(0.7, 0.9, p));
  out[K.gfW] = (ziel[K.gfW] as number) * g;
  out[K.gbW] = (ziel[K.gbW] as number) * g;
  if (z.variant === 'superman') {
    // Im Flug flattern die Beine leicht gegeneinander, sonst wirkt langes Halten eingefroren.
    const weht = w * stufe(0.3, 0.6, z.seit), x = z.zeit * 7;
    out[K.ffH] = (out[K.ffH] as number) + 0.05 * weht * Math.sin(x);
    out[K.fbH] = (out[K.fbH] as number) - 0.05 * weht * Math.sin(x + 0.5);
    out[K.side] = (out[K.side] as number) + 3 * weht * Math.sin(x * 0.4);
  }
  return out;
}

/**
 * Körperdrehung der Luft-Specials zusätzlich zur Drehung aus dem Fahrkern, in ganzen Umdrehungen, damit die Landung
 * stimmt: [Überschlag nach hinten, Drehung um die Hochachse, Schräglage in Grad].
 */
export function specialDrehung(id: BaseTrickId | null, p: number): readonly [number, number, number] {
  const e = p * p * (3 - 2 * p);
  if (id === 'backflip') return [e, 0, 0];
  if (id === 'double_jump') return [-e, 0, 0];
  if (id === 'back_tuck' || id === 'wallflip') return [e, 0, 0];
  if (id === 'kernel_panic') return [e, 0, 34 * Math.sin(Math.PI * p)];
  if (id === 'inference_900ms') return [0, 2 * (0.35 * e + 0.65 * p), 26 * Math.sin(Math.PI * p)];
  return [0, 0, 0];
}

/** Nur für Tests und die Prüfseite. */
export const GRIND_HALTUNGEN = GRINDS;
export const GRAB_HALTUNGEN = GRABS;

// ------------------------------------------------------------------ Wege

/** Kopfüber auf der Kante. */
const KOPF_LIPS: ReadonlySet<string> = new Set(['invert', 'gymnast_plant', 'one_foot_invert', 'varial_invert', 'andrecht', 'switcheroo', 'eggplant']);
const HANDSTAENDE: ReadonlySet<string> = new Set(['post_handstand', 'flat_handstand', 'handstand_grind', 'disco_headspin']);
const LIEGEND: ReadonlySet<string> = new Set(['coffin', 'coffin_grind']);
type Art = 'hand' | 'liegt' | 'lsitz' | 'fuss' | 'kopf' | null;
const artVon = (v: string | null): Art => (v === null ? null : HANDSTAENDE.has(v) ? 'hand' : LIEGEND.has(v) ? 'liegt' : v === 'post_lsit' ? 'lsitz' : v === 'post_onefoot' ? 'fuss' : KOPF_LIPS.has(v) ? 'kopf' : null);
const BRETT_K = ['bT', 'bH', 'bN', 'bPitch', 'bYaw', 'bRoll', 'bPivot'] as const;

/** Tief in der Hocke, beide Hände auf dem Deck. */
const W_HOCKE = haltung({
  hipT: -0.14, hipN: 0, hipH: 0.48, hipYaw: 4, hipPitch: 62, bend: 74, twist: 0, look: 0, headPitch: -14,
  gfW: 1, gbW: 1, gfT: TOE, gbT: TOE, gfN: 0.10, gbN: -0.10, hfC: 0.1, hbC: 0.1, ffN: 0.25, fbN: -0.25, kneeF: 34, kneeB: 34,
});
/** Gewicht auf den Händen, das Becken steigt, die Füße lösen sich und bleiben noch klein. */
const W_KIPP = haltung(HANDSTAND, {
  hipT: -0.02, hipH: 0.92, hipPitch: 128, bend: 26, headPitch: -30, ffT: -0.46, fbT: -0.48, ffH: 1.02, fbH: 0.84, ffN: 0.20, fbN: -0.22, ffPitch: 96, fbPitch: 88, kneeF: 26, kneeB: 26, gfN: 0.17, gbN: -0.17,
});
/** Hinsetzen: eine Hand stützt hinten, die Füße rutschen nach vorn. */
const W_SITZ = haltung({
  hipT: 0, hipN: -0.02, hipH: 0.17, hipYaw: 74, hipPitch: 6, bend: 34, twist: 0, look: 0, headPitch: 10,
  gfW: 1, gbW: 1, gfT: -TOE, gbT: TOE, gfN: -0.20, gbN: -0.16, ffN: 0.36, fbN: 0.30, ffT: -0.05, fbT: 0.05, ffYaw: 70, fbYaw: 66, ffLock: 0, fbLock: 0, ffH: 0.05, fbH: 0.05, kneeF: 10, kneeB: 10, hfC: 0.1, hbC: 0.1,
});
/** An der Rampenkante: tief, die vordere Hand greift die Kante, die hintere das Brett. */
const W_KANTE = haltung({
  hipT: 0.16, hipN: -0.02, hipH: 0.44, hipYaw: 8, hipPitch: 74, bend: 66, twist: 0, look: 0, headPitch: -10,
  gfW: 1, gfP: 1, gfT: -0.04, gfN: 0.12, gbW: 1, gbT: TOE, gbN: -0.02, bT: 0.16, bH: 0.06, bRoll: 26, ffN: 0.20, fbN: -0.22, kneeF: 30, kneeB: 30, hfC: 0.1, hbC: 0.2,
});
/** Der Körper rollt über die stützende Hand nach oben: Knie an der Brust, das Brett schwingt hinter dem Rücken mit hinauf. */
const ROLLE: Werte = {
  hipT: 0.20, hipN: 0, hipH: 0.84, hipYaw: 4, hipPitch: 126, bend: 40, twist: 0, look: 0, headPitch: -20,
  gfW: 1, gfP: 1, gfT: -0.02, gfN: 0.11, gbW: 1, gbT: TOE, gbN: -0.02, bT: -0.26, bH: 0.86, bRoll: -74, ffN: 0.20, fbN: -0.22, kneeF: 32, kneeB: 32, hfC: 0.1, hbC: 0.2,
};
const W_ROLLE = haltung(ROLLE);
/** Bleibt das Brett danach in der Hand zurück, lösen sich die Füße genau hier vom Brett und kicken allein weiter. */
const W_ROLLE_FREI = haltung(ROLLE, { ffLock: 0, fbLock: 0, ffT: -0.30, fbT: -0.32, ffH: 0.94, fbH: 0.86, ffPitch: 92, fbPitch: 88 });
/** Kurz einsinken, bevor sich das Bein löst. */
const W_TIEF = haltung({ hipT: -0.09, hipH: 0.56, hipYaw: 30, hipPitch: 34, bend: 42, twist: 10, look: 0, ffN: 0.10, fbN: -0.20, hfO: 0.7, hfU: -0.2, hfF: 0.3, hbO: 0.74, hbU: -0.2, hbF: 0.1, kneeF: 18, kneeB: 18 });

const W_HAND = haltung(HANDSTAND);
const W_ARME_AUF = MANUAL_TRICKS.disco_headspin!.slice() as Vektor;
for (const [k, w] of [['hfO', 0.34], ['hbO', 0.34], ['hfU', 0.1], ['hbU', 0.1], ['hfF', 0.5], ['hbF', 0.5]] as const) W_ARME_AUF[K[k]] = w;
const HOCHKANT: ReadonlySet<string> = new Set(['flat_pogo', 'flat_switch_pogo', 'flat_truckstand', 'clown_pogo']);

export interface Weg { readonly dauer: number; readonly ueber: readonly (readonly [number, Vektor])[] }
/**
 * Manche Haltungen liegen so weit auseinander, dass man den Weg dazwischen sehen muss: erst hinunter mit den Händen ans Brett, dann
 * hinauf in den Handstand, und genauso wieder heraus. Alles andere geht über den abklingenden Rest in bewegung.ts.
 * ziel gibt die Lage des Bretts vor, damit es auf der Schiene oder dem Pfosten liegen bleibt.
 */
export function wegZwischen(von: string | null, nach: string | null, ziel: Vektor): Weg | null {
  const a = artVon(von), b = artVon(nach);
  // Vom senkrechten Brett zurück ins Manual: das Brett kippt sichtbar um, die Hände lassen dabei los.
  if (von && HOCHKANT.has(von) && (nach === 'manual' || nach === 'nose_manual')) return { dauer: 0.22, ueber: [] };
  if (a === null && b === null) return null;
  const mit = (v: Vektor): Vektor => {
    const o = v.slice() as Vektor;
    for (const k of BRETT_K) o[K[k]] = ziel[K[k]] as number;
    return o;
  };
  const frei = (v: string | null): boolean => v === 'gymnast_plant' || v === 'switcheroo';
  if (b === 'kopf') return a === 'kopf' ? { dauer: 0.34, ueber: [] } : { dauer: 0.5, ueber: [[0.34, W_KANTE], [0.66, frei(nach) ? W_ROLLE_FREI : W_ROLLE]] };
  if (a === 'kopf') return { dauer: 0.42, ueber: [[0.4, frei(von) ? W_ROLLE_FREI : W_ROLLE], [0.64, W_KANTE]] };
  if (nach === 'disco_headspin' && a === null) return { dauer: 0.66, ueber: [[0.34, mit(W_HOCKE)], [0.58, mit(W_KIPP)], [0.8, mit(W_ARME_AUF)]] };
  if (b === 'hand') return { dauer: a === null ? 0.56 : 0.46, ueber: a === 'lsitz' || a === 'liegt' ? [[0.4, mit(W_KIPP)]] : [[0.4, mit(W_HOCKE)], [0.68, mit(W_KIPP)]] };
  if (b === 'liegt') return { dauer: 0.52, ueber: a === 'hand' ? [[0.3, mit(W_HOCKE)], [0.62, mit(W_SITZ)]] : [[0.3, mit(W_HOCKE)], [0.62, mit(W_SITZ)]] };
  if (b === 'lsitz') return { dauer: a === null ? 0.5 : 0.44, ueber: a === 'hand' ? [[0.45, mit(W_HOCKE)]] : [[0.42, mit(W_HOCKE)], [0.7, mit(W_SITZ)]] };
  if (b === 'fuss') return { dauer: a === null ? 0.36 : 0.44, ueber: a === null ? [[0.42, mit(W_TIEF)]] : [[0.34, mit(W_HOCKE)], [0.66, mit(W_TIEF)]] };
  // Heraus: über die Hocke zurück auf die Füße.
  // Aus dem Kopfkreisel gehen erst die verschränkten Arme auf, dann drückt er sich kurz in den Handstand.
  if (von === 'disco_headspin') return { dauer: 0.7, ueber: [[0.2, mit(W_ARME_AUF)], [0.4, mit(W_HAND)], [0.58, mit(W_KIPP)], [0.74, mit(W_HOCKE)]] };
  if (a === 'hand') return { dauer: 0.42, ueber: [[0.3, mit(W_KIPP)], [0.56, mit(W_HOCKE)]] };
  if (a === 'liegt' || a === 'lsitz') return { dauer: 0.34, ueber: [[0.5, mit(W_HOCKE)]] };
  return { dauer: 0.26, ueber: [[0.45, mit(W_TIEF)]] };
}
