/**
 * src/mehr/funk.ts: die Leitung zum Freund. raum.php bringt beide zusammen, danach laufen die Pakete direkt von Browser zu Browser
 * (WebRTC, immer verschlüsselt). Klappt das nach einigen Sekunden nicht, trägt raum.php die Pakete weiter: langsamer, aber es läuft.
 * Hier wird nur befördert. Was in den Paketen steht, prüft protokoll.ts.
 */
import { baueSdp, liesSdp, pruefeDraht, type Draht } from './sdp';
import { PAKET_MAX } from './protokoll';
import { M } from './werte';

export interface Platz { readonly code: string; readonly zeichen: string; readonly platz: 0 | 1; readonly karte: string }
export type Fehler = 'voll' | 'oft' | 'netz';
export class FunkFehler extends Error { readonly art: Fehler; constructor(art: Fehler) { super(art); this.art = art; } }

export const CODE = /^[a-z2-7]{16}$/;
const ADRESSE = 'raum.php', STUN: RTCIceServer[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
/** Mehr Pakete je Sekunde schickt kein echtes Spiel. Wer darüber liegt, wird getrennt. */
export const FLUT_JE_S = 240;
const FRAGE_MS = 1200, HERZ_MS = 30_000, SAMMEL_MS = 1800, HEBE_MS = 2000, HEBE_BIS_MS = 90_000, RUFE_MAX = 3, RUF_MS = 20_000, GRUPPE_MAX = 250;
/** So oft antworte ich auf einen neuen Verbindungsversuch: acht am Stück, danach einer je Minute. Jeder kann meinen Browser fremde Adressen prüfen lassen. */
const ANTWORTEN = 8, ANTWORT_MS = 60_000;

interface Antwort { status: number; j: Record<string, unknown> }
async function frage(tun: string, daten: object, bleib = false): Promise<Antwort> {
  const r = await fetch(new URL(ADRESSE, document.baseURI), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tun, ...daten }),
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', keepalive: bleib, signal: AbortSignal.timeout(8000),
  });
  const j: unknown = r.ok ? await r.json() : {};
  return { status: r.status, j: typeof j === 'object' && j !== null ? (j as Record<string, unknown>) : {} };
}
const pruefe = (a: Antwort): Record<string, unknown> => {
  if (a.status === 200) return a.j;
  throw new FunkFehler(a.status === 404 ? 'voll' : a.status === 429 ? 'oft' : 'netz');
};
const ruf = async (tun: string, daten: object): Promise<Record<string, unknown>> => {
  let a: Antwort;
  try { a = await frage(tun, daten); } catch { throw new FunkFehler('netz'); }
  return pruefe(a);
};
const istZeichen = (z: unknown): z is string => typeof z === 'string' && /^[0-9a-f]{32}$/.test(z);

export async function neuerRaum(karte: string): Promise<Platz> {
  const j = await ruf('neu', { karte });
  if (typeof j.code !== 'string' || !CODE.test(j.code) || !istZeichen(j.zeichen)) throw new FunkFehler('netz');
  return { code: j.code, zeichen: j.zeichen, platz: 0, karte };
}
export async function betritt(code: string): Promise<Platz> {
  const j = await ruf('bei', { code });
  if (!istZeichen(j.zeichen) || (j.platz !== 0 && j.platz !== 1) || typeof j.karte !== 'string') throw new FunkFehler('netz');
  return { code, zeichen: j.zeichen, platz: j.platz, karte: j.karte };
}
/** Nach dem Neuladen: Gilt der alte Platz noch? */
export async function nochDa(p: Omit<Platz, 'karte'>): Promise<Platz | null> {
  try {
    const j = await ruf('hol', { code: p.code, zeichen: p.zeichen });
    return typeof j.karte === 'string' ? { ...p, karte: j.karte } : null;
  } catch (e) { if (e instanceof FunkFehler && e.art === 'voll') return null; throw e; }
}

export type Weg = 'direkt' | 'server' | null;
export interface FunkHoerer {
  paket(v: DataView): void;
  /** Eine Leitung steht (wieder) oder ist weg. */
  leitung(weg: Weg): void;
  karte(karte: string): void;
  /** Der Raum ist zu: abgelaufen oder der Platz ist neu vergeben. */
  zu(): void;
}

const b64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const vonB64 = (s: string): Uint8Array<ArrayBuffer> | null => { try { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; } catch { return null; } };

/**
 * Verpackt Pakete für den Ausweichweg: Kopf mit Sitzung und laufender Nummer, dann je ein Längenbyte und das Paket. Jede Gruppe
 * wird so oft geschickt, bis der Server sie angenommen hat; an der Nummer erkennt der andere, was er schon hat.
 */
export class Gruppen {
  private readonly sitzung: number;
  private nr = 0;
  private fremd = -1;
  private letzte = 0;
  constructor(sitzung: number) { this.sitzung = sitzung; }
  packe(pakete: readonly Uint8Array[]): string[] {
    const aus: string[] = [];
    let b = new Uint8Array(8 + GRUPPE_MAX), n = 0;
    const ab = (): void => { if (n > 8) aus.push(b64(b.subarray(0, n))); };
    const neu = (): void => { b = new Uint8Array(8 + GRUPPE_MAX); const v = new DataView(b.buffer); v.setUint32(0, this.sitzung, true); v.setUint32(4, ++this.nr, true); n = 8; };
    for (const p of pakete) {
      if (n === 0 || n + 1 + p.length > b.length) { ab(); neu(); }
      b[n++] = p.length;
      b.set(p, n);
      n += p.length;
    }
    ab();
    return aus;
  }
  /** Ruft je gültiges, neues Paket einmal. */
  oeffne(s: unknown, tu: (v: DataView) => void): boolean {
    if (typeof s !== 'string' || s.length > 344) return false;
    const b = vonB64(s);
    if (!b || b.length < 10) return false;
    const v = new DataView(b.buffer), sitzung = v.getUint32(0, true), nr = v.getUint32(4, true);
    if (sitzung !== this.fremd) { this.fremd = sitzung; this.letzte = 0; }
    if (nr <= this.letzte) return false;
    this.letzte = nr;
    for (let i = 8; i < b.length;) {
      const l = b[i++]!;
      if (l === 0 || l > PAKET_MAX || i + l > b.length) return false;
      tu(new DataView(b.buffer, i, l));
      i += l;
    }
    return true;
  }
}

export class Funk {
  readonly platz: Platz;
  weg: Weg = null;
  /** Wie lange der Server vom anderen nichts gehört hat, s. */
  still = 9999;
  /** Zeitpunkt der letzten Auskunft des Servers. */
  gehoert = -Infinity;
  bytesRaus = 0;
  bytesRein = 0;
  getrennt = false;
  private readonly h: FunkHoerer;
  private pc: RTCPeerConnection | null = null;
  private lage: RTCDataChannel | null = null;
  private sicher: RTCDataChannel | null = null;
  private nr = 0;
  private bekannt = 0;
  private antworten = ANTWORTEN;
  private antwortUm = 0;
  private aufgeraeumt = false;
  private wer = '';
  private seit = 0;
  private frageUm = 0;
  private laeuft = false;
  /** Zählt hoch, wenn eine Auskunft des Servers, die noch unterwegs ist, nicht mehr gilt. */
  private stand = 0;
  private zu = false;
  private pause = 0;
  // Ausweichweg
  private readonly gruppen = new Gruppen(crypto.getRandomValues(new Uint32Array(1))[0]!);
  private weiter = false;
  private hebeUm = 0;
  private hebeEnde = 0;
  private hebt = false;
  private rufZahl = 0;
  private rufUm = 0;
  private ab = 0;
  private lagen: Uint8Array[] = [];
  private post: Uint8Array[] = [];
  private offen: string[] = [];
  private flutUm = 0;
  private flut = 0;

  constructor(platz: Platz, h: FunkHoerer) { this.platz = platz; this.h = h; this.seit = performance.now(); }

  /** Lagepaket: darf verloren gehen, wird nie nachgeschickt. */
  sendeLage(b: Uint8Array<ArrayBuffer>): void {
    if (this.weg === 'direkt') { const k = this.lage; if (k?.readyState === 'open' && k.bufferedAmount < 2000) { k.send(b); this.bytesRaus += b.length; } }
    else if (this.weg === 'server') { this.lagen.push(b.slice()); if (this.lagen.length > 6) this.lagen.shift(); }
  }
  /** Kommt sicher und in der richtigen Reihenfolge an. */
  sende(b: Uint8Array<ArrayBuffer>): void {
    if (this.weg === 'direkt') { const k = this.sicher; if (k?.readyState === 'open' && k.bufferedAmount < 20_000) { k.send(b); this.bytesRaus += b.length; } }
    else if (this.weg === 'server' && this.post.length < 60) this.post.push(b.slice());
  }

  /** Regelmäßig aufrufen, auch in verdeckten Seiten. */
  takt(jetzt: number): void {
    // Hat der andere nur langsam geladen, kommt die direkte Leitung nach: Sie löst den Ausweichweg ab, während er weiterläuft.
    if (!this.zu && this.weg === 'server' && !this.hebt && jetzt >= this.hebeUm && jetzt < this.hebeEnde && jetzt >= this.pause) {
      this.hebeUm = jetzt + HEBE_MS;
      this.hebt = true;
      void this.schau().catch(() => undefined).finally(() => { this.hebt = false; });
    }
    if (this.zu || this.laeuft || jetzt < this.frageUm || jetzt < this.pause) return;
    const w = this.weiter && this.weg !== 'direkt';
    this.frageUm = jetzt + (w ? M.WEITER_MS : this.weg === 'direkt' ? HERZ_MS : FRAGE_MS);
    this.laeuft = true;
    void (w && this.offen.length + this.post.length + this.lagen.length >= 0 && jetzt - this.gehoert < 5000 ? this.tausche() : this.schau())
      .catch((e: unknown) => {
        const art = e instanceof FunkFehler ? e.art : 'netz';
        if (art === 'voll') { this.zu = true; this.schliesseLeitung(); this.h.zu(); return; }
        this.pause = performance.now() + (art === 'oft' ? 5000 : 1500);
      })
      .finally(() => { this.laeuft = false; });
  }
  /** Sofort nachsehen: nach einem Abbruch. */
  eile(): void { this.frageUm = 0; }
  /** Der andere hat sich verabschiedet. Der Server erfährt es einen Augenblick später, darum nicht sofort fragen. */
  allein(): void {
    this.stand++;
    this.still = 9999;
    this.pause = performance.now() + 1000;
    this.weiter = false;
    this.schliesseLeitung();
  }

  private async schau(): Promise<void> {
    const { code, zeichen, platz } = this.platz, { stand } = this, j = await ruf('hol', { code, zeichen });
    if (this.zu || stand !== this.stand) return;
    const jetzt = performance.now();
    this.gehoert = jetzt;
    this.still = j.da === true && typeof j.still === 'number' ? j.still : 9999;
    if (typeof j.karte === 'string') this.h.karte(j.karte);
    const wer = typeof j.wer === 'string' ? j.wer : '';
    // Ein neuer Mitspieler sitzt auf dem anderen Platz: Alles Alte gilt nicht mehr.
    if (wer !== this.wer) { this.wer = wer; this.seit = jetzt; this.weiter = false; this.schliesseLeitung(); }
    if (j.da !== true) { this.seit = jetzt; this.weiter = false; return; }
    if (this.weg === 'direkt') return;
    const d = pruefeDraht(j.draht);
    if (typeof RTCPeerConnection === 'function') {
      if (platz === 0) {
        // Neben dem Ausweichweg höchstens zwei weitere Versuche: Wer langsam lädt, verpasst den ersten.
        const nochmal = this.weg === 'server' && this.rufZahl < RUFE_MAX && (this.pc?.connectionState === 'failed' || jetzt - this.rufUm > RUF_MS);
        if (!this.pc || nochmal) { this.rufZahl = this.weg === 'server' ? this.rufZahl + 1 : 1; this.rufUm = jetzt; await this.rufe(); }
        else if (d?.art === 'antwort' && d.nr === this.nr && this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription(baueSdp(d)).catch(() => this.verloren());
      } else if (d?.art === 'ruf' && d.nr !== this.bekannt && this.darfAntworten(jetzt)) { this.bekannt = d.nr; await this.antworte(d); }
    }
    if (!this.weiter && performance.now() - this.seit > (typeof RTCPeerConnection === 'function' ? M.VERBINDE_S * 1000 : 0)) this.weiter = true;
  }

  private darfAntworten(jetzt: number): boolean {
    this.antworten = Math.min(ANTWORTEN, this.antworten + (jetzt - this.antwortUm) / ANTWORT_MS);
    this.antwortUm = jetzt;
    if (this.antworten < 1) return false;
    this.antworten--;
    return true;
  }

  private neuePc(): RTCPeerConnection {
    if (this.weg === 'server') this.schliessePc(); else this.schliesseLeitung();
    const pc = new RTCPeerConnection({ iceServers: STUN, bundlePolicy: 'max-bundle' });
    this.pc = pc;
    // Beide legen dieselben zwei Kanäle mit fester Nummer an. Ein Kanal, den der andere zusätzlich öffnet, wird sofort geschlossen.
    this.lage = pc.createDataChannel('lage', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    this.sicher = pc.createDataChannel('sicher', { negotiated: true, id: 1 });
    pc.ondatachannel = (e) => { e.channel.close(); if (pc === this.pc) this.zaehle(0); };
    for (const k of [this.lage, this.sicher]) {
      k.binaryType = 'arraybuffer';
      k.onmessage = (e: MessageEvent<unknown>) => { if (pc === this.pc) this.nimm(e.data); };
      k.onopen = () => { if (pc === this.pc && this.lage?.readyState === 'open' && this.sicher?.readyState === 'open') this.setze('direkt'); };
      k.onclose = () => { if (pc === this.pc) this.verloren(); };
    }
    pc.onconnectionstatechange = () => { if (pc === this.pc && pc.connectionState === 'failed') this.verloren(); };
    return pc;
  }
  /** Wartet, bis der Browser seine Adressen kennt, aber nicht ewig. */
  private async fertig(pc: RTCPeerConnection, art: Draht['art'], nr: number): Promise<void> {
    if (pc.iceGatheringState !== 'complete') await new Promise<void>((weiter) => {
      const uhr = setTimeout(weiter, SAMMEL_MS);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(uhr); weiter(); } });
    });
    if (pc !== this.pc) return;
    const draht = liesSdp(pc.localDescription?.sdp ?? '', art, nr);
    this.aufgeraeumt = false;
    if (draht) await ruf('draht', { code: this.platz.code, zeichen: this.platz.zeichen, draht });
    this.frageUm = 0;
  }
  private async rufe(): Promise<void> {
    const pc = this.neuePc(), nr = (this.nr = 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! >>> 2));
    await pc.setLocalDescription(await pc.createOffer());
    await this.fertig(pc, 'ruf', nr);
  }
  private async antworte(d: Draht): Promise<void> {
    const pc = this.neuePc();
    try {
      await pc.setRemoteDescription(baueSdp(d));
      await pc.setLocalDescription(await pc.createAnswer());
    } catch { if (pc === this.pc) this.schliessePc(); return; }
    await this.fertig(pc, 'antwort', d.nr);
  }

  private setze(w: Weg): void {
    if (this.weg === w) return;
    this.weg = w;
    if (w === 'direkt') this.raeumeAuf();
    if (w === 'server') this.hebeEnde = performance.now() + HEBE_BIS_MS;
    if (w !== 'server') { this.lagen = []; this.post = []; this.offen = []; }
    if (w === 'direkt') { this.weiter = false; this.frageUm = performance.now() + HERZ_MS / 2; }
    this.h.leitung(w);
  }
  private schliessePc(): void {
    const pc = this.pc;
    this.pc = this.lage = this.sicher = null;
    pc?.close();
  }
  private schliesseLeitung(): void {
    this.schliessePc();
    if (this.weg) this.setze(null);
  }
  /** Die Leitung ist weg: sofort neu suchen. */
  verloren(): void {
    if (this.zu) return;
    if (this.weg !== 'server') { this.schliesseLeitung(); this.seit = performance.now(); this.weiter = false; }
    this.frageUm = 0;
  }

  /** Höchstens so viele Pakete je Sekunde. Ein Browser, der mehr schickt, ist nicht dieses Spiel. */
  private zaehle(bytes: number): boolean {
    const jetzt = performance.now();
    this.bytesRein += bytes;
    if (jetzt - this.flutUm > 1000) { this.flutUm = jetzt; this.flut = 0; }
    if (++this.flut <= FLUT_JE_S) return true;
    if (!this.getrennt) { this.getrennt = true; this.schliesse(); this.h.zu(); }
    return false;
  }
  private nimm(d: unknown): void {
    if (this.getrennt) return;
    // Erst zählen, dann ansehen: Auch Text und Müll halten den Browser auf.
    if (!(d instanceof ArrayBuffer)) { this.zaehle(0); return; }
    if (this.zaehle(d.byteLength) && d.byteLength > 0 && d.byteLength <= PAKET_MAX) this.h.paket(new DataView(d));
  }

  private async tausche(): Promise<void> {
    if (this.offen.length < 24) this.offen.push(...this.gruppen.packe([...this.post.splice(0), ...this.lagen.splice(0)]));
    const p = this.offen.slice(0, 24), { code, zeichen } = this.platz, { stand } = this;
    const j = await ruf('tausch', { code, zeichen, ab: this.ab, p });
    if (this.zu || this.weg === 'direkt' || stand !== this.stand) return;
    this.offen.splice(0, p.length);
    for (const s of p) this.bytesRaus += s.length;
    this.gehoert = performance.now();
    this.still = j.da === true && typeof j.still === 'number' ? j.still : 9999;
    if (typeof j.bis === 'number' && Number.isInteger(j.bis) && j.bis >= 0) this.ab = j.bis;
    if (j.da !== true) { this.weiter = false; this.setze(null); return; }
    const post = Array.isArray(j.p) ? j.p.slice(0, 200) : [];
    if (this.weg !== 'server') this.setze('server');
    for (const s of post) this.gruppen.oeffne(s, (v) => { if (this.zaehle(v.byteLength)) this.h.paket(v); });
  }

  /** Neue Karte für beide; nur wer den Raum aufgemacht hat. */
  waehleKarte(karte: string): void { const { code, zeichen } = this.platz; void ruf('hol', { code, zeichen, karte }).catch(() => undefined); }

  /** Die eigenen Verbindungsdaten vom Server nehmen, sobald sie niemand mehr braucht: verbunden, oder die Seite geht zu. */
  raeumeAuf(): void {
    if (this.aufgeraeumt || this.zu || this.nr + this.bekannt === 0) return;
    this.aufgeraeumt = true;
    void frage('hol', { code: this.platz.code, zeichen: this.platz.zeichen, fertig: true }, true).catch(() => undefined);
  }

  schliesse(): void {
    if (this.zu) return;
    this.zu = true;
    this.schliesseLeitung();
    void frage('weg', { code: this.platz.code, zeichen: this.platz.zeichen }, true).catch(() => undefined);
  }
}
