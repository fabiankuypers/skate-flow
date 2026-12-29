/**
 * src/core/tuning/audio.ts (audio track): the audio track's own tunables. Only the audio track edits this file
 * (one owner per file, so parallel edits can never clobber another track's keys).
 *
 * Entry format, one line per key:
 *   KEY: [value, min, max, step, unit, 'REQ-XXX-NN', 'label'], // REQ ID, range and rationale
 * src/core/tuning.ts builds TUNING and TUNING_META from these entries (dev panel group "track:audio").
 * Keys are global across TUNING: prefix yours when a name could collide; tests/tuning.test.ts fails
 * on duplicates. Systems read the live value through TUNING.KEY, never through this object.
 * Keep this file import free except the type import below (scripts load it with Node type stripping).
 *
 * Mix levels and scheduler timing only. The sound design itself (envelopes, partials, patterns) is
 * data in src/audio/voices.ts and src/audio/songs.ts. Tempos are the locked MUSIC_BPM_* keys.
 */

import type { TrackTuningSpec } from '../tuning.ts';

export const AUDIO_TUNING = {
  AUDIO_MASTER_GAIN: [1, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Master gain'], // REQ-AUD-01, 0 to 1: before the limiter.
  AUDIO_MUSIC_BUS_GAIN: [0.64, 0, 1, 0.01, 'gain', 'REQ-AUD-02', 'Music bus level'], // REQ-AUD-02, 0 to 1 (eigen): Musik liegt bei Reglerstandard etwa gleich laut wie das Fahren, Pop und Landung stehen klar darüber. 0,45 -> 0,64 (+3 dB) nach Astras Hörbewertung; das synthetische Lied hat eine eigene Absenkung.
  AUDIO_SFX_BUS_GAIN: [1, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'SFX bus level'], // REQ-AUD-01, 0 to 1 (eigen): Geräusche, der Regler in den Optionen skaliert.
  AUDIO_USER_MUSIC_GAIN: [0.8, 0, 1, 0.01, 'gain', 'REQ-AUD-02', 'Player MP3 level'], // REQ-AUD-02, 0 to 1: mastered MP3s are hotter than the synth loop.
  AUDIO_VOLUME_CURVE: [2, 1, 3, 0.1, 'exponent', 'REQ-AUD-02', 'Slider loudness curve'], // REQ-AUD-02, 1 to 3: gain = slider^curve so the slider feels even.
  AUDIO_LIMITER_THRESHOLD_DB: [-3, -24, 0, 0.5, 'dB', 'REQ-AUD-01', 'Limiter threshold'], // REQ-AUD-01, -24 to 0 (eigen): ab hier kappt der Begrenzer weich, ohne Verzögerung und ohne Pumpen.
  AUDIO_LOOKAHEAD_S: [0.12, 0.05, 0.4, 0.01, 's', 'REQ-AUD-02', 'Music scheduler lookahead'], // REQ-AUD-02, 0.05 to 0.4: notes are queued this far ahead of the audio clock.
  AUDIO_SCHEDULER_MS: [25, 10, 100, 1, 'ms', 'REQ-AUD-02', 'Music scheduler period'], // REQ-AUD-02, 10 to 100: must stay well under the lookahead.
  AUDIO_SWING_STREET: [0.58, 0.5, 0.75, 0.01, 'ratio', 'REQ-AUD-02', 'Street swing'], // REQ-AUD-02, 0.5 straight to 0.75: MPC style 16th swing for the boom-bap loop.
  AUDIO_SWING_WOODSHED: [0.52, 0.5, 0.75, 0.01, 'ratio', 'REQ-AUD-02', 'Woodshed swing'], // REQ-AUD-02, 0.5 to 0.75: the fast break stays nearly straight.
  AUDIO_CRACKLE_GAIN: [0.06, 0, 0.3, 0.01, 'gain', 'REQ-AUD-02', 'Vinyl crackle level'], // REQ-AUD-02, 0 to 0.3: Street and menu only.
  AUDIO_ROLL_GAIN: [0.8, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Rolling noise at full speed'], // REQ-AUD-01, 0 to 1 (eigen): Rollen bei vollem Tempo. Stand auf 0, weil das reine Rauschen nervte; jetzt Aufnahmen.
  AUDIO_ROLL_MIN_SPEED: [0.3, 0, 2, 0.05, 'm/s', 'REQ-AUD-01', 'Rolling noise from speed'], // REQ-AUD-01, 0 to 2: below this the wheels are silent.
  AUDIO_PUSH_LEVEL: [0.35, 0, 1, 0.01, 'ratio', 'REQ-AUD-01', 'Foot-push scuff level'], // REQ-AUD-01, 0 to 1 (eigen): Fuß am Boden beim Anschieben, leise.
  AUDIO_CRACK_SPACING_M: [3, 0.5, 4, 0.1, 'm', 'REQ-AUD-01', 'Concrete joint spacing'], // REQ-AUD-01, 0.5 to 4 (eigen): Fugenabstand auf Platten; andere Böden haben ein Vielfaches davon.
  AUDIO_CRACK_LEVEL: [0.6, 0, 1, 0.01, 'ratio', 'REQ-AUD-01', 'Concrete joint clack level'], // REQ-AUD-01, 0 to 1 (eigen): Fugen-Klick, stärkstes Tempogefühl für wenig Pegel.
  AUDIO_ROLL_BRIGHT_HZ: [500, 0, 2200, 10, 'Hz', 'REQ-AUD-01', 'Concrete roll brightness sweep'], // REQ-AUD-01, 0 to 2200 Hz (founder playtest 2026-09-23, DESIGN L CR-46): how far the concrete roll band rises with speed (was 2200); lower = softer, less hiss. Founder 2026-09-23 again: 900 -> 500 (darker).
  AUDIO_GRIND_GAIN: [1, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Grind loop level'], // REQ-AUD-01, 0 to 1 (eigen): Grind-Schleife.
  MUSIC_BPM_CAMPUS: [104, 80, 160, 1, 'bpm', 'REQ-AUD-02', 'Lab Campus music tempo'], // REQ-AUD-02, 80 to 160 (Lab Campus, 2026-09-23): a slower night groove than the street's.
  AUDIO_STROM_GAIN: [0.16, 0, 0.6, 0.01, 'gain', 'REQ-AUD-01', 'Schiene unter Strom: Brummen und Knistern'], // REQ-AUD-01, 0 to 0.6 (eigen)
  AUDIO_WIND_GAIN: [0.12, 0, 0.5, 0.01, 'gain', 'REQ-AUD-01', 'Wind at full speed'], // REQ-AUD-01, 0 to 0.5 (eigen): Wind im Flug, steigt erst nach einer Viertelsekunde an.
  AUDIO_SYNTH_MUSIC_GAIN: [0.28, 0, 1, 0.01, 'gain', 'REQ-AUD-02', 'Synth song level'], // REQ-AUD-02, 0 to 1 (eigen): synthetisches Lied, nur Rückfall ohne Musikdateien.
  AUDIO_SIGNAL_GAIN: [0.45, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Points signals level'], // REQ-AUD-01, 0 to 1 (eigen): Gap, Bank, Special und Uhr; dezent, damit 40 Ereignisse in 40 s nicht nerven.
  AUDIO_RUF_GAIN: [0.34, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Place calls level'], // REQ-AUD-01, 0 to 1 (eigen): Tokeh, Feuerwerk, Sirene; hörbar, aber hinter dem Rollen.
  AUDIO_SPIELRUF_GAIN: [0.75, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Catapult and splash level'], // REQ-AUD-01, 0 to 1.5 (eigen): Schleuder und Sturz ins Wasser.
  AUDIO_ATMO_GAIN: [0.35, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'City ambience level'], // REQ-AUD-01, 0 to 1 (eigen): leise Stadt.
  AUDIO_CLOCK_TICK_FROM_S: [10, 0, 30, 1, 's', 'REQ-AUD-01', 'Clock ticks below'], // REQ-AUD-01, 0 to 30: a tick each second while secondsLeft is under this.
  AUDIO_PULS_BPM: [110, 60, 180, 1, 'bpm', 'REQ-AUD-02', 'Pulse without music'], // REQ-AUD-02, 60 to 180 (Rummel): Takt für das Bild, wenn keine Musik läuft.
  AUDIO_PULS_VORLAUF_S: [0.025, 0, 0.1, 0.001, 's', 'REQ-AUD-02', 'Beat detection delay'], // REQ-AUD-02, 0 to 0.1 (gemessen, tools/ton-puls.mjs): so viel später als der Anschlag sieht der Messweg ihn.
  AUDIO_KREMPEL_GAIN: [0.8, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Knocked-over clutter level'], // REQ-AUD-01, 0 to 1.5 (Rummel): Krach beim Umfahren, bei vollem Tempo.
  AUDIO_REMPLER_GAIN: [0.95, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Shoved bystanders level'], // REQ-AUD-01, 0 to 1.5 (Rummel): Rumms und Gemecker der Leute, die man aus dem Weg schubst.
  AUDIO_EIGEN_GAIN: [0.9, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Map signature sounds level'], // Klänge der Karteneigenheiten (audio/eigen/).
  AUDIO_EFFEKT_GAIN: [0.5, 0, 1, 0.01, 'gain', 'REQ-AUD-01', 'Power-up loop level'], // REQ-AUD-01, 0 to 1 (Rummel): Triebwerk und Schweben, solange der Effekt läuft.
  AUDIO_WAHN_GAIN: [0.55, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Frenzy layer level'], // REQ-AUD-01, 0 to 1.5 (Rummel): Trommeln und Stimme des Großereignisses; die Musik bleibt vorn.
  AUDIO_WAHN_DUCK: [0.42, 0, 1, 0.01, 'gain', 'REQ-AUD-02', 'Music level under the frenzy hit'], // REQ-AUD-02, 0 to 1 (Rummel): so weit geht die Musik beim Einschlag kurz zurück.
  AUDIO_PUBLIKUM_GAIN: [0.5, 0, 1.5, 0.01, 'gain', 'REQ-AUD-01', 'Crowd level'], // REQ-AUD-01, 0 to 1.5 (Rummel): Gemurmel bis tobende Menge.
} satisfies TrackTuningSpec;
