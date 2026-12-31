/**
 * src/data/bretter.ts: die verrückten Bretter. Flip zu Fuß wirft das alte weg, und das nächste aus dieser Liste kommt angeflogen,
 * eins verrückter als das andere. Gefahren wird mit allen gleich, sie sehen nur anders aus (Bilder: render/skater/wildeBretter.ts).
 */
export type BrettKlang = 'strom' | 'weich' | 'holz' | 'blech' | 'tasten' | 'platsch' | 'tuer' | 'schellen' | 'ente' | 'tuch' | 'sirene' | 'zisch' | 'ufo' | 'spuelung';
export interface WildesBrett { readonly id: string; readonly name: string; readonly klang: BrettKlang }

export const BRETTER = [
  { id: 'neon', name: 'Neonbrett', klang: 'strom' },
  { id: 'banane', name: 'Banane', klang: 'weich' },
  { id: 'surf', name: 'Surfbrett', klang: 'holz' },
  { id: 'buegel', name: 'Bügelbrett', klang: 'blech' },
  { id: 'pizza', name: 'Pizzastück', klang: 'weich' },
  { id: 'klavier', name: 'Klavier', klang: 'tasten' },
  { id: 'fisch', name: 'Frischer Fisch', klang: 'platsch' },
  { id: 'tuer', name: 'Haustür', klang: 'tuer' },
  { id: 'disco', name: 'Tanzfläche', klang: 'strom' },
  { id: 'baum', name: 'Weihnachtsbaum', klang: 'schellen' },
  { id: 'wanne', name: 'Badewanne', klang: 'ente' },
  { id: 'teppich', name: 'Fliegender Teppich', klang: 'tuch' },
  { id: 'blaulicht', name: 'Blaulicht', klang: 'sirene' },
  { id: 'hai', name: 'Hai', klang: 'platsch' },
  { id: 'rakete', name: 'Rakete', klang: 'zisch' },
  { id: 'reklame', name: 'Leuchtreklame', klang: 'strom' },
  { id: 'ufo', name: 'Ufo', klang: 'ufo' },
  { id: 'klo', name: 'Goldenes Klo', klang: 'spuelung' },
] as const satisfies readonly WildesBrett[];
export type BrettId = (typeof BRETTER)[number]['id'];

/** nr zählt die Würfe dieses Laufs: 0 = das eigene Brett (null). Nach dem letzten geht es von vorn los, dann schillert alles. */
export const wildesBrett = (nr: number): (typeof BRETTER)[number] | null => (nr > 0 ? BRETTER[(Math.floor(nr) - 1) % BRETTER.length]! : null);
export const brettRunde = (nr: number): number => (nr > 0 ? Math.floor((Math.floor(nr) - 1) / BRETTER.length) : 0);
