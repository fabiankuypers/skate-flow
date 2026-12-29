/**
 * src/levels/kronenhimmel.ts: die Himmelswelt über dem Kronenturm. Acht schwebende Inseln, jede mit eigener Eigenschaft, verbunden durch
 * drei Rundgänge aus Schienen: Die Panoramarunde führt von Insel zu Insel, der Himmelsring liegt als Kette aus Schienen mit Lücken über
 * allem, der Sternenring kreist um die Sternwarte. Der Komet rast von ganz oben in einer Schraube bis in die Eingangshalle zurück.
 * Sprungfelder und Himmelstore bringen den Fahrer hinauf und quer hinüber. Zweck der Karte: oben bleiben.
 * In Missionen und Turnieren ruhen Eigenschaften, Sprungfelder und Tore. Der Luftraum der Windmission (z unter 90, y unter 80) bleibt frei.
 */
import { xzy } from '../core/math';
import type { RectXZ } from '../core/types';
import type { GapDef, InselDef, LauncherDef, Primitive, RailDef, TorDef } from './types';
import { leine, leinenGap, rampe, raumGap } from './weit/basis';

type P = readonly [number, number, number];
const H = 0.55;

export const INSELN = {
  wolke: { id: 'T-HWOLKE', name: 'Hüpfwolke', art: 'feder', x: 34, z: 272, r: 11, y: 56 },
  karussell: { id: 'T-HKARUSSELL', name: 'Karussell', art: 'karussell', x: 134, z: 272, r: 12, y: 56 },
  mond: { id: 'T-HMOND', name: 'Mondgarten', art: 'mond', x: 84, z: 222, r: 14, y: 62 },
  rakete: { id: 'T-HRAKETE', name: 'Raketenpipe', art: 'turbo', x: 30, z: 192, r: 17, y: 68 },
  wind: { id: 'T-HWIND', name: 'Windorgel', art: 'wind', x: 140, z: 192, r: 12, y: 68 },
  tresor: { id: 'T-HTRESOR', name: 'Goldtresor', art: 'gold', x: 134, z: 122, r: 11, y: 78 },
  spiegel: { id: 'T-HSPIEGEL', name: 'Spiegelsaal', art: 'riese', x: 34, z: 122, r: 12, y: 78 },
  warte: { id: 'T-HWARTE', name: 'Sternwarte', art: 'magnet', x: 84, z: 152, r: 13, y: 92 },
} as const satisfies Record<string, InselDef>;
const I = INSELN;

/** Runde Insel: Streifen quer zur z-Achse, außen ein kurzer Rand nach unten. */
const scheibe = ({ id, x, z, r, y }: InselDef): { id: string; profile: (readonly ReturnType<typeof xzy>[])[] } => ({
  id, profile: Array.from({ length: 25 }, (_, i) => { const a = 0.06 + ((Math.PI - 0.12) * i) / 24, w = r * Math.sin(a), q = z - r * Math.cos(a); return [xzy(x - w, q, y), xzy(x + w, q, y)]; }),
});
export const HIMMEL_BAHNEN = Object.values(I).filter((i) => i.id !== I.rakete.id).map(scheibe);

/** Die Raketenpipe ist eckig: zwei Rampen, die sich ansehen, an den Enden offen. */
export const PIPE: RectXZ = { x0: 16, x1: 44, z0: 177, z1: 207 };
export const HIMMEL_KOERPER: Primitive[] = [
  { kind: 'box', id: 'T-HRAKETE', rect: PIPE, y0: I.rakete.y - 1.2, height: 1.2, material: 'concrete' },
  rampe('T-HPW', 'east', PIPE.x0 + 5.2, [PIPE.z0 + 3, PIPE.z1 - 3], I.rakete.y, 3.2, 2), rampe('T-HPO', 'west', PIPE.x1 - 5.2, [PIPE.z0 + 3, PIPE.z1 - 3], I.rakete.y, 3.2, 2),
];

// --- Panoramarunde: von Insel zu Insel, Enden 3 m über dem Deck, dazwischen rollt oder springt man ---------------------------------------
const an = (i: InselDef, dx: number, dz: number, h = H): P => [i.x + dx, i.z + dz, i.y + h];
const pano = (id: string, name: string, p: readonly P[]): RailDef => ({ ...leine(`T-HP${id}`, name, p, 23), tags: ['offen'] });
const spiegelbild = (p: readonly P[]): P[] => p.map(([x, z, y]) => [168 - x, z, y]);
const hoch = [an(I.spiegel, 8, 2), an(I.spiegel, 14, 3), [57, 126, 82], [64, 132, 87.4], [69, 140, 91.4], [71.6, 147, 92.6], an(I.warte, -9.5, -1)] as P[];
export const PANORAMA: readonly RailDef[] = [
  pano('1', 'Wolkenaufstieg', [an(I.wolke, -2, -7), an(I.wolke, -3, -13), [23, 247, 59], [19, 232, 63], [24, 217, 67.4], [30, 206, 68.7], [30, 202, 68 + H]]),
  pano('2', 'Raketensteg', [[30, 183, 68 + H], [30, 178, 68.7], [25, 165, 71], [21, 152, 74.4], [27, 139, 78], an(I.spiegel, 0, 11), an(I.spiegel, 0, 6)]),
  pano('3', 'Sternentreppe', hoch),
  pano('4', 'Goldrutsche', [an(I.warte, 9.5, -1), ...spiegelbild(hoch).reverse().slice(1, -2), an(I.tresor, -13, 3), an(I.tresor, -7, 2)]),
  pano('5', 'Tresorpfad', [an(I.tresor, 1, 6), an(I.tresor, 2, 12), [146, 146, 76], [151, 160, 72], [146, 173, 69.6], an(I.wind, 1, -12.5), an(I.wind, 0, -7)]),
  pano('6', 'Orgelpfeife', [an(I.wind, 0, 7), an(I.wind, 1, 13), [149, 219, 65], [152, 236, 60], [145, 250, 57.4], an(I.karussell, 2, -13), an(I.karussell, 0, -7)]),
  pano('7', 'Südbalkon', [an(I.karussell, -5, 6), an(I.karussell, -13, 14), [104, 292, 55.6], [84, 295, 55], [64, 292, 55.6], an(I.wolke, 12, 13), an(I.wolke, 5, 6)]),
  pano('8', 'Mondsteg West', [an(I.wolke, 6, -4), an(I.wolke, 13, -9), [58, 248, 59.4], an(I.mond, -12, 12), an(I.mond, -6, 7)]),
  pano('9', 'Mondsteg Ost', [an(I.karussell, -6, -4), an(I.karussell, -14, -9), [110, 248, 59.4], an(I.mond, 12, 12), an(I.mond, 6, 7)]),
  pano('10', 'Raketenanfahrt', [an(I.mond, -9, -2), an(I.mond, -16, -5), [57, 208, 65.6], [50, 199, 71], [45, 194, 72.4], [37.8, 192, 72.6]].slice(0, 4).concat([[52, 188, 69.2], [44.5, 179.2, 68.8], [38, 178.6, 68 + H]]) as P[]),
  pano('11', 'Windanfahrt', [an(I.mond, 9, -2), an(I.mond, 16, -5), [112, 208, 65.6], [122, 200, 68.4], an(I.wind, -10, 2), an(I.wind, -6, 1)]),
];

// --- Himmelsring: gerade Stücke und weite Bögen über allen Inseln. Zwischen den Stücken fehlen 4,5 m, das nächste liegt etwas tiefer. --------
const LUECKE = 4.5, TIEFER = 0.6;
/** Rundes Vieleck: Ecken [x, z, y, Radius]. Die Lücken sitzen im geraden Stück hinter jeder Ecke. */
function ring(ecken: readonly (readonly [number, number, number, number])[]): P[][] {
  const n = ecken.length, stuecke: P[][] = [], bogen = ecken.map((e, i) => {
    const a = ecken[(i + n - 1) % n]!, b = ecken[(i + 1) % n]!, la = Math.hypot(a[0] - e[0], a[1] - e[1]), lb = Math.hypot(b[0] - e[0], b[1] - e[1]);
    const ua = [(a[0] - e[0]) / la, (a[1] - e[1]) / la] as const, ub = [(b[0] - e[0]) / lb, (b[1] - e[1]) / lb] as const;
    const halb = Math.acos(ua[0] * ub[0] + ua[1] * ub[1]) / 2, t = e[3] / Math.tan(halb), m = Math.hypot(ua[0] + ub[0], ua[1] + ub[1]), d = e[3] / Math.sin(halb);
    const c = [e[0] + ((ua[0] + ub[0]) / m) * d, e[1] + ((ua[1] + ub[1]) / m) * d] as const, w0 = Math.atan2(e[1] + ua[1] * t - c[1], e[0] + ua[0] * t - c[0]);
    let dw = Math.atan2(e[1] + ub[1] * t - c[1], e[0] + ub[0] * t - c[0]) - w0;
    while (dw > Math.PI) dw -= 2 * Math.PI;
    while (dw < -Math.PI) dw += 2 * Math.PI;
    const k = Math.max(4, Math.ceil((Math.abs(dw) * e[3]) / 2));
    return { u: ub, punkte: Array.from({ length: k + 1 }, (_, j): readonly [number, number] => [c[0] + Math.cos(w0 + (dw * j) / k) * e[3], c[1] + Math.sin(w0 + (dw * j) / k) * e[3]]) };
  });
  for (let i = 0; i < n; i++) {
    // Von kurz hinter Ecke i über die Gerade bis kurz hinter Ecke i + 1.
    const e = ecken[i]!, z = ecken[(i + 1) % n]!, B = bogen[i]!, Z = bogen[(i + 1) % n]!, [ax, az] = B.punkte.at(-1)!, s = 6 + LUECKE;
    const flach = [[ax + B.u[0] * s, az + B.u[1] * s] as const, ...Z.punkte, [Z.punkte.at(-1)![0] + Z.u[0] * 6, Z.punkte.at(-1)![1] + Z.u[1] * 6] as const];
    const dicht: (readonly [number, number])[] = [flach[0]!];
    for (let j = 1; j < flach.length; j++) { const p = flach[j - 1]!, q = flach[j]!, k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.5)); for (let h = 1; h <= k; h++) dicht.push([p[0] + ((q[0] - p[0]) * h) / k, p[1] + ((q[1] - p[1]) * h) / k]); }
    const weg = [0];
    for (let j = 1; j < dicht.length; j++) weg.push(weg[j - 1]! + Math.hypot(dicht[j]![0] - dicht[j - 1]![0], dicht[j]![1] - dicht[j - 1]![1]));
    const m = weg.at(-1)!;
    stuecke.push(dicht.map(([x, q], j) => { const t = Math.min(1, Math.max(0, (weg[j]! / m - 0.08) / 0.84)), f = t * t * (3 - 2 * t); return [x, q, e[2] - TIEFER + (z[2] - e[2] + TIEFER) * f]; }));
  }
  return stuecke;
}
const RINGNAMEN = ['Wolkenkante', 'Südschwung', 'Ostschwung', 'Windbogen', 'Goldkante', 'Nordbrücke', 'Spiegelkante', 'Raketenbogen'] as const;
/** Über Wolke und Karussell 9 m, über der Windorgel 11 m, über der Raketenpipe 10 m. */
export const RING: readonly RailDef[] = ring([
  [34, 286, 65.4, 16], [84, 300, 63.6, 26], [134, 286, 65.4, 16], [155, 232, 72, 30], [136, 176, 80, 30], [112, 100, 86, 18], [56, 100, 86, 18], [30, 176, 79, 30], [12, 232, 71, 30],
]).map((p, i) => ({ id: `T-HR${i + 1}`, kind: 'rail', name: `Himmelsring ${RINGNAMEN[i % 8]!}`, zug: 24, tags: ['offen'], points: p.map(([x, z, y]) => xzy(x, z, y)) }));

/** Sternenring: ein geschlossener Kreis um die Sternwarte. Hier geht es endlos. */
const kreis = (x: number, z: number, r: number, y: number, n: number): ReturnType<typeof xzy>[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((i % n) / n) * Math.PI * 2; return xzy(x + Math.cos(a) * r, z + Math.sin(a) * r, y); });
export const STERNENRING: RailDef = { id: 'T-HSTERN', kind: 'rail', name: 'Sternenring', zug: 21, closed: true, points: kreis(I.warte.x, I.warte.z, 18.5, I.warte.y + 1.6, 56) };
/** Mondsichel über dem Mondgarten: mit Mondschwerkraft erreichbar. */
export const SICHEL: RailDef = { id: 'T-HSICHEL', kind: 'rail', name: 'Mondsichel', zug: 17, closed: true, points: kreis(I.mond.x, I.mond.z, 9, I.mond.y + 4, 32) };

/** Der Komet: von der Sternwarte anderthalb Mal um den Mondgarten und durch das offene Glasdach in die Halle. */
const schraube = (n: number, von: number, bis: number, y0: number, y1: number, r: number): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = ((von + (bis - von) * t) * Math.PI) / 180; return [84 + r * Math.cos(a), 222 + r * Math.sin(a), y0 + (y1 - y0) * t]; });
export const KOMET: RailDef = { ...leine('T-HKOMET', 'Komet', [an(I.warte, 0, 7), an(I.warte, 0, 13), [90, 178, 90.6], ...schraube(18, -60, 500, 86.5, 41, 31), [59, 250, 36], [66, 266, 24], [73, 280, 11.4], [76, 289, 5.4], [77.2, 294, 4]], 28), tags: ['offen'] };

export const HIMMEL_RAILS: readonly RailDef[] = [...PANORAMA, ...RING, STERNENRING, SICHEL, KOMET];

// --- Sprungfelder: hinauf von allen drei Etagen, quer von Insel zu Insel ---------------------------------------------------------------------
const feld = (id: string, name: string, von: P, i: InselDef, apex: number, kind: LauncherDef['kind'], dx = 0, dz = 0): LauncherDef =>
  ({ id: `T-S${id}`, name, kind, rect: { x0: von[0] - 1.8, x1: von[0] + 1.8, z0: von[1] - 1.8, z1: von[1] + 1.8 }, y: von[2], to: xzy(i.x + dx, i.z + dz, i.y), apex, ringe: 2, himmel: true });
export const HIMMEL_FELDER: readonly LauncherDef[] = [
  feld('WOLKE', 'Wolkenlift', [46, 300, 0], I.wolke, 72, 'geysir'), feld('KARUSSELL', 'Karusselllift', [122, 304, 0], I.karussell, 72, 'geysir'), feld('MOND', 'Mondrakete', [84, 266, 0], I.mond, 80, 'rampe'),
  feld('RAKETE', 'Büroschleuder', [66, 190, 12], I.rakete, 86, 'trampolin'), feld('WIND', 'Papierkanone', [92, 180, 12], I.wind, 86, 'trampolin'),
  feld('SPIEGEL', 'Dachkatapult West', [60, 57, 36], I.spiegel, 92, 'rampe'), feld('TRESOR', 'Dachkatapult Ost', [108, 57, 36], I.tresor, 92, 'rampe'),
  feld('W1', 'Wolkensprung', an(I.wolke, -7, 4, 0), I.rakete, 82, 'trampolin', 0, 4), feld('K1', 'Karussellwurf', an(I.karussell, 8, 3, 0), I.wind, 84, 'trampolin'),
  feld('M1', 'Mondsprung', an(I.mond, 0, -9, 0), I.warte, 106, 'geysir'), feld('R1', 'Raketenstart', [23.7, 180.4, 68], I.spiegel, 94, 'rampe', 0, 2), feld('O1', 'Orgelstoß', an(I.wind, 6, -6, 0), I.tresor, 94, 'geysir'),
  feld('T1', 'Goldwurf', an(I.tresor, 6, -4, 0), I.warte, 108, 'trampolin', 2, 0), feld('S1', 'Spiegelsprung', an(I.spiegel, -6, -5, 0), I.warte, 108, 'trampolin', -2, 0),
  feld('H1', 'Sternschnuppe West', an(I.warte, -5, 8, 0), I.wolke, 112, 'geysir'), feld('H2', 'Sternschnuppe Ost', an(I.warte, 5, 8, 0), I.karussell, 112, 'geysir'),
];

// --- Himmelstore --------------------------------------------------------------------------------------------------------------------------------
const N = { x: 0, y: 0, z: -1 }, S = { x: 0, y: 0, z: 1 }, O = { x: 1, y: 0, z: 0 }, W = { x: -1, y: 0, z: 0 };
const tor = (id: string, name: string, ein: P, einDir: TorDef['einDir'], aus: P, ausDir: TorDef['ausDir']): TorDef => ({ id: `T-T${id}`, name, ein: xzy(ein[0], ein[1], ein[2]), einDir, aus: xzy(aus[0], aus[1], aus[2]), ausDir });
export const TORE: readonly TorDef[] = [
  // Zurück führen beide weg von den Rundwegen, sonst läge die Anschluss-Rail quer über ihnen.
  { ...tor('HALLE', 'Tor in der Halle', [96, 268, 0], N, an(I.spiegel, 0, 8, 0), N), einRaus: N },
  { ...tor('DACH', 'Tor auf dem Dach', [84, 46, 36], N, an(I.warte, 0, 9, 0), N), einRaus: N },
  tor('GOLD', 'Goldenes Tor', an(I.spiegel, 8.4, -4, 0), O, an(I.tresor, -8, 0, 0), O),
  tor('BLAU', 'Blaues Tor', an(I.spiegel, 3, -9.4, 0), N, an(I.karussell, 0, 9, 0), N),
  tor('ROT', 'Rotes Tor', an(I.spiegel, -9.6, 3, 0), W, an(I.mond, 11, 0, 0), W),
  tor('TIEF', 'Tor nach unten', an(I.tresor, 8.6, 3, 0), O, [84, 200, 12], S),
];

const naht = (id: string, name: string, a: InselDef, b: InselDef, base: number): GapDef => {
  const q = (i: InselDef, lo: number, hi: number): [number, number, number, number, number, number] => [i.x - i.r, i.x + i.r, i.z - i.r, i.z + i.r, i.y - lo, i.y + hi];
  return raumGap(id, name, base, q(a, 0.2, 4), q(b, 0.2, 3));
};
export const HIMMEL_GAPS: readonly GapDef[] = [
  ...PANORAMA.map((r, i) => leinenGap(`T-HG${i + 1}`, r, r.name!.toUpperCase(), 600, 0.7)),
  leinenGap('T-HGS', STERNENRING, 'EINMAL UM DIE STERNWARTE', 1200, 0.95), leinenGap('T-HGM', SICHEL, 'RUND UM DEN MOND', 1000, 0.95), leinenGap('T-HGK', KOMET, 'MIT DEM KOMETEN NACH UNTEN', 3000, 0.8),
  { id: 'T-HGR2', name: 'ZWEI RINGSTÜCKE', base: 800, rule: { kind: 'grindSequence', steps: [RING.map((r) => r.id), RING.map((r) => r.id)], noGroundContact: true, verschieden: true } },
  { id: 'T-HGR4', name: 'VIER RINGSTÜCKE', base: 2500, rule: { kind: 'grindSequence', steps: Array.from({ length: 4 }, () => RING.map((r) => r.id)), noGroundContact: true, verschieden: true } },
  { id: 'T-HGR9', name: 'DER GANZE HIMMELSRING', base: 10000, rule: { kind: 'grindSequence', steps: RING.map(() => RING.map((r) => r.id)), noGroundContact: true, verschieden: true } },
  naht('T-HGN1', 'VON DER WOLKE INS ALL', I.wolke, I.mond, 1500),
];
