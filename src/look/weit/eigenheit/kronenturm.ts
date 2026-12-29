/**
 * Kronenturm. Der Turm geht an: Jede eingelöste Kombo schaltet auf den Glashängen Fensterreihen ein, von der Halle bis unters Dach. Sind
 * alle hell, reißt sich die große Krone los, fliegt schrumpfend heran und sitzt dem Fahrer auf dem Kopf. Solange er sie trägt, rollen
 * die Angestellten auf Bürostühlen an den Weg und verbeugen sich. Beim Sturz kullert sie davon, kehrt aufs Dach zurück, und die
 * Fenster gehen von oben nach unten wieder aus.
 */
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { stock } from '../../../levels/kronenturm';
import type { Buehne } from '../leben';
import { kopfLage } from './abguss';
import { eigenheit, klang, RUMMEL, schein, stelle, TAU, Vielfach, weich, wuerfel, type Form } from './basis';

/** dach = Größe der großen Krone auf dem Dach, 1 bis 0 (wahrzeichen/kronenturm.ts). */
export const TURMKRONE = { dach: 1 };

/** Fensterreihen zu 8 m auf den Hängen, von unten gezählt: fünf über der Halle, zehn unter dem Dach. */
const HAENGE = [[208, 248, 0], [64, 144, 5]] as const, REIHEN = 15;
const GOLD = '#ffb42e', WEISS = '#fff0c4', EIS = '#4ff2ff', HAUT = '#d18b60', NACHT = '#26334d';
/** Größe auf dem Kopf: etwas zu weit, damit sie wackelt (Kopf rund 0,1 m, Reif 0,215 m Halbmesser). */
const SITZ = 0.66;
const DACHKRONE = new Vector3(84, 54, -2);

export function eigenheitKronenturm(b: Buehne, built: BuiltLevel): void {
  TURMKRONE.dach = 1;
  eigenheit(b, built, (w) => {
    const R = RUMMEL, p = new Vector3(), q = new Quaternion(), q2 = new Quaternion(), e = new Euler(), M = new Matrix4(), T = new Matrix4(), eins = new Vector3(1, 1, 1), sk = new Vector3();

    // --- Fenster ---
    const pos: number[] = [], feld: number[] = [], idx: number[] = [];
    for (const [z0, z1, unten] of HAENGE) {
      const n = pos.length / 3;
      for (const [x, z] of [[0, z1], [168, z1], [168, z0], [0, z0]] as const) { pos.push(x, stock(z) + 0.05, z); feld.push(x / 6, unten + (z1 - z) / 8); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const geo = new BufferGeometry(), uAn = { value: 0 }, uWelle = { value: new Vector3(0, 0, 99) }, uKraft = { value: 0 }, uFest = { value: 0 };
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('feld', new BufferAttribute(new Float32Array(feld), 2)); geo.setIndex(idx);
    const fenster = stelle(b, geo, schein('turmfenster', { uAn, uWelle, uKraft, uFest }, 'attribute vec2 feld; varying vec2 vF; varying vec3 vP; void main() { vF = feld; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
      uniform float uAn, uKraft, uFest; uniform vec3 uWelle; varying vec2 vF; varying vec3 vP;
      float w1( vec2 c ) { return fract( sin( dot( c, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
      void main() {
        vec2 zelle = floor( vF ), f = fract( vF );
        // Vier Scheiben je Feld, dunkle Rahmen; in der Ferne weich, damit nichts flimmert
        vec2 aa = clamp( fwidth( vF ) * 1.5, 0.004, 0.2 ), h = abs( fract( f * 2.0 ) - 0.5 );
        float glas = ( 1.0 - smoothstep( 0.42 - aa.x * 2.0, 0.44 + aa.x, h.x ) ) * ( 1.0 - smoothstep( 0.44 - aa.y * 2.0, 0.46 + aa.y, h.y ) );
        float zufall = w1( zelle ), an = max( smoothstep( 0.0, 0.35, uAn - zelle.y - 0.5 * w1( zelle + 7.0 ) ), uFest * step( 0.62, w1( zelle + 5.0 ) ) * 0.8 );
        vec3 warm = mix( vec3( 1.0, 0.56, 0.2 ), vec3( 1.0, 0.8, 0.46 ), zufall );
        if ( zufall > 0.82 ) warm = vec3( 0.35, 0.85, 0.95 ); else if ( zufall < 0.1 ) warm = vec3( 1.0, 0.42, 0.5 );
        // In jedem fünften Zimmer steht jemand am Fenster und schaut heraus
        vec2 m = ( f - vec2( 0.3 + 0.4 * w1( zelle + 3.0 ), 0.0 ) ) * vec2( 6.0, 8.0 );
        float wer = step( 0.8, w1( zelle + 11.0 ) ) * max( 1.0 - smoothstep( 0.62, 0.72, length( m - vec2( 0.0, 4.3 ) ) ), ( 1.0 - smoothstep( 0.95, 1.05, abs( m.x ) ) ) * ( 1.0 - smoothstep( 3.2, 3.5, m.y + abs( m.x ) * 0.4 ) ) );
        float boden = smoothstep( 0.0, 0.5, f.y ) * 0.35 + 0.65;
        float d = distance( vP.xz, uWelle.xy ), ring = uKraft * exp( -pow( ( d - uWelle.z ) * 0.22, 2.0 ) );
        float hell = an * glas * boden * ( 1.0 - 0.8 * wer ) * ( 0.62 + 0.3 * zufall + 0.5 * ring ), leer = ( 1.0 - an ) * glas * ring * 0.16;
        gl_FragColor = vec4( warm * hell + vec3( 0.4, 0.8, 1.0 ) * leer, clamp( an * glas * 0.86, 0.0, 1.0 ) );
      }`), w.g);
    fenster.renderOrder = 1;
    // In den Missionen ruht die Eigenheit; dann brennt in jedem dritten Zimmer Licht, damit die Hänge nicht dunkel daliegen
    fenster.onBeforeRender = () => { uFest.value = R.eigenRuhe && !R.zimmerDunkel ? 1 : 0; };

    // --- Krone ---
    const krone = new Vielfach(w.g, 1, (f) => {
      const g = f.lage(0, 0, 0, Math.PI / 2);
      g.reif(0, 0, 0, 0.215, 0.036, GOLD, 0.45, 36, 9).reif(0, 0, -0.07, 0.215, 0.022, WEISS, 0.8, 36, 7);
      f.lage();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10, x = Math.cos(a), z = Math.sin(a), hoch = i % 2 ? 0.2 : 0.29;
        f.rohr([[x * 0.21, 0.05, z * 0.21, 0.05], [x * 0.225, hoch * 0.6, z * 0.225, 0.035], [x * 0.24, hoch, z * 0.24, 0.012]], GOLD, 0.45, { n: 6, m: 8 });
        f.kugel(x * 0.24, hoch + 0.03, z * 0.24, 0.035, 0.035, 0.035, i % 2 ? EIS : WEISS, 0.95, 7, 9);
        f.kugel(x * 0.245, 0, z * 0.245, 0.024, 0.03, 0.024, i % 2 ? '#ff3b5c' : EIS, 0.9, 6, 7);
      }
    }, 0.25);

    // --- Angestellte auf Bürostühlen ---
    const NS = 6, hemden = ['#e8506a', '#2f9fb8', '#f0b23a', '#6b63c9', '#4fae74', '#f07a3c'], koerper = (f: Form): Form => f;
    const stuhl = new Vielfach(w.g, NS, (f) => {
      for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; f.rohr([[0, 0.14, 0, 0.035], [Math.cos(a) * 0.36, 0.09, Math.sin(a) * 0.36, 0.025]], NACHT, 0.1, { n: 4, m: 6 }).kugel(Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36, 0.05, 0.05, 0.05, '#11151f', 0.05, 6, 7); }
      f.rohr([[0, 0.12, 0, 0.04], [0, 0.5, 0, 0.04]], '#8d97a8', 0.15, { n: 4, m: 7 }).quader(0, 0.54, 0, 0.3, 0.06, 0.29, NACHT, 0.18, 0.5).quader(0, 1.02, 0.31, 0.26, 0.3, 0.05, NACHT, 0.18, 0.5);
      // Beine: sitzt, Füße auf dem Fußkreuz
      for (const s of [-1, 1]) f.rohr([[s * 0.12, 0.66, 0.05, 0.1], [s * 0.13, 0.66, -0.36, 0.085], [s * 0.13, 0.24, -0.42, 0.065]], '#39466b', 0.25, { n: 9, m: 8 }).kugel(s * 0.13, 0.2, -0.49, 0.075, 0.06, 0.13, '#1b1f2b', 0.1, 7, 9);
    });
    const rumpf = new Vielfach(w.g, NS, (f) => { koerper(f).kugel(0, 0.28, 0, 0.24, 0.34, 0.17, '#ffffff', 0.3, 10, 14, 0.8); for (const s of [-1, 1]) f.rohr([[s * 0.24, 0.48, 0, 0.08], [s * 0.34, 0.22, -0.06, 0.065], [s * 0.12, 0.16, -0.24, 0.055]], '#ffffff', 0.3, { n: 8, m: 8 }); });
    const kopf = new Vielfach(w.g, NS, (f) => {
      f.kugel(0, 0.82, -0.02, 0.17, 0.19, 0.17, HAUT, 0.3, 10, 14).kugel(0, 0.93, 0.02, 0.18, 0.11, 0.18, '#3a2618', 0.15, 8, 12);
      for (const s of [-1, 1]) f.kugel(s * 0.065, 0.84, -0.175, 0.035, 0.045, 0.02, '#fffaf0', 0.5, 6, 8).kugel(s * 0.065, 0.84, -0.193, 0.017, 0.022, 0.01, '#131a2b', 0, 5, 6).kugel(s * 0.12, 0.15, -0.27, 0.05, 0.05, 0.05, HAUT, 0.3, 6, 8);
      // Kragen und Krawatte
      f.kugel(0, 0.6, -0.03, 0.12, 0.04, 0.12, '#fffaf0', 0.45, 6, 10).rohr([[0, 0.56, -0.16, 0.03], [0, 0.4, -0.185, 0.045], [0, 0.22, -0.17, 0.012]], '#a3172b', 0.35, { n: 6, m: 6 });
    });
    for (let i = 0; i < NS; i++) rumpf.farbe(i, new Color(hemden[i]!));
    const leute = Array.from({ length: NS }, () => ({ x: 0, y: 0, z: 0, sx: 0, sz: 0, yaw: 0, ab: -99, weg: -99, tief: 0, v: 0, da: false }));

    // --- Papier regnet, wenn die Krone sitzt ---
    const NP = 44, papier = new Vielfach(w.g, NP, (f) => f.quader(0, 0, 0, 0.15, 0.008, 0.21, '#ffffff', 0.4, 0.3));
    const blatt = Array.from({ length: NP }, (_, i) => { papier.farbe(i, new Color(['#fff7e4', '#ffd84d', '#fff7e4', '#8ff4ea', '#ffb42e'][i % 5]!)); return { x: 0, y: 0, z: 0, ab: -99 }; });

    let ziel = 0, letzteReihe = 0, stand: 'dach' | 'flug' | 'kopf' | 'rollt' = 'dach', seit = 0, abzug = R.abzug.n, naechster = 0, seite = 1, ls = 0, hopp = 0, hv = 0, welle = 99, gemeldet = 0;
    const kp = new Vector3(), kv = new Vector3(), start = new Vector3(), kk = new Vector3();
    let rollen = 0, prall = 0;
    const weg = (): void => { stand = 'dach'; TURMKRONE.dach = 1; krone.weg(0); for (const l of leute) l.ab = -99; };

    w.beiTat((t) => {
      if (t.art === 'start') { ziel = 0; uAn.value = 0; letzteReihe = 0; abzug = R.abzug.n; weg(); }
      if (t.art === 'sturz') {
        abzug = R.abzug.n;
        if (stand === 'kopf' || stand === 'flug') {
          if (stand === 'flug') kp.set(R.x, R.y + 1.8, R.z);
          stand = 'rollt'; seit = 0; rollen = 0; prall = 0;
          kv.set(R.dx * (5 + R.tempo * 0.4), 5, R.dz * (5 + R.tempo * 0.4));
          ziel = 0; klang('turmAus', R, 1);
          for (const l of leute) if (l.ab > 0 && l.weg < 0) l.weg = R.t;
        }
      }
    });
    w.beiLandung((l) => { uWelle.value.set(l.x, l.z, 0); welle = 0; hv += 1.6; });

    w.jeBild((t) => {
      const dt = w.dt;
      // Eingelöste Kombo: eine bis vier Reihen
      if (R.abzug.n !== abzug) {
        abzug = R.abzug.n;
        const P = R.abzug.punkte;
        if (P > 0 && stand === 'dach') ziel = Math.min(REIHEN, ziel + (P < 1000 ? 1 : P < 4000 ? 2 : P < 12000 ? 3 : 4));
      }
      uAn.value += Math.max(-dt * 9, Math.min(dt * 2.6, ziel + (ziel ? 0.9 : 0) - uAn.value));
      if (!ziel && uAn.value < 0.02) uAn.value = 0;
      const reihe = Math.min(REIHEN, Math.floor(uAn.value + 0.35));
      if (reihe > letzteReihe) klang('turmReihe', R, 0.8, reihe);
      letzteReihe = reihe;
      welle += dt * 46; uWelle.value.z = welle; uKraft.value = weich(170, 20, welle);

      // Alles hell: Die Krone kommt
      if (stand === 'dach' && ziel >= REIHEN && uAn.value > REIHEN + 0.5 && R.tempo > 1) { stand = 'flug'; seit = 0; start.copy(DACHKRONE); klang('turmKrone', R, 1); }
      const kopfDa = kopfLage(T);
      if (kopfDa) kk.set(0, 0.112, -0.013).applyMatrix4(T); else kk.set(R.x, R.y + 1.75, R.z);
      seit += dt;
      if (stand === 'flug') {
        const k = Math.min(1, seit / 1.9), s = k * k * (3 - 2 * k), gross = (131 / SITZ) ** (1 - weich(0, 0.92, k)) * SITZ;
        TURMKRONE.dach = 0;
        p.lerpVectors(start, kk, s); p.y += Math.sin(Math.PI * k) * 14 * (1 - k * 0.6);
        q.setFromEuler(e.set(0.35 * Math.sin(k * 9) * (1 - k), k * 11, 0.3 * (1 - k)));
        krone.setze(0, p, q, gross); kp.copy(p);
        if (k >= 1) {
          stand = 'kopf'; seit = 0; hopp = 0; hv = 2.4; ls = 0; naechster = t + 0.3;
          klang('turmSitzt', R, 1);
          for (let i = 0; i < NP; i++) { const a = wuerfel(i) * TAU, r = 1.5 + wuerfel(i, 2) * 6; Object.assign(blatt[i]!, { x: R.x + R.dx * (4 + R.tempo * 0.8) + Math.cos(a) * r, y: R.y + 4.5 + wuerfel(i, 4) * 4, z: R.z + R.dz * (4 + R.tempo * 0.8) + Math.sin(a) * r, ab: t }); }
        }
      } else if (stand === 'kopf') {
        // Sitzt locker: federt bei jeder Landung hoch und kippelt
        hv += (-hopp * 160 - hv * 9) * dt; hopp += hv * dt; hopp = Math.max(0, Math.min(0.22, hopp));
        if (kopfDa) {
          M.compose(p.set(0, 0.112 + hopp, -0.013), q.setFromEuler(e.set(0.07 * Math.sin(t * 5.1) * Math.min(1, R.tempo / 8), 0, 0.12 + hopp * 1.2)), sk.setScalar(SITZ));
          krone.netz.setMatrixAt(0, M.premultiply(T)); kp.copy(kk);
        } else krone.weg(0);
        // Verbeugung am Wegrand
        if (t > naechster && !R.luft && R.tempo > 2.5) {
          naechster = t + Math.max(0.55, 9 / R.tempo);
          seite = -seite;
          const d = 9 + R.tempo * 1.05, o = w.voraus(d, seite * 3.3, d - 3), frei = leute.find((l) => t - l.ab > 5 || l.ab < 0);
          if (o && frei && Math.abs(o.y - R.y) < 6) {
            Object.assign(frei, { x: o.x, y: o.y, z: o.z, sx: -R.dz * seite, sz: R.dx * seite, yaw: Math.atan2(R.dz * seite, -R.dx * seite), ab: t, weg: -99, tief: 0, v: 0, da: true });
            if (ls++ % 2 === 0) klang('turmStuhl', o, 0.8, ls % 3);
          }
        }
      } else if (stand === 'rollt') {
        const boden = w.boden(kp.x, kp.y + 1, kp.z, 30) ?? R.y;
        if (seit < 2.6) {
          kv.y -= 19 * dt; kp.addScaledVector(kv, dt);
          if (kp.y < boden + 0.21) { kp.y = boden + 0.21; if (kv.y < -1) { if (prall++ < 4) klang('turmRollt', kp, Math.min(1, -kv.y / 7), prall); kv.y *= -0.45; } kv.x *= 1 - dt * 0.7; kv.z *= 1 - dt * 0.7; }
          rollen += Math.hypot(kv.x, kv.z) * dt * 3.2;
          q.setFromEuler(e.set(0, Math.atan2(-kv.x, -kv.z), 0)); q2.setFromEuler(e.set(-rollen, 0, Math.PI / 2, 'ZYX')); q.multiply(q2);
          krone.setze(0, kp, q, 0.95); start.copy(kp);
        } else {
          // Zurück aufs Dach, dabei wächst sie wieder
          const k = Math.min(1, (seit - 2.6) / 1.7);
          p.lerpVectors(start, DACHKRONE, k * k); p.y += Math.sin(Math.PI * k) * 10;
          q.setFromEuler(e.set(0, k * 9, 0)); krone.setze(0, p, q, 0.95 * 114 ** (k * k));
          if (k >= 1) weg();
        }
      }

      // Bürostühle: anrollen, verbeugen, davonrollen
      for (let i = 0; i < NS; i++) {
        const l = leute[i]!, u = t - l.ab;
        if (l.ab < 0 || u > 5) { if (l.da) { l.da = false; stuhl.weg(i); rumpf.weg(i); kopf.weg(i); } continue; }
        const rest = (l.x - R.x) * R.dx + (l.z - R.z) * R.dz, an = 1 - Math.min(1, u / 0.55), tief = rest < 9 + R.tempo * 0.35 && rest > -4 ? 1 : 0;
        if (l.weg < 0 && rest < -5) l.weg = t;
        const ab = l.weg > 0 ? Math.max(0, t - l.weg) : 0, aus = an * an * 4.5 + ab * ab * 5, gr = 1.12 * weich(0, 0.18, u) * (1 - weich(0.7, 1.1, ab));
        l.v += ((tief - l.tief) * 90 - l.v * 11) * dt; l.tief += l.v * dt;
        p.set(l.x + l.sx * aus, l.y, l.z + l.sz * aus);
        q.setFromEuler(e.set(0, l.yaw + an * 5 + ab * 6, 0, 'XYZ'));
        stuhl.setze(i, p, q, gr);
        // Rumpf und Kopf kippen um die Hüfte nach vorn
        M.compose(p, q, sk.setScalar(gr)); T.compose(p.set(0, 0.62, 0.05), q2.setFromEuler(e.set(-1.05 * l.tief, 0, 0)), eins); M.multiply(T);
        rumpf.netz.setMatrixAt(i, M); kopf.netz.setMatrixAt(i, M);
      }
      for (let i = 0; i < NP; i++) {
        const l = blatt[i]!, u = t - l.ab;
        if (l.ab < 0 || u > 4) { papier.weg(i); continue; }
        p.set(l.x + Math.sin(u * 2.2 + i) * 0.7, l.y - u * 1.9, l.z + Math.cos(u * 1.8 + i * 2) * 0.7);
        q.setFromEuler(e.set(Math.sin(u * 3 + i) * 0.8, u * 2 + i, Math.cos(u * 2.6 + i * 3) * 0.7)); papier.setze(i, p, q, 1 - weich(3.3, 4, u));
      }
      if (R.probe && gemeldet++ < 3) { p.set(R.x + R.dx * 8, R.y, R.z + R.dz * 8); q.identity(); for (const v of [stuhl, rumpf, kopf, papier, krone]) v.setze(0, p, q, 0.01); }
      for (const v of [krone, stuhl, rumpf, kopf, papier]) v.fertig();
    });
  }, true);
}
