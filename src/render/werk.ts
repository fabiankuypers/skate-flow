import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { antrieb, keil, kran, type WerkStand } from '../flow/werk';
import { TUNING as T } from '../core/tuning';
import { RUMMEL } from '../look/weit/rummel';

function muster(art: 'faust' | 'pfeil' | 'rampe') {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  if (art === 'faust') {
    g.fillStyle = '#13222b';
    g.fillRect(0, 0, 512, 512);
    g.lineWidth = 13;
    g.strokeStyle = '#ffb81d';
    g.strokeRect(12, 12, 488, 488);
    g.strokeStyle = '#13222b';
    g.fillStyle = '#ffac19';
    const finger = (x: number, y: number, w: number, h: number) => {
      g.beginPath();
      g.roundRect(x, y, w, h, 23);
      g.fill();
      g.stroke();
    };
    finger(151, 187, 230, 221);
    finger(139, 363, 254, 73);
    for (let i = 0; i < 4; i++) finger(100 + i * 80, [107, 70, 80, 113][i]!, 81, 138);
    g.translate(96, 215);
    g.rotate(-0.16);
    finger(0, 0, 172, 78);
  } else {
    if (art !== 'pfeil') {
      g.fillStyle = '#e9741a';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 512; i += 64) {
        g.fillStyle = '#162531';
        g.fillRect(i, 0, 5, 512);
        g.fillStyle = '#ffffff35';
        g.fillRect(i + 6, 0, 3, 512);
      }
      for (const z of [0, 470]) {
        g.fillStyle = '#f6aa20';
        g.fillRect(0, z, 512, 42);
        for (let i = -1; i < 8; i++) {
          g.beginPath();
          g.moveTo(i * 64, z);
          g.lineTo(i * 64 + 25, z + 42);
          g.lineWidth = 28;
          g.strokeStyle = '#1f2c36';
          g.stroke();
        }
      }
    }
    g.lineJoin = 'round';
    g.lineWidth = 40;
    g.strokeStyle = art === 'pfeil' ? 'white' : '#fff3ba';
    for (const a of [104, 270]) {
      g.beginPath();
      g.moveTo(a, 111);
      g.lineTo(a + 111, 256);
      g.lineTo(a, 401);
      g.stroke();
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const schild = (w: number, h: number, map: CanvasTexture) =>
  new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, side: DoubleSide, toneMapped: false, alphaTest: 0.5 }));
/**
 * Beschleuniger: Leuchtpfeile schießen über das Band, Lichtbögen darüber zünden nacheinander in Fahrtrichtung. Fährt jemand darauf,
 * glüht alles auf. Die Pfeile laufen mit knapp zwei Wechseln je Sekunde an einer Stelle vorbei, damit nichts flackert.
 */
function beschleuniger(x0: number, x1: number, z: number, richtung: 1 | -1, boegen: readonly number[]) {
  const l = x1 - x0, u = { uT: { value: 0 }, uAn: { value: 0 }, uL: { value: l } }, group = new Group();
  const belag = new PlaneGeometry(l, 8);
  belag.rotateX(-Math.PI / 2).rotateY(richtung > 0 ? 0 : Math.PI).translate((x0 + x1) / 2, 0.019, z);
  group.add(new Mesh(belag, new ShaderMaterial({
    name: 'werk:beschleuniger',
    uniforms: u,
    vertexShader: 'varying vec2 vP; uniform float uL; void main() { vP = vec2( uv.x * uL, uv.y * 8.0 - 4.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; uniform float uT; uniform float uAn; uniform float uL;
      void main() {
        float q = abs( vP.y ), weit = vP.x / uL, w = fwidth( vP.x ) + fwidth( vP.y );
        // Lamellen des Bandes
        float la = abs( fract( ( vP.x - uT * 13.0 ) / 1.0 ) - 0.5 );
        vec3 c = mix( vec3( 0.010, 0.022, 0.035 ), vec3( 0.028, 0.060, 0.085 ), smoothstep( 0.05, 0.05 + w, la ) );
        // Große Pfeile, nach vorn immer heller
        float f = fract( ( vP.x + q * 1.15 - uT * 13.0 ) / 8.0 ), d = abs( f - 0.5 ) * 8.0;
        float innen = 1.0 - smoothstep( 3.05, 3.05 + w, q );
        float pfeil = ( 1.0 - smoothstep( 1.15, 1.15 + w, d ) ) * innen, hof = exp( -max( 0.0, d - 1.15 ) * 1.4 ) * innen;
        vec3 farbe = mix( vec3( 0.03, 0.85, 0.62 ), vec3( 0.75, 1.0, 0.16 ), weit );
        c += farbe * ( pfeil * ( 0.95 + 0.9 * uAn ) + hof * ( 0.16 + 0.35 * uAn ) );
        c += vec3( 0.55 ) * pfeil * ( 1.0 - smoothstep( 0.0, 0.7, d ) ) * ( 0.35 + 0.65 * uAn );
        // Lauflicht an den Rändern, außen die Warnstreifen
        float lauf = pow( fract( weit * 2.0 - uT * 0.8 ), 3.0 );
        c += farbe * ( 1.0 - smoothstep( 0.09, 0.09 + w, abs( q - 3.22 ) ) ) * ( 0.5 + 1.6 * lauf );
        float rand = smoothstep( 3.38, 3.38 + w, q ), st = smoothstep( 0.25 - w, 0.25 + w, abs( fract( ( vP.x + q ) * 0.7 ) - 0.5 ) );
        c = mix( c, mix( vec3( 0.016, 0.026, 0.036 ), vec3( 0.92, 0.42, 0.015 ), st ), rand );
        gl_FragColor = vec4( c, 1.0 );
      }`,
  })));
  const licht = boegen.map((x, i) => {
    // Die mittleren Bögen schweben, damit sie auf den Schienen daneben niemandem im Weg stehen
    const fuss = i === 0 || i === boegen.length - 1, w = fuss ? Math.PI : Math.PI * 0.6;
    const m = new Mesh(
      mergeGeometries([...[[5.2, 0.13], [5.55, 0.06]].map(([r, d]) => new TorusGeometry(r, d, 8, 40, w).rotateZ((Math.PI - w) / 2)), ...(fuss ? [-1, 1] : []).map((s) => new BoxGeometry(0.75, 0.7, 0.5).translate(5.35 * s, 0.35, 0))].map((g) => g.toNonIndexed())),
      new MeshBasicMaterial({ toneMapped: false }),
    );
    m.rotation.y = Math.PI / 2;
    m.position.set(x, 0, z);
    group.add(m);
    return m;
  });
  let vorher = 0;
  return {
    group, richtung,
    update(t: number, drauf: boolean, voll: number) {
      const dt = Math.max(0, Math.min(0.1, t - vorher));
      vorher = t;
      u.uT.value = (u.uT.value + dt * voll) % 800;
      u.uAn.value += ((drauf ? 1 : 0) - u.uAn.value) * (1 - Math.exp(-dt * (drauf ? 14 : 2.5)));
      licht.forEach((m, i) => {
        // In einer Mission sehen die Bögen wie Ziele aus. Dort leuchtet nur das Band.
        m.visible = !RUMMEL.auftrag;
        if (!m.visible) return;
        const p = (t * 1.1 - i * 0.2) % 1, h = 0.3 + 0.9 * voll * voll * Math.exp(-4 * p) + 0.8 * u.uAn.value;
        m.material.color.setRGB(0.3 * h, h, 0.5 * h);
      });
    },
  };
}
function rampe() {
  const form = new BufferGeometry(),
    p = keil(0),
    uv = [];
  for (let i = 0; i < p.length; i += 3) uv.push((p[i]! - 84) / 12, 0.5 - p[i + 2]! / 8);
  form.setAttribute('position', new Float32BufferAttribute(p, 3));
  form.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  form.computeVertexNormals();
  return new Mesh(form, new MeshStandardMaterial({ map: muster('rampe'), side: DoubleSide, roughness: 0.58 }));
}
export class WerkBild {
  readonly group = new Group();
  private readonly baender = [beschleuniger(22, 54, 60, 1, [22.5, 38, 53.5]), beschleuniger(68, 116, 92, -1, [115.5, 99, 83, 65])];
  private readonly einsatz = rampe();
  private readonly wagen = new Group();
  private readonly faust = schild(5.4, 5.4, muster('faust'));
  private readonly zeichen = [49, 71].map((z) => {
    const m = schild(6, 7, muster('pfeil'));
    m.rotation.x = -Math.PI / 2;
    m.position.set(80, 0.023, z);
    return m;
  });
  private readonly seile = new Mesh(
    mergeGeometries([-1, 1].flatMap((s) => [-1, 1].map((a) => new BoxGeometry(0.06, 1, 0.06).translate(90 + 5 * s, 0.5, 3.2 * a)))),
    new MeshStandardMaterial({ color: '#34434a' }),
  );
  constructor() {
    const lauf = new Mesh(
      mergeGeometries([
        new BoxGeometry(16, 1.3, 4).translate(90, 14, 0),
        new BoxGeometry(6, 1.15, 4.6).translate(90, 12.79, 0),
        ...[-1, 1].map((s) => new BoxGeometry(0.33, 0.28, 7).translate(90 + 5 * s, 13.23, 0)),
      ]),
      new MeshStandardMaterial({ color: '#ff930e' }),
    );
    this.faust.rotation.y = -Math.PI / 2;
    this.faust.position.set(85, 10, 0);
    this.wagen.add(lauf, this.seile, this.faust);
    this.group.add(...this.baender.map((b) => b.group), ...this.zeichen, this.wagen, this.einsatz);
    this.update(kran('eins', 0), false);
  }
  private letztesFeld: number | null = null;
  update(stand: WerkStand, vorher: boolean) {
    const s = vorher ? { ...kran('still', 0), feld: stand.ziel === 71 ? 49 : 71, warnung: true, ziel: stand.ziel } : stand;
    const uhr = RUMMEL.t, hier = antrieb(RUMMEL) as number;
    for (const b of this.baender) b.group.visible = !RUMMEL.ohneSchwung;
    for (const b of this.baender) b.update(uhr, hier === b.richtung && !RUMMEL.luft, b.richtung === 1 ? stand.tempo / T.F_SCHUB_TEMPO : 1);
    // Zwischen den Wechseln laufen nur die Bänder weiter.
    if (!s.warnung && s.feld !== null && s.feld === this.letztesFeld) return;
    this.letztesFeld = s.warnung ? null : s.feld;
    const u = Math.max(0, Math.min(1, (s.flug - 0.16) / 0.68));
    const z = s.feld ?? (s.ziel === 71 ? 49 + 22 * u : 71 - 22 * u);
    const y = s.feld === null ? 4.7 + 1.5 * Math.sin(Math.PI * s.flug) : 0.023;
    this.einsatz.position.set(0, y, z);
    this.wagen.position.z = z;
    this.seile.position.y = s.feld === null ? y : 11.5;
    this.seile.scale.y = 13.2 - this.seile.position.y;
    this.faust.visible = s.warnung || s.feld === null;
    this.faust.material.color.setScalar(0.8 + 0.2 * Math.sin(s.zeit * 2));
    for (const m of this.zeichen) {
      const fest = !s.warnung && s.feld === m.position.z;
      m.visible = fest || ((s.warnung || s.feld === null) && s.ziel === m.position.z);
      m.material.color.set(fest ? '#52ff92' : '#ffb314');
    }
  }
  dispose() {
    this.group.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
}
