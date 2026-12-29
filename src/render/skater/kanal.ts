/**
 * src/render/skater/kanal.ts: Eine Haltung ist ein flacher Zahlenvektor ("Kanäle"). Dadurch lassen sich Übergänge,
 * Nachschwingen und Überlagerungen je Kanal rechnen, und die Haltungen bleiben lesbare Tabellen.
 *
 * Achsen (gelten für beide Stände, "vorn" ist der Fuß an der Nose):
 *   t = zur Zehenseite, h = nach oben (0 = Deckoberseite in Ruhe), n = zur Nose. Meter und Grad.
 * Winkel: yaw > 0 dreht die Brust zur Nose, pitch > 0 beugt nach vorn (Blickrichtung), roll > 0 neigt zur Nose.
 */

export const KANAELE = [
  // Becken (Hüftgelenkhöhe) und Rumpf
  'hipT', 'hipH', 'hipN', 'hipYaw', 'hipPitch', 'hipRoll',
  'bend', 'side', 'twist',
  // Blick: Zusatz zur Fahrtrichtung, Gewicht 0..1 (0 = Kopf folgt der Brust)
  'headYaw', 'headPitch', 'headRoll', 'look',
  // Hände: Lage zur eigenen Schulter in Armlängen: außen, oben, vor der Brust; Ellbogen-Drehung; Finger 0 offen..1 Faust
  'hfO', 'hfU', 'hfF', 'hfE', 'hfC', 'hfW',
  'hbO', 'hbU', 'hbF', 'hbE', 'hbC', 'hbW',
  // Füße: Schuhmitte auf dem Deck, Zehenrichtung (0 = Zehenseite, + = zur Nose), Ferse hoch, Kippen, Haftung am Brett
  'ffT', 'ffH', 'ffN', 'ffYaw', 'ffPitch', 'ffRoll', 'ffLock',
  'fbT', 'fbH', 'fbN', 'fbYaw', 'fbPitch', 'fbRoll', 'fbLock',
  // Knie zur Seite (vorn: + zur Nose, hinten: + zum Tail)
  'kneeF', 'kneeB',
  // Griff ans Brett: Gewicht und Punkt auf dem Deck
  'gfW', 'gfT', 'gfN', 'gbW', 'gbT', 'gbN',
  // Hand stützt statt am Brett auf der Kante oder dem Boden: 0 = Brett, 1 = fester Punkt (t, n) auf Höhe der Fläche
  'gfP', 'gbP',
  // Brett: Versatz, Kippen um pivot (pitch > 0 = Nose hoch, roll > 0 = Zehenkante hoch, yaw > 0 = Nose zur Fersenseite)
  'bT', 'bH', 'bN', 'bPitch', 'bYaw', 'bRoll', 'bPivot',
  // Ganzkörperneigung um das Deck
  'leanT', 'leanN',
] as const;

export type Kanal = (typeof KANAELE)[number];
export const N_KANAL = KANAELE.length;
export const K = Object.fromEntries(KANAELE.map((k, i) => [k, i])) as Readonly<Record<Kanal, number>>;
export type Werte = Partial<Record<Kanal, number>>;
export type Vektor = Float32Array;

/** Grundhaltung: locker rollen. Alles andere wird als Abweichung davon geschrieben. */
export const GRUND: Readonly<Record<Kanal, number>> = {
  hipT: -0.065, hipH: 0.775, hipN: -0.01, hipYaw: 26, hipPitch: 16, hipRoll: 0,
  bend: 24, side: 0, twist: 22,
  headYaw: 0, headPitch: 4, headRoll: 0, look: 1,
  hfO: 0.50, hfU: -0.62, hfF: 0.32, hfE: 0, hfC: 0.42, hfW: 8,
  hbO: 0.54, hbU: -0.60, hbF: 0.12, hbE: 0, hbC: 0.45, hbW: 8,
  ffT: 0.0, ffH: 0, ffN: 0.19, ffYaw: 24, ffPitch: 0, ffRoll: 0, ffLock: 1,
  fbT: 0.0, fbH: 0, fbN: -0.225, fbYaw: -2, fbPitch: 0, fbRoll: 0, fbLock: 1,
  kneeF: 12, kneeB: 8,
  gfW: 0, gfT: 0, gfN: 0.2, gbW: 0, gbT: 0, gbN: -0.2, gfP: 0, gbP: 0,
  bT: 0, bH: 0, bN: 0, bPitch: 0, bYaw: 0, bRoll: 0, bPivot: 0,
  leanT: 0, leanN: 0,
};

export function vektor(): Vektor {
  const v = new Float32Array(N_KANAL);
  for (let i = 0; i < N_KANAL; i++) v[i] = GRUND[KANAELE[i] as Kanal];
  return v;
}

/** Haltung aus Abweichungen; spätere Angaben gewinnen. */
export function haltung(...teile: readonly Werte[]): Vektor {
  const v = vektor();
  for (const t of teile) for (const k of Object.keys(t) as Kanal[]) v[K[k]] = t[k] as number;
  return v;
}

/** out = a + (b - a) * t */
export function misch(a: Vektor, b: Vektor, t: number, out: Vektor): Vektor {
  for (let i = 0; i < N_KANAL; i++) out[i] = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * t;
  return out;
}

export function setze(out: Vektor, a: Vektor): Vektor {
  out.set(a);
  return out;
}

export const klemme = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
/** Weicher Anstieg 0..1 zwischen a und b. */
export function stufe(a: number, b: number, x: number): number {
  const t = klemme((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Schlüsselbilder über die Phase, weich verbunden (Catmull-Rom, einmal stetig). */
export function spur(phase: number, keys: readonly (readonly [number, Vektor])[], out: Vektor): Vektor {
  const n = keys.length;
  const first = keys[0] as readonly [number, Vektor];
  const last = keys[n - 1] as readonly [number, Vektor];
  if (phase <= first[0]) return setze(out, first[1]);
  if (phase >= last[0]) return setze(out, last[1]);
  let i = 1;
  while (i < n - 1 && phase > (keys[i] as readonly [number, Vektor])[0]) i++;
  const [ta, a] = keys[i - 1] as readonly [number, Vektor];
  const [tb, b] = keys[i] as readonly [number, Vektor];
  const [tz, z] = keys[Math.max(0, i - 2)] as readonly [number, Vektor];
  const [tc, c] = keys[Math.min(n - 1, i + 1)] as readonly [number, Vektor];
  const w = tb - ta;
  const s = (phase - ta) / w;
  const s2 = s * s;
  const s3 = s2 * s;
  const h0 = 2 * s3 - 3 * s2 + 1;
  const h1 = s3 - 2 * s2 + s;
  const h2 = -2 * s3 + 3 * s2;
  const h3 = s3 - s2;
  for (let k = 0; k < N_KANAL; k++) {
    const va = a[k] as number;
    const vb = b[k] as number;
    const ma = tb > tz ? ((vb - (z[k] as number)) / (tb - tz)) * w : 0;
    const mb = tc > ta ? (((c[k] as number) - va) / (tc - ta)) * w : 0;
    // Steigungen begrenzen, damit nichts über die Schlüsselbilder hinausschießt.
    const d = vb - va;
    const lim = 3 * Math.abs(d);
    out[k] = h0 * va + h1 * klemme(d * ma > 0 ? ma : 0, -lim, lim) + h2 * vb + h3 * klemme(d * mb > 0 ? mb : 0, -lim, lim);
  }
  return out;
}
