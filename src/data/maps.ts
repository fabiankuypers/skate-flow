/** src/data/maps.ts: alle Karten in der Reihenfolge der Auswahl. `ready` = ladbar (src/levels/registry.ts). */
import type { MapId } from '../core/types';

export interface MapInfo {
  readonly id: MapId;
  readonly name: string;
  readonly place: string;
  /** Ein ganzer, sofort verständlicher Satz für die Auswahl. */
  readonly text: string;
  readonly ready: boolean;
}

export const MAPS: readonly MapInfo[] = [
  { id: 'arroyo', name: 'Arroyo', place: 'Los Angeles', text: 'Über den Dächern der Filmstadt: Kranausleger, Hochspannung und ein Donut, groß wie ein Haus.', ready: true },
  { id: 'kohPhangan', name: 'Koh Phangan', place: 'Thailand', text: 'Vollmond über dem Hafen: vom Karstfelsen zweimal um den Mond bis in den Nachtmarkt.', ready: true },
  { id: 'sriThanu', name: 'Sri Thanu', place: 'Koh Phangan', text: 'Geschwungene Geländer am Strand, Palmdächer und ein großer Gong, der dich vom Sand auf den Berg wirft.', ready: true },
  { id: 'ubud', name: 'Ubud', place: 'Bali', text: 'Reisterrassen, Baumhäuser und Lianenseile, am Ende springst du den Wasserfall hinunter.', ready: true },
  { id: 'canggu', name: 'Canggu', place: 'Bali', text: 'Bambustürme, Villendächer und ein Riesendrachen, und die Brandung kannst du grinden.', ready: true },
  { id: 'uluwatu', name: 'Uluwatu', place: 'Bali', text: 'Von der Klippe am Seil durchs Felsentor, unter dir das Meer und die größte Welle Balis.', ready: true },
  { id: 'regenbogen', name: 'Regenbogen', place: 'Über den Wolken', text: 'Nachts wird hier der Regenbogen gedruckt, mitten in einem Lichterfest. Skate durch Papier-Halfpipes und flieg durch das Riesenplakat!', ready: true },
  { id: 'laternenbucht', name: 'Laternenbucht', place: 'Vietnam', text: 'Ein Drache trägt dich vom Tempelhügel über tausend Laternen bis ans Meer, und eine Riesenlaterne hebt dich wieder hinauf.', ready: true },
  { id: 'northside', name: 'Northside Pool', place: 'Los Angeles', text: 'Das leere Freibad bei Nacht: tiefes Becken, Zehnmeterturm und schwebende Sprunginseln über dem Wasser.', ready: true },
  { id: 'galleria', name: 'Galleria', place: 'Los Angeles', text: 'Achterbahn unter der Glaskuppel: flieg durch Portale und grinde mitten durch den Riesendonut.', ready: true },
  { id: 'stahlwerk', name: 'Stahlwerk', place: 'Los Angeles', text: 'Glühende Hochöfen und Hochspannung: reite die elektrischen Kranbahnen unter dem Hallendach.', ready: true },
  { id: 'westside', name: 'Parkhaus Westside', place: 'Los Angeles', text: 'Acht Decks im Taxi-Tornado, und ganz oben wartet der Neon-Heliport mit Turbo-Brücken.', ready: true },
  { id: 'oper', name: 'Opernplatz', place: 'Los Angeles', text: 'Von der Freitreppe bis in die Kronleuchter: grinde goldene Notenlinien unter der Riesendiva.', ready: true },
  { id: 'kronenturm', name: 'Kronenturm', place: 'Los Angeles', text: 'Acht schwebende Himmelsinseln mit eigenen Regeln, Portalen, Himmelsring und Kometenflug bis in die Halle.', ready: true },
];

export const MAP_IDS: readonly MapId[] = MAPS.map((m) => m.id);
export const isMapId = (id: string): id is MapId => (MAP_IDS as readonly string[]).includes(id);
export const mapInfo = (id: MapId): MapInfo => MAPS.find((m) => m.id === id) as MapInfo;
