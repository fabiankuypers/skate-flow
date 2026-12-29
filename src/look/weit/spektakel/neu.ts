/**
 * src/look/weit/spektakel/neu.ts: die Großereignisse der sechs neueren Karten (Kronenturm, Oper, Westside, Stahlwerk, Galleria, Northside).
 * Jede Karte hat zwei eigene Himmels- und Bühnenspektakel im Stil der alten Welten: ohne Kollision, mit Instanzen, Lichtbögen und Partikeln.
 */
import { Color, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { ereignis, feder, TAU, weich } from './arroyo';
import { Vielfach, type Form } from '../eigenheit/basis';

const P = new Vector3(), Q = new Quaternion(), E = new Vector3(0, 1, 0), M = new Matrix4();
const col = (hex: string): Color => new Color(hex);

interface RingWelt {
  readonly cx: number;
  readonly cz: number;
  readonly y0: number;
  readonly r: number;
  readonly farben: readonly string[];
}

/** Generischer Orbit-Schwarm für das Spektakel: kreist hoch über der Karte im Takt der Musik, taucht weich ein und aus. */
function schwarm(
  b: Buehne,
  nr: 0 | 1,
  w: RingWelt,
  n: number,
  bau: (f: Form) => void,
  stil: 'regen' | 'orbit' | 'fontaene',
): void {
  const g = new Group();
  const v = new Vielfach(g, n, bau, 0.24);
  for (let i = 0; i < n; i++) v.farbe(i, col(w.farben[i % w.farben.length]!));
  const ev = ereignis(b, nr, () => undefined, (s) => {
    const rest = RUMMEL.dauer - s, ein = feder(s / 1.4, 5, 8), aus = 1 - weich(2.8, 0, rest), k = Math.max(0.01, ein * aus);
    const puls = 1 + 0.16 * RUMMEL.schlag;
    for (let i = 0; i < n; i++) {
      const f = i / n, a = f * TAU + s * (stil === 'orbit' ? 0.42 : 0.25) * (i % 2 ? 1 : -1);
      const rad = w.r * (0.45 + 0.65 * ((i * 0.618) % 1));
      let x = w.cx + Math.cos(a) * rad, z = w.cz + Math.sin(a) * rad, y: number;
      if (stil === 'regen') {
        const u = (s * 0.26 + f) % 1;
        y = w.y0 + 48 * (1 - u) - 8;
        x += Math.sin(u * 4 + i) * 6;
      } else if (stil === 'fontaene') {
        const u = (s * 0.45 + f) % 1;
        y = w.y0 + 36 * 4 * u * (1 - u);
        x = w.cx + Math.cos(a) * (8 + rad * u);
        z = w.cz + Math.sin(a) * (8 + rad * u);
      } else {
        y = w.y0 + (i % 5) * 4.5 + Math.sin(s * 1.8 + i * 1.3) * 3.5;
      }
      P.set(x, y, z);
      Q.setFromAxisAngle(E, a + s * (1.2 + (i % 3) * 0.5));
      v.setze(i, P, Q, k * puls * (0.85 + 0.45 * ((i * 7) % 4) / 3));
    }
    v.netz.count = n;
    v.fertig();
  });
  ev.add(g);
}

/** Riesenringe am Himmel, die im Takt aufleuchten und schwingen. */
function himmelsRinge(b: Buehne, nr: 0 | 1, w: RingWelt, anzahl = 5): void {
  const g = new Group();
  const v = new Vielfach(g, anzahl, (f) => {
    f.lage(0, 0, 0, Math.PI / 2).reif(0, 0, 0, 1, 0.045, '#ffffff', 1.2, 48, 8).lage();
  }, 0.2);
  for (let i = 0; i < anzahl; i++) v.farbe(i, col(w.farben[i % w.farben.length]!));
  const ev = ereignis(b, nr, () => undefined, (s) => {
    const rest = RUMMEL.dauer - s, k = Math.max(0.01, weich(0, 1.2, s) * (1 - weich(2.6, 0, rest)));
    const q2 = new Quaternion(), ax = new Vector3(1, 0, 0);
    for (let i = 0; i < anzahl; i++) {
      const r = (14 + i * 11) * (1 + 0.08 * RUMMEL.schlag) * k;
      P.set(w.cx, w.y0 + 6 + i * 6.5 + Math.sin(s * 1.3 + i) * 2.5, w.cz);
      Q.setFromAxisAngle(E, s * (0.25 + i * 0.1) * (i % 2 ? 1 : -1));
      q2.setFromAxisAngle(ax, 0.22 * Math.sin(s * 0.9 + i * 1.4));
      Q.multiply(q2);
      M.compose(P, Q, new Vector3(r, r, r));
      v.netz.setMatrixAt(i, M);
    }
    v.netz.count = anzahl;
    v.fertig();
  });
  ev.add(g);
}

const sternForm = (f: Form): void => {
  f.kugel(0, 0, 0, 0.9, 0.9, 0.9, '#ffffff', 1.3, 8, 10);
  for (const [x, y, z] of [[2.2, 0, 0], [-2.2, 0, 0], [0, 2.2, 0], [0, -2.2, 0], [0, 0, 2.2], [0, 0, -2.2]] as const) {
    f.rohr([[0, 0, 0, 0.5], [x, y, z, 0.06]], '#ffffff', 1.2, { n: 3, m: 6 });
  }
};
const kronenForm = (f: Form): void => {
  f.lage(0, 0, 0, Math.PI / 2).reif(0, 0, 0, 1.8, 0.34, '#ffffff', 1.0, 20, 7).lage();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    f.rohr([[Math.cos(a) * 1.8, 0.2, Math.sin(a) * 1.8, 0.3], [Math.cos(a) * 1.9, 1.9, Math.sin(a) * 1.9, 0.06]], '#ffffff', 1.1, { n: 3, m: 6 });
  }
};
const notenForm = (f: Form): void => {
  f.kugel(-0.7, -1.1, 0, 0.85, 0.68, 0.55, '#ffffff', 1.1, 8, 10);
  f.rohr([[0, -1.0, 0, 0.22], [0, 2.1, 0, 0.22]], '#ffffff', 1.1, { n: 3, m: 7 });
  f.rohr([[0, 2.1, 0, 0.28], [1.4, 1.5, 0, 0.24], [1.6, 0.4, 0, 0.1]], '#ffffff', 1.2, { n: 4, m: 6 });
};
const blitzForm = (f: Form): void => {
  f.rohr([[0, 2.4, 0, 0.26], [0.8, 0.5, 0, 0.34], [-0.6, 0.3, 0, 0.34], [0.2, -2.2, 0, 0.14]], '#ffffff', 1.4, { n: 5, m: 6 });
};
const donutForm = (f: Form): void => {
  f.reif(0, 0, 0, 1.8, 0.72, '#ffffff', 0.85, 22, 10);
};
const ballForm = (f: Form): void => {
  f.kugel(0, 0, 0, 1.9, 1.9, 1.9, '#ffffff', 0.9, 12, 16);
};

export function spektakelKronenturm(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 84, cz: 190, y0: 66, r: 85, farben: ['#ffd86a', '#8ff4ea', '#ff9fc4', '#fff3d6'] };
  schwarm(b, 0, w, 28, sternForm, 'regen');
  himmelsRinge(b, 0, { ...w, y0: 76 }, 4);
  schwarm(b, 1, w, 16, kronenForm, 'orbit');
  himmelsRinge(b, 1, { ...w, y0: 72, farben: ['#ffc83f', '#fff3c9', '#8ff4ea'] }, 5);
}

export function spektakelOper(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 112, cz: 130, y0: 26, r: 78, farben: ['#ffc24d', '#ff4d79', '#35d6d0', '#fff0d2'] };
  schwarm(b, 0, w, 30, notenForm, 'orbit');
  himmelsRinge(b, 0, { ...w, y0: 34 }, 5);
  schwarm(b, 1, w, 24, sternForm, 'fontaene');
  himmelsRinge(b, 1, { ...w, y0: 30, farben: ['#ff4268', '#ffd25a', '#ffffff'] }, 5);
}

export function spektakelWestside(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 84, cz: 84, y0: 38, r: 66, farben: ['#ffc215', '#2ff9fb', '#ff4688', '#fff0c4'] };
  schwarm(b, 0, w, 28, blitzForm, 'orbit');
  himmelsRinge(b, 0, { ...w, y0: 42 }, 5);
  schwarm(b, 1, w, 26, sternForm, 'regen');
  himmelsRinge(b, 1, { ...w, y0: 46, farben: ['#2ff9fb', '#ff4688', '#ffc215'] }, 5);
}

export function spektakelStahlwerk(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 76, cz: 60, y0: 14, r: 58, farben: ['#ff6a1e', '#ffd873', '#ff3d2e', '#65e4ff'] };
  schwarm(b, 0, w, 30, ballForm, 'fontaene');
  himmelsRinge(b, 0, { ...w, y0: 16 }, 4);
  schwarm(b, 1, w, 28, blitzForm, 'orbit');
  himmelsRinge(b, 1, { ...w, y0: 18, farben: ['#65e4ff', '#ffd873', '#ff6a1e'] }, 4);
}

export function spektakelGalleria(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 64, cz: 50, y0: 14, r: 48, farben: ['#ff4d9d', '#4fe3c1', '#ffd04a', '#fff0d6'] };
  schwarm(b, 0, w, 24, donutForm, 'regen');
  himmelsRinge(b, 0, { ...w, y0: 16 }, 4);
  schwarm(b, 1, w, 26, sternForm, 'orbit');
  himmelsRinge(b, 1, { ...w, y0: 18, farben: ['#ff4d9d', '#ffd04a', '#4fe3c1'] }, 5);
}

export function spektakelNorthside(b: Buehne, _built: BuiltLevel): void {
  const w: RingWelt = { cx: 40, cz: 32, y0: 14, r: 34, farben: ['#ff4f93', '#35d6d0', '#ffc93c', '#fff6ea'] };
  schwarm(b, 0, w, 24, donutForm, 'orbit');
  himmelsRinge(b, 0, { ...w, y0: 16 }, 4);
  schwarm(b, 1, w, 26, ballForm, 'fontaene');
  himmelsRinge(b, 1, { ...w, y0: 18, farben: ['#35d6d0', '#ff4f93', '#ffc93c'] }, 4);
}
