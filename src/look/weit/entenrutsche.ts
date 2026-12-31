/**
 * src/look/weit/entenrutsche.ts: Im Tor des Freibads sitzt eine Riesenente mit offenem Schnabel. Wer hineinfährt, wird verschluckt und
 * kommt hinten in einer Wasserrutsche wieder heraus, die sich Stück für Stück direkt vor ihm zusammensetzt und hinter ihm wieder
 * zerfällt. Ein Schwarm Badeenten rutscht hinterher. Nur Bild und Ton; die Bahn steht in levels/entenrutsche.ts.
 */
import { Color, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { ENTENRUTSCHE, RUTSCHMAUL, RUTSCHTOR } from '../../levels/entenrutsche';
import { reiseBahn, rutschLage } from '../../levels/reisen';
import { railPointAt } from '../../sim/rails';
import { klang, Vielfach, wuerfel, type Werkbank } from './eigenheit/basis';
import { klemm, Luft, wortblase } from './reisenTeile';
import { RUMMEL as R } from './rummel';
import { glied, TAU, type Form, type Riesenhaut } from './wahrzeichen/werkzeug';

const GELB = '#ffd21f', ORANGE = '#ff7a1a', DUNKEL = '#3a0d14', WEISS = '#fffdf4', SCHWARZ = '#15101c';
/** Halbmesser der Rinne, Abstand der Teile (m); so lange vorher (s) setzt sich ein Teil zusammen, so lange nachher steht es noch. */
const RINNE_M = 1.75, TEIL_M = 2.1, VORHER_S = 1.15, EINFLUG_S = 0.42, NACHHER_S = 1.35, FALL_S = 1.1;
const FARBEN = ['#ff4f93', '#fff1e4', '#35d6d0', '#fff1e4', '#ffc93c', '#fff1e4'] as const;
const ENTEN = 34;

/** Offene Rinne längs z, Achse im Nullpunkt, unten bei -y. Vorn greift ein breiterer Kragen über das nächste Teil. */
function rinne(f: Form): void {
  const W = 1.95, n = 26;
  f.netz.gitter(5, 2 * n + 1, (u, v, o) => {
    const j = Math.round(v * (2 * n + 1)), aussen = j <= n, a = aussen ? -W + (2 * W * j) / n : W - (2 * W * (j - n - 1)) / n;
    const kragen = u > 0.75 ? 0.09 : 0, rand = Math.abs(Math.abs(a) - W) < 0.01, q = RINNE_M + (aussen ? 0.1 + kragen : kragen * 0.6) + (rand ? 0.05 : 0);
    o.x = Math.sin(a) * q; o.y = -Math.cos(a) * q; o.z = (u - 0.5) * TEIL_M * 1.32;
    o.c.set('#ffffff'); o.a = 0.34; o.b = 0;
  }, true);
}
/** Wasserfilm auf dem Boden der Rinne. */
function wasserfilm(f: Form): void {
  f.netz.gitter(2, 19, (u, v, o) => {
    const j = Math.round(v * 19), oben = j <= 9, a = oben ? 0.85 - (1.7 * j) / 9 : -0.85 + (1.7 * (j - 10)) / 9, q = RINNE_M - (oben ? 0.09 - 0.05 * Math.abs(a) : 0.01);
    o.x = Math.sin(a) * q; o.y = -Math.cos(a) * q; o.z = (u - 0.5) * TEIL_M * 1.25;
    o.c.set(Math.abs(a) > 0.7 ? '#ffffff' : '#6fdcff'); o.a = 0.5; o.b = 0;
  }, true);
}
/** Badeente, Blick nach +z, Unterseite bei 0, etwa 1 m lang. */
export function badeente(f: Form): void {
  // Der Bauch steckt ein Stück im Boden: Die Ente steht flach auf statt auf einer Kugel zu balancieren.
  f.rohr([[0, 0.2, 0.4, 0.17, 0.2], [0, 0.23, 0.22, 0.29, 0.34], [0, 0.24, -0.04, 0.32, 0.37], [0, 0.28, -0.28, 0.25, 0.29], [0, 0.42, -0.47, 0.13, 0.17], [0, 0.58, -0.6, 0.04, 0.08]], GELB, 0.16, { n: 16, m: 18, bezug: [0, 1, 0] });
  f.rohr([[0, 0.36, 0.08, 0.3], [0, 0.46, 0.13, 0.255], [0, 0.55, 0.17, 0.198], [0, 0.62, 0.185, 0.188], [0, 0.7, 0.19, 0.225]], GELB, 0.16, { n: 9, m: 16 }).kugel(0, 0.77, 0.19, 0.245, 0.235, 0.25, GELB, 0.16, 12, 16);
  // Oberer und unterer Schnabel, Backen, Flügel mit drei Federspitzen
  f.kugel(0, 0.745, 0.47, 0.13, 0.034, 0.13, ORANGE, 0.16, 7, 12).kugel(0, 0.69, 0.44, 0.1, 0.026, 0.1, '#c9581a', 0.1, 6, 10);
  for (const s of [-1, 1]) {
    f.kugel(s * 0.115, 0.845, 0.375, 0.058, 0.07, 0.04, '#f6f2e6', 0.1, 7, 10).kugel(s * 0.12, 0.845, 0.405, 0.032, 0.045, 0.022, SCHWARZ, 0, 6, 8);
    for (const [y, z, l] of [[0.4, -0.12, 0.25], [0.33, -0.15, 0.24], [0.26, -0.14, 0.2]] as const) f.kugel(s * 0.345, y, z, 0.045, 0.06, l, '#e9ab12', 0.12, 7, 10);
  }
  f.kugel(0, 0.03, 0, 0.27, 0.05, 0.36, '#7a5a0c', 0, 6, 14);
}

/** Die Ente im Tor: von innen das Gesicht mit offenem Schnabel, von außen der Bürzel. */
function torente(w: Werkbank, g: Group, haut: Riesenhaut): (t: number, nah: number, schluck: number) => void {
  const { b } = w, ganz = new Group(), schnabel = new Group(), augen: Group[] = [];
  ganz.position.set(RUTSCHMAUL[0], 0, RUTSCHMAUL[1]);
  g.add(ganz);
  // Blick ins Bad: -z. Das Gesicht füllt den Durchgang von Wand zu Wand.
  glied(b, haut, ganz, (f) => {
    f.quader(0, 2.08, 0.1, 4.95, 2.06, 0.62, GELB, 0.3, 0.3);
    for (const s of [-1, 1]) f.kugel(s * 3.95, 1.3, -0.5, 0.62, 0.42, 0.12, '#ff9f6b', 0.3);
    // Außen: Bürzelfedern um den Ausgang
    f.kugel(0, 1.75, 0.78, 1.95, 1.7, 0.18, DUNKEL, 0);
    for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 3.7, x = Math.sin(a), y = Math.cos(a); f.rohr([[x * 1.9, 1.85 + y * 1.6, 0.6, 0.36], [x * 2.7, 2 + y * 2.2, 1.25, 0.3], [x * 3.1, 2.25 + y * 2.5, 2, 0.08]], i % 2 ? '#fff0b0' : GELB, 0.3, { n: 8, m: 10 }); }
  });
  schnabel.position.set(0, 1.72, -0.62);
  ganz.add(schnabel);
  glied(b, haut, schnabel, (f) => {
    f.kugel(0, 0, 0.12, 3.05, 1.45, 0.16, DUNKEL, 0.05, 18, 36);
    // Lippen: Oberschnabel lang, Unterschnabel flach am Boden
    f.netz.gitter(56, 16, (u, v, o) => {
      const a = u * TAU, c = v * TAU, oben = Math.cos(a), r = 0.34 + 0.1 * Math.max(0, oben), x = Math.sin(a) * (3.05 + r * Math.cos(c)), y = oben * (1.42 + r * 0.8 * Math.cos(c));
      o.x = x; o.y = y; o.z = r * Math.sin(c) - (0.75 * Math.max(0, oben) ** 2 + 0.55 * Math.max(0, -oben) ** 2) * (1 + 0.6 * Math.sin(c)) * 0.8;
      o.c.set(Math.abs(oben) < 0.05 ? '#e25a00' : ORANGE); o.a = 0.36; o.b = 0;
    }, true);
    f.kugel(0, -1.1, -0.35, 1.5, 0.2, 0.7, '#ff6f86', 0.25);
  });
  const strudel = new Group();
  strudel.position.set(0, 0, -0.08);
  strudel.scale.set(2.05, 1, 1);
  schnabel.add(strudel);
  const rad = b.stueck((k) => { for (let a = 0; a < 5; a++) k.tube('lack', Array.from({ length: 17 }, (_, j): [number, number, number] => { const u = j / 16, q = (a * TAU) / 5 + u * 3.4; return [Math.cos(q) * u * 1.36, Math.sin(q) * u * 1.36, 0]; }), 0.1, 6, a % 2 ? '#6fdcff' : '#ffffff', { shadow: false }); }, strudel);
  for (const s of [-1, 1]) {
    const a = new Group();
    a.position.set(s * 3.55, 2.95, -0.55);
    ganz.add(a);
    glied(b, haut, a, (f) => { f.kugel(0, 0, 0, 0.82, 0.9, 0.42, WEISS, 0.42); });
    augen.push(glied(b, haut, a, (f) => { f.kugel(0, 0, -0.4, 0.38, 0.46, 0.13, SCHWARZ).kugel(-0.12, 0.16, -0.5, 0.12, 0.15, 0.06, WEISS, 0.6); }));
  }
  let auf = 0.7;
  return (t, nah, schluck) => {
    // Wartet mit halb offenem Schnabel, reißt ihn auf, wenn jemand kommt, und klappt ihn beim Schlucken zu.
    const will = schluck > 0 ? 0.12 : nah < 20 ? 1.04 : 0.72 + 0.06 * Math.sin(t * 1.3);
    auf += (will - auf) * (1 - Math.exp(-w.dt * (schluck > 0 ? 26 : 8)));
    schnabel.scale.set(1 + 0.05 * (1 - auf), auf, 1);
    schnabel.position.y = 1.72 - 0.25 * (1 - auf);
    rad.rotation.z = -t * 2.6;
    const dx = Math.max(-1, Math.min(1, (R.x - RUTSCHMAUL[0]) / 14)), blinzelt = (t * 0.21) % 1 > 0.97 ? 0.12 : 1;
    for (const a of augen) { a.position.set(dx * 0.3, -0.1 + 0.16 * klemm(nah / 40), 0); a.scale.y = blinzelt; }
    ganz.scale.set(1, 1, 1 + 0.5 * schluck);
  };
}

export function entenrutsche(w: Werkbank, haut: Riesenhaut): void {
  const d = ENTENRUTSCHE, ziel = w.built.rails.find((r) => r.id === d.ziel.rail);
  if (!ziel) return;
  const z = railPointAt(ziel, d.ziel.s), v = d.ziel.dir * d.ziel.tempo, [ab, bis] = d.rutsche!;
  const bahn = reiseBahn(d, { x: (RUTSCHTOR.x0 + RUTSCHTOR.x1) / 2, y: 0, z: RUTSCHTOR.z }, z.point, { x: z.tangent.x * v, y: z.tangent.y * v, z: z.tangent.z * v });
  const { b } = w, g = new Group(), M = new Matrix4(), S = new Vector3(), U = new Vector3(), V = new Vector3();
  // Im Turnier und in Aufträgen fährt man normal durchs Tor, dann ist auch die Ente weg.
  w.g.add(g);
  b.jeBild(() => { g.visible = !R.eigenRuhe; });
  /** Achse und Drehung der Rinne zur Zeit t. */
  const lage = (t: number, p: Vector3, q: Quaternion, hoch = RINNE_M): void => {
    const o = bahn.ort(t), l = rutschLage(bahn, t);
    U.set(l.up.x, l.up.y, l.up.z); V.set(l.vor.x, l.vor.y, l.vor.z); S.crossVectors(U, V);
    q.setFromRotationMatrix(M.makeBasis(S, U, V));
    p.set(o.x, o.y, o.z).addScaledVector(U, hoch);
  };
  // Teile gleichmäßig nach Metern, nicht nach Sekunden: Am Anfang und Ende ist er langsamer.
  const teile: { t: number; p: Vector3; q: Quaternion; her: Vector3; dreh: Vector3 }[] = [];
  for (let t = ab, weit = TEIL_M, alt = bahn.ort(ab); t < bis; t += 1 / 480) {
    const o = bahn.ort(t);
    weit += Math.hypot(o.x - alt.x, o.y - alt.y, o.z - alt.z); alt = o;
    if (weit < TEIL_M) continue;
    weit = 0;
    const i = teile.length, p = new Vector3(), q = new Quaternion(), a = wuerfel(i, 1) * TAU;
    lage(t, p, q);
    teile.push({ t, p, q, her: new Vector3(Math.cos(a) * 9, -7 + 12 * wuerfel(i, 2), Math.sin(a) * 9), dreh: new Vector3(wuerfel(i, 3) - 0.5, wuerfel(i, 4) - 0.5, wuerfel(i, 5) - 0.5).normalize() });
  }
  const rohr = new Vielfach(g, teile.length, rinne, 0.24), nass = new Vielfach(g, teile.length, wasserfilm, 0.12), enten = new Vielfach(g, ENTEN, badeente, 0.32), pfeile = new Vielfach(g, 6, (f) => {
    for (const s of [-1, 1]) f.rohr([[s * 1.15, 0, -0.8, 0.09], [0, 0, 0.2, 0.09]], '#ffe066', 0.8, { n: 3, m: 8 });
  }, 0.6);
  teile.forEach((_, i) => rohr.farbe(i, new Color(FARBEN[i % FARBEN.length])));
  const gischt = new Luft(g, 260, '#d9f6ff', 0.4), quak = wortblase(b, g, 'QUAAAK!', '#e25a00'), nochmal = wortblase(b, g, 'NOCHMAL!', '#e25a00'), ente = torente(w, g, haut);

  const p = new Vector3(), q = new Quaternion(), dq = new Quaternion(), e = new Vector3(), raus = bahn.ort(bis), rv = bahn.ort(bis - 0.02), RV = new Vector3(raus.x - rv.x, raus.y - rv.y, raus.z - rv.z).multiplyScalar(50);
  const klar = { p: new Vector3(), q: new Quaternion() };
  let war = -1, seit = 99, rausch = 0, quakt = 0, gelandet = false, sichtbar = true;
  w.jeBild((t) => {
    const j = R.reise, an = j?.id === d.id;
    if (an && j.n !== war) { war = j.n; seit = 0; rausch = quakt = 0; gelandet = false; klang('reiseSchluck', R, 1); klang('reiseQuak', R, 1, -7); }
    seit = an ? j.t : seit + w.dt;
    const nah = Math.hypot(R.x - RUTSCHMAUL[0], R.z - RUTSCHMAUL[1]), laeuft = seit < d.ziel.t + 3.4;
    ente(t, nah, seit > 0.24 && seit < 0.9 ? Math.sin(Math.PI * klemm((seit - 0.24) / 0.66)) : 0);
    quak.zeig(RUTSCHMAUL[0] + 5.2, 5.4, 63, !an && seit > 9 && nah < 26 && R.z > 40 && R.y < 4 ? 0.3 + (26 - nah) * 0.03 : 0, 9, 3);
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.35 + i / 6) % 1;
      pfeile.setze(i, p.set(RUTSCHMAUL[0], 0.1, 55 + 13.5 * u), q.identity(), nah < 45 && !an ? Math.max(0.001, Math.min(1, u * 8, (1 - u) * 8)) : 0);
    }
    pfeile.fertig();
    if (!laeuft && !sichtbar) return;
    sichtbar = laeuft;

    teile.forEach((s, i) => {
      const vor = s.t - seit, alt = -vor - NACHHER_S;
      if (!laeuft || vor > VORHER_S || alt > FALL_S) { rohr.weg(i); nass.weg(i); return; }
      // Fliegt aus allen Richtungen heran, rastet mit einem kleinen Überschwung ein, fällt später taumelnd herunter.
      const u = klemm((VORHER_S - vor) / EINFLUG_S), rest = (1 - u) ** 3, sprung = u < 1 ? u * (1 + 0.5 * Math.sin(u * Math.PI)) : 1 + 0.07 * Math.exp(-(VORHER_S - EINFLUG_S - vor) * 9), fall = Math.max(0, alt);
      p.copy(s.p).addScaledVector(s.her, rest);
      p.y -= 0.5 * 16 * fall * fall;
      p.x += s.her.x * 0.22 * fall; p.z += s.her.z * 0.22 * fall;
      q.copy(s.q).premultiply(dq.setFromAxisAngle(s.dreh, rest * 3.5 + fall * 3));
      const gr = sprung * (1 - klemm((fall - 0.55) / (FALL_S - 0.55)));
      rohr.setze(i, p, q, gr);
      if (u >= 1 && fall <= 0) nass.setze(i, p, q, gr); else nass.weg(i);
    });
    rohr.fertig(); nass.fertig();

    // Der Schwarm rutscht hinterher und schießt hinten im Bogen heraus.
    for (let i = 0; i < ENTEN; i++) {
      const s = seit - 0.42 - i * 0.055 - 0.05 * wuerfel(i, 6), gr = 0.62 + 0.5 * wuerfel(i, 7), wackelt = Math.sin(t * (5 + 4 * wuerfel(i, 8)) + i * 2.1);
      if (!laeuft || s < ab) { enten.weg(i); continue; }
      if (s < bis) {
        lage(s, klar.p, klar.q);
        const a = 0.62 * wackelt;
        // Um die Achse der Rinne zur Seite geschwappt
        q.copy(klar.q).multiply(dq.setFromAxisAngle(e.set(0, 0, 1), a));
        p.copy(klar.p).add(e.set(0, -(RINNE_M - 0.1), 0).applyQuaternion(q));
        enten.setze(i, p, q, gr);
      } else {
        const f = s - bis, sx = wuerfel(i, 9) - 0.5, sz = wuerfel(i, 10) - 0.5;
        if (f > 2.2) { enten.weg(i); continue; }
        p.set(raus.x + (RV.x * 0.5 + sx * 13) * f, raus.y + (4 + 7 * wuerfel(i, 11)) * f - 7 * f * f, raus.z + (RV.z * 0.5 + sz * 13) * f);
        q.setFromAxisAngle(e.set(sx, 0.4, sz).normalize(), f * 7);
        enten.setze(i, p, q, gr * klemm((2.2 - f) / 0.4));
      }
    }
    enten.fertig();

    if (an && seit > ab) {
      const drin = seit < bis, n = drin ? 5 : seit < bis + 0.25 ? 14 : 0;
      if (drin) lage(seit, klar.p, klar.q);
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? 1 : -1, h = wuerfel(t * 571, i), o = wuerfel(h, 3);
        // Zwei Fahnen Gischt links und rechts vom Brett
        if (drin) { p.set(s * (0.35 + 0.5 * o), -RINNE_M + 0.25, -0.5 - h).applyQuaternion(klar.q).add(klar.p); e.set(s * (2 + 3 * o), 2.5 + 3 * h, 7).applyQuaternion(klar.q); }
        else { p.set(R.x, R.y + 0.5, R.z); e.set((h - 0.5) * 12, 6 * o, (wuerfel(o, 5) - 0.5) * 12); }
        gischt.dazu(p.x, p.y, p.z, e.x, e.y, e.z, 0.45 + 0.3 * o, 0.06 + 0.11 * h);
      }
      if (drin && (rausch -= w.dt) < 0) { rausch = 0.5; klang('reiseRausch', R, 0.8); }
      if ((quakt -= w.dt) < 0) { quakt = 0.55 + 0.5 * wuerfel(t, 12); klang('reiseQuak', R, 0.35 + 0.25 * wuerfel(t, 13), Math.round(2 + 9 * wuerfel(t, 14))); }
      if (!drin && !gelandet) { gelandet = true; klang('reisePlopp', R, 1); klang('reiseFontaene', R, 0.6); }
    }
    gischt.schritt(w.dt, 12);
    nochmal.zeig(RUTSCHMAUL[0] - 2, 5.2, 57.5, seit - d.ziel.t - 0.4, 2.6, 2.6);
  });
}
