/**
 * src/look/weit/spektakel/regenbogen.ts: die beiden Großereignisse der Regenbogendruckerei.
 * nr 0, Schluckauf: Ein riesiger Schmetterling hängt halb gedruckt am Himmel, seine drei Farbabzüge springen durcheinander, und auf dem Tisch
 * verrutschen die Farben mit. Jedes Gap rückt einen Abzug zurecht, dann fliegt er fertig davon.
 * nr 1, Rechnung: Zwei Papierhände ziehen einen haushohen Kassenzettel aus den Wolken, zu jedem Schlag kommt eine Zeile dazu.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, CustomBlending, DoubleSide, DstColorFactor, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3, ZeroFactor } from 'three';
import { onSprache, t as text } from '../../../core/sprache';
import type { BuiltLevel } from '../../../levels/types';
import { DRUCK, PAPIER, TINTE, TON } from '../../druck';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import { einmal, ereignis, feder, glatt, Huelle, klemm, mod, TAU, weich } from './arroyo';

/** Um diesen Punkt der Karte drehen sich die Riesen, damit sie nie in Schienen und Bahnen stehen. */
const MITTE = new Vector3(90, 0, 60);
const drehwinkel = (von: number, nach: number): number => mod(nach - von + Math.PI, TAU) - Math.PI;
/** Im Norden steht der Startstapel, im Süden das Plakat (Winkel je Riese, der breite braucht mehr): Dort bleibt der Riese an der Seite. */
const STAPEL_W = Math.PI - 0.42;
/** Steht dort, wohin der Fahrer gerade schaut. Fliegende Riesen kommen in Kurven nach, die anderen tauchen ab und vor ihm wieder auf. */
class Blickfang {
  w = 0;
  /** 0 = steht da, 1 = ganz in den Wolken. */
  tief = 0;
  private weg = 0;
  private readonly r: number;
  private readonly plakat: number;
  private readonly taucht: boolean;
  constructor(r: number, plakat: number, taucht: boolean) { this.r = r; this.plakat = plakat; this.taucht = taucht; }
  /** Der Blickstrahl des Fahrers trifft den Kreis, auf dem der Riese steht. */
  private ziel(): number {
    const px = RUMMEL.x - MITTE.x, pz = RUMMEL.z - MITTE.z, l = Math.hypot(RUMMEL.dx, RUMMEL.dz) || 1, dx = RUMMEL.dx / l, dz = RUMMEL.dz / l, n = px * dx + pz * dz;
    const t = -n + Math.sqrt(Math.max(0, n * n - px * px - pz * pz + this.r * this.r)), a = Math.atan2(px + dx * t, pz + dz * t), g = Math.abs(a);
    return g >= this.plakat && g <= STAPEL_W ? a : (g < this.plakat ? this.plakat : STAPEL_W) * (drehwinkel(0, this.w) < 0.12 ? -1 : 1);
  }
  setze(): void { this.w = Math.atan2(RUMMEL.dx, RUMMEL.dz); this.w = this.ziel(); this.tief = this.weg = 0; }
  weiter(dt: number): void {
    const ab = drehwinkel(this.w, this.ziel());
    if (!this.taucht) { this.w += klemm(ab * 0.5, -0.36, 0.36) * dt; return; }
    // Erst wenn er länger aus dem Bild ist, sinkt er in die Wolken und steigt vor dem Fahrer wieder auf.
    this.weg = Math.abs(ab) > 0.75 ? this.weg + dt : 0;
    if (this.weg > 1.6) { this.tief = Math.min(1, this.tief + dt * 1.8); if (this.tief >= 1) { this.w = this.ziel(); this.weg = 0; } }
    else this.tief = Math.max(0, this.tief - dt * 1.1);
  }
  stelle(g: Group, r: number, y: number): void { g.position.set(MITTE.x + Math.sin(this.w) * r, y, MITTE.z + Math.cos(this.w) * r); g.rotation.y = this.w + Math.PI; }
}
const leinwand = (w: number, h: number): readonly [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const alsBild = (c: HTMLCanvasElement): CanvasTexture => { const b = new CanvasTexture(c); b.colorSpace = SRGBColorSpace; b.anisotropy = 8; return b; };

// --- Die Druckerei hat Schluckauf ----------------------------------------------------------------------------------------------

/** Umriss eines Flügels in 0..512, Körper links. */
function umriss(g: CanvasRenderingContext2D): void {
  g.beginPath(); g.moveTo(8, 236); g.bezierCurveTo(60, 90, 220, 10, 440, 14); g.bezierCurveTo(520, 20, 512, 150, 440, 232); g.bezierCurveTo(420, 262, 380, 272, 350, 280);
  g.bezierCurveTo(430, 330, 420, 440, 330, 494); g.bezierCurveTo(270, 516, 250, 440, 226, 420); g.bezierCurveTo(150, 440, 50, 360, 8, 284); g.closePath();
}
/** farbig = Druckbild auf Weiß, sonst Papier mit durchsichtigem Rand. */
function fluegelBild(farbig: boolean): CanvasTexture {
  const [c, g] = leinwand(512, 512);
  if (farbig) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); }
  g.save(); umriss(g); g.clip();
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  if (farbig) {
    for (let i = 13; i >= 0; i--) { g.fillStyle = TON[i % 7]!; g.beginPath(); g.arc(-10, 260, 40 + i * 42, 0, TAU); g.fill(); }
    // Adern strahlen vom Körper aus, dazwischen große Augen und Rasterpunkte zum Rand hin
    g.strokeStyle = TINTE; g.lineWidth = 9; for (const [x, y] of [[470, 40], [500, 130], [430, 235], [300, 30], [350, 285], [390, 400], [300, 500], [215, 430]] as const) { g.beginPath(); g.moveTo(6, 260); g.quadraticCurveTo(x * 0.5, (y + 260) / 2 - 18, x, y); g.stroke(); }
    for (const [x, y, r, f] of [[372, 118, 50, 2], [300, 384, 38, 4], [214, 150, 24, 0]] as const) { g.fillStyle = TINTE; g.beginPath(); g.arc(x, y, r + 9, 0, TAU); g.fill(); g.fillStyle = PAPIER; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = TON[f]!; g.beginPath(); g.arc(x, y, r * 0.68, 0, TAU); g.fill(); g.fillStyle = TINTE; g.beginPath(); g.arc(x, y, r * 0.3, 0, TAU); g.fill(); }
    g.lineWidth = 34; umriss(g); g.stroke(); g.fillStyle = PAPIER;
    for (let i = 0; i < 26; i++) { const a = -1.25 + (i / 25) * 2.5, r = 455 + 14 * Math.sin(i * 2.1); g.beginPath(); g.arc(10 + Math.cos(a) * r, 258 + Math.sin(a) * r * 0.56, 6, 0, TAU); g.fill(); }
  }
  g.restore();
  return alsBild(c);
}

function schluckauf(b: Buehne): void {
  const G = 78, bunt = einmal('fluegel-bunt', () => fluegelBild(true)), papier = einmal('fluegel-papier', () => fluegelBild(false));
  const matten = [
    einmal('fluegel-m0', () => new MeshBasicMaterial({ name: 'fluegelpapier', map: papier, color: '#ffffff', alphaTest: 0.5, side: DoubleSide, fog: false, depthWrite: false, transparent: true })),
    // Jeder Abzug nimmt dem Papier genau eine Farbe weg: Liegen alle drei übereinander, stimmt das Bild.
    ...['r', 'g', 'b'].map((ch, i) => einmal(`fluegel-${ch}`, () => {
      const m = new MeshBasicMaterial({ name: `abzug-${ch}`, map: bunt, side: DoubleSide, fog: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor });
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec3 druckfarbe = texture2D( map, vMapUv ).rgb; diffuseColor = vec4( ${[0, 1, 2].map((k) => (k === i ? `max( 0.03, druckfarbe.${ch} )` : '1.0')).join(', ')}, 1.0 );`); };
      m.customProgramCacheKey = () => `abzug-${ch}`;
      return m;
    })),
  ];
  const geo = new PlaneGeometry(1, 1).translate(0.5, 0, 0);
  b['own'].geometries.push(geo);
  const blick = new Blickfang(250, 0.78, false), los = [0, 0, 0], fest = [0, 0, 0], lagen: Mesh[][] = [];
  let start = 0, sprung = -1, wurf = 0;
  const ev = ereignis(b, 0, () => { blick.setze(); fest.fill(0); los.fill(0); sprung = -1; start = 0; }, (s, dt) => {
    blick.weiter(dt);
    const rest = RUMMEL.dauer - s, fort = weich(4.2, 0, rest), auf = feder(s / 2.2, 5, 7), ganz = Math.min(...fest);
    // Schluckauf auf jedem zweiten Schlag: alle Abzüge, die noch nicht sitzen, springen an eine neue Stelle.
    const takt = Math.floor(RUMMEL.takt / 2);
    if (takt !== sprung) { sprung = takt; wurf++; start = s; }
    for (let i = 0; i < 3; i++) { const will = RUMMEL.fortschritt >= (i + 0.99) / 3 ? 1 : 0; fest[i] = klemm(fest[i]! + (will ? dt * 1.5 : -dt)); los[i] = (1 - feder(fest[i]!, 4, 9)) * (fest[i]! >= 1 ? 0 : 1); }
    const huepf = Math.exp(-(s - start) * 5) * (1 - ganz);
    blick.stelle(fg, 250 - 150 * fort, 80 - 80 * (1 - Math.min(1, auf)) + 5 * Math.sin(s * 0.9) + 9 * huepf + 170 * fort * fort);
    fg.rotation.x = -0.12 + 0.75 * fort;
    fg.scale.setScalar(Math.max(0.01, auf) * (1 + 0.05 * huepf));
    const schlag = 0.36 + 0.34 * Math.sin(s * (1.7 + 2.6 * ganz + 2 * fort)) + 0.16 * RUMMEL.schlag;
    fluegel.forEach((f, e) => {
      f.rotation.y = (e ? 1 : -1) * -schlag;
      for (let i = 0; i < 3; i++) { const a = wurf * 2.4 + i * TAU / 3, k = los[i]! * (8 + 7 * huepf); lagen[e]![i + 1]!.position.set((e ? -1 : 1) * Math.cos(a) * k, Math.sin(a) * k, 0); }
    });
  });
  const fg = new Group(); ev.add(fg);
  const fluegel = [1, -1].map((e) => { const f = new Group(); f.scale.x = e; fg.add(f); lagen.push(matten.map((m, i) => { const n = new Mesh(geo, m); n.scale.set(G, G * 1.05, 1); n.renderOrder = 3 + i * 0.1; n.frustumCulled = false; f.add(n); return n; })); return f; });
  const h = new Huelle();
  h.rohr(glatt([[0, 25, 0, 0.3, 0.3], [0, 23, 0, 3.1, 3.1], [0, 18, 0, 3.6, 3.6], [0, 14, 0, 2.4, 2.4], [0, 8, 0, 4, 4], [0, 0, 0, 3.6, 3.6], [0, -12, 0, 3, 3], [0, -26, 0, 1.4, 1.4], [0, -31, 0, 0.1, 0.1]], 40), 16, (l) => (Math.floor(l * 26) % 2 ? TINTE : TON[Math.floor(l * 13) % 7]!));
  for (const e of [-1, 1]) { h.rohr(glatt([[e * 1.2, 22, 0, 0.45, 0.45], [e * 4, 31, 1, 0.4, 0.4], [e * 11, 37, 2, 0.35, 0.35], [e * 15, 35, 2, 0.3, 0.3]], 18), 7, TINTE); h.kugel([e * 15, 35, 2], [1.7, 1.7, 1.7], e > 0 ? TON[0] : TON[5], 0, 12, 8); h.kugel([e * 1.7, 20, 3], [1.3, 1.5, 0.9], '#ffffff', 0, 10, 7); h.kugel([e * 1.7, 20, 3.8], [0.6, 0.8, 0.4], TINTE, 0, 8, 6); }
  const leib = new Mesh(h.geometrie(b), einmal('schmetterlingsleib', () => new MeshStandardMaterial({ name: 'schmetterlingsleib', vertexColors: true, roughness: 0.55, fog: false }))); leib.renderOrder = 4; fg.add(leib);
  // Die Farben auf dem Tisch verrutschen mit und kommen mit jedem Gap wieder zur Ruhe.
  b.jeBild(() => {
    const an = RUMMEL.nr === 0 && !RUMMEL.ruhig ? RUMMEL.wahn : 0, k = an * Math.max(...los) * (0.45 + 0.35 * Math.exp(-(RUMMEL.seit - start) * 5)), a = wurf * 2.4;
    DRUCK.lookDruck.value.set(0.12 + Math.cos(a) * k, 0.05 + Math.sin(a) * k, an, 0);
  });
}

// --- Die Rechnung kommt --------------------------------------------------------------------------------------------------------

const ZEILEN = ['1 Regenbogen', '2 Halfpipes', '4 Dosen Farbe', '7 bunte Schienen', '1 Schmetterling', '1 weiche Wolke'] as const;
const ZW = 640, ZH = 1280;
/** So viele Schritte braucht der Drucker: Kopf, sechs Zeilen, Summe, Schlusssatz. */
const SCHRITTE = 9;

function zettelBild(): CanvasTexture {
  const [c, g] = leinwand(ZW, ZH), b = alsBild(c);
  const satz = (w: string, y: number, gross: number, wo: CanvasTextAlign, x: number, breit: number): void => { let s = gross; do { s -= 2; g.font = `900 ${s}px "Courier New", monospace`; } while (g.measureText(w).width > breit); g.textAlign = wo; g.fillText(w, x, y); };
  const male = (): void => {
    g.fillStyle = PAPIER; g.fillRect(0, 0, ZW, ZH); g.textBaseline = 'middle';
    TON.forEach((f, i) => { g.fillStyle = f; g.fillRect((i * ZW) / 7, 0, ZW / 7 + 1, 26); g.fillRect((i * ZW) / 7, ZH - 26, ZW / 7 + 1, 26); });
    g.fillStyle = TINTE; satz(text('RECHNUNG'), 104, 112, 'center', ZW / 2, 560);
    g.fillRect(40, 176, ZW - 80, 8);
    ZEILEN.forEach((z, i) => { const y = 246 + i * 98; satz(text(z), y, 58, 'left', 40, 400); satz(text('gratis'), y, 58, 'right', ZW - 40, 150); });
    g.fillRect(40, 808, ZW - 80, 8); satz(text('Summe: 1 Trick'), 888, 86, 'center', ZW / 2, 560);
    const w = text('Du schuldest uns einen Trick.').split(' '), h = Math.ceil(w.length / 2);
    g.fillStyle = TON[0]; satz(w.slice(0, h).join(' '), 1030, 84, 'center', ZW / 2, 570); satz(w.slice(h).join(' '), 1130, 84, 'center', ZW / 2, 570);
    b.needsUpdate = true;
  };
  male(); onSprache(male);
  return b;
}

/** Handschuh aus Papier um den Nullpunkt: Finger greifen nach vorn um die Kante, der Arm geht nach unten in die Wolken. */
function hand(h: Huelle, e: number): void {
  h.rohr(glatt([[e * 2, -140, -7, 5, 5], [e * 3, -90, -6, 5, 5], [e * 5, -40, -5, 5, 5], [e * 4, -16, -2, 5.4, 5]], 20), 16, (l) => TON[Math.floor(l * 21) % 7]!);
  h.rohr(glatt([[e * 4, -17, -2, 6.6, 6.2], [e * 4, -13.5, -2, 7.2, 6.8], [e * 3.8, -11, -1.6, 5.6, 5.4]], 10), 18, '#ffffff');
  h.rohr(glatt([[e * 3.8, -12, -1.6, 4.8, 4.4], [e * 3.4, -7, -1.6, 6.8, 4.2], [e * 2.4, 0, -1.8, 7.2, 3.8], [e * 1.4, 5, -1.6, 5.8, 3], [e * 1, 7, -1.4, 0.3, 0.3]], 26), 20, '#ffffff');
  for (let i = 0; i < 4; i++) { const y = 5.6 - i * 3.7, l = i === 0 || i === 3 ? 0.85 : 1; h.rohr(glatt([[e * 1, y, -1, 1.8, 1.8], [-e * 4 * l, y + 0.3, -0.6, 1.9, 1.9], [-e * 7.6 * l, y + 0.2, 1.4, 1.8, 1.8], [-e * 6.4 * l, y, 3.4, 1.6, 1.6], [-e * 5.4 * l, y, 3.6, 0.2, 0.2]], 18), 12, '#ffffff'); }
  h.rohr(glatt([[e * 4, -5, 0.6, 2.2, 2.2], [e * 1, -1.6, 4, 2, 2], [-e * 3, 1.4, 4.6, 1.8, 1.8], [-e * 5, 2.6, 4.2, 0.2, 0.2]], 16), 12, '#ffffff');
}

function rechnung(b: Buehne): void {
  const B = 41, L = 82, N = 40, blick = new Blickfang(235, 0.62, true), bild = einmal('rechnung', zettelBild), geo = new BufferGeometry();
  const pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx: number[] = [], pa = new BufferAttribute(pos, 3), ua = new BufferAttribute(uv, 2);
  for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  geo.setAttribute('position', pa); geo.setAttribute('uv', ua); geo.setIndex(idx); b['own'].geometries.push(geo);
  let zug = 0;
  const OBEN = 77;
  const ev = ereignis(b, 1, (seit) => { blick.setze(); zug = klemm(seit / Math.max(8, RUMMEL.dauer - 7)); }, (s, dt) => {
    blick.weiter(dt);
    const rest = RUMMEL.dauer - s, fort = weich(3.4, 0.3, rest), da = feder(s / 1.8, 5, 6);
    // Jeder zweite Schlag zieht den Zettel ruckartig eine Zeile weiter. Am Ende ist das Papier aus und fällt.
    const will = klemm((s / Math.max(8, RUMMEL.dauer - 7)) * SCHRITTE, 0, SCHRITTE), stufe = Math.floor(will) + feder(will - Math.floor(will), 7, 10);
    zug += (Math.max(0.7, stufe) / SCHRITTE - zug) * (1 - Math.exp(-dt * 9));
    blick.stelle(g, 235, -70 * (1 - Math.min(1, da)) - 190 * fort * fort - 190 * blick.tief * blick.tief * (3 - 2 * blick.tief));
    const lang = L * zug;
    for (let i = 0; i <= N; i++) {
      const q = i / N, y = OBEN - 6 - q * lang, w = Math.sin(q * 5 - s * 2.4) * 2.6 * q + 5 * Math.sin(q * Math.PI) * (1 - zug * 0.5), quer = Math.sin(s * 0.8 + q * 2) * 1.6 * q;
      for (const e of [0, 1]) { const o = i * 2 + e; pos[o * 3] = (e - 0.5) * B + quer; pos[o * 3 + 1] = y; pos[o * 3 + 2] = w; uv[o * 2] = e; uv[o * 2 + 1] = 1 - q * zug; }
    }
    // Oben kommt der Zettel aus der Walze: Gezeigt wird immer der Anfang der Rechnung, nach unten wächst sie weiter.
    pa.needsUpdate = ua.needsUpdate = true;
    haende.forEach((h, i) => { const e = i ? 1 : -1, unten = OBEN - 6 - lang; h.position.set(e * (B / 2 - 0.5) + Math.sin(s * 0.8 + 2) * 1.6, unten + 7 + 1.4 * RUMMEL.schlag, Math.sin(5 - s * 2.4) * 2.6); h.rotation.z = e * 0.08 * Math.sin(s * 1.7 + i); });
    rolle.rotation.x = zug * 40;
  });
  const g = new Group(); ev.add(g);
  const blatt = new Mesh(geo, einmal('rechnungspapier', () => new MeshBasicMaterial({ name: 'rechnungspapier', map: bild, side: DoubleSide, fog: false }))); blatt.frustumCulled = false; g.add(blatt);
  const lack = einmal('handschuh', () => new MeshStandardMaterial({ name: 'handschuh', vertexColors: true, roughness: 0.7, fog: false }));
  const haende = [-1, 1].map((e) => { const h = new Huelle(); hand(h, e); const m = new Mesh(h.geometrie(b), lack); m.frustumCulled = false; g.add(m); return m; });
  const r = new Huelle(); r.rohr([[-B / 2 - 5, 0, 0, 0.2, 0.2], [-B / 2 - 5, 0, 0, 7, 7], ...Array.from({ length: 29 }, (_, i): [number, number, number, number, number] => [-B / 2 - 4 + (i * (B + 8)) / 28, 0, 0, 7, 7]), [B / 2 + 5, 0, 0, 0.2, 0.2]], 24, (l, w) => (l < 0.09 || l > 0.91 ? TINTE : Math.floor((w / TAU) * 14) % 2 ? PAPIER : TON[Math.floor((w / TAU) * 7) % 7]!));
  const rolle = new Mesh(r.geometrie(b), lack); rolle.position.set(0, OBEN, -5); rolle.frustumCulled = false; g.add(rolle);
}

export function spektakelRegenbogen(b: Buehne, built: BuiltLevel): void {
  void built;
  schluckauf(b);
  rechnung(b);
}
