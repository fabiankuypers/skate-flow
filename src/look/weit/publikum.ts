/**
 * src/look/weit/publikum.ts: 250 Menschen je Karte auf Dachkanten, Mauern, Stegen und Terrassen. Wer sie sind, steht in mengeLeute.ts, wo sie stehen in
 * mengeOrte.ts (geprüft), was sie gerade tun rechnet mengeLeben.ts, wie das aussieht der Shader in mengeMensch.ts.
 * Fünf Zeichenaufrufe: nahe Körper, ferne Körper, alles Mitgebrachte, Kontaktschatten, Tiere.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Vector3, type Camera } from 'three';
import type { BuiltLevel } from '../../levels/types';
import type { Buehne } from './leben';
import { platzSucher } from './begleiter';
import { blasen } from './mengeBlase';
import { Dinge, schriftBild } from './mengeDinge';
import { Menge, W } from './mengeLeben';
import { besetzen, packen } from './mengeLeute';
import { FEST_T, WANDEL_T, koerper, menschMaterial, textur, type MenschUniforms } from './mengeMensch';
import { dreh, weich } from './mengeNetz';
import { affenRuhe } from './mengeRudel';
import { schatten } from './mengeSchatten';
import { BLASE, Schubser, type Boden } from './mengeSchubs';
import { tierNetz } from './mengeTier';
import { RUMMEL } from './rummel';

/** Ab dieser Entfernung (m) reicht die grobe Fassung, dahinter wird niemand mehr gezeichnet. */
const NAH = 30, WEIT = 190;

export function publikum(b: Buehne, built: BuiltLevel): void {
  // Normaler Modus: ein Drittel der Leute, die Hälfte der Tiere. Zum Turnier und im Finale auf dem Kronenturm kommen alle Leute.
  const alle = besetzen(built.def.id), leute = RUMMEL.ruhig && !RUMMEL.fans && built.def.id !== 'kronenturm' ? alle.leute.filter((_, i) => i % 3 === 0) : alle.leute, tiere = RUMMEL.ruhig ? alle.tiere.filter((_, i) => i % 2 === 0) : alle.tiere, n = leute.length;
  if (n === 0) return;
  const own = (b as unknown as { own: { geometries: { dispose(): void }[] } }).own, karteBoden = platzSucher(built);
  // Auf Dekor (Stege, Dächer der Bildwelt) kennt die Karte keinen Boden: dort dreht man sich nur auf der Stelle
  const boden: Boden = (vx, vy, vz, x, z) => { const h = karteBoden(vx, vy, vz, x, z); return h !== null && Math.abs(h - vy) < 0.6 ? h : null; };
  const menge = new Menge(leute, boden), wandel = textur(menge.wandel, WANDEL_T, n);
  const u: MenschUniforms = { tFest: { value: textur(packen(leute), FEST_T, n) }, tWandel: { value: wandel }, uT: { value: 0 }, uTakt: { value: 0 }, uSchlag: { value: 0 }, tSchrift: { value: schriftBild() } };
  if (u.tSchrift?.value) own.geometries.push(u.tSchrift.value);
  const stoff = menschMaterial(u, false), dazu = (m: Mesh, name: string): Mesh => { m.name = `menge:${name}`; m.frustumCulled = false; m.receiveShadow = true; b.group.add(m); return m; };
  const koerperNetz = (fern: boolean): { m: Mesh; wer: Float32Array; a: InstancedBufferAttribute; g: InstancedBufferGeometry } => {
    const q = koerper(fern), g = new InstancedBufferGeometry(), wer = new Float32Array(n), a = new InstancedBufferAttribute(wer, 1);
    for (const [k, v] of Object.entries(q.attributes)) g.setAttribute(k, v);
    g.setIndex(q.index);
    a.setUsage(DynamicDrawUsage);
    g.setAttribute('aWer', a);
    g.instanceCount = 0;
    own.geometries.push(g);
    return { m: dazu(new Mesh(g, stoff), fern ? 'fern' : 'nah'), wer, a, g };
  };
  const nah = koerperNetz(false), fern = koerperNetz(true);
  const d = new Dinge();
  leute.forEach((p, i) => { for (const e of p.dinge) d.dazu(i, e.name, e.c, e.o); });
  const dg = d.netz.fertig();
  dg.deleteAttribute('aLeer');
  own.geometries.push(dg);
  dazu(new Mesh(dg, menschMaterial(u, true)), 'dinge');

  // Kontaktschatten: weicher Fleck unter jedem Paar Füße
  const flecken = schatten(n + tiere.length, own);
  leute.forEach((p, i) => flecken.setze(i, p.x, p.y + 0.014, p.z, 0.95 * p.gross, 0, 0));
  tiere.forEach((p, i) => flecken.setze(n + i, p.x, p.y + 0.014, p.z, 0.85, 0, 0));
  flecken.fertig(n + tiere.length);
  b.group.add(flecken.mesh);

  // Tiere zwischen den Leuten: Hunde stehen und wedeln, Affen sitzen, kratzen sich, fressen und sehen sich um
  const zoo = tiere.length ? tierNetz(built.def.id === 'ubud' ? 'affe' : 'hund', tiere.length, built.def.id === 'ubud' ? ['#8b7a63', '#7a6a55', '#9a8870'] : ['#b8834c', '#2e2622', '#d9c09a', '#7a5234', '#efe3cc'], own) : null;
  if (zoo) b.group.add(zoo.mesh);
  // Hunde und Affen springen genauso zur Seite wie die Leute
  const tierSchubs = new Schubser(tiere.map((p) => ({ ...p, art: built.def.id === 'ubud' ? 'affe' as const : 'hund' as const })), boden), sprech = blasen(own);
  b.group.add(sprech.mesh);
  let warRege = false;
  const blick = tiere.map((p) => p.yaw), drehen = tiere.map(() => 0), schritt = tiere.map((p) => p.ph * 6);
  let tierT = Number.NaN;

  // Kamera des letzten Bildes: danach richtet sich, wer fein gezeichnet wird
  const auge = new Vector3(0, -999, 0), vorn = new Vector3(0, 0, -1), mw = new Matrix4();
  let gesehen = false;
  nah.m.onBeforeRender = (_r, _s, c: Camera) => { mw.copy(c.matrixWorld); auge.setFromMatrixPosition(mw); vorn.set(-mw.elements[8]!, -mw.elements[9]!, -mw.elements[10]!); gesehen = true; };
  // Ein erstes Bild ohne Körper gäbe keinen Aufruf: eine Person steht immer im nahen Netz
  b.jeBild((t) => {
    menge.schritt(RUMMEL);
    tierSchubs.schritt(RUMMEL);
    wandel.needsUpdate = true;
    u.uT.value = t % 3600;
    u.uTakt.value = RUMMEL.takt % 1024;
    u.uSchlag.value = RUMMEL.schlag;
    // Wer geschubst wurde, nimmt seinen Schatten mit und bekommt eine Blase
    const rege = menge.schubser.rege || tierSchubs.rege;
    sprech.leer();
    if (rege || warRege) {
      menge.schubser.wer.forEach((g, i) => { const p = leute[i]!; flecken.setze(i, p.x + g.dx, p.y + g.dy - g.hoch + 0.014, p.z + g.dz, 0.95 * p.gross * (1 - 0.5 * g.hoch), 0, 0); if (g.blase !== BLASE.keine) sprech.dazu(p.x + g.dx, p.y + g.dy + 1.86 * p.gross, p.z + g.dz, g.blase, g.blaseAlter); });
      tierSchubs.wer.forEach((g, i) => { const p = tiere[i]!; flecken.setze(n + i, p.x + g.dx, p.y + g.dy - g.hoch + 0.014, p.z + g.dz, 0.85, 0, 0); if (g.blase !== BLASE.keine) sprech.dazu(p.x + g.dx, p.y + g.dy + 0.95, p.z + g.dz, g.blase === BLASE.hey || g.blase === BLASE.fluch ? BLASE.wolke : g.blase, g.blaseAlter, 0.6); });
      flecken.fertig(n + tiere.length);
    }
    warRege = rege;
    sprech.fertig();
    // Wer der Kamera im Weg steht, verschwindet samt Hut und Schuhen
    const verborgen = menge.wandel;
    let a = 0, f = 0;
    for (let i = 0; i < n; i++) {
      const p = leute[i]!, wo = menge.schubser.wer[i]!, dx = p.x + wo.dx - auge.x, dy = p.y + 1 - auge.y, dz = p.z + wo.dz - auge.z, l = Math.hypot(dx, dy, dz);
      verborgen[i * W + 15] = 0;
      if (gesehen && (l > WEIT || dx * vorn.x + dy * vorn.y + dz * vorn.z < l * 0.25 - 4)) continue;
      // Niemand steht zwischen Kamera und Fahrer
      if (gesehen && l < 7) {
        const sx = RUMMEL.x - auge.x, sz = RUMMEL.z - auge.z, s2 = sx * sx + sz * sz || 1, q = Math.max(0, Math.min(1, (dx * sx + dz * sz) / s2));
        verborgen[i * W + 15] = 1;
        if (l < 1.4 || (q < 0.95 && wo.seit > 1.5 && Math.hypot(dx - sx * q, dz - sz * q) < 0.95)) continue;
        verborgen[i * W + 15] = 0;
      }
      if (l < NAH) nah.wer[a++] = i; else fern.wer[f++] = i;
    }
    if (a === 0) nah.wer[a++] = 0;
    nah.g.instanceCount = a; nah.a.needsUpdate = true;
    if (RUMMEL.probe && f === 0) fern.wer[f++] = 0;
    fern.g.instanceCount = f; fern.a.needsUpdate = true;
    fern.m.visible = f > 0;
    if (!zoo) return;
    const affe = built.def.id === 'ubud', dt = Math.abs(t - tierT) < 1 ? Math.min(0.1, Math.max(0, t - tierT)) : 0;
    tierT = t;
    for (let i = 0; i < tiere.length; i++) {
      const p = tiere[i]!, g = tierSchubs.wer[i]!, w = Math.atan2(RUMMEL.x - p.x, RUMMEL.z - p.z), weit = Math.hypot(RUMMEL.x - p.x, RUMMEL.y - p.y, RUMMEL.z - p.z), auf = 1 - weich(34, 44, weit), ziel = g.phase === 'heim' ? g.heim : p.yaw + dreh(w - p.yaw) * auf;
      // Erst folgt nur der Kopf. Liegt der Fahrer zu weit seitlich, dreht sich das Tier mit kleinen Schritten um und setzt sich wieder.
      const d = dreh(ziel - blick[i]!), will = Math.abs(d) > 0.85 || (drehen[i]! > 0.3 && Math.abs(d) > 0.12) ? 1 : 0, s = Math.max(RUMMEL.wild, RUMMEL.wahn), r = affenRuhe(t, p.ph, s);
      drehen[i]! += (will - drehen[i]!) * (1 - Math.exp(-dt * 6));
      const dr = drehen[i]!, zu = Math.max(-2.6, Math.min(2.6, d * 4)) * dr * dt;
      blick[i]! += zu; schritt[i]! += dr * dt * 9;
      const kopf = Math.max(-1, Math.min(1, dreh(w - blick[i]!) * auf + r.kopf * (affe ? 1 - 0.65 * auf : 0.5 * (1 - auf))));
      if (g.geht > 0) schritt[i]! += g.geht * dt * 9;
      zoo.setze(i, p.x + g.dx, p.y + g.dy + r.hoch * (affe ? 1 : 0.7), p.z + g.dz, 0.95 + p.ph * 0.25, blick[i]! + g.spin, 0, g.kipp, kopf, schritt[i]!, 0, 0, r.streck);
      zoo.gang(i, 0.22 * Math.max(dr, g.geht, Math.min(1, g.laune)), 0, affe ? r.sitz * (1 - 0.75 * dr) : 0, r.duck, p.ph, r.geste, r.kraft * (1 - dr), affe ? r.nick : 0.5 * r.nick);
    }
    zoo.fertig(tiere.length, t);
  });
}
