/** src/ui/format.ts: Zahlen und Zeiten in der Schreibweise der gewählten Sprache. */
import { zahl } from '../core/sprache';

/** "46,600" oder "46.600" */
export const formatScore = (n: number): string => zahl(Math.floor(n));

/** Restzeit: "2:00", "0:09". Rundet auf, damit 0:01 bis zum Schluss stehen bleibt. */
export function formatClock(clockS: number): string {
  const total = Math.max(0, Math.ceil(clockS - 1e-6));
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
}
