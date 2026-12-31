/**
 * src/core/tuning/integration.ts (integration track): the integration track's own tunables. Only the integration track edits this file
 * (one owner per file, so parallel edits can never clobber another track's keys).
 *
 * Entry format, one line per key:
 *   KEY: [value, min, max, step, unit, 'REQ-XXX-NN', 'label'], // REQ ID, range and rationale
 * src/core/tuning.ts builds TUNING and TUNING_META from these entries (dev panel group "track:integration").
 * Keys are global across TUNING: prefix yours when a name could collide; tests/tuning.test.ts fails
 * on duplicates. Systems read the live value through TUNING.KEY, never through this object.
 * Keep this file import free except the type import below (scripts load it with Node type stripping).
 */

import type { TrackTuningSpec } from '../tuning.ts';

export const INTEGRATION_TUNING = {
  STORY_HILFE: [3, 1, 5, 1, 'x', 'REQ-SAV-03', 'Retries before assist'],
  STORY_SKIP: [6, 6, 12, 1, 'x', 'REQ-SAV-03', 'Retries before skip'],
  STORY_FANG: [1.45, 1, 2, 0.05, 'x', 'REQ-SAV-03', 'Assisted radius and time'],
  STORY_BONUS: [1, 0.5, 3, 0.5, 's', 'REQ-SAV-03', 'Canal ingredient'],
  STORY_LUPE: [0.21, 0, 0.25, 0.01, 's', 'REQ-SAV-03', 'Delivery slow motion'],
  STORY_KAISER_MIN: [600, 100, 9000, 10, 'pts', 'REQ-SAV-03', 'Pool final floor'],
  STORY_KAISER_MAX: [740, 100, 9000, 10, 'pts', 'REQ-SAV-03', 'Pool final ceiling'],
  STORY_GALLERIA_FAKTOR: [0.11, 0.01, 1, 0.005, 'x', 'REQ-SAV-03', 'Galleria opponents'],
  STORY_FILMBLENDE_S: [0.55, 0.1, 2, 0.05, 's', 'REQ-SAV-03', 'Video fade'],
  STORY_VIDEOWARTE_S: [8, 2, 30, 1, 's', 'REQ-SAV-03', 'Video stall timeout'],
  STORY_UNTERTITEL_S: [1.7, 1, 4, 0.1, 's', 'REQ-SAV-03', 'Minimum dialogue time'],
  STORY_NACHKLANG_S: [0.4, 0, 1, 0.05, 's', 'REQ-SAV-03', 'Pause after a line'],
  STORY_LICHT_S: [2.8, 1, 7, 0.1, 's', 'REQ-SAV-03', 'Light to fountain'],
  TURNIER_LICHT: [6, 2, 26, 0.25, 'x', 'REQ-SAV-03', 'Tournament spotlight intensity'],
  WERK_NACHTLICHT: [0.62, 0, 3, 0.05, 'x', 'REQ-SAV-03', 'Steelworks night fill'],
  NACHT_LAMPEN_ABSTAND_M: [14, 6, 40, 0.5, 'm', 'REQ-REN-03', 'Night lamp spacing'],
  NACHT_LAMPEN_HOEHE_M: [4.6, 2.5, 9, 0.1, 'm', 'REQ-REN-03', 'Night lamp height'],
  /** Wie stark helle Lichtinseln nachts gebremst werden (1 / Beleuchtungsstärke, ab der sie sich halbieren). */
  TAG_WEISS_REIN: [1.4, 0, 2, 0.05, 'x', 'REQ-REN-03', 'Day highlight white balance'],
  FPS_TAKT_MS: [500, 100, 2000, 50, 'ms', 'REQ-MNU-04', 'FPS display refresh'],
  FPS_LUECKE_MS: [2000, 500, 10000, 100, 'ms', 'REQ-MNU-04', 'Longest gap counted as a frame'],
  GENERALPROBE_WARTEN_S: [6, 0, 20, 0.5, 's', 'REQ-REN-03', 'Longest wait for the graphics chip before a run'],
  VORLADEN_NACH_MS: [180, 0, 1000, 10, 'ms', 'REQ-REN-03', 'Map card dwell before preloading'],
  KLEINE_BILDER_NACH_MS: [700, 0, 10000, 50, 'ms', 'REQ-REN-03', 'Wait before half-size textures'],
  WOLKEN_SCHATTEN: [0.5, 0, 1, 0.01, 'x', 'REQ-REN-03', 'Cloud shadow depth'],
  NACHT_DECKEL: [0.25, 0, 3, 0.01, 'x', 'REQ-REN-03', 'Night lamp shoulder'],
  /** Licht, das auch im Lampenschatten bleibt (Mond, Himmel, Rückwurf). */
  LATERNEN_GRUND: [0.5, 0.05, 6, 0.05, 'x', 'REQ-REN-03', 'Night lamp shadow fill'],
  NACHT_LAMPEN_KRAFT: [165, 0, 300, 1, 'x', 'REQ-REN-03', 'Night lamp strength'],
  STORY_WERK_FAKTOR: [0.155, 0.01, 1, 0.005, 'x', 'REQ-SAV-03', 'Steelworks opponents'],
  STORY_BREAKER_MIN: [1050, 100, 10000, 10, 'pts', 'REQ-SAV-03', 'Mill final floor'],
  STORY_BREAKER_MAX: [1240, 100, 10000, 10, 'pts', 'REQ-SAV-03', 'Mill final ceiling'],
  STORY_BAND_POGO: [11, 4, 14, 1, 'm/s', 'REQ-SAV-03', 'Belt speed for the pogo job'],
  STORY_KRAN_EINS: [20, 10, 30, 1, 's', 'REQ-SAV-03', 'Crane cycle 1'],
  STORY_KRAN_ZWEI: [15, 10, 30, 1, 's', 'REQ-SAV-03', 'Crane cycle 2'],
  STORY_FAUST: [3, 1, 5, 0.5, 's', 'REQ-SAV-03', 'Crane warning'],
  STORY_UMBAU: [2, 1, 4, 0.5, 's', 'REQ-SAV-03', 'Crane move'],
  STORY_VAL_MIN: [780, 100, 9000, 10, 'pts', 'REQ-SAV-03', 'Spotlight final floor'],
  STORY_VAL_MAX: [920, 100, 9000, 10, 'pts', 'REQ-SAV-03', 'Spotlight final ceiling'],
  STORY_VAL_R1: [12.5, 6, 20, 0.5, 'm', 'REQ-SAV-03', 'First spotlight radius'],
  STORY_VAL_R2: [10, 6, 20, 0.5, 'm', 'REQ-SAV-03', 'Second spotlight radius'],
  STORY_PFEIL_S: [0.7, 0, 2, 0.1, 's', 'REQ-SAV-03', 'Crossing target lead'],
  STORY_VORLICHT_S: [2, 1, 4, 0.1, 's', 'REQ-SAV-03', 'Light preview'],
  STORY_POOL_FAKTOR: [0.085, 0.01, 1, 0.005, 'x', 'REQ-SAV-03', 'Pool opponents'],
  STORY_SIEG_MS: [4000, 3000, 6000, 100, 'ms', 'REQ-SAV-03', 'Story victory'],
  STORY_RESULTAT_MS: [3200, 1000, 5000, 50, 'ms', 'REQ-SAV-03', 'Story retry'],
  STORY_HALB_MS: [3600, 2000, 5000, 50, 'ms', 'REQ-SAV-03', 'Story semifinal'],
  STORY_FLUT_S: [15, 5, 60, 1, 's', 'REQ-SAV-03', 'Pool drill'], // 5 bis 60 s bis zum Höchststand.
  // REQ-SAV-03 · Westside, Fahrwerte in m/s und Fangradien in Metern.
  // REQ-SAV-03 · Oper, Grenzen je Eintrag. Gleiche Uhr für Taktstock und Fahrkern.
  OP_REST:[28,15,45,1,'s','REQ-SAV-03','Minimum retry time after a checkpoint'],
  OP_ABSTAND:[2.15,1.6,3,.05,'m','REQ-SAV-03','Duck spacing'],
  OP_KUEKEN:[3.3,1,4,.05,'m','REQ-SAV-03','Duck pickup'],
  OP_FLUCHT:[.52,.25,.8,.01,'rad/s','REQ-SAV-03','Fountain chase'],
  OP_WINDE:[3.65,2,6,.05,'m','REQ-SAV-03','Winch reach'],
  OP_PENDEL:[2.8,2,4,.05,'/s²','REQ-SAV-03','Pendulum restoring force'],
  OP_PUMP:[.38,.2,.6,.01,'rad/s','REQ-SAV-03','Swing impulse'],
  OP_RUNDE:[28,22,42,1,'s','REQ-SAV-03','Free qualifying run'],
  OP_SOLO:[18,15,28,1,'s','REQ-SAV-03','Free first round'],
  TURM_KLINGEL:[2.3,1,5,.1,'m','REQ-SAV-03','Lift bell reach'],
  TURM_STOSS:[2.68,1,5,.1,'m','REQ-SAV-03','Rolling crown contact'],
  TURM_LIFT:[3.85,3,7,.05,'m/s','REQ-SAV-03','Lift roof pace'],
  STORY_KRONE_X:[1.5,1,3,0.1,'x','REQ-SAV-03','Crown over the rival score'],
  TURM_HAUS:[3500,1000,15000,100,'pt','REQ-SAV-03','House score'],
  TURM_CASS:[4250,1000,20000,100,'pt','REQ-SAV-03','Final score'],
  STORY_TASTE_M:[14,4,30,.5,'m','REQ-SAV-03','Show the jump key this far before a barrier'],
  UNTEN_KLOPF_S:[3.2,1,6,.1,'s','REQ-SAV-03','Time to knock on the car wash door'],
  PLATZ_DREH:[4.5,0,12,.1,'rad/s','REQ-SAV-03','Self turning toward the next pool float'],
  UNTEN_WENDE:[1,.4,2,.05,'x','REQ-SAV-03','Steering on the tray in the pool'],
  UNTEN_SCHUB:[14,8,24,.5,'m/s','REQ-SAV-03','Mattress speed after contact'],
  UNTEN_STAPEL:[1.5,.7,2,.05,'rad','REQ-SAV-03','Sandwich tipping point'],
  UNTEN_BALANCE:[1.3,.8,3,.05,'/s','REQ-SAV-03','Broken deck counterweight'],
  UNTEN_MOEWE:[2.68,1,4,.02,'m','REQ-SAV-03','Gull approach'],
  UNTEN_KLEBT:[1.65,1,3,.05,'m','REQ-SAV-03','Dough contact beyond radius'],
  STORY_FOTO_S:[3.5,1,10,.5,'s','REQ-SAV-03','Seconds the sponge photo stays on screen'],
  OP_FALSCH:[3,1,9,1,'','REQ-SAV-03','Wrong piano keys before the phrase restarts'],
  UNTEN_VORBEI:[1.1,.4,2,.1,'s','REQ-SAV-03','Microgame: time to read what was missed'],
  UNTEN_RUNDE:[5,4,6,.1,'s','REQ-SAV-03','First microgame clock'],
  OP_TASTE:[.48,.3,.85,.02,'s','REQ-SAV-03','Piano recall interval'],
  OP_MONDKRAFT:[.42,.3,.7,.01,'g','REQ-SAV-03','Lunar gravity'],
  OP_EIS:[.64,.35,.85,.01,'factor','REQ-SAV-03','Ice steering'],
  OP_STERN:[3.35,2,5,.05,'m','REQ-SAV-03','Star reach'],
  OP_WACH:[4,2,8,1,'','REQ-SAV-03','Awake guests'],
  OP_TAKT:[.5,.4,.7,.01,'s','REQ-SAV-03','Baton beat'],
  OP_FENSTER:[.6,.1,.6,.01,'s','REQ-SAV-03','Beat tolerance'],
  OP_KRACH:[.83,.1,2,.01,'/s','REQ-SAV-03','Parquet noise'],
  OP_KIPP:[.54,.3,2,.01,'rad','REQ-SAV-03','Cake tilt limit'],
  OP_CASS:[35,30,55,1,'s','REQ-SAV-03','Cass finish'],
  OP_PROBE:[650,150,900,10,'pts','REQ-SAV-03','Qualifying rival'],
  OP_MAESTRO:[810,250,1200,10,'pts','REQ-SAV-03','Conductor'],
  CAB_TEMPO: [12.6,10,19,.1,'m/s','REQ-SAV-03','Taxi tow'],
  CAB_KUGEL: [12.4,8,18,.1,'m/s','REQ-SAV-03','Mirror ball'],
  CAB_RENNEN: [13.2,10,18,.1,'m/s','REQ-SAV-03','Twins'],
  CAB_AUSLAUF: [1.35,0,3,.05,'m/s','REQ-SAV-03','Finish roll'],
  CAB_SPRINT: [3.54,0,6,.01,'m/s','REQ-SAV-03','Twins sprint boost'],
  CAB_SPRINT_AB: [15,10,24,.5,'s','REQ-SAV-03','Twins sprint start'],
  CAB_MUETZE: [.84,.5,2,.01,'m','REQ-SAV-03','Cap reach'],
  CAB_SOG: [1.7,0,4,.1,'m/s','REQ-SAV-03','Draft boost'],
  CAB_INNEN: [3,0,6,.1,'m','REQ-SAV-03','Mirror ball lead for shortcut'],
  CAB_ABPRALL: [.82,.1,1,.01,'x','REQ-SAV-03','Tyre side restitution'],
  CAB_FANG: [2.4,1,4,.1,'m','REQ-SAV-03','Catch radius'],
  CAB_DACH: [8.8,7,15,.1,'m/s','REQ-SAV-03','Roof speed'],
  CAB_STOSS: [10.5,7,16,.1,'m/s','REQ-SAV-03','Tyre threshold'],
  CAB_VORLAUF: [25,20,30,1,'s','REQ-SAV-03','Westside qualifier'],
  CAB_HALB: [35,25,40,1,'s','REQ-SAV-03','Westside semifinal'],
  CAB_FAKTOR: [.075,.01,1,.005,'x','REQ-SAV-03','Westside opponents'],
  CAB_PAUSE: [.72,.3,1.25,.01,'s','REQ-SAV-03','Crash reaction'],
  CAB_VMAX: [15.6,14,20,.1,'m/s','REQ-SAV-03','Downhill speed'],
  CAB_SPRUNG: [9,6,11,.1,'m/s','REQ-SAV-03','Bonnet launch'],
  CAB_TOR: [2.9,1,4,.01,'m','REQ-SAV-03','Taxi slalom half width'],
  CAB_LOS: [.4,.1,2,.05,'s','REQ-SAV-03','Tow rope grace'],
  CAB_STOLPER: [3.4,1,8,.1,'m','REQ-SAV-03','Lead lost per barrier'],
  CAB_WURF: [3.1,1,5,.05,'m','REQ-SAV-03','Window reach'],
  CAB_BAHN: [12,8,16,.1,'m/s','REQ-SAV-03','Bowling approach'],
  CAB_LIFT: [11,8,14,.1,'m/s','REQ-SAV-03','Rooftop access'],
  CAB_FUELLUNG: [1.32,0,3,.01,'x','REQ-REN-03','Westside shadow lift'],
  STORY_TEMPO: [4, 1, 8, 0.5, 'm/s', 'REQ-SAV-03', 'Story start speed'], // SUB 02 bis 13, 1 bis 8 m/s.
  STORY_UHR_S: [600, 5, 600, 5, 's', 'REQ-SAV-03', 'Show the mission clock below'],
  STORY_TIPP_S: [0.3, 0, 1, 0.05, 's', 'REQ-SAV-03', 'Dismissing tap ignored'],
  STORY_PATZER_S: [0.8, 0.2, 3, 0.1, 's', 'REQ-SAV-03', 'Failure reason hold'],
  STORY_LENKPAUSE_S: [0.5, 0, 2, 0.1, 's', 'REQ-SAV-03', 'Ignore steering held through a restart'],
  VORSCHAU_WARTE_S: [2, 0, 6, 0.5, 's', 'REQ-SAV-03', 'Preview loading limit'],
  VORSCHAU_SAETZE: [4, 1, 9, 1, 'x', 'REQ-SAV-03', 'Preview captions'],
  VORSCHAU_SATZ_S: [2.7, 1, 5, 0.1, 's', 'REQ-SAV-03', 'Preview caption time'],
  GESPRAECH_PAUSE_S: [0.45, 0, 2, 0.05, 's', 'REQ-SAV-03', 'Pause after a spoken line'],
  GESPRAECH_LESE_S: [1, 0, 4, 0.1, 's', 'REQ-SAV-03', 'Shortest time a line stays'],
  GESPRAECH_ZEICHEN_S: [0.05, 0, 0.2, 0.005, 's', 'REQ-SAV-03', 'Reading time per letter'],
  GESPRAECH_KAMERA_M: [4.6, 2, 10, 0.1, 'm', 'REQ-SAV-03', 'Camera distance during a talk'],
  WEGPFEIL_VOR_M: [2.1, 0.5, 4, 0.05, 'm', 'REQ-SAV-03', 'Ground arrow distance'],
  WEGPFEIL_BAHN_M: [14, 4, 40, 1, 'm', 'REQ-SAV-03', 'Ground arrow look ahead on a fixed course'],
  WEGPFEIL_FOLGE: [9, 1, 30, 0.5, '1/s', 'REQ-SAV-03', 'Ground arrow turn speed'],
  VORSCHAU_ZIEL_S: [2.2, 0, 5, 0.1, 's', 'REQ-SAV-03', 'Preview goal shot'],
  VORSCHAU_AUS_S: [0.7, 0, 3, 0.1, 's', 'REQ-SAV-03', 'Preview end hold'],
  VORSCHAU_FREI_S: [4.5, 1, 10, 0.5, 's', 'REQ-SAV-03', 'Preview time lapse total'],
  VORSCHAU_RAFFER: [7, 2, 12, 0.5, 'x', 'REQ-SAV-03', 'Preview time lapse limit'],
  VORSCHAU_LANGSAM: [0.7, 0.2, 1, 0.05, 'x', 'REQ-SAV-03', 'Preview slow motion'],
  VORSCHAU_STAU: [0.08, 0, 0.5, 0.01, 'x', 'REQ-SAV-03', 'Preview hold for next caption'],
  VORSCHAU_TAKTE: [40, 8, 120, 1, 'ticks', 'REQ-SAV-03', 'Preview steps per frame'],
  STORY_BLICK_S: [2.6, 0, 6, 0.1, 's', 'REQ-SAV-03', 'First look at the landmark'],
  STORY_START_S: [3, 1, 6, 1, 's', 'REQ-SAV-03', 'Story briefing'], // SUB 02 bis 13, 1 bis 6 s zum Lesen.
  STORY_PAUSE_S: [1.5, 1, 3, 0.1, 's', 'REQ-SAV-03', 'Story success'], // SUB 02 bis 13, 1 bis 3 s.
  STORY_RUF_S: [3.1, 2.5, 4, 0.1, 's', 'REQ-SAV-03', 'Story response'], // SUB 05, 12, 2.5 bis 4 s für den Ruf.
  STORY_SPUR_M: [6, 4, 12, 1, 'm', 'REQ-SAV-03', 'Story retry margin'], // SUB 02 bis 13, 4 bis 12 m hinter dem Ziel.
  STORY_QUER_M:[4.5,2,8,.5,'m','REQ-SAV-03','Sideways distance from the jump line that counts as steering past it'],
  STORY_STRICH_M: [0.8, 0.3, 2, 0.1, 'm', 'REQ-SAV-03', 'Story takeoff line tolerance'],

  INT_RESULTS_DELAY_S: [1.2, 0, 4, 0.1, 's', 'REQ-GOL-07', 'Run end to results card'], // REQ-GOL-07, 0 to 4 s (mine): the last bank's land text and splash play out before the results card covers the park.
  INT_FREE_SKATE_LENGTH_S: [86400, 600, 86400, 60, 's', 'REQ-GOL-01', 'Free Skate clock (untimed)'], // REQ-GOL-01 as changed in DESIGN L (Free Skate is untimed), 600 to 86400 s: the world always runs a clock, so Free Skate gets one a day long; the HUD shows FREE SKATE instead of the time.
  INT_CAM_IGNORE_HEIGHT_M: [1.0, 0, 2, 0.05, 'm', 'REQ-CAM-05', 'Camera ray ignores shapes shorter than'], // REQ-CAM-05, 0 to 2 m (mine, fx request): ledges, hubbas, planters and props under this height never shorten the chase boom, so a hip-high collider cannot slam the camera into the skater's back.
  INT_CAM_RAY_PASSES: [4, 1, 8, 1, 'count', 'REQ-CAM-05', 'Camera ray pass-through hits'], // REQ-CAM-05, 1 to 8 (mine): how many ignored low shapes one camera ray may pass through before it gives up.
  CAMPUS_HIGH_SCORE: [20000, 20000, 20000, 1, 'points', 'REQ-GOL-01', 'Lab Campus goal: High Score'], // Lab Campus (2026-09-23), fixed.
  CAMPUS_PRO_SCORE: [50000, 50000, 50000, 1, 'points', 'REQ-GOL-01', 'Lab Campus goal: Pro Score'], // Lab Campus, fixed.
  CAMPUS_SICK_SCORE: [100000, 100000, 100000, 1, 'points', 'REQ-GOL-01', 'Lab Campus goal: Sick Score'], // Lab Campus, fixed.
  CAMPUS_HIGH_COMBO: [12000, 12000, 12000, 1, 'points', 'REQ-GOL-01', 'Lab Campus goal: High Combo'], // Lab Campus, fixed.
  CAMPUS_GRIND_MANUALS: [2, 2, 2, 1, 'count', 'REQ-GOL-01', 'Lab Campus goal: grind-manuals in one combo'], // Lab Campus, fixed.
  INT_AIR_TIME_SCALE: [0.75, 0.4, 1, 0.01, 'ratio', 'REQ-SPC-05', 'Slow motion in the air'], // founder 2026-09-23, 0.4 to 1: presentation speed while airborne (1 = off), more time for tricks; sim time is unchanged.
  INT_AIR_TIME_BLEND_S: [0.15, 0.02, 0.6, 0.01, 's', 'REQ-SPC-05', 'Air slow-motion ease'], // founder 2026-09-23, 0.02 to 0.6 s: how fast the air slow motion eases in and out.
  INT_GPU_WARNING_S: [20, 5, 60, 1, 's', 'REQ-REN-05', 'Software-GL notice time'], // REQ-REN-05, 5 to 60 s (founder report 2026-09-23): how long the "no graphics card" notice stays up if not dismissed.
} satisfies TrackTuningSpec;
