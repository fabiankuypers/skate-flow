/**
 * src/render/skater/kontakt.ts: Kurzer weicher Kontaktschatten unter den Rollen. Liegt auf der letzten befahrenen Fläche,
 * wird mit dem Abstand schwächer und ist ab 0,35 m über der Fläche aus. Dazu die weiche Verdunkelung durch den Körper, die bis 1,5 m reicht:
 * Ohne sie schwebt der Fahrer überall dort, wo keine Sonne hinkommt. Auf Schienen gibt es beides nicht.
 */

import { DoubleSide, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import type { SkaterSnapshot } from '../../core/types';
import { DECK, DECK_STACK_HEIGHT } from './deckGeometry';

const AUS_AB_M = 0.35, KOERPER_AUS_M = 1.5;

export interface Kontakt {
  readonly mesh: Mesh;
  /** Weltlage des Bretts (Deckoberseite). */
  update(k: SkaterSnapshot, brettPos: Vector3, brettRot: Quaternion): void;
  dispose(): void;
}

export function createKontakt(): Kontakt {
  const geo = new PlaneGeometry(2.4, 2.8);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    name: 'figur:kontakt',
    transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uStark: { value: 0 }, uWeich: { value: 0 }, uKoerper: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
      uniform float uStark; uniform float uWeich; uniform float uKoerper; varying vec2 vP;
      float fleck( vec2 p, vec2 r ) { float d = length( p / r ); return exp( - d * d * 1.6 ); }
      void main() {
        vec2 q = vec2( abs( vP.x ) - ${DECK.axleHalf.toFixed(4)}, abs( vP.y ) - ${DECK.truckZ.toFixed(4)} );
        float w = 1.0 + uWeich * 2.2;
        float a = fleck( q, vec2( 0.04, 0.036 ) * w ) * 0.72 / w * uStark;
        float b = fleck( vP, vec2( 0.16, 0.45 ) * ( 1.0 + uWeich * 0.6 ) ) * 0.5 * uStark;
        float c = fleck( vP, vec2( 0.5, 0.66 ) * ( 1.35 - 0.35 * uKoerper ) ) * 0.46 * uKoerper;
        gl_FragColor = vec4( 0.035, 0.03, 0.03, 1.0 - ( 1.0 - a ) * ( 1.0 - b ) * ( 1.0 - c ) );
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'figur:kontakt';
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  mesh.visible = false;
  const n = new Vector3(0, 1, 0);
  const o = new Vector3();
  const v = new Vector3();
  const x = new Vector3();
  const z = new Vector3();
  const m = new Matrix4();
  let bekannt = false;
  return {
    mesh,
    update(k, pos, rot) {
      if (k.surface && k.contactPoint && !k.grind) {
        n.set(k.surface.normal.x, k.surface.normal.y, k.surface.normal.z);
        o.set(k.contactPoint.x, k.contactPoint.y, k.contactPoint.z);
        bekannt = true;
      }
      if (!bekannt || k.grind || k.pose === 'lip' || k.pose === 'wallplant' || k.pose === 'climb' || k.pose === 'hang' || k.pose === 'kante') {
        mesh.visible = false;
        return;
      }
      // Tiefster Punkt der Rollen über der Fläche, seitlicher Abstand zählt mit: neben der Rampe gibt es keinen Fleck.
      v.copy(pos).sub(o);
      const h = v.dot(n) - DECK_STACK_HEIGHT;
      const seit = Math.sqrt(Math.max(0, v.lengthSq() - (h + DECK_STACK_HEIGHT) ** 2));
      const t = Math.max(0, h) / AUS_AB_M;
      const da = seit > 0.9 && !k.contactPoint ? 0 : 1, s = Math.max(0, 1 - t) * da, koerper = Math.max(0, 1 - Math.max(0, h) / KOERPER_AUS_M) * da;
      if (koerper <= 0.01 || h < -0.4) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mat.uniforms.uStark!.value = Math.min(1, s);
      mat.uniforms.uKoerper!.value = koerper;
      // Unter Schuhen liegt ein weicher Fleck, keine vier Rollen.
      mat.uniforms.uWeich!.value = k.pose === 'walk' || k.pose === 'walkJump' ? 1 : Math.min(1, t);
      z.set(0, 0, 1).applyQuaternion(rot);
      z.addScaledVector(n, -z.dot(n));
      if (z.lengthSq() < 0.05) z.set(1, 0, 0).applyQuaternion(rot).addScaledVector(n, -x.dot(n));
      z.normalize();
      x.crossVectors(n, z).normalize();
      z.crossVectors(x, n);
      mesh.quaternion.setFromRotationMatrix(m.makeBasis(x, n, z));
      mesh.position.copy(pos).addScaledVector(n, -h - DECK_STACK_HEIGHT + 0.006);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
