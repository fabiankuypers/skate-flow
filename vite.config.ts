import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';

let ziel = 'dist';
/** Kennung aus dem Inhalt, in index.html abgelegt: src/render/holen.ts hängt sie an die Adresse, .htaccess erlaubt dafür langes Behalten. Große Ordner je Datei, damit ein Update nur Geändertes neu lädt. */
const JE_DATEI = new Set(['tex', 'fundus', 'menge', 'figur', 'besetzung', 'himmel', 'ton', 'film', 'bild', 'turnier']);
const fassungen = (): Record<string, string | Record<string, string>> => Object.fromEntries(readdirSync('public', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
  const ort = `public/${d.name}`, dateien = readdirSync(ort, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => `${x.parentPath}/${x.name}`).sort();
  if (JE_DATEI.has(d.name)) return [d.name, Object.fromEntries(dateien.map((f) => [f.slice(ort.length + 1), createHash('sha1').update(readFileSync(f)).digest('base64url').slice(0, 5)]))];
  const h = createHash('sha1');
  for (const f of dateien) h.update(f).update(readFileSync(f));
  return [d.name, h.digest('hex').slice(0, 6)];
}));

/** Leerzeichen um Rechenzeichen, wo sie in GLSL nichts bedeuten. Zeilen, in denen anderer Code per replace() etwas sucht (GESUCHT), und Zeilen mit # bleiben, ebenso die erste und letzte Zeile (dort sitzt oft ein Einsatz) und Stellen wie "- -". */
const GESUCHT = /vLookUv = uv|lookHaze\( lkV|lkRough = |\/ 3\.1|3\.6, 3\.1, 4\.6|vLookP\.xz \/ 31\.0|exp\( - \( lookFog|varying float|void main/;
const eng = (t: string): string => t.split('\n').map((z, i, l) => (i === 0 || i === l.length - 1 || /^\s*#|\\/.test(z) || GESUCHT.test(z) ? z : z.replace(/ ?([=*,;(){}<>?:|&\]]) ?/g, '$1').replace(/([^+ -]) ?([+-]) ?(?=[^+ -])/g, '$1$2').replace(/(^|[^+-]) ([+-])(?=[^+ -])/g, '$1$2'))).join('\n');

/** Shader-Texte (Vorlagen mit der Marke glsl) ohne Kommentare und Einrückung ausliefern: Der Minifier fasst Zeichenketten nicht an. */
export function glslKurz(code: string): string {
  let aus = '', i = 0;
  for (;;) {
    const a = code.indexOf('/* glsl */ `', i);
    if (a < 0) return aus + code.slice(i);
    let j = a + 12, stueck = '';
    aus += code.slice(i, j);
    const fertig = (): void => { aus += eng(stueck.replace(/[ \t]*\/\/[^\n]*/g, '').replace(/\s*\n\s*/g, '\n')); stueck = ''; };
    while (code[j] !== '`') {
      if (code[j] === '\\') { stueck += code.slice(j, j + 2); j += 2; continue; }
      if (code[j] !== '$' || code[j + 1] !== '{') { stueck += code[j++]; continue; }
      // Eingesetzter Ausdruck: unverändert bis zur passenden Klammer
      fertig();
      const von = j;
      let tief = 0;
      do { if (code[j] === '{') tief += 1; else if (code[j] === '}') tief -= 1; j += 1; } while (tief > 0 || code[j - 1] === '$');
      aus += code.slice(von, j);
    }
    fertig();
    i = j;
  }
}

/** Ortstabellen verlustfrei spaltenweise als ganze Zahlen ausliefern: je Spalte die kleinste passende Stufe, wo es kürzer ist als Abstand zum Vorgänger (d). Der Quelltext bleibt lesbar. */
export function tabelleKurz(code: string, auslagern?: (inhalt: string) => string): string {
  const a = code.indexOf('= {'), name = /export const (\w+)/.exec(code)![1]!;
  const t = new Function(`return (${code.slice(a + 2).trim().replace(/;$/, '')})`)() as Record<string, number[][]>;
  const spalte = (w: number[]): string => {
    const s = [1, 10, 20, 100].find((f) => w.every((v) => Math.abs(v * f - Math.round(v * f)) < 1e-6)) ?? 1000, z = w.map((v) => Math.round(v * s));
    const d = z.map((v, i) => (i ? v - z[i - 1]! : v)), voll = z.join(), delta = d.join();
    return delta.length < voll.length * 0.9 ? `${s}d${delta}` : `${s}v${voll}`;
  };
  const kurz = Object.entries(t).map(([k, v]) => `${k}:${(v[0] ?? []).map((_, i) => spalte(v.map((e) => e[i]!))).join(';')}`).join('|');
  const quelle = auslagern ? auslagern(kurz) : `'${kurz}'`;
  return `const lies = (s) => { const c = s.split(';').map((t) => { const m = /^(\\d+)([dv])(.*)$/.exec(t); let p = 0; return m[3].split(',').map((n) => (m[2] === 'd' ? (p += +n) : +n) / m[1]); }); return c[0].map((_, j) => c.map((x) => x[j])); };
export const ${name} = Object.fromEntries(${quelle}.split('|').map((z) => { const [k, w] = z.split(':'); return [k, w ? lies(w) : []]; }));`;
}

/** Lippenzeiten verlustfrei als Abstände statt als Zeitpunkte: gepackt rund ein Drittel kleiner. */
export function lippenKurz(code: string, auslagern?: (inhalt: unknown) => string): string {
  const t = JSON.parse(code) as Record<string, { dauer: number; ende: number; laute: string }>;
  const kurz = Object.entries(t).map(([k, v]) => { let b = 0; return [k, v.dauer, v.ende, v.laute.split(' ').map((l) => { const n = parseInt(l, 10), d = n - b; b = n; return Number.isNaN(n) ? l : `${d}${l.slice(String(n).length)}`; }).join('')]; });
  return `const roh = ${auslagern ? auslagern(kurz) : JSON.stringify(kurz)};
export default Object.fromEntries(roh.map(([k, dauer, ende, l]) => { let b = 0; return [k, { dauer, ende, laute: (l.match(/-?\\d+\\D+/g) ?? []).map((x) => { const n = parseInt(x, 10); b += n; return b + x.slice(String(n).length); }).join(' ') }]; }));`;
}

/**
 * Der Mehrspieler nutzt dieselben Teile wie das Spiel. Ohne Vorgabe zerlegt der Bau das Spiel dafür in viele kleine Dateien, die schlechter
 * packen. Darum bleibt alles, was beide brauchen, in einem Stück je bisherigem Besitzer (dem Einstieg, der es ohne Mehrspieler lädt).
 */
type Auskunft = { readonly importers: readonly string[]; readonly dynamicImporters: readonly string[]; readonly isEntry: boolean };
const MEHR = /\/src\/(mehr\/|core\/tuning\/mehr\.ts)/;
export function geteilt(id: string, frage: (id: string) => Auskunft | null): string | null {
  if (MEHR.test(id) || !id.includes('/src/')) return null;
  const gesehen = new Set([id]), offen = [id], einstiege = new Set<string>();
  let mehr = false;
  for (let k = offen.pop(); k !== undefined; k = offen.pop()) {
    const i = frage(k);
    if (!i) continue;
    if (i.isEntry || i.dynamicImporters.some((x) => !MEHR.test(x))) einstiege.add(/([^/]+)\.\w+$/.exec(k)?.[1] ?? k);
    for (const v of i.importers) { if (MEHR.test(v)) mehr = true; else if (!gesehen.has(v)) { gesehen.add(v); offen.push(v); } }
  }
  return mehr && einstiege.size > 0 ? `teil-${[...einstiege].sort().slice(0, 3).join('-')}${einstiege.size > 3 ? einstiege.size : ''}` : null;
}

/**
 * Build config (integration track).
 *
 * - base "./" so dist/ runs from any static subpath (REQ-DEP-01).
 * - The entry (src/main.ts) only paints the start gate. Everything else is reached through
 *   a dynamic import() after the gate, so the first paint is tiny (REQ-DEP-03, REQ-MNU-05).
 * - The heavy libraries go into one "vendor" chunk that only the dynamic chunks import,
 *   so the browser fetches it after the gate is pressed.
 * - Brand mode comes from VITE_BRAND_MODE: ".env" (committed) says parody, ".env.private"
 *   (committed) says real and is loaded only by "vite build --mode private" (REQ-BRD-02).
 * - Dev harness pages under dev/ are served by the dev server only; the build input is index.html.
 */
export default defineConfig(() => ({
  base: './',
  plugins: [{ name: 'bin-packen', apply: 'build', configResolved(c: { build: { outDir: string } }) { ziel = c.build.outDir; }, closeBundle() {
      for (const d of ['fundus', 'menge']) for (const f of readdirSync(`${ziel}/${d}`).filter((x) => x.endsWith('.bin'))) writeFileSync(`${ziel}/${d}/${f}`, gzipSync(readFileSync(`${ziel}/${d}/${f}`), { level: 9 }));
    } }, { name: 'fassungen', apply: 'build', transformIndexHtml: () => [{ tag: 'script', attrs: { type: 'application/json', id: 'fassungen' }, children: JSON.stringify(fassungen()), injectTo: 'body' as const }] }, { name: 'vendor-kurz', apply: 'build', generateBundle(_o: unknown, bundle: Record<string, { type: string; code?: string }>) {
    // Mehrzeilige Texte der Bibliotheken sind nur Shader: Einrückung und ganze Kommentarzeilen weglassen
    for (const [n, c] of Object.entries(bundle)) if (c.type === 'chunk' && /vendor-/.test(n)) c.code = c.code!.replace(/\n[\t ]+/g, '\n').replace(/^\/\/[^\n]*\n/gm, '');
  } }, { name: 'glsl-kurz', apply: 'build', enforce: 'pre', transform: (code: string, id: string) => (/\/src\/.*\.ts$/.test(id) && code.includes('/* glsl */ `') ? { code: glslKurz(code), map: null } : null) },
    { name: 'daten-kurz', apply: 'build', enforce: 'pre', transform(code: string, id: string) {
      // Ortstabellen und Lippenzeiten sind reine Zahlen: Sie kommen als eigene Datei und müssen nicht als Programm gelesen werden.
      const raus = (inhalt: unknown): string => `(await (await holen(import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: 'asset', name: `${/(\w+)\.\w+$/.exec(id)![1]!}.json`, source: JSON.stringify(inhalt) })})).json())`;
      if (/look\/weit\/(ding|menge)Orte\.ts$/.test(id)) return { code: `import { holen } from '../../render/holen';\n${tabelleKurz(code, raus)}`, map: null, moduleType: 'js' as const };
      if (/look\/(fundus|pflanzen)Data\.ts$/.test(id)) {
        const [, name, tafel] = /export const (\w+) = (\{[\s\S]*\n\})/.exec(code)!;
        return { code: `import { holen } from '../render/holen';\nexport const ${name} = ${raus(new Function(`return (${tafel})`)())};`, map: null, moduleType: 'js' as const };
      }
      // Beschriftungen der Entwickler-Regler: Im Paket nennt der Regler nur seinen Schlüssel (rund 1000 Sätze weniger)
      if (/src\/core\/tuning(\/\w+)?\.ts$/.test(id)) return { code: code.replace(/^( {2}[A-Z][A-Z_0-9]*: \[[^'\n]*'[^'\n]*', *)'[^'\n]*', *(?:'[^'\n]*'|"[^"\n]*")(,? *\])/gm, "$1'', ''$2"), map: null };
      if (/film\/videos\.ts$/.test(id)) return { code: `import { holen } from '../render/holen';\n${code.replace(/(export const VIDEOS: [^=]+= )(\{[\s\S]*?\n\});/, (_, davor: string, tafel: string) => `${davor}${raus(new Function(`return (${tafel})`)())};`)}`, map: null };
      // Anweisungen an die Stimmen braucht nur tools/stimmen.mjs. Die Sätze der Gespräche sind reine Daten und kommen als eigene Datei.
      if (/story\/(gespraeche|drehbuch)\.ts$/.test(id)) {
        const ohne = code.replace(/^( {2,4}(?:\[|z\('\w+', )'[A-Z]+', )(?:'[^'\n]*'|"[^"\n]*"), /gm, "$1'', ");
        if (id.endsWith('drehbuch.ts')) {
          // Als Reihen [id, sprecher, text, de, ton]: die Namen der Felder stehen nur einmal
          const [, liste] = /ZEILEN_LISTE: [^=]+= (\[[\s\S]*?\n\]);/.exec(ohne)!;
          const reihen = (new Function('z', `return (${liste})`)((i: string, s: string, _r: string, t: string, d: string) => ({ id: i, sprecher: s, text: t, de: d, ton: true })) as { id: string; sprecher: string; text: string; de: string; ton?: boolean }[]).map((q) => [q.id, q.sprecher, q.text, q.de, q.ton ? 1 : 0]);
          return { code: `import { holen } from '../render/holen';\nexport const ZEILEN_LISTE = ${raus(reihen)}.map(([id, sprecher, text, de, ton]) => ({ id, sprecher, text, de, regie: '', ...(ton ? { ton: true } : {}) }));\nexport const ZEILEN = Object.fromEntries(ZEILEN_LISTE.map((q) => [q.id, q]));`, map: null, moduleType: 'js' as const };
        }
        return { code: `import { holen } from '../render/holen';\n${ohne.replace(/(const ROH: [^=]+= )(\{[\s\S]*?\n\});/, (_, davor: string, tafel: string) => `${davor}${raus(new Function(`return (${tafel})`)())};`)}`, map: null };
      }
      return /film\/lippen\.json$/.test(id) ? { code: `import { holen } from '../render/holen';\n${lippenKurz(code, raus)}`, map: null, moduleType: 'js' as const } : null;
    } }],
  // Baustand für die Aufzeichnung der Läufe (src/app/spur.ts)
  define: { __STAND__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        // Der Mehrspieler lädt erst auf Klick oder Link; am Namen erkennt scripts/check-size.mjs seine Teile.
        chunkFileNames: (c) => (c.moduleIds.length > 0 && c.moduleIds.every((m) => MEHR.test(m)) ? 'assets/mehr-[name]-[hash].js' : 'assets/[name]-[hash].js'),
        codeSplitting: {
          groups: [
            {
              name: 'vendor',
              test: /node_modules[\\/](three|postprocessing|n8ao|three-mesh-bvh)[\\/]/,
              priority: 2,
            },
            { name: (id: string, bau: { getModuleInfo(id: string): Auskunft | null }) => geteilt(id, (k) => bau.getModuleInfo(k)), priority: 1 },
          ],
        },
      },
    },
  },
}));
