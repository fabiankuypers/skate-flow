/** Kronenturm: Glasbrüstung des Dachgartens und der Verkehr 78 Meter darunter. */
import { BufferAttribute, BufferGeometry, Color, Quaternion, Vector3 } from 'three';
import type { Buehne } from '../leben';
import { Vielfach } from '../eigenheit/basis';
import { schein, stelle, wahrzeichen } from './werkzeug';

const GOLD = '#d99a3a';
/** Fünf Meter hohes Glas zwischen Messingpfosten: Man fährt daran entlang wie an einer Wand und sieht in die Tiefe. */
export function glasbruestung(b: Buehne): void {
  wahrzeichen(b, (g) => {
    b.stueck((k) => {
      for (const s of [-1, 1]) {
        const x = 84 + 84.25 * s;
        for (let z = 0; z <= 64; z += 8) k.block('steel', x, 36, z, 0.22, 5.1, 0.22, GOLD);
        k.block('steel', x, 41, 32, 0.3, 0.2, 64.2, GOLD); k.block('steel', x, 36, 32, 0.26, 0.24, 64, GOLD);
        k.block('glow', x - 0.1 * s, 36.24, 32, 0.06, 0.06, 64, '#ffd28a');
      }
    }, g);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const s of [-1, 1]) { const x = 84 + 84.22 * s, n = pos.length / 3; pos.push(x, 36.2, 0, x, 36.2, 64, x, 41, 64, x, 41, 0); uv.push(0, 0, 64, 0, 64, 4.8, 0, 4.8); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(idx);
    stelle(b, geo, schein('turmglas', {}, 'varying vec2 vQ; varying vec3 vP; void main() { vQ = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', /* glsl */ `
      varying vec2 vQ; varying vec3 vP;
      void main() {
        vec3 v = normalize( vP - cameraPosition );
        float schraeg = 1.0 - abs( v.x ), feld = mod( vQ.x, 8.0 );
        float glanz = smoothstep( 0.55, 0.0, abs( feld - 2.4 - vQ.y * 0.5 ) ) + 0.6 * smoothstep( 0.22, 0.0, abs( feld - 3.6 - vQ.y * 0.5 ) );
        float a = 0.05 + 0.2 * pow( schraeg, 3.0 ) + 0.06 * glanz + 0.1 * smoothstep( 4.2, 4.8, vQ.y );
        gl_FragColor = vec4( vec3( 1.0, 0.86, 0.72 ) * a * 0.9, a * 0.55 );
      }`), g);
  });
}

/** Autos als kurze Lichtstriche auf dem Straßenraster (44 m) rund um den Turm. */
export function strassen(b: Buehne): void {
  wahrzeichen(b, (g) => {
    const N = 150, autos = new Vielfach(g, N, (f) => { f.quader(0, 0.7, 0, 1.1, 0.6, 2.4, '#ffffff', 0.35, 0.3); f.quader(0, 0.7, -2.5, 0.9, 0.25, 0.2, '#fff4d0', 1); f.quader(0, 0.7, 2.5, 0.9, 0.25, 0.2, '#ff3a2e', 1); });
    const FARBEN = ['#ffcf5a', '#f4f0e6', '#e35242', '#58b7d6', '#ff9a4a'].map((c) => new Color(c)), p = new Vector3(), q = new Quaternion(), Y = new Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) autos.farbe(i, FARBEN[(i * 7) % 5]!);
    // Straßen liegen zwischen den Häusern: x = 62 + 44 i, z = 98 + 44 j; unter dem Turm fährt niemand
    const X = [-114, -70, -26, 194, 238, 282], Z = [-78, -34];
    b.jeBild((t) => {
      for (let i = 0; i < N; i++) {
        const quer = i % 4 === 3, r = i % 2 ? 1 : -1, tempo = 11 + (i % 5) * 1.6, s = (((i * 53.7 + t * tempo) % 460) + 460) % 460;
        if (quer) { p.set(84 + r * (s - 230), -42, Z[i % 2 ? 0 : 1]! + r * 2.4); q.setFromAxisAngle(Y, r > 0 ? -Math.PI / 2 : Math.PI / 2); }
        else { p.set(X[(i * 5) % 6]! + r * 2.4, -42, 90 - r * (s - 230)); q.setFromAxisAngle(Y, r > 0 ? 0 : Math.PI); }
        autos.setze(i, p, q);
      }
      autos.fertig();
    });
  });
}
