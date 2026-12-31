/** Der Speicherzeiger ist die nächste Station, ab eins. Am Bauende wartet er auf die nächste Datenzeile. */
import type { MapId } from '../core/types';
import { SZENEN_ZAHL, type StoryProgress } from '../save/types';
import type { FilmId } from '../film/filme';
import type { TurnierDef } from '../turnier/typen';
import { CAB, POOL, PRIME, SCHICHT } from './turniere';
import { AUFTRAEGE } from './kapitel';

export type Station =
  | {art:'tafel';id:string;karte:MapId;text:string}
  | { art: 'film'; id: FilmId; text: string }
  | { art: 'auftrag'; id: string; karte: MapId; nr: number; text: string }
  | { art: 'turnier'; id: string; turnier: TurnierDef; text: string };
const auftrag = (nr: number, karte: MapId = 'arroyo'): Station => {
  const { id, text } = AUFTRAEGE[nr]!;
  return { art: 'auftrag', id, nr, karte, text };
};
export const FOLGE: readonly Station[] = [
  { art: 'film', id: 'K1_S01', text: 'Sieh, warum der Kurier so gern ans Freibad liefert.' },
  auftrag(0),
  { art: 'film', id: 'K1_S02', text: 'Rudi will an der Marktecke sehen, ob du vor seinem letzten Bissen zurück bist.' },
  auftrag(1),
  auftrag(2),
  auftrag(3),
  auftrag(4),
  { art: 'film', id: 'K1_S03', text: 'Rudi hat im Park noch eine Idee für den Weg zum Freibad.' },
  auftrag(5),
  auftrag(6),
  auftrag(7),
  auftrag(8),
  auftrag(9),
  { art: 'film', id: 'K1_S04', text: 'Am Freibad braucht Block 9 einen vierten Fahrer, um starten zu dürfen.' },
  { art: 'film', id: 'K2_S01', text: 'Finde am Becken heraus, warum Kaiser die Kinder aussperrt.' },
  auftrag(10, 'northside'),
  auftrag(11, 'northside'),
  auftrag(12, 'northside'),
  auftrag(13, 'northside'),
  { art: 'turnier', turnier: POOL, id: 'K2_TQ', text: 'Komm im Freibad unter die besten vier, damit Block 9 weiterfährt.' },
  auftrag(14, 'northside'),
  { art: 'turnier', turnier: POOL, id: 'K2_TH', text: 'Gewinne das Halbfinale am Becken, um Kaiser herauszufordern.' },
  { art: 'film', id: 'K2_S02', text: 'Am Turm fehlt Block 9 noch eine Fahne fürs Finale.' },
  auftrag(15, 'northside'),
  { art: 'turnier', turnier: POOL, id: 'K2_TF', text: 'Besiege Kaiser bei steigendem Wasser und öffne das Freibad für alle.' },
  { art: 'film', id: 'K2_S03', text: 'Sieh am Freibad, wen Kaiser durchs Tor lassen muss.' },
  { art: 'film', id: 'K3_S01', text: 'In der Galleria will Val dich aus seinem Bild schieben.' },
  auftrag(16, 'galleria'),
  auftrag(17, 'galleria'),
  auftrag(18, 'galleria'),
  auftrag(19, 'galleria'),
  { art: 'turnier', turnier: PRIME, id: 'K3_TQ', text: 'Komm in der Galleria unter die besten vier, um Prime herauszufordern.' },
  auftrag(20, 'galleria'),
  { art: 'turnier', turnier: PRIME, id: 'K3_TH', text: 'Gewinne das Halbfinale in der Galleria, um gegen Val anzutreten.' },
  { art: 'film', id: 'K3_S02', text: 'Finde an Vals Plakat den höchsten Haken für die Fahne.' },
  auftrag(21, 'galleria'),
  { art: 'turnier', turnier: PRIME, id: 'K3_TF', text: 'Folge Val vom Schaufenster zum Brunnen. Hol im Licht mehr Punkte als er!' },
  { art: 'film', id: 'K3_S03', text: 'Sieh, wie Val die Galleria öffnet und wer am Kiosk wartet.' },
  { art: 'film', id: 'K3_S04', text: 'Am Kiosk will die Frau mit den Kopfhörern dich interviewen.' },
  auftrag(22, 'galleria'),
  { art: 'film', id: 'K3_S05', text: 'Finde an der Waschanlage heraus, warum Cass euer Tor bemalt.' },
  { art: 'film', id: 'K4_S01', text: 'Wanda entdeckt in der Halle, wie Breaker den nächsten Umbau ankündigt.' },
  auftrag(23, 'stahlwerk'),
  auftrag(24, 'stahlwerk'),
  auftrag(25, 'stahlwerk'),
  auftrag(26, 'stahlwerk'),
  { art: 'turnier', turnier: SCHICHT, id: 'K4_TQ', text: 'Komm im Stahlwerk unter die besten vier, um gegen die Nachtschicht weiterzufahren.' },
  auftrag(27, 'stahlwerk'),
  { art: 'turnier', turnier: SCHICHT, id: 'K4_TH', text: 'Gewinne das Halbfinale im Stahlwerk, damit Breaker gegen dich antreten muss.' },
  { art: 'film', id: 'K4_S02', text: 'Am Kransteg brauchst du den richtigen Haken fürs Finale.' },
  auftrag(28, 'stahlwerk'),
  { art: 'turnier', turnier: SCHICHT, id: 'K4_TF', text: 'Besiege Breaker! Ab der Hälfte wechseln die Rampen schneller.' },
  { art: 'film', id: 'K4_S03', text: 'Sieh, wem Breaker das Tor öffnet und wer dich draußen erwartet.' },
  { art: 'film', id: 'K4_S04', text: 'Erfahre, wer Mikas Bruder ist und wer den Bon bezahlt.' },
  auftrag(29, 'northside'),
  {art:'tafel',id:'K5_S01',karte:'northside',text:'Cass öffnet die ganze Stadt, wenn Block 9 die letzten drei Teams schlägt. Sub sagt ohne Rückfrage zu, obwohl eine Niederlage alle Parks wieder schließt.'},
  {art:'tafel',id:'K5_S02',karte:'westside',text:'Lio und Nino Ferro fahren für Cab 44 und beenden jeden Satz zusammen. Ihr Taxi haut gerade mit deinem Essen ab.'},
  auftrag(30,'westside'),auftrag(31,'westside'),auftrag(32,'westside'),auftrag(33,'westside'),
  {art:'turnier',turnier:CAB,id:'K5_TQ',text:'Komm mit deinem besseren Lauf unter die besten vier.'},
  auftrag(34,'westside'),
  {art:'turnier',turnier:CAB,id:'K5_TH',text:'Hol im Halbfinale mehr Punkte als Nino Ferro.'},
  auftrag(35,'westside'),auftrag(36,'westside'),
  {art:'tafel',id:'K5_S03',karte:'westside',text:'Die Brüder öffnen das Parkhaus und malen einen gelben Streifen auf dein Brett. Wanda erfährt erst jetzt von der Wette.'},
  {art:'tafel',id:'K6_S01',karte:'oper',text:'Maestro dirigiert die Logenplätze und hält sich bei jedem falschen Ton die Ohren zu. Sub zeigt den Fotografen seine neue Jacke und verpasst den Einsatz.'},
  auftrag(37,'oper'),auftrag(38,'oper'),auftrag(39,'oper'),auftrag(40,'oper'),
  auftrag(41,'oper'),auftrag(42,'oper'),auftrag(43,'oper'),auftrag(44,'oper'),
  {art:'tafel',id:'K6_S02',karte:'oper',text:'Maestro malt einen weinroten Streifen aufs Brett und reicht Sub die Hand. Sub sieht nur Cass und fordert ihn zum Rennen heraus.'},
  auftrag(45,'oper'),
  {art:'tafel',id:'K6_S03',karte:'oper',text:'Cass zersägt Subs Brett und sperrt alle Parks wieder zu. Zum ersten Mal ist es auf dem Platz ganz still.'},
  auftrag(46),auftrag(47,'galleria'),auftrag(48),auftrag(49,'northside'),auftrag(50,'stahlwerk'),
  {art:'tafel',id:'K7_S01',karte:'arroyo',text:'Cass hat Mika den Strom abgedreht. Sub entschuldigt sich für die Wette und zieht das Kabel für ihren Piratensender aufs Dach.'},
  auftrag(51),auftrag(52),
  {art:'tafel',id:'K7_S02',karte:'arroyo',text:'An der Waschanlage warten Kaiser, Val, Breaker und die Zwillinge mit dem geklebten Brett. Sub entschuldigt sich beim Maestro und gibt ihm die Hand.'},
  {art:'tafel',id:'K8_S01',karte:'kronenturm',text:'Block 9 steht wieder zusammen vor dem Kronenturm. Cass hat die Aufzüge gesperrt, aber im Büro ist gleich Feierabend.'},
  auftrag(53,'kronenturm'),auftrag(54,'kronenturm'),auftrag(55,'kronenturm'),auftrag(56,'kronenturm'),
  auftrag(57,'kronenturm'),auftrag(58,'kronenturm'),auftrag(59,'kronenturm'),
  {art:'tafel',id:'K8_S02',karte:'kronenturm',text:'Mika fragt dich am Mikrofon, welcher Name auf die Tafel soll. Über euch löst sich die Krone.'},
  auftrag(60,'kronenturm'),auftrag(61,'kronenturm'),
  {art:'tafel',id:'K8_S03',karte:'kronenturm',text:'Alle Tore sind offen. Cass bestellt sein erstes Sandwich und hat nur vierzehn Dollar fünfundzwanzig dabei.'},
];

export function ziel(s: StoryProgress): number {
  if (s.weg) return s.weg.station;
  if (s.auftrag >= 10 || s.szenen > 0) return 14;
  if (s.auftrag >= 3) return schon(7, s.auftrag) ? 8 : 7;
  return s.auftrag === 2 ? 6 : s.auftrag === 1 ? 3 : 1;
}

/** Die ganze Geschichte ist geschafft, auch wenn gerade ein Kapitel von vorn läuft. */
export const durchgespielt = (s: StoryProgress): boolean => ziel(s) > FOLGE.length || s.szenen >= SZENEN_ZAHL;

// Alter Manual, Beet und kurzer Grind gelten weiter. Nur der ganze Grind ist neu.
const schon = (nr: number, alt: number): boolean => (nr === 7 && alt >= 7) || (nr === 10 && alt >= 4) || (nr === 11 && alt >= 5);
export function danach(s: StoryProgress, nr = ziel(s)): number {
  const alt = s.weg?.alt ?? s.auftrag;
  do { nr++; } while (schon(nr, alt));
  return nr;
}
export function abgeschlossen(s: StoryProgress, nr: number, gold=false): StoryProgress {
  const st = FOLGE[nr - 1];
  if (!st || ziel(s) !== nr) return s;
  const sieg = st.art === 'turnier' && st.id.endsWith('_TF')?st.turnier.karte:st.id==='K5_TF'?'westside':st.id==='K6_TF'?'oper':st.id==='K8_TF2'?'kronenturm':null;
  const siege = sieg ? [...new Set([...(s.siege ?? []), sieg])] : s.siege;
  const kronen = gold && st.art==='auftrag' ? [...new Set([...(s.kronen??[]),st.id])] : s.kronen;
  return { ...s, ...(kronen ? {kronen} : {}), ...(siege ? {siege, status: Math.max(s.status,siege.length)} : {}), auftrag: st.art === 'auftrag' ? Math.max(s.auftrag, st.nr + 1) : s.auftrag,
    szenen: Math.max(s.szenen, FOLGE.slice(0, nr).filter((a) => a.art === 'film'||a.art==='tafel').length),
    weg: { ...s.weg, ...(st.id==='K3_S05'?{galleriaFertig:true}:{}), version: 3, station: danach(s, nr), alt: s.weg?.alt ?? s.auftrag } };
}
