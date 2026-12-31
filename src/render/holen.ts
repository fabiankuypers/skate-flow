/**
 * src/render/holen.ts: Dateien vom Server holen, höchstens 16 zugleich, damit der Hoster nicht unter hundert Anfragen auf einmal einknickt.
 * Antwortet er mit einem Fehler (Cloudflare 520 bis 525) oder gar nicht, wird erneut gefragt, statt dass eine Pflanze fehlt.
 *
 * Reihenfolge: Jede Datei merkt sich, welche Welten sie brauchen (gebraucht). Was die gewünschte Welt braucht, kommt vor allem anderen dran, und
 * eine Karte wartet nur auf ihre eigenen Dateien. Vorher hing sie an den 47 MB der Menükulisse: 11 statt 5 Sekunden bei 50 Mbit/s (30.12.2026).
 */
const PAUSEN = [300, 1000, 2500, 5000, 9000];
/** Zugleich unterwegs, und wie viel davon für Dinge, die gerade keiner braucht: Solange noch Dringendes läuft, gar nichts, es teilte sich nur die Leitung. */
const PLAETZE = 16, NEBENBEI = 6;

/** Kennung je Ordner oder je Datei (vite.config.ts legt sie in index.html ab): Der Browser darf jede Fassung ein Jahr behalten, ein Update lädt nur Geändertes neu. */
type Fassungen = Readonly<Record<string, string | Readonly<Record<string, string>>>>;
let fassungen: Fassungen | null = null;
export function adresse(url: string): string {
  if (url.includes('?')) return url;
  fassungen ??= JSON.parse((typeof document !== 'undefined' && document.getElementById('fassungen')?.textContent) || '{}') as Fassungen;
  for (const d in fassungen) {
    const i = url.indexOf(`/${d}/`), f = fassungen[d]!, v = i < 0 ? undefined : typeof f === 'string' ? f : f[url.slice(i + d.length + 2)];
    if (v) return `${url}?v=${v}`;
  }
  return url;
}

/** Für wen gerade gebaut wird, und wessen Dateien zuerst kommen. */
let welt = '', wunsch = '', vorratFuer = '';
/** Noch nicht fertige Dateien und die Welten, die sie brauchen. */
const offen = new Map<string, Set<string>>();
const wartende: { readonly fertig: () => boolean; readonly weiter: () => void }[] = [];

/** Ab jetzt gehört alles Angeforderte zu dieser Welt, und sie lädt zuerst (look/scene.ts, buildLookLevel). */
export const beginneWelt = (id: string): void => { welt = wunsch = id; };

const ALLE = '*';
/** Die Datei wird für die aktuelle Welt gebraucht (alle: für jede); abgehakt() gibt die Wartenden frei. Mehrfach anmelden ist erlaubt. */
export function gebraucht(url: string, alle = false): void {
  const w = offen.get(url), id = alle ? ALLE : welt;
  if (w) w.add(id); else offen.set(url, new Set([id]));
}
export function abgehakt(url: string): void {
  offen.delete(url);
  for (let i = 0; i < wartende.length;) if (wartende[i]!.fertig()) wartende.splice(i, 1)[0]!.weiter(); else i++;
}
const warteAuf = (fertig: () => boolean): Promise<void> => (fertig() ? Promise.resolve() : new Promise((weiter) => wartende.push({ fertig, weiter })));
const BILD = /\.(jpg|webp)$/;
/** Löst auf, sobald alles da ist, was diese Welt braucht, auf Wunsch ohne ihre Bilder. */
export const weltDa = (id: string, mitBildern = true): Promise<void> => warteAuf(() => { for (const [u, w] of offen) if ((w.has(id) || w.has(ALLE)) && (mitBildern || !BILD.test(u))) return false; return true; })
  // Einen Takt später: Dann haben auch alle, die auf dieselben Dateien warten, ihre Formen eingesetzt.
  .then(() => new Promise((r) => setTimeout(r, 0)));

/** Gibt es diese Datei? Nur im fertigen Bau bekannt. */
export const gibtEs = (url: string): boolean => adresse(url) !== url;
/** Braucht diese Welt die Datei noch? */
export const fehltNoch = (url: string, id: string): boolean => !!offen.get(url)?.has(id);

interface Platz { readonly url: string; readonly los: () => void }
const schlange: Platz[] = [];
let unterwegs = 0;
/** Laufende Anfragen, und welche davon für später abgebrochen wurden. */
const laeuft = new Map<string, AbortController>(), verschoben = new Set<string>();
/** Diese Datei hat Zeit: Keiner wartet mehr auf sie, und sie kommt nach allem anderen. */
export function spaeter(url: string): void {
  offen.set(url, new Set(['später']));
  const l = laeuft.get(url);
  if (l) { verschoben.add(url); l.abort(); }
}
/** Zurückstehen muss nur, was ausschließlich andere Welten brauchen. */
const dringend = (url: string): boolean => offen.get(url)?.has(wunsch) ?? true;

/** Freie Plätze vergeben: erst, was die gewünschte Welt braucht, dann der Rest auf wenigen Plätzen. */
function weiter(): void {
  while (schlange.length > 0 && unterwegs < PLAETZE) {
    // Formen, Menschen und Ton vor den Bildern: Ohne sie geht es nicht los, und für große Bilder gibt es kleine Fassungen.
    let i = schlange.findIndex((p) => dringend(p.url) && !BILD.test(p.url));
    if (i < 0) i = schlange.findIndex((p) => dringend(p.url));
    if (i < 0) { if (unterwegs >= NEBENBEI || [...laeuft.keys()].some(dringend)) return; i = 0; }
    unterwegs += 1;
    schlange.splice(i, 1)[0]!.los();
  }
}

/** Im Voraus geholte Dateien der Karte, die in der Auswahl gerade angesehen wird. */
const vorrat = new Map<string, Promise<Response>>();
export function vorladen(id: string, urls: readonly string[]): void {
  if (id !== vorratFuer) {
    // Eine andere Karte angesehen: Was für die vorige noch ansteht, fällt weg. Was schon unterwegs ist, landet im Zwischenspeicher.
    for (let i = schlange.length - 1; i >= 0; i--) if (vorrat.has(schlange[i]!.url)) schlange.splice(i, 1);
    vorrat.clear();
  }
  vorratFuer = wunsch = id;
  for (const u of urls) if (!vorrat.has(u) && !offen.has(u) && !geholt.has(u)) { const p = hole(u); p.catch(() => vorrat.delete(u)); vorrat.set(u, p); }
  weiter();
}
/** Schon einmal geholt: liegt ausgepackt im Speicher oder im Zwischenspeicher des Browsers. */
const geholt = new Set<string>();

/** Wie fetch, aber mit Warteschlange und bis zu fünf neuen Versuchen. Die Antwort ist schon ganz da. */
export function holen(url: string): Promise<Response> {
  const da = vorrat.get(url);
  vorrat.delete(url);
  return da ?? hole(url);
}

async function hole(url: string): Promise<Response> {
  for (let i = 0; ; i++) {
    await new Promise<void>((los) => { schlange.push({ url, los }); weiter(); });
    const ab = new AbortController();
    let uhr = setTimeout(() => ab.abort(), 12_000);
    laeuft.set(url, ab);
    try {
      const r = await fetch(adresse(url), { signal: ab.signal, priority: dringend(url) ? 'high' : 'low' });
      clearTimeout(uhr);
      // Die Antwort läuft: Auf langsamer Leitung dürfen große Bilder länger brauchen, ein Abbruch finge nur von vorn an.
      uhr = setTimeout(() => ab.abort(), 60_000);
      if (r.status < 500 && r.status !== 429) { const b = await r.blob(); geholt.add(url); return new Response(b, r); }
      throw new Error(String(r.status));
    } catch (e) {
      if (verschoben.delete(url)) { i -= 1; continue; }
      if (i >= PAUSEN.length) throw e;
    } finally {
      clearTimeout(uhr);
      laeuft.delete(url);
      unterwegs -= 1;
      weiter();
    }
    await new Promise((r) => setTimeout(r, PAUSEN[i]));
  }
}

/** Den Inhalt; wirft, wenn es die Datei nicht gibt. */
export async function holePuffer(url: string): Promise<ArrayBuffer> {
  const r = await holen(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await r.blob(), [x, y, z] = new Uint8Array(await b.slice(0, 3).arrayBuffer());
  // Im fertigen Bau liegen .bin-Dateien gepackt (vite.config.ts), der Server packt sie nicht von selbst: halb so viele Daten
  return x === 0x1f && y === 0x8b && z === 8 ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer();
}

/** Die gepackte Datei zu jedem Bild: damit lässt es sich abseits des Hauptfadens noch einmal auspacken (look/scene.ts). */
export const gepackt = new WeakMap<object, Blob>();

export async function holeBild(url: string): Promise<HTMLImageElement> {
  const r = await holen(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const datei = await r.blob(), b = new Image(), u = URL.createObjectURL(datei);
  gepackt.set(b, datei);
  try {
    await new Promise((ja, nein) => { b.onload = ja; b.onerror = nein; b.src = u; });
  } finally {
    URL.revokeObjectURL(u);
  }
  return b;
}
