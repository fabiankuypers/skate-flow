/**
 * src/mehr/bild.ts: was online zu zweit dazukommt: die Figur des Freundes und das Feuer (feuerbild.ts). Meine Bälle brennen orange, seine
 * blau: So sieht man ohne Text, was einem gefährlich wird.
 */
import { Group } from 'three';
import { DEFAULT_BOARD, type LevelId, type SimSnapshot, type Vec3 } from '../core/types';
import { createSkaterView, type SkaterViewExtras } from '../render/skater/skaterView';
import { BAELLE_MAX, type Ball } from './feuer';
import { FARBEN, FeuerBild } from './feuerbild';
import { KronenBild } from './kronenbild';
import { FremderStand } from './lage';
import type { Lage } from './protokoll';

const ICH = 0, ER = 1;

export class MehrBild {
  readonly group = new Group();
  readonly freund: SkaterViewExtras;
  private readonly stand: FremderStand;
  private readonly feuer = new FeuerBild(BAELLE_MAX, 2);
  private readonly krone = new KronenBild();

  constructor(karte: LevelId) {
    this.group.name = 'mehr';
    this.stand = new FremderStand(karte);
    this.freund = createSkaterView({ ...DEFAULT_BOARD, deckGraphic: 3 }, false, FARBEN[ER]);
    this.freund.group.visible = false;
    this.group.add(this.freund.group, this.feuer.group, this.krone.group);
  }

  knall(ort: Vec3, kraft: number, mein: boolean, voll: boolean): void { this.feuer.knall(ort, kraft, mein ? ICH : ER, voll); }

  /** Vor der eigenen Figur aufrufen: Spiegelung und Bodenschatten der Umgebung folgen der zuletzt gezeigten. */
  update(o: { lage: Lage | null; geschuetzt: boolean; ich: SimSnapshot; ichGeschuetzt: boolean; baelle: readonly Ball[]; krone: { readonly auf: Vec3; readonly wer: number } | null; dt: number }): void {
    const { lage, dt } = o, f = this.feuer;
    this.freund.group.visible = lage !== null;
    if (lage) this.freund.update(this.stand.zeige(lage), dt);
    this.krone.zeige(o.krone?.auf ?? null, o.krone?.wer ?? -1, dt);
    f.jagd = o.krone !== null;
    f.beginne();
    for (const b of o.baelle) f.ball(b, b.mein ? ICH : ER);
    f.huelle(ICH, o.ich.skater.pos, o.ichGeschuetzt, dt);
    f.huelle(ER, lage, o.geschuetzt, dt);
    f.fertig(dt);
  }

  /** Für die Generalprobe vor der Fahrt: Figur und Feuer einmal wirklich zeichnen. */
  probe(ich: SimSnapshot): void {
    const p = ich.skater.pos, d = ich.skater.forward;
    this.freund.group.visible = true;
    this.freund.update({ ...ich, skater: { ...ich.skater, pos: { x: p.x + d.x * 2, y: p.y, z: p.z + d.z * 2 } } }, 0);
    this.feuer.probe(p);
    this.krone.probe(p);
  }
  ruhe(): void { this.feuer.ruhe(); this.krone.ruhe(); this.freund.group.visible = false; }

  dispose(): void { this.freund.dispose(); this.feuer.dispose(); this.krone.dispose(); }
}
