import { expect, it } from 'vitest';
import { LOOK } from '../src/look/shared';
import { applyTheme, haltTheme } from '../src/look/theme';
import { ARROYO_THEME } from '../src/look/themes/arroyo';
import { STAHLWERK_THEME } from '../src/look/themes/stahlwerk';

it('eine Menükulisse, die nach der Karte fertig wird, lässt ihr weder Dunst noch Farben stehen', () => {
  applyTheme(STAHLWERK_THEME);
  const himmel = LOOK.lookSkyMid.value.getHex();
  applyTheme(ARROYO_THEME);
  expect(LOOK.lookFogDensity.value).toBe(ARROYO_THEME.fogDensity);
  haltTheme(STAHLWERK_THEME);
  expect(LOOK.lookFogDensity.value).toBe(STAHLWERK_THEME.fogDensity);
  expect(LOOK.lookSkyMid.value.getHex()).toBe(himmel);
  const farbe = LOOK.lookSkyMid.value;
  haltTheme(STAHLWERK_THEME);
  expect(LOOK.lookSkyMid.value).toBe(farbe);
});
