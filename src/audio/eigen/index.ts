/**
 * src/audio/eigen/index.ts: Klänge der Karteneigenheiten (look/weit/eigenheit/). Je Karte eine Datei mit kleinen Synthesizer-Klängen;
 * hier werden sie nach Entfernung und Seite im Raum verteilt. Höchstens acht zugleich, derselbe Klang frühestens nach 40 ms erneut.
 */
import type { Klang } from '../../look/weit/rummel';
import { schwenk } from '../rummelBank';
import { NORTHSIDE_KLAENGE } from './northside';
import { KOHPHANGAN_KLAENGE } from './kohPhangan';
import { STAHLWERK_KLAENGE } from './stahlwerk';
import { ARROYO_KLAENGE } from './arroyo';
import { ULUWATU_KLAENGE } from './uluwatu';
import { GALLERIA_KLAENGE } from './galleria';
import { CANGGU_KLAENGE } from './canggu';
import { REGENBOGEN_KLAENGE } from './regenbogen';
import { SRITHANU_KLAENGE } from './sriThanu';
import { UBUD_KLAENGE } from './ubud';
import { WESTSIDE_KLAENGE } from './westside';
import { KRONENTURM_KLAENGE } from './kronenturm';
import { REISEN_KLAENGE } from './reisen';
import { clamp01, filter, gain, type Dest } from '../synth';

/** Plant seine Töne ab d.t und liefert die Dauer in Sekunden. kraft 0..1, ton = Halbtöne oder Nummer. */
export type Klangbau = (d: Dest, kraft: number, ton: number) => number;

const KLAENGE: Record<string, Klangbau> = { ...KRONENTURM_KLAENGE, ...NORTHSIDE_KLAENGE, ...KOHPHANGAN_KLAENGE, ...STAHLWERK_KLAENGE, ...ARROYO_KLAENGE, ...ULUWATU_KLAENGE, ...GALLERIA_KLAENGE, ...CANGGU_KLAENGE, ...REGENBOGEN_KLAENGE, ...SRITHANU_KLAENGE, ...UBUD_KLAENGE, ...WESTSIDE_KLAENGE, ...REISEN_KLAENGE };

/** Klänge, die erst mit einem nachgeladenen Teil kommen (src/mehr/). */
export const mehrKlaenge = (k: Readonly<Record<string, Klangbau>>): void => void Object.assign(KLAENGE, k);

export class Eigenklang {
  private belegt: number[] = [];
  private readonly zuletzt = new Map<string, number>();

  spiele(ctx: BaseAudioContext, out: AudioNode, k: Klang, ohr: { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }, pegel: number): void {
    const bau = KLAENGE[k.was], t = ctx.currentTime;
    this.belegt = this.belegt.filter((e) => e > t);
    if (!bau || this.belegt.length >= 8 || t - (this.zuletzt.get(k.was) ?? -1) < 0.04) return;
    this.zuletzt.set(k.was, t);
    const dx = k.x - ohr.x, dz = k.z - ohr.z, weit = Math.hypot(dx, k.y - ohr.y, dz), g = gain(ctx, pegel / (1 + (weit / 16) ** 2));
    g.connect(filter(ctx, 'lowpass', Math.max(1800, 14000 - weit * 260))).connect(schwenk(ctx, weit < 0.5 ? 0 : (0.75 * (dx * -ohr.dz + dz * ohr.dx)) / weit, out));
    this.belegt.push(t + bau({ ctx, out: g, t: t + 0.005 }, clamp01(k.kraft), k.ton ?? 0));
  }
}
