import type { InputFrame, Vec3 } from '../../../core/types';
import { TUNING as T } from '../../../core/tuning';
import { weil, type Takt, type Ergebnis } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from './raum';

export const winden = [
  { x: 128, z: 129, y: 7.6, art: 'sprung' },
  { x: 37.5, z: 93, y: 7.2, art: 'wand' },
  { x: 84, z: 81, y: 6.4, art: 'grind' },
  { x: 160, z: 81, y: 6.2, art: 'hand' },
] as const;
export const haken = { x: 144, y: 28.1, z: 111 },
  loge = { x: 172, y: 20, z: 111 };
export function aufzug() {
  return {
    offen: [] as number[],
    winkel: 0,
    omega: 0,
    impuls: 0,
    gedrueckt: 0,
    stand: 0,
    ein: 0,
    los: 0,
    zuletzt: -10,
    fehler: -10,
  };
}
export function kron(l: Stand): Vec3 {
  const a = l.pendel.winkel;
  const sinkt = Math.min(1, Math.max(0, (l.zeit - l.pendel.ein) * 0.72));
  const hoch = l.n < 4 ? 12 - 1.6 * l.n : l.n === 4 ? 7 * (1 - sinkt) : 0;
  return { x: haken.x + 22 * Math.sin(a), z: haken.z, y: haken.y - 22 * Math.cos(a) + hoch };
}
export function naechsteWinde(l: Stand) {
  let j = -1;
  for (const [i, w] of winden.entries())
    if (!l.pendel.offen.includes(i) && (j < 0 || abstand(w, l.pos) < abstand(winden[j], l.pos))) j = i;
  return j;
}
export function lichtTipp(l: Stand) {
  if (l.n >= 5) return l.n > 5 || (l.pendel.winkel > 0.8 && l.pendel.omega > 0) ? 'Spring jetzt zur Fahne!' : 'Warte, bis der Leuchter rechts oben ist.';
  return l.n === 4 ? 'Spring auf den Leuchter.' : 'Fahr durch die leuchtende Winde.';
}
export function traeger(l: Stand, f: InputFrame) {
  if (l.n !== 5) return null;
  const a = l.pendel.winkel;
  const richtung = f.dir.includes('L') ? -1 : f.dir.includes('R') ? 1 : 0;
  l.pendel.impuls = richtung !== l.pendel.gedrueckt ? richtung : 0;
  l.pendel.gedrueckt = richtung;
  const sprung = f.released.includes('ollie');
  const pos = kron(l);
  if (sprung) {
    l.pendel.los = l.zeit;
    l.n = 6;
  }
  // Die federnde Aufhängung gibt beim Absprung einen Teil ihrer Spannung frei.
  return { pos, dir: { x: 1, y: 0, z: 0 }, tempo: sprung ? Math.max(7, 11 + 8 * Math.cos(a) * l.pendel.omega) : 0, sprung };
}
export function schaukel(l: Stand, t: Takt): Ergebnis {
  const p = l.pendel,
    k = t.bild.skater;
  if (l.n < 4) {
    for (const [i, w] of winden.entries()) {
      if (p.offen.includes(i) || abstand(k.pos, w) > (i === 1 ? 6 : T.OP_WINDE) * t.fang || Math.abs(k.pos.y - w.y) > 3)
        continue;
      p.offen.push(i);
      if (k.state === 'Grind') l.weg = true;
      l.n++;
      l.treffer = t.zeit;
      if (l.n === 4) p.ein = t.zeit;
    }
  } else if (l.n === 4) {
    if (k.surface?.surfaceId === 'O-Leuchter' && k.state !== 'Air') {
      l.n++;
      l.treffer = t.zeit;
      p.omega = l.weg ? 1.27 : 0.58;
      p.stand = t.zeit;
    }
  } else if (l.n === 5) {
    const alt = p.winkel;
    p.omega -= t.dt * (T.OP_PENDEL * Math.sin(alt) + 0.024 * p.omega);
    p.winkel += p.omega * t.dt;
    // Bei jedem Durchgang holt der Leuchter selbst Schwung. Der Spieler wählt nur den Absprung.
    if (p.winkel * alt <= 0 && t.zeit - p.zuletzt > 1.05) {
      p.omega = Math.sign(p.omega) * Math.min(1.91, Math.abs(p.omega) + T.OP_PUMP);
      l.treffer = p.zuletzt = t.zeit;
    }
    if (Math.abs(p.winkel) > 1.19) {
      p.omega = 0;
      p.winkel = Math.sign(p.winkel) * 1.19;
    }
    if (Math.abs(p.winkel) < 0.004 && Math.abs(p.omega) < 0.02) p.omega = 0.14;
  } else {
    if (k.pos.y < 18 || t.zeit - p.los > 1.3) return weil('Fahne verpasst! Spring erst, wenn der Leuchter rechts oben ist.');
    if (k.surface?.surfaceId === 'O-Loge12' && abstand(k.pos, loge) < 8 * t.fang) {
      l.n++;
      return 'ziel';
    }
  }
  return 'weiter';
}
