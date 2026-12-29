import type { InputFrame, Vec3 } from '../../../core/types';
import { TUNING as T } from '../../../core/tuning';
import { Etappe, KEINE_SCHIENEN, weil, type Ergebnis, type Spielart, type Takt } from '../baukasten';
import { abstand } from '../oper/raum';
import { daten, type Spiel } from './daten';

const ort = (x: number, z: number, y = 0) => ({ x, y, z });
function anfang(art: Spiel) {
  const [, , , , , , , , , x, z, dx, dz, y] = daten.find((d) => d[1] === art)!;
  return {
    art,
    pos: ort(x, z, y),
    dir: ort(dx, dz),
    blick: ort(dx, dz),
    s: x as number,
    q: z as number,
    n: 0,
    zeit: 0,
    hilfe: 1,
    luft: false,
    griff: false,
    los: false,
    pop: -10,
    treffer: -10,
    ton: -10,
    weg: false,
    wache: ort(26, 49),
    spur: [] as Vec3[],
    seite: 0,
    folge: [] as number[],
    start: -1,
    landung: -1,
    kette: [] as number[],
    flug: -1,
    abwurf: ort(0, 0),
    motiv: ort(0, 0),
    hund: ort(36, 56),
    zug: false,
    merken: false,
    quer: 0,
  };
}
export type Stand = ReturnType<typeof anfang>;
const spritzer = [
  [43, 49, 0, 4],
  [59, 41, 1, 1],
  [62, 21, 2, 0],
  [59, 11, 1, 1],
  [16, 11, 0, 1],
  [14, 38, 3, 0],
  [36, 56, 1, 3],
];
const fotos = [
  [48, 76],
  [25, 71],
  [16, 52],
  [29, 29],
  [51, 26],
  [77, 27],
  [106, 31],
  [112, 57],
  [94, 72],
  [68, 77],
];
export const pegel = (l: Stand) => 1.1 + Math.min(4.5, l.zeit * 0.135);
export function tier(i: number, l: Stand) {
  const a = (i * Math.PI) / 4;
  return ort(40 + 12 * Math.sin(a), 28 + 12 * Math.cos(a), pegel(l));
}
export function puppe(i: number, q = 0) {
  // Offener Auslauf vor dem Startplatz. Die erste Puppe steht für sich.
  const schritt = i > 60 ? 60 + (i - 60) * 0.63 : i === 0 ? 0 : i + Math.max(0, 1.1 - i * 0.1);
  const a = (schritt * Math.PI) / 40;
  return ort(64 - (23 + q) * Math.sin(a), 50 + (22 + q) * Math.cos(a));
}
export function kran(n: number) {
  const d = n % 2 ? -1 : 1;
  return { d, x: d > 0 ? 32 : 120, ende: d > 0 ? 120 : 32, z: [60, 69, 53][n] ?? 53 };
}
export function magnet(l: Stand) {
  const { d, x, z } = kran(l.n);
  const s = l.start < 0 ? 0 : Math.min(78, (l.zeit - l.start) * 10);
  return ort(x + s * d, z + l.quer, 6.6 * Math.min(1, s / 16));
}
// Die zweite Schraube liegt frei. Bei 99/43 stand die Rampe der Halle davor.
export const schrauben = [ort(46, 60), ort(102, 78), ort(66, 87)];
export const huette = [ort(82, 60), ort(122, 73), ort(26, 91)];
export function ziele(l: Stand): Vec3[] {
  const { art, n } = l;
  if (art === 'wache') {
    if (!n) return [l.wache];
    const [x, z, a, b] = spritzer[Math.min(6, n - 1)];
    return [-1, 1].map((k) => ort(x + k * a, z + k * b));
  }
  if (art === 'ente') {
    if (!l.seite) return [tier(1, l), tier(-1, l)];
    return [tier(l.seite * (n + 1), l)];
  }
  if (art === 'foto') {
    const [x, z] = fotos[Math.min(9, n / 3)];
    const v = 1.6 * Math.sin(l.zeit * 1.7 + n);
    return l.seite ? [ort(64 + l.seite * (x - 64) + v, z + v)] : [ort(x + v, z + v), ort(128 - x + v, z + v)];
  }
  if (art === 'domino') {
    if (!l.kette.length) return [puppe(0)];
    const i = l.kette.length * 20;
    return [puppe(i, -3.6), puppe(i, 3.6)];
  }
  if (art === 'hund') return [n % 2 ? l.hund : schrauben[Math.min(2, n / 2)]];
  const { x, z, ende } = kran(n);
  return l.start < 0 ? [ort(x, z)] : [ort(ende, z - 4), ort(ende, z + 4)];
}
/** So lange braucht die Welle bis zum nächsten Blitz. */
const FRIST = 9;
export function fall(l: Stand, i: number) {
  const ab = l.kette[Math.floor(i / 20)];
  return ab === undefined ? -10 : (l.zeit - ab) / l.hilfe - (i % 20) * 0.4;
}
function folge(von: ReturnType<typeof ort>, nach: Vec3, weg: number) {
  const f = Math.min(1, weg / Math.max(0.001, abstand(von, nach)));
  von.x += (nach.x - von.x) * f;
  von.z += (nach.z - von.z) * f;
}
/** Springen lohnt nur, solange der Rahmen noch vor ihm liegt und die Fahrt hineinführt. */
const voraus = (l: Stand): boolean =>
  ziele(l).some((a) => {
    const x = a.x - l.pos.x, z = a.z - l.pos.z, d = Math.hypot(x, z);
    return d < (l.art === 'ente' ? 7.3 : 7) && x * l.dir.x + z * l.dir.z > 0.6 && Math.abs(x * l.dir.z - z * l.dir.x) < 2.2;
  });
function spielen(l: Stand, t: Takt): Ergebnis {
  const { pos: p, zeit, n, hilfe: h } = l;
  const z = ziele(l),
    i = z.findIndex((a) => abstand(a, p) < (l.art === 'domino' ? 3.15 : l.art === 'ente' ? 4 : 3) * h),
    d = abstand(z[0], p);
  switch (l.art) {
    case 'wache':
      if (!n) {
        l.wache.x = Math.min(32, 26 + zeit * 1.35);
        if (i >= 0) l.n++;
        else if (p.x > 37) return weil('Am Rettungsring vorbeigefahren! Fahr mitten durch.');
      } else {
        // Die Wache folgt der tatsächlichen Spur um das Becken, auch bei einer Abkürzung.
        if (!l.spur.length || abstand(l.spur.at(-1)!, p) > 0.38) l.spur.push({ ...p, y: 0 });
        if (l.spur.length > 10) l.wache = { ...l.spur.shift()! };
        if (zeit - l.start > 2.3) {
          folge(l.wache, l.spur[0], (t.dt * (2.85 + n * 0.09)) / h);
          if (l.spur.length > 1 && abstand(l.spur[0], l.wache) < 0.1) l.spur.shift();
          if (l.spur.length < 4 && abstand(p, l.wache) < 1.25) return weil('Der Bademeister hat dich erwischt! Halte die Leertaste für Tempo.');
        }
        if (i >= 0) {
          l.n++;
          l.folge.push(i);
          if (i === 1) l.weg = true;
        }
      }
      if (n === 0 && l.n) l.start = zeit;
      break;
    case 'ente':
      if (p.y < pegel(l) - 0.43) return weil('Ins Wasser gefallen! Spring am Rand zum leuchtenden Schwimmtier.');
      if (!l.luft && l.pop > l.treffer && l.pop > 0 && i >= 0 && Math.abs(p.y - pegel(l)) < 0.2) {
        if (!l.seite) l.seite = i === 0 ? 1 : -1;
        l.weg = l.seite < 0;
        l.n++;
      }
      break;
    case 'foto':
      if (l.luft && l.pop > l.treffer && l.pop > 0 && p.y > 0.54 && i >= 0) {
        if (!l.seite) l.seite = i === 0 ? 1 : -1;
        l.motiv = { ...z[i] };
        l.n += 3;
        l.abwurf = { ...p };
        l.weg = l.seite < 0;
        l.start = -1;
      } else if (voraus(l)) l.start = zeit;
      break;
    case 'domino': {
      if (!l.kette.length) {
        if (i >= 0) {
          l.kette.push(zeit);
          l.ton = zeit;
        }
        break;
      }
      const j = l.kette.length - 1,
        seit = zeit - l.kette[j];
      const kippt = l.kette.reduce((sum, ab) => sum + Math.min(20, 1 + Math.floor((zeit - ab) / (0.4 * h))), 0);
      if (kippt > l.n) {
        l.ton = zeit;
        l.n = kippt;
      }
      if (i >= 0 && seit > 2 && l.landung < 0) {
        l.weg ||= i === 1;
        l.folge.push(i);
        if (j === 3) l.landung = zeit;
        else l.kette.push(zeit);
        l.treffer = zeit;
      }
      if (l.landung >= 0) {
        if (fall(l, 79) >= 0.37) return 'ziel';
      } else if (seit > FRIST * h) return weil('Zu spät am Blitz! Sei schneller als die fallenden Puppen.');
      break;
    }
    case 'hund': {
      const r = Math.floor(n / 2);
      if (l.flug >= 0) {
        if (zeit - l.flug > 0.68) {
          l.flug = -1;
          l.n++;
        }
      } else if (n % 2) {
        if (d < 3.4 * h) {
          l.flug = l.ton = zeit;
          l.abwurf = { ...p };
        }
      } else {
        folge(l.hund, huette[r], t.dt * 8);
        if (d < 3.4 * h) l.n++;
      }
      break;
    }
    case 'magnet': {
      const k = kran(n);
      if (l.start < 0) {
        if (l.griff && i >= 0 && !l.luft) {
          l.start = l.ton = zeit;
          l.zug = true;
          l.quer = 0;
        } else if ((p.x - k.x) * k.d > 6) return weil('Am Magneten vorbei! Halte V im leuchtenden Kreis.');
      } else if (l.zug) {
        // Ganz am Ende lässt der Kran von allein los.
        if (zeit - l.start > 7.4) l.los = true;
      } else if (!l.luft && zeit - l.flug > 0.1) {
        if (Math.min(...z.map((a) => abstand(a, p))) > 6.4 * h) return weil('Zu früh losgelassen! Halte V, bis du beim Auto bist.');
        l.weg ||= p.z > k.z;
        l.folge.push(p.z > k.z ? 1 : 0);
        l.n++;
        l.start = -1;
        l.los = false;
        l.quer = 0;
      }
      break;
    }
  }
  return 'weiter';
}
export class Platz implements Spielart {
  readonly art: Spiel;
  readonly info;
  l: Stand;
  unfall?: Stand;
  private punkt: Etappe<Stand>;
  constructor(art: Spiel) {
    this.art = art;
    this.info = daten.find((d) => d[1] === art)!;
    this.l = anfang(art);
    this.punkt = new Etappe(this.l);
  }
  get start() {
    const { pos, dir } = this.punkt.ort;
    return { pos: { ...pos, y: pos.y + 0.05 }, dir };
  }
  get halt() {
    return this.l.n;
  }
  get anteil() {
    return this.halt / this.info[5];
  }
  get punktZeit() {
    return this.punkt.zeit;
  }
  get symbol() {
    return this.info[8];
  }
  get fehler() {
    return this.info[4];
  }
  /** Nur die Puppen haben eine eigene Uhr: bis zum nächsten Blitz. */
  get frist(): number | undefined {
    const l = this.l;
    return l.art === 'domino' && l.kette.length && l.landung < 0 ? FRIST * l.hilfe - (l.zeit - l.kette.at(-1)!) : undefined;
  }
  get anzeige() {
    if (this.art === 'hund') return Math.floor((this.unfall ?? this.l).n / 2) + ' / 3';
    return (this.unfall ?? this.l).n + ' / ' + this.info[5];
  }
  get ziel() {
    return this.unfall ? undefined : ziele(this.l).sort((a, b) => abstand(this.l.pos, a) - abstand(this.l.pos, b))[0];
  }
  /** Der nächste Handgriff, für Vorführung und Signal. */
  get tipp() {
    if (this.unfall) return 'Gleich geht es weiter.';
    const l = this.l,
      nah = Math.min(...ziele(l).map((a) => abstand(a, l.pos))) < 7,
      davor = voraus(l);
    switch (l.art) {
      case 'wache':
        return l.n ? 'Fahr durch eine der beiden Fontänen.' : 'Fahr durch den Rettungsring.';
      case 'ente':
        return davor ? 'Spring auf das leuchtende Schwimmtier.' : 'Roll zum Rand. Du drehst dich von selbst zum nächsten Schwimmtier.';
      case 'foto':
        if (davor) return 'Spring in den Fotorahmen.';
        return l.start >= 0 && l.zeit - l.start < 2.5 ? 'Daneben! Dreh um und fahr mitten hinein.' : 'Fahr zum leuchtenden Fotorahmen.';
      case 'domino':
        return l.kette.length ? 'Fahr schneller als die Puppen zum nächsten Blitz.' : 'Fahr die erste Puppe um.';
      case 'hund':
        return l.n % 2 ? 'Bring die Schraube zum Hund.' : 'Hol die leuchtende Schraube.';
      case 'magnet':
        if (l.zug) return l.zeit - l.start > 6.4 ? 'Lass V jetzt los!' : 'Lenk mit ← und → über ein Auto.';
        return nah ? 'Halte V unter dem Magneten.' : 'Fahr zum leuchtenden Kreis.';
    }
  }
  /** Keine der sechs Aufgaben braucht eine Schiene. */
  readonly schienenwahl = KEINE_SCHIENEN;
  reset(ganz: boolean) {
    if (ganz) {
      this.punkt.merke(anfang(this.art));
      this.unfall = undefined;
    }
    this.l = this.punkt.laden();
  }
  readonly ohneSchwung = true;
  readonly ohneManual = true;
  get schwerkraft() {
    return this.art === 'ente' ? 0.8 : 1;
  }
  boden(p: Vec3) {
    const l = this.l;
    if (l.art === 'ente') {
      for (let j = 0; j < 8; j++) if (abstand(p, tier(j, l)) < 4.22) return { id: 'Floß' + j, y: pegel(l) };
    }
    return null;
  }
  eingabe(f: InputFrame) {
    this.l.griff = f.held.grind;
  }
  tragen(f: InputFrame) {
    const l = this.l;
    if (!l.zug) return null;
    const { d } = kran(l.n);
    l.quer = Math.max(-4, Math.min(4, l.quer + d * (f.dir.includes('L') ? -1 : f.dir.includes('R') ? 1 : 0) * 0.05));
    if (!l.griff || l.los) {
      l.zug = false;
      l.flug = l.ton = l.zeit;
    }
    return { pos: magnet(l), dir: ort(d, 0), tempo: 18, sprung: !l.zug };
  }
  zug(p: Vec3, dir: Vec3, speed: number, f: InputFrame) {
    if (this.art === 'ente' && !this.l.luft && !/[LR]/.test(f.dir)) {
      // Er dreht sich selbst zum nächsten Schwimmtier. Zu lernen ist hier nur der Absprung.
      const ab = ziele(this.l).map((a) => {
        const w = Math.atan2(a.z - p.z, a.x - p.x) - Math.atan2(dir.z, dir.x);
        return Math.atan2(Math.sin(w), Math.cos(w));
      });
      const soll = ab.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)), max = T.PLATZ_DREH / T.SIM_HZ, w = Math.max(-max, Math.min(max, soll));
      dir = { x: dir.x * Math.cos(w) - dir.z * Math.sin(w), y: dir.y, z: dir.x * Math.sin(w) + dir.z * Math.cos(w) };
    }
    const max = { wache: 5.7, ente: this.l.zeit - this.punkt.zeit < 0.9 ? 2 : 5, foto: 6.9, domino: 5.25, hund: 5.85, magnet: 8 }[this.art];
    return { dir, tempo: Math.min(speed, max) };
  }
  schritt(t: Takt): Ergebnis {
    this.unfall = undefined;
    const k = t.bild.skater,
      l = this.l,
      vor = l.n,
      phase = l.kette.length;
    l.zeit = t.zeit;
    l.hilfe = t.fang;
    l.pos = { ...k.pos };
    l.dir = { ...k.forward };
    l.s = k.pos.x;
    l.q = k.pos.z;
    l.luft = k.state === 'Air';
    if (t.events.some((e) => e.type === 'pop')) l.pop = l.zeit;
    const a = Math.atan2(l.blick.z, l.blick.x),
      b = Math.atan2(k.vel.z, k.vel.x) - a;
    if (k.speed > 0.2 && !l.luft) {
      const u = a + Math.atan2(Math.sin(b), Math.cos(b)) * t.dt * 9;
      l.blick = ort(Math.cos(u), Math.sin(u));
    }
    const ergebnis = spielen(l, t);
    if (ergebnis !== 'weiter') return ergebnis;
    if (l.art !== 'domino' && vor !== l.n) {
      l.treffer = l.zeit;
      if (l.n >= this.info[5]) return 'ziel';
    }
    if (
      l.art === 'domino'
        ? l.kette.length > phase && phase > 0
        : l.n > this.punkt.ort.n && l.n % { wache: 2, ente: 4, foto: 9, hund: 2, magnet: 1 }[l.art] === 0 && !l.zug
    )
      l.merken = true;
    // Mitten im Sprung wird erst nach der Landung gesichert, sonst startet der nächste Versuch im Fallen.
    if (l.merken && !l.luft) {
      l.merken = false;
      const p = structuredClone(l);
      const [nach] = ziele(l);
      if (l.art === 'ente' && nach) {
        const d = abstand(nach, l.pos);
        p.dir = p.blick = ort((nach.x - l.pos.x) / d, (nach.z - l.pos.z) / d);
      }
      this.punkt.merke(p);
    }
    return 'weiter';
  }
}
