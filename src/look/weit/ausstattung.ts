/**
 * src/look/weit/ausstattung.ts: Kleinkram, der einen Ort bewohnt aussehen lässt: Gruppen aus gescannten Gegenständen, Reklametafeln,
 * Schilder an Pfosten, Säulen mit Leitungen und Feuerlöschern. Nur Bild, keine Kollision: Aufstellen, wo niemand fährt.
 */
import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { drawText } from '../glyphs';
import type { FundusId } from '../fundus';
import { scale, type Frame, type Kit, type Tint } from '../kit';
import { rng } from '../noise';

/** Gegenstand, Versatz quer und längs in m, Drehung, Maß, Höhe. */
type Teil = readonly [id: FundusId, a: number, d: number, dreh?: number, mass?: number, y?: number];
const GRUPPE = {
  baustelle: [['concrete_road_barrier', -0.9, 0, 4], ['concrete_road_barrier', 0.8, 0.1, -5], ['cement_bag', 1.9, -0.3, 30], ['cement_bag', 1.95, -0.25, 12, 1, 0.18], ['cement_bag', 1.88, -0.32, 48, 1, 0.35], ['hand_truck', -1.9, -0.5, 200], ['plastic_crate_02', 2.4, 0.3, 20]],
  muell: [['tonne', 0, 0, 5], ['tonne', 0.85, 0.05, -8], ['trashbag', -0.7, 0.2, 40, 1.2], ['trashbag', -0.5, 0.65, 160], ['cardboard_box_01', 1.6, 0.1, 25, 1.3], ['cardboard_box_01', 1.65, 0.15, 70, 1.1, 0.44], ['cardboard_box_01', 1.3, 0.65, -20, 1.2]],
  technik: [['utility_box_02', 0, 0, 0], ['utility_box_02', 1.05, 0, 0, 0.9], ['plastic_crate_01', 1.9, 0.3, 30], ['propane_tank', -0.8, 0.1, 0, 1.3], ['propane_tank', -1.15, 0.2, 60, 1.3]],
  werkstatt: [['tool_cart', 0, 0, 8], ['old_tyre', 1.35, 0.1, 10, 1.1, 0.33], ['old_tyre', 1.42, 0.02, 14, 1.1, 0.34], ['old_tyre', 1.5, -0.1, 18, 1.1, 0.36], ['barrel_03', -1.2, 0, 0], ['Barrel_01', -1.15, 0.7, 40], ['metal_tool_chest', 0.1, 0, 4, 1, 0.96], ['WetFloorSign_01', 2.2, 0.8, 20]],
  lager: [['wooden_crate_02', 0, 0, 90, 1.4], ['wooden_crate_02', 0.05, 0.02, 84, 1.3, 0.63], ['wooden_crate_01', 1.2, 0.1, 15, 1.6], ['cardboard_box_01', 1.2, 0.1, 40, 1.4, 0.54], ['industrial_storage_cart', -1.6, 0, 10], ['plastic_crate_02', 1.9, 0.5, 60, 1.3], ['barrel_03', -2.7, 0.1, 0]],
  cafe: [['outdoor_table_chair_set_01', 0, 0, 90, 1], ['outdoor_table_chair_set_01', 2.3, 0.2, 75, 1], ['standing_chalkboard_01', -1.6, 0.6, 15], ['planter_box_01', 3.7, 0, 90], ['potted_plant_01', -2.2, -0.1, 30]],
  markt: [['wooden_crate_01', 0, 0, 0, 1.5], ['wooden_crate_01', 0.05, 0.02, 6, 1.5, 0.5], ['wicker_basket_01', 1, 0.1, 20, 2], ['wicker_basket_01', 1.75, 0, 80, 2.2], ['plastic_crate_02', -1.2, 0.1, 12, 1.4], ['plastic_crate_01', -1.15, 0.1, 40, 1.4, 0.36], ['plastic_monobloc_chair_01', 2.6, 0.2, 200]],
  sitzen: [['painted_wooden_bench', 0, 0, 0, 1.25], ['planter_box_03', 1.6, 0, 0], ['planter_box_03', -1.6, 0, 0], ['tonne', 2.6, 0, 0, 0.8]],
} satisfies Record<string, readonly Teil[]>;
export type GruppenArt = keyof typeof GRUPPE;

/** Gruppe vor einer Wand: f = Rahmen (a entlang, d in den Raum), dreh richtet sich nach ihm. Seltenes Fehlen einzelner Stücke macht jede Gruppe anders. */
export function gruppe(k: Kit, art: GruppenArt, f: Frame, a: number, d: number, seed: number, y = 0): void {
  const r = rng(seed * 37 + 11), g = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI, s = r() < 0.5 ? -1 : 1;
  for (const [id, da, dd, dreh = 0, mass = 1, h = 0] of GRUPPE[art] as readonly Teil[]) {
    if (h === 0 && r() < 0.14) { if (id !== 'tool_cart') continue; }
    k.fundus(id, f.p(a + s * da + (r() - 0.5) * 0.12, y + h, d + dd + (r() - 0.5) * 0.08), { dreh: g + s * dreh + (r() - 0.5) * 8, mass });
  }
}

/** Säule mit Fallrohr, Kabelrohr, Feuerlöscher oder Schaltkasten. b = Kantenlänge, y0 = Fuß. */
export function saeulentechnik(k: Kit, x: number, y0: number, z: number, b: number, hoch: number, seed: number, rohr: Tint = '#6d7378'): void {
  const r = rng(seed * 19 + 3), h = b / 2, s = r() < 0.5 ? -1 : 1, z1 = z + s * (h + 0.075), xr = x + (r() - 0.5) * b * 0.5;
  k.tube('guss', [[xr, y0 + 0.12, z1], [xr, y0 + hoch, z1]], 0.055, 8, rohr, { cap: false });
  for (let y = y0 + 0.7; y < y0 + hoch - 0.2; y += 1.5) k.block('guss', xr, y, z1 - s * 0.03, 0.17, 0.05, 0.1, scale(rohr, 0.7));
  const q = r() < 0.5 ? -1 : 1, xs = x + q * h;
  if (r() < 0.45) {
    k.block('lack', xs + q * 0.015, y0 + 0.85, z, 0.03, 0.95, 0.44, '#e9e5dc', 0, '');
    k.fundus('korean_fire_extinguisher_01', [xs + q * 0.17, y0 + 0.95, z], { dreh: q * 90 });
    k.block('lack', xs + q * 0.02, y0 + 1.86, z, 0.03, 0.3, 0.3, '#b3201c', 0, '');
  } else {
    k.block('lack', xs + q * 0.1, y0 + 1.1, z, 0.2, 0.7, 0.46, '#8b9196', 0, '');
    k.block('guss', xs + q * 0.205, y0 + 1.42, z + 0.16, 0.02, 0.1, 0.03, '#26292b', 0, '');
    k.tube('guss', [[xs + q * 0.06, y0 + 1.8, z - 0.1], [xs + q * 0.06, y0 + hoch, z - 0.1]], 0.022, 6, rohr, { cap: false });
    k.tube('guss', [[xs + q * 0.06, y0 + 1.8, z + 0.05], [xs + q * 0.06, y0 + hoch, z + 0.05]], 0.016, 6, rohr, { cap: false });
  }
  // Rußrand am Säulenfuß, bei jeder dritten lehnt ein abgenutzter Leitkegel am Pfeiler
  for (const [i, g] of [0.34, 0.28, 0.33].entries()) k.block('guss', x, y0 + [0, 0.34, 0.62][i]!, z, b + 0.012, g, b + 0.012, ['#23211f', '#34312e', '#47443f'][i]!, 0, 'bu');
  if (r() < 0.36) {
    const cx = x - q * (h + 0.26), cz = z + (r() - 0.5) * 0.3, ton = scale('#cf5426', 0.75 + r() * 0.3);
    k.block('gummi', cx, y0, cz, 0.36, 0.035, 0.36, '#242321', r() * 40); k.tube('lack', [[cx, y0 + 0.03, cz], [cx, y0 + 0.56, cz]], [0.125, 0.03], 12, ton);
    k.tube('lack', [[cx, y0 + 0.27, cz], [cx, y0 + 0.4, cz]], [0.09, 0.066], 12, '#c9c4b8', { cap: false });
  }
}

/** Reklametafel: Blechtafel auf Stahlgerüst, Laufsteg, drei Strahler davor. Das Bild hängt plakat() davor. a = Mitte, y = Unterkante. */
export function tafelbau(k: Kit, f: Frame, a: number, y: number, w: number, h: number, licht: Tint, eisen: Tint = '#33383c'): void {
  const l = a - w / 2, r = a + w / 2;
  k.box('corr', f, l, r, y, y + h, -0.18, -0.04, '#565b5e');
  for (const [p, q, u, v] of [[l - 0.12, r + 0.12, y - 0.14, y], [l - 0.12, r + 0.12, y + h, y + h + 0.14], [l - 0.12, l, y, y + h], [r, r + 0.12, y, y + h]] as const) k.box('guss', f, p, q, u, v, -0.2, 0.08, eisen);
  for (let i = 0; i <= 4; i++) { const p = l + 0.3 + ((w - 0.6) * i) / 4; k.box('guss', f, p - 0.07, p + 0.07, y - 1.6, y + h, -0.42, -0.2, eisen); k.tube('guss', [f.p(p, y - 1.5, -0.3), f.p(p, y + h * 0.7, -0.3)], 0.05, 6, eisen); }
  k.box('riffel', f, l, r, y - 0.32, y - 0.27, 0.05, 0.72, '#7c8184');
  for (const e of [0.35, 0.72]) k.tube('guss', [f.p(l, y - 0.27 + e, 0.72), f.p(r, y - 0.27 + e, 0.72)], 0.02, 5, eisen, { cap: false });
  for (let i = 0; i <= 6; i++) k.tube('guss', [f.p(l + (w * i) / 6, y - 0.3, 0.72), f.p(l + (w * i) / 6, y + 0.45, 0.72)], 0.02, 5, eisen, { cap: false });
  for (const e of [-0.32, 0, 0.32]) {
    const p = a + e * w;
    k.tube('guss', [f.p(p, y + h + 0.1, 0), f.p(p, y + h + 0.62, 0.5), f.p(p, y + h + 0.6, 1.15)], 0.028, 6, eisen);
    k.box('lack', f, p - 0.3, p + 0.3, y + h + 0.44, y + h + 0.62, 1, 1.34, eisen);
    k.box('glow', f, p - 0.26, p + 0.26, y + h + 0.42, y + h + 0.44, 1.04, 1.3, licht);
  }
}

/** Gedrucktes Plakat mit Bahnen, Falten, Regenspuren. leuchtet = Anteil Eigenlicht durch die Strahler. */
export function plakat(w: number, h: number, seed: number, o: { himmel: readonly [string, string, string]; gross: string; klein?: string; farbe?: string; motiv?: (g: CanvasRenderingContext2D, W: number, H: number) => void; leuchtet?: number }): Mesh {
  const c = document.createElement('canvas'), W = (c.width = 1024), H = (c.height = Math.round((1024 * h) / w)), g = c.getContext('2d')!, r = rng(seed * 71 + 9);
  const v = g.createLinearGradient(0, 0, 0, H);
  o.himmel.forEach((f, i) => v.addColorStop(i / 2, f)); g.fillStyle = v; g.fillRect(0, 0, W, H);
  o.motiv?.(g, W, H);
  drawText(g, o.gross, W * 0.5, H * (o.klein ? 0.36 : 0.5), { size: Math.min(H * 0.4, (W * 1.05) / o.gross.length), weight: 0.17, fill: o.farbe ?? '#fff1d4' });
  if (o.klein) drawText(g, o.klein, W * 0.5, H * 0.72, { size: Math.min(H * 0.15, (W * 1.05) / o.klein.length), weight: 0.13, fill: o.farbe ?? '#fff1d4' });
  // Papierbahnen, Regenspuren, ausgeblichene und abgerissene Stellen
  for (let i = 1; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect((W * i) / 6, 0, 1.5, H); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect((W * i) / 6 + 1.5, 0, 2, H); }
  for (let i = 0; i < 46; i++) { const x = r() * W, l = H * (0.2 + r() * 0.8), b = 2 + r() * 9, s = g.createLinearGradient(0, 0, 0, l), t = 0.05 + 0.14 * r(); s.addColorStop(0, `rgba(30,24,18,${t})`); s.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = s; g.fillRect(x, 0, b, l); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '235,228,214' : '40,34,28'},${0.03 + r() * 0.07})`; g.beginPath(); g.ellipse(r() * W, r() * H, 3 + r() * 40, 2 + r() * 16, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 5; i++) { const x = r() < 0.5 ? r() * W * 0.14 : W - r() * W * 0.14, y = r() < 0.5 ? 0 : H; g.fillStyle = '#b8b0a2'; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 7; q++) g.lineTo(x + (r() - 0.3) * 60, Math.abs(y - r() * H * 0.16)); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  const m = new MeshStandardMaterial({ map: t, roughness: 0.62, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.leuchtet ?? 0.35 });
  return new Mesh(new PlaneGeometry(w, h), m);
}

/** Kastenschild an zwei Pfosten: Gehäuse, Rahmen, Pfosten mit Fußplatte. Die Schrift hängt schild() davor. y = Unterkante des Kastens. */
export function pfostenschild(k: Kit, f: Frame, a: number, d: number, y: number, w: number, h: number, eisen: Tint, rand: Tint): void {
  for (const s of [-1, 1]) { const p = a + s * (w / 2 - 0.12); k.tube('guss', [f.p(p, 0, d), f.p(p, y + h, d)], 0.05, 8, '#777d82'); k.box('guss', f, p - 0.14, p + 0.14, 0, 0.03, d - 0.14, d + 0.14, '#5b6064'); }
  k.box('lack', f, a - w / 2, a + w / 2, y, y + h, d - 0.02, d + 0.2, eisen);
  for (const [p, q, u, v] of [[-w / 2, w / 2, y, y + 0.05], [-w / 2, w / 2, y + h - 0.05, y + h], [-w / 2, -w / 2 + 0.05, y, y + h], [w / 2 - 0.05, w / 2, y, y + h]] as const) k.box('lack', f, a + p, a + q, u, v, d + 0.2, d + 0.235, rand);
}

/** Warnstreifen, wie mit Schablone gemalt: schmales Schachbrett entlang einer Wand. */
export function schachband(k: Kit, f: Frame, a0: number, a1: number, y: number, z: number, d: number, hell: Tint, dunkel: Tint): void {
  const n = Math.round((a1 - a0) / z), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) k.box('strich', f, a0 + i * w, a0 + (i + 1) * w, y + j * z, y + (j + 1) * z, d, d + 0.006, (i + j) % 2 ? dunkel : hell, 'btulr');
}
