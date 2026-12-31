/**
 * src/audio/stimmen.ts: Stimmenbegrenzung. Je Geräusch gilt ein Mindestabstand (kein Maschinengewehr) und eine
 * Höchstzahl; darüber hinaus blendet die älteste Stimme in wenigen Millisekunden aus.
 */

import { SILENT, gain } from './synth';
import type { VoiceId } from './voices';

interface Grenze {
  readonly abstandS: number;
  readonly zugleich: number;
}
const STANDARD: Grenze = { abstandS: 0.03, zugleich: 3 };
const GRENZEN: Readonly<Partial<Record<VoiceId, Grenze>>> = {
  pop: { abstandS: 0.05, zugleich: 2 },
  boneless: { abstandS: 0.15, zugleich: 1 },
  land: { abstandS: 0.06, zugleich: 2 },
  crack: { abstandS: 0.02, zugleich: 4 },
  fang: { abstandS: 0.12, zugleich: 1 },
  flick: { abstandS: 0.1, zugleich: 2 },
  pogo: { abstandS: 0.2, zugleich: 2 },
  hupe: { abstandS: 0.2, zugleich: 2 },
  manualSqueak: { abstandS: 0.12, zugleich: 1 },
  revertScuff: { abstandS: 0.15, zugleich: 1 },
  grindOn: { abstandS: 0.05, zugleich: 2 },
  grindSwitch: { abstandS: 0.1, zugleich: 2 },
  schritt: { abstandS: 0.08, zugleich: 2 },
  doppelsprung: { abstandS: 0.2, zugleich: 1 },
  schwung: { abstandS: 0.2, zugleich: 1 },
  brettSchlag: { abstandS: 0.1, zugleich: 2 },
  brettWeg: { abstandS: 0.3, zugleich: 2 },
  brettDa: { abstandS: 0.3, zugleich: 2 },
  uhrTick: { abstandS: 0.05, zugleich: 2 },
  bail: { abstandS: 0.5, zugleich: 1 },
  gap: { abstandS: 0.35, zugleich: 2 },
  comboBank: { abstandS: 0.4, zugleich: 1 },
  specialReady: { abstandS: 2, zugleich: 1 },
  // Acht Stück je Sekunde sind normal: höchstens drei Glocken zugleich, sonst schaukeln sie sich auf.
  stueck: { abstandS: 0.055, zugleich: 3 },
  krempel: { abstandS: 0.07, zugleich: 4 },
  kiste: { abstandS: 0.3, zugleich: 1 },
  effektEnde: { abstandS: 0.3, zugleich: 1 },
  station: { abstandS: 0.3, zugleich: 1 },
  runde: { abstandS: 2, zugleich: 1 },
  wahnStart: { abstandS: 3, zugleich: 1 },
};
const GESAMT = 20;

interface Stimme {
  readonly id: VoiceId;
  readonly start: number;
  ende: number;
  readonly g: GainNode;
}

export class Stimmen {
  private aktiv: Stimme[] = [];
  private readonly zuletzt = new Map<VoiceId, number>();

  get anzahl(): number {
    return this.aktiv.length;
  }

  /** Platz für eine Stimme: der Knoten, in den sie spielt, oder null (zu dicht auf der letzten). */
  platz(ctx: BaseAudioContext, id: VoiceId, t: number, out: AudioNode): { readonly out: GainNode; readonly fertig: (dauer: number) => void } | null {
    const g = GRENZEN[id] ?? STANDARD;
    const vorher = this.zuletzt.get(id);
    if (vorher !== undefined && t - vorher < g.abstandS && t >= vorher) return null;
    this.zuletzt.set(id, t);
    this.aktiv = this.aktiv.filter((s) => s.ende > t);
    const gleiche = this.aktiv.filter((s) => s.id === id);
    if (gleiche.length >= g.zugleich) this.weg(gleiche[0] as Stimme, t);
    if (this.aktiv.length >= GESAMT) this.weg(this.aktiv[0] as Stimme, t);
    const knoten = gain(ctx, 1);
    knoten.connect(out);
    const s: Stimme = { id, start: t, ende: t + 2, g: knoten };
    this.aktiv.push(s);
    return { out: knoten, fertig: (dauer) => (s.ende = t + dauer) };
  }

  /** Senkt Stimmen, die vor höchstens seitS Sekunden begannen (Vorrang für ein wichtigeres Signal). */
  senke(id: VoiceId, faktor: number, seitS: number, t: number): void {
    for (const s of this.aktiv) if (s.id === id && t - s.start <= seitS) s.g.gain.setTargetAtTime(faktor, t, 0.008);
  }

  private weg(s: Stimme, t: number): void {
    s.g.gain.setTargetAtTime(SILENT, t, 0.012);
    this.aktiv = this.aktiv.filter((x) => x !== s);
  }
}
