/**
 * src/turnier/wand.ts: der Turnierbaum als besprühte Mauer. Malt nur die Farbe, die Mauer selbst ist ein Bild darunter (public/turnier/wand.webp).
 * Der Spieler steht immer unten rechts, in Kreide; mit jeder Stufe Bekanntheit wird sein Platz größer und schöner.
 */
import { createRng, type Rng } from '../core/rng';
import { t as sag, zahl } from '../core/sprache';
import { mapInfo } from '../data/maps';
import { tabelle, type Duell, type Turnier } from './baum';
import { CREWS, FAHRER, fahrer, REGEL_NAMEN, SPIELER } from './fahrer';

export const WAND_B = 2048, WAND_H = 1152;
const KREIDE = '#eef0ec', ROT = '#ff3b2f', GOLD = '#ffd21c';
const SCHRIFT = "'Anton', Impact, sans-serif";
type Bilder = ReadonlyMap<string, HTMLImageElement>;
let bilder: Promise<Bilder> | null = null;
export function ladeBilder(): Promise<Bilder> {
  bilder ??= (async () => {
    const namen = [...new Set(FAHRER.flatMap((f) => f.bild ?? []))], m = new Map<string, HTMLImageElement>();
    await Promise.all(namen.map(async (n) => {
      const b = new Image();
      b.src = new URL(`turnier/${n}.webp?v=1`, document.baseURI).href;
      try { await b.decode(); m.set(n, b); } catch { /* ohne Bild bleibt der Name */ }
    }));
    await document.fonts?.load(`40px ${SCHRIFT}`).catch(() => undefined);
    return m;
  })();
  return bilder;
}

/** Reihenfolge der Blätter von links oben nach rechts unten, mit dem Spieler ganz am Ende. Getauscht werden nur ganze Äste, die Paarungen bleiben. */
export function blaetter(erste: readonly Duell[]): string[] {
  let ids = erste.flatMap((d) => [d.a, d.b]);
  for (let n = ids.length; n > 1; n /= 2) {
    const i = ids.indexOf(SPIELER);
    if (i < 0) break;
    const a = Math.floor(i / n) * n, m = a + n / 2;
    if (i < m) ids = [...ids.slice(0, a), ...ids.slice(m, a + n), ...ids.slice(a, m), ...ids.slice(a + n)];
  }
  return ids;
}

class Maler {
  readonly x: CanvasRenderingContext2D;
  private readonly rng: Rng;
  private readonly bilder: Bilder;
  constructor(x: CanvasRenderingContext2D, rng: Rng, b: Bilder) { this.x = x; this.rng = rng; this.bilder = b; }

  /** Sprühdose: weicher Rand, harte Mitte, Spritzer und ein paar Läufer. */
  spruehe(text: string, x: number, y: number, px: number, farbe: string, o: { readonly mitte?: 'left' | 'center' | 'right'; readonly dreh?: number; readonly laeufer?: number; readonly rand?: string } = {}): number {
    const c = this.x, r = this.rng, al = o.mitte ?? 'center';
    c.save();
    c.translate(x, y);
    c.rotate(o.dreh ?? 0);
    c.font = `400 ${px}px ${SCHRIFT}`;
    c.textAlign = al;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const b = c.measureText(text).width, x0 = al === 'left' ? 0 : al === 'right' ? -b : -b / 2;
    c.strokeStyle = o.rand ?? 'rgba(12,12,16,0.85)';
    c.lineWidth = px * 0.17;
    c.strokeText(text, 0, 0);
    c.shadowColor = farbe;
    c.shadowBlur = px * 0.28;
    c.fillStyle = farbe;
    c.fillText(text, 0, 0);
    c.shadowBlur = 0;
    for (let i = 0; i < px * 0.7; i++) {
      c.globalAlpha = 0.15 + r.next() * 0.5;
      c.beginPath();
      c.arc(x0 + r.next() * b * 1.06 - b * 0.03, (r.next() - 0.5) * px * 1.5, 0.6 + r.next() * px * 0.022, 0, 7);
      c.fill();
    }
    c.globalAlpha = 0.9;
    for (let i = 0; i < (o.laeufer ?? 0); i++) { const q = x0 + (0.08 + r.next() * 0.84) * b, l = px * (0.35 + r.next() * 0.7), w = Math.max(2, px * 0.035); c.fillRect(q, px * 0.2, w, l); c.beginPath(); c.arc(q + w / 2, px * 0.2 + l, w * 0.8, 0, 7); c.fill(); }
    c.restore();
    return b;
  }

  /** Kreide: zwei leicht versetzte, bröselige Lagen. */
  kreide(text: string, x: number, y: number, px: number, mitte: 'left' | 'center' | 'right' = 'center', dreh = 0, farbe = KREIDE): void {
    const r = this.rng, blatt = document.createElement('canvas');
    blatt.width = Math.ceil(px * (text.length * 0.62 + 2)); blatt.height = Math.ceil(px * 1.8);
    const c = blatt.getContext('2d');
    if (!c) return;
    c.font = `400 ${px}px ${SCHRIFT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = c.strokeStyle = farbe;
    c.globalAlpha = 0.72;
    c.fillText(text, blatt.width / 2, blatt.height / 2);
    c.globalAlpha = 0.6;
    c.lineWidth = Math.max(1.5, px * 0.035);
    c.strokeText(text, blatt.width / 2 + px * 0.025, blatt.height / 2 - px * 0.02);
    const b = c.measureText(text).width;
    c.globalCompositeOperation = 'destination-out';
    // Kleine Zahlen bröseln weniger, sonst kann man sie nicht lesen.
    const krume = Math.min(1, Math.max(0.12, (px - 30) / 40));
    for (let i = 0; i < px * text.length * 5 * krume; i++) { c.globalAlpha = 0.25 + r.next() * 0.6; c.fillRect(r.next() * blatt.width, r.next() * blatt.height, 1 + r.next() * px * 0.035, 1 + r.next() * px * 0.02); }
    this.x.save();
    this.x.translate(x + (mitte === 'left' ? b / 2 : mitte === 'right' ? -b / 2 : 0), y);
    this.x.rotate(dreh);
    this.x.drawImage(blatt, -blatt.width / 2, -blatt.height / 2);
    this.x.restore();
  }

  strich(p: readonly (readonly [number, number])[], farbe: string, breit: number): void {
    const c = this.x;
    c.save();
    c.strokeStyle = farbe;
    c.lineCap = c.lineJoin = 'round';
    c.shadowColor = farbe;
    c.shadowBlur = breit * 1.4;
    c.lineWidth = breit;
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.restore();
  }

  kreuz(x: number, y: number, r: number): void {
    this.strich([[x - r, y - r * 0.8], [x + r, y + r * 0.8]], ROT, r * 0.13);
    this.strich([[x + r * 0.95, y - r * 0.85], [x - r * 0.9, y + r * 0.75]], ROT, r * 0.13);
  }

  krone(x: number, y: number, b: number, farbe = GOLD): void {
    const h = b * 0.62;
    this.strich([[x - b / 2, y + h / 2], [x - b / 2, y - h * 0.35], [x - b / 4, y + h * 0.08], [x, y - h / 2], [x + b / 4, y + h * 0.08], [x + b / 2, y - h * 0.35], [x + b / 2, y + h / 2], [x - b / 2, y + h / 2]], farbe, b * 0.07);
  }

  /** Ein Platz im Baum: Porträt oder gesprühter Name, beim Spieler Kreide. */
  platz(id: string, x: number, y: number, gross: number, status: number, raus: boolean): void {
    const f = fahrer(id), farbe = CREWS[f.crew].farbe, c = this.x, bild = f.bild ? this.bilder.get(f.bild) : undefined;
    c.save();
    if (raus) c.globalAlpha = 0.42;
    if (id === SPIELER) {
      const px = gross * [0.3, 0.38, 0.5, 0.62, 0.78][status]!;
      if (status >= 4) this.krone(x, y - px * 0.95, px * 0.9);
      if (status >= 2) this.spruehe('SUB', x, y, px, status >= 3 ? GOLD : '#ffffff', { laeufer: status, dreh: -0.04 }); else this.kreide('SUB', x, y, px, 'center', -0.05);
      if (status === 1) this.strich([[x - px * 0.8, y + px * 0.72], [x + px * 0.8, y + px * 0.66]], KREIDE, 4);
    } else if (bild) {
      c.drawImage(bild, x - gross / 2, y - gross * 0.56, gross, gross);
      this.spruehe(f.name.toUpperCase(), x, y + gross * 0.42, Math.max(26, gross * 0.19), farbe, { dreh: -0.03, laeufer: 1 });
    } else this.spruehe(f.name.toUpperCase(), x, y, Math.max(28, gross * 0.21), farbe, { dreh: (this.rng.next() - 0.5) * 0.1, laeufer: 1 });
    c.restore();
    if (raus) this.kreuz(x, y, gross * 0.36);
  }
}

function vorlauf(m: Maler, t: Turnier): void {
  const liste = tabelle(t), def = t.def.runden[0]!, gefahren = (t.quali[SPIELER]?.length ?? 0) > 0, halb = Math.ceil(liste.length / 2), schritt = Math.min(92, 740 / halb);
  liste.forEach((e, i) => {
    const f = fahrer(e.id), rechts = i >= halb ? 1 : 0, x = 210 + rechts * 860, y = 300 + (i % halb) * schritt, du = e.id === SPIELER, drin = i < def.weiter;
    if (gefahren) m.spruehe(String(i + 1), x, y, 44, drin ? GOLD : '#8d8f99', { mitte: 'right' });
    if (du) m.kreide('SUB', x + 40, y, 60, 'left', -0.03); else m.spruehe(f.name.toUpperCase(), x + 40, y, 46, CREWS[f.crew].farbe, { mitte: 'left' });
    if (gefahren) { if (du) m.kreide(zahl(e.punkte), x + 700, y, 50, 'right'); else m.spruehe(zahl(e.punkte), x + 700, y, 40, '#ffffff', { mitte: 'right' }); }
  });
  if (gefahren) {
    const y = 300 + ((def.weiter % halb) - 0.5) * schritt, x = def.weiter > halb ? 1010 : 150;
    if (def.weiter === halb) m.strich([[1010, 250], [1016, 250 + halb * schritt]], ROT, 9); else m.strich([[x, y], [x + 780, y - 6]], ROT, 9);
  }
}

export function maleWand(leinwand: HTMLCanvasElement, t: Turnier, status: number, b: Bilder): void {
  leinwand.width = WAND_B;
  leinwand.height = WAND_H;
  const c = leinwand.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, WAND_B, WAND_H);
  const m = new Maler(c, createRng(t.seed ^ 77), b);
  m.spruehe('ONE NIGHT', WAND_B / 2, 92, 118, ROT, { laeufer: 5, dreh: -0.02 });
  m.kreide(`${sag(mapInfo(t.def.karte).name)} · ${sag(REGEL_NAMEN[t.def.regel])}`, WAND_B / 2, 186, 40);
  if (t.nr === 0) { vorlauf(m, t); return; }

  const erste = t.def.runden.findIndex((r) => r.art === 'duell'), blatt = blaetter(t.duelle[erste] ?? []), ebenen: (string | null)[][] = [blatt];
  const duellVon = (nr: number, p: string | null, q: string | null): Duell | undefined => t.duelle[nr]?.find((d) => (d.a === p && d.b === q) || (d.a === q && d.b === p));
  for (let k = 0; ebenen[k]!.length > 1; k++) ebenen.push(Array.from({ length: ebenen[k]!.length / 2 }, (_, j) => duellVon(erste + k, ebenen[k]![j * 2]!, ebenen[k]![j * 2 + 1]!)?.sieger ?? null));
  const seiten = ebenen.length - 1, spalte = seiten === 3 ? [185, 520, 800] : [260, 700], oben = 215, hoch = 880;
  const ort = (k: number, j: number): [number, number] => {
    const n = ebenen[k]!.length / 2, r = j >= n, i = r ? j - n : j;
    return [r ? WAND_B - spalte[k]! : spalte[k]!, oben + (hoch / n) * (i + 0.5)];
  };
  // Erst alle Linien, dann die Köpfe darüber
  for (let k = 0; k < seiten; k++) ebenen[k]!.forEach((id, j) => {
    if (k === seiten - 1) return;
    const [x, y] = ort(k, j), [x2, y2] = ort(k + 1, Math.floor(j / 2)), mx = (x + x2) / 2 + (x2 > x ? 25 : -25), sieg = id !== null && ebenen[k + 1]![Math.floor(j / 2)] === id;
    m.strich([[x + (x2 > x ? 95 : -95), y], [mx, y], [mx, y2], [x2 + (x2 > x ? -70 : 70), y2]], sieg ? CREWS[fahrer(id!).crew].farbe : 'rgba(225,228,232,0.4)', sieg ? 11 : 6);
  });
  for (let k = 0; k < seiten; k++) ebenen[k]!.forEach((id, j) => {
    const [x, y] = ort(k, j), n = ebenen[k]!.length / 2, gross = Math.min(k === 0 ? (n >= 4 ? 172 : 300) : k === seiten - 1 ? 330 : 230, (hoch / n) * 0.95);
    if (id === null) { m.kreide('?', x, y, 90); return; }
    const gegen = ebenen[k]![j ^ 1] ?? null, d = duellVon(erste + k, id, gegen);
    m.platz(id, x, y, gross, status, d !== undefined && d.sieger !== null && d.sieger !== id);
    if (d && d.punkte.length) {
      const a = d.a === id, wert = d.punkte.length === 1 ? zahl(d.punkte[0]![a ? 0 : 1]) : String(d.siege[a ? 0 : 1]);
      m.kreide(wert, x, y + gross * (id === SPIELER ? 0.42 : fahrer(id).bild ? 0.66 : 0.32), k === seiten - 1 ? 54 : 38);
    }
  });
  if (t.sieger) {
    m.krone(WAND_B / 2, 272, 140);
    m.spruehe(fahrer(t.sieger).name.toUpperCase(), WAND_B / 2, 410, 108, t.sieger === SPIELER ? GOLD : CREWS[fahrer(t.sieger).crew].farbe, { laeufer: 6, dreh: -0.04 });
  } else m.spruehe('VS', WAND_B / 2, oben + hoch / 2, 120, '#ffffff', { laeufer: 3, dreh: -0.06 });
}
