/**
 * src/levels/weit/runde.ts: der Kreislauf jeder Karte. Jeder Ort hat einen Grund, warum hier Leinen hängen und Schleudern stehen, und
 * eine Runde, die genau diese Orte verbindet und wieder am Start endet. Wer alle Stationen schafft (Reihenfolge egal), weckt den Ort:
 * Die Leinen leuchten, das Großereignis beginnt, und mit jeder Runde bleibt die Karte ein Stück wilder.
 * Fahrkern, Bild und Anzeige lesen dieselbe Liste.
 */
import type { MapId, Vec3 } from '../../core/types';
import type { BuiltLevel } from '../types';

export interface Station {
  /** Gap oder Schleuder, die als geschafft zählt. */
  readonly id: string;
  /** Kurz und eindeutig, steht unter der Wahnsinn-Leiste. */
  readonly name: string;
  /** Leine, die danach leuchtet. */
  readonly rail?: string;
  /** Die Runde befährt die Leine vom letzten Punkt aus. */
  readonly rueckwaerts?: boolean;
  /** Absprungplatz, falls es keine Leine und keine Schleuder ist. */
  readonly ort?: Vec3;
}
export interface Welt {
  /** Warum es diesen Ort gibt, in einem Satz. Steht beim Start im Bild. */
  readonly satz: string;
  /** Was herumfliegt und warum man es will. */
  readonly beute: string;
  readonly stationen: readonly Station[];
}

export const WELTEN: Readonly<Partial<Record<MapId, Welt>>> = {
  arroyo: {
    satz: 'Das ganze Viertel ist ein Filmset, und du bist der Stunt.',
    beute: 'Die Donuts sind vom Catering.',
    stationen: [
      { id: 'A-W07', name: 'Durch den Donut', ort: { x: 76, y: 16, z: -25 } }, { id: 'A-W04', name: 'Lastenseil', rail: 'A-LASTSEIL' },
      { id: 'A-W02', name: 'Kranausleger', rail: 'A-KRAN' }, { id: 'A-GEYSIR', name: 'Geplatzter Hydrant' },
    ],
  },
  kohPhangan: {
    satz: 'Die letzte Fähre fährt heute Nacht zum Mond.',
    beute: 'Leuchtringe sind hier das Fahrgeld.',
    stationen: [
      { id: 'K-W01', name: 'Zweimal um den Mond', rail: 'K-MONDSEIL' }, { id: 'K-W02', name: 'Fährseil', rail: 'K-FAEHRSEIL' }, { id: 'K-W03', name: 'Laternenseil', rail: 'K-LATERNEN', rueckwaerts: true },
      { id: 'K-NETZ', name: 'Fischernetz' }, { id: 'K-W05', name: 'Hafenkran', rail: 'K-HAFENKRAN' }, { id: 'K-RAKETE2', name: 'Raketenrampe der Fähre' },
    ],
  },
  sriThanu: {
    satz: 'Der Berg schickt dich ans Meer, und der große Gong schickt dich wieder hinauf.',
    beute: 'Die Muscheln legen die Leute hier als Dankeschön aus.',
    stationen: [
      { id: 'S-W01', name: 'Wimpelleine', rail: 'S-WIMPEL' }, { id: 'S-W02', name: 'Bambusseil', rail: 'S-BAMBUS' }, { id: 'S-GONG', name: 'Großer Gong' }, { id: 'S-W04', name: 'Lianenseil', rail: 'S-LIANE' }, { id: 'S-KUPPEL', name: 'Dampfkuppel' },
    ],
  },
  laternenbucht: {
    satz: 'Der Drache trägt dich vom Tempel ans Meer, und eine Riesenlaterne hebt dich wieder hinauf.',
    beute: 'Die kleinen Laternen bringen beim Lichterfest Glück.',
    stationen: [
      { id: 'V-W01', name: 'Drachenseil', rail: 'V-DRACHENLEINE' }, { id: 'V-W03', name: 'Laternenseil', rail: 'V-LATERNENSEIL' }, { id: 'V-W04', name: 'Höhlentau', rail: 'V-HOEHLENTAU' }, { id: 'V-LATERNE2', name: 'Riesenlaterne am Karst' }, { id: 'V-W02', name: 'Bambusleitung', rail: 'V-BAMBUS' },
    ],
  },
  canggu: {
    satz: 'Das ganze Dorf baut an einem Drachen, und der Wind trägt dich im Kreis.',
    beute: 'Die Kokosnüsse schüttelt der Wind herunter.',
    stationen: [
      { id: 'C-W02', name: 'Bambusseil', rail: 'C-BAMBUSSEIL' }, { id: 'C-BRETT2', name: 'Surfbrettwippe West' }, { id: 'C-W01', name: 'Drachenleine', rail: 'C-DRACHEN', rueckwaerts: true }, { id: 'C-BRETT1', name: 'Surfbrettwippe am Turm' },
    ],
  },
  ubud: {
    satz: 'Das Wasser fällt ins Tal, und das Tal wirft dich wieder hinauf.',
    beute: 'Bananen locken den König der Affen an.',
    stationen: [
      { id: 'U-SCHAUKEL', name: 'Riesenschaukel' }, { id: 'U-W01', name: 'Dschungelseil', rail: 'U-TALSEIL' }, { id: 'U-W11', name: 'Schleusenseil', rail: 'U-SCHLEUSE' },
    ],
  },
  uluwatu: {
    satz: 'Die Klippe wirft dich ins Meer, und das Meer wirft dich zurück.',
    beute: 'Die Muscheln spült die Brandung bis nach oben.',
    stationen: [
      { id: 'L-W01', name: 'Klippenseil', rail: 'U-KLIPPENSEIL' }, { id: 'L-W02', name: 'Nadelseil', rail: 'U-NADELSEIL' }, { id: 'L-W03', name: 'Strandseil', rail: 'U-STRANDSEIL' }, { id: 'U-GEYSIRO', name: 'Klippengeysir' },
    ],
  },
  regenbogen: {
    satz: 'Hier wird der Regenbogen für morgen gedruckt, und du fährst ihn trocken.',
    beute: 'Die bunten Kreise lässt der Locher übrig.',
    stationen: [
      { id: 'R-W01', name: 'Einzugsband', rail: 'R-EINZUGSBAND' }, { id: 'R-W02', name: 'Regenbogenschienen', rail: 'R-GRUEN' }, { id: 'R-LOCHER', name: 'Locher' }, { id: 'R-W04', name: 'Abreißkante', rail: 'R-ABRISS' }, { id: 'R-W05', name: 'Aufwickler', rail: 'R-WICKEL' },
    ],
  },
  kronenturm: {
    satz: 'Über dem Dach schweben acht Inseln: Wer oben bleibt, gehört zum Himmel.',
    beute: 'Die goldenen Kronen funkeln über den Inseln.',
    stationen: [
      { id: 'T-SWOLKE', name: 'Wolkenlift' }, { id: 'T-HG1', name: 'Wolkenaufstieg', rail: 'T-HP1' }, { id: 'T-HGS', name: 'Sternenring', rail: 'T-HSTERN' }, { id: 'T-HGK', name: 'Kometenflug', rail: 'T-HKOMET' }, { id: 'T-THALLE', name: 'Tor in der Halle' },
    ],
  },
  oper: {
    satz: 'Das ganze Opernhaus ist deine Bühne, bis hinauf in die Kronleuchter.',
    beute: 'Goldene Noten fallen beim Singen aus der Kuppel.',
    stationen: [
      { id: 'O-TPROSZ', name: 'Bühnenportal' }, { id: 'O-HG1', name: 'Westliche Notenlinie', rail: 'O-HNOTEN1' }, { id: 'O-HG2', name: 'Östliche Notenlinie', rail: 'O-HNOTEN2' }, { id: 'O-HG3', name: 'Kronleuchter-Bogen', rail: 'O-HNOTEN3' }, { id: 'O-Lift', name: 'Bühnenaufzug' },
    ],
  },
  westside: {
    satz: 'Acht Decks im freien Fall, und oben wartet der Turbo-Heliport.',
    beute: 'Die Taxi-Münzen fliegen aus dem Wirbel.',
    stationen: [
      { id: 'W-TAUFZUG', name: 'Express-Aufzug' }, { id: 'W-HG1', name: 'Turbo-Brücke', rail: 'W-HNEON1' }, { id: 'W-HG2', name: 'Skyline-Bogen', rail: 'W-HNEON2' }, { id: 'W-HG3', name: 'Tornado-Sturz', rail: 'W-HNEON3' }, { id: 'W-TORNADO', name: 'Tornadoschacht' },
    ],
  },
  stahlwerk: {
    satz: 'Glühender Stahl und Hochspannung: Hier zieht dich jede Kranbahn auf Vollgas.',
    beute: 'Die Glühzahnräder springen aus den Hochöfen.',
    stationen: [
      { id: 'H-TGLUT', name: 'Ofentor West' }, { id: 'H-HG1', name: 'Hochspannungs-Kranbahn', rail: 'H-HSTROM1' }, { id: 'H-HG2', name: 'Glutschiene', rail: 'H-HSTROM2' }, { id: 'H-HG3', name: 'Abstich-Leine', rail: 'H-HSTROM3' }, { id: 'H-KATAPULT', name: 'Krankatapult' },
    ],
  },
  galleria: {
    satz: 'Achterbahn über den Läden: Grinde mitten durch den Riesendonut.',
    beute: 'Die Arcade-Chips glitzern unter der Glaskuppel.',
    stationen: [
      { id: 'G-TROLL', name: 'Neon-Aufzug' }, { id: 'G-HG1', name: 'Donut-Rutsche', rail: 'G-HDONUT1' }, { id: 'G-HG2', name: 'Kuppel-Bogen', rail: 'G-HDONUT2' }, { id: 'G-DONUT', name: 'Donutkanone' }, { id: 'G-LAUFSTEG', name: 'Laufstegtrampolin' },
    ],
  },
  northside: {
    satz: 'Das leere Freibad gehört heute Nacht dir: vom Becken bis über den Zehnmeterturm.',
    beute: 'Die Quietscheenten schwimmen in der Luft.',
    stationen: [
      { id: 'N-TTURM', name: 'Becken-Portal' }, { id: 'N-HG1', name: 'Himmelsrutsche', rail: 'N-HRUTSCH1' }, { id: 'N-HG2', name: 'Turmspirale', rail: 'N-HRUTSCH2' }, { id: 'N-BECKENKANONE', name: 'Beckenkanone' }, { id: 'N-DACHTRAMPOLIN', name: 'Dachtrampolin' },
    ],
  },
};

export const weltOf = (id: string): Welt | undefined => WELTEN[id as MapId];

/** Wo die Station beginnt: Leinenanfang, Mitte der Schleuder, Eingang eines Tors oder der genannte Absprungplatz. */
export function stationsOrt(built: BuiltLevel, s: Station): Vec3 {
  const r = s.rail ? built.rails.find((e) => e.id === s.rail) : undefined, l = built.def.launchers?.find((e) => e.id === s.id);
  const tor = built.def.tore?.find((e) => e.id === s.id);
  if (r) return s.rueckwaerts ? r.points[r.points.length - 1]! : r.points[0]!;
  if (l) return { x: (l.rect.x0 + l.rect.x1) / 2, y: l.y, z: (l.rect.z0 + l.rect.z1) / 2 };
  if (tor) return tor.ein;
  return s.ort ?? built.spawn.pos;
}
