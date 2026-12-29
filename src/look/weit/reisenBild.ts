/**
 * src/look/weit/reisenBild.ts: alles Sichtbare zu den Rand-Portalen und verrückten Flügen (levels/reisen.ts).
 * Portal: leuchtender Ring am Ende einer Rampenkante. Gong: schläft; wer ihn weckt, wird von ihm aufgepustet und fliegt davon wie ein
 * Luftballon mit Loch. Wal: liegt mit offenem Maul am Wellenende, schluckt den Fahrer, mag keine Sonnencreme und spuckt ihn aus dem
 * Blasloch. Krabben: spielen Padel, und am Wellenende ist der Fahrer der Ball. Nur Bild und Ton, keine Kollision. Kein Blitzen.
 */
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';
import { onSprache, t as text } from '../../core/sprache';
import { TUNING as T } from '../../core/tuning';
import { randRinge } from '../../levels/reisen';
import type { TorRing } from '../../levels/tore';
import type { BuiltLevel } from '../../levels/types';
import { GONG as GONG_C, WAL } from '../../levels/weit/canggu';
import { GONG as GONG_K } from '../../levels/weit/kohPhangan';
import { KRABBEN, SCHLAEGE } from '../../levels/weit/uluwatu';
import { Frame, type P3, type Tint } from '../kit';
import { gongscheibe, gongtor } from '../ortBauThanu';
import { eigenheit, klang, Vielfach, wuerfel, type Werkbank } from './eigenheit/basis';
import type { Buehne } from './leben';
import { RUMMEL as R } from './rummel';
import { glied, riesenhaut, TAU, weich, type Riesenhaut } from './wahrzeichen/werkzeug';

const klemm = (x: number): number => Math.max(0, Math.min(1, x));
const Z = new Vector3(0, 0, 1);

// ------------------------------------------------------------------ Schrift

/** Tafel oder Sprechblase, die sich mit der Sprache neu malt. */
function gemalt(b: Buehne, w: number, h: number, mal: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d'), tx = new CanvasTexture(c);
  c.width = w; c.height = h;
  tx.colorSpace = SRGBColorSpace; tx.anisotropy = 4;
  const neu = (): void => { if (!g) return; g.clearRect(0, 0, w, h); g.save(); mal(g); g.restore(); tx.needsUpdate = true; };
  neu();
  const ab = onSprache(neu), weg = tx.dispose.bind(tx);
  tx.dispose = () => { ab(); weg(); };
  (b as unknown as { own: { geometries: { dispose(): void }[] } }).own.geometries.push(tx);
  return tx;
}

interface Blase { zeig(x: number, y: number, z: number, alter: number, dauer: number, gross?: number): void }
/** Große Comic-Blase mit einem Wort. */
function wortblase(b: Buehne, in_: Group, wort: string, farbe: string): Blase {
  const tx = gemalt(b, 512, 320, (g) => {
    g.lineJoin = 'round';
    g.beginPath(); g.ellipse(256, 138, 238, 118, 0, Math.PI * 0.6, Math.PI * 2.45); g.lineTo(230, 306); g.closePath();
    g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 15; g.strokeStyle = farbe; g.stroke();
    const teile = text(wort).split('\n');
    g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${teile.length > 1 ? 74 : 104}px "Arial Black", "Arial Rounded MT Bold", sans-serif`;
    teile.forEach((z, i) => g.fillText(z, 256, 144 + (i - (teile.length - 1) / 2) * 78, 372));
  });
  const m = new SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }), s = new Sprite(m);
  s.name = 'spektakel:wortblase'; s.visible = false; s.renderOrder = 6; s.center.set(0.45, 0);
  tx.addEventListener('dispose', () => m.dispose());
  in_.add(s);
  return {
    zeig(x, y, z, a, dauer, gross = 3) {
      s.visible = a > 0 && a < dauer;
      if (!s.visible) return;
      const q = gross * (1 - Math.exp(-a * 11) * Math.cos(a * 16)) * klemm((dauer - a) / 0.2);
      s.position.set(x, y, z); s.scale.set(q * 1.6, q, 1);
    },
  };
}

// ------------------------------------------------------------------ Rand-Portale

const PORTAL: Readonly<Record<string, readonly [Tint, Tint, Tint]>> = { canggu: ['#ff5fae', '#ffe066', '#fff1e4'], kohPhangan: ['#35dff0', '#c06bff', '#fff1e4'] };

/** Leuchtender Ring mit Wirbel an beiden Enden jedes Rand-Portals, davor glüht die Kante auf den letzten Metern. */
function randPortale(b: Buehne, built: BuiltLevel): void {
  const [c, hell, rand] = PORTAL[built.def.id] ?? PORTAL.canggu!, ringe = (built.def.randtore ?? []).flatMap((t) => randRinge(built.rails, t)), r = T.F_TOR_R + 0.32;
  if (!ringe.length) return;
  const fest = b.stueck((k) => {
    for (const { an, hinein } of ringe) {
      const F = new Frame([an.x, an.y, an.z], [-hinein.x, 0, -hinein.z]);
      const B = (q: number, d: number): P3[] => Array.from({ length: 41 }, (_, n): P3 => { const a = (TAU * n) / 40; return F.p(Math.cos(a) * q, 2.35 + Math.sin(a) * q, d); });
      for (const d of [-0.26, 0.26]) k.tube('paint', B(r, d), 0.17, 8, rand);
      k.tube('glow', B(r - 0.05, 0), 0.22, 8, c, { shadow: false });
      k.tube('glow', B(r + 0.42, 0), 0.06, 6, hell, { shadow: false });
      k.halo(F.p(0, 2.35, 0), 5.2, c, 0.4);
      k.lamp(F.p(0, 2.35, 0.8), c, 46);
    }
  });
  // Pfeile über der Kante zeigen hinein.
  const pfeile = ringe.map((ring) => {
    const { an, hinein } = ring, F = new Frame([an.x, an.y, an.z], [-hinein.x, 0, -hinein.z]);
    return { ring, g: b.stueck((k) => { for (let q = 0; q < 3; q++) for (const s of [-1, 1]) k.tube('glow', [F.p(s * 0.55, 1.1, 3.2 + q * 1.5), F.p(0, 1.1, 2.5 + q * 1.5)], 0.075, 6, q % 2 ? hell : c, { shadow: false }); }) };
  });
  /** Er kommt gerade aus diesem Ring heraus: Wirbel und Pfeile stünden zwischen Kamera und Fahrer. */
  const heraus = ({ an, hinein }: TorRing): boolean => {
    const x = R.x - an.x, z = R.z - an.z, vor = -(x * hinein.x + z * hinein.z);
    return R.dx * hinein.x + R.dz * hinein.z < 0 && vor > -1 && vor < 13 && Math.hypot(x, z) < 14 && Math.abs(R.y - an.y) < 5;
  };
  const wirbel = ringe.flatMap((ring: TorRing) => ([[1, c], [-1, hell]] as const).map(([s, m]) => {
    const g = b.stueck((k) => { for (let a = 0; a < 5; a++) k.tube('glow', Array.from({ length: 17 }, (_, j): P3 => { const u = j / 16, w = (a * TAU) / 5 + u * 3.2 * s; return [Math.cos(w) * u * 2.25, Math.sin(w) * u * 2.25, s * 0.05]; }), 0.08, 5, m, { shadow: false }); });
    g.position.set(ring.an.x, ring.an.y + 2.35, ring.an.z);
    return { ring, g, s, q: new Quaternion().setFromUnitVectors(Z, new Vector3(-ring.hinein.x, 0, -ring.hinein.z)) };
  }));
  const d = new Quaternion();
  b.jeBild((t) => {
    fest.visible = !R.eigenRuhe;
    for (const { ring, g } of pfeile) g.visible = !R.eigenRuhe && Math.hypot(R.x - ring.an.x, R.z - ring.an.z) < 70 && !heraus(ring);
    for (const { ring, g, s, q } of wirbel) {
      g.visible = !R.eigenRuhe && !heraus(ring);
      if (!g.visible) continue;
      g.quaternion.copy(q).multiply(d.setFromAxisAngle(Z, t * 2.3 * s));
      const e = 1 + 0.05 * Math.sin(t * 4.8 + s);
      g.scale.set(e, e, 1);
    }
  });
}

// ------------------------------------------------------------------ Gong

/** Wölkchen Luft: kurze weiße Bälle, die wachsen, treiben und schrumpfen. */
class Luft {
  private readonly v: Vielfach;
  private readonly p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; d: number; r: number }[] = [];
  private i = 0;
  private readonly o = new Vector3();
  private readonly q = new Quaternion();
  private readonly n: number;
  constructor(g: Group, n: number, farbe = '#ffffff', licht = 0.35) { this.n = n; this.v = new Vielfach(g, n, (f) => { f.kugel(0, 0, 0, 1, 1, 1, farbe, licht, 8, 12); }, 0.9); }
  dazu(x: number, y: number, z: number, vx: number, vy: number, vz: number, d: number, r: number): void { this.p[this.i] = { x, y, z, vx, vy, vz, a: 0, d, r }; this.i = (this.i + 1) % this.n; }
  schritt(dt: number, fall = 0): void {
    this.p.forEach((e, i) => {
      e.a += dt;
      const u = e.a / e.d;
      if (u >= 1) { this.v.weg(i); return; }
      e.vy -= fall * dt;
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      this.v.setze(i, this.o.set(e.x, e.y, e.z), this.q, e.r * (fall > 0 ? 1 - u * u : Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * u))));
    });
    this.v.fertig();
  }
}

/** Wach wird er für so viele Sekunden, dann nickt er wieder ein. */
const WACH_S = 7;

function gong(w: Werkbank, haut: Riesenhaut, o: { readonly x: number; readonly y: number; readonly z: number; readonly r: number }, vorn: readonly [number, number], reise: string): void {
  const { b, g } = w, r = o.r, seit: readonly [number, number] = [vorn[1], -vorn[0]], WAND = 0.42;
  const F = new Frame([o.x + vorn[0] * WAND, o.y - r - 0.95, o.z + vorn[1] * WAND], [vorn[0], 0, vorn[1]]);
  b.stueck((k) => { gongtor(k, F, r, false); k.lamp(F.p(0, r + 1.6, 3.2), '#ffd9a0', 60); }, g);
  const haengt = new Group(), scheibe = new Group();
  haengt.position.set(o.x + vorn[0] * WAND, o.y + r * 0.95, o.z + vorn[1] * WAND);
  haengt.rotation.y = Math.atan2(vorn[0], vorn[1]);
  scheibe.position.y = -r * 0.95;
  haengt.add(scheibe); g.add(haengt);
  b.stueck((k) => gongscheibe(k, r, (q, a, h) => [Math.cos(a) * q, Math.sin(a) * q, h + 0.05], [0, 0, 1]), scheibe);
  // Gesicht: zu = schläft, auf = wach und sauer, Mund zum Pusten.
  const D = '#3a1c0a', zu = glied(b, haut, scheibe, (f) => {
    for (const e of [-1, 1]) {
      f.rohr([[e * 0.32 * r, 0.24 * r, 0.3, 0.07], [e * 0.46 * r, 0.14 * r, 0.32, 0.09], [e * 0.62 * r, 0.24 * r, 0.27, 0.07]], D);
      for (const u of [0.36, 0.46, 0.56]) f.rohr([[e * u * r, 0.17 * r, 0.32, 0.045], [e * (u + (u - 0.46) * 0.4) * r, 0.05 * r, 0.33, 0.02]], D, 0, { n: 3, m: 6 });
    }
    f.rohr([[-0.16 * r, -0.36 * r, 0.24, 0.06], [0, -0.43 * r, 0.25, 0.08], [0.16 * r, -0.36 * r, 0.24, 0.06]], D);
  });
  const auf = glied(b, haut, scheibe, (f) => {
    for (const e of [-1, 1]) {
      f.kugel(e * 0.42 * r, 0.22 * r, 0.24, 0.2 * r, 0.24 * r, 0.16, '#fffdf4', 0.25).kugel(e * 0.38 * r, 0.18 * r, 0.4, 0.075 * r, 0.1 * r, 0.05, '#15100c');
      f.rohr([[e * 0.16 * r, 0.42 * r, 0.42, 0.1], [e * 0.66 * r, 0.62 * r, 0.32, 0.08]], D);
    }
  });
  const mund = glied(b, haut, scheibe, (f) => { f.reif(0, 0, 0.1, 0.2 * r, 0.08 * r, '#e8503a', 0.2, 28, 12).kugel(0, 0, 0.04, 0.17 * r, 0.17 * r, 0.05, '#2a0e08'); }, 0, -0.34 * r, 0.16);
  // Schild: Wer es liest, will es erst recht.
  const tafel = gemalt(b, 768, 256, (q) => {
    q.fillStyle = '#7a4a26'; q.fillRect(0, 0, 768, 256); q.fillStyle = '#fff3d6'; q.fillRect(14, 14, 740, 228);
    q.fillStyle = '#c9251d'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '900 92px "Arial Black", Arial, sans-serif'; q.fillText(text('PSST!'), 384, 82, 700);
    q.fillStyle = '#1c1410'; q.font = '900 64px "Arial Black", Arial, sans-serif'; q.fillText(text('GONG SCHLÄFT'), 384, 182, 700);
  });
  const schild = b.stueck((k) => { k.box('teak', new Frame([0, 0, 0], [0, 0, 1]), -1.62, 1.62, -0.56, 0.56, -0.08, 0, '#7a4a26'); }, g);
  schild.position.set(o.x + vorn[0] * WAND, o.y + r + 1.45, o.z + vorn[1] * WAND); schild.rotation.y = haengt.rotation.y;
  schild.add(flaeche(tafel, 3.1, 1.03));
  const zzz = [0, 1, 2].map(() => wortfrei(b, g, 'Z', '#fff6d8')), luft = new Luft(g, 90), ruf = wortblase(b, g, 'WER WAR\nDAS?', '#c9251d');

  let war = -1, wach = 99, pust = 0, furz = 0, schnarch = 0, stoss = -1;
  const mitte = new Vector3(o.x + vorn[0] * (WAND + 0.5), o.y - 0.34 * r, o.z + vorn[1] * (WAND + 0.5));
  w.jeBild((t) => {
    const j = R.reise, an = j?.id === reise, nah = Math.hypot(R.x - o.x, R.z - o.z);
    wach += w.dt;
    if (an && j.n !== war) { war = j.n; wach = 0; stoss = -1; klang('reiseGong', o, 1); }
    const a = Math.max(0, wach), offen = klemm(a / 0.12) * klemm((WACH_S - a) / 0.8), pusten = an && j.t < 1.15 ? 1 : 0;
    // Schwingt nach dem Schlag aus, sonst atmet er im Schlaf.
    haengt.rotation.x = wach < 6 ? 0.2 * Math.exp(-a * 0.8) * Math.sin(a * 9) : 0.015 * Math.sin(t * 1.4);
    const z = wach < 2.5 ? 0.035 * Math.exp(-a * 1.8) * Math.sin(a * 46) : 0;
    scheibe.scale.set(1 + z + (1 - offen) * 0.012 * Math.sin(t * 1.4), 1 - z + (1 - offen) * 0.012 * Math.sin(t * 1.4), 1 + 4 * z);
    zu.visible = offen < 0.5; auf.visible = !zu.visible;
    auf.scale.setScalar(Math.max(0.01, offen));
    mund.visible = auf.visible;
    mund.scale.setScalar(0.62 + 0.55 * pusten + 0.1 * pusten * Math.sin(t * 24));
    if (pusten) {
      pust += w.dt;
      const s = Math.floor((j!.t / 1.1) * 4);
      if (s !== stoss && s < 4) { stoss = s; klang('reisePust', R, 1, s); }
      while (pust > 0.02) {
        pust -= 0.02;
        const q = wuerfel(t * 977, pust * 91), dx = R.x - mitte.x, dy = R.y + 0.9 - mitte.y, dz = R.z - mitte.z;
        luft.dazu(mitte.x + (q - 0.5) * 0.3, mitte.y + (wuerfel(q, 3) - 0.5) * 0.3, mitte.z + (wuerfel(q, 4) - 0.5) * 0.3, dx * 4.5, dy * 4.5, dz * 4.5, 0.24, 0.1 + 0.1 * q);
      }
    }
    // Unterwegs pfeift ihm die Luft hinten heraus.
    if (an && j.t >= 1.1 && j.t < j.dauer - 0.2) {
      furz += w.dt;
      if (furz > 0.3) { furz = 0; klang('reiseFurz', R, 1 - 0.5 * (j.t / j.dauer), Math.round(9 * (1 - j.t / j.dauer) + 3 * Math.sin(j.t * 5))); }
      for (let i = 0; i < 2; i++) { const q = wuerfel(t * 631, i), s = wuerfel(q, 2) - 0.5; luft.dazu(R.x - R.dx * 0.9 + s * 0.4, R.y + 0.5 + s * 0.5, R.z - R.dz * 0.9 + (q - 0.5) * 0.4, s * 2, -0.5 + q, (q - 0.5) * 2, 0.7 + 0.5 * q, 0.16 + 0.3 * q); }
    }
    luft.schritt(w.dt);
    // Solange die Kamera noch vor ihm steht, auf der Seite ohne Fahrer.
    ruf.zeig(o.x + vorn[0] * 1.6 - seit[0] * r * 1.25, o.y + r * 0.35, o.z + vorn[1] * 1.6 - seit[1] * r * 1.25, a - 0.12, 2.6, 2.7);
    zzz.forEach((s, i) => {
      const u = (t * 0.32 + i / 3) % 1, m = wach > WACH_S ? Math.sin(Math.PI * u) : 0;
      s.position.set(o.x + vorn[0] * 1.1 + seit[0] * (0.7 + u * 1.4) * r * 0.5, o.y + r * (0.35 + 0.95 * u), o.z + vorn[1] * 1.1 + seit[1] * (0.7 + u * 1.4) * r * 0.5);
      s.scale.setScalar(Math.max(0.001, m * (0.6 + 0.7 * u)));
    });
    schnarch += w.dt;
    if (wach > WACH_S && nah < 26 && schnarch > 4.4) { schnarch = 0; klang('reiseSchnarch', o, 0.8); }
  });
}

/** Ein Buchstabe ohne Blase, dunkel umrandet. */
function wortfrei(b: Buehne, in_: Group, wort: string, farbe: string): Sprite {
  const tx = gemalt(b, 128, 128, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "Arial Black", Arial, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a1a3a'; g.strokeText(wort, 64, 68); g.fillStyle = farbe; g.fillText(wort, 64, 68); });
  const m = new SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }), s = new Sprite(m);
  tx.addEventListener('dispose', () => m.dispose());
  s.renderOrder = 5;
  in_.add(s);
  return s;
}

function flaeche(tx: CanvasTexture, w: number, h: number): Mesh {
  const m = new MeshStandardMaterial({ name: 'spektakel:tafel', map: tx, roughness: 0.85 }), e = new PlaneGeometry(w, h), n = new Mesh(e, m);
  n.position.z = 0.012;
  return n;
}

// ------------------------------------------------------------------ Wal

const BLAU = '#2f7fd0', BLAU2 = '#1f5fa8', BAUCH = '#e9f4f2', RACHEN = '#7a1230', ZUNGE = '#ff7f96';
const bauchhell = (u: number, v: number): string => (Math.cos(v * TAU) < -0.35 ? BAUCH : u > 0.86 ? BLAU2 : BLAU);

/** Riesiger Comic-Wal, Maul nach +z, Kehle im Nullpunkt. */
function wal(w: Werkbank, haut: Riesenhaut): void {
  const { b, g } = w, [mx, mz] = WAL.maul, [sx, sz] = WAL.schwanz, l = Math.hypot(mx - sx, mz - sz), dx = (mx - sx) / l, dz = (mz - sz) / l, Y = 2.4;
  const ganz = new Group(), leib = new Group(), kiefer = new Group(), flosse = new Group();
  // Die Kehle liegt fünf Meter hinter der Maulspitze.
  ganz.position.set(mx - dx * 5, Y, mz - dz * 5); ganz.rotation.y = Math.atan2(dx, dz);
  ganz.add(leib); leib.add(kiefer); leib.add(flosse); g.add(ganz);
  glied(b, haut, leib, (f) => {
    f.rohr([[0, 0.4, 0.4, 3.9, 4.7], [0, 0.6, -4, 4.4, 5.0], [0, 0.5, -10, 4.1, 4.4], [0, 0.4, -16, 2.6, 2.8], [0, 1.0, -21, 1.2, 1.3], [0, 2.2, -24.5, 0.55, 0.8]], bauchhell, 0.06, { n: 40, m: 36, bezug: [0, 1, 0] });
    // Rachen, Unterkiefer mit Furchen, Zunge
    f.kugel(0, 0.2, 1.2, 4.1, 3.3, 1.1, RACHEN, 0.05, 18, 26);
    f.kugel(0, -2.2, 2.9, 4.5, 1.5, 5.0, (_, v) => (Math.sin(v * 70) > 0.75 ? '#c3dcdc' : BAUCH), 0.06, 20, 80);
    f.kugel(0, -1.1, 2.9, 3.95, 0.6, 4.4, RACHEN, 0.04, 14, 26);
    f.kugel(0, -0.75, 3.2, 2.0, 0.55, 3.8, ZUNGE, 0.12, 14, 24).kugel(0, -0.32, 3.2, 0.13, 0.12, 2.8, '#d95a74', 0.05, 8, 12);
    // Blasloch
    f.lage(0, 4.9, -2.0, Math.PI / 2).reif(0, 0, 0, 0.62, 0.22, BLAU2, 0.05, 28, 10).kugel(0, 0, 0.05, 0.55, 0.55, 0.08, '#0d2036').lage();
    // Brustflossen
    for (const e of [-1, 1]) f.rohr([[e * 3.9, -0.6, -4.6, 0.8, 0.3], [e * 6.4, -0.9, -6.0, 1.0, 0.24], [e * 8.4, -0.7, -8.2, 0.35, 0.12]], BLAU2, 0.05, { n: 14, m: 14, bezug: [0, 0, 1] });
  });
  // Oberkiefer: klappt um die Stirn, vorn sitzen Barten und die Augen.
  kiefer.position.set(0, 1.0, -0.4);
  glied(b, haut, kiefer, (f) => {
    f.kugel(0, 0.5, 2.6, 4.8, 3.5, 5.6, (u) => (u > 0.72 ? '#5c9fdc' : BLAU), 0.06, 26, 40);
    f.kugel(0, -0.75, 2.9, 4.2, 2.45, 5.0, RACHEN, 0.04, 16, 26);
    for (let i = 0; i < 17; i++) { const a = -1.35 + (2.7 * i) / 16; f.quader(Math.sin(a) * 4.05, -1.9, 2.8 + Math.cos(a) * 4.75, 0.2, 0.7, 0.2, '#fff6dc', 0.2, 0.4); }
    for (const e of [-1, 1]) f.kugel(e * 1.1, 1.2, 7.95, 0.24, 0.15, 0.15, BLAU2);
  });
  const augen = [-1, 1].map((e) => {
    const a = glied(b, haut, kiefer, (f) => { f.kugel(0, 0, 0, 0.98, 1.08, 0.72, '#fffdf4', 0.25).kugel(0, -0.05, 0.6, 0.4, 0.48, 0.2, '#14202e').kugel(0.14, 0.16, 0.76, 0.13, 0.15, 0.07, '#ffffff', 0.6); }, e * 3.0, 3.0, 4.6);
    a.rotation.set(-0.2, e * 0.55, 0);
    return a;
  });
  // Lid: halbe Schale, die sich von hinten über das Auge dreht.
  const lider = augen.map((a) => glied(b, haut, a, (f) => { f.netz.gitter(10, 24, (u, v, q) => { const c = u * 1.65, d = v * TAU; q.x = Math.sin(c) * Math.sin(d) * 1.05; q.y = Math.cos(c) * 1.15; q.z = Math.sin(c) * Math.cos(d) * 0.92; q.c.set(BLAU2); q.a = 0.06; }, true); }));
  // Schwanzflosse schlägt
  flosse.position.set(0, 2.2, -24.3);
  glied(b, haut, flosse, (f) => { for (const e of [-1, 1]) f.rohr([[0, 0, 0.3, 0.7, 0.4], [e * 2.4, 0.5, -1.2, 1.2, 0.26], [e * 4.9, 1.0, -3.2, 0.35, 0.12]], BLAU2, 0.05, { n: 14, m: 14, bezug: [0, 0, 1] }); });
  // Schaum, wo er im Wasser liegt
  const schaum = new Vielfach(g, 70, (f) => { f.kugel(0, 0, 0, 1, 0.22, 1, '#f3fbff', 0.2, 6, 12); }, 0.9), q = new Quaternion(), o = new Vector3();
  const wasser = new Luft(g, 220, '#c9efff', 0.4), igitt = wortblase(b, g, 'BÄH!\nSONNENCREME!', '#1f5fa8'), hunger = wortblase(b, g, 'AAAH!', '#1f5fa8');
  const loch = new Vector3(0, 5.2, -2.0), oben = new Vector3();

  let war = -1, seit = 99, laut = 0, klapp = 0.5, ruhe = 3;
  w.jeBild((t) => {
    const j = R.reise, an = j?.art === 'wal', nah = Math.hypot(R.x - mx, R.z - mz);
    if (an && j.n !== war) { war = j.n; seit = 0; laut = 0; }
    seit = an ? j.t : seit + w.dt;
    const drin = seit > 0.6 && seit < 2.3, kommt = !an && seit > 6 && nah < 55 && R.fahrt.schiene === 'C-KAMMO';
    // Maul: gähnt im Leerlauf, reißt auf, wenn jemand kommt, klappt zu, presst, klappt nach dem Niesen angewidert wieder auf.
    const will = seit < 0.5 ? 0.95 : drin ? -0.12 : seit < 3.6 ? 0.22 : seit < 6.5 ? 0.3 + 0.16 * Math.sin(seit * 11) : kommt ? 0.95 : 0.42 + 0.12 * Math.sin(t * 0.9);
    klapp += (will - klapp) * (1 - Math.exp(-w.dt * (drin ? 22 : 7)));
    kiefer.rotation.x = -klapp * 0.62;
    // Schluckt: eine Beule läuft durch ihn hindurch, dann bläht er sich auf.
    const beule = drin ? Math.sin(Math.PI * klemm((seit - 0.6) / 0.7)) : 0, druck = weich(1.2, 2.28, seit) * (seit < 2.34 ? 1 : Math.exp(-(seit - 2.34) * 6));
    leib.scale.set(1 + 0.1 * beule + 0.14 * druck, 1 - 0.06 * beule + 0.18 * druck, 1 - 0.05 * druck);
    leib.rotation.z = drin ? 0.07 * Math.sin(seit * 34) * druck : 0.02 * Math.sin(t * 0.8);
    ganz.position.y = Y + 0.22 * Math.sin(t * 1.1) - 0.5 * (seit > 2.34 && seit < 3.6 ? Math.exp(-(seit - 2.34) * 3) : 0);
    flosse.rotation.x = 0.25 * Math.sin(t * (drin ? 14 : 1.5));
    // Augen: blinzeln, werden beim Pressen groß
    const zu = seit > 2.34 && seit < 5 ? 0.62 : (t * 0.23) % 1 > 0.965 ? 1 : 0.12, a = 1 + 0.42 * druck;
    augen.forEach((e) => e.scale.setScalar(a));
    lider.forEach((e) => { e.rotation.x = -1.2 + 2.1 * zu; });
    // Fontäne: beim Ausspucken riesig, sonst alle paar Sekunden ein Schnaufer
    oben.copy(loch).applyMatrix4(leib.matrixWorld);
    const stark = seit > 2.28 && seit < 3.3 ? 1 : 0;
    if ((ruhe -= w.dt) < -0.5) { ruhe = 6 + 4 * wuerfel(t, 5); }
    const n = stark ? 7 : ruhe < 0 && seit > 7 ? 1 : 0;
    for (let i = 0; i < n; i++) { const s = wuerfel(t * 313, i), z = wuerfel(s, 7) * TAU, v = stark ? 3.2 : 1.1; wasser.dazu(oben.x, oben.y, oben.z, Math.cos(z) * v * s, (stark ? 26 : 9) * (0.6 + 0.4 * wuerfel(s, 9)), Math.sin(z) * v * s, stark ? 2.2 : 1.1, stark ? 0.2 + 0.36 * s : 0.14 + 0.12 * s); }
    wasser.schritt(w.dt, stark || seit < 6 ? 17 : 13);
    for (let i = 0; i < 70; i++) {
      const u = i / 70, e = i % 2 ? 1 : -1, zl = 7.0 - u * 31, br = zl > 0 ? Math.sqrt(Math.max(0, 1 - (zl / 7.4) ** 2)) * 4.2 : 4.7 * (1 - weich(8, 26, -zl) * 0.8), s = 0.55 + 0.4 * wuerfel(i, 3) + 0.14 * Math.sin(t * 1.6 + i);
      schaum.setze(i, o.set(ganz.position.x + dx * zl + dz * e * (br + 0.3), -0.92, ganz.position.z + dz * zl - dx * e * (br + 0.3)), q, s);
    }
    schaum.fertig();
    // Ton an festen Stellen des Ablaufs
    const takte: readonly (readonly [number, string, number])[] = [[0.5, 'reiseSchluck', 1], [1.05, 'reiseBlubb', 0.9], [1.6, 'reiseBlubb', 1], [2.28, 'reiseFontaene', 1], [2.95, 'reiseRuelps', 1]];
    while (an && laut < takte.length && seit >= takte[laut]![0]) { klang(takte[laut]![1], ganz.position, takte[laut]![2]); laut++; }
    igitt.zeig(ganz.position.x + dx * 3, Y + 8.6, ganz.position.z + dz * 3, seit - 2.5, 4, 5);
    hunger.zeig(ganz.position.x + dx * 4, Y + 9, ganz.position.z + dz * 4, kommt && nah < 40 ? 0.4 + (40 - nah) * 0.03 : 0, 9, 4);
  });
}

// ------------------------------------------------------------------ Padel-Krabben

/** Eine Runde zwischen den Krabben, solange niemand kommt (s je Schlag). */
const SCHLAG_S = 1.5, BOGEN_M = 13, WASSER = -0.7;

interface Krabbe { readonly ort: readonly [number, number, number]; readonly trifft: Vector3; readonly gruppe: Group; readonly arm: Group; readonly schulter: Vector3; readonly augen: Group[]; readonly seite: 1 | -1 }

function krabbe(b: Buehne, in_: Group, haut: Riesenhaut, ort: readonly [number, number, number], zu: readonly [number, number, number], trifft: readonly [number, number, number], farbe: string, band: string, ball: string): Krabbe {
  const g = new Group(), [x, z, y] = ort, yaw = Math.atan2(zu[0] - x, zu[1] - z);
  g.position.set(x, y, z); g.rotation.y = yaw;
  in_.add(g);
  const lok = new Vector3(trifft[0] - x, trifft[2] - y, trifft[1] - z).applyAxisAngle(new Vector3(0, 1, 0), -yaw), seite: 1 | -1 = lok.x >= 0 ? 1 : -1;
  glied(b, haut, g, (f) => {
    f.kugel(0, 2.35, 0, 2.5, 1.35, 1.75, (u) => (u > 0.62 ? '#ffd9a8' : farbe), 0.08, 22, 34);
    // Schweißband, Mund, Beine, freie Schere
    f.lage(0, 2.95, 0).netz.gitter(4, 40, (u, v, o) => { const a = v * TAU, q = 1.02 - 0.05 * u; o.x = Math.sin(a) * 2.27 * q; o.y = (u - 0.5) * 0.5; o.z = Math.cos(a) * 1.6 * q; o.c.set(Math.abs(u - 0.5) < 0.2 ? ball : band); o.a = 0.2; }, true);
    f.lage();
    f.rohr([[-0.6, 2.0, 1.72, 0.09], [0, 1.78, 1.82, 0.12], [0.6, 2.0, 1.72, 0.09]], '#7a1a14');
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const q = -0.9 + i * 0.85; f.rohr([[e * 2.0, 1.8, q, 0.24], [e * 3.3, 2.3, q * 1.5, 0.2], [e * 3.9, 0.9, q * 1.8, 0.14], [e * 4.05, 0, q * 1.9, 0.05]], farbe, 0.08, { n: 14, m: 10 }); }
    const s = -seite;
    f.rohr([[s * 2.1, 2.6, 0.8, 0.36], [s * 3.1, 3.3, 1.5, 0.3], [s * 3.3, 4.3, 1.9, 0.34]], farbe, 0.08, { n: 10, m: 12 });
    f.kugel(s * 3.3, 5.0, 2.0, 0.6, 0.72, 0.5, farbe, 0.08).rohr([[s * 3.0, 5.4, 2.0, 0.28], [s * 2.95, 6.1, 2.05, 0.16], [s * 3.15, 6.5, 2.1, 0.04]], farbe, 0.08, { n: 8, m: 10 }).rohr([[s * 3.65, 5.4, 2.0, 0.24], [s * 3.8, 6.0, 2.05, 0.14], [s * 3.55, 6.4, 2.1, 0.04]], farbe, 0.08, { n: 8, m: 10 });
  });
  const augen = [-1, 1].map((e) => glied(b, haut, g, (f) => { f.rohr([[0, 0, 0, 0.17], [0, 1.1, 0.1, 0.14]], farbe, 0.08, { n: 5, m: 10 }).kugel(0, 1.5, 0.15, 0.52, 0.56, 0.5, '#fffdf4', 0.28).kugel(0, 1.5, 0.56, 0.2, 0.25, 0.12, '#14202e'); }, e * 0.75, 3.45, 0.7));
  // Schlagarm: zeigt nach +z, der Schläger sitzt am Ende genau dort, wo er den Ball trifft.
  const schulter = new Vector3(seite * 2.1, 2.7, 0.8), arm = new Group(), lang = schulter.distanceTo(lok);
  arm.position.copy(schulter);
  g.add(arm);
  glied(b, haut, arm, (f) => {
    const k = lang - 1.55;
    f.rohr([[0, 0, 0, 0.36], [0, -0.35, k * 0.45, 0.3], [0, 0, k - 0.75, 0.36]], farbe, 0.08, { n: 14, m: 12 }).kugel(0, 0, k - 0.55, 0.5, 0.42, 0.55, farbe, 0.08);
    f.rohr([[0, 0, k - 0.5, 0.13], [0, 0, k + 0.35, 0.12]], '#1c2430', 0, { n: 3, m: 10 });
    f.kugel(0, 0, lang, 0.16, 1.05, 1.3, band, 0.15, 18, 32, 0.9);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.2 + 0.055 * i; f.kugel(0.13, Math.sin(a) * r * 0.85, lang + Math.cos(a) * r, 0.06, 0.09, 0.09, '#1c2430', 0, 6, 8).kugel(-0.13, Math.sin(a) * r * 0.85, lang + Math.cos(a) * r, 0.06, 0.09, 0.09, '#1c2430', 0, 6, 8); }
  });
  return { ort, trifft: lok, gruppe: g, arm, schulter, augen, seite };
}

const ZIEL = new Vector3(), RUHE = new Vector3(), HOL = new Vector3(), NACH = new Vector3();
/** Arm zur Zeit s vor (negativ) oder nach dem Treffer: ausholen, durchziehen, zurück. */
function schwung(k: Krabbe, s: number): void {
  RUHE.set(k.schulter.x + k.seite * 1.2, k.schulter.y + 2.2, k.schulter.z + 1.6);
  HOL.set(k.schulter.x + k.seite * 2.4, k.trifft.y - 0.6, k.schulter.z - 2.6);
  NACH.set(k.schulter.x - k.seite * 2.2, k.trifft.y + 2.6, k.schulter.z + 2.4);
  if (s < -0.5 || s > 0.75) ZIEL.copy(RUHE);
  else if (s < -0.16) ZIEL.copy(RUHE).lerp(HOL, weich(-0.5, -0.16, s));
  else if (s < 0) ZIEL.copy(HOL).lerp(k.trifft, (s + 0.16) / 0.16);
  else if (s < 0.2) ZIEL.copy(k.trifft).lerp(NACH, s / 0.2);
  else ZIEL.copy(NACH).lerp(RUHE, weich(0.2, 0.75, s));
  ZIEL.applyMatrix4(k.gruppe.matrixWorld);
  k.arm.lookAt(ZIEL);
}

function krabben(w: Werkbank, haut: Riesenhaut): void {
  const { b, g } = w, L = KRABBEN.land, F = KRABBEN.floss;
  const kL = krabbe(b, g, haut, L, F, KRABBEN.trefferL, '#ff5a36', '#ffffff', '#2b6fe0'), kF = krabbe(b, g, haut, F, L, KRABBEN.trefferF, '#ff9a1f', '#ffffff', '#e0307a');
  // Floß aus Bambus mit Hochsitz: So sieht man die zweite Krabbe über die Welle hinweg.
  const floss = glied(b, haut, g, (f) => {
    for (let i = 0; i < 11; i++) f.rohr([[-5.4, 0, -4.4 + i * 0.88, 0.42], [5.4, 0, -4.4 + i * 0.88, 0.42]], (u) => (Math.sin(u * 44) > 0.93 ? '#8a5f2c' : i % 2 ? '#d9b063' : '#c99a4a'), 0.05, { n: 26, m: 10 });
    for (const x of [-3.8, 3.8]) f.rohr([[x, 0.4, -4.9, 0.16], [x, 0.4, 4.9, 0.16]], '#7a5a34', 0, { n: 4, m: 8 });
    const u = WASSER + 0.35 - (F[2] - 0.45);
    for (let i = 0; i < 9; i++) f.rohr([[-7, u, -6 + i * 1.5, 0.62], [7, u, -6 + i * 1.5, 0.62]], (q) => (Math.sin(q * 44) > 0.93 ? '#8a5f2c' : i % 2 ? '#d9b063' : '#c99a4a'), 0.05, { n: 26, m: 10 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) f.rohr([[x * 5.6, u, z * 5.0, 0.3], [x * 4.4, 0, z * 3.8, 0.24]], '#8a5f2c', 0, { n: 4, m: 10 });
    for (const x of [-1, 1]) f.rohr([[x * 5.5, u + 0.4, -4.9, 0.14], [x * 4.5, -0.4, 3.7, 0.14]], '#a97838', 0, { n: 4, m: 8 }).rohr([[x * 5.5, u + 0.4, 4.9, 0.14], [x * 4.5, -0.4, -3.7, 0.14]], '#a97838', 0, { n: 4, m: 8 });
  }, F[0], F[2] - 0.45, F[1]);
  floss.rotation.y = kF.gruppe.rotation.y;
  const ball = glied(b, haut, g, (f) => { f.kugel(0, 0, 0, 0.8, 0.8, 0.8, '#d5f52a', 0.45, 16, 22); });
  const aus = wortblase(b, g, 'AUS!', '#e0307a'), drin = wortblase(b, g, 'WAR DRIN!', '#2b6fe0'), staub = new Luft(g, 40, '#f4ffd0', 0.4);
  const tL = new Vector3(KRABBEN.trefferL[0], KRABBEN.trefferL[2] + 0.6, KRABBEN.trefferL[1]), tF = new Vector3(KRABBEN.trefferF[0], KRABBEN.trefferF[2] + 0.6, KRABBEN.trefferF[1]), p = new Vector3();
  let war = -1, seit = 99, schlag = 0, uhr = 0, letzter = -1;
  w.jeBild((t) => {
    const j = R.reise, an = j?.art === 'padel';
    if (an && j.n !== war) { war = j.n; schlag = 0; }
    seit = an ? j.t : seit + w.dt;
    if (an) uhr = 0; else if (seit > 7) uhr += w.dt;
    const spiel = !an && seit > 7, u = (uhr / SCHLAG_S) % 1, zug = Math.floor(uhr / SCHLAG_S), hin = zug % 2 === 0;
    ball.visible = spiel;
    if (spiel) {
      const [von, nach] = hin ? [tL, tF] : [tF, tL];
      p.copy(von).lerp(nach, u); p.y += 4 * BOGEN_M * u * (1 - u);
      ball.position.copy(p); ball.rotation.x = t * 9;
      if (zug !== letzter) { letzter = zug; klang('reisePlopp', von, 0.55); }
    } else letzter = -1;
    // Zeit bis zum nächsten oder seit dem letzten eigenen Treffer
    const s1 = SCHLAEGE[0], s2 = SCHLAEGE[1], s3 = SCHLAEGE[2];
    const naechst = (zeiten: readonly number[]): number => zeiten.reduce((m, z) => (Math.abs(seit - z) < Math.abs(m) ? seit - z : m), 9);
    const imSpiel = (dran: boolean): number => (dran ? (u < 0.5 ? u : 9 / SCHLAG_S) : u - 1) * SCHLAG_S;
    schwung(kL, spiel ? imSpiel(hin) : naechst([s1, s3]));
    schwung(kF, spiel ? imSpiel(!hin) : naechst([s2]));
    for (const k of [kL, kF]) {
      const nr = k === kL ? 0 : 1, hopp = Math.abs(Math.sin(t * 4.2 + nr * 1.5)) * 0.22, stolz = !an && seit < 7 ? Math.abs(Math.sin(seit * 9 + nr)) * 0.5 : 0;
      k.gruppe.position.y = k.ort[2] + hopp + stolz;
      k.gruppe.updateMatrixWorld();
      // Augen folgen dem Ball, und der Ball ist manchmal der Fahrer.
      ZIEL.set(spiel ? p.x : R.x, spiel ? p.y : R.y, spiel ? p.z : R.z);
      k.gruppe.worldToLocal(ZIEL);
      for (const a of k.augen) { a.rotation.y = Math.max(-0.9, Math.min(0.9, Math.atan2(ZIEL.x, Math.max(0.5, ZIEL.z)))); a.rotation.x = -Math.max(-0.3, Math.min(0.7, Math.atan2(ZIEL.y - 4.5, 12))); }
    }
    while (an && schlag < 3 && seit >= SCHLAEGE[schlag]!) {
      const o = schlag === 1 ? tF : tL;
      klang('reisePlopp', R, 1, schlag);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; staub.dazu(o.x, o.y, o.z, Math.cos(a) * 5, 2 + 2 * wuerfel(i), Math.sin(a) * 5, 0.5, 0.35); }
      if (schlag === 2) klang('reiseUuh', o, 1);
      schlag++;
    }
    staub.schritt(w.dt);
    // Nach dem letzten Schmetterball wird gestritten, während der Ball noch fliegt.
    aus.zeig(F[0], F[2] + 7.2, F[1], seit - 3.3, 4.4, 5.2);
    drin.zeig(L[0], L[2] + 7.2, L[1], seit - 3.7, 4.2, 5.2);
  });
}

// ------------------------------------------------------------------ Straße

/** Canggu: Wer es nicht übers Dach schafft und in den Verkehr fällt, wird angehupt. */
function hupen(w: Werkbank): void {
  const ruf = wortblase(w.b, w.g, 'HUP! HUP!', '#c9251d');
  let a = 99, x = 0, z = 0;
  w.beiTat((T0) => { if (T0.art === 'sturz' && T0.z < -0.5 && T0.z > -12.5 && T0.y < 3) { a = 0; x = T0.x; z = T0.z; klang('reiseHupe', T0, 1); } });
  w.jeBild(() => { a += w.dt; ruf.zeig(x + 1.6, 3.6, z - 0.6, a - 0.15, 2, 1.7); });
}

export function reisenBild(b: Buehne, built: BuiltLevel): void {
  const id = built.def.id;
  randPortale(b, built);
  if (!built.def.reisen?.length) return;
  eigenheit(b, built, (w) => {
    const haut = riesenhaut(b, 0.45);
    if (id === 'canggu') { gong(w, haut, GONG_C, [1, 0], 'C-GONG'); wal(w, haut); hupen(w); }
    if (id === 'kohPhangan') gong(w, haut, GONG_K, [0, 1], 'K-GONG');
    if (id === 'uluwatu') krabben(w, haut);
  }, true);
}
