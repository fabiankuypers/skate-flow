/** Ringwellen auf den trockenen Fliesen des Freibads: x, z, Beginn (RUMMEL.t % 3600), Kraft. Geschrieben von northside.ts, gelesen von der Lichtshow. */
import { Vector4 } from 'three';
export const BADWELLEN: Vector4[] = Array.from({ length: 6 }, () => new Vector4(0, 0, -99, 0));
