/**
 * src/app/boot.ts: Ablauf der App nach dem Startbild: Menü, Kartenwahl, Lauf, Pause, Ergebnis, Speichern.
 * Dieser Teil enthält nur Oberfläche, Eingabe, Ton und Spielstand, damit das Menü sofort erscheint;
 * Darstellung und Simulation (src/app/game.ts) laden dahinter nach.
 */

import { formatScore } from '../ui/format';
import { TUNING } from '../core/tuning';
import { createAudioEngine } from '../audio/engine';
import type { MusikTitel } from '../audio/types';
import type { EventOf } from '../core/events';
import { setSprache, STANDARD_SPRACHE, t, zahl, type Sprache } from '../core/sprache';
import { DEFAULT_BOARD, LETTERS, type LevelId, type MapId, type RunMode } from '../core/types';
import type { GoalDef } from '../data/goals';
import { createInputOverlay, type InputOverlay } from '../input/devOverlay';
import { createInputSystem } from '../input/system';
import { loadLevelDef } from '../levels/registry';
import { isMapId, MAP_IDS, MAPS } from '../data/maps';
import { goldenesBrett, trophaeenMaske } from '../levels/weit/aufgaben';
import { applyRunEnd, withOptions } from '../save/career';
import { createSaveStore } from '../save/storage';
import type { SaveData } from '../save/types';
import { buildRunResults } from '../ui/results';
import { createUiRoot, NO_NAV } from '../ui/root';
import { Gespraech } from '../ui/gespraech';
import type { UiActions, UiState } from '../ui/types';
import { createFpsAnzeige } from './fpsAnzeige';
import type { Nachfahrt } from './debugHook';
import { createSoundChip } from './soundChip';
import { BILDUHR, neueSpur } from './spur';
import { beginne, bisZumEnde, naechster, nachLauf, schalte, type TurnierStand } from './turnierFluss';
import { fahrer, SPIELER } from '../turnier/fahrer';
import { melde, tabelle } from '../turnier/baum';
import { ladeLinien } from '../turnier/linien';
import type { LaufPlan } from '../turnier/typen';
import type { FilmLauf } from '../film/regie';
import { abgeschlossen, FOLGE, ziel } from '../story/folge';
import { GESPRAECHE } from '../story/gespraeche';
import { ZEILEN } from '../story/zeilen';
import { stand, werteLauf } from '../story/serie';
import type { FilmId } from '../film/filme';
import type { GameSession, Stage } from './game';
import type { MehrSitzung, MehrWirt, Zweier } from '../mehr/typen';

export interface BootOptions {
  readonly canvas: HTMLCanvasElement;
  readonly uiRoot: HTMLElement;
  /** Created and resumed inside the start gate gesture; null with ?autostart (REQ-AUD-03). */
  readonly audioContext: AudioContext | null;
  /** Auf dem Startbild gewählte Sprache; fehlt, wenn dort nicht gefragt wurde. */
  readonly sprache?: Sprache;
  /** Am Startbild gemessener Takt des Bildschirms (für die Grafikstufe „Automatisch“). */
  readonly hz?: number;
}

/** Frames of the menu backdrop drawn before a page counts as visually settled for screenshots. */
const SHOT_READY_FRAMES = 10;
/** Longest real frame the app feeds the loop and the UI (the loop clamps again at SIM_MAX_CATCHUP_S). */
const MAX_FRAME_S = 0.1;
const INPUT_OVERLAY_KEY = 'F2';
/** Nächstes Musikstück; steht so auch in der Hilfe (src/ui/screens.ts). */
const NEXT_TRACK_KEY = 'KeyN';

type GameModule = typeof import('./game');

export async function boot(options: BootOptions): Promise<void> {
  const { canvas, uiRoot } = options;
  const store = createSaveStore();
  let save: SaveData = store.load();
  if (options.sprache) save = store.update((d) => withOptions(d, { ...d.options, sprache: options.sprache ?? null }));
  setSprache(save.options.sprache ?? STANDARD_SPRACHE);

  const input = createInputSystem();
  input.attach(window, canvas);
  input.setRumbleEnabled(save.options.rumble);

  const audio = createAudioEngine();
  // Never awaited: a context made outside a gesture (?autostart) resumes only on the first real one.
  void audio.init(options.audioContext ?? undefined);
  audio.setVolumes({ music: save.options.musicVolume, sfx: save.options.sfxVolume });

  let goals: Readonly<Record<MapId, readonly GoalDef[]>> = Object.fromEntries(MAP_IDS.map((id) => [id, []])) as unknown as Record<MapId, readonly GoalDef[]>;

  let stage: Stage | null = null;
  let game: GameModule | null = null;
  let session: GameSession | null = null;
  let runToken = 0;
  /** Der laufende Lauf gehört zur Geschichte: keine Bestwerte, Neustart nur des Auftrags. */
  let inGeschichte = false;
  let lastRun: { level: LevelId; mode: RunMode } | null = null;
  let glyphs = input.activeDevice.glyphs;
  let overlay: InputOverlay | null = null;
  /** A run was asked for before the game chunk arrived: skip building the menu backdrop at all. */
  let runRequested = false;
  /** The tuning panel paused the live run (no pause screen): resume when it closes. */
  let devPaused = false;
  const soundChip = createSoundChip(uiRoot), fps = createFpsAnzeige(uiRoot);

  /** Laufende Filmszene. */
  let film: FilmLauf | null = null;
  /** Laufendes Turnier, lebt nur bis zum Hauptmenü. */
  let turnier: TurnierStand | null = null;

  /** Offener Raum zu zweit (src/mehr/), lädt erst auf Wunsch. */
  let raum: Zweier | null = null;
  let zuZweit = false;

  let wiederholung=false;
  /** Station aus der Missionsauswahl und der Stand, zu dem es danach zurückgeht. */
  let auswahl: { nr: number; weg: SaveData['story']['weg'] } | null = null;
  let fehlstarts=0;
  const ergebnisZeile=(text:string,zeit:number,farbe?:string,zweiter=false,dritter=false):void=>{
    document.querySelector('.story-sieg')?.remove();
    const feld=document.createElement('div');
    feld.className='story-sieg';if(farbe){feld.classList.add('with-board');feld.classList.toggle('zweiter',zweiter);feld.classList.toggle('dritter',dritter);feld.style.setProperty('--streifen',farbe);}feld.textContent=text;
    document.body.append(feld);
    window.setTimeout(()=>feld.remove(),zeit);
  };
  let storyFehler = false, nurSitzung = false;
  const uiState = (): UiState => ({ save, glyphs, goals, turnier, storyFehler, nurSitzung, geschichte: inGeschichte, gegenCass: inGeschichte && FOLGE[ziel(save.story)-1]?.id==='K6_M07', ...(zuZweit && raum ? { mehr: raum } : {}) });
  const persist = (next: SaveData): void => {
    save = next;
    // Eine einzeln gewählte Mission verschiebt den gespeicherten Fortschritt nicht.
    nurSitzung = !store.save(auswahl ? { ...next, story: { ...next.story, weg: auswahl.weg } } : next);
    if (nurSitzung && next.story.weg) ui.hud.toast(t('Nur für diese Sitzung gespeichert.'), 5);
  };

  // --- the game chunk -------------------------------------------------------------------------
  // Fetched and evaluated only after the main menu has painted two frames: its park build (texture
  // generation, the PMREM bake, first shader links) holds the main thread for over a second, and
  // starting it at once kept the menu itself off screen until about 1.9 s after the gate (REQ-MNU-05).
  const afterPaint = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const gameReady: Promise<GameModule> = afterPaint().then(() => import('./game')).then((mod) => {
    game = mod;
    stage = mod.createStage(canvas, save.options.quality, options.hz);
    stage.applyQuality(save.options.quality);
    // A fast player who already picked a run never pays for the backdrop scene (first-playable finding).
    if (!session && !runRequested) void stage.showMenuBackdrop();
    return mod;
  });

  // --- run flow -------------------------------------------------------------------------------
  const endSession = (keepProgress: boolean): void => {
    const s = session;
    if (!s) return;
    if (keepProgress && !s.ended && isMapId(s.levelId) && s.mode !== 'turnier' && !inGeschichte && !zuZweit) {
      // A run left before its end (Quit to menu, Restart run, a new run) still keeps what it earned:
      // Free Skate (no clock, DESIGN L CR-42) its MacGuffin and best scores; a career run also the
      // goals it already completed (goals complete on bank or pickup), polish round 2.
      const r = s.snapshot.run;
      const goalsCompleted = s.mode === 'career' ? r.goalsCompleted : [];
      if (r.score > 0 || goalsCompleted.length > 0) {
        const runEnd: EventOf<'runEnd'> = {
          type: 'runEnd', tick: s.snapshot.tick, levelId: s.levelId, mode: s.mode, score: r.score, bestCombo: r.bestCombo,
          goalsCompleted, letters: LETTERS.filter((l) => r.letters[l]), macguffin: false,
        };
        persist(applyRunEnd(save, runEnd));
      }
    }
    session = null;
    stage?.setScene(null);
  };

  const onRunEnd = (s: GameSession, e: EventOf<'runEnd'>): void => {
    if (session !== s || zuZweit) return;
    if (inGeschichte && s.duell) {
      const nr = ziel(save.story), st = FOLGE[nr - 1], weg = save.story.weg;
      if (st?.art !== 'turnier' || !weg?.serie) return;
      const ergebnis = werteLauf(st.turnier, weg.serie, e.score, s.duell.gegnerPunkte);
      const neu = { ...save.story, weg: { ...weg, serie: ergebnis.serie } };
      merkeStory(ergebnis.weiter ? abgeschlossen(neu, nr) : neu);
      const plan=s.duell.plan, g=plan.gegner, name=g ? fahrer(g.id).name : '';
      wiederholung=ergebnis.serie===weg.serie || ergebnis.serie.punkte.length===0;
      if(ergebnis.weiter)fehlstarts=0;
      else if(wiederholung&&plan.karte==='westside')fehlstarts++;
      const platz=turnier ? tabelle(melde(turnier.t,e.score)).findIndex(p=>p.id===SPIELER)+1 : 0;
      const text=g ? (wiederholung ? t('Noch mal gegen {name}.',{name}) : t('Du hast gewonnen.'))
        : t('Du bist auf Platz {n}.',{n:platz})+' '+t(wiederholung?'Versuch noch mal, unter die besten vier zu kommen.':ergebnis.weiter?'Du stehst im Halbfinale.':'Dein besserer Lauf zählt.');
      ergebnisZeile((g ? t('Du')+' '+formatScore(e.score)+'  :  '+formatScore(s.duell.gegnerPunkte)+' '+name : t('Du hast {n} Punkte.',{n:formatScore(e.score)}))+'  '+text,TUNING.STORY_RESULTAT_MS);
      const ruf=ergebnis.weiter && plan.runde.erfolg ? ZEILEN[plan.runde.erfolg] : null;
      if(ruf) {
        ui.hud.funk(ruf);
        void audio.film?.sprich(ruf.id,ruf.sprecher==='MIKA');
      }
      const token=runToken;
      window.setTimeout(()=>{if(session===s && token===runToken) story.weiter();},ruf?TUNING.STORY_HALB_MS:TUNING.STORY_RESULTAT_MS);
      return;
    }
    const before = save;
    const after = applyRunEnd(save, e);
    persist(after);
    if (s.duell) {
      if (turnier) turnier = nachLauf(turnier, s.duell.plan, e.score, s.duell.gegnerPunkte);
      zeigeWand();
      return;
    }
    const results = buildRunResults(e, before, after, isMapId(e.levelId) ? goals[e.levelId] : []);
    ui.setState(uiState());
    ui.showResults(results);
  };

  /** Krone oder Trophäe gewonnen: sofort sichern. Fehlte nur noch diese, gibt es das goldene Brett. */
  const hole = (neu: Partial<SaveData['career']>): void => {
    const vorher = goldenesBrett(save.career);
    persist({ ...save, career: { ...save.career, ...neu } });
    if (!vorher && goldenesBrett(save.career)) ui.hud.toast(t('Du hast alle Trophäen! Ab dem nächsten Start fährst du das goldene Brett.'), 8);
  };

  /** Nach einem Lauf im Turnier: zurück an die Wand, dahinter läuft nichts mehr. */
  const zeigeWand = (): void => {
    endSession(false);
    ui.setState(uiState());
    ui.show('wand');
    audio.playMusic('menu');
  };

  const startRun = async (level: LevelId, mode: RunMode, seed?: number, crazy = save.options.modus === 'crazy', plan: LaufPlan | null = null, auftrag: number | null = null, storyLauf = false, mehr: MehrSitzung | null = null): Promise<void> => {
    const token = ++runToken;
    runRequested = true;
    const mod = await gameReady;
    const st = stage;
    if (!st) throw new Error('stage missing');
    const [built, linien] = await Promise.all([st.level(level), plan ? ladeLinien(plan.karte) : null]);
    if (token !== runToken) return;
    endSession(true);
    audio.setPaused(false); // a restart from the pause menu comes in paused
    const park = isMapId(level) ? level : null;
    inGeschichte = auftrag !== null || storyLauf;
    zuZweit = mehr !== null;
    const nach = import.meta.env.DEV ? (window as Nachfahrt).__nachfahrt : undefined;
    const zahl = nach?.seed ?? seed ?? (Date.now() & 0x7fffffff);
    const krone = nach?.krone ?? (!inGeschichte && !zuZweit && save.career.krone), trophaeen = nach?.trophaeen ?? (inGeschichte || zuZweit ? 0 : trophaeenMaske(save.career, level));
    const s: GameSession = mod.createGameSession({
      stage: st,
      built,
      mode,
      seed: zahl,
      board: inGeschichte ? {...DEFAULT_BOARD,streifen:save.story.siege?.length??0} : save.board,
      crazy,
      krone,
      trophaeen,
      gold: !inGeschichte && !zuZweit && goldenesBrett(save.career),
      spur: save.options.aufzeichnen && !zuZweit ? neueSpur({ karte: level, art: mode, crazy, krone, trophaeen, seed: zahl, ...(plan ? { turnier: { plan, status: save.story.status } } : {}) }) : null,
      ...(plan && linien ? { turnier: { plan, linien, status: save.story.status, story: storyLauf, wiederholung, ...(storyLauf ? { station: FOLGE[ziel(save.story) - 1]?.id } : {}),
        hilfe:storyLauf&&level==='westside'&&fehlstarts>=TUNING.STORY_HILFE,
        ...(storyLauf&&level==='westside'&&fehlstarts>=TUNING.STORY_SKIP?{auslassen(){
          const nr=ziel(save.story),weg=save.story.weg;
          if(session!==s||!weg?.serie||FOLGE[nr-1]?.art!=='turnier')return;
          const serie=plan.runde.art==='quali'?{...weg.serie,freilos:true,punkte:[]}:weg.serie;
          merkeStory(abgeschlossen({...save.story,weg:{...weg,serie}},nr));
          fehlstarts=0;
          story.weiter();
        }}:{})
      } } : {}),
      ...(auftrag === null ? {} : { auftrag: { ab: auftrag, geschafft(nr,gold) {
        const i = ziel(save.story), st = FOLGE[i - 1];
        if (session !== s || st?.art !== 'auftrag' || st.nr !== nr) return;
        merkeStory(abgeschlossen(save.story, i,gold));
        const danach=FOLGE[ziel(save.story)-1];
        ui.hud.auftragFertig(auswahl||danach?.art==='tafel'?null:danach?.text);
      }, ende() {
        const st = FOLGE[ziel(save.story) - 1];
        if (!auswahl && st?.art === 'auftrag' && st.karte === level && st.id!=='K8_M06') return st.nr;
        story.weiter();
        return null;
      } } }),
      ...(mehr ? { mehr } : {}),
      input: mehr?.eingabe ?? input,
      audio,
      hud: mehr?.hud ?? ui.hud,
      canvas,
      onRunEnd: (e) => onRunEnd(s, e),
    });
    s.bus.on('koenig', (e) => {
      if (e.stand === 'sieg') hole({ krone: true });
    });
    s.bus.on('aufgabe', (e) => {
      if (e.stand === 'sieg' && e.neu) hole({ trophaeen: [...new Set([...save.career.trophaeen, `${level}:${e.nr}`])] });
    });
    // Link every program off the main thread before the first frame (first-playable finding); the
    // menu keeps drawing meanwhile. A newer start or a quit in between drops this session.
    await st.vorrang(s.warm?.());
    if (token !== runToken) {
      s.dispose();
      return;
    }
    session = s;
    lastRun = { level, mode };
    st.setScene(s);
    ui.hud.setTurnier(plan ? { ...(storyLauf?{ziel:FOLGE[ziel(save.story)-1]?.text,gegner:plan.gegner?.id}:{}), schnitt: plan.gegner || !turnier ? null : tabelle(turnier.t).filter((e) => e.id !== SPIELER)[plan.runde.weiter - 1]?.punkte ?? null } : null);
    ui.hud.setGoals(park && mode === 'career' ? goals[park] : [], park ? save.career.goals[park] : []);
    ui.show('hud');
    if (audio.nowPlaying && !inGeschichte) zeigeTitel(audio.nowPlaying);
  };

  // --- Geschichte -----------------------------------------------------------------------------
  const merkeStory = (neu: Partial<SaveData['story']>): void => persist({ ...save, story: { ...save.story, ...neu } });
  /** Die gewählte Mission ist vorbei: Der alte Stand gilt wieder. */
  const auswahlEnde = (): void => {
    if (!auswahl) return;
    const { weg } = auswahl;
    auswahl = null;
    merkeStory({ weg });
  };
  const zurGeschichte = (seite: 'story' | 'missionen' = 'story'): void => {
    ui.setState(uiState());
    ui.show(seite);
    audio.setPaused(false);
    audio.playMusic('menu');
    if (stage) void stage.showMenuBackdrop();
  };
  /** Spielt den Film einer Station. false: Inzwischen läuft etwas anderes. */
  const spieleFilm = async (id: string, davorZeigen?: () => void): Promise<boolean> => {
    const token = ++runToken;
    runRequested = true;
    ui.film.zeile(null);
    ui.film.blende(1);
    ui.show('film');
    audio.setPaused(false);
    audio.playMusic(null);
    await gameReady;
    const { filmStation } = await import('../film/videos');
    const st = stage;
    if (token !== runToken || !st) return false;
    endSession(false);
    const lauf = await filmStation({ stage: st, id, ton: audio.film ?? null, anzeige: ui.film });
    if (token !== runToken) { lauf.dispose(); return false; }
    film = lauf;
    st.setScene(lauf);
    davorZeigen?.();
    try { await lauf.fertig; }
    catch (err) { if (film === lauf) { film = null; lauf.dispose(); st.setScene(null); } throw err; }
    if (film !== lauf || token !== runToken) return false;
    film = null;
    st.setScene(null);
    return true;
  };
  const zeigeSzene = async (id: FilmId, nr: number): Promise<void> => {
    const finale=save.story.weg?.serie?.punkte.at(-1);
    const davor=FOLGE[nr-2];
    const sieg=davor?.art==='turnier' && davor.id.endsWith('_TF') ? davor.turnier.story : null;
    if (!await spieleFilm(id, () => {
      if(sieg && finale)ergebnisZeile(t('Sub {sub}, {name} {gegner}. Du gewinnst das Finale!',{sub:zahl(finale[0]),name:fahrer(sieg.boss).name,gegner:zahl(finale[1])}),TUNING.STORY_SIEG_MS);
    })) return;
    if(sieg&&!auswahl)ergebnisZeile(t(sieg.sieg),TUNING.STORY_SIEG_MS,sieg.farbe,sieg.boss==='val',sieg.boss==='breaker');
    merkeStory(abgeschlossen(save.story, nr));
    story.weiter();
  };

  let tafelWeiter:(()=>void)|null=null;
  let rede:Gespraech|null=null;
  const filmGesehen=new Set<string>();
  const station = async (): Promise<void> => {
    const nr = ziel(save.story), st = FOLGE[nr - 1];
    if (auswahl && auswahl.nr !== nr) { auswahlEnde(); await Promise.resolve(); endSession(false); runRequested = false; zurGeschichte('missionen'); return; }
    if (!st) { await Promise.resolve(); endSession(false); runRequested = false; zurGeschichte(); return; }
    const { VIDEOS, stationsFilm, ladeStationsfilme } = await import('../film/videos');
    if (/^K[5-8]_/.test(st.id)) await ladeStationsfilme();
    // Solange die Datei fehlt, läuft nur die Karte mit der kurzen Texttafel.
    const ersatz = st.art==='film' && !VIDEOS[st.id]?.length;
    // Ein Video oder ein kurzer Film aus den Spielfiguren erzählt die Station oder läuft einmal vor Auftrag und Turnier. Lädt er nicht, reden die Figuren mit Porträts.
    const video = st.art==='film' ? null : stationsFilm(st.id) ?? (GESPRAECHE[st.id] && st.id!=='K0' ? st.id : null);
    let gezeigt=false;
    if(video&&(st.art==='tafel'||!filmGesehen.has(video))){
      try{
        if(!await spieleFilm(video))return;
        gezeigt=true;
        filmGesehen.add(video);
        Gespraech.erzaehlt(st.id);
      }catch(err){console.warn('Skate Flow: Film',err);}
    }
    if(gezeigt&&auswahl&&st.art==='tafel'){
      merkeStory(abgeschlossen(save.story,nr));
      story.weiter();
      return;
    }
    if(st.art==='tafel'||(st.art==='film'&&ersatz)){
      if(st.id==='K6_S02')ergebnisZeile(t('Der Opernplatz ist offen. Der weinrote Streifen gehört dir.'),TUNING.STORY_SIEG_MS,'#9b123e');
      if(st.id==='K5_S03')ergebnisZeile(t('Das Parkhaus ist offen. Der gelbe Streifen gehört dir.'),TUNING.STORY_SIEG_MS,'#ffce12');
      const token=++runToken;
      runRequested=true;
      endSession(false);
      ui.show('film');
      ui.film.zeile(null);
      ui.film.blende(0);
      audio.setPaused(false);
      await gameReady;
      if(token!==runToken)return;
      if(!gezeigt||st.id==='K8_S02')await stage?.showMenuBackdrop(st.art==='tafel'?st.karte:'northside',st.id);
      if(token!==runToken)return;
      // Erst reden die Figuren miteinander, die Tafel danach braucht es nur noch für den Namen.
      if(st.art==='tafel'&&!gezeigt)await new Promise<void>((weiter)=>{
        rede=Gespraech.zu(st.id,(id,funk)=>audio.film?.sprich(id,funk),weiter,true);
        if(!rede)weiter();
      });
      rede=null;
      if(token!==runToken)return;
      if(st.art==='tafel'&&st.id!=='K8_S02'){
        merkeStory(abgeschlossen(save.story,nr));
        story.weiter();
        return;
      }
      const name=st.id==='K8_S02'?document.createElement('input'):null;
      const feld=document.createElement(name?'div':'button');
      feld.className='story-tafel';
      const bruecken:Record<string,string>={
        K1_S04:'Block 9 braucht einen vierten Fahrer. Der Kurier meldet sich als Sub an.',
        K2_S01:'Kaiser lässt die Kinder nicht ins Freibad. Sub will das Tor für alle öffnen.',
        K2_S02:'Pitt hat die Fahne für das Finale gefunden. Jetzt muss sie auf den Turm.',
        K2_S03:'Sub hat Kaiser besiegt. Die Kinder dürfen wieder ins Freibad.'
      };
      feld.textContent=t(bruecken[st.id]??st.text);
      if(st.id==='K2_S03'){
        const finale=save.story.weg?.serie?.punkte.at(-1);
        if(finale)ergebnisZeile(t('Sub {sub}, {name} {gegner}. Du gewinnst das Finale!',{sub:zahl(finale[0]),name:'Kaiser',gegner:zahl(finale[1])}),TUNING.STORY_SIEG_MS);
      }
      const weiter=document.createElement('small');
      weiter.textContent=t('Drück die Leertaste zum Weiterspielen.');
      if(name){
        name.value=sessionStorage.getItem('turmName')||'Sub';
        name.maxLength=14;
        name.setAttribute('aria-label',t('Dein Name'));
        name.onkeydown=e=>{
          e.stopPropagation();
          if((e.code==='Space'||e.code==='Enter')&&!e.isComposing){e.preventDefault();tafelWeiter?.();}
        };
        name.onkeyup=e=>e.stopPropagation();
        name.onclick=e=>e.stopPropagation();
        feld.append(name);
      }
      feld.append(weiter);
      document.body.append(feld);
      name?.select();
      tafelWeiter=()=>{
        if(name)sessionStorage.setItem('turmName',name.value.trim()||'Sub');
        feld.remove();
        tafelWeiter=null;
        if(token!==runToken)return;
        if(st.id==='K2_S03'){
          const davor=FOLGE[nr-2];
          if(davor?.art==='turnier'&&davor.turnier.story)ergebnisZeile(t(davor.turnier.story.sieg),TUNING.STORY_SIEG_MS,davor.turnier.story.farbe);
        }
        merkeStory(abgeschlossen(save.story,nr));
        story.weiter();
      };
      feld.onclick=tafelWeiter;
      return;
    }
    if (st.art === 'film') return zeigeSzene(st.id, nr);
    if (st.art === 'auftrag') return startRun(st.karte, 'free', undefined, false, null, st.nr);
    const alt = save.story.weg?.serie, karte = st.turnier.karte;
    const serie = alt?.karte === karte ? alt : { karte, seed: Date.now() & 0x7fffffff, punkte: [] };
    if (alt !== serie) merkeStory({ weg: { version: 3, station: nr, galleriaFertig: save.story.weg?.galleriaFertig, alt: 0, serie } });
    turnier = stand(st.turnier, serie);
    const plan = naechster(turnier);
    if (!plan) throw new Error('Story: Lauf fehlt');
    return startRun(karte, 'turnier', plan.seed, false, plan, null, true);
  };
  const story = {
    weiter(): void {
      storyFehler = false;
      void station().catch((err) => {
        console.error('Skate Flow: story', err);
        film = null; endSession(false); stage?.setScene(null); runRequested = false;
        storyFehler = true;
        auswahlEnde();
        zurGeschichte();
      });
    },
    waehle(nr: number): void {
      const weg = save.story.weg;
      filmGesehen.clear();
      Gespraech.vonNeuem();
      this.vonVorn(nr, { nr, weg });
    },
    vonVorn(nr=1, wahl: typeof auswahl = null): void {
      auswahl=wahl;
      fehlstarts=0;
      // Mitten im Turnier gelten die Runden davor als gewonnen, sonst stünde beim Finale wieder die Qualifikation da.
      const st = FOLGE[nr - 1], karte = st?.art === 'turnier' ? st.turnier.karte : null;
      const davor = FOLGE.slice(0, nr - 1).filter((s) => s.art === 'turnier' && s.turnier.karte === karte).length;
      const serie = karte && davor && st?.art === 'turnier'
        ? { karte, seed: Date.now() & 0x7fffffff, punkte: st.turnier.runden.slice(0, davor).flatMap((r) => Array.from({ length: r.laeufe }, (): [number, number] => [9999, 0])) }
        : undefined;
      merkeStory({ weg: { version: 3, station: nr, galleriaFertig: save.story.weg?.galleriaFertig, alt: 0, serie } });
      this.weiter();
    },
  };

  const toMenu = (): void => {
    auswahlEnde();
    raum?.ende();
    turnier = null;
    runToken += 1;
    runRequested = false;
    devPaused = false;
    endSession(true);
    ui.setState(uiState());
    ui.show('mainMenu');
    audio.setPaused(false);
    audio.playMusic('menu');
    if (stage) void stage.showMenuBackdrop();
  };

  /** Raum öffnen (Karte), über den Link betreten (Code) oder an einem Bildschirm (lokal). Alles dafür kommt erst jetzt aus dem Netz. */
  const oeffneRaum = async (was: { readonly karte: MapId; readonly lokal?: boolean } | { readonly code: string }): Promise<void> => {
    if (raum) return;
    const lokal = 'lokal' in was && was.lokal, [Raum, Heim] = lokal ? [null, (await import('../mehr/heim')).Heim] : [(await import('../mehr/start')).Raum, null];
    if (raum) return;
    const wirt: MehrWirt = {
      wurzel: uiRoot.querySelector<HTMLElement>('.ui')!, hud: ui.hud, audio, input,
      fahre: (karte, m) => startRun(karte, 'free', 1, false, null, null, false, m),
      zumMenue: toMenu,
      imLauf: () => session !== null,
      optionen: () => save.options,
      canvas,
    }, weg = (): void => { raum = null; };
    if (Heim) { const h = new Heim(wirt, weg); raum = h; h.neu((was as { karte: MapId }).karte); return; }
    const r = new Raum(wirt, weg);
    raum = r;
    await ('code' in was ? r.komm(was.code) : r.neu(was.karte));
  };
  const zweiter = (was: Parameters<typeof oeffneRaum>[0]): void => void oeffneRaum(was).catch((err) => { console.error('Skate Flow: Raum', err); ui.hud.toast(t('Das hat nicht geklappt. Lade die Seite neu.'), 6); });
  const ausAdresse = (): void => { const code = /^#raum=([a-z2-7]{16})$/.exec(location.hash)?.[1]; if (code) zweiter({ code }); };

  const actions: UiActions = {
    vorladen(level) {
      void gameReady.then(() => stage?.vorladen(level)).catch(() => undefined);
    },
    startRun(level, mode) {
      void startRun(level, mode).catch((err) => console.error('Skate Flow: could not start the run', err));
    },
    zuZweit(karte, lokal) {
      if (!raum) zweiter({ karte, lokal });
      else { actions.resume(); raum.waehle(karte); }
    },
    resume() {
      if (!session) return;
      session.resume();
      ui.show('hud');
    },
    restartRun() {
      if (session?.neustart()) { actions.resume(); return; }
      if (inGeschichte && session) { story.weiter(); return; }
      const r = lastRun;
      if (!r) return;
      void startRun(r.level, r.mode).catch((err) => console.error('Skate Flow: could not restart the run', err));
    },
    quitToMenu() {
      toMenu();
    },
    setOptions(o) {
      const qualityChanged = o.quality !== save.options.quality;
      persist(withOptions(save, o));
      audio.setVolumes({ music: o.musicVolume, sfx: o.sfxVolume });
      input.setRumbleEnabled(o.rumble);
      if (qualityChanged) stage?.applyQuality(o.quality);
      setSprache(o.sprache ?? STANDARD_SPRACHE);
      ui.setState(uiState());
    },
    resetCareer() {
      auswahl = null;
      save = store.resetCareer();
      ui.setState(uiState());
    },
    async loadMusicFolder(files) {
      const n = await audio.loadUserMusic(files);
      audio.useUserMusic(n > 0);
      return n;
    },
    uiSound(kind) {
      audio.uiSound(kind);
    },
    story,
    turnier: {
      beginne(w) {
        turnier = beginne(w, Date.now() & 0x7fffffff);
        // Karte schon laden, solange man noch die Wand ansieht.
        void gameReady.then(() => Promise.all([stage?.level(w.karte), stage?.vorladen(w.karte)])).catch(() => undefined);
        void ladeLinien(w.karte).catch(() => undefined);
        zeigeWand();
      },
      lauf() {
        const plan = turnier && naechster(turnier);
        if (plan) void startRun(plan.karte, 'turnier', plan.seed, false, plan).catch((err) => console.error('Skate Flow: could not start the run', err));
      },
      weiter() {
        if (turnier) turnier = schalte(turnier);
        ui.setState(uiState());
      },
      ende() {
        if (turnier) turnier = bisZumEnde(turnier);
        ui.setState(uiState());
      },
      neu() {
        turnier = null;
        ui.show('turnier');
      },
    },
  };

  const ui = createUiRoot(uiRoot, { actions });
  ui.setState(uiState());
  ui.show('mainMenu');
  const zeigeTitel = (m: MusikTitel): void => ui.hud.toast(m.kuenstler ? t('Musik: „{titel}“ von {kuenstler}', { titel: m.titel, kuenstler: m.kuenstler }) : t('Musik: „{titel}“', { titel: m.titel }), 4);
  // Im Menü ist der Hinweis unsichtbar: Was dort anläuft, zeigt startRun beim Losfahren.
  audio.onNowPlaying?.((m) => {
    if (session && !inGeschichte) zeigeTitel(m);
  });
  audio.playMusic('menu');
  ausAdresse();
  window.addEventListener('hashchange', ausAdresse);

  void Promise.all(MAPS.filter((m) => m.ready).map(async (m) => [m.id, (await loadLevelDef(m.id)).goals] as const)).then((loaded) => {
    goals = { ...goals, ...Object.fromEntries(loaded) };
    ui.setState(uiState());
  });

  // --- pause sources: controller loss (REQ-INP-08), hidden tab ---------------------------------
  const pauseRun = (reason: 'player' | 'controller' | 'focus'): void => {
    if (!session || session.ended) return;
    session.pause(reason);
    if (ui.screen === 'hud') {
      // Eine Storyfahrt kann ohne Menüwechsel direkt nach einer Tafel beginnen.
      ui.setState(uiState());
      ui.show('pause');
    }
  };
  input.onConnection((e) => {
    if (e.device.kind !== 'gamepad') return;
    if (e.connected) {
      ui.setControllerLost(false);
      session?.bus.emit({ type: 'controllerConnected', tick: session.snapshot.tick, id: e.device.id, glyphs: e.device.glyphs });
      if (ui.screen === 'hud') ui.hud.toast(t('Controller verbunden'));
    } else {
      session?.bus.emit({ type: 'controllerDisconnected', tick: session.snapshot.tick, id: e.device.id });
      if (session && !session.ended && (ui.screen === 'hud' || ui.screen === 'pause')) {
        pauseRun('controller');
        ui.setControllerLost(true);
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    // Zu zweit läuft die Uhr weiter: Wer kurz den Link verschickt, soll nicht in der Pause landen.
    if (document.hidden && !raum?.online) pauseRun('focus');
    if (!session) audio.setPaused(document.hidden);
  });
  // A live run asks before the tab closes (a keyboard player's old Ctrl+W nollie habit, input request).
  window.addEventListener('beforeunload', (e) => {
    if (!session || session.ended) return;
    e.preventDefault();
    e.returnValue = '';
  });

  window.addEventListener('keydown', (e) => {
    if (e.code !== NEXT_TRACK_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    audio.nextTrack?.();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code !== INPUT_OVERLAY_KEY) return;
    e.preventDefault();
    if (overlay) overlay.toggle();
    else {
      overlay = createInputOverlay(document.body);
      overlay.show();
    }
  });

  // --- dev debug hook (REQ-DEP-07): dev builds only -------------------------------------------
  if (import.meta.env.DEV) {
    const { createDebugApi, installDebugHook } = await import('./debugHook');
    installDebugHook(createDebugApi({
      get ready() {
        return stage !== null && game !== null;
      },
      startRun: (level, mode, crazy) => startRun(level, mode, 1, crazy),
      turnierLauf: (plan) => startRun(plan.karte, 'turnier', plan.seed, false, plan),
      session: () => session,
      story,
      film: () => film,
    }));
  }

  // --- the frame loop ---------------------------------------------------------------------------
  let lastMs: number | null = null;
  const frame = (nowMs: number): void => {
    const echtMs = lastMs === null ? 0 : nowMs - lastMs, dt = Math.min(MAX_FRAME_S, Math.max(0, echtMs / 1000));
    lastMs = nowMs;
    const anfang = performance.now();
    BILDUHR.echtMs = echtMs;
    input.sample(nowMs);
    let nav = input.nav();
    overlay?.logNav(nav);

    const g = input.activeDevice.glyphs;
    if (g !== glyphs) {
      glyphs = g;
      ui.setState(uiState());
    }

    // The tuning panel (~ / View) freezes a live run without the pause screen, so panel navigation
    // never steers the skater (ui request); closing it resumes.
    if (session && !session.ended && ui.screen === 'hud') {
      if (ui.devPanelOpen && !session.paused) {
        session.pause('player');
        devPaused = true;
      } else if (!ui.devPanelOpen && devPaused) {
        devPaused = false;
        session.resume();
      }
    } else if (!ui.devPanelOpen) devPaused = false;

    if (session && !session.ended) {
      if (ui.screen === 'hud' && nav.pause && !ui.devPanelOpen) {
        pauseRun('player');
        nav = NO_NAV;
      } else if (ui.screen === 'pause' && nav.pause && !nav.back && !ui.devPanelOpen) {
        actions.resume();
        nav = NO_NAV;
      }
    }
    if (raum?.nav(nav)) nav = NO_NAV;
    if(rede){if(nav.confirm)rede.weiter();rede?.update(dt);nav=NO_NAV;}
    else if(tafelWeiter){if(nav.confirm)tafelWeiter();nav=NO_NAV;}
    if (film) {
      if (nav.back || nav.pause) film.ueberspringen();
      else if (nav.confirm) film.weiter();
    }
    ui.update(nav, dt);
    if (!session) {
      input.nextTick(); // menus: drop gameplay edges so they never reach the next run
      audio.update(null, dt);
    }
    stage?.frame(dt, echtMs);
    overlay?.update({ device: input.activeDevice, frame: session?.lastFrame ?? null });
    soundChip.update(audio.suspended);
    fps.bild(save.options.fps, echtMs);
    if (!window.__shotReady && stage && stage.framesDrawn >= SHOT_READY_FRAMES) window.__shotReady = true;
    BILDUHR.rechenMs = performance.now() - anfang;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
