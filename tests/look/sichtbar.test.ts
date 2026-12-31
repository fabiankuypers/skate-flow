/** Alles Bewegte einer Karte muss nach dem Backen sichtbar sein und bleiben, auch wenn jemand die Sichtbarkeit zurückstellt (Generalprobe in app/session.ts). */
import { describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { prepareLook, type LookLevel } from '../../src/look/scene';
import { ARROYO_THEME } from '../../src/look/themes/arroyo';

describe('Leben auf der Karte', () => {
  it('ist nach der Generalprobe wieder zu sehen', () => {
    const group = new Group(), scene = new Scene();
    let schritte = 0;
    const look = { theme: ARROYO_THEME, leben: { group, update: () => { schritte += 1; } }, prepared: true, frame: 1, staticSet: new Set() } as unknown as LookLevel;
    scene.add(group);
    group.visible = false;
    prepareLook({} as WebGLRenderer, scene, new PerspectiveCamera(), look);
    expect(group.visible).toBe(true);
    expect(schritte).toBe(1);
  });
});
