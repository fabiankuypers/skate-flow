/**
 * src/mehr/sdp.ts: Verbindungsdaten als einzelne, geprüfte Felder. Die Beschreibung, die der Browser braucht, baut jede Seite selbst aus
 * einer festen Vorlage. So kann der andere nichts in sie hineinschreiben: keine weiteren Zeilen, keine Medien, keine Namen.
 */
export interface Draht {
  readonly art: 'ruf' | 'antwort';
  readonly nr: number;
  readonly ufrag: string;
  readonly pwd: string;
  readonly finger: string;
  readonly wege: readonly string[];
}

export const WEGE_MAX = 16;
const UFRAG = /^[A-Za-z0-9+/]{4,64}$/, PWD = /^[A-Za-z0-9+/]{22,128}$/, FINGER = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const WEG = /^udp (\d{1,10}) ([0-9a-fA-F:.]{3,45}|[0-9a-f-]{36}\.local) (\d{1,5}) (host|srflx|prflx|relay)$/;

const wegGut = (w: unknown): w is string => { const m = typeof w === 'string' && w.length < 90 ? WEG.exec(w) : null; return !!m && Number(m[1]) <= 0xffffffff && Number(m[3]) >= 1 && Number(m[3]) <= 65535; };

/** Fremde Daten: nur was genau passt, sonst null. */
export function pruefeDraht(d: unknown): Draht | null {
  if (typeof d !== 'object' || d === null) return null;
  const { art, nr, ufrag, pwd, finger, wege } = d as Record<string, unknown>;
  if (art !== 'ruf' && art !== 'antwort') return null;
  if (typeof nr !== 'number' || !Number.isInteger(nr) || nr < 0 || nr > 0x7fffffff) return null;
  if (typeof ufrag !== 'string' || !UFRAG.test(ufrag) || typeof pwd !== 'string' || !PWD.test(pwd) || typeof finger !== 'string' || !FINGER.test(finger)) return null;
  if (!Array.isArray(wege) || wege.length > WEGE_MAX || !wege.every(wegGut)) return null;
  return { art, nr, ufrag, pwd, finger, wege: [...wege] as string[] };
}

/** Liest die eigene Beschreibung aus. null = der Browser liefert etwas Unerwartetes. */
export function liesSdp(sdp: string, art: Draht['art'], nr: number): Draht | null {
  const zeile = (name: string): string => new RegExp(`^a=${name}:(.*)$`, 'm').exec(sdp)?.[1]?.trim() ?? '';
  const wege: string[] = [];
  for (const [, z] of sdp.matchAll(/^a=candidate:(.*)$/gm)) {
    const f = z!.trim().split(' ');
    if (f[1] !== '1' || f[2]?.toLowerCase() !== 'udp') continue;
    const w = `udp ${f[3]} ${f[4]} ${f[5]} ${f[7]}`;
    if (wegGut(w) && !wege.includes(w)) wege.push(w);
  }
  // Die über das Internet erreichbaren Wege zuerst: Bei sehr vielen Netzen darf keiner davon wegfallen.
  wege.sort((a, b) => Number(a.endsWith('host')) - Number(b.endsWith('host')));
  return pruefeDraht({ art, nr, ufrag: zeile('ice-ufrag'), pwd: zeile('ice-pwd'), finger: zeile('fingerprint').replace(/^sha-256\s+/i, '').toUpperCase(), wege: wege.slice(0, WEGE_MAX) });
}

export function baueSdp(d: Draht): RTCSessionDescriptionInit {
  const wege = d.wege.map((w, i) => { const [, prio, ort, port, typ] = w.split(' '); return `a=candidate:${i + 1} 1 udp ${prio} ${ort} ${port} typ ${typ}${typ === 'host' ? '' : ' raddr 0.0.0.0 rport 0'}`; });
  return {
    type: d.art === 'ruf' ? 'offer' : 'answer',
    sdp: ['v=0', `o=- ${d.nr + 1} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...wege, 'a=end-of-candidates',
      `a=ice-ufrag:${d.ufrag}`, `a=ice-pwd:${d.pwd}`, `a=fingerprint:sha-256 ${d.finger}`, `a=setup:${d.art === 'ruf' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:1024', ''].join('\r\n'),
  };
}
