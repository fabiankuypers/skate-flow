/** src/audio/playlist.ts: die mitgelieferten Stücke (alle CC0, public/CREDITS.md, Abschnitt Ton). */
import type { MusikTitel } from './types';

export interface Stueck extends MusikTitel {
  readonly datei: string;
}

export const STUECKE: readonly Stueck[] = [
  { datei: 'musik-punk.m4a', titel: 'Punk', kuenstler: 'HoliznaCC0' },
  { datei: 'musik-grunge.m4a', titel: 'Grunge', kuenstler: 'HoliznaCC0' },
  { datei: 'musik-fastsong.m4a', titel: 'Fast Cheerful Punk Rock', kuenstler: 'annandistance' },
  { datei: 'musik-freshfit.m4a', titel: 'Fresh Fit', kuenstler: 'HoliznaCC0' },
  { datei: 'musik-endlessgrind.m4a', titel: 'Endless Grind', kuenstler: 'HoliznaCC0' },
];
