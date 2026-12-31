/**
 * src/render/skater/rund.ts: Rundet einen Teil eines Netzes (Loop-Unterteilung, eine Stufe): vier Dreiecke statt einem, Ecken und
 * freie Kanten laufen weich. Bilder, Hautgewichte und Verformungen gehen mit. Für Hemd, Kragen und Aufschläge der Spielfigur.
 */
import { BufferAttribute, BufferGeometry } from 'three';

interface Kante { readonly a: number; readonly b: number; readonly gegen: number[] }

export function runde(g: BufferGeometry, teil: number): BufferGeometry {
  const pos = g.getAttribute('position'), art = g.getAttribute('_teil'), ix = g.index;
  if (!ix || !art) return g;
  const n = pos.count, alt = ix.array, eins = new Map<string, number>(), w = new Int32Array(n).fill(-1), vertreter: number[] = [];
  const ist = (i: number): boolean => Math.abs(art.getX(i) - teil) < 0.4;
  for (let i = 0; i < n; i++) {
    if (!ist(i)) continue;
    const k = `${Math.round(pos.getX(i) * 2e4)},${Math.round(pos.getY(i) * 2e4)},${Math.round(pos.getZ(i) * 2e4)}`;
    let q = eins.get(k);
    if (q === undefined) { q = vertreter.length; eins.set(k, q); vertreter.push(i); }
    w[i] = q;
  }
  const kanten = new Map<number, Kante>(), N = vertreter.length, schl = (a: number, b: number): number => Math.min(a, b) * N + Math.max(a, b);
  for (let t = 0; t < alt.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = w[alt[t + e]!]!, b = w[alt[t + (e + 1) % 3]!]!, c = w[alt[t + (e + 2) % 3]!]!;
    if (a < 0 || b < 0 || c < 0 || a === b) continue;
    const k = schl(a, b), q = kanten.get(k);
    if (q) q.gegen.push(c); else kanten.set(k, { a, b, gegen: [c] });
  }
  // Nachbarn je Ecke: am Rand zählen nur die beiden Randnachbarn
  const innen: number[][] = Array.from({ length: N }, () => []), rand: number[][] = Array.from({ length: N }, () => []);
  for (const k of kanten.values()) { const z = k.gegen.length === 2 ? innen : rand; innen[k.a]!.push(k.b); innen[k.b]!.push(k.a); if (z === rand) { rand[k.a]!.push(k.b); rand[k.b]!.push(k.a); } }
  // Neue Ecken je Kante der Bildnähte
  const paar = new Map<number, number>(), von: [number, number][] = [], nr: number[] = [];
  const mitte = (a: number, b: number): number => {
    const k = Math.min(a, b) * n + Math.max(a, b);
    let q = paar.get(k);
    if (q === undefined) { q = n + von.length; paar.set(k, q); von.push([a, b]); }
    return q;
  };
  for (let t = 0; t < alt.length; t += 3) {
    const [a, b, c] = [alt[t]!, alt[t + 1]!, alt[t + 2]!];
    if (!ist(a) || !ist(b) || !ist(c)) { nr.push(a, b, c); continue; }
    const x = mitte(a, b), y = mitte(b, c), z = mitte(c, a);
    nr.push(a, x, z, x, b, y, z, y, c, x, y, z);
  }
  type Feld = { readonly itemSize: number; readonly normalized: boolean; getComponent(i: number, k: number): number };
  const neu = (q: Feld, weich: boolean): BufferAttribute => {
    const s = q.itemSize, F = new Float32Array((n + von.length) * s), v = (i: number, k: number): number => q.getComponent(vertreter[i]!, k);
    for (let k = 0; k < s; k++) {
      const kante = new Map<number, number>();
      if (weich) for (const [id, e] of kanten) kante.set(id, e.gegen.length === 2 ? 0.375 * (v(e.a, k) + v(e.b, k)) + 0.125 * (v(e.gegen[0]!, k) + v(e.gegen[1]!, k)) : 0.5 * (v(e.a, k) + v(e.b, k)));
      for (let i = 0; i < n; i++) {
        const c = w[i]!;
        let x = q.getComponent(i, k);
        if (weich && c >= 0) {
          const r = rand[c]!, u = innen[c]!;
          if (r.length === 2) x = 0.75 * x + 0.125 * (v(r[0]!, k) + v(r[1]!, k));
          else if (r.length === 0 && u.length > 2) { const m = u.length, b = m === 3 ? 0.1875 : 0.375 / m; x = x * (1 - m * b) + b * u.reduce((y, j) => y + v(j, k), 0); }
        }
        F[i * s + k] = x;
      }
      von.forEach(([a, b], i) => { F[(n + i) * s + k] = (weich ? kante.get(schl(w[a]!, w[b]!)) : undefined) ?? 0.5 * (q.getComponent(a, k) + q.getComponent(b, k)); });
    }
    return new BufferAttribute(F, s);
  };
  const o = new BufferGeometry();
  for (const [name, q] of Object.entries(g.attributes)) if (name !== 'skinIndex' && name !== 'skinWeight') o.setAttribute(name, neu(q, name === 'position'));
  for (const [name, l] of Object.entries(g.morphAttributes)) o.morphAttributes[name as 'position'] = l!.map((q) => neu(q, name === 'position'));
  o.morphTargetsRelative = g.morphTargetsRelative;
  // Hautgewichte: beide Enden der Kante zusammen, die vier stärksten Knochen bleiben
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), I = new Uint16Array((n + von.length) * 4), W = new Float32Array((n + von.length) * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { I[i * 4 + k] = si.getComponent(i, k); W[i * 4 + k] = sw.getComponent(i, k); }
  von.forEach((ab, i) => {
    const m = new Map<number, number>();
    for (const e of ab) for (let k = 0; k < 4; k++) { const x = sw.getComponent(e, k), b = si.getComponent(e, k); if (x > 0) m.set(b, (m.get(b) ?? 0) + x); }
    const l = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), s = l.reduce((x, y) => x + y[1], 0) || 1;
    l.forEach(([b, x], k) => { I[(n + i) * 4 + k] = b; W[(n + i) * 4 + k] = x / s; });
  });
  o.setAttribute('skinIndex', new BufferAttribute(I, 4));
  o.setAttribute('skinWeight', new BufferAttribute(W, 4));
  o.setIndex(nr);
  return o;
}
