/** Eine Achse je Gespräch. Alle Kameras bleiben auf derselben Seite der Blickachse.
 * x ist rechts im Bild, z zeigt zur Kamera. Die Orte sind relativ zur Mitte der Gruppe. */
import { Group, type Object3D } from 'three';
import type { Rolle } from './besetzung';
import { block, kurier } from './kurier';
import type { HandName, Miene, P3 } from './puppe';
import type { Einstellung, Film, Kamera, Regie } from './regie';

type Platz = readonly [x: number, z: number, schautZu: Rolle, yaw?: number];
type Aktion = (r: Regie) => void;

export function gespraech(id: string, ort: Film['ort'], mitte: P3, grad: number, plaetze: Partial<Record<Rolle, Platz>>) {
  const phi = (grad * Math.PI) / 180,
    c = Math.cos(phi),
    s = Math.sin(phi);
  const punkt = (x: number, y: number, z: number): P3 => [mitte[0] + c * x + s * z, mitte[1] + y, mitte[2] + c * z - s * x];
  const gib = (r: Regie, ding: Object3D, x: number, y: number, z: number) => r.gib(ding, r.welt, punkt(x, y, z), [0, phi, 0]);
  const kamera = (von: P3, auf: P3, brenn = 34): Kamera => ({ von: punkt(...von), auf: punkt(...auf), brenn, tiefe: 0.004 });
  const bild = (von: P3, auf: P3, brenn = 34, los?: Aktion, dauer = 2.6): Einstellung => ({
    kam: kamera(von, auf, brenn),
    dauer,
    ...(los ? { los } : {}),
  });
  function satz(
    nr: string,
    zu: Rolle,
    miene: Miene,
    geste: HandName,
    option: {
      kam?: Kamera;
      los?: Aktion;
      nach?: number;
      telefon?: boolean;
      platz?: Platz;
      links?: boolean;
    } = {},
  ): Einstellung {
    const wer = option.telefon ? 'sub' : (nr.split('_')[0]!.toLowerCase() as Rolle);
    if (!plaetze[wer] || !plaetze[zu]) throw new Error(id + '_' + nr + ' braucht ' + wer + ' und ' + zu);
    const [x, z] = option.platz ?? plaetze[wer]!;
    const seite = plaetze[zu]![0] > x ? 1 : -1;
    const kam: Kamera = option.kam ?? {
      von: punkt(x + seite * 1.03, 1.59, z + 1.32),
      auf: { wer, plus: [0, -0.13, 0] },
      brenn: 30,
      brennNach: 28,
      licht: 0.8,
    };
    return {
      zeile: id + '_' + nr,
      kam,
      vor: 0.28,
      nach: option.nach ?? 0.43,
      ...(option.telefon ? { quelle: 'telefon' as const } : {}),
      los(r) {
        const p = r.p(wer),
          partner = r.p(zu);
        const hand = option.links ? 'l' : 'r';
        if (!option.telefon) {
          p.blick(partner);
          partner.blick(p);
        }
        p.mienen(miene);
        r.bei(0.28, () => p.hand(hand, geste));
        r.bei(1.48, () => p.hand(hand, 'locker'));
        option.los?.(r);
      },
    };
  }
  const film = (aufbau: Aktion, ...bilder: Einstellung[]): Film => ({
    id,
    ort,
    bilder,
    besetzung: Object.fromEntries(Object.keys(plaetze).map((n) => [n, n as Rolle])),
    aufbau(r) {
      kurier(r, id !== 'K3_S01');
      for (const [wer, [x, z, zu, yaw]] of Object.entries(plaetze)) {
        const [a, b, d] = punkt(x, 0, z);
        r.p(wer)
          .stell(a, d, grad + (yaw ?? (plaetze[zu]![0] > x ? -125 : 125)), b)
          .blick(r.p(zu))
          .hand('lr', 'locker')
          .mienen('freundlich');
      }
      aufbau(r);
    },
  });
  return { punkt, gib, kamera, bild, satz, film };
}

/** Tischplatte mit dunkler Zarge. Alle Becher und Papiere stehen auf Höhe h. */
export function tisch(b: number, h: number, t: number): Group {
  const g = new Group();
  const platte = block('#a86437', b, 0.07, t);
  platte.position.y = h - 0.035;
  g.add(platte);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const fuss = block('#193338', 0.065, h - 0.07, 0.065);
      fuss.position.set(x * (b / 2 - 0.07), (h - 0.07) / 2, z * (t / 2 - 0.07));
      g.add(fuss);
    }
  return g;
}

/** Weiße Krone mit drei Spitzen, aus denselben Streifen wie die Tormarkierung. */
export function krone(): Group {
  const g = new Group();
  for (const [x, y, a, l] of [
    [0, 0, 0, 0.8],
    [-0.45, 0.21, 1.83, 0.49],
    [-0.34, 0.32, -0.65, 0.41],
    [-0.085, 0.4, 1.17, 0.48],
    [0.085, 0.4, -1.17, 0.48],
    [0.34, 0.32, 0.65, 0.41],
    [0.45, 0.21, -1.83, 0.49],
  ] as const) {
    const teil = block('#fff8e9', l, 0.064, 0.035);
    teil.position.set(x, y, 0);
    teil.rotation.z = a;
    g.add(teil);
  }
  return g;
}
