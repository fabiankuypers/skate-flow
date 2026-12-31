/**
 * src/mehr/start.ts: ein Raum für zwei vom Link bis zum Verlassen. Verbindet Leitung (funk.ts), Regeln (partie.ts), Bild (bild.ts) und
 * Anzeige mit der App. Lädt erst, wenn jemand „Zu zweit“ wählt oder einen Link öffnet.
 */
import type { Camera } from 'three';
import { mehrKlaenge } from '../audio/eigen';
import type { SimEvent } from '../core/events';
import { mehrWoerter, t } from '../core/sprache';
import { TUNING } from '../core/tuning';
import type { MapId, NavInput, SimSnapshot, Vec3 } from '../core/types';
import { isMapId } from '../data/maps';
import { EINGRIFF, setMeter, setPunkte } from '../flow/world';
import { createLevelRaycaster } from '../levels/lib/bvh';
import { RUMMEL } from '../look/weit/rummel';
import { Anzeige, REGELN } from './anzeige';
import { MehrBild } from './bild';
import { betritt, CODE, Funk, FunkFehler, neuerRaum, nochDa, type Platz } from './funk';
import { FARBEN, imWeg } from './feuerbild';
import { MEHR_KLAENGE } from './klang';
import { NIEMAND } from './krone';
import { Partie, type Meldung } from './partie';
import { naechsterBall } from './sicht';
import type { FahrtHaken, MehrLauf, MehrSitzung, MehrWirt, PausenPunkt, Zweier } from './typen';
import { M, REGEL } from './werte';
import { MEHR_WOERTER } from './woerter';

const MERK = 'skate-flow:raum', TICK_MS = 1000 / TUNING.SIM_HZ;
const FEHLER = {
  voll: 'Diesen Raum gibt es nicht mehr, oder er ist schon voll. Bitte deinen Freund um einen neuen Link.',
  oft: 'Das waren zu viele Versuche. Warte ein paar Minuten.',
  netz: 'Der Server antwortet nicht. Versuch es gleich noch einmal.',
} as const;

/** Der Raum in der Adresse, sonst null. */
export const raumAusAdresse = (hash: string): string | null => { const m = /^#raum=(.+)$/.exec(hash); return m && CODE.test(m[1]!) ? m[1]! : null; };

function gemerkt(code: string): Omit<Platz, 'karte'> | null {
  try {
    const j: unknown = JSON.parse(sessionStorage.getItem(MERK) ?? 'null');
    if (typeof j !== 'object' || j === null) return null;
    const { code: c, zeichen, platz } = j as Record<string, unknown>;
    return c === code && typeof zeichen === 'string' && /^[0-9a-f]{32}$/.test(zeichen) && (platz === 0 || platz === 1) ? { code, zeichen, platz } : null;
  } catch { return null; }
}
const merke = (p: Platz | null): void => { try { if (p) sessionStorage.setItem(MERK, JSON.stringify({ code: p.code, zeichen: p.zeichen, platz: p.platz })); else sessionStorage.removeItem(MERK); } catch { /* Ohne Ablage geht nur das Neuladen verloren. */ } };

export class Raum implements Zweier {
  readonly online = true;
  private readonly w: MehrWirt;
  private a: Anzeige;
  private funk: Funk | null = null;
  private partie: Partie | null = null;
  private lauf: Lauf | null = null;
  private karte: MapId = 'arroyo';
  private uhr = 0;
  private zu = false;
  private fernKarte: MapId | null = null;
  private fernUm = -Infinity;
  private readonly amEnde: () => void;

  constructor(wirt: MehrWirt, amEnde: () => void) {
    this.w = wirt;
    this.amEnde = amEnde;
    mehrWoerter(MEHR_WOERTER);
    mehrKlaenge(MEHR_KLAENGE);
    this.a = this.neueAnzeige('');
    window.addEventListener('keydown', this.taste);
    window.addEventListener('pagehide', this.geht);
  }
  private neueAnzeige(link: string): Anzeige { return new Anzeige(this.w.wurzel, { link, glyphen: () => this.w.input.activeDevice.glyphs, druck: () => this.druck(), spiel: (s) => this.waehleSpiel(s) }); }

  // --- Öffnen und beitreten ----------------------------------------------------------------------
  async neu(karte: MapId): Promise<void> {
    try { this.beginne(await neuerRaum(karte)); } catch (e) { this.scheitert(e); }
  }
  async komm(code: string): Promise<void> {
    const alt = gemerkt(code);
    if (alt) {
      // Neu geladen: derselbe Platz, ohne noch einmal zu fragen.
      try { const p = await nochDa(alt); if (this.zu) return; if (p) { this.beginne(p, true); return; } } catch (e) { this.scheitert(e); return; }
    }
    this.a.fragen('Dein Freund wartet auf dich', ['Ihr skatet in derselben Welt und spielt um Punkte oder um die Krone.', 'Ihr verbindet euch direkt. Dabei kann jeder die IP-Adresse des anderen sehen.'], [
      { text: 'Mitfahren', los: () => { void betritt(code).then((p) => { if (!this.zu) this.beginne(p); }).catch((e: unknown) => this.scheitert(e)); } },
      { text: 'Zum Hauptmenü', los: () => this.ende() },
    ]);
  }
  private scheitert(e: unknown): void {
    if (this.zu) return;
    if (!(e instanceof FunkFehler)) console.error('Skate Flow: Raum', e);
    this.sagUndGeh(FEHLER[e instanceof FunkFehler ? e.art : 'netz']);
  }
  private sagUndGeh(satz: string): void {
    if (this.w.imLauf()) this.w.zumMenue();
    const a = this.zu ? this.neueAnzeige('') : this.a;
    a.fragen('', [satz], [{ text: 'Zum Hauptmenü', los: () => { a.dispose(); this.ende(); } }]);
  }
  private beginne(p: Platz, zurueck = false): void {
    if (this.zu) return;
    merke(p);
    history.replaceState(null, '', `${location.pathname}${location.search}#raum=${p.code}`);
    this.a.dispose();
    this.a = this.neueAnzeige(location.origin + location.pathname + `#raum=${p.code}`);
    const funk = new Funk(p, {
      paket: (v) => partie.paket(v),
      leitung: (weg) => partie.leitung(weg),
      karte: (k) => { if (p.platz === 1 && isMapId(k)) this.vonFern(k); },
      zu: () => { this.verlasse(false); this.sagUndGeh('Der Raum ist geschlossen.'); },
    });
    const partie = new Partie(p.platz, funk);
    partie.zurueck = zurueck;
    this.funk = funk;
    this.partie = partie;
    this.uhr = window.setInterval(this.nebenbei, 200);
    if (import.meta.env.DEV) (window as { __zwei?: unknown }).__zwei = { raum: this, funk, partie, M };
    this.zurKarte(isMapId(p.karte) ? p.karte : 'arroyo', true);
  }
  /** Der Freund wählt die Karte. Höchstens ein Wechsel alle zehn Sekunden, die letzte Wahl gilt: Sonst käme mein Browser aus dem Laden nicht heraus. */
  private vonFern(k: MapId | null): void {
    if (k) this.fernKarte = k;
    const jetzt = performance.now(), ziel = this.fernKarte;
    if (!ziel || jetzt - this.fernUm < 10_000) return;
    this.fernKarte = null;
    if (ziel === this.karte) return;
    this.fernUm = jetzt;
    this.zurKarte(ziel);
  }
  private zurKarte(k: MapId, immer = false): void {
    const r = this.partie?.runde;
    if (!r || (!immer && (k === this.karte || r.aktiv || r.phase === 'anzaehlen'))) return;
    this.karte = k;
    this.a.ohneErgebnis();
    this.partie!.bereit(false);
    void this.w.fahre(k, this.sitzung).catch((e: unknown) => this.scheitert(e));
  }

  // --- Laufend -----------------------------------------------------------------------------------
  /** Auch ohne Bilder: verdeckte Seite oder Karte lädt noch. */
  private readonly nebenbei = (): void => {
    const p = this.partie;
    if (!p) return;
    this.vonFern(null);
    if (document.hidden || !this.lauf) { p.verdeckt(performance.now()); this.lies(null); }
  };
  private readonly sitzung: MehrSitzung = {
    regel: REGEL,
    kleid: FARBEN[0],
    beginne: (h) => {
      const l = new Lauf(h, this.partie!, this.w, this.a, (m) => this.lies(m), () => { if (this.lauf === l) { this.lauf = null; this.partie?.setze(null); } });
      this.lauf = l;
      return l;
    },
  };
  /** Meldungen der Partie: was die App angeht, hier; Bild und Ton im Lauf. */
  private lies(zeige: ((m: Meldung) => void) | null): void {
    const p = this.partie, { hud } = this.w;
    if (!p) return;
    for (const m of p.meldungen.splice(0)) {
      zeige?.(m);
      if (m.art === 'da') { hud.toast(t('Dein Freund ist da.'), 3); this.w.audio.uiSound('confirm'); }
      else if (m.art === 'weg') hud.toast(t('Die Verbindung ist weg. Sie wird neu aufgebaut.'), 4);
      else if (m.art === 'gegangen') { hud.toast(t('Dein Freund ist gegangen.'), 4); this.funk?.allein(); }
      else if (m.art === 'fassung') hud.toast(t('Ihr habt verschiedene Fassungen des Spiels. Ladet beide die Seite neu.'), 12);
      else if (m.art === 'karte' && isMapId(m.karte)) this.vonFern(m.karte);
      else if (m.art === 'zaehlt') { if (m.n > 0) this.a.ohneErgebnis(); hud.vorlauf(m.n); this.w.audio.uiSound(m.n > 0 ? 'move' : 'confirm'); }
      else if (m.art === 'aus' && p.runde.meinEnde === null && this.lauf?.inKombo) hud.toast(t('Zeit um! Lande deine Kombo.'), 3);
      else if (m.art === 'ergebnis') { this.a.zeigeErgebnis(m.wie, m.ich, m.er, p.spiel); this.w.audio.uiSound('confirm'); }
    }
    const r = p.runde, frei = r.phase === 'frei' || r.phase === 'ergebnis';
    this.a.tafelStand({ was: !frei ? 'weg' : p.da ? 'bereit' : this.funk && this.funk.still < 100 ? 'verbinde' : 'link', ich: r.ichBereit, er: r.erBereit, revanche: r.phase === 'ergebnis' && p.wahl === p.spiel, spiel: p.wahl });
  }

  private readonly geht = (): void => { this.funk?.raeumeAuf(); };
  private readonly taste = (e: KeyboardEvent): void => {
    const tab = e.code === 'Tab' && !e.shiftKey;
    if ((e.code !== 'Enter' && e.code !== 'NumpadEnter' && !tab) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.lauf || this.w.wurzel.dataset.seite !== 'hud') return;
    e.preventDefault();
    if (tab) this.waehleSpiel(null); else this.druck();
  };
  /** Die eine Taste der Tafel: erst Link kopieren, dann bereit. */
  private druck(): void {
    const p = this.partie;
    if (!p) return;
    if (!p.da) { this.kopiere(); return; }
    const r = p.runde;
    if (r.phase !== 'frei' && r.phase !== 'ergebnis') return;
    p.bereit(!r.ichBereit);
    this.w.audio.uiSound(r.ichBereit ? 'confirm' : 'back');
  }
  /** null = das andere. */
  private waehleSpiel(s: 'punkte' | 'krone' | null): void {
    const p = this.partie;
    if (!p || !p.da || !(p.runde.phase === 'frei' || p.runde.phase === 'ergebnis')) return;
    p.waehleSpiel(s ?? (p.wahl === 'krone' ? 'punkte' : 'krone'));
    this.w.audio.uiSound('move');
  }
  private kopiere(): void {
    const link = location.origin + location.pathname + `#raum=${this.funk?.platz.code ?? ''}`;
    // Ohne Erlaubnis bleibt der Link auf der Tafel stehen und lässt sich markieren.
    navigator.clipboard?.writeText(link).then(() => this.w.hud.toast(t('Link kopiert'), 2.5), () => undefined);
  }

  // --- App ---------------------------------------------------------------------------------------
  nav(n: NavInput): boolean { return this.a.nav(n); }
  waehle(karte: MapId): void {
    const p = this.partie;
    if (!p) return;
    if (!p.darfWaehlen()) { this.w.hud.toast(t(p.platz === 0 ? 'Die Karte wechselt erst nach der Runde.' : 'Die Karte wählt dein Freund aus.'), 3); return; }
    this.funk?.waehleKarte(karte);
    p.waehle(karte);
    this.zurKarte(karte);
  }
  punkte(kartenwahl: () => void): readonly PausenPunkt[] {
    const p = this.partie;
    if (!p) return [];
    const r = p.runde, frei = r.phase === 'frei' || r.phase === 'ergebnis';
    return [
      ...(p.da && frei ? [{ text: r.ichBereit ? 'Doch nicht bereit' : r.phase === 'ergebnis' && p.wahl === p.spiel ? 'Revanche' : 'Bereit', note: REGELN[p.wahl], weiter: true, los: () => this.druck() },
        { text: p.wahl === 'krone' ? 'Punkteturnier' : 'Kronenjagd', note: REGELN[p.wahl === 'krone' ? 'punkte' : 'krone'], weiter: true, los: () => this.waehleSpiel(null) }] : []),
      ...(p.da ? [] : [{ text: 'Link kopieren', weiter: true, los: () => this.kopiere() }]),
      ...(p.darfWaehlen() ? [{ text: 'Andere Karte', los: kartenwahl }] : []),
    ];
  }
  private verlasse(sag: boolean): void {
    const { funk, partie } = this;
    clearInterval(this.uhr);
    this.funk = null;
    this.partie = null;
    if (funk && partie && sag) { partie.geh(); setTimeout(() => funk.schliesse(), 250); } else funk?.schliesse();
    merke(null);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }
  ende(): void {
    if (this.zu) return;
    this.zu = true;
    this.verlasse(true);
    window.removeEventListener('keydown', this.taste);
    window.removeEventListener('pagehide', this.geht);
    this.a.dispose();
    this.amEnde();
  }
}

/** Eine Fahrt auf einer Karte. Der Raum darüber lebt weiter, wenn die Karte wechselt. */
class Lauf implements MehrLauf {
  readonly bild: MehrBild;
  private readonly h: FahrtHaken;
  private readonly p: Partie;
  private readonly w: MehrWirt;
  private readonly a: Anzeige;
  private readonly lies: (z: (m: Meldung) => void) => void;
  private readonly weg: () => void;
  private readonly treffer: { readonly verlust: number; readonly ort: Vec3 }[] = [];

  constructor(h: FahrtHaken, p: Partie, w: MehrWirt, a: Anzeige, lies: (z: (m: Meldung) => void) => void, weg: () => void) {
    this.h = h; this.p = p; this.w = w; this.a = a; this.lies = lies; this.weg = weg;
    this.bild = new MehrBild(h.built.def.id);
    // Die Fahrt beginnt am Start der Karte: Dort stellen sich beide auch zur Runde auf.
    const { pos, forward } = h.stand().skater, e = EINGRIFF.get(h.world);
    p.pause = false;
    p.setze({
      karte: h.built.def.id,
      ray: createLevelRaycaster(h.built.collider),
      start: { pos, dir: forward },
      stand: h.stand,
      punkte: (n) => setPunkte(h.world, n),
      umwerfen: () => e?.umwerfen(),
      neueRunde: () => { e?.neueRunde(); setMeter(h.world, 0); },
      tempo: (f) => e?.tempo(f),
      stelle: h.stelle,
    });
  }
  get group(): MehrBild['group'] { return this.bild.group; }
  get bereit(): Promise<unknown> { return this.bild.freund.bereit; }
  get steht(): boolean { return this.p.steht; }
  get inKombo(): boolean { return this.h.stand().combo !== null; }

  nachTick(events: readonly SimEvent[], s: SimSnapshot): void { this.p.nachTick(events, s, performance.now()); }
  vorFigur(view: SimSnapshot, dt: number, alpha: number): void {
    const { p } = this;
    p.bild(Number(document.timeline.currentTime ?? performance.now()), dt, alpha * TICK_MS);
    this.lies(this.zeige);
    this.bild.update({ lage: p.zuSehen ? p.puffer.bild : null, geschuetzt: p.darfBrennen && p.puffer.geschuetzt, ich: view, ichGeschuetzt: performance.now() < p.schutzBis || p.kroneSicher(performance.now()), baelle: p.baelle, krone: this.krone(view), dt });
  }
  /** Wer sie hat und wo sie schwebt, solange darum gespielt wird. */
  private krone(ich: SimSnapshot): { readonly auf: Vec3; readonly wer: number } | null {
    const { p } = this, k = p.krone;
    if (!p.umKrone || !(p.runde.aktiv || p.steht)) return null;
    if (k.wer === NIEMAND) return { auf: k.ort, wer: -1 };
    return k.wer === p.platz ? { auf: ich.skater.pos, wer: 0 } : p.zuSehen ? { auf: p.puffer.bild, wer: 1 } : null;
  }
  private readonly zeige = (m: Meldung): void => {
    const { audio, input } = this.w;
    if (m.art === 'schuss') audio.eigen?.({ was: 'mehrSchuss', ...m.ort, kraft: m.kraft, ton: 0 }, RUMMEL);
    else if (m.art === 'verpufft') { this.bild.knall(m.ort, m.kraft, m.mein, false); audio.eigen?.({ was: 'mehrPuff', ...m.ort, kraft: m.kraft, ton: 0 }, RUMMEL); }
    else if (m.art === 'treffer') {
      this.bild.knall(m.ort, m.kraft, !m.ich, true);
      audio.eigen?.({ was: 'mehrKnall', ...m.ort, kraft: m.kraft, ton: 0 }, RUMMEL);
      if (m.ich) { this.a.sicht.verlust(m.verlust, null, FARBEN[1]); input.rumble('bail'); }
      else { this.treffer.push({ verlust: m.verlust, ort: m.ort }); audio.eigen?.({ was: 'mehrSitzt', x: RUMMEL.x, y: RUMMEL.y, z: RUMMEL.z, kraft: 1, ton: 0 }, RUMMEL); }
    } else if (m.art === 'krone') {
      const was = m.wer === 'ich' ? 'kroneDa' : m.wer === 'er' ? 'kroneWeg' : 'kroneFaellt';
      audio.eigen?.({ was, ...(m.wer === 'ich' || m.meins ? { x: RUMMEL.x, y: RUMMEL.y, z: RUMMEL.z } : m.ort), kraft: m.wer === 'er' && !m.meins ? 0.5 : 1, ton: 0 }, RUMMEL);
      if (m.wer === 'ich') input.rumble('gap'); else if (m.meins) input.rumble('bail');
    }
  };
  nachKamera(cam: Camera, b: number, h: number, dt: number): void {
    const { p, a } = this, { sicht } = a, s = this.h.stand(), ich = s.skater.pos, krone = this.krone(s), r = p.runde, jetzt = performance.now(), ball = naechsterBall(p.baelle, ich, (e) => !e.mein);
    a.bild();
    if (p.zuSehen) this.bild.freund.group.visible = !imWeg(cam, p.puffer.bild);
    sicht.bild(cam, b, h, dt, ich, [p.zuSehen && krone?.wer !== 1 ? p.puffer.bild : null], ball && { ort: ball, farbe: FARBEN[1] });
    sicht.kroneBei(cam, b, h, ich, krone && krone.wer !== 0 ? krone.auf : null, krone?.wer === 1 ? FARBEN[1] : null);
    for (const e of this.treffer.splice(0)) sicht.verlust(e.verlust, sicht.ort(cam, e.ort, b, h), FARBEN[0]);
    a.punkte(p.meine, p.seine, r.aktiv || p.steht ? (p.steht ? M.RUNDE_S : r.rest(jetzt)) : null, p.spiel, krone?.wer === 0 ? 'ich' : krone?.wer === 1 ? 'er' : null);
  }
  pause(an: boolean): void { this.p.pause = an; }
  probe(s: SimSnapshot): void { this.bild.probe(s); }
  ruhe(): void { this.bild.ruhe(); }
  dispose(): void { this.weg(); this.bild.dispose(); }
}
