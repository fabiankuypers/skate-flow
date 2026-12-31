# Eine neue Bildwelt anlegen

Eine Map braucht drei Dinge: ein `EnvironmentPreset`, eine Theme-Datei in `src/look/themes/` und eine Funktion `dress()`, die Dekor setzt. Shader, Licht-Bake, Schatten, Nebel, Schienenprofile und Nachbearbeitung laufen danach von selbst.

**Sofort ansehen, ohne etwas zu schreiben:** Das Preset `tropen` gibt jedem Rohbau tropisches Licht, Wiese, Palmen, Waldrand und Hügel.
Im Level `environment: 'tropen'` setzen oder nur probeweise rendern:

```
dev/look.sh PROBE --nomeasure --query "map=canggu&umgebung=tropen&skater=0" --eye "30,1.4,80,60,1,78"
```

## Schritte

1. **Preset** in `src/levels/types.ts` bei `EnvironmentPreset` ergänzen, zum Beispiel `'canggu'`. Der Compiler zeigt danach drei Tabellen, die eine Zeile wollen: `ENV` in `src/render/lighting.ts`, `FOG_RANGE` und `FOG_DEFAULT` in `src/render/sky.ts` (dort auch `case 'canggu':` neben `'tropen'`). Die Zeile von `tropen` kopieren genügt, sie gilt nur als Rückfall.
2. **Theme** in `src/look/themes/canggu.ts`:

```ts
import { MEER, tropenTheme } from './tropen';
import { dressCanggu } from './cangguDress';

export const CANGGU_THEME = tropenTheme({
  id: 'canggu',
  zeit: 'nachmittag',                       // vormittag, nachmittag, abend, schwuel
  sun: { azimuthDeg: 250 },                 // 0 = Norden, 90 = Osten, 180 = Süden
  sky: { sea: MEER.brandung },              // nur, wenn dress() auch sea() aufruft
  surfaces: { sand: { tint: '#4a453f' } },  // schwarzer Vulkansand
  level: { brick: { wall: 'mossWall', surface: 'cobble' } },
  dress: dressCanggu,
});
```

3. In `src/look/theme.ts` eintragen: `THEMES = { ..., canggu: CANGGU_THEME }`.
4. Im Level `environment: 'canggu'` setzen.

Eine Welt außerhalb der Tropen füllt `LookTheme` direkt aus, Vorbild ist `themes/arroyo.ts`.

## Was von selbst passiert

- **Anschlüsse** (`rails.ts`): Die ersten und letzten 2 m jeder Schiene und Kante bekommen das helle Metallprofil mit dunkler Unterseite, Pfosten bekommen Fußplatten, von Hand gesetzte Kanten einen Randstreifen. Nichts aufrufen.
- **Sammelbuchstaben** blenden auf 25 %, wenn sie vor einem Anschluss oder nah in der Bildmitte stehen.
- **Licht**: Himmelslicht und ein Sonnenabprall werden beim Laden gebacken. Der Bereich reicht von -0,9 bis 21 m; eine höhere oder tiefere Map setzt `heights: [unten, oben]`.

## Level-Material zu Oberfläche (Tropen)

| MaterialId im Level | Boden | Wand |
|---|---|---|
| `concrete` | glatter Beton | Korallenbeton |
| `slopeConcrete` | Rampenbeton | Korallenbeton |
| `plazaTile` | Paras-Platten | Paras |
| `asphalt` | Asphalt | Korallenbeton |
| `brick` | Pflastersteine | bemooste Bruchsteinmauer |
| `granite` | Paras | Lavastein |
| `marble` | Sand | Korallenbeton |
| `woodPanel`, `maple` | Teakdielen | Teak |
| `metalPanel` | Wellblech, rostig | Wellblech |
| `roofTar` | Korallenbeton | Korallenbeton |

Mit `level` umhängen, mit `surfaces` Farbe, Kachelgröße, Rauheit und Abnutzung ändern. Alle Namen und Grundwerte stehen in `SPECS` in `surfaces.ts`.

## Baukasten

Koordinaten: x Osten, y oben, z Süden, Meter. `at(x, y, z, yaw)` liefert den Rahmen für Gebäude: Ursprung = Mitte der Vorderkante, yaw 0 blickt nach Süden, 90 nach Osten.

| Datei | Funktionen |
|---|---|
| `tropenFlora.ts` | `coconut`, `farCoconut`, `bananaPlant`, `frangipani`, `fernBush`, `clump`, `greenBelt`, `bougainvillea`, `riceField`, `riceTerraces`, `jungleWall`, `cliff`, `boulder`, `beach`, `sea` |
| `tropenBau.ts` | `warung`, `marketStall`, `bungalow`, `beachClub`, `pier`, `longboat`, `parasol`, `daybed`, `table`, `stool`, `surfRack`, `stringLights`, `stoneWall`, `roof`, `leanTo` |
| `parts.ts` | `facade`, `awning`, `acUnit`, `waterTank`, `utilityPole`, `fence`, `patch`, `planter`, `crate`, `dish` und mehr |
| `town.ts` | `house`, `mass`, `tower`, `hills` (mit `'hillGreen'` und Winkelbereich) |
| `rails.ts` | `leadTo`: Belagwechsel, der auf eine Schiene zuführt |
| `ortBau.ts` | Boden: `panel`, `disc`, `court`, `waveBand`, `bed`, `stains`, `drift`. Rampen: `rampMural`, `rampWear`, `onRamp`, `bankWear` (alle Schrägen auf einmal). Straße: `scooter`, `islandPole`, `cableRun`, `aBoard`, `featherFlag`, `pennants`, `laundry`, `pot`. Läden: `shopfront`, `nightStall`, `foodCart`, `paintedWall`, `frieze`, `bambooArch`, `thatchHip`, `sail`, `bale`. Licht: `lightChain`, `lampion`, `bulb`. Hafen: `longtail`, `ferry`, `pilings`, `container`, `openShed`, `forklift`, `pallet`, `cargo`, `ropeCoil`, `tyre`, `buoy`. Ferne: `berg` (`steil` über 1 Vulkan, unter 1 Felseninsel). Frei geformte Körper: `loft` |
| `ortKunst.ts` | Bildtafeln je Ort: `placeSign`, `mural`, `placeQuad`. Ein neuer Ort bekommt einen eigenen Atlas |
| `kit.ts` | `quad`, `box`, `block`, `tube`, `wire`, `decal`, `floor`, `leaf` für Eigenes |

Alles kommt einmal in `dev/tropen-szene.ts` vor. Ansehen: `dev/look.sh T --nomeasure --query "map=tropen&skater=0" --eye "x,y,z,zielx,ziely,zielz;…"`.

**Meer:** `beach()` vom Land bis zur Wasserlinie, dann `sea()` mit derselben Linie, etwa 0,5 m landeinwärts, damit das Wasser unter den Sand läuft. `slope` steuert, wie schnell es tief wird: 0,05 Sandstrand, 0,4 Riffkante. `sky.sea` färbt Wasser und Horizont.

**Klippe:** Der Linienzug läuft von außen gesehen von rechts nach links. Oben eine Fläche aus `grass` darauflegen, `notch` höhlt den Fuß aus.

**Pier und Podest:** Was befahrbar ist, gehört ins Level. `pier(..., { deck: false })` stellt nur Pfähle und Balken darunter.

**Lampen:** `kit.lamp(...)` backt warmes Licht in Boden und Wände (kostet beim Fahren nichts), `kit.halo(...)` setzt den Lichthof. Material `glow` leuchtet selbst.

**Hügel mit Winkelbereich:** `hills()` schneidet am Anfang und Ende gerade ab. Die Höhe dort auf fast 0 auslaufen lassen, sonst schwebt eine Kante in der Luft (Vorbild `cangguDress.ts`).

**Ruhiges Wasser:** `sea(..., { calm: true })` für Häfen, ohne Brandung am Ufer.

**Prüfkameras:** Kamerapunkte je Map stehen in `dev/look-kameras-orte.json`. Ansehen: `dev/look.sh <Runde> --map canggu --nomeasure --cams C1,C3`, freie Blicke mit `--eye`.

## Regeln

- Dekor hat keine Kollision. Stämme und feste Teile mindestens 1,6 m neben Schienen und Kanten, Fahrspuren frei bis 5 m Höhe. In `tests/lookOrte.test.ts` die neue Map in die Liste eintragen: geprüft werden Fahrspuren bis 5 m Höhe, Schienen, Materialien, Menüflug und Dreieckszahl.
- Ein Gebäude vor einem festen Quader der Map: Wand mit `cuts` ausschneiden und eine Fassade mit Tiefe einsetzen (Vorbild `ARROYO_CUTS`).
- Bezahlbar bleiben: Reis und Laub sind die teuersten Teile. `riceField` mit `spacing: 0.8` und mehr, sobald es weiter als 20 m von der Spur liegt; im Hintergrund `farCoconut` und `jungleWall`.
- Felder und sakrale Orte bleiben außerhalb der Fahrflächen, keine echten Marken auf Schildern.
- Neue Texturen nur CC0, 1024 px, Kennwerte in `texData.ts`, Zeile in `public/CREDITS.md`. Geladen wird nur, was ein Theme benutzt.
- Danach messen: `dev/look.sh <Runde> --fahrt` und im echten Spiel `node tools/tempo.mjs --port=5291` (beides auf dem M5).

## Zwischenbilder (31.12.2026)

`zwischenbild.ts` macht aus dem letzten vollen Bild das nächste: Jeder Punkt wandert dorthin, wo ihn die neue Kamera sieht. Kostet 0,3 statt 4 bis 6 ms. `render/takter.ts` schaltet es nur ein, wenn der Rechner den Takt des Bildschirms nicht hält, und `app/session.ts` erlaubt es nur in der freien Fahrt (keine Szenen, kein geteilter Bildschirm).

- Fahrer und Brett bewegen sich anders als die Welt: Sie werden an der Achse Brett–Kopf (`LOOK.lookFigur`, `lookFigurK`) und an der Lage des Bretts (`BRETT`) erkannt. Neue Teile weit außerhalb davon ziehen Schlieren.
- Was nicht im Tiefenbild steht (Glas, Funken, Umriss), wandert mit dem, was dahinter liegt. Der Umriss des Fahrers wird an seiner Farbe erkannt (`durchblick.ts`): Wer die ändert, ändert sie auch im Shader.
- Zieht etwas dicht vor der Kamera vorbei, meldet das die Nahprobe, dann kommen sechs volle Bilder.
- Prüfen: Bildpaare mit `tools/nachfahrt.mjs --paare`, auf dem echten Bildschirm mit `tools/anzeige.mjs`. `window.__werk.TEMPO.fest = 2` stellt es fest ein.
- Ohne Wirkung waren am selben Tag (Uluwatu, 5,7 ms): ferne Pflanzen gröber (0,1 bis 0,3 ms), zweifache statt vierfacher Kantenglättung (nichts), ohne Umriss, Menschen oder bewegte Schatten (je bis 0,3 ms). Rund 60 % kostet das Einfärben der Punkte.
