/**
 * Riesenschleudern der Storykarten: Feld am Boden, aufsteigende Lichtreifen und eine Kette leuchtender Flugringe genau auf der Flugbahn.
 * Ein Licht läuft die Kette hinauf und zeigt die Richtung. Fliegt der Fahrer hindurch, springt der Ring auf. Weich, kein Blitzen.
 */
import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import { flugpunkt, ringAnteil } from '../../../levels/schleudern';
import { schleudern } from '../bau';
import type { Buehne } from '../leben';
import { RUMMEL } from '../rummel';
import type { Laune } from './werkzeug';

const REIFEN = 4;
export function flugringe(b: Buehne, g: Group, l: Laune, built: BuiltLevel, farben: readonly [string, string]): void {
  const alle = (built.def.launchers ?? []).filter((e) => e.meer === undefined);
  // Was in den Bühnenspielen ruht, steckt in einem eigenen Stück und verschwindet dort ganz.
  const teil = (gilt: (e: (typeof alle)[number]) => boolean): Group => b.stueck((k) => schleudern(k, { ...built, def: { ...built.def, launchers: alle.filter(gilt) } }, farben), g);
  const fest = teil((e) => !e.ruhtInBuehne && !e.himmel), himmel = alle.some((e) => e.himmel) ? teil((e) => !!e.himmel) : null;
  const ruhend = alle.some((e) => e.ruhtInBuehne) ? teil((e) => !!e.ruhtInBuehne) : null, weg = (e: { readonly ruhtInBuehne?: boolean; readonly himmel?: boolean }): number => ((e.ruhtInBuehne && RUMMEL.buehne) || (e.himmel && RUMMEL.eigenRuhe) ? 0 : 1);
  const orte = alle.flatMap((e) => Array.from({ length: e.ringe ?? 0 }, (_, i) => {
    const q = ringAnteil(i, e.ringe!), p = flugpunkt(e, q), a = flugpunkt(e, q - 0.01), c = flugpunkt(e, q + 0.01);
    const vor = new Vector3(c.x - a.x, c.y - a.y, c.z - a.z).normalize();
    return { p: new Vector3(p.x, p.y + 0.9, p.z), q: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), vor), i, e, auf: 0 };
  }));
  const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.24, metalness: 0.55 });
  // Lackierter Metallreif aus zwölf Rohrstücken mit verschraubten Schellen, innen liegt ein Leuchtband. Das Tageslicht formt ihn, das Lauflicht glimmt darin.
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', `float rgHell = max( vColor.r, max( vColor.g, vColor.b ) );\ndiffuseColor.rgb *= min( vColor.rgb, vColor.rgb / max( rgHell, 1e-3 ) );
float rgS = ( 0.5 - abs( fract( vUv.x * 12.0 ) - 0.5 ) ) * 1.73, rgA = max( fwidth( rgS ), 1e-3 ), rgF = 1.0 - smoothstep( 0.02, 0.06, rgA );
float rgM = 1.0 - smoothstep( 0.1 - rgA, 0.1 + rgA, rgS ), rgT = rgM * smoothstep( 0.006, 0.012, rgS );
vec2 rgB = vec2( rgS - 0.055, ( fract( vUv.y * 6.0 ) - 0.5 ) * 0.157 );
float rgR = fract( sin( dot( floor( vUv * vec2( 420.0, 26.0 ) ), vec2( 12.9, 78.2 ) ) ) * 43758.5 ), rgW = 0.5 + 0.5 * sin( vUv.x * 81.0 + 3.0 * sin( vUv.x * 19.0 ) );
diffuseColor.rgb *= 0.62 + 0.2 * rgW + 0.1 * rgR * rgF;
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.34, 0.35, 0.37 ) * ( 0.8 + 0.3 * rgR ), rgM );
diffuseColor.rgb *= 1.0 - 0.75 * rgF * ( rgM - rgT + smoothstep( 0.012, 0.0, abs( rgS - 0.108 ) ) );
diffuseColor.rgb *= 1.0 + 0.5 * rgF * rgT * ( 1.0 - smoothstep( 0.014, 0.02, length( rgB ) ) ) - 0.5 * rgF * rgT * smoothstep( 0.02, 0.024, length( rgB ) ) * ( 1.0 - smoothstep( 0.026, 0.034, length( rgB ) ) );
float rgL = ( 1.0 - smoothstep( 0.045, 0.06, abs( vUv.y - 0.5 ) ) ) * ( 1.0 - rgM );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.3 + 0.16 * rgW, 0.5, rgM );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * ( 0.03 + 0.55 * max( 0.0, rgHell - 0.9 ) + 1.1 * rgL );');
  };
  m.name = 'spektakel:flugringe';
  const n = orte.length + alle.length * REIFEN, netz = new InstancedMesh(new TorusGeometry(3.3, 0.15, 8, 56), m, n);
  netz.name = 'flugringe';
  // Farben sofort anlegen: Wird das Material vor dem ersten Bild übersetzt, fehlt ihm sonst vColor.
  for (let i = 0; i < n; i++) netz.setColorAt(i, new Color('#ffffff'));
  netz.frustumCulled = false;
  g.add(netz);
  const M = new Matrix4(), S = new Vector3(), P = new Vector3(), flach = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0, 1, 0));
  const c = new Color(), eins = new Color(farben[0]), zwei = new Color(farben[1]);
  b.jeBild((t) => {
    if (himmel) himmel.visible = !(RUMMEL.eigenRuhe || RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern);
    fest.visible = netz.visible = !(RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern);
    if (RUMMEL.ohneSchwung || RUMMEL.ohneSchleudern) { if (ruhend) ruhend.visible = false; return; }
    if (ruhend) ruhend.visible = !RUMMEL.buehne;
    orte.forEach((o, i) => {
      const d = Math.hypot(RUMMEL.x - o.p.x, RUMMEL.y + 0.9 - o.p.y, RUMMEL.z - o.p.z);
      if (d < 4.6 && RUMMEL.luft) o.auf = 1;
      o.auf *= Math.exp(-l.dt / 0.7);
      const lauf = Math.max(0, Math.sin(t * 3.4 - o.i * 0.95)) ** 3, s = (1 + 0.06 * l.takt + 0.1 * lauf + 1.1 * o.auf) * weg(o.e);
      netz.setMatrixAt(i, M.compose(o.p, o.q, S.set(s, s, s * (1 - 0.6 * o.auf))));
      netz.setColorAt(i, c.copy(o.i % 2 ? zwei : eins).multiplyScalar(0.85 + 0.9 * lauf + 1.6 * o.auf));
    });
    alle.forEach((e, j) => {
      const r = Math.min(e.rect.x1 - e.rect.x0, e.rect.z1 - e.rect.z0) / 6.6;
      for (let i = 0; i < REIFEN; i++) {
        const u = (t * 0.55 + i / REIFEN) % 1, k = r * (1.15 - 0.35 * u) * Math.min(1, (1 - u) * 5) * weg(e);
        P.set((e.rect.x0 + e.rect.x1) / 2, e.y + 0.15 + 6.5 * u * u, (e.rect.z0 + e.rect.z1) / 2);
        netz.setMatrixAt(orte.length + j * REIFEN + i, M.compose(P, flach, S.set(k, k, k)));
        netz.setColorAt(orte.length + j * REIFEN + i, c.copy(i % 2 ? zwei : eins).multiplyScalar(0.7 + 0.9 * (1 - u)));
      }
    });
    netz.instanceMatrix.needsUpdate = true;
    if (netz.instanceColor) netz.instanceColor.needsUpdate = true;
  });
}
