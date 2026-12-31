/**
 * src/look/weit/spektakel/laternenbucht.ts: Das große Lichterfest. Der rote Festdrache löst sich von seiner Leine und schlängelt sich über
 * Altstadt und Kanal, unter ihm steigen hundertfünfzig Laternen aus allen Gassen auf.
 */
import { Color, Euler, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { drachenkopf, SEIDE } from '../../ortBauViet';
import { at } from '../../tropenBau';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { TAU, Vielfach, weich, wuerfel } from '../eigenheit/basis';
import { ereignis } from './arroyo';

export function spektakelLaternenbucht(b: Buehne, _built: BuiltLevel): void {
  for (const nr of [0, 1] as const) lichterfest(b, nr);
}

function lichterfest(b: Buehne, nr: 0 | 1): void {
  const N = 58, M = 150, P = new Vector3(), A = new Vector3(), B = new Vector3(), Q = new Quaternion(), E = new Euler();
  /** Bahn des Drachen: eine liegende Acht über Platz, Kanal und Teich, dabei auf und ab wie ein Tuch im Wind. */
  const bahn = (q: number, o: Vector3): Vector3 => o.set(68 + 50 * Math.sin(q), 25 + 5 * Math.sin(q * 3.1) + 2 * Math.sin(q * 7), 64 + 38 * Math.sin(q * 2));
  const ev = ereignis(b, nr, () => undefined, (s) => {
    const rest = RUMMEL.dauer - s, da = weich(0, 2.6, s) * (1 - weich(3, 0, rest)), q0 = s * 0.3 - 0.6, tief = (1 - da) * 46;
    for (let i = 0; i < N; i++) {
      const q = q0 - i * 0.0195; bahn(q, P); bahn(q + 0.012, A).sub(P); P.y += tief;
      const l = Math.hypot(A.x, A.z), r = Math.min(1, 0.55 + i * 0.05) * Math.min(1, (N - i) * 0.055 + 0.12) * (1 + 0.05 * RUMMEL.schlag);
      v.setze(i, P, Q.setFromEuler(E.set(-Math.atan2(A.y, l), Math.atan2(A.x, A.z), 0.2 * Math.sin(q * 9), 'YXZ')), Math.max(0.001, r * da));
    }
    v.fertig();
    bahn(q0 + 0.03, P); bahn(q0 + 0.045, B).sub(P); P.y += tief; kopf.position.copy(P); kopf.scale.setScalar(Math.max(0.001, da));
    kopf.rotation.set(-Math.atan2(B.y, Math.hypot(B.x, B.z)) + 0.1 * Math.sin(s * 3), Math.atan2(B.x, B.z), 0, 'YXZ');
    for (let i = 0; i < M; i++) {
      const start = 0.4 + 9 * wuerfel(i, 2), h = (s - start) * (1.9 + 1.1 * wuerfel(i, 3)), g = weich(0, 1.6, h) * (1 - weich(46, 60, h)) * weich(0, 2.2, rest);
      if (h <= 0 || g <= 0) { w.weg(i); continue; }
      P.set(4 + 128 * wuerfel(i) + 1.4 * Math.sin(s * 0.5 + i) - h * 0.2, 0.6 + h, 12 + 108 * wuerfel(i, 1) + 1.4 * Math.cos(s * 0.4 + i));
      w.setze(i, P, Q.setFromEuler(E.set(0.08 * Math.sin(s + i), i, 0.08 * Math.cos(s * 0.9 + i))), g * (0.9 + 0.12 * RUMMEL.schlag));
    }
    w.fertig();
  });
  // Ein Ring des Körpers: rote Schuppen, goldener Kamm, heller Bauch; 1,5 m lang, damit die Ringe ineinandergreifen
  const v = new Vielfach(ev, N, (f) => {
    f.kugel(0, 0, 0, 1.15, 1.15, 1.25, (u, w_) => (u > 0.68 ? '#ffd98a' : Math.floor(w_ * 14 + u * 6) % 2 ? '#e8402a' : '#c22a1e'), 0.5, 10, 20).lage(0, 0, 0.2).reif(0, 0, 0, 1.13, 0.1, '#ffc23a', 0.8, 26, 6).lage();
    f.rohr([[0, 1.0, 0.2, 0.3, 0.08], [0, 1.7, -0.2, 0.2, 0.06], [0, 2.1, -0.75, 0.03]], '#ffc23a', 0.8, { n: 7, m: 7 }); for (const e of [-1, 1]) f.rohr([[e * 0.95, -0.35, 0, 0.2, 0.06], [e * 1.7, -0.6, -0.5, 0.14, 0.04], [e * 2.1, -0.5, -1.1, 0.02]], '#ff8a3a', 0.6, { n: 6, m: 6 });
  }, 0.4), kopf = b.stueck((k) => drachenkopf(k, at(0, 0, 0, 0), 1.75, '#d8351f', '#ffc23a', true), ev);
  const w = new Vielfach(ev, M, (f) => { f.rohr([[0, 0, 0, 0.36], [0, 0.35, 0, 0.5], [0, 0.95, 0, 0.52], [0, 1.3, 0, 0.24]], '#ffffff', (u) => 1.1 - 0.45 * u, { n: 5, m: 8 }); }, 0.8);
  for (let i = 0; i < M; i++) w.farbe(i, new Color(SEIDE[Math.floor(wuerfel(i, 7) * SEIDE.length)]!));
  ev.visible = false; void TAU;
}
