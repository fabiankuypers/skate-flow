/** src/levels/primitives/rinne.ts: Fläche, Außenhaut, Lippenrand und Stirnseiten einer Rinne (lib/rinne.ts). uv: Meter längs, 0 bis 1 quer. */
import type { Vec3 } from '../../core/types';
import type { RinnePrim } from '../types';
import { face, grid } from '../lib/emit';
import { rinnenSchnitte } from '../lib/rinne';
import { type PrimCtx, styleOf } from './common';

export function buildRinne(p: RinnePrim, ctx: PrimCtx): void {
  const S = rinnenSchnitte(p), surf = styleOf(p, ctx, 'surface', 'transition'), haut = styleOf(p, ctx, 'wall', 'solid');
  const m = S[0]!.innen.length, kehle = (m - 3) / 2;
  grid(ctx.sink, surf, S.map((s) => s.innen.map((e) => e.p)), {
    normals: S.map((s) => s.innen.map((e) => e.n)),
    uv: (i, j) => [S[i]!.along, S[i]!.innen[j]!.q],
    // Der flache Boden bleibt fest, nur die Kehlen führen in den Vert.
    tagAt: (_i, j) => (j < kehle - 1 || j >= m - kehle ? 'transition' : 'solid'),
  });
  const neg = (n: Vec3): Vec3 => ({ x: -n.x, y: -n.y, z: -n.z });
  grid(ctx.sink, haut, S.map((s) => s.aussen), { normals: S.map((s) => s.innen.map((e) => neg(e.n))), uv: (i, j) => [S[i]!.along, S[i]!.innen[j]!.q] });
  for (const j of [0, m - 1]) grid(ctx.sink, haut, S.map((s) => [s.innen[j]!.p, s.aussen[j]!]), { expected: { x: 0, y: 1, z: 0 }, uv: (i) => [S[i]!.along, j ? 1 : 0] });
  for (const [s, k] of [[S[0]!, -1], [S[S.length - 1]!, 1]] as const) for (let j = 0; j + 1 < m; j++) {
    face(ctx.sink, haut, [s.innen[j]!.p, s.innen[j + 1]!.p, s.aussen[j + 1]!, s.aussen[j]!], { x: s.t.x * k, y: s.t.y * k, z: s.t.z * k }, { uvs: [[0, s.innen[j]!.q], [0, s.innen[j + 1]!.q], [0.3, s.innen[j + 1]!.q], [0.3, s.innen[j]!.q]] });
  }
}
