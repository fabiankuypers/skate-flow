/** src/film/requisiten.ts: Dinge in den Filmszenen: Sandwiches, Liefertasche, Klemmbrett, Kreide, Jackett, goldene Luftmatratze, Kamera, Anmeldetafel. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CapsuleGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3, type Material } from 'three';
import { DEFAULT_BOARD } from '../core/types';
import { createBoardModel } from '../render/skater/board';

const stoff = (color: string, roughness = 0.85, metalness = 0): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness, metalness });
const netz = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh => { const n = new Mesh(g, m); n.position.set(x, y, z); n.castShadow = n.receiveShadow = true; return n; };
function gemalt(b: number, h: number, male: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas'); c.width = b; c.height = h; male(c.getContext('2d')!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Eingewickeltes Sandwich, 24 cm, längs auf x. biss: am Ende ausgewickelt und angebissen. */
export function sandwich(biss = false): Group {
  const g = new Group(), papier = new MeshStandardMaterial({ roughness: 0.8, map: gemalt(256, 128, (c) => {
    c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#c93f2c'; c.lineWidth = 9; for (let x = -128; x < 256; x += 42) { c.beginPath(); c.moveTo(x, 128); c.lineTo(x + 64, 0); c.stroke(); }
    c.strokeStyle = 'rgba(120,105,80,.35)'; c.lineWidth = 2; for (let i = 0; i < 22; i++) { const x = (i * 53) % 256, y = (i * 37) % 128; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y + ((i * 13) % 17) - 8); c.stroke(); }
  }) });
  const l = biss ? 0.05 : 0.18, k = netz(new CapsuleGeometry(0.036, l, 6, 16), papier, biss ? 0.065 : 0); k.rotation.z = Math.PI / 2; k.scale.z = 1.12; g.add(k);
  if (biss) {
    // Die vordere Hälfte ist ausgewickelt; an der Bissstelle sieht man den Belag, dahinter steht das Papier zerknüllt ab.
    const R = 0.034, brot = stoff('#c98a45', 0.7), schnitt = new MeshStandardMaterial({ roughness: 0.7, map: gemalt(128, 128, (c) => {
      c.fillStyle = '#b9763a'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#f3dfb4'; c.beginPath(); c.arc(64, 64, 57, 0, 7); c.fill();
      for (const [f, y, h] of [['#5f9a3a', 48, 12], ['#d8412f', 58, 13], ['#f1cf62', 70, 9], ['#a8503c', 78, 9]] as const) { c.fillStyle = f; c.beginPath(); for (let x = 4; x <= 124; x += 8) c.lineTo(x, y + Math.sin(x * 0.4) * 3); for (let x = 124; x >= 4; x -= 8) c.lineTo(x, y + h + Math.sin(x * 0.5) * 3); c.fill(); }
    }) });
    const laib = netz(new CylinderGeometry(R, R, 0.11, 20, 6), brot, -0.02); laib.rotation.z = Math.PI / 2; laib.scale.z = 1.12; g.add(laib);
    // Der Biss: Das Ende ist schräg und wellig abgenommen
    const o = laib.geometry.getAttribute('position'); for (let i = 0; i < o.count; i++) if (o.getY(i) > 0.05) o.setY(i, 0.05 - 0.022 * Math.max(0, o.getX(i) / R + 0.2) - 0.006 * Math.abs(Math.sin(o.getZ(i) * 150)));
    laib.geometry.computeVertexNormals(); laib.material = [brot, schnitt, brot] as unknown as Material;
    const kragen = new CylinderGeometry(0.052, 0.035, 0.035, 22, 3, true), q = kragen.getAttribute('position'), weiss = new MeshStandardMaterial({ color: '#f4efe2', roughness: 0.85, side: DoubleSide });
    for (let i = 0; i < q.count; i++) { const w = Math.atan2(q.getZ(i), q.getX(i)), h = (q.getY(i) + 0.0175) / 0.035, m = 1 + h * 0.16 * Math.sin(w * 5) + h * 0.1 * Math.sin(w * 9 + 1); q.setXYZ(i, q.getX(i) * m, q.getY(i) + h * 0.008 * Math.sin(w * 7), q.getZ(i) * m); }
    kragen.computeVertexNormals(); const kr = netz(kragen, weiss, 0.03); kr.rotation.z = Math.PI / 2; g.add(kr);
  }
  return g;
}

/** Schultergurt von der Tasche über die Schulter, vorn herunter und unter dem Arm zurück. Rechte Seite, Maße an Sub abgelesen. */
const GURT = [[0.12, 0.15, 0.03], [0.13, 0.27, -0.03], [0.133, 0.3, -0.11], [0.135, 0.24, -0.215], [0.14, 0.08, -0.285], [0.155, -0.08, -0.285], [0.19, -0.18, -0.18], [0.2, -0.21, -0.06], [0.15, -0.21, 0.03]] as const;
/** Flaches Band entlang einer Kurve, quer zu x. */
function band(punkte: readonly Vector3[], breit: number): BufferGeometry {
  const n = 40, p = new CatmullRomCurve3([...punkte]).getSpacedPoints(n), pos: number[] = [], idx: number[] = [];
  p.forEach((q, i) => { pos.push(q.x - breit / 2, q.y, q.z, q.x + breit / 2, q.y, q.z); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Tasche am Knochen spine_03 von Sub. */
export const TASCHE_AM_RUECKEN = [0, 0.03, 0.085] as const;
/** Liefertasche als Rucksack, dazu das Brett quer hinten drauf geschnallt. Ursprung am Rücken, +z zeigt vom Rücken weg. */
export function liefertasche(mitBrett = true): { readonly gruppe: Group; dispose(): void } {
  const g = new Group(), rot = stoff('#c9432b', 0.75), dunkel = stoff('#23262b', 0.8), gurtStoff = stoff('#23262b', 0.8);
  gurtStoff.side = DoubleSide;
  const kasten = new Shape(); const b = 0.19, h = 0.4, r = 0.035;
  kasten.moveTo(-b + r, 0); kasten.lineTo(b - r, 0); kasten.quadraticCurveTo(b, 0, b, r); kasten.lineTo(b, h - r); kasten.quadraticCurveTo(b, h, b - r, h); kasten.lineTo(-b + r, h); kasten.quadraticCurveTo(-b, h, -b, h - r); kasten.lineTo(-b, r); kasten.quadraticCurveTo(-b, 0, -b + r, 0);
  const k = netz(new ExtrudeGeometry(kasten, { depth: 0.22, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), rot, 0, -0.26, 0.02); g.add(k);
  g.add(netz(new BoxGeometry(0.405, 0.012, 0.25), dunkel, 0, 0.09, 0.13));
  const schild = netz(new PlaneGeometry(0.26, 0.2), new MeshStandardMaterial({ roughness: 0.7, map: gemalt(256, 200, (c) => {
    c.fillStyle = '#c9432b'; c.fillRect(0, 0, 256, 200); c.fillStyle = '#f4efe2'; c.beginPath(); c.ellipse(128, 86, 92, 34, 0, 0, 7); c.fill(); c.fillStyle = '#c98a45'; c.beginPath(); c.ellipse(128, 78, 84, 24, 0, Math.PI, 0); c.fill();
    c.fillStyle = '#5f9a3a'; c.fillRect(44, 80, 168, 9); c.fillStyle = '#f4efe2'; c.font = '900 38px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('SANDWICH', 128, 172);
  }) }), 0, -0.08, 0.256); g.add(schild);
  for (const e of [-1, 1]) g.add(netz(band(GURT.map(([x, y, z]) => new Vector3(x * e, y, z)), 0.042), gurtStoff));
  if (!mitBrett) return { gruppe: g, dispose: () => undefined };
  const brett = createBoardModel({...DEFAULT_BOARD,streifen:0}); brett.group.position.set(0, -0.07, 0.36); brett.group.rotation.set(-Math.PI / 2, 0, 0); g.add(brett.group);
  for (const y of [-0.17, 0.04]) g.add(netz(new BoxGeometry(0.24, 0.03, 0.13), dunkel, 0, y, 0.31));
  return { gruppe: g, dispose: () => brett.dispose() };
}

export function klemmbrett(): Group {
  const g = new Group();
  g.add(netz(new BoxGeometry(0.23, 0.006, 0.32), stoff('#8a5b34', 0.7)), netz(new BoxGeometry(0.09, 0.016, 0.03), stoff('#c9ccc6', 0.3, 0.8), 0, 0.008, -0.145));
  const blatt = netz(new PlaneGeometry(0.2, 0.27), new MeshStandardMaterial({ roughness: 0.9, map: gemalt(200, 270, (c) => {
    c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, 200, 270); c.strokeStyle = '#7f8aa0'; c.lineWidth = 2; for (let y = 40; y < 260; y += 20) { c.beginPath(); c.moveTo(12, y); c.lineTo(188, y); c.stroke(); } for (const x of [70, 120]) { c.beginPath(); c.moveTo(x, 24); c.lineTo(x, 260); c.stroke(); }
    c.strokeStyle = '#c93f2c'; c.lineWidth = 4; for (const y of [50, 70, 90, 130, 150]) { c.beginPath(); c.moveTo(18, y); c.lineTo(62, y + 3); c.stroke(); }
  }) }), 0, 0.004, 0.012); blatt.rotation.x = -Math.PI / 2; g.add(blatt);
  return g;
}

export const kreide = (): Mesh => netz(new CylinderGeometry(0.006, 0.006, 0.06, 8), stoff('#f6f3ea', 1));

/** Stoffbahn, die über etwas hängt: Querschnitt ein umgedrehtes U, unten leicht ausgestellt, mit weichen Falten. */
function drape(breit: number, vorn: number, hinten: number, r: number, falten: number): BufferGeometry {
  const nu = 26, nv = 34, pos: number[] = [], idx: number[] = [], lang = vorn + hinten + Math.PI * r;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu - 0.5) * 2, s = (j / nv) * lang; let y: number, z: number, tief: number;
    if (s < vorn) { y = -(vorn - s); z = -r; tief = (vorn - s) / vorn; } else if (s < vorn + Math.PI * r) { const a = (s - vorn) / r; y = Math.sin(a) * r; z = -Math.cos(a) * r; tief = 0; } else { y = -(s - vorn - Math.PI * r); z = r; tief = -y / hinten; }
    const welle = Math.sin(u * falten + s * 3) * 0.012 * tief + Math.sin(u * falten * 2.3 + 1) * 0.005;
    pos.push(u * breit * (0.5 + 0.06 * tief) + Math.sin(s * 9) * 0.006, y + Math.abs(u) ** 3 * -0.03 * tief, z + Math.sign(z || 1) * (welle + 0.02 * tief));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Cass' Jackett, zusammengelegt über einem Arm oder einer Stange. Längs auf x, Ursprung auf der Stange. */
export function jackett(): Group {
  const g = new Group(), m = new MeshStandardMaterial({ color: '#2b2a31', roughness: 0.72, side: DoubleSide }), glanz = new MeshStandardMaterial({ color: '#45434e', roughness: 0.4, side: DoubleSide }), futter = new MeshStandardMaterial({ color: '#7d2431', roughness: 0.4, side: DoubleSide });
  g.add(netz(drape(0.34, 0.3, 0.26, 0.035, 7), m), netz(drape(0.31, 0.27, 0.23, 0.029, 5), futter));
  const revers = netz(drape(0.075, 0.21, 0.16, 0.042, 2), glanz, 0.12); revers.rotation.y = 0.1; g.add(revers);
  // Kragen: ein Wulst quer über dem Arm
  const kragen = netz(new TubeGeometry(new CatmullRomCurve3([new Vector3(0.17, -0.09, -0.05), new Vector3(0.185, 0.0, -0.045), new Vector3(0.19, 0.045, 0), new Vector3(0.185, 0, 0.045), new Vector3(0.17, -0.08, 0.05)]), 16, 0.017, 8), glanz); g.add(kragen);
  // Zwei Ärmel hängen länger herunter als der Rest, mit Knöpfen am Saum
  for (const [x, z, lang] of [[-0.09, -0.06, 0.5], [0.03, 0.062, 0.42]] as const) {
    const s = Math.sign(z), a = new TubeGeometry(new CatmullRomCurve3([new Vector3(x * 0.6, 0.02, z * 0.4), new Vector3(x, -0.08, z), new Vector3(x - 0.015, -lang * 0.55, z + s * 0.012), new Vector3(x + 0.02, -lang, z + s * 0.004)]), 18, 0.05, 12);
    const w = netz(a, m); g.add(w);
    const p = a.getAttribute('position'); for (let i = 0; i < p.count; i++) { const t = Math.min(1, -p.getY(i) / lang), zz = p.getZ(i) - z; p.setZ(i, z + zz * 0.45); p.setX(i, x + (p.getX(i) - x) * (1.15 - 0.25 * t)); } a.computeVertexNormals();
    for (let q = 0; q < 3; q++) { const k = netz(new SphereGeometry(0.007, 8, 6), stoff('#c9b88c', 0.3, 0.6), x + 0.045, -lang + 0.025 + q * 0.022, z + s * 0.022); g.add(k); }
  }
  return g;
}

/** Goldene Luftmatratze, längs auf z, Kopfende bei +z, Ursprung in der Mitte unten. */
export const MATRATZE = { breit: 1.1, lang: 2.35, hoch: 0.2 } as const;
export function matratze(): Group {
  const g = new Group(), gold = new MeshStandardMaterial({ color: '#f0b429', roughness: 0.28, metalness: 0.55 }), n = 7, { breit, lang, hoch } = MATRATZE;
  for (let i = 0; i < n; i++) { const r = breit / n / 2, k = netz(new CapsuleGeometry(r * 1.12, lang - 2 * r, 8, 14), gold, (i - (n - 1) / 2) * r * 2, hoch / 2); k.rotation.x = Math.PI / 2; k.scale.z = hoch / 2 / r / 1.12; g.add(k); }
  const kissen = netz(new CapsuleGeometry(0.13, breit - 0.26, 8, 16), gold, 0, hoch + 0.07, lang / 2 - 0.17); kissen.rotation.z = Math.PI / 2; g.add(kissen);
  // Griffschlaufen für die Träger
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const s = netz(new CapsuleGeometry(0.014, 0.12, 4, 8), stoff('#d99a1e', 0.6), e * (breit / 2 + 0.05), hoch / 2, (i - 2.5) * 0.4); s.rotation.x = Math.PI / 2; g.add(s); }
  return g;
}

/** Kleine Kamera auf einem Handgriff, Blick nach -z. */
export function kamera(): Group {
  const g = new Group(), s = stoff('#1b1d21', 0.45, 0.3);
  const griff = netz(new CylinderGeometry(0.014, 0.016, 0.13, 12), s, 0, -0.06, 0);
  g.add(griff, netz(new BoxGeometry(0.075, 0.06, 0.1), s, 0, 0.045, 0));
  const linse = netz(new CylinderGeometry(0.024, 0.026, 0.05, 18), stoff('#0c0d10', 0.2, 0.6), 0, 0.045, -0.07); linse.rotation.x = Math.PI / 2; g.add(linse);
  const rot = new Mesh(new SphereGeometry(0.006, 8, 6), new MeshStandardMaterial({ color: '#ff2a1c', emissive: '#ff2a1c', emissiveIntensity: 3 })); rot.position.set(0.026, 0.068, -0.052); g.add(rot);
  return g;
}

/** Schiefertafel mit der Startliste. schreibe(0..1) zieht „SUB“ Strich für Strich mit Kreide. */
export function tafel(breit = 2.3, hoch = 1.5): { readonly gruppe: Group; schreibe(t: number): void; readonly spitze: (t: number) => Vector2 } {
  const c = document.createElement('canvas'), B = 1150, H = 750; c.width = B; c.height = H;
  const k = c.getContext('2d')!, tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
  const CREWS = ['THE TILES', 'PRIME', 'THE SHIFT', 'CAB 44', 'THE BOX SEATS', 'HOUSE ROTH', 'BLOCK 9'];
  // Buchstaben S, U, B als Kreidezüge in Einheiten der Schrifthöhe
  const bogen = (x: number, y: number, rx: number, ry: number, a: number, b: number, n = 12): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const w = a + ((b - a) * i) / n; return [x + Math.cos(w) * rx, y + Math.sin(w) * ry]; });
  const S = [...bogen(0.32, 0.26, 0.28, 0.24, -0.5, -Math.PI * 1.5, 14), ...bogen(0.32, 0.74, 0.29, 0.24, -Math.PI / 2, Math.PI * 0.86, 14)], U: [number, number][] = [[0.95, 0], [0.95, 0.65], ...bogen(1.22, 0.65, 0.27, 0.34, Math.PI, 0), [1.49, 0]];
  const zuege: [number, number][][] = [S, U, [[1.78, 0], [1.78, 1]], [[1.78, 0], ...bogen(1.98, 0.24, 0.27, 0.24, -Math.PI / 2, Math.PI / 2), [1.78, 0.48], ...bogen(2.0, 0.74, 0.33, 0.26, -Math.PI / 2, Math.PI / 2), [1.78, 1]]];
  const strecken = zuege.map((z) => z.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - z[i]![0], p[1] - z[i]![1]), 0)), ganz = strecken.reduce((a, b) => a + b, 0), X0 = 730, Y0 = 566, G = 132;
  const kreideStrich = (z: readonly (readonly [number, number])[], dick: number): void => {
    for (let q = 0; q < 3; q++) { k.strokeStyle = `rgba(246,243,234,${0.55 - q * 0.12})`; k.lineWidth = dick * (1 - q * 0.22); k.lineCap = k.lineJoin = 'round'; k.beginPath(); z.forEach(([x, y], i) => { const w = Math.sin(i * 7.3 + q * 5) * 1.6; if (i) k.lineTo(x + w, y - w); else k.moveTo(x + w, y - w); }); k.stroke(); }
  };
  const male = (t: number): void => {
    k.fillStyle = '#1d2a2b'; k.fillRect(0, 0, B, H); k.fillStyle = 'rgba(230,235,230,.045)'; for (let i = 0; i < 26; i++) { k.beginPath(); k.ellipse((i * 211) % B, (i * 97) % H, 120, 26, i, 0, 7); k.fill(); }
    k.fillStyle = 'rgba(246,243,234,.86)'; k.textBaseline = 'middle'; k.font = '700 62px "Chalkboard SE", "Comic Sans MS", system-ui, sans-serif'; k.fillText('NORTHSIDE POOL', 60, 70); kreideStrich([[60, 118], [620, 122]], 5);
    // Je Crew vier Startplätze als Striche; Block 9 fehlt noch einer
    k.font = '600 46px "Chalkboard SE", "Comic Sans MS", system-ui, sans-serif';
    CREWS.forEach((z, i) => { k.fillText(z, 60, 182 + i * 76); for (let q = 0; q < (i === 6 && t < 1 ? 3 : 4); q++) kreideStrich([[540 + q * 34, 162 + i * 76], [534 + q * 34, 200 + i * 76]], 6); });
    let rest = t * ganz;
    zuege.forEach((z, i) => {
      if (rest <= 0) return;
      const teil: [number, number][] = [z[0]!]; let r = Math.min(rest, strecken[i]!);
      for (let j = 1; j < z.length && r > 0; j++) { const a = z[j - 1]!, b = z[j]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = l > 0 ? Math.min(1, r / l) : 1; teil.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); r -= l; }
      kreideStrich(teil.map(([x, y]) => [X0 + x * G, Y0 + y * G] as const), 15); rest -= strecken[i]!;
    });
    tex.needsUpdate = true;
  };
  male(0);
  const g = new Group(), holz = stoff('#8a5b34', 0.75), f = netz(new PlaneGeometry(breit, hoch), new MeshStandardMaterial({ map: tex, roughness: 0.95 }), 0, 0, 0.022); g.add(f);
  for (const [w, h, x, y] of [[breit + 0.1, 0.06, 0, hoch / 2 + 0.02], [breit + 0.1, 0.06, 0, -hoch / 2 - 0.02], [0.06, hoch, breit / 2 + 0.02, 0], [0.06, hoch, -breit / 2 - 0.02, 0]] as const) g.add(netz(new BoxGeometry(w, h, 0.05), holz, x, y, 0.01));
  return {
    gruppe: g, schreibe: male,
    spitze: (t) => { let rest = t * ganz; for (let i = 0; i < zuege.length; i++) { const z = zuege[i]!; if (rest > strecken[i]! && i < zuege.length - 1) { rest -= strecken[i]!; continue; } for (let j = 1; j < z.length; j++) { const a = z[j - 1]!, b = z[j]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (rest <= l || j === z.length - 1) { const q = l > 0 ? Math.min(1, rest / l) : 1; return new Vector2(((X0 + (a[0] + (b[0] - a[0]) * q) * G) / B - 0.5) * breit, (0.5 - (Y0 + (a[1] + (b[1] - a[1]) * q) * G) / H) * hoch); } rest -= l; } } return new Vector2(); },
  };
}
/** Pappbecher. */
export const becher = (): Mesh => netz(new LatheGeometry([new Vector2(0, 0), new Vector2(0.032, 0), new Vector2(0.041, 0.11), new Vector2(0.037, 0.11), new Vector2(0.029, 0.006)], 20), stoff('#f2ead8', 0.8));
